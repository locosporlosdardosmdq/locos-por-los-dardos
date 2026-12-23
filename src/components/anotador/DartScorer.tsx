'use client';

import React, { useState, useEffect } from 'react';
import { MatchGameSettings } from './MatchGameSettings';
import { X01Board } from './X01Board';
import { CricketBoard } from './CricketBoard';
import { MatchPdcStatsModal } from './MatchPdcStatsModal';
import { MatchConfig } from '@/lib/types';
import { DEFAULT_NEW_PLAYER } from '@/lib/constants';
import { resolveSafePlayerAvatar } from '@/lib/player-media';
import { saveCompletedMatch, getActiveMatchSession, clearActiveMatchSession, ActiveMatchSession, getCurrentPlayerProfile, reconcileSavedMatchesWithProfile, computeBestSetDartsFromLegs } from '@/lib/storage';
import { recordAdaptiveBotTrainingOutcome } from '@/lib/training-storage';
import { resolveBotLevelFromConfig } from '@/lib/adaptive-bot';
import { useI18n } from '@/lib/i18n';
import { matchBroadcast } from '@/lib/broadcast';
import { Play, Trash2, Clock } from 'lucide-react';

interface DartScorerProps {
  initialConfig?: Partial<MatchConfig>;
  onTournamentMatchFinished?: (result: any) => void;
  initialOnlineRoomCode?: string;
  autoJoinOnlineRoom?: boolean;
}

export const DartScorer: React.FC<DartScorerProps> = ({
  initialConfig,
  onTournamentMatchFinished,
  initialOnlineRoomCode,
  autoJoinOnlineRoom
}) => {
  const { t } = useI18n();
  // Configuración por defecto
  const localUser = getCurrentPlayerProfile(DEFAULT_NEW_PLAYER);
  const defaultMatchConfig: MatchConfig = {
    gameType: 'X01',
    startingScore: 501,
    outMode: 'DOUBLE_OUT',
    inputFormat: 'SCORE',
    distanceType: 'LEGS',
    bestOfSets: 1,
    bestOfLegs: 3,
    doubleIn: false,
    twoClearLegs: false,
    isDoubles: false,
    isVsCpu: false,
    cpuDifficulty: 'MEDIUM',
    player1: {
      id: localUser.id || 'player-local',
      name: localUser.fullName || 'Jugador Local',
      nickname: localUser.nickname || 'Tú',
      avatarUrl: resolveSafePlayerAvatar(localUser)
    },
    player2: {
      id: 'guest-rival',
      name: 'Rival / Invitado',
      nickname: 'Rival',
      avatarUrl: '/logos/logo-mdq.png'
    },
    player1Name: localUser.fullName || 'Jugador Local',
    player2Name: 'Rival / Invitado',
    ...initialConfig
  };

  const [activeConfig, setActiveConfig] = useState<MatchConfig>(defaultMatchConfig);
  const [viewState, setViewState] = useState<'SETTINGS' | 'PLAYING'>(() => {
    if (initialConfig?.autoStartPlaying) return 'PLAYING';
    return 'SETTINGS';
  });
  const [standbySession, setStandbySession] = useState<ActiveMatchSession | null>(null);

  useEffect(() => {
    if (initialConfig) {
      setActiveConfig((prev) => ({ ...prev, ...initialConfig }));
      if (initialConfig.autoStartPlaying) {
        setViewState('PLAYING');
        matchBroadcast.publish({
          matchId: `match-${Date.now()}`,
          gameType: initialConfig.gameType || 'X01',
          player1Name: initialConfig.player1?.name || 'Jugador 1',
          player1Score: initialConfig.startingScore || 501,
          player1Avg: 0,
          player1Legs: 0,
          player2Name: initialConfig.player2?.name || 'Jugador 2',
          player2Score: initialConfig.startingScore || 501,
          player2Avg: 0,
          player2Legs: 0,
          currentTurnIndex: 0,
          lastScore: 0,
          lastDarts: [],
          status: 'IN_PROGRESS'
        });
      }
    }
  }, [initialConfig]);

  useEffect(() => {
    // Reconciliar partidas finalizadas previas o sesiones completadas pendientes
    reconcileSavedMatchesWithProfile();

    const session = getActiveMatchSession();
    if (session) {
      setStandbySession(session);
      // Si la partida estaba en curso activo (ej: el usuario navegó a otra sección del menú o hubo reconexión),
      // reanudar automáticamente en la Diana para que no pierda la pantalla de juego
      if (session.status === 'IN_PROGRESS') {
        setActiveConfig(session.config);
        setViewState('PLAYING');
      }
    }
  }, []);

  // Estado de Audio y Árbitro
  const [voiceCallerEnabled, setVoiceCallerEnabled] = useState(true);
  const [soundFxEnabled, setSoundFxEnabled] = useState(true);

  // Modal de Estadísticas PDC
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [matchStatsData, setMatchStatsData] = useState<any>({
    gameType: 'X01',
    legsP1: 0,
    legsP2: 0,
    avgP1: '0.00',
    avgP2: '0.00',
    first9P1: '0.00',
    first9P2: '0.00',
    count100sP1: 0,
    count100sP2: 0,
    count140sP1: 0,
    count140sP2: 0,
    count180sP1: 0,
    count180sP2: 0,
    highFinishP1: 0,
    highFinishP2: 0,
    bestLegP1: 0,
    bestLegP2: 0
  });

  // Iniciar partida desde la pantalla de configuración previa
  const handleStartMatch = (config: MatchConfig) => {
    setActiveConfig(config);
    setViewState('PLAYING');

    // Inicializar broadcast de partido para las pantallas del club
    matchBroadcast.publish({
      matchId: `match-${Date.now()}`,
      gameType: config.gameType,
      player1Name: config.player1.name,
      player1Score: config.startingScore,
      player1Avg: 0,
      player1Legs: 0,
      player2Name: config.player2.name,
      player2Score: config.startingScore,
      player2Avg: 0,
      player2Legs: 0,
      currentTurnIndex: 0,
      lastScore: 0,
      lastDarts: [],
      status: 'IN_PROGRESS'
    });
  };

  // Salir de la partida
  const handleExitMatch = () => {
    setViewState('SETTINGS');
    const active = getActiveMatchSession();
    setStandbySession(active);
  };

  const handleResumeStandby = () => {
    if (!standbySession) return;
    setActiveConfig(standbySession.config);
    setViewState('PLAYING');
  };

  const handleDiscardStandby = () => {
    clearActiveMatchSession();
    setStandbySession(null);
  };

  // Partida completada (Game Shot & Match)
  const handleMatchCompleted = (result: any, options?: { autoSaveOnly?: boolean }) => {
    clearActiveMatchSession();
    setStandbySession(null);
    const isP1Winner = result.winnerIndex === 0;

    const nowIso = result.date || new Date().toISOString();
    const nowTime = result.time || new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });

    const statsPayload = {
      gameType: activeConfig.gameType,
      startingScore: activeConfig.startingScore || 501,
      date: nowIso.split('T')[0],
      time: nowTime,
      durationSeconds: result.durationSeconds,
      durationMinutes: result.durationMinutes,
      durationFormatted: result.durationFormatted,
      avgMinutesPerLeg: result.avgMinutesPerLeg,
      startedAt: result.startedAt,
      finishedAt: result.finishedAt,
      legsP1: result.legsWon ? result.legsWon[0] : isP1Winner ? 1 : 0,
      legsP2: result.legsWon ? result.legsWon[1] : isP1Winner ? 0 : 1,
      avgP1: result.avgP1 || '0.00',
      avgP2: result.avgP2 || '0.00',
      first9P1: result.first9P1 || '0.00',
      first9P2: result.first9P2 || '0.00',
      dartsP1: result.totalDartsP1 || 0,
      dartsP2: result.totalDartsP2 || 0,
      checkoutHitsP1: result.checkoutHitsP1 ?? (result.legsWon ? result.legsWon[0] : 0),
      checkoutAttemptsP1: result.checkoutAttemptsP1 || 0,
      checkoutHitsP2: result.checkoutHitsP2 ?? (result.legsWon ? result.legsWon[1] : 0),
      checkoutAttemptsP2: result.checkoutAttemptsP2 || 0,
      count100sP1: result.count100s ? result.count100s[0] : 0,
      count100sP2: result.count100s ? result.count100s[1] : 0,
      count140sP1: result.count140s ? result.count140s[0] : 0,
      count140sP2: result.count140s ? result.count140s[1] : 0,
      count180sP1: result.count180s ? result.count180s[0] : 0,
      count180sP2: result.count180s ? result.count180s[1] : 0,
      highFinishP1: result.highestCheckout ? result.highestCheckout[0] : 0,
      highFinishP2: result.highestCheckout ? result.highestCheckout[1] : 0,
      bestLegP1: result.bestLegDarts && result.bestLegDarts[0] < 99 && (result.legsWon ? result.legsWon[0] : 0) > 0 ? result.bestLegDarts[0] : 0,
      bestLegP2: result.bestLegDarts && result.bestLegDarts[1] < 99 && (result.legsWon ? result.legsWon[1] : 0) > 0 ? result.bestLegDarts[1] : 0,
      mprP1: result.mprP1 || '0.00',
      mprP2: result.mprP2 || '0.00',
      legsBreakdown: result.legsBreakdown
    };

    const isOfficial501DO =
      activeConfig.gameType === 'X01' &&
      (activeConfig.startingScore || 501) === 501 &&
      activeConfig.outMode === 'DOUBLE_OUT';

    const bestSets501DO =
      isOfficial501DO && activeConfig.distanceType === 'SETS'
        ? computeBestSetDartsFromLegs(result.legsBreakdown, activeConfig.bestOfLegs || 3)
        : [0, 0];

    setMatchStatsData(statsPayload);

    // Si es entrenamiento contra Bot Adaptativo, acreditar racha diaria y "Máximo Nivel de Bot Vencido" en ámbito TRAINING (100% aislado de métricas humanas)
    if (activeConfig.isVsCpu || activeConfig.player2?.isBot || activeConfig.player2?.id?.startsWith('bot-')) {
      recordAdaptiveBotTrainingOutcome({
        matchId: result.matchId,
        level: resolveBotLevelFromConfig(activeConfig),
        humanWon: isP1Winner,
        humanAvg: parseFloat(result.avgP1 || '0') || 0,
        legsHuman: statsPayload.legsP1,
        legsBot: statsPayload.legsP2,
        startingScore: activeConfig.startingScore || 501,
        durationSeconds: result.durationSeconds,
      });
    }

    // Guardar en persistencia local y sincronizar estadísticas separadas por ámbito (Individual / Torneo / Liga Local / Liga Nacional)
    try {
      saveCompletedMatch({
        id: result.matchId,
        date: nowIso,
        time: nowTime,
        durationSeconds: result.durationSeconds,
        durationMinutes: result.durationMinutes,
        durationFormatted: result.durationFormatted,
        avgMinutesPerLeg: result.avgMinutesPerLeg,
        startedAt: result.startedAt,
        finishedAt: result.finishedAt,
        gameType: (activeConfig.gameType === 'X01' ? 'X01' : 'CRICKET') as any,
        startingScore: activeConfig.startingScore || 501,
        outMode: activeConfig.outMode,
        distanceType: activeConfig.distanceType,
        isVsCpu: activeConfig.isVsCpu,
        cpuDifficulty: activeConfig.cpuDifficulty,
        competitionScope: activeConfig.competitionScope,
        tournamentId: activeConfig.tournamentId,
        tournamentTitle: activeConfig.tournamentTitle,
        leagueId: activeConfig.leagueId,
        leagueName: activeConfig.leagueName,
        roundOrStage: activeConfig.roundOrStage,
        modality: activeConfig.modality || (activeConfig.isOnlineRoom ? 'ONLINE' : 'PRESENCIAL'),
        isDoublePoints: activeConfig.isDoublePoints || activeConfig.pointsMultiplier === 2,
        legsBreakdown: result.legsBreakdown,
        players: [
          {
            id: activeConfig.player1.id,
            name: activeConfig.player1.name,
            nickname: activeConfig.player1.nickname,
            isGuest:
              Boolean(activeConfig.player1.isGuest) ||
              String(activeConfig.player1.id || '').trim().toLowerCase().startsWith('guest-'),
            score: statsPayload.highFinishP1,
            avg: parseFloat(result.avgP1 || '0'),
            first9Avg: parseFloat(result.first9P1 || '0'),
            legsWon: statsPayload.legsP1,
            dartsThrown: result.totalDartsP1 || statsPayload.bestLegP1,
            bestLegDarts: isOfficial501DO && statsPayload.bestLegP1 >= 9 ? statsPayload.bestLegP1 : 0,
            bestSetDarts: bestSets501DO[0],
            highestCheckout: statsPayload.highFinishP1,
            checkoutAttempts: result.checkoutAttemptsP1,
            checkoutHits: result.checkoutHitsP1 ?? statsPayload.legsP1,
            count180s: statsPayload.count180sP1,
            count140Plus: statsPayload.count140sP1,
            count100Plus: statsPayload.count100sP1,
            isWinner: isP1Winner
          },
          {
            id: activeConfig.player2.id,
            name: activeConfig.player2.name,
            nickname: activeConfig.player2.nickname,
            isGuest:
              Boolean(activeConfig.player2.isGuest) ||
              String(activeConfig.player2.id || '').trim().toLowerCase().startsWith('guest-'),
            score: statsPayload.highFinishP2,
            avg: parseFloat(result.avgP2 || '0'),
            first9Avg: parseFloat(result.first9P2 || '0'),
            legsWon: statsPayload.legsP2,
            dartsThrown: result.totalDartsP2 || statsPayload.bestLegP2,
            bestLegDarts: isOfficial501DO && statsPayload.bestLegP2 >= 9 ? statsPayload.bestLegP2 : 0,
            bestSetDarts: bestSets501DO[1],
            highestCheckout: statsPayload.highFinishP2,
            checkoutAttempts: result.checkoutAttemptsP2,
            checkoutHits: result.checkoutHitsP2 ?? statsPayload.legsP2,
            count180s: statsPayload.count180sP2,
            count140Plus: statsPayload.count140sP2,
            count100Plus: statsPayload.count100sP2,
            isWinner: !isP1Winner
          }
        ],
        legsTotal: statsPayload.legsP1 + statsPayload.legsP2,
        winnerName: result.winnerName
      });
    } catch (e) {
      console.warn('Error guardando partido localmente:', e);
    }

    // Si es el auto-guardado instantáneo al clavar el dardo ganador, dejamos el tablero visible hasta que toque "Salir y Guardar"
    if (options?.autoSaveOnly) {
      return;
    }

    // Salir limpiamente del tablero de juego y mostrar el resumen oficial
    setViewState('SETTINGS');
    setShowStatsModal(true);

    // Si viene de un torneo, notificar al gestor de llaves
    if (onTournamentMatchFinished) {
      onTournamentMatchFinished(result);
    }
  };

  return (
    <div className="w-full">
      {viewState === 'SETTINGS' ? (
        <div className="space-y-4">
          {standbySession && (
            <div className="w-full max-w-lg mx-auto bg-[#0f1422] border border-amber-500/40 rounded-2xl p-4 shadow-xl space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-400 font-black text-xs uppercase tracking-wider">
                  <Clock className="w-4 h-4 animate-pulse" />
                  <span>{t('scorer.standbyTitle')}</span>
                </div>
                <button
                  onClick={handleDiscardStandby}
                  className="text-slate-500 hover:text-[#ef4444] text-[11px] font-bold flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('scorer.discard')}</span>
                </button>
              </div>
              <div className="text-sm font-black text-white">
                {standbySession.config.player1.name} <span className="text-slate-500 font-normal">vs</span> {standbySession.config.player2.name}
              </div>
              <p className="text-xs text-slate-400">
                {standbySession.scores[0]} pts ({standbySession.legsWon[0]}L) • {standbySession.scores[1]} pts ({standbySession.legsWon[1]}L)
                {standbySession.tournamentTitle ? ` • ${standbySession.tournamentTitle}` : ''}
              </p>
              <button
                onClick={handleResumeStandby}
                className="w-full py-2.5 px-4 rounded-xl bg-[#00e676] hover:bg-[#00c864] text-[#07090e] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{t('scorer.resume')}</span>
              </button>
            </div>
          )}
          <MatchGameSettings
            initialConfig={initialConfig}
            onStartMatch={handleStartMatch}
            voiceCallerEnabled={voiceCallerEnabled}
            onToggleVoiceCaller={() => setVoiceCallerEnabled(!voiceCallerEnabled)}
            soundFxEnabled={soundFxEnabled}
            onToggleSoundFx={() => setSoundFxEnabled(!soundFxEnabled)}
            initialOnlineRoomCode={initialConfig?.onlineRoomCode || initialOnlineRoomCode}
            autoJoinOnlineRoom={autoJoinOnlineRoom}
          />
        </div>
      ) : activeConfig.gameType === 'X01' ? (
        <X01Board
          config={activeConfig}
          onExit={handleExitMatch}
          onMatchComplete={handleMatchCompleted}
          voiceCallerEnabled={voiceCallerEnabled}
          soundFxEnabled={soundFxEnabled}
          onOpenStats={() => setShowStatsModal(true)}
          initialSession={standbySession || undefined}
          onStandBy={() => {
            setStandbySession(getActiveMatchSession());
            setViewState('SETTINGS');
          }}
        />
      ) : (
        <CricketBoard
          config={activeConfig}
          onExit={handleExitMatch}
          onMatchComplete={handleMatchCompleted}
          voiceCallerEnabled={voiceCallerEnabled}
          soundFxEnabled={soundFxEnabled}
          onOpenStats={() => setShowStatsModal(true)}
        />
      )}

      {/* Modal de Estadísticas Oficiales PDC */}
      <MatchPdcStatsModal
        isOpen={showStatsModal}
        onClose={() => setShowStatsModal(false)}
        p1Name={activeConfig.player1.name}
        p2Name={activeConfig.player2.name}
        stats={matchStatsData}
      />
    </div>
  );
};
