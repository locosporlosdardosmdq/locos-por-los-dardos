import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Panel Superadmin',
  description: 'Administración interna de la plataforma.',
  path: '/superadmin',
  noIndex: true,
});

export default function SuperadminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
