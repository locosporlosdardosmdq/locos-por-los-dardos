'use client';

import React, { useMemo, useState } from 'react';
import { SelectDropdown } from '@/components/ui/CalmSelect';
import { SoundEngine } from '@/lib/sound-effects';
import { loadTrainingState, recordTrainingSession, toLocalDateKey } from '@/lib/training-storage';
import { Play, Undo2 } from 'lucide-react';
import { DrillSummaryBanner } from './DrillSummaryBanner';

const ROUNDS_OPTIONS = [
  { value: '7', label: '7 rondas (21 dardos • Clásico My Dart Training)', description: 'Computa para tu récord PB oficial de Highscore.' },
  { value: '10', label: '10 rondas (30 dardos • Serie extendida)', description: 'Mayor volumen para resistencia de scoring.' },
  { value: '15', label: '15 rondas (45 dardos • Bloque completo)', description: 'Ideal para sábado de volumen libre.' },
];

const LEGS_OPTIONS = [
  { value: '1', label: '1 serie (rápido)' },
  { value: '3', label: '3 series seguidas' },
  { value: '5', label: '5 series seguidas' },
];

interface HighscoreDrillProps {
  onSessionSaved: () => void;
}

export const HighscoreDrill: React.FC<HighscoreDrillProps> = ({ onSessionSaved }) => {
  const [roundsStr, setRoundsStr] = useState('7');
  const [legsStr, setLegsStr] = useState('1');
  const [isRunning, setIsRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState(0);

  const [currentLeg, setCurrentLeg] = useState(1);
  const [visits, setVisits] = useState<number[]>([]);
  const [completedLegsScores, setCompletedLegsScores] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const [summary, setSummary] = useState<{
    bestLegScore: number;
    avg3Darts: number;
    rounds: number;
    legsPlayed: number;
    officialPB: boolean;
  } | null>(null);

  const maxRounds = Number(roundsStr) || 7;
  const maxLegs = Number(legsStr) || 1;

  const state = useMemo(() => loadTrainingState(), [isRunning, summary]);
  const todayStats = useMemo(() => {
    const today = toLocalDateKey();
    const todayHs = state.sessions.filter((s) => s.game === 'HIGHSCORE' && s.localDate === today);
    const bestToday = todayHs.length ? Math.max(...todayHs.map((s) => s.primaryMetric)) : 0;
    return { bestToday, everPB: state.highscore7rBestScore || 0 };
  }, [state]);

  const currentScore = visits.reduce((a, v) => a + v, 0);
  const dartsThrown = visits.length * 3;
  const currentAvg = visits.length > 0 ? currentScore / visits.length : 0;
  const hiVisit = visits.length > 0 ? Math.max(...visits) : 0;
  const last3Avg = visits.length > 0 ? visits.slice(-3).reduce((a, v) => a + v, 0) / Math.min(3, visits.length) : 0;
  const last5Avg = visits.length > 0 ? visits.slice(-5).reduce((a, v) => a + v, 0) / Math.min(5, visits.length) : 0;

  const handleStart = () => {
    setCurrentLeg(1);
    setVisits([]);
    setCompletedLegsScores([]);
    setTyped('');
    setSummary(null);
    setStartedAtMs(Date.now());
    setIsRunning(true);
  };

  const submitVisit = (scoreVal: number) => {
    if (!isRunning || scoreVal < 0 || scoreVal > 180) return;
    const nextVisits = [...visits, scoreVal];
    setTyped('');

    if (nextVisits.length >= maxRounds) {
      const legTotal = nextVisits.reduce((a, v) => a + v, 0);
      const allLegs = [...completedLegsScores, legTotal];

      if (currentLeg >= maxLegs) {
        SoundEngine.playGameShot();
        const bestLegScore = Math.max(...allLegs);
        const avgAll = allLegs.reduce((a, b) => a + b, 0) / (allLegs.length * maxRounds);
        const durationSeconds = Math.max(5, Math.round((Date.now() - startedAtMs) / 1000));
        const officialPB = maxRounds === 7;

        recordTrainingSession({
          game: 'HIGHSCORE',
          durationSeconds,
          primaryMetric: bestLegScore,
          validForOfficialPB: officialPB,
          secondaryLabel: `${bestLegScore} pts en ${maxRounds} rondas (${avgAll.toFixed(1)} AVG)`,
        });

        setIsRunning(false);
        setSummary({
          bestLegScore,
          avg3Darts: avgAll,
          rounds: maxRounds,
          legsPlayed: allLegs.length,
          officialPB,
        });
        onSessionSaved();
        return;
      }

      SoundEngine.playGameShot();
      setCompletedLegsScores(allLegs);
      setCurrentLeg((l) => l + 1);
      setVisits([]);
      return;
    }

    SoundEngine.playDartHit();
    setVisits(nextVisits);
  };

  const handleDigit = (d: string) => {
    const candidate = `${typed}${d}`;
    if (Number(candidate) <= 180) setTyped(candidate);
  };

  const handleUndo = () => {
    if (visits.length === 0) return;
    setVisits((prev) => prev.slice(0, -1));
  };

  const KEYPAD_ROWS: Array<{ left: number; mid: [string, string, string]; right: number }> = [
    { left: 26, mid: ['1', '2', '3'], right: 60 },
    { left: 41, mid: ['4', '5', '6'], right: 85 },
    { left: 45, mid: ['7', '8', '9'], right: 100 },
  ];

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            Highscore • Puntaje Máximo por Rondas
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Sumá el mayor puntaje posible en una cantidad fija de visitas con atajos rápidos de scoring.
          </p>
        </div>
        {isRunning && (
          <button
            type="button"
            onClick={() => setIsRunning(false)}
            className="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-white"
          >
            Salir
          </button>
        )}
      </div>

      {!isRunning ? (
        <div className="space-y-4">
          {summary && (
            <DrillSummaryBanner
              title={`Highscore completado: ${summary.bestLegScore} puntos (${summary.avg3Darts.toFixed(1)} AVG)`}
              subtitle={`${summary.rounds} rondas • ${summary.legsPlayed} ${summary.legsPlayed === 1 ? 'serie' : 'series'}${
                summary.officialPB ? ' • Computado para tu récord PB oficial (7 rondas).' : ''
              }`}
              repeatLabel="Repetir Highscore"
              onRepeat={handleStart}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectDropdown
              label="Cantidad de rondas"
              value={roundsStr}
              onChange={setRoundsStr}
              options={ROUNDS_OPTIONS}
            />
            <SelectDropdown
              label="Cantidad de series (Legs)"
              value={legsStr}
              onChange={setLegsStr}
              options={LEGS_OPTIONS}
            />
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#00e676] text-[#07090e] text-sm font-bold hover:brightness-110 transition flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            Iniciar Highscore
          </button>
        </div>
      ) : (
        <div className="space-y-3 max-w-xl mx-auto">
          {/* Marcador superior estilo My Dart Training con sobriedad Calm UI */}
          <div className="bg-[#07090e] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="text-center">
              {maxLegs > 1 && (
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                  Serie {currentLeg} de {maxLegs}
                </span>
              )}
              <div className="text-4xl sm:text-5xl font-black text-white font-mono">
                {currentScore}
              </div>
              <span className="text-xs text-[#00e676] font-mono block mt-1">
                Mejor (Hoy / Histórico): {Math.max(todayStats.bestToday, currentScore)} /{' '}
                {Math.max(todayStats.everPB, currentScore)}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-slate-800/80 text-xs text-center">
              <div>
                <span className="text-slate-400 block">AVG</span>
                <strong className="text-white font-mono">{currentAvg.toFixed(1)}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Máx</span>
                <strong className="text-white font-mono">{hiVisit}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Ronda</span>
                <strong className="text-[#00e676] font-mono">
                  {visits.length + 1}/{maxRounds}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Dardos</span>
                <strong className="text-white font-mono">{dartsThrown}</strong>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/60 text-[11px] text-center text-slate-400">
              <span>Últ. 3: <strong className="text-slate-200 font-mono">{last3Avg.toFixed(1)}</strong></span>
              <span>Últ. 5: <strong className="text-slate-200 font-mono">{last5Avg.toFixed(1)}</strong></span>
              <span>140 / 180: <button type="button" onClick={() => submitVisit(140)} className="text-[#00e676] underline mr-1">140</button><button type="button" onClick={() => submitVisit(180)} className="text-[#00e676] underline">180</button></span>
            </div>
          </div>

          {/* Barra Deshacer + Visor numérico */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={visits.length === 0}
              onClick={handleUndo}
              className="h-11 rounded-xl bg-[#07090e] border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 disabled:opacity-40 flex items-center justify-center gap-1.5"
            >
              <Undo2 className="w-3.5 h-3.5" /> Deshacer
            </button>
            <div className="h-11 rounded-xl bg-[#07090e] border border-slate-700 flex items-center justify-center font-mono text-xl font-black text-white">
              {typed || <span className="text-slate-600 text-xs font-sans font-normal">Ingresar visita...</span>}
            </div>
          </div>

          {/* Teclado táctil 5 columnas con atajos laterales estilo My Dart Training */}
          <div className="space-y-2">
            {KEYPAD_ROWS.map((row) => (
              <div key={row.left} className="grid grid-cols-5 gap-2">
                <button
                  type="button"
                  onClick={() => submitVisit(row.left)}
                  className="h-13 py-3 rounded-xl bg-[#0b1320] border border-emerald-900/40 hover:border-[#00e676] text-emerald-300 font-mono font-bold text-base transition active:scale-95"
                >
                  {row.left}
                </button>
                {row.mid.map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => handleDigit(digit)}
                    className="h-13 py-3 rounded-xl bg-[#07090e] border border-slate-800 hover:border-slate-600 text-white font-mono font-bold text-lg transition active:scale-95"
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => submitVisit(row.right)}
                  className="h-13 py-3 rounded-xl bg-[#0b1320] border border-emerald-900/40 hover:border-[#00e676] text-[#00e676] font-mono font-bold text-base transition active:scale-95"
                >
                  {row.right}
                </button>
              </div>
            ))}

            <div className="grid grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => setTyped('')}
                className="col-span-2 py-3 rounded-xl bg-[#161015] border border-rose-900/40 hover:border-rose-700/70 text-rose-200 font-bold text-xs uppercase tracking-wider"
              >
                CLR
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="py-3 rounded-xl bg-[#07090e] border border-slate-800 hover:border-slate-600 text-white font-mono font-bold text-lg"
              >
                0
              </button>
              {typed ? (
                <button
                  type="button"
                  onClick={() => submitVisit(Number(typed))}
                  className="col-span-2 py-3 rounded-xl bg-[#00e676] text-[#07090e] font-black text-sm hover:brightness-110"
                >
                  Anotar {typed}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => submitVisit(0)}
                  className="col-span-2 py-3 rounded-xl bg-[#0b1a14] border border-emerald-800/50 hover:border-[#00e676] text-emerald-300 font-bold text-xs"
                >
                  Sin puntos (0)
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
