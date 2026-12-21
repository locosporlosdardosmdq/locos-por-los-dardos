'use client';

import React, { useState } from 'react';
import { getAdminRequestHeaders } from '@/lib/client-auth';
import { SelectDropdown, CalmSelectOption } from '@/components/ui/CalmSelect';
import {
  ResolvedMembershipStatus,
  formatArsCurrency,
  formatUsdCurrency,
} from '@/lib/membership';
import {
  MembershipPaymentEntry,
  MembershipPaymentMethod,
} from '@/lib/types';
import {
  Calendar,
  CreditCard,
  Plus,
  Receipt,
  Trash2,
  X,
} from 'lucide-react';

interface SuperadminPlayerBillingPanelProps {
  player: any;
  resolved: ResolvedMembershipStatus;
  onRefresh: () => Promise<void> | void;
  onFeedback?: (msg: string) => void;
  onClose: () => void;
}

const PAYMENT_METHOD_OPTIONS: CalmSelectOption<MembershipPaymentMethod>[] = [
  { value: 'TRANSFERENCIA', label: 'Transferencia / Alias CBU' },
  { value: 'MERCADOPAGO', label: 'Mercado Pago' },
  { value: 'EFECTIVO', label: 'Efectivo en Sede' },
  { value: 'USD_INTL', label: 'USD Internacional (Stripe/PayPal)' },
  { value: 'CORTESIA', label: 'Cortesía / Beca ($0)' },
];

const CURRENCY_OPTIONS: CalmSelectOption<'ARS' | 'USD'>[] = [
  { value: 'ARS', label: 'ARS ($ Pesos)' },
  { value: 'USD', label: 'USD (Dólares)' },
];

const PERIOD_DAYS_OPTIONS: CalmSelectOption<string>[] = [
  { value: '30', label: '+30 días (1 mes)' },
  { value: '60', label: '+60 días (2 meses)' },
  { value: '90', label: '+90 días (Trimestre)' },
  { value: '180', label: '+180 días (Semestre)' },
  { value: '365', label: '+365 días (Anual)' },
];

const METHOD_BADGES: Record<MembershipPaymentMethod, string> = {
  MERCADOPAGO: 'Mercado Pago',
  TRANSFERENCIA: 'Transferencia',
  EFECTIVO: 'Efectivo Sede',
  USD_INTL: 'USD Intl.',
  CORTESIA: 'Cortesía ($0)',
};

export const SuperadminPlayerBillingPanel: React.FC<
  SuperadminPlayerBillingPanelProps
> = ({ player, resolved, onRefresh, onFeedback, onClose }) => {
  const suggestedArs =
    resolved.nextBillingArs > 0
      ? resolved.nextBillingArs
      : resolved.pricing.fullArs;
  const suggestedUsd =
    resolved.nextBillingUsd > 0
      ? resolved.nextBillingUsd
      : resolved.pricing.fullUsd;

  const [currency, setCurrency] = useState<'ARS' | 'USD'>('ARS');
  const [amountInput, setAmountInput] = useState<string>(String(suggestedArs));
  const [method, setMethod] = useState<MembershipPaymentMethod>('TRANSFERENCIA');
  const [daysInput, setDaysInput] = useState<string>('30');
  const [paidDateInput, setPaidDateInput] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [reference, setReference] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const paymentsHistory: MembershipPaymentEntry[] = Array.isArray(
    player.membership?.paymentsHistory
  )
    ? player.membership.paymentsHistory
    : [];

  const handleCurrencyChange = (nextCurr: 'ARS' | 'USD') => {
    setCurrency(nextCurr);
    if (method === 'CORTESIA') {
      setAmountInput('0');
      return;
    }
    setAmountInput(String(nextCurr === 'USD' ? suggestedUsd : suggestedArs));
  };

  const handleMethodChange = (nextMethod: MembershipPaymentMethod) => {
    setMethod(nextMethod);
    if (nextMethod === 'CORTESIA') {
      setAmountInput('0');
    } else if (nextMethod === 'USD_INTL') {
      setCurrency('USD');
      setAmountInput(String(suggestedUsd));
    } else if (Number(amountInput) === 0) {
      setAmountInput(String(currency === 'USD' ? suggestedUsd : suggestedArs));
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setErrorMsg(null);
      const res = await fetch('/api/membresia', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAdminRequestHeaders(),
        },
        body: JSON.stringify({
          action: 'RECORD_MANUAL_PAYMENT',
          playerId: player.id,
          amount: Number(amountInput) || 0,
          currency,
          method,
          daysExtended: Number(daysInput) || 30,
          paidAtIso: paidDateInput
            ? `${paidDateInput}T12:00:00.000Z`
            : new Date().toISOString(),
          reference: reference.trim() || undefined,
          notes: notes.trim() || undefined,
          convertToPaidSubscriber: resolved.isFounder && method !== 'CORTESIA',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'No se pudo registrar el cobro.');
      }
      setReference('');
      setNotes('');
      await onRefresh();
      onFeedback?.(
        `Cobro registrado para ${player.nickname || player.name} (+${daysInput} días).`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error registrando cobro.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    try {
      setDeletingId(entryId);
      setErrorMsg(null);
      const res = await fetch('/api/membresia', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAdminRequestHeaders(),
        },
        body: JSON.stringify({
          action: 'DELETE_PAYMENT_ENTRY',
          playerId: player.id,
          paymentId: entryId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'No se pudo eliminar el asiento.');
      }
      await onRefresh();
      onFeedback?.('Asiento de cobro eliminado del historial.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error eliminando asiento.');
    } finally {
      setDeletingId(null);
    }
  };

  const totalCollectedArs = paymentsHistory
    .filter((p) => p.currency === 'ARS')
    .reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  const totalCollectedUsd = paymentsHistory
    .filter((p) => p.currency === 'USD')
    .reduce((acc, p) => acc + (Number(p.amount) || 0), 0);

  return (
    <div className="bg-[#07090e] border border-slate-700/80 rounded-xl p-4 my-1.5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="p-1.5 rounded-lg bg-[#00e676]/15 border border-[#00e676]/30 text-[#00e676]">
            <CreditCard className="w-4 h-4" />
          </span>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-white">
              Ficha de Cobros y Vigencia — {player.name || player.fullName}{' '}
              <span className="text-[#00e676] font-mono">@{player.nickname}</span>
            </h4>
            <p className="text-[11px] text-slate-400">
              Alta:{' '}
              <strong className="text-slate-200">
                {player.createdAt
                  ? new Date(player.createdAt).toLocaleDateString('es-AR')
                  : 'Pre-corte Fundador'}
              </strong>{' '}
              • Promo 50% usada:{' '}
              <strong className="text-slate-200">
                {resolved.promoMonthsUsed}/{resolved.pricing.promoMonthsCount} meses
              </strong>{' '}
              • Sugerido hoy:{' '}
              <strong className="text-[#00e676]">
                {formatArsCurrency(suggestedArs)} ({formatUsdCurrency(suggestedUsd)})
              </strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {(totalCollectedArs > 0 || totalCollectedUsd > 0) && (
            <div className="text-[11px] text-slate-300 bg-[#0f1422] border border-slate-800 px-2.5 py-1 rounded-lg font-mono">
              Acumulado:{' '}
              {totalCollectedArs > 0 && (
                <span className="text-[#00e676] font-bold">
                  {formatArsCurrency(totalCollectedArs)}
                </span>
              )}
              {totalCollectedArs > 0 && totalCollectedUsd > 0 && ' + '}
              {totalCollectedUsd > 0 && (
                <span className="text-sky-300 font-bold">
                  {formatUsdCurrency(totalCollectedUsd)}
                </span>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white"
            title="Cerrar ficha de cobros"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Formulario Inline para Registrar Nuevo Cobro */}
      <form
        onSubmit={handleRecordPayment}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end bg-[#0f1422] border border-slate-800 rounded-xl p-3"
      >
        <div className="lg:col-span-3">
          <SelectDropdown
            label="Medio de cobro"
            size="sm"
            value={method}
            options={PAYMENT_METHOD_OPTIONS}
            onChange={handleMethodChange}
          />
        </div>
        <div className="lg:col-span-2">
          <SelectDropdown
            label="Moneda"
            size="sm"
            value={currency}
            options={CURRENCY_OPTIONS}
            onChange={handleCurrencyChange}
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Monto cobrado
          </label>
          <input
            type="number"
            min={0}
            step={currency === 'ARS' ? '100' : '0.5'}
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            className="w-full h-9 px-2.5 rounded-lg bg-[#07090e] border border-slate-800 text-xs font-mono text-white focus:border-[#00e676] focus:outline-none"
          />
        </div>
        <div className="lg:col-span-2">
          <SelectDropdown
            label="Extender vigencia"
            size="sm"
            value={daysInput}
            options={PERIOD_DAYS_OPTIONS}
            onChange={setDaysInput}
          />
        </div>
        <div className="lg:col-span-3">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Fecha de pago
          </label>
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={paidDateInput}
              onChange={(e) => setPaidDateInput(e.target.value)}
              className="w-full h-9 pl-8 pr-2.5 rounded-lg bg-[#07090e] border border-slate-800 text-xs font-mono text-white focus:border-[#00e676] focus:outline-none"
            />
          </div>
        </div>

        <div className="lg:col-span-4">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Comprobante / ID Operación
          </label>
          <input
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Ej: MP-88412093 o Alias CBU"
            className="w-full h-9 px-2.5 rounded-lg bg-[#07090e] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
          />
        </div>
        <div className="lg:col-span-5">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Observaciones administrativas
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej: Mes 1 promo 50% transferencia enviada por WhatsApp"
            className="w-full h-9 px-2.5 rounded-lg bg-[#07090e] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
          />
        </div>
        <div className="lg:col-span-3">
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-9 px-3 rounded-lg bg-[#00e676] hover:bg-[#00c853] disabled:opacity-50 text-[#07090e] font-black text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{submitting ? 'Acreditando...' : 'Registrar Cobro'}</span>
          </button>
        </div>
      </form>

      {/* Historial Auditable de Cobros */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Receipt className="w-3.5 h-3.5 text-[#00e676]" />
            Historial de Cobros ({paymentsHistory.length})
          </span>
        </div>

        {paymentsHistory.length === 0 ? (
          <p className="text-xs text-slate-500 py-2 px-3 rounded-lg bg-[#0f1422]/60 border border-slate-800/70">
            Sin cobros registrados aún para este jugador.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[#0f1422] text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="py-2 px-2.5">Fecha</th>
                  <th className="py-2 px-2.5">Importe</th>
                  <th className="py-2 px-2.5">Medio</th>
                  <th className="py-2 px-2.5">Vigencia Otorgada</th>
                  <th className="py-2 px-2.5">Comprobante / Nota</th>
                  <th className="py-2 px-2.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 bg-[#0b0f19]">
                {paymentsHistory.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 px-2.5 font-mono text-slate-300 whitespace-nowrap">
                      {new Date(item.paidAt).toLocaleDateString('es-AR')}
                    </td>
                    <td className="py-2 px-2.5 font-mono font-bold text-[#00e676] whitespace-nowrap">
                      {item.currency === 'USD'
                        ? formatUsdCurrency(item.amount)
                        : formatArsCurrency(item.amount)}
                    </td>
                    <td className="py-2 px-2.5 text-slate-200 whitespace-nowrap">
                      {METHOD_BADGES[item.method] || item.method}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-300 whitespace-nowrap">
                      {item.daysExtended > 0 ? `+${item.daysExtended}d` : '—'}{' '}
                      {item.newExpiresAt && item.newExpiresAt !== 'PERPETUA' && (
                        <span className="text-slate-400">
                          → {new Date(item.newExpiresAt).toLocaleDateString('es-AR')}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2.5 text-slate-400 max-w-[260px] truncate">
                      {item.reference && (
                        <span className="font-mono text-slate-300 mr-1.5">
                          [{item.reference}]
                        </span>
                      )}
                      {item.notes || '—'}
                    </td>
                    <td className="py-2 px-2.5 text-right">
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDeleteEntry(item.id)}
                        className="p-1 rounded hover:bg-rose-950/60 text-slate-500 hover:text-rose-400 transition-colors"
                        title="Eliminar asiento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
