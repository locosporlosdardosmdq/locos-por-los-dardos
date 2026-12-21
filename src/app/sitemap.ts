import fs from 'node:fs';
import path from 'node:path';
import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-config';
import { getDbPool } from '@/lib/db';
import { CANONICAL_PLAYERS } from '@/lib/players-data';

// Revalidar cada 1 hora para cuidar Vercel Fast Origin Transfer y conexiones a Supabase
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/anotador`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/torneos`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/ranking`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/jugadores`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/membresia`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/reglamento`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/asociacion`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/asociacion/solicitar`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ];

  // Auto-activación limpia para /entrenamiento cuando exista su page.tsx (evita 404 en Search Console)
  const trainingPagePath = path.join(process.cwd(), 'src', 'app', 'entrenamiento', 'page.tsx');
  if (fs.existsSync(trainingPagePath)) {
    staticRoutes.splice(3, 0, {
      url: `${SITE_URL}/entrenamiento`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    });
  }

  const dynamicTournamentRoutes: MetadataRoute.Sitemap = [];
  const dynamicPlayerRoutes: MetadataRoute.Sitemap = [];

  try {
    const pool = getDbPool();
    const [tournamentsRes, profilesRes] = await Promise.all([
      pool
        .query(
          `SELECT id, created_at
           FROM tournaments
           ORDER BY created_at DESC
           LIMIT 100;`
        )
        .catch(() => ({ rows: [] as Array<{ id: string; created_at?: Date | string }> })),
      pool
        .query(
          `SELECT id, updated_at
           FROM profiles
           WHERE (status IS NULL OR status = 'ACTIVE')
           ORDER BY updated_at DESC NULLS LAST
           LIMIT 200;`
        )
        .catch(() => ({ rows: [] as Array<{ id: string; updated_at?: Date | string }> })),
    ]);

    for (const row of tournamentsRes.rows) {
      if (!row?.id) continue;
      dynamicTournamentRoutes.push({
        url: `${SITE_URL}/torneos/${encodeURIComponent(String(row.id))}`,
        lastModified: row.created_at ? new Date(row.created_at) : now,
        changeFrequency: 'daily',
        priority: 0.75,
      });
    }

    if (profilesRes.rows.length > 0) {
      for (const row of profilesRes.rows) {
        if (!row?.id) continue;
        dynamicPlayerRoutes.push({
          url: `${SITE_URL}/jugadores/${encodeURIComponent(String(row.id))}`,
          lastModified: row.updated_at ? new Date(row.updated_at) : now,
          changeFrequency: 'weekly',
          priority: 0.65,
        });
      }
    } else {
      for (const p of CANONICAL_PLAYERS) {
        dynamicPlayerRoutes.push({
          url: `${SITE_URL}/jugadores/${encodeURIComponent(p.id)}`,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: 0.65,
        });
      }
    }
  } catch {
    for (const p of CANONICAL_PLAYERS) {
      dynamicPlayerRoutes.push({
        url: `${SITE_URL}/jugadores/${encodeURIComponent(p.id)}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.65,
      });
    }
  }

  return [...staticRoutes, ...dynamicTournamentRoutes, ...dynamicPlayerRoutes];
}
