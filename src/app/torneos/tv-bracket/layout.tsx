import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Pantalla TV 32" de Llaves en Vivo',
  description: 'Vista de cuadro completo sin scroll optimizada para televisores de club.',
  path: '/torneos/tv-bracket',
  noIndex: true,
});

export default function TvBracketLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
