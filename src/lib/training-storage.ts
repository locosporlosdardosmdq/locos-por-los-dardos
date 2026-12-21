import { TrainingKeyDoubleCounter, TrainingScopedSummary } from '@/lib/types';
import { getCurrentPlayerProfile, saveCurrentPlayerProfile } from '@/lib/storage';
import { MOCK_CURRENT_USER } from '@/lib/constants';
import { computeStreaks, buildMotivationalMetrics } from './training-metrics';

export { computeStreaks, buildMotivationalMetrics };

export type TrainingGameId = 'BOBS_27' | 'CHECKOUT_121' | 'AROUND_CLOCK' | 'ADAPTIVE_BOT';
export type KeyDoubleKey = 'D20' | 'D16' | 'D10' | 'D8' | 'BULL';
export type AroundClockMode = 'SINGLES' | 'DOUBLES' | 'FAST_ADVANCE';

export const KEY_DOUBLES_ORDER: KeyDoubleKey[] = ['D20', 'D16', 'D10', 'D8', 'BULL'];

export interface TrainingSessionRecord {
  id: string;
  game: TrainingGameId;
  completedAt: string;
  localDate: string;
  durationSeconds: number;
  primaryMetric: number;
  validForOfficialPB: boolean;
  secondaryLabel: string;
  keyDoublesDelta?: Partial<Record<KeyDoubleKey, TrainingKeyDoubleCounter>>;
  aroundClockMode?: AroundClockMode;
  sourceMatchId?: string;
}

export interface TrainingStateV1 {
  version: 1;
  sessions: TrainingSessionRecord[];
  activeDates: string[];
  bobs27BestScore: number | null;
  checkout121BestTarget: number | null;
  aroundClockBestDarts: number | null;
  highestBotLevelBeaten: number | null;
  bestStreakDays: number;
  keyDoubles: Record<KeyDoubleKey, TrainingKeyDoubleCounter>;
}

export interface GameComparisonMetric {
  pb: number | null;
  avg7d: number | null;
  sessions7d: number;
  deltaBadge: string | null;
  deltaPositive: boolean;
}

export interface KeyDoubleStatItem {
  key: KeyDoubleKey;
  label: string;
  attempts: number;
  hits: number;
  pct: number;
}

export interface TrainingMotivationalMetrics {
  totalSessions: number;
  currentStreakDays: number;
  bestStreakDays: number;
  sessionsLast7Days: number;
  trainedToday: boolean;
  weekDaysActivity: Array<{ date: string; dayShort: string; active: boolean; isToday: boolean }>;
  bobs27: GameComparisonMetric;
  checkout121: GameComparisonMetric;
  aroundClock: GameComparisonMetric;
  highestBotLevelBeaten: number | null;
  keyDoublesList: KeyDoubleStatItem[];
  strongestDouble: KeyDoubleStatItem | null;
  focusDoubleToday: KeyDoubleStatItem;
  recentSessions: TrainingSessionRecord[];
}

const STORAGE_PREFIX = 'lpld_training_scope_v1';
const MAX_STORED_SESSIONS = 120;

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function emptyKeyDoubles(): Record<KeyDoubleKey, TrainingKeyDoubleCounter> {
  return {
    D20: { attempts: 0, hits: 0 },
    D16: { attempts: 0, hits: 0 },
    D10: { attempts: 0, hits: 0 },
    D8: { attempts: 0, hits: 0 },
    BULL: { attempts: 0, hits: 0 },
  };
}

function createEmptyState(): TrainingStateV1 {
  return {
    version: 1,
    sessions: [],
    activeDates: [],
    bobs27BestScore: null,
    checkout121BestTarget: null,
    aroundClockBestDarts: null,
    highestBotLevelBeaten: null,
    bestStreakDays: 0,
    keyDoubles: emptyKeyDoubles(),
  };
}

function resolveActiveStorageKey(): string {
  if (typeof window === 'undefined') return `${STORAGE_PREFIX}:guest`;
  try {
    const profile = getCurrentPlayerProfile(MOCK_CURRENT_USER);
    const pid = profile?.id || profile?.nickname || 'guest';
    return `${STORAGE_PREFIX}:${String(pid).toLowerCase()}`;
  } catch {
    return `${STORAGE_PREFIX}:guest`;
  }
}

export function loadTrainingState(): TrainingStateV1 {
  if (typeof window === 'undefined') return createEmptyState();
  try {
    const raw = window.localStorage.getItem(resolveActiveStorageKey());
    if (!raw) {
      const profile = getCurrentPlayerProfile(MOCK_CURRENT_USER);
      const cloud = profile?.scopedStats?.training;
      if (cloud) {
        return {
          ...createEmptyState(),
          activeDates: cloud.lastTrainedDate ? [cloud.lastTrainedDate] : [],
          bobs27BestScore: cloud.bobs27BestScore ?? null,
          checkout121BestTarget: cloud.checkout121BestTarget ?? null,
          aroundClockBestDarts: cloud.aroundClockBestDarts ?? null,
          highestBotLevelBeaten: cloud.highestBotLevelBeaten ?? null,
          bestStreakDays: cloud.bestStreakDays || 0,
          keyDoubles: { ...emptyKeyDoubles(), ...(cloud.keyDoubles || {}) },
        };
      }
      return createEmptyState();
    }
    const parsed = JSON.parse(raw) as Partial<TrainingStateV1>;
    return {
      version: 1,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      activeDates: Array.isArray(parsed.activeDates) ? parsed.activeDates : [],
      bobs27BestScore: typeof parsed.bobs27BestScore === 'number' ? parsed.bobs27BestScore : null,
      checkout121BestTarget:
        typeof parsed.checkout121BestTarget === 'number' ? parsed.checkout121BestTarget : null,
      aroundClockBestDarts:
        typeof parsed.aroundClockBestDarts === 'number' ? parsed.aroundClockBestDarts : null,
      highestBotLevelBeaten:
        typeof parsed.highestBotLevelBeaten === 'number' ? parsed.highestBotLevelBeaten : null,
      bestStreakDays: typeof parsed.bestStreakDays === 'number' ? parsed.bestStreakDays : 0,
      keyDoubles: { ...emptyKeyDoubles(), ...(parsed.keyDoubles || {}) },
    };
  } catch {
    return createEmptyState();
  }
}

export function recordTrainingSession(
  input: Omit<TrainingSessionRecord, 'id' | 'completedAt' | 'localDate'>
): TrainingStateV1 {
  const state = loadTrainingState();
  if (input.sourceMatchId && state.sessions.some((s) => s.sourceMatchId === input.sourceMatchId)) {
    return state;
  }
  const now = new Date();
  const localDate = toLocalDateKey(now);

  const record: TrainingSessionRecord = {
    ...input,
    id: `trn-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    completedAt: now.toISOString(),
    localDate,
  };

  const nextSessions = [record, ...state.sessions].slice(0, MAX_STORED_SESSIONS);
  const nextDates = Array.from(new Set([...state.activeDates, localDate])).sort();

  let bobs27Best = state.bobs27BestScore;
  let c121Best = state.checkout121BestTarget;
  let clockBest = state.aroundClockBestDarts;
  let botBestLevel = state.highestBotLevelBeaten ?? null;

  if (record.validForOfficialPB) {
    if (record.game === 'BOBS_27' && record.primaryMetric >= 0) {
      bobs27Best = bobs27Best === null ? record.primaryMetric : Math.max(bobs27Best, record.primaryMetric);
    } else if (record.game === 'CHECKOUT_121' && record.primaryMetric > 0) {
      c121Best = c121Best === null ? record.primaryMetric : Math.max(c121Best, record.primaryMetric);
    } else if (record.game === 'AROUND_CLOCK' && record.primaryMetric >= 21) {
      clockBest = clockBest === null ? record.primaryMetric : Math.min(clockBest, record.primaryMetric);
    } else if (record.game === 'ADAPTIVE_BOT' && record.primaryMetric >= 1 && record.primaryMetric <= 10) {
      botBestLevel = botBestLevel === null ? record.primaryMetric : Math.max(botBestLevel, record.primaryMetric);
    }
  }

  const nextDoubles = { ...emptyKeyDoubles(), ...state.keyDoubles };
  if (record.keyDoublesDelta) {
    for (const k of KEY_DOUBLES_ORDER) {
      const d = record.keyDoublesDelta[k];
      if (d) {
        nextDoubles[k] = {
          attempts: Math.max(0, (nextDoubles[k]?.attempts || 0) + (d.attempts || 0)),
          hits: Math.max(0, (nextDoubles[k]?.hits || 0) + (d.hits || 0)),
        };
      }
    }
  }

  const { currentStreak, bestStreak } = computeStreaks(nextDates, localDate);
  const finalBestStreak = Math.max(state.bestStreakDays || 0, bestStreak);

  const updated: TrainingStateV1 = {
    version: 1,
    sessions: nextSessions,
    activeDates: nextDates,
    bobs27BestScore: bobs27Best,
    checkout121BestTarget: c121Best,
    aroundClockBestDarts: clockBest,
    highestBotLevelBeaten: botBestLevel,
    bestStreakDays: finalBestStreak,
    keyDoubles: nextDoubles,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(resolveActiveStorageKey(), JSON.stringify(updated));
      syncTrainingStateToActiveProfile(updated, currentStreak);
      window.dispatchEvent(new CustomEvent('lpld_training_updated', { detail: updated }));
    } catch {}
  }

  return updated;
}

export function buildTrainingSummaryFromState(
  state: TrainingStateV1 = loadTrainingState(),
  existingSummary?: TrainingScopedSummary
): TrainingScopedSummary {
  const todayKey = toLocalDateKey();
  const { currentStreak, bestStreak } = computeStreaks(state.activeDates, todayKey);
  const lastDate = state.activeDates.length
    ? [...state.activeDates].sort()[state.activeDates.length - 1]
    : existingSummary?.lastTrainedDate;

  return {
    totalSessions: Math.max(state.sessions.length, existingSummary?.totalSessions || 0),
    currentStreakDays: currentStreak,
    bestStreakDays: Math.max(state.bestStreakDays || 0, bestStreak, existingSummary?.bestStreakDays || 0),
    lastTrainedDate: lastDate,
    bobs27BestScore: state.bobs27BestScore ?? existingSummary?.bobs27BestScore ?? null,
    checkout121BestTarget: state.checkout121BestTarget ?? existingSummary?.checkout121BestTarget ?? null,
    aroundClockBestDarts: state.aroundClockBestDarts ?? existingSummary?.aroundClockBestDarts ?? null,
    highestBotLevelBeaten: state.highestBotLevelBeaten ?? existingSummary?.highestBotLevelBeaten ?? null,
    keyDoubles: state.keyDoubles,
  };
}

export function recordAdaptiveBotTrainingOutcome(params: {
  matchId?: string;
  level: number;
  humanWon: boolean;
  humanAvg: number;
  legsHuman: number;
  legsBot: number;
  startingScore: number;
  durationSeconds?: number;
}): TrainingStateV1 {
  const safeLv = Math.max(1, Math.min(10, Math.round(params.level || 4)));
  const outcomeTag = params.humanWon ? 'Victoria' : 'Práctica';
  return recordTrainingSession({
    game: 'ADAPTIVE_BOT',
    durationSeconds: Math.max(30, Number(params.durationSeconds || 180)),
    primaryMetric: params.humanWon ? safeLv : 0,
    validForOfficialPB: params.humanWon,
    secondaryLabel: `${outcomeTag} vs Nivel ${safeLv} (${params.startingScore} • ${params.legsHuman}-${params.legsBot} • ${params.humanAvg.toFixed(1)} AVG)`,
    sourceMatchId: params.matchId,
  });
}

export function syncTrainingStateToActiveProfile(
  state: TrainingStateV1 = loadTrainingState(),
  streakOverride?: number
): void {
  if (typeof window === 'undefined') return;
  try {
    const profile = getCurrentPlayerProfile(MOCK_CURRENT_USER);
    if (!profile || !profile.isProfileComplete) return;
    const prev = profile.scopedStats?.training;
    const summary = buildTrainingSummaryFromState(state, prev);
    if (typeof streakOverride === 'number') {
      summary.currentStreakDays = streakOverride;
    }
    if (summary.totalSessions <= 0) return;

    const unchanged =
      prev &&
      prev.totalSessions === summary.totalSessions &&
      prev.currentStreakDays === summary.currentStreakDays &&
      prev.bobs27BestScore === summary.bobs27BestScore &&
      prev.checkout121BestTarget === summary.checkout121BestTarget &&
      prev.aroundClockBestDarts === summary.aroundClockBestDarts &&
      prev.highestBotLevelBeaten === summary.highestBotLevelBeaten &&
      prev.lastTrainedDate === summary.lastTrainedDate;

    if (unchanged) return;

    saveCurrentPlayerProfile({
      ...profile,
      scopedStats: { ...(profile.scopedStats || {}), training: summary },
    });
  } catch {}
}
