'use client';

import React, { useState } from 'react';
import { CalmCheckboxRow } from '@/components/ui/CalmSelect';
import { SoundEngine } from '@/lib/sound-effects';
import {
  KeyDoubleKey,
  loadTrainingState,
  recordTrainingSession,
} from '@/lib/training-storage';
import { TrainingKeyDoubleCounter } from '@/lib/types';
import { Play, Undo2 } from 'lucide-react';
import { DrillSummaryBanner } from './DrillSummaryBanner';
import { Bobs27SheetCollapsible } from './Bobs27SheetCollapsible';

interface Bobs27Target {
  label: string;
  doublePoints: number; // puntos por cada dardo acertado (D1=2 .. D20=40, Bull=50)
  keyDouble?: KeyDoubleKey;
}

const BOBS27_TARGETS: Bobs27Target[] = [
  ...Array.from({ length: 20 }, (_, idx) => {
    const n = idx + 1;
    const keyMap: Record<number, KeyDoubleKey> = {
      20: 'D20',
      16: 'D16',
      10: 'D10',
      8: 'D8',
    };
    return {
      label: `D${n}`,
      doublePoints: n * 2,
      keyDouble: keyMap[n],
    };
  }),
  { label: 'Bull', doublePoints: 50, keyDouble: 'BULL' },
];

interface VisitStep {
  targetIndex: number;
  hits: 0 | 1 | 2 | 3;
  deltaScore: number;
  scoreAfter: number;
}

interface Bobs27DrillProps {
  onSessionSaved: () => void;
  focusDoubleHint?: KeyDoubleKey;
}

export const Bobs27Drill: React.FC<Bobs27DrillProps> = ({
  onSessionSaved,
  focusDoubleHint,
}) => {
  const [practiceNoElimination, setPracticeNoElimination] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState<number>(0);
  const [steps, setSteps] = useState<VisitStep[]>([]);
  const [summary, setSummary] = useState<{
    finalScore: number;
    survived: boolean;
    reachedLabel: string;
    totalHits: number;
    totalDarts: number;
    officialPBValid: boolean;
  } | null>(null);

  const currentIndex = steps.length;
  const currentScore = steps.length > 0 ? steps[steps.length - 1].scoreAfter : 27;
  const currentTarget = BOBS27_TARGETS[currentIndex] || BOBS27_TARGETS[BOBS27_TARGETS.length - 1];
  const pbBest = loadTrainingState().bobs27BestScore;

  const handleStart = () => {
    setSteps([]);
    setSummary(null);
    setStartedAtMs(Date.now());
    setIsRunning(true);
  };

  const finalizeRun = (finalSteps: VisitStep[], survived: boolean) => {
    const durationSeconds = Math.max(5, Math.round((Date.now() - startedAtMs) / 1000));
    const finalScore = finalSteps.length ? finalSteps[finalSteps.length - 1].scoreAfter : 27;
    const totalHits = finalSteps.reduce((acc, s) => acc + s.hits, 0);
    const totalDarts = finalSteps.length * 3;
    const lastIdx = Math.max(0, finalSteps.length - 1);
    const reachedLabel = BOBS27_TARGETS[lastIdx]?.label || 'D1';

    const keyDoublesDelta: Partial<Record<KeyDoubleKey, TrainingKeyDoubleCounter>> = {};
    for (const st of finalSteps) {
      const kd = BOBS27_TARGETS[st.targetIndex]?.keyDouble;
      if (kd) {
        const prev = keyDoublesDelta[kd] || { attempts: 0, hits: 0 };
        keyDoublesDelta[kd] = {
          attempts: prev.attempts + 3,
          hits: prev.hits + st.hits,
        };
      }
    }

    const officialPBValid = survived && !practiceNoElimination && finalScore >= 0;

    recordTrainingSession({
      game: 'BOBS_27',
      durationSeconds,
      primaryMetric: finalScore,
      validForOfficialPB: officialPBValid,
      secondaryLabel: survived
        ? `Completado hasta Bull • ${totalHits}/${totalDarts} dobles (${Math.round((totalHits / Math.max(1, totalDarts)) * 100)}%)`
        : `Eliminado en ${reachedLabel} • ${totalHits}/${totalDarts} dobles`,
      keyDoublesDelta,
    });

    setIsRunning(false);
    setSummary({
      finalScore,
      survived,
      reachedLabel,
      totalHits,
      totalDarts,
      officialPBValid,
    });
    onSessionSaved();
  };

  const handleRecordHits = (hits: 0 | 1 | 2 | 3) => {
    if (!isRunning || currentIndex >= BOBS27_TARGETS.length) return;
    const target = BOBS27_TARGETS[currentIndex];
    const deltaScore = hits === 0 ? -target.doublePoints : hits * target.doublePoints;
    const scoreAfter = currentScore + deltaScore;

    const nextSteps: VisitStep[] = [
      ...steps,
      {
        targetIndex: currentIndex,
        hits,
        deltaScore,
        scoreAfter,
      },
    ];

    // Eliminación estándar si cae por debajo de 0
    if (scoreAfter < 0 && !practiceNoElimination) {
      SoundEngine.playBust();
      finalizeRun(nextSteps, false);
      return;
    }

    // Último objetivo completado (Bull)
    if (currentIndex + 1 >= BOBS27_TARGETS.length) {
      SoundEngine.playGameShot();
      finalizeRun(nextSteps, scoreAfter >= 0);
      return;
    }

    if (target.keyDouble === 'BULL' && hits > 0) {
      SoundEngine.playBullseye();
    } else {
      SoundEngine.playDartHit();
    }
    setSteps(nextSteps);
  };

  const handleUndo = () => {
    if (!isRunning || steps.length === 0) return;
    setSteps((prev) => prev.slice(0, -1));
  };

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            Bob&apos;s 27 • Progresión de Dobles (D1 a Bull)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Inicias en 27 pts y tiras 3 dardos por cada doble. Si aciertas sumas el valor de cada doble metido; si fallas los 3, restas el doble.
          </p>
        </div>
        {isRunning && (
          <button
            type="button"
            onClick={() => setIsRunning(false)}
            className="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
          >
            Cancelar rutina
          </button>
        )}
      </div>

      {!isRunning ? (
        <div className="space-y-4">
          {summary && (
            <DrillSummaryBanner
              positive={summary.survived}
              title={
                summary.survived
                  ? `¡Rutina completada hasta el Bull con ${summary.finalScore} pts!`
                  : `Fin de ronda en ${summary.reachedLabel} (${summary.finalScore} pts)`
              }
              subtitle={`Precisión global: ${summary.totalHits} de ${summary.totalDarts} dardos (${Math.round(
                (summary.totalHits / Math.max(1, summary.totalDarts)) * 100
              )}%)${
                summary.officialPBValid
                  ? ' • Computado para tu récord PB oficial.'
                  : ' • Guardado en tu constancia diaria.'
              }`}
              repeatLabel="Repetir Bob's 27"
              onRepeat={handleStart}
            />
          )}

          <div className="bg-[#07090e] border border-slate-800 rounded-lg px-3.5 py-1">
            <CalmCheckboxRow
              checked={practiceNoElimination}
              onChange={setPracticeNoElimination}
              label="Modo Práctica Completa (sin eliminación al bajar de 0)"
              description="Permite recorrer los 21 objetivos hasta el Bull para sumar práctica en todos los dobles. El récord PB oficial solo cuenta rondas sin eliminación."
            />
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#00e676] text-[#07090e] text-sm font-bold hover:brightness-110 transition flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            Iniciar Bob&apos;s 27
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Tira compacta de progreso D1..Bull */}
          <div className="flex flex-wrap gap-1">
            {BOBS27_TARGETS.map((t, idx) => {
              const doneStep = steps[idx];
              const isCurrent = idx === currentIndex;
              const isFocus = t.keyDouble && t.keyDouble === focusDoubleHint;
              return (
                <span
                  key={t.label}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                    isCurrent
                      ? 'bg-[#00e676] text-[#07090e] border-[#00e676] font-bold'
                      : doneStep
                      ? doneStep.hits > 0
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-slate-900 text-slate-500 border-slate-800'
                      : isFocus
                      ? 'bg-[#07090e] text-slate-200 border-slate-600'
                      : 'bg-[#07090e] text-slate-500 border-slate-800/80'
                  }`}
                >
                  {t.label}
                </span>
              );
            })}
          </div>

          {/* Marcador central de bajo estrés visual */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#07090e] border border-slate-800 rounded-xl p-4">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                Objetivo actual ({currentIndex + 1}/21)
              </span>
              <span className="text-3xl sm:text-4xl font-black text-[#00e676] font-mono">
                {currentTarget.label}
              </span>
              <span className="text-xs text-slate-400 block mt-0.5">
                Valor: {currentTarget.doublePoints} pts por dardo
              </span>
            </div>

            <div>
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                Puntaje acumulado
              </span>
              <span
                className={`text-3xl sm:text-4xl font-black font-mono ${
                  currentScore < 0 ? 'text-amber-400' : 'text-white'
                }`}
              >
                {currentScore}
              </span>
              <span className="text-xs text-slate-400 block mt-0.5">
                Si fallas los 3: {currentScore - currentTarget.doublePoints} pts
              </span>
            </div>

            <div className="col-span-2 sm:col-span-1 flex sm:flex-col justify-between sm:justify-center items-center sm:items-end border-t sm:border-t-0 border-slate-800 pt-2 sm:pt-0">
              <span className="text-xs text-slate-400">
                Aciertos:{' '}
                <strong className="text-white font-mono">
                  {steps.reduce((a, s) => a + s.hits, 0)}/{steps.length * 3}
                </strong>
              </span>
              <button
                type="button"
                disabled={steps.length === 0}
                onClick={handleUndo}
                className="mt-0 sm:mt-2 px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white hover:border-slate-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Deshacer visita
              </button>
            </div>
          </div>

          {/* Botonera táctil 2x2 estilo My Dart Training con sobriedad Calm UI */}
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>
                ¿Cuántos dardos entraron en <strong className="text-white">{currentTarget.label}</strong>?
              </span>
              <span>
                Tu Mejor (PB): <strong className="text-slate-200 font-mono">{pbBest ?? '—'}</strong>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {([1, 2, 3, 0] as const).map((h) => {
                const delta = h === 0 ? -currentTarget.doublePoints : h * currentTarget.doublePoints;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => handleRecordHits(h)}
                    className={`min-h-[108px] px-3 rounded-xl border text-center transition active:scale-[0.99] flex flex-col items-center justify-center ${
                      h === 0
                        ? 'bg-[#161015] border-rose-900/40 hover:border-rose-700/70 text-rose-200'
                        : 'bg-[#07090e] border-slate-700 hover:border-[#00e676] text-white'
                    }`}
                  >
                    <span className="block text-2xl font-black font-mono">
                      {h === 0 ? 'Sin acierto' : h}
                    </span>
                    <span
                      className={`block text-xs font-mono mt-1 ${
                        h === 0 ? 'text-slate-400' : 'text-[#00e676]'
                      }`}
                    >
                      {delta > 0 ? `+${delta}` : delta} pts
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <Bobs27SheetCollapsible
            targets={BOBS27_TARGETS}
            steps={steps}
            currentIndex={currentIndex}
          />
        </div>
      )}
    </div>
  );
};
