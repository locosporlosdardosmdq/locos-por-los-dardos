'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getCountryFlag } from '@/lib/constants';
import { useActiveAssociation } from '@/lib/use-active-association';
import { getStoredTournaments } from '@/lib/storage';
import { Tournament } from '@/lib/types';
import { ArrowRight, Building2, Trophy } from 'lucide-react';

export const RegionalAssociationHomeSpotlight: React.FC = () => {
  const { activeAssociation, isExternalMember } = useActiveAssociation();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);

  useEffect(() => {
    if (!isExternalMember) return;
    fetch('/api/torneos')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.tournaments)) {
          setTournaments(data.tournaments);
        } else {
          setTournaments(getStoredTournaments());
        }
      })
      .catch(() => setTournaments(getStoredTournaments()));
  }, [isExternalMember]);

  const activeLocalTournaments = useMemo(() => {
    if (!isExternalMember) return [];
    return tournaments
      .filter(
        (t) =>
          (t.associationSlug === activeAssociation.slug ||
            t.associationId === activeAssociation.id) &&
          t.status !== 'COMPLETED' &&
          t.status !== 'CANCELLED'
      )
      .slice(0, 3);
  }, [tournaments, isExternalMember, activeAssociation]);

  // Intacto 100% para todo visitante sin sesión y para todo jugador de Mar del Plata / Argentina
  if (!isExternalMember) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
      <div className="bg-[#0f1422] border border-emerald-500/30 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeAssociation.logoUrl || '/logos/logo-mdq.png'}
              alt={activeAssociation.name}
              className="w-11 h-11 rounded-xl bg-[#07090e] border border-slate-800 object-contain p-1.5"
            />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#00e676]">
                {getCountryFlag(activeAssociation.countryCode)} Tu Asociación Regional Activa
              </span>
              <h2 className="text-base sm:text-lg font-black text-white">
                {activeAssociation.name} •{' '}
                <span className="text-slate-300 font-semibold">
                  {activeAssociation.venueName}
                </span>
              </h2>
            </div>
          </div>

          <Link
            href={`/a/${activeAssociation.slug}`}
            className="px-4 py-2 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-[#07090e] text-xs font-black inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Ir a mi Sede Regional</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {activeLocalTournaments.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 border-t border-slate-800">
            {activeLocalTournaments.map((t) => (
              <Link
                key={t.id}
                href={`/torneos/${t.id}`}
                className="p-3 rounded-xl bg-[#07090e] hover:bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-bold text-white block truncate">
                    {t.title}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {t.venueName} • {new Date(t.startDate).toLocaleDateString('es-AR')}
                  </span>
                </div>
                <Trophy className="w-4 h-4 text-[#00e676] flex-shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
