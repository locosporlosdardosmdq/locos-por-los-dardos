'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { hasPlayedGroupMatches } from '@/lib/group-stage-engine';
import {
  Tournament,
  TournamentFormat,
  TournamentType,
  TournamentStatus,
  CompetitionMode,
  NationalStageType,
  RoundLegsConfig,
  League,
  CompetitionScopeLevel,
  TournamentScopeConfig,
  TournamentCoAdmin,
  TournamentBracketMatch,
  PlayerProfile,
} from '@/lib/types';
import {
  generateSingleElimination,
  generateDoubleElimination,
  getNextPowerOfTwo,
  hasRealMatchesPlayed,
  resolveCompetitorUnits,
  Participant,
} from '@/lib/bracket-engine';
import {
  COUNTRIES,
  PROVINCIAS_ARGENTINA,
  DEFAULT_LEAGUES,
  MOCK_TOURNAMENTS,
  MOCK_CURRENT_USER,
  isUserAdmin,
  isUserSuperAdmin,
} from '@/lib/constants';
import {
  getCurrentPlayerProfile,
  getStoredTournaments,
  saveStoredTournaments,
  getStoredLeagues,
  fetchRegisteredPlayersFromCloud,
  saveTournamentToCloud,
} from '@/lib/storage';
import { useActiveAssociation } from '@/lib/use-active-association';
import { resolveSafePlayerAvatar } from '@/lib/player-media';
import {
  SelectDropdown,
  MultiSelectCheckboxDropdown,
  CalmCheckboxRow,
  CalmSelectOption,
} from '@/components/ui/CalmSelect';
import {
  ArrowLeft,
  Check,
  Copy,
  AlertTriangle,
  ExternalLink,
  Save,
} from 'lucide-react';

interface TournamentSettingsFormProps {
  mode: 'create' | 'edit';
  initialTournament?: Tournament | null;
}

const STATUS_OPTIONS: CalmSelectOption<TournamentStatus>[] = [
  { value: 'REGISTRATION_OPEN', label: 'Inscripción abierta', dotColor: '#00e676' },
  { value: 'IN_PROGRESS', label: 'En juego (inscripción cerrada)', dotColor: '#f59e0b' },
  { value: 'COMPLETED', label: 'Finalizado', dotColor: '#94a3b8' },
  { value: 'CANCELLED', label: 'Cancelado', dotColor: '#ef4444' },
];

const MODALITY_OPTIONS: CalmSelectOption<'PRESENCIAL' | 'ONLINE'>[] = [
  {
    value: 'PRESENCIAL',
    label: 'Presencial (en club o sede física)',
    description: 'Partidos en dianas de sede con anotador de pista o planilla.',
  },
  {
    value: 'ONLINE',
    label: 'Online conectado (cámara WebRTC)',
    description: 'Salas remotas 1 vs 1 con video y sincronización en vivo.',
  },
];

const GAME_MODE_OPTIONS: CalmSelectOption<'INDIVIDUAL' | 'DOUBLES'>[] = [
  { value: 'INDIVIDUAL', label: 'Individual (1 vs 1)' },
  { value: 'DOUBLES', label: 'Por parejas / duplas (2 vs 2)' },
];

const PAIRING_MODE_OPTIONS: CalmSelectOption<'BOTH' | 'PRE_FORMED' | 'BLIND_DRAW'>[] = [
  {
    value: 'BOTH',
    label: 'Mixta (pre-armadas y sorteo a ciegas)',
    description: 'Permite anotarse con compañero fijo o entrar a bolsa de sorteo.',
  },
  {
    value: 'PRE_FORMED',
    label: 'Solo parejas pre-armadas',
    description: 'Cada jugador elige a su compañero al inscribirse.',
  },
  {
    value: 'BLIND_DRAW',
    label: 'Solo sorteo a ciegas (Blind Draw)',
    description: 'Todas las duplas se conforman por sorteo aleatorio.',
  },
];

const CIRCUIT_OPTIONS: CalmSelectOption<CompetitionMode>[] = [
  { value: 'STANDALONE_DAY', label: 'Torneo independiente' },
  { value: 'LOCAL_LEAGUE', label: 'Fecha de Liga Local' },
  { value: 'NATIONAL_LEAGUE', label: 'Fecha de Liga Nacional Federada' },
];

const NATIONAL_STAGE_OPTIONS: CalmSelectOption<NationalStageType>[] = [
  { value: 'ONLINE', label: 'Fecha Regular Online (Puntaje 1x)' },
  { value: 'PRESENCIAL_OFICIAL', label: 'Abierto Presencial Oficial (Puntaje Doble 2x)' },
];

const BASE_QUOTA_NUMBERS = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64];

const GROUP_SIZING_MODE_OPTIONS: CalmSelectOption<'BY_ZONES' | 'BY_PLAYERS_PER_ZONE'>[] = [
  {
    value: 'BY_ZONES',
    label: 'Por cantidad de zonas',
    description: 'Fija cuántas zonas habrá y reparte a los anotados equitativamente.',
  },
  {
    value: 'BY_PLAYERS_PER_ZONE',
    label: 'Por jugadores por zona',
    description: 'Calcula cuántas zonas abrir según los anotados reales.',
  },
];

const PLAYERS_PER_GROUP_OPTIONS: CalmSelectOption<string>[] = [
  { value: '3', label: '3 por zona (3 partidos por zona)' },
  { value: '4', label: '4 por zona (6 partidos por zona • estándar)' },
  { value: '5', label: '5 por zona (10 partidos por zona)' },
  { value: '6', label: '6 por zona (15 partidos por zona)' },
  { value: '8', label: '8 por zona (28 partidos por zona)' },
];

const GROUPS_COUNT_OPTIONS: CalmSelectOption<string>[] = [
  { value: '1', label: '1 grupo único (todos contra todos)' },
  { value: '2', label: '2 zonas (A y B)' },
  { value: '3', label: '3 zonas (A, B y C)' },
  { value: '4', label: '4 zonas (A, B, C y D)' },
  { value: '6', label: '6 zonas (A hasta F)' },
  { value: '8', label: '8 zonas (A hasta H)' },
];

const QUALIFIERS_OPTIONS: CalmSelectOption<string>[] = [
  { value: '1', label: 'Solo el 1º de cada zona' },
  { value: '2', label: 'Primeros 2 de cada zona (estándar)' },
  { value: '3', label: 'Primeros 3 de cada zona' },
  { value: '4', label: 'Primeros 4 de cada zona' },
];

const DISTANCE_MODE_OPTIONS: CalmSelectOption<'LEGS' | 'SETS'>[] = [
  { value: 'LEGS', label: 'Por legs (primero a X legs)' },
  { value: 'SETS', label: 'Por sets (primero a X sets)' },
];

const TARGET_LEGS_OPTIONS: CalmSelectOption<string>[] = [
  { value: '2', label: 'Primero a 2 legs (mejor de 3)' },
  { value: '3', label: 'Primero a 3 legs (mejor de 5)' },
  { value: '4', label: 'Primero a 4 legs (mejor de 7)' },
  { value: '5', label: 'Primero a 5 legs (mejor de 9)' },
  { value: '6', label: 'Primero a 6 legs (mejor de 11)' },
  { value: '7', label: 'Primero a 7 legs (mejor de 13)' },
];

const SCOPE_OPTIONS: CalmSelectOption<CompetitionScopeLevel>[] = [
  { value: 'GLOBAL', label: 'Abierto global (sin restricción geográfica)' },
  { value: 'NACIONAL', label: 'Nacional (por país)' },
  { value: 'PROVINCIAL', label: 'Provincial / regional' },
  { value: 'CLUB', label: 'Local de club o sede' },
  { value: 'PRIVADO', label: 'Privado / por invitación' },
];

function buildInitialMatches(
  tournamentId: string,
  format: TournamentFormat,
  participants: Participant[],
  maxParticipants: number,
  legTarget: number,
  roundLegsConfig: RoundLegsConfig,
  resolveByes: boolean,
  grandFinalReset: boolean
): TournamentBracketMatch[] {
  if (format === 'ROUND_ROBIN') return [];
  const bracketSize = getNextPowerOfTwo(Math.max(maxParticipants, participants.length, 2));
  const distMode = roundLegsConfig.distanceMode || 'LEGS';

  const raw =
    format === 'DOUBLE_ELIMINATION'
      ? generateDoubleElimination(participants, {
          bracketSize,
          seeding: 'RANKED',
          legTarget,
          distanceMode: distMode,
          resolveByes,
          grandFinalReset,
          roundLegsConfig,
        })
      : generateSingleElimination(participants, {
          bracketSize,
          seeding: 'RANKED',
          includeThirdPlace: true,
          legTarget,
          distanceMode: distMode,
          resolveByes,
          roundLegsConfig,
        });

  return raw.map((m) => ({
    ...m,
    id: m.id.startsWith(tournamentId) ? m.id : `${tournamentId}-${m.id}`,
    nextMatchId: m.nextMatchId
      ? m.nextMatchId.startsWith(tournamentId)
        ? m.nextMatchId
        : `${tournamentId}-${m.nextMatchId}`
      : undefined,
    loserNextMatchId: m.loserNextMatchId
      ? m.loserNextMatchId.startsWith(tournamentId)
        ? m.loserNextMatchId
        : `${tournamentId}-${m.loserNextMatchId}`
      : undefined,
  }));
}

export const TournamentSettingsForm: React.FC<TournamentSettingsFormProps> = ({
  mode,
  initialTournament,
}) => {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<PlayerProfile>(MOCK_CURRENT_USER);
  const [leagues, setLeagues] = useState<League[]>(DEFAULT_LEAGUES);
  const [communityPlayers, setCommunityPlayers] = useState<PlayerProfile[]>([]);

  // Campos principales
  const [title, setTitle] = useState(
    initialTournament?.title || ''
  );
  const [description, setDescription] = useState(
    initialTournament?.description || ''
  );
  const [status, setStatus] = useState<TournamentStatus>(
    initialTournament?.status || 'REGISTRATION_OPEN'
  );
  const [startDate, setStartDate] = useState<string>(() => {
    if (initialTournament?.startDate) return initialTournament.startDate.slice(0, 16);
    const now = new Date();
    now.setMinutes(0, 0, 0);
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 16);
  });

  // Modalidades (Multi-select con checkboxes: Presencial, Online -> MIXTO si ambas)
  const [selectedModalities, setSelectedModalities] = useState<('PRESENCIAL' | 'ONLINE')[]>(() => {
    const t = initialTournament?.type || 'PRESENCIAL';
    if (t === 'MIXTO') return ['PRESENCIAL', 'ONLINE'];
    return [t];
  });

  const [isDoubles, setIsDoubles] = useState<boolean>(
    Boolean(initialTournament?.isDoubles)
  );
  const [doublesPairingMode, setDoublesPairingMode] = useState<'BOTH' | 'PRE_FORMED' | 'BLIND_DRAW'>(
    initialTournament?.doublesPairingMode || 'BOTH'
  );

  // Circuito / Liga
  const [competitionMode, setCompetitionMode] = useState<CompetitionMode>(
    initialTournament?.competitionMode || 'STANDALONE_DAY'
  );
  const [leagueId, setLeagueId] = useState<string>(
    initialTournament?.leagueId || 'league-local-mdq'
  );
  const [nationalStageType, setNationalStageType] = useState<NationalStageType>(
    initialTournament?.nationalStageType || 'ONLINE'
  );

  // Sede
  const [venueName, setVenueName] = useState(
    initialTournament?.venueName || 'Club Darderos Mar del Plata'
  );
  const [city, setCity] = useState(initialTournament?.city || 'Mar del Plata');
  const [province, setProvince] = useState(initialTournament?.province || 'Buenos Aires');

  // Formato y etapas (revelación progresiva estilo N01)
  const [format, setFormat] = useState<TournamentFormat>(
    initialTournament?.format || 'SINGLE_ELIMINATION'
  );
  const [maxParticipants, setMaxParticipants] = useState<number>(
    initialTournament?.maxParticipants || 16
  );
  const [groupsCount, setGroupsCount] = useState<number>(
    initialTournament?.groupsCount || 2
  );
  const [groupSizingMode, setGroupSizingMode] = useState<'BY_ZONES' | 'BY_PLAYERS_PER_ZONE'>(
    initialTournament?.groupSizingMode || 'BY_ZONES'
  );
  const [playersPerGroup, setPlayersPerGroup] = useState<number>(
    initialTournament?.playersPerGroup || 4
  );
  const [qualifiersPerGroup, setQualifiersPerGroup] = useState<number>(
    initialTournament?.qualifiersPerGroup || 2
  );
  const [grandFinalResetEnabled, setGrandFinalResetEnabled] = useState<boolean>(
    initialTournament?.grandFinalResetEnabled !== false
  );

  // Distancia de juego (normalizada a "Primero a X legs" estilo N01)
  const [distanceMode, setDistanceMode] = useState<'LEGS' | 'SETS'>(
    initialTournament?.roundLegsConfig?.distanceMode || 'LEGS'
  );
  const [legsPerSet, setLegsPerSet] = useState<number>(
    initialTournament?.roundLegsConfig?.legsPerSet || 3
  );
  const [baseTargetLegs, setBaseTargetLegs] = useState<number>(() => {
    const raw = initialTournament?.bestOfLegs || 3;
    return raw > 7 ? Math.ceil(raw / 2) : raw;
  });
  const [customRoundDistance, setCustomRoundDistance] = useState<boolean>(() => {
    if (!initialTournament?.roundLegsConfig) return false;
    const rc = initialTournament.roundLegsConfig;
    return Boolean(
      (rc.quarterFinals && rc.quarterFinals !== initialTournament.bestOfLegs) ||
        (rc.semiFinals && rc.semiFinals !== initialTournament.bestOfLegs) ||
        (rc.finals && rc.finals !== initialTournament.bestOfLegs)
    );
  });
  const [quarterLegs, setQuarterLegs] = useState<number>(
    initialTournament?.roundLegsConfig?.quarterFinals || 3
  );
  const [semiLegs, setSemiLegs] = useState<number>(
    initialTournament?.roundLegsConfig?.semiFinals || 4
  );
  const [finalsLegs, setFinalsLegs] = useState<number>(
    initialTournament?.roundLegsConfig?.finals || 5
  );
  const [grandFinalLegs, setGrandFinalLegs] = useState<number>(
    initialTournament?.roundLegsConfig?.grandFinal || 5
  );

  // Ámbito, Co-Admins y Seguridad
  const [scopeLevel, setScopeLevel] = useState<CompetitionScopeLevel>(
    initialTournament?.scopeConfig?.level || 'GLOBAL'
  );
  const [scopeCountry, setScopeCountry] = useState<string>(
    initialTournament?.scopeConfig?.country || 'AR'
  );
  const [scopeProvince, setScopeProvince] = useState<string>(
    initialTournament?.scopeConfig?.province || 'Buenos Aires'
  );
  const [scopeClub, setScopeClub] = useState<string>(
    initialTournament?.scopeConfig?.club || 'Darderos Mar del Plata'
  );
  const [restrictEnrollmentToScope, setRestrictEnrollmentToScope] = useState<boolean>(
    Boolean(initialTournament?.scopeConfig?.restrictEnrollmentToScope)
  );
  const [coAdminIds, setCoAdminIds] = useState<string[]>(
    initialTournament?.coAdminIds ||
      initialTournament?.coAdmins?.map((c) => c.id) ||
      []
  );
  const [joinPasswordRequired, setJoinPasswordRequired] = useState<boolean>(
    Boolean(initialTournament?.joinPasswordRequired)
  );
  const [joinPassword, setJoinPassword] = useState<string>(
    initialTournament?.joinPasswordHash || ''
  );
  const [joinToken] = useState<string>(
    initialTournament?.joinToken || `join-${Math.random().toString(36).substring(2, 9)}`
  );
  const [deskToken] = useState<string>(
    initialTournament?.deskToken || `desk-${Math.random().toString(36).substring(2, 9)}`
  );

  // Costos y premios
  const [isPaid, setIsPaid] = useState<boolean>(
    initialTournament ? initialTournament.isPaid !== false && initialTournament.entryFeeArs > 0 : false
  );
  // Automatización de Dianas en Club (Diana 1 .. N)
  const [clubBoardsEnabled, setClubBoardsEnabled] = useState<boolean>(() => {
    if (initialTournament?.boardsCount !== undefined) {
      return initialTournament.boardsCount > 0;
    }
    return false;
  });
  const [boardsCount, setBoardsCount] = useState<number>(
    initialTournament?.boardsCount && initialTournament.boardsCount > 0
      ? initialTournament.boardsCount
      : 4
  );
  const [autoAssignBoards, setAutoAssignBoards] = useState<boolean>(
    initialTournament?.autoAssignBoards ?? true
  );
  const [entryFeeArs, setEntryFeeArs] = useState<number>(
    initialTournament?.entryFeeArs || 0
  );
  const [hasCashPrizes, setHasCashPrizes] = useState<boolean>(
    initialTournament ? Boolean(initialTournament.hasCashPrizes ?? initialTournament.prizePoolArs > 0) : false
  );
  const [prizePoolArs, setPrizePoolArs] = useState<number>(
    initialTournament?.prizePoolArs || 0
  );

  // UI feedback sin window.alert / window.confirm
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmRegenerate, setConfirmRegenerate] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const { managedAssociation } = useActiveAssociation();

  useEffect(() => {
    setCurrentUser(getCurrentPlayerProfile(MOCK_CURRENT_USER));
    setLeagues(getStoredLeagues(DEFAULT_LEAGUES));
    fetchRegisteredPlayersFromCloud().then((players) => {
      if (players && players.length > 0) setCommunityPlayers(players);
    });
  }, []);

  // Si es ASSOCIATION_ADMIN de una asociación regional externa en modo creación, pre-cargar su sede oficial
  useEffect(() => {
    if (mode === 'create' && managedAssociation && !isUserSuperAdmin(currentUser)) {
      setVenueName(managedAssociation.venueName);
      setCity(managedAssociation.city);
      setProvince(managedAssociation.regionOrProvince);
      if (managedAssociation.boardsCount) {
        setBoardsCount(managedAssociation.boardsCount);
      }
      if (competitionMode === 'NATIONAL_LEAGUE') {
        setCompetitionMode('LOCAL_LEAGUE');
      }
    }
  }, [mode, managedAssociation, currentUser, competitionMode]);

  const isSuper = useMemo(() => isUserSuperAdmin(currentUser), [currentUser]);
  const isScopedAssociationAdmin = useMemo(
    () => !isSuper && Boolean(managedAssociation),
    [isSuper, managedAssociation]
  );

  const availableCircuitOptions = useMemo(
    () =>
      isScopedAssociationAdmin || !isSuper
        ? CIRCUIT_OPTIONS.filter((o) => o.value !== 'NATIONAL_LEAGUE')
        : CIRCUIT_OPTIONS,
    [isScopedAssociationAdmin, isSuper]
  );

  const isAdmin = useMemo(() => {
    if (isSuper) return true;
    if (isScopedAssociationAdmin && initialTournament) {
      return (
        initialTournament.associationSlug === managedAssociation?.slug ||
        initialTournament.associationId === managedAssociation?.id ||
        initialTournament.creatorId === currentUser.id
      );
    }
    if (isUserAdmin(currentUser)) return true;
    if (!initialTournament) return true;
    if (initialTournament.creatorId === currentUser.id) return true;
    if (initialTournament.coAdminIds?.includes(currentUser.id)) return true;
    return false;
  }, [isSuper, isScopedAssociationAdmin, managedAssociation, currentUser, initialTournament]);

  const hasMatchesPlayed = useMemo(
    () => (initialTournament ? hasRealMatchesPlayed(initialTournament) : false),
    [initialTournament]
  );

  const enrolledCount =
    initialTournament?.enrolledPlayers?.length ||
    initialTournament?.registeredCount ||
    0;

  const quotaOptions: CalmSelectOption<string>[] = useMemo(() => {
    const nums = Array.from(new Set([...BASE_QUOTA_NUMBERS, maxParticipants])).sort(
      (a, b) => a - b
    );
    return nums.map((n) => ({
      value: String(n),
      label: isDoubles
        ? `${n} jugadores totales (${Math.floor(n / 2)} parejas)`
        : `${n} jugadores totales`,
    }));
  }, [maxParticipants, isDoubles]);

  const countryOptions: CalmSelectOption<string>[] = useMemo(
    () =>
      COUNTRIES.map((c) => ({
        value: c.code,
        label: `${c.name} (${c.code})`,
      })),
    []
  );

  const provinceOptions: CalmSelectOption<string>[] = useMemo(
    () => PROVINCIAS_ARGENTINA.map((p) => ({ value: p, label: p })),
    []
  );

  const localLeagueOptions: CalmSelectOption<string>[] = useMemo(() => {
    const localOnly = leagues.filter((l) => l.scope === 'LOCAL');
    if (isScopedAssociationAdmin && managedAssociation) {
      const ownLeagues = localOnly.filter(
        (l) =>
          l.associationSlug === managedAssociation.slug ||
          l.associationId === managedAssociation.id
      );
      if (ownLeagues.length === 0) {
        return [
          {
            value: `league-${managedAssociation.slug}`,
            label: `Liga Oficial ${managedAssociation.name}`,
            description: managedAssociation.venueName,
          },
        ];
      }
      return ownLeagues.map((l) => ({
        value: l.id,
        label: l.name,
        description: l.organizerClub,
      }));
    }
    return localOnly.map((l) => ({
      value: l.id,
      label: l.name,
      description: l.organizerClub,
    }));
  }, [leagues, isScopedAssociationAdmin, managedAssociation]);

  const coAdminOptions: CalmSelectOption<string>[] = useMemo(
    () =>
      communityPlayers.map((p) => ({
        value: p.id,
        label: `${p.fullName || p.nickname} (@${p.nickname})`,
        description: p.city ? `${p.city}${p.club ? ` • ${p.club}` : ''}` : p.club,
      })),
    [communityPlayers]
  );

  const resolvedType: TournamentType = useMemo(() => {
    if (selectedModalities.includes('PRESENCIAL') && selectedModalities.includes('ONLINE')) {
      return 'MIXTO';
    }
    if (selectedModalities.includes('ONLINE')) return 'ONLINE';
    return 'PRESENCIAL';
  }, [selectedModalities]);

  const handleModalitiesChange = (next: ('PRESENCIAL' | 'ONLINE')[]) => {
    if (next.length === 0) return; // Mantener al menos 1 modalidad activa
    setSelectedModalities(next);
  };

  const copyLink = (key: string, url: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    }
  };

  const persistAndNavigate = async (goToTournamentView: boolean) => {
    setErrorMessage(null);

    if (
      mode === 'edit' &&
      initialTournament &&
      isScopedAssociationAdmin &&
      managedAssociation &&
      initialTournament.associationSlug !== managedAssociation.slug &&
      initialTournament.creatorId !== currentUser.id
    ) {
      setErrorMessage('Solo puedes editar torneos y ligas locales pertenecientes a tu propia asociación.');
      return;
    }

    const safeCompetitionMode: CompetitionMode =
      !isSuper && competitionMode === 'NATIONAL_LEAGUE'
        ? 'LOCAL_LEAGUE'
        : competitionMode;

    if (!title.trim()) {
      setErrorMessage('Ingresa un nombre o título para el torneo.');
      return;
    }

    if (mode === 'edit' && maxParticipants < enrolledCount) {
      setErrorMessage(
        `El cupo máximo (${maxParticipants}) no puede ser menor a los jugadores ya inscriptos (${enrolledCount}).`
      );
      return;
    }

    const formatChanged = mode === 'edit' && initialTournament && format !== initialTournament.format;
    if (formatChanged && hasMatchesPlayed) {
      if (!isAdmin) {
        setErrorMessage('No es posible cambiar el formato cuando ya hay partidos disputados.');
        return;
      }
      if (!confirmRegenerate) {
        setConfirmRegenerate(true);
        return;
      }
    }

    setIsSaving(true);

    const tournamentId =
      mode === 'edit' && initialTournament ? initialTournament.id : `torneo-${Date.now()}`;

    const effectiveRoundConfig: RoundLegsConfig = {
      distanceMode,
      legsPerSet: distanceMode === 'SETS' ? legsPerSet : undefined,
      quarterFinals: customRoundDistance ? quarterLegs : baseTargetLegs,
      semiFinals: customRoundDistance ? semiLegs : baseTargetLegs,
      finals: customRoundDistance ? finalsLegs : baseTargetLegs,
      grandFinal: customRoundDistance ? grandFinalLegs : baseTargetLegs,
    };

    const selectedLeague =
      competitionMode === 'LOCAL_LEAGUE'
        ? leagues.find((l) => l.id === leagueId)
        : competitionMode === 'NATIONAL_LEAGUE'
        ? leagues.find((l) => l.scope === 'NATIONAL')
        : undefined;

    const pointsMultiplier =
      competitionMode === 'NATIONAL_LEAGUE' && nationalStageType === 'PRESENCIAL_OFICIAL'
        ? 2
        : 1;

    const scopeConfig: TournamentScopeConfig = {
      level: scopeLevel,
      country: scopeLevel === 'NACIONAL' ? scopeCountry : undefined,
      province: scopeLevel === 'PROVINCIAL' ? scopeProvince : undefined,
      club: scopeLevel === 'CLUB' ? scopeClub : undefined,
      restrictEnrollmentToScope,
    };

    const resolvedCoAdmins: TournamentCoAdmin[] = coAdminIds.map((id) => {
      const existing = initialTournament?.coAdmins?.find((c) => c.id === id);
      if (existing) return existing;
      const found = communityPlayers.find((p) => p.id === id);
      return {
        id,
        name: found?.fullName || found?.nickname || 'Co-Admin',
        nickname: found?.nickname || 'Admin',
        email: found?.email,
        assignedAt: new Date().toISOString(),
      };
    });

    let finalTournament: Tournament;

    if (mode === 'create') {
      const creatorParticipant: Participant = {
        id: currentUser.id,
        name: currentUser.fullName || currentUser.nickname,
        nickname: currentUser.nickname,
        avatarUrl: resolveSafePlayerAvatar(currentUser),
        seed: 1,
        nationality: currentUser.nationality || 'Argentina',
        countryCode: currentUser.countryCode || 'AR',
      };

      const matches = buildInitialMatches(
        tournamentId,
        format,
        [creatorParticipant],
        maxParticipants,
        baseTargetLegs,
        effectiveRoundConfig,
        false,
        grandFinalResetEnabled
      );

      finalTournament = {
        id: tournamentId,
        slug: title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        title: title.trim(),
        creatorId: currentUser.id,
        creatorName: currentUser.fullName || currentUser.nickname,
        coAdminIds,
        coAdmins: resolvedCoAdmins,
        description:
          description.trim() ||
          `Torneo oficial ${resolvedType.toLowerCase()} (${
            isDoubles ? 'Parejas 2v2' : 'Individual 1v1'
          }).`,
        type: resolvedType,
        format,
        isDoubles,
        doublesPairingMode: isDoubles ? doublesPairingMode : undefined,
        grandFinalResetEnabled: format === 'DOUBLE_ELIMINATION' ? grandFinalResetEnabled : undefined,
        scopeConfig,
        joinPasswordRequired,
        joinPasswordHash: joinPasswordRequired && joinPassword.trim() ? joinPassword.trim() : undefined,
        joinToken,
        deskToken,
        podium: {},
        competitionMode: safeCompetitionMode,
        leagueId:
          safeCompetitionMode === 'LOCAL_LEAGUE'
            ? selectedLeague?.id || (managedAssociation ? `league-${managedAssociation.slug}` : undefined)
            : selectedLeague?.id,
        leagueName:
          safeCompetitionMode === 'LOCAL_LEAGUE'
            ? selectedLeague?.name || (managedAssociation ? `Liga Oficial ${managedAssociation.name}` : undefined)
            : selectedLeague?.name,
        nationalStageType: safeCompetitionMode === 'NATIONAL_LEAGUE' ? nationalStageType : undefined,
        pointsMultiplier: safeCompetitionMode === 'NATIONAL_LEAGUE' ? pointsMultiplier : 1,
        ...(managedAssociation && !isSuper
          ? {
              associationId: managedAssociation.id,
              associationSlug: managedAssociation.slug,
              associationName: managedAssociation.name,
              countryCode: managedAssociation.countryCode,
            }
          : {
              associationId: 'darderos-mdq',
              associationSlug: 'darderos-mdq',
              countryCode: 'AR',
            }),
        startingScore: 501,
        outMode: 'DOUBLE_OUT',
        bestOfLegs: baseTargetLegs,
        roundLegsConfig: effectiveRoundConfig,
        groupsCount:
          groupSizingMode === 'BY_PLAYERS_PER_ZONE'
            ? Math.max(
                1,
                Math.round(
                  (isDoubles ? Math.max(1, Math.floor(maxParticipants / 2)) : maxParticipants) /
                    Math.max(3, playersPerGroup)
                )
              )
            : groupsCount,
        groupSizingMode,
        playersPerGroup,
        qualifiersPerGroup,
        maxParticipants,
        registeredCount: 1,
        enrolledPlayers: [
          {
            id: currentUser.id,
            name: currentUser.fullName || currentUser.nickname,
            nickname: currentUser.nickname,
            avatarUrl: resolveSafePlayerAvatar(currentUser),
            seed: 1,
            avg: currentUser.estimatedAvg || 48,
            nationality: currentUser.nationality || 'Argentina',
            countryCode: currentUser.countryCode || 'AR',
            enrolledAt: new Date().toISOString(),
          },
        ],
        venueName: venueName.trim(),
        city: city.trim(),
        province: province.trim(),
        boardsCount:
          selectedModalities.includes('PRESENCIAL') && clubBoardsEnabled ? boardsCount : 0,
        autoAssignBoards:
          selectedModalities.includes('PRESENCIAL') && clubBoardsEnabled ? autoAssignBoards : false,
        startDate: startDate ? new Date(startDate).toISOString() : new Date().toISOString(),
        status,
        bannerImageUrl: '/logos/logo-mdq.png',
        isPaid,
        hasCashPrizes: isPaid ? hasCashPrizes : false,
        entryFeeArs: isPaid ? entryFeeArs : 0,
        prizePoolArs: isPaid && hasCashPrizes ? prizePoolArs : 0,
        prizesBreakdown:
          isPaid && hasCashPrizes && prizePoolArs > 0
            ? {
                first: Math.round(prizePoolArs * 0.6),
                second: Math.round(prizePoolArs * 0.3),
                third: Math.round(prizePoolArs * 0.1),
              }
            : undefined,
        organizer: managedAssociation && !isSuper
          ? managedAssociation.name
          : selectedLeague
          ? selectedLeague.organizerClub
          : 'Locos por los Dardos & Darderos Mar del Plata',
        matches,
      };

      const stored = getStoredTournaments(MOCK_TOURNAMENTS);
      const nextList = [finalTournament, ...stored.filter((t) => t.id !== finalTournament.id)];
      saveStoredTournaments(nextList);
      await saveTournamentToCloud(finalTournament);
    } else if (initialTournament) {
      const shouldRegenerate = Boolean(
        (!hasMatchesPlayed && format !== initialTournament.format) || confirmRegenerate
      );

      let updatedMatches = initialTournament.matches || [];
      if (shouldRegenerate) {
        const tempTourney: Tournament = {
          ...initialTournament,
          format,
          isDoubles,
          maxParticipants,
          status,
          bestOfLegs: baseTargetLegs,
          roundLegsConfig: effectiveRoundConfig,
          grandFinalResetEnabled,
        };
        const { competitors } = resolveCompetitorUnits(tempTourney);
        const isOpen = status === 'REGISTRATION_OPEN';
        const hasFullQuota = competitors.length >= maxParticipants;
        updatedMatches = buildInitialMatches(
          initialTournament.id,
          format,
          competitors,
          !isOpen || hasFullQuota ? Math.max(competitors.length, 2) : maxParticipants,
          baseTargetLegs,
          effectiveRoundConfig,
          !isOpen || hasFullQuota,
          grandFinalResetEnabled
        );
      } else if (updatedMatches.length > 0) {
        updatedMatches = updatedMatches.map((m) => {
          if (m.status !== 'SCHEDULED') return m;
          const target = m.note?.includes('Final')
            ? effectiveRoundConfig.finals || baseTargetLegs
            : m.note?.includes('Semi')
            ? effectiveRoundConfig.semiFinals || baseTargetLegs
            : baseTargetLegs;
          return { ...m, legTarget: target };
        });
      }

      finalTournament = {
        ...initialTournament,
        title: title.trim(),
        description: description.trim(),
        status,
        type: resolvedType,
        format,
        isDoubles,
        doublesPairingMode: isDoubles ? doublesPairingMode : undefined,
        grandFinalResetEnabled: format === 'DOUBLE_ELIMINATION' ? grandFinalResetEnabled : undefined,
        scopeConfig,
        joinPasswordRequired,
        joinPasswordHash: joinPasswordRequired && joinPassword.trim() ? joinPassword.trim() : undefined,
        joinToken,
        deskToken,
        coAdminIds,
        coAdmins: resolvedCoAdmins,
        competitionMode: safeCompetitionMode,
        leagueId: selectedLeague?.id,
        leagueName: selectedLeague?.name,
        nationalStageType: safeCompetitionMode === 'NATIONAL_LEAGUE' ? nationalStageType : undefined,
        pointsMultiplier: safeCompetitionMode === 'NATIONAL_LEAGUE' ? pointsMultiplier : 1,
        venueName: venueName.trim(),
        city: city.trim(),
        province: province.trim(),
        boardsCount:
          selectedModalities.includes('PRESENCIAL') && clubBoardsEnabled ? boardsCount : 0,
        autoAssignBoards:
          selectedModalities.includes('PRESENCIAL') && clubBoardsEnabled ? autoAssignBoards : false,
        startDate: startDate ? new Date(startDate).toISOString() : initialTournament.startDate,
        maxParticipants,
        bestOfLegs: baseTargetLegs,
        roundLegsConfig: effectiveRoundConfig,
        groupsCount:
          format === 'ROUND_ROBIN'
            ? groupSizingMode === 'BY_PLAYERS_PER_ZONE'
              ? Math.max(
                  1,
                  Math.round(
                    (isDoubles
                      ? Math.max(1, Math.floor(Math.max(enrolledCount, maxParticipants) / 2))
                      : Math.max(enrolledCount || maxParticipants, 3)) /
                      Math.max(3, playersPerGroup)
                  )
                )
              : groupsCount
            : initialTournament.groupsCount,
        groupSizingMode: format === 'ROUND_ROBIN' ? groupSizingMode : initialTournament.groupSizingMode,
        playersPerGroup: format === 'ROUND_ROBIN' ? playersPerGroup : initialTournament.playersPerGroup,
        qualifiersPerGroup:
          format === 'ROUND_ROBIN' ? qualifiersPerGroup : initialTournament.qualifiersPerGroup,
        // Si cambió la configuración de zonas y aún no se jugó ningún cruce, descartar el sorteo previo
        // para que las zonas se regeneren con la nueva configuración (evita zonas "fantasma" obsoletas).
        groupStageData:
          format === 'ROUND_ROBIN' &&
          (!initialTournament.groupStageData?.isDrawn ||
            (!hasPlayedGroupMatches(initialTournament.groupStageData?.zonesState) &&
              (groupsCount !== initialTournament.groupsCount ||
                groupSizingMode !== initialTournament.groupSizingMode ||
                playersPerGroup !== initialTournament.playersPerGroup ||
                maxParticipants !== initialTournament.maxParticipants)))
            ? undefined
            : initialTournament.groupStageData,
        isPaid,
        hasCashPrizes: isPaid ? hasCashPrizes : false,
        entryFeeArs: isPaid ? entryFeeArs : 0,
        prizePoolArs: isPaid && hasCashPrizes ? prizePoolArs : 0,
        prizesBreakdown:
          isPaid && hasCashPrizes && prizePoolArs > 0
            ? {
                first: Math.round(prizePoolArs * 0.6),
                second: Math.round(prizePoolArs * 0.3),
                third: Math.round(prizePoolArs * 0.1),
              }
            : undefined,
        matches: updatedMatches,
      };

      const stored = getStoredTournaments(MOCK_TOURNAMENTS);
      const exists = stored.some((t) => t.id === finalTournament.id);
      const nextList = exists
        ? stored.map((t) => (t.id === finalTournament.id ? finalTournament : t))
        : [finalTournament, ...stored];
      saveStoredTournaments(nextList);
      await saveTournamentToCloud(finalTournament);
    } else {
      setIsSaving(false);
      return;
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('lpld_tournaments_updated'));
    }

    setIsSaving(false);
    setConfirmRegenerate(false);

    if (goToTournamentView || mode === 'create') {
      router.push(`/torneos/${finalTournament.id}`);
    } else {
      router.push(`/torneos/${finalTournament.id}`);
    }
  };

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://locosporlosdardos.com.ar';

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6">
      {/* Barra Superior Sobria Estilo N01 */}
      <header className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <button
          type="button"
          onClick={() =>
            router.push(
              mode === 'edit' && initialTournament
                ? `/torneos/${initialTournament.id}`
                : '/torneos'
            )
          }
          className="px-3.5 py-2 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-800 text-xs sm:text-sm font-medium text-slate-200 flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver</span>
        </button>

        <div className="text-center min-w-0 flex-1">
          <h1 className="text-base sm:text-lg font-bold text-white truncate">
            {mode === 'create'
              ? 'Nuevo torneo'
              : title || initialTournament?.title || 'Configuración del torneo'}
          </h1>
          <p className="text-xs text-slate-400">
            {mode === 'create'
              ? 'En preparación'
              : hasMatchesPlayed
              ? `En curso • ${enrolledCount} inscriptos`
              : `Configuración abierta • ${enrolledCount} inscriptos`}
          </p>
        </div>

        {mode === 'edit' && initialTournament ? (
          <button
            type="button"
            onClick={() => router.push(`/torneos/${initialTournament.id}`)}
            className="px-3.5 py-2 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-800 text-xs sm:text-sm font-medium text-slate-200 flex items-center gap-1.5 transition-colors"
          >
            <span>Detalles</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </button>
        ) : (
          <div className="w-20" />
        )}
      </header>

      {/* Mensaje de validación inline (reemplaza window.alert) */}
      {errorMessage && (
        <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs sm:text-sm text-red-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Cuerpo Principal Calm Sport UI */}
      <div className="bg-[#0b0f19] border border-slate-800/90 rounded-xl divide-y divide-slate-800/80">
        {/* SECCIÓN 1: DATOS BÁSICOS */}
        <section className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Nombre del torneo *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: 6° Torneo Abierto de Mar del Plata"
                className="w-full h-10 rounded-lg bg-[#0f1422] border border-slate-800 focus:border-slate-500 px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Fecha y hora
              </label>
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 rounded-lg bg-[#0f1422] border border-slate-800 focus:border-slate-500 px-3 text-xs sm:text-sm text-white focus:outline-none transition-colors"
              />
            </div>

            <div className="sm:col-span-3">
              <SelectDropdown
                label="Estado"
                value={status}
                onChange={setStatus}
                options={STATUS_OPTIONS}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Información y reglamento particular
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Horarios de acreditación, formato de cierre, notas para los participantes..."
              className="w-full rounded-lg bg-[#0f1422] border border-slate-800 focus:border-slate-500 p-3 text-sm text-white placeholder-slate-500 focus:outline-none resize-y transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Sede o club
              </label>
              <input
                type="text"
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                placeholder="Club Darderos Mar del Plata"
                className="w-full h-10 rounded-lg bg-[#0f1422] border border-slate-800 focus:border-slate-500 px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Ciudad
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mar del Plata"
                className="w-full h-10 rounded-lg bg-[#0f1422] border border-slate-800 focus:border-slate-500 px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors"
              />
            </div>
            <div>
              <SelectDropdown
                label="Provincia / Región"
                value={province}
                onChange={setProvince}
                options={provinceOptions}
                searchable
              />
            </div>
          </div>

          {selectedModalities.includes('PRESENCIAL') && (
            <div className="pt-1">
              <CalmCheckboxRow
                checked={clubBoardsEnabled}
                onChange={setClubBoardsEnabled}
                label="Automatizar dianas numeradas del club (Diana 1 .. N)"
                description="Habilita llamado a pista en TV 32&quot;, asignación automática de cruces y QR fijo por tablero."
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                  <SelectDropdown
                    label="Dianas físicas disponibles"
                    size="sm"
                    searchable={false}
                    value={String(boardsCount)}
                    onChange={(val) => setBoardsCount(Number(val))}
                    options={[1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 24, 32].map((n) => ({
                      value: String(n),
                      label: n === 1 ? '1 diana (Diana 1)' : `${n} dianas (Diana 1 a Diana ${n})`,
                    }))}
                  />
                </div>
                <CalmCheckboxRow
                  checked={autoAssignBoards}
                  onChange={setAutoAssignBoards}
                  label="Asignar automáticamente el próximo cruce libre al liberarse una diana"
                  description="Evita asignar jugadores que ya estén tirando en otra pista activa."
                />
              </CalmCheckboxRow>
            </div>
          )}
        </section>

        {/* SECCIÓN 2: MODALIDADES Y CIRCUITO (DESPLEGABLES SIMPLES Y MÚLTIPLES) */}
        <section className="p-4 sm:p-6 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Modalidad deportiva
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <MultiSelectCheckboxDropdown
              label="Tipos de juego habilitados"
              values={selectedModalities}
              onChange={handleModalitiesChange}
              options={MODALITY_OPTIONS}
              showBulkActions={false}
              placeholder="Seleccionar modalidad..."
            />

            <SelectDropdown
              label="Formato de equipo"
              value={isDoubles ? 'DOUBLES' : 'INDIVIDUAL'}
              onChange={(val) => setIsDoubles(val === 'DOUBLES')}
              options={GAME_MODE_OPTIONS}
            />

            {isDoubles ? (
              <SelectDropdown
                label="Formación de duplas"
                value={doublesPairingMode}
                onChange={setDoublesPairingMode}
                options={PAIRING_MODE_OPTIONS}
              />
            ) : (
              <SelectDropdown
                label="Circuito o liga"
                value={competitionMode}
                onChange={setCompetitionMode}
                options={availableCircuitOptions}
              />
            )}
          </div>

          {/* Si es en parejas, mostrar el selector de circuito limpio debajo */}
          {isDoubles && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <SelectDropdown
                label="Circuito o liga"
                value={competitionMode}
                onChange={setCompetitionMode}
                options={availableCircuitOptions}
              />
              {competitionMode === 'LOCAL_LEAGUE' && localLeagueOptions.length > 0 && (
                <SelectDropdown
                  label="Liga local asociada"
                  value={leagueId}
                  onChange={setLeagueId}
                  options={localLeagueOptions}
                />
              )}
              {competitionMode === 'NATIONAL_LEAGUE' && (
                <SelectDropdown
                  label="Baremo de fecha nacional"
                  value={nationalStageType}
                  onChange={setNationalStageType}
                  options={NATIONAL_STAGE_OPTIONS}
                />
              )}
            </div>
          )}

          {!isDoubles && competitionMode === 'LOCAL_LEAGUE' && localLeagueOptions.length > 0 && (
            <div className="max-w-sm">
              <SelectDropdown
                label="Liga local asociada"
                value={leagueId}
                onChange={setLeagueId}
                options={localLeagueOptions}
              />
            </div>
          )}

          {!isDoubles && competitionMode === 'NATIONAL_LEAGUE' && (
            <div className="max-w-sm">
              <SelectDropdown
                label="Baremo de fecha nacional"
                value={nationalStageType}
                onChange={setNationalStageType}
                options={NATIONAL_STAGE_OPTIONS}
              />
            </div>
          )}
        </section>

        {/* SECCIÓN 3: FORMATO DE COMPETICIÓN Y DISTANCIA (REVELACIÓN PROGRESIVA ESTILO N01) */}
        <section className="p-4 sm:p-6 space-y-2">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Estructura del cuadro y distancia
            </h2>
            {hasMatchesPlayed && !isAdmin && (
              <span className="text-[11px] text-amber-400">
                Formato bloqueado (partidos en curso)
              </span>
            )}
          </div>

          {/* Opción 1: Fase de Grupos / Round Robin */}
          <CalmCheckboxRow
            checked={format === 'ROUND_ROBIN'}
            disabled={hasMatchesPlayed && !isAdmin}
            onChange={(checked) => {
              if (checked) setFormat('ROUND_ROBIN');
            }}
            label="Fase de grupos (Round Robin + Playoffs)"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <SelectDropdown
                size="sm"
                label="Criterio de armado"
                value={groupSizingMode}
                onChange={setGroupSizingMode}
                options={GROUP_SIZING_MODE_OPTIONS}
              />

              {groupSizingMode === 'BY_ZONES' && (
                <SelectDropdown
                  size="sm"
                  label="Cantidad de zonas"
                  value={String(groupsCount)}
                  onChange={(v) => {
                    const nextZones = Number(v);
                    setGroupsCount(nextZones);
                    const nextQuota = nextZones * playersPerGroup * (isDoubles ? 2 : 1);
                    setMaxParticipants(Math.max(enrolledCount, nextQuota));
                  }}
                  options={GROUPS_COUNT_OPTIONS}
                />
              )}

              <SelectDropdown
                size="sm"
                label={isDoubles ? 'Parejas por zona' : 'Jugadores por zona'}
                value={String(playersPerGroup)}
                onChange={(v) => {
                  const nextPerZone = Number(v);
                  setPlayersPerGroup(nextPerZone);
                  if (groupSizingMode === 'BY_ZONES') {
                    const nextQuota = groupsCount * nextPerZone * (isDoubles ? 2 : 1);
                    setMaxParticipants(Math.max(enrolledCount, nextQuota));
                  }
                }}
                options={PLAYERS_PER_GROUP_OPTIONS}
              />

              <SelectDropdown
                size="sm"
                label="Clasificados por zona"
                value={String(qualifiersPerGroup)}
                onChange={(v) => setQualifiersPerGroup(Number(v))}
                options={QUALIFIERS_OPTIONS}
              />
              <SelectDropdown
                size="sm"
                label="Cupo total del torneo"
                value={String(maxParticipants)}
                onChange={(v) => {
                  const nextMax = Math.max(enrolledCount, Number(v));
                  setMaxParticipants(nextMax);
                  if (groupSizingMode === 'BY_ZONES' && groupsCount > 0) {
                    const units = isDoubles ? Math.max(2, Math.floor(nextMax / 2)) : nextMax;
                    const exactPerZone = Math.round(units / groupsCount);
                    if ([3, 4, 5, 6, 8].includes(exactPerZone)) {
                      setPlayersPerGroup(exactPerZone);
                    }
                  }
                }}
                options={quotaOptions}
              />
            </div>
            <p className="text-[11px] text-slate-400">
              {(() => {
                const totalUnits = isDoubles ? Math.max(1, Math.floor(maxParticipants / 2)) : maxParticipants;
                const unitLabel = isDoubles ? 'parejas' : 'jugadores';
                const estZones =
                  groupSizingMode === 'BY_PLAYERS_PER_ZONE'
                    ? Math.max(1, Math.round(totalUnits / Math.max(3, playersPerGroup)))
                    : groupsCount;
                const perZone = Math.max(1, Math.round(totalUnits / Math.max(1, estZones)));
                const totalAdvancing = estZones * qualifiersPerGroup;
                return groupSizingMode === 'BY_PLAYERS_PER_ZONE'
                  ? `Cálculo dinámico sobre inscriptos reales (objetivo ~${playersPerGroup} ${unitLabel} por zona). Con cupo máximo de ${maxParticipants} jugadores: ~${estZones} zonas (avanzan ${totalAdvancing} a Playoffs).`
                  : `Reparto automático equitativo de los inscriptos reales en ${groupsCount} ${
                      groupsCount === 1 ? 'zona' : 'zonas'
                    }. Con cupo completo (${maxParticipants} jugadores): ~${perZone} ${unitLabel} por zona (avanzan ${totalAdvancing} a Playoffs).`;
              })()}
            </p>
          </CalmCheckboxRow>

          {/* Opción 2: Eliminación Simple */}
          <CalmCheckboxRow
            checked={format === 'SINGLE_ELIMINATION'}
            disabled={hasMatchesPlayed && !isAdmin}
            onChange={(checked) => {
              if (checked) setFormat('SINGLE_ELIMINATION');
            }}
            label="Eliminación simple (cuadro directo)"
          >
            <div className="max-w-xs">
              <SelectDropdown
                size="sm"
                label="Cupo total del torneo"
                value={String(maxParticipants)}
                onChange={(v) => setMaxParticipants(Math.max(enrolledCount, Number(v)))}
                options={quotaOptions}
              />
            </div>
          </CalmCheckboxRow>

          {/* Opción 3: Doble Eliminación */}
          <CalmCheckboxRow
            checked={format === 'DOUBLE_ELIMINATION'}
            disabled={hasMatchesPlayed && !isAdmin}
            onChange={(checked) => {
              if (checked) setFormat('DOUBLE_ELIMINATION');
            }}
            label="Doble eliminación (cuadro de ganadores y perdedores)"
          >
            <div className="max-w-xs">
              <SelectDropdown
                size="sm"
                label="Cupo total del torneo"
                value={String(maxParticipants)}
                onChange={(v) => setMaxParticipants(Math.max(enrolledCount, Number(v)))}
                options={quotaOptions}
              />
            </div>
            <CalmCheckboxRow
              checked={grandFinalResetEnabled}
              onChange={setGrandFinalResetEnabled}
              label="Habilitar Gran Final Reset"
              description="Si el finalista invicto pierde el primer partido de la Gran Final, se juega un partido decisivo."
            />
          </CalmCheckboxRow>

          {/* Distancia de partidos */}
          <div className="pt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
              <SelectDropdown
                size="sm"
                label="Modo de distancia"
                value={distanceMode}
                onChange={setDistanceMode}
                options={DISTANCE_MODE_OPTIONS}
              />
              <SelectDropdown
                size="sm"
                label={distanceMode === 'SETS' ? 'Sets para ganar' : 'Distancia general'}
                value={String(baseTargetLegs)}
                onChange={(v) => setBaseTargetLegs(Number(v))}
                options={TARGET_LEGS_OPTIONS}
              />
              {distanceMode === 'SETS' && (
                <SelectDropdown
                  size="sm"
                  label="Legs por set"
                  value={String(legsPerSet)}
                  onChange={(v) => setLegsPerSet(Number(v))}
                  options={[
                    { value: '2', label: 'Primero a 2 legs' },
                    { value: '3', label: 'Primero a 3 legs' },
                  ]}
                />
              )}
            </div>

            <CalmCheckboxRow
              checked={customRoundDistance}
              onChange={setCustomRoundDistance}
              label="Configurar distancia personalizada por ronda (Cuartos, Semifinal, Final)"
            >
              <div className="max-w-lg border border-slate-800 rounded-lg divide-y divide-slate-800 bg-[#0f1422]/60">
                <div className="px-3 py-2 flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-slate-300">Cuartos de final</span>
                  <div className="w-56">
                    <SelectDropdown
                      size="sm"
                      value={String(quarterLegs)}
                      onChange={(v) => setQuarterLegs(Number(v))}
                      options={TARGET_LEGS_OPTIONS}
                    />
                  </div>
                </div>
                <div className="px-3 py-2 flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-slate-300">Semifinal</span>
                  <div className="w-56">
                    <SelectDropdown
                      size="sm"
                      value={String(semiLegs)}
                      onChange={(v) => setSemiLegs(Number(v))}
                      options={TARGET_LEGS_OPTIONS}
                    />
                  </div>
                </div>
                <div className="px-3 py-2 flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-slate-300">Final</span>
                  <div className="w-56">
                    <SelectDropdown
                      size="sm"
                      value={String(finalsLegs)}
                      onChange={(v) => {
                        const num = Number(v);
                        setFinalsLegs(num);
                        setGrandFinalLegs(num);
                      }}
                      options={TARGET_LEGS_OPTIONS}
                    />
                  </div>
                </div>
              </div>
            </CalmCheckboxRow>
          </div>
        </section>

        {/* SECCIÓN 4: ALCANCE, ACCESO, CO-ADMINS E INSCRIPCIÓN */}
        <section className="p-4 sm:p-6 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Alcance, permisos e inscripción
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectDropdown
              label="Ámbito geográfico"
              value={scopeLevel}
              onChange={setScopeLevel}
              options={SCOPE_OPTIONS}
            />

            {scopeLevel === 'NACIONAL' && (
              <SelectDropdown
                label="País del torneo"
                value={scopeCountry}
                onChange={setScopeCountry}
                options={countryOptions}
                searchable
              />
            )}

            {scopeLevel === 'PROVINCIAL' && (
              <SelectDropdown
                label="Provincia habilitada"
                value={scopeProvince}
                onChange={setScopeProvince}
                options={provinceOptions}
                searchable
              />
            )}

            {scopeLevel === 'CLUB' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Club o entidad anfitriona
                </label>
                <input
                  type="text"
                  value={scopeClub}
                  onChange={(e) => setScopeClub(e.target.value)}
                  className="w-full h-10 rounded-lg bg-[#0f1422] border border-slate-800 focus:border-slate-500 px-3.5 text-sm text-white focus:outline-none"
                />
              </div>
            )}

            <MultiSelectCheckboxDropdown
              label="Co-administradores designados"
              values={coAdminIds}
              onChange={setCoAdminIds}
              options={coAdminOptions}
              searchable
              searchPlaceholder="Buscar jugador registrado..."
              placeholder="Sin co-administradores adicionales"
            />
          </div>

          <div className="pt-1">
            {scopeLevel !== 'GLOBAL' && (
              <CalmCheckboxRow
                checked={restrictEnrollmentToScope}
                onChange={setRestrictEnrollmentToScope}
                label="Restringir inscripción automática solo a jugadores de este ámbito"
              />
            )}

            <CalmCheckboxRow
              checked={joinPasswordRequired}
              onChange={setJoinPasswordRequired}
              label="Solicitar PIN o contraseña para inscribirse"
            >
              <div className="max-w-xs">
                <input
                  type="text"
                  value={joinPassword}
                  onChange={(e) => setJoinPassword(e.target.value)}
                  placeholder="Ej: MDP2026"
                  className="w-full h-9 rounded-lg bg-[#0f1422] border border-slate-700 px-3 text-xs font-mono text-white focus:outline-none focus:border-slate-500"
                />
              </div>
            </CalmCheckboxRow>

            <CalmCheckboxRow
              checked={isPaid}
              onChange={(checked) => {
                setIsPaid(checked);
                if (!checked) {
                  setEntryFeeArs(0);
                  setPrizePoolArs(0);
                } else if (entryFeeArs === 0) {
                  setEntryFeeArs(10000);
                }
              }}
              label="Torneo con costo de inscripción"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Valor de inscripción (ARS)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={entryFeeArs}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value));
                      setEntryFeeArs(val);
                      if (hasCashPrizes) setPrizePoolArs(Math.round(maxParticipants * val));
                    }}
                    className="w-full h-9 rounded-lg bg-[#0f1422] border border-slate-700 px-3 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <CalmCheckboxRow
                checked={hasCashPrizes}
                onChange={(checked) => {
                  setHasCashPrizes(checked);
                  if (checked && prizePoolArs === 0) {
                    setPrizePoolArs(Math.round(maxParticipants * entryFeeArs));
                  } else if (!checked) {
                    setPrizePoolArs(0);
                  }
                }}
                label="Distribuir pozo de premios en efectivo (60% / 30% / 10%)"
              >
                <div className="max-w-xs space-y-2">
                  <label className="block text-xs text-slate-400">Pozo total estimado (ARS)</label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={prizePoolArs}
                    onChange={(e) => setPrizePoolArs(Math.max(0, Number(e.target.value)))}
                    className="w-full h-9 rounded-lg bg-[#0f1422] border border-slate-700 px-3 text-xs text-white focus:outline-none"
                  />
                  {prizePoolArs > 0 && (
                    <p className="text-[11px] text-slate-400">
                      1º ${Math.round(prizePoolArs * 0.6).toLocaleString('es-AR')} • 2º $
                      {Math.round(prizePoolArs * 0.3).toLocaleString('es-AR')} • 3º $
                      {Math.round(prizePoolArs * 0.1).toLocaleString('es-AR')}
                    </p>
                  )}
                </div>
              </CalmCheckboxRow>
            </CalmCheckboxRow>
          </div>

          {/* Enlaces compartibles limpios cuando el torneo ya existe */}
          {mode === 'edit' && initialTournament && (
            <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                {
                  key: 'PUBLIC',
                  label: 'Enlace de espectadores',
                  url: `${origin}/torneos/${initialTournament.id}?modo=espectador`,
                },
                {
                  key: 'ENROLL',
                  label: 'Enlace de inscripción',
                  url: `${origin}/torneos/${initialTournament.id}/inscripcion?joinToken=${joinToken}`,
                },
                {
                  key: 'DESK',
                  label: 'Mesa de control (planilleros)',
                  url: `${origin}/torneos/${initialTournament.id}?deskToken=${deskToken}`,
                },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => copyLink(item.key, item.url)}
                  className="px-3 py-2 rounded-lg bg-[#0f1422] hover:bg-slate-800/80 border border-slate-800 text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="text-xs text-slate-300 truncate">{item.label}</span>
                  <span className="text-[11px] text-slate-400 flex items-center gap-1 flex-shrink-0">
                    {copiedKey === item.key ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#00e676]" />
                        <span className="text-[#00e676]">Copiado</span>
                      </>
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Confirmación inline de regeneración de llave (reemplaza window.confirm) */}
      {confirmRegenerate && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Confirmar cambio de formato con partidos jugados</p>
              <p className="text-amber-200/80 mt-0.5">
                Al guardar, la llave se regenerará desde cero conservando los {enrolledCount}{' '}
                jugadores inscriptos.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={() => setConfirmRegenerate(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200 hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => persistAndNavigate(true)}
              className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950"
            >
              Sí, regenerar llave y guardar
            </button>
          </div>
        </div>
      )}

      {/* Barra de Acción Inferior Limpia Estilo N01 */}
      <div className="space-y-2.5">
        <button
          type="button"
          disabled={isSaving}
          onClick={() => persistAndNavigate(true)}
          className="w-full h-11 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <Save className="w-4 h-4" />
          <span>
            {isSaving
              ? 'Guardando...'
              : mode === 'create'
              ? 'Guardar y abrir inscripciones del torneo'
              : 'Guardar la configuración del torneo'}
          </span>
        </button>

        {mode === 'edit' && initialTournament && (
          <button
            type="button"
            onClick={() => router.push(`/torneos/${initialTournament.id}/inscripcion`)}
            className="w-full h-10 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-800 text-slate-200 font-medium text-xs sm:text-sm transition-colors"
          >
            Ir a gestión de inscriptos ({enrolledCount} / {maxParticipants})
          </button>
        )}
      </div>
    </div>
  );
};
