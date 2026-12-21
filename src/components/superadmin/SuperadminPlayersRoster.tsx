'use client';

import React, { useMemo, useState } from 'react';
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
  SelectDropdown,
  MultiSelectCheckboxDropdown,
  CalmCheckboxRow,
  CalmSelectOption,
} from '@/components/ui/CalmSelect';
import { AlertTriangle, RefreshCw, Search, Users } from 'lucide-react';
import { ModerationActionType, SuperadminPlayerRow } from './SuperadminPlayerRow';

interface SuperadminPlayersRosterProps {
  players: any[];
  onRefresh: () => Promise<void> | void;
  onFeedback?: (msg: string) => void;
}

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
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLeague, setSelectedLeague] = useState('TODAS');
  const [selectedLevels, setSelectedLevels] = useState<string[]>([]);
  const [selectedAge, setSelectedAge] = useState('TODOS');
  const [selectedCountry, setSelectedCountry] = useState('TODOS');
  const [selectedProvinces, setSelectedProvinces] = useState<string[]>([]);
  const [selectedLocalities, setSelectedLocalities] = useState<string[]>([]);

  const [busyPlayerId, setBusyPlayerId] = useState<string | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{ player: any; action: ModerationActionType } | null>(null);
  const [blockEmailOnDelete, setBlockEmailOnDelete] = useState(true);

  const leagueOptions = useMemo(() => buildLeagueFilterOptions(players), [players]);
  const countryOptions = useMemo(() => buildCountryFilterOptions(players), [players]);
  const provinceOptions = useMemo(() => buildProvinceFilterOptions(players, selectedCountry), [players, selectedCountry]);
  const localityOptions = useMemo(() => buildLocalityFilterOptions(players, selectedCountry, selectedProvinces), [players, selectedCountry, selectedProvinces]);

  const filteredPlayers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return players.filter((p) => {
      if (q && !(p.name?.toLowerCase().includes(q) || p.nickname?.toLowerCase().includes(q) || p.email?.toLowerCase().includes(q) || p.city?.toLowerCase().includes(q) || p.club?.toLowerCase().includes(q))) return false;
      if (!matchesLeagueFilter(p, selectedLeague)) return false;
      const { effectiveCategory } = resolveOfficialAvgAndCategory(p);
      if (selectedLevels.length > 0 && !selectedLevels.includes(effectiveCategory)) return false;
      if (selectedAge !== 'TODOS') {
        const age = Number(p.age);
        if (selectedAge === 'SIN_EDAD') { if (!isNaN(age) && age > 0) return false; }
        else if (isNaN(age) || age <= 0) return false;
        else if (selectedAge === '18-25' && (age < 18 || age > 25)) return false;
        else if (selectedAge === '26-35' && (age < 26 || age > 35)) return false;
        else if (selectedAge === '36-45' && (age < 36 || age > 45)) return false;
        else if (selectedAge === '46+' && age < 46) return false;
      }
      if (selectedCountry !== 'TODOS' && (p.nationality || 'Argentina') !== selectedCountry && (p.countryCode || 'AR') !== selectedCountry) return false;
      if (selectedProvinces.length > 0 && !selectedProvinces.includes(p.province || 'Buenos Aires')) return false;
      if (selectedLocalities.length > 0 && !selectedLocalities.includes(p.city || 'Mar del Plata')) return false;
      return true;
    });
  }, [players, searchTerm, selectedLeague, selectedLevels, selectedAge, selectedCountry, selectedProvinces, selectedLocalities]);

  const patchPlayerField = async (player: any, payload: Record<string, any>, okMsg: string) => {
    try {
      setBusyPlayerId(player.id);
      setInlineError(null);
      const res = await fetch('/api/jugadores', { method: 'PATCH', headers: getAdminRequestHeaders(), body: JSON.stringify({ id: player.id, ...payload }) });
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

  const executeDeletePlayer = async (player: any) => {
    try {
      setBusyPlayerId(player.id);
      setInlineError(null);
      const blockFlag = blockEmailOnDelete ? '&blockEmail=1' : '';
      const res = await fetch(`/api/jugadores?id=${encodeURIComponent(player.id)}${blockFlag}`, { method: 'DELETE', headers: getAdminRequestHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || 'No se pudo eliminar la cuenta.');
      onFeedback?.(`Jugador ${player.nickname || player.name} eliminado definitivamente.`);
      setPendingAction(null);
      await onRefresh();
    } catch (err: any) {
      setInlineError(err?.message || 'Error de red al eliminar jugador.');
    } finally {
      setBusyPlayerId(null);
    }
  };

  const hasFilters = Boolean(searchTerm) || selectedLeague !== 'TODAS' || selectedLevels.length > 0 || selectedAge !== 'TODOS' || selectedCountry !== 'TODOS' || selectedProvinces.length > 0 || selectedLocalities.length > 0;

  return (
    <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-[#00e676]" />
            <span>Padrón Oficial de Jugadores &amp; Moderación</span>
          </h3>
          <p className="text-xs text-slate-400">El AVG real reemplaza al declarado desde la 1ª partida oficial. También puedes reasignar nivel, rol o estado federativo.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => onRefresh()} className="px-3 py-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5 text-[#00e676]" />
            <span>Refrescar</span>
          </button>
          <span className="px-3 py-1.5 rounded-lg bg-[#0f1422] border border-slate-800 text-slate-200 text-xs font-mono">
            {filteredPlayers.length} / {players.length}
          </span>
        </div>
      </div>

      {inlineError && <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">{inlineError}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
        <div className="lg:col-span-3">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Buscar</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Nombre, apodo, email..." className="w-full h-10 bg-[#0f1422] border border-slate-800 focus:border-slate-500 rounded-lg pl-8 pr-3 text-xs text-white" />
          </div>
        </div>
        <div className="lg:col-span-3"><SelectDropdown label="Liga / División" value={selectedLeague} onChange={setSelectedLeague} options={leagueOptions} /></div>
        <div className="lg:col-span-2"><MultiSelectCheckboxDropdown label="Nivel" values={selectedLevels} onChange={setSelectedLevels} options={LEVEL_FILTER_OPTIONS} placeholder="Todos" allSelectedLabel="Todos" maxSummaryItems={1} /></div>
        <div className="lg:col-span-2"><SelectDropdown label="Edad" value={selectedAge} onChange={setSelectedAge} options={AGE_FILTER_OPTIONS} /></div>
        <div className="lg:col-span-2"><SelectDropdown label="País" value={selectedCountry} onChange={(val) => { setSelectedCountry(val); setSelectedProvinces([]); setSelectedLocalities([]); }} options={countryOptions} /></div>
        <div className="lg:col-span-6"><MultiSelectCheckboxDropdown label="Provincia / Estado" values={selectedProvinces} onChange={(vals) => { setSelectedProvinces(vals); setSelectedLocalities([]); }} options={provinceOptions} placeholder="Todas las provincias" allSelectedLabel="Todas las provincias" searchable /></div>
        <div className="lg:col-span-6 flex items-end gap-2">
          <div className="flex-1"><MultiSelectCheckboxDropdown label="Localidad" values={selectedLocalities} onChange={setSelectedLocalities} options={localityOptions} placeholder="Todas las localidades" allSelectedLabel="Todas las localidades" searchable /></div>
          {hasFilters && (
            <button type="button" onClick={() => { setSearchTerm(''); setSelectedLeague('TODAS'); setSelectedLevels([]); setSelectedAge('TODOS'); setSelectedCountry('TODOS'); setSelectedProvinces([]); setSelectedLocalities([]); }} className="h-10 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-sky-400 hover:text-sky-300 whitespace-nowrap">Limpiar</button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              <th className="py-3 px-2.5">Jugador / Email</th>
              <th className="py-3 px-2">Localidad</th>
              <th className="py-3 px-2">AVG 501</th>
              <th className="py-3 px-2">Práctica</th>
              <th className="py-3 px-2">Nivel Oficial</th>
              <th className="py-3 px-2">Rol</th>
              <th className="py-3 px-2">Estado</th>
              <th className="py-3 px-2.5 text-right">Moderación</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filteredPlayers.map((player) => (
              <SuperadminPlayerRow
                key={player.id}
                player={player}
                isBusy={busyPlayerId === player.id}
                onPatchField={patchPlayerField}
                onRequestModeration={(pl, action) => setPendingAction({ player: pl, action })}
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
              <div className="text-white font-semibold">{pendingAction.player.name} (@{pendingAction.player.nickname})</div>
              <div className="text-slate-400 font-mono">{pendingAction.player.email || 'Sin email'}</div>
            </div>
            {pendingAction.action === 'DELETE' && pendingAction.player.email && (
              <CalmCheckboxRow checked={blockEmailOnDelete} onChange={setBlockEmailOnDelete} label={`Bloquear correo ${pendingAction.player.email} para impedir nuevo registro`} />
            )}
            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={() => setPendingAction(null)} className="px-3.5 py-2 rounded-lg bg-slate-800 text-xs text-slate-200">Cancelar</button>
              <button
                type="button"
                disabled={Boolean(busyPlayerId)}
                onClick={() => pendingAction.action === 'DELETE' ? executeDeletePlayer(pendingAction.player) : patchPlayerField(pendingAction.player, { status: pendingAction.action }, `Estado de ${pendingAction.player.nickname} cambiado a ${pendingAction.action}.`)}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white"
              >
                {busyPlayerId ? 'Procesando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
