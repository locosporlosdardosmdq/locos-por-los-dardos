import React from 'react';
import type { Metadata } from 'next';
import { getDbPool } from '@/lib/db';
import { CANONICAL_PLAYERS } from '@/lib/players-data';
import { buildRouteMetadata } from '@/lib/site-config';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const resolved = await params;
  const rawId = resolved?.id ? decodeURIComponent(resolved.id) : '';

  let title = 'Ficha y Carta Oficial de Jugador de Dardos';
  let description =
    'Carta coleccionable oficial, promedio AVG 501, categoría competitiva e historial de partidas verificadas en Locos por los Dardos.';

  if (rawId) {
    try {
      const pool = getDbPool();
      const res = await pool.query(
        `SELECT p.nickname, p.full_name, p.city, p.province
         FROM profiles p
         WHERE (p.id::text = $1 OR p.user_id::text = $1 OR LOWER(p.nickname) = LOWER($1))
           AND (p.status IS NULL OR p.status = 'ACTIVE')
         LIMIT 1;`,
        [rawId]
      );
      const row = res.rows?.[0];
      if (row?.nickname || row?.full_name) {
        const displayNick = row.nickname || row.full_name;
        const location = [row.city, row.province].filter(Boolean).join(', ');
        title = `${displayNick} — Carta Oficial y Estadísticas AVG de Dardos`;
        description = `Ficha competitiva, carta coleccionable y estadísticas oficiales de dardos de ${displayNick}${
          location ? ` (${location})` : ''
        } en Locos por los Dardos.`;
      } else {
        const canonical = CANONICAL_PLAYERS.find(
          (p) => p.id === rawId || p.nickname.toLowerCase() === rawId.toLowerCase()
        );
        if (canonical) {
          title = `${canonical.nickname} — Carta Oficial y Estadísticas AVG de Dardos`;
          description = `Ficha competitiva, carta coleccionable y estadísticas oficiales de dardos de ${canonical.nickname} (${canonical.city}) en Locos por los Dardos.`;
        }
      }
    } catch {
      const canonical = CANONICAL_PLAYERS.find(
        (p) => p.id === rawId || p.nickname.toLowerCase() === rawId.toLowerCase()
      );
      if (canonical) {
        title = `${canonical.nickname} — Carta Oficial y Estadísticas AVG de Dardos`;
        description = `Ficha competitiva, carta coleccionable y estadísticas oficiales de dardos de ${canonical.nickname} (${canonical.city}) en Locos por los Dardos.`;
      }
    }
  }

  return buildRouteMetadata({
    title,
    description,
    path: `/jugadores/${encodeURIComponent(rawId)}`,
    ogType: 'profile',
  });
}

export default function JugadorIdLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
