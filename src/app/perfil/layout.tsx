import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Perfil Deportivo de Dardos, Estadísticas AVG y Configuración de Cámara',
  description:
    'Gestiona tu perfil oficial de jugador de dardos, recorta tu foto con IA en navegador, consulta tus estadísticas separadas por ámbito y configura tu cámara USB o webcam online.',
  path: '/perfil',
});

export default function PerfilLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
