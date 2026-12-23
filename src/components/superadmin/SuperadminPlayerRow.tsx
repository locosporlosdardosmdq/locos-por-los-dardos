'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { resolveOfficialAvgAndCategory } from '@/lib/player-badges';
import { sanitizePlayerMedia } from '@/lib/player-media';
import { LEVEL_FILTER_OPTIONS, formatIsolatedTrainingSummary } from '@/lib/player-filters';
import { SelectDropdown, CalmSelectOption } from '@/components/ui/CalmSelect';
import { ResolvedMembershipStatus } from '@/lib/membership';
import { MembershipTier } from '@/lib/types';
import {
  Ban,
  CheckCircle2,
  CreditCard,
  PauseCircle,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  UserX,
} from 'lucide-react';
import { SuperadminPlayerBillingPanel } from './SuperadminPlayerBillingPanel';

const ROLE_OPTIONS: CalmSelectOption<string>[] = [
  { value: 'PLAYER', label: 'Jugador' },
  { value: 'ASSOCIATION_ADMIN', label: 'Admin Asociación' },
  { value: 'ADMIN', label: 'Admin Torneos' },
  { value: 'SUPERADMIN', label: 'Superadmin' },
];

const LICENSE_TIER_OPTIONS: CalmSelectOption<MembershipTier>[] = [
  { value: 'FOUNDER_LIFETIME', label: 'Fundador ($0)' },
  { value: 'TRIAL_14D', label: 'Prueba 14d' },
  { value: 'PROMO_50_OFF', label: 'Promo 50%' },
  { value: 'ACTIVE_MONTHLY', label: 'Mensual Plena' },
  { value: 'EXPIRED', label: 'Vencida / Baja' },
];

export type ModerationActionType = 'ACTIVE' | 'SUSPENDED' | 'INACTIVE' | 'BLOCKED' | 'DELETE';

interface SuperadminPlayerRowProps {
  player: any;
  resolvedLicense: ResolvedMembershipStatus;
  isBusy: boolean;
  isBillingOpen: boolean;
  onToggleBilling: () => void;
  onPatchField: (player: any, payload: Record<string, any>, okMsg: string) => void;
  onUpdateLicense: (
    player: any,
    nextTier: MembershipTier,
    customExpiresDate?: string
  ) => void;
  onQuickExtend30Days: (player: any) => void;
  onRequestModeration: (player: any, action: ModerationActionType) => void;
  onRefresh: () => Promise<void> | void;
  onFeedback?: (msg: string) => void;
}

export const SuperadminPlayerRow: React.FC<SuperadminPlayerRowProps> = ({
  player,
  resolvedLicense,
  isBusy,
  isBillingOpen,
  onToggleBilling,
  onPatchField,
  onUpdateLicense,
  onQuickExtend30Days,
  onRequestModeration,
  onRefresh,
  onFeedback,
}) => {
  const isIceman =
    player.id === 'user-iceman-admin' ||
    player.nickname?.toUpperCase() === 'ICEMAN' ||
    player.email?.toLowerCase() === 'marianodeux@gmail.com';

  const { effectiveAvg, hasOfficialMatches, officialMatchesCount, effectiveCategory } =
    resolveOfficialAvgAndCategory(player);
  const trn = formatIsolatedTrainingSummary(player.scopedStats?.training);
  const status = player.status || 'ACTIVE';

  const currentExpiresDate = resolvedLicense.expiresAtIso
    ? resolvedLicense.expiresAtIso.slice(0, 10)
    : '';
  const [expiresDraft, setExpiresDraft] = useState<string>(currentExpiresDate);

  useEffect(() => {
    setExpiresDraft(currentExpiresDate);
  }, [currentExpiresDate]);

  const hasDateChanged =
    !resolvedLicense.isFounder &&
    Boolean(expiresDraft) &&
    expiresDraft !== currentExpiresDate;

  const paymentsCount = Array.isArray(player.membership?.paymentsHistory)
    ? player.membership.paymentsHistory.length
    : 0;

  const currentTierValue: MembershipTier =
    resolvedLicense.effectiveTier === 'UNREGISTERED'
      ? 'TRIAL_14D'
      : resolvedLicense.effectiveTier;

  const isExpiringSoon =
    !resolvedLicense.isFounder &&
    resolvedLicense.isLicenseActive &&
    resolvedLicense.daysRemaining !== null &&
    resolvedLicense.daysRemaining <= 5;

  return (
    <>
      <tr className="hover:bg-[#0f1422]/70 transition-colors align-middle">
        {/* 1. Jugador & Fecha de Alta */}
        <td className="py-2.5 px-2.5">
          <div className="flex items-center gap-2.5">
            {(() => {
              const rowMedia = sanitizePlayerMedia({
                id: player.id,
                email: player.email,
                nickname: player.nickname,
                name: player.name,
                photoUrl: player.photoUrl,
                avatarUrl: player.avatarUrl,
              });
              const thumbSrc = rowMedia.photoUrl || rowMedia.avatarUrl;
              return (
                <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-slate-700 bg-[#07090e] flex items-center justify-center flex-shrink-0">
                  {thumbSrc ? (
                    <Image
                      src={thumbSrc}
                      alt={player.name}
                      fill
                      className="object-contain"
                    />
                  ) : (
                    <span className="text-[10px] font-bold text-slate-400">
                      {(player.nickname || player.name || 'JG').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
              );
            })()}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-white truncate max-w-[140px]">
                  {player.name}
                </span>
                <span className="font-mono text-[10px] text-[#00e676]">
                  @{player.nickname}
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono block truncate max-w-[205px]">
                {player.email || 'Sin email'} {player.age ? `• ${player.age}a` : ''}
              </span>
              <span className="text-[10px] text-slate-500 block">
                Alta:{' '}
                <strong className="text-slate-300 font-mono">
                  {player.createdAt
                    ? new Date(player.createdAt).toLocaleDateString('es-AR')
                    : 'Fundador pre-corte'}
                </strong>
              </span>
            </div>
          </div>
        </td>

        {/* 2. Localidad & AVG */}
        <td className="py-2.5 px-2 text-slate-300">
          <span className="block text-xs">{player.city}</span>
          <span className="text-[10px] text-slate-500 block">{player.province}</span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="font-mono font-bold text-[#00e676] text-xs">
              {effectiveAvg.toFixed(1)} AVG
            </span>
            <span className="text-[9px] text-slate-500 uppercase">
              ({hasOfficialMatches ? `${officialMatchesCount} PJ` : 'Decl.'}) • {trn.primaryText}
            </span>
          </div>
        </td>

        {/* 3. Nivel & Rol */}
        <td className="py-2 px-2 min-w-[155px] space-y-1.5">
          <SelectDropdown
            size="sm"
            value={effectiveCategory}
            disabled={isBusy}
            options={LEVEL_FILTER_OPTIONS}
            onChange={(val) =>
              onPatchField(
                player,
                { category: val },
                `Nivel de ${player.nickname || player.name} actualizado a ${val}.`
              )
            }
          />
          {isIceman ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-800 text-slate-200 border border-slate-700">
              <ShieldCheck className="w-3 h-3 text-[#00e676]" /> Root Superadmin
            </span>
          ) : (
            <SelectDropdown
              size="sm"
              value={player.role || 'PLAYER'}
              disabled={isBusy}
              options={ROLE_OPTIONS}
              onChange={(val) =>
                onPatchField(
                  player,
                  { role: val },
                  `Rol de ${player.nickname || player.name} actualizado a ${val}.`
                )
              }
            />
          )}
        </td>

        {/* 4. Plan / Licencia Asignada */}
        <td className="py-2 px-2 min-w-[148px]">
          {isIceman ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#00e676]/10 text-[#00e676] border border-[#00e676]/30">
              Fundador Vitalicio ($0)
            </span>
          ) : (
            <SelectDropdown
              size="sm"
              disabled={isBusy}
              value={currentTierValue}
              options={LICENSE_TIER_OPTIONS}
              onChange={(nextTier) => onUpdateLicense(player, nextTier)}
            />
          )}
        </td>

        {/* 5. Vencimiento Editable (Estilo Deusx) */}
        <td className="py-2 px-2 min-w-[145px]">
          {resolvedLicense.isFounder ? (
            <div>
              <span className="font-mono text-xs font-bold text-[#00e676] block">
                Perpetua
              </span>
              <span className="text-[10px] text-slate-500">Sin vencimiento</span>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={expiresDraft}
                  disabled={isBusy}
                  onChange={(e) => setExpiresDraft(e.target.value)}
                  className="h-8 px-2 rounded-lg bg-[#0f1422] border border-slate-800 text-[11px] font-mono text-white focus:border-[#00e676] focus:outline-none"
                />
                {hasDateChanged && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      onUpdateLicense(
                        player,
                        currentTierValue === 'EXPIRED' ? 'ACTIVE_MONTHLY' : currentTierValue,
                        expiresDraft
                      )
                    }
                    className="h-8 px-2 rounded-lg bg-[#00e676] text-[#07090e] font-bold text-[10px] flex items-center gap-1"
                    title="Guardar nueva fecha de vencimiento"
                  >
                    <Save className="w-3 h-3" />
                  </button>
                )}
              </div>
              <span
                className={`text-[10px] font-mono block ${
                  !resolvedLicense.isLicenseActive
                    ? 'text-rose-400 font-semibold'
                    : isExpiringSoon
                    ? 'text-amber-300 font-semibold'
                    : 'text-slate-400'
                }`}
              >
                {resolvedLicense.isLicenseActive && resolvedLicense.daysRemaining !== null
                  ? `Restan ${resolvedLicense.daysRemaining} día(s)`
                  : 'Licencia vencida'}
              </span>
            </div>
          )}
        </td>

        {/* 6. Estado de Cuenta & Federativo */}
        <td className="py-2.5 px-2 whitespace-nowrap">
          <div className="space-y-1">
            {resolvedLicense.isFounder ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-[#00e676] border border-emerald-500/30">
                ✓ Vitalicia
              </span>
            ) : !resolvedLicense.isLicenseActive ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                ✕ Vencida
              </span>
            ) : isExpiringSoon ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                ⚠ Por vencer
              </span>
            ) : resolvedLicense.effectiveTier === 'TRIAL_14D' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                ⏳ Prueba 14d
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-[#00e676] border border-emerald-500/30">
                ✓ Vigente
              </span>
            )}

            <div className="text-[9px] font-bold uppercase tracking-wider">
              {status === 'ACTIVE' && <span className="text-slate-400">Fed: Activo</span>}
              {status === 'SUSPENDED' && <span className="text-amber-400">Fed: Suspendido</span>}
              {status === 'INACTIVE' && <span className="text-slate-500">Fed: Baja</span>}
              {status === 'BLOCKED' && <span className="text-rose-400">Fed: Bloqueado</span>}
            </div>
          </div>
        </td>

        {/* 7. Acciones de Cobro & Moderación */}
        <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleBilling}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors ${
                isBillingOpen
                  ? 'bg-[#00e676] text-[#07090e] border-[#00e676]'
                  : 'bg-[#0f1422] hover:bg-slate-800 text-slate-200 border-slate-700'
              }`}
              title="Abrir ficha de cobros e historial de pagos"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Pagos</span>
              {paymentsCount > 0 && (
                <span
                  className={`px-1 rounded text-[9px] font-mono ${
                    isBillingOpen
                      ? 'bg-[#07090e] text-[#00e676]'
                      : 'bg-emerald-500/20 text-[#00e676]'
                  }`}
                >
                  {paymentsCount}
                </span>
              )}
            </button>

            {!isIceman && !resolvedLicense.isFounder && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onQuickExtend30Days(player)}
                className="px-2 py-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-[#00e676] text-[10px] font-bold flex items-center gap-1"
                title="Reactivar o extender +30 días de vigencia"
              >
                <RotateCcw className="w-3 h-3" />
                <span>+30d</span>
              </button>
            )}

            {!isIceman && (
              <>
                {status !== 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => onRequestModeration(player, 'ACTIVE')}
                    className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-[#00e676]"
                    title="Reactivar jugador"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>
                )}
                {status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => onRequestModeration(player, 'SUSPENDED')}
                    className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-amber-300"
                    title="Suspender jugador"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                  </button>
                )}
                {status !== 'INACTIVE' && (
                  <button
                    type="button"
                    onClick={() => onRequestModeration(player, 'INACTIVE')}
                    className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-slate-300"
                    title="Dar de baja"
                  >
                    <UserX className="w-3.5 h-3.5" />
                  </button>
                )}
                {status !== 'BLOCKED' && (
                  <button
                    type="button"
                    onClick={() => onRequestModeration(player, 'BLOCKED')}
                    className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-rose-400"
                    title="Bloquear cuenta y email"
                  >
                    <Ban className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRequestModeration(player, 'DELETE')}
                  className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-rose-950/60 border border-slate-700 text-slate-400 hover:text-rose-300"
                  title="Eliminar definitivamente"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </td>
      </tr>

      {isBillingOpen && (
        <tr>
          <td colSpan={7} className="px-2.5 pb-3 pt-0 bg-[#080b13]">
            <SuperadminPlayerBillingPanel
              player={player}
              resolved={resolvedLicense}
              onRefresh={onRefresh}
              onFeedback={onFeedback}
              onClose={onToggleBilling}
            />
          </td>
        </tr>
      )}
    </>
  );
};
