'use client';

import React, { useState } from 'react';
import {
  TrainingGameId,
  TrainingMotivationalMetrics,
} from '@/lib/training-storage';
import { getAdaptiveBotLevelMeta } from '@/lib/adaptive-bot';
import { useI18n } from '@/lib/i18n';
import {
  Flame,
  TrendingUp,
  Target,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Bot,
} from 'lucide-react';

interface TrainingProgressPanelProps {
  metrics: TrainingMotivationalMetrics;
  onSelectGame?: (game: TrainingGameId) => void;
}

const GAME_NAMES: Record<TrainingGameId, string> = {
  WEEKLY_ROUTINE_45: 'Rutina 45 min',
  BOBS_27: "Bob's 27",
  CHECKOUT_121: 'Checkout 121',
  AROUND_CLOCK: 'Vuelta al Reloj',
  SCORING_TARGET: '100 Dardos / Scoring',
  CATCH_40: 'Catch 40 (61–100)',
  HIGHSCORE: 'Highscore',
  ADAPTIVE_BOT: 'Bot Adaptativo',
};

export const TrainingProgressPanel: React.FC<TrainingProgressPanelProps> = ({
  metrics,
  onSelectGame,
}) => {
  const { locale, t } = useI18n();
  const [showHistory, setShowHistory] = useState(false);

  return (
    <section className="space-y-3">
      {/* Aviso sobrio de aislamiento estadístico (5° Ámbito TRAINING) */}
      <div className="bg-[#0f1422] border border-slate-800 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-[#00e676] flex-shrink-0" />
          <span>
            <strong className="text-white">{t('training.isolatedScope')}</strong>{' '}
            {t('training.isolatedDesc')}
          </span>
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          {metrics.totalSessions} {metrics.totalSessions === 1 ? 'sesión registrada' : 'sesiones registradas'}
        </span>
      </div>

      {/* 3 Bloques Motivadores: Constancia, PB vs 7 días y Mapa de Dobles Clave */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* 1. CONSTANCIA */}
        <div className="lg:col-span-3 bg-[#0f1422] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold uppercase tracking-wider">{t('training.streakTitle')}</span>
              <Flame
                className={`w-4 h-4 ${
                  metrics.currentStreakDays > 0 ? 'text-[#00e676]' : 'text-slate-600'
                }`}
              />
            </div>

            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-black text-white font-mono">
                {metrics.currentStreakDays}
              </span>
              <span className="text-xs text-slate-400">
                {metrics.currentStreakDays === 1 ? 'día de racha' : 'días de racha'}
              </span>
            </div>

            <p className="text-xs text-slate-400 mt-1">
              Esta semana:{' '}
              <strong className="text-white font-mono">{metrics.sessionsLast7Days}</strong>{' '}
              {metrics.sessionsLast7Days === 1 ? 'sesión' : 'sesiones'} • Mejor racha:{' '}
              <strong className="text-slate-200 font-mono">{metrics.bestStreakDays}d</strong>
            </p>
          </div>

          <div className="grid grid-cols-7 gap-1 pt-2 border-t border-slate-800/80">
            {metrics.weekDaysActivity.map((d) => (
              <div key={d.date} className="flex flex-col items-center gap-1">
                <span
                  className={`w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-mono border ${
                    d.active
                      ? 'bg-[#00e676]/20 border-[#00e676]/60 text-[#00e676] font-bold'
                      : d.isToday
                      ? 'bg-[#07090e] border-slate-600 text-slate-300'
                      : 'bg-[#07090e] border-slate-800 text-slate-600'
                  }`}
                  title={d.date}
                >
                  {d.active ? '✓' : '·'}
                </span>
                <span className="text-[10px] text-slate-500">{d.dayShort}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 2. SUPERACIÓN PERSONAL (PB vs. Últimos 7 días) */}
        <div className="lg:col-span-5 bg-[#0f1422] border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">
              {t('training.pbVs7d')}
            </span>
            <TrendingUp className="w-4 h-4 text-[#00e676]" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(
              [
                {
                  id: 'SCORING_TARGET' as TrainingGameId,
                  title: '100 al 20',
                  unit: 'pts',
                  data: metrics.scoring100,
                  fmtAvg: (v: number) => `${Math.round(v)} pts`,
                },
                {
                  id: 'BOBS_27' as TrainingGameId,
                  title: "Bob's 27",
                  unit: 'pts',
                  data: metrics.bobs27,
                  fmtAvg: (v: number) => `${Math.round(v)} pts`,
                },
                {
                  id: 'CATCH_40' as TrainingGameId,
                  title: 'Catch 40',
                  unit: 'pts',
                  data: metrics.catch40,
                  fmtAvg: (v: number) => `${Math.round(v)} pts`,
                },
                {
                  id: 'CHECKOUT_121' as TrainingGameId,
                  title: 'Juego 121',
                  unit: '',
                  data: metrics.checkout121,
                  fmtAvg: (v: number) => `${v.toFixed(1)}`,
                },
                {
                  id: 'HIGHSCORE' as TrainingGameId,
                  title: 'Highscore 7R',
                  unit: 'pts',
                  data: metrics.highscore7r,
                  fmtAvg: (v: number) => `${Math.round(v)} pts`,
                },
              ] as const
            ).map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectGame?.(card.id)}
                className="text-left bg-[#07090e] border border-slate-800 hover:border-slate-700 rounded-lg p-3 transition flex flex-col justify-between"
              >
                <div>
                  <span className="text-[11px] font-semibold text-slate-300 block">
                    {card.title}
                  </span>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-xl font-black text-white font-mono">
                      {card.data.pb !== null ? card.data.pb : '—'}
                    </span>
                    {card.data.pb !== null && card.unit && (
                      <span className="text-[10px] text-slate-400">{card.unit} PB</span>
                    )}
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-slate-800/80 space-y-1">
                  <span className="text-[11px] text-slate-400 block">
                    7d:{' '}
                    <strong className="text-slate-200 font-mono">
                      {card.data.avg7d !== null ? card.fmtAvg(card.data.avg7d) : 'Sin datos'}
                    </strong>
                  </span>
                  {card.data.deltaBadge && (
                    <span
                      className={`inline-block text-[10px] font-medium ${
                        card.data.deltaPositive ? 'text-[#00e676]' : 'text-slate-400'
                      }`}
                    >
                      {card.data.deltaBadge}
                    </span>
                  )}
                </div>
              </button>
            ))}

            {/* Tarjeta 4: Máximo Nivel de Bot Vencido */}
            <button
              type="button"
              onClick={() => onSelectGame?.('ADAPTIVE_BOT')}
              className="text-left bg-[#07090e] border border-slate-800 hover:border-slate-700 rounded-lg p-3 transition flex flex-col justify-between"
            >
              <div>
                <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                  <Bot className="w-3.5 h-3.5 text-[#00e676]" />
                  <span>{t('training.botTabTitle')}</span>
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-xl font-black text-white font-mono">
                    {metrics.highestBotLevelBeaten !== null ? `N${metrics.highestBotLevelBeaten}` : '—'}
                  </span>
                  {metrics.highestBotLevelBeaten !== null && (
                    <span className="text-[10px] text-slate-400">/ 10</span>
                  )}
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-800/80 space-y-1">
                <span className="text-[11px] text-slate-400 block truncate">
                  {metrics.highestBotLevelBeaten
                    ? getAdaptiveBotLevelMeta(metrics.highestBotLevelBeaten).tierName[locale]
                    : t('training.noBotBeatenYet')}
                </span>
                <span className="inline-block text-[10px] font-medium text-[#00e676]">
                  {t('training.maxBotBeaten')}
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* 3. MAPA RÁPIDO DE DOBLES CLAVE (D20, D16, D10, D8, Bull) */}
        <div className="lg:col-span-4 bg-[#0f1422] border border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">
              Mapa Rápido de Dobles Clave
            </span>
            <Target className="w-4 h-4 text-[#00e676]" />
          </div>

          <div className="space-y-1.5">
            {metrics.keyDoublesList.map((d) => (
              <div key={d.key} className="flex items-center gap-2 text-xs">
                <span className="w-14 font-mono font-bold text-slate-200">{d.label}</span>
                <div className="flex-1 h-2 rounded-full bg-[#07090e] border border-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#00e676] rounded-full transition-all"
                    style={{ width: `${Math.min(100, Math.round(d.pct))}%` }}
                  />
                </div>
                <span className="w-20 text-right font-mono text-[11px] text-slate-300">
                  {d.attempts > 0 ? `${d.pct.toFixed(0)}% (${d.hits}/${d.attempts})` : '0/0'}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-[#07090e] border border-slate-800 rounded-lg px-2.5 py-1.5">
              <span className="text-slate-400 block">Tu doble más firme</span>
              <strong className="text-[#00e676] font-mono">
                {metrics.strongestDouble
                  ? `${metrics.strongestDouble.label} (${metrics.strongestDouble.pct.toFixed(0)}%)`
                  : 'Suma ≥3 tiros'}
              </strong>
            </div>
            <div className="bg-[#07090e] border border-slate-800 rounded-lg px-2.5 py-1.5">
              <span className="text-slate-400 block">Doble a reforzar hoy</span>
              <strong className="text-white font-mono">
                {metrics.focusDoubleToday.label}
                {metrics.focusDoubleToday.attempts > 0
                  ? ` (${metrics.focusDoubleToday.pct.toFixed(0)}%)`
                  : ' (0 tiros)'}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Revelación progresiva en 1 línea: Historial reciente de sesiones */}
      {metrics.recentSessions.length > 0 && (
        <div className="bg-[#0f1422] border border-slate-800 rounded-xl px-4 py-2.5">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs text-slate-300 hover:text-white transition"
          >
            <span>
              Historial reciente de sesiones ({metrics.recentSessions.length})
            </span>
            {showHistory ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {showHistory && (
            <div className="mt-3 pt-2.5 border-t border-slate-800 divide-y divide-slate-800/70">
              {metrics.recentSessions.map((s) => (
                <div
                  key={s.id}
                  className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">{GAME_NAMES[s.game]}</span>
                    <span className="text-slate-400">{s.secondaryLabel}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    {s.localDate} • {Math.max(1, Math.round(s.durationSeconds / 60))} min
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
