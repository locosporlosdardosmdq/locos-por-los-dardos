'use client';

import React, { useState } from 'react';
import { SelectDropdown } from '@/components/ui/CalmSelect';
import { OFFICIAL_CHECKOUT_TABLE } from '@/lib/constants';
import { SoundEngine } from '@/lib/sound-effects';
import { KeyDoubleKey, recordTrainingSession } from '@/lib/training-storage';
import { TrainingKeyDoubleCounter } from '@/lib/types';
import { Play, Undo2 } from 'lucide-react';
import { DrillSummaryBanner } from './DrillSummaryBanner';
import { Checkout121Keypad } from './Checkout121Keypad';

const START_TARGET_OPTIONS = [
  { value: '121', label: '121 puntos (Estándar Oficial)', description: '9 dardos por objetivo, sube +1 al cerrar' },
  { value: '101', label: '101 puntos (Intermedio)', description: 'Ideal para afianzar combinaciones T20/T19 + Doble' },
  { value: '81', label: '81 puntos (Accesible)', description: 'Rutas de 2 y 3 dardos hacia dobles principales' },
  { value: '61', label: '61 puntos (Iniciación)', description: 'Simple + Doble con 9 dardos de margen' },
];

const ROUND_LENGTH_OPTIONS = [
  { value: '5', label: '5 objetivos (Sesión rápida ~5 min)' },
  { value: '10', label: '10 objetivos (Estándar ~10 min)' },
  { value: '15', label: '15 objetivos (Sesión intensiva)' },
];

const PURE_KEY_DOUBLE_BY_SCORE: Record<number, KeyDoubleKey> = { 40: 'D20', 32: 'D16', 20: 'D10', 16: 'D8', 50: 'BULL' };
interface VisitSnapshot { remainingBefore: number; dartsLeftBefore: number; targetBefore: number; roundIndexBefore: number; }
interface Checkout121DrillProps {
  onSessionSaved: () => void;
  presetRounds?: number;
}

export const Checkout121Drill: React.FC<Checkout121DrillProps> = ({
  onSessionSaved,
  presetRounds,
}) => {
  const [startTargetStr, setStartTargetStr] = useState('121');
  const [totalRoundsStr, setTotalRoundsStr] = useState(String(presetRounds || 10));

  React.useEffect(() => {
    if (presetRounds) setTotalRoundsStr(String(presetRounds));
  }, [presetRounds]);

  const [isRunning, setIsRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState(0);
  const [currentTarget, setCurrentTarget] = useState(121);
  const [remaining, setRemaining] = useState(121);
  const [dartsLeft, setDartsLeft] = useState(9);
  const [roundIndex, setRoundIndex] = useState(1);
  const [closedTargets, setClosedTargets] = useState<number[]>([]);
  const [inputScore, setInputScore] = useState('');
  const [undoStack, setUndoStack] = useState<VisitSnapshot[]>([]);
  const [keyDoublesAcc, setKeyDoublesAcc] = useState<Partial<Record<KeyDoubleKey, TrainingKeyDoubleCounter>>>({});
  const [summary, setSummary] = useState<{
    highestClosed: number | null;
    closedCount: number;
    totalRounds: number;
  } | null>(null);

  const baseFloor = Number(startTargetStr) || 121;
  const totalRounds = Number(totalRoundsStr) || 10;
  const checkoutHint = remaining >= 2 && remaining <= 170 ? OFFICIAL_CHECKOUT_TABLE[remaining] : undefined;
  const canCheckoutThisVisit = Boolean(checkoutHint && checkoutHint !== 'SIN OPCIÓN');

  const addKeyDoubleStat = (
    acc: Partial<Record<KeyDoubleKey, TrainingKeyDoubleCounter>>,
    key: KeyDoubleKey,
    attempts: number,
    hits: number
  ) => {
    const prev = acc[key] || { attempts: 0, hits: 0 };
    return {
      ...acc,
      [key]: { attempts: prev.attempts + attempts, hits: prev.hits + hits },
    };
  };

  const handleStart = () => {
    const base = Number(startTargetStr) || 121;
    setCurrentTarget(base);
    setRemaining(base);
    setDartsLeft(9);
    setRoundIndex(1);
    setClosedTargets([]);
    setInputScore('');
    setUndoStack([]);
    setKeyDoublesAcc({});
    setSummary(null);
    setStartedAtMs(Date.now());
    setIsRunning(true);
  };

  const finishSession = (
    finalClosed: number[],
    finalDoubles: Partial<Record<KeyDoubleKey, TrainingKeyDoubleCounter>>,
    roundsPlayed: number
  ) => {
    const durationSeconds = Math.max(5, Math.round((Date.now() - startedAtMs) / 1000));
    const highestClosed = finalClosed.length > 0 ? Math.max(...finalClosed) : null;

    recordTrainingSession({
      game: 'CHECKOUT_121',
      durationSeconds,
      primaryMetric: highestClosed ?? 0,
      validForOfficialPB: highestClosed !== null,
      secondaryLabel:
        highestClosed !== null
          ? `Máximo cerrado: ${highestClosed} • ${finalClosed.length}/${roundsPlayed} cierres logrados`
          : `0/${roundsPlayed} cierres logrados (base ${baseFloor})`,
      keyDoublesDelta: finalDoubles,
    });

    setIsRunning(false);
    setSummary({
      highestClosed,
      closedCount: finalClosed.length,
      totalRounds: roundsPlayed,
    });
    onSessionSaved();
  };

  const advanceToNextRound = (
    nextTarget: number,
    nextClosed: number[],
    nextDoubles: Partial<Record<KeyDoubleKey, TrainingKeyDoubleCounter>>
  ) => {
    setInputScore('');
    if (roundIndex >= totalRounds) {
      finishSession(nextClosed, nextDoubles, totalRounds);
      return;
    }
    setRoundIndex((r) => r + 1);
    setCurrentTarget(nextTarget);
    setRemaining(nextTarget);
    setDartsLeft(9);
    setUndoStack([]);
  };

  const handleClosedWithDouble = (doubleUsed: KeyDoubleKey | 'OTHER') => {
    if (!isRunning || !canCheckoutThisVisit) return;
    if (doubleUsed === 'BULL') {
      SoundEngine.playBullseye();
    } else {
      SoundEngine.playGameShot();
    }

    let nextDoubles = { ...keyDoublesAcc };
    if (doubleUsed !== 'OTHER') {
      nextDoubles = addKeyDoubleStat(nextDoubles, doubleUsed, 1, 1);
      setKeyDoublesAcc(nextDoubles);
    }

    const nextClosed = [...closedTargets, currentTarget];
    setClosedTargets(nextClosed);
    advanceToNextRound(currentTarget + 1, nextClosed, nextDoubles);
  };

  const applyNonClosingVisit = (newRemaining: number) => {
    if (!isRunning) return;
    setUndoStack((prev) => [
      ...prev,
      {
        remainingBefore: remaining,
        dartsLeftBefore: dartsLeft,
        targetBefore: currentTarget,
        roundIndexBefore: roundIndex,
      },
    ]);

    let nextDoubles = { ...keyDoublesAcc };
    const pureKey = PURE_KEY_DOUBLE_BY_SCORE[remaining];
    if (pureKey) {
      // Si iniciaba la visita directo a un doble clave puro y no cerró, registra fallo en ese doble
      const missedAttempts = newRemaining === remaining ? 3 : 1;
      nextDoubles = addKeyDoubleStat(nextDoubles, pureKey, missedAttempts, 0);
      setKeyDoublesAcc(nextDoubles);
    }

    const nextDarts = dartsLeft - 3;
    setInputScore('');

    if (nextDarts <= 0) {
      SoundEngine.playBust();
      const dropTarget = Math.max(baseFloor, currentTarget - 1);
      advanceToNextRound(dropTarget, closedTargets, nextDoubles);
    } else {
      SoundEngine.playDartHit();
      setRemaining(newRemaining);
      setDartsLeft(nextDarts);
    }
  };

  const handleVisitScoreSubmit = (scored: number) => {
    if (scored < 0 || scored > 180) return;
    const after = remaining - scored;
    // Si se pasa o deja 1 (Bust en Double Out), queda con el puntaje previo pero consume los 3 dardos
    if (after <= 1) {
      applyNonClosingVisit(remaining);
      return;
    }
    applyNonClosingVisit(after);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setRemaining(last.remainingBefore);
    setDartsLeft(last.dartsLeftBefore);
    setCurrentTarget(last.targetBefore);
    setRoundIndex(last.roundIndexBefore);
    setUndoStack((prev) => prev.slice(0, -1));
  };

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            Checkout 121 • Cierres bajo Presión (9 dardos)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Tienes 9 dardos (3 visitas) para cerrar en doble. Si cierras, el objetivo sube +1; si se agotan los 9 dardos, baja 1 hasta el piso inicial.
          </p>
        </div>
        {isRunning && (
          <div className="flex items-center gap-2">
            {roundIndex > 1 && (
              <button
                type="button"
                onClick={() => finishSession(closedTargets, keyDoublesAcc, roundIndex - 1)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
              >
                Guardar y terminar
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsRunning(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-white transition-colors"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>

      {!isRunning ? (
        <div className="space-y-4">
          {summary && (
            <DrillSummaryBanner
              title={
                summary.highestClosed
                  ? `Sesión completada • Mayor cierre logrado: ${summary.highestClosed}`
                  : 'Sesión registrada en tu constancia diaria'
              }
              subtitle={`Objetivos cerrados en ≤ 9 dardos: ${summary.closedCount} de ${summary.totalRounds}`}
              repeatLabel="Nueva serie 121"
              onRepeat={handleStart}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectDropdown
              label="Objetivo inicial"
              value={startTargetStr}
              onChange={setStartTargetStr}
              options={START_TARGET_OPTIONS}
            />
            <SelectDropdown
              label="Duración de la sesión"
              value={totalRoundsStr}
              onChange={setTotalRoundsStr}
              options={ROUND_LENGTH_OPTIONS}
            />
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#00e676] text-[#07090e] text-sm font-bold hover:brightness-110 transition flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            Iniciar Checkout {startTargetStr}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#07090e] border border-slate-800 rounded-xl p-4">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Restante (Obj. {currentTarget})</span>
              <span className="text-3xl sm:text-4xl font-black text-white font-mono">{remaining}</span>
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Dardos disponibles</span>
              <span className="text-3xl sm:text-4xl font-black text-[#00e676] font-mono">{dartsLeft}</span>
              <span className="text-[11px] text-slate-400 block">Visita {(9 - dartsLeft) / 3 + 1} de 3</span>
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Ruta sugerida</span>
              <span className="text-base sm:text-lg font-bold text-[#00e676] font-mono block mt-1">
                {canCheckoutThisVisit ? checkoutHint : 'Preparar doble'}
              </span>
              <span className="text-[11px] text-slate-500 block">Objetivo {roundIndex}/{totalRounds}</span>
            </div>
            <div className="flex flex-col justify-between items-end">
              <span className="text-xs text-slate-400">Cerrados: <strong className="text-white font-mono">{closedTargets.length}</strong></span>
              <button
                type="button"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white disabled:opacity-40 flex items-center gap-1"
              >
                <Undo2 className="w-3.5 h-3.5" /> Deshacer
              </button>
            </div>
          </div>

          <Checkout121Keypad
            remaining={remaining}
            canCheckoutThisVisit={canCheckoutThisVisit}
            inputScore={inputScore}
            onInputScoreChange={setInputScore}
            onClosedWithDouble={handleClosedWithDouble}
            onApplyNonClosingRemaining={applyNonClosingVisit}
            onSubmitVisitScore={handleVisitScoreSubmit}
          />
        </div>
      )}
    </div>
  );
};
