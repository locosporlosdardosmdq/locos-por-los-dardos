'use client';

import React, { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { TournamentManager } from '@/components/torneos/TournamentManager';

function TorneoDetalleContent() {
  const params = useParams<{ id: string }>();
  const id = params?.id ? decodeURIComponent(params.id) : undefined;

  return (
    <div className="w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 py-2 sm:py-4">
      <TournamentManager initialTournamentId={id} />
    </div>
  );
}

export default function TorneoDetallePage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-slate-400 text-sm">
          Cargando torneo oficial...
        </div>
      }
    >
      <TorneoDetalleContent />
    </Suspense>
  );
}
