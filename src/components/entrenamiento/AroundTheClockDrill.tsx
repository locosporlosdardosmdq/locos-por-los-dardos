'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { SelectDropdown } from '@/components/ui/CalmSelect';
import { SoundEngine } from '@/lib/sound-effects';
import {
  AroundClockMode,
  AroundClockSegment,
  KeyDoubleKey,
  loadTrainingState,
  recordTrainingSession,
} from '@/lib/training-storage';
import { TrainingKeyDoubleCounter } from '@/lib/types';
import { Play, Undo2 } from 'lucide-react';
import { DrillSummaryBanner } from './DrillSummaryBanner';

const SEGMENT_OPTIONS: Array<{ value: AroundClockSegment; label: string; description: string }> = [
  { value: 'SINGLES', label: 'Simples (1 al 20 + Bull)', description: 'Cualquier sector del número objetivo.' },
  { value: 'DOUBLES', label: 'Dobles (D1 a D20 + Bull)', description: 'Anillo doble externo + Bull central. Alimenta tu Mapa de Dobles.' },
  { value: 'TRIPLES', label: 'Triples (T1 a T20 + Bull)', description: 'Anillo triple interno para máxima precisión.' },
  { value: 'HARD_DOUBLES', label: 'Dobles difíciles (D1 a D14 menos usados)', description: 'Bloque específico de la Rutina 45m (D1, D3, D5, D7, D9, D11, D13, D14).' },
  { value: 'FAVORITE_DOUBLES', label: 'Dobles clave (D20, D16, D10, D8 + Bull)', description: 'Cierre positivo de 5 objetivos principales.' },
];

const MODE_OPTIONS: Array<{ value: AroundClockMode; label: string; description: string }> = [
  { value: 'UNTIL_HIT', label: 'Hasta acertar el objetivo (Dardo a dardo)', description: 'Avanzás al siguiente número apenas acertás (estilo My Dart Training). Computa PB en Simples.' },
  { value: 'THREE_DARTS_PER_TARGET', label: '3 dardos fijos por objetivo', description: 'Tirás 3 dardos a cada objetivo, registrás cuántos entraron (0 a 3) y avanzás siempre.' },
  { value: 'ONE_DART_PER_TARGET', label: '1 dardo por objetivo', description: '1 solo tiro por número de principio a fin (ronda rápida).' },
  { value: 'THREE_DARTS_AT_LEAST_ONCE', label: 'Visita de 3 dardos: acertar al menos 1 vez', description: 'Tirás la mano completa de 3 dardos; avanzás si metés 1, 2 o 3.' },
  { value: 'THREE_DARTS_AT_LEAST_TWICE', label: 'Visita de 3 dardos: acertar al menos 2 veces', description: 'Exigencia media: requiere meter ≥ 2 dardos en la misma visita para avanzar.' },
  { value: 'THREE_DARTS_ALL_THREE', label: 'Visita de 3 dardos: acertar los 3 dardos', description: 'Exigencia élite: los 3 dardos de la visita dentro del objetivo.' },
];

interface TargetSpec {
  label: string;
  keyDouble?: KeyDoubleKey;
}

function buildTargets(segment: AroundClockSegment): TargetSpec[] {
  const kdMap: Record<number, KeyDoubleKey> = { 8: 'D8', 10: 'D10', 16: 'D16', 20: 'D20' };
  if (segment === 'HARD_DOUBLES') return [1, 2, 3, 5, 7, 9, 11, 13, 14].map((n) => ({ label: `D${n}` }));
  if (segment === 'FAVORITE_DOUBLES') {
    return [...(['D20', 'D16', 'D10', 'D8'] as KeyDoubleKey[]).map((k): TargetSpec => ({ label: k, keyDouble: k })), { label: 'Bull', keyDouble: 'BULL' }];
  }
  const p = segment === 'DOUBLES' ? 'D' : segment === 'TRIPLES' ? 'T' : '';
  return [
    ...Array.from({ length: 20 }, (_, i) => ({ label: `${p}${i + 1}`, keyDouble: segment === 'DOUBLES' ? kdMap[i + 1] : undefined })),
    { label: 'Bull', keyDouble: segment === 'DOUBLES' ? 'BULL' : undefined },
  ];
}

interface ActionSnapshot {
  targetIndex: number;
  dartsThrown: number;
  totalHits: number;
  dartInVisit: 1 | 2 | 3;
}

interface AroundTheClockDrillProps {
  onSessionSaved: () => void;
  presetSegment?: AroundClockSegment;
  presetMode?: AroundClockMode;
}

export const AroundTheClockDrill: React.FC<AroundTheClockDrillProps> = ({
  onSessionSaved,
  presetSegment,
  presetMode,
}) => {
  const [segment, setSegment] = useState<AroundClockSegment>(presetSegment || 'DOUBLES');
  const [mode, setMode] = useState<AroundClockMode>(presetMode || 'UNTIL_HIT');
  const [isRunning, setIsRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState(0);

  const [targetIndex, setTargetIndex] = useState(0);
  const [dartsThrown, setDartsThrown] = useState(0);
  const [totalHits, setTotalHits] = useState(0);
  const [dartInVisit, setDartInVisit] = useState<1 | 2 | 3>(1);
  const [history, setHistory] = useState<ActionSnapshot[]>([]);
  const [keyDoublesAcc, setKeyDoublesAcc] = useState<Partial<Record<KeyDoubleKey, TrainingKeyDoubleCounter>>>({});
  const [summary, setSummary] = useState<{
    darts: number;
    hits: number;
    pct: number;
    officialPB: boolean;
  } | null>(null);

  useEffect(() => {
    if (presetSegment) setSegment(presetSegment);
    if (presetMode) setMode(presetMode);
  }, [presetSegment, presetMode]);

  const targets = useMemo(() => buildTargets(segment), [segment]);
  const pbDarts = useMemo(() => loadTrainingState().aroundClockBestDarts, [isRunning, summary]);
  const isSingleDartInput = mode === 'UNTIL_HIT' || mode === 'ONE_DART_PER_TARGET';

  const currentTarget = targets[Math.min(targetIndex, targets.length - 1)];
  const openTargets = Math.max(0, targets.length - targetIndex);
  const nextThree = targets.slice(targetIndex + 1, targetIndex + 4).map((t) => t.label);
  const hitPct = dartsThrown > 0 ? Math.round((totalHits / dartsThrown) * 100) : 0;

  const handleStart = () => {
    setTargetIndex(0);
    setDartsThrown(0);
    setTotalHits(0);
    setDartInVisit(1);
    setHistory([]);
    setKeyDoublesAcc({});
    setSummary(null);
    setStartedAtMs(Date.now());
    setIsRunning(true);
  };

  const finishDrill = (
    finalDarts: number,
    finalHits: number,
    kdDelta: Partial<Record<KeyDoubleKey, TrainingKeyDoubleCounter>>
  ) => {
    const durationSeconds = Math.max(5, Math.round((Date.now() - startedAtMs) / 1000));
    const officialPB = segment === 'SINGLES' && mode === 'UNTIL_HIT' && targets.length === 21;
    const pct = finalDarts > 0 ? Math.round((finalHits / finalDarts) * 100) : 0;
    const segLabel = SEGMENT_OPTIONS.find((s) => s.value === segment)?.label.split(' ')[0] || segment;

    recordTrainingSession({
      game: 'AROUND_CLOCK',
      durationSeconds,
      primaryMetric: mode === 'UNTIL_HIT' ? finalDarts : finalHits,
      validForOfficialPB: officialPB,
      aroundClockMode: mode,
      secondaryLabel: `Reloj ${segLabel}: ${finalHits}/${finalDarts} aciertos (${pct}%)`,
      keyDoublesDelta: Object.keys(kdDelta).length > 0 ? kdDelta : undefined,
    });

    setIsRunning(false);
    setSummary({ darts: finalDarts, hits: finalHits, pct, officialPB });
    onSessionSaved();
  };

  const pushSnapshot = () => {
    setHistory((prev) => [...prev, { targetIndex, dartsThrown, totalHits, dartInVisit }]);
  };

  const addKd = (kd: KeyDoubleKey | undefined, attempts: number, hits: number) => {
    if (!kd) return keyDoublesAcc;
    const prev = keyDoublesAcc[kd] || { attempts: 0, hits: 0 };
    const next = { ...keyDoublesAcc, [kd]: { attempts: prev.attempts + attempts, hits: prev.hits + hits } };
    setKeyDoublesAcc(next);
    return next;
  };

  const handleSingleDart = (hit: boolean) => {
    if (!isRunning) return;
    pushSnapshot();
    const nextDarts = dartsThrown + 1;
    const nextHits = totalHits + (hit ? 1 : 0);
    const nextKd = addKd(currentTarget.keyDouble, 1, hit ? 1 : 0);
    const advances = mode === 'ONE_DART_PER_TARGET' ? true : hit;
    const nextIdx = advances ? targetIndex + 1 : targetIndex;

    if (nextIdx >= targets.length) {
      SoundEngine.playGameShot();
      finishDrill(nextDarts, nextHits, nextKd);
      return;
    }

    if (hit) {
      if (currentTarget.label === 'Bull') SoundEngine.playBullseye();
      else SoundEngine.playDartHit();
    }
    setDartsThrown(nextDarts);
    setTotalHits(nextHits);
    setTargetIndex(nextIdx);
    setDartInVisit((d) => (d === 3 ? 1 : ((d + 1) as 1 | 2 | 3)));
  };

  const handleVisitHits = (hitsInVisit: 0 | 1 | 2 | 3) => {
    if (!isRunning) return;
    pushSnapshot();
    const nextDarts = dartsThrown + 3;
    const nextHits = totalHits + hitsInVisit;
    const nextKd = addKd(currentTarget.keyDouble, 3, hitsInVisit);

    const requiredHits =
      mode === 'THREE_DARTS_PER_TARGET'
        ? 0
        : mode === 'THREE_DARTS_AT_LEAST_ONCE'
        ? 1
        : mode === 'THREE_DARTS_AT_LEAST_TWICE'
        ? 2
        : 3;

    const advances = hitsInVisit >= requiredHits;
    const nextIdx = advances ? targetIndex + 1 : targetIndex;

    if (nextIdx >= targets.length) {
      SoundEngine.playGameShot();
      finishDrill(nextDarts, nextHits, nextKd);
      return;
    }

    if (hitsInVisit > 0) SoundEngine.playDartHit();
    setDartsThrown(nextDarts);
    setTotalHits(nextHits);
    setTargetIndex(nextIdx);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setTargetIndex(last.targetIndex);
    setDartsThrown(last.dartsThrown);
    setTotalHits(last.totalHits);
    setDartInVisit(last.dartInVisit);
    setHistory((prev) => prev.slice(0, -1));
  };

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            Vuelta al Reloj (Round the World)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Seleccioná segmento y modalidad de avance estilo My Dart Training con registro al dardo.
          </p>
        </div>
        {isRunning && (
          <div className="flex items-center gap-2">
            <button type="button" disabled={history.length === 0} onClick={handleUndo} className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white disabled:opacity-40 flex items-center gap-1.5">
              <Undo2 className="w-3.5 h-3.5" /> Deshacer
            </button>
            <button type="button" onClick={() => setIsRunning(false)} className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-white">
              Salir
            </button>
          </div>
        )}
      </div>

      {!isRunning ? (
        <div className="space-y-4">
          {summary && (
            <DrillSummaryBanner
              title={`Recorrido finalizado: ${summary.hits}/${summary.darts} dardos (${summary.pct}%)`}
              subtitle={
                summary.officialPB
                  ? `Completado en ${summary.darts} dardos • Computado para tu récord PB oficial.`
                  : 'Sesión guardada en tu constancia diaria del ámbito Entrenamiento.'
              }
              repeatLabel="Repetir recorrido"
              onRepeat={handleStart}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectDropdown
              label="Segmentos objetivo"
              value={segment}
              onChange={(v) => setSegment(v as AroundClockSegment)}
              options={SEGMENT_OPTIONS}
            />
            <SelectDropdown
              label="Modo de avance"
              value={mode}
              onChange={(v) => setMode(v as AroundClockMode)}
              options={MODE_OPTIONS}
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
          {/* Panel superior limpio inspirado en My Dart Training */}
          <div className="bg-[#07090e] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="text-center">
              <span className="text-[11px] uppercase tracking-wider text-slate-400">
                Objetivo actual ({targetIndex + 1}/{targets.length})
              </span>
              <div className="text-4xl sm:text-5xl font-black text-white font-mono mt-0.5">
                {currentTarget.label}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-800/80 text-xs">
              <div>
                <span className="text-slate-400 block">Aciertos / Dardos</span>
                <strong className="text-white font-mono text-sm">
                  {totalHits} / {dartsThrown} <span className="text-[#00e676]">({hitPct}%)</span>
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Objetivos abiertos</span>
                <strong className="text-white font-mono text-sm">{openTargets}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Tu Mejor (PB Reloj)</span>
                <strong className="text-slate-200 font-mono text-sm">
                  {pbDarts !== null ? `${pbDarts} dardos` : '—'}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Próximos 3 objetivos</span>
                <strong className="text-slate-300 font-mono text-sm">
                  {nextThree.length > 0 ? nextThree.join(' · ') : 'Cierre final'}
                </strong>
              </div>
            </div>
          </div>

          {isSingleDartInput ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <span>
                  Lanzando: <strong className="text-white font-mono">Dardo {dartInVisit} de 3</strong>
                </span>
                <span>1 toque por dardo</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleSingleDart(true)}
                  className="min-h-[150px] sm:min-h-[180px] rounded-xl bg-[#07090e] border border-slate-700 hover:border-[#00e676] text-white font-bold text-xl transition active:scale-[0.99] flex flex-col items-center justify-center gap-1"
                >
                  <span className="text-[#00e676] text-2xl font-black">Acierto</span>
                  <span className="text-xs text-slate-400 font-normal">Hit en {currentTarget.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSingleDart(false)}
                  className="min-h-[150px] sm:min-h-[180px] rounded-xl bg-[#161015] border border-rose-900/40 hover:border-rose-700/70 text-slate-200 font-bold text-xl transition active:scale-[0.99] flex flex-col items-center justify-center gap-1"
                >
                  <span className="text-rose-300 text-2xl font-black">Fallo</span>
                  <span className="text-xs text-slate-400 font-normal">Miss</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-400">
                ¿Cuántos dardos de esta visita entraron en <strong className="text-white">{currentTarget.label}</strong>?
              </p>
              <div className="grid grid-cols-2 gap-3">
                {([1, 2, 3, 0] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => handleVisitHits(h)}
                    className={`min-h-[104px] rounded-xl border font-bold transition active:scale-[0.99] flex flex-col items-center justify-center ${
                      h === 0
                        ? 'bg-[#161015] border-rose-900/40 hover:border-rose-700/70 text-rose-200'
                        : 'bg-[#07090e] border-slate-700 hover:border-[#00e676] text-white'
                    }`}
                  >
                    <span className="text-2xl font-black font-mono">
                      {h === 0 ? 'Sin acierto' : h}
                    </span>
                    <span className="text-xs text-slate-400 font-normal mt-0.5">
                      {h === 0 ? '0 de 3 dardos' : `${h} ${h === 1 ? 'acierto' : 'aciertos'} en la visita`}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
