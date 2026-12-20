import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Asociación y Comunidad Oficial de Dardos — Darderos Mar del Plata',
  description:
    'Organización institucional, comisión directiva y contacto oficial de la comunidad Locos por los Dardos Argentina y Darderos Mar del Plata.',
  path: '/asociacion',
  keywords: [
    'asociacion de dardos argentina',
    'darderos mar del plata',
    'clubes de dardos argentina',
  ],
});

export default function AsociacionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
