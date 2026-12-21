'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { UltimateDartsCardData } from '@/components/jugadores/UltimateDartsCard';
import { PlayerDetailModal } from '@/components/jugadores/PlayerDetailModal';
import { mapPlayerToCard } from '@/components/jugadores/PlayerDirectory';
import { CANONICAL_PLAYERS } from '@/lib/players-data';
import { getCurrentPlayerProfile } from '@/lib/storage';

export default function JugadorFichaPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id ? decodeURIComponent(params.id) : '';

  const [player, setPlayer] = useState<UltimateDartsCardData | null>(null);
  const [cohortPlayers, setCohortPlayers] = useState<UltimateDartsCardData[]>(CANONICAL_PLAYERS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    const findMatch = (list: UltimateDartsCardData[]) =>
      list.find(
        (p) =>
          p.id === id ||
          p.nickname.toLowerCase() === id.toLowerCase()
      ) || null;

    // Búsqueda rápida inicial en canónicos y perfil local
    const localProfile = getCurrentPlayerProfile(null);
    const seedList = [...CANONICAL_PLAYERS];
    if (localProfile) seedList.push(mapPlayerToCard(localProfile));
    setCohortPlayers(seedList);
    const seedMatch = findMatch(seedList);
    if (seedMatch) {
      setPlayer(seedMatch);
      setLoading(false);
    }

    // Hidratación desde la nube
    fetch('/api/jugadores')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.players && Array.isArray(data.players)) {
          const mapped: UltimateDartsCardData[] = data.players.map(mapPlayerToCard);
          setCohortPlayers(mapped);
          const cloudMatch = findMatch(mapped);
          if (cloudMatch) setPlayer(cloudMatch);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading && !player) {
    return (
      <div className="max-w-4xl mx-auto p-8 text-center text-sm text-slate-400">
        Cargando ficha deportiva...
      </div>
    );
  }

  if (!player) {
    return (
      <div className="max-w-xl mx-auto p-8 text-center space-y-4">
        <p className="text-sm text-slate-300">No se encontró la ficha del jugador.</p>
        <button
          type="button"
          onClick={() => router.push('/jugadores')}
          className="px-4 py-2 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-slate-200 hover:bg-slate-800"
        >
          Volver al directorio
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-4">
      <PlayerDetailModal
        player={player}
        cohortPlayers={cohortPlayers}
        isOpen={true}
        mode="page"
        onClose={() => router.push('/jugadores')}
      />
    </div>
  );
}
