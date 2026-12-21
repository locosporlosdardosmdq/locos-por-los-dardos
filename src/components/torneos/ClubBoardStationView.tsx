'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Tournament } from '@/lib/types';
import {
  applyClubBoardMatchResult,
  AssignableClubMatch,
  buildMatchConfigForClubBoard,
  getClubBoardStates,
  getQueuedUnassignedMatches,
  markBoardMatchLive,
  patchTournamentBoardInCloud,
} from '@/lib/club-boards';
import { clearActiveMatchSession, getStoredTournaments, saveStoredTournaments } from '@/lib/storage';
import {
  flushOfflineSyncQueue,
  hasPendingTournamentBoardSync,
} from '@/lib/offline-sync';
import { useI18n } from '@/lib/i18n';
import { OfflineSyncStatusBadge } from '@/components/layout/OfflineSyncStatusBadge';
import { DartScorer } from '@/components/anotador/DartScorer';
import { AlertCircle, ArrowLeft, CheckCircle2, Play, RefreshCw, Target, Trophy } from 'lucide-react';

interface ClubBoardStationViewProps {
  tournamentId: string;
  boardNumber: number;
}

export const ClubBoardStationView: React.FC<ClubBoardStationViewProps> = ({
  tournamentId,
  boardNumber,
}) => {
  const { t } = useI18n();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [scoringMatch, setScoringMatch] = useState<AssignableClubMatch | null>(null);
  const [matchFinishedReported, setMatchFinishedReported] = useState(false);

  const syncLocalTournament = useCallback((updated: Tournament) => {
    setTournament(updated);
    const all = getStoredTournaments();
    const exists = all.some((t) => t.id === updated.id);
    saveStoredTournaments(exists ? all.map((t) => (t.id === updated.id ? updated : t)) : [updated, ...all]);
  }, []);

  const fetchLatestTournament = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        // Si hay resultados offline pendientes de esta diana, vaciarlos primero antes de pisar estado local
        if (hasPendingTournamentBoardSync(tournamentId)) {
          await flushOfflineSyncQueue();
        }
        if (!hasPendingTournamentBoardSync(tournamentId)) {
          const res = await fetch(`/api/torneos?id=${encodeURIComponent(tournamentId)}`);
          if (res.ok) {
            const data = await res.json();
            if (data?.tournament) {
              syncLocalTournament(data.tournament);
              return;
            }
          }
        }
      } catch {
        // Fallback local offline
      } finally {
        if (isManual) setRefreshing(false);
        setLoading(false);
      }
      const local = getStoredTournaments().find((t) => t.id === tournamentId || t.slug === tournamentId);
      if (local) setTournament(local);
      setLoading(false);
    },
    [tournamentId, syncLocalTournament]
  );

  useEffect(() => {
    const handleCloudSynced = (e: any) => {
      if (e.detail && e.detail.id === tournamentId) {
        syncLocalTournament(e.detail);
      }
    };
    window.addEventListener('lpld_club_board_synced', handleCloudSynced);
    return () => window.removeEventListener('lpld_club_board_synced', handleCloudSynced);
  }, [tournamentId, syncLocalTournament]);

  useEffect(() => {
    fetchLatestTournament();
  }, [fetchLatestTournament]);

  useEffect(() => {
    if (scoringMatch && !matchFinishedReported) return;
    const handleLocalUpdate = () => {
      const local = getStoredTournaments().find((t) => t.id === tournamentId || t.slug === tournamentId);
      if (local) setTournament(local);
    };
    window.addEventListener('lpld_tournaments_updated', handleLocalUpdate);
    window.addEventListener('storage', handleLocalUpdate);
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchLatestTournament(false);
    }, 5000);
    return () => {
      window.removeEventListener('lpld_tournaments_updated', handleLocalUpdate);
      window.removeEventListener('storage', handleLocalUpdate);
      clearInterval(timer);
    };
  }, [tournamentId, scoringMatch, matchFinishedReported, fetchLatestTournament]);

  const boardState = useMemo(() => {
    if (!tournament) return null;
    const states = getClubBoardStates({
      ...tournament,
      boardsCount: Math.max(boardNumber, Number(tournament.boardsCount || 0)),
    });
    return states.find((b) => b.boardNumber === boardNumber) || null;
  }, [tournament, boardNumber]);

  const nextInQueue = useMemo(
    () => (tournament ? getQueuedUnassignedMatches(tournament).slice(0, 3) : []),
    [tournament]
  );

  const handleStartAssignedMatch = async (match: AssignableClubMatch) => {
    if (!tournament) return;
    clearActiveMatchSession();
    setMatchFinishedReported(false);
    setScoringMatch(match);
    syncLocalTournament(markBoardMatchLive(tournament, boardNumber, match.id));
    const cloud = await patchTournamentBoardInCloud(tournament.id, {
      action: 'START_BOARD_MATCH',
      boardNumber,
      matchId: match.id,
    });
    if (cloud) syncLocalTournament(cloud);
  };

  const handleBoardMatchFinished = async (result: any) => {
    if (!tournament || !scoringMatch) return;
    const winnerId = result.winnerIndex === 0 ? scoringMatch.player1.id : scoringMatch.player2.id;
    const scoreP1 = result.legsWon ? result.legsWon[0] : result.winnerIndex === 0 ? 1 : 0;
    const scoreP2 = result.legsWon ? result.legsWon[1] : result.winnerIndex === 1 ? 1 : 0;
    setMatchFinishedReported(true);

    const localOutcome = applyClubBoardMatchResult(
      tournament,
      boardNumber,
      scoringMatch.id,
      scoreP1,
      scoreP2,
      winnerId
    );
    if (localOutcome.applied) syncLocalTournament(localOutcome.updated);

    const cloud = await patchTournamentBoardInCloud(tournament.id, {
      action: 'REPORT_BOARD_RESULT',
      boardNumber,
      matchId: scoringMatch.id,
      scoreP1,
      scoreP2,
      winnerId,
    });
    if (cloud) syncLocalTournament(cloud);
  };

  const handleReturnToBoardStandby = () => {
    clearActiveMatchSession();
    setScoringMatch(null);
    setMatchFinishedReported(false);
    fetchLatestTournament(true);
  };

  if (loading) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#0f1422] border border-slate-800 flex items-center justify-center mb-3">
          <RefreshCw className="w-5 h-5 text-[#00e676] animate-spin" />
        </div>
        <p className="text-sm font-bold text-white">Conectando con Diana {boardNumber}...</p>
        <p className="text-xs text-slate-400 mt-1">Sincronizando cruce oficial del torneo</p>
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl bg-[#0f1422] border border-slate-800 text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
        <div>
          <h1 className="text-base font-bold text-white">Torneo no encontrado</h1>
          <p className="text-xs text-slate-400 mt-1">
            Verifica el código QR de la Diana {boardNumber} o consulta en Mesa de Control.
          </p>
        </div>
        <Link
          href="/torneos"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Ver torneos activos</span>
        </Link>
      </div>
    );
  }

  if (scoringMatch) {
    const matchConfig = buildMatchConfigForClubBoard(tournament, scoringMatch, boardNumber);
    return (
      <div className="w-full max-w-[1650px] mx-auto px-1.5 sm:px-4 py-2 sm:py-4 space-y-3">
        <div className="bg-[#0f1422] border border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2.5 py-1 rounded-lg bg-[#00e676] text-[#07090e] font-black text-xs tracking-wider">
              {t('station.board').toUpperCase()} {boardNumber}
            </span>
            <div className="truncate">
              <div className="text-xs sm:text-sm font-bold text-white truncate">{tournament.title}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {scoringMatch.stageLabel} • Primero a {scoringMatch.legTarget} legs
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <OfflineSyncStatusBadge compact />
            {matchFinishedReported ? (
              <button
                type="button"
                onClick={handleReturnToBoardStandby}
                className="px-3.5 py-2 rounded-lg bg-[#00e676] hover:bg-[#00c853] text-[#07090e] font-bold text-xs flex items-center gap-1.5 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{t('station.loadNext')} {boardNumber}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReturnToBoardStandby}
                className="px-3 py-1.5 rounded-lg bg-[#07090e] hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('station.backToStandby')}</span>
              </button>
            )}
          </div>
        </div>

        <DartScorer
          key={scoringMatch.id}
          initialConfig={matchConfig}
          onTournamentMatchFinished={handleBoardMatchFinished}
        />
      </div>
    );
  }

  const assignedMatch = boardState?.assignedMatch || null;

  return (
    <div className="max-w-xl mx-auto px-3 sm:px-6 py-6 sm:py-10 space-y-5">
      <header className="bg-[#0f1422] border border-slate-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[#00e676]/15 border border-[#00e676]/35 flex flex-col items-center justify-center text-[#00e676] flex-shrink-0">
            <span className="text-[9px] font-bold uppercase leading-none">Pista</span>
            <span className="text-lg font-black leading-tight">{boardNumber}</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#00e676]">
                Diana {boardNumber}
              </span>
              <span className="text-[11px] text-slate-500">•</span>
              <span className="text-[11px] text-slate-400 truncate">{tournament.venueName || 'Sede Oficial'}</span>
            </div>
            <h1 className="text-base sm:text-lg font-bold text-white truncate">{tournament.title}</h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchLatestTournament(true)}
          className="p-2.5 rounded-xl bg-[#07090e] hover:bg-slate-800 border border-slate-800 text-slate-300 transition-colors"
          title="Actualizar estado de la diana"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#00e676]' : ''}`} />
        </button>
      </header>

      {assignedMatch ? (
        <section className="bg-[#0b0f19] border border-[#00e676]/50 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#00e676]/15 text-[#00e676] border border-[#00e676]/30 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#00e676] animate-pulse" />
              {assignedMatch.status === 'LIVE' ? 'Partido en curso' : 'Llamado oficial a pista'}
            </span>
            <span className="text-xs font-medium text-slate-400">
              {assignedMatch.stageLabel} • {tournament.startingScore || 501}{' '}
              {tournament.outMode === 'SINGLE_OUT' ? 'SO' : 'DO'}
            </span>
          </div>

          <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-base sm:text-lg font-bold text-white truncate">{assignedMatch.player1.name}</span>
              <span className="px-2.5 py-1 rounded-lg bg-[#07090e] border border-slate-800 font-mono font-bold text-sm text-slate-200">
                {assignedMatch.scoreP1}
              </span>
            </div>
            <div className="border-t border-slate-800/80" />
            <div className="flex items-center justify-between gap-3">
              <span className="text-base sm:text-lg font-bold text-white truncate">{assignedMatch.player2.name}</span>
              <span className="px-2.5 py-1 rounded-lg bg-[#07090e] border border-slate-800 font-mono font-bold text-sm text-slate-200">
                {assignedMatch.scoreP2}
              </span>
            </div>
          </div>

          <div className="text-xs text-slate-400 text-center">
            Distancia oficial: Primero a <strong className="text-white">{assignedMatch.legTarget}</strong>{' '}
            {assignedMatch.distanceMode === 'SETS' ? 'sets' : 'legs'}
          </div>

          <button
            type="button"
            onClick={() => handleStartAssignedMatch(assignedMatch)}
            className="w-full py-3.5 px-5 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-[#07090e] font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#00e676]/15"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{t('station.startMatch')} {boardNumber}</span>
          </button>
        </section>
      ) : (
        <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#0f1422] border border-slate-800 flex items-center justify-center mx-auto text-slate-400">
            <Target className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white">
              {t('station.board')} {boardNumber} {t('station.available')}
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              {t('station.waitingAssignment')}
            </p>
          </div>
        </section>
      )}

      {nextInQueue.length > 0 && (
        <section className="bg-[#0f1422]/70 border border-slate-800/80 rounded-xl p-4 space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-slate-500" />
            <span>Próximos cruces en cola general</span>
          </div>
          <div className="divide-y divide-slate-800/70">
            {nextInQueue.map((qm) => (
              <div key={qm.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-200 font-medium truncate">
                  {qm.player1.name} <span className="text-slate-500">vs</span> {qm.player2.name}
                </span>
                <span className="text-[10px] text-slate-400 flex-shrink-0">{qm.stageLabel}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="text-center">
        <Link
          href={`/torneos/${encodeURIComponent(tournament.id)}?modo=espectador`}
          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Ver cuadro completo del torneo</span>
        </Link>
      </div>
    </div>
  );
};
