'use client';

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ARGENTINE_PROVINCES, getCountryFlag, calculateCategory } from '@/lib/constants';
import { UltimateDartsCard, UltimateDartsCardData, RankingMode } from './UltimateDartsCard';
import { CANONICAL_PLAYERS } from '@/lib/players-data';
import { getCurrentPlayerProfile } from '@/lib/storage';
import {
  SelectDropdown,
  MultiSelectCheckboxDropdown,
  CalmCheckboxRow,
  CalmSelectOption,
} from '@/components/ui/CalmSelect';
import {
  Search,
  Trophy,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

export function mapPlayerToCard(p: any): UltimateDartsCardData {
  const effectiveAvg = p.stats?.overallAvg ?? p.estimatedAvg ?? p.avg ?? 40.0;
  const realPhoto =
    p.photoUrl && !p.photoUrl.includes('/logos/logo-mdq')
      ? p.photoUrl
      : p.avatarUrl && !p.avatarUrl.includes('/logos/logo-mdq')
      ? p.avatarUrl
      : undefined;

  return {
    id: p.id,
    name: p.fullName || p.name || p.nickname || 'Jugador',
    nickname: p.nickname || p.fullName || 'Jugador',
    avatarUrl: realPhoto || p.avatarUrl || '/logos/logo-mdq.png',
    photoUrl: realPhoto,
    logoUrl: p.logoUrl,
    nationality: p.nationality || 'Argentina',
    countryCode: p.countryCode || 'AR',
    province: p.province || 'Buenos Aires',
    city: p.city || 'Mar del Plata',
    club: p.club || 'Darderos Mar del Plata',
    avg: effectiveAvg,
    category: p.category || calculateCategory(effectiveAvg),
    matchesWon: p.stats?.matchesWon ?? p.matchesWon ?? 0,
    matchesTotal: p.stats?.matchesPlayed ?? p.matchesTotal ?? 0,
    count180s: p.stats?.count180s ?? p.count180s ?? 0,
    highestCheckout: p.stats?.highestCheckout ?? p.highestCheckout ?? 0,
    isVerified: p.isVerified ?? false,
    majorTitle: p.majorTitle || (p.associationRole ? p.associationRole : undefined),
    dartBrand: p.dartBrand || 'TARGET 90%',
    dartWeight: p.preferredDartWeight || p.dartWeight || 24,
    bestLeg: p.stats?.bestLegDarts ?? p.bestLeg ?? 0,
    nationalPoints: p.nationalPoints ?? 0,
    nationalRank: p.nationalRank ?? undefined,
    mdqLeaguePoints: p.mdqLeaguePoints ?? 0,
    mdqLeagueRank: p.mdqLeagueRank ?? undefined,
    presentialPoints: p.presentialPoints ?? 0,
    presentialRank: p.presentialRank ?? undefined,
    tournamentsWonList: p.tournamentsWonList || [],
    recentHistory: p.recentHistory || [],
    status: p.status || 'ACTIVE',
  };
}

const RANKING_OPTIONS: CalmSelectOption<RankingMode>[] = [
  {
    value: 'AVG',
    label: 'Mayor promedio 501 (AVG App)',
    description: 'Ordenado por rendimiento estadístico en partidas oficiales.',
  },
  {
    value: 'LIGA_ARG',
    label: 'Liga Argentina (Circuito Federal)',
    description: 'Puntaje acumulado nacional.',
  },
  {
    value: 'LIGA_MDQ',
    label: 'Liga Marplatense',
    description: 'Campeonato regular Club Darderos Mar del Plata.',
  },
  {
    value: 'PRESENCIAL_MDQ',
    label: 'Torneos Presenciales MDQ',
    description: 'Fechas presenciales oficiales del circuito anual.',
  },
];

const CATEGORY_OPTIONS: CalmSelectOption<string>[] = [
  { value: 'ELITE', label: 'Elite Pro (70+ AVG)' },
  { value: 'AVANZADA', label: 'Avanzada (55 - 69.9 AVG)' },
  { value: 'INTERMEDIA', label: 'Intermedia (40 - 54.9 AVG)' },
  { value: 'PRINCIPIANTE', label: 'Principiante (< 40 AVG)' },
];

interface PlayerDirectoryProps {
  initialPlayers?: UltimateDartsCardData[];
}

export const PlayerDirectory: React.FC<PlayerDirectoryProps> = ({ initialPlayers }) => {
  const router = useRouter();
  const [playersList, setPlayersList] = useState<UltimateDartsCardData[]>(() => {
    if (initialPlayers && initialPlayers.length > 0) {
      return initialPlayers;
    }
    const local = getCurrentPlayerProfile(null);
    if (local && local.nickname && local.nickname !== 'ICEMAN') {
      return [CANONICAL_PLAYERS[0], mapPlayerToCard(local)];
    }
    return CANONICAL_PLAYERS;
  });

  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('TODOS');
  const [selectedProvinces, setSelectedProvinces] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [rankingMode, setRankingMode] = useState<RankingMode>('AVG');
  const [onlyMdqLeague, setOnlyMdqLeague] = useState(false);

  const countryOptions: CalmSelectOption<string>[] = useMemo(() => {
    const map = new Map<string, { code: string; name: string; flag: string; count: number }>();
    playersList.forEach((p) => {
      const countryName = p.nationality || 'Argentina';
      const countryCode = p.countryCode || 'AR';
      const flag = getCountryFlag(countryCode || countryName);
      if (!map.has(countryName)) {
        map.set(countryName, { code: countryCode, name: countryName, flag, count: 0 });
      }
      map.get(countryName)!.count += 1;
    });
    const dynamic = Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .map((c) => ({
        value: c.name,
        label: `${c.flag} ${c.name} (${c.count})`,
      }));
    return [
      { value: 'TODOS', label: `Todos los países (${playersList.length})` },
      ...dynamic,
    ];
  }, [playersList]);

  const provinceOptions: CalmSelectOption<string>[] = useMemo(() => {
    if (
      selectedCountry !== 'TODOS' &&
      selectedCountry.toLowerCase() !== 'argentina' &&
      selectedCountry.toUpperCase() !== 'AR'
    ) {
      const set = new Set<string>();
      playersList
        .filter((p) => p.nationality === selectedCountry || p.countryCode === selectedCountry)
        .forEach((p) => {
          if (p.province) set.add(p.province);
        });
      return Array.from(set)
        .sort()
        .map((p) => ({ value: p, label: p }));
    }
    return ARGENTINE_PROVINCES.map((p) => ({ value: p, label: p }));
  }, [playersList, selectedCountry]);

  const loadCloudPlayers = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/jugadores');
      if (!res.ok) throw new Error('Error al consultar /api/jugadores');
      const data = await res.json();
      if (data.players && Array.isArray(data.players) && data.players.length > 0) {
        const mapped = data.players.map(mapPlayerToCard);
        const local = getCurrentPlayerProfile(null);
        if (local && local.nickname) {
          const exists = mapped.some(
            (p: UltimateDartsCardData) =>
              p.nickname.toLowerCase() === local.nickname.toLowerCase() ||
              (local.email && p.id === local.id)
          );
          if (!exists) mapped.push(mapPlayerToCard(local));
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
    if (!initialPlayers || initialPlayers.length <= 1) {
      loadCloudPlayers();
    }
    const handleProfileUpdate = () => loadCloudPlayers();
    window.addEventListener('lpld_profile_updated', handleProfileUpdate);
    return () => window.removeEventListener('lpld_profile_updated', handleProfileUpdate);
  }, [loadCloudPlayers, initialPlayers]);

  const filteredAndSortedPlayers = useMemo(() => {
    const result = playersList.filter((player) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        player.name.toLowerCase().includes(q) ||
        player.nickname.toLowerCase().includes(q) ||
        player.city.toLowerCase().includes(q) ||
        player.club.toLowerCase().includes(q);

      const matchesCountry =
        selectedCountry === 'TODOS' ||
        player.nationality === selectedCountry ||
        player.countryCode === selectedCountry;

      const matchesProvince =
        selectedProvinces.length === 0 || selectedProvinces.includes(player.province);

      const matchesCategory =
        selectedCategories.length === 0 || selectedCategories.includes(player.category);

      const matchesMdqExclusive =
        !onlyMdqLeague ||
        player.club.includes('Darderos Mar del Plata') ||
        player.city === 'Mar del Plata' ||
        Boolean(player.mdqLeaguePoints && player.mdqLeaguePoints > 0);

      const isActive = !player.status || player.status === 'ACTIVE';

      return (
        isActive &&
        matchesSearch &&
        matchesCountry &&
        matchesProvince &&
        matchesCategory &&
        matchesMdqExclusive
      );
    });

    return result.sort((a, b) => {
      if (rankingMode === 'AVG') return b.avg - a.avg;
      if (rankingMode === 'LIGA_ARG') return (b.nationalPoints || 0) - (a.nationalPoints || 0);
      if (rankingMode === 'LIGA_MDQ') return (b.mdqLeaguePoints || 0) - (a.mdqLeaguePoints || 0);
      if (rankingMode === 'PRESENCIAL_MDQ')
        return (b.presentialPoints || 0) - (a.presentialPoints || 0);
      return 0;
    });
  }, [
    playersList,
    searchTerm,
    selectedCountry,
    selectedProvinces,
    selectedCategories,
    rankingMode,
    onlyMdqLeague,
  ]);

  return (
    <div className="space-y-6">
      {/* BARRA UNIFICADA DE FILTROS Y ORDENAMIENTO (CALM SPORT UI) */}
      <div className="bg-[#0b0f19] border border-slate-800/90 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {/* Búsqueda */}
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Buscar jugador
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Nombre, apodo o club..."
                className="w-full h-10 bg-[#0f1422] border border-slate-800 focus:border-slate-500 rounded-lg pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Criterio de Ordenamiento (SelectDropdown) */}
          <div className="lg:col-span-3">
            <SelectDropdown
              label="Ordenar clasificación por"
              value={rankingMode}
              onChange={(val) => {
                setRankingMode(val);
                if (val !== 'LIGA_MDQ') setOnlyMdqLeague(false);
              }}
              options={RANKING_OPTIONS}
            />
          </div>

          {/* País (SelectDropdown) */}
          <div className="lg:col-span-2">
            <SelectDropdown
              label="País"
              value={selectedCountry}
              onChange={(val) => {
                setSelectedCountry(val);
                setSelectedProvinces([]);
              }}
              options={countryOptions}
            />
          </div>

          {/* Provincias / Regiones (MultiSelectCheckboxDropdown) */}
          <div className="lg:col-span-2">
            <MultiSelectCheckboxDropdown
              label="Provincia / Región"
              values={selectedProvinces}
              onChange={setSelectedProvinces}
              options={provinceOptions}
              placeholder="Todas las regiones"
              allSelectedLabel="Todas las regiones"
              searchable
            />
          </div>

          {/* Categorías (MultiSelectCheckboxDropdown) */}
          <div className="lg:col-span-2">
            <MultiSelectCheckboxDropdown
              label="Categorías"
              values={selectedCategories}
              onChange={setSelectedCategories}
              options={CATEGORY_OPTIONS}
              placeholder="Todas"
              allSelectedLabel="Todas"
              maxSummaryItems={1}
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Mostrando <strong className="text-slate-200">{filteredAndSortedPlayers.length}</strong>{' '}
              jugadores activos
            </span>

            {rankingMode === 'LIGA_MDQ' && (
              <div className="py-0">
                <CalmCheckboxRow
                  checked={onlyMdqLeague}
                  onChange={setOnlyMdqLeague}
                  label="Mostrar solo miembros de Liga Marplatense"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00e676]" />
              <span>Padrón Oficial Federado</span>
            </span>

            <button
              type="button"
              onClick={() => loadCloudPlayers()}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 bg-[#0f1422] hover:bg-slate-800 border border-slate-800 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Sincronizando...' : 'Actualizar'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* GRILLA DE CARTAS COLECCIONABLES ULTIMATE DARTS */}
      {filteredAndSortedPlayers.length === 0 ? (
        <div className="p-10 text-center bg-[#0b0f19] border border-slate-800/80 rounded-xl space-y-2">
          <Trophy className="w-7 h-7 text-slate-600 mx-auto" />
          <p className="text-sm font-medium text-slate-300">
            No se encontraron jugadores con los filtros seleccionados.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setSelectedCountry('TODOS');
              setSelectedProvinces([]);
              setSelectedCategories([]);
            }}
            className="text-xs text-sky-400 hover:text-sky-300 underline"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10 justify-items-center pt-2">
          {filteredAndSortedPlayers.map((player, index) => (
            <UltimateDartsCard
              key={player.id}
              player={player}
              rankingMode={rankingMode}
              displayRank={index + 1}
              onViewFicha={(p) => router.push(`/jugadores/${encodeURIComponent(p.id)}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
