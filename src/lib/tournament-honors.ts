import { PlayerPodiumCounts, PlayerTournamentWin } from './types';

export interface ComputedTournamentHonor {
  tournamentsWonList: PlayerTournamentWin[];
  podiumCounts: PlayerPodiumCounts;
  isReigningNationalChampion: boolean;
  reigningNationalTitle?: string;
  lastTournamentRank?: number;
  lastTournamentName?: string;
  lastTournamentDate?: string;
  lastTournamentTrophy?: 'GOLD' | 'SILVER' | 'BRONZE' | 'NONE';
}

function normToken(v?: string | null): string {
  return (v || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extrae títulos ganados, medallero (1°/2°/3°) y Último Campeón Nacional transferible
 * desde la lista de torneos completados en base de datos.
 */
export function extractOfficialTournamentHonors(
  completedTournaments: any[],
  players: Array<{ id: string; nickname?: string; fullName?: string; name?: string }>
): Map<string, ComputedTournamentHonor> {
  const honors = new Map<string, ComputedTournamentHonor>();
  if (!Array.isArray(completedTournaments) || completedTournaments.length === 0) return honors;

  const ensure = (pid: string): ComputedTournamentHonor => {
    if (!honors.has(pid)) {
      honors.set(pid, {
        tournamentsWonList: [],
        podiumCounts: { gold: 0, silver: 0, bronze: 0 },
        isReigningNationalChampion: false,
      });
    }
    return honors.get(pid)!;
  };

  const matchPlayerIds = (slot: any, fallbackId?: string, fallbackName?: string): string[] => {
    const candidates: Array<{ id?: string; name?: string; isGuest?: boolean }> = [];
    if (slot) {
      candidates.push({ id: slot.id, name: slot.name, isGuest: slot.isGuest });
      if (Array.isArray(slot.teamMembers)) {
        slot.teamMembers.forEach((tm: any) =>
          candidates.push({ id: tm.id, name: tm.name, isGuest: tm.isGuest })
        );
      }
    } else if (fallbackId || fallbackName) {
      candidates.push({ id: fallbackId, name: fallbackName });
    }

    const matched = new Set<string>();
    for (const c of candidates) {
      if (c.isGuest === true || (c.id && String(c.id).trim().toLowerCase().startsWith('guest-'))) {
        continue;
      }
      const cName = normToken(c.name);
      for (const pl of players) {
        if (c.id && pl.id === c.id) {
          matched.add(pl.id);
          continue;
        }
        if (cName) {
          const pNick = normToken(pl.nickname);
          const pFull = normToken(pl.fullName || pl.name);
          if ((pNick && cName === pNick) || (pFull && cName === pFull)) matched.add(pl.id);
        }
      }
    }
    return Array.from(matched);
  };

  const sorted = [...completedTournaments].sort((a, b) => {
    const da = String(a.endDate || a.startDate || a.createdAt || '');
    const db = String(b.endDate || b.startDate || b.createdAt || '');
    return db.localeCompare(da);
  });

  let reigningNationalAssigned = false;

  for (const t of sorted) {
    const status = t.status || t.data?.status;
    if (status !== 'COMPLETED') continue;
    const title = String(t.title || t.data?.title || 'Torneo Oficial');
    const dateStr = String(t.endDate || t.startDate || t.createdAt || new Date().toISOString());
    const year = parseInt(dateStr.slice(0, 4), 10) || new Date().getFullYear();
    const podium = t.podium || t.data?.podium;
    const tStats = t.stats || t.data?.stats;
    const compMode = t.competitionMode || t.data?.competitionMode;
    const scopeLevel = t.scopeConfig?.level || t.data?.scopeConfig?.level;
    const isNational =
      compMode === 'NATIONAL_LEAGUE' ||
      scopeLevel === 'COUNTRY' ||
      scopeLevel === 'NACIONAL' ||
      normToken(title).includes('nacional');

    const firstIds = matchPlayerIds(podium?.first, tStats?.championId, tStats?.championName);
    const secondIds = matchPlayerIds(podium?.second, tStats?.runnerUpId, tStats?.runnerUpName);
    const thirdIds = matchPlayerIds(podium?.third);

    firstIds.forEach((pid) => {
      const h = ensure(pid);
      h.podiumCounts.gold += 1;
      if (!h.tournamentsWonList.some((w) => w.id === String(t.id))) {
        h.tournamentsWonList.push({ id: String(t.id), name: title, year, stage: 'Campeón (1°)' });
      }
      if (!h.lastTournamentRank) {
        h.lastTournamentRank = 1;
        h.lastTournamentName = title;
        h.lastTournamentDate = dateStr;
        h.lastTournamentTrophy = 'GOLD';
      }
    });

    if (isNational && !reigningNationalAssigned && firstIds.length > 0) {
      reigningNationalAssigned = true;
      firstIds.forEach((pid) => {
        const h = ensure(pid);
        h.isReigningNationalChampion = true;
        h.reigningNationalTitle = title;
      });
    }

    secondIds.forEach((pid) => {
      const h = ensure(pid);
      h.podiumCounts.silver += 1;
      if (!h.lastTournamentRank) {
        h.lastTournamentRank = 2;
        h.lastTournamentName = title;
        h.lastTournamentDate = dateStr;
        h.lastTournamentTrophy = 'SILVER';
      }
    });

    thirdIds.forEach((pid) => {
      const h = ensure(pid);
      h.podiumCounts.bronze += 1;
      if (!h.lastTournamentRank) {
        h.lastTournamentRank = 3;
        h.lastTournamentName = title;
        h.lastTournamentDate = dateStr;
        h.lastTournamentTrophy = 'BRONZE';
      }
    });
  }

  return honors;
}
