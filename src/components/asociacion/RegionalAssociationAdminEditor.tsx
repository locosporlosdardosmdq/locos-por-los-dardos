'use client';

import React, { useState } from 'react';
import { getAdminRequestHeaders } from '@/lib/client-auth';
import { AssociationAuthority, PlayerProfile, RegionalAssociation } from '@/lib/types';
import { isUserSuperAdmin } from '@/lib/constants';
import { Plus, Save, Trash2 } from 'lucide-react';

interface RegionalAssociationAdminEditorProps {
  association: RegionalAssociation;
  currentUser: PlayerProfile;
  onUpdated: (updated: RegionalAssociation) => void;
}

export const RegionalAssociationAdminEditor: React.FC<
  RegionalAssociationAdminEditorProps
> = ({ association, currentUser, onUpdated }) => {
  const [open, setOpen] = useState(false);
  const [shortName, setShortName] = useState(association.shortName || association.name);
  const [venueName, setVenueName] = useState(association.venueName);
  const [venueAddress, setVenueAddress] = useState(association.venueAddress || '');
  const [boardsCount, setBoardsCount] = useState(String(association.boardsCount || 4));
  const [logoUrl, setLogoUrl] = useState(association.logoUrl || '');
  const [description, setDescription] = useState(association.description || '');

  // Pago local de inscripciones a torneos de su asociación (PIX / IBAN / Alias) separado de plataforma
  const [methodLabel, setMethodLabel] = useState(
    association.localPaymentInfo?.methodLabel || 'PIX / Transferencia Local'
  );
  const [accountIdentifier, setAccountIdentifier] = useState(
    association.localPaymentInfo?.accountIdentifier || ''
  );
  const [holderName, setHolderName] = useState(
    association.localPaymentInfo?.holderName || association.name
  );
  const [bankOrProvider, setBankOrProvider] = useState(
    association.localPaymentInfo?.bankOrProvider || ''
  );
  const [whatsappContact, setWhatsappContact] = useState(
    association.localPaymentInfo?.whatsappContact || ''
  );
  const [paymentNotes, setPaymentNotes] = useState(
    association.localPaymentInfo?.notes || ''
  );

  // Comisión Directiva propia
  const [authorities, setAuthorities] = useState<AssociationAuthority[]>(
    association.authorities || []
  );
  const [newAuthName, setNewAuthName] = useState('');
  const [newAuthRole, setNewAuthRole] = useState('Presidente');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleAddAuthority = () => {
    if (!newAuthName.trim() || !newAuthRole.trim()) return;
    const next: AssociationAuthority = {
      id: `auth-${Date.now()}`,
      scope: 'MDQ',
      name: newAuthName.trim(),
      roleTitle: newAuthRole.trim(),
      photoUrl: association.logoUrl || '/logos/logo-mdq.png',
      club: association.name,
      city: association.city,
      province: association.regionOrProvince,
      orderIndex: authorities.length + 1,
    };
    setAuthorities((prev) => [...prev, next]);
    setNewAuthName('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setFeedback(null);
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(isUserSuperAdmin(currentUser) ? getAdminRequestHeaders() : {}),
      };
      const res = await fetch('/api/asociaciones', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'UPDATE_OWN_ASSOCIATION',
          slug: association.slug,
          actorPlayerId: currentUser.id,
          actorEmail: currentUser.email,
          updates: {
            shortName,
            venueName,
            venueAddress,
            boardsCount: Number(boardsCount) || 4,
            logoUrl,
            description,
            localPaymentInfo: {
              methodLabel,
              accountIdentifier,
              holderName,
              bankOrProvider,
              whatsappContact,
              notes: paymentNotes,
            },
            authorities,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Error al guardar ficha institucional.');
      }
      onUpdated(data.association);
      setFeedback('Ficha institucional actualizada correctamente.');
    } catch (err: any) {
      setFeedback(err?.message || 'Error guardando cambios.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#0f1422] transition-colors"
      >
        <div>
          <span className="text-xs font-bold text-[#00e676] uppercase tracking-wider block">
            Administración de Asociación (`ASSOCIATION_ADMIN`)
          </span>
          <span className="text-xs text-slate-400">
            Editar sede física, escudo, autoridades locales y datos de cobro de torneos (PIX / IBAN / Alias).
          </span>
        </div>
        <span className="text-xs font-bold text-slate-200">
          {open ? 'Ocultar ▴' : 'Configurar Sede ▾'}
        </span>
      </button>

      {open && (
        <form onSubmit={handleSave} className="p-5 border-t border-slate-800 space-y-5">
          {feedback && (
            <div className="p-3 rounded-xl bg-[#0f1422] border border-slate-700 text-xs text-[#00e676]">
              {feedback}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Nombre corto menú</label>
              <input
                type="text"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Sede física oficial</label>
              <input
                type="text"
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Dianas en sala</label>
              <input
                type="number"
                min={1}
                max={32}
                value={boardsCount}
                onChange={(e) => setBoardsCount(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Dirección sede</label>
              <input
                type="text"
                value={venueAddress}
                onChange={(e) => setVenueAddress(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-300 mb-1">URL Escudo / Logo PNG</label>
              <input
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs text-slate-300 mb-1">Descripción institucional</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-3">
            <h4 className="text-xs font-bold text-white">
              Datos Locales para Inscripción a Torneos (PIX / IBAN / Transferencia del Club)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={methodLabel}
                onChange={(e) => setMethodLabel(e.target.value)}
                placeholder="Medio (ej: PIX / IBAN / Alias)"
                className="h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
              <input
                type="text"
                value={accountIdentifier}
                onChange={(e) => setAccountIdentifier(e.target.value)}
                placeholder="Chave PIX / IBAN / Alias"
                className="h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs font-mono text-white"
              />
              <input
                type="text"
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder="Titular de la cuenta"
                className="h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
              <input
                type="text"
                value={bankOrProvider}
                onChange={(e) => setBankOrProvider(e.target.value)}
                placeholder="Banco o entidad"
                className="h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
              <input
                type="text"
                value={whatsappContact}
                onChange={(e) => setWhatsappContact(e.target.value)}
                placeholder="WhatsApp comprobantes"
                className="h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
              <input
                type="text"
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                placeholder="Nota para jugadores inscriptos"
                className="h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-2.5">
            <h4 className="text-xs font-bold text-white">Autoridades de la Asociación</h4>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newAuthRole}
                onChange={(e) => setNewAuthRole(e.target.value)}
                placeholder="Cargo (ej. Presidente)"
                className="h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white"
              />
              <input
                type="text"
                value={newAuthName}
                onChange={(e) => setNewAuthName(e.target.value)}
                placeholder="Nombre completo"
                className="h-9 px-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-white flex-1 min-w-[180px]"
              />
              <button
                type="button"
                onClick={handleAddAuthority}
                className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar</span>
              </button>
            </div>
            {authorities.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {authorities.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0f1422] border border-slate-800 text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{a.name}</span>
                      <span className="text-slate-400 ml-1.5">• {a.roleTitle}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setAuthorities((prev) => prev.filter((item) => item.id !== a.id))
                      }
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-[#07090e] font-black text-xs flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Guardando...' : 'Guardar Ficha Institucional'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
