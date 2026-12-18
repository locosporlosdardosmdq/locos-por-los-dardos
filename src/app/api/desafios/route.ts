import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export interface DirectChallengeRecord {
  id: string;
  challengerId: string;
  challengerName: string;
  challengerNickname: string;
  targetId: string;
  targetName: string;
  targetNickname: string;
  roomCode: string;
  gameType: string;
  startingScore: number;
  bestOfLegs: number;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
  createdAt: string;
  expiresAt: string;
}

// Respaldo en memoria por si la BD tarda o se ejecuta en entorno local sin conexión
const memoryChallenges = new Map<string, DirectChallengeRecord>();

let tableEnsured = false;
async function ensureChallengesTable() {
  if (tableEnsured) return;
  const pool = getDbPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS player_challenges (
      id TEXT PRIMARY KEY,
      challenger_id TEXT NOT NULL,
      challenger_name TEXT NOT NULL,
      challenger_nickname TEXT,
      target_id TEXT NOT NULL,
      target_name TEXT NOT NULL,
      target_nickname TEXT,
      room_code TEXT NOT NULL,
      game_type TEXT NOT NULL DEFAULT 'X01',
      starting_score INT DEFAULT 501,
      best_of_legs INT DEFAULT 3,
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_challenges_target_status ON player_challenges (target_id, status, expires_at);
  `);
  tableEnsured = true;
}

function mapRow(r: any): DirectChallengeRecord {
  return {
    id: r.id,
    challengerId: r.challenger_id,
    challengerName: r.challenger_name,
    challengerNickname: r.challenger_nickname || '',
    targetId: r.target_id,
    targetName: r.target_name,
    targetNickname: r.target_nickname || '',
    roomCode: r.room_code,
    gameType: r.game_type || 'X01',
    startingScore: Number(r.starting_score) || 501,
    bestOfLegs: Number(r.best_of_legs) || 3,
    status: r.status,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    expiresAt: r.expires_at instanceof Date ? r.expires_at.toISOString() : String(r.expires_at),
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const challengeId = searchParams.get('challengeId')?.trim();
  const targetId = searchParams.get('targetId')?.trim() || '';
  const nickname = searchParams.get('nickname')?.trim().toLowerCase() || '';
  const fullName = searchParams.get('name')?.trim().toLowerCase() || '';

  const headers = { 'Cache-Control': 'private, no-cache, no-store, max-age=0' };

  try {
    await ensureChallengesTable();
    const pool = getDbPool();

    if (challengeId) {
      const res = await pool.query(`SELECT * FROM player_challenges WHERE id = $1 LIMIT 1;`, [
        challengeId,
      ]);
      if (res.rows.length > 0) {
        return NextResponse.json(
          { success: true, challenge: mapRow(res.rows[0]) },
          { headers }
        );
      }
      const mem = memoryChallenges.get(challengeId);
      return NextResponse.json({ success: true, challenge: mem || null }, { headers });
    }

    if (!targetId && !nickname && !fullName) {
      return NextResponse.json({ success: true, challenges: [] }, { headers });
    }

    const res = await pool.query(
      `SELECT * FROM player_challenges
       WHERE status = 'PENDING'
         AND expires_at > NOW()
         AND (
           ($1 <> '' AND target_id = $1) OR
           ($2 <> '' AND LOWER(COALESCE(target_nickname, '')) = $2) OR
           ($3 <> '' AND LOWER(COALESCE(target_name, '')) = $3)
         )
         AND challenger_id <> $1
       ORDER BY created_at DESC
       LIMIT 5;`,
      [targetId, nickname, fullName]
    );

    return NextResponse.json(
      { success: true, challenges: res.rows.map(mapRow) },
      { headers }
    );
  } catch (err: any) {
    // Fallback limpio en memoria
    const now = Date.now();
    if (challengeId) {
      return NextResponse.json(
        { success: true, challenge: memoryChallenges.get(challengeId) || null },
        { headers }
      );
    }
    const list = Array.from(memoryChallenges.values()).filter(
      (c) =>
        c.status === 'PENDING' &&
        new Date(c.expiresAt).getTime() > now &&
        c.challengerId !== targetId &&
        ((targetId && c.targetId === targetId) ||
          (nickname && c.targetNickname.toLowerCase() === nickname) ||
          (fullName && c.targetName.toLowerCase() === fullName))
    );
    return NextResponse.json({ success: true, challenges: list }, { headers });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body.action;

    if (action === 'CREATE') {
      const challengerId = String(body.challengerId || '').trim();
      const challengerName = String(body.challengerName || 'Jugador').trim();
      const challengerNickname = String(body.challengerNickname || '').trim();
      const targetId = String(body.targetId || '').trim();
      const targetName = String(body.targetName || 'Rival').trim();
      const targetNickname = String(body.targetNickname || '').trim();
      const roomCode = String(body.roomCode || '').trim().toUpperCase();
      const gameType = String(body.gameType || 'X01');
      const startingScore = Number(body.startingScore) || 501;
      const bestOfLegs = Number(body.bestOfLegs) || 3;

      if (!challengerId || !targetId || !roomCode) {
        return NextResponse.json(
          { success: false, error: 'Datos incompletos para enviar el desafío.' },
          { status: 400 }
        );
      }

      const id = `chal_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const now = new Date();
      const expires = new Date(now.getTime() + 15 * 60 * 1000); // 15 min de validez

      const record: DirectChallengeRecord = {
        id,
        challengerId,
        challengerName,
        challengerNickname,
        targetId,
        targetName,
        targetNickname,
        roomCode,
        gameType,
        startingScore,
        bestOfLegs,
        status: 'PENDING',
        createdAt: now.toISOString(),
        expiresAt: expires.toISOString(),
      };

      memoryChallenges.set(id, record);

      try {
        await ensureChallengesTable();
        const pool = getDbPool();
        // Cancelar desafíos previos pendientes del mismo retador al mismo destinatario
        await pool.query(
          `UPDATE player_challenges SET status = 'CANCELLED'
           WHERE challenger_id = $1 AND target_id = $2 AND status = 'PENDING';`,
          [challengerId, targetId]
        );
        await pool.query(
          `INSERT INTO player_challenges (
            id, challenger_id, challenger_name, challenger_nickname,
            target_id, target_name, target_nickname,
            room_code, game_type, starting_score, best_of_legs,
            status, created_at, expires_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'PENDING',$12,$13);`,
          [
            record.id,
            record.challengerId,
            record.challengerName,
            record.challengerNickname,
            record.targetId,
            record.targetName,
            record.targetNickname,
            record.roomCode,
            record.gameType,
            record.startingScore,
            record.bestOfLegs,
            record.createdAt,
            record.expiresAt,
          ]
        );
      } catch (dbErr: any) {
        console.warn('[API /api/desafios CREATE fallback memoria]:', dbErr?.message);
      }

      return NextResponse.json({ success: true, challenge: record });
    }

    if (action === 'RESPOND') {
      const challengeId = String(body.challengeId || '').trim();
      const nextStatus = body.status as 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
      if (!challengeId || !['ACCEPTED', 'DECLINED', 'CANCELLED'].includes(nextStatus)) {
        return NextResponse.json(
          { success: false, error: 'Parámetros de respuesta inválidos.' },
          { status: 400 }
        );
      }

      const mem = memoryChallenges.get(challengeId);
      if (mem) mem.status = nextStatus;

      try {
        await ensureChallengesTable();
        const pool = getDbPool();
        await pool.query(
          `UPDATE player_challenges SET status = $1 WHERE id = $2;`,
          [nextStatus, challengeId]
        );
      } catch (dbErr: any) {
        console.warn('[API /api/desafios RESPOND fallback memoria]:', dbErr?.message);
      }

      return NextResponse.json({ success: true, status: nextStatus });
    }

    return NextResponse.json({ success: false, error: 'Acción no reconocida.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: 'Error procesando desafío.' },
      { status: 500 }
    );
  }
}
