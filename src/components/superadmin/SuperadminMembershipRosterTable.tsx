'use client';

import React, { useMemo, useState } from 'react';
import { SelectDropdown, CalmSelectOption } from '@/components/ui/CalmSelect';
import { ResolvedMembershipStatus } from '@/lib/membership';
import { MembershipTier } from '@/lib/types';
import { CheckCircle2, CreditCard, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { SuperadminPlayerBillingPanel } from './SuperadminPlayerBillingPanel';

const TIER_FILTER_OPTIONS: CalmSelectOption<string>[] = [
  { value: 'TODOS', label: 'Todos los estados de membresía' },
  { value: 'FOUNDER_LIFETIME', label: 'Fundadores Vitalicios (Gratis)' },
  { value: 'TRIAL_14D', label: 'En Prueba 14 Días' },
  { value: 'PROMO_50_OFF', label: 'Suscriptores Promo 50% OFF' },
  { value: 'ACTIVE_MONTHLY', label: 'Suscriptores Tarifa Plena' },
  { value: 'EXPIRED', label: 'Prueba / Licencia Vencida' },
];

const PLAYER_TIER_ASSIGN_OPTIONS: CalmSelectOption<MembershipTier>[] = [
  { value: 'FOUNDER_LIFETIME', label: 'Fundador Vitalicio ($0)' },
  { value: 'TRIAL_14D', label: 'Prueba 14 Días Activa' },
  { value: 'PROMO_50_OFF', label: 'Activo Promo 50% (+30d)' },
  { value: 'ACTIVE_MONTHLY', label: 'Activo Mensual (+30d)' },
  { value: 'EXPIRED', label: 'Vencido / Sin Licencia' },
];

interface SuperadminMembershipRosterTableProps {
  enrichedPlayers: Array<{ player: any; resolved: ResolvedMembershipStatus }>;
  busyPlayerId: string | null;
  onRefreshPlayers: () => Promise<void> | void;
  onChangePlayerTier: (player: any, nextTier: MembershipTier) => void;
  onFeedback?: (msg: string) => void;
}

export const SuperadminMembershipRosterTable: React.FC<
  SuperadminMembershipRosterTableProps
> = ({
  enrichedPlayers,
  busyPlayerId,
  onRefreshPlayers,
  onChangePlayerTier,
  onFeedback,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTierFilter, setSelectedTierFilter] = useState('TODOS');
  const [openBillingId, setOpenBillingId] = useState<string | null>(null);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedPlayers.filter(({ player, resolved }) => {
      if (selectedTierFilter !== 'TODOS' && resolved.effectiveTier !== selectedTierFilter) {
        return false;
      }
      if (q) {
        const hay = `${player.name || ''} ${player.fullName || ''} ${player.nickname || ''} ${player.email || ''} ${player.city || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedPlayers, searchTerm, selectedTierFilter]);

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-2xl p-5 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar jugador por nombre, apodo, email o ciudad..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#07090e] border border-slate-800 text-xs text-white focus:border-slate-600 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-5">
          <SelectDropdown
            size="sm"
            value={selectedTierFilter}
            options={TIER_FILTER_OPTIONS}
            onChange={setSelectedTierFilter}
          />
        </div>
        <div className="sm:col-span-1 flex justify-end">
          <button
            type="button"
            onClick={() => onRefreshPlayers()}
            className="p-2 rounded-xl bg-[#07090e] hover:bg-slate-800 border border-slate-800 text-slate-300"
            title="Actualizar padrón"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
              <th className="py-2.5 px-2">Jugador</th>
              <th className="py-2.5 px-2">Alta</th>
              <th className="py-2.5 px-2">Estado Resuelto</th>
              <th className="py-2.5 px-2">Vence</th>
              <th className="py-2.5 px-2 w-52">Asignar Membresía</th>
              <th className="py-2.5 px-2 text-right">Cobros</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filteredRows.map(({ player, resolved }) => {
              const isRoot =
                player.email?.toLowerCase() === 'marianodeux@gmail.com' ||
                player.nickname?.toUpperCase() === 'ICEMAN';
              const isBillingOpen = openBillingId === player.id;
              const paymentsCount = Array.isArray(player.membership?.paymentsHistory)
                ? player.membership.paymentsHistory.length
                : 0;

              return (
                <React.Fragment key={player.id}>
                  <tr className="hover:bg-[#07090e]/60">
                    <td className="py-2.5 px-2">
                      <span className="font-bold text-white block">
                        {player.name || player.fullName}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        @{player.nickname} {player.email ? `• ${player.email}` : ''}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 font-mono text-[11px] text-slate-400">
                      {player.createdAt
                        ? new Date(player.createdAt).toLocaleDateString('es-AR')
                        : 'Pre-corte'}
                    </td>
                    <td className="py-2.5 px-2">
                      {resolved.isFounder ? (
                        <span className="inline-flex items-center gap-1 text-[#00e676] font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Fundador Vitalicio
                        </span>
                      ) : resolved.isLicenseActive ? (
                        <span className="inline-flex items-center gap-1 text-sky-300 font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {resolved.effectiveTier}
                        </span>
                      ) : (
                        <span className="text-rose-300 font-semibold">Vencida</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-[11px] text-slate-300">
                      {resolved.isFounder
                        ? 'Perpetua'
                        : resolved.expiresAtIso
                        ? `${new Date(resolved.expiresAtIso).toLocaleDateString('es-AR')} (${resolved.daysRemaining ?? 0}d)`
                        : '—'}
                    </td>
                    <td className="py-2 px-2">
                      {isRoot ? (
                        <span className="text-[11px] text-slate-500 font-semibold">
                          Superadmin Vitalicio
                        </span>
                      ) : (
                        <SelectDropdown
                          size="sm"
                          disabled={busyPlayerId === player.id}
                          value={
                            (resolved.effectiveTier === 'UNREGISTERED'
                              ? 'TRIAL_14D'
                              : resolved.effectiveTier) as MembershipTier
                          }
                          options={PLAYER_TIER_ASSIGN_OPTIONS}
                          onChange={(val) => onChangePlayerTier(player, val)}
                        />
                      )}
                    </td>
                    <td className="py-2 px-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenBillingId((prev) => (prev === player.id ? null : player.id))
                        }
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 ${
                          isBillingOpen
                            ? 'bg-[#00e676] text-[#07090e] border-[#00e676]'
                            : 'bg-[#07090e] hover:bg-slate-800 text-slate-200 border-slate-700'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Pagos{paymentsCount > 0 ? ` (${paymentsCount})` : ''}</span>
                      </button>
                    </td>
                  </tr>
                  {isBillingOpen && (
                    <tr>
                      <td colSpan={6} className="p-2 bg-[#07090e]">
                        <SuperadminPlayerBillingPanel
                          player={player}
                          resolved={resolved}
                          onRefresh={onRefreshPlayers}
                          onFeedback={onFeedback}
                          onClose={() => setOpenBillingId(null)}
                        />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
