'use client';

import React from 'react';
import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { formatArsCurrency, formatUsdCurrency } from '@/lib/membership';
import { useMembership } from '@/lib/use-membership';
import { ArrowRight, CreditCard, Lock, ShieldCheck, Sparkles } from 'lucide-react';

interface SoftPaywallNoticeCardProps {
  featureLabel: string;
  compact?: boolean;
  onDismiss?: () => void;
}

export const SoftPaywallNoticeCard: React.FC<SoftPaywallNoticeCardProps> = ({
  featureLabel,
  compact = false,
  onDismiss,
}) => {
  const { t } = useI18n();
  const { status } = useMembership();
  const isUnregistered = !status.isRegistered;

  return (
    <div
      className={`bg-[#0f1422] border border-slate-800 rounded-2xl ${
        compact ? 'p-4 space-y-3' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-[#07090e] border border-slate-800 text-[#00e676] flex-shrink-0">
            {isUnregistered ? (
              <Sparkles className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
          </div>
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#00e676] block">
              {featureLabel}
            </span>
            <h3 className="text-sm sm:text-base font-black text-white">
              {isUnregistered
                ? t('membership.gateUnregisteredTitle')
                : t('membership.gateExpiredTitle')}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
              {isUnregistered
                ? t('membership.gateUnregisteredDesc')
                : `${t('membership.gateExpiredDesc')} (${formatArsCurrency(
                    status.nextBillingArs
                  )} / ${formatUsdCurrency(status.nextBillingUsd)}).`}
            </p>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded-lg bg-[#07090e] border border-slate-800"
          >
            Cerrar
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
        <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#00e676] flex-shrink-0" />
          <span>Dianas QR de torneos de club y marcador local presencial siempre abiertos.</span>
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {isUnregistered && (
            <Link
              href="/perfil"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00e676] hover:bg-emerald-400 text-[#07090e] font-black text-xs transition-colors"
            >
              <span>{t('membership.gateActivateTrial')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
          <Link
            href="/membresia"
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs transition-colors ${
              isUnregistered
                ? 'bg-[#07090e] hover:bg-slate-800 border border-slate-700 text-slate-200'
                : 'bg-[#00e676] hover:bg-emerald-400 text-[#07090e] font-black'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>{t('membership.gateViewPlans')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
