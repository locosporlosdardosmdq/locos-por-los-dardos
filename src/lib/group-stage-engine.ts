import { TournamentBracketMatch } from '@/lib/types';
import {
  generateSingleElimination,
  getNextPowerOfTwo,
  Participant,
} from '@/lib/bracket-engine';

export interface GroupPlayer {
  id: string;
  name: string;
  nickname?: string;
  avatarUrl?: string;
  avg?: number;
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  legsFor: number;
  legsAgainst: number;
  points: number;
}

export interface GroupMatch {
  id: string;
  player1Id: string;
  player2Id: string;
  player1Name: string;
  player2Name: string;
  scoreP1: number;
  scoreP2: number;
  status: 'SCHEDULED' | 'LIVE' | 'FINISHED';
  winnerId?: string;
  playedModality?: 'PRESENCIAL' | 'ONLINE';
  onlineRoomCode?: string;
  assignedBoardNumber?: number;
  boardAssignedAt?: string;
}

export interface GroupEnrolledPlayer {
  id: string;
  name: string;
  nickname?: string;
  avatarUrl?: string;
  seed?: number;
  avg?: number;
  isBye?: boolean;
}

export interface ZoneData {
  players: GroupPlayer[];
  matches: GroupMatch[];
}

export function sortZoneStandings(players: GroupPlayer[]): GroupPlayer[] {
  return [...players].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const diffB = b.legsFor - b.legsAgainst;
    const diffA = a.legsFor - a.legsAgainst;
    if (diffB !== diffA) return diffB - diffA;
    return b.legsFor - a.legsFor;
  });
}

export function buildPairsFromEnrolled(
  enrolled: GroupEnrolledPlayer[]
): GroupEnrolledPlayer[] {
  const pairs: GroupEnrolledPlayer[] = [];
  for (let i = 0; i < enrolled.length; i += 2) {
    const p1 = enrolled[i];
    const p2 = enrolled[i + 1];

    if (p2) {
      pairs.push({
        id: `pair-${p1.id}-${p2.id}`,
        name: `${p1.nickname || p1.name} & ${p2.nickname || p2.name}`,
        nickname: `${p1.nickname || p1.name} / ${p2.nickname || p2.name}`,
        avatarUrl: p1.avatarUrl || p2.avatarUrl || '/logos/logo-mdq.png',
        seed: Math.floor(i / 2) + 1,
        avg: Math.round(((p1.avg || 45) + (p2.avg || 45)) / 2),
      });
    } else {
      pairs.push({
        id: `pair-${p1.id}-solo`,
        name: `${p1.nickname || p1.name} (Libre)`,
        nickname: p1.nickname || p1.name,
        avatarUrl: p1.avatarUrl || '/logos/logo-mdq.png',
        seed: Math.floor(i / 2) + 1,
        avg: p1.avg || 45,
      });
    }
  }
  return pairs;
}

export function buildRoundRobinMatches(
  players: GroupPlayer[],
  zoneIndex: number
): GroupMatch[] {
  const matches: GroupMatch[] = [];
  let matchCounter = 1;

  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      matches.push({
        id: `gm-z${zoneIndex}-${matchCounter++}`,
        player1Id: players[i].id,
        player2Id: players[j].id,
        player1Name: players[i].name,
        player2Name: players[j].name,
        scoreP1: 0,
        scoreP2: 0,
        status: 'SCHEDULED',
      });
    }
  }

  return matches;
}

/**
 * Distribuye competidores equitativamente en `totalZones`.
 * En fase preliminar abierta (`allowPreviewPlaceholders`), completa cada zona hasta
 * `targetPlayersPerZone` (ej. 4 jugadores por zona) en lugar de un tope rígido de 3.
 */
export function distributeIntoZones(
  competitors: GroupEnrolledPlayer[],
  totalZones: number,
  allowPreviewPlaceholders: boolean = true,
  targetPlayersPerZone: number = 4
): Record<number, ZoneData> {
  const safeZones = Math.max(1, totalZones);
  const safeTargetPerZone = Math.max(2, targetPlayersPerZone || 4);
  const state: Record<number, ZoneData> = {};
  const zonePlayersMap: Record<number, GroupPlayer[]> = {};

  for (let i = 0; i < safeZones; i++) {
    zonePlayersMap[i] = [];
  }

  competitors.forEach((c, idx) => {
    const zIdx = idx % safeZones;
    zonePlayersMap[zIdx].push({
      id: c.id,
      name: c.name || c.nickname || 'Competidor',
      nickname: c.nickname,
      avatarUrl: c.avatarUrl,
      avg: c.avg,
      matchesPlayed: 0,
      matchesWon: 0,
      matchesLost: 0,
      legsFor: 0,
      legsAgainst: 0,
      points: 0,
    });
  });

  for (let z = 0; z < safeZones; z++) {
    const players = zonePlayersMap[z];
    if (allowPreviewPlaceholders && players.length < safeTargetPerZone) {
      while (players.length < safeTargetPerZone) {
        const slotNum = players.length + 1;
        players.push({
          id: `slot-z${z}-${slotNum}`,
          name: `Por Acreditar #${slotNum}`,
          matchesPlayed: 0,
          matchesWon: 0,
          matchesLost: 0,
          legsFor: 0,
          legsAgainst: 0,
          points: 0,
        });
      }
    }

    const matches = buildRoundRobinMatches(players, z);
    state[z] = { players, matches };
  }

  return state;
}

/** Indica si algún partido de zona ya fue jugado o tiene resultado cargado. */
export function hasPlayedGroupMatches(zonesState?: Record<number, ZoneData> | null): boolean {
  if (!zonesState) return false;
  return Object.values(zonesState).some((z) =>
    (z?.matches || []).some(
      (m: any) => m.status === 'FINISHED' || m.status === 'LIVE' || (m.scoreP1 || 0) > 0 || (m.scoreP2 || 0) > 0
    )
  );
}

export function generatePlayoffCrossMatches(
  zoneRankings: Record<number, GroupPlayer[]>,
  totalZones: number,
  qualifiersPerZone: number,
  tourneyId: string,
  bestOfLegs: number
): TournamentBracketMatch[] {
  const legTarget = Math.ceil(bestOfLegs / 2);

  const toParticipant = (p: GroupPlayer, seedNum: number): Participant => ({
    id: p.id,
    name: p.name,
    nickname: p.nickname,
    avatarUrl: p.avatarUrl || '/logos/logo-mdq.png',
    seed: seedNum,
    nationality: 'Argentina',
    countryCode: 'AR',
  });

  const orderedParticipants: Participant[] = [];

  if (totalZones === 2 && qualifiersPerZone >= 2) {
    if (zoneRankings[0]?.[0]) orderedParticipants.push(toParticipant(zoneRankings[0][0], 1));
    if (zoneRankings[1]?.[1]) orderedParticipants.push(toParticipant(zoneRankings[1][1], 4));
    if (zoneRankings[1]?.[0]) orderedParticipants.push(toParticipant(zoneRankings[1][0], 2));
    if (zoneRankings[0]?.[1]) orderedParticipants.push(toParticipant(zoneRankings[0][1], 3));
  } else if (totalZones === 4 && qualifiersPerZone >= 2) {
    const z = zoneRankings;
    if (z[0]?.[0]) orderedParticipants.push(toParticipant(z[0][0], 1));
    if (z[1]?.[1]) orderedParticipants.push(toParticipant(z[1][1], 8));
    if (z[2]?.[0]) orderedParticipants.push(toParticipant(z[2][0], 3));
    if (z[3]?.[1]) orderedParticipants.push(toParticipant(z[3][1], 6));
    if (z[1]?.[0]) orderedParticipants.push(toParticipant(z[1][0], 2));
    if (z[0]?.[1]) orderedParticipants.push(toParticipant(z[0][1], 7));
    if (z[3]?.[0]) orderedParticipants.push(toParticipant(z[3][0], 4));
    if (z[2]?.[1]) orderedParticipants.push(toParticipant(z[2][1], 5));
  } else if (totalZones === 2 && qualifiersPerZone === 1) {
    if (zoneRankings[0]?.[0]) orderedParticipants.push(toParticipant(zoneRankings[0][0], 1));
    if (zoneRankings[1]?.[0]) orderedParticipants.push(toParticipant(zoneRankings[1][0], 2));
  } else {
    let seedCounter = 1;
    for (let z = 0; z < totalZones; z++) {
      (zoneRankings[z] || []).slice(0, qualifiersPerZone).forEach((p) => {
        orderedParticipants.push(toParticipant(p, seedCounter++));
      });
    }
  }

  const bracketSize = getNextPowerOfTwo(Math.max(orderedParticipants.length, 2));
  const rawMatches = generateSingleElimination(orderedParticipants, {
    bracketSize,
    seeding: 'MANUAL',
    includeThirdPlace: true,
    legTarget,
    resolveByes: true,
  });

  return rawMatches.map((m) => ({
    ...m,
    id: `${tourneyId}-${m.id}`,
    nextMatchId: m.nextMatchId ? `${tourneyId}-${m.nextMatchId}` : undefined,
    loserNextMatchId: m.loserNextMatchId ? `${tourneyId}-${m.loserNextMatchId}` : undefined,
  }));
}
