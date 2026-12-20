import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Crear Nuevo Torneo o Liga de Dardos',
  description: 'Configura un nuevo torneo o liga de dardos presencial u online con zonas y llaves automáticas.',
  path: '/torneos/nuevo',
  noIndex: true,
});

export default function NuevoTorneoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
