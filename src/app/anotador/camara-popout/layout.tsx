import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Visor TV y Segunda Pantalla de Partida',
  description: 'Segunda pantalla de video y marcador para partidas de dardos en vivo.',
  path: '/anotador/camara-popout',
  noIndex: true,
});

export default function CamaraPopoutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
