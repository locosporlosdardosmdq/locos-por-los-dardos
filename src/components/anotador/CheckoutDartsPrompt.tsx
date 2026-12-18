'use client';

import React from 'react';
import { Target, X } from 'lucide-react';

type OutMode = 'SINGLE_OUT' | 'DOUBLE_OUT' | 'MASTER_OUT';

// Precalcular todos los valores posibles con 1 dardo y cierres válidos
const ALL_SINGLE_DARTS = (() => {
  const s = new Set<number>([25, 50]);
  for (let i = 1; i <= 20; i++) {
    s.add(i);
    s.add(i * 2);
    s.add(i * 3);
  }
  return s;
})();

const DOUBLE_FINAL_DARTS = (() => {
  const s = new Set<number>([50]);
  for (let i = 1; i <= 20; i++) s.add(i * 2);
  return s;
})();

const MASTER_FINAL_DARTS = (() => {
  const s = new Set<number>([50]);
  for (let i = 1; i <= 20; i++) {
    s.add(i * 2);
    s.add(i * 3);
  }
  return s;
})();

function getFinalDartSet(outMode: OutMode): Set<number> {
  if (outMode === 'SINGLE_OUT') return ALL_SINGLE_DARTS;
  if (outMode === 'MASTER_OUT') return MASTER_FINAL_DARTS;
  return DOUBLE_FINAL_DARTS;
}

/**
 * Calcula matemáticamente la cantidad mínima real de dardos (1, 2 o 3) necesaria
 * para cerrar `checkoutScore` bajo el reglamento `outMode`.
 * Si devuelve 3 (ej. 170, 167, 99 en Double Out), no hace falta preguntar al jugador.
 */
export function getMinimumCheckoutDarts(
  checkoutScore: number,
  outMode: OutMode = 'DOUBLE_OUT'
): 1 | 2 | 3 {
  const finals = getFinalDartSet(outMode);
  if (finals.has(checkoutScore)) {
    return 1;
  }

  const singlesArr = Array.from(ALL_SINGLE_DARTS);
  for (let i = 0; i < singlesArr.length; i++) {
    const rem = checkoutScore - singlesArr[i];
    if (rem > 0 && finals.has(rem)) {
      return 2;
    }
  }

  return 3;
}

interface CheckoutDartsPromptProps {
  playerName: string;
  checkoutScore: number;
  minDarts: 1 | 2;
  dartsBeforeVisit: number;
  onConfirmDarts: (dartsUsed: 1 | 2 | 3) => void;
  onCancel: () => void;
}

export const CheckoutDartsPrompt: React.FC<CheckoutDartsPromptProps> = ({
  playerName,
  checkoutScore,
  minDarts,
  dartsBeforeVisit,
  onConfirmDarts,
  onCancel,
}) => {
  const options: (1 | 2 | 3)[] = minDarts === 1 ? [1, 2, 3] : [2, 3];

  return (
    <div className="bg-[#0b101d] border border-[#00e676]/50 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xl animate-in fade-in duration-150">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-[#00e676]/15 text-[#00e676]">
            <Target className="w-4 h-4" />
          </span>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-white">
              ¿En cuántos dardos cerró {playerName}?
            </h4>
            <p className="text-[11px] text-slate-400">
              Cierre de <strong className="text-slate-200">{checkoutScore} pts</strong> • Impacta en AVG real y Mejor Leg
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          title="Cancelar y corregir puntaje"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className={`grid gap-2.5 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {options.map((d) => {
          const totalLegDarts = dartsBeforeVisit + d;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onConfirmDarts(d)}
              className="py-3.5 px-3 rounded-xl bg-[#0f172a] hover:bg-[#00e676] text-white hover:text-[#07090e] border border-slate-700 hover:border-[#00e676] transition-colors flex flex-col items-center justify-center gap-0.5 group cursor-pointer active:scale-95"
            >
              <span className="text-base sm:text-lg font-black leading-none">
                {d} {d === 1 ? 'Dardo' : 'Dardos'}
              </span>
              <span className="text-[10px] font-medium text-slate-400 group-hover:text-slate-900">
                Leg de {totalLegDarts} dardos
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
