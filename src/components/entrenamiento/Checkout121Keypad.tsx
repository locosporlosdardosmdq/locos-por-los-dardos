'use client';

import React from 'react';
import { KeyDoubleKey } from '@/lib/training-storage';

interface Checkout121KeypadProps {
  remaining: number;
  canCheckoutThisVisit: boolean;
  inputScore: string;
  onInputScoreChange: (val: string) => void;
  onClosedWithDouble: (doubleUsed: KeyDoubleKey | 'OTHER') => void;
  onApplyNonClosingRemaining: (newRemaining: number) => void;
  onSubmitVisitScore: (scored: number) => void;
}

const CHECKOUT_DOUBLE_BUTTONS: Array<{ key: KeyDoubleKey | 'OTHER'; label: string }> = [
  { key: 'D20', label: 'Cerré D20' },
  { key: 'D16', label: 'Cerré D16' },
  { key: 'D10', label: 'Cerré D10' },
  { key: 'D8', label: 'Cerré D8' },
  { key: 'BULL', label: 'Cerré Bull' },
  { key: 'OTHER', label: 'Otro Doble' },
];

export const Checkout121Keypad: React.FC<Checkout121KeypadProps> = ({
  remaining,
  canCheckoutThisVisit,
  inputScore,
  onInputScoreChange,
  onClosedWithDouble,
  onApplyNonClosingRemaining,
  onSubmitVisitScore,
}) => {
  const leaveShortcuts = [
    { rem: 40, label: 'Dejé 40 (D20)' },
    { rem: 32, label: 'Dejé 32 (D16)' },
    { rem: 20, label: 'Dejé 20 (D10)' },
    { rem: 16, label: 'Dejé 16 (D8)' },
    { rem: 50, label: 'Dejé 50 (Bull)' },
    { rem: remaining, label: '0 / Bust (Igual)' },
  ];

  return (
    <div className="space-y-3">
      {canCheckoutThisVisit && (
        <div className="bg-[#07090e] border border-emerald-500/30 rounded-xl p-3.5 space-y-2">
          <span className="text-xs font-semibold text-emerald-300 block">
            ¿Cerraste {remaining} en esta visita? Toca en 1 clic el doble de cierre:
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {CHECKOUT_DOUBLE_BUTTONS.map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => onClosedWithDouble(btn.key)}
                className="py-2.5 px-2 rounded-lg bg-[#00e676]/15 border border-[#00e676]/40 hover:bg-[#00e676] hover:text-[#07090e] text-xs font-bold text-white transition"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-[#07090e] border border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <span className="text-xs text-slate-400 block">
            Si no cerraste: atajos rápidos de cuánto <strong className="text-white">dejaste</strong> para la próxima visita
          </span>
          <div className="grid grid-cols-3 gap-2">
            {leaveShortcuts.map((shortcut) => {
              const disabled = shortcut.rem > remaining;
              return (
                <button
                  key={shortcut.label}
                  type="button"
                  disabled={disabled}
                  onClick={() => onApplyNonClosingRemaining(shortcut.rem)}
                  className="py-2.5 px-2 rounded-lg border border-slate-800 bg-[#0f1422] hover:border-slate-600 disabled:opacity-35 text-xs font-semibold text-slate-200 transition"
                >
                  {shortcut.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-[#07090e] border border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">O ingresa puntos sumados en los 3 dardos:</span>
            <span className="font-mono text-base font-bold text-white px-2.5 py-0.5 rounded bg-[#0f1422] border border-slate-700 min-w-[3.5rem] text-center">
              {inputScore || '0'}
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => {
                  const next = `${inputScore}${digit}`.replace(/^0+(?=\d)/, '');
                  if (Number(next) <= 180) onInputScoreChange(next);
                }}
                className="py-2 rounded-lg bg-[#0f1422] border border-slate-800 hover:border-slate-600 text-sm font-bold font-mono text-white"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onInputScoreChange('')}
              className="py-2 rounded-lg bg-[#0f1422] border border-slate-800 hover:border-slate-600 text-xs font-semibold text-slate-400"
            >
              C
            </button>
            <button
              type="button"
              onClick={() => onSubmitVisitScore(Number(inputScore || '0'))}
              className="py-2 rounded-lg bg-[#00e676] text-[#07090e] text-xs font-bold hover:brightness-110"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
