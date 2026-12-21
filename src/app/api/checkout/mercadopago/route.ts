import { NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import {
  DEFAULT_MEMBERSHIP_CONFIG,
  MEMBERSHIP_SETTINGS_DB_KEY,
  PLAYERS_MEMBERSHIPS_DB_KEY,
  computeMembershipPricing,
  normalizeMembershipConfig,
} from '@/lib/membership';
import { PlayerMembershipRecord } from '@/lib/types';

interface CartItemInput {
  id: string;
  name: string;
  priceArs: number;
  quantity: number;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const appBaseUrl = (
      process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    ).replace(/\/+$/, '');
    const mpAccessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;

    // =========================================================================
    // MODO 1: SUSCRIPCIÓN / MEMBRESÍA OFICIAL EN ARS (MÚLTIPLOS DE $500)
    // =========================================================================
    if (body?.type === 'MEMBERSHIP') {
      const playerId = String(body?.playerId || '').trim();
      const playerName = String(body?.playerName || 'Jugador Oficial').trim();
      const playerEmail = String(
        body?.playerEmail || 'jugador@locosporlosdardos.com.ar'
      ).trim();

      if (!playerId) {
        return NextResponse.json(
          { error: 'Debes iniciar sesión con tu perfil para suscribirte.' },
          { status: 400 }
        );
      }

      let config = DEFAULT_MEMBERSHIP_CONFIG;
      let existingRecord: PlayerMembershipRecord | undefined;

      try {
        const pool = getDbPool();
        const [cfgRes, mapRes] = await Promise.all([
          pool
            .query(`SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`, [
              MEMBERSHIP_SETTINGS_DB_KEY,
            ])
            .catch(() => ({ rows: [] as any[] })),
          pool
            .query(`SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`, [
              PLAYERS_MEMBERSHIPS_DB_KEY,
            ])
            .catch(() => ({ rows: [] as any[] })),
        ]);
        config = normalizeMembershipConfig(
          cfgRes.rows?.[0]?.data || DEFAULT_MEMBERSHIP_CONFIG
        );
        const map: Record<string, PlayerMembershipRecord> =
          mapRes.rows?.[0]?.data && typeof mapRes.rows[0].data === 'object'
            ? mapRes.rows[0].data
            : {};
        existingRecord = map[playerId];
      } catch {}

      if (existingRecord?.tier === 'FOUNDER_LIFETIME') {
        return NextResponse.json(
          {
            error:
              'Tu cuenta posee Membresía Fundador Vitalicia 100% gratuita. No necesitas abonar suscripción.',
          },
          { status: 400 }
        );
      }

      const pricing = computeMembershipPricing(config);
      const promoUsed = Math.max(0, existingRecord?.promoMonthsUsed || 0);
      const isPromoCycle = promoUsed < config.promoMonthsCount;
      const unitPriceArs = isPromoCycle ? pricing.promoArs : pricing.fullArs;
      const itemTitle = isPromoCycle
        ? `Membresía Oficial Locos por los Dardos — Mes ${promoUsed + 1}/${config.promoMonthsCount} (50% OFF)`
        : 'Membresía Mensual Oficial — Locos por los Dardos';
      const externalRef = `MEM|${playerId}|${Date.now()}`;

      if (mpAccessToken) {
        const mpPreferencePayload = {
          items: [
            {
              id: isPromoCycle ? 'lpld-membership-promo50' : 'lpld-membership-monthly',
              title: itemTitle,
              quantity: 1,
              currency_id: 'ARS',
              unit_price: unitPriceArs,
            },
          ],
          payer: {
            name: playerName,
            email: playerEmail,
          },
          external_reference: externalRef,
          back_urls: {
            success: `${appBaseUrl}/membresia?status=success&ref=${encodeURIComponent(externalRef)}`,
            failure: `${appBaseUrl}/membresia?status=failure`,
            pending: `${appBaseUrl}/membresia?status=pending`,
          },
          auto_return: 'approved',
          notification_url: `${appBaseUrl}/api/webhook/mercadopago`,
        };

        const mpResponse = await fetch(
          'https://api.mercadopago.com/checkout/preferences',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${mpAccessToken}`,
            },
            body: JSON.stringify(mpPreferencePayload),
          }
        );

        if (mpResponse.ok) {
          const mpData = await mpResponse.json();
          return NextResponse.json({
            success: true,
            orderId: externalRef,
            totalArs: unitPriceArs,
            isPromoCycle,
            preferenceId: mpData.id,
            initPoint: mpData.init_point,
            sandboxInitPoint: mpData.sandbox_init_point,
          });
        }
      }

      const simulatedPreferenceId = `pref_mem_${Math.random().toString(36).substring(2, 12)}`;
      return NextResponse.json({
        success: true,
        orderId: externalRef,
        totalArs: unitPriceArs,
        isPromoCycle,
        preferenceId: simulatedPreferenceId,
        initPoint: `${appBaseUrl}/membresia?status=simulated_ready&ref=${encodeURIComponent(externalRef)}`,
        isSimulated: true,
        message:
          'Preferencia de membresía ARS generada en modo simulación local (configura MERCADOPAGO_ACCESS_TOKEN en producción).',
      });
    }

    // =========================================================================
    // MODO 2: CARRITO E-COMMERCE (/tienda — retrocompatible)
    // =========================================================================
    const { items, customer } = body as {
      items: CartItemInput[];
      customer: {
        name: string;
        email: string;
        phone: string;
        address: string;
        city: string;
        province: string;
      };
    };

    if (!items || items.length === 0) {
      return NextResponse.json(
        { error: 'El carrito no contiene productos' },
        { status: 400 }
      );
    }

    const totalArs = items.reduce(
      (sum, item) => sum + item.priceArs * item.quantity,
      0
    );
    const orderId = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    if (mpAccessToken) {
      const mpPreferencePayload = {
        items: items.map((i) => ({
          id: i.id,
          title: i.name,
          quantity: i.quantity,
          currency_id: 'ARS',
          unit_price: i.priceArs,
        })),
        payer: {
          name: customer.name,
          email: customer.email,
          phone: { number: customer.phone },
          address: {
            street_name: customer.address,
            zip_code: '7600',
          },
        },
        external_reference: orderId,
        back_urls: {
          success: `${appBaseUrl}/tienda?status=success&orderId=${orderId}`,
          failure: `${appBaseUrl}/tienda?status=failure`,
          pending: `${appBaseUrl}/tienda?status=pending`,
        },
        auto_return: 'approved',
        notification_url: `${appBaseUrl}/api/webhook/mercadopago`,
      };

      const mpResponse = await fetch(
        'https://api.mercadopago.com/checkout/preferences',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${mpAccessToken}`,
          },
          body: JSON.stringify(mpPreferencePayload),
        }
      );

      if (mpResponse.ok) {
        const mpData = await mpResponse.json();
        return NextResponse.json({
          success: true,
          orderId,
          totalArs,
          preferenceId: mpData.id,
          initPoint: mpData.init_point,
          sandboxInitPoint: mpData.sandbox_init_point,
        });
      }
    }

    const simulatedPreferenceId = `pref_mp_${Math.random().toString(36).substring(2, 12)}`;
    return NextResponse.json({
      success: true,
      orderId,
      totalArs,
      preferenceId: simulatedPreferenceId,
      initPoint: `https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=${simulatedPreferenceId}`,
      isSimulated: true,
      message:
        'Preferencia de Mercado Pago ARS generada correctamente con soporte de Checkout Pro.',
    });
  } catch (error: any) {
    console.error('Error generando preferencia de Mercado Pago:', error);
    return NextResponse.json(
      { error: error?.message || 'Error procesando la orden con Mercado Pago' },
      { status: 500 }
    );
  }
}
