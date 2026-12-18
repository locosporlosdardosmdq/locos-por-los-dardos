'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Tournament } from '@/lib/types';
import { MOCK_TOURNAMENTS } from '@/lib/constants';
import {
  getStoredTournaments,
  fetchTournamentsFromCloud,
  saveStoredTournaments,
} from '@/lib/storage';
import { TournamentSettingsForm } from '@/components/torneos/TournamentSettingsForm';

export default function ConfigurarTorneoPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id ? decodeURIComponent(params.id) : '';

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    const local = getStoredTournaments(MOCK_TOURNAMENTS);
    const matchLocal = local.find((t: Tournament) => t.id === id || t.slug === id);
    if (matchLocal) {
      setTournament(matchLocal);
      setLoading(false);
    }

    fetchTournamentsFromCloud()
      .then((cloud) => {
        if (cloud && cloud.length > 0) {
          saveStoredTournaments(cloud);
          const matchCloud = cloud.find((t: Tournament) => t.id === id || t.slug === id);
          if (matchCloud) {
            setTournament(matchCloud);
          }
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading && !tournament) {
    return (
      <div className="max-w-4xl mx-auto p-8 text-center text-sm text-slate-400">
        Cargando configuración del torneo...
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="max-w-xl mx-auto p-8 text-center space-y-4">
        <p className="text-sm text-slate-300">No se encontró el torneo solicitado.</p>
        <button
          type="button"
          onClick={() => router.push('/torneos')}
          className="px-4 py-2 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-slate-200 hover:bg-slate-800"
        >
          Volver a torneos
        </button>
      </div>
    );
  }

  return <TournamentSettingsForm mode="edit" initialTournament={tournament} />;
}
