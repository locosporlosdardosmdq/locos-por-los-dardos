import React from 'react';
import type { Metadata } from 'next';
import { getDbPool } from '@/lib/db';
import { buildRouteMetadata } from '@/lib/site-config';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const resolved = await params;
  const rawId = resolved?.id ? decodeURIComponent(resolved.id) : '';

  let title = 'Torneo de Dardos en Vivo — Llaves, Zonas y Resultados';
  let description =
    'Sigue en tiempo real las zonas, llaves, resultados de legs, promedios AVG y transmisión para espectadores de este torneo oficial de dardos.';

  if (rawId) {
    try {
      const pool = getDbPool();
      const res = await pool.query(
        `SELECT
           COALESCE(NULLIF(title, ''), data->>'title') AS title,
           COALESCE(NULLIF(description, ''), data->>'description') AS description,
           COALESCE(tournament_type::text, data->>'type', 'PRESENCIAL') AS tournament_type,
           COALESCE(NULLIF(city, ''), data->>'city') AS city
         FROM tournaments
         WHERE id::text = $1 OR slug = $1
         LIMIT 1;`,
        [rawId]
      );
      const row = res.rows?.[0];
      if (row?.title) {
        const modality = row.tournament_type === 'ONLINE' ? 'Online con Cámara' : row.city ? `en ${row.city}` : 'En Vivo';
        title = `${row.title} (${modality}) — Llaves y Resultados de Dardos`;
        if (row.description && String(row.description).trim().length > 15) {
          description = String(row.description).trim().slice(0, 160);
        } else {
          description = `Cuadro oficial en vivo, fase de grupos, resultados e inscriptos del torneo de dardos "${row.title}" (${modality}).`;
        }
      }
    } catch {
      // Fallback limpio si la consulta falla o es un torneo efímero
    }
  }

  return buildRouteMetadata({
    title,
    description,
    path: `/torneos/${encodeURIComponent(rawId)}`,
  });
}

export default function TorneoIdLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
