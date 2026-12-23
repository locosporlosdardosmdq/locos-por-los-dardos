import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { PlayerProfile } from '@/lib/types';
import { ICEMAN_CARD_DATA } from '@/lib/players-data';
import { calculateAgeFromBirthDate, calculateCategory } from '@/lib/constants';
import { isAuthorizedAdmin } from '@/lib/server-auth';
import { applyMatchToPlayerProfile, sanitizeAndDeduplicateProfileMatches, SavedMatch } from '@/lib/storage';
import { extractOfficialTournamentHonors, resolveOfficialAvgAndCategory } from '@/lib/player-badges';
import { isExclusiveIcemanAsset, sanitizePlayerMedia } from '@/lib/player-media';
import {
  DEFAULT_MEMBERSHIP_CONFIG,
  MEMBERSHIP_SETTINGS_DB_KEY,
  PLAYERS_MEMBERSHIPS_DB_KEY,
  buildInitialMembershipForNewPlayer,
  normalizeMembershipConfig,
} from '@/lib/membership';
import { PlayerMembershipRecord } from '@/lib/types';

export const revalidate = 60;

let playerStatsSchemaChecked = false;
async function ensurePlayerStatsColumns(pool: any) {
  if (playerStatsSchemaChecked) return;
  playerStatsSchemaChecked = true;
  try {
    await pool.query(`ALTER TABLE player_stats ADD COLUMN IF NOT EXISTS best_set_darts INTEGER DEFAULT 0;`);
    await pool.query(`ALTER TABLE profiles ADD COLUMN IF NOT EXISTS membership_tier TEXT;`);
  } catch {
    // Si el rol de conexión es solo-lectura o restringe DDL, respaldamos en platform_settings
  }
}

function fastFnv1aHex(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

// Mapeo de perfiles desde la base de datos PostgreSQL de Supabase
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const isAdmin = isAuthorizedAdmin(request);
    const includeAll = searchParams.get('all') === 'true' && isAdmin;

    const pool = getDbPool();
    await ensurePlayerStatsColumns(pool);
    const query = `
      SELECT 
        p.id,
        p.user_id,
        u.email,
        p.nickname,
        p.full_name,
        p.phone,
        p.province,
        p.city,
        p.avatar_url,
        p.photo_url,
        p.logo_url,
        p.nationality,
        p.country_code,
        p.initial_estimated_avg,
        p.category,
        p.status,
        p.is_verified,
        p.bio,
        p.preferred_dart_weight_g,
        p.dart_brand,
        p.major_title,
        p.club,
        p.association_role,
        p.age,
        p.birth_date,
        COALESCE(p.role, u.role::text, 'PLAYER') as role,
        s.overall_avg,
        s.first_9_avg,
        s.matches_played,
        s.matches_won,
        s.legs_played,
        s.legs_won,
        s.highest_checkout,
        s.checkout_attempts,
        s.checkout_hits,
        s.checkout_percentage,
        s.count_180s,
        s.count_140_plus,
        s.count_100_plus,
        s.count_60_plus,
        s.best_leg_darts,
        p.created_at
      FROM profiles p
      LEFT JOIN users u ON p.user_id = u.id
      LEFT JOIN player_stats s ON p.user_id = s.user_id
      ${includeAll ? '' : "WHERE (p.status IS NULL OR p.status = 'ACTIVE')"}
      ORDER BY CASE WHEN COALESCE(s.matches_played, 0) > 0 AND COALESCE(s.overall_avg, 0) > 0 THEN s.overall_avg ELSE p.initial_estimated_avg END DESC NULLS LAST;
    `;

    const [result, scopedRes, completedTourneysRes, memCfgRes, memMapRes] = await Promise.all([
      pool.query(query),
      pool.query(`SELECT data FROM platform_settings WHERE key = 'players_scoped_stats_v1' LIMIT 1;`).catch(() => ({ rows: [] as any[] })),
      pool.query(`
        SELECT id, title, tournament_type, status, start_date, end_date, created_at, data
        FROM tournaments
        WHERE status = 'COMPLETED' OR (data->>'status') = 'COMPLETED'
        ORDER BY COALESCE(end_date, start_date, created_at) DESC;
      `).catch(() => ({ rows: [] as any[] })),
      pool.query(`SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`, [MEMBERSHIP_SETTINGS_DB_KEY]).catch(() => ({ rows: [] as any[] })),
      pool.query(`SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`, [PLAYERS_MEMBERSHIPS_DB_KEY]).catch(() => ({ rows: [] as any[] })),
    ]);

    const memConfig = normalizeMembershipConfig(memCfgRes.rows?.[0]?.data || DEFAULT_MEMBERSHIP_CONFIG);
    const membershipsMap: Record<string, PlayerMembershipRecord> =
      (memMapRes.rows?.[0]?.data && typeof memMapRes.rows[0].data === 'object')
        ? memMapRes.rows[0].data
        : {};

    const scopedMap: Record<string, { scopedStats?: any; recentHistory?: any[]; bestSetDarts?: number; manualCategoryOverride?: any; primaryAssociationId?: string; managedAssociationId?: string }> =
      (scopedRes.rows?.[0]?.data && typeof scopedRes.rows[0].data === 'object')
        ? scopedRes.rows[0].data
        : {};

    const players = result.rows.map((row) => {
      // Verificación estricta por email verificado de Mariano Deux
      const isIcemanRow = row.email?.toLowerCase() === 'marianodeux@gmail.com';
      
      const isGenericOrIceman = (u?: string | null) =>
        !u || u.includes('iceman') || u.includes('/logos/logo-mdq');

      const realPhoto = !isGenericOrIceman(row.photo_url)
        ? row.photo_url
        : !isGenericOrIceman(row.avatar_url)
        ? row.avatar_url
        : undefined;

      const cleanAvatar = row.avatar_url && !row.avatar_url.includes('iceman') ? row.avatar_url : undefined;

      const birthDateStr = row.birth_date
        ? (row.birth_date instanceof Date ? row.birth_date.toISOString().split('T')[0] : String(row.birth_date).split('T')[0])
        : (isIcemanRow ? '1982-05-15' : undefined);
      const computedAge = row.age || (birthDateStr ? calculateAgeFromBirthDate(birthDateStr) : (isIcemanRow ? 44 : undefined));

      const playerId = row.id || row.user_id;
      const extended = scopedMap[playerId] || scopedMap[row.user_id] || (row.nickname ? scopedMap[row.nickname.toLowerCase()] : undefined) || {};
      const matchesPlayed = parseInt(row.matches_played || '0', 10);
      const declaredAvg = parseFloat(row.initial_estimated_avg || '45.0');
      const dbOverallAvg = row.overall_avg ? parseFloat(row.overall_avg) : 0;
      const { effectiveAvg, effectiveCategory } = resolveOfficialAvgAndCategory({
        estimatedAvg: declaredAvg,
        category: row.category || 'INTERMEDIA',
        manualCategoryOverride: extended.manualCategoryOverride,
        stats: {
          matchesPlayed,
          overallAvg: dbOverallAvg,
        },
      });

      const rawPlayer = {
        id: playerId,
        email: isAdmin ? (row.email || '') : '',
        nickname: row.nickname || '',
        fullName: row.full_name || '',
        phone: isAdmin ? (row.phone || '') : '',
        province: row.province || 'Buenos Aires',
        city: row.city || 'Mar del Plata',
        nationality: row.nationality || 'Argentina',
        countryCode: row.country_code || 'AR',
        avatarUrl: isIcemanRow 
          ? (row.avatar_url || '/images/iceman-perfil.png') 
          : (realPhoto && realPhoto.startsWith('data:image/') ? undefined : (realPhoto || cleanAvatar)),
        photoUrl: isIcemanRow 
          ? (row.photo_url || '/images/iceman-perfil.png') 
          : realPhoto,
        logoUrl: isIcemanRow
          ? (row.logo_url || '/logos/logo-iceman-card.png')
          : (row.logo_url && !isExclusiveIcemanAsset(row.logo_url) ? row.logo_url : undefined),
        estimatedAvg: declaredAvg,
        category: effectiveCategory,
        status: row.status || 'ACTIVE',
        isVerified: !!row.is_verified,
        bio: row.bio || '',
        preferredDartWeight: row.preferred_dart_weight_g ? parseFloat(row.preferred_dart_weight_g) : 24,
        dartBrand: row.dart_brand || 'TARGET 90%',
        majorTitle: row.major_title || '',
        associationRole: row.association_role || '',
        birthDate: birthDateStr,
        age: computedAge,
        role: row.role || 'PLAYER',
        primaryAssociationId: extended.primaryAssociationId || undefined,
        managedAssociationId: extended.managedAssociationId || undefined,
        club: row.club || 'Darderos Mar del Plata',
        isProfileComplete: true,
        scopedStats: extended.scopedStats || undefined,
        recentHistory: Array.isArray(extended.recentHistory) ? extended.recentHistory : [],
        createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
        membership: isIcemanRow
          ? { tier: 'FOUNDER_LIFETIME' as const, promoMonthsUsed: 0 }
          : (membershipsMap[playerId] ||
             (row.user_id ? membershipsMap[row.user_id] : undefined) ||
             buildInitialMembershipForNewPlayer(
               row.created_at ? new Date(row.created_at).toISOString() : memConfig.founderCutoffIso,
               memConfig
             )),
        stats: {
          overallAvg: effectiveAvg,
          first9Avg: matchesPlayed > 0 && row.first_9_avg ? parseFloat(row.first_9_avg) : effectiveAvg,
          matchesPlayed,
          matchesWon: parseInt(row.matches_won || '0', 10),
          legsPlayed: parseInt(row.legs_played || '0', 10),
          legsWon: parseInt(row.legs_won || '0', 10),
          highestCheckout: parseInt(row.highest_checkout || '0', 10),
          checkoutAttempts: parseInt(row.checkout_attempts || '0', 10),
          checkoutHits: parseInt(row.checkout_hits || '0', 10),
          checkoutPercentage: row.checkout_percentage ? parseFloat(row.checkout_percentage) : 0,
          count180s: parseInt(row.count_180s || '0', 10),
          count140Plus: parseInt(row.count_140_plus || '0', 10),
          count100Plus: parseInt(row.count_100_plus || '0', 10),
          count60Plus: parseInt(row.count_60_plus || '0', 10),
          bestLegDarts: parseInt(row.best_leg_darts || '0', 10),
          bestSetDarts: parseInt(String(extended.bestSetDarts ?? extended.scopedStats?.bestSetDarts ?? '0'), 10)
        }
      };

      const { cleaned, profile: sanitized } = sanitizeAndDeduplicateProfileMatches(rawPlayer, []);
      return cleaned ? sanitized : rawPlayer;
    });

    // Si la BD no tiene a ICEMAN por algún motivo, inyectarlo como fallback prioritario
    const hasIceman = players.some(p => 
      p.email?.toLowerCase() === 'marianodeux@gmail.com' || 
      p.nickname?.toLowerCase() === 'iceman' ||
      p.fullName?.toLowerCase().includes('mariano deux')
    );

    if (!hasIceman) {
      players.unshift({
        id: 'user-iceman-admin',
        email: 'marianodeux@gmail.com',
        nickname: 'ICEMAN',
        fullName: 'Mariano Deux (ICEMAN)',
        phone: '',
        province: 'Buenos Aires',
        city: 'Mar del Plata',
        nationality: 'Argentina',
        countryCode: 'AR',
        avatarUrl: '/images/iceman-perfil.png',
        photoUrl: '/images/iceman-perfil.png',
        logoUrl: '/logos/logo-iceman-card.png',
        estimatedAvg: 48.0,
        category: 'INTERMEDIA',
        status: 'ACTIVE',
        isVerified: true,
        bio: 'Fundador y Presidente de Darderos Mar del Plata y Locos por los Dardos Argentina.',
        club: 'Darderos Mar del Plata',
        majorTitle: 'ADMINISTRADOR OFICIAL',
        associationRole: 'Presidente • Asociación Mar del Plata',
        birthDate: '1982-05-15',
        age: 44,
        role: 'SUPERADMIN',
        preferredDartWeight: 24,
        dartBrand: 'TARGET 90%',
        isProfileComplete: true,
        scopedStats: undefined,
        recentHistory: [],
        stats: {
          overallAvg: 48.0,
          first9Avg: 48.0,
          matchesPlayed: 0,
          matchesWon: 0,
          legsPlayed: 0,
          legsWon: 0,
          highestCheckout: 0,
          checkoutAttempts: 0,
          checkoutHits: 0,
          checkoutPercentage: 0,
          count180s: 0,
          count140Plus: 0,
          count100Plus: 0,
          count60Plus: 0,
          bestLegDarts: 0
        }
      });
    }

    // Enriquecer jugadores con honores oficiales auditados desde la tabla de torneos completados
    if (completedTourneysRes.rows && completedTourneysRes.rows.length > 0) {
      const normalizedTourneys = completedTourneysRes.rows.map((tr: any) => ({
        ...(tr.data || {}),
        id: String(tr.id),
        title: tr.data?.title || tr.title,
        status: tr.data?.status || tr.status,
        startDate: tr.data?.startDate || tr.start_date,
        endDate: tr.data?.endDate || tr.end_date,
        createdAt: tr.created_at,
      }));
      const honorsMap = extractOfficialTournamentHonors(normalizedTourneys, players);
      players.forEach((pl: any) => {
        const h = honorsMap.get(pl.id);
        if (h) {
          pl.tournamentsWonList = h.tournamentsWonList;
          pl.podiumCounts = h.podiumCounts;
          pl.isReigningNationalChampion = h.isReigningNationalChampion;
          pl.reigningNationalTitle = h.reigningNationalTitle;
          if (h.lastTournamentRank) {
            pl.lastTournamentRank = h.lastTournamentRank;
            pl.lastTournamentName = h.lastTournamentName;
            pl.lastTournamentDate = h.lastTournamentDate;
            pl.lastTournamentTrophy = h.lastTournamentTrophy;
          }
        }
      });
    }

    const payloadObj = { success: true, players };
    if (!includeAll) {
      const etag = `W/"pl-${fastFnv1aHex(JSON.stringify(payloadObj))}"`;
      if (request.headers.get('if-none-match') === etag) {
        return new NextResponse(null, {
          status: 304,
          headers: {
            ETag: etag,
            'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
          },
        });
      }
      return NextResponse.json(payloadObj, {
        headers: {
          ETag: etag,
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      });
    }

    return NextResponse.json(payloadObj, {
      headers: {
        'Cache-Control': 'private, no-cache, no-store, max-age=0'
      }
    });
  } catch (err: any) {
    console.error('[API /api/jugadores GET Error]:', err.message);
    return NextResponse.json({
      success: false,
      error: 'Error de conexión con la base de datos de jugadores.',
      players: []
    }, { status: 503 });
  }
}

// POST: Registrar o actualizar perfil de jugador, o impactar resultado de partida (action: 'RECORD_MATCH') en Supabase PostgreSQL
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const pool = getDbPool();

    // Acción especial: Impactar resultado de partida oficial (Individual, Torneo Local, Liga Local o Liga Nacional) en ambos jugadores
    if (body.action === 'RECORD_MATCH' && body.match) {
      const rawMatch: SavedMatch = body.match;
      const allGuests =
        Array.isArray(rawMatch.players) &&
        rawMatch.players.length > 0 &&
        rawMatch.players.every(
          (p) => p?.isGuest === true || String(p?.id || '').trim().toLowerCase().startsWith('guest-')
        );
      if (rawMatch.isVsCpu || allGuests || !Array.isArray(rawMatch.players) || rawMatch.players.length < 2) {
        return NextResponse.json({ success: true, skipped: true });
      }

      // Blindaje Etapa 5B: el Circuito Nacional Argentino (NATIONAL_LEAGUE) está reservado exclusivamente a competencias de Argentina (AR / darderos-mdq)
      let match: SavedMatch = rawMatch;
      if (rawMatch.competitionScope === 'NATIONAL_LEAGUE' && rawMatch.tournamentId) {
        try {
          const tCheck = await pool.query(
            `SELECT data FROM tournaments WHERE id::text = $1 OR slug = $1 LIMIT 1;`,
            [String(rawMatch.tournamentId)]
          );
          const tData = tCheck.rows?.[0]?.data;
          const tCountry = String(tData?.countryCode || 'AR').toUpperCase();
          const tAssoc = String(tData?.associationSlug || 'darderos-mdq').toLowerCase();
          if (tCountry !== 'AR' || (tAssoc && tAssoc !== 'darderos-mdq')) {
            match = { ...rawMatch, competitionScope: 'LOCAL_LEAGUE', isDoublePoints: false };
          }
        } catch {}
      }

      // Archivo relacional permanente en PostgreSQL (garantiza retención perpetua de torneos nacionales, presenciales y ligas)
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS player_match_history (
            id TEXT PRIMARY KEY,
            match_signature TEXT UNIQUE NOT NULL,
            competition_scope TEXT NOT NULL,
            tournament_id TEXT,
            league_id TEXT,
            modality TEXT,
            is_double_points BOOLEAN DEFAULT FALSE,
            player1_name TEXT,
            player2_name TEXT,
            played_at TIMESTAMPTZ DEFAULT NOW(),
            payload JSONB NOT NULL
          );
          CREATE INDEX IF NOT EXISTS idx_pmh_scope_date ON player_match_history (competition_scope, played_at DESC);
        `);

        const sig = match.matchSignature || `${match.id}_${match.date || ''}`;
        const scope = match.competitionScope || (match.leagueId ? 'LOCAL_LEAGUE' : match.tournamentId ? 'STANDALONE_TOURNAMENT' : 'INDIVIDUAL');
        await pool.query(
          `INSERT INTO player_match_history (
            id, match_signature, competition_scope, tournament_id, league_id,
            modality, is_double_points, player1_name, player2_name, played_at, payload
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (match_signature) DO NOTHING;`,
          [
            match.id || `pmh_${Date.now()}`,
            sig,
            scope,
            match.tournamentId || null,
            match.leagueId || null,
            match.modality || null,
            Boolean(match.isDoublePoints),
            match.players[0]?.name || null,
            match.players[1]?.name || null,
            match.date ? new Date(match.date).toISOString() : new Date().toISOString(),
            JSON.stringify(match),
          ]
        );
      } catch (archErr: any) {
        console.warn('[API /api/jugadores] Warning archiving player_match_history:', archErr?.message);
      }

      const [profilesRes, scopedRes] = await Promise.all([
        pool.query(`
          SELECT 
            p.id, p.user_id, u.email, p.nickname, p.full_name, p.initial_estimated_avg,
            s.overall_avg, s.first_9_avg, s.matches_played, s.matches_won,
            s.legs_played, s.legs_won, s.highest_checkout, s.checkout_attempts,
            s.checkout_hits, s.checkout_percentage, s.count_180s, s.count_140_plus,
            s.count_100_plus, s.count_60_plus, s.best_leg_darts
          FROM profiles p
          LEFT JOIN users u ON p.user_id = u.id
          LEFT JOIN player_stats s ON p.user_id = s.user_id
          WHERE (p.status IS NULL OR p.status = 'ACTIVE');
        `),
        pool.query(`SELECT data FROM platform_settings WHERE key = 'players_scoped_stats_v1' LIMIT 1;`).catch(() => ({ rows: [] as any[] }))
      ]);

      const scopedMap: Record<string, { scopedStats?: any; recentHistory?: any[]; bestSetDarts?: number; manualCategoryOverride?: any }> =
        (scopedRes.rows?.[0]?.data && typeof scopedRes.rows[0].data === 'object')
          ? { ...scopedRes.rows[0].data }
          : {};

      const updatedIds: string[] = [];

      for (const row of profilesRes.rows) {
        const playerId = row.id || row.user_id;
        const existingExt = scopedMap[playerId] || scopedMap[row.user_id] || (row.nickname ? scopedMap[row.nickname.toLowerCase()] : undefined) || {};

        const candidateProfile = {
          id: playerId,
          user_id: row.user_id,
          email: row.email || '',
          nickname: row.nickname || '',
          fullName: row.full_name || '',
          estimatedAvg: parseFloat(row.initial_estimated_avg || '45.0'),
          scopedStats: existingExt.scopedStats || {},
          recentHistory: Array.isArray(existingExt.recentHistory) ? existingExt.recentHistory : [],
          stats: {
            overallAvg: row.overall_avg ? parseFloat(row.overall_avg) : parseFloat(row.initial_estimated_avg || '45.0'),
            first9Avg: row.first_9_avg ? parseFloat(row.first_9_avg) : parseFloat(row.initial_estimated_avg || '45.0'),
            matchesPlayed: parseInt(row.matches_played || '0', 10),
            matchesWon: parseInt(row.matches_won || '0', 10),
            legsPlayed: parseInt(row.legs_played || '0', 10),
            legsWon: parseInt(row.legs_won || '0', 10),
            highestCheckout: parseInt(row.highest_checkout || '0', 10),
            checkoutAttempts: parseInt(row.checkout_attempts || '0', 10),
            checkoutHits: parseInt(row.checkout_hits || '0', 10),
            checkoutPercentage: row.checkout_percentage ? parseFloat(row.checkout_percentage) : 0,
            count180s: parseInt(row.count_180s || '0', 10),
            count140Plus: parseInt(row.count_140_plus || '0', 10),
            count100Plus: parseInt(row.count_100_plus || '0', 10),
            count60Plus: parseInt(row.count_60_plus || '0', 10),
            bestLegDarts: parseInt(row.best_leg_darts || '0', 10)
          }
        };

        const { cleaned, profile: baseCleanProf } = sanitizeAndDeduplicateProfileMatches(candidateProfile, []);
        const { updated, profile: newProf } = applyMatchToPlayerProfile(baseCleanProf, match);
        if ((cleaned || updated) && row.user_id) {
          const st = newProf.stats;
          const recalculatedCat = existingExt.manualCategoryOverride || calculateCategory(st.overallAvg);
          await pool.query(
            `INSERT INTO player_stats (
              user_id, overall_avg, first_9_avg, matches_played, matches_won,
              legs_played, legs_won, highest_checkout, checkout_attempts,
              checkout_hits, checkout_percentage, count_180s, count_140_plus,
              count_100_plus, count_60_plus, best_leg_darts, updated_at
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW()
            ) ON CONFLICT (user_id) DO UPDATE SET
              overall_avg = EXCLUDED.overall_avg,
              first_9_avg = EXCLUDED.first_9_avg,
              matches_played = EXCLUDED.matches_played,
              matches_won = EXCLUDED.matches_won,
              legs_played = EXCLUDED.legs_played,
              legs_won = EXCLUDED.legs_won,
              highest_checkout = EXCLUDED.highest_checkout,
              checkout_attempts = EXCLUDED.checkout_attempts,
              checkout_hits = EXCLUDED.checkout_hits,
              checkout_percentage = EXCLUDED.checkout_percentage,
              count_180s = EXCLUDED.count_180s,
              count_140_plus = EXCLUDED.count_140_plus,
              count_100_plus = EXCLUDED.count_100_plus,
              count_60_plus = EXCLUDED.count_60_plus,
              best_leg_darts = EXCLUDED.best_leg_darts,
              updated_at = NOW();`,
            [
              row.user_id,
              st.overallAvg,
              st.first9Avg,
              st.matchesPlayed,
              st.matchesWon,
              st.legsPlayed,
              st.legsWon,
              st.highestCheckout,
              st.checkoutAttempts,
              st.checkoutHits,
              st.checkoutPercentage,
              st.count180s,
              st.count140Plus,
              st.count100Plus,
              st.count60Plus,
              st.bestLegDarts
            ]
          );

          // Recalcular automáticamente la categoría oficial en profiles desde la 1ª partida oficial
          if (st.matchesPlayed > 0 && st.overallAvg > 0) {
            await pool.query(
              `UPDATE profiles SET category = $1, updated_at = NOW() WHERE id = $2;`,
              [recalculatedCat, row.id]
            ).catch(() => {});
          }

          const bestSetVal = st.bestSetDarts || existingExt.bestSetDarts || 0;
          if (bestSetVal > 0) {
            await pool.query(
              `UPDATE player_stats SET best_set_darts = $1 WHERE user_id = $2;`,
              [bestSetVal, row.user_id]
            ).catch(() => {});
          }

          scopedMap[playerId] = {
            ...existingExt,
            bestSetDarts: bestSetVal,
            scopedStats: { ...(newProf.scopedStats || {}), bestSetDarts: bestSetVal },
            recentHistory: newProf.recentHistory
          };
          if (row.nickname) {
            scopedMap[row.nickname.toLowerCase()] = scopedMap[playerId];
          }
          updatedIds.push(playerId);
        }
      }

      if (updatedIds.length > 0) {
        await pool.query(
          `INSERT INTO platform_settings (key, data, updated_at)
           VALUES ('players_scoped_stats_v1', $1, NOW())
           ON CONFLICT (key) DO UPDATE SET data = $1, updated_at = NOW();`,
          [JSON.stringify(scopedMap)]
        );
      }

      return NextResponse.json({ success: true, updatedPlayers: updatedIds });
    }

    const profile: Partial<PlayerProfile> = body.profile || body;

    if (!profile.nickname && !profile.fullName) {
      return NextResponse.json({ success: false, error: 'Nickname o Nombre Completo es requerido.' }, { status: 400 });
    }

    // 1. Manejar o buscar usuario en tabla `users`
    const email = (profile.email || `${profile.nickname || 'jugador'}@locosporlosdardos.com.ar`).toLowerCase().trim();
    const nickname = (profile.nickname || profile.fullName || 'Jugador').trim();
    const fullName = (profile.fullName || nickname).trim();

    // Verificar si el email figura en la lista negra de correos bloqueados por Superadmin
    const blockedRes = await pool
      .query(`SELECT data FROM platform_settings WHERE key = 'blocked_emails_v1' LIMIT 1;`)
      .catch(() => ({ rows: [] as any[] }));
    const blockedEmails: string[] = Array.isArray(blockedRes.rows?.[0]?.data)
      ? blockedRes.rows[0].data.map((e: string) => String(e).toLowerCase())
      : [];
    if (blockedEmails.includes(email)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Esta dirección de correo electrónico ha sido bloqueada por la administración.',
        },
        { status: 403 }
      );
    }

    // Buscar si ya existe el usuario
    const userRes = await pool.query(
      `SELECT id, email FROM users WHERE LOWER(email) = $1 LIMIT 1;`,
      [email]
    );

    let userId: string;
    if (userRes.rows.length > 0) {
      userId = userRes.rows[0].id;
    } else {
      // Crear nuevo usuario (siempre con rol estándar PLAYER)
      const newUserRes = await pool.query(
        `INSERT INTO users (email, password_hash, role) 
         VALUES ($1, $2, $3) 
         RETURNING id;`,
        [email, 'no_hash_pwa', 'PLAYER']
      );
      userId = newUserRes.rows[0].id;
    }

    // 2. Upsert en tabla `profiles` (estrictamente vinculado a este user_id, no suplantable por apodo)
    const profileRes = await pool.query(
      `SELECT id, status FROM profiles WHERE user_id = $1 LIMIT 1;`,
      [userId]
    );

    if (
      profileRes.rows.length > 0 &&
      (profileRes.rows[0].status === 'BLOCKED' || profileRes.rows[0].status === 'SUSPENDED')
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Esta cuenta se encuentra suspendida o bloqueada por la administración.',
        },
        { status: 403 }
      );
    }

    // Consultar si el jugador ya registra partidas oficiales en DB para no sobrescribir su AVG oficial ni su categoría automática
    const existingStatsRes = await pool
      .query(`SELECT overall_avg, first_9_avg, matches_played FROM player_stats WHERE user_id = $1 LIMIT 1;`, [userId])
      .catch(() => ({ rows: [] as any[] }));
    const dbMatchesPlayed = parseInt(existingStatsRes.rows?.[0]?.matches_played || '0', 10);
    const dbRealAvg = existingStatsRes.rows?.[0]?.overall_avg ? parseFloat(existingStatsRes.rows[0].overall_avg) : 0;
    const hasOfficialDbStats = dbMatchesPlayed > 0 && dbRealAvg > 0;

    const estimatedAvg = profile.estimatedAvg || (profile.stats?.overallAvg) || 45.0;
    const category = hasOfficialDbStats
      ? calculateCategory(dbRealAvg)
      : (profile.category || calculateCategory(estimatedAvg));
    const birthDate = profile.birthDate || null;
    const computedAge = profile.age || (birthDate ? calculateAgeFromBirthDate(birthDate) : null);
    const isTargetIceman = email === 'marianodeux@gmail.com';
    const wantsClearPhoto =
      Boolean((profile as any).clearPhoto) ||
      profile.photoUrl === null ||
      profile.photoUrl === '';
    const sanitizedMedia = sanitizePlayerMedia({
      email,
      nickname,
      fullName,
      avatarUrl: wantsClearPhoto ? undefined : profile.avatarUrl,
      photoUrl: wantsClearPhoto ? undefined : profile.photoUrl,
      logoUrl: profile.logoUrl,
    });

    let profileId: string;
    if (profileRes.rows.length > 0) {
      profileId = profileRes.rows[0].id;
      // Actualización defensiva con COALESCE + soporte explícito de borrado de foto y limpieza de assets ajenos de Iceman
      await pool.query(
        `UPDATE profiles SET
          nickname = COALESCE($1, nickname),
          full_name = COALESCE($2, full_name),
          phone = COALESCE($3, phone),
          province = COALESCE($4, province),
          city = COALESCE($5, city),
          avatar_url = CASE
            WHEN $23::boolean THEN NULL
            WHEN $6::text IS NOT NULL THEN $6
            WHEN NOT $24::boolean AND LOWER(COALESCE(avatar_url, '')) LIKE '%iceman%' THEN NULL
            ELSE avatar_url
          END,
          photo_url = CASE
            WHEN $23::boolean THEN NULL
            WHEN $7::text IS NOT NULL THEN $7
            WHEN NOT $24::boolean AND LOWER(COALESCE(photo_url, '')) LIKE '%iceman%' THEN NULL
            ELSE photo_url
          END,
          logo_url = CASE
            WHEN $8::text IS NOT NULL THEN $8
            WHEN NOT $24::boolean AND LOWER(COALESCE(logo_url, '')) LIKE '%iceman%' THEN NULL
            ELSE logo_url
          END,
          nationality = COALESCE($9, nationality),
          country_code = COALESCE($10, country_code),
          initial_estimated_avg = COALESCE($11, initial_estimated_avg),
          category = COALESCE($12, category),
          is_verified = COALESCE($13, is_verified),
          bio = COALESCE($14, bio),
          preferred_dart_weight_g = COALESCE($15, preferred_dart_weight_g),
          dart_brand = COALESCE($16, dart_brand),
          major_title = COALESCE($17, major_title),
          club = COALESCE($18, club),
          association_role = COALESCE($19, association_role),
          age = COALESCE($20, age),
          birth_date = COALESCE($21, birth_date),
          updated_at = NOW()
        WHERE id = $22;`,
        [
          nickname || null,
          fullName || null,
          profile.phone || null,
          profile.province || null,
          profile.city || null,
          isTargetIceman ? (profile.avatarUrl || null) : (sanitizedMedia.avatarUrl || null),
          isTargetIceman ? (profile.photoUrl || null) : (sanitizedMedia.photoUrl || null),
          isTargetIceman ? (profile.logoUrl || null) : (sanitizedMedia.logoUrl || null),
          profile.nationality || null,
          profile.countryCode || null,
          estimatedAvg || null,
          category || null,
          profile.isVerified ?? null,
          profile.bio || null,
          profile.preferredDartWeight || null,
          profile.dartBrand || null,
          profile.majorTitle || null,
          (profile as any).club || null,
          profile.associationRole || null,
          computedAge || null,
          birthDate || null,
          profileId,
          wantsClearPhoto,
          isTargetIceman,
        ]
      );
    } else {
      const newProf = await pool.query(
        `INSERT INTO profiles (
          user_id, nickname, full_name, phone, province, city, 
          avatar_url, photo_url, logo_url, nationality, country_code,
          initial_estimated_avg, category, is_verified, bio, 
          preferred_dart_weight_g, dart_brand, major_title, club,
          association_role, age, birth_date
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22
        ) RETURNING id;`,
        [
          userId,
          nickname,
          fullName,
          profile.phone || null,
          profile.province || 'Buenos Aires',
          profile.city || 'Mar del Plata',
          isTargetIceman ? (sanitizedMedia.avatarUrl || '/images/iceman-perfil.png') : (sanitizedMedia.avatarUrl || null),
          isTargetIceman ? (sanitizedMedia.photoUrl || '/images/iceman-perfil.png') : (sanitizedMedia.photoUrl || null),
          isTargetIceman ? (sanitizedMedia.logoUrl || '/logos/logo-iceman-card.png') : (sanitizedMedia.logoUrl || null),
          profile.nationality || 'Argentina',
          profile.countryCode || 'AR',
          estimatedAvg,
          category,
          profile.isVerified ?? false,
          profile.bio || null,
          profile.preferredDartWeight || 24,
          profile.dartBrand || 'TARGET 90%',
          profile.majorTitle || null,
          (profile as any).club || 'Darderos Mar del Plata',
          profile.associationRole || null,
          computedAge || null,
          birthDate || null
        ]
      );
      profileId = newProf.rows[0].id;
    }

    // 3. Upsert en tabla `player_stats` (protegiendo métricas oficiales si ya disputó >= 1 partida en DB y el cliente envía stats vacías)
    const stats = profile.stats;
    if (stats && (!hasOfficialDbStats || (stats.matchesPlayed || 0) >= dbMatchesPlayed)) {
      await pool.query(
        `INSERT INTO player_stats (
          user_id, overall_avg, first_9_avg, matches_played, matches_won,
          legs_played, legs_won, highest_checkout, checkout_attempts,
          checkout_hits, checkout_percentage, count_180s, count_140_plus,
          count_100_plus, count_60_plus, best_leg_darts, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW()
        ) ON CONFLICT (user_id) DO UPDATE SET
          overall_avg = EXCLUDED.overall_avg,
          first_9_avg = EXCLUDED.first_9_avg,
          matches_played = EXCLUDED.matches_played,
          matches_won = EXCLUDED.matches_won,
          legs_played = EXCLUDED.legs_played,
          legs_won = EXCLUDED.legs_won,
          highest_checkout = EXCLUDED.highest_checkout,
          checkout_attempts = EXCLUDED.checkout_attempts,
          checkout_hits = EXCLUDED.checkout_hits,
          checkout_percentage = EXCLUDED.checkout_percentage,
          count_180s = EXCLUDED.count_180s,
          count_140_plus = EXCLUDED.count_140_plus,
          count_100_plus = EXCLUDED.count_100_plus,
          count_60_plus = EXCLUDED.count_60_plus,
          best_leg_darts = EXCLUDED.best_leg_darts,
          updated_at = NOW();`,
        [
          userId,
          (stats.matchesPlayed || 0) > 0 && stats.overallAvg ? stats.overallAvg : estimatedAvg,
          (stats.matchesPlayed || 0) > 0 && stats.first9Avg ? stats.first9Avg : estimatedAvg,
          stats.matchesPlayed || 0,
          stats.matchesWon || 0,
          stats.legsPlayed || 0,
          stats.legsWon || 0,
          stats.highestCheckout || 0,
          stats.checkoutAttempts || 0,
          stats.checkoutHits || 0,
          stats.checkoutPercentage || 0,
          stats.count180s || 0,
          stats.count140Plus || 0,
          stats.count100Plus || 0,
          stats.count60Plus || 0,
          stats.bestLegDarts || 0
        ]
      );
    }

    // 4. Si el perfil trae scopedStats, recentHistory o asociación regional vinculada, persistirlos en platform_settings ('players_scoped_stats_v1')
    if (
      profile.scopedStats ||
      profile.primaryAssociationId ||
      profile.managedAssociationId ||
      (Array.isArray(profile.recentHistory) && profile.recentHistory.length > 0)
    ) {
      try {
        const scopedRes = await pool.query(`SELECT data FROM platform_settings WHERE key = 'players_scoped_stats_v1' LIMIT 1;`).catch(() => ({ rows: [] as any[] }));
        const scopedMap: Record<string, any> = (scopedRes.rows?.[0]?.data && typeof scopedRes.rows[0].data === 'object') ? { ...scopedRes.rows[0].data } : {};
        const prevEntry = scopedMap[profileId] || scopedMap[nickname.toLowerCase()] || {};
        const nextEntry = {
          ...prevEntry,
          ...(profile.primaryAssociationId ? { primaryAssociationId: profile.primaryAssociationId } : {}),
          ...(profile.managedAssociationId ? { managedAssociationId: profile.managedAssociationId } : {}),
          scopedStats: { ...(prevEntry.scopedStats || {}), ...(profile.scopedStats || {}) },
          recentHistory: Array.isArray(profile.recentHistory) && profile.recentHistory.length > 0 ? profile.recentHistory : (prevEntry.recentHistory || [])
        };
        scopedMap[profileId] = nextEntry;
        scopedMap[nickname.toLowerCase()] = nextEntry;
        await pool.query(
          `INSERT INTO platform_settings (key, data, updated_at)
           VALUES ('players_scoped_stats_v1', $1, NOW())
           ON CONFLICT (key) DO UPDATE SET data = $1, updated_at = NOW();`,
          [JSON.stringify(scopedMap)]
        );
      } catch (extErr) {
        console.warn('[API /api/jugadores] No se pudo guardar players_scoped_stats_v1:', extErr);
      }
    }

    // 5. Inicializar o recuperar membresía auditada del jugador (FOUNDER_LIFETIME si es previo al corte, TRIAL_14D si es nuevo registro)
    let resolvedMembership: PlayerMembershipRecord | undefined;
    let resolvedCreatedAt: string | undefined;
    try {
      const [pMetaRes, mCfgRes, mMapRes] = await Promise.all([
        pool.query(`SELECT created_at FROM profiles WHERE id = $1 LIMIT 1;`, [profileId]).catch(() => ({ rows: [] as any[] })),
        pool.query(`SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`, [MEMBERSHIP_SETTINGS_DB_KEY]).catch(() => ({ rows: [] as any[] })),
        pool.query(`SELECT data FROM platform_settings WHERE key = $1 LIMIT 1;`, [PLAYERS_MEMBERSHIPS_DB_KEY]).catch(() => ({ rows: [] as any[] })),
      ]);
      const memConfig = normalizeMembershipConfig(mCfgRes.rows?.[0]?.data || DEFAULT_MEMBERSHIP_CONFIG);
      const memMap: Record<string, PlayerMembershipRecord> =
        mMapRes.rows?.[0]?.data && typeof mMapRes.rows[0].data === 'object' ? { ...mMapRes.rows[0].data } : {};
      resolvedCreatedAt = pMetaRes.rows?.[0]?.created_at
        ? new Date(pMetaRes.rows[0].created_at).toISOString()
        : new Date().toISOString();

      if (email === 'marianodeux@gmail.com') {
        resolvedMembership = { tier: 'FOUNDER_LIFETIME', promoMonthsUsed: 0, updatedAt: resolvedCreatedAt };
      } else if (memMap[profileId]) {
        resolvedMembership = memMap[profileId];
      } else {
        resolvedMembership = buildInitialMembershipForNewPlayer(resolvedCreatedAt, memConfig);
        memMap[profileId] = resolvedMembership;
        await pool.query(
          `INSERT INTO platform_settings (key, data, updated_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (key) DO UPDATE SET data = $2, updated_at = NOW();`,
          [PLAYERS_MEMBERSHIPS_DB_KEY, JSON.stringify(memMap)]
        );
        await pool
          .query(`UPDATE profiles SET membership_tier = $1 WHERE id = $2;`, [resolvedMembership.tier, profileId])
          .catch(() => {});
      }
    } catch (memErr) {
      console.warn('[API /api/jugadores] Warning resolving membership:', memErr);
    }

    const savedProfile: PlayerProfile = {
      ...profile as PlayerProfile,
      id: profileId,
      email,
      nickname,
      fullName,
      birthDate: birthDate || undefined,
      age: computedAge || undefined,
      category,
      estimatedAvg,
      isProfileComplete: true,
      ...(resolvedCreatedAt ? { createdAt: resolvedCreatedAt } : {}),
      ...(resolvedMembership ? { membership: resolvedMembership } : {}),
    };

    return NextResponse.json({ success: true, profile: savedProfile });
  } catch (err: any) {
    console.error('[API /api/jugadores POST Error]:', err.message);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// PATCH: Actualización quirúrgica de campos específicos (categoría, rol, club, estado, fecha de nacimiento, rol del sistema) sin sobreescribir el resto del perfil
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, category, nickname, associationRole, isVerified, club, status, birthDate, age, role, primaryAssociationId, managedAssociationId } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID de jugador requerido para actualización parcial.' }, { status: 400 });
    }

    // Seguridad: Si se intenta modificar el rol o el estado federativo, requerir autorización de administrador
    if (role || status) {
      if (!isAuthorizedAdmin(request)) {
        return NextResponse.json(
          { success: false, error: 'No autorizado. Se requieren credenciales de administrador para modificar roles o estados federativos.' },
          { status: 401 }
        );
      }
    }

    if (status && !['ACTIVE', 'SUSPENDED', 'INACTIVE', 'BLOCKED'].includes(String(status))) {
      return NextResponse.json({ success: false, error: 'Estado de cuenta inválido.' }, { status: 400 });
    }

    const computedPatchAge = age || (birthDate ? calculateAgeFromBirthDate(birthDate) : null);
    const pool = getDbPool();
    await pool.query(
      `UPDATE profiles SET
        category = COALESCE($1, category),
        nickname = COALESCE($2, nickname),
        association_role = COALESCE($3, association_role),
        is_verified = COALESCE($4, is_verified),
        club = COALESCE($5, club),
        status = COALESCE($6, status),
        birth_date = COALESCE($7, birth_date),
        age = COALESCE($8, age),
        role = COALESCE($9, role),
        updated_at = NOW()
      WHERE id::text = $10 OR user_id::text = $10;`,
      [
        category || null,
        nickname || null,
        associationRole || null,
        isVerified ?? null,
        club || null,
        status || null,
        birthDate || null,
        computedPatchAge || null,
        role || null,
        id
      ]
    );

    // Si se bloquea o desbloquea al jugador, sincronizar su email en `blocked_emails_v1`
    if (status === 'BLOCKED' || status === 'ACTIVE') {
      try {
        const emailLookup = await pool.query(
          `SELECT u.email FROM profiles p JOIN users u ON p.user_id = u.id WHERE p.id::text = $1 OR p.user_id::text = $1 LIMIT 1;`,
          [id]
        );
        const targetEmail = String(emailLookup.rows?.[0]?.email || '').toLowerCase().trim();
        if (targetEmail && targetEmail !== 'marianodeux@gmail.com') {
          const bRes = await pool
            .query(`SELECT data FROM platform_settings WHERE key = 'blocked_emails_v1' LIMIT 1;`)
            .catch(() => ({ rows: [] as any[] }));
          const currentList: string[] = Array.isArray(bRes.rows?.[0]?.data)
            ? bRes.rows[0].data.map((e: string) => String(e).toLowerCase())
            : [];
          const nextList =
            status === 'BLOCKED'
              ? Array.from(new Set([...currentList, targetEmail]))
              : currentList.filter((e) => e !== targetEmail);
          await pool.query(
            `INSERT INTO platform_settings (key, data, updated_at)
             VALUES ('blocked_emails_v1', $1, NOW())
             ON CONFLICT (key) DO UPDATE SET data = $1, updated_at = NOW();`,
            [JSON.stringify(nextList)]
          );
        }
      } catch {}
    }

    // Si se actualizó el rol, sincronizar también en users (el enum user_role admite PLAYER | ORGANIZER | ADMIN; SUPERADMIN/ASSOCIATION_ADMIN viven en profiles.role)
    if (role && (role === 'PLAYER' || role === 'ORGANIZER' || role === 'ASSOCIATION_ADMIN' || role === 'ADMIN' || role === 'SUPERADMIN')) {
      const dbUserRole = role === 'SUPERADMIN' ? 'ADMIN' : role === 'ASSOCIATION_ADMIN' ? 'ORGANIZER' : role;
      try {
        await pool.query(
          `UPDATE users SET role = $1::user_role WHERE id::text = $2 OR id = (SELECT user_id FROM profiles WHERE id::text = $2 LIMIT 1);`,
          [dbUserRole, String(id)]
        );
      } catch (roleSyncErr: any) {
        console.warn('[API /api/jugadores PATCH] Warning syncing users.role:', roleSyncErr?.message);
      }
    }

    if (primaryAssociationId !== undefined || (managedAssociationId !== undefined && isAuthorizedAdmin(request))) {
      try {
        const scRes = await pool
          .query(`SELECT data FROM platform_settings WHERE key = 'players_scoped_stats_v1' LIMIT 1;`)
          .catch(() => ({ rows: [] as any[] }));
        const scMap: Record<string, any> =
          scRes.rows?.[0]?.data && typeof scRes.rows[0].data === 'object' ? { ...scRes.rows[0].data } : {};
        scMap[String(id)] = {
          ...(scMap[String(id)] || {}),
          ...(primaryAssociationId !== undefined ? { primaryAssociationId: primaryAssociationId || undefined } : {}),
          ...(managedAssociationId !== undefined && isAuthorizedAdmin(request)
            ? { managedAssociationId: managedAssociationId || undefined }
            : {}),
        };
        await pool.query(
          `INSERT INTO platform_settings (key, data, updated_at)
           VALUES ('players_scoped_stats_v1', $1, NOW())
           ON CONFLICT (key) DO UPDATE SET data = $1, updated_at = NOW();`,
          [JSON.stringify(scMap)]
        );
      } catch {}
    }

    // Si Superadmin reasigna manualmente la categoría vía PATCH, registrar override explícito
    if (category && isAuthorizedAdmin(request)) {
      try {
        const scRes = await pool
          .query(`SELECT data FROM platform_settings WHERE key = 'players_scoped_stats_v1' LIMIT 1;`)
          .catch(() => ({ rows: [] as any[] }));
        const scMap: Record<string, any> =
          scRes.rows?.[0]?.data && typeof scRes.rows[0].data === 'object' ? { ...scRes.rows[0].data } : {};
        scMap[String(id)] = { ...(scMap[String(id)] || {}), manualCategoryOverride: category };
        await pool.query(
          `INSERT INTO platform_settings (key, data, updated_at)
           VALUES ('players_scoped_stats_v1', $1, NOW())
           ON CONFLICT (key) DO UPDATE SET data = $1, updated_at = NOW();`,
          [JSON.stringify(scMap)]
        );
      } catch {}
    }

    return NextResponse.json({ success: true, message: 'Perfil actualizado exitosamente' });
  } catch (err: any) {
    console.error('[API /api/jugadores PATCH Error]:', err.message);
    return NextResponse.json({ success: false, error: 'Error al actualizar el perfil' }, { status: 500 });
  }
}


// DELETE: Eliminación definitiva de un jugador (perfil, estadísticas y usuario). Solo administradores.
export async function DELETE(request: NextRequest) {
  try {
    if (!isAuthorizedAdmin(request)) {
      return NextResponse.json(
        { success: false, error: 'No autorizado. Se requieren credenciales de administrador.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = (searchParams.get('id') || '').trim();
    const alsoBlockEmail = searchParams.get('blockEmail') === '1';
    if (!id) {
      return NextResponse.json({ success: false, error: 'ID de jugador requerido.' }, { status: 400 });
    }

    const pool = getDbPool();
    const found = await pool.query(
      `SELECT p.id, p.user_id, p.nickname, u.email
       FROM profiles p
       LEFT JOIN users u ON p.user_id = u.id
       WHERE p.id::text = $1 OR p.user_id::text = $1
       LIMIT 1;`,
      [id]
    );

    if (found.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Jugador no encontrado.' }, { status: 404 });
    }

    const target = found.rows[0];
    const targetEmail = String(target.email || '').toLowerCase();
    if (targetEmail === 'marianodeux@gmail.com' || String(target.nickname || '').toUpperCase() === 'ICEMAN') {
      return NextResponse.json(
        { success: false, error: 'El perfil de Superadministrador no puede eliminarse.' },
        { status: 403 }
      );
    }

    try {
      if (target.user_id) {
        await pool.query(`DELETE FROM player_stats WHERE user_id = $1;`, [target.user_id]);
      }
      await pool.query(`DELETE FROM profiles WHERE id = $1;`, [target.id]);
      if (target.user_id) {
        await pool.query(`DELETE FROM users WHERE id = $1;`, [target.user_id]);
      }
    } catch (fkErr: any) {
      console.error('[API /api/jugadores DELETE FK Error]:', fkErr.message);
      return NextResponse.json(
        {
          success: false,
          error: 'El jugador tiene registros vinculados (torneos, partidas o inscripciones). Usa "Bloquear" o "Dar de baja" para conservar su historial.'
        },
        { status: 409 }
      );
    }

    // Limpiar estadísticas por ámbito del jugador eliminado
    try {
      const scopedRes = await pool.query(`SELECT data FROM platform_settings WHERE key = 'players_scoped_stats_v1' LIMIT 1;`);
      const data = scopedRes.rows?.[0]?.data;
      if (data && typeof data === 'object') {
        const cleaned = { ...data };
        delete cleaned[String(target.id)];
        if (target.user_id) delete cleaned[String(target.user_id)];
        if (target.nickname) delete cleaned[String(target.nickname).toLowerCase()];
        await pool.query(
          `UPDATE platform_settings SET data = $1, updated_at = NOW() WHERE key = 'players_scoped_stats_v1';`,
          [JSON.stringify(cleaned)]
        );
      }
    } catch {}

    if (alsoBlockEmail && targetEmail) {
      try {
        const bRes = await pool
          .query(`SELECT data FROM platform_settings WHERE key = 'blocked_emails_v1' LIMIT 1;`)
          .catch(() => ({ rows: [] as any[] }));
        const currentList: string[] = Array.isArray(bRes.rows?.[0]?.data)
          ? bRes.rows[0].data.map((e: string) => String(e).toLowerCase())
          : [];
        const nextList = Array.from(new Set([...currentList, targetEmail]));
        await pool.query(
          `INSERT INTO platform_settings (key, data, updated_at)
           VALUES ('blocked_emails_v1', $1, NOW())
           ON CONFLICT (key) DO UPDATE SET data = $1, updated_at = NOW();`,
          [JSON.stringify(nextList)]
        );
      } catch {}
    }

    return NextResponse.json({ success: true, deleted: { id: target.id, email: target.email || null, blockedEmail: alsoBlockEmail } });
  } catch (err: any) {
    console.error('[API /api/jugadores DELETE Error]:', err.message);
    return NextResponse.json({ success: false, error: 'Error al eliminar al jugador.' }, { status: 500 });
  }
}
