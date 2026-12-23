'use client';

import React, { useState } from 'react';
import { AssociationBankAccount } from '@/lib/types';
import { Check, Copy, MessageCircle } from 'lucide-react';

interface TournamentPaymentTransferBoxProps {
  tournamentTitle: string;
  entryFeeArs: number;
  participantsSummary: string;
  participantsCount: number;
  bankAccount: AssociationBankAccount;
}

export function TournamentPaymentTransferBox({
  tournamentTitle,
  entryFeeArs,
  participantsSummary,
  participantsCount,
  bankAccount,
}: TournamentPaymentTransferBoxProps) {
  const [copiedField, setCopiedField] = useState<'ALIAS' | 'CBU' | null>(null);

  const copyField = (text: string, key: 'ALIAS' | 'CBU') => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const count = Math.max(1, participantsCount);
  const totalFee = entryFeeArs * count;

  const whatsappUrl = `https://wa.me/${bankAccount.adminWhatsAppPhone}?text=${encodeURIComponent(
    `Hola ${bankAccount.adminWhatsAppName}, envío comprobante de inscripción al torneo "${tournamentTitle}".\n• Participante(s): ${participantsSummary}\n• Monto: $${totalFee.toLocaleString('es-AR')} ARS`
  )}`;

  return (
    <section className="p-4 sm:p-6 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Datos para transferencia de inscripción
        </h2>
        <div className="text-right">
          <span className="text-sm font-bold text-white">
            ${totalFee.toLocaleString('es-AR')} ARS
          </span>
          {count > 1 && (
            <span className="block text-[11px] text-slate-400">
              {count} × ${entryFeeArs.toLocaleString('es-AR')} ARS
            </span>
          )}
        </div>
      </div>

      <div className="rounded-lg bg-[#0f1422] border border-slate-800 divide-y divide-slate-800/80 text-xs">
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-slate-400">Alias</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-slate-100">{bankAccount.alias}</span>
            <button
              type="button"
              onClick={() => copyField(bankAccount.alias, 'ALIAS')}
              className="text-slate-400 hover:text-white"
              aria-label="Copiar Alias"
            >
              {copiedField === 'ALIAS' ? (
                <Check className="w-3.5 h-3.5 text-[#00e676]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-slate-400">CBU / CVU</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-slate-100">{bankAccount.cbuCvu}</span>
            <button
              type="button"
              onClick={() => copyField(bankAccount.cbuCvu, 'CBU')}
              className="text-slate-400 hover:text-white"
              aria-label="Copiar CBU o CVU"
            >
              {copiedField === 'CBU' ? (
                <Check className="w-3.5 h-3.5 text-[#00e676]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-slate-400">Titular</span>
          <span className="text-slate-200">{bankAccount.holderName}</span>
        </div>
      </div>

      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 text-xs text-slate-300 hover:text-white underline underline-offset-4"
      >
        <MessageCircle className="w-3.5 h-3.5 text-[#00e676]" />
        <span>Enviar comprobante por WhatsApp a {bankAccount.adminWhatsAppName}</span>
      </a>
    </section>
  );
}
