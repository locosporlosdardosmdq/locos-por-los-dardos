import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { PlayerProfile } from '@/lib/types';
import { sanitizePlayerMedia } from '@/lib/player-media';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, identifier, profile } = body;
    const pool = getDbPool();

    // 1. INICIAR SESIÓN / BUSCAR PERFIL EXISTENTE
    if (action === 'LOGIN' || action === 'FETCH') {
      const idOrEmail = (identifier || '').toLowerCase().trim();
      if (!idOrEmail) {
        return NextResponse.json({ success: false, error: 'Ingresa tu Email o Apodo para iniciar sesión.' }, { status: 400 });
      }

      // Verificar si el email fue bloqueado permanentemente por Superadmin
      const blockedCheck = await pool
        .query(`SELECT data FROM platform_settings WHERE key = 'blocked_emails_v1' LIMIT 1;`)
        .catch(() => ({ rows: [] as any[] }));
      const blockedList: string[] = Array.isArray(blockedCheck.rows?.[0]?.data)
        ? blockedCheck.rows[0].data.map((e: string) => String(e).toLowerCase())
        : [];
      if (blockedList.includes(idOrEmail)) {
        return NextResponse.json(
          {
            success: false,
            accountStatus: 'BLOCKED',
            error: 'Esta dirección de correo fue bloqueada por la administración de la plataforma.',
          },
          { status: 403 }
        );
      }

      const res = await pool.query(
        `SELECT 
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
          p.is_verified,
          p.bio,
          p.preferred_dart_weight_g,
          p.dart_brand,
          p.major_title,
          p.club,
          p.association_role,
          p.age,
          p.status,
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
          s.best_leg_darts
        FROM profiles p
        LEFT JOIN users u ON p.user_id = u.id
        LEFT JOIN player_stats s ON p.user_id = s.user_id
        WHERE LOWER(u.email) = $1 OR LOWER(p.nickname) = $1 OR p.id::text = $1
        LIMIT 1;`,
        [idOrEmail]
      );

      if (res.rows.length === 0) {
        // Fallback: Verificar si el usuario existe en la tabla users pero aún no tenía fila en profiles
        const userCheck = await pool.query(
          `SELECT id, email, role FROM users WHERE LOWER(email) = $1 LIMIT 1;`,
          [idOrEmail]
        );

        if (userCheck.rows.length > 0) {
          const uRow = userCheck.rows[0];
          const autoNick = uRow.email.split('@')[0];
          const autoProf = await pool.query(
            `INSERT INTO profiles (
              user_id, nickname, full_name, province, city,
              avatar_url, nationality, country_code, initial_estimated_avg,
              category, status, is_verified, preferred_dart_weight_g, dart_brand,
              club, association_role
            ) VALUES (
              $1, $2, $3, 'Buenos Aires', 'Mar del Plata',
              NULL, 'Argentina', 'AR', 45.0,
              'INTERMEDIA', 'ACTIVE', false, 24, 'TARGET 90%',
              'Darderos Mar del Plata', 'Competidor Oficial'
            ) RETURNING *;`,
            [uRow.id, autoNick, autoNick]
          );

          await pool.query(
            `INSERT INTO player_stats (user_id, overall_avg, first_9_avg, matches_played, matches_won, legs_played, legs_won, updated_at)
             VALUES ($1, 45.0, 45.0, 0, 0, 0, 0, NOW())
             ON CONFLICT (user_id) DO NOTHING;`,
            [uRow.id]
          );

          const createdRow = autoProf.rows[0];
          const fallbackMedia = sanitizePlayerMedia({
            id: createdRow.id,
            email: uRow.email,
            nickname: createdRow.nickname,
            fullName: createdRow.full_name,
            avatarUrl: createdRow.avatar_url,
          });
          const fallbackProfile: PlayerProfile = {
            id: createdRow.id,
            email: uRow.email,
            nickname: createdRow.nickname,
            fullName: createdRow.full_name,
            phone: '',
            province: createdRow.province || 'Buenos Aires',
            city: createdRow.city || 'Mar del Plata',
            nationality: 'Argentina',
            countryCode: 'AR',
            avatarUrl: fallbackMedia.avatarUrl || '',
            estimatedAvg: 45.0,
            category: 'INTERMEDIA',
            isVerified: false,
            bio: '',
            preferredDartWeight: 24,
            dartBrand: 'TARGET 90%',
            majorTitle: '',
            associationRole: '',
            isProfileComplete: true,
            stats: {
              overallAvg: 45.0,
              first9Avg: 45.0,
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
          };

          return NextResponse.json({ success: true, profile: fallbackProfile });
        }

        return NextResponse.json({ success: false, error: 'No se encontró ninguna cuenta registrada con ese email o apodo.' }, { status: 404 });
      }

      const row = res.rows[0];

      // Bloqueo de acceso según estado de la cuenta (suspendida, dada de baja o bloqueada por el administrador)
      const accountStatus = String(row.status || 'ACTIVE').toUpperCase();
      if (accountStatus !== 'ACTIVE') {
        const statusMessages: Record<string, string> = {
          SUSPENDED: 'Tu cuenta se encuentra suspendida temporalmente. Contacta a la organización para más información.',
          INACTIVE: 'Tu cuenta fue dada de baja del padrón. Contacta a la organización si crees que se trata de un error.',
          BLOCKED: 'Tu cuenta fue bloqueada por la administración de la plataforma.'
        };
        return NextResponse.json(
          {
            success: false,
            accountStatus,
            error: statusMessages[accountStatus] || 'Tu cuenta no está habilitada para ingresar.'
          },
          { status: 403 }
        );
      }
      const sanitizedMedia = sanitizePlayerMedia({
        id: row.id,
        email: row.email,
        nickname: row.nickname,
        fullName: row.full_name,
        avatarUrl: row.avatar_url,
        photoUrl: row.photo_url,
        logoUrl: row.logo_url,
      });

      const userProfile: PlayerProfile = {
        id: row.id,
        email: row.email,
        nickname: row.nickname,
        fullName: row.full_name,
        phone: row.phone || '',
        province: row.province || 'Buenos Aires',
        city: row.city || 'Mar del Plata',
        nationality: row.nationality || 'Argentina',
        countryCode: row.country_code || 'AR',
        avatarUrl: sanitizedMedia.avatarUrl || '',
        photoUrl: sanitizedMedia.photoUrl,
        logoUrl: sanitizedMedia.logoUrl,
        estimatedAvg: parseFloat(row.initial_estimated_avg || '45.0'),
        category: row.category || 'INTERMEDIA',
        isVerified: !!row.is_verified,
        bio: row.bio || '',
        preferredDartWeight: row.preferred_dart_weight_g ? parseFloat(row.preferred_dart_weight_g) : 24,
        dartBrand: row.dart_brand || 'TARGET 90%',
        majorTitle: row.major_title || '',
        associationRole: row.association_role || '',
        role:
          String(row.email || '').toLowerCase() === 'marianodeux@gmail.com'
            ? 'SUPERADMIN'
            : (row.role as PlayerProfile['role']) || 'PLAYER',
        age: row.age || undefined,
        isProfileComplete: true,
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

      return NextResponse.json({ success: true, profile: userProfile });
    }

    // 2. VERIFICAR ESTADO DE CUENTA DE UNA SESIÓN YA INICIADA (suspensión / bloqueo / baja)
    if (action === 'STATUS') {
      const key = (identifier || '').toLowerCase().trim();
      if (!key) {
        return NextResponse.json({ success: true, status: 'ACTIVE' });
      }
      const statusRes = await pool.query(
        `SELECT p.status
         FROM profiles p
         LEFT JOIN users u ON p.user_id = u.id
         WHERE LOWER(u.email) = $1 OR LOWER(p.nickname) = $1 OR p.id::text = $1 OR p.user_id::text = $1
         LIMIT 1;`,
        [key]
      );
      return NextResponse.json({
        success: true,
        status: String(statusRes.rows[0]?.status || 'ACTIVE').toUpperCase()
      });
    }

    return NextResponse.json({ success: false, error: 'Acción no soportada.' }, { status: 400 });
  } catch (err: any) {
    console.error('[API /api/auth POST Error]:', err.message);
    return NextResponse.json({ 
      success: false, 
      error: 'Servicio de autenticación temporalmente no disponible. Intenta nuevamente en unos instantes.' 
    }, { status: 503 });
  }
}
