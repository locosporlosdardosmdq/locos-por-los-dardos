'use client';

import React, { useState } from 'react';
import { SelectDropdown } from '@/components/ui/CalmSelect';
import { SoundEngine } from '@/lib/sound-effects';
import { AroundClockMode, KeyDoubleKey, recordTrainingSession } from '@/lib/training-storage';
import { TrainingKeyDoubleCounter } from '@/lib/types';
import { Play, Undo2 } from 'lucide-react';
import { DrillSummaryBanner } from './DrillSummaryBanner';

const CLOCK_MODE_OPTIONS = [
  { value: 'SINGLES' as AroundClockMode, label: 'Estándar Oficial (1 al 20 + Bull)', description: 'Cada número acertado avanza +1 objetivo. Computa para tu récord PB oficial.' },
  { value: 'DOUBLES' as AroundClockMode, label: 'Solo Dobles (D1 a D20 + Bull)', description: 'Exige el anillo doble de cada número; alimenta tu Mapa de Dobles Clave.' },
  { value: 'FAST_ADVANCE' as AroundClockMode, label: 'Avance Rápido (Simple +1, Doble +2, Triple +3 + Bull)', description: 'Variante dinámica de club premiando dobles y triples.' },
];

const CLOCK_TARGETS = [...Array.from({ length: 20 }, (_, i) => String(i + 1)), 'Bull'];
const KEY_DOUBLE_AT_INDEX: Record<number, KeyDoubleKey> = { 7: 'D8', 9: 'D10', 15: 'D16', 19: 'D20', 20: 'BULL' };
interface ClockVisitStep { targetIndexBefore: number; advancedCount: number; dartsUsed: 1 | 2 | 3; }
interface AroundTheClockDrillProps { onSessionSaved: () => void; }

export const AroundTheClockDrill: React.FC<AroundTheClockDrillProps> = ({
  onSessionSaved,
}) => {
  const [mode, setMode] = useState<AroundClockMode>('SINGLES');
  const [isRunning, setIsRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState(0);
  const [steps, setSteps] = useState<ClockVisitStep[]>([]);
  const [pendingFinalAdvance, setPendingFinalAdvance] = useState<number | null>(null);
  const [summary, setSummary] = useState<{
    totalDarts: number;
    mode: AroundClockMode;
    officialPBValid: boolean;
  } | null>(null);

  const currentIndex = steps.reduce((acc, s) => acc + s.advancedCount, 0);
  const totalDartsSoFar = steps.reduce((acc, s) => acc + s.dartsUsed, 0);
  const remainingTargets = Math.max(0, CLOCK_TARGETS.length - currentIndex);
  const currentLabel =
    CLOCK_TARGETS[Math.min(currentIndex, CLOCK_TARGETS.length - 1)];

  const handleStart = () => {
    setSteps([]);
    setPendingFinalAdvance(null);
    setSummary(null);
    setStartedAtMs(Date.now());
    setIsRunning(true);
  };

  const finalizeClock = (finalSteps: ClockVisitStep[]) => {
    const durationSeconds = Math.max(5, Math.round((Date.now() - startedAtMs) / 1000));
    const totalDarts = finalSteps.reduce((acc, s) => acc + s.dartsUsed, 0);

    const keyDoublesDelta: Partial<Record<KeyDoubleKey, TrainingKeyDoubleCounter>> = {};
    if (mode === 'DOUBLES') {
      for (const st of finalSteps) {
        if (st.advancedCount === 0) {
          const kd = KEY_DOUBLE_AT_INDEX[st.targetIndexBefore];
          if (kd) {
            const prev = keyDoublesDelta[kd] || { attempts: 0, hits: 0 };
            keyDoublesDelta[kd] = { attempts: prev.attempts + 3, hits: prev.hits };
          }
        } else {
          for (let offset = 0; offset < st.advancedCount; offset++) {
            const idx = st.targetIndexBefore + offset;
            const kd = KEY_DOUBLE_AT_INDEX[idx];
            if (kd) {
              const prev = keyDoublesDelta[kd] || { attempts: 0, hits: 0 };
              const estAttempts = st.advancedCount === 1 ? st.dartsUsed : 1;
              keyDoublesDelta[kd] = {
                attempts: prev.attempts + estAttempts,
                hits: prev.hits + 1,
              };
            }
          }
        }
      }
    }

    const officialPBValid = mode === 'SINGLES';
    const modeName =
      mode === 'SINGLES' ? 'Estándar' : mode === 'DOUBLES' ? 'Solo Dobles' : 'Avance Rápido';

    recordTrainingSession({
      game: 'AROUND_CLOCK',
      durationSeconds,
      primaryMetric: totalDarts,
      validForOfficialPB: officialPBValid,
      aroundClockMode: mode,
      secondaryLabel: `1..20 + Bull (${modeName}) en ${totalDarts} dardos (${finalSteps.length} visitas)`,
      keyDoublesDelta: mode === 'DOUBLES' ? keyDoublesDelta : undefined,
    });

    setIsRunning(false);
    setPendingFinalAdvance(null);
    setSummary({
      totalDarts,
      mode,
      officialPBValid,
    });
    onSessionSaved();
  };

  const handleVisitAdvance = (adv: number) => {
    if (!isRunning) return;
    const clampedAdv = Math.min(adv, remainingTargets);
    if (currentIndex + clampedAdv >= CLOCK_TARGETS.length) {
      // Llega al cierre en Bull: preguntar en 1 clic con cuál dardo (1°, 2° o 3°) cerró para exactitud al dardo
      setPendingFinalAdvance(clampedAdv);
      return;
    }

    SoundEngine.playDartHit();
    setSteps((prev) => [
      ...prev,
      {
        targetIndexBefore: currentIndex,
        advancedCount: clampedAdv,
        dartsUsed: 3,
      },
    ]);
  };

  const confirmFinalDartUsed = (dartsUsed: 1 | 2 | 3) => {
    if (pendingFinalAdvance === null) return;
    SoundEngine.playBullseye();
    SoundEngine.playGameShot();
    const finalSteps: ClockVisitStep[] = [
      ...steps,
      {
        targetIndexBefore: currentIndex,
        advancedCount: pendingFinalAdvance,
        dartsUsed,
      },
    ];
    finalizeClock(finalSteps);
  };

  const handleUndo = () => {
    if (pendingFinalAdvance !== null) {
      setPendingFinalAdvance(null);
      return;
    }
    if (steps.length === 0) return;
    setSteps((prev) => prev.slice(0, -1));
  };

  const maxStepPerVisit = mode === 'FAST_ADVANCE' ? Math.min(6, remainingTargets) : Math.min(3, remainingTargets);
  const visitButtons = Array.from({ length: maxStepPerVisit + 1 }, (_, i) => i);

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            Vuelta al Reloj • Secuencia 1 al 20 + Bull
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Recorre todos los sectores en orden en la menor cantidad total de dardos posible.
          </p>
        </div>
        {isRunning && (
          <button
            type="button"
            onClick={() => {
              setPendingFinalAdvance(null);
              setIsRunning(false);
            }}
            className="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-white transition-colors"
          >
            Cancelar rutina
          </button>
        )}
      </div>

      {!isRunning ? (
        <div className="space-y-4">
          {summary && (
            <DrillSummaryBanner
              title={`¡Reloj completado en ${summary.totalDarts} dardos!`}
              subtitle={`Promedio: ${(summary.totalDarts / 21).toFixed(2)} dardos por objetivo${
                summary.officialPBValid
                  ? ' • Computado para tu récord PB oficial.'
                  : ' • Guardado en tu progreso diario.'
              }`}
              repeatLabel="Repetir Reloj"
              onRepeat={handleStart}
            />
          )}

          <div className="max-w-md">
            <SelectDropdown
              label="Variante de Vuelta al Reloj"
              value={mode}
              onChange={(v) => setMode(v as AroundClockMode)}
              options={CLOCK_MODE_OPTIONS}
            />
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#00e676] text-[#07090e] text-sm font-bold hover:brightness-110 transition flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            Iniciar Vuelta al Reloj
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Tira visual 1..20 + Bull */}
          <div className="flex flex-wrap gap-1">
            {CLOCK_TARGETS.map((lbl, idx) => {
              const display = mode === 'DOUBLES' && lbl !== 'Bull' ? `D${lbl}` : lbl;
              const cls =
                idx === currentIndex
                  ? 'bg-[#00e676] text-[#07090e] border-[#00e676] font-bold'
                  : idx < currentIndex
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-[#07090e] text-slate-500 border-slate-800';
              return (
                <span key={lbl} className={`px-2 py-0.5 rounded text-[11px] font-mono border ${cls}`}>
                  {display}
                </span>
              );
            })}
          </div>

          {/* Marcador central */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#07090e] border border-slate-800 rounded-xl p-4">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                Apuntar a ({currentIndex + 1}/21)
              </span>
              <span className="text-3xl sm:text-4xl font-black text-[#00e676] font-mono">
                {mode === 'DOUBLES' && currentLabel !== 'Bull' ? `D${currentLabel}` : currentLabel}
              </span>
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                Total dardos lanzados
              </span>
              <span className="text-3xl sm:text-4xl font-black text-white font-mono">
                {totalDartsSoFar}
              </span>
              <span className="text-xs text-slate-400 block">Restan {remainingTargets} objetivos</span>
            </div>
            <div className="col-span-2 sm:col-span-1 flex sm:flex-col justify-between sm:justify-center items-center sm:items-end border-t sm:border-t-0 border-slate-800 pt-2 sm:pt-0">
              <span className="text-xs text-slate-400">
                Visitas: <strong className="text-white font-mono">{steps.length}</strong>
              </span>
              <button
                type="button"
                disabled={steps.length === 0 && pendingFinalAdvance === null}
                onClick={handleUndo}
                className="mt-0 sm:mt-2 px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white disabled:opacity-40 flex items-center gap-1.5"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Deshacer
              </button>
            </div>
          </div>

          {pendingFinalAdvance !== null ? (
            <div className="bg-[#07090e] border border-[#00e676]/40 rounded-xl p-4 space-y-2.5">
              <p className="text-xs font-semibold text-emerald-300">
                ¡Bull final alcanzado! ¿Con cuál dardo de esta visita cerraste el Bull?
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {([1, 2, 3] as const)
                  .filter((d) => d >= (mode === 'FAST_ADVANCE' ? 1 : pendingFinalAdvance))
                  .map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => confirmFinalDartUsed(d)}
                      className="py-3.5 px-3 rounded-xl bg-[#00e676] text-[#07090e] font-bold text-sm hover:brightness-110 transition"
                    >
                      {d}° Dardo ({totalDartsSoFar + d} total)
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs text-slate-400 mb-2">¿Cuántos objetivos avanzaste en esta visita de 3 dardos?</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {visitButtons.map((adv) => {
                  const nextIdx = currentIndex + adv;
                  const nextLbl = nextIdx < CLOCK_TARGETS.length ? CLOCK_TARGETS[nextIdx] : '';
                  const nextTargetText =
                    nextIdx >= CLOCK_TARGETS.length
                      ? '¡Cierra Bull!'
                      : `Pasa a ${mode === 'DOUBLES' && nextLbl !== 'Bull' ? `D${nextLbl}` : nextLbl}`;
                  return (
                    <button
                      key={adv}
                      type="button"
                      onClick={() => handleVisitAdvance(adv)}
                      className={`py-4 px-3 rounded-xl border text-center transition active:scale-[0.98] ${
                        adv === 0
                          ? 'bg-[#07090e] border-slate-800 hover:border-slate-600 text-slate-200'
                          : 'bg-[#07090e] border-slate-700 hover:border-[#00e676] text-white'
                      }`}
                    >
                      <span className="block text-xl font-black font-mono">
                        {adv === 0 ? '0 Aciertos' : `+${adv} ${adv === 1 ? 'Objetivo' : 'Objetivos'}`}
                      </span>
                      <span className={`block text-xs font-mono mt-1 ${adv === 0 ? 'text-slate-500' : 'text-[#00e676]'}`}>
                        {adv === 0 ? `Sigue en ${currentLabel}` : nextTargetText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
