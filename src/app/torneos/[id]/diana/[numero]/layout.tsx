import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Anotador Oficial de Diana en Club',
  description:
    'Terminal táctil vinculada por QR fijo a una diana física del torneo presencial.',
  path: '/torneos',
  noIndex: true,
});

export default function ClubBoardStationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
