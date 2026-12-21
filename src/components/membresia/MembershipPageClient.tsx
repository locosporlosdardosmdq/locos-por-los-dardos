'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { SelectDropdown, CalmSelectOption } from '@/components/ui/CalmSelect';
import { formatArsCurrency, formatUsdCurrency } from '@/lib/membership';
import { useMembership } from '@/lib/use-membership';
import { MembershipTransparencySection } from './MembershipTransparencySection';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  CreditCard,
  Globe,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

type CurrencyView = 'DUAL' | 'ARS' | 'USD';

const CURRENCY_OPTIONS: CalmSelectOption<CurrencyView>[] = [
  { value: 'DUAL', label: 'Comparativa Dual (ARS + USD)' },
  { value: 'ARS', label: 'Argentina — ARS (Mercado Pago, múltiplos de $500)' },
  { value: 'USD', label: 'Internacional — USD (Pasarela Global)' },
];

export const MembershipPageClient: React.FC = () => {
  const searchParams = useSearchParams();
  const paymentStatusParam = searchParams?.get('status') || '';
  const paymentRefParam = searchParams?.get('ref') || '';

  const { profile, config, status, hydrated, refreshMembership } = useMembership();
  const [currencyView, setCurrencyView] = useState<CurrencyView>('DUAL');
  const [isProcessingMp, setIsProcessingMp] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [simulatedOrderReady, setSimulatedOrderReady] = useState<string | null>(null);
  const [showUsdAssistance, setShowUsdAssistance] = useState(false);

  useEffect(() => {
    if (paymentStatusParam === 'success') {
      setFeedback({ type: 'ok', text: 'Pago procesado por Mercado Pago. Sincronizando tu licencia oficial...' });
      refreshMembership();
    } else if (paymentStatusParam === 'pending') {
      setFeedback({ type: 'warn', text: 'Tu pago en Mercado Pago está pendiente de acreditación. Se activará automáticamente al confirmarse.' });
    } else if (paymentStatusParam === 'failure') {
      setFeedback({ type: 'err', text: 'El pago en Mercado Pago no pudo completarse. Puedes reintentar cuando quieras.' });
    } else if (paymentStatusParam === 'simulated_ready' && paymentRefParam) {
      setSimulatedOrderReady(paymentRefParam);
    }
  }, [paymentStatusParam, paymentRefParam, refreshMembership]);

  const handleStartMercadoPagoCheckout = async () => {
    if (!status.isRegistered || !profile?.id) {
      setFeedback({ type: 'warn', text: 'Primero crea o inicia sesión en tu perfil gratuito para activar tus 14 días sin cargo o suscribirte.' });
      return;
    }
    try {
      setIsProcessingMp(true);
      setFeedback(null);
      const res = await fetch('/api/checkout/mercadopago', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'MEMBERSHIP',
          playerId: profile.id,
          playerName: profile.fullName || profile.nickname,
          playerEmail: profile.email,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'No se pudo iniciar Mercado Pago.');

      if (data.isSimulated) {
        setSimulatedOrderReady(data.orderId);
        setFeedback({
          type: 'warn',
          text: `Entorno sin MERCADOPAGO_ACCESS_TOKEN activo: orden ${data.orderId} preparada por ${formatArsCurrency(data.totalArs)}.`,
        });
        return;
      }
      if (data.initPoint) window.location.href = data.initPoint;
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Error conectando con Mercado Pago Checkout Pro.' });
    } finally {
      setIsProcessingMp(false);
    }
  };

  const handleConfirmSimulatedPayment = async () => {
    if (!profile?.id || !simulatedOrderReady) return;
    try {
      setIsProcessingMp(true);
      const res = await fetch('/api/membresia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CONFIRM_SIMULATED_CHECKOUT', playerId: profile.id, orderId: simulatedOrderReady }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'No se pudo confirmar la simulación.');
      setSimulatedOrderReady(null);
      await refreshMembership();
      setFeedback({ type: 'ok', text: 'Ciclo de membresía acreditado y sincronizado en tu perfil.' });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Error al confirmar ciclo.' });
    } finally {
      setIsProcessingMp(false);
    }
  };

  const { pricing } = status;
  const cutoffMs = Date.parse(config.founderCutoffIso);
  const cutoffDateFormatted = Number.isFinite(cutoffMs)
    ? new Date(cutoffMs).toLocaleDateString('es-AR', { day: '2-digit', month: 'long', year: 'numeric' })
    : 'corte oficial de lanzamiento';

  const renderPriceTag = (ars: number, usd: number) =>
    currencyView === 'ARS' ? formatArsCurrency(ars) : currencyView === 'USD' ? formatUsdCurrency(usd) : `${formatArsCurrency(ars)} / ${formatUsdCurrency(usd)}`;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-7">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00e676]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Licencia Deportiva Oficial • Locos por los Dardos
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Membresía Oficial & Beneficio Fundadores
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
            Reconocimiento vitalicio gratuito para nuestra comunidad fundadora, prueba completa de 14 días sin tarjeta para nuevos jugadores y acceso siempre abierto en torneos presenciales de club.
          </p>
        </div>
        <div className="w-full md:w-72">
          <SelectDropdown label="Moneda de visualización" size="sm" value={currencyView} options={CURRENCY_OPTIONS} onChange={setCurrencyView} />
        </div>
      </header>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3 bg-[#0f1422] ${
            feedback.type === 'ok' ? 'border-emerald-500/40 text-emerald-300' : feedback.type === 'warn' ? 'border-amber-500/40 text-amber-200' : 'border-rose-500/40 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 text-[#00e676] flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
            <span>{feedback.text}</span>
          </div>
          {simulatedOrderReady && (
            <button type="button" disabled={isProcessingMp} onClick={handleConfirmSimulatedPayment} className="px-3 py-1.5 rounded-lg bg-[#00e676] text-[#07090e] font-bold text-xs hover:bg-emerald-400 transition-colors">
              Acreditar pago de prueba (Dev)
            </button>
          )}
        </div>
      )}

      {hydrated && (
        <section className="bg-[#0f1422] border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">Estado actual en este dispositivo</span>
            {!status.isRegistered ? (
              <p className="text-sm text-slate-200">
                Aún no iniciaste sesión. Registra tu perfil para activar <strong>{pricing.trialDays} días gratis</strong> al instante (o recuperar tu membresía Fundador).
              </p>
            ) : status.isFounder ? (
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Award className="w-4 h-4 text-[#00e676]" />
                <span>{profile.nickname || profile.fullName} — Miembro Fundador Vitalicio (100% bonificado de por vida)</span>
              </div>
            ) : status.effectiveTier === 'TRIAL_14D' ? (
              <p className="text-sm text-white">
                <strong>{profile.nickname || profile.fullName}</strong> • Prueba gratuita activa ({status.daysRemaining} días restantes). Tienes disponibles tus <strong>{pricing.promoMonthsCount} primeros meses al 50% OFF</strong>.
              </p>
            ) : status.isLicenseActive ? (
              <p className="text-sm text-white">
                <strong>{profile.nickname || profile.fullName}</strong> • Suscripción Oficial Activa ({status.daysRemaining} días vigentes • Promo 50% usada: {status.promoMonthsUsed}/{pricing.promoMonthsCount}).
              </p>
            ) : (
              <p className="text-sm text-amber-200">
                <strong>{profile.nickname || profile.fullName}</strong> • Tu período de prueba finalizó. Activa ahora tu suscripción a <strong>{renderPriceTag(status.nextBillingArs, status.nextBillingUsd)}</strong>.
              </p>
            )}
          </div>
          {!status.isRegistered && (
            <Link href="/perfil" className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00e676] hover:bg-emerald-400 text-[#07090e] font-black text-xs whitespace-nowrap transition-colors">
              <span>Crear perfil / Iniciar sesión</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </section>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-[#0f1422] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#07090e] border border-slate-800 text-[11px] font-bold text-[#00e676]">
              <Award className="w-3.5 h-3.5" />
              <span>Fidelización Comunidad Fundadora</span>
            </div>
            <h2 className="text-xl font-black text-white">Jugadores Fundadores</h2>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black font-mono text-white">$0</span>
              <span className="text-xs text-slate-400 font-semibold">/ vitalicia perpetua</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Todos los jugadores registrados en la plataforma hasta el corte oficial ({cutoffDateFormatted}) conservan acceso total y perpetuo sin costo (`FOUNDER_LIFETIME`), auditado en base de datos.
            </p>
            <ul className="space-y-2 pt-2 text-xs text-slate-300">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#00e676] flex-shrink-0" /><span>Carta oficial, insignias, récords e historial cloud perpetuo</span></li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#00e676] flex-shrink-0" /><span>Centro de Entrenamiento Diario + Bot Adaptativo 10 niveles</span></li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#00e676] flex-shrink-0" /><span>Salas online 1v1 con cámara y gestión/inscripción de torneos</span></li>
            </ul>
          </div>
          <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400">
            Asignación automática según tu fecha de alta en Locos por los Dardos.
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#0f1422] border border-slate-700 rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#07090e] border border-slate-800 text-[11px] font-bold text-[#00e676]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Licencia Oficial • Nuevos Jugadores</span>
              </span>
              <span className="text-[11px] font-mono text-slate-400">Redondeo ARS exacto en múltiplos de $500</span>
            </div>
            <h2 className="text-xl font-black text-white">
              {pricing.trialDays} días gratis + {pricing.promoMonthsCount} meses al 50% OFF
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3.5 rounded-xl bg-[#07090e] border border-slate-800 space-y-1">
                <span className="text-[10px] font-bold uppercase text-[#00e676] block">1. Días 1 al {pricing.trialDays}</span>
                <span className="text-lg font-black font-mono text-white block">Gratis</span>
                <span className="text-[11px] text-slate-400 block">Acceso 100% completo sin cargar tarjeta.</span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#07090e] border border-emerald-500/40 space-y-1">
                <span className="text-[10px] font-bold uppercase text-[#00e676] block">2. Meses 1 y 2 (50% OFF)</span>
                <span className="text-base font-black font-mono text-white block">{renderPriceTag(pricing.promoArs, pricing.promoUsd)}</span>
                <span className="text-[11px] text-slate-400 block">Por mes durante tus primeros 2 ciclos.</span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#07090e] border border-slate-800 space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">3. Desde el 3° mes</span>
                <span className="text-base font-black font-mono text-slate-200 block">{renderPriceTag(pricing.fullArs, pricing.fullUsd)}</span>
                <span className="text-[11px] text-slate-400 block">Tarifa plana mensual sin contratos fijos.</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-3">
            {status.isFounder ? (
              <div className="p-3 rounded-xl bg-[#07090e] border border-slate-800 text-xs text-slate-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#00e676] flex-shrink-0" />
                <span>Tu perfil ya cuenta con Membresía Fundador Vitalicia activa. No requieres realizar pagos.</span>
              </div>
            ) : !status.isRegistered ? (
              <Link href="/perfil" className="w-full py-3 px-4 rounded-xl bg-[#00e676] hover:bg-emerald-400 text-[#07090e] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors">
                <span>Comenzar mis {pricing.trialDays} días gratis sin tarjeta</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currencyView !== 'USD' && (
                  <button type="button" disabled={isProcessingMp} onClick={handleStartMercadoPagoCheckout} className="py-3 px-4 rounded-xl bg-[#00e676] hover:bg-emerald-400 disabled:opacity-50 text-[#07090e] font-black text-xs flex items-center justify-center gap-2 transition-colors">
                    <CreditCard className="w-4 h-4" />
                    <span>{isProcessingMp ? 'Conectando Mercado Pago...' : `Abonar en ARS (${formatArsCurrency(status.nextBillingArs)})`}</span>
                  </button>
                )}
                {currencyView !== 'ARS' &&
                  (config.usdCheckoutUrl ? (
                    <a href={config.usdCheckoutUrl} target="_blank" rel="noopener noreferrer" className="py-3 px-4 rounded-xl bg-[#07090e] hover:bg-slate-800 border border-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors">
                      <Globe className="w-4 h-4 text-[#00e676]" />
                      <span>Pay in USD ({formatUsdCurrency(status.nextBillingUsd)}/mo)</span>
                    </a>
                  ) : (
                    <button type="button" onClick={() => setShowUsdAssistance((v) => !v)} className="py-3 px-4 rounded-xl bg-[#07090e] hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 transition-colors">
                      <Globe className="w-4 h-4 text-[#00e676]" />
                      <span>Suscripción Internacional ({formatUsdCurrency(status.nextBillingUsd)})</span>
                    </button>
                  ))}
              </div>
            )}

            {showUsdAssistance && !config.usdCheckoutUrl && (
              <div className="p-3.5 rounded-xl bg-[#07090e] border border-slate-800 text-xs text-slate-300 space-y-1.5">
                <p>Pagos internacionales en <strong>{formatUsdCurrency(status.nextBillingUsd)} / mes</strong> disponibles para jugadores fuera de Argentina mediante enlace directo verificado.</p>
                {config.supportWhatsApp && (
                  <a
                    href={`https://wa.me/${config.supportWhatsApp.replace(/\D/g, '')}?text=${encodeURIComponent(`Hola, quiero activar mi Membresía Internacional USD (${profile?.nickname || 'Jugador'}) en Locos por los Dardos.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#00e676] hover:underline"
                  >
                    <span>Solicitar link internacional de activación →</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <MembershipTransparencySection />
    </div>
  );
};
