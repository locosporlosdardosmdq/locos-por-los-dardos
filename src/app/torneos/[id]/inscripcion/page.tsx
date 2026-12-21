'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Tournament, AssociationBankAccount, PlayerProfile } from '@/lib/types';
import {
  MOCK_TOURNAMENTS,
  MOCK_CURRENT_USER,
  USER_ICEMAN,
  DEFAULT_ASSOCIATION_BANK_ACCOUNT,
  isUserAdmin,
} from '@/lib/constants';
import { useMembership } from '@/lib/use-membership';
import { SoftPaywallNoticeCard } from '@/components/membresia/SoftPaywallNoticeCard';
import {
  getStoredTournaments,
  saveStoredTournaments,
  fetchTournamentsFromCloud,
  saveTournamentToCloud,
  getCurrentPlayerProfile,
  fetchRegisteredPlayersFromCloud,
  getStoredAssociationBankAccount,
  fetchAssociationBankAccountFromCloud,
} from '@/lib/storage';
import {
  SelectDropdown,
  CalmCheckboxRow,
  CalmSelectOption,
} from '@/components/ui/CalmSelect';
import {
  ArrowLeft,
  Check,
  Copy,
  AlertTriangle,
  MessageCircle,
  UserPlus,
} from 'lucide-react';

const CUSTOM_PLAYER_VALUE = '__CUSTOM_GUEST__';

export default function InscripcionTorneoPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id ? decodeURIComponent(params.id) : '';

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentUser] = useState<PlayerProfile>(() => getCurrentPlayerProfile(MOCK_CURRENT_USER));
  const { status: membershipStatus, hydrated: membershipHydrated } = useMembership();
  const [availablePlayers, setAvailablePlayers] = useState<PlayerProfile[]>([USER_ICEMAN]);
  const [bankAccount, setBankAccount] = useState<AssociationBankAccount>(() =>
    getStoredAssociationBankAccount(DEFAULT_ASSOCIATION_BANK_ACCOUNT)
  );

  // Selección de jugador mediante SelectDropdown con buscador
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(currentUser.id || '');
  const [customPlayerName, setCustomPlayerName] = useState<string>('');
  const [useWebcam, setUseWebcam] = useState<boolean>(true);

  // Parejas y PIN
  const [pairingChoice, setPairingChoice] = useState<'PRE_FORMED' | 'BLIND_DRAW'>('BLIND_DRAW');
  const [selectedTeammateId, setSelectedTeammateId] = useState<string>('');
  const [tournamentPinInput, setTournamentPinInput] = useState<string>('');

  // Feedback inline sin alert()
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!id) return;
    const local = getStoredTournaments(MOCK_TOURNAMENTS);
    const foundLocal = local.find((t: Tournament) => t.id === id || t.slug === id);
    if (foundLocal) {
      setTournament(foundLocal);
      if (foundLocal.doublesPairingMode === 'PRE_FORMED') {
        setPairingChoice('PRE_FORMED');
      } else {
        setPairingChoice('BLIND_DRAW');
      }
      setLoading(false);
    }

    fetchTournamentsFromCloud()
      .then((cloud) => {
        if (cloud && cloud.length > 0) {
          saveStoredTournaments(cloud);
          const foundCloud = cloud.find((t: Tournament) => t.id === id || t.slug === id);
          if (foundCloud) {
            setTournament(foundCloud);
            if (foundCloud.doublesPairingMode === 'PRE_FORMED') {
              setPairingChoice('PRE_FORMED');
            }
          }
        }
      })
      .finally(() => setLoading(false));

    fetchRegisteredPlayersFromCloud().then((players) => {
      if (players && players.length > 0) {
        setAvailablePlayers(players);
      }
    });

    fetchAssociationBankAccountFromCloud().then((cloudBank) => {
      if (cloudBank) setBankAccount(cloudBank);
    });
  }, [id]);

  const enrolledIdsAndNames = useMemo(() => {
    const ids = new Set<string>();
    const names = new Set<string>();
    (tournament?.enrolledPlayers || []).forEach((p) => {
      if (p.id) ids.add(p.id);
      if (p.name) names.add(p.name.toLowerCase());
    });
    return { ids, names };
  }, [tournament]);

  const playerOptions: CalmSelectOption<string>[] = useMemo(() => {
    const opts: CalmSelectOption<string>[] = availablePlayers.map((p) => {
      const alreadyIn =
        enrolledIdsAndNames.ids.has(p.id) ||
        (p.fullName ? enrolledIdsAndNames.names.has(p.fullName.toLowerCase()) : false);
      return {
        value: p.id,
        label: `${p.fullName || p.nickname} (@${p.nickname})`,
        description: p.city ? `${p.city} • AVG ${p.estimatedAvg || 45}` : undefined,
        badge: alreadyIn ? 'Ya inscripto' : undefined,
        disabled: alreadyIn,
      };
    });

    opts.push({
      value: CUSTOM_PLAYER_VALUE,
      label: '+ Ingresar nuevo jugador o invitado manual...',
      description: 'Crea e inscribe al competidor directamente en el padrón.',
    });

    return opts;
  }, [availablePlayers, enrolledIdsAndNames]);

  const teammateOptions: CalmSelectOption<string>[] = useMemo(() => {
    return availablePlayers
      .filter((p) => p.id !== selectedPlayerId)
      .map((p) => ({
        value: p.id,
        label: `${p.fullName || p.nickname} (@${p.nickname})`,
        description: p.city || p.club,
      }));
  }, [availablePlayers, selectedPlayerId]);

  const pairingModeOptions: CalmSelectOption<'PRE_FORMED' | 'BLIND_DRAW'>[] = useMemo(() => {
    const mode = tournament?.doublesPairingMode || 'BOTH';
    const list: CalmSelectOption<'PRE_FORMED' | 'BLIND_DRAW'>[] = [];
    if (mode === 'BOTH' || mode === 'BLIND_DRAW') {
      list.push({
        value: 'BLIND_DRAW',
        label: 'Sorteo a ciegas (bolsa de sorteo)',
        description: 'El sistema sorteará tu compañero entre los jugadores sin dupla.',
      });
    }
    if (mode === 'BOTH' || mode === 'PRE_FORMED') {
      list.push({
        value: 'PRE_FORMED',
        label: 'Pareja pre-armada (elegir compañero)',
        description: 'Vincula directamente a tu compañero de equipo.',
      });
    }
    return list;
  }, [tournament?.doublesPairingMode]);

  const copyField = (text: string, key: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!tournament) return;

    if (tournament.status !== 'REGISTRATION_OPEN') {
      setErrorMessage('La inscripción de este torneo se encuentra cerrada.');
      return;
    }

    if (tournament.joinPasswordRequired && tournament.joinPasswordHash) {
      if (tournamentPinInput.trim() !== tournament.joinPasswordHash.trim()) {
        setErrorMessage('El PIN o contraseña del torneo es incorrecto.');
        return;
      }
    }

    const isCustom = selectedPlayerId === CUSTOM_PLAYER_VALUE;
    const matchedProfile = !isCustom
      ? availablePlayers.find((p) => p.id === selectedPlayerId) ||
        (currentUser.id === selectedPlayerId ? currentUser : null)
      : null;

    const resolvedName = isCustom
      ? customPlayerName.trim()
      : (matchedProfile?.fullName || matchedProfile?.nickname || '').trim();

    if (!resolvedName) {
      setErrorMessage('Selecciona un jugador registrado o escribe el nombre del invitado.');
      return;
    }

    const currentEnrolled = tournament.enrolledPlayers || [];
    if (
      currentEnrolled.some(
        (p) =>
          (matchedProfile && p.id === matchedProfile.id) ||
          p.name.toLowerCase() === resolvedName.toLowerCase()
      )
    ) {
      setErrorMessage(`"${resolvedName}" ya está inscripto en este torneo.`);
      return;
    }

    if (tournament.isDoubles && pairingChoice === 'PRE_FORMED' && !selectedTeammateId) {
      setErrorMessage('Selecciona tu compañero de dupla o elige Sorteo a ciegas.');
      return;
    }

    setIsSubmitting(true);

    const mate =
      tournament.isDoubles && pairingChoice === 'PRE_FORMED' && selectedTeammateId
        ? availablePlayers.find((p) => p.id === selectedTeammateId)
        : undefined;

    const newEnrolledItem = {
      id: matchedProfile?.id || `enrolled-${Date.now()}`,
      name: resolvedName,
      nickname: matchedProfile?.nickname || resolvedName.split(' ')[0],
      avatarUrl: matchedProfile?.avatarUrl || '/logos/logo-mdq.png',
      seed: currentEnrolled.length + 1,
      avg: matchedProfile?.estimatedAvg || 45,
      nationality: matchedProfile?.nationality || 'Argentina',
      countryCode: matchedProfile?.countryCode || 'AR',
      enrolledAt: new Date().toISOString(),
      teammateId: mate?.id,
      teammateName: mate ? mate.fullName || mate.nickname : undefined,
      pairingStatus: tournament.isDoubles
        ? mate
          ? ('CONFIRMED' as const)
          : ('BLIND_DRAW' as const)
        : undefined,
    };

    const updatedTourney: Tournament = {
      ...tournament,
      enrolledPlayers: [...currentEnrolled, newEnrolledItem],
      registeredCount: currentEnrolled.length + 1,
    };

    const stored = getStoredTournaments(MOCK_TOURNAMENTS);
    const nextList = stored.some((t: Tournament) => t.id === updatedTourney.id)
      ? stored.map((t: Tournament) => (t.id === updatedTourney.id ? updatedTourney : t))
      : [updatedTourney, ...stored];

    saveStoredTournaments(nextList);
    await saveTournamentToCloud(updatedTourney);

    // Si es un jugador nuevo ingresado manualmente, registrar su perfil federado básico
    if (isCustom && resolvedName) {
      fetch('/api/jugadores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: {
            fullName: resolvedName,
            nickname: resolvedName.split(' ')[0],
            city: tournament.city || 'Mar del Plata',
            province: tournament.province || 'Buenos Aires',
            club: 'Darderos Mar del Plata',
            estimatedAvg: 45.0,
            category: 'INTERMEDIA',
            role: 'PLAYER',
            status: 'ACTIVE',
          },
        }),
      }).catch(() => {});
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('lpld_tournaments_updated'));
    }

    setTournament(updatedTourney);
    setCustomPlayerName('');
    setIsSubmitting(false);
    setSuccessMessage(`Inscripción confirmada para ${resolvedName}.`);
  };

  if (loading && !tournament) {
    return (
      <div className="max-w-2xl mx-auto p-8 text-center text-sm text-slate-400">
        Cargando formulario de inscripción...
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="max-w-xl mx-auto p-8 text-center space-y-4">
        <p className="text-sm text-slate-300">No se encontró el torneo solicitado.</p>
        <button
          type="button"
          onClick={() => router.push('/torneos')}
          className="px-4 py-2 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-slate-200"
        >
          Volver a torneos
        </button>
      </div>
    );
  }

  const isPaidTournament = tournament.isPaid !== false && (tournament.entryFeeArs || 0) > 0;
  const entryFee = tournament.entryFeeArs || 0;
  const enrolledCount = tournament.enrolledPlayers?.length || 0;

  const selectedLabelName =
    selectedPlayerId === CUSTOM_PLAYER_VALUE
      ? customPlayerName || 'Jugador'
      : availablePlayers.find((p) => p.id === selectedPlayerId)?.fullName ||
        currentUser.fullName ||
        'Jugador';

  const whatsappUrl = `https://wa.me/${bankAccount.adminWhatsAppPhone}?text=${encodeURIComponent(
    `Hola ${bankAccount.adminWhatsAppName}, envío comprobante de inscripción al torneo "${tournament.title}".\n• Jugador: ${selectedLabelName}\n• Monto: $${entryFee.toLocaleString('es-AR')} ARS`
  )}`;

  const isDeskOrAdmin =
    isUserAdmin(currentUser?.email) ||
    (typeof window !== 'undefined' && window.location.search.includes('deskToken='));

  if (membershipHydrated && !membershipStatus.hasFeatureAccess && !isDeskOrAdmin) {
    return (
      <div className="w-full max-w-2xl mx-auto px-3 sm:px-6 py-6 space-y-4">
        <button
          type="button"
          onClick={() => router.push(`/torneos/${encodeURIComponent(tournament.id)}`)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-slate-300 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver a la ficha del torneo</span>
        </button>
        <SoftPaywallNoticeCard featureLabel="Inscripción Digital Online a Torneos" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6">
      {/* Cabecera limpia */}
      <header className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <button
          type="button"
          onClick={() => router.push(`/torneos/${tournament.id}`)}
          className="px-3.5 py-2 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-800 text-xs sm:text-sm font-medium text-slate-200 flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al torneo</span>
        </button>

        <div className="text-right min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-white truncate">
            {tournament.title}
          </h1>
          <p className="text-xs text-slate-400">
            Inscriptos: {enrolledCount} / {tournament.maxParticipants}
          </p>
        </div>
      </header>

      {errorMessage && (
        <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs sm:text-sm text-red-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs sm:text-sm text-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-[#00e676] flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/torneos/${tournament.id}`)}
            className="px-3 py-1 rounded bg-[#0f1422] border border-slate-700 text-xs text-white hover:bg-slate-800 flex-shrink-0"
          >
            Ver cuadro
          </button>
        </div>
      )}

      <form
        onSubmit={handleEnroll}
        className="bg-[#0b0f19] border border-slate-800/90 rounded-xl divide-y divide-slate-800/80"
      >
        <section className="p-4 sm:p-6 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Acreditación de participante
          </h2>

          <SelectDropdown
            label="Jugador a inscribir"
            value={selectedPlayerId}
            onChange={setSelectedPlayerId}
            options={playerOptions}
            searchable
            searchPlaceholder="Buscar por nombre o apodo..."
          />

          {selectedPlayerId === CUSTOM_PLAYER_VALUE && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Nombre y apellido del jugador invitado *
              </label>
              <input
                type="text"
                value={customPlayerName}
                onChange={(e) => setCustomPlayerName(e.target.value)}
                placeholder="Ej: Juan Pérez"
                autoFocus
                className="w-full h-10 rounded-lg bg-[#0f1422] border border-slate-700 focus:border-slate-500 px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none"
              />
            </div>
          )}

          {tournament.isDoubles && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <SelectDropdown
                label="Modalidad de pareja"
                value={pairingChoice}
                onChange={setPairingChoice}
                options={pairingModeOptions}
              />

              {pairingChoice === 'PRE_FORMED' && (
                <SelectDropdown
                  label="Compañero de dupla"
                  value={selectedTeammateId}
                  onChange={setSelectedTeammateId}
                  options={teammateOptions}
                  searchable
                  placeholder="Elegir compañero..."
                />
              )}
            </div>
          )}

          {tournament.joinPasswordRequired && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                PIN / Contraseña del torneo *
              </label>
              <input
                type="text"
                value={tournamentPinInput}
                onChange={(e) => setTournamentPinInput(e.target.value)}
                placeholder="Solicita el código al organizador"
                className="w-full h-10 rounded-lg bg-[#0f1422] border border-slate-800 focus:border-slate-500 px-3.5 text-sm font-mono text-white focus:outline-none"
              />
            </div>
          )}

          {(tournament.type === 'ONLINE' || tournament.type === 'MIXTO') && (
            <CalmCheckboxRow
              checked={useWebcam}
              onChange={setUseWebcam}
              label="Participar con cámara de diana habilitada (partidas online)"
            />
          )}
        </section>

        {isPaidTournament && (
          <section className="p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Datos para transferencia de inscripción
              </h2>
              <span className="text-sm font-bold text-white">
                ${entryFee.toLocaleString('es-AR')} ARS
              </span>
            </div>

            <div className="rounded-lg bg-[#0f1422] border border-slate-800 divide-y divide-slate-800/80 text-xs">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-400">Alias</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-slate-100">{bankAccount.alias}</span>
                  <button
                    type="button"
                    onClick={() => copyField(bankAccount.alias, 'ALIAS')}
                    className="text-slate-400 hover:text-white"
                  >
                    {copiedField === 'ALIAS' ? (
                      <Check className="w-3.5 h-3.5 text-[#00e676]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-400">CBU / CVU</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-slate-100">{bankAccount.cbuCvu}</span>
                  <button
                    type="button"
                    onClick={() => copyField(bankAccount.cbuCvu, 'CBU')}
                    className="text-slate-400 hover:text-white"
                  >
                    {copiedField === 'CBU' ? (
                      <Check className="w-3.5 h-3.5 text-[#00e676]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-400">Titular</span>
                <span className="text-slate-200">{bankAccount.holderName}</span>
              </div>
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs text-slate-300 hover:text-white underline underline-offset-4"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#00e676]" />
              <span>Enviar comprobante por WhatsApp a {bankAccount.adminWhatsAppName}</span>
            </a>
          </section>
        )}

        <section className="p-4 sm:p-6">
          <button
            type="submit"
            disabled={isSubmitting || tournament.status !== 'REGISTRATION_OPEN'}
            className="w-full h-11 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>
              {isSubmitting ? 'Procesando inscripción...' : 'Confirmar inscripción al torneo'}
            </span>
          </button>
        </section>
      </form>
    </div>
  );
}
