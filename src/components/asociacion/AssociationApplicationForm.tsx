'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { COUNTRIES, MOCK_CURRENT_USER } from '@/lib/constants';
import { getCurrentPlayerProfile } from '@/lib/storage';
import { SelectDropdown, CalmSelectOption } from '@/components/ui/CalmSelect';
import {
  isReservedAssociationSlug,
  resolveLocaleForCountryCode,
  sanitizeAssociationSlug,
} from '@/lib/associations';
import { ArrowLeft, Building2, CheckCircle2, Globe, Send } from 'lucide-react';

const LOCALE_SELECT_OPTIONS: CalmSelectOption<'es' | 'en' | 'pt-BR'>[] = [
  { value: 'es', label: 'Español (ES)' },
  { value: 'pt-BR', label: 'Português (PT-BR)' },
  { value: 'en', label: 'English (EN)' },
];

const BOARDS_OPTIONS: CalmSelectOption<string>[] = [2, 3, 4, 5, 6, 8, 10, 12, 16].map(
  (n) => ({
    value: String(n),
    label: `${n} dianas físicas en sede`,
  })
);

export const AssociationApplicationForm: React.FC = () => {
  const [name, setName] = useState('');
  const [slugDraft, setSlugDraft] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [countryCode, setCountryCode] = useState('BR');
  const [regionOrProvince, setRegionOrProvince] = useState('');
  const [city, setCity] = useState('');
  const [defaultLocale, setDefaultLocale] = useState<'es' | 'en' | 'pt-BR'>('pt-BR');
  const [venueName, setVenueName] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [boardsCount, setBoardsCount] = useState('4');
  const [logoUrl, setLogoUrl] = useState('');
  const [description, setDescription] = useState('');

  const [applicantName, setApplicantName] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');
  const [applicantPhone, setApplicantPhone] = useState('');
  const [applicantPlayerId, setApplicantPlayerId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedSlug, setSubmittedSlug] = useState<string | null>(null);

  useEffect(() => {
    const u = getCurrentPlayerProfile(MOCK_CURRENT_USER);
    if (u && u.isProfileComplete) {
      setApplicantName(u.fullName || u.nickname || '');
      setApplicantEmail(u.email || '');
      setApplicantPhone(u.phone || '');
      setApplicantPlayerId(u.id || '');
      if (u.countryCode) {
        setCountryCode(u.countryCode);
        setDefaultLocale(resolveLocaleForCountryCode(u.countryCode));
      }
      if (u.province) setRegionOrProvince(u.province);
      if (u.city) setCity(u.city);
    }
  }, []);

  const countryOptions: CalmSelectOption<string>[] = useMemo(
    () =>
      COUNTRIES.map((c) => ({
        value: c.code,
        label: `${c.flag} ${c.name} (${c.code})`,
      })),
    []
  );

  const selectedCountryName = useMemo(
    () => COUNTRIES.find((c) => c.code === countryCode)?.name || countryCode,
    [countryCode]
  );

  const cleanSlug = useMemo(
    () => sanitizeAssociationSlug(slugDraft || name),
    [slugDraft, name]
  );

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEditedManually) {
      setSlugDraft(sanitizeAssociationSlug(val));
    }
  };

  const handleCountryChange = (code: string) => {
    setCountryCode(code);
    setDefaultLocale(resolveLocaleForCountryCode(code));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!cleanSlug || cleanSlug.length < 3 || isReservedAssociationSlug(cleanSlug)) {
      setErrorMsg(
        'Elige otro identificador URL (slug): debe tener al menos 3 letras y no usar nombres reservados.'
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch('/api/asociaciones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SUBMIT_APPLICATION',
          name,
          slug: cleanSlug,
          country: selectedCountryName,
          countryCode,
          regionOrProvince,
          city,
          defaultLocale,
          venueName,
          venueAddress,
          boardsCount: Number(boardsCount) || 4,
          logoUrl,
          description,
          applicantName,
          applicantEmail,
          applicantPhone,
          applicantPlayerId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'No se pudo enviar la solicitud.');
      }
      setSubmittedSlug(data.slug);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error de conexión al enviar la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedSlug) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-[#0f1422] border border-slate-800 rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#00e676]/15 border border-[#00e676]/30 text-[#00e676] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 rounded-full inline-block">
            Estado: Pendiente de Aprobación
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-white">
            Solicitud recibida para {name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Tu postulación quedó registrada bajo revisión de{' '}
            <strong className="text-white">Superadmin</strong>. Una vez aprobada, se
            activará tu acceso regional exclusivo{' '}
            <code className="px-1.5 py-0.5 rounded bg-[#07090e] border border-slate-800 text-[#00e676] font-mono">
              /a/{submittedSlug}
            </code>{' '}
            y tu rol <strong className="text-white">Administrador de Asociación</strong>{' '}
            para gestionar tu sede, ligas locales y dianas QR.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/asociacion"
              className="px-4 py-2.5 rounded-xl bg-[#07090e] hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200"
            >
              Volver a Asociación
            </Link>
            <Link
              href="/torneos"
              className="px-4 py-2.5 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-xs font-black text-[#07090e]"
            >
              Explorar Torneos
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/asociacion"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a Asociación</span>
        </Link>
        <span className="text-[11px] font-bold text-[#00e676] flex items-center gap-1.5">
          <Globe className="w-3.5 h-3.5" />
          <span>Red Internacional de Sedes &amp; Ligas</span>
        </span>
      </div>

      <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-6 space-y-2">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-[#00e676]/15 border border-[#00e676]/30 text-[#00e676]">
            <Building2 className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              Postular Asociación o Club Regional
            </h1>
            <p className="text-xs text-slate-400">
              Solicita el alta oficial de tu liga o club (Argentina, Brasil, Chile, Uruguay, España y resto del mundo) con portal propio, dianas QR de pared y gestión autónoma de ligas locales.
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Nombre oficial de la Asociación o Liga *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Ej: Liga Paulista de Dardos"
              className="w-full h-10 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white focus:border-[#00e676] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Enlace directo exclusivo (`/a/...`) *
            </label>
            <div className="flex items-center h-10 rounded-lg bg-[#0f1422] border border-slate-800 px-3 text-xs">
              <span className="text-slate-500 font-mono mr-1">/a/</span>
              <input
                type="text"
                required
                value={slugDraft}
                onChange={(e) => {
                  setSlugEditedManually(true);
                  setSlugDraft(sanitizeAssociationSlug(e.target.value));
                }}
                placeholder="liga-paulista"
                className="w-full bg-transparent font-mono text-[#00e676] focus:outline-none"
              />
            </div>
          </div>

          <SelectDropdown
            label="País *"
            value={countryCode}
            options={countryOptions}
            onChange={handleCountryChange}
          />

          <SelectDropdown
            label="Idioma predeterminado al ingresar"
            value={defaultLocale}
            options={LOCALE_SELECT_OPTIONS}
            onChange={setDefaultLocale}
          />

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Provincia / Estado / Región *
            </label>
            <input
              type="text"
              required
              value={regionOrProvince}
              onChange={(e) => setRegionOrProvince(e.target.value)}
              placeholder="Ej: São Paulo / Región Metropolitana / Córdoba"
              className="w-full h-10 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Ciudad / Localidad *
            </label>
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ej: São Paulo"
              className="w-full h-10 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Sede física principal o Club *
            </label>
            <input
              type="text"
              required
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              placeholder="Ej: St. John's Irish Pub / Club Central"
              className="w-full h-10 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
            />
          </div>

          <SelectDropdown
            label="Dianas instaladas en sede"
            value={boardsCount}
            options={BOARDS_OPTIONS}
            onChange={setBoardsCount}
          />

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Dirección de la sede (opcional)
            </label>
            <input
              type="text"
              value={venueAddress}
              onChange={(e) => setVenueAddress(e.target.value)}
              placeholder="Calle, número y barrio"
              className="w-full h-10 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              URL del Escudo / Logo PNG (opcional)
            </label>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://.../escudo-club.png"
              className="w-full h-10 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Reseña de la asociación y actividad habitual
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Frecuencia de torneos, cantidad estimada de jugadores activos y modalidad..."
              className="w-full p-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Responsable / Presidente *
            </label>
            <input
              type="text"
              required
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              placeholder="Nombre y apellido"
              className="w-full h-10 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Email del administrador *
            </label>
            <input
              type="email"
              required
              value={applicantEmail}
              onChange={(e) => setApplicantEmail(e.target.value)}
              placeholder="contacto@liga.com"
              className="w-full h-10 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              WhatsApp de contacto
            </label>
            <input
              type="text"
              value={applicantPhone}
              onChange={(e) => setApplicantPhone(e.target.value)}
              placeholder="+55 11 99999-9999"
              className="w-full h-10 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white focus:border-slate-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-800">
          <p className="text-[11px] text-slate-400">
            La entidad permanece oculta (`PENDING_APPROVAL`) hasta su validación oficial por Superadmin.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-[#00e676] hover:bg-[#00c853] disabled:opacity-50 text-[#07090e] font-black text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Enviando postulación...' : 'Enviar Solicitud de Alta'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
