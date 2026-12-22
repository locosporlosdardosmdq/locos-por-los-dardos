import type {
  GameComparisonMetric,
  KeyDoubleKey,
  KeyDoubleStatItem,
  TrainingGameId,
  TrainingMotivationalMetrics,
  TrainingStateV1,
} from './training-storage';
import { KEY_DOUBLES_ORDER, loadTrainingState, toLocalDateKey } from './training-storage';

export function addDaysKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return toLocalDateKey(dt);
}

export function computeStreaks(
  activeDates: string[],
  todayKey: string = toLocalDateKey()
): { currentStreak: number; bestStreak: number } {
  if (!activeDates.length) return { currentStreak: 0, bestStreak: 0 };
  const uniqueSorted = Array.from(new Set(activeDates)).sort();
  const dateSet = new Set(uniqueSorted);

  let bestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    if (addDaysKey(uniqueSorted[i - 1], 1) === uniqueSorted[i]) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 1;
    }
  }

  const yesterdayKey = addDaysKey(todayKey, -1);
  let cursor = dateSet.has(todayKey)
    ? todayKey
    : dateSet.has(yesterdayKey)
    ? yesterdayKey
    : null;
  let currentStreak = 0;
  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysKey(cursor, -1);
  }

  return { currentStreak, bestStreak };
}

export function buildMotivationalMetrics(
  state: TrainingStateV1 = loadTrainingState()
): TrainingMotivationalMetrics {
  const todayKey = toLocalDateKey();
  const min7dKey = addDaysKey(todayKey, -6);
  const minPrev7dKey = addDaysKey(todayKey, -13);
  const { currentStreak, bestStreak } = computeStreaks(state.activeDates, todayKey);

  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const dateSet = new Set(state.activeDates);
  const weekDaysActivity = Array.from({ length: 7 }, (_, idx) => {
    const dk = addDaysKey(todayKey, idx - 6);
    const [y, m, d] = dk.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return {
      date: dk,
      dayShort: dayNames[dt.getDay()],
      active: dateSet.has(dk),
      isToday: dk === todayKey,
    };
  });

  const sessions7dAll = state.sessions.filter((s) => s.localDate >= min7dKey);

  const computeComparison = (
    game: TrainingGameId,
    pb: number | null,
    lowerBetter: boolean
  ): GameComparisonMetric => {
    const cur = state.sessions.filter(
      (s) => s.game === game && s.validForOfficialPB && s.localDate >= min7dKey
    );
    const prev = state.sessions.filter(
      (s) =>
        s.game === game &&
        s.validForOfficialPB &&
        s.localDate >= minPrev7dKey &&
        s.localDate < min7dKey
    );
    const avg7d = cur.length
      ? cur.reduce((a, b) => a + b.primaryMetric, 0) / cur.length
      : null;
    const avgPrev = prev.length
      ? prev.reduce((a, b) => a + b.primaryMetric, 0) / prev.length
      : null;

    let deltaBadge: string | null = null;
    let deltaPositive = true;

    if (!lowerBetter) {
      if (avg7d !== null && avgPrev !== null && avgPrev > 0) {
        const pct = Math.round(((avg7d - avgPrev) / avgPrev) * 100);
        deltaPositive = pct >= 0;
        deltaBadge = `${pct >= 0 ? '+' : ''}${pct}% vs sem. pasada`;
      } else if (avg7d !== null && pb !== null && pb > 0) {
        const ratio = Math.round((avg7d / pb) * 100);
        deltaPositive = ratio >= 85;
        deltaBadge = `Media 7d al ${ratio}% de tu PB`;
      }
    } else {
      if (avg7d !== null && avgPrev !== null && avgPrev > 0) {
        const diff = Math.round(avg7d - avgPrev);
        deltaPositive = diff <= 0;
        deltaBadge =
          diff <= 0 ? `${diff} dardos vs sem. pasada` : `+${diff} dardos vs sem. pasada`;
      } else if (avg7d !== null && pb !== null) {
        const gap = Math.round(avg7d - pb);
        deltaPositive = gap <= 6;
        deltaBadge = gap <= 0 ? 'En ritmo de récord PB' : `A +${gap} dardos de tu PB`;
      }
    }
    return { pb, avg7d, sessions7d: cur.length, deltaBadge, deltaPositive };
  };

  const keyDoublesList: KeyDoubleStatItem[] = KEY_DOUBLES_ORDER.map((k: KeyDoubleKey) => {
    const c = state.keyDoubles[k] || { attempts: 0, hits: 0 };
    const pct = c.attempts > 0 ? (c.hits / c.attempts) * 100 : 0;
    return {
      key: k,
      label: k === 'BULL' ? 'Bull (50)' : k,
      attempts: c.attempts,
      hits: c.hits,
      pct,
    };
  });

  const qualified = keyDoublesList.filter((d) => d.attempts >= 3);
  const strongestDouble = qualified.length
    ? [...qualified].sort((a, b) => b.pct - a.pct || b.hits - a.hits)[0]
    : null;

  const untested = keyDoublesList.find((d) => d.attempts < 3);
  const focusDoubleToday = untested
    ? untested
    : [...keyDoublesList].sort((a, b) => a.pct - b.pct || a.attempts - b.attempts)[0];

  return {
    totalSessions: state.sessions.length,
    currentStreakDays: currentStreak,
    bestStreakDays: Math.max(state.bestStreakDays, bestStreak),
    sessionsLast7Days: sessions7dAll.length,
    trainedToday: dateSet.has(todayKey),
    weekDaysActivity,
    bobs27: computeComparison('BOBS_27', state.bobs27BestScore, false),
    checkout121: computeComparison('CHECKOUT_121', state.checkout121BestTarget, false),
    aroundClock: computeComparison('AROUND_CLOCK', state.aroundClockBestDarts, true),
    scoring100: computeComparison('SCORING_TARGET', state.scoring100BestPoints, false),
    catch40: computeComparison('CATCH_40', state.catch40BestPoints, false),
    highscore7r: computeComparison('HIGHSCORE', state.highscore7rBestScore, false),
    highestBotLevelBeaten: state.highestBotLevelBeaten ?? null,
    keyDoublesList,
    strongestDouble,
    focusDoubleToday,
    recentSessions: state.sessions.slice(0, 8),
  };
}
