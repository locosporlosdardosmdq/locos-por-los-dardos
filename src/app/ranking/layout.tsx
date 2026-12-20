import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Ranking de Dardos en Vivo, Promedios AVG 501 y Récords Oficiales',
  description:
    'Consulta el ranking oficial de dardos clasificado por promedio de 3 dardos (AVG 501), tabla anual presencial y online, cierres más altos (High Checkout), 180s y mejores legs.',
  path: '/ranking',
  keywords: [
    'ranking de dardos',
    'promedio avg dardos 501',
    'tabla de posiciones dardos',
    'records 180 dardos',
    'high checkout dardos',
  ],
});

export default function RankingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
