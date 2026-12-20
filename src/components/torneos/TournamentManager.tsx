'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  Tournament, 
  TournamentFormat, 
  TournamentType, 
  TournamentBracketMatch, 
  MatchConfig,
  TournamentStats,
  PlayerProfile,
  League,
  CompetitionMode,
  NationalStageType,
  RoundLegsConfig
} from '@/lib/types';
import { 
  MOCK_TOURNAMENTS, 
  MOCK_RANKINGS, 
  MOCK_CURRENT_USER, 
  USER_ICEMAN,
  COUNTRIES, 
  DEFAULT_LEAGUES,
  getCountryFlag, 
  isUserAdmin,
  isUserSuperAdmin,
  canUserManageTournaments
} from '@/lib/constants';
import { 
  getCurrentPlayerProfile, 
  getStoredTournaments, 
  saveStoredTournaments,
  getStoredTournamentHistory,
  saveStoredTournamentHistory,
  getStoredLeagues,
  saveStoredLeagues,
  fetchRegisteredPlayersFromCloud,
  fetchTournamentsFromCloud,
  saveTournamentToCloud,
  deleteTournamentFromCloud
} from '@/lib/storage';
import { matchBroadcast, BroadcastMatchPayload } from '@/lib/broadcast';
import { getAdminRequestHeaders } from '@/lib/client-auth';
import { findCanonicalPlayer } from '@/lib/players-data';
import { UltimateDartsCardData } from '@/components/jugadores/UltimateDartsCard';
import { TournamentBracket } from './TournamentBracket';
import { TournamentGroupStage, GroupMatch } from './TournamentGroupStage';
import { MatchDispatcherModal } from './MatchDispatcherModal';
import { WebcamSetupModal } from './WebcamSetupModal';
import { AdminMatchModal } from './AdminMatchModal';
import { SlotAssignModal } from './SlotAssignModal';
import { CreateLeagueModal } from './CreateLeagueModal';
import { LeagueManager } from './LeagueManager';
import { EditLeagueModal } from './EditLeagueModal';
import { NakkaTvBracketView } from './NakkaTvBracketView';
import { ClubBoardsControlPanel } from './ClubBoardsControlPanel';
import {
  assignMatchToClubBoard,
  autoAssignFreeClubBoards,
  patchTournamentBoardInCloud,
  releaseClubBoard,
} from '@/lib/club-boards';
import { TournamentSpectatorLivePanel } from './TournamentSpectatorLivePanel';
import { TournamentFormatAdvisor, TournamentFormatRecommendation } from './TournamentFormatAdvisor';
import { DartScorer } from '@/components/anotador/DartScorer';
import { 
  Trophy, 
  Plus, 
  MapPin, 
  Users, 
  DollarSign, 
  Shuffle, 
  Dices,
  Radio, 
  Globe, 
  Shield, 
  Flame, 
  Target, 
  Video, 
  CheckCircle2, 
  ArrowLeft,
  X,
  Tv,
  Calendar,
  History,
  ShieldAlert,
  Trash2,
  Archive,
  Award,
  Zap,
  Clock,
  Eye,
  ChevronRight,
  Share2,
  Link2,
  MessageCircle,
  Check,
  Pencil,
  Lock,
  Unlock,
  Play,
  Layers,
  UserMinus
} from 'lucide-react';

import { 
  generateSingleElimination, 
  generateDoubleElimination, 
  reportResult, 
  computePodium, 
  resetMatchSafely, 
  getNextPowerOfTwo,
  hasRealMatchesPlayed,
  Participant,
  SeedingMode,
  resolveCompetitorUnits,
  shuffleArray
} from '@/lib/bracket-engine';

// Helper de traducción y estilo visual de estados de torneo en español (sin cortes)
export function getTournamentStatusBadge(status: string) {
  switch (status) {
    case 'REGISTRATION_OPEN':
      return { label: 'Inscripción Abierta', className: 'bg-[#00e676]/15 text-[#00e676] border-[#00e676]/40' };
    case 'IN_PROGRESS':
      return { label: 'En Juego', className: 'bg-amber-500/15 text-amber-400 border-amber-500/40 animate-pulse' };
    case 'FINISHED':
      return { label: 'Finalizado', className: 'bg-slate-700/30 text-slate-300 border-slate-700/50' };
    case 'CANCELLED':
      return { label: 'Cancelado', className: 'bg-red-500/15 text-red-400 border-red-500/40' };
    default:
      return { label: status.replace('_', ' '), className: 'bg-[#00e676]/15 text-[#00e676] border-[#00e676]/40' };
  }
}
import { TournamentPodiumView } from './TournamentPodiumView';

// Helper para crear la lista de participantes para la siembra (Seeding)
function createTournamentParticipants(maxCount: number, firstPlayer?: PlayerProfile): Participant[] {
  if (!firstPlayer) return [];
  return [{
    id: firstPlayer.id || 'user-iceman-admin',
    name: firstPlayer.fullName || firstPlayer.nickname || 'Mariano Deux (ICEMAN)',
    nickname: firstPlayer.nickname || 'ICEMAN',
    avatarUrl: firstPlayer.avatarUrl || '/images/iceman-perfil.png',
    seed: 1,
    nationality: firstPlayer.nationality || 'Argentina',
    countryCode: firstPlayer.countryCode || 'AR'
  }];
}

// Generador de Eliminación Simple puro (Challonge/N01) con punteros y Byes
function generateDefaultBracket(
  tournamentId: string,
  roundLegs?: RoundLegsConfig,
  defaultLegs: number = 3,
  maxCount: number = 8,
  firstPlayer?: PlayerProfile
): TournamentBracketMatch[] {
  const participants = createTournamentParticipants(maxCount, firstPlayer);
  const distMode = roundLegs?.distanceMode || 'LEGS';
  const qfVal = roundLegs?.quarterFinals || defaultLegs;
  const bracketSize = getNextPowerOfTwo(maxCount);

  const rawMatches = generateSingleElimination(participants, {
    bracketSize,
    seeding: 'RANKED',
    includeThirdPlace: true,
    legTarget: qfVal,
    distanceMode: distMode,
    resolveByes: false // En creación durante inscripción abierta, los cupos incompletos no avanzan prematuramente
  });

  return rawMatches.map((m) => ({
    ...m,
    id: `${tournamentId}-${m.id}`,
    nextMatchId: m.nextMatchId ? `${tournamentId}-${m.nextMatchId}` : undefined,
    loserNextMatchId: m.loserNextMatchId ? `${tournamentId}-${m.loserNextMatchId}` : undefined
  }));
}

// Generador oficial de Doble Eliminación puro (Winners, Losers y Gran Final)
function generateDoubleEliminationBracket(
  tournamentId: string,
  roundLegs?: RoundLegsConfig,
  defaultLegs: number = 3,
  maxCount: number = 8,
  firstPlayer?: PlayerProfile
): TournamentBracketMatch[] {
  const participants = createTournamentParticipants(maxCount, firstPlayer);
  const distMode = roundLegs?.distanceMode || 'LEGS';
  const qfVal = roundLegs?.quarterFinals || defaultLegs;
  const bracketSize = getNextPowerOfTwo(maxCount);

  const rawMatches = generateDoubleElimination(participants, {
    bracketSize,
    seeding: 'RANKED',
    legTarget: qfVal,
    distanceMode: distMode,
    resolveByes: false // En creación durante inscripción abierta, los cupos incompletos no avanzan prematuramente
  });

  return rawMatches.map((m) => ({
    ...m,
    id: `${tournamentId}-${m.id}`,
    nextMatchId: m.nextMatchId ? `${tournamentId}-${m.nextMatchId}` : undefined,
    loserNextMatchId: m.loserNextMatchId ? `${tournamentId}-${m.loserNextMatchId}` : undefined
  }));
}

// Torneos históricos en limpio para producción
const SAMPLE_HISTORY_TOURNAMENTS: Tournament[] = [];

// Interfaz de props para soporte de deep linking y auto-inscripción
export interface TournamentManagerProps {
  initialTournamentId?: string | null;
  initialEnroll?: boolean;
}

export const TournamentManager: React.FC<TournamentManagerProps> = ({
  initialTournamentId,
  initialEnroll
}) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Pestaña principal: Torneos Activos vs Ligas & Posiciones vs Historial
  const [mainTab, setMainTab] = useState<'ACTIVE_TAB' | 'LEAGUES_TAB' | 'HISTORY_TAB'>('ACTIVE_TAB');

  // Ligas registradas (Nacional y Locales)
  const [leagues, setLeagues] = useState<League[]>(() => {
    return getStoredLeagues(DEFAULT_LEAGUES);
  });
  const [showCreateLeagueModal, setShowCreateLeagueModal] = useState(false);

  // Estado de torneos activos
  const [tournaments, setTournaments] = useState<Tournament[]>(() => {
    return getStoredTournaments(MOCK_TOURNAMENTS);
  });

  // Vista dentro de activos: Tabla General ('TABLE') o Detalle del Torneo ('DETAIL')
  const [activeViewMode, setActiveViewMode] = useState<'TABLE' | 'DETAIL'>('TABLE');
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);

  // Estados de edición de Torneos y Ligas
  const [tournamentToEdit, setTournamentToEdit] = useState<Tournament | null>(null);
  const [leagueToEdit, setLeagueToEdit] = useState<League | null>(null);

  // Estado de feedback al copiar enlaces de inscripción
  const [copiedTournamentId, setCopiedTournamentId] = useState<string | null>(null);
  const [copiedLinkType, setCopiedLinkType] = useState<string | null>(null);

  // Modal de Detalle de Modalidad y Lista de Inscriptos (para usuarios generales y no administradores)
  const [tournamentForPublicDetail, setTournamentForPublicDetail] = useState<Tournament | null>(null);

  // Subpestañas del torneo en detalle
  const [tournamentSubTab, setTournamentSubTab] = useState<'BRACKET' | 'GROUPS' | 'PLAYERS' | 'LIVE_BOARD'>('BRACKET');

  // Historial de torneos con soporte de temporadas 2026 y 2025
  const [historyTournaments, setHistoryTournaments] = useState<Tournament[]>(() => {
    return getStoredTournamentHistory([]);
  });
  const [selectedHistoryYear, setSelectedHistoryYear] = useState<string>('ALL');
  const [selectedHistoryTournamentId, setSelectedHistoryTournamentId] = useState<string | null>(null);

  // Modal de Detalle de Jugador (Ficha completa con trofeos, AVG e historial)
  const [selectedPlayerForDetail, setSelectedPlayerForDetail] = useState<UltimateDartsCardData | null>(null);
  const [showPlayerDetailModal, setShowPlayerDetailModal] = useState<boolean>(false);

  const handleOpenPlayerDetail = (playerIdOrName: string, playerName?: string) => {
    const pData = findCanonicalPlayer(playerIdOrName, playerName);
    const targetId = pData?.id || playerIdOrName;
    if (targetId) {
      router.push(`/jugadores/${encodeURIComponent(targetId)}`);
    }
  };

  // Perfil del usuario activo y permisos de administrador
  const [currentUser, setCurrentUser] = useState<PlayerProfile>(() => {
    return getCurrentPlayerProfile(MOCK_CURRENT_USER);
  });
  const isAdmin = canUserManageTournaments(currentUser);

  // Token de mesa de control y modo espectador desde URL
  const urlDeskToken = searchParams.get('deskToken');
  const isUrlSpectator =
    searchParams.get('modo') === 'espectador' || searchParams.get('spectator') === '1';

  const [activeDeskToken, setActiveDeskToken] = useState<string | null>(urlDeskToken);
  const [forceExitSpecialView, setForceExitSpecialView] = useState<boolean>(false);

  useEffect(() => {
    setActiveDeskToken(urlDeskToken);
    setForceExitSpecialView(false);
  }, [urlDeskToken, isUrlSpectator]);

  // Permiso estructural: Superadmin, Creador o Co-Administrador designado
  const isOwnerOrSystemAdmin = (t: Tournament | null | undefined): boolean => {
    if (!t) return false;
    if (isUserSuperAdmin(currentUser) || currentUser.email?.toLowerCase() === 'marianodeux@gmail.com') return true;
    if (t.creatorId && t.creatorId === currentUser.id) return true;
    if (t.coAdminIds && t.coAdminIds.includes(currentUser.id)) return true;
    if (!t.creatorId && isAdmin) return true;
    return false;
  };

  // Permiso operativo delegado por link de Mesa de Control (Planillero)
  const hasValidDeskToken = (t: Tournament | null | undefined): boolean => {
    if (!t || !activeDeskToken) return false;
    return t.deskToken === activeDeskToken || activeDeskToken === `desk-${t.id}`;
  };

  // Gobernanza de Torneo: Master Key para Superadmin/Creador/Co-Admin o Planillero autorizado
  const canManageTournament = (t: Tournament | null | undefined): boolean => {
    if (!t) return false;
    return isOwnerOrSystemAdmin(t) || hasValidDeskToken(t);
  };

  // Validación de Liga Local Activa del usuario organizador
  const userActiveLocalLeague = useMemo(() => {
    return leagues.find(l => 
      l.scope === 'LOCAL' && 
      l.status !== 'FINISHED' && 
      (l.creatorId === currentUser.id || (!l.creatorId && isAdmin))
    );
  }, [leagues, currentUser, isAdmin]);

  // Sincronización bidireccional con Supabase PostgreSQL en la nube y eventos locales
  useEffect(() => {
    let isMounted = true;
    fetchTournamentsFromCloud().then((cloudTourneys) => {
      if (!isMounted) return;
      if (cloudTourneys && cloudTourneys.length > 0) {
        setTournaments(cloudTourneys);
        saveStoredTournaments(cloudTourneys);
      } else {
        // Si la nube aún no tiene torneos, migrar automáticamente los locales a Supabase
        const local = getStoredTournaments(MOCK_TOURNAMENTS);
        if (local && local.length > 0) {
          local.forEach((t) => saveTournamentToCloud(t));
        }
      }
    }).catch((err) => console.warn('[TournamentManager] Error sincronizando torneos desde la nube:', err));

    const handleStorageUpdate = () => {
      setTournaments(getStoredTournaments(MOCK_TOURNAMENTS));
    };
    window.addEventListener('lpld_tournaments_updated', handleStorageUpdate);
    window.addEventListener('storage', handleStorageUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('lpld_tournaments_updated', handleStorageUpdate);
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, []);

  // Soporte de enlace directo para ver torneo o redirigir a inscripción dedicada
  useEffect(() => {
    if (!initialTournamentId) return;
    const target = tournaments.find((t) => t.id === initialTournamentId || t.slug === initialTournamentId);
    if (target) {
      setSelectedTournamentId(target.id);
      setActiveViewMode('DETAIL');
      if (initialEnroll) {
        router.replace(`/torneos/${encodeURIComponent(target.id)}/inscripcion`);
      }
    }
  }, [initialTournamentId, initialEnroll, tournaments, router]);

  // Copiar links directos hacia rutas dedicadas (Espectadores, Inscripción o Mesa de Control)
  const handleCopyCustomLink = (type: 'SPECTATOR' | 'ENROLL' | 'DESK', tourney: Tournament, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://locosporlosdardos.com.ar';
    let url = `${origin}/torneos/${encodeURIComponent(tourney.id)}?modo=espectador`;
    if (type === 'ENROLL') {
      url = `${origin}/torneos/${encodeURIComponent(tourney.id)}/inscripcion?joinToken=${tourney.joinToken || tourney.id}`;
    } else if (type === 'DESK') {
      url = `${origin}/torneos/${encodeURIComponent(tourney.id)}?deskToken=${tourney.deskToken || 'desk-' + tourney.id}`;
    }

    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        setCopiedLinkType(`${type}-${tourney.id}`);
        setTimeout(() => setCopiedLinkType(null), 3000);
      }).catch(() => {});
    }
  };

  // Copiar link directo de inscripción al portapapeles
  const handleCopyEnrollLink = (tourney: Tournament, e?: React.MouseEvent) => {
    handleCopyCustomLink('ENROLL', tourney, e);
  };

  // Generar URL de WhatsApp para invitar e inscribirse directamente
  const getWhatsAppShareUrl = (tourney: Tournament) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://locosporlosdardos.com.ar';
    const link = `${origin}/torneos/${encodeURIComponent(tourney.id)}/inscripcion`;
    const text = `🎯 *¡Inscripción Abierta para ${tourney.title}!* 🎯\nModalidad: ${tourney.format === 'DOUBLE_ELIMINATION' ? 'Doble Eliminación' : 'Eliminación Simple'}\n${tourney.isPaid ? `Premio: $${tourney.prizePoolArs?.toLocaleString('es-AR')} ARS` : 'Torneo Gratuito'}\n\n👉 *Inscríbete directamente aquí:* ${link}`;
    return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
  };

  // Transmisión en vivo de pista
  const [liveMatch, setLiveMatch] = useState<BroadcastMatchPayload | null>(null);

  // Modales
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [showWebcamModal, setShowWebcamModal] = useState(false);
  const [showTvModal, setShowTvModal] = useState(false);

  // Partido seleccionado en bracket para dispatch interactivo
  const [selectedBracketMatch, setSelectedBracketMatch] = useState<TournamentBracketMatch | null>(null);

  // Partido para administración manual (ICEMAN full admin)
  const [adminMatchToEdit, setAdminMatchToEdit] = useState<TournamentBracketMatch | null>(null);

  // Partida en vivo activa en el Anotador Oficial
  const [activeLiveMatchConfig, setActiveLiveMatchConfig] = useState<MatchConfig | null>(null);
  const [activeLiveMatchOrigin, setActiveLiveMatchOrigin] = useState<{ type: 'BRACKET' | 'GROUP'; id: string; modality?: 'PRESENCIAL' | 'ONLINE' } | null>(null);

  // Modal de asignación de slots estilo Nakka N01
  const [slotAssignTarget, setSlotAssignTarget] = useState<{ match: TournamentBracketMatch; slotIndex: 1 | 2 } | null>(null);

  // Jugadores de la comunidad disponibles en la nube
  const [communityPlayers, setCommunityPlayers] = useState<PlayerProfile[]>([]);

  // Lista de inscriptos locales (fallback)
  const [enrolledPlayers, setEnrolledPlayers] = useState([
    { id: currentUser.id, name: currentUser.fullName, nickname: currentUser.nickname, avg: currentUser.estimatedAvg || 48, hasWebcam: true }
  ]);

  useEffect(() => {
    fetchRegisteredPlayersFromCloud().then((cloud) => {
      if (cloud && cloud.length > 0) {
        setCommunityPlayers(cloud);
        setEnrolledPlayers((prev) => {
          const map = new Map<string, { id: string; name: string; nickname: string; avg: number; hasWebcam: boolean }>();
          prev.forEach((p) => map.set(p.id, p));
          cloud.forEach((c) => {
            if (!map.has(c.id)) {
              map.set(c.id, {
                id: c.id,
                name: c.fullName || c.nickname,
                nickname: c.nickname,
                avg: c.estimatedAvg || c.stats?.overallAvg || 45,
                hasWebcam: true
              });
            }
          });
          return Array.from(map.values());
        });
      }
    });
  }, []);

  // Formulario nuevo torneo y modalidades
  const [newTitle, setNewTitle] = useState('');
  const [newCompetitionMode, setNewCompetitionMode] = useState<CompetitionMode>('STANDALONE_DAY');
  const [newLeagueId, setNewLeagueId] = useState<string>('league-local-mdq');
  const [newNationalStageType, setNewNationalStageType] = useState<NationalStageType>('ONLINE');
  const [newType, setNewType] = useState<TournamentType>('PRESENCIAL');
  const [newFormat, setNewFormat] = useState<TournamentFormat>('SINGLE_ELIMINATION');
  const [newIsDoubles, setNewIsDoubles] = useState<boolean>(false);
  const [newBestOfLegs, setNewBestOfLegs] = useState(5);
  const [newVenue, setNewVenue] = useState('Sede Darderos Mar del Plata');
  const [newCity, setNewCity] = useState('Mar del Plata');
  const [newProvince, setNewProvince] = useState('Buenos Aires');
  const [newIsPaid, setNewIsPaid] = useState<boolean>(true);
  const [newHasCashPrizes, setNewHasCashPrizes] = useState<boolean>(true);
  const [newEntryFee, setNewEntryFee] = useState(10000);
  const [newMaxParticipants, setNewMaxParticipants] = useState(32);
  const [newPrizePool, setNewPrizePool] = useState(320000); // 32 * 10000 auto calculado

  // Configuración Detallada por Instancia de Llave
  const [showDetailedConfig, setShowDetailedConfig] = useState(false);
  const [newDistanceMode, setNewDistanceMode] = useState<'LEGS' | 'SETS'>('LEGS');
  const [newLegsPerSet, setNewLegsPerSet] = useState<number>(5);
  const [newQuarterLegs, setNewQuarterLegs] = useState(3);
  const [newSemiLegs, setNewSemiLegs] = useState(4);
  const [newFinalsLegs, setNewFinalsLegs] = useState(5);
  const [newLosersRoundLegs, setNewLosersRoundLegs] = useState(3);
  const [newLosersFinalsLegs, setNewLosersFinalsLegs] = useState(4);
  const [newGrandFinalLegs, setNewGrandFinalLegs] = useState(5);

  // Configuración de Zonas / Liga
  const [newGroupsCount, setNewGroupsCount] = useState(2);
  const [newPlayersPerGroup, setNewPlayersPerGroup] = useState(4);
  const [newQualifiersPerGroup, setNewQualifiersPerGroup] = useState(2);
  const [newDoubleRoundRobin, setNewDoubleRoundRobin] = useState(false);
  const [newTiebreakerDifference, setNewTiebreakerDifference] = useState(true);

  // Suscripción a broadcast y eventos de perfil
  useEffect(() => {
    const unsub = matchBroadcast.subscribe((data) => {
      setLiveMatch(data);
    });
    const handleProfileUpdate = (e: any) => {
      if (e.detail) setCurrentUser(e.detail);
    };
    window.addEventListener('lpld_profile_updated', handleProfileUpdate);
    return () => {
      unsub();
      window.removeEventListener('lpld_profile_updated', handleProfileUpdate);
    };
  }, []);

  const currentTournament = tournaments.find((t) => t.id === selectedTournamentId) || null;

  const effectiveSpectatorMode = Boolean(
    currentTournament &&
    activeViewMode === 'DETAIL' &&
    isUrlSpectator &&
    !forceExitSpecialView
  );

  const effectiveDeskMode = Boolean(
    currentTournament &&
    activeViewMode === 'DETAIL' &&
    !effectiveSpectatorMode &&
    hasValidDeskToken(currentTournament) &&
    !forceExitSpecialView
  );

  const handleExitSpecialView = () => {
    setForceExitSpecialView(true);
    if (currentTournament) {
      router.replace(`/torneos/${encodeURIComponent(currentTournament.id)}`);
    }
  };

  useEffect(() => {
    if (effectiveSpectatorMode && (tournamentSubTab === 'PLAYERS' || tournamentSubTab === 'LIVE_BOARD')) {
      setTournamentSubTab(currentTournament?.format === 'ROUND_ROBIN' ? 'GROUPS' : 'BRACKET');
    }
  }, [effectiveSpectatorMode, tournamentSubTab, currentTournament?.format]);

  // En torneos de Fase de Grupos, iniciar por defecto en la pestaña de grupos si aún no hay cruces de playoffs armados
  useEffect(() => {
    if (currentTournament?.format === 'ROUND_ROBIN' && tournamentSubTab === 'BRACKET') {
      const hasPlayoffsWithPlayers = currentTournament.matches && currentTournament.matches.some(m => m.player1 || m.player2);
      if (!hasPlayoffsWithPlayers) {
        setTournamentSubTab('GROUPS');
      }
    }
  }, [currentTournament?.id, currentTournament?.format]);

  // Años disponibles en el Historial de Torneos
  const availableHistoryYears = useMemo(() => {
    const years = new Set<string>();
    historyTournaments.forEach((t) => {
      const y = new Date(t.startDate).getFullYear().toString();
      years.add(y);
    });
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [historyTournaments]);

  // Torneos filtrados por año en Historial
  const filteredHistoryTournaments = useMemo(() => {
    if (selectedHistoryYear === 'ALL') return historyTournaments;
    return historyTournaments.filter((t) => new Date(t.startDate).getFullYear().toString() === selectedHistoryYear);
  }, [historyTournaments, selectedHistoryYear]);

  const currentHistoryTournament = filteredHistoryTournaments.find((t) => t.id === selectedHistoryTournamentId) || filteredHistoryTournaments[0] || historyTournaments[0] || null;

  // Actualizar resultado en el Cuadro Eliminatorio (en caliente con Pure Engine)
  const handleUpdateMatchScore = (
    matchId: string, 
    p1Score: number, 
    p2Score: number, 
    winnerId?: string, 
    note?: string,
    modality?: 'PRESENCIAL' | 'ONLINE'
  ) => {
    if (!selectedTournamentId) return;

    setTournaments((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== selectedTournamentId || !t.matches) return t;

        let updatedMatches: TournamentBracketMatch[];
        if (winnerId) {
          // Motor puro: enrutamiento exacto por punteros (nextMatchId / loserNextMatchId)
          const reported = reportResult(t.matches, matchId, {
            scoreP1: p1Score,
            scoreP2: p2Score,
            winnerId,
            note
          });
          updatedMatches = reported.map((m) => {
            if (m.id === matchId) {
              return {
                ...m,
                playedModality: modality || m.playedModality,
                assignedBoardNumber: undefined,
                boardAssignedAt: undefined,
              };
            }
            return m;
          });
        } else {
          // Partido en vivo sin ganador definitivo todavía
          updatedMatches = t.matches.map((m) => {
            if (m.id === matchId) {
              return {
                ...m,
                scoreP1: p1Score,
                scoreP2: p2Score,
                note: note !== undefined ? note : m.note,
                status: 'LIVE' as const,
                playedModality: modality || m.playedModality
              };
            }
            return m;
          });
        }

        // Computar Podio Oficial de Premiación automáticamente (1º Oro, 2º Plata, 3º Bronce)
        const format = t.format === 'DOUBLE_ELIMINATION' ? 'DOUBLE_ELIMINATION' : 'SINGLE_ELIMINATION';
        const calculatedPodium = computePodium(updatedMatches, format);

        const nextBase: Tournament = {
          ...t,
          matches: updatedMatches,
          podium: calculatedPodium
        };
        return winnerId && nextBase.autoAssignBoards
          ? autoAssignFreeClubBoards(nextBase)
          : nextBase;
      });

      saveStoredTournaments(updated);
      const updatedTourney = updated.find(t => t.id === selectedTournamentId);
      if (updatedTourney) saveTournamentToCloud(updatedTourney);
      return updated;
    });
  };

  const handleAssignMatchBoardFromDispatcher = async (
    matchId: string,
    boardNumber: number | null
  ) => {
    if (!currentTournament) return;
    let optimistic: Tournament = currentTournament;
    if (boardNumber && boardNumber > 0) {
      optimistic = assignMatchToClubBoard(currentTournament, matchId, boardNumber);
    } else {
      const prevBoard =
        currentTournament.matches?.find((m) => m.id === matchId)?.assignedBoardNumber ||
        Object.values<any>(currentTournament.groupStageData?.zonesState || {})
          .flatMap((z: any) => z?.matches || [])
          .find((gm: any) => gm.id === matchId)?.assignedBoardNumber;
      if (prevBoard) {
        optimistic = releaseClubBoard(currentTournament, prevBoard);
      }
    }
    setTournaments((prev) => {
      const next = prev.map((t) => (t.id === currentTournament.id ? optimistic : t));
      saveStoredTournaments(next);
      return next;
    });
    const cloud =
      boardNumber && boardNumber > 0
        ? await patchTournamentBoardInCloud(currentTournament.id, {
            action: 'ASSIGN_BOARD',
            boardNumber,
            matchId,
          })
        : optimistic !== currentTournament
        ? await saveTournamentToCloud(optimistic).then(() => null)
        : null;
    if (cloud) {
      setTournaments((prev) => {
        const next = prev.map((t) => (t.id === cloud.id ? cloud : t));
        saveStoredTournaments(next);
        return next;
      });
    }
  };

  // Administrador: Declarar Walkover (W.O.) y avanzar
  const handleAdminAdvanceWalkover = (matchId: string, winnerId: string, absentPlayerName: string) => {
    if (!currentTournament || !canManageTournament(currentTournament)) return;
    const match = currentTournament.matches?.find((m) => m.id === matchId);
    if (!match) return;

    const legsToWin = match.legTarget || Math.ceil(currentTournament.bestOfLegs / 2);
    const p1Score = match.player1?.id === winnerId ? legsToWin : 0;
    const p2Score = match.player2?.id === winnerId ? legsToWin : 0;
    const note = `W.O. (${absentPlayerName} ausente)`;

    handleUpdateMatchScore(matchId, p1Score, p2Score, winnerId, note);
  };

  // Administrador: Resetear partido de forma segura con cascada
  const handleAdminResetMatch = (matchId: string) => {
    if (!selectedTournamentId || !canManageTournament(currentTournament)) return;

    setTournaments((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== selectedTournamentId || !t.matches) return t;

        const updatedMatches = resetMatchSafely(t.matches, matchId, true);
        const format = t.format === 'DOUBLE_ELIMINATION' ? 'DOUBLE_ELIMINATION' : 'SINGLE_ELIMINATION';
        const calculatedPodium = computePodium(updatedMatches, format);

        return {
          ...t,
          matches: updatedMatches,
          podium: calculatedPodium
        };
      });

      saveStoredTournaments(updated);
      const updatedTourney = updated.find(t => t.id === selectedTournamentId);
      if (updatedTourney) saveTournamentToCloud(updatedTourney);
      return updated;
    });
  };

  // Inscriptos del torneo actual (por torneo específico, con soporte fallback)
  const tournamentEnrolledList = useMemo(() => {
    if (!currentTournament) return [];
    if (Array.isArray(currentTournament.enrolledPlayers)) {
      return currentTournament.enrolledPlayers;
    }
    return [
      {
        id: currentUser.id,
        name: currentUser.fullName,
        nickname: currentUser.nickname,
        avatarUrl: currentUser.avatarUrl || '/images/iceman-perfil.png',
        seed: 1,
        avg: currentUser.estimatedAvg || 48,
        hasWebcam: true,
        nationality: currentUser.nationality || 'Argentina',
        countryCode: currentUser.countryCode || 'AR',
        enrolledAt: currentTournament.startDate
      }
    ];
  }, [currentTournament, currentUser]);

  const isCurrentUserEnrolled = useMemo(() => {
    return tournamentEnrolledList.some(
      (p) => p.id === currentUser.id || p.name?.toLowerCase() === currentUser.fullName?.toLowerCase()
    );
  }, [tournamentEnrolledList, currentUser]);

  // Inscripción y acreditación de jugadores al torneo
  const handleEnrollPlayer = (playerData: { 
    name: string; 
    pin: string; 
    useWebcam: boolean;
    teammateId?: string;
    teammateName?: string;
    pairingStatus?: 'CONFIRMED' | 'PENDING_PARTNER' | 'BLIND_DRAW';
  }) => {
    if (!currentTournament) return;

    const matchedProfile = communityPlayers.find(
      (cp) => cp.fullName?.toLowerCase() === playerData.name.toLowerCase() ||
              cp.nickname?.toLowerCase() === playerData.name.toLowerCase()
    ) || (currentUser.fullName?.toLowerCase() === playerData.name.toLowerCase() ? currentUser : null);

    const newPlayerItem = {
      id: matchedProfile?.id || `enrolled-${Date.now()}`,
      name: matchedProfile?.fullName || playerData.name,
      nickname: matchedProfile?.nickname || playerData.name,
      avatarUrl: matchedProfile?.avatarUrl || '/logos/logo-mdq.png',
      seed: (currentTournament.enrolledPlayers?.length || 0) + 1,
      avg: matchedProfile?.estimatedAvg || 45,
      nationality: matchedProfile?.nationality || 'Argentina',
      countryCode: matchedProfile?.countryCode || 'AR',
      enrolledAt: new Date().toISOString(),
      teammateId: playerData.teammateId,
      teammateName: playerData.teammateName,
      pairingStatus: playerData.pairingStatus
    };

    setTournaments((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== currentTournament.id) return t;

        const currentEnrolled = t.enrolledPlayers || [];
        if (currentEnrolled.some((p) => p.id === newPlayerItem.id || p.name.toLowerCase() === newPlayerItem.name.toLowerCase())) {
          alert(`"${newPlayerItem.name}" ya se encuentra inscripto en este torneo.`);
          return t;
        }

        const newEnrolled = [...currentEnrolled, newPlayerItem];
        return {
          ...t,
          enrolledPlayers: newEnrolled,
          registeredCount: newEnrolled.length
        };
      });

      saveStoredTournaments(updated);
      const updatedTourney = updated.find((t) => t.id === currentTournament.id);
      if (updatedTourney) saveTournamentToCloud(updatedTourney);
      return updated;
    });

    // Si es un jugador nuevo ingresado por nombre personalizado, generar automáticamente su perfil federado en la nube (Opción C)
    if (!matchedProfile && playerData.name.trim()) {
      fetch('/api/jugadores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: {
            fullName: playerData.name.trim(),
            nickname: playerData.name.trim().split(' ')[0],
            city: currentTournament.city || 'Mar del Plata',
            province: currentTournament.province || 'Buenos Aires',
            club: 'Darderos Mar del Plata',
            estimatedAvg: 45.0,
            category: 'INTERMEDIA',
            role: 'PLAYER',
            status: 'ACTIVE'
          }
        })
      }).then(res => res.json()).then(data => {
        if (data.success && data.profile) {
          setCommunityPlayers(prev => {
            if (prev.some(p => p.id === data.profile.id)) return prev;
            return [...prev, data.profile];
          });
        }
      }).catch(err => console.warn('[Auto Player Creation Cloud Error]', err));
    }

    setShowEnrollModal(false);
  };

  // Dar de baja / quitar a un jugador inscripto del torneo
  const handleRemovePlayer = (playerId: string, playerName: string) => {
    if (!currentTournament) return;

    const isAdmin = canManageTournament(currentTournament);
    const isSelf = currentUser.id === playerId || currentUser.fullName?.toLowerCase() === playerName.toLowerCase();

    if (!isAdmin && !isSelf) {
      alert('Solo los administradores del torneo o el propio jugador pueden gestionar la baja.');
      return;
    }

    // Verificar si el jugador ya jugó algún partido con resultados
    const hasPlayedMatches = currentTournament.matches?.some(
      (m) =>
        (m.player1?.id === playerId || m.player1?.name?.toLowerCase() === playerName.toLowerCase() ||
         m.player2?.id === playerId || m.player2?.name?.toLowerCase() === playerName.toLowerCase()) &&
        (m.scoreP1 > 0 || m.scoreP2 > 0 || Boolean(m.winnerId))
    );

    const confirmMsg = hasPlayedMatches
      ? `El jugador "${playerName}" ya cuenta con resultados registrados en el cuadro. ¿Deseas removerlo de la lista de inscriptos? Deberás reasignar sus partidos manualmente si fuera necesario.`
      : `¿Estás seguro de que deseas quitar a "${playerName}" de los inscriptos de este torneo?`;

    if (!window.confirm(confirmMsg)) return;

    setTournaments((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== currentTournament.id) return t;

        const currentEnrolled = Array.isArray(t.enrolledPlayers) ? t.enrolledPlayers : tournamentEnrolledList;
        const newEnrolled = currentEnrolled.filter(
          (p) => p.id !== playerId && p.name?.toLowerCase() !== playerName.toLowerCase()
        );

        // Limpiar también de los partidos de la llave que aún no se hayan jugado
        let updatedMatches = t.matches;
        if (updatedMatches && Array.isArray(updatedMatches)) {
          updatedMatches = updatedMatches.map((m) => {
            let p1 = m.player1;
            let p2 = m.player2;
            let changed = false;

            if (p1 && (p1.id === playerId || p1.name?.toLowerCase() === playerName.toLowerCase()) && !m.winnerId && m.scoreP1 === 0 && m.scoreP2 === 0) {
              p1 = undefined;
              changed = true;
            }
            if (p2 && (p2.id === playerId || p2.name?.toLowerCase() === playerName.toLowerCase()) && !m.winnerId && m.scoreP1 === 0 && m.scoreP2 === 0) {
              p2 = undefined;
              changed = true;
            }

            if (changed) {
              return {
                ...m,
                player1: p1,
                player2: p2,
                status: 'SCHEDULED' as const
              };
            }
            return m;
          });
        }

        // Si hay fase de grupos guardada, removerlo también de las duplas o zonas
        let updatedGroupData = t.groupStageData;
        if (updatedGroupData && updatedGroupData.zonesState) {
          const newZonesState = { ...updatedGroupData.zonesState };
          Object.keys(newZonesState).forEach((k) => {
            const keyNum = Number(k);
            if (newZonesState[keyNum]?.players) {
              newZonesState[keyNum] = {
                ...newZonesState[keyNum],
                players: newZonesState[keyNum].players.filter(
                  (p: any) => p.id !== playerId && p.name?.toLowerCase() !== playerName.toLowerCase()
                )
              };
            }
          });
          updatedGroupData = { ...updatedGroupData, zonesState: newZonesState };
        }

        return {
          ...t,
          enrolledPlayers: newEnrolled,
          registeredCount: newEnrolled.length,
          matches: updatedMatches,
          groupStageData: updatedGroupData
        };
      });

      saveStoredTournaments(updated);
      const updatedTourney = updated.find((t) => t.id === currentTournament.id);
      if (updatedTourney) saveTournamentToCloud(updatedTourney);
      return updated;
    });

    // Sincronizar eliminación en la nube para inscripciones federadas
    fetch(`/api/inscripciones?id=${encodeURIComponent(playerId)}`, {
      method: 'DELETE',
      headers: getAdminRequestHeaders()
    }).catch((err) => console.warn('[Desinscripción Cloud Error]:', err));
  };

  // Motor Nakka N01: Asignación Automática de la Llave
  const handleAutoAssignBracket = (isRandom: boolean) => {
    if (!currentTournament) return;
    const { competitors, unpairedPlayers } = resolveCompetitorUnits(currentTournament);

    if (competitors.length === 0) {
      alert('Debes tener al menos un competidor o pareja inscripta para realizar la asignación.');
      return;
    }

    if (currentTournament.isDoubles && unpairedPlayers.length > 0) {
      alert(`Aviso: Hay ${unpairedPlayers.length} jugador(es) sin compañero asignado. Se sembrarán las ${competitors.length} duplas confirmadas en la llave.`);
    }

    // Dimensionamiento matemático Nakka N01 / Challonge:
    // Al presionar "Asignación Automática", dimensionamos la llave a la potencia de 2 exacta de los competidores reales
    // y resolvemos los Byes inmediatamente (resolveByes = true) para que los competidores con pase libre
    // avancen de inmediato a la siguiente ronda (Cuartos) y todos los partidos queden listos para jugar sin slots varados.
    const bracketSize = getNextPowerOfTwo(competitors.length);
    const resolveByes = true;
    const legTarget = currentTournament.bestOfLegs || 3;
    const distMode = currentTournament.roundLegsConfig?.distanceMode || 'LEGS';
    const seedingMode: SeedingMode = isRandom ? 'RANDOM' : 'RANKED';

    let rawMatches: TournamentBracketMatch[] = [];
    if (currentTournament.format === 'DOUBLE_ELIMINATION') {
      rawMatches = generateDoubleElimination(competitors, {
        bracketSize,
        seeding: seedingMode,
        legTarget,
        distanceMode: distMode,
        resolveByes,
        grandFinalReset: currentTournament.grandFinalResetEnabled !== false,
        roundLegsConfig: currentTournament.roundLegsConfig
      });
    } else {
      rawMatches = generateSingleElimination(competitors, {
        bracketSize,
        seeding: seedingMode,
        includeThirdPlace: true,
        legTarget,
        distanceMode: distMode,
        resolveByes,
        roundLegsConfig: currentTournament.roundLegsConfig
      });
    }

    const namespacedMatches = rawMatches.map((m) => ({
      ...m,
      id: m.id.startsWith(currentTournament.id) ? m.id : `${currentTournament.id}-${m.id}`,
      nextMatchId: m.nextMatchId ? (m.nextMatchId.startsWith(currentTournament.id) ? m.nextMatchId : `${currentTournament.id}-${m.nextMatchId}`) : undefined,
      loserNextMatchId: m.loserNextMatchId ? (m.loserNextMatchId.startsWith(currentTournament.id) ? m.loserNextMatchId : `${currentTournament.id}-${m.loserNextMatchId}`) : undefined
    }));

    setTournaments((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== currentTournament.id) return t;
        return {
          ...t,
          matches: namespacedMatches
        };
      });
      saveStoredTournaments(updated);
      const updatedTourney = updated.find((t) => t.id === currentTournament.id);
      if (updatedTourney) saveTournamentToCloud(updatedTourney);
      return updated;
    });
  };

  // Motor Nakka N01: Despejar / Limpiar Llave a Slots Vacíos
  const handleClearBracket = () => {
    if (!currentTournament) return;
    const bracketSize = getNextPowerOfTwo(currentTournament.maxParticipants || 8);
    const legTarget = currentTournament.bestOfLegs || 3;
    const distMode = currentTournament.roundLegsConfig?.distanceMode || 'LEGS';

    let rawMatches: TournamentBracketMatch[] = [];
    if (currentTournament.format === 'DOUBLE_ELIMINATION') {
      rawMatches = generateDoubleElimination([], {
        bracketSize,
        legTarget,
        distanceMode: distMode
      });
    } else {
      rawMatches = generateSingleElimination([], {
        bracketSize,
        includeThirdPlace: true,
        legTarget,
        distanceMode: distMode
      });
    }

    const clearedMatches = rawMatches.map((m) => ({
      ...m,
      id: m.id.startsWith(currentTournament.id) ? m.id : `${currentTournament.id}-${m.id}`,
      nextMatchId: m.nextMatchId ? (m.nextMatchId.startsWith(currentTournament.id) ? m.nextMatchId : `${currentTournament.id}-${m.nextMatchId}`) : undefined,
      loserNextMatchId: m.loserNextMatchId ? (m.loserNextMatchId.startsWith(currentTournament.id) ? m.loserNextMatchId : `${currentTournament.id}-${m.loserNextMatchId}`) : undefined,
      player1: undefined,
      player2: undefined,
      scoreP1: 0,
      scoreP2: 0,
      winnerId: undefined,
      status: 'SCHEDULED' as const
    }));

    setTournaments((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== currentTournament.id) return t;
        return {
          ...t,
          matches: clearedMatches,
          podium: {}
        };
      });
      saveStoredTournaments(updated);
      const updatedTourney = updated.find((t) => t.id === currentTournament.id);
      if (updatedTourney) saveTournamentToCloud(updatedTourney);
      return updated;
    });
  };

  // Apertura de Pantalla TV de 32" Estilo Nakka N01
  const handleOpenTvWindow = () => {
    if (!currentTournament) return;
    const tvUrl = `/torneos/tv-bracket?id=${encodeURIComponent(currentTournament.id)}`;
    const popup = window.open(
      tvUrl,
      'NakkaTvWindow',
      'width=1920,height=1080,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=no'
    );
    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      // Si el navegador bloqueó la ventana emergente, abrimos el modal full-screen in-app
      setShowTvModal(true);
    }
  };

  // Motor Nakka N01: Sorteo a Ciegas de Parejas (Blind Draw)
  const handleBlindDrawPairs = () => {
    if (!currentTournament) return;
    if (tournamentEnrolledList.length < 2) {
      alert('Se necesitan al menos 2 jugadores inscriptos para sortear parejas.');
      return;
    }

    if (!window.confirm('¿Deseas realizar el Sorteo a Ciegas (Blind Draw) de Parejas? Se mezclarán aleatoriamente los inscriptos para conformar las duplas de la llave.')) {
      return;
    }

    // 1. Barajar jugadores con Fisher-Yates genuino
    const shuffled = shuffleArray([...tournamentEnrolledList]);

    // 2. Conformar duplas
    const pairs: Participant[] = [];
    const registeredPairsList: any[] = [];
    let oddPlayer: any = null;

    for (let i = 0; i < shuffled.length; i += 2) {
      const p1 = shuffled[i];
      const p2 = shuffled[i + 1];

      if (p2) {
        const pairId = `pair-${p1.id}-${p2.id}`;
        const pairName = `${p1.nickname || p1.name} & ${p2.nickname || p2.name}`;
        pairs.push({
          id: pairId,
          name: pairName,
          nickname: `${p1.nickname || p1.name} / ${p2.nickname || p2.name}`,
          avatarUrl: p1.avatarUrl || p2.avatarUrl || '/logos/logo-mdq.png',
          seed: Math.floor(i / 2) + 1,
          avg: Math.round(((p1.avg || 45) + (p2.avg || 45)) / 2),
          nationality: p1.nationality || p2.nationality || 'Argentina',
          countryCode: p1.countryCode || p2.countryCode || 'AR',
          teamMembers: [
            { id: p1.id, name: p1.name, avatarUrl: p1.avatarUrl },
            { id: p2.id, name: p2.name, avatarUrl: p2.avatarUrl }
          ]
        });
        registeredPairsList.push({
          id: pairId,
          player1Id: p1.id,
          player1Name: p1.name,
          player1Avatar: p1.avatarUrl,
          player2Id: p2.id,
          player2Name: p2.name,
          player2Avatar: p2.avatarUrl,
          seed: Math.floor(i / 2) + 1
        });
      } else {
        oddPlayer = p1;
      }
    }

    // 3. Sembrar parejas en la llave sin crear slots ficticios para jugadores impares
    const bracketSize = getNextPowerOfTwo(pairs.length);
    const legTarget = currentTournament.bestOfLegs || 3;
    const distMode = currentTournament.roundLegsConfig?.distanceMode || 'LEGS';

    let rawMatches: TournamentBracketMatch[] = [];
    if (currentTournament.format === 'DOUBLE_ELIMINATION') {
      rawMatches = generateDoubleElimination(pairs, {
        bracketSize,
        seeding: 'RANDOM',
        legTarget,
        distanceMode: distMode,
        resolveByes: true,
        grandFinalReset: currentTournament.grandFinalResetEnabled !== false,
        roundLegsConfig: currentTournament.roundLegsConfig
      });
    } else {
      rawMatches = generateSingleElimination(pairs, {
        bracketSize,
        seeding: 'RANDOM',
        includeThirdPlace: true,
        legTarget,
        distanceMode: distMode,
        resolveByes: true,
        roundLegsConfig: currentTournament.roundLegsConfig
      });
    }

    const namespacedMatches = rawMatches.map((m) => ({
      ...m,
      id: m.id.startsWith(currentTournament.id) ? m.id : `${currentTournament.id}-${m.id}`,
      nextMatchId: m.nextMatchId ? (m.nextMatchId.startsWith(currentTournament.id) ? m.nextMatchId : `${currentTournament.id}-${m.nextMatchId}`) : undefined,
      loserNextMatchId: m.loserNextMatchId ? (m.loserNextMatchId.startsWith(currentTournament.id) ? m.loserNextMatchId : `${currentTournament.id}-${m.loserNextMatchId}`) : undefined
    }));

    setTournaments((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== currentTournament.id) return t;
        return {
          ...t,
          registeredPairs: registeredPairsList,
          matches: namespacedMatches
        };
      });
      saveStoredTournaments(updated);
      const updatedTourney = updated.find((t) => t.id === currentTournament.id);
      if (updatedTourney) saveTournamentToCloud(updatedTourney);
      return updated;
    });

    if (oddPlayer) {
      alert(`¡Sorteo a Ciegas completado con éxito! Se armaron ${pairs.length} duplas oficiales. El jugador ${oddPlayer.name} quedó en espera de compañero.`);
    } else {
      alert(`¡Sorteo a Ciegas completado con éxito! Se armaron ${pairs.length} duplas y se sembraron en la llave.`);
    }
  };

  // Motor Nakka N01: Confirmar asignación manual slot a slot
  const handleConfirmSlotAssign = (choice: { player?: any; isBye?: boolean; isClear?: boolean }) => {
    if (!currentTournament || !slotAssignTarget) return;
    const { match, slotIndex } = slotAssignTarget;

    setTournaments((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== currentTournament.id || !t.matches) return t;

        let updatedMatches = t.matches.map((m) => {
          if (m.id !== match.id) return m;

          const newMatch = { ...m };
          if (choice.isClear) {
            if (slotIndex === 1) newMatch.player1 = undefined;
            else newMatch.player2 = undefined;
            newMatch.scoreP1 = 0;
            newMatch.scoreP2 = 0;
            newMatch.winnerId = undefined;
            newMatch.status = 'SCHEDULED';
          } else if (choice.isBye) {
            if (slotIndex === 1) newMatch.player1 = undefined;
            else newMatch.player2 = undefined;
            newMatch.isBye = true;
          } else if (choice.player) {
            const assignedPlayer = {
              id: choice.player.id,
              name: choice.player.name || choice.player.fullName,
              nickname: choice.player.nickname,
              avatarUrl: choice.player.avatarUrl || '/logos/logo-mdq.png',
              seed: choice.player.seed,
              nationality: choice.player.nationality || 'Argentina',
              countryCode: choice.player.countryCode || 'AR'
            };
            if (slotIndex === 1) newMatch.player1 = assignedPlayer;
            else newMatch.player2 = assignedPlayer;
          }
          return newMatch;
        });

        // Si se asignó un BYE y en el otro slot hay un jugador, auto-avanzar limpiamente con score 0-0
        const targetMatch = updatedMatches.find((m) => m.id === match.id);
        if (targetMatch && choice.isBye) {
          const activePlayer = slotIndex === 1 ? targetMatch.player2 : targetMatch.player1;
          if (activePlayer) {
            targetMatch.isBye = true;
            updatedMatches = reportResult(updatedMatches, targetMatch.id, {
              scoreP1: 0,
              scoreP2: 0,
              winnerId: activePlayer.id,
              note: 'Pase Automático (BYE)'
            });
          }
        }

        const format = t.format === 'DOUBLE_ELIMINATION' ? 'DOUBLE_ELIMINATION' : 'SINGLE_ELIMINATION';
        const calculatedPodium = computePodium(updatedMatches, format);

        const nextBase: Tournament = {
          ...t,
          matches: updatedMatches,
          podium: calculatedPodium
        };
        return nextBase.autoAssignBoards
          ? autoAssignFreeClubBoards(nextBase)
          : nextBase;
      });

      saveStoredTournaments(updated);
      const updatedTourney = updated.find((t) => t.id === currentTournament.id);
      if (updatedTourney) saveTournamentToCloud(updatedTourney);
      return updated;
    });

    setSlotAssignTarget(null);
  };

  // Administrador / Creador: Eliminar Torneo Activo
  const handleDeleteTournament = (tourneyId: string, tourneyTitle: string) => {
    const tourney = tournaments.find((t) => t.id === tourneyId);
    if (!canManageTournament(tourney)) {
      alert('Solo el creador del torneo, sus co-administradores designados o Superadmin pueden eliminar torneos.');
      return;
    }

    if (confirm(`¿Estás seguro de eliminar el torneo "${tourneyTitle}"? Esta acción no se puede deshacer.`)) {
      setTournaments((prev) => {
        const filtered = prev.filter((t) => t.id !== tourneyId);
        saveStoredTournaments(filtered);
        deleteTournamentFromCloud(tourneyId);
        return filtered;
      });
      if (selectedTournamentId === tourneyId) {
        setSelectedTournamentId(null);
        setActiveViewMode('TABLE');
      }
    }
  };

  // Administrador: Eliminar Liga Oficial o Local
  const handleDeleteLeague = (leagueId: string, leagueTitle: string) => {
    if (!isAdmin) {
      alert('Solo un administrador designado o Superadmin puede eliminar ligas.');
      return;
    }

    if (confirm(`¿Estás seguro de eliminar la liga "${leagueTitle}"? Esta acción no se puede deshacer.`)) {
      setLeagues((prev) => {
        const filtered = prev.filter((l) => l.id !== leagueId);
        saveStoredLeagues(filtered);
        return filtered;
      });
    }
  };

  // Administrador / Creador (Nakka Style): Iniciar Sesión (Cerrar Inscripción) o Reabrirla
  const handleToggleTournamentSession = (tourney: Tournament) => {
    if (!canManageTournament(tourney)) {
      alert('Solo el creador del torneo, sus co-administradores designados o Superadmin pueden controlar el estado de sesión del torneo.');
      return;
    }

    if (tourney.status === 'REGISTRATION_OPEN') {
      const enrolled = tourney.enrolledPlayers || [];
      const hasEnrolled = enrolled.length > 0 || (tourney.registeredCount && tourney.registeredCount > 0);
      if (!hasEnrolled) {
        if (!confirm('Este torneo no cuenta con jugadores inscriptos aún. ¿Deseas iniciarlo de todas formas?')) {
          return;
        }
      }

      // Consolidar la llave definitiva resolviendo Byes oficiales según las unidades de competición reales
      let updatedMatches = tourney.matches;
      if (enrolled.length > 0 && tourney.format !== 'ROUND_ROBIN') {
        const { competitors, unpairedPlayers } = resolveCompetitorUnits(tourney);

        if (tourney.isDoubles && unpairedPlayers.length > 0) {
          alert(`Aviso: Hay ${unpairedPlayers.length} jugador(es) sin compañero asignado. Se fijará la llave con las ${competitors.length} duplas confirmadas.`);
        }

        const bracketSize = getNextPowerOfTwo(Math.max(competitors.length, 2));
        const legTarget = tourney.bestOfLegs || 3;
        const distMode = tourney.roundLegsConfig?.distanceMode || 'LEGS';

        let rawMatches: TournamentBracketMatch[] = [];
        if (tourney.format === 'DOUBLE_ELIMINATION') {
          rawMatches = generateDoubleElimination(competitors, {
            bracketSize,
            seeding: 'RANKED',
            legTarget,
            distanceMode: distMode,
            resolveByes: true,
            grandFinalReset: tourney.grandFinalResetEnabled !== false,
            roundLegsConfig: tourney.roundLegsConfig
          });
        } else {
          rawMatches = generateSingleElimination(competitors, {
            bracketSize,
            seeding: 'RANKED',
            includeThirdPlace: true,
            legTarget,
            distanceMode: distMode,
            resolveByes: true,
            roundLegsConfig: tourney.roundLegsConfig
          });
        }

        if (rawMatches.length > 0) {
          updatedMatches = rawMatches.map((m) => ({
            ...m,
            id: m.id.startsWith(tourney.id) ? m.id : `${tourney.id}-${m.id}`,
            nextMatchId: m.nextMatchId ? (m.nextMatchId.startsWith(tourney.id) ? m.nextMatchId : `${tourney.id}-${m.nextMatchId}`) : undefined,
            loserNextMatchId: m.loserNextMatchId ? (m.loserNextMatchId.startsWith(tourney.id) ? m.loserNextMatchId : `${tourney.id}-${m.loserNextMatchId}`) : undefined
          }));
        }
      }

      const updatedTourney: Tournament = {
        ...tourney,
        status: 'IN_PROGRESS',
        matches: updatedMatches
      };

      setTournaments((prev) => {
        const next = prev.map((t) => (t.id === tourney.id ? updatedTourney : t));
        saveStoredTournaments(next);
        saveTournamentToCloud(updatedTourney);
        return next;
      });
    } else if (tourney.status === 'IN_PROGRESS') {
      // Reabrir inscripción (si no hay partidos jugados reales)
      const hasRealPlayed = hasRealMatchesPlayed(tourney);
      if (hasRealPlayed) {
        if (!confirm('⚠️ Advertencia: Este torneo cuenta con partidos disputados. Si reabres la inscripción como Administrador, nuevos jugadores podrán anotarse y se deberán actualizar los cruces. ¿Deseas reabrir la inscripción de todas formas?')) {
          return;
        }
      } else {
        if (!confirm(`¿Deseas reabrir las inscripciones para "${tourney.title}"? Los jugadores podrán volver a anotarse.`)) {
          return;
        }
      }

      // Al reabrir sin partidos jugados, restituir la llave abierta esperando inscripciones
      let updatedMatches = tourney.matches;
      const enrolled = tourney.enrolledPlayers || [];
      if (enrolled.length > 0 && tourney.format !== 'ROUND_ROBIN' && !hasRealPlayed) {
        const participants: Participant[] = enrolled.map((p, idx) => ({
          id: p.id,
          name: p.name,
          nickname: p.nickname,
          avatarUrl: p.avatarUrl || '/logos/logo-mdq.png',
          seed: p.seed || idx + 1,
          nationality: p.nationality || 'Argentina',
          countryCode: p.countryCode || 'AR'
        }));

        const bracketSize = getNextPowerOfTwo(tourney.maxParticipants || participants.length);
        const legTarget = tourney.bestOfLegs || 3;
        const distMode = tourney.roundLegsConfig?.distanceMode || 'LEGS';

        let rawMatches: TournamentBracketMatch[] = [];
        if (tourney.format === 'DOUBLE_ELIMINATION') {
          rawMatches = generateDoubleElimination(participants, {
            bracketSize,
            seeding: 'RANKED',
            legTarget,
            distanceMode: distMode,
            resolveByes: false
          });
        } else {
          rawMatches = generateSingleElimination(participants, {
            bracketSize,
            seeding: 'RANKED',
            includeThirdPlace: true,
            legTarget,
            distanceMode: distMode,
            resolveByes: false
          });
        }

        if (rawMatches.length > 0) {
          updatedMatches = rawMatches.map((m) => ({
            ...m,
            id: m.id.startsWith(tourney.id) ? m.id : `${tourney.id}-${m.id}`,
            nextMatchId: m.nextMatchId ? (m.nextMatchId.startsWith(tourney.id) ? m.nextMatchId : `${tourney.id}-${m.nextMatchId}`) : undefined,
            loserNextMatchId: m.loserNextMatchId ? (m.loserNextMatchId.startsWith(tourney.id) ? m.loserNextMatchId : `${tourney.id}-${m.loserNextMatchId}`) : undefined
          }));
        }
      }

      const updatedTourney: Tournament = {
        ...tourney,
        status: 'REGISTRATION_OPEN',
        matches: updatedMatches
      };

      setTournaments((prev) => {
        const next = prev.map((t) => (t.id === tourney.id ? updatedTourney : t));
        saveStoredTournaments(next);
        saveTournamentToCloud(updatedTourney);
        return next;
      });
    }
  };

  // Guardar Torneo Editado con validación de estabilidad y regeneración segura si aplica
  const handleSaveEditedTournament = (updatedTourney: Tournament, shouldRegenerateMatches: boolean) => {
    let finalTourney = { ...updatedTourney };

    if (shouldRegenerateMatches) {
      const { competitors } = resolveCompetitorUnits(updatedTourney);
      const participants: Participant[] = competitors.length > 0
        ? competitors
        : createTournamentParticipants(updatedTourney.maxParticipants, currentUser || undefined);

      const isOpen = updatedTourney.status === 'REGISTRATION_OPEN';
      const hasFullQuota = Boolean(updatedTourney.maxParticipants && participants.length >= updatedTourney.maxParticipants);

      const bracketSize = (!isOpen || hasFullQuota)
        ? getNextPowerOfTwo(Math.max(participants.length, 2))
        : getNextPowerOfTwo(updatedTourney.maxParticipants || Math.max(participants.length, 2));

      const resolveByes = !isOpen || hasFullQuota;
      const legTarget = updatedTourney.bestOfLegs || 3;
      const distMode = updatedTourney.roundLegsConfig?.distanceMode || 'LEGS';

      let rawMatches: TournamentBracketMatch[] = [];
      if (updatedTourney.format === 'DOUBLE_ELIMINATION') {
        rawMatches = generateDoubleElimination(participants, {
          bracketSize,
          seeding: 'RANKED',
          legTarget,
          distanceMode: distMode,
          resolveByes,
          grandFinalReset: updatedTourney.grandFinalResetEnabled !== false,
          roundLegsConfig: updatedTourney.roundLegsConfig
        });
      } else if (updatedTourney.format === 'SINGLE_ELIMINATION') {
        rawMatches = generateSingleElimination(participants, {
          bracketSize,
          seeding: 'RANKED',
          includeThirdPlace: true,
          legTarget,
          distanceMode: distMode,
          resolveByes,
          roundLegsConfig: updatedTourney.roundLegsConfig
        });
      } else {
        // En Fase de Grupos (ROUND_ROBIN), la llave eliminatoria se arma únicamente
        // al concluir los grupos con los clasificados reales.
        rawMatches = [];
      }

      const namespacedMatches = rawMatches.map((m) => ({
        ...m,
        id: m.id.startsWith(updatedTourney.id) ? m.id : `${updatedTourney.id}-${m.id}`,
        nextMatchId: m.nextMatchId ? (m.nextMatchId.startsWith(updatedTourney.id) ? m.nextMatchId : `${updatedTourney.id}-${m.nextMatchId}`) : undefined,
        loserNextMatchId: m.loserNextMatchId ? (m.loserNextMatchId.startsWith(updatedTourney.id) ? m.loserNextMatchId : `${updatedTourney.id}-${m.loserNextMatchId}`) : undefined
      }));

      finalTourney.matches = namespacedMatches;
    }

    if (finalTourney.format === 'ROUND_ROBIN') {
      setTournamentSubTab('GROUPS');
    }

    setTournaments((prev) => {
      const next = prev.map((t) => (t.id === finalTourney.id ? finalTourney : t));
      saveStoredTournaments(next);
      saveTournamentToCloud(finalTourney);
      return next;
    });
  };

  // Guardar Liga Editada
  const handleSaveEditedLeague = (updatedLeague: League) => {
    setLeagues((prev) => {
      const next = prev.map((l) => (l.id === updatedLeague.id ? updatedLeague : l));
      saveStoredLeagues(next);
      return next;
    });
  };

  // Administrador / Creador: Finalizar Torneo y Archivar en Historial con Estadísticas
  const handleArchiveTournamentToHistory = (tourney: Tournament) => {
    if (!canManageTournament(tourney)) return;

    if (confirm(`¿Deseas finalizar el torneo "${tourney.title}" y moverlo al Historial Oficial de Torneos?`)) {
      // Determinar campeón y podio dinámicamente según la cantidad de jugadores y formato
      const podium = tourney.matches && tourney.matches.length > 0
        ? computePodium(tourney.matches, (tourney.format as any) || 'SINGLE_ELIMINATION')
        : {};

      const champion = podium.first
        ? { id: podium.first.id, name: podium.first.name, avatarUrl: podium.first.avatarUrl }
        : null;
      const runnerUp = podium.second
        ? { id: podium.second.id, name: podium.second.name, avatarUrl: podium.second.avatarUrl }
        : null;

      const archived: Tournament = {
        ...tourney,
        status: 'COMPLETED',
        endDate: new Date().toISOString(),
        stats: tourney.stats || {
          championId: champion?.id || 'campeon-oficial',
          championName: champion?.name || 'Por definir',
          championAvatar: champion?.avatarUrl || '/logos/logo-mdq.png',
          runnerUpId: runnerUp?.id,
          runnerUpName: runnerUp?.name,
          highestAvgPlayer: champion?.name || 'Mariano Deux (ICEMAN)',
          highestAvgScore: 74.5,
          total180s: 14,
          highestCheckout: 156,
          highestCheckoutPlayer: champion?.name || 'ICEMAN',
          bestLegDarts: 12,
          totalMatchesPlayed: tourney.matches?.filter((m) => m.status === 'FINISHED').length || 7
        }
      };

      const updatedHistory = [archived, ...historyTournaments];
      setHistoryTournaments(updatedHistory);
      saveStoredTournamentHistory(updatedHistory);

      // Remover de activos localmente y en la nube
      setTournaments((prev) => {
        const filtered = prev.filter((t) => t.id !== tourney.id);
        saveStoredTournaments(filtered);
        return filtered;
      });
      deleteTournamentFromCloud(tourney.id).catch(() => {});

      setSelectedTournamentId(null);
      setActiveViewMode('TABLE');
      setSelectedHistoryTournamentId(archived.id);
      setMainTab('HISTORY_TAB');
      alert(`¡Torneo "${tourney.title}" archivado con éxito en el Historial Oficial!`);
    }
  };

  // Cargar torneo de muestra en historial para demostración
  const handleLoadSampleHistory = () => {
    // Vacío en producción
  };

  // Determinar el ámbito competitivo exacto del torneo (Liga Nacional, Liga Local o Torneo Independiente)
  const getTournamentCompetitionScope = (tourney: Tournament): 'NATIONAL_LEAGUE' | 'LOCAL_LEAGUE' | 'STANDALONE_TOURNAMENT' => {
    if (tourney.competitionMode === 'NATIONAL_LEAGUE') return 'NATIONAL_LEAGUE';
    if (tourney.competitionMode === 'LOCAL_LEAGUE') return 'LOCAL_LEAGUE';
    if (tourney.leagueId) {
      const linkedLeague = leagues.find(l => l.id === tourney.leagueId);
      if (linkedLeague?.scope === 'NATIONAL' || linkedLeague?.isOfficialNational) return 'NATIONAL_LEAGUE';
      return 'LOCAL_LEAGUE';
    }
    const titleLower = `${tourney.title} ${tourney.leagueName || ''}`.toLowerCase();
    if (titleLower.includes('nacional') || titleLower.includes('federad')) return 'NATIONAL_LEAGUE';
    if (titleLower.includes('liga')) return 'LOCAL_LEAGUE';
    return 'STANDALONE_TOURNAMENT';
  };

  // Lanzar partido de Grupo en el Anotador (Presencial u Online)
  const handleLaunchGroupMatch = (match: GroupMatch, mode: 'LIVE' | 'ONLINE') => {
    if (!currentTournament) return;

    const roomCode = mode === 'ONLINE'
      ? (match.onlineRoomCode || `LPD-${match.id.slice(-4).toUpperCase()}`)
      : undefined;

    const compScope = getTournamentCompetitionScope(currentTournament);
    const isDouble = compScope === 'NATIONAL_LEAGUE' && (
      currentTournament.pointsMultiplier === 2 ||
      currentTournament.nationalStageType === 'PRESENCIAL_OFICIAL' ||
      (mode === 'LIVE' && currentTournament.type === 'PRESENCIAL')
    );

    const config: MatchConfig = {
      gameType: 'X01',
      startingScore: (currentTournament.startingScore as any) || 501,
      outMode: currentTournament.outMode || 'DOUBLE_OUT',
      inputFormat: 'SCORE',
      distanceType: 'LEGS',
      bestOfSets: 1,
      bestOfLegs: currentTournament.bestOfLegs,
      doubleIn: false,
      twoClearLegs: false,
      isDoubles: Boolean(currentTournament?.isDoubles || currentTournament?.title.toLowerCase().includes('pareja') || currentTournament?.title.toLowerCase().includes('dupla')),
      isVsCpu: false,
      cpuDifficulty: 'MEDIUM',
      player1: { id: match.player1Id, name: match.player1Name },
      player2: { id: match.player2Id, name: match.player2Name },
      player1Name: match.player1Name,
      player2Name: match.player2Name,
      tournamentId: currentTournament.id,
      tournamentTitle: currentTournament.title,
      competitionScope: compScope,
      leagueId: currentTournament.leagueId,
      leagueName: currentTournament.leagueName,
      roundOrStage: 'Fase de Grupos',
      modality: mode === 'ONLINE' ? 'ONLINE' : 'PRESENCIAL',
      isDoublePoints: isDouble,
      pointsMultiplier: isDouble ? 2 : 1,
      isOnlineRoom: mode === 'ONLINE',
      onlineRoomCode: roomCode,
      autoStartPlaying: mode === 'LIVE'
    };

    setActiveLiveMatchConfig(config);
    setActiveLiveMatchOrigin({ type: 'GROUP', id: match.id, modality: mode === 'ONLINE' ? 'ONLINE' : 'PRESENCIAL' });
  };

  // Actualizar cantidad de clasificados a playoffs por grupo
  const handleUpdateQualifiersPerGroup = (count: number) => {
    if (!currentTournament) return;
    const updatedTourney: Tournament = {
      ...currentTournament,
      qualifiersPerGroup: count
    };
    setTournaments((prev) => {
      const next = prev.map((t) => (t.id === currentTournament.id ? updatedTourney : t));
      saveStoredTournaments(next);
      saveTournamentToCloud(updatedTourney);
      return next;
    });
  };

  // Armar llave eliminatoria de playoffs a partir de los clasificados de la fase de grupos
  const handleAdvanceGroupPlayoffs = (qualifiedPlayers: any[], playoffMatches: TournamentBracketMatch[]) => {
    if (!currentTournament) return;
    const updatedTourney: Tournament = {
      ...currentTournament,
      matches: playoffMatches
    };

    setTournaments((prev) => {
      const next = prev.map((t) => (t.id === currentTournament.id ? updatedTourney : t));
      saveStoredTournaments(next);
      saveTournamentToCloud(updatedTourney);
      return next;
    });

    setTournamentSubTab('BRACKET');
    alert(`¡Llave eliminatoria de playoffs armada con éxito! Se cruzaron los ${qualifiedPlayers.length} clasificados de la fase de grupos hacia la eliminación directa.`);
  };

  // Guardar estado interno de la fase de grupos (sorteo, duplas, partidos y posiciones)
  const handleSaveGroupData = (groupData: any) => {
    if (!currentTournament) return;
    const updatedTourney: Tournament = {
      ...currentTournament,
      groupStageData: groupData
    };

    setTournaments((prev) => {
      const next = prev.map((t) => (t.id === currentTournament.id ? updatedTourney : t));
      saveStoredTournaments(next);
      saveTournamentToCloud(updatedTourney);
      return next;
    });
  };

  // Alternar rápidamente formato del torneo (Eliminación Simple vs Fase de Grupos)
  const handleToggleTournamentFormat = (targetFormat: TournamentFormat) => {
    if (!currentTournament) return;
    const isSwitchingToGroups = targetFormat === 'ROUND_ROBIN';
    const msg = isSwitchingToGroups
      ? `¿Deseas cambiar el formato de "${currentTournament.title}" a Fase de Grupos (Round Robin + Playoffs)? Se reseteará la llave previa para que organices las zonas y juegues los partidos de grupos.`
      : `¿Deseas cambiar el formato de "${currentTournament.title}" a Eliminación Simple? Se regenerará la llave tradicional de cuadro eliminatorio.`;

    if (!confirm(msg)) return;

    let newMatches: TournamentBracketMatch[] = [];
    if (!isSwitchingToGroups) {
      const participants = (currentTournament.enrolledPlayers && currentTournament.enrolledPlayers.length > 0)
        ? currentTournament.enrolledPlayers.map((p, idx) => ({
            id: p.id,
            name: p.name,
            nickname: p.nickname,
            avatarUrl: p.avatarUrl || '/logos/logo-mdq.png',
            seed: p.seed || idx + 1,
            nationality: p.nationality || 'Argentina',
            countryCode: p.countryCode || 'AR'
          }))
        : createTournamentParticipants(currentTournament.maxParticipants, currentUser || undefined);

      const bracketSize = getNextPowerOfTwo(currentTournament.maxParticipants || participants.length);
      const raw = generateSingleElimination(participants, {
        bracketSize,
        seeding: 'RANKED',
        includeThirdPlace: true,
        legTarget: currentTournament.bestOfLegs || 3,
        distanceMode: currentTournament.roundLegsConfig?.distanceMode || 'LEGS'
      });
      newMatches = raw.map((m) => ({
        ...m,
        id: `${currentTournament.id}-${m.id}`,
        nextMatchId: m.nextMatchId ? `${currentTournament.id}-${m.nextMatchId}` : undefined,
        loserNextMatchId: m.loserNextMatchId ? `${currentTournament.id}-${m.loserNextMatchId}` : undefined
      }));
    }

    const updatedTourney: Tournament = {
      ...currentTournament,
      format: targetFormat,
      groupsCount: isSwitchingToGroups ? (currentTournament.groupsCount || 2) : currentTournament.groupsCount,
      qualifiersPerGroup: isSwitchingToGroups ? (currentTournament.qualifiersPerGroup || 2) : currentTournament.qualifiersPerGroup,
      matches: newMatches
    };

    setTournaments((prev) => {
      const next = prev.map((t) => (t.id === currentTournament.id ? updatedTourney : t));
      saveStoredTournaments(next);
      saveTournamentToCloud(updatedTourney);
      return next;
    });

    setTournamentSubTab(isSwitchingToGroups ? 'GROUPS' : 'BRACKET');
  };

  // Aplicar formato recomendado por el Asesor Inteligente (Challonge / Nakka Standard)
  const handleApplyAdvisorRecommendation = (rec: TournamentFormatRecommendation) => {
    if (!currentTournament) return;

    // Si ya hay partidos disputados reales con anotación, advertir al organizador
    const hasMatchesPlayed = (currentTournament.matches || []).some(
      (m) => (m.scoreP1 > 0 || m.scoreP2 > 0) && !m.isBye
    );
    if (hasMatchesPlayed) {
      if (!confirm('⚠️ El torneo ya cuenta con partidos disputados con anotación. Cambiar de formato reconfigurará la estructura de juego. ¿Deseas continuar?')) {
        return;
      }
    }

    const participants: Participant[] = tournamentEnrolledList.map((p, idx) => ({
      id: p.id,
      name: p.name,
      nickname: p.nickname,
      avatarUrl: p.avatarUrl || '/logos/logo-mdq.png',
      seed: p.seed || idx + 1,
      nationality: p.nationality || 'Argentina',
      countryCode: p.countryCode || 'AR'
    }));

    const chosenLegsToWin = rec.selectedLegsToWin || currentTournament.bestOfLegs || 3;

    if (rec.format === 'ROUND_ROBIN') {
      const gCount = rec.groupsCount || 2;
      const qCount = rec.qualifiersPerGroup || 2;
      const updatedTourney: Tournament = {
        ...currentTournament,
        format: 'ROUND_ROBIN',
        bestOfLegs: chosenLegsToWin,
        groupsCount: gCount,
        qualifiersPerGroup: qCount,
        groupStageData: {
          groupsCount: gCount,
          qualifiersPerGroup: qCount,
          zonesState: {}
        },
        matches: []
      };

      setTournaments((prev) => {
        const next = prev.map((t) => (t.id === currentTournament.id ? updatedTourney : t));
        saveStoredTournaments(next);
        saveTournamentToCloud(updatedTourney);
        return next;
      });
      setTournamentSubTab('GROUPS');
      alert(`✨ Formato aplicado con éxito: Fase de Grupos (${gCount} zonas, clasifican los ${qCount} primeros a Playoffs, Primero a ${chosenLegsToWin} legs). ¡Ahora puedes sortear los grupos en la pestaña correspondiente!`);
    } else {
      // SINGLE_ELIMINATION o DOUBLE_ELIMINATION
      const bracketSize = getNextPowerOfTwo(participants.length > 0 ? participants.length : (currentTournament.maxParticipants || 8));
      const legTarget = chosenLegsToWin;
      const distMode = currentTournament.roundLegsConfig?.distanceMode || 'LEGS';

      let rawMatches: TournamentBracketMatch[] = [];
      if (rec.format === 'DOUBLE_ELIMINATION') {
        rawMatches = generateDoubleElimination(participants, {
          bracketSize,
          seeding: 'COMPACT',
          legTarget,
          distanceMode: distMode,
          resolveByes: true
        });
      } else {
        rawMatches = generateSingleElimination(participants, {
          bracketSize,
          seeding: 'COMPACT',
          includeThirdPlace: true,
          legTarget,
          distanceMode: distMode,
          resolveByes: true
        });
      }

      const namespacedMatches = rawMatches.map((m) => ({
        ...m,
        id: m.id.startsWith(currentTournament.id) ? m.id : `${currentTournament.id}-${m.id}`,
        nextMatchId: m.nextMatchId ? (m.nextMatchId.startsWith(currentTournament.id) ? m.nextMatchId : `${currentTournament.id}-${m.nextMatchId}`) : undefined,
        loserNextMatchId: m.loserNextMatchId ? (m.loserNextMatchId.startsWith(currentTournament.id) ? m.loserNextMatchId : `${currentTournament.id}-${m.loserNextMatchId}`) : undefined
      }));

      const updatedTourney: Tournament = {
        ...currentTournament,
        format: rec.format,
        bestOfLegs: chosenLegsToWin,
        matches: namespacedMatches
      };

      setTournaments((prev) => {
        const next = prev.map((t) => (t.id === currentTournament.id ? updatedTourney : t));
        saveStoredTournaments(next);
        saveTournamentToCloud(updatedTourney);
        return next;
      });
      setTournamentSubTab('BRACKET');
      alert(`✨ Formato aplicado con éxito: ${rec.title} (Primero a ${chosenLegsToWin} legs). Llave de ${bracketSize} slots generada con Byes compactados y partidos listos para jugar.`);
    }
  };

  // Lanzar partido de Bracket en el Anotador (Presencial u Online)
  const handleLaunchBracketMatch = (match: TournamentBracketMatch, mode: 'LIVE' | 'ONLINE' = 'LIVE') => {
    if (!currentTournament || !match.player1 || !match.player2) return;

    const roomCode = mode === 'ONLINE'
      ? (match.onlineRoomCode || `LPD-${match.id.slice(-4).toUpperCase()}`)
      : undefined;

    const compScope = getTournamentCompetitionScope(currentTournament);
    const isDouble = compScope === 'NATIONAL_LEAGUE' && (
      currentTournament.pointsMultiplier === 2 ||
      currentTournament.nationalStageType === 'PRESENCIAL_OFICIAL' ||
      (mode === 'LIVE' && currentTournament.type === 'PRESENCIAL')
    );

    const roundLabel = match.bracketType === 'FINALS'
      ? 'Gran Final'
      : match.bracketType === 'LOSERS'
      ? `Llave Perdedores R${match.round}`
      : `Llave Oficial R${match.round}`;

    const config: MatchConfig = {
      gameType: 'X01',
      startingScore: (currentTournament.startingScore as any) || 501,
      outMode: currentTournament.outMode || 'DOUBLE_OUT',
      inputFormat: 'SCORE',
      distanceType: match.distanceMode || currentTournament.roundLegsConfig?.distanceMode || 'LEGS',
      bestOfSets: match.setTarget || 1,
      bestOfLegs: match.legTarget || currentTournament.bestOfLegs || 3,
      doubleIn: false,
      twoClearLegs: false,
      isDoubles: Boolean(currentTournament?.isDoubles || currentTournament?.title.toLowerCase().includes('pareja') || currentTournament?.title.toLowerCase().includes('dupla')),
      isVsCpu: false,
      cpuDifficulty: 'MEDIUM',
      player1: { id: match.player1.id, name: match.player1.name, avatarUrl: match.player1.avatarUrl },
      player2: { id: match.player2.id, name: match.player2.name, avatarUrl: match.player2.avatarUrl },
      player1Name: match.player1.name,
      player2Name: match.player2.name,
      tournamentId: currentTournament.id,
      tournamentTitle: currentTournament.title,
      competitionScope: compScope,
      leagueId: currentTournament.leagueId,
      leagueName: currentTournament.leagueName,
      roundOrStage: roundLabel,
      modality: mode === 'ONLINE' ? 'ONLINE' : 'PRESENCIAL',
      isDoublePoints: isDouble,
      pointsMultiplier: isDouble ? 2 : 1,
      isOnlineRoom: mode === 'ONLINE',
      onlineRoomCode: roomCode,
      autoStartPlaying: mode === 'LIVE'
    };

    setActiveLiveMatchConfig(config);
    setActiveLiveMatchOrigin({ type: 'BRACKET', id: match.id, modality: mode === 'ONLINE' ? 'ONLINE' : 'PRESENCIAL' });
  };

  // Alias retrocompatible
  const handleLaunchBracketLive = (match: TournamentBracketMatch) => {
    handleLaunchBracketMatch(match, 'LIVE');
  };

  // Callback cuando finaliza el partido en el Anotador Oficial
  const handleTournamentMatchFinished = (result: any) => {
    if (!activeLiveMatchOrigin) return;

    const winnerId = result.winnerIndex === 0 
      ? activeLiveMatchConfig?.player1.id 
      : activeLiveMatchConfig?.player2.id;

    const p1Score = result.legsWon ? result.legsWon[0] : (result.winnerIndex === 0 ? 1 : 0);
    const p2Score = result.legsWon ? result.legsWon[1] : (result.winnerIndex === 1 ? 1 : 0);

    if (activeLiveMatchOrigin.type === 'BRACKET') {
      handleUpdateMatchScore(
        activeLiveMatchOrigin.id, 
        p1Score, 
        p2Score, 
        winnerId, 
        undefined, 
        activeLiveMatchOrigin.modality
      );
    } else if (activeLiveMatchOrigin.type === 'GROUP' && currentTournament?.groupStageData) {
      const matchId = activeLiveMatchOrigin.id;
      const gData = currentTournament.groupStageData;
      const zonesState = gData.zonesState || {};

      let targetZoneKey: number | null = null;
      for (const key of Object.keys(zonesState)) {
        const zNum = Number(key);
        if (zonesState[zNum]?.matches?.some((m: any) => m.id === matchId)) {
          targetZoneKey = zNum;
          break;
        }
      }

      if (targetZoneKey !== null) {
        const currentZone = zonesState[targetZoneKey];
        const matchObj = currentZone.matches.find((m: any) => m.id === matchId);

        if (matchObj && matchObj.status !== 'FINISHED') {
          const updatedMatches = currentZone.matches.map((m: any) =>
            m.id === matchId
              ? {
                  ...m,
                  scoreP1: p1Score,
                  scoreP2: p2Score,
                  status: 'FINISHED' as const,
                  winnerId,
                  playedModality: activeLiveMatchOrigin.modality,
                  assignedBoardNumber: undefined,
                  boardAssignedAt: undefined,
                }
              : m
          );

          const updatedPlayers = currentZone.players.map((p: any) => {
            if (p.id === matchObj.player1Id) {
              const isWinner = winnerId === p.id;
              return {
                ...p,
                matchesPlayed: p.matchesPlayed + 1,
                matchesWon: isWinner ? p.matchesWon + 1 : p.matchesWon,
                matchesLost: !isWinner ? p.matchesLost + 1 : p.matchesLost,
                legsFor: p.legsFor + p1Score,
                legsAgainst: p.legsAgainst + p2Score,
                points: p.points + (isWinner ? 2 : 0)
              };
            }
            if (p.id === matchObj.player2Id) {
              const isWinner = winnerId === p.id;
              return {
                ...p,
                matchesPlayed: p.matchesPlayed + 1,
                matchesWon: isWinner ? p.matchesWon + 1 : p.matchesWon,
                matchesLost: !isWinner ? p.matchesLost + 1 : p.matchesLost,
                legsFor: p.legsFor + p2Score,
                legsAgainst: p.legsAgainst + p1Score,
                points: p.points + (isWinner ? 2 : 0)
              };
            }
            return p;
          });

          const nextZonesState = {
            ...zonesState,
            [targetZoneKey]: {
              players: updatedPlayers,
              matches: updatedMatches
            }
          };

          handleSaveGroupData({
            ...gData,
            zonesState: nextZonesState,
            updatedAt: new Date().toISOString()
          });
        }
      }
    }

    // Si el torneo pertenece a una Liga Local o Liga Nacional, impactar puntos y AVG en la tabla de la Liga
    if (currentTournament && activeLiveMatchConfig && (currentTournament.leagueId || currentTournament.competitionMode === 'LOCAL_LEAGUE' || currentTournament.competitionMode === 'NATIONAL_LEAGUE')) {
      const compScope = getTournamentCompetitionScope(currentTournament);
      const isDouble = compScope === 'NATIONAL_LEAGUE' && (
        currentTournament.pointsMultiplier === 2 ||
        currentTournament.nationalStageType === 'PRESENCIAL_OFICIAL' ||
        activeLiveMatchOrigin.modality === 'PRESENCIAL'
      );
      const mult = isDouble ? 2 : 1;
      const p1AvgNum = parseFloat(result.avgP1 || '0');
      const p2AvgNum = parseFloat(result.avgP2 || '0');

      setLeagues((prevLeagues) => {
        const targetLeagueId = currentTournament.leagueId || (compScope === 'NATIONAL_LEAGUE' ? 'liga-nacional-arg-2026' : 'liga-mdq-2026');
        const nextLeagues = prevLeagues.map((lg) => {
          if (lg.id !== targetLeagueId && lg.name !== currentTournament.leagueName) return lg;
          const updatedStandings = [...(lg.standings || [])];

          const upsertStanding = (pInfo: { id: string; name: string }, isWin: boolean, matchAvg: number) => {
            const ptsEarned = (isWin ? 15 : 5) * mult;
            const idx = updatedStandings.findIndex(
              s => s.playerId === pInfo.id || s.playerName.toLowerCase() === pInfo.name.toLowerCase()
            );
            if (idx >= 0) {
              const prev = updatedStandings[idx];
              const prevPlayed = prev.playedDates || 0;
              const nextPlayed = prevPlayed + 1;
              const nextAvg = matchAvg > 0
                ? Number((((prev.avg * prevPlayed) + matchAvg) / nextPlayed).toFixed(2))
                : prev.avg;
              updatedStandings[idx] = {
                ...prev,
                points: (prev.points || 0) + ptsEarned,
                playedDates: nextPlayed,
                avg: nextAvg
              };
            } else {
              updatedStandings.push({
                playerId: pInfo.id,
                playerName: pInfo.name,
                nickname: pInfo.name.split(' ')[0],
                club: currentTournament.venueName || 'Darderos MDQ',
                city: currentTournament.city || 'Mar del Plata',
                province: currentTournament.province || 'Buenos Aires',
                points: ptsEarned,
                playedDates: 1,
                tournamentsWon: 0,
                podiums: 0,
                avg: matchAvg > 0 ? Number(matchAvg.toFixed(2)) : 45.0
              });
            }
          };

          upsertStanding(activeLiveMatchConfig.player1, result.winnerIndex === 0, p1AvgNum);
          upsertStanding(activeLiveMatchConfig.player2, result.winnerIndex === 1, p2AvgNum);

          updatedStandings.sort((a, b) => b.points - a.points || b.avg - a.avg);
          return { ...lg, standings: updatedStandings };
        });

        saveStoredLeagues(nextLeagues);
        return nextLeagues;
      });
    }

    setActiveLiveMatchConfig(null);
    setActiveLiveMatchOrigin(null);
  };


  // Crear nueva Liga Oficial
  const handleCreateLeague = (newLeague: League) => {
    setLeagues((prev) => {
      const updated = [...prev, newLeague];
      saveStoredLeagues(updated);
      return updated;
    });
    setNewLeagueId(newLeague.id);
    alert(`¡Liga "${newLeague.name}" creada con éxito!`);
  };

  // Crear nuevo torneo
  const handleCreateTournament = (e: React.FormEvent) => {
    e.preventDefault();
    const newId = `torneo-${Date.now()}`;

    const roundLegsConfig: RoundLegsConfig = {
      distanceMode: newDistanceMode,
      legsPerSet: newDistanceMode === 'SETS' ? newLegsPerSet : undefined,
      quarterFinals: newQuarterLegs,
      semiFinals: newSemiLegs,
      finals: newFinalsLegs,
      losersRound: newLosersRoundLegs,
      losersFinals: newLosersFinalsLegs,
      grandFinal: newGrandFinalLegs
    };

    let newMatches: TournamentBracketMatch[] = [];
    if (newFormat === 'SINGLE_ELIMINATION') {
      newMatches = generateDefaultBracket(newId, roundLegsConfig, newBestOfLegs, newMaxParticipants, currentUser);
    } else if (newFormat === 'DOUBLE_ELIMINATION') {
      newMatches = generateDoubleEliminationBracket(newId, roundLegsConfig, newBestOfLegs, newMaxParticipants, currentUser);
    }

    const selectedLeague = newCompetitionMode === 'LOCAL_LEAGUE'
      ? leagues.find((l) => l.id === newLeagueId)
      : (newCompetitionMode === 'NATIONAL_LEAGUE' ? leagues.find((l) => l.scope === 'NATIONAL') : undefined);

    const pointsMultiplier = newCompetitionMode === 'NATIONAL_LEAGUE' && newNationalStageType === 'PRESENCIAL_OFICIAL' ? 2 : 1;

    const newTourney: Tournament = {
      id: newId,
      slug: newTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      title: newTitle,
      creatorId: currentUser.id,
      creatorName: currentUser.fullName || currentUser.nickname,
      coAdminIds: [],
      description: `Torneo oficial de competición federada. Modalidad ${newType.toLowerCase()}, formato ${newFormat === 'DOUBLE_ELIMINATION' ? 'Doble Eliminación' : newFormat === 'ROUND_ROBIN' ? 'Liga / Grupos' : 'Eliminación Simple'}.`,
      type: newType,
      format: newFormat,
      isDoubles: newIsDoubles,
      podium: {},
      competitionMode: newCompetitionMode,
      leagueId: selectedLeague?.id,
      leagueName: selectedLeague?.name,
      nationalStageType: newCompetitionMode === 'NATIONAL_LEAGUE' ? newNationalStageType : undefined,
      pointsMultiplier,
      startingScore: 501,
      outMode: 'DOUBLE_OUT',
      bestOfLegs: newBestOfLegs,
      roundLegsConfig,
      groupsCount: newGroupsCount,
      playersPerGroup: newPlayersPerGroup,
      qualifiersPerGroup: newQualifiersPerGroup,
      doubleRoundRobin: newDoubleRoundRobin,
      tiebreakerDifference: newTiebreakerDifference,
      maxParticipants: newMaxParticipants,
      registeredCount: 1,
      enrolledPlayers: [
        {
          id: currentUser.id,
          name: currentUser.fullName,
          nickname: currentUser.nickname,
          avatarUrl: currentUser.avatarUrl || '/images/iceman-perfil.png',
          seed: 1,
          avg: currentUser.estimatedAvg || 48,
          nationality: currentUser.nationality || 'Argentina',
          countryCode: currentUser.countryCode || 'AR',
          enrolledAt: new Date().toISOString()
        }
      ],
      venueName: newVenue,
      city: newCity,
      province: newProvince,
      startDate: new Date().toISOString(),
      status: 'REGISTRATION_OPEN',
      bannerImageUrl: '/logos/logo-mdq.png',
      isPaid: newIsPaid,
      hasCashPrizes: newIsPaid ? newHasCashPrizes : false,
      entryFeeArs: newIsPaid ? newEntryFee : 0,
      prizePoolArs: (newIsPaid && newHasCashPrizes) ? newPrizePool : 0,
      prizesBreakdown: (newIsPaid && newHasCashPrizes && newPrizePool > 0) ? {
        first: Math.round(newPrizePool * 0.60),
        second: Math.round(newPrizePool * 0.30),
        third: Math.round(newPrizePool * 0.10)
      } : undefined,
      organizer: selectedLeague ? selectedLeague.organizerClub : 'Locos por los Dardos & Darderos Mar del Plata',
      matches: newMatches
    };

    const updated = [newTourney, ...tournaments];
    setTournaments(updated);
    saveStoredTournaments(updated);
    saveTournamentToCloud(newTourney);

    setSelectedTournamentId(newTourney.id);
    setActiveViewMode('DETAIL');
    setShowCreateModal(false);
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* SI HAY UN PARTIDO EN VIVO EN EL ANOTADOR: PANTALLA COMPLETA */}
      {activeLiveMatchConfig ? (
        <div className="bg-[#07090e] border-2 border-[#00e676] rounded-3xl p-4 sm:p-6 shadow-2xl shadow-black">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#00e676]/30">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#ef4444] animate-ping" />
              <h2 className="text-base sm:text-lg font-black text-white">
                {currentTournament?.title ? `${currentTournament.title} • Diana Asignada` : 'Partida individual'}
              </h2>
            </div>
            <button
              onClick={() => {
                setActiveLiveMatchConfig(null);
                setActiveLiveMatchOrigin(null);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-[#111622] hover:bg-[#1a2234] text-slate-300 font-bold text-xs border border-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-[#ef4444]" />
              <span>Volver al Cuadro</span>
            </button>
          </div>

          <DartScorer
            initialConfig={activeLiveMatchConfig}
            onTournamentMatchFinished={handleTournamentMatchFinished}
          />
        </div>
      ) : (
        <>
          {/* PESTAÑAS PRINCIPALES: TORNEOS ACTIVOS vs HISTORIAL (Ocultas en Vista Espectador o Mesa de Control delegada) */}
          {!effectiveSpectatorMode && !effectiveDeskMode && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between bg-[#0f1422] border border-[#1e2a40] p-1.5 sm:p-2 rounded-2xl gap-2 sm:gap-3">
            <div className="grid grid-cols-3 sm:flex sm:items-center gap-1 sm:gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setMainTab('ACTIVE_TAB');
                }}
                className={`flex items-center justify-center sm:justify-start gap-1 sm:gap-2 px-1.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-tight sm:tracking-wider transition-all min-w-0 ${
                  mainTab === 'ACTIVE_TAB'
                    ? 'bg-[#00e676] text-[#07090e] shadow-lg shadow-[#00e676]/20'
                    : 'text-slate-400 hover:text-white hover:bg-[#141a29]'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                <span className="truncate hidden sm:inline">Torneos Activos</span>
                <span className="truncate sm:hidden">Activos</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black min-w-[18px] text-center ${
                  mainTab === 'ACTIVE_TAB' ? 'bg-[#07090e] text-[#00e676]' : 'bg-[#1e2a40] text-slate-300'
                }`}>
                  {tournaments.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMainTab('LEAGUES_TAB');
                }}
                className={`flex items-center justify-center sm:justify-start gap-1 sm:gap-2 px-1.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-tight sm:tracking-wider transition-all min-w-0 ${
                  mainTab === 'LEAGUES_TAB'
                    ? 'bg-[#ffe600] text-[#07090e] shadow-lg shadow-[#ffe600]/20'
                    : 'text-slate-400 hover:text-white hover:bg-[#141a29]'
                }`}
              >
                <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ffe600] flex-shrink-0" />
                <span className="truncate hidden sm:inline">Ligas & Posiciones</span>
                <span className="truncate sm:hidden">Ligas</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black min-w-[18px] text-center ${
                  mainTab === 'LEAGUES_TAB' ? 'bg-[#07090e] text-[#ffe600]' : 'bg-[#1e2a40] text-slate-300'
                }`}>
                  {leagues.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMainTab('HISTORY_TAB');
                  if (historyTournaments.length > 0 && !selectedHistoryTournamentId) {
                    setSelectedHistoryTournamentId(historyTournaments[0].id);
                  }
                }}
                className={`flex items-center justify-center sm:justify-start gap-1 sm:gap-2 px-1.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-tight sm:tracking-wider transition-all min-w-0 ${
                  mainTab === 'HISTORY_TAB'
                    ? 'bg-[#00e676] text-[#07090e] shadow-lg shadow-[#00e676]/20'
                    : 'text-slate-400 hover:text-white hover:bg-[#141a29]'
                }`}
              >
                <History className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                <span className="truncate hidden sm:inline">Historial de Torneos</span>
                <span className="truncate sm:hidden">Historial</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black min-w-[18px] text-center ${
                  mainTab === 'HISTORY_TAB' ? 'bg-[#07090e] text-[#00e676]' : 'bg-[#1e2a40] text-slate-300'
                }`}>
                  {historyTournaments.length}
                </span>
              </button>
            </div>

            {/* Acciones de Cabecera y Badge de Administrador */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {isAdmin && (
                <div className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#ef4444]/20 border border-[#ef4444]/40 text-[#ef4444] text-[11px] sm:text-xs font-black flex-1 sm:flex-none">
                  <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">ADMIN ({currentUser.nickname || 'ICEMAN'})</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => router.push('/torneos/nuevo')}
                className="px-3 sm:px-4 py-2 sm:py-2.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold rounded-lg text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-colors flex-1 sm:flex-none"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                <span>Nuevo torneo</span>
              </button>
            </div>
          </div>
          )}

          {/* ======================================================== */}
          {/* SECCIÓN 1: PESTAÑA DE TORNEOS ACTIVOS */}
          {/* ======================================================== */}
          {mainTab === 'ACTIVE_TAB' && (
            <div className="space-y-6">
              {/* VISTA A: TABLA DE TORNEOS ACTIVOS */}
              {activeViewMode === 'TABLE' || !currentTournament ? (
                <div className="bg-[#0f1422] border border-[#1e2a40] rounded-3xl p-5 sm:p-7 shadow-2xl space-y-6">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#1e2a40] pb-4">
                    <div>
                      <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
                        <Trophy className="w-6 h-6 text-[#00e676]" />
                        <span>Torneos Oficiales Activos</span>
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Circuito Federal • Competición en vivo, tablas y llaves eliminatorias
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => router.push('/torneos/nuevo')}
                        className="px-4 py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold rounded-lg text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Crear nuevo torneo</span>
                      </button>
                    </div>
                  </div>

                  {tournaments.length === 0 ? (
                    /* ESTADO VACÍO CUANDO NO HAY TORNEOS CREADOS */
                    <div className="text-center py-16 px-4 bg-[#07090e] border border-dashed border-slate-800 rounded-3xl space-y-4">
                      <div className="w-16 h-16 rounded-2xl bg-[#111622] border border-[#00e676]/30 flex items-center justify-center mx-auto text-[#00e676] shadow-lg shadow-[#00e676]/10">
                        <Trophy className="w-8 h-8" />
                      </div>
                      <div className="space-y-1 max-w-md mx-auto">
                        <h3 className="text-lg font-black text-white">No hay torneos activos en este momento</h3>
                        <p className="text-xs text-slate-400">
                          Todos los torneos no creados han sido removidos. Crea tu primer torneo oficial presencial u online para iniciar los cruces eliminatorios.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => router.push('/torneos/nuevo')}
                        className="px-5 py-2.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold rounded-lg text-xs inline-flex items-center gap-2 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Crear primer torneo oficial</span>
                      </button>
                    </div>
                  ) : (
                    /* TABLA CON TORNEOS ACTIVOS */
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#1e2a40] text-[11px] font-black uppercase text-slate-400">
                            <th className="py-3 px-4">Torneo</th>
                            <th className="py-3 px-4">Modalidad & Formato</th>
                            <th className="py-3 px-4">Fecha & Sede</th>
                            <th className="py-3 px-4">Inscriptos</th>
                            <th className="py-3 px-4">Premios / Entrada</th>
                            <th className="py-3 px-4">Estado</th>
                            <th className="py-3 px-4 text-right">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1e2a40]/60 text-xs">
                          {tournaments.map((t) => (
                            <tr 
                              key={t.id} 
                              onClick={() => router.push(`/torneos/${encodeURIComponent(t.id)}`)}
                              className="hover:bg-[#141a29]/90 cursor-pointer transition-colors group"
                            >
                              <td className="py-4 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="relative w-10 h-10 rounded-xl bg-black border border-[#ef4444]/40 p-1 flex-shrink-0">
                                    <Image
                                      src={t.bannerImageUrl || '/logos/logo-mdq.png'}
                                      alt={t.title}
                                      fill
                                      className="object-contain p-1"
                                    />
                                  </div>
                                  <div>
                                    <span className="font-black text-white block group-hover:text-[#00e676] transition-colors">
                                      {t.title}
                                    </span>
                                    <span className="text-[10px] text-slate-400 block">
                                      {t.organizer}
                                    </span>
                                  </div>
                                </div>
                              </td>

                              <td className="py-4 px-4">
                                <div className="space-y-1.5">
                                  {/* Badge de Modalidad de Competición / Liga */}
                                  {t.competitionMode === 'NATIONAL_LEAGUE' && (
                                    <div className="flex flex-col gap-0.5">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/40 w-fit">
                                        <span>🇦🇷 Liga Nacional</span>
                                        {t.pointsMultiplier === 2 && (
                                          <span className="text-amber-300 font-extrabold">⚡ x2 PTS</span>
                                        )}
                                      </span>
                                      <span className="text-[10px] text-slate-400">
                                        {t.nationalStageType === 'PRESENCIAL_OFICIAL' ? 'Presencial Oficial' : 'Fecha Online'}
                                      </span>
                                    </div>
                                  )}
                                  {t.competitionMode === 'LOCAL_LEAGUE' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-[#ffe600]/20 text-[#ffe600] border border-[#ffe600]/40 w-fit">
                                      <Shield className="w-3 h-3" />
                                      <span className="truncate max-w-[140px]">{t.leagueName || 'Liga Local'}</span>
                                    </span>
                                  )}
                                  {(t.competitionMode === 'STANDALONE_DAY' || !t.competitionMode) && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-slate-800 text-slate-300 border border-slate-700 w-fit">
                                      <Target className="w-3 h-3 text-[#ef4444]" />
                                      <span>Torneo de Un Día</span>
                                    </span>
                                  )}

                                  <div className="flex items-center gap-1.5">
                                    <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                      t.type === 'MIXTO'
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                        : t.type === 'PRESENCIAL'
                                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                        : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                                    }`}>
                                      {t.type === 'MIXTO' ? 'Mixto' : t.type}
                                    </span>
                                    <span className="text-[11px] text-slate-400">
                                      501 DO • Mejor de {t.bestOfLegs} legs
                                    </span>
                                  </div>
                                </div>
                              </td>

                              <td className="py-4 px-4 text-slate-300">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-1 text-white font-bold">
                                    <MapPin className="w-3.5 h-3.5 text-[#ef4444]" />
                                    <span>{t.venueName}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {t.city}, {t.province}
                                  </div>
                                </div>
                              </td>

                              <td className="py-4 px-4">
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-bold text-white">{t.registeredCount}/{t.maxParticipants}</span>
                                    <span className="text-slate-400">{Math.round((t.registeredCount / t.maxParticipants) * 100)}%</span>
                                  </div>
                                  <div className="w-24 bg-[#07090e] h-1.5 rounded-full overflow-hidden border border-slate-800">
                                    <div
                                      className="bg-[#00e676] h-full rounded-full"
                                      style={{ width: `${Math.min(100, (t.registeredCount / t.maxParticipants) * 100)}%` }}
                                    />
                                  </div>
                                </div>
                              </td>

                              <td className="py-4 px-4">
                                {t.isPaid === false || t.entryFeeArs === 0 ? (
                                  <div className="space-y-0.5">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 inline-block">
                                      🎉 Gratuito
                                    </span>
                                    <div className="text-[10px] text-slate-400">
                                      Puntos de Ranking / Medallas
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-0.5">
                                    <div className="font-black text-[#00e676]">
                                      ${t.prizePoolArs?.toLocaleString('es-AR')} ARS
                                    </div>
                                    <div className="text-[10px] text-amber-400 font-semibold">
                                      Inscripción: ${t.entryFeeArs?.toLocaleString('es-AR')} ARS
                                    </div>
                                    <div className="text-[9px] text-slate-400">
                                      1º: 60% • 2º: 30% • 3º: 10%
                                    </div>
                                  </div>
                                )}
                              </td>

                              <td className="py-4 px-4 whitespace-nowrap">
                                {(() => {
                                  const s = getTournamentStatusBadge(t.status);
                                  return (
                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border whitespace-nowrap inline-flex items-center gap-1.5 shadow-sm ${s.className}`}>
                                      <span className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0" />
                                      <span>{s.label}</span>
                                    </span>
                                  );
                                })()}
                              </td>

                              <td className="py-4 px-4 text-right">
                                <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                  {/* Botón Detalle / Inscriptos en ruta dedicada */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      router.push(`/torneos/${encodeURIComponent(t.id)}`);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium text-xs flex items-center gap-1.5 transition-colors"
                                    title="Abrir página del torneo"
                                  >
                                    <Users className="w-3.5 h-3.5 text-sky-400" />
                                    <span className="hidden md:inline">Detalle</span>
                                  </button>

                                  {/* Botón Copiar Link Directo de Inscripción */}
                                  <button
                                    type="button"
                                    onClick={(e) => handleCopyEnrollLink(t, e)}
                                    className={`px-2.5 py-1.5 rounded-xl border font-black text-xs flex items-center gap-1 transition-all ${
                                      copiedTournamentId === t.id
                                        ? 'bg-[#00e676] text-black border-[#00e676] shadow-md shadow-[#00e676]/30'
                                        : 'bg-[#111622] hover:bg-[#1a2234] text-slate-200 border-slate-700 hover:border-[#00e676]'
                                    }`}
                                    title="Copiar enlace directo de inscripción para compartir"
                                  >
                                    {copiedTournamentId === t.id ? (
                                      <>
                                        <Check className="w-3.5 h-3.5" />
                                        <span>¡Copiado!</span>
                                      </>
                                    ) : (
                                      <>
                                        <Share2 className="w-3.5 h-3.5 text-[#00e676]" />
                                        <span className="hidden sm:inline">Compartir</span>
                                      </>
                                    )}
                                  </button>

                                  {/* Botón WhatsApp Directo */}
                                  <a
                                    href={getWhatsAppShareUrl(t)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="p-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/40 transition-colors flex items-center justify-center shadow-sm"
                                    title="Invitar por WhatsApp con enlace directo a inscripción"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </a>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      router.push(`/torneos/${encodeURIComponent(t.id)}`);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-[#00e676] hover:bg-[#00c853] text-[#07090e] font-semibold text-xs flex items-center gap-1 transition-colors"
                                    title="Ver Cuadro y Partidas"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Ver Llave</span>
                                  </button>

                                  {/* Botones exclusivos para Administrador / Creador */}
                                  {canManageTournament(t) && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          router.push(`/torneos/${encodeURIComponent(t.id)}/configuracion`);
                                        }}
                                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                                        title="Configuración del Torneo"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>

                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleToggleTournamentSession(t);
                                        }}
                                        className={`p-1.5 rounded-xl border transition-colors ${
                                          t.status === 'REGISTRATION_OPEN'
                                            ? 'bg-amber-500/20 hover:bg-amber-500 text-amber-400 hover:text-black border-amber-500/40'
                                            : 'bg-emerald-500/20 hover:bg-emerald-500 text-emerald-400 hover:text-white border-emerald-500/40'
                                        }`}
                                        title={
                                          t.status === 'REGISTRATION_OPEN'
                                            ? 'Cerrar Inscripción e Iniciar Sesión (Nakka style)'
                                            : 'Reabrir Inscripción'
                                        }
                                      >
                                        {t.status === 'REGISTRATION_OPEN' ? (
                                          <Lock className="w-3.5 h-3.5" />
                                        ) : (
                                          <Unlock className="w-3.5 h-3.5" />
                                        )}
                                      </button>

                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleArchiveTournamentToHistory(t);
                                        }}
                                        className="p-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/40 transition-colors"
                                        title="Finalizar Torneo y Archivar a Historial"
                                      >
                                        <Archive className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteTournament(t.id, t.title);
                                        }}
                                        className="p-1.5 rounded-xl bg-[#ef4444]/20 hover:bg-[#ef4444] text-[#ef4444] hover:text-white border border-[#ef4444]/40 transition-colors"
                                        title="Eliminar Torneo"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                /* VISTA B: DETALLE DEL TORNEO ACTIVO SELECCIONADO */
                <div className="space-y-6">
                  {/* Banner dedicado para Mesa de Control (Planillero) */}
                  {effectiveDeskMode && (
                    <div className="bg-[#0f1422] border border-amber-500/40 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/40 inline-flex items-center gap-1.5">
                            <Lock className="w-3 h-3" />
                            <span>Mesa de Control • Modo Planillero</span>
                          </span>
                        </div>
                        <p className="text-xs text-slate-300">
                          Interfaz operativa delegada para fiscales de pista: permite acreditar jugadores, sortear zonas o llaves, lanzar el anotador y cargar resultados o W.O., protegiendo la configuración estructural y bloqueando el borrado del torneo.
                        </p>
                      </div>

                      {isOwnerOrSystemAdmin(currentTournament) && (
                        <button
                          type="button"
                          onClick={handleExitSpecialView}
                          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold whitespace-nowrap transition-colors"
                        >
                          Ver como Administrador completo
                        </button>
                      )}
                    </div>
                  )}

                  {/* Botón de retorno a la tabla general (oculto en Vista Espectador pura) */}
                  {!effectiveSpectatorMode && (
                    <div className="flex items-center justify-between">
                      {!effectiveDeskMode ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (initialTournamentId) {
                              router.push('/torneos');
                            } else {
                              setActiveViewMode('TABLE');
                            }
                          }}
                          className="px-3.5 py-2 rounded-lg bg-[#0f1422] hover:bg-slate-800 text-slate-200 font-medium text-xs border border-slate-800 flex items-center gap-2 transition-colors"
                        >
                          <ArrowLeft className="w-4 h-4 text-slate-400" />
                          <span>Volver a torneos</span>
                        </button>
                      ) : (
                        <div />
                      )}

                      {isOwnerOrSystemAdmin(currentTournament) && !effectiveDeskMode && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleArchiveTournamentToHistory(currentTournament)}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-black font-black text-xs border border-amber-500/40 flex items-center gap-1.5 transition-colors"
                          >
                            <Archive className="w-4 h-4" />
                            <span>Finalizar y Mover a Historial</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTournament(currentTournament.id, currentTournament.title)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#ef4444]/20 hover:bg-[#ef4444] text-[#ef4444] hover:text-white font-black text-xs border border-[#ef4444]/40 flex items-center gap-1.5 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>Eliminar Torneo</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Vista Oficial de Espectador vs Header Operativo */}
                  {effectiveSpectatorMode ? (
                    <TournamentSpectatorLivePanel
                      tournament={currentTournament}
                      liveBroadcastMatch={liveMatch}
                      isLoggedAdmin={isOwnerOrSystemAdmin(currentTournament)}
                      onExitSpectatorPreview={handleExitSpecialView}
                      onOpenTvView={handleOpenTvWindow}
                    />
                  ) : (
                    <>
                      {/* Header del Torneo con Paleta Diana */}
                      <div className="bg-[#0f1422] border border-[#ef4444]/30 rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border-2 border-[#ef4444] p-2 flex items-center justify-center flex-shrink-0 shadow-lg shadow-[#ef4444]/20">
                            <Image
                              src={currentTournament.bannerImageUrl || '/logos/logo-mdq.png'}
                              alt={currentTournament.title}
                              fill
                              className="object-contain p-1"
                            />
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                currentTournament.type === 'MIXTO'
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : currentTournament.type === 'PRESENCIAL'
                                  ? 'bg-[#ef4444]/20 text-[#ef4444] border-[#ef4444]/30'
                                  : 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                              }`}>
                                {currentTournament.type === 'MIXTO' ? 'Mixto (Presencial / Online)' : currentTournament.type}
                              </span>
                              {(() => {
                                const s = getTournamentStatusBadge(currentTournament.status);
                                return (
                                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border whitespace-nowrap inline-flex items-center gap-1.5 ${s.className}`}>
                                    <span className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0" />
                                    <span>{s.label}</span>
                                  </span>
                                );
                              })()}
                            </div>
                            <h2 className="text-xl sm:text-2xl font-black text-white tracking-wide">
                              {currentTournament.title}
                            </h2>
                            <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <MapPin className="w-3.5 h-3.5 text-[#ef4444]" />
                              <span>{currentTournament.venueName} • {currentTournament.city}, {currentTournament.province}</span>
                            </p>
                          </div>
                        </div>

                        {/* Selector rápido y Acciones */}
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Botón Copiar Link Inscripción */}
                          <button
                            type="button"
                            onClick={(e) => handleCopyCustomLink('ENROLL', currentTournament, e)}
                            className={`px-3 py-2 rounded-xl border font-black text-xs flex items-center gap-1.5 transition-all ${
                              copiedLinkType === `ENROLL-${currentTournament.id}`
                                ? 'bg-[#00e676] text-black border-[#00e676] shadow-md shadow-[#00e676]/30'
                                : 'bg-[#111622] hover:bg-[#1a2234] text-slate-200 border-slate-700 hover:border-[#00e676]'
                            }`}
                            title="Copiar enlace para invitar a inscribirse"
                          >
                            {copiedLinkType === `ENROLL-${currentTournament.id}` ? (
                              <>
                                <Check className="w-4 h-4" />
                                <span>¡Link Inscripción!</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="w-4 h-4 text-[#00e676]" />
                                <span>Link Inscripción</span>
                              </>
                            )}
                          </button>

                          {/* Botón Copiar Link Espectador */}
                          <button
                            type="button"
                            onClick={(e) => handleCopyCustomLink('SPECTATOR', currentTournament, e)}
                            className={`px-3 py-2 rounded-xl border font-black text-xs flex items-center gap-1.5 transition-all ${
                              copiedLinkType === `SPECTATOR-${currentTournament.id}`
                                ? 'bg-blue-500 text-white border-blue-500 shadow-md shadow-blue-500/30'
                                : 'bg-[#111622] hover:bg-[#1a2234] text-slate-300 border-slate-700 hover:border-blue-400'
                            }`}
                            title="Copiar enlace público de espectador en vivo"
                          >
                            {copiedLinkType === `SPECTATOR-${currentTournament.id}` ? (
                              <>
                                <Check className="w-4 h-4" />
                                <span>¡Link Espectador!</span>
                              </>
                            ) : (
                              <>
                                <Link2 className="w-4 h-4 text-blue-400" />
                                <span className="hidden sm:inline">Espectadores</span>
                              </>
                            )}
                          </button>

                          {/* Botón Copiar Link Mesa de Control (solo para organizadores titulares, oculto dentro de modo Mesa) */}
                          {isOwnerOrSystemAdmin(currentTournament) && !effectiveDeskMode && (
                            <button
                              type="button"
                              onClick={(e) => handleCopyCustomLink('DESK', currentTournament, e)}
                              className={`px-3 py-2 rounded-xl border font-black text-xs flex items-center gap-1.5 transition-all ${
                                copiedLinkType === `DESK-${currentTournament.id}`
                                  ? 'bg-amber-400 text-black border-amber-400 shadow-md shadow-amber-400/30'
                                  : 'bg-[#111622] hover:bg-[#1a2234] text-amber-300 border-amber-500/40 hover:border-amber-400'
                              }`}
                              title="Copiar enlace con acceso operativo para Mesa de Control / Planilleros"
                            >
                              {copiedLinkType === `DESK-${currentTournament.id}` ? (
                                <>
                                  <Check className="w-4 h-4" />
                                  <span>¡Link Mesa!</span>
                                </>
                              ) : (
                                <>
                                  <Lock className="w-4 h-4 text-amber-400" />
                                  <span className="hidden sm:inline">Mesa de Control</span>
                                </>
                              )}
                            </button>
                          )}

                          {/* Botón WhatsApp */}
                          <a
                            href={getWhatsAppShareUrl(currentTournament)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
                            title="Enviar invitación por WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4 text-emerald-400" />
                            <span>WhatsApp</span>
                          </a>

                          {currentTournament.status === 'REGISTRATION_OPEN' ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const qs = activeDeskToken ? `?deskToken=${encodeURIComponent(activeDeskToken)}` : '';
                                  router.push(`/torneos/${encodeURIComponent(currentTournament.id)}/inscripcion${qs}`);
                                }}
                                className="px-3.5 py-2 bg-[#00e676] hover:bg-[#00c864] text-[#07090e] font-semibold rounded-lg text-xs flex items-center gap-1.5 transition-colors"
                              >
                                <Users className="w-4 h-4" />
                                <span>+ {(isCurrentUserEnrolled || effectiveDeskMode) ? 'Acreditar jugador' : 'Inscribirme'}</span>
                              </button>
                              {isCurrentUserEnrolled && !effectiveDeskMode && (
                                <button
                                  type="button"
                                  onClick={() => handleRemovePlayer(currentUser.id, currentUser.fullName)}
                                  className="px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 font-bold rounded-xl text-xs flex items-center gap-1.5 border border-red-500/30 transition-all"
                                  title="Darse de baja de este torneo"
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">Darse de Baja</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="px-3 py-2 bg-slate-800/80 border border-slate-700 text-slate-300 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-not-allowed">
                              <Lock className="w-3.5 h-3.5 text-amber-400" />
                              <span>Inscripción Cerrada ({currentTournament.status === 'IN_PROGRESS' ? 'En Sesión' : 'Finalizado'})</span>
                            </div>
                          )}

                          {/* Controles operativos (Mesa + Admin): Poner en Sesión */}
                          {canManageTournament(currentTournament) && (
                            <button
                              type="button"
                              onClick={() => handleToggleTournamentSession(currentTournament)}
                              className={`px-3 py-2 rounded-xl font-black text-xs flex items-center gap-1.5 border transition-all ${
                                currentTournament.status === 'REGISTRATION_OPEN'
                                  ? 'bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-black border-amber-500/40 shadow-sm'
                                  : 'bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border-emerald-500/40 shadow-sm'
                              }`}
                              title={
                                currentTournament.status === 'REGISTRATION_OPEN'
                                  ? 'Cerrar inscripciones e iniciar sesión del torneo (Nakka style)'
                                  : 'Reabrir inscripciones si aún no se jugaron partidos'
                              }
                            >
                              {currentTournament.status === 'REGISTRATION_OPEN' ? (
                                <>
                                  <Lock className="w-4 h-4 text-amber-400" />
                                  <span>Iniciar Sesión (Cerrar Cupo)</span>
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-4 h-4 text-emerald-400" />
                                  <span>Reabrir Inscripción</span>
                                </>
                              )}
                            </button>
                          )}

                          {/* Controles estructurales exclusivos del Organizador / Superadmin (ocultos en Mesa de Control) */}
                          {isOwnerOrSystemAdmin(currentTournament) && !effectiveDeskMode && (
                            <>
                              <button
                                type="button"
                                onClick={() => router.push(`/torneos/${encodeURIComponent(currentTournament.id)}/configuracion`)}
                                className="px-3 py-2 bg-[#0f1422] hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
                                title="Configuración del torneo"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Configuración</span>
                              </button>

                              {/* Botón rápido para alternar formato Eliminación Simple vs Fase de Grupos */}
                              {currentTournament.format === 'ROUND_ROBIN' ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleTournamentFormat('SINGLE_ELIMINATION')}
                                  className="px-3 py-2 bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white border border-purple-500/40 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
                                  title="Cambiar formato a Eliminación Simple (Cuadro KO)"
                                >
                                  <Layers className="w-4 h-4 text-purple-400" />
                                  <span>Pasar a KO Simple</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleTournamentFormat('ROUND_ROBIN')}
                                  className="px-3 py-2 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
                                  title="Cambiar formato a Fase de Grupos (Round Robin + Playoffs)"
                                >
                                  <Users className="w-4 h-4 text-emerald-400" />
                                  <span>Cambiar a Fase de Grupos</span>
                                </button>
                              )}
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => setShowWebcamModal(true)}
                            className="px-3 py-2 bg-[#111622] hover:bg-[#1a2234] text-slate-200 border border-slate-700 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all"
                            title="Configuración de Cámara"
                          >
                            <Video className="w-4 h-4 text-[#00e676]" />
                            <span className="hidden sm:inline">Cámara</span>
                          </button>
                        </div>
                      </div>

                      {/* Asesor Inteligente de Formato de Torneo (exclusivo organizadores, oculto en Mesa de Control) */}
                      {isOwnerOrSystemAdmin(currentTournament) && !effectiveDeskMode && tournamentEnrolledList.length >= 3 && (
                        <div className="pt-1">
                          <TournamentFormatAdvisor
                            enrolledCount={tournamentEnrolledList.length}
                            enrolledPlayers={tournamentEnrolledList}
                            communityPlayers={communityPlayers}
                            currentFormat={currentTournament.format}
                            currentGroupsCount={currentTournament.groupStageData?.groupsCount || currentTournament.groupsCount || 2}
                            currentQualifiersPerGroup={currentTournament.groupStageData?.qualifiersPerGroup || currentTournament.qualifiersPerGroup || 2}
                            startingScore={currentTournament.startingScore || 501}
                            outMode={currentTournament.outMode || 'DOUBLE_OUT'}
                            bestOfLegs={currentTournament.bestOfLegs || 3}
                            roundLegsConfig={currentTournament.roundLegsConfig}
                            isDoubles={Boolean(currentTournament.isDoubles || currentTournament.title.toLowerCase().includes('pareja') || currentTournament.title.toLowerCase().includes('dupla'))}
                            onApplyFormat={handleApplyAdvisorRecommendation}
                          />
                        </div>
                      )}
                    </>
                  )}

                  {/* PANEL DE PISTAS DEL CLUB (DIANA 1 .. N, LLAMADO EN TV 32" Y QR FIJO) */}
                  <ClubBoardsControlPanel
                    tournament={currentTournament}
                    canManage={!effectiveSpectatorMode && canManageTournament(currentTournament)}
                    onTournamentUpdated={(updatedTourney) => {
                      setTournaments((prev) => {
                        const next = prev.map((t) =>
                          t.id === updatedTourney.id ? updatedTourney : t
                        );
                        saveStoredTournaments(next);
                        return next;
                      });
                    }}
                    onOpenTvView={handleOpenTvWindow}
                  />

                  {/* Pestañas de Navegación del Torneo */}
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
                      {currentTournament.format === 'ROUND_ROBIN' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setTournamentSubTab('GROUPS')}
                            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 ${
                              tournamentSubTab === 'GROUPS'
                                ? 'bg-[#00e676] text-[#07090e] shadow-md shadow-[#00e676]/25'
                                : 'bg-[#111622] text-slate-400 hover:text-white border border-slate-800'
                            }`}
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>Fase de Grupos (Zonas & Partidas)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setTournamentSubTab('BRACKET')}
                            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 ${
                              tournamentSubTab === 'BRACKET'
                                ? 'bg-[#00e676] text-[#07090e] shadow-md shadow-[#00e676]/25'
                                : 'bg-[#111622] text-slate-400 hover:text-white border border-slate-800'
                            }`}
                          >
                            <Trophy className="w-3.5 h-3.5" />
                            <span>Llave de Playoffs</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setTournamentSubTab('BRACKET')}
                          className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                            tournamentSubTab === 'BRACKET'
                              ? 'bg-[#00e676] text-[#07090e] shadow-md shadow-[#00e676]/25'
                              : 'bg-[#111622] text-slate-400 hover:text-white border border-slate-800'
                          }`}
                        >
                          Cuadro Eliminatorio (Brackets)
                        </button>
                      )}
                      {!effectiveSpectatorMode && (
                        <>
                          <button
                            type="button"
                            onClick={() => setTournamentSubTab('PLAYERS')}
                            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                              tournamentSubTab === 'PLAYERS'
                                ? 'bg-[#00e676] text-[#07090e] shadow-md shadow-[#00e676]/25'
                                : 'bg-[#111622] text-slate-400 hover:text-white border border-slate-800'
                            }`}
                          >
                            Inscriptos ({tournamentEnrolledList.length}/{currentTournament.maxParticipants})
                          </button>
                          <button
                            type="button"
                            onClick={() => setTournamentSubTab('LIVE_BOARD')}
                            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 ${
                              tournamentSubTab === 'LIVE_BOARD'
                                ? 'bg-[#ef4444] text-white shadow-md shadow-[#ef4444]/25'
                                : 'bg-[#111622] text-slate-400 hover:text-white border border-slate-800'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-[#ef4444] animate-ping" />
                            <span>Pantalla TV Club</span>
                          </button>
                        </>
                      )}
                    </div>

                    <div className="hidden lg:flex items-center gap-3 text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <DollarSign className="w-3.5 h-3.5 text-[#00e676]" />
                        Premio: <strong className="text-white">${currentTournament.prizePoolArs?.toLocaleString('es-AR')} ARS</strong>
                      </span>
                    </div>
                  </div>

                  {/* SUB CONTENIDO: BRACKET */}
                  {tournamentSubTab === 'BRACKET' && (
                    <div className="bg-[#07090e] border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="text-base font-black text-white flex items-center gap-2">
                            <Trophy className="w-5 h-5 text-[#00e676]" />
                            <span>
                              {currentTournament.format === 'ROUND_ROBIN' 
                                ? 'Llave de Playoffs • Cruces Eliminatorios Finales' 
                                : 'Cuadro Eliminatorio Oficial en Tiempo Real'}
                            </span>
                          </h3>
                          <p className="text-xs text-slate-400">
                            {effectiveSpectatorMode
                              ? 'Seguimiento oficial en tiempo real de cruces, resultados y avance de la llave.'
                              : currentTournament.format === 'ROUND_ROBIN'
                              ? 'Cruces eliminatorios olímpicos (1ºA vs 2ºB, etc.) generados a partir de los clasificados de la Fase de Grupos.'
                              : `Toca cualquier partido activo para abrir el Anotador en Vivo. ${canManageTournament(currentTournament) ? 'Como organizador o administrador, pulsa Asignación Automática (Nakka N01) o toca cualquier slot para sembrarlo manualmente.' : ''}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleOpenTvWindow}
                            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-black border border-emerald-500/40 text-xs font-black uppercase tracking-wider transition-all shadow-lg active:scale-95"
                            title="Proyectar cuadro y tanteador en vivo en pantalla de TV de 32'' sin scroll (Estilo Nakka N01)"
                          >
                            <Tv className="w-4 h-4" />
                            <span>📺 Pantalla TV 32&quot; (Estilo Nakka) ↗</span>
                          </button>
                        </div>
                      </div>

                      {currentTournament.format === 'ROUND_ROBIN' && (!currentTournament.matches || currentTournament.matches.length === 0 || !currentTournament.groupStageData?.playoffsArmados) ? (
                        <div className="bg-[#0f1422] border-2 border-emerald-500/40 rounded-3xl p-8 sm:p-12 text-center space-y-4 shadow-2xl">
                          <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-[#00e676]">
                            <Trophy className="w-8 h-8" />
                          </div>
                          <div>
                            <h3 className="text-xl font-black text-white">
                              Llave de Playoffs • Fase Eliminatoria Final
                            </h3>
                            <p className="text-sm text-slate-300 max-w-lg mx-auto mt-2">
                              Este torneo se disputa primero por <strong>Fase de Grupos (Round Robin)</strong>. Los cruces eliminatorios (Playoffs) se generarán automáticamente al concluir las zonas con los clasificados correspondientes (1ºA vs 2ºB, 1ºB vs 2ºA).
                            </p>
                          </div>
                          <div className="pt-2">
                            <button
                              type="button"
                              onClick={() => setTournamentSubTab('GROUPS')}
                              className="px-6 py-3 rounded-2xl bg-[#00e676] hover:bg-[#00c853] text-[#07090e] font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-[#00e676]/25 active:scale-95 inline-flex items-center gap-2"
                            >
                              <Users className="w-4 h-4" />
                              <span>Ir a Fase de Grupos para Sortear y Jugar Partidas ➔</span>
                            </button>
                          </div>
                        </div>
                      ) : currentTournament.matches && currentTournament.matches.length > 0 ? (
                        <TournamentBracket
                          matches={currentTournament.matches}
                          onSelectMatch={(m) => {
                            if (!effectiveSpectatorMode) setSelectedBracketMatch(m);
                          }}
                          onUpdateScore={handleUpdateMatchScore}
                          bestOfLegs={currentTournament.bestOfLegs}
                          isAdmin={!effectiveSpectatorMode && canManageTournament(currentTournament)}
                          onAdminEditMatch={(m) => setAdminMatchToEdit(m)}
                          onSelectPlayer={handleOpenPlayerDetail}
                          podium={currentTournament.podium}
                          prizesBreakdown={currentTournament.prizesBreakdown}
                          enrolledCount={tournamentEnrolledList.length}
                          onAutoAssign={handleAutoAssignBracket}
                          onClearBracket={handleClearBracket}
                          onAssignSlot={(match, slotIndex) => setSlotAssignTarget({ match, slotIndex })}
                          onOpenTvView={handleOpenTvWindow}
                          onBlindDrawPairs={handleBlindDrawPairs}
                          isDoubles={currentTournament.isDoubles || currentTournament.title.toLowerCase().includes('pareja') || currentTournament.title.toLowerCase().includes('dupla')}
                        />
                      ) : (
                        <div className="text-center py-12 text-slate-500">
                          No hay partidos configurados para este torneo.
                        </div>
                      )}
                    </div>
                  )}

                  {/* SUB CONTENIDO: GRUPOS */}
                  {tournamentSubTab === 'GROUPS' && (
                    <TournamentGroupStage
                      tournamentId={currentTournament.id}
                      tournamentTitle={currentTournament.title}
                      bestOfLegs={currentTournament.bestOfLegs}
                      groupsCount={currentTournament.groupsCount || 2}
                      groupSizingMode={currentTournament.groupSizingMode}
                      playersPerGroup={currentTournament.playersPerGroup}
                      tournamentStatus={currentTournament.status}
                      qualifiersPerGroup={currentTournament.qualifiersPerGroup || 2}
                      enrolledPlayers={currentTournament.enrolledPlayers || []}
                      isDoubles={currentTournament.isDoubles || currentTournament.title.toLowerCase().includes('pareja') || currentTournament.title.toLowerCase().includes('dupla')}
                      isAdmin={!effectiveSpectatorMode && canManageTournament(currentTournament)}
                      isReadOnly={effectiveSpectatorMode}
                      savedGroupData={currentTournament.groupStageData}
                      onLaunchMatch={handleLaunchGroupMatch}
                      onAdvanceToBracket={handleAdvanceGroupPlayoffs}
                      onUpdateQualifiersPerGroup={handleUpdateQualifiersPerGroup}
                      onSaveGroupData={handleSaveGroupData}
                      boardsCount={currentTournament.boardsCount || 0}
                      onAssignBoard={handleAssignMatchBoardFromDispatcher}
                    />
                  )}

                  {/* SUB CONTENIDO: PLAYERS */}
                  {tournamentSubTab === 'PLAYERS' && (
                    <div className="bg-[#0f1422] border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-base font-black text-white">
                            Lista de Jugadores Inscriptos y Acreditados ({tournamentEnrolledList.length})
                          </h3>
                          <p className="text-xs text-slate-400">
                            Todos los competidores verificados para las pistas del torneo
                          </p>
                        </div>
                        <button
                          onClick={() => router.push(`/torneos/${encodeURIComponent(currentTournament.id)}/inscripcion`)}
                          className="px-3 py-1.5 rounded-lg bg-[#00e676] hover:bg-[#00c864] text-[#07090e] font-semibold text-xs transition-colors"
                        >
                          + Acreditar nuevo
                        </button>
                      </div>

                      {tournamentEnrolledList.length === 0 ? (
                        <div className="text-center py-12 bg-[#07090e] border border-slate-800 rounded-2xl p-6 text-slate-400">
                          <Users className="w-10 h-10 mx-auto text-slate-600 mb-2" />
                          <p className="font-bold text-sm text-slate-300">Aún no hay jugadores inscriptos en este torneo.</p>
                          <p className="text-xs text-slate-500 mt-1">
                            Usa el botón "+ Acreditar Nuevo" o comparte el enlace para registrar competidores.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                          {tournamentEnrolledList.map((p, idx) => {
                            const canDelete = Boolean(
                              canManageTournament(currentTournament) ||
                              currentUser.id === p.id ||
                              currentUser.fullName?.toLowerCase() === p.name.toLowerCase()
                            );

                            return (
                              <div
                                key={p.id}
                                className="p-3 rounded-2xl bg-[#07090e] border border-slate-800 flex items-center justify-between group hover:border-slate-700 transition-colors"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-9 h-9 shrink-0 rounded-xl bg-[#111622] border border-[#ef4444]/40 flex items-center justify-center font-black text-xs text-[#ef4444]">
                                    {idx + 1}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-black text-white truncate">{p.name}</div>
                                    <div className="text-[10px] text-slate-400 truncate">@{p.nickname} • AVG {p.avg}</div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {p.hasWebcam && (
                                    <span className="p-1 rounded-lg bg-[#00e676]/10 text-[#00e676]" title="Webcam Habilitada">
                                      <Video className="w-3.5 h-3.5" />
                                    </span>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleRemovePlayer(p.id, p.name);
                                      }}
                                      className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-400 hover:text-red-300 border border-red-500/20 hover:border-red-500/40 transition-all hover:scale-105"
                                      title={`Quitar a "${p.name}" del torneo`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* SUB CONTENIDO: LIVE BOARD */}
                  {tournamentSubTab === 'LIVE_BOARD' && (
                    <div className="bg-[#07090e] border-2 border-[#ef4444]/40 rounded-3xl p-6 shadow-2xl space-y-6">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 bg-[#ef4444]/20 border border-[#ef4444]/40 rounded-2xl text-[#ef4444]">
                            <Tv className="w-6 h-6" />
                          </div>
                          <div>
                            <h3 className="text-lg font-black text-white">
                              Pantalla Oficial de Televisión / Proyector del Club
                            </h3>
                            <p className="text-xs text-slate-400">
                              Diseñada para monitores de la barra, pantallas de sala y transmisión OBS en vivo
                            </p>
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-[#00e676]/15 border border-[#00e676]/30 text-[#00e676] text-xs font-black flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#00e676] animate-pulse" />
                          BROADCAST SINCRONIZADO
                        </span>
                      </div>

                      {liveMatch ? (
                        <div className="bg-[#0f1422] border border-slate-800 rounded-3xl p-6 text-center space-y-4">
                          <div className="text-xs text-slate-400 uppercase font-black tracking-widest">
                            {liveMatch.gameType} • EN JUEGO
                          </div>

                          <div className="grid grid-cols-3 items-center gap-4">
                            <div className="text-right">
                              <div className="text-xl sm:text-2xl font-black text-white">{liveMatch.player1Name}</div>
                              <div className="text-xs text-slate-400">AVG {liveMatch.player1Avg.toFixed(1)} • {liveMatch.player1Legs} legs</div>
                              <div className="text-4xl sm:text-6xl font-black text-[#00e676] mt-2">{liveMatch.player1Score}</div>
                            </div>

                            <div className="text-center font-black text-2xl text-slate-600">
                              VS
                            </div>

                            <div className="text-left">
                              <div className="text-xl sm:text-2xl font-black text-white">{liveMatch.player2Name}</div>
                              <div className="text-xs text-slate-400">AVG {liveMatch.player2Avg.toFixed(1)} • {liveMatch.player2Legs} legs</div>
                              <div className="text-4xl sm:text-6xl font-black text-[#00e676] mt-2">{liveMatch.player2Score}</div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-12 text-slate-500 bg-[#0f1422] rounded-3xl border border-slate-800">
                          <Target className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                          <div className="text-sm font-bold text-slate-400">Esperando señal de pista...</div>
                          <div className="text-xs text-slate-600 mt-1">Inicia una partida en el anotador para transmitir dardo a dardo aquí</div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* SECCIÓN 2: PESTAÑA DE LIGAS & POSICIONES */}
          {/* ======================================================== */}
          {mainTab === 'LEAGUES_TAB' && (
            <LeagueManager
              leagues={leagues}
              onOpenCreateLeague={() => setShowCreateLeagueModal(true)}
              onSelectPlayer={handleOpenPlayerDetail}
              isAdmin={isAdmin}
              onDeleteLeague={handleDeleteLeague}
              onEditLeague={(league) => setLeagueToEdit(league)}
            />
          )}

          {/* ======================================================== */}
          {/* SECCIÓN 3: PESTAÑA DE HISTORIAL DE TORNEOS */}
          {/* ======================================================== */}
          {mainTab === 'HISTORY_TAB' && (
            <div className="space-y-6">
              {historyTournaments.length === 0 ? (
                <div className="text-center py-16 px-4 bg-[#0f1422] border border-[#1e2a40] rounded-3xl space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#111622] border border-amber-500/40 flex items-center justify-center mx-auto text-amber-400 shadow-lg shadow-amber-500/10">
                    <History className="w-8 h-8" />
                  </div>
                  <div className="space-y-1 max-w-md mx-auto">
                    <h3 className="text-lg font-black text-white">Historial sin torneos finalizados</h3>
                    <p className="text-xs text-slate-400">
                      Cuando un torneo concluya y se corone al campeón, aparecerá aquí con el desarrollo completo de la llave y sus estadísticas consolidadas.
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleLoadSampleHistory}
                        className="px-4 py-2.5 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-black font-black rounded-xl text-xs inline-flex items-center gap-2 border border-amber-500/40 transition-all"
                      >
                        <Trophy className="w-4 h-4" />
                        <span>Cargar Torneo de Muestra en Historial</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {/* BUSCADOR POR AÑO Y DESPLEGABLE DEPENDIENTE CON NOMBRES DE TORNEOS HISTÓRICOS */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0f1422] border border-[#1e2a40] p-4 rounded-3xl">
                    <div className="flex flex-wrap items-center gap-4">
                      {/* Buscador / Selector por Año */}
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-black text-slate-300">Año / Temporada:</span>
                        <select
                          value={selectedHistoryYear}
                          onChange={(e) => {
                            const y = e.target.value;
                            setSelectedHistoryYear(y);
                            const matching = y === 'ALL' 
                              ? historyTournaments 
                              : historyTournaments.filter(t => new Date(t.startDate).getFullYear().toString() === y);
                            if (matching.length > 0) setSelectedHistoryTournamentId(matching[0].id);
                          }}
                          className="bg-[#07090e] border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-black text-white focus:outline-none focus:border-amber-400"
                        >
                          <option value="ALL">Todas las Temporadas</option>
                          {availableHistoryYears.map(year => (
                            <option key={year} value={year}>Temporada {year}</option>
                          ))}
                        </select>
                      </div>

                      {/* Desplegable dependiente con los nombres de los Torneos del año seleccionado */}
                      <div className="flex items-center gap-2">
                        <History className="w-4 h-4 text-[#00e676]" />
                        <span className="text-xs font-black text-slate-300">Torneo:</span>
                        <select
                          value={selectedHistoryTournamentId || ''}
                          onChange={(e) => setSelectedHistoryTournamentId(e.target.value)}
                          className="bg-[#07090e] border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-black text-white focus:outline-none focus:border-[#00e676]"
                        >
                          {filteredHistoryTournaments.map((ht) => (
                            <option key={ht.id} value={ht.id}>
                              {ht.competitionMode === 'NATIONAL_LEAGUE' ? '🇦🇷 ' : '📍 '} {ht.title} ({new Date(ht.startDate).toLocaleDateString('es-AR')})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {currentHistoryTournament?.endDate && (
                      <div className="text-xs text-slate-400 flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-slate-500" />
                        <span>Finalizado el {new Date(currentHistoryTournament.endDate).toLocaleDateString('es-AR')}</span>
                      </div>
                    )}
                  </div>

                  {/* TARJETA DE ESTADÍSTICAS DEL TORNEO HISTÓRICO CON LOGO OFICIAL */}
                  {currentHistoryTournament?.stats && (
                    <div className="bg-[#0f1422] border border-amber-500/30 rounded-3xl p-6 shadow-2xl space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1e2a40] pb-3">
                        <div className="flex items-center gap-3">
                          {/* Logo Oficial: Dardos Argentina si es Nacional, Darderos MDQ si es Local */}
                          <div className="relative w-10 h-10 rounded-xl bg-black border border-slate-700 p-1 flex-shrink-0">
                            <Image
                              src={
                                currentHistoryTournament.competitionMode === 'NATIONAL_LEAGUE' || currentHistoryTournament.title.includes('Nacional') || currentHistoryTournament.title.includes('Argentina')
                                  ? '/logos/dardos-argentina.png'
                                  : '/logos/logo-mdq.png'
                              }
                              alt={currentHistoryTournament.title}
                              fill
                              className="object-contain p-0.5"
                            />
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <Trophy className="w-4 h-4 text-amber-400" />
                              <h3 className="text-base font-black text-white">
                                Estadísticas Oficiales del Torneo
                              </h3>
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {currentHistoryTournament.title}
                            </span>
                          </div>
                        </div>

                        <span className="text-xs font-black px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40">
                          TORNEO CONCLUIDO
                        </span>
                      </div>

                      {/* Cuadro de Honor: Campeón y Subcampeón (Clickeables para ver Ficha Oficial) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Campeón */}
                        <div 
                          onClick={() => currentHistoryTournament.stats?.championName && handleOpenPlayerDetail(currentHistoryTournament.stats.championName)}
                          className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 to-transparent border border-amber-500/40 flex items-center gap-4 cursor-pointer hover:border-amber-400 transition-all group"
                          title="Click para ver ficha y estadísticas del Campeón"
                        >
                          <div className="relative w-14 h-14 rounded-2xl bg-black border-2 border-amber-400 p-1 flex-shrink-0 flex items-center justify-center text-2xl shadow-lg shadow-amber-500/25 group-hover:scale-105 transition-transform">
                            🏆
                          </div>
                          <div>
                            <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">
                              Campeón Oficial (Tocar para ver ficha)
                            </span>
                            <div className="text-base font-black text-white flex items-center gap-1.5 group-hover:text-amber-300">
                              <span>{currentHistoryTournament.stats?.championName || 'Campeón'}</span>
                            </div>
                            <span className="text-[11px] text-slate-300">Medalla de Oro & Copa Oficial</span>
                          </div>
                        </div>

                        {/* Subcampeón */}
                        <div 
                          onClick={() => handleOpenPlayerDetail(currentHistoryTournament.stats?.runnerUpName || 'Subcampeón')}
                          className="p-4 rounded-2xl bg-[#141a29] border border-slate-700 flex items-center gap-4 cursor-pointer hover:border-slate-400 transition-all group"
                          title="Click para ver ficha y estadísticas del Subcampeón"
                        >
                          <div className="relative w-14 h-14 rounded-2xl bg-black border-2 border-slate-400 p-1 flex-shrink-0 flex items-center justify-center text-2xl group-hover:scale-105 transition-transform">
                            🥈
                          </div>
                          <div>
                            <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">
                              Subcampeón (Tocar para ver ficha)
                            </span>
                            <div className="text-base font-black text-white group-hover:text-slate-200">
                              {currentHistoryTournament.stats?.runnerUpName || 'Subcampeón'}
                            </div>
                            <span className="text-[11px] text-slate-400">Medalla de Plata</span>
                          </div>
                        </div>
                      </div>

                      {/* Métricas destacadas */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div 
                          onClick={() => handleOpenPlayerDetail(currentHistoryTournament.stats?.highestAvgPlayer || 'Mariano Deux')}
                          className="bg-[#07090e] border border-slate-800 rounded-2xl p-3.5 text-center cursor-pointer hover:border-[#00e676]/40 transition-colors"
                          title="Ver ficha del jugador con mayor AVG"
                        >
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                            Mayor Promedio (AVG)
                          </span>
                          <span className="text-2xl font-black text-[#00e676] font-mono block mt-1">
                            {currentHistoryTournament.stats?.highestAvgScore?.toFixed(1) || '78.5'}
                          </span>
                          <span className="text-[10px] text-slate-400 truncate block hover:text-[#00e676]">
                            {currentHistoryTournament.stats?.highestAvgPlayer || 'Mariano Deux'}
                          </span>
                        </div>

                        <div 
                          onClick={() => handleOpenPlayerDetail(currentHistoryTournament.stats?.highestCheckoutPlayer || 'Mariano Deux (ICEMAN)')}
                          className="bg-[#07090e] border border-slate-800 rounded-2xl p-3.5 text-center cursor-pointer hover:border-[#38bdf8]/40 transition-colors"
                          title="Ver ficha del jugador con mayor checkout"
                        >
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                            Mayor Cierre
                          </span>
                          <span className="text-2xl font-black text-[#38bdf8] font-mono block mt-1">
                            {currentHistoryTournament.stats?.highestCheckout || 170}
                          </span>
                          <span className="text-[10px] text-slate-400 truncate block hover:text-[#38bdf8]">
                            {currentHistoryTournament.stats.highestCheckoutPlayer || 'Mariano Deux (ICEMAN)'}
                          </span>
                        </div>

                        <div className="bg-[#07090e] border border-slate-800 rounded-2xl p-3.5 text-center">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                            180s Cantados
                          </span>
                          <span className="text-2xl font-black text-[#ef4444] font-mono block mt-1">
                            {currentHistoryTournament.stats.total180s || 14}
                          </span>
                          <span className="text-[10px] text-slate-400 block">Visitas perfectas</span>
                        </div>

                        <div className="bg-[#07090e] border border-slate-800 rounded-2xl p-3.5 text-center">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                            Mejor Leg
                          </span>
                          <span className="text-2xl font-black text-amber-400 font-mono block mt-1">
                            {currentHistoryTournament.stats.bestLegDarts || 11} d.
                          </span>
                          <span className="text-[10px] text-slate-400 truncate block">
                            {currentHistoryTournament.stats.bestLegPlayer || 'Subcampeón'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* DESARROLLO COMPLETO DE LA LLAVE HISTÓRICA */}
                  {currentHistoryTournament?.matches && (
                    <div className="bg-[#07090e] border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                        <div className="flex items-center gap-2">
                          <Trophy className="w-5 h-5 text-[#00e676]" />
                          <h3 className="text-base font-black text-white">
                            Desarrollo Completo de la Llave Eliminatoria
                          </h3>
                        </div>
                        <span className="text-xs text-slate-400 font-bold">
                          Cuartos, Semis y Gran Final (Click en jugador para ver ficha)
                        </span>
                      </div>

                      <TournamentBracket
                        matches={currentHistoryTournament.matches}
                        bestOfLegs={currentHistoryTournament.bestOfLegs}
                        onSelectPlayer={handleOpenPlayerDetail}
                        podium={currentHistoryTournament.podium}
                        prizesBreakdown={currentHistoryTournament.prizesBreakdown}
                        onOpenTvView={() => {
                          const tvUrl = `/torneos/tv-bracket?id=${encodeURIComponent(currentHistoryTournament.id)}`;
                          window.open(tvUrl, 'NakkaTvWindow', 'width=1920,height=1080');
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* MODAL: ADMINISTRADOR DE LLAVE (ICEMAN FULL) */}
      <AdminMatchModal
        isOpen={!!adminMatchToEdit}
        onClose={() => setAdminMatchToEdit(null)}
        match={adminMatchToEdit}
        allMatches={currentTournament?.matches}
        onSaveScore={handleUpdateMatchScore}
        onAdvanceWalkover={handleAdminAdvanceWalkover}
        onResetMatch={handleAdminResetMatch}
      />

      {/* MODAL: MATCH DISPATCHER DE BRACKET (ESTILO NAKKA N01) */}
      {selectedBracketMatch && (
        <MatchDispatcherModal
          isOpen={!!selectedBracketMatch}
          onClose={() => setSelectedBracketMatch(null)}
          match={selectedBracketMatch}
          matchTitle={`Cuadro Eliminatorio • Ronda ${selectedBracketMatch.round} (Partida #${selectedBracketMatch.matchIndex + 1})`}
          player1Name={selectedBracketMatch.player1?.name || 'Por definir'}
          player2Name={selectedBracketMatch.player2?.name || 'Por definir'}
          player1Id={selectedBracketMatch.player1?.id || 'p1'}
          player2Id={selectedBracketMatch.player2?.id || 'p2'}
          bestOfLegs={selectedBracketMatch.legTarget || currentTournament?.bestOfLegs || 5}
          isAdmin={canManageTournament(currentTournament)}
          onLaunchLiveMatch={() => handleLaunchBracketMatch(selectedBracketMatch, 'LIVE')}
          onLaunchOnlineMatch={() => handleLaunchBracketMatch(selectedBracketMatch, 'ONLINE')}
          onSaveQuickResult={(s1, s2, winner, note) => {
            handleUpdateMatchScore(selectedBracketMatch.id, s1, s2, winner, note);
          }}
          onAdvanceWalkover={(winnerId, absentName) => {
            handleAdminAdvanceWalkover(selectedBracketMatch.id, winnerId, absentName);
          }}
          onResetMatch={() => {
            handleAdminResetMatch(selectedBracketMatch.id);
          }}
          onAssignSlot={(slotIndex) => {
            setSlotAssignTarget({ match: selectedBracketMatch, slotIndex });
            setSelectedBracketMatch(null);
          }}
          boardsCount={currentTournament?.boardsCount || 0}
          assignedBoardNumber={selectedBracketMatch.assignedBoardNumber}
          onAssignBoard={(bNum) =>
            handleAssignMatchBoardFromDispatcher(selectedBracketMatch.id, bNum)
          }
        />
      )}

      {/* MODAL: WEBCAM */}
      <WebcamSetupModal
        isOpen={showWebcamModal}
        onClose={() => setShowWebcamModal(false)}
      />

      {/* MODAL: CREAR NUEVA LIGA OFICIAL */}
      <CreateLeagueModal
        isOpen={showCreateLeagueModal}
        onClose={() => setShowCreateLeagueModal(false)}
        onCreateLeague={handleCreateLeague}
        canCreateNational={isAdmin || isUserSuperAdmin(currentUser)}
        hasActiveLocalLeague={Boolean(userActiveLocalLeague)}
        activeLocalLeagueName={userActiveLocalLeague?.name}
        creatorId={currentUser.id}
        creatorName={currentUser.fullName || currentUser.nickname}
      />

      {/* MODAL: ASIGNACIÓN DE SLOT ESTILO NAKKA N01 */}
      <SlotAssignModal
        isOpen={Boolean(slotAssignTarget)}
        onClose={() => setSlotAssignTarget(null)}
        match={slotAssignTarget?.match || null}
        slotIndex={slotAssignTarget?.slotIndex || 1}
        enrolledPlayers={tournamentEnrolledList}
        communityPlayers={communityPlayers}
        onAssign={handleConfirmSlotAssign}
      />

      {/* MODAL: EDITAR CONFIGURACIÓN DE LA LIGA */}
      <EditLeagueModal
        isOpen={Boolean(leagueToEdit)}
        onClose={() => setLeagueToEdit(null)}
        league={leagueToEdit}
        onSaveLeague={handleSaveEditedLeague}
      />

      {/* MODAL: PANTALLA TV 32" ESTILO NAKKA N01 (MODAL FALLBACK O IN-APP) */}
      {showTvModal && currentTournament && (
        <div className="fixed inset-0 z-50 bg-black">
          <NakkaTvBracketView
            tournament={currentTournament}
            onClose={() => setShowTvModal(false)}
          />
        </div>
      )}

    </div>
  );
};
