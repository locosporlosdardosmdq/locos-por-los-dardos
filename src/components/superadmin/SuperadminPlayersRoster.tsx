'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { getAdminRequestHeaders } from '@/lib/client-auth';
import { resolveOfficialAvgAndCategory } from '@/lib/player-badges';
import {
  LEVEL_FILTER_OPTIONS,
  buildCountryFilterOptions,
  buildLeagueFilterOptions,
  buildLocalityFilterOptions,
  buildProvinceFilterOptions,
  matchesLeagueFilter,
} from '@/lib/player-filters';
import {
  getStoredMembershipConfig,
  normalizeMembershipConfig,
  resolvePlayerMembershipStatus,
  saveStoredMembershipConfig,
} from '@/lib/membership';
import { MembershipTier, PlatformMembershipConfig } from '@/lib/types';
import {
  SelectDropdown,
  MultiSelectCheckboxDropdown,
  CalmCheckboxRow,
  CalmSelectOption,
} from '@/components/ui/CalmSelect';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Filter,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { ModerationActionType, SuperadminPlayerRow } from './SuperadminPlayerRow';

interface SuperadminPlayersRosterProps {
  players: any[];
  onRefresh: () => Promise<void> | void;
  onFeedback?: (msg: string) => void;
}

type LicenseQuickFilter =
  | 'ALL'
  | 'ACTIVE'
  | 'EXPIRING_5D'
  | 'EXPIRED'
  | 'TRIAL'
  | 'FOUNDERS'
  | 'WITH_PAYMENTS';

const AGE_FILTER_OPTIONS: CalmSelectOption<string>[] = [
  { value: 'TODOS', label: 'Todas las edades' },
  { value: '18-25', label: '18 a 25 años' },
  { value: '26-35', label: '26 a 35 años' },
  { value: '36-45', label: '36 a 45 años' },
  { value: '46+', label: '46+ años' },
  { value: 'SIN_EDAD', label: 'Sin edad registrada' },
];

export const SuperadminPlayersRoster: React.FC<SuperadminPlayersRosterProps> = ({
  players,
  onRefresh,
  onFeedback,
}) => {
  const [memConfig, setMemConfig] = useState<PlatformMembershipConfig>(() =>
    getStoredMembershipConfig()
  );
  const [licenseFilter, setLicenseFilter] = useState<LicenseQuickFilter>('ALL');
  const [showAdvancedGeoFilters, setShowAdvancedGeoFilters] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLeague, setSelectedLeague] = useState('TODAS');
  const [selectedLevels, setSelectedLevels] = useState<string[]>([]);
  const [selectedAge, setSelectedAge] = useState('TODOS');
  const [selectedCountry, setSelectedCountry] = useState('TODOS');
  const [selectedProvinces, setSelectedProvinces] = useState<string[]>([]);
  const [selectedLocalities, setSelectedLocalities] = useState<string[]>([]);

  const [busyPlayerId, setBusyPlayerId] = useState<string | null>(null);
  const [openBillingPlayerId, setOpenBillingPlayerId] = useState<string | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    player: any;
    action: ModerationActionType;
  } | null>(null);
  const [blockEmailOnDelete, setBlockEmailOnDelete] = useState(true);

  useEffect(() => {
    fetch('/api/membresia', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.config) {
          const norm = normalizeMembershipConfig(data.config);
          setMemConfig(norm);
          saveStoredMembershipConfig(norm);
        }
      })
      .catch(() => {});
  }, []);

  const enrichedPlayers = useMemo(
    () =>
      players.map((p) => ({
        player: p,
        resolved: resolvePlayerMembershipStatus(
          {
            ...p,
            fullName: p.fullName || p.name,
            isProfileComplete: true,
          },
          memConfig
        ),
      })),
    [players, memConfig]
  );

  const licenseSummary = useMemo(() => {
    let active = 0;
    let expiring5d = 0;
    let expiredOrInactive = 0;
    let trials = 0;
    let founders = 0;
    let withPayments = 0;

    for (const { player, resolved } of enrichedPlayers) {
      const isAccInactive = player.status && player.status !== 'ACTIVE';
      if (Array.isArray(player.membership?.paymentsHistory) && player.membership.paymentsHistory.length > 0) {
        withPayments++;
      }
      if (resolved.isFounder) founders++;
      if (resolved.effectiveTier === 'TRIAL_14D' && resolved.isLicenseActive) trials++;
      if (
        !resolved.isFounder &&
        resolved.isLicenseActive &&
        resolved.daysRemaining !== null &&
        resolved.daysRemaining <= 5
      ) {
        expiring5d++;
      }
      if (!resolved.isLicenseActive || isAccInactive) {
        expiredOrInactive++;
      } else {
        active++;
      }
    }
    return {
      total: enrichedPlayers.length,
      active,
      expiring5d,
      expiredOrInactive,
      trials,
      founders,
      withPayments,
    };
  }, [enrichedPlayers]);

  const leagueOptions = useMemo(() => buildLeagueFilterOptions(players), [players]);
  const countryOptions = useMemo(() => buildCountryFilterOptions(players), [players]);
  const provinceOptions = useMemo(
    () => buildProvinceFilterOptions(players, selectedCountry),
    [players, selectedCountry]
  );
  const localityOptions = useMemo(
    () => buildLocalityFilterOptions(players, selectedCountry, selectedProvinces),
    [players, selectedCountry, selectedProvinces]
  );

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedPlayers.filter(({ player: p, resolved }) => {
      if (licenseFilter === 'ACTIVE' && !resolved.isLicenseActive) return false;
      if (
        licenseFilter === 'EXPIRING_5D' &&
        !(!resolved.isFounder && resolved.isLicenseActive && resolved.daysRemaining !== null && resolved.daysRemaining <= 5)
      ) {
        return false;
      }
      if (licenseFilter === 'EXPIRED' && resolved.isLicenseActive && (!p.status || p.status === 'ACTIVE')) {
        return false;
      }
      if (licenseFilter === 'TRIAL' && resolved.effectiveTier !== 'TRIAL_14D') return false;
      if (licenseFilter === 'FOUNDERS' && !resolved.isFounder) return false;
      if (
        licenseFilter === 'WITH_PAYMENTS' &&
        !(Array.isArray(p.membership?.paymentsHistory) && p.membership.paymentsHistory.length > 0)
      ) {
        return false;
      }

      if (
        q &&
        !(
          p.name?.toLowerCase().includes(q) ||
          p.nickname?.toLowerCase().includes(q) ||
          p.email?.toLowerCase().includes(q) ||
          p.city?.toLowerCase().includes(q) ||
          p.club?.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      if (!matchesLeagueFilter(p, selectedLeague)) return false;
      const { effectiveCategory } = resolveOfficialAvgAndCategory(p);
      if (selectedLevels.length > 0 && !selectedLevels.includes(effectiveCategory)) return false;
      if (selectedAge !== 'TODOS') {
        const age = Number(p.age);
        if (selectedAge === 'SIN_EDAD') {
          if (!isNaN(age) && age > 0) return false;
        } else if (isNaN(age) || age <= 0) return false;
        else if (selectedAge === '18-25' && (age < 18 || age > 25)) return false;
        else if (selectedAge === '26-35' && (age < 26 || age > 35)) return false;
        else if (selectedAge === '36-45' && (age < 36 || age > 45)) return false;
        else if (selectedAge === '46+' && age < 46) return false;
      }
      if (
        selectedCountry !== 'TODOS' &&
        (p.nationality || 'Argentina') !== selectedCountry &&
        (p.countryCode || 'AR') !== selectedCountry
      ) {
        return false;
      }
      if (selectedProvinces.length > 0 && !selectedProvinces.includes(p.province || 'Buenos Aires')) {
        return false;
      }
      if (selectedLocalities.length > 0 && !selectedLocalities.includes(p.city || 'Mar del Plata')) {
        return false;
      }
      return true;
    });
  }, [
    enrichedPlayers,
    licenseFilter,
    searchTerm,
    selectedLeague,
    selectedLevels,
    selectedAge,
    selectedCountry,
    selectedProvinces,
    selectedLocalities,
  ]);

  const patchPlayerField = async (
    player: any,
    payload: Record<string, any>,
    okMsg: string
  ) => {
    try {
      setBusyPlayerId(player.id);
      setInlineError(null);
      const res = await fetch('/api/jugadores', {
        method: 'PATCH',
        headers: getAdminRequestHeaders(),
        body: JSON.stringify({ id: player.id, ...payload }),
      });
      if (!res.ok) throw new Error('No se pudo aplicar el cambio en el servidor.');
      onFeedback?.(okMsg);
      setPendingAction(null);
      await onRefresh();
    } catch (err: any) {
      setInlineError(err?.message || 'Error de red al actualizar jugador.');
    } finally {
      setBusyPlayerId(null);
    }
  };

  const handleUpdateLicense = async (
    player: any,
    nextTier: MembershipTier,
    customExpiresDate?: string
  ) => {
    try {
      setBusyPlayerId(player.id);
      setInlineError(null);
      const res = await fetch('/api/membresia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminRequestHeaders() },
        body: JSON.stringify({
          action: 'SET_PLAYER_MEMBERSHIP',
          playerId: player.id,
          tier: nextTier,
          ...(customExpiresDate ? { expiresAtIso: customExpiresDate } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'No se pudo actualizar la licencia.');
      }
      onFeedback?.(
        customExpiresDate
          ? `Vencimiento de ${player.nickname || player.name} guardado (${customExpiresDate}).`
          : `Licencia de ${player.nickname || player.name} actualizada a ${nextTier}.`
      );
      await onRefresh();
    } catch (err: any) {
      setInlineError(err?.message || 'Error actualizando licencia.');
    } finally {
      setBusyPlayerId(null);
    }
  };

  const handleQuickExtend30Days = async (player: any) => {
    const baseMs = Math.max(
      Date.now(),
      player.membership?.paidUntil ? Date.parse(player.membership.paidUntil) : 0,
      player.membership?.trialEndsAt ? Date.parse(player.membership.trialEndsAt) : 0
    );
    const nextIso = new Date(baseMs + 30 * 86400000).toISOString().slice(0, 10);
    await handleUpdateLicense(player, 'ACTIVE_MONTHLY', nextIso);
  };

  const executeDeletePlayer = async (player: any) => {
    try {
      setBusyPlayerId(player.id);
      setInlineError(null);
      const blockFlag = blockEmailOnDelete ? '&blockEmail=1' : '';
      const res = await fetch(
        `/api/jugadores?id=${encodeURIComponent(player.id)}${blockFlag}`,
        { method: 'DELETE', headers: getAdminRequestHeaders() }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'No se pudo eliminar la cuenta.');
      }
      onFeedback?.(`Jugador ${player.nickname || player.name} eliminado definitivamente.`);
      setPendingAction(null);
      await onRefresh();
    } catch (err: any) {
      setInlineError(err?.message || 'Error de red al eliminar jugador.');
    } finally {
      setBusyPlayerId(null);
    }
  };

  const quickPills: Array<{ id: LicenseQuickFilter; label: string; count: number }> = [
    { id: 'ALL', label: 'Todas', count: licenseSummary.total },
    { id: 'ACTIVE', label: 'Vigentes', count: licenseSummary.active },
    { id: 'EXPIRING_5D', label: 'Por Vencer ≤ 5d', count: licenseSummary.expiring5d },
    { id: 'EXPIRED', label: 'Vencidas / Baja', count: licenseSummary.expiredOrInactive },
    { id: 'TRIAL', label: 'En Prueba 14d', count: licenseSummary.trials },
    { id: 'FOUNDERS', label: 'Fundadores ($0)', count: licenseSummary.founders },
    { id: 'WITH_PAYMENTS', label: 'Con Cobros', count: licenseSummary.withPayments },
  ];

  const hasFilters =
    licenseFilter !== 'ALL' ||
    Boolean(searchTerm) ||
    selectedLeague !== 'TODAS' ||
    selectedLevels.length > 0 ||
    selectedAge !== 'TODOS' ||
    selectedCountry !== 'TODOS' ||
    selectedProvinces.length > 0 ||
    selectedLocalities.length > 0;

  return (
    <div className="space-y-4">
      {/* 4 KPIs Superiores de Suscripciones & Cuentas (Estilo Deusx) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#0f1422] border border-slate-800 rounded-2xl p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Total Jugadores
          </span>
          <span className="text-2xl font-black font-mono text-white mt-0.5 block">
            {licenseSummary.total}
          </span>
          <span className="text-[11px] text-slate-500">Cuentas registradas en padrón</span>
        </div>

        <div className="bg-[#0f1422] border border-emerald-500/25 rounded-2xl p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#00e676] block">
            Vigentes
          </span>
          <span className="text-2xl font-black font-mono text-[#00e676] mt-0.5 block">
            {licenseSummary.active}
          </span>
          <span className="text-[11px] text-slate-400">
            {licenseSummary.founders} fundadores • {Math.max(0, licenseSummary.active - licenseSummary.founders)} suscriptores/prueba
          </span>
        </div>

        <div className="bg-[#0f1422] border border-amber-500/25 rounded-2xl p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
            Prueba / Por Vencer
          </span>
          <span className="text-2xl font-black font-mono text-amber-300 mt-0.5 block">
            {licenseSummary.trials + licenseSummary.expiring5d}
          </span>
          <span className="text-[11px] text-slate-400">
            {licenseSummary.trials} en prueba 14d • {licenseSummary.expiring5d} vencen ≤ 5d
          </span>
        </div>

        <div className="bg-[#0f1422] border border-rose-500/25 rounded-2xl p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 block">
            Vencidas / Baja
          </span>
          <span className="text-2xl font-black font-mono text-rose-400 mt-0.5 block">
            {licenseSummary.expiredOrInactive}
          </span>
          <span className="text-[11px] text-slate-400">Licencias expiradas o inactivas</span>
        </div>
      </div>

      {/* Tabla Principal de Administración Jugadores, Licencias & Cobros */}
      <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-[#00e676]" />
              <span>Administración de Jugadores, Licencias &amp; Cobros</span>
            </h3>
            <p className="text-xs text-slate-400">
              Controla altas, vencimientos, planes, reactivaciones (+30d), ficha de cobros (`Pagos`) y moderación deportiva.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdvancedGeoFilters((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5"
            >
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span>Filtros deportivos / ubicación</span>
              {showAdvancedGeoFilters ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onRefresh()}
              className="px-3 py-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#00e676]" />
              <span>Refrescar</span>
            </button>
            <span className="px-3 py-1.5 rounded-lg bg-[#0f1422] border border-slate-800 text-slate-200 text-xs font-mono">
              {filteredRows.length} / {players.length}
            </span>
          </div>
        </div>

        {inlineError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
            {inlineError}
          </div>
        )}

        {/* Buscador rápido + Píldoras de Estado de Suscripción (Estilo Deusx) */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:w-80">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar jugador, @apodo, email o ciudad..."
              className="w-full h-9 bg-[#0f1422] border border-slate-800 focus:border-slate-500 rounded-lg pl-8 pr-3 text-xs text-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {quickPills.map((pill) => {
              const active = licenseFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setLicenseFilter(pill.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                    active
                      ? 'bg-[#00e676] text-[#07090e] border-[#00e676]'
                      : 'bg-[#0f1422] hover:bg-slate-800 text-slate-300 border-slate-800'
                  }`}
                >
                  {pill.label} ({pill.count})
                </button>
              );
            })}
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setLicenseFilter('ALL');
                  setSearchTerm('');
                  setSelectedLeague('TODAS');
                  setSelectedLevels([]);
                  setSelectedAge('TODOS');
                  setSelectedCountry('TODOS');
                  setSelectedProvinces([]);
                  setSelectedLocalities([]);
                }}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-sky-400 hover:text-sky-300"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        {/* Revelación Progresiva: Filtros Deportivos, Edad y Ubicación */}
        {showAdvancedGeoFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end pt-2 border-t border-slate-800/80">
            <div className="lg:col-span-4">
              <SelectDropdown
                label="Liga / División"
                size="sm"
                value={selectedLeague}
                onChange={setSelectedLeague}
                options={leagueOptions}
              />
            </div>
            <div className="lg:col-span-3">
              <MultiSelectCheckboxDropdown
                label="Nivel"
                values={selectedLevels}
                onChange={setSelectedLevels}
                options={LEVEL_FILTER_OPTIONS}
                placeholder="Todos"
                allSelectedLabel="Todos"
                maxSummaryItems={1}
              />
            </div>
            <div className="lg:col-span-2">
              <SelectDropdown
                label="Edad"
                size="sm"
                value={selectedAge}
                onChange={setSelectedAge}
                options={AGE_FILTER_OPTIONS}
              />
            </div>
            <div className="lg:col-span-3">
              <SelectDropdown
                label="País"
                size="sm"
                value={selectedCountry}
                onChange={(val) => {
                  setSelectedCountry(val);
                  setSelectedProvinces([]);
                  setSelectedLocalities([]);
                }}
                options={countryOptions}
              />
            </div>
            <div className="lg:col-span-6">
              <MultiSelectCheckboxDropdown
                label="Provincia / Estado"
                values={selectedProvinces}
                onChange={(vals) => {
                  setSelectedProvinces(vals);
                  setSelectedLocalities([]);
                }}
                options={provinceOptions}
                placeholder="Todas las provincias"
                allSelectedLabel="Todas las provincias"
                searchable
              />
            </div>
            <div className="lg:col-span-6">
              <MultiSelectCheckboxDropdown
                label="Localidad"
                values={selectedLocalities}
                onChange={setSelectedLocalities}
                options={localityOptions}
                placeholder="Todas las localidades"
                allSelectedLabel="Todas las localidades"
                searchable
              />
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-2.5">Jugador / Registro</th>
                <th className="py-3 px-2">Sede &amp; AVG</th>
                <th className="py-3 px-2">Nivel &amp; Rol</th>
                <th className="py-3 px-2">Plan Asignado</th>
                <th className="py-3 px-2">Vence</th>
                <th className="py-3 px-2">Estado Cuenta</th>
                <th className="py-3 px-2.5 text-right">Cobros &amp; Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredRows.map(({ player, resolved }) => (
                <SuperadminPlayerRow
                  key={player.id}
                  player={player}
                  resolvedLicense={resolved}
                  isBusy={busyPlayerId === player.id}
                  isBillingOpen={openBillingPlayerId === player.id}
                  onToggleBilling={() =>
                    setOpenBillingPlayerId((prev) =>
                      prev === player.id ? null : player.id
                    )
                  }
                  onPatchField={patchPlayerField}
                  onUpdateLicense={handleUpdateLicense}
                  onQuickExtend30Days={handleQuickExtend30Days}
                  onRequestModeration={(pl, action) =>
                    setPendingAction({ player: pl, action })
                  }
                  onRefresh={onRefresh}
                  onFeedback={onFeedback}
                />
              ))}
            </tbody>
          </table>
        </div>

        {pendingAction && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#0b0f19] border border-slate-700 rounded-2xl p-5 shadow-2xl space-y-4">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Confirmar moderación: {pendingAction.action}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#0f1422] border border-slate-800 text-xs space-y-1">
                <div className="text-white font-semibold">
                  {pendingAction.player.name} (@{pendingAction.player.nickname})
                </div>
                <div className="text-slate-400 font-mono">
                  {pendingAction.player.email || 'Sin email'}
                </div>
              </div>
              {pendingAction.action === 'DELETE' && pendingAction.player.email && (
                <CalmCheckboxRow
                  checked={blockEmailOnDelete}
                  onChange={setBlockEmailOnDelete}
                  label={`Bloquear correo ${pendingAction.player.email} para impedir nuevo registro`}
                />
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 text-xs text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyPlayerId)}
                  onClick={() =>
                    pendingAction.action === 'DELETE'
                      ? executeDeletePlayer(pendingAction.player)
                      : patchPlayerField(
                          pendingAction.player,
                          { status: pendingAction.action },
                          `Estado de ${pendingAction.player.nickname} cambiado a ${pendingAction.action}.`
                        )
                  }
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white"
                >
                  {busyPlayerId ? 'Procesando...' : 'Confirmar'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
