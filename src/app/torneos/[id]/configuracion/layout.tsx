import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Configuración del Torneo',
  description: 'Panel administrativo de configuración del torneo de dardos.',
  path: '/torneos',
  noIndex: true,
});

export default function TorneoConfiguracionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
