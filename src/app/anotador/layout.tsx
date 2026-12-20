import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';

export const metadata: Metadata = buildRouteMetadata({
  title: 'Anotador de Dardos Online Gratis 501 y Cricket con Webcam',
  description:
    'Marcador de dardos táctil gratuito en español para 501 Double Out, 301 y Cricket. Juega local, contra el Bot o en salas 1v1 online con webcam, celular por QR o cámara USB y planilla de dardos en vivo.',
  path: '/anotador',
  keywords: [
    'anotador de dardos online gratis',
    'marcador de dardos 501',
    'contador de dardos cricket gratis',
    'jugar dardos online con camara',
    'anotador dardos español',
    'marcador 501 double out',
  ],
});

export default function AnotadorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
