import React from 'react';
import { RegionalAssociationPortalClient } from '@/components/asociacion/RegionalAssociationPortalClient';

interface RegionalAssociationPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function RegionalAssociationPage({
  params,
}: RegionalAssociationPageProps) {
  const resolved = await params;
  return <RegionalAssociationPortalClient slug={decodeURIComponent(resolved.slug)} />;
}
