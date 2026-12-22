'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface Bobs27SheetTarget {
  label: string;
  doublePoints: number;
}

export interface Bobs27SheetStep {
  targetIndex: number;
  hits: 0 | 1 | 2 | 3;
  deltaScore: number;
  scoreAfter: number;
}

interface Bobs27SheetCollapsibleProps {
  targets: Bobs27SheetTarget[];
  steps: Bobs27SheetStep[];
  currentIndex: number;
}

export const Bobs27SheetCollapsible: React.FC<Bobs27SheetCollapsibleProps> = ({
  targets,
  steps,
  currentIndex,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-[#07090e] border border-slate-800 rounded-xl px-3.5 py-2.5">
      <button
        type="button"
        onClick={() => setOpen((s) => !s)}
        className="w-full flex items-center justify-between text-xs text-slate-300 hover:text-white"
      >
        <span>Planilla Bob&apos;s 27 paso a paso (D1 a Bull)</span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      {open && (
        <div className="mt-2.5 pt-2 border-t border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-1.5 pr-2">Obj.</th>
                <th className="py-1.5 px-2 text-center">Valor</th>
                <th className="py-1.5 px-2 text-center">Aciertos</th>
                <th className="py-1.5 px-2 text-center">Variación</th>
                <th className="py-1.5 px-2 text-center">Acumulado</th>
                <th className="py-1.5 pl-2 text-right">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {targets.map((t, idx) => {
                const st = steps[idx];
                return (
                  <tr key={t.label} className={idx === currentIndex ? 'bg-[#0f1422]' : ''}>
                    <td className="py-1 pr-2 font-bold text-white">{t.label}</td>
                    <td className="py-1 px-2 text-center text-slate-400">{t.doublePoints}</td>
                    <td className="py-1 px-2 text-center text-slate-200">{st ? st.hits : '—'}</td>
                    <td
                      className={`py-1 px-2 text-center ${
                        st ? (st.deltaScore > 0 ? 'text-[#00e676]' : 'text-rose-400') : 'text-slate-600'
                      }`}
                    >
                      {st ? (st.deltaScore > 0 ? `+${st.deltaScore}` : st.deltaScore) : '—'}
                    </td>
                    <td className="py-1 px-2 text-center font-bold text-white">
                      {st ? st.scoreAfter : '—'}
                    </td>
                    <td className="py-1 pl-2 text-right text-[11px]">
                      {st ? (
                        st.scoreAfter < 0 ? (
                          <span className="text-rose-400">Eliminado</span>
                        ) : (
                          <span className="text-[#00e676]">Sigue</span>
                        )
                      ) : idx === currentIndex ? (
                        <span className="text-slate-300">En tiro</span>
                      ) : (
                        <span className="text-slate-600">Pendiente</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
