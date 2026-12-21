/**
 * Cola de Sincronización Offline Idempotente (Offline-First Sync Queue)
 * Permite jugar, cerrar legs y reportar resultados en /anotador y /torneos/[id]/diana/[numero]
 * aunque se corte el Wi-Fi del club, sincronizando con Supabase al reconectar sin duplicados.
 */

import { getAdminRequestHeaders } from './client-auth';

export const OFFLINE_SYNC_STORAGE_KEY = 'lpld_sync_queue_v1';

export type OfflineSyncKind = 'MATCH' | 'CLUB_BOARD_ACTION' | 'PROFILE' | 'TOURNAMENT_RESULT';

export interface OfflineSyncQueueItem {
  id: string;
  idempotencyKey: string;
  type: OfflineSyncKind;
  payload: any;
  createdAt: string;
  attempts: number;
  lastAttemptAt?: string;
  lastError?: string;
}

export interface OfflineSyncSnapshot {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
}

let isFlushingQueue = false;
let lastSyncedTimestamp: string | null = null;

function notifyQueueListeners() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('lpld_sync_queue_updated', {
      detail: getOfflineSyncSnapshot(),
    })
  );
}

function normalizeLegacyItem(raw: any, idx: number): OfflineSyncQueueItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const type: OfflineSyncKind = raw.type || 'MATCH';
  const payload = raw.payload ?? raw;

  let fallbackKey = raw.idempotencyKey;
  if (!fallbackKey) {
    if (type === 'MATCH') {
      const m = payload?.match || payload;
      const sig = m?.matchSignature || m?.id;
      // Si es un ítem legacy sin firma ni ID válido, ignorarlo para no bloquear
      if (!sig) return null;
      fallbackKey = `match:${sig}`;
    } else if (type === 'CLUB_BOARD_ACTION') {
      const act = payload?.boardAction?.action || 'ACT';
      const tid = payload?.tournamentId || 't';
      const bn = payload?.boardAction?.boardNumber || 0;
      const mid = payload?.boardAction?.matchId || idx;
      fallbackKey = `board:${act}:${tid}:${bn}:${mid}`;
    } else {
      fallbackKey = `${type}:${raw.id || idx}`;
    }
  }

  return {
    id: raw.id || `sync_${Date.now()}_${idx}`,
    idempotencyKey: String(fallbackKey),
    type,
    payload,
    createdAt: raw.createdAt || new Date().toISOString(),
    attempts: typeof raw.attempts === 'number' ? raw.attempts : 0,
    lastAttemptAt: raw.lastAttemptAt,
    lastError: raw.lastError,
  };
}

export function readOfflineSyncQueue(): OfflineSyncQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_SYNC_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const normalized: OfflineSyncQueueItem[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const item = normalizeLegacyItem(parsed[i], i);
      if (!item || seen.has(item.idempotencyKey)) continue;
      seen.add(item.idempotencyKey);
      normalized.push(item);
    }
    return normalized;
  } catch {
    return [];
  }
}

function writeOfflineSyncQueue(items: OfflineSyncQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(OFFLINE_SYNC_STORAGE_KEY);
    } else {
      window.localStorage.setItem(OFFLINE_SYNC_STORAGE_KEY, JSON.stringify(items.slice(-150)));
    }
  } catch (err) {
    console.warn('[OfflineSync] Error guardando cola local:', err);
  }
  notifyQueueListeners();
}

export function enqueueOfflineSyncItem(params: {
  idempotencyKey: string;
  type: OfflineSyncKind;
  payload: any;
}): OfflineSyncQueueItem | null {
  if (typeof window === 'undefined') return null;
  const current = readOfflineSyncQueue();
  const existingIdx = current.findIndex((i) => i.idempotencyKey === params.idempotencyKey);

  const entry: OfflineSyncQueueItem = {
    id:
      existingIdx >= 0
        ? current[existingIdx].id
        : `sync_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    idempotencyKey: params.idempotencyKey,
    type: params.type,
    payload: params.payload,
    createdAt: existingIdx >= 0 ? current[existingIdx].createdAt : new Date().toISOString(),
    attempts: existingIdx >= 0 ? current[existingIdx].attempts : 0,
  };

  if (existingIdx >= 0) {
    current[existingIdx] = entry;
  } else {
    current.push(entry);
  }

  writeOfflineSyncQueue(current);
  return entry;
}

export function enqueueMatchForCloudSync(match: any): void {
  if (typeof window === 'undefined' || !match || match.isVsCpu) return;
  const sig = match.matchSignature || match.id;
  if (!sig) return;
  enqueueOfflineSyncItem({
    idempotencyKey: `match:${sig}`,
    type: 'MATCH',
    payload: { match },
  });
  void flushOfflineSyncQueue();
}

export function enqueueClubBoardActionForSync(params: {
  tournamentId: string;
  boardAction: Record<string, any>;
  extraHeaders?: Record<string, string>;
}): void {
  if (typeof window === 'undefined' || !params.tournamentId || !params.boardAction) return;
  const act = String(params.boardAction.action || 'BOARD');
  const bNum = Number(params.boardAction.boardNumber || 0);
  const mId = String(params.boardAction.matchId || 'na');

  // Si se reporta el cierre final del partido, eliminar un START pendiente del mismo cruce si existía
  if (act === 'REPORT_BOARD_RESULT') {
    const startKey = `board:START_BOARD_MATCH:${params.tournamentId}:${bNum}:${mId}`;
    const filtered = readOfflineSyncQueue().filter((i) => i.idempotencyKey !== startKey);
    writeOfflineSyncQueue(filtered);
  }

  enqueueOfflineSyncItem({
    idempotencyKey: `board:${act}:${params.tournamentId}:${bNum}:${mId}`,
    type: 'CLUB_BOARD_ACTION',
    payload: params,
  });
}

export function hasPendingTournamentBoardSync(tournamentId: string): boolean {
  return readOfflineSyncQueue().some(
    (i) => i.type === 'CLUB_BOARD_ACTION' && i.payload?.tournamentId === tournamentId
  );
}

export function getOfflineSyncSnapshot(): OfflineSyncSnapshot {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
  return {
    isOnline,
    isSyncing: isFlushingQueue,
    pendingCount: readOfflineSyncQueue().length,
    lastSyncedAt: lastSyncedTimestamp,
  };
}

async function dispatchSingleQueueItem(item: OfflineSyncQueueItem): Promise<'RESOLVED' | 'RETRY'> {
  if (item.type === 'MATCH') {
    const match = item.payload?.match || item.payload;
    if (!match || match.isVsCpu) return 'RESOLVED';
    const res = await fetch('/api/jugadores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminRequestHeaders() },
      body: JSON.stringify({ action: 'RECORD_MATCH', match }),
    });
    if (res.ok || res.status === 409) return 'RESOLVED';
    if (res.status >= 400 && res.status < 500 && item.attempts >= 3) return 'RESOLVED';
    return 'RETRY';
  }

  if (item.type === 'CLUB_BOARD_ACTION') {
    const { tournamentId, boardAction, extraHeaders } = item.payload || {};
    if (!tournamentId || !boardAction) return 'RESOLVED';
    const isStationScoped =
      boardAction.action === 'START_BOARD_MATCH' || boardAction.action === 'REPORT_BOARD_RESULT';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(isStationScoped ? {} : getAdminRequestHeaders()),
      ...(extraHeaders || {}),
    };
    const res = await fetch('/api/torneos', {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ tournamentId, ...boardAction }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.tournament && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('lpld_club_board_synced', { detail: data.tournament })
        );
      }
      return 'RESOLVED';
    }
    // 409 significa que el cruce ya fue cerrado previamente (idempotencia garantizada)
    if (res.status === 409 || res.status === 404) return 'RESOLVED';
    if (res.status >= 400 && res.status < 500 && item.attempts >= 3) return 'RESOLVED';
    return 'RETRY';
  }

  // Ítems legacy informativos sin endpoint pendiente
  return 'RESOLVED';
}

export async function flushOfflineSyncQueue(): Promise<number> {
  if (typeof window === 'undefined' || isFlushingQueue) return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    notifyQueueListeners();
    return 0;
  }

  const queue = readOfflineSyncQueue();
  if (queue.length === 0) return 0;

  isFlushingQueue = true;
  notifyQueueListeners();

  let syncedCount = 0;
  const remaining: OfflineSyncQueueItem[] = [];

  try {
    for (const item of queue) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        remaining.push(item);
        continue;
      }
      try {
        const status = await dispatchSingleQueueItem(item);
        if (status === 'RESOLVED') {
          syncedCount += 1;
        } else {
          remaining.push({
            ...item,
            attempts: item.attempts + 1,
            lastAttemptAt: new Date().toISOString(),
          });
        }
      } catch (err: any) {
        remaining.push({
          ...item,
          attempts: item.attempts + 1,
          lastAttemptAt: new Date().toISOString(),
          lastError: err?.message || 'network_error',
        });
      }
    }
  } finally {
    isFlushingQueue = false;
    if (syncedCount > 0) {
      lastSyncedTimestamp = new Date().toISOString();
    }
    writeOfflineSyncQueue(remaining);
  }

  return syncedCount;
}
