'use client';

import React from 'react';
import { TournamentSettingsForm } from '@/components/torneos/TournamentSettingsForm';
import { useMembership } from '@/lib/use-membership';
import { SoftPaywallNoticeCard } from '@/components/membresia/SoftPaywallNoticeCard';

export default function NuevoTorneoPage() {
  const { status, hydrated } = useMembership();

  if (hydrated && !status.hasFeatureAccess) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <SoftPaywallNoticeCard featureLabel="Creación y Gestión Online de Torneos y Ligas" />
      </div>
    );
  }

  return <TournamentSettingsForm mode="create" />;
}
