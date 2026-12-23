'use client';

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { UltimateDartsCard, UltimateDartsCardData, RankingMode } from './UltimateDartsCard';
import { CANONICAL_PLAYERS } from '@/lib/players-data';
import { getCurrentPlayerProfile } from '@/lib/storage';
import { resolveOfficialAvgAndCategory } from '@/lib/player-badges';
import { sanitizePlayerMedia } from '@/lib/player-media';
import {
  LEVEL_FILTER_OPTIONS,
  buildCountryFilterOptions,
  buildLeagueFilterOptions,
  buildLocalityFilterOptions,
  buildProvinceFilterOptions,
  matchesLeagueFilter,
} from '@/lib/player-filters';
import {
  SelectDropdown,
  MultiSelectCheckboxDropdown,
  CalmCheckboxRow,
  CalmSelectOption,
} from '@/components/ui/CalmSelect';
import { Search, Trophy, ShieldCheck, RefreshCw } from 'lucide-react';

export function mapPlayerToCard(p: any): UltimateDartsCardData {
  const { effectiveAvg, effectiveCategory } = resolveOfficialAvgAndCategory({
    estimatedAvg: p.estimatedAvg ?? p.avg ?? 40.0,
    avg: p.avg,
    category: p.category,
    matchesTotal: p.matchesTotal,
    stats: p.stats,
  });

  const safeMedia = sanitizePlayerMedia({
    id: p.id,
    email: p.email,
    nickname: p.nickname,
    fullName: p.fullName || p.name,
    avatarUrl: p.avatarUrl,
    photoUrl: p.photoUrl,
    logoUrl: p.logoUrl,
  });

  return {
    id: p.id,
    name: p.fullName || p.name || p.nickname || 'Jugador',
    nickname: p.nickname || p.fullName || 'Jugador',
    avatarUrl: safeMedia.avatarUrl || '/logos/logo-mdq.png',
    photoUrl: safeMedia.photoUrl,
    logoUrl: safeMedia.logoUrl,
    nationality: p.nationality || 'Argentina',
    countryCode: p.countryCode || 'AR',
    province: p.province || 'Buenos Aires',
    city: p.city || 'Mar del Plata',
    club: p.club || 'Darderos Mar del Plata',
    avg: effectiveAvg,
    category: effectiveCategory,
    matchesWon: p.stats?.matchesWon ?? p.matchesWon ?? 0,
    matchesTotal: p.stats?.matchesPlayed ?? p.matchesTotal ?? 0,
    count180s: p.stats?.count180s ?? p.count180s ?? 0,
    count140Plus: p.stats?.count140Plus ?? p.count140Plus ?? 0,
    count100Plus: p.stats?.count100Plus ?? p.count100Plus ?? 0,
    highestCheckout: p.stats?.highestCheckout ?? p.highestCheckout ?? 0,
    isVerified: p.isVerified ?? false,
    majorTitle: p.majorTitle || (p.associationRole ? p.associationRole : undefined),
    dartBrand: p.dartBrand || 'TARGET 90%',
    dartWeight: p.preferredDartWeight || p.dartWeight || 24,
    bestLeg: p.stats?.bestLegDarts ?? p.bestLeg ?? 0,
    bestSet: p.stats?.bestSetDarts ?? p.bestSet ?? p.scopedStats?.bestSetDarts ?? 0,
    nationalPoints: p.scopedStats?.nationalTotalPoints ?? p.nationalPoints ?? 0,
    nationalRank: p.nationalRank ?? undefined,
    mdqLeaguePoints: p.mdqLeaguePoints ?? 0,
    mdqLeagueRank: p.mdqLeagueRank ?? undefined,
    presentialPoints: p.scopedStats?.nationalPointsPresencial ?? p.presentialPoints ?? 0,
    presentialRank: p.presentialRank ?? undefined,
    podiumCounts: p.podiumCounts,
    isReigningNationalChampion: p.isReigningNationalChampion,
    reigningNationalTitle: p.reigningNationalTitle,
    lastTournamentRank: p.lastTournamentRank,
    lastTournamentName: p.lastTournamentName,
    lastTournamentDate: p.lastTournamentDate,
    lastTournamentTrophy: p.lastTournamentTrophy,
    tournamentsWonList: p.tournamentsWonList || [],
    recentHistory: p.recentHistory || [],
    scopedStats: p.scopedStats,
    status: p.status || 'ACTIVE',
  };
}

const RANKING_OPTIONS: CalmSelectOption<RankingMode>[] = [
  { value: 'AVG', label: 'Mayor promedio 501 (AVG Oficial)', description: 'Ordenado automáticamente por AVG real desde la 1ª partida oficial.' },
  { value: 'LIGA_ARG', label: 'Liga Argentina (Circuito Federal)', description: 'Puntaje acumulado nacional.' },
  { value: 'LIGA_MDQ', label: 'Liga Marplatense', description: 'Campeonato regular Club Darderos Mar del Plata.' },
  { value: 'PRESENCIAL_MDQ', label: 'Torneos Presenciales MDQ', description: 'Fechas presenciales oficiales del circuito anual.' },
];

export const PlayerDirectory: React.FC<{ initialPlayers?: UltimateDartsCardData[] }> = ({ initialPlayers }) => {
  const router = useRouter();
  const [playersList, setPlayersList] = useState<UltimateDartsCardData[]>(() => {
    if (initialPlayers && initialPlayers.length > 0) return initialPlayers;
    const local = getCurrentPlayerProfile(null);
    return local && local.nickname && local.nickname !== 'ICEMAN' ? [CANONICAL_PLAYERS[0], mapPlayerToCard(local)] : CANONICAL_PLAYERS;
  });

  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLeague, setSelectedLeague] = useState('TODAS');
  const [selectedCountry, setSelectedCountry] = useState('TODOS');
  const [selectedProvinces, setSelectedProvinces] = useState<string[]>([]);
  const [selectedLocalities, setSelectedLocalities] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [rankingMode, setRankingMode] = useState<RankingMode>('AVG');
  const [onlyMdqLeague, setOnlyMdqLeague] = useState(false);

  const leagueOptions = useMemo(() => buildLeagueFilterOptions(playersList), [playersList]);
  const countryOptions = useMemo(() => buildCountryFilterOptions(playersList), [playersList]);
  const provinceOptions = useMemo(() => buildProvinceFilterOptions(playersList, selectedCountry), [playersList, selectedCountry]);
  const localityOptions = useMemo(() => buildLocalityFilterOptions(playersList, selectedCountry, selectedProvinces), [playersList, selectedCountry, selectedProvinces]);

  const loadCloudPlayers = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/jugadores');
      if (!res.ok) throw new Error('Error al consultar /api/jugadores');
      const data = await res.json();
      if (data.players && Array.isArray(data.players) && data.players.length > 0) {
        const mapped = data.players.map(mapPlayerToCard);
        const local = getCurrentPlayerProfile(null);
        if (local?.nickname && !mapped.some((p: UltimateDartsCardData) => p.nickname.toLowerCase() === local.nickname.toLowerCase() || (local.email && p.id === local.id))) {
          mapped.push(mapPlayerToCard(local));
        }
        setPlayersList(mapped);
      }
    } catch (err) {
      console.warn('[PlayerDirectory] Error cargando jugadores de la nube:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!initialPlayers || initialPlayers.length <= 1) loadCloudPlayers();
    window.addEventListener('lpld_profile_updated', loadCloudPlayers);
    return () => window.removeEventListener('lpld_profile_updated', loadCloudPlayers);
  }, [loadCloudPlayers, initialPlayers]);

  const filteredAndSortedPlayers = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return playersList
      .filter((p) => {
        if (p.status && p.status !== 'ACTIVE') return false;
        if (q && !(p.name.toLowerCase().includes(q) || p.nickname.toLowerCase().includes(q) || p.city.toLowerCase().includes(q) || p.club.toLowerCase().includes(q))) return false;
        if (!matchesLeagueFilter(p, selectedLeague)) return false;
        if (selectedCountry !== 'TODOS' && p.nationality !== selectedCountry && p.countryCode !== selectedCountry) return false;
        if (selectedProvinces.length > 0 && !selectedProvinces.includes(p.province)) return false;
        if (selectedLocalities.length > 0 && !selectedLocalities.includes(p.city)) return false;
        if (selectedCategories.length > 0 && !selectedCategories.includes(p.category)) return false;
        if (onlyMdqLeague && !(p.club.includes('Darderos Mar del Plata') || p.city === 'Mar del Plata' || Boolean(p.mdqLeaguePoints && p.mdqLeaguePoints > 0))) return false;
        return true;
      })
      .sort((a, b) => {
        if (rankingMode === 'AVG') return b.avg - a.avg;
        if (rankingMode === 'LIGA_ARG') return (b.nationalPoints || 0) - (a.nationalPoints || 0);
        if (rankingMode === 'LIGA_MDQ') return (b.mdqLeaguePoints || 0) - (a.mdqLeaguePoints || 0);
        if (rankingMode === 'PRESENCIAL_MDQ') return (b.presentialPoints || 0) - (a.presentialPoints || 0);
        return 0;
      });
  }, [playersList, searchTerm, selectedLeague, selectedCountry, selectedProvinces, selectedLocalities, selectedCategories, rankingMode, onlyMdqLeague]);

  return (
    <div className="space-y-6">
      <div className="bg-[#0b0f19] border border-slate-800/90 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Buscar jugador</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Nombre, apodo o club..." className="w-full h-10 bg-[#0f1422] border border-slate-800 focus:border-slate-500 rounded-lg pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors" />
            </div>
          </div>
          <div className="lg:col-span-3"><SelectDropdown label="Ordenar por" value={rankingMode} onChange={(val) => { setRankingMode(val); if (val !== 'LIGA_MDQ') setOnlyMdqLeague(false); }} options={RANKING_OPTIONS} /></div>
          <div className="lg:col-span-3"><SelectDropdown label="Liga o división disputada" value={selectedLeague} onChange={setSelectedLeague} options={leagueOptions} /></div>
          <div className="lg:col-span-3"><MultiSelectCheckboxDropdown label="Nivel de juego" values={selectedCategories} onChange={setSelectedCategories} options={LEVEL_FILTER_OPTIONS} placeholder="Todos los niveles" allSelectedLabel="Todos los niveles" maxSummaryItems={1} /></div>
          <div className="lg:col-span-4"><SelectDropdown label="País" value={selectedCountry} onChange={(val) => { setSelectedCountry(val); setSelectedProvinces([]); setSelectedLocalities([]); }} options={countryOptions} /></div>
          <div className="lg:col-span-4"><MultiSelectCheckboxDropdown label="Provincia / Estado" values={selectedProvinces} onChange={(vals) => { setSelectedProvinces(vals); setSelectedLocalities([]); }} options={provinceOptions} placeholder="Todas las provincias" allSelectedLabel="Todas las provincias" searchable maxSummaryItems={1} /></div>
          <div className="lg:col-span-4"><MultiSelectCheckboxDropdown label="Localidad" values={selectedLocalities} onChange={setSelectedLocalities} options={localityOptions} placeholder="Todas las localidades" allSelectedLabel="Todas las localidades" searchable maxSummaryItems={1} /></div>
        </div>

        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span>Mostrando <strong className="text-slate-200">{filteredAndSortedPlayers.length}</strong> jugadores activos</span>
            {rankingMode === 'LIGA_MDQ' && <CalmCheckboxRow checked={onlyMdqLeague} onChange={setOnlyMdqLeague} label="Mostrar solo miembros de Liga Marplatense" />}
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-400"><ShieldCheck className="w-3.5 h-3.5 text-[#00e676]" /><span>Padrón Oficial Federado</span></span>
            <button type="button" onClick={() => loadCloudPlayers()} disabled={isLoading} className="inline-flex items-center gap-1.5 bg-[#0f1422] hover:bg-slate-800 border border-slate-800 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors disabled:opacity-50">
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Sincronizando...' : 'Actualizar'}</span>
            </button>
          </div>
        </div>
      </div>

      {filteredAndSortedPlayers.length === 0 ? (
        <div className="p-10 text-center bg-[#0b0f19] border border-slate-800/80 rounded-xl space-y-2">
          <Trophy className="w-7 h-7 text-slate-600 mx-auto" />
          <p className="text-sm font-medium text-slate-300">No se encontraron jugadores con los filtros seleccionados.</p>
          <button type="button" onClick={() => { setSearchTerm(''); setSelectedLeague('TODAS'); setSelectedCountry('TODOS'); setSelectedProvinces([]); setSelectedLocalities([]); setSelectedCategories([]); setOnlyMdqLeague(false); }} className="text-xs text-sky-400 hover:text-sky-300 underline">Limpiar filtros</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10 justify-items-center pt-2">
          {filteredAndSortedPlayers.map((player, index) => (
            <UltimateDartsCard key={player.id} player={player} cohortPlayers={playersList} rankingMode={rankingMode} displayRank={index + 1} onViewFicha={(p) => router.push(`/jugadores/${encodeURIComponent(p.id)}`)} />
          ))}
        </div>
      )}
    </div>
  );
};
