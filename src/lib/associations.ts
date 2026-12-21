import { AppLocale } from './i18n-dictionaries';
import { PlayerProfile, RegionalAssociation } from './types';
import {
  DEFAULT_ASSOCIATION_AUTHORITIES,
  DEFAULT_ASSOCIATION_BANK_ACCOUNT,
  isUserSuperAdmin,
} from './constants';

export const REGIONAL_ASSOCIATIONS_DB_KEY = 'regional_associations_v1';
export const ASSOCIATIONS_CACHE_STORAGE_KEY = 'lpld_regional_associations_v1';
export const REFERRAL_ASSOCIATION_STORAGE_KEY = 'lpld_referral_association_v1';
export const FOUNDER_ASSOCIATION_ID = 'darderos-mdq';

export const FOUNDER_DEFAULT_ASSOCIATION: RegionalAssociation = {
  id: FOUNDER_ASSOCIATION_ID,
  slug: FOUNDER_ASSOCIATION_ID,
  name: 'Asociación de Dardos Mar del Plata',
  shortName: 'Darderos Mar del Plata',
  country: 'Argentina',
  countryCode: 'AR',
  regionOrProvince: 'Buenos Aires',
  city: 'Mar del Plata',
  defaultLocale: 'es',
  venueName: 'Sociedad de Fomento Nueva Pompeya',
  venueAddress: 'Mar del Plata, Buenos Aires',
  boardsCount: 8,
  logoUrl: '/logos/logo-mdq.png',
  description:
    'Sede fundadora oficial del circuito Locos por los Dardos Argentina y Liga Marplatense de Dardos.',
  applicantName: 'Mariano Deux (ICEMAN)',
  applicantEmail: 'marianodeux@gmail.com',
  adminPlayerId: 'user-iceman-admin',
  adminEmail: 'marianodeux@gmail.com',
  adminName: 'Mariano Deux (ICEMAN)',
  status: 'APPROVED',
  isFounderDefault: true,
  localPaymentInfo: {
    methodLabel: 'Alias / CBU Mercado Pago',
    accountIdentifier: DEFAULT_ASSOCIATION_BANK_ACCOUNT.alias,
    holderName: DEFAULT_ASSOCIATION_BANK_ACCOUNT.holderName,
    bankOrProvider: DEFAULT_ASSOCIATION_BANK_ACCOUNT.bankName,
    taxId: DEFAULT_ASSOCIATION_BANK_ACCOUNT.cuitCuil,
    whatsappContact: DEFAULT_ASSOCIATION_BANK_ACCOUNT.adminWhatsAppPhone,
    notes: DEFAULT_ASSOCIATION_BANK_ACCOUNT.notes,
  },
  authorities: DEFAULT_ASSOCIATION_AUTHORITIES,
  createdAt: '2026-01-01T00:00:00.000Z',
  approvedAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const RESERVED_SLUGS = new Set([
  'darderos-mdq',
  'mdq',
  'argentina',
  'admin',
  'superadmin',
  'api',
  'torneos',
  'anotador',
  'membresia',
  'ranking',
  'perfil',
]);

export function sanitizeAssociationSlug(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
}

export function isReservedAssociationSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(sanitizeAssociationSlug(slug));
}

export function resolveLocaleForCountryCode(countryCode?: string): AppLocale {
  const code = (countryCode || 'AR').trim().toUpperCase();
  if (code === 'BR' || code === 'PT') return 'pt-BR';
  if (code === 'US' || code === 'GB' || code === 'AU' || code === 'NZ' || code === 'CA') {
    return 'en';
  }
  return 'es';
}

export function isExternalApprovedAssociation(
  assoc?: RegionalAssociation | null
): assoc is RegionalAssociation {
  if (!assoc) return false;
  if (assoc.isFounderDefault || assoc.slug === FOUNDER_ASSOCIATION_ID) return false;
  return assoc.status === 'APPROVED';
}

export function canUserManageThisAssociation(
  user?: PlayerProfile | null,
  assoc?: RegionalAssociation | null
): boolean {
  if (!user || !assoc) return false;
  if (isUserSuperAdmin(user)) return true;
  // Ningún ASSOCIATION_ADMIN externo puede editar el tenant fundador darderos-mdq
  if (assoc.isFounderDefault || assoc.slug === FOUNDER_ASSOCIATION_ID) return false;
  if (assoc.status !== 'APPROVED') return false;
  if (user.role !== 'ASSOCIATION_ADMIN' && user.role !== 'ADMIN') return false;

  const userEmail = (user.email || '').trim().toLowerCase();
  const matchesManaged =
    user.managedAssociationId === assoc.id ||
    user.managedAssociationId === assoc.slug;
  const assocAdminEmail = (assoc.adminEmail || '').trim().toLowerCase();
  const matchesAssignedAdmin =
    (Boolean(assoc.adminPlayerId) && assoc.adminPlayerId === user.id) ||
    (Boolean(assocAdminEmail) &&
      Boolean(userEmail) &&
      assocAdminEmail === userEmail);

  return matchesManaged || matchesAssignedAdmin;
}

export function resolvePlayerManagedAssociation(
  user: PlayerProfile | null | undefined,
  associations: RegionalAssociation[]
): RegionalAssociation | null {
  if (!user) return null;
  const approved = associations.filter(
    (a) => a.status === 'APPROVED' && !a.isFounderDefault && a.slug !== FOUNDER_ASSOCIATION_ID
  );
  return approved.find((a) => canUserManageThisAssociation(user, a)) || null;
}

export function resolvePlayerActiveAssociation(
  user: PlayerProfile | null | undefined,
  associations: RegionalAssociation[]
): RegionalAssociation {
  if (!user) return FOUNDER_DEFAULT_ASSOCIATION;
  // Visitantes o jugadores de Argentina sin asociación regional específica mantienen Darderos MDQ
  const targetRef = (
    user.managedAssociationId ||
    user.primaryAssociationId ||
    ''
  )
    .trim()
    .toLowerCase();

  if (!targetRef || targetRef === FOUNDER_ASSOCIATION_ID) {
    const managed = resolvePlayerManagedAssociation(user, associations);
    return managed || FOUNDER_DEFAULT_ASSOCIATION;
  }

  const found = associations.find(
    (a) =>
      a.status === 'APPROVED' &&
      (a.slug.toLowerCase() === targetRef || a.id.toLowerCase() === targetRef)
  );
  return found || FOUNDER_DEFAULT_ASSOCIATION;
}

export function getCachedApprovedAssociations(): RegionalAssociation[] {
  if (typeof window === 'undefined') return [FOUNDER_DEFAULT_ASSOCIATION];
  try {
    const raw = window.localStorage.getItem(ASSOCIATIONS_CACHE_STORAGE_KEY);
    if (!raw) return [FOUNDER_DEFAULT_ASSOCIATION];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [FOUNDER_DEFAULT_ASSOCIATION];
    const hasFounder = parsed.some((a) => a?.slug === FOUNDER_ASSOCIATION_ID);
    return hasFounder ? parsed : [FOUNDER_DEFAULT_ASSOCIATION, ...parsed];
  } catch {
    return [FOUNDER_DEFAULT_ASSOCIATION];
  }
}

export function saveCachedApprovedAssociations(list: RegionalAssociation[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ASSOCIATIONS_CACHE_STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(
      new CustomEvent('lpld_associations_updated', { detail: list })
    );
  } catch {}
}

export function saveReferralAssociationContext(assoc: {
  slug: string;
  name: string;
  country: string;
  countryCode: string;
  regionOrProvince: string;
  city: string;
}): void {
  if (typeof window === 'undefined') return;
  try {
    if (!assoc.slug || assoc.slug === FOUNDER_ASSOCIATION_ID) {
      window.localStorage.removeItem(REFERRAL_ASSOCIATION_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      REFERRAL_ASSOCIATION_STORAGE_KEY,
      JSON.stringify(assoc)
    );
  } catch {}
}

export function getReferralAssociationContext(): {
  slug: string;
  name: string;
  country: string;
  countryCode: string;
  regionOrProvince: string;
  city: string;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(REFERRAL_ASSOCIATION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
