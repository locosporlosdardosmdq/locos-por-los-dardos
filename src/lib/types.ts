export type PlayerCategory = 'PRINCIPIANTE' | 'INTERMEDIA' | 'AVANZADA' | 'ELITE';

export interface PlayerStats {
  overallAvg: number;
  first9Avg: number;
  matchesPlayed: number;
  matchesWon: number;
  legsPlayed: number;
  legsWon: number;
  highestCheckout: number;
  checkoutAttempts: number;
  checkoutHits: number;
  checkoutPercentage: number;
  count180s: number;
  count140Plus: number;
  count100Plus: number;
  count60Plus: number;
  bestLegDarts: number;
  bestSetDarts?: number;
}

export interface PlayerPodiumCounts {
  gold: number;
  silver: number;
  bronze: number;
}

export interface PlayerTournamentWin {
  id: string;
  name: string;
  year: number;
  stage?: string;
}

export type HistoryCompetitionType = 'INDIVIDUAL' | 'STANDALONE_TOURNAMENT' | 'LOCAL_LEAGUE' | 'NATIONAL_LEAGUE' | 'TOURNAMENT' | 'LEAGUE';

export type CompetitionScope = 'INDIVIDUAL' | 'STANDALONE_TOURNAMENT' | 'LOCAL_LEAGUE' | 'NATIONAL_LEAGUE' | 'BOT' | 'TRAINING';

export interface TrainingKeyDoubleCounter {
  attempts: number;
  hits: number;
}

export interface TrainingScopedSummary {
  totalSessions: number;
  currentStreakDays: number;
  bestStreakDays: number;
  lastTrainedDate?: string; // YYYY-MM-DD local
  bobs27BestScore: number | null;
  checkout121BestTarget: number | null;
  aroundClockBestDarts: number | null;
  scoring100BestPoints?: number | null;
  catch40BestPoints?: number | null;
  highscore7rBestScore?: number | null;
  highestBotLevelBeaten?: number | null;
  keyDoubles: Record<'D20' | 'D16' | 'D10' | 'D8' | 'BULL', TrainingKeyDoubleCounter>;
}

export interface ScopedCompetitionRecord {
  id: string;
  name: string;
  scope: 'STANDALONE_TOURNAMENT' | 'LOCAL_LEAGUE' | 'NATIONAL_LEAGUE';
  modality?: 'ONLINE' | 'PRESENCIAL';
  isDoublePoints?: boolean;
  pointsEarned?: number;
  lastPlayed?: string;
  stats: PlayerStats;
}

export interface PlayerScopedStats {
  individual?: PlayerStats;
  standaloneTournament?: PlayerStats;
  localLeague?: PlayerStats;
  nationalLeague?: PlayerStats;
  nationalPointsOnline?: number;
  nationalPointsPresencial?: number;
  nationalTotalPoints?: number;
  byCompetitionId?: Record<string, ScopedCompetitionRecord>;
  syncedMatchIds?: string[];
  training?: TrainingScopedSummary;
}

export interface MatchLegVisitCompact {
  r: number;      // Ronda (1, 2, 3...)
  p: 0 | 1;       // Jugador (0 = P1, 1 = P2)
  s: number;      // Puntaje anotado en la visita
  rem: number;    // Puntos restantes tras la visita
  bust?: boolean;
}

export interface MatchLegBreakdown {
  legNumber: number;
  winnerIndex: 0 | 1;
  winnerName?: string;
  starterIndex?: 0 | 1;
  dartsP1: number;
  dartsP2: number;
  avgP1: number;
  avgP2: number;
  checkoutScore?: number;
  highVisitP1?: number;
  highVisitP2?: number;
  isSynthesized?: boolean;
  visits?: MatchLegVisitCompact[];
}

export interface PlayerHistoryMatchSummary {
  gameType?: 'X01' | 'CRICKET' | 'ROUND_THE_CLOCK';
  startingScore?: number;
  p1Name: string;
  p2Name: string;
  legsP1: number;
  legsP2: number;
  avgP1: number;
  avgP2: number;
  first9P1: number;
  first9P2: number;
  dartsP1: number;
  dartsP2: number;
  checkoutHitsP1: number;
  checkoutAttemptsP1: number;
  checkoutHitsP2: number;
  checkoutAttemptsP2: number;
  highFinishP1: number;
  highFinishP2: number;
  bestLegP1: number;
  bestLegP2: number;
  bestSetP1?: number;
  bestSetP2?: number;
  count100sP1: number;
  count100sP2: number;
  count140sP1: number;
  count140sP2: number;
  count180sP1: number;
  count180sP2: number;
  durationSeconds?: number;
  durationMinutes?: number;
  durationFormatted?: string;
  avgMinutesPerLeg?: number;
  startedAt?: string;
  finishedAt?: string;
  legsBreakdown?: MatchLegBreakdown[];
}

export interface PlayerHistoryDateItem {
  id: string;
  matchSignature?: string;
  eventName: string;
  eventType: HistoryCompetitionType;
  targetId: string;
  targetTab: 'ACTIVE_TAB' | 'HISTORY_TAB' | 'LEAGUES_TAB';
  date: string;
  time?: string;
  durationMinutes?: number;
  durationFormatted?: string;
  avgMinutesPerLeg?: number;
  roundOrStage: string;
  opponentName: string;
  scoreLegs: string;
  isWin: boolean;
  avg: number;
  modality?: 'ONLINE' | 'PRESENCIAL';
  isDoublePoints?: boolean;
  pointsEarned?: number;
  highestCheckout?: number;
  count180s?: number;
  matchSummary?: PlayerHistoryMatchSummary;
}

export interface PlayerProfile {
  id: string;
  email: string;
  nickname: string;
  fullName: string;
  phone?: string;
  province: string;
  city: string;
  nationality?: string;
  countryCode?: string;
  avatarUrl: string;
  photoUrl?: string;
  logoUrl?: string;
  club?: string;
  estimatedAvg: number;
  category: PlayerCategory;
  isVerified?: boolean;
  isProfileComplete?: boolean;
  bio?: string;
  birthDate?: string; // Formato YYYY-MM-DD
  age?: number;
  associationRole?: string; // ej: 'Tesorero • Asociación Mar del Plata'
  majorTitle?: string;
  preferredDartWeight?: number;
  dartBrand?: string;
  role?: 'SUPERADMIN' | 'ADMIN' | 'ASSOCIATION_ADMIN' | 'ORGANIZER' | 'PLAYER';
  primaryAssociationId?: string;
  managedAssociationId?: string;
  status?: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE' | 'BLOCKED';
  stats: PlayerStats;
  scopedStats?: PlayerScopedStats;
  tournamentsWonList?: PlayerTournamentWin[];
  podiumCounts?: PlayerPodiumCounts;
  isReigningNationalChampion?: boolean;
  reigningNationalTitle?: string;
  lastTournamentRank?: number;
  lastTournamentName?: string;
  lastTournamentDate?: string;
  lastTournamentTrophy?: 'GOLD' | 'SILVER' | 'BRONZE' | 'NONE';
  recentHistory?: PlayerHistoryDateItem[];
  membership?: PlayerMembershipRecord;
  createdAt?: string;
}

export type MembershipTier =
  | 'FOUNDER_LIFETIME'
  | 'TRIAL_14D'
  | 'PROMO_50_OFF'
  | 'ACTIVE_MONTHLY'
  | 'EXPIRED';

export type MembershipPaymentMethod =
  | 'MERCADOPAGO'
  | 'TRANSFERENCIA'
  | 'EFECTIVO'
  | 'USD_INTL'
  | 'CORTESIA';

export interface MembershipPaymentEntry {
  id: string;
  paidAt: string;
  amount: number;
  currency: 'ARS' | 'USD';
  method: MembershipPaymentMethod;
  reference?: string;
  notes?: string;
  daysExtended: number;
  previousExpiresAt?: string | null;
  newExpiresAt?: string | null;
  recordedBy?: string;
}

export interface PlayerMembershipRecord {
  tier: MembershipTier;
  trialStartedAt?: string;
  trialEndsAt?: string;
  paidUntil?: string;
  promoMonthsUsed?: number;
  lastPaymentRef?: string;
  lastPaymentCurrency?: 'ARS' | 'USD';
  lastPaymentAmount?: number;
  paymentsHistory?: MembershipPaymentEntry[];
  adminNotes?: string;
  reactivatedAt?: string;
  grantedByAdminAt?: string;
  updatedAt?: string;
}

export interface PlatformMembershipConfig {
  founderCutoffIso: string;
  baseMonthlyUsd: number;
  promoDiscountPercent: number;
  promoMonthsCount: number;
  trialDays: number;
  arsExchangeRate: number;
  softPaywallEnabled: boolean;
  usdCheckoutUrl?: string;
  supportWhatsApp?: string;
  updatedAt?: string;
}

export type GameType = 'X01' | 'CRICKET' | 'ROUND_THE_CLOCK' | 'HALVE_IT';
export type CricketMode = 'DEFAULT' | 'CUT_THROAT' | 'NO_SCORE';
export type OutMode = 'SINGLE_OUT' | 'DOUBLE_OUT' | 'MASTER_OUT';
export type InputFormat = 'SCORE' | 'DART_BY_DART';
export type DistanceType = 'LEGS' | 'SETS';
export type CpuDifficulty = 'BEGINNER' | 'MEDIUM' | 'ADVANCED' | 'PRO';
export type AdaptiveBotLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface ParticipantPlayer {
  id: string;
  name: string;
  nickname?: string;
  avatarUrl?: string;
  teammateId?: string;
  teammateName?: string;
  teammateNickname?: string;
  isGuest?: boolean;
  isBot?: boolean;
  botAvg?: number;
  botLevel?: AdaptiveBotLevel;
  botAdaptive?: boolean;
}

export interface MatchConfig {
  gameType: GameType;
  cricketMode?: CricketMode;
  startingScore: 170 | 301 | 501 | 701;
  outMode: OutMode;
  inputFormat: InputFormat;
  distanceType: DistanceType;
  bestOfSets: number;
  bestOfLegs: number;
  doubleIn: boolean;
  twoClearLegs: boolean;
  isDoubles: boolean;
  isVsCpu: boolean;
  cpuDifficulty: CpuDifficulty;
  botLevel?: AdaptiveBotLevel;
  botAdaptive?: boolean;
  player1: ParticipantPlayer;
  player2: ParticipantPlayer;
  // Campos retrocompatibles y contexto de competición
  player1Name?: string;
  player2Name?: string;
  tournamentId?: string;
  tournamentTitle?: string;
  competitionScope?: 'INDIVIDUAL' | 'STANDALONE_TOURNAMENT' | 'LOCAL_LEAGUE' | 'NATIONAL_LEAGUE';
  leagueId?: string;
  leagueName?: string;
  roundOrStage?: string;
  modality?: 'ONLINE' | 'PRESENCIAL';
  isDoublePoints?: boolean;
  pointsMultiplier?: 1 | 2;
  isOnlineRoom?: boolean;
  onlineRoomCode?: string;
  localPlayerIndex?: 0 | 1;
  autoStartPlaying?: boolean;
}

export interface DartThrow {
  multiplier: 0 | 1 | 2 | 3; // 0=Miss, 1=Single, 2=Double, 3=Treble
  sector: number; // 0..20, 25 (bull), 50 (double bull)
  score: number; // sector * multiplier
  label: string; // "T20", "D16", "S5", "BULL", "MISS"
}

export interface VisitLog {
  id: string;
  playerIndex: number;
  roundNumber: number;
  darts: DartThrow[];
  score: number;
  isBust: boolean;
  isCheckout: boolean;
  remainingScoreBefore: number;
  remainingScoreAfter: number;
}

export interface CricketMarkState {
  [sector: string]: number; // sector '15','16','17','18','19','20','25' -> count 0..3
}

export type TournamentType = 'PRESENCIAL' | 'ONLINE' | 'MIXTO';
export type TournamentFormat = 'SINGLE_ELIMINATION' | 'ROUND_ROBIN' | 'DOUBLE_ELIMINATION' | 'HYBRID';
export type TournamentStatus = 'UPCOMING' | 'REGISTRATION_OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type MatchRole = 'MATCH' | 'THIRD_PLACE' | 'WINNERS_FINAL' | 'LOSERS_FINAL' | 'GRAND_FINAL_1' | 'GRAND_FINAL_2' | 'FINAL';

export type CompetitionScopeLevel = 'GLOBAL' | 'COUNTRY' | 'SUBDIVISION' | 'CLUB' | 'PRIVATE' | 'NACIONAL' | 'PROVINCIAL' | 'PRIVADO';

export interface TournamentScopeConfig {
  level: CompetitionScopeLevel;
  countryCode?: string;         // ej: 'AR', 'CL', 'UY', 'ES'
  subdivisionCode?: string;     // ej: 'B' (Buenos Aires), 'X' (Córdoba), 'S' (Santa Fe)
  subdivisionName?: string;     // ej: 'Buenos Aires', 'Córdoba'
  country?: string;
  province?: string;
  club?: string;
  clubId?: string;
  clubName?: string;
  restrictEnrollmentToScope?: boolean; // Restringir inscripción exclusivamente a jugadores de este ámbito
  currency?: string;            // ej: 'ARS', 'CLP', 'USD'
}

export interface TournamentCoAdmin {
  id: string;
  name: string;
  nickname?: string;
  avatarUrl?: string;
}

export interface RegisteredPair {
  id: string;
  player1Id: string;
  player1Name: string;
  player1Avatar?: string;
  player2Id: string;
  player2Name: string;
  player2Avatar?: string;
  registeredAt?: string;
}

export interface RoundLegsConfig {
  distanceMode?: 'LEGS' | 'SETS';
  legsPerSet?: number;
  quarterFinals?: number;
  semiFinals?: number;
  finals?: number;
  losersRound?: number;
  losersFinals?: number;
  grandFinal?: number;
}

export interface TournamentBracketMatch {
  id: string;
  round: number; // 1, 2, 3...
  matchIndex: number;
  bracketType?: 'WINNERS' | 'LOSERS' | 'FINALS';
  matchRole?: MatchRole;
  isDeadBye?: boolean;
  distanceMode?: 'LEGS' | 'SETS';
  legTarget?: number;
  setTarget?: number;
  scoreSetsP1?: number;
  scoreSetsP2?: number;
  player1?: {
    id: string;
    name: string;
    avatarUrl: string;
    isGuest?: boolean;
    seed?: number;
    nationality?: string;
    countryCode?: string;
    teamMembers?: Array<{ id: string; name: string; avatarUrl?: string; isGuest?: boolean }>;
  };
  player2?: {
    id: string;
    name: string;
    avatarUrl: string;
    isGuest?: boolean;
    seed?: number;
    nationality?: string;
    countryCode?: string;
    teamMembers?: Array<{ id: string; name: string; avatarUrl?: string; isGuest?: boolean }>;
  };
  scoreP1: number;
  scoreP2: number;
  winnerId?: string;
  status: 'SCHEDULED' | 'LIVE' | 'FINISHED';
  scheduledTime?: string;
  note?: string; // ej: "W.O. (Walkover)", "Abandono", "Manual"
  nextMatchId?: string;
  nextSlot?: 1 | 2;
  loserNextMatchId?: string;
  loserNextSlot?: 1 | 2;
  isBye?: boolean;
  playedModality?: 'PRESENCIAL' | 'ONLINE';
  onlineRoomCode?: string;
  assignedBoardNumber?: number;
  boardAssignedAt?: string;
}

export interface PodiumPlace {
  id: string;
  name: string;
  avatarUrl?: string;
  scoreDisplay?: string;
}

export interface TournamentPodium {
  first?: PodiumPlace;
  second?: PodiumPlace;
  third?: PodiumPlace;
}

export interface TournamentStats {
  championId?: string;
  championName?: string;
  championAvatar?: string;
  runnerUpId?: string;
  runnerUpName?: string;
  highestAvgPlayer?: string;
  highestAvgScore?: number;
  total180s?: number;
  highestCheckout?: number;
  highestCheckoutPlayer?: string;
  bestLegDarts?: number;
  bestLegPlayer?: string;
  totalMatchesPlayed?: number;
  totalLegsPlayed?: number;
}

export type CompetitionMode = 'STANDALONE_DAY' | 'LOCAL_LEAGUE' | 'NATIONAL_LEAGUE';
export type NationalStageType = 'ONLINE' | 'PRESENCIAL_OFICIAL';
export type LeagueScope = 'LOCAL' | 'NATIONAL';

export interface LeagueStanding {
  playerId: string;
  playerName: string;
  nickname: string;
  avatarUrl?: string;
  club: string;
  city: string;
  province: string;
  points: number;
  playedDates: number;
  tournamentsWon: number;
  podiums: number;
  avg: number;
}

export interface League {
  id: string;
  slug: string;
  name: string;
  scope: LeagueScope;
  description: string;
  season: string;
  organizerClub: string;
  associationId?: string;
  associationSlug?: string;
  countryCode?: string;
  city?: string;
  province?: string;
  isOfficialNational?: boolean;
  doublePointsOnPresential?: boolean;
  activeTournamentsCount: number;
  standings: LeagueStanding[];
  creatorId?: string;
  creatorName?: string;
  status?: 'REGISTRATION' | 'ACTIVE' | 'FINISHED';
  coAdminIds?: string[];
  createdAt: string;
}

export interface Tournament {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: TournamentType;
  format: TournamentFormat;
  competitionMode?: CompetitionMode;
  leagueId?: string;
  leagueName?: string;
  nationalStageType?: NationalStageType;
  pointsMultiplier?: number;
  startingScore: number;
  outMode: OutMode;
  bestOfLegs: number;
  roundLegsConfig?: RoundLegsConfig;
  groupsCount?: number;
  groupSizingMode?: 'BY_ZONES' | 'BY_PLAYERS_PER_ZONE';
  playersPerGroup?: number;
  qualifiersPerGroup?: number;
  doubleRoundRobin?: boolean;
  tiebreakerDifference?: boolean;
  maxParticipants: number;
  registeredCount: number;
  venueName: string;
  city: string;
  province: string;
  countryCode?: string;
  associationId?: string;
  associationSlug?: string;
  associationName?: string;
  boardsCount?: number; // Cantidad de dianas físicas numeradas en el club (Diana 1 .. N)
  autoAssignBoards?: boolean; // Asignar automáticamente el próximo cruce libre al liberarse una diana
  disabledBoards?: number[]; // Dianas pausadas temporalmente desde Mesa de Control
  startDate: string;
  endDate?: string;
  status: TournamentStatus;
  bannerImageUrl: string;
  entryFeeArs: number;
  prizePoolArs: number;
  isPaid?: boolean;
  hasCashPrizes?: boolean;
  isDoubles?: boolean;
  doublesPairingMode?: 'PRE_FORMED' | 'BLIND_DRAW' | 'BOTH';
  registeredPairs?: RegisteredPair[];
  grandFinalResetEnabled?: boolean; // Habilita de_gf_2 si el finalista de Losers gana la primera final (estilo n01 / Challonge)
  scopeConfig?: TournamentScopeConfig;
  joinToken?: string; // Token público de acceso directo para inscripción
  deskToken?: string; // Token seguro para mesa de control / planilleros
  joinPasswordRequired?: boolean;
  joinPasswordHash?: string; // Hash o PIN de acceso al torneo estilo n01
  prizesBreakdown?: {
    first: number;
    second: number;
    third: number;
  };
  organizer: string;
  creatorId?: string;
  creatorName?: string;
  coAdminIds?: string[];
  coAdmins?: TournamentCoAdmin[];
  matches?: TournamentBracketMatch[];
  stats?: TournamentStats;
  podium?: TournamentPodium;
  enrolledPlayers?: Array<{
    id: string;
    name: string;
    nickname?: string;
    avatarUrl?: string;
    seed?: number;
    nationality?: string;
    countryCode?: string;
    avg?: number;
    hasWebcam?: boolean;
    isGuest?: boolean;
    isBye?: boolean;
    enrolledAt?: string;
    teammateId?: string;
    teammateName?: string;
    pairingStatus?: 'PAIRED' | 'WAITING_DRAW' | 'CONFIRMED' | 'PENDING_PARTNER' | 'BLIND_DRAW';
  }>;
  groupStageData?: any;
}

export type AssociationScope = 'MDQ' | 'ARGENTINA';

export type RegionalAssociationStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'SUSPENDED';

export interface RegionalAssociationLocalPayment {
  methodLabel: string; // ej. 'PIX', 'IBAN', 'Alias / CBU', 'Transferencia Local'
  accountIdentifier: string;
  holderName: string;
  bankOrProvider?: string;
  taxId?: string;
  whatsappContact?: string;
  notes?: string;
}

export interface RegionalAssociation {
  id: string;
  slug: string;
  name: string;
  shortName?: string;
  country: string;
  countryCode: string;
  regionOrProvince: string;
  city: string;
  defaultLocale: 'es' | 'en' | 'pt-BR';
  venueName: string;
  venueAddress?: string;
  boardsCount?: number;
  logoUrl?: string;
  description?: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone?: string;
  applicantPlayerId?: string;
  adminPlayerId?: string;
  adminEmail?: string;
  adminName?: string;
  status: RegionalAssociationStatus;
  isFounderDefault?: boolean;
  localPaymentInfo?: RegionalAssociationLocalPayment;
  authorities?: AssociationAuthority[];
  createdAt: string;
  approvedAt?: string;
  updatedAt: string;
}

export interface AssociationAuthority {
  id: string;
  scope: AssociationScope;
  playerId?: string;
  name: string;
  nickname?: string;
  roleTitle: string; // ej: 'Presidente', 'Vicepresidente', 'Secretario General', 'Tesorero', 'Director de Torneos', etc.
  photoUrl: string;
  avatarUrl?: string;
  club?: string;
  city?: string;
  province?: string;
  bio?: string;
  orderIndex: number;
  tier?: number;
  phoneWhatsApp?: string;
  email?: string;
}

export interface AssociationBankAccount {
  bankName: string;
  accountType: string; // 'Cuenta Corriente', 'Caja de Ahorro', 'Mercado Pago'
  holderName: string;
  cuitCuil: string;
  alias: string;
  cbuCvu: string;
  adminWhatsAppPhone: string; // ej: '5492235551234'
  adminWhatsAppName: string; // ej: 'Mariano Deux (ICEMAN)'
  notes?: string;
}

export type ProductCategory = 'DARDOS' | 'PLUMAS' | 'CANAS' | 'CARTUCHERAS' | 'DIANAS' | 'ACCESORIOS';

export interface Product {
  id: string;
  name: string;
  slug: string;
  brand: string;
  category: ProductCategory;
  priceArs: number;
  originalPriceArs?: number;
  stock: number;
  description: string;
  weightGrams?: number;
  material?: string;
  imageUrl: string;
  isFeatured: boolean;
  rating?: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

// Configuración de Vitrinas Dinámicas de la Landing Page
export interface LandingShowcaseSettings {
  heroTournament: {
    enabled: boolean;
    tagBadge: string;
    subBadge: string;
    title: string;
    highlightCity: string;
    year: string;
    description: string;
    date: string;
    venue: string;
    prizePool: string;
    registeredCount: number;
    maxParticipants: number;
    googleFormUrl: string;
    autoSyncGoogleForm: boolean;
    lastSyncedAt?: string;
    tournamentId?: string;
    galleryImages?: string[];
    registrationMode?: 'IN_APP' | 'GOOGLE_FORM' | 'HYBRID';
    ctaButtonText: string;
    secondaryButtonText?: string;
    secondaryButtonUrl?: string;
    bannerDesktopUrl?: string;
    bannerMobileUrl?: string;
  };
  communitySection: {
    enabled: boolean;
    tag: string;
    title: string;
    highlightText: string;
    description: string;
    backgroundImageUrl: string;
    overlayOpacity: number; // 10..90 %
    provincesCount: number;
    tournamentsCount: string;
    playersCount: string;
    record180sText: string;
    pilars: Array<{ title: string; desc: string }>;
  };
  affiliatedClubs: Array<{
    id: string;
    name: string;
    city: string;
    province: string;
    address: string;
    boardsCount: number;
    logoUrl: string;
    isCentral?: boolean;
    status: 'ACTIVO' | 'EN_AFILIACION';
    description: string;
  }>;
}

// Registro Unificado para el Gran Torneo Oficial (PDC Qualifier Standard & Logística Sociedad de Fomento)
export type AttendanceDays = 'SATURDAY_ONLY' | 'SUNDAY_ONLY' | 'BOTH_DAYS';

export interface GrandTournamentRegistration {
  id: string;
  tournamentId?: string;
  tournamentTitle?: string;
  registeredAt: string;
  // Identificación Oficial y PDC
  fullName: string;
  nickname: string;
  dniOrPassport: string;
  nationality: string;
  countryCode: string; // ej 'AR', 'UY', 'BR', 'CL', etc.
  city: string;
  province: string;
  club: string;
  email: string;
  phoneWhatsApp: string;
  // Logística Sociedad de Fomento Nueva Pompeya
  attendanceDays: AttendanceDays; // 'SATURDAY_ONLY' | 'SUNDAY_ONLY' | 'BOTH_DAYS'
  companionsCount: number; // Acompañantes que concurrirán a la Sociedad de Fomento
  dinnerComensalesCount: number; // Comensales para la cena de bienvenida del sábado
  dietaryRestrictions?: string; // Celíaco, vegetariano, alergias, etc.
  notes?: string;
  // Competencias oficiales del domingo
  competeSingles?: boolean; // Torneo 501 Individual Oficial
  competeDoubles?: boolean; // Torneo 501 Parejas Oficial
  doublesPartnerMode?: 'BLIND_DRAW' | 'DEFINED_PARTNER'; // Sorteo a ciegas vs dupla definida
  doublesPartnerName?: string; // Nombre/Apodo de la pareja si está definida
  // Estado y pago
  paymentStatus: 'PENDING' | 'CONFIRMED' | 'EXEMPT';
  paymentMethod?: string;
}

