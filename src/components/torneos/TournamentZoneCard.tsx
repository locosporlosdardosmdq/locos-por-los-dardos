'use client';

import React from 'react';
import { GroupMatch, ZoneData, sortZoneStandings } from '@/lib/group-stage-engine';

interface TournamentZoneCardProps {
  zoneIndex: number;
  zoneData: ZoneData;
  isDoublesTournament: boolean;
  bestOfLegs: number;
  qualifiersCount: number;
  matchFilter: 'ALL' | 'PENDING' | 'FINISHED';
  isReadOnly: boolean;
  onSelectMatch: (match: GroupMatch, zoneIndex: number) => void;
}

export const TournamentZoneCard: React.FC<TournamentZoneCardProps> = ({
  zoneIndex,
  zoneData,
  isDoublesTournament,
  bestOfLegs,
  qualifiersCount,
  matchFilter,
  isReadOnly,
  onSelectMatch,
}) => {
  const sorted = sortZoneStandings(zoneData.players);
  const zoneLetter = String.fromCharCode(65 + zoneIndex);
  const filteredMatches = zoneData.matches.filter((m) => {
    if (matchFilter === 'PENDING') return m.status !== 'FINISHED';
    if (matchFilter === 'FINISHED') return m.status === 'FINISHED';
    return true;
  });

  return (
    <section className="bg-[#0f1422] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-[#07090e] text-[#00e676] border border-slate-800 flex items-center justify-center font-bold text-xs">
            {zoneLetter}
          </span>
          <div>
            <h3 className="text-sm font-bold text-white">
              Zona {zoneLetter} • Posiciones y Partidas
            </h3>
            <p className="text-[11px] text-slate-400">
              {zoneData.players.length} {isDoublesTournament ? 'parejas' : 'jugadores'} • Todos contra todos ({zoneData.matches.length} partidos • mejor de {bestOfLegs} legs)
            </p>
          </div>
        </div>
        <span className="text-[11px] px-2.5 py-1 rounded-md bg-[#07090e] text-slate-300 border border-slate-800">
          Avanzan {qualifiersCount} a Playoffs
        </span>
      </div>

      {/* Tabla de posiciones oficial (conservando colores semánticos para puntos y diferencia) */}
      <div className="bg-[#07090e] border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-[#07090e] border-b border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-2.5 px-3 text-center w-12">Pos</th>
                <th className="py-2.5 px-3">{isDoublesTournament ? 'Pareja' : 'Jugador'}</th>
                <th className="py-2.5 px-2 text-center">PJ</th>
                <th className="py-2.5 px-2 text-center">G</th>
                <th className="py-2.5 px-2 text-center">P</th>
                <th className="py-2.5 px-2 text-center">LF</th>
                <th className="py-2.5 px-2 text-center">LC</th>
                <th className="py-2.5 px-2 text-center">+/-</th>
                <th className="py-2.5 px-3 text-center font-bold text-[#00e676]">PTS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {sorted.map((p, idx) => {
                const diff = p.legsFor - p.legsAgainst;
                const isClassified = idx < qualifiersCount;
                return (
                  <tr
                    key={p.id}
                    className={isClassified ? 'bg-emerald-500/[0.04]' : 'hover:bg-[#0f1422]/60'}
                  >
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${
                          idx === 0
                            ? 'bg-[#eab308] text-black'
                            : idx === 1 && qualifiersCount >= 2
                            ? 'bg-slate-300 text-black'
                            : idx === 2 && qualifiersCount >= 3
                            ? 'bg-amber-700 text-white'
                            : isClassified
                            ? 'bg-emerald-500/80 text-black'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-white">
                      <div className="flex items-center gap-2">
                        <span>{p.name}</span>
                        {isClassified && (
                          <span className="text-[10px] bg-[#00e676]/15 text-[#00e676] px-1.5 py-0.5 rounded font-medium border border-[#00e676]/25">
                            Clasifica ({idx + 1}º)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-400">{p.matchesPlayed}</td>
                    <td className="py-2.5 px-2 text-center font-mono font-semibold text-[#00e676]">{p.matchesWon}</td>
                    <td className="py-2.5 px-2 text-center font-mono font-semibold text-rose-400">{p.matchesLost}</td>
                    <td className="py-2.5 px-2 text-center font-mono">{p.legsFor}</td>
                    <td className="py-2.5 px-2 text-center font-mono">{p.legsAgainst}</td>
                    <td
                      className={`py-2.5 px-2 text-center font-mono font-semibold ${
                        diff > 0 ? 'text-[#00e676]' : diff < 0 ? 'text-rose-400' : 'text-slate-400'
                      }`}
                    >
                      {diff > 0 ? `+${diff}` : diff}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-[#00e676]">
                      {p.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Partidas de la zona en estética Calm Sport UI */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-medium text-slate-300">
            Cruces de Zona {zoneLetter} {!isReadOnly && '• Tocá un cruce para jugar o cargar resultado'}
          </span>
          <span>Primero a {Math.ceil(bestOfLegs / 2)} legs</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {filteredMatches.map((m) => {
            const isFinished = m.status === 'FINISHED';
            const isLive = m.status === 'LIVE';
            return (
              <div
                key={m.id}
                onClick={() => {
                  if (!isReadOnly) onSelectMatch(m, zoneIndex);
                }}
                className={`p-3 rounded-xl bg-[#07090e] border transition ${
                  isReadOnly ? 'cursor-default' : 'cursor-pointer hover:border-slate-600'
                } ${isLive ? 'border-[#00e676]/50' : 'border-slate-800'}`}
              >
                <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
                  <span>Mejor de {bestOfLegs}</span>
                  <div className="flex items-center gap-1.5">
                    {m.assignedBoardNumber && !isFinished && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-[#00e676] border border-emerald-500/30 font-semibold">
                        Diana {m.assignedBoardNumber}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        isFinished
                          ? 'bg-slate-800/80 text-slate-400'
                          : isLive
                          ? 'bg-emerald-500/15 text-[#00e676]'
                          : 'bg-slate-900 text-slate-400 border border-slate-800'
                      }`}
                    >
                      {isFinished ? 'Finalizado' : isLive ? 'En vivo' : 'Pendiente'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className={`truncate flex-1 ${m.winnerId === m.player1Id ? 'text-[#00e676]' : 'text-slate-100'}`}>
                    {m.player1Name}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#0f1422] border border-slate-800 mx-1.5 font-mono text-[11px] text-slate-300">
                    {isFinished ? `${m.scoreP1} - ${m.scoreP2}` : 'vs'}
                  </span>
                  <span className={`truncate flex-1 text-right ${m.winnerId === m.player2Id ? 'text-[#00e676]' : 'text-slate-100'}`}>
                    {m.player2Name}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
