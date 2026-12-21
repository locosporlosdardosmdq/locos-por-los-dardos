import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { isAuthorizedAdmin } from '@/lib/server-auth';
import {
  FOUNDER_ASSOCIATION_ID,
  FOUNDER_DEFAULT_ASSOCIATION,
  REGIONAL_ASSOCIATIONS_DB_KEY,
  isReservedAssociationSlug,
  resolveLocaleForCountryCode,
  sanitizeAssociationSlug,
} from '@/lib/associations';
import { RegionalAssociation, RegionalAssociationStatus } from '@/lib/types';

export const revalidate = 60;

function fastFnv1aHex(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

function sanitizeLogoUrl(raw?: string): string {
  const clean = (raw || '').trim();
  if (!clean) return '/logos/logo-mdq.png';
  // Protección cuota Vercel Edge: rechazar Base64 pesados (> 70KB)
  if (clean.startsWith('data:image/') && clean.length > 70000) {
    return '/logos/logo-mdq.png';
  }
  return clean;
}

function maskPublicAssociation(a: RegionalAssociation): RegionalAssociation {
  return {
    ...a,
    applicantEmail: '',
    applicantPhone: undefined,
    adminEmail: undefined,
  };
}

async function readAssociationsFromDb(pool: any): Promise<RegionalAssociation[]> {
  const res = await pool
    .query(`SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`, [
      REGIONAL_ASSOCIATIONS_DB_KEY,
    ])
    .catch(() => ({ rows: [] as any[] }));

  const stored: RegionalAssociation[] = Array.isArray(res.rows?.[0]?.data)
    ? res.rows[0].data
    : [];

  const withoutFounder = stored.filter(
    (item) => item && item.slug !== FOUNDER_ASSOCIATION_ID && !item.isFounderDefault
  );
  return [FOUNDER_DEFAULT_ASSOCIATION, ...withoutFounder];
}

async function saveAssociationsToDb(
  pool: any,
  list: RegionalAssociation[]
): Promise<void> {
  const onlyExternal = list.filter(
    (item) => item && item.slug !== FOUNDER_ASSOCIATION_ID && !item.isFounderDefault
  );
  await pool.query(
    `INSERT INTO platform_settings (key, data, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET data = $2, updated_at = NOW();`,
    [REGIONAL_ASSOCIATIONS_DB_KEY, JSON.stringify(onlyExternal)]
  );
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const slugParam = sanitizeAssociationSlug(searchParams.get('slug') || '');
    const isAdmin = isAuthorizedAdmin(request);
    const includeAll = searchParams.get('all') === 'true' && isAdmin;

    const pool = getDbPool();
    const allList = await readAssociationsFromDb(pool);

    if (includeAll) {
      return NextResponse.json(
        { success: true, associations: allList },
        { headers: { 'Cache-Control': 'private, no-cache, no-store, max-age=0' } }
      );
    }

    const approvedPublic = allList
      .filter((a) => a.status === 'APPROVED')
      .map(maskPublicAssociation);

    const payload = slugParam
      ? {
          success: true,
          association:
            approvedPublic.find(
              (a) => a.slug === slugParam || a.id === slugParam
            ) || null,
          associations: approvedPublic,
        }
      : { success: true, associations: approvedPublic };

    const bodyStr = JSON.stringify(payload);
    const etag = `W/"asoc-${fastFnv1aHex(bodyStr)}"`;
    const cacheHeaders = {
      ETag: etag,
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
    };

    if (request.headers.get('if-none-match') === etag) {
      return new NextResponse(null, { status: 304, headers: cacheHeaders });
    }
    return NextResponse.json(payload, { headers: cacheHeaders });
  } catch (err: any) {
    console.error('[API /api/asociaciones GET Error]:', err?.message);
    return NextResponse.json({
      success: true,
      associations: [maskPublicAssociation(FOUNDER_DEFAULT_ASSOCIATION)],
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = String(body?.action || '');
    const pool = getDbPool();
    const allList = await readAssociationsFromDb(pool);

    // 1. Solicitud pública de nueva Asociación Regional (/asociacion/solicitar)
    if (action === 'SUBMIT_APPLICATION') {
      const name = String(body?.name || '').trim();
      const rawSlug = String(body?.slug || name).trim();
      const slug = sanitizeAssociationSlug(rawSlug);
      const country = String(body?.country || '').trim();
      const countryCode = String(body?.countryCode || 'AR')
        .trim()
        .toUpperCase();
      const regionOrProvince = String(body?.regionOrProvince || '').trim();
      const city = String(body?.city || '').trim();
      const venueName = String(body?.venueName || '').trim();
      const applicantName = String(body?.applicantName || '').trim();
      const applicantEmail = String(body?.applicantEmail || '')
        .trim()
        .toLowerCase();

      if (!name || !slug || !country || !city || !venueName || !applicantName || !applicantEmail) {
        return NextResponse.json(
          { error: 'Completa todos los campos obligatorios de la asociación y sede.' },
          { status: 400 }
        );
      }
      if (slug.length < 3 || isReservedAssociationSlug(slug)) {
        return NextResponse.json(
          { error: 'El identificador URL (slug) está reservado o es demasiado corto.' },
          { status: 400 }
        );
      }
      if (allList.some((a) => a.slug === slug)) {
        return NextResponse.json(
          { error: `Ya existe una asociación o solicitud con el enlace /a/${slug}.` },
          { status: 409 }
        );
      }

      const nowIso = new Date().toISOString();
      const localeRaw = String(body?.defaultLocale || '');
      const defaultLocale: 'es' | 'en' | 'pt-BR' =
        localeRaw === 'es' || localeRaw === 'en' || localeRaw === 'pt-BR'
          ? localeRaw
          : localeRaw === 'pt'
          ? 'pt-BR'
          : resolveLocaleForCountryCode(countryCode);

      const newAssoc: RegionalAssociation = {
        id: `asoc-${slug}`,
        slug,
        name,
        shortName: String(body?.shortName || name).trim().slice(0, 28),
        country,
        countryCode,
        regionOrProvince: regionOrProvince || city,
        city,
        defaultLocale,
        venueName,
        venueAddress: String(body?.venueAddress || '').trim() || undefined,
        boardsCount: Math.max(1, Math.min(32, Number(body?.boardsCount || 4))),
        logoUrl: sanitizeLogoUrl(body?.logoUrl),
        description: String(body?.description || '').trim() || undefined,
        applicantName,
        applicantEmail,
        applicantPhone: String(body?.applicantPhone || '').trim() || undefined,
        applicantPlayerId: String(body?.applicantPlayerId || '').trim() || undefined,
        status: 'PENDING_APPROVAL',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const nextList = [...allList, newAssoc];
      await saveAssociationsToDb(pool, nextList);

      return NextResponse.json({
        success: true,
        status: 'PENDING_APPROVAL',
        slug: newAssoc.slug,
      });
    }

    // 2. Edición acotada de ficha propia por su ASSOCIATION_ADMIN (o SUPERADMIN)
    if (action === 'UPDATE_OWN_ASSOCIATION') {
      const slug = sanitizeAssociationSlug(String(body?.slug || ''));
      if (!slug || slug === FOUNDER_ASSOCIATION_ID) {
        return NextResponse.json(
          { error: 'La sede fundadora Darderos Mar del Plata está protegida.' },
          { status: 403 }
        );
      }
      const target = allList.find((a) => a.slug === slug || a.id === slug);
      if (!target) {
        return NextResponse.json({ error: 'Asociación no encontrada.' }, { status: 404 });
      }

      const isRoot = isAuthorizedAdmin(request);
      if (!isRoot) {
        const actorPlayerId = String(body?.actorPlayerId || '').trim();
        const actorEmail = String(body?.actorEmail || '')
          .trim()
          .toLowerCase();
        if (!actorPlayerId || !actorEmail) {
          return NextResponse.json({ error: 'Credenciales de administrador requeridas.' }, { status: 401 });
        }
        // Verificar en DB que actorPlayerId y actorEmail coincidan y tengan rol ASSOCIATION_ADMIN sobre esta entidad
        const profCheck = await pool.query(
          `SELECT p.id, p.role, u.email
           FROM profiles p LEFT JOIN users u ON p.user_id = u.id
           WHERE (p.id::text = $1 OR p.user_id::text = $1) LIMIT 1;`,
          [actorPlayerId]
        );
        const dbRow = profCheck.rows?.[0];
        const dbEmail = String(dbRow?.email || '').trim().toLowerCase();
        const isAssigned =
          target.status === 'APPROVED' &&
          dbRow &&
          dbEmail === actorEmail &&
          (target.adminPlayerId === String(dbRow.id) ||
            target.adminPlayerId === actorPlayerId ||
            (target.adminEmail && target.adminEmail.toLowerCase() === dbEmail));

        if (!isAssigned) {
          return NextResponse.json(
            { error: 'No tienes permisos sobre esta asociación regional.' },
            { status: 403 }
          );
        }
      }

      const patch = body?.updates || {};
      const updatedAssoc: RegionalAssociation = {
        ...target,
        shortName:
          typeof patch.shortName === 'string' && patch.shortName.trim()
            ? patch.shortName.trim().slice(0, 28)
            : target.shortName,
        venueName:
          typeof patch.venueName === 'string' && patch.venueName.trim()
            ? patch.venueName.trim()
            : target.venueName,
        venueAddress:
          typeof patch.venueAddress === 'string'
            ? patch.venueAddress.trim()
            : target.venueAddress,
        boardsCount:
          patch.boardsCount !== undefined
            ? Math.max(1, Math.min(32, Number(patch.boardsCount) || 4))
            : target.boardsCount,
        logoUrl:
          typeof patch.logoUrl === 'string' && patch.logoUrl.trim()
            ? sanitizeLogoUrl(patch.logoUrl)
            : target.logoUrl,
        description:
          typeof patch.description === 'string'
            ? patch.description.trim()
            : target.description,
        localPaymentInfo:
          patch.localPaymentInfo && typeof patch.localPaymentInfo === 'object'
            ? {
                methodLabel: String(patch.localPaymentInfo.methodLabel || 'PIX / Transferencia').trim(),
                accountIdentifier: String(patch.localPaymentInfo.accountIdentifier || '').trim(),
                holderName: String(patch.localPaymentInfo.holderName || target.name).trim(),
                bankOrProvider: String(patch.localPaymentInfo.bankOrProvider || '').trim() || undefined,
                taxId: String(patch.localPaymentInfo.taxId || '').trim() || undefined,
                whatsappContact: String(patch.localPaymentInfo.whatsappContact || '').trim() || undefined,
                notes: String(patch.localPaymentInfo.notes || '').trim() || undefined,
              }
            : target.localPaymentInfo,
        authorities: Array.isArray(patch.authorities)
          ? patch.authorities.slice(0, 24)
          : target.authorities,
        updatedAt: new Date().toISOString(),
      };

      const nextList = allList.map((a) => (a.slug === target.slug ? updatedAssoc : a));
      await saveAssociationsToDb(pool, nextList);

      return NextResponse.json({
        success: true,
        association: maskPublicAssociation(updatedAssoc),
      });
    }

    // 3. Operaciones exclusivas de SUPERADMIN (Aprobar / Suspender / Asignar ASSOCIATION_ADMIN / Eliminar)
    if (!isAuthorizedAdmin(request)) {
      return NextResponse.json(
        { error: 'No autorizado. Exclusivo Superadmin.' },
        { status: 401 }
      );
    }

    if (action === 'REVIEW_ASSOCIATION') {
      const slug = sanitizeAssociationSlug(String(body?.slug || ''));
      if (!slug || slug === FOUNDER_ASSOCIATION_ID) {
        return NextResponse.json(
          { error: 'No se puede alterar el tenant fundador.' },
          { status: 400 }
        );
      }

      if (body?.deleteAssociation === true) {
        const nextList = allList.filter((a) => a.slug !== slug);
        await saveAssociationsToDb(pool, nextList);
        return NextResponse.json({ success: true, deletedSlug: slug });
      }

      const target = allList.find((a) => a.slug === slug);
      if (!target) {
        return NextResponse.json({ error: 'Asociación no encontrada.' }, { status: 404 });
      }

      const validStatuses: RegionalAssociationStatus[] = [
        'PENDING_APPROVAL',
        'APPROVED',
        'SUSPENDED',
      ];
      const nextStatus: RegionalAssociationStatus = validStatuses.includes(body?.status)
        ? body.status
        : target.status;

      const adminPlayerId =
        body?.adminPlayerId !== undefined
          ? String(body.adminPlayerId || '').trim() || undefined
          : target.adminPlayerId;

      let adminEmail = target.adminEmail;
      let adminName = target.adminName;

      if (adminPlayerId) {
        const pRes = await pool
          .query(
            `SELECT p.id, p.full_name, p.nickname, COALESCE(p.role, 'PLAYER') AS role, u.email
             FROM profiles p LEFT JOIN users u ON p.user_id = u.id
             WHERE p.id::text = $1 OR p.user_id::text = $1 LIMIT 1;`,
            [adminPlayerId]
          )
          .catch(() => ({ rows: [] as any[] }));
        const pRow = pRes.rows?.[0];
        if (pRow) {
          adminEmail = pRow.email || target.applicantEmail;
          adminName = pRow.full_name || pRow.nickname || target.applicantName;

          // Promover jugador a ASSOCIATION_ADMIN (sin degradar si ya es SUPERADMIN/ADMIN)
          if (pRow.role !== 'SUPERADMIN' && pRow.role !== 'ADMIN') {
            await pool
              .query(
                `UPDATE profiles SET role = 'ASSOCIATION_ADMIN', club = COALESCE(NULLIF(club, ''), $1), updated_at = NOW() WHERE id = $2;`,
                [target.name, pRow.id]
              )
              .catch(() => {});
          }

          // Registrar vínculo primaryAssociationId y managedAssociationId en players_scoped_stats_v1
          const scRes = await pool
            .query(`SELECT data FROM platform_settings WHERE key = 'players_scoped_stats_v1' LIMIT 1;`)
            .catch(() => ({ rows: [] as any[] }));
          const scMap: Record<string, any> =
            scRes.rows?.[0]?.data && typeof scRes.rows[0].data === 'object'
              ? { ...scRes.rows[0].data }
              : {};
          const pidKey = String(pRow.id);
          scMap[pidKey] = {
            ...(scMap[pidKey] || {}),
            primaryAssociationId: target.slug,
            managedAssociationId: target.slug,
          };
          await pool
            .query(
              `INSERT INTO platform_settings (key, data, updated_at)
               VALUES ('players_scoped_stats_v1', $1, NOW())
               ON CONFLICT (key) DO UPDATE SET data = $1, updated_at = NOW();`,
              [JSON.stringify(scMap)]
            )
            .catch(() => {});
        }
      }

      const nowIso = new Date().toISOString();
      const updated: RegionalAssociation = {
        ...target,
        status: nextStatus,
        adminPlayerId,
        adminEmail,
        adminName,
        approvedAt:
          nextStatus === 'APPROVED' ? target.approvedAt || nowIso : target.approvedAt,
        updatedAt: nowIso,
      };

      const nextList = allList.map((a) => (a.slug === slug ? updated : a));
      await saveAssociationsToDb(pool, nextList);

      return NextResponse.json({ success: true, association: updated });
    }

    return NextResponse.json({ error: 'Acción inválida.' }, { status: 400 });
  } catch (err: any) {
    console.error('[API /api/asociaciones POST Error]:', err?.message);
    return NextResponse.json(
      { error: err?.message || 'Error procesando asociación.' },
      { status: 500 }
    );
  }
}
