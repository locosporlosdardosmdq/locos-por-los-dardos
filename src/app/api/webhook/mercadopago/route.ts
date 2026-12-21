import { NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import {
  DEFAULT_MEMBERSHIP_CONFIG,
  MEMBERSHIP_SETTINGS_DB_KEY,
  PLAYERS_MEMBERSHIPS_DB_KEY,
  applyApprovedSubscriptionCycle,
  normalizeMembershipConfig,
} from '@/lib/membership';
import { PlayerMembershipRecord } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    let topic = url.searchParams.get('topic') || url.searchParams.get('type');
    let id = url.searchParams.get('id') || url.searchParams.get('data.id');

    // Mercado Pago v2 webhooks may send the event in JSON body
    if (!id) {
      try {
        const body = await request.json();
        if (body?.data?.id) {
          id = String(body.data.id);
        } else if (body?.id) {
          id = String(body.id);
        }
        if (body?.type) {
          topic = body.type;
        } else if (body?.topic) {
          topic = body.topic;
        }
      } catch {
        // Body was empty or not json, proceed with query params
      }
    }

    console.log(
      `[Mercado Pago Webhook] Received notification: Topic=${topic}, ID=${id}`
    );

    if ((topic === 'payment' || topic === 'collection') && id) {
      const mpAccessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;

      if (mpAccessToken) {
        const paymentRes = await fetch(
          `https://api.mercadopago.com/v1/payments/${id}`,
          {
            headers: {
              Authorization: `Bearer ${mpAccessToken}`,
            },
          }
        );

        if (paymentRes.ok) {
          const paymentData = await paymentRes.json();
          const paymentStatus = paymentData.status;
          const externalRef = String(paymentData.external_reference || '');

          console.log(
            `[Mercado Pago Webhook] Payment ${id} Status: ${paymentStatus}, External Ref: ${externalRef}`
          );

          const pool = getDbPool();

          if (paymentStatus === 'approved' && externalRef) {
            // 0. Si corresponde a una suscripción de Membresía Oficial (MEM|playerId|timestamp)
            if (externalRef.startsWith('MEM|')) {
              const parts = externalRef.split('|');
              const playerId = (parts[1] || '').trim();
              if (playerId) {
                const [cfgRes, mapRes] = await Promise.all([
                  pool
                    .query(
                      `SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`,
                      [MEMBERSHIP_SETTINGS_DB_KEY]
                    )
                    .catch(() => ({ rows: [] as any[] })),
                  pool
                    .query(
                      `SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`,
                      [PLAYERS_MEMBERSHIPS_DB_KEY]
                    )
                    .catch(() => ({ rows: [] as any[] })),
                ]);

                const config = normalizeMembershipConfig(
                  cfgRes.rows?.[0]?.data || DEFAULT_MEMBERSHIP_CONFIG
                );
                const map: Record<string, PlayerMembershipRecord> =
                  mapRes.rows?.[0]?.data && typeof mapRes.rows[0].data === 'object'
                    ? { ...mapRes.rows[0].data }
                    : {};
                const prev = map[playerId];

                // Idempotencia: evitar acreditar dos veces el mismo payment ID
                if (prev?.lastPaymentRef !== String(id)) {
                  const nextRecord = applyApprovedSubscriptionCycle(
                    prev,
                    config,
                    {
                      paymentRef: String(id),
                      currency: 'ARS',
                      amount: Number(paymentData.transaction_amount || 0),
                    }
                  );
                  map[playerId] = nextRecord;
                  await pool.query(
                    `INSERT INTO platform_settings (key, data, updated_at)
                     VALUES ($1, $2, NOW())
                     ON CONFLICT (key) DO UPDATE SET data = $2, updated_at = NOW();`,
                    [PLAYERS_MEMBERSHIPS_DB_KEY, JSON.stringify(map)]
                  );
                  await pool
                    .query(
                      `UPDATE profiles SET membership_tier = $1, updated_at = NOW() WHERE id::text = $2 OR user_id::text = $2;`,
                      [nextRecord.tier, playerId]
                    )
                    .catch(() => {});
                }
              }
            } else {
              // 1. Actualizar orden en la tabla de ecommerce
              await pool
                .query(
                  `UPDATE orders 
                   SET payment_status = 'APPROVED', 
                       mercadopago_payment_id = $1, 
                       updated_at = NOW() 
                   WHERE order_number = $2;`,
                  [String(id), externalRef]
                )
                .catch(() => {});

              // 2. Si la referencia corresponde a una inscripción de torneo
              await pool
                .query(
                  `UPDATE grand_tournament_registrations 
                   SET payment_status = 'CONFIRMED' 
                   WHERE id = $1;`,
                  [externalRef]
                )
                .catch(() => {});
            }
          } else if (
            (paymentStatus === 'rejected' || paymentStatus === 'cancelled') &&
            externalRef &&
            !externalRef.startsWith('MEM|')
          ) {
            await pool
              .query(
                `UPDATE orders 
                 SET payment_status = 'REJECTED', 
                     mercadopago_payment_id = $1, 
                     updated_at = NOW() 
                 WHERE order_number = $2;`,
                [String(id), externalRef]
              )
              .catch(() => {});
          }
        }
      }
    }

    return NextResponse.json({ received: true, status: 'ok' }, { status: 200 });
  } catch (error: any) {
    console.error('[Mercado Pago Webhook Error]', error);
    return NextResponse.json(
      { error: 'Error procesando notificación de Mercado Pago' },
      { status: 500 }
    );
  }
}
