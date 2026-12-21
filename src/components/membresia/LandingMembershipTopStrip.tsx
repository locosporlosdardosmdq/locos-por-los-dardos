'use client';

import React from 'react';
import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { useMembership } from '@/lib/use-membership';
import { formatArsCurrency } from '@/lib/membership';
import { ArrowRight, Award, ShieldCheck, Sparkles } from 'lucide-react';

export const LandingMembershipTopStrip: React.FC = () => {
  const { t } = useI18n();
  const { status, hydrated } = useMembership();

  const renderMessage = () => {
    if (!hydrated || !status.isRegistered) {
      return (
        <span className="truncate">
          {t('membership.stripVisitor')} ({formatArsCurrency(status.pricing.promoArs)} / USD{' '}
          {status.pricing.promoUsd.toFixed(2)})
        </span>
      );
    }

    if (status.isFounder) {
      return <span className="truncate">{t('membership.stripFounder')}</span>;
    }

    if (status.effectiveTier === 'TRIAL_14D') {
      return (
        <span className="truncate">
          {t('membership.stripTrial')}
          {status.daysRemaining !== null ? ` (${status.daysRemaining}d)` : ''}
        </span>
      );
    }

    if (status.isLicenseActive) {
      return (
        <span className="truncate">
          Licencia Oficial Activa
          {status.daysRemaining !== null ? ` • ${status.daysRemaining} días vigentes` : ''}
        </span>
      );
    }

    return <span className="truncate text-amber-300">{t('membership.stripExpired')}</span>;
  };

  return (
    <div className="w-full bg-[#0a0f1c] border-b border-slate-800/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] sm:text-xs text-slate-300">
        <div className="flex items-center gap-2 min-w-0">
          {hydrated && status.isFounder ? (
            <Award className="w-3.5 h-3.5 text-[#00e676] flex-shrink-0" />
          ) : hydrated && status.isLicenseActive ? (
            <ShieldCheck className="w-3.5 h-3.5 text-[#00e676] flex-shrink-0" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-[#00e676] flex-shrink-0" />
          )}
          {renderMessage()}
        </div>

        <div className="flex items-center gap-3 flex-shrink-0 ml-auto">
          {(!hydrated || !status.isRegistered) && (
            <Link
              href="/perfil"
              className="font-bold text-[#00e676] hover:text-emerald-300 transition-colors whitespace-nowrap"
            >
              {t('membership.stripRegisterCta')}
            </Link>
          )}
          <Link
            href="/membresia"
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold transition-colors whitespace-nowrap"
          >
            <span>{t('membership.stripDetailsCta')}</span>
            <ArrowRight className="w-3 h-3 text-[#00e676]" />
          </Link>
        </div>
      </div>
    </div>
  );
};
