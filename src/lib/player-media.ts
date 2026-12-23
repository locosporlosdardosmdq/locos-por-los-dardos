export interface PlayerIdentityLike {
  id?: string | null;
  email?: string | null;
  nickname?: string | null;
  fullName?: string | null;
  name?: string | null;
}

export interface PlayerMediaLike {
  avatarUrl?: string | null;
  photoUrl?: string | null;
  logoUrl?: string | null;
}

const ICEMAN_EMAIL = 'marianodeux@gmail.com';
const ICEMAN_ADMIN_ID = 'user-iceman-admin';
export const ICEMAN_DEFAULT_PHOTO = '/images/iceman-perfil.png';
export const ICEMAN_DEFAULT_CARD_LOGO = '/logos/logo-iceman-card.png';
export const GENERIC_CLUB_AVATAR = '/logos/logo-mdq.png';

/**
 * Determina de forma estricta si una ficha o fila corresponde a Mariano Deux (ICEMAN).
 * Si existe email y no es el de Mariano Deux, jamás se considera ICEMAN aunque arrastre IDs heredados.
 */
export function isIcemanIdentity(identity?: PlayerIdentityLike | null): boolean {
  if (!identity) return false;
  const email = String(identity.email || '').trim().toLowerCase();
  if (email) {
    return email === ICEMAN_EMAIL;
  }
  const id = String(identity.id || '').trim();
  const nickname = String(identity.nickname || '').trim().toUpperCase();
  const displayName = String(identity.fullName || identity.name || '').trim().toLowerCase();
  return (
    id === ICEMAN_ADMIN_ID ||
    nickname === 'ICEMAN' ||
    displayName.includes('mariano deux')
  );
}

export function isExclusiveIcemanAsset(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const lower = url.toLowerCase();
  return lower.includes('iceman-perfil') || lower.includes('logo-iceman');
}

export function isGenericClubPlaceholder(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  return url.toLowerCase().includes('/logos/logo-mdq');
}

/**
 * Limpia cualquier foto, avatar o logo exclusivo de ICEMAN en cuentas de terceros,
 * garantizando que cada jugador solo exhiba su foto real o su escudo de iniciales.
 */
export function sanitizePlayerMedia<T extends PlayerIdentityLike & PlayerMediaLike>(
  record: T
): { avatarUrl?: string; photoUrl?: string; logoUrl?: string; isIceman: boolean } {
  const isIceman = isIcemanIdentity(record);

  const rawAvatar = typeof record.avatarUrl === 'string' ? record.avatarUrl.trim() : '';
  const rawPhoto = typeof record.photoUrl === 'string' ? record.photoUrl.trim() : '';
  const rawLogo = typeof record.logoUrl === 'string' ? record.logoUrl.trim() : '';

  if (isIceman) {
    return {
      isIceman: true,
      avatarUrl: rawAvatar || ICEMAN_DEFAULT_PHOTO,
      photoUrl: (!isGenericClubPlaceholder(rawPhoto) && rawPhoto) || ICEMAN_DEFAULT_PHOTO,
      logoUrl: rawLogo || ICEMAN_DEFAULT_CARD_LOGO,
    };
  }

  const cleanPhoto =
    rawPhoto && !isExclusiveIcemanAsset(rawPhoto) && !isGenericClubPlaceholder(rawPhoto)
      ? rawPhoto
      : undefined;

  const cleanAvatar =
    rawAvatar && !isExclusiveIcemanAsset(rawAvatar) && !isGenericClubPlaceholder(rawAvatar)
      ? rawAvatar
      : undefined;

  const cleanLogo =
    rawLogo && !isExclusiveIcemanAsset(rawLogo)
      ? rawLogo
      : undefined;

  return {
    isIceman: false,
    avatarUrl: cleanPhoto || cleanAvatar,
    photoUrl: cleanPhoto || cleanAvatar,
    logoUrl: cleanLogo,
  };
}

/**
 * Resuelve un avatar seguro para selectores, llaves, salas online y anotador
 * sin usar jamás la foto personal de ICEMAN como fallback de otros jugadores.
 */
export function resolveSafePlayerAvatar(
  record?: (PlayerIdentityLike & PlayerMediaLike) | null,
  fallback: string = GENERIC_CLUB_AVATAR
): string {
  if (!record) return fallback;
  const { avatarUrl, photoUrl } = sanitizePlayerMedia(record);
  return photoUrl || avatarUrl || fallback;
}
