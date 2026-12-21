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
import { isAppAudioMuted, setAppAudioMuted } from '@/lib/sound-effects';
import { TrainingProgressPanel } from './TrainingProgressPanel';
import { Bobs27Drill } from './Bobs27Drill';
import { Checkout121Drill } from './Checkout121Drill';
import { AroundTheClockDrill } from './AroundTheClockDrill';
import { AdaptiveBotDrill } from './AdaptiveBotDrill';
import { useI18n } from '@/lib/i18n';
import { useMembership } from '@/lib/use-membership';
import { SoftPaywallNoticeCard } from '@/components/membresia/SoftPaywallNoticeCard';
import { Target, Volume2, VolumeX, ArrowRight } from 'lucide-react';

const ROUTINE_TABS: Array<{
  id: TrainingGameId;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'BOBS_27',
    title: "Bob's 27",
    subtitle: 'Dobles D1 a Bull',
  },
  {
    id: 'CHECKOUT_121',
    title: 'Checkout 121',
    subtitle: '9 dardos • +1 al cerrar',
  },
  {
    id: 'AROUND_CLOCK',
    title: 'Vuelta al Reloj',
    subtitle: '1 al 20 + Bull',
  },
];

export const TrainingCenter: React.FC = () => {
  const { t } = useI18n();
  const { status: membershipStatus, hydrated: membershipHydrated } = useMembership();
  const [activeGame, setActiveGame] = useState<TrainingGameId>('BOBS_27');
  const [muted, setMuted] = useState(false);
  const [metrics, setMetrics] = useState<TrainingMotivationalMetrics>(() =>
    buildMotivationalMetrics()
  );

  const routineTabs: Array<{ id: TrainingGameId; title: string; subtitle: string }> = [
    ...ROUTINE_TABS,
    {
      id: 'ADAPTIVE_BOT',
      title: t('training.botTabTitle'),
      subtitle: t('training.botTabSub'),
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

      {/* Paywall Suave Pro-Torneos: requiere licencia activa (Fundador, Prueba 14d o Suscripción) */}
      {membershipHydrated && !membershipStatus.hasFeatureAccess ? (
        <SoftPaywallNoticeCard featureLabel="Centro de Entrenamiento Diario + Bot Adaptativo 10 Niveles" />
      ) : (
        <>
          {/* Panel Mínimo de Progreso Motivador */}
          <TrainingProgressPanel
            metrics={metrics}
            onSelectGame={(g) => setActiveGame(g)}
          />

          {/* Selector táctil limpio de las 4 rutinas */}
          <nav
            aria-label="Seleccionar rutina de entrenamiento"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#07090e] p-1 rounded-xl border border-slate-800"
          >
            {routineTabs.map((tab) => {
              const active = activeGame === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveGame(tab.id)}
                  className={`py-2.5 px-3 rounded-lg text-left transition ${
                    active
                      ? 'bg-[#0f1422] border border-slate-700 text-white'
                      : 'border border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`block text-xs sm:text-sm font-bold ${
                      active ? 'text-[#00e676]' : 'text-slate-200'
                    }`}
                  >
                    {tab.title}
                  </span>
                  <span className="hidden sm:block text-[11px] text-slate-400 mt-0.5">
                    {tab.subtitle}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Tablero activo (0 modales) */}
          {activeGame === 'BOBS_27' && (
            <Bobs27Drill
              onSessionSaved={refreshMetrics}
              focusDoubleHint={metrics.focusDoubleToday.key}
            />
          )}
          {activeGame === 'CHECKOUT_121' && (
            <Checkout121Drill onSessionSaved={refreshMetrics} />
          )}
          {activeGame === 'AROUND_CLOCK' && (
            <AroundTheClockDrill onSessionSaved={refreshMetrics} />
          )}
          {activeGame === 'ADAPTIVE_BOT' && (
            <AdaptiveBotDrill
              highestBotLevelBeaten={metrics.highestBotLevelBeaten}
              onSessionSaved={refreshMetrics}
            />
          )}
        </>
      )}
    </div>
  );
};
