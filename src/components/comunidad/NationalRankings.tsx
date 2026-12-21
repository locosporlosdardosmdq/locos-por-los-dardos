'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { PlayerProfile } from '@/lib/types';
import { USER_ICEMAN, CATEGORY_DETAILS } from '@/lib/constants';
import { fetchRegisteredPlayersFromCloud, getCurrentPlayerProfile } from '@/lib/storage';
import { resolveOfficialAvgAndCategory } from '@/lib/player-badges';
import {
  LEVEL_FILTER_OPTIONS,
  buildCountryFilterOptions,
  buildLeagueFilterOptions,
  buildLocalityFilterOptions,
  buildProvinceFilterOptions,
  formatIsolatedTrainingSummary,
  matchesLeagueFilter,
} from '@/lib/player-filters';
import { GlobalLeaderboardBadgesShowcase } from '@/components/jugadores/PlayerBadgesShowcase';
import { SelectDropdown, MultiSelectCheckboxDropdown } from '@/components/ui/CalmSelect';
import { Search, Trophy, ShieldCheck } from 'lucide-react';

export const NationalRankings: React.FC = () => {
  const [players, setPlayers] = useState<PlayerProfile[]>([USER_ICEMAN]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLeague, setSelectedLeague] = useState<string>('TODAS');
  const [selectedLevels, setSelectedLevels] = useState<string[]>([]);
  const [selectedCountry, setSelectedCountry] = useState<string>('TODOS');
  const [selectedProvinces, setSelectedProvinces] = useState<string[]>([]);
  const [selectedLocalities, setSelectedLocalities] = useState<string[]>([]);

  useEffect(() => {
    const load = () => {
      fetchRegisteredPlayersFromCloud().then((cloud) => {
        if (cloud && cloud.length > 0) {
          const local = getCurrentPlayerProfile(null);
          if (local?.id && local?.scopedStats?.training) {
            setPlayers(
              cloud.map((cp: PlayerProfile) =>
                cp.id === local.id && !cp.scopedStats?.training
                  ? { ...cp, scopedStats: { ...(cp.scopedStats || {}), training: local.scopedStats.training } }
                  : cp
              )
            );
          } else {
            setPlayers(cloud);
          }
        }
      });
    };
    load();
    window.addEventListener('lpld_profile_updated', load);
    window.addEventListener('lpld_training_updated', load);
    return () => {
      window.removeEventListener('lpld_profile_updated', load);
      window.removeEventListener('lpld_training_updated', load);
    };
  }, []);

  const normalizedPlayers = useMemo(
    () =>
      players.map((p) => {
        const { effectiveAvg, hasOfficialMatches, effectiveCategory } = resolveOfficialAvgAndCategory(p);
        return { ...p, category: effectiveCategory, _effectiveAvg: effectiveAvg, _hasOfficialMatches: hasOfficialMatches };
      }),
    [players]
  );

  const leagueOptions = useMemo(() => buildLeagueFilterOptions(normalizedPlayers), [normalizedPlayers]);
  const countryOptions = useMemo(() => buildCountryFilterOptions(normalizedPlayers), [normalizedPlayers]);
  const provinceOptions = useMemo(() => buildProvinceFilterOptions(normalizedPlayers, selectedCountry), [normalizedPlayers, selectedCountry]);
  const localityOptions = useMemo(() => buildLocalityFilterOptions(normalizedPlayers, selectedCountry, selectedProvinces), [normalizedPlayers, selectedCountry, selectedProvinces]);

  const filteredRankings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return normalizedPlayers
      .filter((p) => {
        if (q && !(p.nickname?.toLowerCase().includes(q) || p.fullName?.toLowerCase().includes(q) || p.city?.toLowerCase().includes(q) || p.club?.toLowerCase().includes(q))) return false;
        if (!matchesLeagueFilter(p, selectedLeague)) return false;
        if (selectedLevels.length > 0 && !selectedLevels.includes(p.category)) return false;
        if (selectedCountry !== 'TODOS' && p.nationality !== selectedCountry && p.countryCode !== selectedCountry) return false;
        if (selectedProvinces.length > 0 && !selectedProvinces.includes(p.province)) return false;
        if (selectedLocalities.length > 0 && !selectedLocalities.includes(p.city)) return false;
        return true;
      })
      .sort((a, b) => b._effectiveAvg - a._effectiveAvg);
  }, [normalizedPlayers, searchTerm, selectedLeague, selectedLevels, selectedCountry, selectedProvinces, selectedLocalities]);

  const top3 = filteredRankings.slice(0, 3);
  const hasAnyActiveFilter = Boolean(searchTerm) || selectedLeague !== 'TODAS' || selectedLevels.length > 0 || selectedCountry !== 'TODOS' || selectedProvinces.length > 0 || selectedLocalities.length > 0;
  const hasOfficialCompetitiveData = normalizedPlayers.some((p) => p._hasOfficialMatches || (p.tournamentsWonList && p.tournamentsWonList.length > 0) || Boolean(p.lastTournamentRank));

  return (
    <div className="w-full space-y-6">
      <GlobalLeaderboardBadgesShowcase players={normalizedPlayers} />

      <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Buscar jugador</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Apodo, nombre..." className="w-full h-10 bg-[#0f1422] border border-slate-800 focus:border-slate-500 rounded-lg pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:outline-none" />
            </div>
          </div>
          <div className="lg:col-span-3"><SelectDropdown label="Liga o división disputada" value={selectedLeague} onChange={setSelectedLeague} options={leagueOptions} /></div>
          <div className="lg:col-span-2"><MultiSelectCheckboxDropdown label="Nivel de juego" values={selectedLevels} onChange={setSelectedLevels} options={LEVEL_FILTER_OPTIONS} placeholder="Todos los niveles" allSelectedLabel="Todos los niveles" maxSummaryItems={1} /></div>
          <div className="lg:col-span-2"><SelectDropdown label="País" value={selectedCountry} onChange={(val) => { setSelectedCountry(val); setSelectedProvinces([]); setSelectedLocalities([]); }} options={countryOptions} /></div>
          <div className="lg:col-span-3 grid grid-cols-2 gap-2">
            <MultiSelectCheckboxDropdown label="Provincia / Estado" values={selectedProvinces} onChange={(vals) => { setSelectedProvinces(vals); setSelectedLocalities([]); }} options={provinceOptions} placeholder="Todas" allSelectedLabel="Todas" searchable maxSummaryItems={1} />
            <MultiSelectCheckboxDropdown label="Localidad" values={selectedLocalities} onChange={setSelectedLocalities} options={localityOptions} placeholder="Todas" allSelectedLabel="Todas" searchable maxSummaryItems={1} />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <span>Mostrando <strong className="text-slate-200">{filteredRankings.length}</strong> de {normalizedPlayers.length} jugadores federados</span>
            {hasAnyActiveFilter && (
              <button type="button" onClick={() => { setSearchTerm(''); setSelectedLeague('TODAS'); setSelectedLevels([]); setSelectedCountry('TODOS'); setSelectedProvinces([]); setSelectedLocalities([]); }} className="text-xs text-sky-400 hover:text-sky-300 underline">Restablecer filtros</button>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00e676]" />
            <span>Ordenado estrictamente por AVG 501 Oficial (Entrenamiento 100% aislado)</span>
          </span>
        </div>
      </div>

      {hasOfficialCompetitiveData && top3.length >= 3 && !hasAnyActiveFilter && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { p: top3[1], rank: 2, label: '#2 Plata', border: 'border-slate-600', order: 'order-2 md:order-1' },
            { p: top3[0], rank: 1, label: '#1 Líder Oficial', border: 'border-[#00e676]/60', order: 'order-1 md:order-2' },
            { p: top3[2], rank: 3, label: '#3 Bronce', border: 'border-amber-700/60', order: 'order-3' },
          ].map(({ p, rank, label, border, order }) => (
            <Link key={p.id} href={`/jugadores/${encodeURIComponent(p.id)}`} className={`bg-[#0f1422] border ${border} rounded-2xl p-4 flex items-center justify-between gap-3 hover:bg-[#141b2d] transition-colors ${order}`}>
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-11 h-11 rounded-full overflow-hidden border border-slate-700 bg-[#07090e] flex-shrink-0">
                  {p.avatarUrl ? <Image src={p.avatarUrl} alt={p.nickname} fill className="object-contain" /> : <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-300">{(p.nickname || 'JG').slice(0, 2).toUpperCase()}</div>}
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">{label}</span>
                  <h4 className="font-bold text-white text-sm truncate">{p.nickname}</h4>
                  <p className="text-[11px] text-slate-400 truncate">{p.city}, {p.province}</p>
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <span className="text-[10px] text-slate-400 uppercase block">{rank === 1 ? 'AVG 501' : 'AVG'}</span>
                <strong className="text-[#00e676] font-mono text-xl">{p._effectiveAvg.toFixed(1)}</strong>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#0f1422] text-slate-400 uppercase font-bold tracking-wider border-b border-slate-800 text-[10px]">
              <tr>
                <th className="py-3.5 px-3 text-center">Pos</th>
                <th className="py-3.5 px-3">Jugador</th>
                <th className="py-3.5 px-3">Nivel Oficial</th>
                <th className="py-3.5 px-3">Localidad / País</th>
                <th className="py-3.5 px-3 text-center font-mono">AVG 501</th>
                <th className="py-3.5 px-3 text-center">PJ (G/T)</th>
                <th className="py-3.5 px-3 text-center">180s</th>
                <th className="py-3.5 px-3 text-center">Ton+ (100+)</th>
                <th className="py-3.5 px-3 text-center">Leg 501 DO</th>
                <th className="py-3.5 px-3 border-l border-slate-800/90 bg-[#0d121f]">Entrenamiento (Aislado)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-slate-200">
              {filteredRankings.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    <Trophy className="w-6 h-6 text-slate-600 mx-auto mb-1.5" />
                    No hay jugadores que coincidan con la combinación de filtros seleccionada.
                  </td>
                </tr>
              )}
              {filteredRankings.map((player, idx) => {
                const catInfo = CATEGORY_DETAILS[player.category];
                const tonPlus = (player.stats?.count100Plus || 0) + (player.stats?.count140Plus || 0) + (player.stats?.count180s || 0);
                const bestLeg = player.stats?.bestLegDarts && player.stats.bestLegDarts >= 9 ? `${player.stats.bestLegDarts}d` : '—';
                const trn = formatIsolatedTrainingSummary(player.scopedStats?.training);

                return (
                  <tr key={player.id} className="hover:bg-[#0f1422]/80 transition-colors">
                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-3">
                      <Link href={`/jugadores/${encodeURIComponent(player.id)}`} className="flex items-center gap-2.5 group">
                        <div className="relative w-7 h-7 rounded-full overflow-hidden bg-[#07090e] flex-shrink-0 border border-slate-700">
                          {player.avatarUrl ? <Image src={player.avatarUrl} alt={player.nickname} fill className="object-contain" /> : <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-slate-300">{(player.nickname || 'D').slice(0, 2).toUpperCase()}</div>}
                        </div>
                        <div className="min-w-0">
                          <strong className="text-white group-hover:text-[#00e676] transition-colors block text-xs truncate">{player.nickname}</strong>
                          <span className="text-[10px] text-slate-400 block truncate">{player.fullName || player.nickname}</span>
                        </div>
                      </Link>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${catInfo?.badgeClass || 'border-slate-700 text-slate-300'}`}>{catInfo?.label || 'Intermedia'}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-400">
                      <span className="text-slate-200 block text-xs">{player.city || 'Mar del Plata'}</span>
                      <span className="text-[10px] text-slate-500">{(player.province || 'Buenos Aires').replace('Ciudad Autónoma de Buenos Aires (CABA)', 'CABA')} • {player.nationality || 'Argentina'}</span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className="font-mono font-bold text-[#00e676] text-sm block leading-tight">{player._effectiveAvg.toFixed(1)}</span>
                      <span className="text-[9px] uppercase tracking-wider text-slate-500">{player._hasOfficialMatches ? 'Oficial' : 'Declarado'}</span>
                    </td>
                    <td className="py-3 px-3 text-center font-mono">
                      <span className="text-white font-semibold">{player.stats?.matchesWon || 0}</span>
                      <span className="text-slate-500">/{player.stats?.matchesPlayed || 0}</span>
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-rose-400">{player.stats?.count180s || 0}</td>
                    <td className="py-3 px-3 text-center font-mono text-slate-200">{tonPlus}</td>
                    <td className="py-3 px-3 text-center font-mono text-slate-300">{bestLeg}</td>
                    <td className="py-3 px-3 border-l border-slate-800/80 bg-[#0d121f]/60">
                      <span className={`text-xs font-mono block ${trn.hasTraining ? 'text-sky-300 font-semibold' : 'text-slate-500'}`}>{trn.primaryText}</span>
                      <span className="text-[10px] text-slate-500 block">{trn.secondaryText}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
