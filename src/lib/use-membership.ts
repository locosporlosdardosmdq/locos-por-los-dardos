'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { MOCK_CURRENT_USER } from './constants';
import {
  DEFAULT_MEMBERSHIP_CONFIG,
  ResolvedMembershipStatus,
  getStoredMembershipConfig,
  normalizeMembershipConfig,
  resolvePlayerMembershipStatus,
  saveStoredMembershipConfig,
} from './membership';
import { getCurrentPlayerProfile, saveCurrentPlayerProfile } from './storage';
import { PlatformMembershipConfig, PlayerProfile } from './types';

let memoryConfigCache: PlatformMembershipConfig | null = null;
let inflightConfigPromise: Promise<PlatformMembershipConfig> | null = null;

async function fetchMembershipConfigOnce(force = false): Promise<PlatformMembershipConfig> {
  if (!force && memoryConfigCache) return memoryConfigCache;
  if (!force && inflightConfigPromise) return inflightConfigPromise;

  inflightConfigPromise = fetch('/api/membresia')
    .then(async (res) => {
      if (!res.ok) throw new Error('Failed to load membership config');
      const data = await res.json();
      const normalized = normalizeMembershipConfig(data?.config || DEFAULT_MEMBERSHIP_CONFIG);
      memoryConfigCache = normalized;
      saveStoredMembershipConfig(normalized);
      return normalized;
    })
    .catch(() => {
      const local = getStoredMembershipConfig();
      memoryConfigCache = local;
      return local;
    })
    .finally(() => {
      inflightConfigPromise = null;
    });

  return inflightConfigPromise;
}

export function useMembership() {
  const [profile, setProfile] = useState<PlayerProfile>(() =>
    getCurrentPlayerProfile(MOCK_CURRENT_USER)
  );
  const [config, setConfig] = useState<PlatformMembershipConfig>(() =>
    memoryConfigCache || getStoredMembershipConfig()
  );
  const [hydrated, setHydrated] = useState(false);

  const refreshAll = useCallback(async (forceCloud = false) => {
    const localProf = getCurrentPlayerProfile(MOCK_CURRENT_USER);
    setProfile(localProf);

    const nextCfg = await fetchMembershipConfigOnce(forceCloud);
    setConfig(nextCfg);

    if (forceCloud && localProf?.id && localProf.isProfileComplete !== false) {
      try {
        const res = await fetch(
          `/api/membresia?playerId=${encodeURIComponent(localProf.id)}`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.membership) {
            const updated: PlayerProfile = {
              ...localProf,
              membership: data.membership,
              ...(data.createdAt ? { createdAt: data.createdAt } : {}),
            };
            saveCurrentPlayerProfile(updated);
            setProfile(updated);
          }
        }
      } catch {}
    }
  }, []);

  useEffect(() => {
    setHydrated(true);
    refreshAll(false);

    const handleProfileChange = (e: any) => {
      if (e?.detail) {
        setProfile(e.detail);
      } else {
        setProfile(getCurrentPlayerProfile(MOCK_CURRENT_USER));
      }
    };

    const handleConfigChange = (e: any) => {
      if (e?.detail) {
        const norm = normalizeMembershipConfig(e.detail);
        memoryConfigCache = norm;
        setConfig(norm);
      } else {
        setConfig(getStoredMembershipConfig());
      }
    };

    window.addEventListener('lpld_profile_updated', handleProfileChange);
    window.addEventListener('lpld_membership_config_updated', handleConfigChange);
    return () => {
      window.removeEventListener('lpld_profile_updated', handleProfileChange);
      window.removeEventListener('lpld_membership_config_updated', handleConfigChange);
    };
  }, [refreshAll]);

  const status: ResolvedMembershipStatus = useMemo(
    () => resolvePlayerMembershipStatus(profile, config),
    [profile, config]
  );

  return {
    profile,
    config,
    status,
    hydrated,
    refreshMembership: () => refreshAll(true),
  };
}
