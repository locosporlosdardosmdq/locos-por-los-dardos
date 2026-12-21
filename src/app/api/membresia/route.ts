import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { isAuthorizedAdmin } from '@/lib/server-auth';
import {
  DEFAULT_MEMBERSHIP_CONFIG,
  MEMBERSHIP_SETTINGS_DB_KEY,
  PLAYERS_MEMBERSHIPS_DB_KEY,
  applyApprovedSubscriptionCycle,
  buildInitialMembershipForNewPlayer,
  computeMembershipPricing,
  isFounderEligibleByCutoff,
  normalizeMembershipConfig,
  resolvePlayerMembershipStatus,
} from '@/lib/membership';
import {
  MembershipPaymentMethod,
  MembershipTier,
  PlayerMembershipRecord,
} from '@/lib/types';

export const revalidate = 60;

function fastFnv1aHex(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

const VALID_TIERS: MembershipTier[] = [
  'FOUNDER_LIFETIME',
  'TRIAL_14D',
  'PROMO_50_OFF',
  'ACTIVE_MONTHLY',
  'EXPIRED',
];

async function readMembershipSettingsFromDb(pool: any) {
  const [cfgRes, mapRes] = await Promise.all([
    pool.query(`SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`, [MEMBERSHIP_SETTINGS_DB_KEY]).catch(() => ({ rows: [] as any[] })),
    pool.query(`SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`, [PLAYERS_MEMBERSHIPS_DB_KEY]).catch(() => ({ rows: [] as any[] })),
  ]);
  const config = normalizeMembershipConfig(cfgRes.rows?.[0]?.data || DEFAULT_MEMBERSHIP_CONFIG);
  const membershipsMap: Record<string, PlayerMembershipRecord> =
    mapRes.rows?.[0]?.data && typeof mapRes.rows[0].data === 'object' ? { ...mapRes.rows[0].data } : {};
  return { config, membershipsMap };
}

async function saveMembershipsMap(pool: any, map: Record<string, PlayerMembershipRecord>) {
  await pool.query(
    `INSERT INTO platform_settings (key, data, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET data = $2, updated_at = NOW();`,
    [PLAYERS_MEMBERSHIPS_DB_KEY, JSON.stringify(map)]
  );
}

export async function GET(request: NextRequest) {
  try {
    const playerId = (new URL(request.url).searchParams.get('playerId') || '').trim();
    const pool = getDbPool();
    const { config, membershipsMap } = await readMembershipSettingsFromDb(pool);
    const pricing = computeMembershipPricing(config);

    if (playerId) {
      const profRes = await pool
        .query(
          `SELECT p.id, p.user_id, p.nickname, p.full_name, COALESCE(p.role, u.role::text, 'PLAYER') AS role, p.created_at, u.email
           FROM profiles p LEFT JOIN users u ON p.user_id = u.id
           WHERE p.id::text = $1 OR p.user_id::text = $1 LIMIT 1;`,
          [playerId]
        )
        .catch(() => ({ rows: [] as any[] }));

      const row = profRes.rows?.[0];
      const createdAt = row?.created_at ? new Date(row.created_at).toISOString() : undefined;
      const storedRec =
        membershipsMap[playerId] ||
        (row?.id ? membershipsMap[String(row.id)] : undefined) ||
        (row?.user_id ? membershipsMap[String(row.user_id)] : undefined);

      const membership = storedRec || buildInitialMembershipForNewPlayer(createdAt || config.founderCutoffIso, config);
      const resolved = resolvePlayerMembershipStatus(
        {
          id: row?.id || playerId,
          email: row?.email || '',
          nickname: row?.nickname || 'Jugador',
          fullName: row?.full_name || 'Jugador',
          role: row?.role || 'PLAYER',
          isProfileComplete: true,
          createdAt,
          membership,
        },
        config
      );

      return NextResponse.json(
        { success: true, config, pricing, createdAt, membership, resolved },
        { headers: { 'Cache-Control': 'private, no-cache, no-store, max-age=0' } }
      );
    }

    const payload = { success: true, config, pricing };
    const etag = `W/"mem-${fastFnv1aHex(JSON.stringify(payload))}"`;
    const cacheHeaders = { ETag: etag, 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' };
    if (request.headers.get('if-none-match') === etag) {
      return new NextResponse(null, { status: 304, headers: cacheHeaders });
    }
    return NextResponse.json(payload, { headers: cacheHeaders });
  } catch (error: any) {
    console.error('[API /api/membresia GET Error]:', error?.message);
    return NextResponse.json({
      success: true,
      config: DEFAULT_MEMBERSHIP_CONFIG,
      pricing: computeMembershipPricing(DEFAULT_MEMBERSHIP_CONFIG),
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = String(body?.action || '');
    const pool = getDbPool();
    const { config, membershipsMap } = await readMembershipSettingsFromDb(pool);

    if (action === 'CONFIRM_SIMULATED_CHECKOUT') {
      if (process.env.MERCADOPAGO_ACCESS_TOKEN) {
        return NextResponse.json({ error: 'Simulación deshabilitada en producción.' }, { status: 403 });
      }
      const playerId = String(body?.playerId || '').trim();
      if (!playerId) return NextResponse.json({ error: 'ID de jugador requerido.' }, { status: 400 });

      const pricing = computeMembershipPricing(config);
      const prev = membershipsMap[playerId];
      const isPromo = (prev?.promoMonthsUsed || 0) < config.promoMonthsCount;
      const nextRecord = applyApprovedSubscriptionCycle(prev, config, {
        paymentRef: String(body?.orderId || `SIM-${Date.now()}`),
        currency: 'ARS',
        amount: isPromo ? pricing.promoArs : pricing.fullArs,
      });

      membershipsMap[playerId] = nextRecord;
      await saveMembershipsMap(pool, membershipsMap);
      await pool
        .query(`UPDATE profiles SET membership_tier = $1, updated_at = NOW() WHERE id::text = $2 OR user_id::text = $2;`, [nextRecord.tier, playerId])
        .catch(() => {});
      return NextResponse.json({ success: true, membership: nextRecord });
    }

    if (!isAuthorizedAdmin(request)) {
      return NextResponse.json({ error: 'No autorizado. Se requieren permisos de Superadmin.' }, { status: 401 });
    }

    if (action === 'UPDATE_CONFIG') {
      const nextConfig = normalizeMembershipConfig({
        ...config,
        ...(body?.config || {}),
        updatedAt: new Date().toISOString(),
      });
      await pool.query(
        `INSERT INTO platform_settings (key, data, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET data = $2, updated_at = NOW();`,
        [MEMBERSHIP_SETTINGS_DB_KEY, JSON.stringify(nextConfig)]
      );
      return NextResponse.json({ success: true, config: nextConfig, pricing: computeMembershipPricing(nextConfig) });
    }

    if (action === 'CONSOLIDATE_FOUNDERS') {
      const cutoffIso =
        typeof body?.founderCutoffIso === 'string' && body.founderCutoffIso.trim()
          ? body.founderCutoffIso.trim()
          : config.founderCutoffIso;
      const profilesRes = await pool.query(`SELECT id, user_id, created_at FROM profiles;`);
      const nowIso = new Date().toISOString();
      let consolidatedCount = 0;

      for (const row of profilesRes.rows) {
        const pid = String(row.id || row.user_id);
        const createdIso = row.created_at ? new Date(row.created_at).toISOString() : undefined;
        if (isFounderEligibleByCutoff(createdIso, cutoffIso)) {
          const existing = membershipsMap[pid];
          if (!existing || existing.tier !== 'FOUNDER_LIFETIME') {
            membershipsMap[pid] = {
              ...(existing || {}),
              tier: 'FOUNDER_LIFETIME',
              promoMonthsUsed: existing?.promoMonthsUsed || 0,
              grantedByAdminAt: nowIso,
              updatedAt: nowIso,
            };
            consolidatedCount += 1;
          }
        }
      }

      await saveMembershipsMap(pool, membershipsMap);
      await pool
        .query(`UPDATE profiles SET membership_tier = 'FOUNDER_LIFETIME' WHERE created_at IS NULL OR created_at <= $1::timestamptz;`, [cutoffIso])
        .catch(() => {});
      return NextResponse.json({ success: true, consolidatedCount, founderCutoffIso: cutoffIso });
    }

    if (action === 'SET_PLAYER_MEMBERSHIP') {
      const playerId = String(body?.playerId || '').trim();
      const tier = String(body?.tier || '') as MembershipTier;
      const customExpiresRaw =
        typeof body?.expiresAtIso === 'string' && body.expiresAtIso.trim()
          ? body.expiresAtIso.trim()
          : '';
      const adminNotes =
        typeof body?.adminNotes === 'string' ? body.adminNotes.trim() : undefined;

      if (!playerId || !VALID_TIERS.includes(tier)) {
        return NextResponse.json({ error: 'Jugador o nivel de membresía inválido.' }, { status: 400 });
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const prev = membershipsMap[playerId] || { tier };
      let customExpiresIso: string | undefined;
      if (customExpiresRaw) {
        const parsedMs = Date.parse(
          customExpiresRaw.length === 10
            ? `${customExpiresRaw}T23:59:59.999Z`
            : customExpiresRaw
        );
        if (Number.isFinite(parsedMs)) {
          customExpiresIso = new Date(parsedMs).toISOString();
        }
      }

      let nextRecord: PlayerMembershipRecord = {
        ...prev,
        tier,
        ...(adminNotes !== undefined ? { adminNotes } : {}),
        grantedByAdminAt: nowIso,
        updatedAt: nowIso,
      };

      if (tier === 'TRIAL_14D') {
        nextRecord = {
          ...nextRecord,
          trialStartedAt: prev.trialStartedAt || nowIso,
          trialEndsAt:
            customExpiresIso ||
            new Date(nowMs + config.trialDays * 86400000).toISOString(),
        };
      } else if (tier === 'PROMO_50_OFF') {
        nextRecord = {
          ...nextRecord,
          promoMonthsUsed: Math.min(
            config.promoMonthsCount,
            Math.max(1, prev.promoMonthsUsed || 1)
          ),
          paidUntil:
            customExpiresIso || new Date(nowMs + 30 * 86400000).toISOString(),
          reactivatedAt: nowIso,
        };
      } else if (tier === 'ACTIVE_MONTHLY') {
        nextRecord = {
          ...nextRecord,
          paidUntil:
            customExpiresIso || new Date(nowMs + 30 * 86400000).toISOString(),
          reactivatedAt: nowIso,
        };
      } else if (tier === 'EXPIRED') {
        const past = customExpiresIso || new Date(nowMs - 1000).toISOString();
        nextRecord = { ...nextRecord, paidUntil: past, trialEndsAt: past };
      }

      membershipsMap[playerId] = nextRecord;
      await saveMembershipsMap(pool, membershipsMap);
      await pool
        .query(
          `UPDATE profiles SET membership_tier = $1, updated_at = NOW() WHERE id::text = $2 OR user_id::text = $2;`,
          [tier, playerId]
        )
        .catch(() => {});
      return NextResponse.json({ success: true, playerId, membership: nextRecord });
    }

    if (action === 'RECORD_MANUAL_PAYMENT') {
      const playerId = String(body?.playerId || '').trim();
      if (!playerId) {
        return NextResponse.json({ error: 'ID de jugador requerido.' }, { status: 400 });
      }
      const amount = Math.max(0, Number(body?.amount ?? 0));
      const currency: 'ARS' | 'USD' = body?.currency === 'USD' ? 'USD' : 'ARS';
      const validMethods: MembershipPaymentMethod[] = [
        'MERCADOPAGO',
        'TRANSFERENCIA',
        'EFECTIVO',
        'USD_INTL',
        'CORTESIA',
      ];
      const method: MembershipPaymentMethod = validMethods.includes(body?.method)
        ? body.method
        : 'TRANSFERENCIA';
      const daysExtended = Math.max(1, Math.min(730, Number(body?.daysExtended || 30)));
      const reference = String(body?.reference || `MAN-${Date.now()}`).trim();
      const notes = typeof body?.notes === 'string' ? body.notes.trim() : undefined;
      const paidAtRaw = typeof body?.paidAtIso === 'string' ? body.paidAtIso.trim() : '';
      const paidAtIso =
        paidAtRaw && Number.isFinite(Date.parse(paidAtRaw))
          ? new Date(Date.parse(paidAtRaw)).toISOString()
          : new Date().toISOString();

      const prev = membershipsMap[playerId];
      // Si era fundador y se le registra un pago regular porque pasó a abonado, permitir cambiar tier si se indica
      const basePrev =
        prev?.tier === 'FOUNDER_LIFETIME' && body?.convertToPaidSubscriber
          ? { ...prev, tier: 'ACTIVE_MONTHLY' as const }
          : prev;

      const nextRecord = applyApprovedSubscriptionCycle(basePrev, config, {
        paymentRef: reference,
        currency,
        amount,
        method,
        daysExtended,
        notes,
        recordedBy: 'SUPERADMIN',
        nowIso: paidAtIso,
      });

      membershipsMap[playerId] = nextRecord;
      await saveMembershipsMap(pool, membershipsMap);
      await pool
        .query(
          `UPDATE profiles SET membership_tier = $1, updated_at = NOW() WHERE id::text = $2 OR user_id::text = $2;`,
          [nextRecord.tier, playerId]
        )
        .catch(() => {});

      return NextResponse.json({ success: true, playerId, membership: nextRecord });
    }

    if (action === 'DELETE_PAYMENT_ENTRY') {
      const playerId = String(body?.playerId || '').trim();
      const paymentId = String(body?.paymentId || '').trim();
      if (!playerId || !paymentId) {
        return NextResponse.json(
          { error: 'Jugador e ID de cobro requeridos.' },
          { status: 400 }
        );
      }
      const prev = membershipsMap[playerId];
      if (!prev) {
        return NextResponse.json({ error: 'Sin ficha de membresía.' }, { status: 404 });
      }
      const nextHistory = (prev.paymentsHistory || []).filter((e) => e.id !== paymentId);
      const nextRecord: PlayerMembershipRecord = {
        ...prev,
        paymentsHistory: nextHistory,
        updatedAt: new Date().toISOString(),
      };
      membershipsMap[playerId] = nextRecord;
      await saveMembershipsMap(pool, membershipsMap);
      return NextResponse.json({ success: true, playerId, membership: nextRecord });
    }

    return NextResponse.json({ error: 'Acción no reconocida.' }, { status: 400 });
  } catch (error: any) {
    console.error('[API /api/membresia POST Error]:', error?.message);
    return NextResponse.json({ error: error?.message || 'Error procesando membresía.' }, { status: 500 });
  }
}
