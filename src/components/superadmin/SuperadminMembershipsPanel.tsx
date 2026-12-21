'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { getAdminRequestHeaders } from '@/lib/client-auth';
import { CalmCheckboxRow } from '@/components/ui/CalmSelect';
import {
  DEFAULT_MEMBERSHIP_CONFIG,
  computeMembershipPricing,
  formatArsCurrency,
  formatUsdCurrency,
  getStoredMembershipConfig,
  normalizeMembershipConfig,
  resolvePlayerMembershipStatus,
  saveStoredMembershipConfig,
} from '@/lib/membership';
import { MembershipTier, PlatformMembershipConfig } from '@/lib/types';
import { Award, CreditCard, Save } from 'lucide-react';
import { SuperadminMembershipRosterTable } from './SuperadminMembershipRosterTable';

interface SuperadminMembershipsPanelProps {
  players: any[];
  onRefreshPlayers: () => Promise<void> | void;
  onFeedback?: (msg: string) => void;
}

export const SuperadminMembershipsPanel: React.FC<
  SuperadminMembershipsPanelProps
> = ({ players, onRefreshPlayers, onFeedback }) => {
  const [config, setConfig] = useState<PlatformMembershipConfig>(() =>
    getStoredMembershipConfig()
  );
  const [arsRateInput, setArsRateInput] = useState<string>(String(config.arsExchangeRate));
  const [cutoffDateInput, setCutoffDateInput] = useState<string>(config.founderCutoffIso.slice(0, 10));
  const [usdUrlInput, setUsdUrlInput] = useState<string>(config.usdCheckoutUrl || '');
  const [softPaywall, setSoftPaywall] = useState<boolean>(config.softPaywallEnabled);
  const [savingConfig, setSavingConfig] = useState(false);
  const [consolidating, setConsolidating] = useState(false);
  const [busyPlayerId, setBusyPlayerId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/membresia', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.config) {
          const norm = normalizeMembershipConfig(data.config);
          setConfig(norm);
          setArsRateInput(String(norm.arsExchangeRate));
          setCutoffDateInput(norm.founderCutoffIso.slice(0, 10));
          setUsdUrlInput(norm.usdCheckoutUrl || '');
          setSoftPaywall(norm.softPaywallEnabled);
          saveStoredMembershipConfig(norm);
        }
      })
      .catch(() => {});
  }, []);

  const previewConfig = useMemo(
    () =>
      normalizeMembershipConfig({
        ...DEFAULT_MEMBERSHIP_CONFIG,
        ...config,
        arsExchangeRate: Number(arsRateInput) || config.arsExchangeRate,
        founderCutoffIso: `${cutoffDateInput}T23:59:59.999Z`,
        usdCheckoutUrl: usdUrlInput,
        softPaywallEnabled: softPaywall,
      }),
    [config, arsRateInput, cutoffDateInput, usdUrlInput, softPaywall]
  );

  const livePricing = useMemo(() => computeMembershipPricing(previewConfig), [previewConfig]);

  const enrichedPlayers = useMemo(
    () =>
      players.map((p) => ({
        player: p,
        resolved: resolvePlayerMembershipStatus(
          { ...p, fullName: p.fullName || p.name, isProfileComplete: true },
          previewConfig
        ),
      })),
    [players, previewConfig]
  );

  const kpis = useMemo(() => {
    let founders = 0, trials = 0, paid = 0, expired = 0;
    for (const item of enrichedPlayers) {
      const tier = item.resolved.effectiveTier;
      if (tier === 'FOUNDER_LIFETIME') founders++;
      else if (tier === 'TRIAL_14D') trials++;
      else if (tier === 'PROMO_50_OFF' || tier === 'ACTIVE_MONTHLY') paid++;
      else expired++;
    }
    return { founders, trials, paid, expired };
  }, [enrichedPlayers]);

  const handleSaveConfig = async () => {
    try {
      setSavingConfig(true);
      const res = await fetch('/api/membresia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminRequestHeaders() },
        body: JSON.stringify({ action: 'UPDATE_CONFIG', config: previewConfig }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Error al guardar configuración.');
      setConfig(data.config);
      saveStoredMembershipConfig(data.config);
      onFeedback?.(`Configuración guardada: Plena ${formatArsCurrency(data.pricing.fullArs)} • Promo 50% ${formatArsCurrency(data.pricing.promoArs)}.`);
    } catch (err: any) {
      onFeedback?.(err?.message || 'Error guardando configuración comercial.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleConsolidateFounders = async () => {
    try {
      setConsolidating(true);
      const res = await fetch('/api/membresia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminRequestHeaders() },
        body: JSON.stringify({ action: 'CONSOLIDATE_FOUNDERS', founderCutoffIso: `${cutoffDateInput}T23:59:59.999Z` }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Error al consolidar fundadores.');
      await onRefreshPlayers();
      onFeedback?.(`Auditoría completada: ${data.consolidatedCount} jugador(es) consolidados como FOUNDER_LIFETIME en DB.`);
    } catch (err: any) {
      onFeedback?.(err?.message || 'Error consolidando fundadores.');
    } finally {
      setConsolidating(false);
    }
  };

  const handleChangePlayerTier = async (player: any, nextTier: MembershipTier) => {
    try {
      setBusyPlayerId(player.id);
      const res = await fetch('/api/membresia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminRequestHeaders() },
        body: JSON.stringify({ action: 'SET_PLAYER_MEMBERSHIP', playerId: player.id, tier: nextTier }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'No se pudo actualizar membresía.');
      await onRefreshPlayers();
      onFeedback?.(`Membresía de ${player.nickname || player.name} actualizada a ${nextTier}.`);
    } catch (err: any) {
      onFeedback?.(err?.message || 'Error actualizando jugador.');
    } finally {
      setBusyPlayerId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#00e676]">
            Etapa 5A • Comercialización & Fidelización
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-white mt-0.5 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#00e676]" />
            <span>Membresías, Corte Fundadores & Tipo de Cambio ARS</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Gestiona el corte de miembros fundadores vitalicios (`FOUNDER_LIFETIME`), la conversión USD a ARS en múltiplos de $500 y el paywall suave pro-torneos.
          </p>
        </div>

        <button
          type="button"
          disabled={consolidating}
          onClick={handleConsolidateFounders}
          className="px-3.5 py-2 rounded-xl bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-xs font-bold text-[#00e676] flex items-center gap-2 transition-colors self-start sm:self-auto"
        >
          <Award className="w-4 h-4" />
          <span>{consolidating ? 'Auditando DB...' : 'Consolidar Registrados al Corte como Fundadores'}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#0f1422] border border-slate-800 p-4 rounded-2xl">
          <span className="text-2xl font-black font-mono text-[#00e676]">{kpis.founders}</span>
          <span className="text-xs text-slate-400 block mt-0.5">Fundadores Vitalicios ($0)</span>
        </div>
        <div className="bg-[#0f1422] border border-slate-800 p-4 rounded-2xl">
          <span className="text-2xl font-black font-mono text-white">{kpis.trials}</span>
          <span className="text-xs text-slate-400 block mt-0.5">En Prueba Gratuita (14d)</span>
        </div>
        <div className="bg-[#0f1422] border border-slate-800 p-4 rounded-2xl">
          <span className="text-2xl font-black font-mono text-sky-400">{kpis.paid}</span>
          <span className="text-xs text-slate-400 block mt-0.5">Suscriptores Pagos Activos</span>
        </div>
        <div className="bg-[#0f1422] border border-slate-800 p-4 rounded-2xl">
          <span className="text-2xl font-black font-mono text-amber-400">{kpis.expired}</span>
          <span className="text-xs text-slate-400 block mt-0.5">Pruebas / Licencias Vencidas</span>
        </div>
      </div>

      <div className="bg-[#0f1422] border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">Tipo de Cambio Referencia (1 USD en ARS)</label>
            <input
              type="number"
              min={100}
              step={50}
              value={arsRateInput}
              onChange={(e) => setArsRateInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#07090e] border border-slate-700 text-white font-mono text-xs focus:border-[#00e676] focus:outline-none"
            />
            <span className="text-[11px] text-slate-400 block">
              Promo 50% ({formatUsdCurrency(livePricing.promoUsd)}): <strong className="text-[#00e676]">{formatArsCurrency(livePricing.promoArs)}</strong> • Plena ({formatUsdCurrency(livePricing.fullUsd)}): <strong className="text-white">{formatArsCurrency(livePricing.fullArs)}</strong>
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">Fecha de Corte Oficial Fundadores</label>
            <input
              type="date"
              value={cutoffDateInput}
              onChange={(e) => setCutoffDateInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#07090e] border border-slate-700 text-white font-mono text-xs focus:border-[#00e676] focus:outline-none"
            />
            <span className="text-[11px] text-slate-400 block">Altas hasta esta fecha obtienen `FOUNDER_LIFETIME` gratuito.</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">URL Pasarela USD Internacional (Stripe / PayPal)</label>
            <input
              type="url"
              placeholder="https://buy.stripe.com/..."
              value={usdUrlInput}
              onChange={(e) => setUsdUrlInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#07090e] border border-slate-700 text-white text-xs focus:border-[#00e676] focus:outline-none"
            />
            <span className="text-[11px] text-slate-400 block">Opcional. Si está vacío, habilita solicitud internacional asistida.</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <div className="max-w-xl">
            <CalmCheckboxRow
              checked={softPaywall}
              onChange={setSoftPaywall}
              label="Activar Paywall Suave Pro-Torneos (reserva Entrenamiento, Bot 10 niveles, Salas 1v1 y Perfil Cloud a licencias activas; dianas QR de club siempre libres)"
            />
          </div>
          <button
            type="button"
            disabled={savingConfig}
            onClick={handleSaveConfig}
            className="px-4 py-2.5 rounded-xl bg-[#00e676] hover:bg-emerald-400 text-[#07090e] font-black text-xs flex items-center gap-2 transition-colors self-start sm:self-auto"
          >
            <Save className="w-4 h-4" />
            <span>{savingConfig ? 'Guardando...' : 'Guardar Configuración'}</span>
          </button>
        </div>
      </div>

      <SuperadminMembershipRosterTable
        enrichedPlayers={enrichedPlayers}
        busyPlayerId={busyPlayerId}
        onRefreshPlayers={onRefreshPlayers}
        onChangePlayerTier={handleChangePlayerTier}
        onFeedback={onFeedback}
      />
    </div>
  );
};
