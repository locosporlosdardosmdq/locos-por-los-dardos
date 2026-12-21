'use client';

import React, { useEffect, useState } from 'react';
import {
  OfflineSyncSnapshot,
  flushOfflineSyncQueue,
  getOfflineSyncSnapshot,
} from '@/lib/offline-sync';
import { useI18n } from '@/lib/i18n';
import { CheckCircle2, RefreshCw, WifiOff } from 'lucide-react';

interface OfflineSyncStatusBadgeProps {
  compact?: boolean;
}

export const OfflineSyncStatusBadge: React.FC<OfflineSyncStatusBadgeProps> = ({
  compact = false,
}) => {
  const { t } = useI18n();
  const [snapshot, setSnapshot] = useState<OfflineSyncSnapshot>({
    isOnline: true,
    isSyncing: false,
    pendingCount: 0,
    lastSyncedAt: null,
  });
  const [recentlySynced, setRecentlySynced] = useState(false);

  useEffect(() => {
    const refresh = () => {
      const next = getOfflineSyncSnapshot();
      setSnapshot((prev) => {
        if (prev.pendingCount > 0 && next.pendingCount === 0 && next.isOnline) {
          setRecentlySynced(true);
        }
        return next;
      });
    };

    refresh();
    void flushOfflineSyncQueue();

    const handleOnline = () => {
      refresh();
      void flushOfflineSyncQueue();
    };
    const handleOffline = () => refresh();
    const handleVisibility = () => {
      if (!document.hidden) {
        refresh();
        void flushOfflineSyncQueue();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('lpld_sync_queue_updated', refresh);
    document.addEventListener('visibilitychange', handleVisibility);

    const retryTimer = window.setInterval(() => {
      if (document.hidden) return;
      const cur = getOfflineSyncSnapshot();
      if (cur.isOnline && cur.pendingCount > 0 && !cur.isSyncing) {
        void flushOfflineSyncQueue();
      }
    }, 12000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('lpld_sync_queue_updated', refresh);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(retryTimer);
    };
  }, []);

  useEffect(() => {
    if (!recentlySynced) return;
    const tId = window.setTimeout(() => setRecentlySynced(false), 3500);
    return () => window.clearTimeout(tId);
  }, [recentlySynced]);

  if (snapshot.isOnline && snapshot.pendingCount === 0 && !snapshot.isSyncing && !recentlySynced) {
    return null;
  }

  return (
    <div
      role="status"
      className={`flex items-center justify-between gap-2.5 ${
        compact
          ? 'px-2.5 py-1 rounded-lg text-[11px]'
          : 'px-3.5 py-2 border-b text-xs'
      } bg-[#0f1422] border-slate-800 text-slate-200`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {!snapshot.isOnline ? (
          <WifiOff className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
        ) : snapshot.isSyncing ? (
          <RefreshCw className="w-3.5 h-3.5 text-[#38bdf8] animate-spin flex-shrink-0" />
        ) : recentlySynced && snapshot.pendingCount === 0 ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-[#00e676] flex-shrink-0" />
        ) : (
          <RefreshCw className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
        )}

        <span className="truncate font-medium">
          {!snapshot.isOnline
            ? `${t('sync.offlineMode')}${
                snapshot.pendingCount > 0 ? ` (${snapshot.pendingCount})` : ''
              }`
            : snapshot.isSyncing
            ? t('sync.syncing')
            : snapshot.pendingCount > 0
            ? `${snapshot.pendingCount} ${t('sync.pendingCount')}`
            : t('sync.synced')}
        </span>
      </div>

      {snapshot.isOnline && snapshot.pendingCount > 0 && !snapshot.isSyncing && (
        <button
          type="button"
          onClick={() => void flushOfflineSyncQueue()}
          className="px-2.5 py-1 rounded-md bg-[#07090e] hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-[#00e676] flex-shrink-0"
        >
          {t('sync.retryNow')}
        </button>
      )}
    </div>
  );
};
