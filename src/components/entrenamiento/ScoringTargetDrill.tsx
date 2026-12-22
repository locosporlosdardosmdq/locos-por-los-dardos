'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { SelectDropdown } from '@/components/ui/CalmSelect';
import { SoundEngine } from '@/lib/sound-effects';
import { loadTrainingState, recordTrainingSession } from '@/lib/training-storage';
import { Play, Undo2 } from 'lucide-react';
import { DrillSummaryBanner } from './DrillSummaryBanner';

type ScoringHitKind = 'SINGLE' | 'DOUBLE' | 'TRIPLE' | 'MISS';

const TARGET_OPTIONS = [
  { value: '20', label: 'Segmento 20 (Clásico 100 dardos al 20)', description: 'Simple = 1 pt · Doble = 2 pts · Triple = 3 pts. Computa PB en 100 dardos.' },
  { value: '19', label: 'Segmento 19', description: 'Entrenamiento de soporte inferior (Simple 1 · Doble 2 · Triple 3).' },
  { value: '18', label: 'Segmento 18', description: 'Consistencia lateral derecha (Simple 1 · Doble 2 · Triple 3).' },
  { value: '17', label: 'Segmento 17', description: 'Sector bajo para rutas combinadas.' },
  { value: '16', label: 'Segmento 16', description: 'Agrupación sobre sector izquierdo.' },
  { value: '15', label: 'Segmento 15', description: 'Sector clave para cierres y Cricket.' },
  { value: 'ALT_20_19', label: 'T20 y T19 alternados (Cover Shot: 2 al 20 + 1 al 19)', description: 'Rutina Jueves 45m: los primeros 2 dardos al 20 y el 3° dardo al 19.' },
  { value: 'BULL', label: 'Bull central (25 = 1 pt · D-Bull 50 = 2 pts)', description: 'Precisión al centro para calentamiento y cierres.' },
];

const DARTS_COUNT_OPTIONS = [
  { value: '100', label: '100 dardos (Estándar Oficial • 33 visitas + 1)' },
  { value: '99', label: '99 dardos (33 visitas completas • Ideal Cover Shot)' },
  { value: '60', label: '60 dardos (20 visitas • Sesión media)' },
  { value: '30', label: '30 dardos (10 visitas • Bloque rápido 5 min)' },
];

interface ThrowEntry {
  kind: ScoringHitKind;
  pts: number;
  tag: string;
}

interface ScoringTargetDrillProps {
  onSessionSaved: () => void;
  presetTarget?: string;
  presetDarts?: number;
}

export const ScoringTargetDrill: React.FC<ScoringTargetDrillProps> = ({
  onSessionSaved,
  presetTarget,
  presetDarts,
}) => {
  const [target, setTarget] = useState<string>(presetTarget || '20');
  const [dartsLimitStr, setDartsLimitStr] = useState<string>(String(presetDarts || 100));
  const [isRunning, setIsRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState(0);
  const [throwsList, setThrowsList] = useState<ThrowEntry[]>([]);
  const [summary, setSummary] = useState<{
    points: number;
    darts: number;
    singles: number;
    doubles: number;
    triples: number;
    misses: number;
    officialPB: boolean;
  } | null>(null);

  useEffect(() => {
    if (presetTarget) setTarget(presetTarget);
    if (presetDarts) setDartsLimitStr(String(presetDarts));
  }, [presetTarget, presetDarts]);

  const dartsLimit = Number(dartsLimitStr) || 100;
  const best100Pts = useMemo(() => loadTrainingState().scoring100BestPoints, [isRunning, summary]);

  const stats = useMemo(() => {
    let points = 0;
    let singles = 0;
    let doubles = 0;
    let triples = 0;
    let misses = 0;
    for (const t of throwsList) {
      points += t.pts;
      if (t.kind === 'SINGLE') singles++;
      else if (t.kind === 'DOUBLE') doubles++;
      else if (t.kind === 'TRIPLE') triples++;
      else misses++;
    }
    return { points, singles, doubles, triples, misses };
  }, [throwsList]);

  const remainingDarts = Math.max(0, dartsLimit - throwsList.length);
  const dartInVisit = (throwsList.length % 3) + 1; // 1, 2 o 3
  const activeSectorLabel =
    target === 'ALT_20_19'
      ? dartInVisit === 3
        ? '19 (3° dardo Cover)'
        : `20 (${dartInVisit}° dardo)`
      : target === 'BULL'
      ? 'Bull (25 / 50)'
      : target;

  const handleStart = () => {
    setThrowsList([]);
    setSummary(null);
    setStartedAtMs(Date.now());
    setIsRunning(true);
  };

  const handleThrow = (kind: ScoringHitKind) => {
    if (!isRunning || remainingDarts <= 0) return;
    const pts = kind === 'TRIPLE' ? 3 : kind === 'DOUBLE' ? 2 : kind === 'SINGLE' ? 1 : 0;
    const sectorShort = target === 'ALT_20_19' ? (dartInVisit === 3 ? '19' : '20') : target === 'BULL' ? 'B' : target;
    const tag =
      kind === 'MISS'
        ? '—'
        : target === 'BULL'
        ? kind === 'DOUBLE'
          ? 'DBull'
          : '25'
        : `${kind === 'TRIPLE' ? 'T' : kind === 'DOUBLE' ? 'D' : 'S'}${sectorShort}`;

    const nextList = [...throwsList, { kind, pts, tag }];

    if (nextList.length >= dartsLimit) {
      SoundEngine.playGameShot();
      const durationSeconds = Math.max(5, Math.round((Date.now() - startedAtMs) / 1000));
      const finalPoints = stats.points + pts;
      const officialPB = target === '20' && dartsLimit === 100;

      recordTrainingSession({
        game: 'SCORING_TARGET',
        durationSeconds,
        primaryMetric: finalPoints,
        validForOfficialPB: officialPB,
        secondaryLabel: `${dartsLimit} dardos a ${target === 'ALT_20_19' ? 'T20/T19' : target}: ${finalPoints} pts`,
      });

      setThrowsList(nextList);
      setIsRunning(false);
      setSummary({
        points: finalPoints,
        darts: dartsLimit,
        singles: stats.singles + (kind === 'SINGLE' ? 1 : 0),
        doubles: stats.doubles + (kind === 'DOUBLE' ? 1 : 0),
        triples: stats.triples + (kind === 'TRIPLE' ? 1 : 0),
        misses: stats.misses + (kind === 'MISS' ? 1 : 0),
        officialPB,
      });
      onSessionSaved();
      return;
    }

    if (kind !== 'MISS') {
      if (target === 'BULL' && kind === 'DOUBLE') SoundEngine.playBullseye();
      else SoundEngine.playDartHit();
    }
    setThrowsList(nextList);
  };

  const handleUndo = () => {
    if (throwsList.length === 0) return;
    setThrowsList((prev) => prev.slice(0, -1));
  };

  const visitBarsLeft = Math.min(3 - ((throwsList.length) % 3), remainingDarts);

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            Scoring por Segmento • 100 Dardos al Objetivo
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Sumá 1 pt por simple, 2 pts por doble y 3 pts por triple para medir consistencia pura de agrupación.
          </p>
        </div>
        {isRunning && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={throwsList.length === 0}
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
              title={`Serie completada: ${summary.points} puntos en ${summary.darts} dardos`}
              subtitle={`Triples: ${summary.triples} • Dobles: ${summary.doubles} • Simples: ${summary.singles} • Fallos: ${summary.misses}${
                summary.officialPB ? ' • Computado para tu récord PB oficial (100 al 20).' : ''
              }`}
              repeatLabel="Repetir serie"
              onRepeat={handleStart}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectDropdown
              label="Número / Segmento objetivo"
              value={target}
              onChange={setTarget}
              options={TARGET_OPTIONS}
            />
            <SelectDropdown
              label="Cantidad de dardos"
              value={dartsLimitStr}
              onChange={setDartsLimitStr}
              options={DARTS_COUNT_OPTIONS}
            />
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#00e676] text-[#07090e] text-sm font-bold hover:brightness-110 transition flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            Iniciar Scoring ({dartsLimit} dardos)
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Cabecera estilo My Dart Training con estética Calm Sport UI */}
          <div className="bg-[#07090e] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm text-slate-400">Objetivo activo:</span>
              <span className="text-2xl sm:text-3xl font-black text-[#00e676] font-mono">
                {activeSectorLabel}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2 text-center pt-2 border-t border-slate-800/80">
              <div>
                <span className="text-[11px] text-slate-400 block">Puntos</span>
                <strong className="text-lg font-black text-[#00e676] font-mono">{stats.points}</strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Simples</span>
                <strong className="text-lg font-bold text-white font-mono">{stats.singles}</strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Dobles</span>
                <strong className="text-lg font-bold text-white font-mono">{stats.doubles}</strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Triples</span>
                <strong className="text-lg font-bold text-white font-mono">{stats.triples}</strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Fallos</span>
                <strong className="text-lg font-bold text-slate-400 font-mono">{stats.misses}</strong>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800/80">
              <span className="text-slate-300">
                Dardos restantes:{' '}
                <strong className="text-[#00e676] font-mono text-sm">{remainingDarts}</strong>
              </span>
              <span className="font-mono text-[#00e676] tracking-widest font-black">
                {'I'.repeat(visitBarsLeft)}
                <span className="text-slate-700">{'I'.repeat(Math.max(0, 3 - visitBarsLeft))}</span>
              </span>
            </div>
          </div>

          {/* Tira de últimos impactos */}
          <div className="bg-[#07090e] border border-slate-800 rounded-xl px-3.5 py-2 flex items-center gap-2 overflow-x-auto text-xs">
            <span className="text-slate-400 whitespace-nowrap">Últimos tiros:</span>
            {throwsList.length === 0 ? (
              <span className="text-slate-600">Esperando primer dardo...</span>
            ) : (
              throwsList.slice(-12).map((th, idx) => (
                <span
                  key={idx}
                  className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                    th.kind === 'TRIPLE'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-[#00e676] font-bold'
                      : th.kind === 'MISS'
                      ? 'bg-slate-900 border-slate-800 text-slate-500'
                      : 'bg-[#0f1422] border-slate-700 text-slate-200'
                  }`}
                >
                  {th.tag}
                </span>
              ))
            )}
          </div>

          {/* Grilla táctil 2x2 de 1 toque */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleThrow('SINGLE')}
              className="min-h-[112px] rounded-xl bg-[#07090e] border border-slate-700 hover:border-[#00e676] text-white font-bold text-lg transition active:scale-[0.99] flex flex-col items-center justify-center"
            >
              <span>{target === 'BULL' ? '25 (Outer Bull)' : 'Simple'}</span>
              <span className="text-xs text-[#00e676] font-mono mt-0.5">+1 punto</span>
            </button>
            <button
              type="button"
              onClick={() => handleThrow('DOUBLE')}
              className="min-h-[112px] rounded-xl bg-[#07090e] border border-slate-700 hover:border-[#00e676] text-white font-bold text-lg transition active:scale-[0.99] flex flex-col items-center justify-center"
            >
              <span>{target === 'BULL' ? 'Bull (50 Central)' : 'Doble'}</span>
              <span className="text-xs text-[#00e676] font-mono mt-0.5">+2 puntos</span>
            </button>
            {target !== 'BULL' ? (
              <button
                type="button"
                onClick={() => handleThrow('TRIPLE')}
                className="min-h-[112px] rounded-xl bg-[#07090e] border border-slate-700 hover:border-[#00e676] text-white font-bold text-lg transition active:scale-[0.99] flex flex-col items-center justify-center"
              >
                <span>Triple</span>
                <span className="text-xs text-[#00e676] font-mono mt-0.5">+3 puntos</span>
              </button>
            ) : (
              <div className="min-h-[112px] rounded-xl bg-[#07090e]/50 border border-slate-800/60 text-slate-600 text-xs flex items-center justify-center px-3 text-center">
                Bull solo admite 25 o D-Bull (50)
              </div>
            )}
            <button
              type="button"
              onClick={() => handleThrow('MISS')}
              className="min-h-[112px] rounded-xl bg-[#161015] border border-rose-900/40 hover:border-rose-700/70 text-rose-200 font-bold text-lg transition active:scale-[0.99] flex flex-col items-center justify-center"
            >
              <span>Fallo (Miss)</span>
              <span className="text-xs text-slate-400 font-mono mt-0.5">0 puntos</span>
            </button>
          </div>

          {/* Bloque inferior Tu Mejor Marca */}
          <div className="bg-[#07090e] border border-slate-800 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
            <span className="text-slate-400">Tu Mejor Marca (100 dardos al 20):</span>
            <strong className="text-white font-mono">
              {best100Pts !== null ? `${best100Pts} pts` : 'Sin marca oficial aún'}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
};
