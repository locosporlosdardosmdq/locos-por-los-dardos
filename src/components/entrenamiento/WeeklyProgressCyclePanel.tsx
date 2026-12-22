'use client';

import React, { useMemo, useState } from 'react';
import { SelectDropdown } from '@/components/ui/CalmSelect';
import {
  WeeklyProgressLogEntry,
  loadTrainingState,
  saveWeeklyCycleLogEntry,
  toLocalDateKey,
} from '@/lib/training-storage';
import { ChevronDown, ChevronUp, Save } from 'lucide-react';

const WEEK_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: `Semana ${i + 1} del ciclo`,
}));

interface WeeklyProgressCyclePanelProps {
  onSaved?: () => void;
}

export const WeeklyProgressCyclePanel: React.FC<WeeklyProgressCyclePanelProps> = ({
  onSaved,
}) => {
  const [open, setOpen] = useState(false);
  const [selectedWeekStr, setSelectedWeekStr] = useState('1');
  const [notesInput, setNotesInput] = useState('');
  const [avg501Input, setAvg501Input] = useState('');
  const [checkoutPctInput, setCheckoutPctInput] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [savedMsg, setSavedMsg] = useState(false);

  const state = useMemo(() => loadTrainingState(), [refreshTick, open]);
  const selectedWeek = Number(selectedWeekStr) || 1;
  const existingEntry = state.weeklyCycleLogs.find((w) => w.weekNumber === selectedWeek);

  const handleSelectWeek = (val: string) => {
    setSelectedWeekStr(val);
    const wNum = Number(val) || 1;
    const found = state.weeklyCycleLogs.find((w) => w.weekNumber === wNum);
    setNotesInput(found?.notes || '');
    setAvg501Input(found?.avg501 !== null && found?.avg501 !== undefined ? String(found.avg501) : '');
    setCheckoutPctInput(
      found?.checkoutPct !== null && found?.checkoutPct !== undefined ? String(found.checkoutPct) : ''
    );
    setSavedMsg(false);
  };

  const handleSaveWeekSnapshot = () => {
    const entry: WeeklyProgressLogEntry = {
      weekNumber: selectedWeek,
      dateLabel: existingEntry?.dateLabel || toLocalDateKey(),
      scoring100Pts: state.scoring100BestPoints,
      bobs27Best: state.bobs27BestScore,
      checkout121Max: state.checkout121BestTarget,
      avg501: avg501Input.trim() ? Number(avg501Input) || null : existingEntry?.avg501 ?? null,
      checkoutPct: checkoutPctInput.trim()
        ? Number(checkoutPctInput) || null
        : existingEntry?.checkoutPct ?? null,
      notes: notesInput.trim() || 'Marcas consolidadas desde Centro de Entrenamiento',
      updatedAt: new Date().toISOString(),
    };
    saveWeeklyCycleLogEntry(entry);
    setRefreshTick((t) => t + 1);
    setSavedMsg(true);
    onSaved?.();
  };

  return (
    <div className="bg-[#07090e] border border-slate-800 rounded-xl px-4 py-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between text-xs text-slate-200 hover:text-white transition"
      >
        <span className="font-semibold">
          Registro Semanal de Progreso • Ciclo de 12 Semanas ({state.weeklyCycleLogs.length}/12 cargadas)
        </span>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>

      {open && (
        <div className="mt-3 pt-3 border-t border-slate-800 space-y-4">
          {/* Resumen automático de marcas actuales */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="bg-[#0f1422] border border-slate-800 rounded-lg p-2.5">
              <span className="text-slate-400 block text-[11px]">Mejor 100 Dardos al 20</span>
              <strong className="text-[#00e676] font-mono text-base">
                {state.scoring100BestPoints !== null ? `${state.scoring100BestPoints} pts` : '—'}
              </strong>
            </div>
            <div className="bg-[#0f1422] border border-slate-800 rounded-lg p-2.5">
              <span className="text-slate-400 block text-[11px]">Mejor Bob&apos;s 27</span>
              <strong className="text-[#00e676] font-mono text-base">
                {state.bobs27BestScore !== null ? `${state.bobs27BestScore} pts` : '—'}
              </strong>
            </div>
            <div className="bg-[#0f1422] border border-slate-800 rounded-lg p-2.5">
              <span className="text-slate-400 block text-[11px]">Máximo Juego del 121</span>
              <strong className="text-[#00e676] font-mono text-base">
                {state.checkout121BestTarget !== null ? state.checkout121BestTarget : '—'}
              </strong>
            </div>
            <div className="bg-[#0f1422] border border-slate-800 rounded-lg p-2.5">
              <span className="text-slate-400 block text-[11px]">Mejor Catch 40</span>
              <strong className="text-[#00e676] font-mono text-base">
                {state.catch40BestPoints !== null ? `${state.catch40BestPoints} pts` : '—'}
              </strong>
            </div>
          </div>

          {/* Carga rápida de sábado */}
          <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <SelectDropdown
                size="sm"
                label="Semana a registrar"
                value={selectedWeekStr}
                onChange={handleSelectWeek}
                options={WEEK_OPTIONS}
              />
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Promedio 501 vs Bot (3 dardos)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={avg501Input}
                  onChange={(e) => setAvg501Input(e.target.value)}
                  placeholder="Ej: 55.4"
                  className="w-full h-9 px-3 rounded-lg bg-[#07090e] border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  % Dobles (Checkout)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={checkoutPctInput}
                  onChange={(e) => setCheckoutPctInput(e.target.value)}
                  placeholder="Ej: 19.0"
                  className="w-full h-9 px-3 rounded-lg bg-[#07090e] border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-600"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Notas / Sensaciones del sábado
                </label>
                <input
                  type="text"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Ej: Buen ritmo en T20, reforzar D8 bajo presión"
                  className="w-full h-9 px-3 rounded-lg bg-[#07090e] border border-slate-800 text-xs text-white focus:outline-none focus:border-slate-600"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveWeekSnapshot}
                className="h-9 px-4 rounded-lg bg-[#00e676] text-[#07090e] text-xs font-bold hover:brightness-110 flex items-center justify-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                Guardar Semana {selectedWeek}
              </button>
            </div>
            {savedMsg && (
              <p className="text-[11px] text-[#00e676]">
                ✓ Semana {selectedWeek} guardada con tus mejores marcas actuales.
              </p>
            )}
          </div>

          {state.weeklyCycleLogs.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 pr-2">Semana</th>
                    <th className="py-1.5 px-2">Fecha</th>
                    <th className="py-1.5 px-2 text-center">100 al 20</th>
                    <th className="py-1.5 px-2 text-center">Bob&apos;s 27</th>
                    <th className="py-1.5 px-2 text-center">121</th>
                    <th className="py-1.5 px-2 text-center">AVG 501</th>
                    <th className="py-1.5 px-2 text-center">% Dobles</th>
                    <th className="py-1.5 pl-2">Notas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono">
                  {state.weeklyCycleLogs.map((row) => (
                    <tr key={row.weekNumber}>
                      <td className="py-1.5 pr-2 font-sans font-semibold text-white">
                        Semana {row.weekNumber}
                      </td>
                      <td className="py-1.5 px-2 text-slate-400">{row.dateLabel}</td>
                      <td className="py-1.5 px-2 text-center text-[#00e676]">{row.scoring100Pts ?? '—'}</td>
                      <td className="py-1.5 px-2 text-center text-white">{row.bobs27Best ?? '—'}</td>
                      <td className="py-1.5 px-2 text-center text-white">{row.checkout121Max ?? '—'}</td>
                      <td className="py-1.5 px-2 text-center text-slate-200">{row.avg501 ?? '—'}</td>
                      <td className="py-1.5 px-2 text-center text-slate-200">
                        {row.checkoutPct !== null ? `${row.checkoutPct}%` : '—'}
                      </td>
                      <td className="py-1.5 pl-2 font-sans text-slate-400 truncate max-w-[200px]">
                        {row.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
