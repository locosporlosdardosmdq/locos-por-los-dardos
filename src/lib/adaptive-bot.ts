import type { CalmSelectOption } from '@/components/ui/CalmSelect';
import type { AdaptiveBotLevel, CpuDifficulty, MatchConfig, OutMode, ParticipantPlayer } from './types';
import type { AppLocale } from './i18n';

export interface AdaptiveBotLevelSpec {
  level: AdaptiveBotLevel;
  minAvg: number;
  maxAvg: number;
  targetAvg: number;
  scoringStdDev: number;
  doubleDartPct: number; // Real 1-dart hit probability on a clean double
  setupRate: number;     // Probability of leaving a clean power double (D20/D16/D10/D8)
  legacyDifficulty: CpuDifficulty;
  tierName: Record<AppLocale, string>;
}

export const ADAPTIVE_BOT_LEVELS: AdaptiveBotLevelSpec[] = [
  {
    level: 1,
    minAvg: 20,
    maxAvg: 30,
    targetAvg: 26,
    scoringStdDev: 14,
    doubleDartPct: 0.08,
    setupRate: 0.2,
    legacyDifficulty: 'BEGINNER',
    tierName: { es: 'Principiante', en: 'Beginner', 'pt-BR': 'Iniciante' },
  },
  {
    level: 2,
    minAvg: 30,
    maxAvg: 40,
    targetAvg: 35,
    scoringStdDev: 15,
    doubleDartPct: 0.12,
    setupRate: 0.28,
    legacyDifficulty: 'BEGINNER',
    tierName: { es: 'Amateur', en: 'Amateur', 'pt-BR': 'Amador' },
  },
  {
    level: 3,
    minAvg: 40,
    maxAvg: 50,
    targetAvg: 45,
    scoringStdDev: 16,
    doubleDartPct: 0.16,
    setupRate: 0.38,
    legacyDifficulty: 'BEGINNER',
    tierName: { es: 'Club', en: 'Club', 'pt-BR': 'Clube' },
  },
  {
    level: 4,
    minAvg: 50,
    maxAvg: 60,
    targetAvg: 55,
    scoringStdDev: 17,
    doubleDartPct: 0.21,
    setupRate: 0.48,
    legacyDifficulty: 'MEDIUM',
    tierName: { es: 'Intermedio', en: 'Intermediate', 'pt-BR': 'Intermediário' },
  },
  {
    level: 5,
    minAvg: 60,
    maxAvg: 70,
    targetAvg: 65,
    scoringStdDev: 18,
    doubleDartPct: 0.26,
    setupRate: 0.58,
    legacyDifficulty: 'MEDIUM',
    tierName: { es: 'Competitivo', en: 'Competitive', 'pt-BR': 'Competitivo' },
  },
  {
    level: 6,
    minAvg: 70,
    maxAvg: 75,
    targetAvg: 72.5,
    scoringStdDev: 18,
    doubleDartPct: 0.31,
    setupRate: 0.66,
    legacyDifficulty: 'ADVANCED',
    tierName: { es: 'Avanzado', en: 'Advanced', 'pt-BR': 'Avançado' },
  },
  {
    level: 7,
    minAvg: 75,
    maxAvg: 79,
    targetAvg: 77,
    scoringStdDev: 19,
    doubleDartPct: 0.35,
    setupRate: 0.74,
    legacyDifficulty: 'ADVANCED',
    tierName: { es: 'Liga A', en: 'League A', 'pt-BR': 'Liga A' },
  },
  {
    level: 8,
    minAvg: 80,
    maxAvg: 85,
    targetAvg: 82.5,
    scoringStdDev: 20,
    doubleDartPct: 0.39,
    setupRate: 0.82,
    legacyDifficulty: 'PRO',
    tierName: { es: 'Semi-Pro', en: 'Semi-Pro', 'pt-BR': 'Semi-Pro' },
  },
  {
    level: 9,
    minAvg: 85,
    maxAvg: 88,
    targetAvg: 86.5,
    scoringStdDev: 20,
    doubleDartPct: 0.43,
    setupRate: 0.88,
    legacyDifficulty: 'PRO',
    tierName: { es: 'Pro', en: 'Pro', 'pt-BR': 'Pro' },
  },
  {
    level: 10,
    minAvg: 88,
    maxAvg: 105,
    targetAvg: 96,
    scoringStdDev: 21,
    doubleDartPct: 0.48,
    setupRate: 0.94,
    legacyDifficulty: 'PRO',
    tierName: { es: 'PDC Elite', en: 'PDC Elite', 'pt-BR': 'PDC Elite' },
  },
];

const BOGEY_SET = new Set([169, 168, 166, 165, 163, 162, 159]);
const IMPOSSIBLE_3DART = new Set([179, 178, 176, 175, 173, 172, 169, 166, 163]);
const FAVORITE_LEAVES = [40, 32, 36, 24, 16, 20, 8];

export function clampBotLevel(raw?: number | null): AdaptiveBotLevel {
  const n = Math.round(Number(raw || 4));
  return Math.max(1, Math.min(10, n)) as AdaptiveBotLevel;
}

export function getAdaptiveBotLevelMeta(level?: number | null): AdaptiveBotLevelSpec {
  const safe = clampBotLevel(level);
  return ADAPTIVE_BOT_LEVELS[safe - 1];
}

export function formatAdaptiveBotLabel(
  spec: AdaptiveBotLevelSpec,
  locale: AppLocale = 'es'
): string {
  const prefix = locale === 'en' ? 'Level' : locale === 'pt-BR' ? 'Nível' : 'Nivel';
  return `${prefix} ${spec.level} — ${spec.tierName[locale]} (${spec.minAvg}–${spec.maxAvg} AVG)`;
}

export function getAdaptiveBotSelectOptions(
  locale: AppLocale = 'es'
): CalmSelectOption<string>[] {
  return ADAPTIVE_BOT_LEVELS.map((spec) => ({
    value: String(spec.level),
    label: formatAdaptiveBotLabel(spec, locale),
    description: `Checkout ~${Math.round((1 - Math.pow(1 - spec.doubleDartPct, 2.2)) * 100)}%`,
    dotColor: spec.level >= 8 ? '#f59e0b' : spec.level >= 5 ? '#00e676' : '#38bdf8',
  }));
}

export function buildBotParticipant(
  level: AdaptiveBotLevel,
  adaptive = true,
  locale: AppLocale = 'es'
): ParticipantPlayer {
  const spec = getAdaptiveBotLevelMeta(level);
  const prefix = locale === 'en' ? 'Lv.' : 'Niv.';
  return {
    id: `bot-lv-${spec.level}`,
    name: `DartBot ${prefix}${spec.level} • ${spec.tierName[locale]}`,
    nickname: `Bot N${spec.level}`,
    avatarUrl: '/logos/logo-mdq.png',
    isBot: true,
    botAvg: spec.targetAvg,
    botLevel: spec.level,
    botAdaptive: adaptive,
  };
}

export function resolveBotLevelFromConfig(config: Pick<MatchConfig, 'botLevel' | 'cpuDifficulty' | 'player2'>): AdaptiveBotLevel {
  if (config.botLevel) return clampBotLevel(config.botLevel);
  if (config.player2?.botLevel) return clampBotLevel(config.player2.botLevel);
  const idMatch = config.player2?.id?.match(/bot-lv-(\d+)/i);
  if (idMatch) return clampBotLevel(Number(idMatch[1]));
  const avg = config.player2?.botAvg;
  if (typeof avg === 'number' && avg > 0) {
    const found = ADAPTIVE_BOT_LEVELS.find((s) => avg >= s.minAvg && avg <= s.maxAvg);
    if (found) return found.level;
    return avg > 88 ? 10 : 1;
  }
  if (config.cpuDifficulty === 'BEGINNER') return 2;
  if (config.cpuDifficulty === 'MEDIUM') return 4;
  if (config.cpuDifficulty === 'ADVANCED') return 6;
  if (config.cpuDifficulty === 'PRO') return 8;
  return 4;
}

/**
 * Ajuste adaptativo leg a leg dentro de la franja del nivel seleccionado:
 * Si el humano va liderando en legs o jugando en el techo del rango, el bot aprieta hacia su maxAvg;
 * si el humano sufre abajo, el bot respira hacia su minAvg manteniendo realismo.
 */
export function computeAdaptiveEffectiveAvg(params: {
  level: AdaptiveBotLevel;
  botLegsWon: number;
  humanLegsWon: number;
  humanLiveAvg?: number;
  adaptive?: boolean;
}): number {
  const spec = getAdaptiveBotLevelMeta(params.level);
  if (params.adaptive === false) return spec.targetAvg;

  const legDiff = params.humanLegsWon - params.botLegsWon; // >0 si humano va ganando
  const halfSpan = (spec.maxAvg - spec.minAvg) / 2;
  let shift = Math.max(-1, Math.min(1, legDiff * 0.45)) * halfSpan;

  if (typeof params.humanLiveAvg === 'number' && params.humanLiveAvg > 15) {
    const paceDelta = params.humanLiveAvg - spec.targetAvg;
    shift += Math.max(-halfSpan * 0.6, Math.min(halfSpan * 0.6, paceDelta * 0.25));
  }

  const bounded = Math.max(spec.minAvg, Math.min(spec.maxAvg, spec.targetAvg + shift));
  return Number(bounded.toFixed(1));
}

function getMinDartsToFinish(rem: number, outMode: OutMode): 1 | 2 | 3 {
  if (outMode === 'SINGLE_OUT') {
    if (rem <= 20 || rem === 25 || rem === 50 || (rem <= 60 && rem % 3 === 0) || (rem <= 40 && rem % 2 === 0)) return 1;
    if (rem <= 120) return 2;
    return 3;
  }
  if ((rem <= 40 && rem % 2 === 0) || rem === 50) return 1;
  if (rem <= 98 || [100, 101, 104, 107, 110].includes(rem)) return 2;
  return 3;
}

export interface AdaptiveBotVisitOutcome {
  score: number;
  dartsUsed: 1 | 2 | 3;
}

/**
 * Simulación realista en 2 fases:
 * Fase 1: Dispersión de scoring sobre sectores reales del 20/19 según nivel.
 * Fase 2: Porcentaje auténtico de checkout por dardo disponible al doble + conteo exacto de dardos.
 */
export function simulateAdaptiveBotVisit(params: {
  remainingScore: number;
  level: AdaptiveBotLevel;
  effectiveAvg?: number;
  outMode: OutMode;
}): AdaptiveBotVisitOutcome {
  const spec = getAdaptiveBotLevelMeta(params.level);
  const avg = params.effectiveAvg ?? spec.targetAvg;
  const rem = params.remainingScore;
  const isDoubleOut = params.outMode !== 'SINGLE_OUT';

  const canFinish =
    rem > (isDoubleOut ? 1 : 0) &&
    rem <= (isDoubleOut ? 170 : 180) &&
    !(isDoubleOut && BOGEY_SET.has(rem));

  // FASE 2: Zona de cierre (Checkout Phase)
  if (canFinish) {
    const minDarts = getMinDartsToFinish(rem, params.outMode);
    const dartsAtDouble = minDarts === 1 ? 3 : minDarts === 2 ? 1.65 : 0.75;
    const singleDartRate = isDoubleOut
      ? spec.doubleDartPct * (rem === 50 ? 0.65 : 1)
      : Math.min(0.88, spec.doubleDartPct * 2.2);

    const visitFinishProb = Math.min(0.9, 1 - Math.pow(1 - singleDartRate, dartsAtDouble));

    if (Math.random() < visitFinishProb) {
      let dartsUsed: 1 | 2 | 3 = 3;
      if (minDarts === 1) {
        const r = Math.random();
        dartsUsed = r < 0.44 ? 1 : r < 0.76 ? 2 : 3;
      } else if (minDarts === 2) {
        dartsUsed = Math.random() < 0.52 ? 2 : 3;
      }
      return { score: rem, dartsUsed };
    }

    // Falló el doble: deja resto par limpio o bust ocasional en niveles bajos
    if (rem <= 40) {
      const bustProb = Math.max(0.02, 0.14 - spec.level * 0.012);
      if (Math.random() < bustProb) {
        return { score: 0, dartsUsed: 3 }; // Bust (0 puntos efectivos)
      }
      if (rem % 2 === 1 && rem >= 3) {
        const splitSingle = rem === 3 ? 1 : Math.min(19, rem - 2);
        return { score: splitSingle > 0 && rem - splitSingle >= 2 ? splitSingle : 0, dartsUsed: 3 };
      }
      const half = Math.floor(rem / 2);
      if (half >= 2 && half % 2 === 0 && Math.random() < 0.55) {
        return { score: half, dartsUsed: 3 }; // Cortó adentro del simple (ej: S20 buscando D20, deja D10)
      }
      return { score: 0, dartsUsed: 3 }; // 3 alambres afuera
    }

    // Setup disciplinado hacia D20 / D16 / D10 / D8
    for (const leave of FAVORITE_LEAVES) {
      const needed = rem - leave;
      if (needed > 0 && needed <= 125 && !IMPOSSIBLE_3DART.has(needed)) {
        if (Math.random() < spec.setupRate) {
          return { score: needed, dartsUsed: 3 };
        }
      }
    }
  }

  // FASE 1: Scoring Phase con dispersión Gaussiana + clusters reales de diana
  const u1 = Math.random() || 0.001;
  const u2 = Math.random() || 0.001;
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  let raw = Math.round(avg + z * spec.scoringStdDev);

  // Probabilidad calibrada de clavar 180 en niveles altos y clusters clásicos
  if (spec.level >= 7 && rem > 200 && Math.random() < (spec.level - 6) * 0.022) {
    raw = 180;
  } else if (Math.random() < 0.42) {
    const clusters =
      spec.level <= 3
        ? [22, 26, 30, 41, 45, 55, 60]
        : spec.level <= 6
        ? [41, 45, 57, 60, 81, 85, 95, 100, 121, 140]
        : [58, 60, 81, 85, 95, 100, 100, 121, 134, 140, 140, 180];
    const nearest = clusters.reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a));
    if (Math.abs(nearest - raw) <= 16) raw = nearest;
  }

  raw = Math.max(0, Math.min(180, raw));
  if (IMPOSSIBLE_3DART.has(raw)) raw -= 1;

  // Evitar pasarse o dejar 1 / bogey cuando se acerca a zona de cierre
  const nextRem = rem - raw;
  if (nextRem < (isDoubleOut ? 2 : 1)) {
    if (rem > 52) {
      const targetLeave = rem > 72 ? 40 : 32;
      const safe = Math.max(0, Math.min(140, rem - targetLeave));
      return { score: IMPOSSIBLE_3DART.has(safe) ? safe - 1 : safe, dartsUsed: 3 };
    }
    return { score: 0, dartsUsed: 3 };
  }

  if (isDoubleOut && BOGEY_SET.has(nextRem) && Math.random() < spec.setupRate) {
    const adjusted = Math.max(0, raw - 3);
    if (!IMPOSSIBLE_3DART.has(adjusted) && rem - adjusted >= 2) {
      raw = adjusted;
    }
  }

  return { score: raw, dartsUsed: 3 };
}
