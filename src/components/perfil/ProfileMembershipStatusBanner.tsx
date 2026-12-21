'use client';

import React from 'react';
import Link from 'next/link';
import { formatArsCurrency } from '@/lib/membership';
import { useMembership } from '@/lib/use-membership';
import { ArrowRight, Award, CreditCard, ShieldCheck, Sparkles } from 'lucide-react';

export const ProfileMembershipStatusBanner: React.FC = () => {
  const { status, hydrated } = useMembership();
  if (!hydrated) return null;

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2.5 min-w-0">
        {status.isFounder ? (
          <Award className="w-4 h-4 text-[#00e676] flex-shrink-0" />
        ) : status.isLicenseActive ? (
          <ShieldCheck className="w-4 h-4 text-[#00e676] flex-shrink-0" />
        ) : (
          <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0" />
        )}

        <div className="min-w-0">
          {!status.isRegistered ? (
            <span className="text-slate-300">
              Completa y guarda tu perfil para activar tus <strong>{status.pricing.trialDays} días de prueba gratuita</strong> sin tarjeta.
            </span>
          ) : status.isFounder ? (
            <span className="text-white font-semibold">
              Membresía Fundador Vitalicia activa (<span className="text-[#00e676]">FOUNDER_LIFETIME • $0 perpetuo</span>)
            </span>
          ) : status.effectiveTier === 'TRIAL_14D' ? (
            <span className="text-slate-200">
              Prueba gratuita activa ({status.daysRemaining} días restantes) • Tienes{' '}
              <strong>{status.promoMonthsRemaining} meses al 50% OFF</strong> disponibles ({formatArsCurrency(status.pricing.promoArs)}/mes).
            </span>
          ) : status.isLicenseActive ? (
            <span className="text-slate-200">
              Licencia Oficial Activa ({status.daysRemaining} días vigentes) • Carta, insignias e historial cloud sincronizados.
            </span>
          ) : (
            <span className="text-amber-200">
              Tu prueba gratuita finalizó. Renueva con <strong>50% OFF ({formatArsCurrency(status.nextBillingArs)})</strong> para sincronizar tu carta e historial en la nube.
            </span>
          )}
        </div>
      </div>

      <Link
        href="/membresia"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#07090e] hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold whitespace-nowrap self-start sm:self-auto transition-colors"
      >
        <CreditCard className="w-3.5 h-3.5 text-[#00e676]" />
        <span>{status.isLicenseActive || status.isFounder ? 'Ver mi membresía' : 'Activar promo 50% OFF'}</span>
        <ArrowRight className="w-3 h-3 text-[#00e676]" />
      </Link>
    </div>
  );
};
