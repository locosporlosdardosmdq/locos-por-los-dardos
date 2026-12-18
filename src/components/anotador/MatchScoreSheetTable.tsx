'use client';

import React, { useMemo, useState } from 'react';

export interface ScoreSheetTurnItem {
  id: string;
  roundIndex: number;
  legIndex: number;
  playerIndex: 0 | 1;
  playerName: string;
  score: number;
  remainingBefore: number;
  remainingAfter: number;
  isBust: boolean;
  dartsUsed?: 1 | 2 | 3;
  timeStr: string;
}

interface MatchScoreSheetTableProps {
  turnHistory: ScoreSheetTurnItem[];
  p1Name: string;
  p2Name: string;
}

interface PairedRoundRow {
  visitNumber: number;
  dartCountMark: number;
  p1?: ScoreSheetTurnItem;
  p2?: ScoreSheetTurnItem;
}

interface LegSheetGroup {
  legIndex: number;
  rows: PairedRoundRow[];
}

export const MatchScoreSheetTable: React.FC<MatchScoreSheetTableProps> = ({
  turnHistory,
  p1Name,
  p2Name,
}) => {
  const [showRemaining, setShowRemaining] = useState<boolean>(false);

  const legGroups: LegSheetGroup[] = useMemo(() => {
    if (!turnHistory || turnHistory.length === 0) return [];

    // turnHistory tiene el tiro más reciente primero; ordenamos cronológicamente para emparejar visitas por jugador
    const chronological = [...turnHistory].reverse();
    const byLeg = new Map<number, ScoreSheetTurnItem[]>();

    for (const item of chronological) {
      const leg = Number(item.legIndex) || 1;
      if (!byLeg.has(leg)) byLeg.set(leg, []);
      byLeg.get(leg)!.push(item);
    }

    const sortedLegs = Array.from(byLeg.keys()).sort((a, b) => b - a); // Leg actual / más reciente arriba

    return sortedLegs.map((legIdx) => {
      const turns = byLeg.get(legIdx) || [];
      const p1Turns = turns.filter((t) => t.playerIndex === 0);
      const p2Turns = turns.filter((t) => t.playerIndex === 1);
      const maxVisits = Math.max(p1Turns.length, p2Turns.length);

      const rows: PairedRoundRow[] = [];
      for (let i = 0; i < maxVisits; i++) {
        rows.push({
          visitNumber: i + 1,
          dartCountMark: (i + 1) * 3,
          p1: p1Turns[i],
          p2: p2Turns[i],
        });
      }

      // Mostrar última ronda jugada arriba dentro del leg activo para lectura rápida sin scroll
      return {
        legIndex: legIdx,
        rows: rows.reverse(),
      };
    });
  }, [turnHistory]);

  const renderCell = (turn?: ScoreSheetTurnItem) => {
    if (!turn) {
      return <span className="text-slate-600 font-normal">—</span>;
    }

    const isWinCheckout = !turn.isBust && turn.remainingAfter === 0;

    return (
      <div className="flex items-center justify-center gap-2">
        {turn.isBust ? (
          <span className="text-[#ef4444] font-bold text-xs">BUST</span>
        ) : isWinCheckout ? (
          <span className="inline-flex items-center gap-1 text-[#00e676] font-black text-sm">
            <span>{turn.score}</span>
            <span className="px-1 py-0.2 rounded bg-[#00e676]/15 border border-[#00e676]/40 text-[9px] font-bold">
              ✓ {turn.dartsUsed || 3}d
            </span>
          </span>
        ) : turn.score === 180 ? (
          <span className="text-[#00e676] font-black text-sm">180!</span>
        ) : (
          <span
            className={
              turn.score >= 100
                ? 'text-[#00e676] font-bold text-sm'
                : 'text-slate-100 font-semibold text-sm'
            }
          >
            {turn.score}
          </span>
        )}

        {showRemaining && (
          <span className="text-[11px] text-slate-500 font-mono">
            ({turn.remainingAfter})
          </span>
        )}
      </div>
    );
  };

  if (turnHistory.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0b0e17] py-8 text-center text-slate-500 text-xs font-medium">
        Todavía no se registraron visitas en esta partida.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-end">
        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showRemaining}
            onChange={(e) => setShowRemaining(e.target.checked)}
            className="rounded border-slate-700 bg-[#0f1422] accent-[#00e676]"
          />
          <span>Mostrar puntos restantes</span>
        </label>
      </div>

      <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-800 bg-[#0b0e17]">
        <table className="w-full text-xs border-collapse">
          <thead className="bg-[#111622] text-slate-300 text-[11px] font-semibold sticky top-0 z-10 border-b border-slate-800">
            <tr>
              <th className="py-2.5 px-3 text-center w-[42%] truncate">{p1Name}</th>
              <th className="py-2.5 px-2 text-center w-[16%] text-slate-400 font-mono text-[10px]">
                DARDOS
              </th>
              <th className="py-2.5 px-3 text-center w-[42%] truncate">{p2Name}</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-800/60">
            {legGroups.map((group) => (
              <React.Fragment key={`leg-${group.legIndex}`}>
                {legGroups.length > 1 && (
                  <tr className="bg-[#0f1422]/90">
                    <td
                      colSpan={3}
                      className="py-1 px-3 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400"
                    >
                      Leg {group.legIndex}
                    </td>
                  </tr>
                )}
                {group.rows.map((row) => (
                  <tr
                    key={`leg-${group.legIndex}-v-${row.visitNumber}`}
                    className="hover:bg-slate-800/25 transition-colors"
                  >
                    <td className="py-2 px-3 text-center border-r border-slate-800/50">
                      {renderCell(row.p1)}
                    </td>
                    <td className="py-2 px-2 text-center text-[11px] font-mono font-semibold text-slate-400 bg-[#0d121f]/60">
                      {row.dartCountMark}
                    </td>
                    <td className="py-2 px-3 text-center border-l border-slate-800/50">
                      {renderCell(row.p2)}
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
