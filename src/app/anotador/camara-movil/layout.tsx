import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Cámara Móvil de Diana por QR',
  description: 'Transmisor WebRTC de cámara trasera de teléfono móvil para partidas de dardos online.',
  path: '/anotador/camara-movil',
  noIndex: true,
});

export default function CamaraMovilLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
