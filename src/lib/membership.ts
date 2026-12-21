import {
  MembershipPaymentEntry,
  MembershipPaymentMethod,
  MembershipTier,
  PlatformMembershipConfig,
  PlayerMembershipRecord,
  PlayerProfile,
} from './types';

export const MEMBERSHIP_CONFIG_STORAGE_KEY = 'lpld_membership_config_v1';
export const MEMBERSHIP_SETTINGS_DB_KEY = 'membership_config_v1';
export const PLAYERS_MEMBERSHIPS_DB_KEY = 'players_memberships_v1';

// Corte oficial inicial de Etapa 5A: todos los jugadores registrados hasta esta fecha son FOUNDER_LIFETIME
export const DEFAULT_FOUNDER_CUTOFF_ISO = '2026-12-21T23:59:59.999Z';

export const DEFAULT_MEMBERSHIP_CONFIG: PlatformMembershipConfig = {
  founderCutoffIso: DEFAULT_FOUNDER_CUTOFF_ISO,
  baseMonthlyUsd: 5,
  promoDiscountPercent: 50,
  promoMonthsCount: 2,
  trialDays: 14,
  arsExchangeRate: 1700, // 5 USD * 1700 = $8.500 ARS | 2.50 USD * 1700 -> múltiplo $500 = $4.500 ARS
  softPaywallEnabled: true,
  usdCheckoutUrl: '',
  supportWhatsApp: '5492235551234',
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Redondea cualquier monto ARS al múltiplo de $500 más cercano (mínimo $500). */
export function roundArsTo500(rawArs: number): number {
  if (!Number.isFinite(rawArs) || rawArs <= 0) return 500;
  return Math.max(500, Math.round(rawArs / 500) * 500);
}

export interface ComputedMembershipPricing {
  fullUsd: number;
  promoUsd: number;
  fullArs: number;
  promoArs: number;
  arsExchangeRate: number;
  trialDays: number;
  promoMonthsCount: number;
}

export function normalizeMembershipConfig(
  raw?: Partial<PlatformMembershipConfig> | null
): PlatformMembershipConfig {
  const rate = Number(raw?.arsExchangeRate);
  const baseUsd = Number(raw?.baseMonthlyUsd);
  const trialDays = Number(raw?.trialDays);
  const promoMonths = Number(raw?.promoMonthsCount);
  const promoPct = Number(raw?.promoDiscountPercent);

  return {
    founderCutoffIso:
      typeof raw?.founderCutoffIso === 'string' && raw.founderCutoffIso.trim()
        ? raw.founderCutoffIso.trim()
        : DEFAULT_FOUNDER_CUTOFF_ISO,
    baseMonthlyUsd: Number.isFinite(baseUsd) && baseUsd > 0 ? baseUsd : 5,
    promoDiscountPercent: Number.isFinite(promoPct) && promoPct >= 0 && promoPct <= 100 ? promoPct : 50,
    promoMonthsCount: Number.isFinite(promoMonths) && promoMonths >= 0 ? Math.floor(promoMonths) : 2,
    trialDays: Number.isFinite(trialDays) && trialDays >= 1 ? Math.floor(trialDays) : 14,
    arsExchangeRate: Number.isFinite(rate) && rate >= 100 ? Math.round(rate) : 1700,
    softPaywallEnabled: typeof raw?.softPaywallEnabled === 'boolean' ? raw.softPaywallEnabled : true,
    usdCheckoutUrl: typeof raw?.usdCheckoutUrl === 'string' ? raw.usdCheckoutUrl.trim() : '',
    supportWhatsApp:
      typeof raw?.supportWhatsApp === 'string' && raw.supportWhatsApp.trim()
        ? raw.supportWhatsApp.trim()
        : DEFAULT_MEMBERSHIP_CONFIG.supportWhatsApp,
    updatedAt: raw?.updatedAt,
  };
}

export function computeMembershipPricing(
  rawConfig?: Partial<PlatformMembershipConfig> | null
): ComputedMembershipPricing {
  const cfg = normalizeMembershipConfig(rawConfig);
  const fullUsd = cfg.baseMonthlyUsd;
  const discountFactor = Math.max(0, Math.min(100, 100 - cfg.promoDiscountPercent)) / 100;
  const promoUsd = Number((fullUsd * discountFactor).toFixed(2));
  return {
    fullUsd,
    promoUsd,
    fullArs: roundArsTo500(fullUsd * cfg.arsExchangeRate),
    promoArs: roundArsTo500(promoUsd * cfg.arsExchangeRate),
    arsExchangeRate: cfg.arsExchangeRate,
    trialDays: cfg.trialDays,
    promoMonthsCount: cfg.promoMonthsCount,
  };
}

export function formatArsCurrency(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-AR')} ARS`;
}

export function formatUsdCurrency(amount: number): string {
  const hasCents = Math.round(amount * 100) % 100 !== 0;
  return `USD ${hasCents ? amount.toFixed(2) : Math.round(amount)}`;
}

export interface ResolvedMembershipStatus {
  isRegistered: boolean;
  effectiveTier: MembershipTier | 'UNREGISTERED';
  isFounder: boolean;
  isLicenseActive: boolean;
  hasFeatureAccess: boolean;
  daysRemaining: number | null;
  expiresAtIso: string | null;
  promoMonthsUsed: number;
  promoMonthsRemaining: number;
  isNextBillingPromo: boolean;
  nextBillingUsd: number;
  nextBillingArs: number;
  pricing: ComputedMembershipPricing;
}

export function isRegisteredPlayerSession(profile?: Partial<PlayerProfile> | null): boolean {
  if (!profile) return false;
  const hasIdentity = Boolean(profile.nickname?.trim() || profile.fullName?.trim());
  if (!hasIdentity) return false;
  if (profile.isProfileComplete === false && !profile.email) return false;
  return Boolean(profile.id || profile.email);
}

export function isFounderEligibleByCutoff(
  createdAtIso: string | undefined | null,
  founderCutoffIso: string
): boolean {
  if (!createdAtIso) return true;
  const createdMs = Date.parse(createdAtIso);
  const cutoffMs = Date.parse(founderCutoffIso);
  if (!Number.isFinite(createdMs) || !Number.isFinite(cutoffMs)) return true;
  return createdMs <= cutoffMs;
}

export function buildInitialMembershipForNewPlayer(
  createdAtIso: string,
  rawConfig?: Partial<PlatformMembershipConfig> | null
): PlayerMembershipRecord {
  const cfg = normalizeMembershipConfig(rawConfig);
  if (isFounderEligibleByCutoff(createdAtIso, cfg.founderCutoffIso)) {
    return { tier: 'FOUNDER_LIFETIME', promoMonthsUsed: 0, updatedAt: createdAtIso };
  }
  const startMs = Number.isFinite(Date.parse(createdAtIso)) ? Date.parse(createdAtIso) : Date.now();
  const startIso = new Date(startMs).toISOString();
  return {
    tier: 'TRIAL_14D',
    trialStartedAt: startIso,
    trialEndsAt: new Date(startMs + cfg.trialDays * DAY_MS).toISOString(),
    promoMonthsUsed: 0,
    updatedAt: startIso,
  };
}

export function applyApprovedSubscriptionCycle(
  prevRecord: PlayerMembershipRecord | undefined,
  rawConfig: Partial<PlatformMembershipConfig> | null | undefined,
  paymentMeta: {
    paymentRef: string;
    currency: 'ARS' | 'USD';
    amount: number;
    method?: MembershipPaymentMethod;
    daysExtended?: number;
    notes?: string;
    recordedBy?: string;
    nowIso?: string;
  }
): PlayerMembershipRecord {
  const cfg = normalizeMembershipConfig(rawConfig);
  const nowMs = paymentMeta.nowIso ? Date.parse(paymentMeta.nowIso) : Date.now();
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const paidAtIso = new Date(safeNowMs).toISOString();
  const days = Math.max(1, Math.floor(paymentMeta.daysExtended || 30));

  const prevPaidMs = prevRecord?.paidUntil ? Date.parse(prevRecord.paidUntil) : 0;
  const prevTrialMs = prevRecord?.trialEndsAt ? Date.parse(prevRecord.trialEndsAt) : 0;
  const previousExpiresAt =
    prevRecord?.paidUntil || prevRecord?.trialEndsAt || null;

  if (prevRecord?.tier === 'FOUNDER_LIFETIME' && paymentMeta.method !== 'CORTESIA') {
    const entry: MembershipPaymentEntry = {
      id: `pay-${safeNowMs}-${Math.random().toString(36).slice(2, 6)}`,
      paidAt: paidAtIso,
      amount: paymentMeta.amount,
      currency: paymentMeta.currency,
      method: paymentMeta.method || 'MERCADOPAGO',
      reference: paymentMeta.paymentRef,
      notes: paymentMeta.notes,
      daysExtended: 0,
      previousExpiresAt: 'PERPETUA',
      newExpiresAt: 'PERPETUA',
      recordedBy: paymentMeta.recordedBy,
    };
    return {
      ...prevRecord,
      paymentsHistory: [entry, ...(prevRecord.paymentsHistory || [])].slice(0, 60),
      updatedAt: paidAtIso,
    };
  }

  const anchorMs = Math.max(
    safeNowMs,
    Number.isFinite(prevPaidMs) ? prevPaidMs : 0,
    Number.isFinite(prevTrialMs) ? prevTrialMs : 0
  );
  const newExpiresIso = new Date(anchorMs + days * DAY_MS).toISOString();

  const usedBefore = Math.max(0, prevRecord?.promoMonthsUsed || 0);
  const isPromoCycle = usedBefore < cfg.promoMonthsCount;
  const nextPromoUsed = isPromoCycle
    ? Math.min(cfg.promoMonthsCount, usedBefore + 1)
    : usedBefore;

  const entry: MembershipPaymentEntry = {
    id: `pay-${safeNowMs}-${Math.random().toString(36).slice(2, 6)}`,
    paidAt: paidAtIso,
    amount: paymentMeta.amount,
    currency: paymentMeta.currency,
    method: paymentMeta.method || (paymentMeta.currency === 'USD' ? 'USD_INTL' : 'MERCADOPAGO'),
    reference: paymentMeta.paymentRef,
    notes: paymentMeta.notes,
    daysExtended: days,
    previousExpiresAt,
    newExpiresAt: newExpiresIso,
    recordedBy: paymentMeta.recordedBy,
  };

  return {
    ...prevRecord,
    tier: isPromoCycle ? 'PROMO_50_OFF' : 'ACTIVE_MONTHLY',
    paidUntil: newExpiresIso,
    promoMonthsUsed: nextPromoUsed,
    lastPaymentRef: paymentMeta.paymentRef,
    lastPaymentCurrency: paymentMeta.currency,
    lastPaymentAmount: paymentMeta.amount,
    paymentsHistory: [entry, ...(prevRecord?.paymentsHistory || [])].slice(0, 60),
    reactivatedAt: paidAtIso,
    updatedAt: paidAtIso,
  };
}

export function resolvePlayerMembershipStatus(
  profile?: Partial<PlayerProfile> | null,
  rawConfig?: Partial<PlatformMembershipConfig> | null,
  nowMs: number = Date.now()
): ResolvedMembershipStatus {
  const cfg = normalizeMembershipConfig(rawConfig);
  const pricing = computeMembershipPricing(cfg);

  if (!isRegisteredPlayerSession(profile)) {
    const isNextPromo = cfg.promoMonthsCount > 0;
    return {
      isRegistered: false,
      effectiveTier: 'UNREGISTERED',
      isFounder: false,
      isLicenseActive: false,
      hasFeatureAccess: !cfg.softPaywallEnabled,
      daysRemaining: null,
      expiresAtIso: null,
      promoMonthsUsed: 0,
      promoMonthsRemaining: cfg.promoMonthsCount,
      isNextBillingPromo: isNextPromo,
      nextBillingUsd: isNextPromo ? pricing.promoUsd : pricing.fullUsd,
      nextBillingArs: isNextPromo ? pricing.promoArs : pricing.fullArs,
      pricing,
    };
  }

  const emailLower = (profile?.email || '').toLowerCase().trim();
  const isAdminOrRoot =
    emailLower === 'marianodeux@gmail.com' ||
    profile?.nickname?.toUpperCase() === 'ICEMAN' ||
    profile?.role === 'SUPERADMIN' ||
    profile?.role === 'ADMIN';

  const rec = profile?.membership;
  const promoUsed = Math.min(cfg.promoMonthsCount, Math.max(0, rec?.promoMonthsUsed || 0));
  const promoRemaining = Math.max(0, cfg.promoMonthsCount - promoUsed);
  const isNextPromo = promoRemaining > 0;
  const nextUsd = isNextPromo ? pricing.promoUsd : pricing.fullUsd;
  const nextArs = isNextPromo ? pricing.promoArs : pricing.fullArs;

  const isFounder =
    isAdminOrRoot ||
    rec?.tier === 'FOUNDER_LIFETIME' ||
    (!rec?.tier && isFounderEligibleByCutoff(profile?.createdAt, cfg.founderCutoffIso));

  if (isFounder) {
    return {
      isRegistered: true,
      effectiveTier: 'FOUNDER_LIFETIME',
      isFounder: true,
      isLicenseActive: true,
      hasFeatureAccess: true,
      daysRemaining: null,
      expiresAtIso: null,
      promoMonthsUsed: promoUsed,
      promoMonthsRemaining: promoRemaining,
      isNextBillingPromo: false,
      nextBillingUsd: 0,
      nextBillingArs: 0,
      pricing,
    };
  }

  if (rec?.tier === 'PROMO_50_OFF' || rec?.tier === 'ACTIVE_MONTHLY') {
    const paidMs = rec.paidUntil ? Date.parse(rec.paidUntil) : 0;
    if (Number.isFinite(paidMs) && paidMs > nowMs) {
      return {
        isRegistered: true,
        effectiveTier: rec.tier,
        isFounder: false,
        isLicenseActive: true,
        hasFeatureAccess: true,
        daysRemaining: Math.max(1, Math.ceil((paidMs - nowMs) / DAY_MS)),
        expiresAtIso: new Date(paidMs).toISOString(),
        promoMonthsUsed: promoUsed,
        promoMonthsRemaining: promoRemaining,
        isNextBillingPromo: isNextPromo,
        nextBillingUsd: nextUsd,
        nextBillingArs: nextArs,
        pricing,
      };
    }
  }

  if (rec?.tier !== 'EXPIRED') {
    const baseStartMs = rec?.trialStartedAt
      ? Date.parse(rec.trialStartedAt)
      : profile?.createdAt
      ? Date.parse(profile.createdAt)
      : 0;
    const trialEndMs = rec?.trialEndsAt
      ? Date.parse(rec.trialEndsAt)
      : Number.isFinite(baseStartMs) && baseStartMs > 0
      ? baseStartMs + cfg.trialDays * DAY_MS
      : 0;

    if (Number.isFinite(trialEndMs) && trialEndMs > nowMs) {
      return {
        isRegistered: true,
        effectiveTier: 'TRIAL_14D',
        isFounder: false,
        isLicenseActive: true,
        hasFeatureAccess: true,
        daysRemaining: Math.max(1, Math.ceil((trialEndMs - nowMs) / DAY_MS)),
        expiresAtIso: new Date(trialEndMs).toISOString(),
        promoMonthsUsed: promoUsed,
        promoMonthsRemaining: promoRemaining,
        isNextBillingPromo: isNextPromo,
        nextBillingUsd: nextUsd,
        nextBillingArs: nextArs,
        pricing,
      };
    }
  }

  return {
    isRegistered: true,
    effectiveTier: 'EXPIRED',
    isFounder: false,
    isLicenseActive: false,
    hasFeatureAccess: !cfg.softPaywallEnabled,
    daysRemaining: 0,
    expiresAtIso: rec?.paidUntil || rec?.trialEndsAt || null,
    promoMonthsUsed: promoUsed,
    promoMonthsRemaining: promoRemaining,
    isNextBillingPromo: isNextPromo,
    nextBillingUsd: nextUsd,
    nextBillingArs: nextArs,
    pricing,
  };
}

export function getStoredMembershipConfig(): PlatformMembershipConfig {
  if (typeof window === 'undefined') return DEFAULT_MEMBERSHIP_CONFIG;
  try {
    const raw = window.localStorage.getItem(MEMBERSHIP_CONFIG_STORAGE_KEY);
    return raw ? normalizeMembershipConfig(JSON.parse(raw)) : DEFAULT_MEMBERSHIP_CONFIG;
  } catch {
    return DEFAULT_MEMBERSHIP_CONFIG;
  }
}

export function saveStoredMembershipConfig(config: PlatformMembershipConfig): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = normalizeMembershipConfig(config);
    window.localStorage.setItem(MEMBERSHIP_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent('lpld_membership_config_updated', { detail: normalized }));
  } catch {}
}
