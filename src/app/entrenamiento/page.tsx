import React from 'react';
import type { Metadata } from 'next';
import { buildRouteMetadata } from '@/lib/site-config';
import { TrainingCenter } from '@/components/entrenamiento/TrainingCenter';

export const metadata: Metadata = buildRouteMetadata({
  title: "Entrenamiento de Dardos Online Gratis — Bob's 27, Checkout 121 y Vuelta al Reloj",
  description:
    "Centro gratuito de entrenamiento diario de dardos en español: practica dobles con Bob's 27, cierres bajo presión con Checkout 121 y Vuelta al Reloj (1..20 + Bull) con racha diaria y estadísticas aisladas.",
  path: '/entrenamiento',
  keywords: [
    'entrenamiento de dardos gratis',
    'bobs 27 dardos online',
    'checkout 121 dardos',
    'vuelta al reloj dardos around the clock',
    'practicar dobles dardos',
  ],
});

export default function EntrenamientoPage() {
  return <TrainingCenter />;
}
