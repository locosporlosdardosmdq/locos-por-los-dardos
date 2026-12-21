'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MOCK_CURRENT_USER, getCountryFlag } from '@/lib/constants';
import {
  getCurrentPlayerProfile,
  getStoredTournaments,
  saveCurrentPlayerProfile,
} from '@/lib/storage';
import { useI18n } from '@/lib/i18n';
import {
  FOUNDER_ASSOCIATION_ID,
  canUserManageThisAssociation,
  saveReferralAssociationContext,
} from '@/lib/associations';
import { PlayerProfile, RegionalAssociation, Tournament } from '@/lib/types';
import { RegionalAssociationAdminEditor } from './RegionalAssociationAdminEditor';
import {
  Building2,
  Check,
  Copy,
  CreditCard,
  MapPin,
  Plus,
  QrCode,
  ShieldCheck,
  Target,
  Trophy,
  UserPlus,
} from 'lucide-react';

interface RegionalAssociationPortalClientProps {
  slug: string;
}

export const RegionalAssociationPortalClient: React.FC<
  RegionalAssociationPortalClientProps
> = ({ slug }) => {
  const router = useRouter();
  const { setLocale } = useI18n();
  const [association, setAssociation] = useState<RegionalAssociation | null>(null);
  const [loading, setLoading] = useState(true);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [currentUser, setCurrentUser] = useState<PlayerProfile>(() =>
    getCurrentPlayerProfile(MOCK_CURRENT_USER)
  );
  const [copiedPayment, setCopiedPayment] = useState(false);
  const [joinedFeedback, setJoinedFeedback] = useState<string | null>(null);

  useEffect(() => {
    const clean = slug.trim().toLowerCase();
    if (clean === FOUNDER_ASSOCIATION_ID) {
      router.replace('/asociacion');
      return;
    }

    setCurrentUser(getCurrentPlayerProfile(MOCK_CURRENT_USER));

    Promise.all([
      fetch(`/api/asociaciones?slug=${encodeURIComponent(clean)}`).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch('/api/torneos')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([asocData, tourneyData]) => {
      const found: RegionalAssociation | null = asocData?.association || null;
      if (found) {
        setAssociation(found);
        // Preseleccionar idioma oficial de la asociación (PT-BR / EN / ES) y guardar referral para registro
        setLocale(found.defaultLocale);
        saveReferralAssociationContext({
          slug: found.slug,
          name: found.name,
          country: found.country,
          countryCode: found.countryCode,
          regionOrProvince: found.regionOrProvince,
          city: found.city,
        });
      }
      if (Array.isArray(tourneyData?.tournaments)) {
        setTournaments(tourneyData.tournaments);
      } else {
        setTournaments(getStoredTournaments());
      }
      setLoading(false);
    });
  }, [slug, router, setLocale]);

  const canManage = useMemo(
    () => canUserManageThisAssociation(currentUser, association),
    [currentUser, association]
  );

  const associationTournaments = useMemo(() => {
    if (!association) return [];
    return tournaments.filter(
      (t) =>
        t.associationSlug === association.slug ||
        t.associationId === association.id ||
        t.associationId === association.slug
    );
  }, [tournaments, association]);

  const handleAffiliateCurrentUser = async () => {
    if (!association) return;
    if (!currentUser?.isProfileComplete || !currentUser?.email) {
      router.push('/perfil');
      return;
    }
    const updatedProfile: PlayerProfile = {
      ...currentUser,
      primaryAssociationId: association.slug,
      club: association.name,
    };
    saveCurrentPlayerProfile(updatedProfile);
    setCurrentUser(updatedProfile);
    await fetch('/api/jugadores', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: currentUser.id,
        club: association.name,
        primaryAssociationId: association.slug,
      }),
    }).catch(() => {});
    setJoinedFeedback(`Tu perfil quedó vinculado a ${association.name}.`);
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center text-xs text-slate-400">
        Cargando sede federada...
      </div>
    );
  }

  if (!association) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center space-y-4">
        <div className="bg-[#0f1422] border border-slate-800 rounded-2xl p-6 space-y-3">
          <h1 className="text-lg font-bold text-white">
            Asociación no encontrada o pendiente de aprobación
          </h1>
          <p className="text-xs text-slate-400">
            El enlace <code className="font-mono text-slate-300">/a/{slug}</code> no
            corresponde a una entidad activa aprobada.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-white"
            >
              Ir al Inicio
            </Link>
            <Link
              href="/asociacion/solicitar"
              className="px-4 py-2 rounded-xl bg-[#00e676] text-xs font-black text-[#07090e]"
            >
              Postular Asociación
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isAlreadyLinked =
    currentUser?.primaryAssociationId === association.slug ||
    currentUser?.managedAssociationId === association.slug;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Encabezado Institucional Regional */}
      <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={association.logoUrl || '/logos/logo-mdq.png'}
            alt={association.name}
            className="w-16 h-16 rounded-2xl bg-[#07090e] border border-slate-800 object-contain p-2 flex-shrink-0"
          />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#00e676]/15 text-[#00e676] border border-[#00e676]/30">
                {getCountryFlag(association.countryCode)} Sede Regional Aprobada •{' '}
                {association.country}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                /a/{association.slug}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              {association.name}
            </h1>
            <p className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-slate-200 font-semibold">
                <Building2 className="w-3.5 h-3.5 text-[#00e676]" />
                {association.venueName}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {association.city}, {association.regionOrProvince}
              </span>
              {association.boardsCount && (
                <>
                  <span>•</span>
                  <span>{association.boardsCount} dianas físicas</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canManage && (
            <Link
              href="/torneos/nuevo"
              className="px-4 py-2.5 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-[#07090e] font-black text-xs flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Crear Torneo / Liga Local</span>
            </Link>
          )}
          {!isAlreadyLinked ? (
            <button
              type="button"
              onClick={handleAffiliateCurrentUser}
              className="px-4 py-2.5 rounded-xl bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-white font-bold text-xs flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4 text-[#00e676]" />
              <span>
                {currentUser?.isProfileComplete
                  ? 'Vincularme a esta Asociación'
                  : 'Registrarme en esta Asociación'}
              </span>
            </button>
          ) : (
            <span className="px-3.5 py-2 rounded-xl bg-[#0f1422] border border-emerald-500/30 text-[#00e676] text-xs font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Mi Asociación Activa</span>
            </span>
          )}
        </div>
      </section>

      {joinedFeedback && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-[#00e676] font-semibold">
          {joinedFeedback}
        </div>
      )}

      {/* Panel Inline exclusivo para su ASSOCIATION_ADMIN o SUPERADMIN */}
      {canManage && (
        <RegionalAssociationAdminEditor
          association={association}
          currentUser={currentUser}
          onUpdated={setAssociation}
        />
      )}

      {/* Cartelera de Torneos y Ligas Locales de esta Asociación */}
      <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#00e676]" />
              <span>Torneos y Ligas Locales — {association.name}</span>
            </h2>
            <p className="text-xs text-slate-400">
              Competencias oficiales organizadas en {association.venueName} (100% independientes del Ranking Nacional Argentino).
            </p>
          </div>
          {association.boardsCount && association.boardsCount > 0 && (
            <Link
              href={`/a/${association.slug}/diana/1`}
              className="text-xs font-semibold text-slate-300 hover:text-[#00e676] flex items-center gap-1.5"
            >
              <QrCode className="w-3.5 h-3.5 text-[#00e676]" />
              <span>Estación QR Diana 1..{association.boardsCount}</span>
            </Link>
          )}
        </div>

        {associationTournaments.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <Target className="w-7 h-7 text-slate-600 mx-auto" />
            <p className="text-xs text-slate-400">
              Aún no hay torneos publicados en esta asociación.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {associationTournaments.map((t) => (
              <Link
                key={t.id}
                href={`/torneos/${t.id}`}
                className="p-4 rounded-xl bg-[#0f1422] hover:bg-slate-800/80 border border-slate-800 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-[#00e676] block">
                    {t.competitionMode === 'LOCAL_LEAGUE' ? 'Liga Local' : 'Torneo Oficial'} •{' '}
                    {t.type}
                  </span>
                  <h3 className="text-sm font-bold text-white truncate">{t.title}</h3>
                  <span className="text-[11px] text-slate-400 block">
                    {t.venueName} • {new Date(t.startDate).toLocaleDateString('es-AR')}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#07090e] border border-slate-800 text-[11px] font-bold text-slate-200 whitespace-nowrap">
                  Ver llave →
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Autoridades Locales & Datos de Inscripción de Torneos Locales */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#00e676]" />
            <span>Comisión &amp; Referentes Locales</span>
          </h3>
          {association.authorities && association.authorities.length > 0 ? (
            <div className="space-y-2">
              {association.authorities.map((auth) => (
                <div
                  key={auth.id}
                  className="p-3 rounded-xl bg-[#0f1422] border border-slate-800 flex items-center justify-between text-xs"
                >
                  <span className="font-bold text-white">{auth.name}</span>
                  <span className="text-[#00e676] font-semibold">{auth.roleTitle}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Responsable general:{' '}
              <strong className="text-white">
                {association.adminName || association.applicantName}
              </strong>
            </p>
          )}
        </section>

        <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#00e676]" />
            <span>Pago Local de Inscripciones a Torneos</span>
          </h3>
          {association.localPaymentInfo?.accountIdentifier ? (
            <div className="p-3.5 rounded-xl bg-[#0f1422] border border-slate-800 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">
                  {association.localPaymentInfo.methodLabel}:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      association.localPaymentInfo?.accountIdentifier || ''
                    );
                    setCopiedPayment(true);
                    setTimeout(() => setCopiedPayment(false), 1800);
                  }}
                  className="font-mono font-bold text-[#00e676] flex items-center gap-1"
                >
                  <span>{association.localPaymentInfo.accountIdentifier}</span>
                  {copiedPayment ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <div className="text-slate-300">
                Titular: <strong>{association.localPaymentInfo.holderName}</strong>
                {association.localPaymentInfo.bankOrProvider
                  ? ` • ${association.localPaymentInfo.bankOrProvider}`
                  : ''}
              </div>
              {association.localPaymentInfo.notes && (
                <p className="text-[11px] text-slate-400 pt-1">
                  {association.localPaymentInfo.notes}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Consulta en mesa de control de {association.venueName} los datos locales para abonar inscripciones a torneos del club.
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
