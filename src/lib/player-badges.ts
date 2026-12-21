import { calculateCategory } from './constants';
import { PlayerCategory, PlayerPodiumCounts, PlayerScopedStats, PlayerStats } from './types';
export { extractOfficialTournamentHonors, type ComputedTournamentHonor } from './tournament-honors';

export type PlayerBadgeId =
  | 'REIGNING_NATIONAL_CHAMPION'
  | 'KING_180_OFFICIAL'
  | 'KING_180_APP'
  | 'TON_PLUS_MACHINE'
  | 'LIGHTNING_LEG_501'
  | 'LIGHTNING_SET_501'
  | 'TOURNAMENT_TITLES'
  | 'OFFICIAL_PODIUMS';

export type BadgeTone = 'GOLD' | 'PLATINUM' | 'EMERALD' | 'CRIMSON' | 'STEEL';

export interface PlayerBadgeItem {
  id: PlayerBadgeId;
  shortLabel: string;
  title: string;
  metricLabel: string;
  description: string;
  tone: BadgeTone;
  isRecordLeader: boolean;
  isTransferable?: boolean;
  priority: number;
}

export interface PlayerBadgeSnapshotInput {
  id: string;
  name?: string;
  fullName?: string;
  nickname?: string;
  avg?: number;
  estimatedAvg?: number;
  category?: PlayerCategory;
  matchesTotal?: number;
  count180s?: number;
  count140Plus?: number;
  count100Plus?: number;
  bestLeg?: number;
  bestSet?: number;
  stats?: Partial<PlayerStats>;
  scopedStats?: PlayerScopedStats;
  tournamentsWonList?: Array<{ id?: string; name: string; year: number; stage?: string }>;
  podiumCounts?: PlayerPodiumCounts;
  isReigningNationalChampion?: boolean;
  reigningNationalTitle?: string;
  lastTournamentRank?: number;
  lastTournamentTrophy?: 'GOLD' | 'SILVER' | 'BRONZE' | 'NONE';
}

export function resolveOfficialAvgAndCategory(player: {
  estimatedAvg?: number;
  avg?: number;
  category?: PlayerCategory;
  matchesTotal?: number;
  stats?: Partial<PlayerStats>;
  manualCategoryOverride?: PlayerCategory;
}): {
  effectiveAvg: number;
  hasOfficialMatches: boolean;
  officialMatchesCount: number;
  effectiveCategory: PlayerCategory;
} {
  const officialMatchesCount = Number(player.stats?.matchesPlayed ?? player.matchesTotal ?? 0);
  const rawOverall = Number(player.stats?.overallAvg ?? 0);
  const rawEstimated = Number(player.estimatedAvg ?? player.avg ?? rawOverall ?? 45);
  const hasOfficialMatches = officialMatchesCount > 0 && rawOverall > 0;
  const effectiveAvg = Number((hasOfficialMatches ? rawOverall : rawEstimated || 45).toFixed(2));
  const effectiveCategory =
    player.manualCategoryOverride ||
    (hasOfficialMatches
      ? calculateCategory(effectiveAvg)
      : player.category || calculateCategory(effectiveAvg));

  return { effectiveAvg, hasOfficialMatches, officialMatchesCount, effectiveCategory };
}

export function getOfficialCompetition180s(p: PlayerBadgeSnapshotInput): number {
  const sc = p.scopedStats;
  if (!sc) return 0;
  return (
    (sc.standaloneTournament?.count180s || 0) +
    (sc.localLeague?.count180s || 0) +
    (sc.nationalLeague?.count180s || 0)
  );
}

export function getTotalTonPlusCount(p: PlayerBadgeSnapshotInput): number {
  return (
    Number(p.stats?.count100Plus ?? p.count100Plus ?? 0) +
    Number(p.stats?.count140Plus ?? p.count140Plus ?? 0) +
    Number(p.stats?.count180s ?? p.count180s ?? 0)
  );
}

export function getBestLeg501DO(p: PlayerBadgeSnapshotInput): number {
  const v = Number(p.stats?.bestLegDarts ?? p.bestLeg ?? 0);
  return v >= 9 && v < 99 ? v : 0;
}

export function getBestSet501DO(p: PlayerBadgeSnapshotInput): number {
  const v = Number(p.stats?.bestSetDarts ?? p.bestSet ?? (p.scopedStats as any)?.bestSetDarts ?? 0);
  return v >= 9 && v < 300 ? v : 0;
}

export function resolvePodiumSummary(p: PlayerBadgeSnapshotInput): PlayerPodiumCounts {
  const explicit = p.podiumCounts;
  const wonCount = Array.isArray(p.tournamentsWonList) ? p.tournamentsWonList.length : 0;
  let gold = Math.max(explicit?.gold || 0, wonCount);
  let silver = explicit?.silver || 0;
  let bronze = explicit?.bronze || 0;
  if (gold === 0 && (p.lastTournamentRank === 1 || p.lastTournamentTrophy === 'GOLD')) gold = 1;
  if (silver === 0 && (p.lastTournamentRank === 2 || p.lastTournamentTrophy === 'SILVER')) silver = 1;
  if (bronze === 0 && (p.lastTournamentRank === 3 || p.lastTournamentTrophy === 'BRONZE')) bronze = 1;
  return { gold, silver, bronze };
}

export interface CohortRecordLeaders {
  maxApp180s: number;
  maxOfficial180s: number;
  maxTonPlus: number;
  minBestLeg501: number;
  minBestSet501: number;
}

export function computeCohortRecordLeaders(cohort: PlayerBadgeSnapshotInput[]): CohortRecordLeaders {
  let maxApp180s = 0;
  let maxOfficial180s = 0;
  let maxTonPlus = 0;
  let minBestLeg501 = 0;
  let minBestSet501 = 0;

  for (const p of cohort) {
    const app180 = Number(p.stats?.count180s ?? p.count180s ?? 0);
    const off180 = getOfficialCompetition180s(p);
    const tonPlus = getTotalTonPlusCount(p);
    const leg = getBestLeg501DO(p);
    const set = getBestSet501DO(p);
    if (app180 > maxApp180s) maxApp180s = app180;
    if (off180 > maxOfficial180s) maxOfficial180s = off180;
    if (tonPlus > maxTonPlus) maxTonPlus = tonPlus;
    if (leg > 0 && (minBestLeg501 === 0 || leg < minBestLeg501)) minBestLeg501 = leg;
    if (set > 0 && (minBestSet501 === 0 || set < minBestSet501)) minBestSet501 = set;
  }
  return { maxApp180s, maxOfficial180s, maxTonPlus, minBestLeg501, minBestSet501 };
}

export function getPlayerBadges(
  player: PlayerBadgeSnapshotInput,
  cohort: PlayerBadgeSnapshotInput[] = [player]
): PlayerBadgeItem[] {
  const leaders = computeCohortRecordLeaders(cohort.length > 0 ? cohort : [player]);
  const badges: PlayerBadgeItem[] = [];

  if (player.isReigningNationalChampion) {
    badges.push({
      id: 'REIGNING_NATIONAL_CHAMPION',
      shortLabel: 'CAMPEÓN NAC.',
      title: 'Último Campeón Nacional',
      metricLabel: player.reigningNationalTitle || 'Título Nacional Vigente',
      description: 'Insignia dorada transferible del último Campeonato Nacional oficial disputado.',
      tone: 'GOLD',
      isRecordLeader: true,
      isTransferable: true,
      priority: 1,
    });
  }

  const off180 = getOfficialCompetition180s(player);
  if (leaders.maxOfficial180s > 0 && off180 === leaders.maxOfficial180s) {
    badges.push({
      id: 'KING_180_OFFICIAL',
      shortLabel: `180 OFIC. (${off180})`,
      title: 'Rey de 180s Oficiales',
      metricLabel: `${off180} en Torneos/Ligas`,
      description: 'Líder activo de visitas de 180 puntos en torneos y ligas oficiales.',
      tone: 'CRIMSON',
      isRecordLeader: true,
      isTransferable: true,
      priority: 2,
    });
  }

  const bestLeg = getBestLeg501DO(player);
  if (leaders.minBestLeg501 > 0 && bestLeg === leaders.minBestLeg501) {
    badges.push({
      id: 'LIGHTNING_LEG_501',
      shortLabel: `LEG ${bestLeg}D`,
      title: 'Cierre Relámpago (Leg 501 DO)',
      metricLabel: `${bestLeg} dardos`,
      description: 'Menor cantidad de dardos en la plataforma para cerrar un Leg 501 Double Out.',
      tone: 'EMERALD',
      isRecordLeader: true,
      isTransferable: true,
      priority: 3,
    });
  }

  const bestSet = getBestSet501DO(player);
  if (leaders.minBestSet501 > 0 && bestSet === leaders.minBestSet501) {
    badges.push({
      id: 'LIGHTNING_SET_501',
      shortLabel: `SET ${bestSet}D`,
      title: 'Cierre Relámpago (Set 501 DO)',
      metricLabel: `${bestSet} dardos`,
      description: 'Menor cantidad de dardos empleada para cerrar un Set oficial en 501 Double Out.',
      tone: 'EMERALD',
      isRecordLeader: true,
      isTransferable: true,
      priority: 4,
    });
  }

  const app180 = Number(player.stats?.count180s ?? player.count180s ?? 0);
  if (leaders.maxApp180s > 0 && app180 === leaders.maxApp180s) {
    badges.push({
      id: 'KING_180_APP',
      shortLabel: `180 APP (${app180})`,
      title: 'Rey de 180s (App)',
      metricLabel: `${app180} totales`,
      description: 'Líder global de visitas perfectas de 180 puntos en toda la aplicación.',
      tone: 'CRIMSON',
      isRecordLeader: true,
      isTransferable: true,
      priority: 5,
    });
  }

  const tonPlus = getTotalTonPlusCount(player);
  if (leaders.maxTonPlus > 0 && tonPlus === leaders.maxTonPlus) {
    badges.push({
      id: 'TON_PLUS_MACHINE',
      shortLabel: `TON+ (${tonPlus})`,
      title: 'Máquina de 100+ (Ton+)',
      metricLabel: `${tonPlus} rondas 100+`,
      description: 'Mayor volumen de visitas de 3 dardos con 100 o más puntos (100+, 140+ y 180s).',
      tone: 'PLATINUM',
      isRecordLeader: true,
      isTransferable: true,
      priority: 6,
    });
  }

  const podiums = resolvePodiumSummary(player);
  const totalPodiums = podiums.gold + podiums.silver + podiums.bronze;

  if (podiums.gold > 0) {
    badges.push({
      id: 'TOURNAMENT_TITLES',
      shortLabel: `${podiums.gold}x CAMPEÓN`,
      title: 'Torneos Oficiales Ganados',
      metricLabel: `${podiums.gold} ${podiums.gold === 1 ? 'título' : 'títulos'}`,
      description: 'Campeonatos oficiales obtenidos en el circuito.',
      tone: 'GOLD',
      isRecordLeader: false,
      priority: 7,
    });
  }

  if (totalPodiums > 0) {
    badges.push({
      id: 'OFFICIAL_PODIUMS',
      shortLabel: `${totalPodiums} PODIOS`,
      title: 'Podios en Competencias Oficiales',
      metricLabel: `${podiums.gold} Oro • ${podiums.silver} Plata • ${podiums.bronze} Bronce`,
      description: 'Presencias acumuladas en el Top 3 de competencias oficiales.',
      tone: 'STEEL',
      isRecordLeader: false,
      priority: 8,
    });
  }

  return badges.sort((a, b) => a.priority - b.priority);
}
