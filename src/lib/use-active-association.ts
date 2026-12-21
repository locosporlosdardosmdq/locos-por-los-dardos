'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { MOCK_CURRENT_USER } from './constants';
import { getCurrentPlayerProfile } from './storage';
import { PlayerProfile, RegionalAssociation } from './types';
import {
  FOUNDER_DEFAULT_ASSOCIATION,
  getCachedApprovedAssociations,
  isExternalApprovedAssociation,
  resolvePlayerActiveAssociation,
  resolvePlayerManagedAssociation,
  saveCachedApprovedAssociations,
} from './associations';

export function useActiveAssociation() {
  const [user, setUser] = useState<PlayerProfile>(() =>
    getCurrentPlayerProfile(MOCK_CURRENT_USER)
  );
  const [associations, setAssociations] = useState<RegionalAssociation[]>(() =>
    getCachedApprovedAssociations()
  );

  const refreshAssociations = useCallback(async () => {
    try {
      const res = await fetch('/api/asociaciones');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.associations)) {
          setAssociations(data.associations);
          saveCachedApprovedAssociations(data.associations);
        }
      }
    } catch {
      // Usa caché local offline
    }
  }, []);

  useEffect(() => {
    setUser(getCurrentPlayerProfile(MOCK_CURRENT_USER));
    refreshAssociations();

    const onProfile = (e: any) => {
      setUser(e?.detail || getCurrentPlayerProfile(MOCK_CURRENT_USER));
    };
    const onAssoc = (e: any) => {
      if (Array.isArray(e?.detail)) setAssociations(e.detail);
    };

    window.addEventListener('lpld_profile_updated', onProfile);
    window.addEventListener('lpld_associations_updated', onAssoc);
    return () => {
      window.removeEventListener('lpld_profile_updated', onProfile);
      window.removeEventListener('lpld_associations_updated', onAssoc);
    };
  }, [refreshAssociations]);

  const activeAssociation = useMemo(
    () => resolvePlayerActiveAssociation(user, associations),
    [user, associations]
  );

  const managedAssociation = useMemo(
    () => resolvePlayerManagedAssociation(user, associations),
    [user, associations]
  );

  const isExternalMember = useMemo(
    () => isExternalApprovedAssociation(activeAssociation),
    [activeAssociation]
  );

  return {
    user,
    associations,
    activeAssociation,
    managedAssociation,
    isExternalMember,
    refreshAssociations,
  };
}
