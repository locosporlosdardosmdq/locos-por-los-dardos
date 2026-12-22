'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  TrainingGameId,
  TrainingMotivationalMetrics,
  buildMotivationalMetrics,
  loadTrainingState,
  syncTrainingStateToActiveProfile,
} from '@/lib/training-storage';
import { RoutineDrillPreset } from '@/lib/training-routine-45m';
import { isAppAudioMuted, setAppAudioMuted } from '@/lib/sound-effects';
import { SelectDropdown, CalmSelectOption } from '@/components/ui/CalmSelect';
import { TrainingProgressPanel } from './TrainingProgressPanel';
import { WeeklyRoutine45View } from './WeeklyRoutine45View';
import { AroundTheClockDrill } from './AroundTheClockDrill';
import { ScoringTargetDrill } from './ScoringTargetDrill';
import { Bobs27Drill } from './Bobs27Drill';
import { Catch40Drill } from './Catch40Drill';
import { HighscoreDrill } from './HighscoreDrill';
import { Checkout121Drill } from './Checkout121Drill';
import { AdaptiveBotDrill } from './AdaptiveBotDrill';
import { useI18n } from '@/lib/i18n';
import { useMembership } from '@/lib/use-membership';
import { SoftPaywallNoticeCard } from '@/components/membresia/SoftPaywallNoticeCard';
import { Target, Volume2, VolumeX, ArrowRight, CalendarCheck } from 'lucide-react';

export const TrainingCenter: React.FC = () => {
  const { t } = useI18n();
  const { status: membershipStatus, hydrated: membershipHydrated } = useMembership();
  const [activeGame, setActiveGame] = useState<TrainingGameId>('WEEKLY_ROUTINE_45');
  const [activePreset, setActivePreset] = useState<RoutineDrillPreset | null>(null);
  const [muted, setMuted] = useState(false);
  const [metrics, setMetrics] = useState<TrainingMotivationalMetrics>(() =>
    buildMotivationalMetrics()
  );

  const drillSelectOptions: CalmSelectOption<TrainingGameId>[] = [
    {
      value: 'WEEKLY_ROUTINE_45',
      label: 'Plan Semanal 45 min (Lun a Sáb + Registro 12 sem.)',
      description: '4 bloques guiados por día (10m + 15m + 15m + 5m) con apertura en 1 clic.',
      badge: '45 MIN',
    },
    {
      value: 'AROUND_CLOCK',
      label: 'Vuelta al Reloj (Round the World)',
      description: 'Simples, Dobles, Triples o Dobles difíciles • 6 modos de avance.',
    },
    {
      value: 'SCORING_TARGET',
      label: 'Scoring por Segmento (100 Dardos al 20 / Cover Shot)',
      description: 'Simple +1 · Doble +2 · Triple +3 sobre cualquier número o T20/T19.',
    },
    {
      value: 'BOBS_27',
      label: "Bob's 27 (Progresión de Dobles D1 a Bull)",
      description: 'Iniciás en 27 pts con planilla interactiva paso a paso.',
    },
    {
      value: 'CATCH_40',
      label: 'Catch 40 (Checkouts 61 a 100)',
      description: '40 rutas oficiales en máx. 6 dardos (2, 3, 4, 5, 6 dardos o fallo).',
    },
    {
      value: 'HIGHSCORE',
      label: 'Highscore (Puntaje Máximo en 7 / 10 / 15 rondas)',
      description: 'Teclado rápido con atajos laterales (26, 41, 45, 60, 85, 100, 140, 180).',
    },
    {
      value: 'CHECKOUT_121',
      label: 'Juego del 121 (9 dardos por cierre)',
      description: 'Sube +1 al cerrar en ≤ 9 dardos; alimenta tu Mapa de Dobles.',
    },
    {
      value: 'ADAPTIVE_BOT',
      label: `${t('training.botTabTitle')} (${t('training.botTabSub')})`,
      description: 'Partidos 501 / 301 contra IA calibrada de Nivel 1 a Nivel 10.',
    },
  ];

  const refreshMetrics = useCallback(() => {
    setMetrics(buildMotivationalMetrics(loadTrainingState()));
  }, []);

  useEffect(() => {
    refreshMetrics();
    syncTrainingStateToActiveProfile();
    setMuted(isAppAudioMuted());
    const handleUpdate = () => refreshMetrics();
    window.addEventListener('lpld_training_updated', handleUpdate);
    window.addEventListener('lpld_profile_updated', handleUpdate);
    return () => {
      window.removeEventListener('lpld_training_updated', handleUpdate);
      window.removeEventListener('lpld_profile_updated', handleUpdate);
    };
  }, [refreshMetrics]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setAppAudioMuted(next);
  };

  const handleSelectGame = (game: TrainingGameId) => {
    setActivePreset(null);
    setActiveGame(game);
  };

  const handleLaunchFromRoutine = (preset: RoutineDrillPreset) => {
    setActivePreset(preset);
    setActiveGame(preset.game);
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5">
      {/* Cabecera sobria Calm Sport UI */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#0f1422] border border-slate-800 text-[#00e676]">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              {t('training.title')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              {t('training.subtitle')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={toggleMute}
            className="px-3 py-2 rounded-lg bg-[#0f1422] border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 flex items-center gap-1.5 transition"
            title={muted ? 'Activar sonido' : 'Silenciar efectos'}
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#00e676]" />
            )}
            <span>{muted ? t('training.soundOff') : t('training.soundOn')}</span>
          </button>

          <Link
            href="/anotador"
            className="px-3 py-2 rounded-lg bg-[#0f1422] border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition"
          >
            <span>{t('training.goToScorer')}</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          </Link>
        </div>
      </header>

      {membershipHydrated && !membershipStatus.hasFeatureAccess ? (
        <SoftPaywallNoticeCard featureLabel="Centro de Entrenamiento Diario + Plan 45 min + Bot Adaptativo 10 Niveles" />
      ) : (
        <>
          {/* Panel Mínimo de Progreso Motivador */}
          <TrainingProgressPanel
            metrics={metrics}
            onSelectGame={handleSelectGame}
          />

          {/* Selector desplegable CalmSelect para elegir modo de entrenamiento sin ruido visual */}
          <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex-1 max-w-xl">
              <SelectDropdown
                label="Modo o ejercicio de entrenamiento"
                value={activeGame}
                onChange={handleSelectGame}
                options={drillSelectOptions}
              />
            </div>

            {activeGame !== 'WEEKLY_ROUTINE_45' && (
              <button
                type="button"
                onClick={() => handleSelectGame('WEEKLY_ROUTINE_45')}
                className="h-10 px-3.5 rounded-lg bg-[#07090e] border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition"
              >
                <CalendarCheck className="w-3.5 h-3.5 text-[#00e676]" />
                <span>Volver a Rutina 45 min</span>
              </button>
            )}
          </div>

          {/* Vista activa (0 modales) */}
          {activeGame === 'WEEKLY_ROUTINE_45' && (
            <WeeklyRoutine45View
              onLaunchPreset={handleLaunchFromRoutine}
              onProgressChanged={refreshMetrics}
            />
          )}
          {activeGame === 'AROUND_CLOCK' && (
            <AroundTheClockDrill
              onSessionSaved={refreshMetrics}
              presetSegment={activePreset?.aroundClockSegment}
              presetMode={activePreset?.aroundClockMode}
            />
          )}
          {activeGame === 'SCORING_TARGET' && (
            <ScoringTargetDrill
              onSessionSaved={refreshMetrics}
              presetTarget={activePreset?.scoringTarget}
              presetDarts={activePreset?.scoringDarts}
            />
          )}
          {activeGame === 'BOBS_27' && (
            <Bobs27Drill
              onSessionSaved={refreshMetrics}
              focusDoubleHint={metrics.focusDoubleToday.key}
            />
          )}
          {activeGame === 'CATCH_40' && (
            <Catch40Drill
              onSessionSaved={refreshMetrics}
              presetMode={activePreset?.catch40Mode}
            />
          )}
          {activeGame === 'HIGHSCORE' && (
            <HighscoreDrill onSessionSaved={refreshMetrics} />
          )}
          {activeGame === 'CHECKOUT_121' && (
            <Checkout121Drill
              onSessionSaved={refreshMetrics}
              presetRounds={activePreset?.checkout121Rounds}
            />
          )}
          {activeGame === 'ADAPTIVE_BOT' && (
            <AdaptiveBotDrill
              highestBotLevelBeaten={metrics.highestBotLevelBeaten}
              onSessionSaved={refreshMetrics}
              presetBestOfLegs={activePreset?.botBestOfLegs}
            />
          )}
        </>
      )}
    </div>
  );
};
