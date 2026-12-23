import {
  CompetitionScope,
  MatchConfig,
  Tournament,
  TournamentBracketMatch,
} from './types';
import { computePodium, reportResult } from './bracket-engine';
import { getAdminRequestHeaders } from './client-auth';
import { enqueueClubBoardActionForSync } from './offline-sync';

export type ClubMatchOriginType = 'BRACKET' | 'GROUP';

export interface AssignableClubMatch {
  id: string;
  originType: ClubMatchOriginType;
  zoneNumber?: number;
  round: number;
  matchIndex: number;
  stageLabel: string;
  legTarget: number;
  distanceMode: 'LEGS' | 'SETS';
  setTarget: number;
  player1: {
    id: string;
    name: string;
    avatarUrl?: string;
    teamMemberIds: string[];
  };
  player2: {
    id: string;
    name: string;
    avatarUrl?: string;
    teamMemberIds: string[];
  };
  scoreP1: number;
  scoreP2: number;
  status: 'SCHEDULED' | 'LIVE' | 'FINISHED';
  assignedBoardNumber?: number;
  boardAssignedAt?: string;
  hasBusyPlayerConflict?: boolean;
}

export interface ClubBoardState {
  boardNumber: number;
  isDisabled: boolean;
  assignedMatch: AssignableClubMatch | null;
}

export type BoardPatchAction =
  | {
      action: 'ASSIGN_BOARD';
      boardNumber: number;
      matchId: string;
      originType?: ClubMatchOriginType;
    }
  | {
      action: 'RELEASE_BOARD';
      boardNumber: number;
    }
  | {
      action: 'AUTO_ASSIGN_BOARDS';
    }
  | {
      action: 'UPDATE_BOARDS_CONFIG';
      boardsCount?: number;
      autoAssignBoards?: boolean;
      disabledBoards?: number[];
    }
  | {
      action: 'START_BOARD_MATCH';
      boardNumber: number;
      matchId: string;
    }
  | {
      action: 'REPORT_BOARD_RESULT';
      boardNumber: number;
      matchId: string;
      scoreP1: number;
      scoreP2: number;
      winnerId: string;
    };

function isValidPlayableCompetitor(name?: string, id?: string): boolean {
  if (!name || !id) return false;
  const normalized = name.trim().toLowerCase();
  if (!normalized || normalized.startsWith('por definir') || normalized.includes('bye')) {
    return false;
  }
  return true;
}

function extractCompetitorIds(player?: {
  id: string;
  teamMembers?: Array<{ id: string }>;
}): string[] {
  if (!player) return [];
  const ids = [player.id];
  if (Array.isArray(player.teamMembers)) {
    for (const tm of player.teamMembers) {
      if (tm?.id) ids.push(tm.id);
    }
  }
  return Array.from(new Set(ids.filter(Boolean)));
}

export function getTournamentCompetitionScopeForBoard(
  t: Tournament
): 'STANDALONE_TOURNAMENT' | 'LOCAL_LEAGUE' | 'NATIONAL_LEAGUE' {
  if (t.competitionMode === 'NATIONAL_LEAGUE') return 'NATIONAL_LEAGUE';
  if (t.competitionMode === 'LOCAL_LEAGUE' || t.leagueId) return 'LOCAL_LEAGUE';
  return 'STANDALONE_TOURNAMENT';
}

/**
 * Extrae todos los partidos listos o en curso (tanto de Fase de Grupos como de Llave)
 * con jugadores definidos, sin Byes y no finalizados.
 */
export function collectPlayableClubMatches(tournament: Tournament): AssignableClubMatch[] {
  const list: AssignableClubMatch[] = [];
  const defaultLegTarget = tournament.bestOfLegs || 3;
  const defaultDistMode = tournament.roundLegsConfig?.distanceMode || 'LEGS';

  // 1. Fase de Grupos (si existe zonesState con cruces pendientes/activos)
  const zonesState = tournament.groupStageData?.zonesState;
  if (zonesState && typeof zonesState === 'object') {
    const zoneKeys = Object.keys(zonesState)
      .map(Number)
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b);

    // Intercalar por índice de cruce entre zonas para que todas las zonas avancen parejo en las dianas
    const maxMatchesInZone = zoneKeys.reduce(
      (acc, z) => Math.max(acc, Array.isArray(zonesState[z]?.matches) ? zonesState[z].matches.length : 0),
      0
    );

    for (let mIdx = 0; mIdx < maxMatchesInZone; mIdx++) {
      for (const zNum of zoneKeys) {
        const zone = zonesState[zNum];
        const gm = zone?.matches?.[mIdx];
        if (!gm || gm.status === 'FINISHED' || gm.winnerId) continue;
        if (
          !isValidPlayableCompetitor(gm.player1Name, gm.player1Id) ||
          !isValidPlayableCompetitor(gm.player2Name, gm.player2Id)
        ) {
          continue;
        }
        const zoneLetter = String.fromCharCode(64 + zNum);
        list.push({
          id: gm.id,
          originType: 'GROUP',
          zoneNumber: zNum,
          round: 0,
          matchIndex: mIdx,
          stageLabel: `Grupo ${zoneLetter}`,
          legTarget: defaultLegTarget,
          distanceMode: 'LEGS',
          setTarget: 1,
          player1: {
            id: gm.player1Id,
            name: gm.player1Name,
            teamMemberIds: [gm.player1Id],
          },
          player2: {
            id: gm.player2Id,
            name: gm.player2Name,
            teamMemberIds: [gm.player2Id],
          },
          scoreP1: gm.scoreP1 || 0,
          scoreP2: gm.scoreP2 || 0,
          status: gm.status || 'SCHEDULED',
          assignedBoardNumber: gm.assignedBoardNumber,
          boardAssignedAt: gm.boardAssignedAt,
        });
      }
    }
  }

  // 2. Cuadro Eliminatorio (Winners, Losers, Finals, 3er Puesto)
  const bracketMatches = [...(tournament.matches || [])]
    .filter((m) => {
      if (m.isBye || m.isDeadBye || m.status === 'FINISHED' || m.winnerId) return false;
      if (m.note && (m.note === 'No requerido' || m.note.toUpperCase().includes('BYE'))) return false;
      return (
        isValidPlayableCompetitor(m.player1?.name, m.player1?.id) &&
        isValidPlayableCompetitor(m.player2?.name, m.player2?.id)
      );
    })
    .sort((a, b) => {
      const rankBracket = (bt?: string) => (bt === 'WINNERS' ? 0 : bt === 'LOSERS' ? 1 : 2);
      if (a.round !== b.round) return a.round - b.round;
      if (rankBracket(a.bracketType) !== rankBracket(b.bracketType)) {
        return rankBracket(a.bracketType) - rankBracket(b.bracketType);
      }
      return a.matchIndex - b.matchIndex;
    });

  for (const m of bracketMatches) {
    if (!m.player1 || !m.player2) continue;
    const stageLabel =
      m.matchRole === 'THIRD_PLACE'
        ? '3er Puesto'
        : m.bracketType === 'FINALS'
        ? 'Gran Final'
        : m.bracketType === 'LOSERS'
        ? `Perdedores R${m.round}`
        : `Ronda ${m.round} • #${m.matchIndex + 1}`;

    list.push({
      id: m.id,
      originType: 'BRACKET',
      round: m.round,
      matchIndex: m.matchIndex,
      stageLabel,
      legTarget: m.legTarget || defaultLegTarget,
      distanceMode: m.distanceMode || defaultDistMode,
      setTarget: m.setTarget || 1,
      player1: {
        id: m.player1.id,
        name: m.player1.name,
        avatarUrl: m.player1.avatarUrl,
        teamMemberIds: extractCompetitorIds(m.player1),
      },
      player2: {
        id: m.player2.id,
        name: m.player2.name,
        avatarUrl: m.player2.avatarUrl,
        teamMemberIds: extractCompetitorIds(m.player2),
      },
      scoreP1: m.scoreP1 || 0,
      scoreP2: m.scoreP2 || 0,
      status: m.status,
      assignedBoardNumber: m.assignedBoardNumber,
      boardAssignedAt: m.boardAssignedAt,
    });
  }

  // Marcar conflictos de jugadores que ya están ocupados en otra diana activa
  const busyPlayerIds = new Set<string>();
  for (const item of list) {
    if (item.assignedBoardNumber && item.assignedBoardNumber > 0) {
      item.player1.teamMemberIds.forEach((id) => busyPlayerIds.add(id));
      item.player2.teamMemberIds.forEach((id) => busyPlayerIds.add(id));
    }
  }

  return list.map((item) => {
    if (item.assignedBoardNumber && item.assignedBoardNumber > 0) {
      return { ...item, hasBusyPlayerConflict: false };
    }
    const conflict =
      item.player1.teamMemberIds.some((id) => busyPlayerIds.has(id)) ||
      item.player2.teamMemberIds.some((id) => busyPlayerIds.has(id));
    return { ...item, hasBusyPlayerConflict: conflict };
  });
}

export function getClubBoardStates(tournament: Tournament): ClubBoardState[] {
  const count = Math.max(0, Math.min(32, Number(tournament.boardsCount || 0)));
  if (count === 0) return [];
  const disabledSet = new Set(tournament.disabledBoards || []);
  const playable = collectPlayableClubMatches(tournament);

  return Array.from({ length: count }, (_, idx) => {
    const boardNumber = idx + 1;
    const assignedMatch =
      playable.find((m) => m.assignedBoardNumber === boardNumber) || null;
    return {
      boardNumber,
      isDisabled: disabledSet.has(boardNumber),
      assignedMatch,
    };
  });
}

export function getQueuedUnassignedMatches(tournament: Tournament): AssignableClubMatch[] {
  return collectPlayableClubMatches(tournament).filter(
    (m) => !m.assignedBoardNumber || m.assignedBoardNumber <= 0
  );
}

function mutateMatchAssignment(
  tournament: Tournament,
  predicate: (matchId: string) => boolean,
  updater: (prev: {
    assignedBoardNumber?: number;
    boardAssignedAt?: string;
    status: 'SCHEDULED' | 'LIVE' | 'FINISHED';
  }) => {
    assignedBoardNumber?: number;
    boardAssignedAt?: string;
    status?: 'SCHEDULED' | 'LIVE' | 'FINISHED';
  }
): Tournament {
  const nextMatches = (tournament.matches || []).map((m) => {
    if (!predicate(m.id)) return m;
    const patch = updater({
      assignedBoardNumber: m.assignedBoardNumber,
      boardAssignedAt: m.boardAssignedAt,
      status: m.status,
    });
    return {
      ...m,
      assignedBoardNumber: patch.assignedBoardNumber,
      boardAssignedAt: patch.boardAssignedAt,
      status: patch.status || m.status,
    };
  });

  let nextGroupStageData = tournament.groupStageData;
  if (nextGroupStageData?.zonesState) {
    const nextZones: Record<string, any> = {};
    for (const [zKey, zVal] of Object.entries<any>(nextGroupStageData.zonesState)) {
      nextZones[zKey] = {
        ...zVal,
        matches: Array.isArray(zVal?.matches)
          ? zVal.matches.map((gm: any) => {
              if (!predicate(gm.id)) return gm;
              const patch = updater({
                assignedBoardNumber: gm.assignedBoardNumber,
                boardAssignedAt: gm.boardAssignedAt,
                status: gm.status || 'SCHEDULED',
              });
              return {
                ...gm,
                assignedBoardNumber: patch.assignedBoardNumber,
                boardAssignedAt: patch.boardAssignedAt,
                status: patch.status || gm.status,
              };
            })
          : [],
      };
    }
    nextGroupStageData = { ...nextGroupStageData, zonesState: nextZones };
  }

  return {
    ...tournament,
    matches: nextMatches,
    groupStageData: nextGroupStageData,
  };
}

export function releaseClubBoard(tournament: Tournament, boardNumber: number): Tournament {
  const playable = collectPlayableClubMatches(tournament);
  const targetIds = new Set(
    playable.filter((m) => m.assignedBoardNumber === boardNumber).map((m) => m.id)
  );
  if (targetIds.size === 0) return tournament;
  return mutateMatchAssignment(
    tournament,
    (id) => targetIds.has(id),
    (prev) => ({
      assignedBoardNumber: undefined,
      boardAssignedAt: undefined,
      status: prev.status === 'FINISHED' ? 'FINISHED' : 'SCHEDULED',
    })
  );
}

export function assignMatchToClubBoard(
  tournament: Tournament,
  matchId: string,
  boardNumber: number
): Tournament {
  const clearedBoard = releaseClubBoard(tournament, boardNumber);
  const nowIso = new Date().toISOString();
  return mutateMatchAssignment(
    clearedBoard,
    (id) => id === matchId,
    (prev) => ({
      assignedBoardNumber: boardNumber,
      boardAssignedAt: nowIso,
      status: prev.status === 'FINISHED' ? 'FINISHED' : prev.status,
    })
  );
}

export function markBoardMatchLive(
  tournament: Tournament,
  boardNumber: number,
  matchId: string
): Tournament {
  return mutateMatchAssignment(
    tournament,
    (id) => id === matchId,
    (prev) => {
      if (prev.assignedBoardNumber !== boardNumber || prev.status === 'FINISHED') {
        return prev;
      }
      return {
        ...prev,
        status: 'LIVE',
      };
    }
  );
}

export function autoAssignFreeClubBoards(tournament: Tournament): Tournament {
  const count = Math.max(0, Math.min(32, Number(tournament.boardsCount || 0)));
  if (count === 0) return tournament;

  let working = { ...tournament };
  const disabledSet = new Set(working.disabledBoards || []);

  for (let boardNum = 1; boardNum <= count; boardNum++) {
    if (disabledSet.has(boardNum)) continue;
    const states = getClubBoardStates(working);
    const boardState = states.find((b) => b.boardNumber === boardNum);
    if (!boardState || boardState.assignedMatch) continue;

    const candidate = getQueuedUnassignedMatches(working).find(
      (m) => !m.hasBusyPlayerConflict
    );
    if (!candidate) break;
    working = assignMatchToClubBoard(working, candidate.id, boardNum);
  }

  return working;
}

export function applyClubBoardMatchResult(
  tournament: Tournament,
  boardNumber: number,
  matchId: string,
  scoreP1: number,
  scoreP2: number,
  winnerId: string
): { updated: Tournament; applied: boolean } {
  const playable = collectPlayableClubMatches(tournament);
  const assigned = playable.find(
    (m) => m.id === matchId && m.assignedBoardNumber === boardNumber
  );
  if (!assigned) {
    return { updated: tournament, applied: false };
  }

  let nextTourney: Tournament = { ...tournament };

  if (assigned.originType === 'BRACKET' && nextTourney.matches) {
    const reported = reportResult(nextTourney.matches, matchId, {
      scoreP1,
      scoreP2,
      winnerId,
    }).map((m) =>
      m.id === matchId
        ? {
            ...m,
            playedModality: 'PRESENCIAL' as const,
            assignedBoardNumber: undefined,
            boardAssignedAt: undefined,
          }
        : m
    );
    const podiumFormat =
      nextTourney.format === 'DOUBLE_ELIMINATION'
        ? 'DOUBLE_ELIMINATION'
        : 'SINGLE_ELIMINATION';
    nextTourney = {
      ...nextTourney,
      matches: reported,
      podium: computePodium(reported, podiumFormat),
    };
  } else if (assigned.originType === 'GROUP' && nextTourney.groupStageData?.zonesState) {
    const gData = nextTourney.groupStageData;
    const zNum = assigned.zoneNumber;
    const currentZone = zNum !== undefined ? gData.zonesState[zNum] : null;
    if (!currentZone || zNum === undefined) {
      return { updated: tournament, applied: false };
    }
    const matchObj = currentZone.matches.find((m: any) => m.id === matchId);
    if (!matchObj || matchObj.status === 'FINISHED') {
      return { updated: tournament, applied: false };
    }

    const updatedMatches = currentZone.matches.map((m: any) =>
      m.id === matchId
        ? {
            ...m,
            scoreP1,
            scoreP2,
            status: 'FINISHED' as const,
            winnerId,
            playedModality: 'PRESENCIAL' as const,
            assignedBoardNumber: undefined,
            boardAssignedAt: undefined,
          }
        : m
    );

    const updatedPlayers = (currentZone.players || []).map((p: any) => {
      if (p.id === matchObj.player1Id) {
        const isWin = winnerId === p.id;
        return {
          ...p,
          matchesPlayed: (p.matchesPlayed || 0) + 1,
          matchesWon: (p.matchesWon || 0) + (isWin ? 1 : 0),
          matchesLost: (p.matchesLost || 0) + (!isWin ? 1 : 0),
          legsFor: (p.legsFor || 0) + scoreP1,
          legsAgainst: (p.legsAgainst || 0) + scoreP2,
          points: (p.points || 0) + (isWin ? 2 : 0),
        };
      }
      if (p.id === matchObj.player2Id) {
        const isWin = winnerId === p.id;
        return {
          ...p,
          matchesPlayed: (p.matchesPlayed || 0) + 1,
          matchesWon: (p.matchesWon || 0) + (isWin ? 1 : 0),
          matchesLost: (p.matchesLost || 0) + (!isWin ? 1 : 0),
          legsFor: (p.legsFor || 0) + scoreP2,
          legsAgainst: (p.legsAgainst || 0) + scoreP1,
          points: (p.points || 0) + (isWin ? 2 : 0),
        };
      }
      return p;
    });

    nextTourney = {
      ...nextTourney,
      groupStageData: {
        ...gData,
        zonesState: {
          ...gData.zonesState,
          [zNum]: {
            ...currentZone,
            players: updatedPlayers,
            matches: updatedMatches,
          },
        },
        updatedAt: new Date().toISOString(),
      },
    };
  }

  if (nextTourney.autoAssignBoards) {
    nextTourney = autoAssignFreeClubBoards(nextTourney);
  }

  return { updated: nextTourney, applied: true };
}

export function buildMatchConfigForClubBoard(
  tournament: Tournament,
  match: AssignableClubMatch,
  boardNumber: number
): MatchConfig {
  const compScope = getTournamentCompetitionScopeForBoard(tournament);
  const isDoublePoints =
    compScope === 'NATIONAL_LEAGUE' &&
    (tournament.pointsMultiplier === 2 ||
      tournament.nationalStageType === 'PRESENCIAL_OFICIAL' ||
      tournament.type === 'PRESENCIAL');

  return {
    gameType: 'X01',
    startingScore: (tournament.startingScore as any) || 501,
    outMode: tournament.outMode || 'DOUBLE_OUT',
    inputFormat: 'SCORE',
    distanceType: match.distanceMode,
    bestOfSets: match.setTarget || 1,
    bestOfLegs: match.legTarget || tournament.bestOfLegs || 3,
    doubleIn: false,
    twoClearLegs: false,
    isDoubles: Boolean(tournament.isDoubles),
    isVsCpu: false,
    cpuDifficulty: 'MEDIUM',
    player1: {
      id: match.player1.id,
      name: match.player1.name,
      avatarUrl: match.player1.avatarUrl || '/logos/logo-mdq.png',
      isGuest: String(match.player1.id || '').trim().toLowerCase().startsWith('guest-'),
    },
    player2: {
      id: match.player2.id,
      name: match.player2.name,
      avatarUrl: match.player2.avatarUrl || '/logos/logo-mdq.png',
      isGuest: String(match.player2.id || '').trim().toLowerCase().startsWith('guest-'),
    },
    player1Name: match.player1.name,
    player2Name: match.player2.name,
    tournamentId: tournament.id,
    tournamentTitle: tournament.title,
    competitionScope: compScope,
    leagueId: tournament.leagueId,
    leagueName: tournament.leagueName,
    roundOrStage: `${match.stageLabel} • Diana ${boardNumber}`,
    modality: 'PRESENCIAL',
    isDoublePoints,
    pointsMultiplier: isDoublePoints ? 2 : 1,
    isOnlineRoom: false,
    autoStartPlaying: true,
  };
}

export async function patchTournamentBoardInCloud(
  tournamentId: string,
  payload: BoardPatchAction,
  extraHeaders?: Record<string, string>,
  options?: { queueOnOffline?: boolean }
): Promise<Tournament | null> {
  const shouldQueue =
    options?.queueOnOffline ??
    (payload.action === 'START_BOARD_MATCH' || payload.action === 'REPORT_BOARD_RESULT');

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (shouldQueue) {
      enqueueClubBoardActionForSync({ tournamentId, boardAction: payload, extraHeaders });
    }
    return null;
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(payload.action === 'START_BOARD_MATCH' || payload.action === 'REPORT_BOARD_RESULT'
        ? {}
        : getAdminRequestHeaders()),
      ...(extraHeaders || {}),
    };
    const res = await fetch('/api/torneos', {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ tournamentId, ...payload }),
    });
    if (!res.ok) {
      if (shouldQueue && res.status >= 500) {
        enqueueClubBoardActionForSync({ tournamentId, boardAction: payload, extraHeaders });
      }
      return null;
    }
    const data = await res.json();
    return data?.tournament || null;
  } catch (err) {
    console.warn('[ClubBoards] Sin conexión con servidor; encolando acción de diana offline:', err);
    if (shouldQueue) {
      enqueueClubBoardActionForSync({ tournamentId, boardAction: payload, extraHeaders });
    }
    return null;
  }
}
