'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SelectDropdown, CalmSelectOption } from '@/components/ui/CalmSelect';
import { MatchDispatcherModal } from './MatchDispatcherModal';
import { TournamentZoneCard } from './TournamentZoneCard';
import { TournamentBracketMatch } from '@/lib/types';
import {
  GroupPlayer,
  GroupMatch,
  GroupEnrolledPlayer,
  ZoneData,
  buildPairsFromEnrolled,
  distributeIntoZones,
  hasPlayedGroupMatches,
  generatePlayoffCrossMatches,
  sortZoneStandings,
} from '@/lib/group-stage-engine';
import { Trophy, Shuffle, ArrowRight, Dices } from 'lucide-react';

export type { GroupPlayer, GroupMatch, GroupEnrolledPlayer, ZoneData };

type MatchStatusFilter = 'ALL' | 'PENDING' | 'FINISHED';

interface TournamentGroupStageProps {
  tournamentId?: string;
  tournamentTitle: string;
  bestOfLegs: number;
  groupsCount?: number;
  groupSizingMode?: 'BY_ZONES' | 'BY_PLAYERS_PER_ZONE';
  playersPerGroup?: number;
  maxParticipants?: number;
  tournamentStatus?: string;
  qualifiersPerGroup?: number;
  enrolledPlayers?: GroupEnrolledPlayer[];
  isDoubles?: boolean;
  isAdmin?: boolean;
  isReadOnly?: boolean;
  savedGroupData?: any;
  onLaunchMatch: (match: GroupMatch, mode: 'LIVE' | 'ONLINE') => void;
  onAdvanceToBracket?: (qualifiedPlayers: GroupPlayer[], bracketMatches: TournamentBracketMatch[]) => void;
  onUpdateQualifiersPerGroup?: (count: number) => void;
  onSaveGroupData?: (data: any) => void;
  boardsCount?: number;
  onAssignBoard?: (matchId: string, boardNumber: number | null) => void;
}

const QUALIFIERS_SELECT_OPTIONS: CalmSelectOption<string>[] = [
  { value: '1', label: 'Clasifica solo el 1º por zona' },
  { value: '2', label: 'Clasifican los 2 primeros (1º y 2º)' },
  { value: '3', label: 'Clasifican los 3 primeros' },
  { value: '4', label: 'Clasifican los 4 primeros' },
];

const MATCH_FILTER_OPTIONS: CalmSelectOption<MatchStatusFilter>[] = [
  { value: 'ALL', label: 'Todas las partidas' },
  { value: 'PENDING', label: 'Pendientes / En vivo' },
  { value: 'FINISHED', label: 'Finalizadas' },
];

export const TournamentGroupStage: React.FC<TournamentGroupStageProps> = ({
  tournamentId = 'tourney',
  tournamentTitle,
  bestOfLegs,
  groupsCount = 2,
  groupSizingMode = 'BY_ZONES',
  playersPerGroup = 4,
  maxParticipants = 16,
  tournamentStatus = 'REGISTRATION_OPEN',
  qualifiersPerGroup = 2,
  enrolledPlayers = [],
  isDoubles = false,
  isAdmin = true,
  isReadOnly = false,
  savedGroupData,
  onLaunchMatch,
  onAdvanceToBracket,
  onUpdateQualifiersPerGroup,
  onSaveGroupData,
  boardsCount = 0,
  onAssignBoard,
}) => {
  const isDoublesTournament =
    isDoubles ||
    tournamentTitle.toLowerCase().includes('pareja') ||
    tournamentTitle.toLowerCase().includes('dupla');

  const [selectedZoneVal, setSelectedZoneVal] = useState<string>('ALL');
  const [matchFilter, setMatchFilter] = useState<MatchStatusFilter>('ALL');
  const [qualifiersCount, setQualifiersCount] = useState<number>(qualifiersPerGroup);
  const [isDrawn, setIsDrawn] = useState<boolean>(() => Boolean(savedGroupData?.isDrawn));
  const [pendingConfirmAction, setPendingConfirmAction] = useState<'REDRAW_GROUPS' | 'BLIND_PAIRS' | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [activeDispatchMatch, setActiveDispatchMatch] = useState<{
    match: GroupMatch;
    zoneIndex: number;
  } | null>(null);

  const [pairsList, setPairsList] = useState<GroupEnrolledPlayer[]>(() => {
    if (savedGroupData?.pairs && savedGroupData.pairs.length > 0) return savedGroupData.pairs;
    if (isDoublesTournament && enrolledPlayers.length >= 2) return buildPairsFromEnrolled(enrolledPlayers);
    return [];
  });

  const unitQuota = isDoublesTournament
    ? Math.max(2, Math.floor((maxParticipants || 16) / 2))
    : Math.max(2, maxParticipants || 16);

  const targetPlayersPerZone = useMemo(() => {
    if (playersPerGroup && playersPerGroup >= 2) return playersPerGroup;
    if (groupSizingMode === 'BY_ZONES' && groupsCount > 0) {
      return Math.max(3, Math.round(unitQuota / groupsCount));
    }
    return 4;
  }, [playersPerGroup, groupSizingMode, groupsCount, unitQuota]);

  const activePool = isDoublesTournament && pairsList.length > 0 ? pairsList : enrolledPlayers;
  const computedDynamicZones =
    groupSizingMode === 'BY_PLAYERS_PER_ZONE' && targetPlayersPerZone >= 3
      ? activePool.length >= 3
        ? Math.min(
            Math.max(1, Math.floor(activePool.length / 3)),
            Math.max(1, Math.round(activePool.length / targetPlayersPerZone))
          )
        : Math.max(1, Math.round(unitQuota / targetPlayersPerZone))
      : Math.max(1, groupsCount);

  const [zonesState, setZonesState] = useState<Record<number, ZoneData>>(() => {
    if (savedGroupData?.isDrawn && savedGroupData?.zonesState && Object.keys(savedGroupData.zonesState).length > 0) {
      return savedGroupData.zonesState;
    }
    return distributeIntoZones(
      activePool,
      computedDynamicZones,
      tournamentStatus === 'REGISTRATION_OPEN',
      targetPlayersPerZone
    );
  });

  const effectiveGroupsCount =
    isDrawn && Object.keys(zonesState).length > 0
      ? Object.keys(zonesState).length
      : computedDynamicZones;

  useEffect(() => {
    setQualifiersCount(qualifiersPerGroup);
  }, [qualifiersPerGroup]);

  // Mantener vista preliminar sincronizada cuando aún no se realizó el sorteo oficial
  useEffect(() => {
    if (isDrawn) return;
    const pool =
      isDoublesTournament && enrolledPlayers.length >= 2
        ? pairsList.length > 0
          ? pairsList
          : buildPairsFromEnrolled(enrolledPlayers)
        : enrolledPlayers;
    if (isDoublesTournament && pairsList.length === 0 && pool.length > 0) {
      setPairsList(pool);
    }
    setZonesState(
      distributeIntoZones(
        pool,
        computedDynamicZones,
        tournamentStatus === 'REGISTRATION_OPEN',
        targetPlayersPerZone
      )
    );
  }, [
    isDrawn,
    isDoublesTournament,
    enrolledPlayers,
    computedDynamicZones,
    tournamentStatus,
    targetPlayersPerZone,
  ]);

  // Si el sorteo guardado quedó obsoleto respecto de la configuración (ej. 4 zonas guardadas y ahora 3)
  // y todavía no se jugó ningún cruce, re-distribuir automáticamente con la configuración vigente.
  const staleDrawHandledRef = useRef(false);
  useEffect(() => {
    if (!isDrawn || isReadOnly || !isAdmin || staleDrawHandledRef.current) return;
    const savedZonesCount = Object.keys(zonesState).length;
    if (savedZonesCount === 0 || savedZonesCount === computedDynamicZones) return;
    if (hasPlayedGroupMatches(zonesState)) return;
    const pool = isDoublesTournament && pairsList.length > 0 ? pairsList : enrolledPlayers;
    if (pool.length === 0) return;
    staleDrawHandledRef.current = true;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const newZones = distributeIntoZones(shuffled, computedDynamicZones, false, targetPlayersPerZone);
    setZonesState(newZones);
    setStatusNotice(
      `Zonas actualizadas a la configuración vigente: ${computedDynamicZones} zonas (antes ${savedZonesCount}).`
    );
    onSaveGroupData?.({
      isDrawn: true,
      pairs: isDoublesTournament ? pairsList : undefined,
      zonesState: newZones,
      updatedAt: new Date().toISOString(),
    });
  }, [
    isDrawn,
    isReadOnly,
    isAdmin,
    zonesState,
    computedDynamicZones,
    isDoublesTournament,
    pairsList,
    enrolledPlayers,
    targetPlayersPerZone,
    onSaveGroupData,
  ]);

  const zoneFilterOptions: CalmSelectOption<string>[] = useMemo(
    () => [
      { value: 'ALL', label: `Todas las zonas (${effectiveGroupsCount})` },
      ...Array.from({ length: effectiveGroupsCount }, (_, idx) => {
        const letter = String.fromCharCode(65 + idx);
        const count = zonesState[idx]?.players?.length || targetPlayersPerZone;
        return {
          value: String(idx),
          label: `Zona ${letter} (${count} ${isDoublesTournament ? 'parejas' : 'jugadores'})`,
        };
      }),
    ],
    [effectiveGroupsCount, zonesState, targetPlayersPerZone, isDoublesTournament]
  );

  const executeBlindDrawPairs = () => {
    if (enrolledPlayers.length < 2) {
      setStatusNotice('Se necesitan al menos 2 jugadores inscriptos para sortear parejas.');
      return;
    }
    const shuffled = [...enrolledPlayers].sort(() => Math.random() - 0.5);
    const newPairs = buildPairsFromEnrolled(shuffled);
    setPairsList(newPairs);
    const targetZones =
      groupSizingMode === 'BY_PLAYERS_PER_ZONE' && targetPlayersPerZone >= 3 && newPairs.length >= 3
        ? Math.min(
            Math.max(1, Math.floor(newPairs.length / 3)),
            Math.max(1, Math.round(newPairs.length / targetPlayersPerZone))
          )
        : Math.max(1, groupsCount);
    const newZones = distributeIntoZones(newPairs, targetZones, false, targetPlayersPerZone);
    setZonesState(newZones);
    setIsDrawn(true);
    setPendingConfirmAction(null);
    setStatusNotice(`Sorteo a ciegas completado: ${newPairs.length} parejas distribuidas.`);
    onSaveGroupData?.({
      isDrawn: true,
      pairs: newPairs,
      zonesState: newZones,
      updatedAt: new Date().toISOString(),
    });
  };

  const executeDrawGroups = () => {
    const pool = isDoublesTournament && pairsList.length > 0 ? pairsList : enrolledPlayers;
    if (pool.length === 0) {
      setStatusNotice('Aún no hay inscriptos acreditados para realizar el sorteo oficial.');
      return;
    }
    const targetZones =
      groupSizingMode === 'BY_PLAYERS_PER_ZONE' && targetPlayersPerZone >= 3 && pool.length >= 3
        ? Math.min(
            Math.max(1, Math.floor(pool.length / 3)),
            Math.max(1, Math.round(pool.length / targetPlayersPerZone))
          )
        : Math.max(1, groupsCount);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const newZones = distributeIntoZones(shuffled, targetZones, false, targetPlayersPerZone);
    setZonesState(newZones);
    setIsDrawn(true);
    setPendingConfirmAction(null);
    setStatusNotice(`Grupos sorteados: ${pool.length} participantes en ${targetZones} zonas.`);
    onSaveGroupData?.({
      isDrawn: true,
      pairs: isDoublesTournament ? pairsList : undefined,
      zonesState: newZones,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveQuickResult = (scoreP1: number, scoreP2: number, winnerId: string) => {
    if (!activeDispatchMatch || activeDispatchMatch.match.status === 'FINISHED') return;
    const targetZone = activeDispatchMatch.zoneIndex;
    const matchId = activeDispatchMatch.match.id;

    setZonesState((prev) => {
      const current = prev[targetZone] || { players: [], matches: [] };
      const updatedMatches = current.matches.map((m) =>
        m.id === matchId ? { ...m, scoreP1, scoreP2, status: 'FINISHED' as const, winnerId } : m
      );
      const updatedPlayers = current.players.map((p) => {
        const isP1 = p.id === activeDispatchMatch.match.player1Id;
        const isP2 = p.id === activeDispatchMatch.match.player2Id;
        if (!isP1 && !isP2) return p;
        const won = winnerId === p.id;
        return {
          ...p,
          matchesPlayed: p.matchesPlayed + 1,
          matchesWon: p.matchesWon + (won ? 1 : 0),
          matchesLost: p.matchesLost + (won ? 0 : 1),
          legsFor: p.legsFor + (isP1 ? scoreP1 : scoreP2),
          legsAgainst: p.legsAgainst + (isP1 ? scoreP2 : scoreP1),
          points: p.points + (won ? 2 : 0),
        };
      });
      const nextZonesState = { ...prev, [targetZone]: { players: updatedPlayers, matches: updatedMatches } };
      onSaveGroupData?.({
        isDrawn: true,
        pairs: isDoublesTournament ? pairsList : undefined,
        zonesState: nextZonesState,
        updatedAt: new Date().toISOString(),
      });
      return nextZonesState;
    });
  };

  const handleAdvanceAllToPlayoffs = () => {
    if (!onAdvanceToBracket) return;
    const zoneRankings: Record<number, GroupPlayer[]> = {};
    const allQualifiedList: GroupPlayer[] = [];
    for (let i = 0; i < effectiveGroupsCount; i++) {
      const zd = zonesState[i];
      if (zd) {
        const qualifiers = sortZoneStandings(zd.players).slice(0, qualifiersCount);
        zoneRankings[i] = qualifiers;
        allQualifiedList.push(...qualifiers);
      }
    }
    if (allQualifiedList.length < 2) {
      setStatusNotice('Se necesitan al menos 2 clasificados para generar la llave de Playoffs.');
      return;
    }
    const playoffMatches = generatePlayoffCrossMatches(
      zoneRankings,
      effectiveGroupsCount,
      qualifiersCount,
      tournamentId,
      bestOfLegs
    );
    onAdvanceToBracket(allQualifiedList, playoffMatches);
  };

  const visibleZoneIndices =
    selectedZoneVal === 'ALL'
      ? Array.from({ length: effectiveGroupsCount }, (_, i) => i)
      : [Math.max(0, Math.min(effectiveGroupsCount - 1, Number(selectedZoneVal) || 0))];

  return (
    <div className="space-y-4">
      {/* Barra superior Calm Sport UI con desplegables SelectDropdown */}
      <div className="bg-[#0f1422] border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
            <SelectDropdown
              size="sm"
              label="Zona a visualizar"
              value={selectedZoneVal}
              onChange={setSelectedZoneVal}
              options={zoneFilterOptions}
            />
            <SelectDropdown
              size="sm"
              label="Estado de partidas"
              value={matchFilter}
              onChange={setMatchFilter}
              options={MATCH_FILTER_OPTIONS}
            />
            <SelectDropdown
              size="sm"
              label="Clasificación a Playoffs"
              disabled={!isAdmin || isReadOnly}
              value={String(qualifiersCount)}
              onChange={(val) => {
                const n = Math.max(1, Number(val));
                setQualifiersCount(n);
                onUpdateQualifiersPerGroup?.(n);
              }}
              options={QUALIFIERS_SELECT_OPTIONS}
            />
          </div>

          {isAdmin && !isReadOnly && (
            <div className="flex flex-wrap items-center gap-2">
              {isDoublesTournament && (
                <button
                  type="button"
                  onClick={() => setPendingConfirmAction('BLIND_PAIRS')}
                  className="h-9 px-3 rounded-lg bg-[#07090e] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition"
                >
                  <Shuffle className="w-3.5 h-3.5 text-slate-400" />
                  <span>Sortear parejas</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => (isDrawn ? setPendingConfirmAction('REDRAW_GROUPS') : executeDrawGroups())}
                className="h-9 px-3.5 rounded-lg bg-[#07090e] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 transition"
              >
                <Dices className="w-3.5 h-3.5 text-[#00e676]" />
                <span>{isDrawn ? 'Re-sortear zonas' : 'Sortear zonas'}</span>
              </button>

              {onAdvanceToBracket && (
                <button
                  type="button"
                  onClick={handleAdvanceAllToPlayoffs}
                  className="h-9 px-3.5 rounded-lg bg-[#00e676] hover:brightness-110 text-[#07090e] text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Armar Playoffs ({qualifiersCount * effectiveGroupsCount})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Confirmación inline de 1 línea (0 window.confirm) */}
        {pendingConfirmAction && (
          <div className="bg-[#07090e] border border-amber-500/30 rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="text-slate-200">
              {pendingConfirmAction === 'BLIND_PAIRS'
                ? '¿Mezclar aleatoriamente los inscriptos para conformar duplas oficiales y asignarlas a las zonas?'
                : '¿Re-sortear las zonas? Se redistribuirán los participantes y se reiniciarán los marcadores de grupo.'}
            </span>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => setPendingConfirmAction(null)}
                className="px-3 py-1 rounded-md border border-slate-700 text-slate-300 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={pendingConfirmAction === 'BLIND_PAIRS' ? executeBlindDrawPairs : executeDrawGroups}
                className="px-3 py-1 rounded-md bg-[#00e676] text-[#07090e] font-bold"
              >
                Confirmar sorteo
              </button>
            </div>
          </div>
        )}

        {statusNotice && (
          <div className="bg-[#07090e] border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between text-xs text-slate-300">
            <span>{statusNotice}</span>
            <button type="button" onClick={() => setStatusNotice(null)} className="text-slate-500 hover:text-white">
              Cerrar
            </button>
          </div>
        )}
      </div>

      {/* Zonas limpias con tablas de puntos coloreadas y tarjetas de cruce sobrias */}
      <div className="space-y-4">
        {visibleZoneIndices.map((zoneIdx) => (
          <TournamentZoneCard
            key={zoneIdx}
            zoneIndex={zoneIdx}
            zoneData={zonesState[zoneIdx] || { players: [], matches: [] }}
            isDoublesTournament={isDoublesTournament}
            bestOfLegs={bestOfLegs}
            qualifiersCount={qualifiersCount}
            matchFilter={matchFilter}
            isReadOnly={isReadOnly}
            onSelectMatch={(m, zIdx) => setActiveDispatchMatch({ match: m, zoneIndex: zIdx })}
          />
        ))}
      </div>

      {activeDispatchMatch && (
        <MatchDispatcherModal
          isOpen={!!activeDispatchMatch}
          onClose={() => setActiveDispatchMatch(null)}
          matchTitle={`Fase de Grupos • Zona ${String.fromCharCode(65 + activeDispatchMatch.zoneIndex)}`}
          player1Name={activeDispatchMatch.match.player1Name}
          player2Name={activeDispatchMatch.match.player2Name}
          player1Id={activeDispatchMatch.match.player1Id}
          player2Id={activeDispatchMatch.match.player2Id}
          bestOfLegs={bestOfLegs}
          onLaunchLiveMatch={() => onLaunchMatch(activeDispatchMatch.match, 'LIVE')}
          onLaunchOnlineMatch={() => onLaunchMatch(activeDispatchMatch.match, 'ONLINE')}
          onSaveQuickResult={handleSaveQuickResult}
          isAdmin={isAdmin}
          boardsCount={boardsCount}
          assignedBoardNumber={activeDispatchMatch.match.assignedBoardNumber}
          onAssignBoard={
            onAssignBoard
              ? (bNum) => {
                  onAssignBoard(activeDispatchMatch.match.id, bNum);
                  setActiveDispatchMatch(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
};
