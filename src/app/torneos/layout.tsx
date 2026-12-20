import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Gestor de Torneos y Ligas de Dardos Gratis — Zonas y Llaves en Vivo',
  description:
    'Crea y administra gratis torneos y ligas de dardos presenciales u online: fase de grupos, eliminación simple, doble eliminación con Gran Final Reset, parejas, pantalla TV 32" y modo espectador con cámara.',
  path: '/torneos',
  keywords: [
    'gestor de torneos de dardos gratis',
    'organizar torneo de dardos',
    'llaves de torneos de dardos online',
    'ligas de dardos gratis',
    'cuadros doble eliminacion dardos',
  ],
});

export default function TorneosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
