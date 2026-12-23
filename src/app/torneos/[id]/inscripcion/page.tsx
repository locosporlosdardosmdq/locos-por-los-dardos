'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  MultiSelectCheckboxDropdown,
  CalmCheckboxRow,
  CalmSelectOption,
} from '@/components/ui/CalmSelect';
import { TournamentGuestBatchField } from '@/components/torneos/TournamentGuestBatchField';
import { TournamentPaymentTransferBox } from '@/components/torneos/TournamentPaymentTransferBox';
import { ArrowLeft, Check, AlertTriangle, UserPlus, X } from 'lucide-react';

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

  // Selección múltiple de jugadores registrados + cola de invitados sin estadísticas
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const didInitSelectionRef = useRef(false);
  const [includeGuest, setIncludeGuest] = useState<boolean>(false);
  const [draftGuestName, setDraftGuestName] = useState<string>('');
  const [queuedGuestNames, setQueuedGuestNames] = useState<string[]>([]);
  const [useWebcam, setUseWebcam] = useState<boolean>(true);

  // Parejas y PIN
  const [pairingChoice, setPairingChoice] = useState<'PRE_FORMED' | 'BLIND_DRAW'>('BLIND_DRAW');
  const [selectedTeammateId, setSelectedTeammateId] = useState<string>('');
  const [tournamentPinInput, setTournamentPinInput] = useState<string>('');

  // Feedback inline sin alert()
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const deskQuerySuffix = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const sp = new URLSearchParams(window.location.search);
    const dt = sp.get('deskToken');
    return dt ? `?deskToken=${encodeURIComponent(dt)}` : '';
  }, []);

  useEffect(() => {
    if (!id) return;
    const local = getStoredTournaments(MOCK_TOURNAMENTS);
    const foundLocal = local.find((t: Tournament) => t.id === id || t.slug === id);
    if (foundLocal) {
      setTournament(foundLocal);
      setPairingChoice(foundLocal.doublesPairingMode === 'PRE_FORMED' ? 'PRE_FORMED' : 'BLIND_DRAW');
      setLoading(false);
    }

    fetchTournamentsFromCloud()
      .then((cloud) => {
        if (cloud && cloud.length > 0) {
          saveStoredTournaments(cloud);
          const foundCloud = cloud.find((t: Tournament) => t.id === id || t.slug === id);
          if (foundCloud) {
            setTournament(foundCloud);
            if (foundCloud.doublesPairingMode === 'PRE_FORMED') setPairingChoice('PRE_FORMED');
          }
        }
      })
      .finally(() => setLoading(false));

    fetchRegisteredPlayersFromCloud().then((players) => {
      if (players && players.length > 0) setAvailablePlayers(players);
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

  // Preseleccionar al usuario actual únicamente si aún no está inscripto y no opera desde Mesa de Control
  useEffect(() => {
    if (!tournament || didInitSelectionRef.current) return;
    didInitSelectionRef.current = true;
    const isDeskTokenMode = typeof window !== 'undefined' && window.location.search.includes('deskToken=');
    const alreadyEnrolled =
      (currentUser.id && enrolledIdsAndNames.ids.has(currentUser.id)) ||
      (currentUser.fullName && enrolledIdsAndNames.names.has(currentUser.fullName.toLowerCase()));
    if (!alreadyEnrolled && !isDeskTokenMode && currentUser.id) {
      setSelectedPlayerIds([currentUser.id]);
    }
  }, [tournament, currentUser, enrolledIdsAndNames]);

  const playerOptions: CalmSelectOption<string>[] = useMemo(() => {
    return availablePlayers.map((p) => {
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
  }, [availablePlayers, enrolledIdsAndNames]);

  const effectiveGuestNames = useMemo(() => {
    if (!includeGuest) return [];
    const list = [...queuedGuestNames];
    const trimmedDraft = draftGuestName.trim();
    if (trimmedDraft && !list.some((n) => n.toLowerCase() === trimmedDraft.toLowerCase())) {
      list.push(trimmedDraft);
    }
    return list;
  }, [includeGuest, queuedGuestNames, draftGuestName]);

  const selectedProfiles = useMemo(() => {
    return selectedPlayerIds
      .map(
        (pid) =>
          availablePlayers.find((p) => p.id === pid) ||
          (currentUser.id === pid ? currentUser : null)
      )
      .filter((p): p is PlayerProfile => Boolean(p));
  }, [selectedPlayerIds, availablePlayers, currentUser]);

  const totalPendingCount = selectedProfiles.length + effectiveGuestNames.length;

  const teammateOptions: CalmSelectOption<string>[] = useMemo(() => {
    const excluded = new Set(selectedPlayerIds);
    return availablePlayers
      .filter((p) => !excluded.has(p.id))
      .map((p) => ({
        value: p.id,
        label: `${p.fullName || p.nickname} (@${p.nickname})`,
        description: p.city || p.club,
      }));
  }, [availablePlayers, selectedPlayerIds]);

  const pairingModeOptions: CalmSelectOption<'PRE_FORMED' | 'BLIND_DRAW'>[] = useMemo(() => {
    const mode = tournament?.doublesPairingMode || 'BOTH';
    const list: CalmSelectOption<'PRE_FORMED' | 'BLIND_DRAW'>[] = [];
    if (mode === 'BOTH' || mode === 'BLIND_DRAW') {
      list.push({
        value: 'BLIND_DRAW',
        label: 'Sorteo a ciegas (bolsa de sorteo)',
        description: 'El sistema sorteará compañero entre los jugadores sin dupla.',
      });
    }
    if (mode === 'BOTH' || mode === 'PRE_FORMED') {
      list.push({
        value: 'PRE_FORMED',
        label: 'Pareja pre-armada (elegir compañero)',
        description: 'Vincula directamente a los integrantes de la dupla.',
      });
    }
    return list;
  }, [tournament?.doublesPairingMode]);

  const handleAddDraftGuest = () => {
    const clean = draftGuestName.trim();
    if (!clean) return;
    if (enrolledIdsAndNames.names.has(clean.toLowerCase())) {
      setErrorMessage(`"${clean}" ya figura inscripto en este torneo.`);
      return;
    }
    if (!queuedGuestNames.some((n) => n.toLowerCase() === clean.toLowerCase())) {
      setQueuedGuestNames((prev) => [...prev, clean]);
    }
    setDraftGuestName('');
    setErrorMessage(null);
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
    if (totalPendingCount === 0) {
      setErrorMessage('Marca al menos un jugador de la lista o ingresa un jugador invitado.');
      return;
    }
    if (tournament.isDoubles && pairingChoice === 'PRE_FORMED' && totalPendingCount === 1 && !selectedTeammateId) {
      setErrorMessage('Selecciona el compañero de dupla o elige Sorteo a ciegas.');
      return;
    }

    const currentEnrolled = tournament.enrolledPlayers || [];
    const seenNames = new Set(currentEnrolled.map((p) => p.name.toLowerCase()));
    const seenIds = new Set(currentEnrolled.map((p) => p.id));

    for (const prof of selectedProfiles) {
      const pName = (prof.fullName || prof.nickname || '').trim();
      if (seenIds.has(prof.id) || seenNames.has(pName.toLowerCase())) {
        setErrorMessage(`"${pName}" ya está inscripto en este torneo.`);
        return;
      }
    }
    for (const gName of effectiveGuestNames) {
      if (seenNames.has(gName.toLowerCase())) {
        setErrorMessage(`El invitado "${gName}" ya coincide con un participante inscripto.`);
        return;
      }
    }

    setIsSubmitting(true);
    const nowTs = Date.now();
    const nowIso = new Date(nowTs).toISOString();
    const singleMate =
      tournament.isDoubles && pairingChoice === 'PRE_FORMED' && totalPendingCount === 1 && selectedTeammateId
        ? availablePlayers.find((p) => p.id === selectedTeammateId)
        : undefined;

    type EnrolledEntry = NonNullable<Tournament['enrolledPlayers']>[number];
    const batchItems: EnrolledEntry[] = [];

    selectedProfiles.forEach((prof, idx) => {
      const resolvedName = (prof.fullName || prof.nickname || 'Jugador').trim();
      batchItems.push({
        id: prof.id,
        name: resolvedName,
        nickname: prof.nickname || resolvedName.split(' ')[0],
        avatarUrl: prof.avatarUrl || '/logos/logo-mdq.png',
        isGuest: false,
        hasWebcam: tournament.type === 'ONLINE' || tournament.type === 'MIXTO' ? useWebcam : undefined,
        seed: currentEnrolled.length + idx + 1,
        avg: prof.estimatedAvg || 45,
        nationality: prof.nationality || 'Argentina',
        countryCode: prof.countryCode || 'AR',
        enrolledAt: nowIso,
      });
    });

    effectiveGuestNames.forEach((gName, gIdx) => {
      batchItems.push({
        id: `guest-${nowTs}-${gIdx + 1}`,
        name: gName,
        nickname: gName.split(' ')[0],
        avatarUrl: '/logos/logo-mdq.png',
        isGuest: true,
        hasWebcam: tournament.type === 'ONLINE' || tournament.type === 'MIXTO' ? useWebcam : undefined,
        seed: currentEnrolled.length + selectedProfiles.length + gIdx + 1,
        avg: 45,
        nationality: 'Argentina',
        countryCode: 'AR',
        enrolledAt: nowIso,
      });
    });

    // Asignación de duplas cuando el torneo es por parejas
    if (tournament.isDoubles) {
      if (pairingChoice === 'PRE_FORMED' && batchItems.length === 1 && singleMate) {
        batchItems[0].teammateId = singleMate.id;
        batchItems[0].teammateName = singleMate.fullName || singleMate.nickname;
        batchItems[0].pairingStatus = 'CONFIRMED';
      } else if (pairingChoice === 'PRE_FORMED' && batchItems.length === 2) {
        batchItems[0].teammateId = batchItems[1].id;
        batchItems[0].teammateName = batchItems[1].name;
        batchItems[0].pairingStatus = 'CONFIRMED';
        batchItems[1].teammateId = batchItems[0].id;
        batchItems[1].teammateName = batchItems[0].name;
        batchItems[1].pairingStatus = 'CONFIRMED';
      } else {
        batchItems.forEach((item) => {
          item.pairingStatus = 'BLIND_DRAW';
        });
      }
    }

    const nextEnrolled = [...currentEnrolled, ...batchItems];
    const updatedTourney: Tournament = {
      ...tournament,
      enrolledPlayers: nextEnrolled,
      registeredCount: nextEnrolled.length,
      maxParticipants: Math.max(tournament.maxParticipants || 16, nextEnrolled.length),
    };

    const stored = getStoredTournaments(MOCK_TOURNAMENTS);
    const nextList = stored.some((t: Tournament) => t.id === updatedTourney.id)
      ? stored.map((t: Tournament) => (t.id === updatedTourney.id ? updatedTourney : t))
      : [updatedTourney, ...stored];

    saveStoredTournaments(nextList);
    await saveTournamentToCloud(updatedTourney);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('lpld_tournaments_updated'));
    }

    setTournament(updatedTourney);
    setSelectedPlayerIds([]);
    setDraftGuestName('');
    setQueuedGuestNames([]);
    setIsSubmitting(false);

    const namesAdded = batchItems.map((b) => b.name);
    setSuccessMessage(
      batchItems.length === 1
        ? `Acreditación confirmada para ${namesAdded[0]}.`
        : `Se acreditaron ${batchItems.length} participantes en un solo paso (${namesAdded.slice(0, 3).join(', ')}${
            namesAdded.length > 3 ? ` y ${namesAdded.length - 3} más` : ''
          }).`
    );
  };

  if (loading && !tournament) {
    return (
      <div className="max-w-2xl mx-auto p-8 text-center text-sm text-slate-400">
        Cargando formulario de acreditación...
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

  const isDeskOrAdmin =
    isUserAdmin(currentUser?.email) || Boolean(deskQuerySuffix);

  if (membershipHydrated && !membershipStatus.hasFeatureAccess && !isDeskOrAdmin) {
    return (
      <div className="w-full max-w-2xl mx-auto px-3 sm:px-6 py-6 space-y-4">
        <button
          type="button"
          onClick={() => router.push(`/torneos/${encodeURIComponent(tournament.id)}${deskQuerySuffix}`)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-slate-300 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver a la ficha del torneo</span>
        </button>
        <SoftPaywallNoticeCard featureLabel="Inscripción Digital Online a Torneos" />
      </div>
    );
  }

  const isPaidTournament = tournament.isPaid !== false && (tournament.entryFeeArs || 0) > 0;
  const enrolledCount = tournament.enrolledPlayers?.length || 0;
  const participantsSummary =
    [...selectedProfiles.map((p) => p.fullName || p.nickname), ...effectiveGuestNames].join(', ') ||
    currentUser.fullName ||
    'Jugador';

  return (
    <div className="w-full max-w-2xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6">
      <header className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <button
          type="button"
          onClick={() => router.push(`/torneos/${encodeURIComponent(tournament.id)}${deskQuerySuffix}`)}
          className="px-3.5 py-2 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-800 text-xs sm:text-sm font-medium text-slate-200 flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al torneo</span>
        </button>
        <div className="text-right min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-white truncate">{tournament.title}</h1>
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
            onClick={() => router.push(`/torneos/${encodeURIComponent(tournament.id)}${deskQuerySuffix}`)}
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
            Acreditación de participantes
          </h2>

          <MultiSelectCheckboxDropdown
            label="Jugadores registrados a acreditar"
            hint="Marca las casillas de verificación para acreditar uno o varios jugadores en un solo paso."
            values={selectedPlayerIds}
            onChange={setSelectedPlayerIds}
            options={playerOptions}
            placeholder="Seleccionar uno o varios jugadores..."
            searchable
            searchPlaceholder="Buscar por nombre o apodo..."
          />

          {selectedProfiles.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedProfiles.map((prof) => (
                <span
                  key={prof.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0f1422] border border-slate-800 text-xs text-slate-200"
                >
                  <span className="truncate max-w-[190px]">{prof.fullName || prof.nickname}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPlayerIds((prev) => prev.filter((item) => item !== prof.id))
                    }
                    className="text-slate-400 hover:text-white transition-colors"
                    aria-label={`Quitar ${prof.fullName || prof.nickname}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <TournamentGuestBatchField
            enabled={includeGuest}
            onToggleEnabled={(next) => {
              setIncludeGuest(next);
              if (!next) {
                setDraftGuestName('');
                setQueuedGuestNames([]);
              }
            }}
            draftName={draftGuestName}
            onDraftNameChange={setDraftGuestName}
            queuedGuestNames={queuedGuestNames}
            onAddDraftToQueue={handleAddDraftGuest}
            onRemoveQueuedGuest={(name) =>
              setQueuedGuestNames((prev) => prev.filter((item) => item !== name))
            }
          />

          {tournament.isDoubles && (
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SelectDropdown
                  label="Modalidad de pareja"
                  value={pairingChoice}
                  onChange={setPairingChoice}
                  options={pairingModeOptions}
                />
                {pairingChoice === 'PRE_FORMED' && totalPendingCount <= 1 && (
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
              {pairingChoice === 'PRE_FORMED' && totalPendingCount === 2 && (
                <p className="text-[11px] text-slate-400">
                  Los 2 participantes seleccionados quedarán vinculados entre sí como dupla confirmada.
                </p>
              )}
              {pairingChoice === 'PRE_FORMED' && totalPendingCount >= 3 && (
                <p className="text-[11px] text-slate-400">
                  Al acreditar 3 o más participantes juntos, ingresan a la bolsa de sorteo de parejas.
                </p>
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
          <TournamentPaymentTransferBox
            tournamentTitle={tournament.title}
            entryFeeArs={tournament.entryFeeArs || 0}
            participantsSummary={participantsSummary}
            participantsCount={totalPendingCount}
            bankAccount={bankAccount}
          />
        )}

        <section className="p-4 sm:p-6">
          <button
            type="submit"
            disabled={isSubmitting || tournament.status !== 'REGISTRATION_OPEN' || totalPendingCount === 0}
            className="w-full h-11 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>
              {isSubmitting
                ? 'Procesando acreditación...'
                : totalPendingCount > 1
                ? `Confirmar acreditación (${totalPendingCount} participantes)`
                : 'Confirmar acreditación al torneo'}
            </span>
          </button>
        </section>
      </form>
    </div>
  );
}
