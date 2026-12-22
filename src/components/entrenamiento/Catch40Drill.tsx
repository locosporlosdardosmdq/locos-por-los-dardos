'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { SelectDropdown } from '@/components/ui/CalmSelect';
import { OFFICIAL_CHECKOUT_TABLE } from '@/lib/constants';
import { SoundEngine } from '@/lib/sound-effects';
import { loadTrainingState, recordTrainingSession } from '@/lib/training-storage';
import { Play, Undo2 } from 'lucide-react';
import { DrillSummaryBanner } from './DrillSummaryBanner';

export type Catch40Mode = 'CLASSIC_61_100' | 'ROUTINE_RANDOM_15' | 'FIRST_HALF' | 'SECOND_HALF';

const CATCH40_MODE_OPTIONS: Array<{ value: Catch40Mode; label: string; description: string }> = [
  {
    value: 'CLASSIC_61_100',
    label: 'Clásico (61 a 100 • 40 cierres, máx. 6 dardos)',
    description: '2 dardos = 3 pts (en 99: 3 dardos = 3 pts) · 3 dardos = 2 pts · 4 a 6 dardos = 1 pt. Computa PB.',
  },
  {
    value: 'ROUTINE_RANDOM_15',
    label: 'Rutina 45m: Aleatorio 61–100 (15 objetivos)',
    description: 'Selección aleatoria entre 61 y 100 para el bloque de 15 minutos del miércoles.',
  },
  {
    value: 'FIRST_HALF',
    label: 'Tramo inicial (61 a 80 • 20 cierres)',
    description: 'Enfoque en combinaciones de simple + doble y triple + doble bajo.',
  },
  {
    value: 'SECOND_HALF',
    label: 'Tramo alto (81 a 100 • 20 cierres)',
    description: 'Enfoque en Bull, T19/T20 + doble y rutas de presión.',
  },
];

function buildCatchTargets(mode: Catch40Mode): number[] {
  if (mode === 'FIRST_HALF') return Array.from({ length: 20 }, (_, i) => 61 + i);
  if (mode === 'SECOND_HALF') return Array.from({ length: 20 }, (_, i) => 81 + i);
  const full = Array.from({ length: 40 }, (_, i) => 61 + i);
  if (mode === 'ROUTINE_RANDOM_15') {
    const shuffled = [...full].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 15);
  }
  return full;
}

function pointsForCatch40(target: number, dartsUsed: 2 | 3 | 4 | 5 | 6 | 0): number {
  if (dartsUsed === 0) return 0;
  // 99 no tiene checkout en 2 dardos: cerrarlo en 3 dardos otorga los 3 pts máximos oficiales de Catch 40
  if (target === 99) {
    return dartsUsed === 3 ? 3 : 1;
  }
  if (dartsUsed === 2) return 3;
  if (dartsUsed === 3) return 2;
  return 1;
}

interface CatchStep {
  target: number;
  dartsUsed: 0 | 2 | 3 | 4 | 5 | 6;
  pointsEarned: number;
}

interface Catch40DrillProps {
  onSessionSaved: () => void;
  presetMode?: Catch40Mode;
}

export const Catch40Drill: React.FC<Catch40DrillProps> = ({ onSessionSaved, presetMode }) => {
  const [mode, setMode] = useState<Catch40Mode>(presetMode || 'CLASSIC_61_100');
  const [targets, setTargets] = useState<number[]>(() => buildCatchTargets('CLASSIC_61_100'));
  const [isRunning, setIsRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState(0);
  const [steps, setSteps] = useState<CatchStep[]>([]);
  const [summary, setSummary] = useState<{
    points: number;
    finishes: number;
    total: number;
    officialPB: boolean;
  } | null>(null);

  useEffect(() => {
    if (presetMode) setMode(presetMode);
  }, [presetMode]);

  const saved = useMemo(() => loadTrainingState(), [isRunning, summary]);
  const currentIdx = steps.length;
  const currentTarget = targets[Math.min(currentIdx, targets.length - 1)] || 61;
  const suggestedRoute = OFFICIAL_CHECKOUT_TABLE[currentTarget] || '';
  const totalPoints = steps.reduce((a, s) => a + s.pointsEarned, 0);
  const finishesMade = steps.filter((s) => s.dartsUsed > 0).length;

  const handleStart = () => {
    setTargets(buildCatchTargets(mode));
    setSteps([]);
    setSummary(null);
    setStartedAtMs(Date.now());
    setIsRunning(true);
  };

  const handleOutcome = (dartsUsed: 0 | 2 | 3 | 4 | 5 | 6) => {
    if (!isRunning || currentIdx >= targets.length) return;
    const pts = pointsForCatch40(currentTarget, dartsUsed);
    const nextSteps = [...steps, { target: currentTarget, dartsUsed, pointsEarned: pts }];

    if (nextSteps.length >= targets.length) {
      SoundEngine.playGameShot();
      const durationSeconds = Math.max(5, Math.round((Date.now() - startedAtMs) / 1000));
      const finalPoints = totalPoints + pts;
      const finalFinishes = finishesMade + (dartsUsed > 0 ? 1 : 0);
      const officialPB = mode === 'CLASSIC_61_100';

      recordTrainingSession({
        game: 'CATCH_40',
        durationSeconds,
        primaryMetric: finalPoints,
        catch40Finishes: finalFinishes,
        validForOfficialPB: officialPB,
        secondaryLabel: `${finalPoints} pts • ${finalFinishes}/${targets.length} cierres (61–100)`,
      });

      setSteps(nextSteps);
      setIsRunning(false);
      setSummary({
        points: finalPoints,
        finishes: finalFinishes,
        total: targets.length,
        officialPB,
      });
      onSessionSaved();
      return;
    }

    if (dartsUsed > 0) SoundEngine.playDartHit();
    else SoundEngine.playBust();
    setSteps(nextSteps);
  };

  const handleUndo = () => {
    if (steps.length === 0) return;
    setSteps((prev) => prev.slice(0, -1));
  };

  const DART_BUTTONS: Array<{ darts: 2 | 3 | 4 | 5 | 6 | 0; label: string }> = [
    { darts: 2, label: '2 dardos' },
    { darts: 4, label: '4 dardos' },
    { darts: 6, label: '6 dardos' },
    { darts: 3, label: '3 dardos' },
    { darts: 5, label: '5 dardos' },
    { darts: 0, label: 'No cerró' },
  ];

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            Catch 40 • Checkouts de 61 a 100
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Máximo 6 dardos (2 visitas) por objetivo. Registrá en 1 clic con cuántos dardos cerraste.
          </p>
        </div>
        {isRunning && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={steps.length === 0}
              onClick={handleUndo}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white disabled:opacity-40 flex items-center gap-1.5"
            >
              <Undo2 className="w-3.5 h-3.5" /> Deshacer
            </button>
            <button
              type="button"
              onClick={() => setIsRunning(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-white"
            >
              Salir
            </button>
          </div>
        )}
      </div>

      {!isRunning ? (
        <div className="space-y-4">
          {summary && (
            <DrillSummaryBanner
              title={`Catch 40 finalizado: ${summary.points} puntos (${summary.finishes}/${summary.total} cierres)`}
              subtitle={`Efectividad de cierre: ${Math.round((summary.finishes / Math.max(1, summary.total)) * 100)}%${
                summary.officialPB ? ' • Computado para tu récord PB oficial.' : ''
              }`}
              repeatLabel="Nueva partida Catch 40"
              onRepeat={handleStart}
            />
          )}

          <div className="max-w-lg">
            <SelectDropdown
              label="Modo de juego"
              value={mode}
              onChange={(v) => setMode(v as Catch40Mode)}
              options={CATCH40_MODE_OPTIONS}
            />
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#00e676] text-[#07090e] text-sm font-bold hover:brightness-110 transition flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            Iniciar Catch 40
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Marcador estilo My Dart Training con estética Calm Sport UI */}
          <div className="bg-[#07090e] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="text-center">
              <span className="text-[11px] uppercase tracking-wider text-slate-400">
                Objetivo {currentIdx + 1} de {targets.length}
              </span>
              <div className="text-4xl sm:text-5xl font-black text-white font-mono mt-0.5">
                {currentTarget}
              </div>
              <span className="inline-block mt-1 text-sm font-bold font-mono text-[#00e676]">
                {suggestedRoute}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800/80 text-xs">
              <div className="flex items-center justify-between bg-[#0f1422] border border-slate-800 rounded-lg px-3 py-2">
                <span className="text-slate-400">Puntos</span>
                <strong className="text-white font-mono">
                  {totalPoints}{' '}
                  <span className="text-slate-400 font-normal">
                    (Mejor: {saved.catch40BestPoints ?? '—'})
                  </span>
                </strong>
              </div>
              <div className="flex items-center justify-between bg-[#0f1422] border border-slate-800 rounded-lg px-3 py-2">
                <span className="text-slate-400">Cierres logrados</span>
                <strong className="text-white font-mono">
                  {finishesMade}{' '}
                  <span className="text-slate-400 font-normal">
                    (Mejor: {saved.catch40BestFinishes ?? '—'})
                  </span>
                </strong>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-center text-slate-300 font-medium">
              ¿Cerraste {currentTarget} en máximo 6 dardos?
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {DART_BUTTONS.map(({ darts, label }) => {
                const disabledFor99 = currentTarget === 99 && darts === 2;
                const pts = pointsForCatch40(currentTarget, darts);
                const isMiss = darts === 0;
                return (
                  <button
                    key={darts}
                    type="button"
                    disabled={disabledFor99}
                    onClick={() => handleOutcome(darts)}
                    className={`min-h-[88px] rounded-xl border font-bold transition active:scale-[0.99] flex flex-col items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed ${
                      isMiss
                        ? 'bg-[#161015] border-rose-900/40 hover:border-rose-700/70 text-rose-200'
                        : 'bg-[#07090e] border-slate-700 hover:border-[#00e676] text-white'
                    }`}
                  >
                    <span className="text-base sm:text-lg font-bold">{label}</span>
                    <span className={`text-[11px] font-mono mt-0.5 ${isMiss ? 'text-slate-400' : 'text-[#00e676]'}`}>
                      {disabledFor99 ? 'Mín. 3 dardos' : `+${pts} ${pts === 1 ? 'pt' : 'pts'}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
