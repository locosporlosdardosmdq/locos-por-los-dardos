'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getAdminRequestHeaders } from '@/lib/client-auth';
import { getCountryFlag } from '@/lib/constants';
import { SelectDropdown, CalmSelectOption } from '@/components/ui/CalmSelect';
import { RegionalAssociation, RegionalAssociationStatus } from '@/lib/types';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  PauseCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

interface SuperadminAssociationsPanelProps {
  players: any[];
  onRefreshPlayers: () => Promise<void> | void;
  onFeedback?: (msg: string) => void;
}

export const SuperadminAssociationsPanel: React.FC<
  SuperadminAssociationsPanelProps
> = ({ players, onRefreshPlayers, onFeedback }) => {
  const [associations, setAssociations] = useState<RegionalAssociation[]>([]);
  const [loading, setLoading] = useState(true);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const loadAllAssociations = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/asociaciones?all=true', {
        headers: getAdminRequestHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.associations)) {
          setAssociations(data.associations);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllAssociations();
  }, [loadAllAssociations]);

  const playerOptions: CalmSelectOption<string>[] = useMemo(
    () => [
      { value: '', label: 'Sin administrador asignado...' },
      ...players.map((p) => ({
        value: String(p.id),
        label: `${p.name || p.fullName} (@${p.nickname})`,
        description: `${p.email || 'Sin email'} • ${p.city || ''}`,
      })),
    ],
    [players]
  );

  const kpis = useMemo(() => {
    let approved = 0;
    let pending = 0;
    let suspended = 0;
    for (const a of associations) {
      if (a.status === 'APPROVED') approved++;
      else if (a.status === 'PENDING_APPROVAL') pending++;
      else suspended++;
    }
    return { approved, pending, suspended };
  }, [associations]);

  const handleReview = async (
    assoc: RegionalAssociation,
    updates: {
      status?: RegionalAssociationStatus;
      adminPlayerId?: string;
      deleteAssociation?: boolean;
    }
  ) => {
    try {
      setBusySlug(assoc.slug);
      const res = await fetch('/api/asociaciones', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAdminRequestHeaders(),
        },
        body: JSON.stringify({
          action: 'REVIEW_ASSOCIATION',
          slug: assoc.slug,
          ...updates,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Error al actualizar asociación.');
      }
      await loadAllAssociations();
      if (updates.adminPlayerId) {
        await onRefreshPlayers();
      }
      onFeedback?.(
        updates.deleteAssociation
          ? `Asociación ${assoc.name} eliminada.`
          : `Asociación ${assoc.name} actualizada.`
      );
    } catch (err: any) {
      onFeedback?.(err?.message || 'Error procesando asociación.');
    } finally {
      setBusySlug(null);
    }
  };

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://locosporlosdardos.com.ar';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#00e676]">
            Etapa 5B • Expansión Internacional Federada
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-white mt-0.5 flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#00e676]" />
            <span>Asociaciones Regionales &amp; Administradores (`ASSOCIATION_ADMIN`)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Aprueba solicitudes recibidas en `/asociacion/solicitar`, asigna su Administrador General y comparte su acceso `/a/[slug]`. Darderos Mar del Plata permanece blindada por defecto.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/asociacion/solicitar"
            target="_blank"
            className="px-3 py-2 rounded-xl bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#00e676]" />
            <span>Formulario Público</span>
          </Link>
          <button
            type="button"
            onClick={loadAllAssociations}
            className="px-3 py-2 rounded-xl bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#00e676]" />
            <span>Refrescar</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-[#0f1422] border border-slate-800 p-4 rounded-2xl">
          <span className="text-2xl font-black font-mono text-[#00e676]">
            {kpis.approved}
          </span>
          <span className="text-xs text-slate-400 block mt-0.5">
            Asociaciones Aprobadas Activas
          </span>
        </div>
        <div className="bg-[#0f1422] border border-amber-500/25 p-4 rounded-2xl">
          <span className="text-2xl font-black font-mono text-amber-300">
            {kpis.pending}
          </span>
          <span className="text-xs text-slate-400 block mt-0.5">
            Solicitudes Pendientes (`PENDING`)
          </span>
        </div>
        <div className="bg-[#0f1422] border border-slate-800 p-4 rounded-2xl">
          <span className="text-2xl font-black font-mono text-rose-400">
            {kpis.suspended}
          </span>
          <span className="text-xs text-slate-400 block mt-0.5">
            Suspendidas
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="p-6 rounded-2xl bg-[#0f1422] border border-slate-800 text-xs text-slate-400 text-center">
            Consultando padrón de asociaciones...
          </div>
        ) : (
          associations.map((assoc) => {
            const isFounder = Boolean(assoc.isFounderDefault);
            const isBusy = busySlug === assoc.slug;
            const shareUrl = isFounder
              ? `${origin}/asociacion`
              : `${origin}/a/${assoc.slug}`;

            return (
              <div
                key={assoc.slug}
                className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-black text-white">
                      {getCountryFlag(assoc.countryCode)} {assoc.name}
                    </span>
                    {isFounder ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-[#00e676] border border-emerald-500/30">
                        Sede Fundadora Principal (Protegida)
                      </span>
                    ) : assoc.status === 'APPROVED' ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-[#00e676] border border-emerald-500/30">
                        ✓ Aprobada
                      </span>
                    ) : assoc.status === 'PENDING_APPROVAL' ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        ⏳ Pendiente de Aprobación
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                        Suspendida
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-slate-400">
                      {isFounder ? '/asociacion (por defecto)' : `/a/${assoc.slug}`}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 flex flex-wrap items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-[#00e676]" />
                    <span>{assoc.venueName}</span>
                    <span className="text-slate-500">•</span>
                    <span>
                      {assoc.city}, {assoc.regionOrProvince} ({assoc.country})
                    </span>
                    <span className="text-slate-500">•</span>
                    <span>Idioma: {assoc.defaultLocale.toUpperCase()}</span>
                  </p>

                  {!isFounder && (
                    <p className="text-[11px] text-slate-400">
                      Solicitante:{' '}
                      <strong className="text-slate-200">{assoc.applicantName}</strong> (
                      {assoc.applicantEmail}
                      {assoc.applicantPhone ? ` • ${assoc.applicantPhone}` : ''})
                    </p>
                  )}
                </div>

                {isFounder ? (
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <ShieldCheck className="w-4 h-4 text-[#00e676]" />
                    <span>Administrada exclusivamente por Mariano Deux (ICEMAN)</span>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 lg:w-[460px]">
                    <div className="flex-1 min-w-[210px]">
                      <SelectDropdown
                        size="sm"
                        disabled={isBusy}
                        value={assoc.adminPlayerId || ''}
                        options={playerOptions}
                        placeholder="Designar ASSOCIATION_ADMIN..."
                        onChange={(playerId) =>
                          handleReview(assoc, { adminPlayerId: playerId })
                        }
                      />
                    </div>

                    <div className="flex items-center gap-1.5 justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(shareUrl);
                          setCopiedSlug(assoc.slug);
                          setTimeout(() => setCopiedSlug(null), 1800);
                        }}
                        className="p-2 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-slate-300"
                        title="Copiar link regional /a/slug"
                      >
                        {copiedSlug === assoc.slug ? (
                          <Check className="w-3.5 h-3.5 text-[#00e676]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {assoc.status !== 'APPROVED' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReview(assoc, { status: 'APPROVED' })}
                          className="px-3 py-1.5 rounded-lg bg-[#00e676] hover:bg-[#00c853] text-[#07090e] font-black text-xs flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Aprobar</span>
                        </button>
                      )}

                      {assoc.status === 'APPROVED' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReview(assoc, { status: 'SUSPENDED' })}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-amber-300 font-bold text-xs flex items-center gap-1"
                        >
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Suspender</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleReview(assoc, { deleteAssociation: true })
                        }
                        className="p-2 rounded-lg bg-[#0f1422] hover:bg-rose-950/60 border border-slate-700 text-slate-400 hover:text-rose-300"
                        title="Eliminar solicitud/asociación"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
