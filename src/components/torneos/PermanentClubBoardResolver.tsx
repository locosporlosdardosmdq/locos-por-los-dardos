'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Tournament } from '@/lib/types';
import { getClubBoardStates } from '@/lib/club-boards';
import { getStoredTournaments, saveStoredTournaments } from '@/lib/storage';
import { ClubBoardStationView } from './ClubBoardStationView';
import { RefreshCw, Target, Trophy } from 'lucide-react';

interface PermanentClubBoardResolverProps {
  boardNumber: number;
  associationSlug?: string;
}

export const PermanentClubBoardResolver: React.FC<
  PermanentClubBoardResolverProps
> = ({ boardNumber, associationSlug }) => {
  const normalizedSlug = (associationSlug || 'darderos-mdq').trim().toLowerCase();
  const isDefaultAssociation = normalizedSlug === 'darderos-mdq';

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(
    null
  );
  const [loading, setLoading] = useState(true);

  const loadActiveTournaments = useCallback(async () => {
    try {
      const res = await fetch('/api/torneos');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.tournaments)) {
          setTournaments(data.tournaments);
          saveStoredTournaments(data.tournaments);
          setLoading(false);
          return;
        }
      }
    } catch {
      // Fallback offline local
    }
    setTournaments(getStoredTournaments());
    setLoading(false);
  }, []);

  useEffect(() => {
    loadActiveTournaments();
  }, [loadActiveTournaments]);

  // Polling liviano respetando document.hidden mientras espera que Mesa de Control habilite un torneo
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!selectedTournamentId) {
        loadActiveTournaments();
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [selectedTournamentId, loadActiveTournaments]);

  const candidateTournaments = useMemo(() => {
    return tournaments.filter((t) => {
      if (t.type === 'ONLINE') return false;
      if (t.status === 'COMPLETED' || t.status === 'CANCELLED') return false;
      const count = Number(t.boardsCount || 0);
      if (count < boardNumber) return false;
      const tSlug = (t.associationSlug || t.associationId || 'darderos-mdq')
        .trim()
        .toLowerCase();
      if (isDefaultAssociation) {
        return !t.associationSlug || tSlug === 'darderos-mdq';
      }
      return tSlug === normalizedSlug;
    });
  }, [tournaments, boardNumber, isDefaultAssociation, normalizedSlug]);

  const autoResolvedTournament = useMemo(() => {
    if (selectedTournamentId) {
      const manual = candidateTournaments.find((t) => t.id === selectedTournamentId);
      if (manual) return manual;
    }
    // 1. Prioridad máxima: Torneo o fecha de liga que YA asignó un partido a esta Diana N
    const withMatchOnThisBoard = candidateTournaments.find((t) => {
      const st = getClubBoardStates(t).find((b) => b.boardNumber === boardNumber);
      return Boolean(st?.assignedMatch);
    });
    if (withMatchOnThisBoard) return withMatchOnThisBoard;

    // 2. Torneo actualmente EN JUEGO con esta diana habilitada
    const inProgress = candidateTournaments.filter((t) => t.status === 'IN_PROGRESS');
    if (inProgress.length === 1) return inProgress[0];

    // 3. Único torneo con inscripción abierta y dianas habilitadas
    if (candidateTournaments.length === 1) return candidateTournaments[0];

    return null;
  }, [candidateTournaments, boardNumber, selectedTournamentId]);

  if (autoResolvedTournament) {
    return (
      <ClubBoardStationView
        tournamentId={autoResolvedTournament.id}
        boardNumber={boardNumber}
      />
    );
  }

  return (
    <div className="min-h-[82vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#0b0f19] border border-slate-800 rounded-2xl p-6 text-center space-y-5">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#00e676]/15 border border-[#00e676]/30 text-[#00e676] text-xs font-black uppercase tracking-wider">
          <Target className="w-4 h-4" />
          <span>Estación Fija • Diana {boardNumber}</span>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400">
            Conectando con Mesa de Control del club...
          </p>
        ) : candidateTournaments.length > 1 ? (
          <div className="space-y-3 text-left">
            <h1 className="text-base font-bold text-white text-center">
              Selecciona el torneo activo en sala
            </h1>
            <p className="text-xs text-slate-400 text-center">
              Hay {candidateTournaments.length} eventos con Diana {boardNumber}{' '}
              habilitada. En cuanto Mesa de Control asigne un partido a esta pista,
              entrará automáticamente.
            </p>
            <div className="space-y-2 pt-1">
              {candidateTournaments.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTournamentId(t.id)}
                  className="w-full p-3 rounded-xl bg-[#0f1422] hover:bg-slate-800 border border-slate-800 text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <div>
                    <span className="text-xs font-bold text-white block">
                      {t.title}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {t.venueName} • {t.boardsCount} dianas
                    </span>
                  </div>
                  <Trophy className="w-4 h-4 text-[#00e676] flex-shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <h1 className="text-lg font-bold text-white">
              Diana {boardNumber} lista en espera
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              No hay ningún torneo o fecha de liga con partido asignado a la{' '}
              <strong className="text-white">Diana {boardNumber}</strong> en este
              momento. Cuando el director active las dianas del torneo, esta pantalla
              cargará el cruce automáticamente.
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => loadActiveTournaments()}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#00e676]" />
            <span>Actualizar estado</span>
          </button>
          <Link
            href="/anotador"
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-[#07090e] text-xs font-black flex items-center justify-center gap-1.5"
          >
            <Target className="w-3.5 h-3.5" />
            <span>Usar en Modo Libre (501/Cricket)</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
