import { ARGENTINE_PROVINCES, getCountryFlag } from './constants';
import { PlayerCategory, PlayerScopedStats, TrainingScopedSummary } from './types';
import { CalmSelectOption } from '@/components/ui/CalmSelect';

export interface FilterablePlayerShape {
  id: string;
  name?: string;
  fullName?: string;
  nickname?: string;
  nationality?: string;
  countryCode?: string;
  province?: string;
  city?: string;
  club?: string;
  category?: PlayerCategory;
  nationalPoints?: number;
  mdqLeaguePoints?: number;
  tournamentsWonList?: Array<{ id?: string; name: string; year: number }>;
  scopedStats?: PlayerScopedStats;
}

export const LEVEL_FILTER_OPTIONS: CalmSelectOption<string>[] = [
  { value: 'ELITE', label: 'Elite Pro (70+ AVG)' },
  { value: 'AVANZADA', label: 'Avanzada (55 - 69.9 AVG)' },
  { value: 'INTERMEDIA', label: 'Intermedia (40 - 54.9 AVG)' },
  { value: 'PRINCIPIANTE', label: 'Principiante (< 40 AVG)' },
];

export function buildLeagueFilterOptions(players: FilterablePlayerShape[]): CalmSelectOption<string>[] {
  const base: CalmSelectOption<string>[] = [
    { value: 'TODAS', label: 'Todas las ligas y divisiones' },
    { value: 'NATIONAL_LEAGUE', label: 'Liga Nacional (Circuito Federal)' },
    { value: 'LOCAL_LEAGUE', label: 'Liga Local / Marplatense' },
    { value: 'DIV_PROFESIONAL', label: 'Liga — División Profesional (Elite / Avanzada)' },
    { value: 'DIV_INTERMEDIO', label: 'Liga — División Intermedia' },
    { value: 'DIV_PRINCIPIANTE', label: 'Liga — División Principiante' },
  ];

  const dynamicComps = new Map<string, { name: string; count: number }>();
  for (const p of players) {
    const byComp = p.scopedStats?.byCompetitionId;
    if (!byComp) continue;
    for (const [cid, rec] of Object.entries(byComp)) {
      if (!rec?.name || (rec.stats?.matchesPlayed || 0) <= 0) continue;
      const cur = dynamicComps.get(cid) || { name: rec.name, count: 0 };
      cur.count += 1;
      dynamicComps.set(cid, cur);
    }
  }

  Array.from(dynamicComps.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .forEach(([cid, info]) => {
      base.push({
        value: `COMP:${cid}`,
        label: `${info.name} (${info.count})`,
      });
    });

  return base;
}

export function hasDisputedAnyLeague(p: FilterablePlayerShape): boolean {
  const sc = p.scopedStats;
  return (
    (sc?.nationalLeague?.matchesPlayed || 0) > 0 ||
    (sc?.localLeague?.matchesPlayed || 0) > 0 ||
    (sc?.nationalTotalPoints || 0) > 0 ||
    (p.nationalPoints || 0) > 0 ||
    (p.mdqLeaguePoints || 0) > 0
  );
}

export function matchesLeagueFilter(p: FilterablePlayerShape, leagueFilter: string): boolean {
  if (!leagueFilter || leagueFilter === 'TODAS') return true;
  const sc = p.scopedStats;

  if (leagueFilter === 'NATIONAL_LEAGUE') {
    return (
      (sc?.nationalLeague?.matchesPlayed || 0) > 0 ||
      (sc?.nationalTotalPoints || 0) > 0 ||
      (p.nationalPoints || 0) > 0
    );
  }

  if (leagueFilter === 'LOCAL_LEAGUE') {
    return (
      (sc?.localLeague?.matchesPlayed || 0) > 0 ||
      (p.mdqLeaguePoints || 0) > 0 ||
      Object.values(sc?.byCompetitionId || {}).some((c) => c.scope === 'LOCAL_LEAGUE')
    );
  }

  if (leagueFilter === 'DIV_PROFESIONAL') {
    const inProComp = Object.values(sc?.byCompetitionId || {}).some((c) =>
      /pro|elite|primera|divisi[oó]n a/i.test(c.name)
    );
    return inProComp || (hasDisputedAnyLeague(p) && (p.category === 'ELITE' || p.category === 'AVANZADA'));
  }

  if (leagueFilter === 'DIV_INTERMEDIO') {
    const inMidComp = Object.values(sc?.byCompetitionId || {}).some((c) =>
      /intermed|segunda|divisi[oó]n b/i.test(c.name)
    );
    return inMidComp || (hasDisputedAnyLeague(p) && p.category === 'INTERMEDIA');
  }

  if (leagueFilter === 'DIV_PRINCIPIANTE') {
    const inBegComp = Object.values(sc?.byCompetitionId || {}).some((c) =>
      /princip|iniciante|tercera|divisi[oó]n c/i.test(c.name)
    );
    return inBegComp || (hasDisputedAnyLeague(p) && p.category === 'PRINCIPIANTE');
  }

  if (leagueFilter.startsWith('COMP:')) {
    const cid = leagueFilter.slice(5);
    return Boolean(sc?.byCompetitionId?.[cid] && (sc.byCompetitionId[cid].stats?.matchesPlayed || 0) > 0);
  }

  return true;
}

export function buildCountryFilterOptions(players: FilterablePlayerShape[]): CalmSelectOption<string>[] {
  const map = new Map<string, { code: string; name: string; flag: string; count: number }>();
  players.forEach((p) => {
    const name = p.nationality || 'Argentina';
    const code = p.countryCode || 'AR';
    const flag = getCountryFlag(code || name);
    if (!map.has(name)) map.set(name, { code, name, flag, count: 0 });
    map.get(name)!.count += 1;
  });
  return [
    { value: 'TODOS', label: `Todos los países (${players.length})` },
    ...Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .map((c) => ({ value: c.name, label: `${c.flag} ${c.name} (${c.count})` })),
  ];
}

export function buildProvinceFilterOptions(
  players: FilterablePlayerShape[],
  selectedCountry: string
): CalmSelectOption<string>[] {
  if (
    selectedCountry !== 'TODOS' &&
    selectedCountry.toLowerCase() !== 'argentina' &&
    selectedCountry.toUpperCase() !== 'AR'
  ) {
    const set = new Set<string>();
    players
      .filter((p) => p.nationality === selectedCountry || p.countryCode === selectedCountry)
      .forEach((p) => {
        if (p.province) set.add(p.province);
      });
    return Array.from(set)
      .sort()
      .map((prov) => ({ value: prov, label: prov }));
  }
  return ARGENTINE_PROVINCES.map((prov) => ({ value: prov, label: prov }));
}

export function buildLocalityFilterOptions(
  players: FilterablePlayerShape[],
  selectedCountry: string,
  selectedProvinces: string[]
): CalmSelectOption<string>[] {
  const counts = new Map<string, number>();
  players.forEach((p) => {
    if (
      selectedCountry !== 'TODOS' &&
      p.nationality !== selectedCountry &&
      p.countryCode !== selectedCountry
    ) {
      return;
    }
    if (selectedProvinces.length > 0 && (!p.province || !selectedProvinces.includes(p.province))) {
      return;
    }
    const city = (p.city || '').trim();
    if (!city) return;
    counts.set(city, (counts.get(city) || 0) + 1);
  });

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([city, count]) => ({ value: city, label: `${city} (${count})` }));
}

export function formatIsolatedTrainingSummary(training?: TrainingScopedSummary): {
  hasTraining: boolean;
  primaryText: string;
  secondaryText: string;
} {
  if (!training || (training.totalSessions || 0) <= 0) {
    return {
      hasTraining: false,
      primaryText: 'Sin sesiones',
      secondaryText: 'Práctica aislada',
    };
  }

  const parts: string[] = [];
  if (typeof training.bobs27BestScore === 'number') parts.push(`B27 ${training.bobs27BestScore}`);
  if (typeof training.checkout121BestTarget === 'number') parts.push(`C121 ${training.checkout121BestTarget}`);
  if (typeof training.aroundClockBestDarts === 'number') parts.push(`Reloj ${training.aroundClockBestDarts}d`);

  const streakTxt = training.currentStreakDays > 0 ? ` • Racha ${training.currentStreakDays}d` : '';

  return {
    hasTraining: true,
    primaryText: `${training.totalSessions} ses.${streakTxt}`,
    secondaryText: parts.length > 0 ? parts.slice(0, 2).join(' · ') : 'Ámbito TRAINING',
  };
}
