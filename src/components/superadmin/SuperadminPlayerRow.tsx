'use client';

import React from 'react';
import Image from 'next/image';
import { resolveOfficialAvgAndCategory } from '@/lib/player-badges';
import { LEVEL_FILTER_OPTIONS, formatIsolatedTrainingSummary } from '@/lib/player-filters';
import { SelectDropdown, CalmSelectOption } from '@/components/ui/CalmSelect';
import { Ban, CheckCircle2, PauseCircle, ShieldCheck, Trash2, UserX } from 'lucide-react';

const ROLE_OPTIONS: CalmSelectOption<string>[] = [
  { value: 'PLAYER', label: 'Jugador' },
  { value: 'ADMIN', label: 'Admin Torneos' },
  { value: 'SUPERADMIN', label: 'Superadmin' },
];

export type ModerationActionType = 'ACTIVE' | 'SUSPENDED' | 'INACTIVE' | 'BLOCKED' | 'DELETE';

interface SuperadminPlayerRowProps {
  player: any;
  isBusy: boolean;
  onPatchField: (player: any, payload: Record<string, any>, okMsg: string) => void;
  onRequestModeration: (player: any, action: ModerationActionType) => void;
}

export const SuperadminPlayerRow: React.FC<SuperadminPlayerRowProps> = ({
  player,
  isBusy,
  onPatchField,
  onRequestModeration,
}) => {
  const isIceman =
    player.id === 'user-iceman-admin' ||
    player.nickname?.toUpperCase() === 'ICEMAN' ||
    player.email?.toLowerCase() === 'marianodeux@gmail.com';
  const { effectiveAvg, hasOfficialMatches, officialMatchesCount, effectiveCategory } =
    resolveOfficialAvgAndCategory(player);
  const trn = formatIsolatedTrainingSummary(player.scopedStats?.training);
  const status = player.status || 'ACTIVE';

  return (
    <tr className="hover:bg-[#0f1422]/70 transition-colors">
      <td className="py-2.5 px-2.5">
        <div className="flex items-center gap-2.5">
          <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-slate-700 bg-[#07090e] flex-shrink-0">
            <Image src={player.photoUrl || '/images/iceman-perfil.png'} alt={player.name} fill className="object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-white truncate max-w-[140px]">{player.name}</span>
              <span className="font-mono text-[10px] text-[#00e676]">@{player.nickname}</span>
            </div>
            <span className="text-[10px] text-slate-400 font-mono block truncate max-w-[200px]">
              {player.email || 'Sin email'} {player.age ? `• ${player.age}a` : ''}
            </span>
          </div>
        </div>
      </td>
      <td className="py-2.5 px-2 text-slate-300">
        <span className="block">{player.city}</span>
        <span className="text-[10px] text-slate-500">{player.province}</span>
      </td>
      <td className="py-2.5 px-2">
        <span className="font-mono font-bold text-[#00e676] text-sm block">{effectiveAvg.toFixed(1)}</span>
        <span className="text-[9px] text-slate-500 uppercase">
          {hasOfficialMatches ? `Oficial (${officialMatchesCount} PJ)` : 'Declarado'}
        </span>
      </td>
      <td className="py-2.5 px-2 font-mono text-[11px] text-slate-400">{trn.primaryText}</td>
      <td className="py-2.5 px-2 min-w-[150px]">
        <SelectDropdown
          size="sm"
          value={effectiveCategory}
          disabled={isBusy}
          options={LEVEL_FILTER_OPTIONS}
          onChange={(val) =>
            onPatchField(player, { category: val }, `Nivel de ${player.nickname || player.name} actualizado a ${val}.`)
          }
        />
      </td>
      <td className="py-2.5 px-2 min-w-[140px]">
        {isIceman ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-800 text-slate-200 border border-slate-700">
            <ShieldCheck className="w-3 h-3 text-[#00e676]" /> Root
          </span>
        ) : (
          <SelectDropdown
            size="sm"
            value={player.role || 'PLAYER'}
            disabled={isBusy}
            options={ROLE_OPTIONS}
            onChange={(val) =>
              onPatchField(player, { role: val }, `Rol de ${player.nickname || player.name} actualizado a ${val}.`)
            }
          />
        )}
      </td>
      <td className="py-2.5 px-2 text-[10px] font-bold">
        {status === 'ACTIVE' && <span className="text-[#00e676]">ACTIVO</span>}
        {status === 'SUSPENDED' && <span className="text-amber-400">SUSPENDIDO</span>}
        {status === 'INACTIVE' && <span className="text-slate-400">BAJA</span>}
        {status === 'BLOCKED' && <span className="text-rose-400">BLOQUEADO</span>}
      </td>
      <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
        {isIceman ? (
          <span className="text-[10px] text-slate-500">Protegido</span>
        ) : (
          <div className="inline-flex items-center gap-1">
            {status !== 'ACTIVE' && (
              <button type="button" onClick={() => onRequestModeration(player, 'ACTIVE')} className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-[#00e676]" title="Reactivar">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </button>
            )}
            {status === 'ACTIVE' && (
              <button type="button" onClick={() => onRequestModeration(player, 'SUSPENDED')} className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-amber-300" title="Suspender">
                <PauseCircle className="w-3.5 h-3.5" />
              </button>
            )}
            {status !== 'INACTIVE' && (
              <button type="button" onClick={() => onRequestModeration(player, 'INACTIVE')} className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-slate-300" title="Dar de baja">
                <UserX className="w-3.5 h-3.5" />
              </button>
            )}
            {status !== 'BLOCKED' && (
              <button type="button" onClick={() => onRequestModeration(player, 'BLOCKED')} className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-rose-400" title="Bloquear cuenta y email">
                <Ban className="w-3.5 h-3.5" />
              </button>
            )}
            <button type="button" onClick={() => onRequestModeration(player, 'DELETE')} className="p-1.5 rounded-lg bg-[#0f1422] hover:bg-rose-950/60 border border-slate-700 text-slate-400 hover:text-rose-300" title="Eliminar definitivamente">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </td>
    </tr>
  );
};
