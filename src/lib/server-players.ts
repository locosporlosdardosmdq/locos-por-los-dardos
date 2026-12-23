import { getDbPool } from '@/lib/db';
import { UltimateDartsCardData } from '@/components/jugadores/UltimateDartsCard';
import { CANONICAL_PLAYERS } from '@/lib/players-data';
import { calculateAgeFromBirthDate } from '@/lib/constants';
import { extractOfficialTournamentHonors, resolveOfficialAvgAndCategory } from '@/lib/player-badges';
import { isExclusiveIcemanAsset, isIcemanIdentity } from '@/lib/player-media';

export function mapDbRowToCard(row: any, ext?: any): UltimateDartsCardData {
  const isIcemanRow = isIcemanIdentity({
    id: row.id,
    email: row.email,
    nickname: row.nickname,
    fullName: row.full_name,
  });

  const isGenericOrIceman = (u?: string | null) =>
    !u || u.includes('iceman') || u.includes('/logos/logo-mdq');

  const realPhoto = !isGenericOrIceman(row.photo_url)
    ? row.photo_url
    : !isGenericOrIceman(row.avatar_url)
    ? row.avatar_url
    : undefined;

  const cleanAvatar = row.avatar_url && !row.avatar_url.includes('iceman') ? row.avatar_url : undefined;

  const matchesPlayed = parseInt(row.matches_played || '0', 10);
  const declaredAvg = parseFloat(row.initial_estimated_avg || '40.0');
  const dbOverallAvg = row.overall_avg ? parseFloat(row.overall_avg) : 0;
  const { effectiveAvg, effectiveCategory } = resolveOfficialAvgAndCategory({
    estimatedAvg: isNaN(declaredAvg) ? 40.0 : declaredAvg,
    category: row.category || 'INTERMEDIA',
    manualCategoryOverride: ext?.manualCategoryOverride,
    stats: { matchesPlayed, overallAvg: dbOverallAvg },
  });

  const birthDateStr = row.birth_date
    ? (row.birth_date instanceof Date ? row.birth_date.toISOString().split('T')[0] : String(row.birth_date).split('T')[0])
    : (isIcemanRow ? '1982-05-15' : undefined);
  const age = row.age || (birthDateStr ? calculateAgeFromBirthDate(birthDateStr) : (isIcemanRow ? 44 : undefined));

  return {
    id: row.id || row.user_id || `player-${Math.random()}`,
    name: row.full_name || row.nickname || 'Jugador Oficial',
    nickname: row.nickname || row.full_name || 'Jugador',
    avatarUrl: isIcemanRow 
      ? (row.avatar_url || '/images/iceman-perfil.png') 
      : (realPhoto && realPhoto.startsWith('data:image/') ? undefined : (realPhoto || cleanAvatar || '/logos/logo-mdq.png')),
    photoUrl: isIcemanRow 
      ? (row.photo_url || '/images/iceman-perfil.png') 
      : realPhoto,
    logoUrl: isIcemanRow
      ? (row.logo_url || '/logos/logo-iceman-card.png')
      : (row.logo_url && !isExclusiveIcemanAsset(row.logo_url) ? row.logo_url : undefined),
    nationality: row.nationality || 'Argentina',
    countryCode: row.country_code || 'AR',
    province: row.province || 'Buenos Aires',
    city: row.city || 'Mar del Plata',
    club: row.club || 'Darderos Mar del Plata',
    avg: effectiveAvg,
    category: effectiveCategory,
    matchesWon: parseInt(row.matches_won || '0', 10),
    matchesTotal: matchesPlayed,
    count180s: parseInt(row.count_180s || '0', 10),
    count140Plus: parseInt(row.count_140_plus || '0', 10),
    count100Plus: parseInt(row.count_100_plus || '0', 10),
    highestCheckout: parseInt(row.highest_checkout || '0', 10),
    isVerified: !!row.is_verified,
    majorTitle: row.major_title || (row.association_role ? row.association_role : undefined),
    dartBrand: row.dart_brand || 'TARGET 90%',
    dartWeight: row.preferred_dart_weight_g ? parseFloat(row.preferred_dart_weight_g) : 24,
    bestLeg: parseInt(row.best_leg_darts || '0', 10),
    bestSet: parseInt(String(ext?.bestSetDarts ?? ext?.scopedStats?.bestSetDarts ?? '0'), 10),
    nationalPoints: parseInt(row.national_points || '0', 10),
    nationalRank: row.national_rank ? parseInt(row.national_rank, 10) : undefined,
    mdqLeaguePoints: parseInt(row.mdq_league_points || '0', 10),
    mdqLeagueRank: row.mdq_league_rank ? parseInt(row.mdq_league_rank, 10) : undefined,
    presentialPoints: parseInt(row.presential_points || '0', 10),
    presentialRank: row.presential_rank ? parseInt(row.presential_rank, 10) : undefined,
    tournamentsWonList: [],
    recentHistory: [],
    status: row.status || 'ACTIVE',
    birthDate: birthDateStr,
    age: age,
    role: isIcemanRow ? 'SUPERADMIN' : (row.role || 'PLAYER')
  };
}

export async function getRegisteredPlayersServer(): Promise<UltimateDartsCardData[]> {
  try {
    const pool = getDbPool();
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
        s.count_180s,
        s.count_140_plus,
        s.count_100_plus,
        s.best_leg_darts
      FROM profiles p
      LEFT JOIN users u ON p.user_id = u.id
      LEFT JOIN player_stats s ON p.user_id = s.user_id
      WHERE (p.status IS NULL OR p.status = 'ACTIVE')
      ORDER BY CASE WHEN COALESCE(s.matches_played, 0) > 0 AND COALESCE(s.overall_avg, 0) > 0 THEN s.overall_avg ELSE p.initial_estimated_avg END DESC NULLS LAST;
    `;

    const [result, scopedRes, completedTourneysRes] = await Promise.all([
      pool.query(query),
      pool.query(`SELECT data FROM platform_settings WHERE key = 'players_scoped_stats_v1' LIMIT 1;`).catch(() => ({ rows: [] as any[] })),
      pool.query(`
        SELECT id, title, tournament_type, status, start_date, end_date, created_at, data
        FROM tournaments
        WHERE status = 'COMPLETED' OR (data->>'status') = 'COMPLETED'
        ORDER BY COALESCE(end_date, start_date, created_at) DESC;
      `).catch(() => ({ rows: [] as any[] }))
    ]);
    const scopedMap: Record<string, { scopedStats?: any; recentHistory?: any[]; bestSetDarts?: number; manualCategoryOverride?: any }> =
      (scopedRes.rows?.[0]?.data && typeof scopedRes.rows[0].data === 'object')
        ? scopedRes.rows[0].data
        : {};

    if (result.rows && result.rows.length > 0) {
      const cards = result.rows.map((row) => {
        const ext = scopedMap[row.id] || scopedMap[row.user_id] || (row.nickname ? scopedMap[row.nickname.toLowerCase()] : undefined);
        const card = mapDbRowToCard(row, ext);
        if (ext) {
          card.scopedStats = ext.scopedStats;
          if (Array.isArray(ext.recentHistory) && ext.recentHistory.length > 0) {
            card.recentHistory = ext.recentHistory;
          }
          if (ext.scopedStats?.nationalTotalPoints) {
            card.nationalPoints = ext.scopedStats.nationalTotalPoints;
          }
          if (ext.scopedStats?.nationalPointsPresencial) {
            card.presentialPoints = ext.scopedStats.nationalPointsPresencial;
          }
        }
        return card;
      });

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
        const honorsMap = extractOfficialTournamentHonors(normalizedTourneys, cards);
        cards.forEach((c) => {
          const h = honorsMap.get(c.id);
          if (h) {
            c.tournamentsWonList = h.tournamentsWonList;
            c.podiumCounts = h.podiumCounts;
            c.isReigningNationalChampion = h.isReigningNationalChampion;
            c.reigningNationalTitle = h.reigningNationalTitle;
            if (h.lastTournamentRank) {
              c.lastTournamentRank = h.lastTournamentRank;
              c.lastTournamentName = h.lastTournamentName;
              c.lastTournamentDate = h.lastTournamentDate;
              c.lastTournamentTrophy = h.lastTournamentTrophy;
            }
          }
        });
      }

      return cards;
    }
    return CANONICAL_PLAYERS;
  } catch (error) {
    console.warn('[getRegisteredPlayersServer] Error al consultar Supabase:', error);
    return CANONICAL_PLAYERS;
  }
}
