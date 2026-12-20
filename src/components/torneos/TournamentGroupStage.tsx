'use client';

import React, { useState, useEffect } from 'react';
import { MatchDispatcherModal } from './MatchDispatcherModal';
import { TournamentBracketMatch } from '@/lib/types';
import { generateSingleElimination, getNextPowerOfTwo, Participant } from '@/lib/bracket-engine';
import {
  Users,
  Trophy,
  Shuffle,
  Play,
  CheckCircle2,
  ArrowRight,
  Target,
  Dices,
  Shield,
  Layers,
  Sparkles
} from 'lucide-react';

export interface GroupPlayer {
  id: string;
  name: string;
  nickname?: string;
  avatarUrl?: string;
  avg?: number;
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  legsFor: number;
  legsAgainst: number;
  points: number;
}

export interface GroupMatch {
  id: string;
  player1Id: string;
  player2Id: string;
  player1Name: string;
  player2Name: string;
  scoreP1: number;
  scoreP2: number;
  status: 'SCHEDULED' | 'LIVE' | 'FINISHED';
  winnerId?: string;
  playedModality?: 'PRESENCIAL' | 'ONLINE';
  onlineRoomCode?: string;
  assignedBoardNumber?: number;
  boardAssignedAt?: string;
}

export interface GroupEnrolledPlayer {
  id: string;
  name: string;
  nickname?: string;
  avatarUrl?: string;
  seed?: number;
  avg?: number;
  isBye?: boolean;
}

export interface ZoneData {
  players: GroupPlayer[];
  matches: GroupMatch[];
}

interface TournamentGroupStageProps {
  tournamentId?: string;
  tournamentTitle: string;
  bestOfLegs: number;
  groupsCount?: number;
  groupSizingMode?: 'BY_ZONES' | 'BY_PLAYERS_PER_ZONE';
  playersPerGroup?: number;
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

export const TournamentGroupStage: React.FC<TournamentGroupStageProps> = ({
  tournamentId = 'tourney',
  tournamentTitle,
  bestOfLegs,
  groupsCount = 2,
  groupSizingMode = 'BY_ZONES',
  playersPerGroup = 4,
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
  const isDoublesTournament = isDoubles || tournamentTitle.toLowerCase().includes('pareja') || tournamentTitle.toLowerCase().includes('dupla');

  const [selectedGroupIndex, setSelectedGroupIndex] = useState<number>(-1); // -1 = Ver Todas las Zonas (Vista Agrupada Completa)
  const [qualifiersCount, setQualifiersCount] = useState<number>(qualifiersPerGroup);
  const [isDrawn, setIsDrawn] = useState<boolean>(() => !!savedGroupData?.isDrawn);

  // Duplas conformadas (si es torneo de parejas)
  const [pairsList, setPairsList] = useState<GroupEnrolledPlayer[]>(() => {
    if (savedGroupData?.pairs && savedGroupData.pairs.length > 0) {
      return savedGroupData.pairs;
    }
    if (isDoublesTournament && enrolledPlayers.length >= 2) {
      return buildPairsFromEnrolled(enrolledPlayers);
    }
    return [];
  });

  // Resolver cantidad efectiva de zonas (fija o calculada dinámicamente según jugadores por zona)
  const activeCompetitorCount = (isDoublesTournament && pairsList.length > 0) ? pairsList.length : enrolledPlayers.length;
  const computedDynamicZones =
    groupSizingMode === 'BY_PLAYERS_PER_ZONE' && playersPerGroup >= 3 && activeCompetitorCount >= 3
      ? Math.min(
          Math.max(1, Math.floor(activeCompetitorCount / 3)),
          Math.max(1, Math.round(activeCompetitorCount / playersPerGroup))
        )
      : groupsCount;

  // Almacenar el estado de TODAS las zonas
  const [zonesState, setZonesState] = useState<Record<number, ZoneData>>(() => {
    if (savedGroupData?.zonesState && Object.keys(savedGroupData.zonesState).length > 0) {
      return savedGroupData.zonesState;
    }
    const pool = (isDoublesTournament && pairsList.length > 0) ? pairsList : enrolledPlayers;
    return initializeAllZones(pool, computedDynamicZones, tournamentStatus === 'REGISTRATION_OPEN');
  });

  const effectiveGroupsCount =
    isDrawn && Object.keys(zonesState).length > 0
      ? Object.keys(zonesState).length
      : computedDynamicZones;

  useEffect(() => {
    setQualifiersCount(qualifiersPerGroup);
  }, [qualifiersPerGroup]);

  // Si no se sortearon las parejas aún en modalidad dobles, crearlas por defecto
  useEffect(() => {
    if (isDoublesTournament && pairsList.length === 0 && enrolledPlayers.length >= 2) {
      const generatedPairs = buildPairsFromEnrolled(enrolledPlayers);
      setPairsList(generatedPairs);
      if (!isDrawn) {
        const dynZ =
          groupSizingMode === 'BY_PLAYERS_PER_ZONE' && playersPerGroup >= 3 && generatedPairs.length >= 3
            ? Math.min(
                Math.max(1, Math.floor(generatedPairs.length / 3)),
                Math.max(1, Math.round(generatedPairs.length / playersPerGroup))
              )
            : groupsCount;
        const initialZones = initializeAllZones(generatedPairs, dynZ, tournamentStatus === 'REGISTRATION_OPEN');
        setZonesState(initialZones);
      }
    }
  }, [isDoublesTournament, enrolledPlayers.length]);

  // Sorteo a Ciegas de Parejas (Blind Draw)
  const handleBlindDrawPairs = () => {
    if (enrolledPlayers.length < 2) {
      alert('Se necesitan al menos 2 jugadores inscriptos para sortear parejas.');
      return;
    }

    if (!confirm('¿Deseas realizar el Sorteo a Ciegas (Blind Draw) de Parejas? Se mezclarán aleatoriamente los inscriptos para armar las duplas oficiales.')) {
      return;
    }

    const shuffled = [...enrolledPlayers].sort(() => Math.random() - 0.5);
    const newPairs = buildPairsFromEnrolled(shuffled);
    setPairsList(newPairs);

    const targetZones =
      groupSizingMode === 'BY_PLAYERS_PER_ZONE' && playersPerGroup >= 3 && newPairs.length >= 3
        ? Math.min(
            Math.max(1, Math.floor(newPairs.length / 3)),
            Math.max(1, Math.round(newPairs.length / playersPerGroup))
          )
        : groupsCount;
    const newZones = distributeIntoZones(newPairs, targetZones, false);
    setZonesState(newZones);
    setIsDrawn(true);

    if (onSaveGroupData) {
      onSaveGroupData({
        isDrawn: true,
        pairs: newPairs,
        zonesState: newZones,
        updatedAt: new Date().toISOString()
      });
    }

    alert(`¡Sorteo a Ciegas completado! Se conformaron ${newPairs.length} parejas y se distribuyeron en los grupos.`);
  };

  // Sorteo Oficial de Grupos / Zonas
  const handleDrawGroups = () => {
    const competitorPool = (isDoublesTournament && pairsList.length > 0) ? pairsList : enrolledPlayers;

    if (competitorPool.length === 0) {
      alert('No hay jugadores o parejas inscriptas para realizar el sorteo de grupos.');
      return;
    }

    if (isDrawn) {
      if (!confirm('⚠️ Advertencia: Los grupos ya fueron sorteados previamente. Si realizas un nuevo sorteo se redistribuirán los participantes y se reiniciarán los resultados de los partidos. ¿Deseas continuar?')) {
        return;
      }
    }

    const targetZones =
      groupSizingMode === 'BY_PLAYERS_PER_ZONE' && playersPerGroup >= 3 && competitorPool.length >= 3
        ? Math.min(
            Math.max(1, Math.floor(competitorPool.length / 3)),
            Math.max(1, Math.round(competitorPool.length / playersPerGroup))
          )
        : groupsCount;

    // Barajar competidores y distribuir sin rellenar con "Por Acreditar" ficticios
    const shuffled = [...competitorPool].sort(() => Math.random() - 0.5);
    const newZones = distributeIntoZones(shuffled, targetZones, false);

    setZonesState(newZones);
    setIsDrawn(true);

    if (onSaveGroupData) {
      onSaveGroupData({
        isDrawn: true,
        pairs: isDoublesTournament ? pairsList : undefined,
        zonesState: newZones,
        updatedAt: new Date().toISOString()
      });
    }

    alert(`¡Sorteo de Grupos realizado con éxito! Se distribuyeron ${competitorPool.length} participantes equitativamente en ${targetZones} zonas.`);
  };

  // Partido seleccionado para el dispatcher modal con su zona de origen
  const [activeDispatchMatch, setActiveDispatchMatch] = useState<{ match: GroupMatch; zoneIndex: number } | null>(null);

  const handleSaveQuickResult = (scoreP1: number, scoreP2: number, winnerId: string) => {
    if (!activeDispatchMatch) return;
    if (activeDispatchMatch.match.status === 'FINISHED') return;

    const targetZone = activeDispatchMatch.zoneIndex;
    const matchId = activeDispatchMatch.match.id;

    setZonesState((prev) => {
      const current = prev[targetZone] || { players: [], matches: [] };
      const updatedMatches = current.matches.map((m) =>
        m.id === matchId
          ? {
            ...m,
            scoreP1,
            scoreP2,
            status: 'FINISHED' as const,
            winnerId
          }
          : m
      );

      const updatedPlayers = current.players.map((p) => {
        if (p.id === activeDispatchMatch.match.player1Id) {
          const isWinner = winnerId === p.id;
          return {
            ...p,
            matchesPlayed: p.matchesPlayed + 1,
            matchesWon: isWinner ? p.matchesWon + 1 : p.matchesWon,
            matchesLost: !isWinner ? p.matchesLost + 1 : p.matchesLost,
            legsFor: p.legsFor + scoreP1,
            legsAgainst: p.legsAgainst + scoreP2,
            points: p.points + (isWinner ? 2 : 0)
          };
        }
        if (p.id === activeDispatchMatch.match.player2Id) {
          const isWinner = winnerId === p.id;
          return {
            ...p,
            matchesPlayed: p.matchesPlayed + 1,
            matchesWon: isWinner ? p.matchesWon + 1 : p.matchesWon,
            matchesLost: !isWinner ? p.matchesLost + 1 : p.matchesLost,
            legsFor: p.legsFor + scoreP2,
            legsAgainst: p.legsAgainst + scoreP1,
            points: p.points + (isWinner ? 2 : 0)
          };
        }
        return p;
      });

      const nextZonesState = {
        ...prev,
        [targetZone]: {
          players: updatedPlayers,
          matches: updatedMatches
        }
      };

      if (onSaveGroupData) {
        onSaveGroupData({
          isDrawn: true,
          pairs: isDoublesTournament ? pairsList : undefined,
          zonesState: nextZonesState,
          updatedAt: new Date().toISOString()
        });
      }

      return nextZonesState;
    });
  };

  // Función para armar la llave eliminatoria cruzada (Playoffs)
  const handleAdvanceAllToPlayoffs = () => {
    if (!onAdvanceToBracket) return;

    // Recolectar clasificados por zona
    const zoneRankings: Record<number, GroupPlayer[]> = {};
    const allQualifiedList: GroupPlayer[] = [];

    for (let i = 0; i < effectiveGroupsCount; i++) {
      const zoneData = zonesState[i];
      if (zoneData) {
        const sorted = [...zoneData.players].sort((a, b) => {
          if (b.points !== a.points) return b.points - a.points;
          const diffB = b.legsFor - b.legsAgainst;
          const diffA = a.legsFor - a.legsAgainst;
          if (diffB !== diffA) return diffB - diffA;
          return b.legsFor - a.legsFor;
        });
        const qualifiers = sorted.slice(0, qualifiersCount);
        zoneRankings[i] = qualifiers;
        allQualifiedList.push(...qualifiers);
      }
    }

    if (allQualifiedList.length < 2) {
      alert('Se necesitan al menos 2 jugadores/equipos clasificados para armar la llave de playoffs.');
      return;
    }

    // Generar los cruces de playoffs cruzados (Cross-Seeding)
    const playoffMatches = generatePlayoffCrossMatches(
      zoneRankings,
      effectiveGroupsCount,
      qualifiersCount,
      tournamentId,
      bestOfLegs
    );

    onAdvanceToBracket(allQualifiedList, playoffMatches);
  };

  return (
    <div className="space-y-6">
      {/* BANNER DE MODALIDAD Y CENTRO DE SORTEO */}
      <div className="bg-[#0f1422] border border-[#ef4444]/40 rounded-3xl p-5 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#00e676]/15 text-[#00e676] border border-[#00e676]/30 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>Fase de Grupos • Round Robin ({effectiveGroupsCount} Zonas)</span>
            </span>

            {isDoublesTournament && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                <span>Modalidad Parejas (Duplas)</span>
              </span>
            )}

            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${isDrawn
              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
              : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}>
              {isDrawn ? '✓ Grupos Sorteados y Activos' : '⏳ Pendiente de Sorteo'}
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-white tracking-wide">
            {tournamentTitle}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Cada zona juega su propio Round Robin independiente • Victoria = 2 pts • Criterio: Puntos, Dif. Legs, Legs a favor
          </p>
        </div>

        {/* ACCIONES DE SORTEO Y ADMINISTRACIÓN */}
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            {isDoublesTournament && (
              <button
                type="button"
                onClick={handleBlindDrawPairs}
                className="px-3.5 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white border border-purple-500/40 font-black text-xs flex items-center gap-1.5 transition-all shadow-md active:scale-95"
                title="Armar o re-sortear las duplas aleatoriamente a ciegas"
              >
                <Shuffle className="w-4 h-4" />
                <span>Sortear Parejas (Blind Draw)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDrawGroups}
              className="px-4 py-2 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-[#07090e] font-black text-xs flex items-center gap-2 transition-all shadow-lg shadow-[#00e676]/20 active:scale-95"
              title="Sortear aleatoriamente la composición de cada zona"
            >
              <Dices className="w-4 h-4 stroke-[2.5]" />
              <span>{isDrawn ? 'Re-Sortear Grupos' : 'Sortear Grupos'}</span>
            </button>
          </div>
        )}
      </div>

      {/* SELECTOR DE PESTAÑAS POR ZONA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-black border border-slate-800">
          <button
            type="button"
            onClick={() => setSelectedGroupIndex(-1)}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${selectedGroupIndex === -1
              ? 'bg-[#00e676] text-[#07090e] shadow-lg shadow-[#00e676]/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Ver Todas las Zonas (Vista Agrupada)</span>
          </button>
          {Array.from({ length: effectiveGroupsCount }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedGroupIndex(idx)}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${selectedGroupIndex === idx
                ? 'bg-[#00e676] text-[#07090e] shadow-lg shadow-[#00e676]/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
            >
              <span>Zona {String.fromCharCode(65 + idx)}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-md ${selectedGroupIndex === idx ? 'bg-black/20 text-black' : 'bg-slate-800 text-slate-400'
                }`}>
                {zonesState[idx]?.players?.length || 4}
              </span>
            </button>
          ))}
        </div>

        {/* CONTROLES DE CLASIFICACIÓN Y ARMAR PLAYOFFS */}
        {isAdmin && !isReadOnly ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 bg-[#07090e] px-3 py-1.5 rounded-xl border border-slate-700">
              <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 whitespace-nowrap">
                <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                <span>Pasan a Playoffs:</span>
              </label>
              <select
                value={qualifiersCount}
                onChange={(e) => {
                  const val = Math.max(1, Number(e.target.value));
                  setQualifiersCount(val);
                  if (onUpdateQualifiersPerGroup) onUpdateQualifiersPerGroup(val);
                }}
                className="bg-[#111622] border border-emerald-500/60 rounded-lg px-2 py-0.5 text-xs font-black text-emerald-300 focus:outline-none focus:border-emerald-400 cursor-pointer"
              >
                <option value={1}>🥇 Solo el 1º (Puntero)</option>
                <option value={2}>🥈 Primeros 2 (1º y 2º)</option>
                <option value={3}>🥉 Primeros 3</option>
                <option value={4}>🎖️ Primeros 4</option>
              </select>
            </div>

            {onAdvanceToBracket && (
              <button
                onClick={handleAdvanceAllToPlayoffs}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs flex items-center gap-2 transition-all shadow-lg shadow-amber-400/25 active:scale-95"
                title="Generar los cruces de playoffs en base a las posiciones de cada grupo y armar la llave eliminatoria"
              >
                <Trophy className="w-4 h-4 fill-black" />
                <span>Armar Llave de Playoffs ({qualifiersCount * effectiveGroupsCount} Equipos)</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            )}
          </div>
        ) : (
          <div className="px-3 py-1.5 rounded-xl bg-[#07090e] border border-slate-800 text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-emerald-400" />
            <span>Clasifican los primeros {qualifiersCount} de cada zona</span>
          </div>
        )}
      </div>

      {/* RENDERIZADO DE ZONAS Y SUS PARTIDAS AGRUPADAS */}
      <div className="space-y-6">
        {(selectedGroupIndex === -1 ? Array.from({ length: effectiveGroupsCount }).map((_, idx) => idx) : [selectedGroupIndex]).map((zoneIdx) => {
          const zoneData = zonesState[zoneIdx] || { players: [], matches: [] };
          const players = zoneData.players;
          const matches = zoneData.matches;
          const sorted = [...players].sort((a, b) => {
            if (b.points !== a.points) return b.points - a.points;
            const diffB = b.legsFor - b.legsAgainst;
            const diffA = a.legsFor - a.legsAgainst;
            if (diffB !== diffA) return diffB - diffA;
            return b.legsFor - a.legsFor;
          });
          const zoneLetter = String.fromCharCode(65 + zoneIdx);

          return (
            <div key={zoneIdx} className="space-y-4 bg-[#0a0e17] border border-slate-800/80 rounded-3xl p-4 sm:p-6 shadow-xl">
              {/* Cabecera de Zona */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-[#00e676] border border-emerald-500/40 flex items-center justify-center font-black text-sm">
                    {zoneLetter}
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <span>Zona {zoneLetter} • Partidas y Posiciones</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {players.length} {isDoublesTournament ? 'Parejas' : 'Competidores'} • Round Robin individual (todos contra todos en la zona)
                    </p>
                  </div>
                </div>
                <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/30">
                  Clasifican los {qualifiersCount} mejores
                </span>
              </div>

              {/* COMPOSICIÓN DE LA ZONA */}
              <div className="bg-[#0f1422] border border-slate-800/80 rounded-2xl p-3.5">
                <div className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#00e676]" />
                  <span>Integrantes sorteados en la Zona {zoneLetter}:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                  {players.map((p, idx) => (
                    <div
                      key={p.id}
                      className="bg-[#07090e] border border-slate-800 rounded-xl px-3 py-2 flex items-center gap-2.5"
                    >
                      <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-300 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                        {idx + 1}
                      </span>
                      <div className="truncate">
                        <span className="text-xs font-black text-white block truncate">
                          {p.name}
                        </span>
                        {p.avg && (
                          <span className="text-[10px] text-slate-400 block font-mono">
                            AVG {p.avg.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* TABLA DE POSICIONES OFICIAL */}
              <div className="bg-[#0f1422] border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-[#07090e]/80 border-b border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-2.5 px-3 text-center w-12">Pos</th>
                        <th className="py-2.5 px-3">{isDoublesTournament ? 'Pareja / Dupla' : 'Jugador'}</th>
                        <th className="py-2.5 px-2 text-center">PJ</th>
                        <th className="py-2.5 px-2 text-center">G</th>
                        <th className="py-2.5 px-2 text-center">P</th>
                        <th className="py-2.5 px-2 text-center">LF</th>
                        <th className="py-2.5 px-2 text-center">LC</th>
                        <th className="py-2.5 px-2 text-center">+/-</th>
                        <th className="py-2.5 px-3 text-center font-black text-[#00e676]">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 font-bold">
                      {sorted.map((p, idx) => {
                        const diff = p.legsFor - p.legsAgainst;
                        const isClassified = idx < qualifiersCount;

                        return (
                          <tr
                            key={p.id}
                            className={`transition-colors ${isClassified ? 'bg-[#00e676]/5 hover:bg-[#00e676]/10' : 'hover:bg-[#111622]'
                              }`}
                          >
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-black ${idx === 0
                                  ? 'bg-[#eab308] text-black shadow-sm shadow-[#eab308]/40'
                                  : idx === 1 && qualifiersCount >= 2
                                    ? 'bg-slate-300 text-black'
                                    : idx === 2 && qualifiersCount >= 3
                                      ? 'bg-amber-700 text-white'
                                      : isClassified
                                        ? 'bg-emerald-500/80 text-black font-extrabold'
                                        : 'bg-slate-800 text-slate-400'
                                  }`}
                              >
                                {idx + 1}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-black text-white">
                              <div className="flex items-center gap-2">
                                <span>{p.name}</span>
                                {isClassified && (
                                  <span className="text-[9px] bg-[#00e676]/20 text-[#00e676] px-1.5 py-0.2 rounded-full font-bold border border-[#00e676]/30">
                                    ✓ Clasifica ({idx + 1}º)
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-center text-slate-400">{p.matchesPlayed}</td>
                            <td className="py-2.5 px-2 text-center text-[#00e676]">{p.matchesWon}</td>
                            <td className="py-2.5 px-2 text-center text-[#ef4444]">{p.matchesLost}</td>
                            <td className="py-2.5 px-2 text-center">{p.legsFor}</td>
                            <td className="py-2.5 px-2 text-center">{p.legsAgainst}</td>
                            <td
                              className={`py-2.5 px-2 text-center font-black ${diff > 0 ? 'text-[#00e676]' : diff < 0 ? 'text-[#ef4444]' : 'text-slate-400'
                                }`}
                            >
                              {diff > 0 ? `+${diff}` : diff}
                            </td>
                            <td className="py-2.5 px-3 text-center font-black text-[#00e676] text-xs">
                              {p.points}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* PARTIDAS AGRUPADAS DE LA ZONA */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-[#ef4444]" />
                    <span>Partidas Agrupadas • Zona {zoneLetter} {!isReadOnly && '(Toca para jugar o anotar)'}</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    Al mejor de {bestOfLegs} legs (primero a {Math.ceil(bestOfLegs / 2)})
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {matches.map((m) => {
                    const isFinished = m.status === 'FINISHED';

                    return (
                      <div
                        key={m.id}
                        onClick={() => {
                          if (!isReadOnly) {
                            setActiveDispatchMatch({ match: m, zoneIndex: zoneIdx });
                          }
                        }}
                        className={`p-3 rounded-2xl border transition-all ${isReadOnly ? 'cursor-default' : 'cursor-pointer group'} shadow-md ${isFinished
                          ? 'bg-[#0f1422] border-slate-800 hover:border-slate-600'
                          : 'bg-[#0f1422] border-[#ef4444]/40 hover:border-[#00e676]'
                          }`}
                      >
                        <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
                          <span className="font-bold">Legs al mejor de {bestOfLegs}</span>
                          <div className="flex items-center gap-1.5">
                            {m.assignedBoardNumber && !isFinished && (
                              <span className="px-2 py-0.5 rounded-md font-black text-[9px] bg-[#00e676]/15 text-[#00e676] border border-[#00e676]/40">
                                DIANA {m.assignedBoardNumber}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full font-black text-[9px] ${isFinished
                                ? 'bg-slate-800 text-slate-400'
                                : 'bg-[#ef4444]/20 text-[#ef4444] animate-pulse'
                                }`}
                            >
                              {isFinished ? 'FINALIZADO' : m.status === 'LIVE' ? 'EN VIVO' : 'POR JUGAR'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between font-black text-xs sm:text-sm">
                          <div className="truncate flex-1">
                            <span className={m.winnerId === m.player1Id ? 'text-[#00e676]' : 'text-white'}>
                              {m.player1Name}
                            </span>
                          </div>

                          <div className="px-2.5 py-1 rounded-xl bg-[#07090e] border border-slate-800 text-center mx-1.5 text-xs font-black">
                            {isFinished ? `${m.scoreP1} - ${m.scoreP2}` : 'vs'}
                          </div>

                          <div className="truncate flex-1 text-right">
                            <span className={m.winnerId === m.player2Id ? 'text-[#00e676]' : 'text-white'}>
                              {m.player2Name}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* DISPATCHER MODAL */}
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

// Generar duplas a partir de inscriptos individuales
function buildPairsFromEnrolled(enrolled: GroupEnrolledPlayer[]): GroupEnrolledPlayer[] {
  const pairs: GroupEnrolledPlayer[] = [];
  for (let i = 0; i < enrolled.length; i += 2) {
    const p1 = enrolled[i];
    const p2 = enrolled[i + 1];

    if (p2) {
      pairs.push({
        id: `pair-${p1.id}-${p2.id}`,
        name: `${p1.nickname || p1.name} & ${p2.nickname || p2.name}`,
        nickname: `${p1.nickname || p1.name} / ${p2.nickname || p2.name}`,
        avatarUrl: p1.avatarUrl || p2.avatarUrl || '/logos/logo-mdq.png',
        seed: Math.floor(i / 2) + 1,
        avg: Math.round(((p1.avg || 45) + (p2.avg || 45)) / 2)
      });
    } else {
      pairs.push({
        id: `pair-${p1.id}-solo`,
        name: `${p1.nickname || p1.name} (Libre)`,
        nickname: p1.nickname || p1.name,
        avatarUrl: p1.avatarUrl || '/logos/logo-mdq.png',
        seed: Math.floor(i / 2) + 1,
        avg: p1.avg || 45
      });
    }
  }
  return pairs;
}

// Distribuir competidores en Zonas equitativas y generar Round Robin
function distributeIntoZones(
  competitors: GroupEnrolledPlayer[],
  totalZones: number,
  allowPreviewPlaceholders: boolean = true
): Record<number, ZoneData> {
  const state: Record<number, ZoneData> = {};
  const zonePlayersMap: Record<number, GroupPlayer[]> = {};

  for (let i = 0; i < totalZones; i++) {
    zonePlayersMap[i] = [];
  }

  // Distribución equitativa sobre los jugadores realmente anotados
  competitors.forEach((c, idx) => {
    const zIdx = idx % totalZones;
    zonePlayersMap[zIdx].push({
      id: c.id,
      name: c.name || c.nickname || 'Competidor',
      matchesPlayed: 0,
      matchesWon: 0,
      matchesLost: 0,
      legsFor: 0,
      legsAgainst: 0,
      points: 0
    });
  });

  // Solo mostrar placeholders "Por Acreditar" si aún no hay suficientes inscriptos reales en fase abierta (< 2 por zona)
  for (let z = 0; z < totalZones; z++) {
    const players = zonePlayersMap[z];
    if (allowPreviewPlaceholders && players.length < 2) {
      const target = 3;
      while (players.length < target) {
        const slotNum = players.length + 1;
        players.push({
          id: `slot-z${z}-${slotNum}`,
          name: `Por Acreditar #${slotNum}`,
          matchesPlayed: 0,
          matchesWon: 0,
          matchesLost: 0,
          legsFor: 0,
          legsAgainst: 0,
          points: 0
        });
      }
    }

    const matches = buildRoundRobinMatches(players, z);
    state[z] = { players, matches };
  }

  return state;
}

// Inicialización de zonas (fallback si no se ha sorteado)
function initializeAllZones(
  enrolled: GroupEnrolledPlayer[],
  totalZones: number,
  allowPreviewPlaceholders: boolean = true
): Record<number, ZoneData> {
  return distributeIntoZones(enrolled, totalZones, allowPreviewPlaceholders);
}

// Generar todos los cruces Round Robin (todos contra todos) del grupo
function buildRoundRobinMatches(players: GroupPlayer[], zoneIndex: number): GroupMatch[] {
  const matches: GroupMatch[] = [];
  let matchCounter = 1;

  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      matches.push({
        id: `gm-z${zoneIndex}-${matchCounter++}`,
        player1Id: players[i].id,
        player2Id: players[j].id,
        player1Name: players[i].name,
        player2Name: players[j].name,
        scoreP1: 0,
        scoreP2: 0,
        status: 'SCHEDULED'
      });
    }
  }

  return matches;
}

// Generador de Llave de Playoffs con Cross-Seeding (Olímpico)
function generatePlayoffCrossMatches(
  zoneRankings: Record<number, GroupPlayer[]>,
  totalZones: number,
  qualifiersPerZone: number,
  tourneyId: string,
  bestOfLegs: number
): TournamentBracketMatch[] {
  const legTarget = Math.ceil(bestOfLegs / 2);

  const toParticipant = (p: GroupPlayer, seedNum: number): Participant => ({
    id: p.id,
    name: p.name,
    nickname: p.nickname,
    avatarUrl: p.avatarUrl || '/logos/logo-mdq.png',
    seed: seedNum,
    nationality: 'Argentina',
    countryCode: 'AR'
  });

  const orderedParticipants: Participant[] = [];

  // CASO 1: 2 ZONAS y 2 CLASIFICADOS POR ZONA (4 Clasificados: 1ºA vs 2ºB, 1ºB vs 2ºA)
  if (totalZones === 2 && qualifiersPerZone >= 2) {
    if (zoneRankings[0]?.[0]) orderedParticipants.push(toParticipant(zoneRankings[0][0], 1)); // 1ºA
    if (zoneRankings[1]?.[1]) orderedParticipants.push(toParticipant(zoneRankings[1][1], 4)); // 2ºB
    if (zoneRankings[1]?.[0]) orderedParticipants.push(toParticipant(zoneRankings[1][0], 2)); // 1ºB
    if (zoneRankings[0]?.[1]) orderedParticipants.push(toParticipant(zoneRankings[0][1], 3)); // 2ºA
  }
  // CASO 2: 4 ZONAS y 2 CLASIFICADOS POR ZONA (8 Clasificados: 1A-2B, 1C-2D, 1B-2A, 1D-2C)
  else if (totalZones === 4 && qualifiersPerZone >= 2) {
    const z = zoneRankings;
    if (z[0]?.[0]) orderedParticipants.push(toParticipant(z[0][0], 1)); // 1ºA
    if (z[1]?.[1]) orderedParticipants.push(toParticipant(z[1][1], 8)); // 2ºB
    if (z[2]?.[0]) orderedParticipants.push(toParticipant(z[2][0], 3)); // 1ºC
    if (z[3]?.[1]) orderedParticipants.push(toParticipant(z[3][1], 6)); // 2ºD
    if (z[1]?.[0]) orderedParticipants.push(toParticipant(z[1][0], 2)); // 1ºB
    if (z[0]?.[1]) orderedParticipants.push(toParticipant(z[0][1], 7)); // 2ºA
    if (z[3]?.[0]) orderedParticipants.push(toParticipant(z[3][0], 4)); // 1ºD
    if (z[2]?.[1]) orderedParticipants.push(toParticipant(z[2][1], 5)); // 2ºC
  }
  // CASO 3: 2 ZONAS con 1 CLASIFICADO (2 Finalistas)
  else if (totalZones === 2 && qualifiersPerZone === 1) {
    if (zoneRankings[0]?.[0]) orderedParticipants.push(toParticipant(zoneRankings[0][0], 1));
    if (zoneRankings[1]?.[0]) orderedParticipants.push(toParticipant(zoneRankings[1][0], 2));
  }
  // CASO GENÉRICO DE RESPALDO (Cruces secuenciales o cabeza-cola)
  else {
    let seedCounter = 1;
    for (let z = 0; z < totalZones; z++) {
      (zoneRankings[z] || []).slice(0, qualifiersPerZone).forEach((p) => {
        orderedParticipants.push(toParticipant(p, seedCounter++));
      });
    }
  }

  const bracketSize = getNextPowerOfTwo(Math.max(orderedParticipants.length, 2));
  const rawMatches = generateSingleElimination(orderedParticipants, {
    bracketSize,
    seeding: 'MANUAL',
    includeThirdPlace: true,
    legTarget,
    resolveByes: true
  });

  return rawMatches.map((m) => ({
    ...m,
    id: `${tourneyId}-${m.id}`,
    nextMatchId: m.nextMatchId ? `${tourneyId}-${m.nextMatchId}` : undefined,
    loserNextMatchId: m.loserNextMatchId ? `${tourneyId}-${m.loserNextMatchId}` : undefined
  }));
}
