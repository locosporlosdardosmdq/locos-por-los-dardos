'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { SelectDropdown } from '@/components/ui/CalmSelect';
import {
  MENTAL_KEYS_AND_RULES,
  ROUTINE_WEEK_PLANS,
  RoutineBlockItem,
  RoutineBlockTone,
  RoutineDrillPreset,
} from '@/lib/training-routine-45m';
import {
  loadTrainingState,
  toggleRoutineBlockCompletion,
  toLocalDateKey,
} from '@/lib/training-storage';
import { SoundEngine } from '@/lib/sound-effects';
import { Check, ChevronDown, ChevronUp, Clock, Play, Timer } from 'lucide-react';
import { WeeklyProgressCyclePanel } from './WeeklyProgressCyclePanel';

const TONE_STYLES: Record<RoutineBlockTone, { bar: string; title: string; badge: string }> = {
  WARMUP: {
    bar: 'border-l-[#00e676]',
    title: 'text-[#00e676]',
    badge: 'Calentamiento / Mecánica',
  },
  SCORING: {
    bar: 'border-l-sky-400',
    title: 'text-white',
    badge: 'Scoring / Partido',
  },
  DOUBLES: {
    bar: 'border-l-amber-400',
    title: 'text-amber-300',
    badge: 'Dobles y Checkouts',
  },
  CLOSE: {
    bar: 'border-l-slate-500',
    title: 'text-slate-200',
    badge: 'Cierre / Descanso',
  },
};

const DAY_SELECT_OPTIONS = ROUTINE_WEEK_PLANS.map((d) => ({
  value: String(d.dayIndex),
  label: d.isRestDay ? `${d.dayName} (Descanso activo)` : `${d.dayName} • 45 min (4 bloques)`,
}));

interface WeeklyRoutine45ViewProps {
  onLaunchPreset: (preset: RoutineDrillPreset) => void;
  onProgressChanged: () => void;
}

export const WeeklyRoutine45View: React.FC<WeeklyRoutine45ViewProps> = ({
  onLaunchPreset,
  onProgressChanged,
}) => {
  const todayDayIdx = useMemo(() => new Date().getDay(), []);
  const [selectedDayStr, setSelectedDayStr] = useState<string>(String(todayDayIdx));
  const [showFullWeekGrid, setShowFullWeekGrid] = useState(true);
  const [showMentalGuide, setShowMentalGuide] = useState(false);
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  // Cronómetro ligero para bloques libres (Agrupación / Calentamiento Torneo)
  const [activeTimerBlockId, setActiveTimerBlockId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const todayKey = useMemo(() => toLocalDateKey(), []);
  const selectedPlan = useMemo(
    () =>
      ROUTINE_WEEK_PLANS.find((d) => String(d.dayIndex) === selectedDayStr) ||
      ROUTINE_WEEK_PLANS[0],
    [selectedDayStr]
  );

  useEffect(() => {
    const st = loadTrainingState();
    setCompletedIds(st.routineCompletedBlocksByDate[todayKey] || []);
  }, [todayKey]);

  useEffect(() => {
    if (!activeTimerBlockId || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          SoundEngine.playGameShot();
          setActiveTimerBlockId(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTimerBlockId, secondsLeft]);

  const handleToggleBlock = (blockId: string) => {
    const updated = toggleRoutineBlockCompletion(todayKey, blockId);
    setCompletedIds(updated.routineCompletedBlocksByDate[todayKey] || []);
    onProgressChanged();
  };

  const startBlockTimer = (block: RoutineBlockItem) => {
    if (activeTimerBlockId === block.id) {
      setActiveTimerBlockId(null);
      setSecondsLeft(0);
      return;
    }
    setActiveTimerBlockId(block.id);
    setSecondsLeft((block.timerMinutes || block.minutes || 5) * 60);
  };

  const completedForDayCount = selectedPlan.blocks.filter((b) =>
    completedIds.includes(b.id)
  ).length;

  const fmtClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-5">
      {/* Encabezado del Plan 45 min */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-white">
              Rutina de Entrenamiento • 45 min por día
            </h2>
            <span className="px-2 py-0.5 rounded-md bg-[#07090e] border border-slate-800 text-[11px] font-mono text-[#00e676]">
              {completedForDayCount}/4 bloques
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Seis días estructurados por bloques (10m + 15m + 15m + 5m) y domingo de descanso para evitar fatiga de brazo.
          </p>
        </div>

        <div className="w-full sm:w-64">
          <SelectDropdown
            size="sm"
            value={selectedDayStr}
            onChange={setSelectedDayStr}
            options={DAY_SELECT_OPTIONS}
          />
        </div>
      </div>

      {/* 4 Bloques interactivos del día seleccionado */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {selectedPlan.blocks.map((block) => {
          const style = TONE_STYLES[block.tone];
          const isDone = completedIds.includes(block.id);
          const isTiming = activeTimerBlockId === block.id;

          return (
            <div
              key={block.id}
              className={`bg-[#07090e] border border-slate-800 border-l-4 ${style.bar} rounded-xl p-3.5 flex flex-col justify-between gap-3`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-mono uppercase">{block.slotLabel}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleBlock(block.id)}
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 transition ${
                      isDone
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-[#00e676]'
                        : 'bg-[#0f1422] border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Check className="w-3 h-3" />
                    {isDone ? 'Hecho' : 'Marcar'}
                  </button>
                </div>

                <h3 className={`text-sm font-bold ${style.title}`}>{block.title}</h3>
                <p className="text-xs text-slate-300">{block.subtitle}</p>
                <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
                  {block.howToPlay}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <span className="block text-[10px] text-slate-500">
                  Métrica: <strong className="text-slate-300 font-normal">{block.metricLabel}</strong>
                </span>

                {block.preset && (
                  <button
                    type="button"
                    onClick={() => onLaunchPreset(block.preset!)}
                    className="w-full py-2 px-3 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition"
                  >
                    <Play className="w-3.5 h-3.5 text-[#00e676] fill-current" />
                    Abrir ejercicio
                  </button>
                )}

                {!block.preset && block.timerMinutes && (
                  <button
                    type="button"
                    onClick={() => startBlockTimer(block)}
                    className={`w-full py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      isTiming
                        ? 'bg-emerald-500/15 border-[#00e676] text-[#00e676] font-mono'
                        : 'bg-[#0f1422] border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Timer className="w-3.5 h-3.5" />
                    {isTiming ? `${fmtClock(secondsLeft)} (Detener)` : `Cronómetro ${block.timerMinutes} min`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Grilla Semanal Completa (Lunes a Domingo) igual a la referencia visual */}
      <div className="bg-[#07090e] border border-slate-800 rounded-xl px-4 py-3">
        <button
          type="button"
          onClick={() => setShowFullWeekGrid((v) => !v)}
          className="w-full flex items-center justify-between text-xs text-slate-200 hover:text-white"
        >
          <span className="font-semibold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#00e676]" />
            Plan Semanal Completo (Lunes a Domingo • 270 min semanales)
          </span>
          {showFullWeekGrid ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        {showFullWeekGrid && (
          <div className="mt-3 pt-3 border-t border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3 w-24">Día</th>
                  <th className="py-2 px-2">Calent. (10m)</th>
                  <th className="py-2 px-2">Bloque 1 (15m)</th>
                  <th className="py-2 px-2">Bloque 2 (15m)</th>
                  <th className="py-2 pl-2">Cierre (5m)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {ROUTINE_WEEK_PLANS.map((day) => {
                  const isSelected = String(day.dayIndex) === selectedDayStr;
                  return (
                    <tr
                      key={day.dayName}
                      onClick={() => setSelectedDayStr(String(day.dayIndex))}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#0f1422]' : 'hover:bg-[#0f1422]/50'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-bold text-white whitespace-nowrap">
                        {day.dayName}
                        {day.dayIndex === todayDayIdx && (
                          <span className="ml-1.5 text-[10px] text-[#00e676] font-mono">Hoy</span>
                        )}
                      </td>
                      {day.blocks.map((b) => {
                        const st = TONE_STYLES[b.tone];
                        return (
                          <td key={b.id} className="py-2.5 px-2">
                            <div className={`border-l-2 ${st.bar} pl-2.5`}>
                              <span className={`block font-semibold ${st.title}`}>{b.title}</span>
                              <span className="block text-[11px] text-slate-400">{b.subtitle}</span>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Guía Mental y 5 Claves Pre-Tiro (colapsada en 1 línea) */}
      <div className="bg-[#07090e] border border-slate-800 rounded-xl px-4 py-3">
        <button
          type="button"
          onClick={() => setShowMentalGuide((v) => !v)}
          className="w-full flex items-center justify-between text-xs text-slate-200 hover:text-white"
        >
          <span className="font-semibold">
            5 Claves de Concentración, Rutina Pre-Tiro y Regla de la Fatiga
          </span>
          {showMentalGuide ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        {showMentalGuide && (
          <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {MENTAL_KEYS_AND_RULES.map((item) => (
              <div key={item.title} className="bg-[#0f1422] border border-slate-800 rounded-lg p-3">
                <strong className="text-xs text-white block">{item.title}</strong>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Registro Semanal de Progreso (Ciclo 12 semanas) */}
      <WeeklyProgressCyclePanel onSaved={onProgressChanged} />
    </div>
  );
};
