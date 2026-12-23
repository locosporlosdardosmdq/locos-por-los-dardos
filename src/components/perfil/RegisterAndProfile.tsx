'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { PlayerProfile, PlayerCategory, PlayerStats, PlayerHistoryDateItem } from '@/lib/types';
import { 
  PROVINCIAS_ARGENTINA, 
  calculateCategory, 
  CATEGORY_DETAILS, 
  MOCK_CURRENT_USER, 
  USER_ICEMAN,
  COUNTRIES, 
  getCountryFlag, 
  isUserAdmin,
  calculateAgeFromBirthDate
} from '@/lib/constants';
import {
  getCurrentPlayerProfile,
  saveCurrentPlayerProfile,
  clearCurrentPlayerSession,
  getBotStats,
  getBotMatches,
  getSavedMatches,
  reconcileSavedMatchesWithProfile,
  sanitizeAndDeduplicateProfileMatches,
  extractMatchTimeStr,
  buildMatchSummaryFromSavedMatch,
  createEmptyPlayerStats,
  mergePlayerMatchStats,
  doesMatchPlayerBelongToProfile,
  resolveMatchScope,
  SavedMatch
} from '@/lib/storage';
import { UltimateDartsCard, UltimateDartsCardData } from '@/components/jugadores/UltimateDartsCard';
import { LoginModal } from '@/components/perfil/LoginModal';
import { OnlineHardwareSettingsPanel } from '@/components/perfil/OnlineHardwareSettingsPanel';
import { processPlayerPortrait } from '@/lib/portrait-cutout';
import { InvitePlayersModal } from '@/components/comunidad/InvitePlayersModal';
import { MatchPdcStatsModal } from '@/components/anotador/MatchPdcStatsModal';
import { 
  User, 
  MapPin, 
  Trophy, 
  Target, 
  ShieldCheck, 
  CheckCircle2, 
  TrendingUp, 
  Crosshair,
  Award,
  Zap,
  Edit3,
  Globe,
  ShieldAlert,
  LogIn,
  LogOut,
  Users,
  Camera,
  Upload,
  Trash2,
  MessageCircle,
  AlertTriangle,
  Calendar,
  Clock,
  ChevronRight,
  Bot,
  Flame
} from 'lucide-react';
import { TrainingProfileScopeCard } from '@/components/perfil/TrainingProfileScopeCard';
import { ProfileMembershipStatusBanner } from '@/components/perfil/ProfileMembershipStatusBanner';
import { loadTrainingState } from '@/lib/training-storage';
import { getReferralAssociationContext } from '@/lib/associations';
import { isIcemanIdentity, sanitizePlayerMedia } from '@/lib/player-media';

function resolveProfileCustomPhoto(p?: Partial<PlayerProfile> | null): string | null {
  if (!p) return null;
  return sanitizePlayerMedia(p).photoUrl || null;
}

export const RegisterAndProfile: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'PROFILE' | 'REGISTER_EDIT' | 'HARDWARE'>('PROFILE');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile>(() => {
    return getCurrentPlayerProfile(MOCK_CURRENT_USER);
  });

  // Form State
  const [fullName, setFullName] = useState(profile.fullName);
  const [nickname, setNickname] = useState(profile.nickname);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone || '');
  const [birthDate, setBirthDate] = useState(profile.birthDate || '');
  const [nationality, setNationality] = useState(profile.nationality || 'Argentina');
  const [countryCode, setCountryCode] = useState(profile.countryCode || 'AR');
  const [province, setProvince] = useState(profile.province);
  const [city, setCity] = useState(profile.city);
  const [estimatedAvg, setEstimatedAvg] = useState<number>(profile.estimatedAvg);
  const [selectedCategory, setSelectedCategory] = useState<PlayerCategory>(profile.category || 'INTERMEDIA');
  const [categoryFeedback, setCategoryFeedback] = useState<string | null>(null);
  const [bio, setBio] = useState(profile.bio || '');
  const [preferredWeight, setPreferredWeight] = useState<number>(profile.preferredDartWeight || 24);
  const [dartBrand, setDartBrand] = useState<string>(profile.dartBrand || 'TARGET 90%');
  const [saveSuccess, setSaveSuccess] = useState(false);

  const calculatedAge = calculateAgeFromBirthDate(birthDate);

  // Sincronizar estado cuando se actualiza el perfil en storage
  useEffect(() => {
    const handleProfileUpdate = (e: any) => {
      const nextProf: PlayerProfile = e?.detail || MOCK_CURRENT_USER;
      setProfile(nextProf);
      setCustomPhoto(resolveProfileCustomPhoto(nextProf));
      setFullName(nextProf.fullName || '');
      setNickname(nextProf.nickname || '');
      setEmail(nextProf.email || '');
      setPhone(nextProf.phone || '');
      setBirthDate(nextProf.birthDate || '');
      setNationality(nextProf.nationality || 'Argentina');
      setCountryCode(nextProf.countryCode || 'AR');
      setProvince(nextProf.province || 'Buenos Aires');
      setCity(nextProf.city || 'Mar del Plata');
      setEstimatedAvg(nextProf.estimatedAvg || 40);
      setSelectedCategory(nextProf.category || 'INTERMEDIA');
      setBio(nextProf.bio || '');
      setDartBrand(nextProf.dartBrand || 'TARGET 90%');
      setPreferredWeight(nextProf.preferredDartWeight || 24);
    };
    window.addEventListener('lpld_profile_updated', handleProfileUpdate);
    return () => window.removeEventListener('lpld_profile_updated', handleProfileUpdate);
  }, []);

  // Estado para separar estadísticas en los 5 ámbitos oficiales (incluyendo Entrenamiento Diario aislado)
  const [statsViewMode, setStatsViewMode] = useState<'INDIVIDUAL' | 'LOCAL_COMPETITIONS' | 'NATIONAL_LEAGUE' | 'BOT' | 'TRAINING'>('INDIVIDUAL');
  const [trainingSessionCount, setTrainingSessionCount] = useState<number>(() => loadTrainingState().sessions.length);
  const [selectedLocalCompetitionId, setSelectedLocalCompetitionId] = useState<string>('ALL_LOCAL');
  const [botStats, setBotStats] = useState(getBotStats());
  const [botMatches, setBotMatches] = useState(getBotMatches());
  const [savedOfficialMatches, setSavedOfficialMatches] = useState(() => getSavedMatches());

  // Estado del Modal de Detalle de Partida y Legs Individuales
  const [selectedMatchModalData, setSelectedMatchModalData] = useState<{
    p1Name: string;
    p2Name: string;
    tournamentTitle: string;
    stats: any;
  } | null>(null);

  const handleOpenHistoryMatchModal = (item: PlayerHistoryDateItem) => {
    const day = (item.date || '').split('T')[0];
    const matchingSaved = savedOfficialMatches.find((m) => {
      if (m.id === item.id) return true;
      if (item.matchSignature && m.matchSignature === item.matchSignature) return true;
      const mDay = (m.date || '').split('T')[0];
      if (mDay !== day) return false;
      const p0Name = (m.players?.[0]?.name || '').toLowerCase();
      const p1Name = (m.players?.[1]?.name || '').toLowerCase();
      const oppName = (item.opponentName || '').toLowerCase();
      return p0Name.includes(oppName) || p1Name.includes(oppName) || oppName.includes(p0Name) || oppName.includes(p1Name);
    });

    const summary = matchingSaved
      ? buildMatchSummaryFromSavedMatch(matchingSaved, true)
      : item.matchSummary;

    const myDisplayName = profile.fullName || profile.nickname || 'Jugador';
    const oppDisplayName = item.opponentName || 'Rival';
    const resolvedTime = item.time || (matchingSaved ? extractMatchTimeStr(matchingSaved) : extractMatchTimeStr(item));

    if (summary) {
      setSelectedMatchModalData({
        p1Name: summary.p1Name || myDisplayName,
        p2Name: summary.p2Name || oppDisplayName,
        tournamentTitle: `${item.eventName} • ${item.roundOrStage}`,
        stats: {
          gameType: summary.gameType || 'X01',
          startingScore: summary.startingScore || 501,
          date: day,
          time: resolvedTime || undefined,
          durationSeconds: summary.durationSeconds || matchingSaved?.durationSeconds,
          durationMinutes: summary.durationMinutes || matchingSaved?.durationMinutes || item.durationMinutes,
          durationFormatted: summary.durationFormatted || matchingSaved?.durationFormatted || item.durationFormatted,
          avgMinutesPerLeg: summary.avgMinutesPerLeg || matchingSaved?.avgMinutesPerLeg || item.avgMinutesPerLeg,
          startedAt: summary.startedAt || matchingSaved?.startedAt,
          finishedAt: summary.finishedAt || matchingSaved?.finishedAt,
          legsP1: summary.legsP1 ?? 0,
          legsP2: summary.legsP2 ?? 0,
          avgP1: Number(summary.avgP1 || 0).toFixed(2),
          avgP2: Number(summary.avgP2 || 0).toFixed(2),
          first9P1: Number(summary.first9P1 || summary.avgP1 || 0).toFixed(2),
          first9P2: Number(summary.first9P2 || summary.avgP2 || 0).toFixed(2),
          dartsP1: summary.dartsP1 || 0,
          dartsP2: summary.dartsP2 || 0,
          checkoutHitsP1: summary.checkoutHitsP1,
          checkoutAttemptsP1: summary.checkoutAttemptsP1,
          checkoutHitsP2: summary.checkoutHitsP2,
          checkoutAttemptsP2: summary.checkoutAttemptsP2,
          count100sP1: summary.count100sP1 || 0,
          count100sP2: summary.count100sP2 || 0,
          count140sP1: summary.count140sP1 || 0,
          count140sP2: summary.count140sP2 || 0,
          count180sP1: summary.count180sP1 || 0,
          count180sP2: summary.count180sP2 || 0,
          highFinishP1: summary.highFinishP1 || 0,
          highFinishP2: summary.highFinishP2 || 0,
          bestLegP1: summary.bestLegP1 || 0,
          bestLegP2: summary.bestLegP2 || 0,
          legsBreakdown: summary.legsBreakdown
        }
      });
      return;
    }

    // Fallback para partidas donde solo se cuenta con el registro en recentHistory
    const parts = (item.scoreLegs || '0 - 0').split('-').map((s) => parseInt(s.trim(), 10) || 0);
    const legsP1 = parts[0] || 0;
    const legsP2 = parts[1] || 0;

    setSelectedMatchModalData({
      p1Name: myDisplayName,
      p2Name: oppDisplayName,
      tournamentTitle: `${item.eventName} • ${item.roundOrStage}`,
      stats: {
        gameType: 'X01',
        startingScore: 501,
        date: day,
        time: resolvedTime || undefined,
        durationMinutes: item.durationMinutes,
        durationFormatted: item.durationFormatted,
        avgMinutesPerLeg: item.avgMinutesPerLeg,
        legsP1,
        legsP2,
        avgP1: Number(item.avg || 0).toFixed(2),
        avgP2: '0.00',
        first9P1: Number(item.avg || 0).toFixed(2),
        first9P2: '0.00',
        count100sP1: 0,
        count100sP2: 0,
        count140sP1: 0,
        count140sP2: 0,
        count180sP1: item.count180s || 0,
        count180sP2: 0,
        highFinishP1: item.highestCheckout || 0,
        highFinishP2: 0,
        bestLegP1: 0,
        bestLegP2: 0
      }
    });
  };

  const handleOpenBotMatchModal = (bm: SavedMatch) => {
    const summary = buildMatchSummaryFromSavedMatch(bm, true);
    const day = (bm.date || '').split('T')[0];
    const resolvedTime = bm.time || extractMatchTimeStr(bm);

    setSelectedMatchModalData({
      p1Name: summary.p1Name,
      p2Name: summary.p2Name,
      tournamentTitle: `Modo Práctica vs Máquina${bm.cpuDifficulty ? ` (${bm.cpuDifficulty})` : ''}`,
      stats: {
        gameType: summary.gameType || 'X01',
        startingScore: summary.startingScore || 501,
        date: day,
        time: resolvedTime || undefined,
        durationSeconds: summary.durationSeconds || bm.durationSeconds,
        durationMinutes: summary.durationMinutes || bm.durationMinutes,
        durationFormatted: summary.durationFormatted || bm.durationFormatted,
        avgMinutesPerLeg: summary.avgMinutesPerLeg || bm.avgMinutesPerLeg,
        startedAt: summary.startedAt || bm.startedAt,
        finishedAt: summary.finishedAt || bm.finishedAt,
        legsP1: summary.legsP1,
        legsP2: summary.legsP2,
        avgP1: Number(summary.avgP1 || 0).toFixed(2),
        avgP2: Number(summary.avgP2 || 0).toFixed(2),
        first9P1: Number(summary.first9P1 || summary.avgP1 || 0).toFixed(2),
        first9P2: Number(summary.first9P2 || summary.avgP2 || 0).toFixed(2),
        dartsP1: summary.dartsP1,
        dartsP2: summary.dartsP2,
        checkoutHitsP1: summary.checkoutHitsP1,
        checkoutAttemptsP1: summary.checkoutAttemptsP1,
        checkoutHitsP2: summary.checkoutHitsP2,
        checkoutAttemptsP2: summary.checkoutAttemptsP2,
        count100sP1: summary.count100sP1,
        count100sP2: summary.count100sP2,
        count140sP1: summary.count140sP1,
        count140sP2: summary.count140sP2,
        count180sP1: summary.count180sP1,
        count180sP2: summary.count180sP2,
        highFinishP1: summary.highFinishP1,
        highFinishP2: summary.highFinishP2,
        bestLegP1: summary.bestLegP1,
        bestLegP2: summary.bestLegP2,
        legsBreakdown: summary.legsBreakdown
      }
    });
  };

  useEffect(() => {
    // Reconciliar y desduplicar partidas locales pendientes al abrir el perfil
    const reconciled = reconcileSavedMatchesWithProfile();
    if (reconciled) {
      setProfile(reconciled);
    }
    setSavedOfficialMatches(getSavedMatches());
    setBotMatches(getBotMatches());
    setBotStats(getBotStats());

    // Si el visitante ingresó por un enlace regional /a/[slug] y aún no completó su registro, pre-cargar país/ciudad
    const currSnap = getCurrentPlayerProfile(MOCK_CURRENT_USER);
    const referral = getReferralAssociationContext();
    if (referral && (!currSnap.isProfileComplete || !currSnap.email)) {
      setNationality(referral.country);
      setCountryCode(referral.countryCode);
      setProvince(referral.regionOrProvince);
      setCity(referral.city);
    }

    // Consultar servidor por si hay estadísticas o historial registrado desde otro dispositivo
    fetch('/api/jugadores')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.success || !Array.isArray(data.players)) return;
        const curr = getCurrentPlayerProfile(MOCK_CURRENT_USER);
        const cloudMatch = data.players.find(
          (p: any) =>
            (p.id && curr.id && p.id === curr.id) ||
            (p.nickname && curr.nickname && p.nickname.toLowerCase() === curr.nickname.toLowerCase()) ||
            (p.fullName && curr.fullName && p.fullName.toLowerCase() === curr.fullName.toLowerCase())
        );
        if (cloudMatch) {
          const combinedHistory = [
            ...(Array.isArray(curr.recentHistory) ? curr.recentHistory : []),
            ...(Array.isArray(cloudMatch.recentHistory) ? cloudMatch.recentHistory : [])
          ];
          const sanitizedCloudMedia = sanitizePlayerMedia(cloudMatch);
          const sanitizedLocalMedia = sanitizePlayerMedia(curr);
          const resolvedPhoto = sanitizedCloudMedia.photoUrl || sanitizedLocalMedia.photoUrl;
          const resolvedAvatar = sanitizedCloudMedia.avatarUrl || sanitizedLocalMedia.avatarUrl || '';
          const mergedRaw = {
            ...curr,
            photoUrl: resolvedPhoto,
            avatarUrl: resolvedAvatar,
            logoUrl: sanitizedCloudMedia.logoUrl || sanitizedLocalMedia.logoUrl,
            stats: (cloudMatch.stats?.matchesPlayed || 0) >= (curr.stats?.matchesPlayed || 0) ? cloudMatch.stats : curr.stats,
            scopedStats: {
              ...(cloudMatch.scopedStats || {}),
              ...(curr.scopedStats || {}),
              byCompetitionId: {
                ...(cloudMatch.scopedStats?.byCompetitionId || {}),
                ...(curr.scopedStats?.byCompetitionId || {})
              }
            },
            recentHistory: combinedHistory
          };
          const { profile: cleanMerged } = sanitizeAndDeduplicateProfileMatches(mergedRaw, getSavedMatches());
          setProfile(cleanMerged);
          setCustomPhoto(resolveProfileCustomPhoto(cleanMerged));
        }
      })
      .catch(() => {});

    const handleBotUpdate = (e: any) => {
      setBotStats(e.detail || getBotStats());
      setBotMatches(getBotMatches());
    };
    const handleMatchesUpdate = () => {
      const rec = reconcileSavedMatchesWithProfile();
      if (rec) setProfile(rec);
      setSavedOfficialMatches(getSavedMatches());
    };
    window.addEventListener('lpld_bot_stats_updated', handleBotUpdate);
    window.addEventListener('lpld_matches_updated', handleMatchesUpdate);
    window.addEventListener('lpld_player_stats_updated', handleMatchesUpdate);
    return () => {
      window.removeEventListener('lpld_bot_stats_updated', handleBotUpdate);
      window.removeEventListener('lpld_matches_updated', handleMatchesUpdate);
      window.removeEventListener('lpld_player_stats_updated', handleMatchesUpdate);
    };
  }, []);

  // Derivar métricas por ámbito (Partidas Individuales, Torneos/Ligas Locales y Liga Nacional Federada)
  const scopedBreakdown = React.useMemo(() => {
    const empty = createEmptyPlayerStats(0);
    const sc = profile.scopedStats || {};
    const byComp = sc.byCompetitionId || {};

    // Combinar también con partidas locales por si alguna partida previa no tenía scopedStats
    let indivStats: PlayerStats = sc.individual ? { ...sc.individual } : { ...empty };
    let localLeagueStats: PlayerStats = sc.localLeague ? { ...sc.localLeague } : { ...empty };
    let standaloneStats: PlayerStats = sc.standaloneTournament ? { ...sc.standaloneTournament } : { ...empty };
    let nationalStats: PlayerStats = sc.nationalLeague ? { ...sc.nationalLeague } : { ...empty };

    // Combinar Torneos + Ligas Locales en un acumulado local general
    const combineTwoStats = (a: PlayerStats, b: PlayerStats): PlayerStats => {
      const totalM = (a.matchesPlayed || 0) + (b.matchesPlayed || 0);
      if (totalM === 0) return { ...empty };
      const totalAtt = (a.checkoutAttempts || 0) + (b.checkoutAttempts || 0);
      const totalHits = (a.checkoutHits || 0) + (b.checkoutHits || 0);
      const bestA = a.bestLegDarts || 0;
      const bestB = b.bestLegDarts || 0;
      return {
        overallAvg: Number((((a.overallAvg * a.matchesPlayed) + (b.overallAvg * b.matchesPlayed)) / totalM).toFixed(2)),
        first9Avg: Number((((a.first9Avg * a.matchesPlayed) + (b.first9Avg * b.matchesPlayed)) / totalM).toFixed(2)),
        matchesPlayed: totalM,
        matchesWon: (a.matchesWon || 0) + (b.matchesWon || 0),
        legsPlayed: (a.legsPlayed || 0) + (b.legsPlayed || 0),
        legsWon: (a.legsWon || 0) + (b.legsWon || 0),
        highestCheckout: Math.max(a.highestCheckout || 0, b.highestCheckout || 0),
        checkoutAttempts: totalAtt,
        checkoutHits: totalHits,
        checkoutPercentage: totalAtt > 0 ? Number(((totalHits / totalAtt) * 100).toFixed(1)) : 0,
        count180s: (a.count180s || 0) + (b.count180s || 0),
        count140Plus: (a.count140Plus || 0) + (b.count140Plus || 0),
        count100Plus: (a.count100Plus || 0) + (b.count100Plus || 0),
        count60Plus: (a.count60Plus || 0) + (b.count60Plus || 0),
        bestLegDarts: bestA > 0 && bestB > 0 ? Math.min(bestA, bestB) : (bestA || bestB || 0)
      };
    };

    const allLocalCombined = combineTwoStats(localLeagueStats, standaloneStats);

    // Lista de Ligas y Torneos Locales con métrica individual propia
    const localCompetitionsList = Object.values(byComp).filter(
      (c) => c.scope === 'LOCAL_LEAGUE' || c.scope === 'STANDALONE_TOURNAMENT'
    );

    const activeLocalStats =
      selectedLocalCompetitionId !== 'ALL_LOCAL' && byComp[selectedLocalCompetitionId]
        ? byComp[selectedLocalCompetitionId].stats
        : allLocalCombined;

    const historyAll: PlayerHistoryDateItem[] = Array.isArray(profile.recentHistory) ? profile.recentHistory : [];
    const indivHistory = historyAll.filter((h) => h.eventType === 'INDIVIDUAL');
    const localHistory = historyAll.filter((h) => {
      const isLoc = h.eventType === 'LOCAL_LEAGUE' || h.eventType === 'STANDALONE_TOURNAMENT' || h.eventType === 'TOURNAMENT' || h.eventType === 'LEAGUE';
      if (!isLoc) return false;
      if (selectedLocalCompetitionId !== 'ALL_LOCAL') {
        const compRec = byComp[selectedLocalCompetitionId];
        return h.targetId === selectedLocalCompetitionId || (compRec && h.eventName === compRec.name);
      }
      return true;
    });
    const nationalHistory = historyAll.filter((h) => h.eventType === 'NATIONAL_LEAGUE');

    return {
      individual: indivStats,
      localCombined: allLocalCombined,
      activeLocalStats,
      localCompetitionsList,
      national: nationalStats,
      nationalPointsOnline: sc.nationalPointsOnline || 0,
      nationalPointsPresencial: sc.nationalPointsPresencial || 0,
      nationalTotalPoints: sc.nationalTotalPoints || 0,
      indivHistory,
      localHistory,
      nationalHistory
    };
  }, [profile, savedOfficialMatches, selectedLocalCompetitionId]);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [photoCutoutStatus, setPhotoCutoutStatus] = useState<string | null>(null);
  const [customPhoto, setCustomPhoto] = useState<string | null>(() => {
    return resolveProfileCustomPhoto(profile);
  });

  const applyProcessedPortrait = async (rawSrc: string, removeBg: boolean) => {
    setUploadingPhoto(true);
    setPhotoCutoutStatus(removeBg ? 'Recortando silueta y optimizando retrato...' : 'Optimizando retrato...');
    try {
      const { dataUrl, backgroundRemoved } = await processPlayerPortrait(rawSrc, {
        removeBackground: removeBg,
        width: 240,
        height: 312,
      });
      setCustomPhoto(dataUrl);
      const updatedProfile = { ...profile, photoUrl: dataUrl, avatarUrl: dataUrl };
      setProfile(updatedProfile);
      saveCurrentPlayerProfile(updatedProfile);
      setPhotoCutoutStatus(
        backgroundRemoved
          ? 'Silueta recortada y montada sobre fondo oficial Darderos MDQ.'
          : 'Foto guardada y sincronizada en tu carta oficial.'
      );
    } catch (err) {
      console.warn('[RegisterAndProfile] Error procesando foto:', err);
      setPhotoCutoutStatus('No se pudo procesar la imagen seleccionada.');
    } finally {
      setUploadingPhoto(false);
      setTimeout(() => setPhotoCutoutStatus(null), 4500);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result as string;
      if (src) {
        applyProcessedPortrait(src, autoRemoveBg);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCutoutExistingPhoto = () => {
    const src = customPhoto || profile.photoUrl || profile.avatarUrl;
    if (!src || src.includes('/logos/logo-mdq')) return;
    applyProcessedPortrait(src, true);
  };

  const handleRemovePhoto = () => {
    setCustomPhoto(null);
    const updatedProfile = { ...profile, photoUrl: undefined, avatarUrl: '' };
    setProfile(updatedProfile);
    saveCurrentPlayerProfile({ ...updatedProfile, clearPhoto: true });
  };

  const hasOfficialMatchesPlayed = (profile.stats?.matchesPlayed || 0) > 0 && (profile.stats?.overallAvg || 0) > 0;
  const effectiveOfficialAvg = hasOfficialMatchesPlayed ? profile.stats.overallAvg : estimatedAvg;
  const calculatedCategory = calculateCategory(effectiveOfficialAvg);
  const categoryInfo = CATEGORY_DETAILS[hasOfficialMatchesPlayed ? calculatedCategory : (selectedCategory || calculatedCategory)];

  // Cambio directo e interactivo de categoría al hacer click (solo antes de la 1ª partida oficial)
  const handleQuickCategoryChange = (newCat: PlayerCategory) => {
    if (hasOfficialMatchesPlayed) {
      setCategoryFeedback('Tu categoría oficial ahora se calcula automáticamente según tu AVG 501 en partidas reales.');
      setTimeout(() => setCategoryFeedback(null), 3500);
      return;
    }
    setSelectedCategory(newCat);
    
    // Si el usuario cambia la categoría antes de debutar, ajustar estimatedAvg de forma armónica
    let newAvg = estimatedAvg;
    if (newCat === 'PRINCIPIANTE' && newAvg >= 40) newAvg = 38.0;
    if (newCat === 'INTERMEDIA' && (newAvg < 40 || newAvg >= 55)) newAvg = 48.0;
    if (newCat === 'AVANZADA' && (newAvg < 55 || newAvg >= 70)) newAvg = 62.0;
    if (newCat === 'ELITE' && newAvg < 70) newAvg = 75.0;
    setEstimatedAvg(newAvg);

    const updated: PlayerProfile = {
      ...profile,
      category: newCat,
      estimatedAvg: newAvg,
      stats: {
        ...(profile.stats || {}),
        overallAvg: newAvg,
        first9Avg: newAvg
      }
    };

    setProfile(updated);
    saveCurrentPlayerProfile(updated);
    setCategoryFeedback(`¡Categoría cambiada a ${CATEGORY_DETAILS[newCat].label} con éxito!`);
    setTimeout(() => setCategoryFeedback(null), 3500);
  };

  const handleLogoutProfile = () => {
    if (confirm(`¿Deseas cerrar la sesión de ${profile.nickname || profile.fullName}?`)) {
      clearCurrentPlayerSession();
      setIsLoginModalOpen(true);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const isAdmin = isUserAdmin(email);
    const finalAge = calculateAgeFromBirthDate(birthDate);
    const referral = getReferralAssociationContext();
    const resolvedPrimaryAssoc =
      profile.primaryAssociationId ||
      (!profile.isProfileComplete && referral ? referral.slug : undefined);
    const targetIdentity = { email, nickname, fullName };
    const isTargetIceman = isIcemanIdentity(targetIdentity);
    const identityChangedFromCurrent =
      Boolean(profile.email && email && profile.email.trim().toLowerCase() !== email.trim().toLowerCase()) ||
      (!isTargetIceman && profile.id === 'user-iceman-admin');
    const safeMedia = sanitizePlayerMedia({
      ...targetIdentity,
      avatarUrl: identityChangedFromCurrent ? undefined : profile.avatarUrl,
      photoUrl: identityChangedFromCurrent ? undefined : (customPhoto ?? profile.photoUrl),
      logoUrl: identityChangedFromCurrent ? undefined : profile.logoUrl,
    });
    const safeId =
      !isTargetIceman && profile.id === 'user-iceman-admin'
        ? `player-${Date.now()}`
        : profile.id;

    const updated: PlayerProfile = {
      ...profile,
      id: safeId,
      fullName,
      nickname,
      email,
      phone,
      birthDate: birthDate || undefined,
      age: finalAge || profile.age || undefined,
      nationality,
      countryCode,
      province,
      city,
      avatarUrl: safeMedia.avatarUrl || '',
      photoUrl: safeMedia.photoUrl,
      logoUrl: safeMedia.logoUrl,
      ...(resolvedPrimaryAssoc
        ? {
            primaryAssociationId: resolvedPrimaryAssoc,
            club: profile.club || referral?.name,
          }
        : {}),
      estimatedAvg: hasOfficialMatchesPlayed ? profile.estimatedAvg : estimatedAvg,
      category: hasOfficialMatchesPlayed ? calculateCategory(profile.stats.overallAvg) : (selectedCategory || calculatedCategory),
      bio,
      preferredDartWeight: preferredWeight,
      dartBrand: dartBrand.trim(),
      isProfileComplete: true,
      role: isTargetIceman
        ? 'SUPERADMIN'
        : isAdmin
        ? 'ADMIN'
        : profile.role === 'SUPERADMIN'
        ? 'PLAYER'
        : (profile.role || 'PLAYER')
    };
    setProfile(updated);
    setCustomPhoto(resolveProfileCustomPhoto(updated));
    saveCurrentPlayerProfile(updated);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      setActiveTab('PROFILE');
    }, 1200);
  };

  const handleSwitchToIceman = () => {
    setProfile(USER_ICEMAN);
    setCustomPhoto(USER_ICEMAN.photoUrl || null);
    setFullName(USER_ICEMAN.fullName);
    setNickname(USER_ICEMAN.nickname);
    setEmail(USER_ICEMAN.email);
    setPhone(USER_ICEMAN.phone || '');
    setBirthDate(USER_ICEMAN.birthDate || '1982-05-15');
    setNationality(USER_ICEMAN.nationality || 'Argentina');
    setCountryCode(USER_ICEMAN.countryCode || 'AR');
    setProvince(USER_ICEMAN.province);
    setCity(USER_ICEMAN.city);
    setEstimatedAvg(USER_ICEMAN.estimatedAvg);
    setBio(USER_ICEMAN.bio || '');
    saveCurrentPlayerProfile(USER_ICEMAN);
    alert('¡Sesión iniciada con éxito como ICEMAN (Superadministrador Full)!');
  };

  const currentCategoryInfo = CATEGORY_DETAILS[profile.category];
  const flag = getCountryFlag(profile.countryCode || profile.nationality);
  const isProfileAdmin = isUserAdmin(profile);

  const sanitizedCardMedia = sanitizePlayerMedia({
    id: profile.id,
    email: profile.email,
    nickname: profile.nickname,
    fullName: profile.fullName,
    avatarUrl: profile.avatarUrl,
    photoUrl: customPhoto ?? profile.photoUrl,
    logoUrl: profile.logoUrl,
  });
  const userPhotoSrc = sanitizedCardMedia.photoUrl;

  const currentUserCardData: UltimateDartsCardData = {
    id: profile.id,
    name: profile.fullName || profile.nickname,
    nickname: profile.nickname,
    avatarUrl: sanitizedCardMedia.avatarUrl,
    photoUrl: sanitizedCardMedia.photoUrl,
    logoUrl: sanitizedCardMedia.logoUrl,
    nationality: profile.nationality || 'Argentina',
    countryCode: profile.countryCode || 'AR',
    province: profile.province,
    city: profile.city,
    club: (profile as any).club || 'Darderos Mar del Plata',
    avg: profile.stats.overallAvg || profile.estimatedAvg || 48.0,
    category: profile.category,
    matchesWon: profile.stats.matchesWon || 0,
    matchesTotal: profile.stats.matchesPlayed || 0,
    count180s: profile.stats.count180s || 0,
    highestCheckout: profile.stats.highestCheckout || 0,
    isVerified: profile.isVerified,
    nationalRank: 1,
    nationalPoints: 0,
    mdqLeagueRank: 1,
    mdqLeaguePoints: 0,
    dartBrand: 'TARGET 90%',
    dartWeight: profile.preferredDartWeight || 24,
    bestLeg: profile.stats.bestLegDarts || 0,
    birthDate: profile.birthDate || birthDate || undefined,
    age: profile.age || calculatedAge || undefined
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Selector de Pestañas en Gris Oscuro */}
      <div className="flex flex-wrap items-center justify-between bg-[#1c1f2b] border border-[#313647] p-2 rounded-2xl gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('PROFILE')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all ${
              activeTab === 'PROFILE'
                ? 'bg-[#00b853] text-[#0d0e12] shadow-md shadow-[#00b853]/20'
                : 'text-[#b8ad98] hover:text-white hover:bg-[#242836]'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Perfil & Estadísticas</span>
          </button>
          <button
            onClick={() => setActiveTab('REGISTER_EDIT')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all ${
              activeTab === 'REGISTER_EDIT'
                ? 'bg-[#00b853] text-[#0d0e12] shadow-md shadow-[#00b853]/20'
                : 'text-[#b8ad98] hover:text-white hover:bg-[#242836]'
            }`}
          >
            <Edit3 className="w-4 h-4" />
            <span>Ficha / Modificar Datos</span>
          </button>
          <button
            onClick={() => setActiveTab('HARDWARE')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all ${
              activeTab === 'HARDWARE'
                ? 'bg-[#00b853] text-[#0d0e12] shadow-md shadow-[#00b853]/20'
                : 'text-[#b8ad98] hover:text-white hover:bg-[#242836]'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Cámara & Audio Online</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsInviteModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-500/15 hover:bg-emerald-500/25 text-[#00e676] border border-emerald-500/40 transition-all shadow"
            title="Invitar a otros jugadores a registrarse por WhatsApp"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Invitar por WhatsApp</span>
            <span className="sm:hidden">Invitar</span>
          </button>

          <button
            type="button"
            onClick={handleLogoutProfile}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#14161f] hover:bg-[#242836] text-slate-300 hover:text-red-400 border border-[#313647] hover:border-red-900/40 transition-colors"
            title="Cerrar sesión o cambiar de jugador"
          >
            <LogOut className="w-3.5 h-3.5 text-red-400" />
            <span className="hidden sm:inline">Cambiar Jugador / Salir</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-[#00b853] px-3 font-bold bg-[#14161f] border border-[#313647] rounded-xl py-1.5">
            <span className="text-base select-none">{flag}</span>
            <ShieldCheck className="w-4 h-4" />
            <span>
              {profile.countryCode === 'AR' || !profile.countryCode
                ? 'Jugador Federado Argentino'
                : `Jugador Internacional (${profile.nationality})`}
            </span>
          </div>
        </div>
      </div>

      {/* ESTADO DE MEMBRESÍA OFICIAL / FUNDADORES / PRUEBA 14D */}
      <ProfileMembershipStatusBanner />

      {/* ALERTA DE ESTADO FEDERATIVO: SUSPENSIÓN O BAJA */}
      {profile.status === 'SUSPENDED' && (
        <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/50 text-amber-200 text-xs flex items-center gap-3 shadow-lg">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
          <div>
            <strong className="block text-amber-300 font-black">Cuenta Temporalmente Suspendida</strong>
            <span>Tu perfil deportivo se encuentra suspendido por la administración. Todas tus estadísticas, promedios y partidas históricas están 100% resguardadas.</span>
          </div>
        </div>
      )}

      {profile.status === 'INACTIVE' && (
        <div className="p-4 rounded-2xl bg-red-950/40 border border-red-500/50 text-red-200 text-xs flex items-center gap-3 shadow-lg">
          <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0" />
          <div>
            <strong className="block text-red-300 font-black">Cuenta Dada de Baja</strong>
            <span>Tu cuenta ha sido dada de baja del padrón federado activo. Tus métricas históricas se mantienen resguardadas sin modificaciones. Para reactivarte, comunícate con la comisión directiva.</span>
          </div>
        </div>
      )}

      {activeTab === 'HARDWARE' ? (
        <OnlineHardwareSettingsPanel />
      ) : activeTab === 'PROFILE' ? (
        /* VISTA DE PERFIL & ESTADÍSTICAS */
        <div className="space-y-6">
          {/* Header Tarjeta del Jugador en Gris Oscuro con halo Verde Diana */}
          <div className="relative overflow-hidden rounded-3xl bg-[#1c1f2b] border border-[#313647] p-6 sm:p-8 shadow-2xl">
            <div className="absolute top-0 right-0 w-96 h-96 bg-[#00b853]/10 rounded-full blur-3xl pointer-events-none"></div>

            <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                <div 
                  className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-2 border-[#00b853] shadow-xl bg-[#14161f] p-1 flex-shrink-0"
                  style={{ width: 112, height: 112, maxWidth: 112, maxHeight: 112, position: 'relative', overflow: 'hidden' }}
                >
                  {userPhotoSrc ? (
                    <Image
                      src={userPhotoSrc}
                      alt={profile.nickname}
                      width={112}
                      height={112}
                      className="object-contain p-2 w-full h-full"
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <div className="w-full h-full rounded-xl bg-gradient-to-br from-[#00b853]/25 via-[#14161f] to-black flex items-center justify-center font-black text-3xl text-[#00e676] select-none">
                      {profile.nickname ? profile.nickname.slice(0, 2).toUpperCase() : 'PL'}
                    </div>
                  )}
                  <span className="absolute bottom-1 right-1 text-xl select-none" title={profile.nationality || 'Argentina'}>
                    {flag}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-3xl select-none" title={profile.nationality || 'Argentina'}>
                      {flag}
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                      {profile.nickname}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById('esquema-categorias');
                        if (el) {
                          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                      }}
                      className="text-xs font-black px-2.5 py-0.5 rounded-lg border bg-[#00b853]/20 hover:bg-[#00b853]/30 text-[#00b853] border-[#00b853]/50 transition-all flex items-center gap-1 cursor-pointer active:scale-95"
                      title="Haz click para cambiar tu categoría oficial"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>{currentCategoryInfo.label}</span>
                      <span className="text-[10px] text-slate-400 font-normal">✎</span>
                    </button>
                    {isProfileAdmin && (
                      <span className="text-xs font-black px-2.5 py-0.5 rounded-lg bg-[#ef4444] text-white flex items-center gap-1 shadow-md shadow-[#ef4444]/30">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        ADMINISTRADOR FULL
                      </span>
                    )}
                    {profile.isVerified && (
                      <span className="text-[#00b853] flex items-center gap-1 text-xs font-black bg-[#00b853]/15 px-2 py-0.5 rounded-md border border-[#00b853]/30">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verificado
                      </span>
                    )}
                  </div>

                  <p className="text-[#efe7d8] font-medium text-sm flex flex-wrap items-center gap-2">
                    <span>{profile.fullName}</span>
                    <span className="text-[#313647]">•</span>
                    <span className="flex items-center gap-1.5 text-white font-bold text-xs bg-[#14161f] px-2.5 py-0.5 rounded-lg border border-[#313647]">
                      <span className="text-sm select-none">{flag}</span>
                      <span>{profile.nationality || 'Argentina'}</span>
                    </span>
                    <span className="text-[#313647]">•</span>
                    <span className="flex items-center gap-1 text-[#b8ad98] text-xs">
                      <MapPin className="w-3.5 h-3.5 text-[#00b853]" />
                      {profile.city}{profile.province ? `, ${profile.province}` : ''}
                    </span>
                    {(profile.age || calculatedAge) && (
                      <>
                        <span className="text-[#313647]">•</span>
                        <span className="flex items-center gap-1 text-[#00b853] text-xs font-bold bg-[#00b853]/10 border border-[#00b853]/20 px-2 py-0.5 rounded-lg">
                          🎂 {profile.age || calculatedAge} años
                        </span>
                      </>
                    )}
                  </p>

                  <p className="text-xs text-[#b8ad98] max-w-xl leading-relaxed pt-1">
                    {profile.bio}
                  </p>
                </div>
              </div>

              {/* Tarjeta AVG Resumida */}
              <div className="flex flex-row md:flex-col items-center justify-center bg-[#14161f] border border-[#313647] rounded-2xl p-4 sm:px-6 w-full md:w-auto text-center gap-3">
                <div>
                  <span className="text-[11px] font-black text-[#b8ad98] uppercase tracking-wider block">
                    Promedio Global 501
                  </span>
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-4xl font-black text-[#00b853] font-mono tracking-tight">
                      {profile.stats.overallAvg.toFixed(1)}
                    </span>
                    <span className="text-xs text-[#b8ad98] font-bold">AVG</span>
                  </div>
                </div>

                <div className="w-full pt-2 border-t border-[#313647] flex items-center justify-between text-xs text-[#b8ad98] gap-4">
                  <span>First 9: <strong className="text-[#efe7d8]">{profile.stats.first9Avg.toFixed(1)}</strong></span>
                  <span>Dardos: <strong className="text-white">{profile.preferredDartWeight}g</strong></span>
                </div>
              </div>
            </div>
          </div>

          {/* Carta Coleccionable Oficial Ultimate Darts del Jugador */}
          <div className="bg-[#1c1f2b] border border-[#313647] rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="space-y-4 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-400 text-xs font-black uppercase tracking-wider">
                <Trophy className="w-3.5 h-3.5" />
                <span>Colección Oficial Ultimate Darts 2026</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Tu Carta Coleccionable Oficial
              </h3>
              <p className="text-sm text-[#b8ad98] leading-relaxed">
                Esta es tu tarjeta oficial de competición en el circuito federado. Cuenta con silueta de escudo coleccionable, bandera nacional, registro de 180s y tus atributos deportivos sincronizados en tiempo real.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <span className="px-3 py-1 rounded-xl bg-[#14161f] border border-[#313647] text-xs font-bold text-[#efe7d8] flex items-center gap-1.5">
                  <span className="text-base select-none">{flag}</span>
                  <span>{profile.nationality || 'Argentina'}</span>
                </span>
                <span className="px-3 py-1 rounded-xl bg-[#00b853]/15 border border-[#00b853]/30 text-xs font-bold text-[#00b853] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Darderos Mar del Plata Oficial</span>
                </span>
              </div>

              {/* UPLOADER DE FOTO OFICIAL CON FONDO TRANSPARENTE Y FORMATEO AUTOMÁTICO */}
              <div className="p-4 rounded-2xl bg-[#14161f] border border-amber-400/40 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-black text-white uppercase tracking-wider">
                    Foto Oficial para tu Carta Ultimate Darts
                  </span>
                </div>
                <p className="text-[11px] text-[#b8ad98] leading-relaxed">
                  Sube cualquier selfie o foto con camiseta: la aplicación recorta automáticamente el fondo para montarte sobre el estudio oficial de Darderos MDQ.
                </p>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={autoRemoveBg}
                    onChange={(e) => setAutoRemoveBg(e.target.checked)}
                    className="rounded border-slate-600 bg-[#0d0e12] accent-amber-400"
                  />
                  <span>Recortar el fondo de la foto automáticamente al subir</span>
                </label>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <label className="cursor-pointer px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0d0e12] font-black text-xs flex items-center gap-2 transition-all shadow-md shadow-amber-400/20 active:scale-95">
                    <Upload className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>{uploadingPhoto ? 'Recortando retrato...' : 'Subir Foto de Perfil'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoUpload}
                      disabled={uploadingPhoto}
                    />
                  </label>

                  {sanitizedCardMedia.photoUrl && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={handleCutoutExistingPhoto}
                      className="px-3 py-2 rounded-xl bg-[#0f1422] hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      Recortar fondo actual
                    </button>
                  )}

                  {sanitizedCardMedia.photoUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="px-3 py-2 rounded-xl bg-[#242836] hover:bg-red-500/20 text-slate-300 hover:text-red-400 border border-slate-700 text-xs font-bold transition-all flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar Foto</span>
                    </button>
                  )}
                </div>

                {photoCutoutStatus && (
                  <p className="text-[11px] text-[#00e676] pt-1">{photoCutoutStatus}</p>
                )}
              </div>
            </div>

            <div className="flex justify-center flex-shrink-0">
              <UltimateDartsCard player={currentUserCardData} showActions={false} />
            </div>
          </div>

          {/* Selector de Ámbitos de Estadísticas Separadas (Premisa Oficial: Individuales / Ligas y Torneos Locales / Liga Nacional Federada / Práctica vs Bot) */}
          <div className="bg-[#14161f] border border-[#313647] p-3 rounded-2xl shadow-md space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStatsViewMode('INDIVIDUAL')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                    statsViewMode === 'INDIVIDUAL'
                      ? 'bg-[#00e676] text-[#07090e] shadow-md shadow-[#00e676]/25'
                      : 'text-slate-400 hover:text-white hover:bg-[#1c1f2b]'
                  }`}
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>🎯 Partidas Individuales</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    statsViewMode === 'INDIVIDUAL' ? 'bg-black/20 text-black' : 'bg-slate-800 text-slate-300'
                  }`}>
                    {scopedBreakdown.individual.matchesPlayed}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStatsViewMode('LOCAL_COMPETITIONS')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                    statsViewMode === 'LOCAL_COMPETITIONS'
                      ? 'bg-amber-400 text-[#07090e] shadow-md shadow-amber-400/25'
                      : 'text-slate-400 hover:text-white hover:bg-[#1c1f2b]'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>🏆 Torneos y Ligas Locales</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    statsViewMode === 'LOCAL_COMPETITIONS' ? 'bg-black/20 text-black' : 'bg-slate-800 text-slate-300'
                  }`}>
                    {scopedBreakdown.localCombined.matchesPlayed}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStatsViewMode('NATIONAL_LEAGUE')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                    statsViewMode === 'NATIONAL_LEAGUE'
                      ? 'bg-sky-500 text-[#07090e] shadow-md shadow-sky-500/25'
                      : 'text-slate-400 hover:text-white hover:bg-[#1c1f2b]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>🇦🇷 Liga Nacional Federada</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    statsViewMode === 'NATIONAL_LEAGUE' ? 'bg-black/20 text-black' : 'bg-slate-800 text-slate-300'
                  }`}>
                    {scopedBreakdown.national.matchesPlayed}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStatsViewMode('BOT')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                    statsViewMode === 'BOT'
                      ? 'bg-[#1d68ed] text-white shadow-md shadow-[#1d68ed]/30 ring-2 ring-[#1d68ed]/50'
                      : 'text-slate-400 hover:text-white hover:bg-[#1c1f2b]'
                  }`}
                >
                  <Bot className="w-4 h-4 text-sky-400" />
                  <span>🤖 Modo Práctica (vs Máquina)</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-sky-500/20 text-sky-300 font-mono">
                    {botStats.matchesPlayed}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTrainingSessionCount(loadTrainingState().sessions.length);
                    setStatsViewMode('TRAINING');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                    statsViewMode === 'TRAINING'
                      ? 'bg-[#00e676] text-[#07090e] shadow-md shadow-[#00e676]/25'
                      : 'text-slate-400 hover:text-white hover:bg-[#1c1f2b]'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Entrenamiento Diario</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    statsViewMode === 'TRAINING' ? 'bg-black/20 text-black' : 'bg-slate-800 text-slate-300'
                  }`}>
                    {trainingSessionCount}
                  </span>
                </button>
              </div>

              <span className="text-[11px] font-bold text-slate-400 px-1">
                {statsViewMode === 'INDIVIDUAL' && 'Métricas exclusivas de partidas 1 vs 1 en Anotador'}
                {statsViewMode === 'LOCAL_COMPETITIONS' && 'Cada Liga o Torneo Local mantiene su propia métrica independiente'}
                {statsViewMode === 'NATIONAL_LEAGUE' && 'Circuito Federado: Online Nacional (1x) + Presenciales Oficiales (Doble Puntaje x2)'}
                {statsViewMode === 'BOT' && 'Métricas aisladas de entrenamiento individual vs CPU'}
                {statsViewMode === 'TRAINING' && "5° Ámbito aislado: Bob's 27, Checkout 121 y Vuelta al Reloj"}
              </span>
            </div>

            {/* Sub-selector de Liga o Torneo Local específico cuando está activo el ámbito LOCAL_COMPETITIONS */}
            {statsViewMode === 'LOCAL_COMPETITIONS' && (
              <div className="pt-2 border-t border-[#313647]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="text-amber-300 font-bold flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  <span>Seleccionar Liga o Torneo Local para ver su métrica propia:</span>
                </div>
                <select
                  value={selectedLocalCompetitionId}
                  onChange={(e) => setSelectedLocalCompetitionId(e.target.value)}
                  className="bg-[#0d1017] border border-amber-500/40 rounded-xl px-3 py-1.5 text-white font-bold text-xs focus:outline-none focus:border-amber-400"
                >
                  <option value="ALL_LOCAL">📊 Acumulado de Todas mis Ligas y Torneos Locales ({scopedBreakdown.localCombined.matchesPlayed} PJ)</option>
                  {scopedBreakdown.localCompetitionsList.map((comp) => (
                    <option key={comp.id} value={comp.id}>
                      🏆 {comp.name} ({comp.stats.matchesPlayed} PJ • {comp.stats.overallAvg.toFixed(1)} AVG)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Banner informativo de Liga Nacional Federada (Online 1x + Presenciales Doble Puntaje x2) */}
            {statsViewMode === 'NATIONAL_LEAGUE' && (
              <div className="pt-2 border-t border-[#313647]/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-sky-300">
                  <ShieldCheck className="w-4 h-4 text-sky-400 flex-shrink-0" />
                  <span>
                    <strong>Registro Oficial Federado:</strong> Computa fechas de Liga Online Nacional (<strong className="text-white">1x</strong>) y Torneos Presenciales Oficiales (<strong className="text-amber-400">Puntaje Doble x2</strong>).
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold">
                    Online (1x): {scopedBreakdown.nationalPointsOnline} pts
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-black">
                    Presencial (x2): {scopedBreakdown.nationalPointsPresencial} pts
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#00e676]/15 border border-[#00e676]/40 text-[#00e676] font-black">
                    Total Nacional: {scopedBreakdown.nationalTotalPoints} pts
                  </span>
                </div>
              </div>
            )}
          </div>

          {statsViewMode === 'TRAINING' ? (
            <TrainingProfileScopeCard />
          ) : statsViewMode === 'BOT' ? (
            <div className="space-y-4">
              {/* Banner Destacado Obligatorio */}
              <div className="p-4 rounded-2xl bg-[#1d68ed]/10 border-2 border-[#1d68ed]/40 text-sky-200 text-xs flex items-center gap-3.5 shadow-lg">
                <div className="p-2.5 rounded-xl bg-[#1d68ed]/20 text-sky-400 border border-[#1d68ed]/40 flex-shrink-0">
                  <Bot className="w-6 h-6" />
                </div>
                <div>
                  <strong className="block text-white font-black text-sm uppercase tracking-wide">
                    Estadísticas de Entrenamiento en Modo Práctica contra la "Máquina" (BOT)
                  </strong>
                  <p className="text-sky-200/80 text-[11px] mt-0.5 leading-relaxed">
                    Estas métricas reflejan tus partidas de práctica individual contra los 4 niveles de Inteligencia Artificial (Fácil, Medio, Avanzado y Pro). Están completamente aisladas de tu perfil competitivo para no alterar tu AVG Oficial ni tu posición en el Ranking Federado.
                  </p>
                </div>
              </div>

              {/* Tarjetas de Métricas vs BOT */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-[#1c1f2b] border border-[#313647] rounded-2xl p-4 shadow-md">
                  <div className="flex items-center justify-between text-[#b8ad98] mb-2">
                    <span className="text-xs font-black uppercase">Partidas vs Bot</span>
                    <Bot className="w-4 h-4 text-[#1d68ed]" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-white">{botStats.matchesWon}</span>
                    <span className="text-xs text-[#b8ad98]">
                      / {botStats.matchesPlayed} PJ ({botStats.matchesPlayed > 0 ? ((botStats.matchesWon / botStats.matchesPlayed) * 100).toFixed(0) : 0}% Win)
                    </span>
                  </div>
                  <div className="w-full bg-[#14161f] h-2 rounded-full mt-2 overflow-hidden border border-[#313647]">
                    <div
                      className="bg-[#1d68ed] h-full rounded-full"
                      style={{ width: `${botStats.matchesPlayed > 0 ? (botStats.matchesWon / botStats.matchesPlayed) * 100 : 0}%` }}
                    />
                  </div>
                </div>

                <div className="bg-[#1c1f2b] border border-[#313647] rounded-2xl p-4 shadow-md">
                  <div className="flex items-center justify-between text-[#b8ad98] mb-2">
                    <span className="text-xs font-black uppercase">AVG vs Bot</span>
                    <TrendingUp className="w-4 h-4 text-[#00e676]" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-[#00e676] font-mono">{botStats.overallAvg.toFixed(1)}</span>
                    <span className="text-xs text-[#b8ad98]">AVG (F9: {botStats.first9Avg.toFixed(1)})</span>
                  </div>
                  <p className="text-[10px] text-[#b8ad98]/70 mt-1">First 9 Darts en práctica</p>
                </div>

                <div className="bg-[#1c1f2b] border border-[#313647] rounded-2xl p-4 shadow-md">
                  <div className="flex items-center justify-between text-[#b8ad98] mb-2">
                    <span className="text-xs font-black uppercase">Mayor Cierre</span>
                    <Zap className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-amber-400 font-mono">{botStats.highestCheckout}</span>
                    <span className="text-xs text-[#b8ad98]">Puntos</span>
                  </div>
                  <p className="text-[10px] text-[#b8ad98]/70 mt-1">Mejor Leg: {botStats.bestLegDarts > 0 ? `${botStats.bestLegDarts} dardos` : '-'}</p>
                </div>

                <div className="bg-[#1c1f2b] border border-[#313647] rounded-2xl p-4 shadow-md">
                  <div className="flex items-center justify-between text-[#b8ad98] mb-2">
                    <span className="text-xs font-black uppercase">180s en Práctica</span>
                    <Target className="w-4 h-4 text-[#ef4444]" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-[#ef4444] font-mono">{botStats.count180s}</span>
                    <span className="text-xs text-[#b8ad98]">x 180s • {botStats.count140Plus} x 140+</span>
                  </div>
                  <p className="text-[10px] text-[#b8ad98]/70 mt-1">{botStats.count100Plus} visitas de 100+</p>
                </div>
              </div>

              {/* Historial de Partidas vs BOT */}
              <div className="bg-[#1c1f2b] border border-[#313647] rounded-3xl p-5 shadow-lg">
                <h3 className="font-black text-sm text-white uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Bot className="w-4 h-4 text-sky-400" />
                  Historial de Partidas en Modo Práctica vs la Máquina
                </h3>
                {botMatches.length > 0 ? (
                  <div className="divide-y divide-[#313647]/50 max-h-72 overflow-y-auto">
                    {botMatches.map((bm) => {
                      const bmTime = bm.time || extractMatchTimeStr(bm);
                      const bmDate = (bm.date || '').split('T')[0];
                      return (
                        <button
                          key={bm.id}
                          type="button"
                          onClick={() => handleOpenBotMatchModal(bm)}
                          className="w-full text-left py-2.5 px-2 rounded-xl hover:bg-[#242836]/80 flex items-center justify-between text-xs transition-colors cursor-pointer group"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              bm.players[0]?.isWinner ? 'bg-[#00e676]/20 text-[#00e676] border border-[#00e676]/40' : 'bg-red-500/20 text-red-400 border border-red-500/40'
                            }`}>
                              {bm.players[0]?.isWinner ? 'VICTORIA' : 'DERROTA'} ({bm.players[0]?.legsWon ?? 0} - {bm.players[1]?.legsWon ?? 0})
                            </span>
                            <span className="font-bold text-white group-hover:text-sky-300 transition-colors">vs {bm.players[1]?.name || 'BOT'}</span>
                            {bm.cpuDifficulty && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#1d68ed]/15 text-sky-300 border border-[#1d68ed]/30 uppercase">
                                {bm.cpuDifficulty}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2.5 text-slate-400 font-mono">
                            <span>Tu AVG: <strong className="text-white">{bm.players[0]?.avg?.toFixed(1) || '0.0'}</strong></span>
                            <span>{bmDate}</span>
                            {bmTime && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#14161f] text-amber-300 border border-amber-500/30 text-[10px]">
                                <Clock className="w-2.5 h-2.5" />
                                {bmTime} hs
                              </span>
                            )}
                            <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400 transition-colors" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-6 rounded-2xl bg-[#14161f] border border-[#313647] text-center space-y-2">
                    <Bot className="w-8 h-8 text-sky-400 mx-auto opacity-70" />
                    <span className="text-xs font-bold text-[#efe7d8] block">Sin partidas vs Bot registradas aún</span>
                    <p className="text-[11px] text-[#b8ad98] max-w-xs mx-auto leading-relaxed">
                      Ve al Anotador Oficial, selecciona al Jugador 2 como BOT y practica en cualquiera de sus 4 niveles. Tus estadísticas de entrenamiento aparecerán aquí automáticamente.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (() => {
            const activeStats =
              statsViewMode === 'INDIVIDUAL'
                ? scopedBreakdown.individual
                : statsViewMode === 'LOCAL_COMPETITIONS'
                ? scopedBreakdown.activeLocalStats
                : scopedBreakdown.national;

            const activeHistory =
              statsViewMode === 'INDIVIDUAL'
                ? scopedBreakdown.indivHistory
                : statsViewMode === 'LOCAL_COMPETITIONS'
                ? scopedBreakdown.localHistory
                : scopedBreakdown.nationalHistory;

            const scopeTitle =
              statsViewMode === 'INDIVIDUAL'
                ? 'Partidas Individuales (Anotador 1 vs 1)'
                : statsViewMode === 'LOCAL_COMPETITIONS'
                ? (selectedLocalCompetitionId !== 'ALL_LOCAL' && profile.scopedStats?.byCompetitionId?.[selectedLocalCompetitionId]
                    ? profile.scopedStats.byCompetitionId[selectedLocalCompetitionId].name
                    : 'Torneos y Ligas Locales')
                : 'Liga Nacional Federada (Online 1x & Presencial x2)';

            return (
              <>
                {/* Tarjetas de Rendimiento del Ámbito Seleccionado */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
                  <div className="bg-[#1c1f2b] border border-[#313647] rounded-2xl p-4 shadow-md">
                    <div className="flex items-center justify-between text-[#b8ad98] mb-2">
                      <span className="text-xs font-black uppercase">Partidos</span>
                      <Trophy className="w-4 h-4 text-[#00b853]" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-white">
                        {activeStats.matchesWon}
                      </span>
                      <span className="text-xs text-[#b8ad98]">
                        / {activeStats.matchesPlayed} PJ ({activeStats.matchesPlayed > 0 ? ((activeStats.matchesWon / activeStats.matchesPlayed) * 100).toFixed(0) : 0}% Win)
                      </span>
                    </div>
                    <div className="w-full bg-[#14161f] h-2 rounded-full mt-2 overflow-hidden border border-[#313647]">
                      <div
                        className="bg-[#00b853] h-full rounded-full"
                        style={{ width: `${activeStats.matchesPlayed > 0 ? (activeStats.matchesWon / activeStats.matchesPlayed) * 100 : 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="bg-[#1c1f2b] border border-[#313647] rounded-2xl p-4 shadow-md">
                    <div className="flex items-center justify-between text-[#b8ad98] mb-2">
                      <span className="text-xs font-black uppercase">AVG 501 (3 Dardos)</span>
                      <TrendingUp className="w-4 h-4 text-[#00e676]" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-[#00e676] font-mono">
                        {activeStats.overallAvg.toFixed(1)}
                      </span>
                      <span className="text-xs text-[#b8ad98]">
                        AVG
                      </span>
                    </div>
                    <p className="text-[10px] text-[#b8ad98]/70 mt-1">
                      First 9: {activeStats.first9Avg.toFixed(1)} • Legs: {activeStats.legsWon}/{activeStats.legsPlayed}
                    </p>
                  </div>

                  <div className="bg-[#1c1f2b] border border-[#313647] rounded-2xl p-4 shadow-md">
                    <div className="flex items-center justify-between text-[#b8ad98] mb-2">
                      <span className="text-xs font-black uppercase">% Cierre Dobles</span>
                      <Crosshair className="w-4 h-4 text-[#e52521]" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-[#e52521] font-mono">
                        {activeStats.checkoutPercentage.toFixed(1)}%
                      </span>
                      <span className="text-xs text-[#b8ad98]">
                        ({activeStats.checkoutHits}/{activeStats.checkoutAttempts})
                      </span>
                    </div>
                    <div className="w-full bg-[#14161f] h-2 rounded-full mt-2 overflow-hidden border border-[#313647]">
                      <div
                        className="bg-[#e52521] h-full rounded-full"
                        style={{ width: `${Math.min(100, activeStats.checkoutPercentage)}%` }}
                      />
                    </div>
                  </div>

                  <div className="bg-[#1c1f2b] border border-[#313647] rounded-2xl p-4 shadow-md">
                    <div className="flex items-center justify-between text-[#b8ad98] mb-2">
                      <span className="text-xs font-black uppercase">Mayor Cierre</span>
                      <Zap className="w-4 h-4 text-[#1d68ed]" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-[#38bdf8] font-mono">
                        {activeStats.highestCheckout}
                      </span>
                      <span className="text-xs text-[#b8ad98]">Puntos</span>
                    </div>
                    <p className="text-[10px] text-[#b8ad98]/70 mt-1">
                      Mejor Leg: {activeStats.bestLegDarts > 0 ? `${activeStats.bestLegDarts} dardos` : '0 dardos'}
                    </p>
                  </div>

                  <div className="bg-[#1c1f2b] border border-[#313647] rounded-2xl p-4 shadow-md col-span-2 sm:col-span-1">
                    <div className="flex items-center justify-between text-[#b8ad98] mb-2">
                      <span className="text-xs font-black uppercase">Visitas Clave</span>
                      <Target className="w-4 h-4 text-[#00b853]" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-[#00b853]">
                        {activeStats.count180s}
                      </span>
                      <span className="text-xs text-[#b8ad98]">
                        x 180s • {activeStats.count140Plus} x 140+
                      </span>
                    </div>
                    <p className="text-[10px] text-[#b8ad98]/70 mt-1">{activeStats.count100Plus} visitas de 100+</p>
                  </div>
                </div>

                {/* Desglose por cada Liga o Torneo Local cuando el usuario está en Torneos y Ligas Locales */}
                {statsViewMode === 'LOCAL_COMPETITIONS' && scopedBreakdown.localCompetitionsList.length > 0 && (
                  <div className="bg-[#1c1f2b] border border-amber-500/30 rounded-2xl p-4 shadow-md space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Trophy className="w-4 h-4 text-amber-400" />
                        <span>Métricas Individuales por cada Liga o Torneo Local</span>
                      </span>
                      <span className="text-[10px] text-slate-400">Toca uno para filtrar sus estadísticas</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                      {scopedBreakdown.localCompetitionsList.map((comp) => {
                        const isSelected = selectedLocalCompetitionId === comp.id;
                        return (
                          <button
                            key={comp.id}
                            type="button"
                            onClick={() => setSelectedLocalCompetitionId(isSelected ? 'ALL_LOCAL' : comp.id)}
                            className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-amber-400/15 border-amber-400 shadow-md'
                                : 'bg-[#14161f] border-[#313647] hover:border-amber-400/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black text-white truncate">{comp.name}</span>
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 uppercase">
                                {comp.scope === 'LOCAL_LEAGUE' ? 'Liga Local' : 'Torneo'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-300 mt-1.5 font-mono">
                              <span>PJ: <strong>{comp.stats.matchesWon}/{comp.stats.matchesPlayed}</strong></span>
                              <span className="text-[#00e676] font-black">{comp.stats.overallAvg.toFixed(1)} AVG</span>
                              <span>Hi-CO: {comp.stats.highestCheckout}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            );
          })()}

          {/* Historial de Evolución por Ámbito y Esquema de Categorías */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#1c1f2b] border border-[#313647] rounded-3xl p-5 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="font-black text-sm text-white uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#00b853]" />
                  <span>
                    {statsViewMode === 'INDIVIDUAL' && 'Evolución de AVG • Partidas Individuales'}
                    {statsViewMode === 'LOCAL_COMPETITIONS' && 'Evolución de AVG • Torneos y Ligas Locales'}
                    {statsViewMode === 'NATIONAL_LEAGUE' && 'Evolución de AVG • Liga Nacional Federada'}
                    {statsViewMode === 'BOT' && 'Evolución de AVG • Modo Práctica'}
                  </span>
                </h3>
                <span className="text-[10px] font-bold text-[#00e676] bg-[#00e676]/10 border border-[#00e676]/30 px-2 py-0.5 rounded-lg">
                  Toca una partida para ver estadísticas y legs
                </span>
              </div>

              {(() => {
                const itemsToDisplay =
                  statsViewMode === 'INDIVIDUAL'
                    ? scopedBreakdown.indivHistory
                    : statsViewMode === 'LOCAL_COMPETITIONS'
                    ? scopedBreakdown.localHistory
                    : statsViewMode === 'NATIONAL_LEAGUE'
                    ? scopedBreakdown.nationalHistory
                    : [];

                if (itemsToDisplay.length === 0) {
                  return (
                    <div className="p-6 rounded-2xl bg-[#14161f] border border-[#313647] text-center space-y-2">
                      <Target className="w-8 h-8 text-[#00b853] mx-auto opacity-70" />
                      <span className="text-xs font-bold text-[#efe7d8] block">
                        Sin partidas registradas en este ámbito aún
                      </span>
                      <p className="text-[11px] text-[#b8ad98] max-w-xs mx-auto leading-relaxed">
                        {statsViewMode === 'INDIVIDUAL' &&
                          'Al finalizar una partida 1 vs 1 en el Anotador Oficial, el resultado y tu AVG quedarán registrados aquí automáticamente.'}
                        {statsViewMode === 'LOCAL_COMPETITIONS' &&
                          'Las partidas que disputes en Torneos Locales o Ligas Locales registrarán aquí su métrica propia.'}
                        {statsViewMode === 'NATIONAL_LEAGUE' &&
                          'Las partidas de Liga Online Nacional (1x) y Torneos Presenciales Oficiales (Doble Puntaje x2) se registrarán aquí.'}
                        {statsViewMode === 'BOT' &&
                          'Consulta arriba tu historial detallado contra los niveles de la Máquina (BOT).'}
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {itemsToDisplay.map((item) => {
                      const resolvedTime = item.time || extractMatchTimeStr(item);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleOpenHistoryMatchModal(item)}
                          className="w-full text-left p-3 rounded-2xl bg-[#14161f] hover:bg-[#1a1d2a] border border-[#313647] hover:border-[#00e676]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition-all cursor-pointer group"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                  item.isWin
                                    ? 'bg-[#00e676]/20 text-[#00e676] border border-[#00e676]/40'
                                    : 'bg-red-500/20 text-red-400 border border-red-500/40'
                                }`}
                              >
                                {item.isWin ? 'VICTORIA' : 'DERROTA'} ({item.scoreLegs})
                              </span>
                              <span className="font-black text-white group-hover:text-[#00e676] transition-colors truncate">
                                vs {item.opponentName}
                              </span>
                              {item.isDoublePoints && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase">
                                  Presencial x2 Pts
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                              <span className="truncate">{item.eventName} • {item.roundOrStage}</span>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                                <Calendar className="w-3 h-3 text-[#00b853]" />
                                {item.date}
                              </span>
                              {resolvedTime && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1c2130] text-amber-300 border border-amber-500/30 font-mono font-bold text-[10px]">
                                  <Clock className="w-2.5 h-2.5 text-amber-400" />
                                  {resolvedTime} hs
                                </span>
                              )}
                              {item.durationFormatted && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#00e676]/10 text-[#00e676] border border-[#00e676]/30 font-mono font-bold text-[10px]" title={item.avgMinutesPerLeg ? `Ritmo: ${item.avgMinutesPerLeg} min/leg` : undefined}>
                                  ⏱️ {item.durationFormatted}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0 font-mono">
                            <div className="px-2.5 py-1 rounded-xl bg-[#00e676]/10 border border-[#00e676]/30 text-[#00e676] font-black text-xs">
                              {Number(item.avg || 0).toFixed(1)} AVG
                            </div>
                            {item.pointsEarned !== undefined && (
                              <div className="px-2 py-1 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold text-[11px]">
                                +{item.pointsEarned} pts
                              </div>
                            )}
                            <span
                              title="Ver estadísticas completas y legs de la partida"
                              className="p-1.5 rounded-xl bg-[#1c1f2b] border border-[#313647] group-hover:border-[#00e676]/50 text-slate-400 group-hover:text-[#00e676] transition-colors flex items-center"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div id="esquema-categorias" className="bg-[#1c1f2b] border border-[#313647] rounded-3xl p-5 shadow-lg space-y-3.5 scroll-mt-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-[#313647]/60 pb-2.5">
                <div>
                  <h3 className="font-black text-sm text-white uppercase tracking-wider flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#00e676]" />
                    Esquema de Categorías Oficiales
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Toca cualquier categoría para asignarla directamente a tu perfil competitivo.
                  </p>
                </div>
                <span className="text-[10px] text-[#00e676] font-bold uppercase tracking-wider bg-[#00e676]/10 px-2 py-0.5 rounded-md border border-[#00e676]/30 self-start sm:self-auto">
                  1-Click Táctil
                </span>
              </div>

              {categoryFeedback && (
                <div className="p-3.5 rounded-xl bg-[#00e676]/20 border-2 border-[#00e676] text-[#00e676] text-xs font-black flex items-center gap-2.5 animate-in fade-in slide-in-from-top-1 duration-200 shadow-lg shadow-[#00e676]/20">
                  <CheckCircle2 className="w-5 h-5 flex-shrink-0 stroke-[2.5]" />
                  <span>{categoryFeedback}</span>
                </div>
              )}

              <div className="space-y-2.5">
                {(Object.keys(CATEGORY_DETAILS) as PlayerCategory[]).map((catKey) => {
                  const item = CATEGORY_DETAILS[catKey];
                  const isCurrent = profile.category === catKey;

                  return (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => handleQuickCategoryChange(catKey)}
                      className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] group relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-[#00e676]/20 border-[#00e676] shadow-lg shadow-[#00e676]/25 ring-2 ring-[#00e676]/50'
                          : 'bg-[#14161f] border-[#313647] hover:border-[#00e676]/60 hover:bg-[#1a2030]'
                      }`}
                      title={`Toca para asignar categoría ${item.label}`}
                    >
                      <div className="space-y-1 pr-2">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-black uppercase tracking-wider ${isCurrent ? 'text-[#00e676]' : 'text-[#efe7d8] group-hover:text-white'}`}>
                            {item.label}
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#00e676] text-[#07090e] uppercase">
                              Activa
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#b8ad98] leading-snug">{item.desc}</p>
                      </div>

                      <div className="flex-shrink-0 self-end sm:self-center">
                        {isCurrent ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#00e676] px-3 py-1.5 rounded-xl bg-[#00e676]/15 border border-[#00e676]/40">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Tu Categoría</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-300 group-hover:text-[#00e676] px-3 py-1.5 rounded-xl bg-[#242836] group-hover:bg-[#00e676]/15 border border-[#313647] group-hover:border-[#00e676]/40 transition-all shadow-sm">
                            <span>Elegir</span>
                            <span className="text-sm">→</span>
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* FORMULARIO DE REGISTRO & ESTIMACIÓN DE AVG */
        <div className="bg-[#1c1f2b] border border-[#313647] rounded-3xl p-6 sm:p-8 shadow-2xl max-w-3xl mx-auto">
          <div className="mb-6">
            <div className="mb-4 p-3.5 rounded-2xl bg-[#14161f] border border-amber-500/40 flex items-start gap-3">
              <Camera className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <strong className="text-white block font-black uppercase tracking-wider">
                  Configuración de Foto de Perfil & Tarjeta Coleccionable
                </strong>
                <p className="text-slate-300 leading-relaxed">
                  Recordá que para la tarjeta de jugador, <span className="text-amber-400 font-bold">el fondo de la foto debe ser transparente</span> (PNG sin fondo recortado). Podés cambiar tu foto oficial desde la pestaña <em>Perfil & Estadísticas</em>.
                </p>
              </div>
            </div>

            <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <User className="w-6 h-6 text-[#00b853]" />
              Ficha del Jugador & Categorización Automática
            </h2>
            <p className="text-xs text-[#b8ad98] mt-1">
              Completa tus datos para integrarte al ranking oficial de Dardos Argentina y Darderos Mar del Plata.
            </p>
          </div>

          {saveSuccess && (
            <div className="mb-6 p-4 rounded-2xl bg-[#00b853]/20 border border-[#00b853]/60 text-[#00b853] text-xs font-black flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5" />
              ¡Datos guardados con éxito! Tu categoría asignada es {categoryInfo.label}.
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-[#efe7d8] block mb-1 uppercase">
                  Nombre Completo
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-[#14161f] border border-[#313647] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00b853]"
                  placeholder="Ej: Mariano Deux"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#efe7d8] block mb-1 uppercase">
                  Apodo (Nickname Deportivo)
                </label>
                <input
                  type="text"
                  required
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="w-full bg-[#14161f] border border-[#313647] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00b853]"
                  placeholder="Ej: El Halcón MDQ"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#efe7d8] block mb-1 uppercase">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#14161f] border border-[#313647] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00b853]"
                  placeholder="jugador@dardos.ar"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#efe7d8] block mb-1 uppercase">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-[#14161f] border border-[#313647] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00b853]"
                  placeholder="+54 9 223 555-0192"
                />
              </div>

              {/* Fecha de Nacimiento */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#efe7d8] uppercase flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#00b853]" />
                    <span>Fecha de Nacimiento</span>
                  </label>
                  {calculatedAge !== undefined && (
                    <span className="text-[11px] font-black text-[#00b853] bg-[#00b853]/15 border border-[#00b853]/30 px-2 py-0.5 rounded-full">
                      🎂 {calculatedAge} años
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  max={new Date().toISOString().split('T')[0]}
                  min="1920-01-01"
                  className="w-full bg-[#14161f] border border-[#313647] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00b853]"
                />
              </div>

              {/* Rango Etario y Categorización Oficial en Vivo */}
              <div>
                <label className="text-xs font-bold text-[#efe7d8] block mb-1 uppercase">
                  Grupo Etario & Censo Oficial
                </label>
                <div className="w-full bg-[#14161f] border border-[#313647] rounded-xl px-4 py-2.5 text-xs text-white flex items-center justify-between min-h-[42px]">
                  {calculatedAge !== undefined ? (
                    <div className="flex items-center gap-2">
                      <span className="font-black text-white text-sm font-mono">{calculatedAge} años</span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-[#00b853]/15 text-[#00b853] border border-[#00b853]/30">
                        {calculatedAge < 26 ? '18 a 25 años (Juvenil / Promesa)' :
                         calculatedAge <= 35 ? '26 a 35 años (Núcleo Competitivo)' :
                         calculatedAge <= 45 ? '36 a 45 años (Senior / Master)' :
                         '46+ años (Veterano de Honor)'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-slate-500 italic text-[11px]">
                      Ingresa tu fecha para calcular tu edad y rango
                    </span>
                  )}
                </div>
              </div>

              {/* Nacionalidad y Bandera Oficial */}
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-[#efe7d8] block mb-1 uppercase flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#00b853]" />
                  <span>Nacionalidad Oficial & Bandera</span>
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-11 rounded-xl bg-[#14161f] border border-[#00b853]/40 flex items-center justify-center text-2xl select-none flex-shrink-0 shadow-sm">
                    {getCountryFlag(countryCode || nationality)}
                  </div>
                  <select
                    value={countryCode}
                    onChange={(e) => {
                      const sel = COUNTRIES.find((c) => c.code === e.target.value);
                      if (sel) {
                        setCountryCode(sel.code);
                        setNationality(sel.name);
                      }
                    }}
                    className="flex-1 bg-[#14161f] border border-[#313647] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00b853]"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#efe7d8] block mb-1 uppercase">
                  Provincia {countryCode === 'AR' ? '(Argentina)' : '/ Región'}
                </label>
                {countryCode === 'AR' ? (
                  <select
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full bg-[#14161f] border border-[#313647] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00b853]"
                  >
                    {PROVINCIAS_ARGENTINA.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full bg-[#14161f] border border-[#313647] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00b853]"
                    placeholder="Región o Estado"
                  />
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-[#efe7d8] block mb-1 uppercase">
                  Ciudad / Localidad
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full bg-[#14161f] border border-[#313647] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00b853]"
                  placeholder="Ej: Mar del Plata"
                />
              </div>
            </div>

            {/* SECCIÓN: EQUIPAMIENTO OFICIAL DE DARDOS (Aparece en tu Tarjeta Coleccionable) */}
            <div className="bg-[#14161f] border-2 border-[#00e676]/30 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2.5 border-b border-[#313647] pb-3">
                <div className="w-8 h-8 rounded-xl bg-[#00e676]/15 border border-[#00e676]/40 flex items-center justify-center text-[#00e676]">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-white uppercase tracking-wider">
                    Equipamiento Oficial de Dardos (Aparece en tu Tarjeta)
                  </h4>
                  <p className="text-[11px] text-[#b8ad98]">
                    Personaliza la marca de tus dardos y su peso en gramos para que figuren en los atributos de tu ficha y carta FUT.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Marca / Modelo de Dardos */}
                <div>
                  <label className="text-xs font-bold text-[#efe7d8] block mb-1 uppercase">
                    Marca / Modelo de Dardos (DARTS)
                  </label>
                  <input
                    type="text"
                    value={dartBrand}
                    onChange={(e) => setDartBrand(e.target.value)}
                    className="w-full bg-[#1c1f2b] border border-[#313647] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00e676]"
                    placeholder="Ej: TARGET 90%, WINMAU BLADE, HARROWS WOLFRAM..."
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {['TARGET 90%', 'WINMAU 90%', 'HARROWS 90%', 'RED DRAGON', 'UNICORN'].map((brandOption) => (
                      <button
                        key={brandOption}
                        type="button"
                        onClick={() => setDartBrand(brandOption)}
                        className={`text-[10px] px-2 py-0.5 rounded-md font-bold transition-all ${
                          dartBrand.toUpperCase() === brandOption
                            ? 'bg-[#00e676] text-black shadow-sm'
                            : 'bg-[#242836] text-slate-300 hover:text-white hover:bg-slate-700'
                        }`}
                      >
                        {brandOption}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Peso de los Dardos */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#efe7d8] uppercase">
                      Peso de los Dardos (WEIGHT)
                    </label>
                    <span className="text-base font-black text-[#00e676] font-mono px-2 py-0.5 rounded-md bg-[#00e676]/15 border border-[#00e676]/30">
                      {preferredWeight} gramos
                    </span>
                  </div>
                  <input
                    type="range"
                    min="16"
                    max="32"
                    step="0.5"
                    value={preferredWeight}
                    onChange={(e) => setPreferredWeight(parseFloat(e.target.value))}
                    className="w-full accent-[#00e676] h-2 bg-[#242836] rounded-lg cursor-pointer my-3"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>16g</span>
                    <span>20g</span>
                    <span className="text-[#00e676] font-bold">24g (Estándar)</span>
                    <span>28g</span>
                    <span>32g</span>
                  </div>
                </div>
              </div>

              {/* Biografía / Reseña deportiva */}
              <div className="pt-2 border-t border-[#313647]">
                <label className="text-xs font-bold text-[#efe7d8] block mb-1 uppercase">
                  Biografía / Presentación Deportiva
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full bg-[#1c1f2b] border border-[#313647] rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-[#00e676] resize-none"
                  placeholder="Cuéntale a la comunidad sobre tu trayectoria, club y objetivos..."
                />
              </div>
            </div>

            {/* SECCIÓN AVG OFICIAL AUTOMÁTICO O ESTIMACIÓN INICIAL */}
            <div className="bg-[#0f1422] border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <Target className="w-4 h-4 text-[#00e676]" />
                    {hasOfficialMatchesPlayed ? 'AVG 501 Oficial Verificado' : 'Promedio Estimado Inicial en 501 (AVG)'}
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {hasOfficialMatchesPlayed
                      ? `Calculado automáticamente a partir de tus ${profile.stats.matchesPlayed} partidas oficiales disputadas.`
                      : 'Ajusta tu promedio estimado inicial. Al jugar tu 1ª partida oficial será reemplazado automáticamente por tu AVG real.'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-4xl font-black text-[#00e676] font-mono">
                    {effectiveOfficialAvg.toFixed(1)}
                  </span>
                  <span className="text-xs text-slate-400 block font-bold">
                    {hasOfficialMatchesPlayed ? 'AVG Real Oficial' : 'Puntos / 3 dardos'}
                  </span>
                </div>
              </div>

              {!hasOfficialMatchesPlayed && (
                <>
                  <input
                    type="range"
                    min="20"
                    max="100"
                    step="0.5"
                    value={estimatedAvg}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setEstimatedAvg(val);
                      setSelectedCategory(calculateCategory(val));
                    }}
                    className="w-full accent-[#00e676] h-2 bg-slate-800 rounded-lg cursor-pointer"
                  />

                  {/* Selección Manual de Categoría (Solo antes de la 1ª partida oficial) */}
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <span className="text-xs font-bold text-slate-300 block uppercase">
                      Categoría Inicial Declarada:
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(Object.keys(CATEGORY_DETAILS) as PlayerCategory[]).map((catKey) => {
                        const isSelected = selectedCategory === catKey;
                        return (
                          <button
                            key={catKey}
                            type="button"
                            onClick={() => handleQuickCategoryChange(catKey)}
                            className={`p-2.5 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center gap-1 border ${
                              isSelected
                                ? 'bg-[#00e676] text-[#07090e] border-[#00e676]'
                                : 'bg-[#07090e] text-slate-300 border-slate-800 hover:border-slate-600 hover:text-white'
                            }`}
                          >
                            <span>{CATEGORY_DETAILS[catKey].label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <div className="p-4 rounded-xl bg-[#1c1f2b] border border-[#313647] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] text-[#b8ad98] uppercase font-bold block">
                    Categoría Asignada Oficial:
                  </span>
                  <span className="text-base font-black px-3 py-1 rounded-lg border inline-block mt-1 bg-[#00b853]/20 text-[#00b853] border-[#00b853]/50">
                    {categoryInfo.label}
                  </span>
                </div>
                <p className="text-xs text-[#efe7d8] max-w-sm">
                  {categoryInfo.desc}
                </p>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-4 bg-[#00b853] hover:bg-[#009e47] text-[#0d0e12] font-black rounded-2xl text-sm transition-all shadow-lg shadow-[#00b853]/25 flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                <span>Guardar y Actualizar Perfil Competitivo</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal de Inicio de Sesión y Selección de Jugador */}
      <LoginModal 
        isOpen={isLoginModalOpen} 
        onClose={() => setIsLoginModalOpen(false)} 
      />

      {/* Modal de Invitación por WhatsApp */}
      <InvitePlayersModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        inviterName={profile.nickname || profile.fullName}
      />

      {/* Modal de Estadísticas Completas de la Partida y Detalle de Legs */}
      {selectedMatchModalData && (
        <MatchPdcStatsModal
          isOpen={!!selectedMatchModalData}
          onClose={() => setSelectedMatchModalData(null)}
          p1Name={selectedMatchModalData.p1Name}
          p2Name={selectedMatchModalData.p2Name}
          tournamentTitle={selectedMatchModalData.tournamentTitle}
          stats={selectedMatchModalData.stats}
        />
      )}
    </div>
  );
};
