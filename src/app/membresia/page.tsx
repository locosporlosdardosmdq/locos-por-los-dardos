import React, { Suspense } from 'react';
import { buildRouteMetadata } from '@/lib/site-config';
import { MembershipPageClient } from '@/components/membresia/MembershipPageClient';

export const metadata = buildRouteMetadata({
  title: 'Membresía Oficial, Beneficio Fundadores y Prueba Gratis 14 Días',
  description:
    'Conoce la Licencia Oficial de Locos por los Dardos: membresía vitalicia 100% gratuita para jugadores fundadores, 14 días de prueba sin cargo + 2 meses al 50% OFF para nuevos registros, y acceso siempre libre en dianas de torneos presenciales.',
  path: '/membresia',
  keywords: [
    'membresia locos por los dardos',
    'suscripcion anotador de dardos online',
    'dardos online con webcam gratis prueba',
    'darderos mar del plata fundadores',
  ],
});

export default function MembresiaPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto px-4 py-10 text-xs text-slate-400">
          Cargando información de membresía...
        </div>
      }
    >
      <MembershipPageClient />
    </Suspense>
  );
}
