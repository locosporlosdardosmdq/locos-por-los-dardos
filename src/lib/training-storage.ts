import { TrainingKeyDoubleCounter, TrainingScopedSummary } from '@/lib/types';
import { getCurrentPlayerProfile, saveCurrentPlayerProfile } from '@/lib/storage';
import { MOCK_CURRENT_USER } from '@/lib/constants';
import { computeStreaks, buildMotivationalMetrics } from './training-metrics';

export { computeStreaks, buildMotivationalMetrics };

export type TrainingGameId =
  | 'WEEKLY_ROUTINE_45'
  | 'AROUND_CLOCK'
  | 'SCORING_TARGET'
  | 'BOBS_27'
  | 'CATCH_40'
  | 'HIGHSCORE'
  | 'CHECKOUT_121'
  | 'ADAPTIVE_BOT';

export type KeyDoubleKey = 'D20' | 'D16' | 'D10' | 'D8' | 'BULL';

export type AroundClockSegment =
  | 'SINGLES'
  | 'DOUBLES'
  | 'TRIPLES'
  | 'HARD_DOUBLES'
  | 'FAVORITE_DOUBLES';

export type AroundClockMode =
  | 'UNTIL_HIT'
  | 'THREE_DARTS_PER_TARGET'
  | 'ONE_DART_PER_TARGET'
  | 'THREE_DARTS_AT_LEAST_ONCE'
  | 'THREE_DARTS_AT_LEAST_TWICE'
  | 'THREE_DARTS_ALL_THREE'
  | 'SINGLES'
  | 'DOUBLES'
  | 'FAST_ADVANCE';

export const KEY_DOUBLES_ORDER: KeyDoubleKey[] = ['D20', 'D16', 'D10', 'D8', 'BULL'];

export interface WeeklyProgressLogEntry {
  weekNumber: number; // 1..12
  dateLabel: string;
  scoring100Pts: number | null;
  bobs27Best: number | null;
  checkout121Max: number | null;
  avg501: number | null;
  checkoutPct: number | null;
  notes: string;
  updatedAt: string;
}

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
  scoring100BestPoints: number | null;
  catch40BestPoints: number | null;
  catch40BestFinishes: number | null;
  highscore7rBestScore: number | null;
  highestBotLevelBeaten: number | null;
  bestStreakDays: number;
  keyDoubles: Record<KeyDoubleKey, TrainingKeyDoubleCounter>;
  routineCompletedBlocksByDate: Record<string, string[]>;
  weeklyCycleLogs: WeeklyProgressLogEntry[];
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
  scoring100: GameComparisonMetric;
  catch40: GameComparisonMetric;
  highscore7r: GameComparisonMetric;
  highestBotLevelBeaten: number | null;
  keyDoublesList: KeyDoubleStatItem[];
  strongestDouble: KeyDoubleStatItem | null;
  focusDoubleToday: KeyDoubleStatItem;
  recentSessions: TrainingSessionRecord[];
}

const STORAGE_PREFIX = 'lpld_training_scope_v1';
const MAX_STORED_SESSIONS = 150;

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
    scoring100BestPoints: null,
    catch40BestPoints: null,
    catch40BestFinishes: null,
    highscore7rBestScore: null,
    highestBotLevelBeaten: null,
    bestStreakDays: 0,
    keyDoubles: emptyKeyDoubles(),
    routineCompletedBlocksByDate: {},
    weeklyCycleLogs: [],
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

function persistState(updated: TrainingStateV1, currentStreakOverride?: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(resolveActiveStorageKey(), JSON.stringify(updated));
    syncTrainingStateToActiveProfile(updated, currentStreakOverride);
    window.dispatchEvent(new CustomEvent('lpld_training_updated', { detail: updated }));
  } catch {}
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
          scoring100BestPoints: cloud.scoring100BestPoints ?? null,
          catch40BestPoints: cloud.catch40BestPoints ?? null,
          highscore7rBestScore: cloud.highscore7rBestScore ?? null,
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
      scoring100BestPoints:
        typeof parsed.scoring100BestPoints === 'number' ? parsed.scoring100BestPoints : null,
      catch40BestPoints:
        typeof parsed.catch40BestPoints === 'number' ? parsed.catch40BestPoints : null,
      catch40BestFinishes:
        typeof parsed.catch40BestFinishes === 'number' ? parsed.catch40BestFinishes : null,
      highscore7rBestScore:
        typeof parsed.highscore7rBestScore === 'number' ? parsed.highscore7rBestScore : null,
      highestBotLevelBeaten:
        typeof parsed.highestBotLevelBeaten === 'number' ? parsed.highestBotLevelBeaten : null,
      bestStreakDays: typeof parsed.bestStreakDays === 'number' ? parsed.bestStreakDays : 0,
      keyDoubles: { ...emptyKeyDoubles(), ...(parsed.keyDoubles || {}) },
      routineCompletedBlocksByDate:
        parsed.routineCompletedBlocksByDate && typeof parsed.routineCompletedBlocksByDate === 'object'
          ? parsed.routineCompletedBlocksByDate
          : {},
      weeklyCycleLogs: Array.isArray(parsed.weeklyCycleLogs) ? parsed.weeklyCycleLogs : [],
    };
  } catch {
    return createEmptyState();
  }
}

export function recordTrainingSession(
  input: Omit<TrainingSessionRecord, 'id' | 'completedAt' | 'localDate'> & {
    catch40Finishes?: number;
  }
): TrainingStateV1 {
  const state = loadTrainingState();
  if (input.sourceMatchId && state.sessions.some((s) => s.sourceMatchId === input.sourceMatchId)) {
    return state;
  }
  const now = new Date();
  const localDate = toLocalDateKey(now);
  const { catch40Finishes, ...cleanInput } = input;

  const record: TrainingSessionRecord = {
    ...cleanInput,
    id: `trn-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    completedAt: now.toISOString(),
    localDate,
  };

  const nextSessions = [record, ...state.sessions].slice(0, MAX_STORED_SESSIONS);
  const nextDates = Array.from(new Set([...state.activeDates, localDate])).sort();

  let bobs27Best = state.bobs27BestScore;
  let c121Best = state.checkout121BestTarget;
  let clockBest = state.aroundClockBestDarts;
  let scoring100Best = state.scoring100BestPoints;
  let catch40Best = state.catch40BestPoints;
  let catch40FinBest = state.catch40BestFinishes;
  let highscoreBest = state.highscore7rBestScore;
  let botBestLevel = state.highestBotLevelBeaten ?? null;

  if (record.validForOfficialPB) {
    if (record.game === 'BOBS_27' && record.primaryMetric >= 0) {
      bobs27Best = bobs27Best === null ? record.primaryMetric : Math.max(bobs27Best, record.primaryMetric);
    } else if (record.game === 'CHECKOUT_121' && record.primaryMetric > 0) {
      c121Best = c121Best === null ? record.primaryMetric : Math.max(c121Best, record.primaryMetric);
    } else if (record.game === 'AROUND_CLOCK' && record.primaryMetric >= 21) {
      clockBest = clockBest === null ? record.primaryMetric : Math.min(clockBest, record.primaryMetric);
    } else if (record.game === 'SCORING_TARGET' && record.primaryMetric >= 0) {
      scoring100Best =
        scoring100Best === null ? record.primaryMetric : Math.max(scoring100Best, record.primaryMetric);
    } else if (record.game === 'CATCH_40' && record.primaryMetric >= 0) {
      catch40Best = catch40Best === null ? record.primaryMetric : Math.max(catch40Best, record.primaryMetric);
      if (typeof catch40Finishes === 'number') {
        catch40FinBest = catch40FinBest === null ? catch40Finishes : Math.max(catch40FinBest, catch40Finishes);
      }
    } else if (record.game === 'HIGHSCORE' && record.primaryMetric >= 0) {
      highscoreBest =
        highscoreBest === null ? record.primaryMetric : Math.max(highscoreBest, record.primaryMetric);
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
    ...state,
    version: 1,
    sessions: nextSessions,
    activeDates: nextDates,
    bobs27BestScore: bobs27Best,
    checkout121BestTarget: c121Best,
    aroundClockBestDarts: clockBest,
    scoring100BestPoints: scoring100Best,
    catch40BestPoints: catch40Best,
    catch40BestFinishes: catch40FinBest,
    highscore7rBestScore: highscoreBest,
    highestBotLevelBeaten: botBestLevel,
    bestStreakDays: finalBestStreak,
    keyDoubles: nextDoubles,
  };

  persistState(updated, currentStreak);
  return updated;
}

export function toggleRoutineBlockCompletion(dateKey: string, blockId: string): TrainingStateV1 {
  const state = loadTrainingState();
  const prevList = state.routineCompletedBlocksByDate[dateKey] || [];
  const exists = prevList.includes(blockId);
  const nextList = exists ? prevList.filter((id) => id !== blockId) : [...prevList, blockId];
  const nextMap = { ...state.routineCompletedBlocksByDate, [dateKey]: nextList };
  const nextDates =
    nextList.length > 0
      ? Array.from(new Set([...state.activeDates, dateKey])).sort()
      : state.activeDates;
  const { currentStreak, bestStreak } = computeStreaks(nextDates, toLocalDateKey());
  const updated: TrainingStateV1 = {
    ...state,
    activeDates: nextDates,
    bestStreakDays: Math.max(state.bestStreakDays || 0, bestStreak),
    routineCompletedBlocksByDate: nextMap,
  };
  persistState(updated, currentStreak);
  return updated;
}

export function saveWeeklyCycleLogEntry(entry: WeeklyProgressLogEntry): TrainingStateV1 {
  const state = loadTrainingState();
  const others = state.weeklyCycleLogs.filter((w) => w.weekNumber !== entry.weekNumber);
  const nextLogs = [...others, entry].sort((a, b) => a.weekNumber - b.weekNumber);
  const updated: TrainingStateV1 = { ...state, weeklyCycleLogs: nextLogs };
  persistState(updated);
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
    scoring100BestPoints: state.scoring100BestPoints ?? existingSummary?.scoring100BestPoints ?? null,
    catch40BestPoints: state.catch40BestPoints ?? existingSummary?.catch40BestPoints ?? null,
    highscore7rBestScore: state.highscore7rBestScore ?? existingSummary?.highscore7rBestScore ?? null,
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
      prev.scoring100BestPoints === summary.scoring100BestPoints &&
      prev.catch40BestPoints === summary.catch40BestPoints &&
      prev.highscore7rBestScore === summary.highscore7rBestScore &&
      prev.highestBotLevelBeaten === summary.highestBotLevelBeaten &&
      prev.lastTrainedDate === summary.lastTrainedDate;

    if (unchanged) return;

    saveCurrentPlayerProfile({
      ...profile,
      scopedStats: { ...(profile.scopedStats || {}), training: summary },
    });
  } catch {}
}
