'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  GameType,
  CricketMode,
  MatchConfig,
  ParticipantPlayer,
  PlayerProfile,
} from '@/lib/types';
import { DEFAULT_NEW_PLAYER, USER_ICEMAN } from '@/lib/constants';
import { getCurrentPlayerProfile, fetchRegisteredPlayersFromCloud } from '@/lib/storage';
import { CalmCheckboxRow } from '@/components/ui/CalmSelect';
import {
  clampBotLevel,
  formatAdaptiveBotLabel,
  getAdaptiveBotLevelMeta,
} from '@/lib/adaptive-bot';
import { useI18n } from '@/lib/i18n';
import { useMembership } from '@/lib/use-membership';
import { SoftPaywallNoticeCard } from '@/components/membresia/SoftPaywallNoticeCard';
import { OnlineRoomModal } from './OnlineRoomModal';
import { ChallengePlayerPanel } from './ChallengePlayerPanel';
import { MatchRivalSelectorPanel } from './MatchRivalSelectorPanel';
import { MatchFormatRulesPanel } from './MatchFormatRulesPanel';
import { CameraSetupCollapsible } from './CameraSetupCollapsible';
import { ArrowLeft, Bot, Globe, Play, UserCheck } from 'lucide-react';

interface MatchGameSettingsProps {
  initialConfig?: Partial<MatchConfig>;
  onStartMatch: (config: MatchConfig) => void;
  onBack?: () => void;
  voiceCallerEnabled: boolean;
  onToggleVoiceCaller: () => void;
  soundFxEnabled: boolean;
  onToggleSoundFx: () => void;
  initialOnlineRoomCode?: string;
  autoJoinOnlineRoom?: boolean;
}

export const MatchGameSettings: React.FC<MatchGameSettingsProps> = ({
  initialConfig,
  onStartMatch,
  onBack,
  voiceCallerEnabled,
  onToggleVoiceCaller,
  soundFxEnabled,
  onToggleSoundFx,
  initialOnlineRoomCode,
  autoJoinOnlineRoom,
}) => {
  const { locale, t } = useI18n();
  const { status: membershipStatus, hydrated: membershipHydrated } = useMembership();
  const [paywallFeature, setPaywallFeature] = useState<string | null>(null);
  const isTournamentContext = Boolean(initialConfig?.tournamentId);

  const [gameType, setGameType] = useState<GameType>(initialConfig?.gameType || 'X01');
  const [cricketMode, setCricketMode] = useState<CricketMode>(initialConfig?.cricketMode || 'DEFAULT');
  const [whiteboardView, setWhiteboardView] = useState(true);
  const [isDoubles, setIsDoubles] = useState(initialConfig?.isDoubles || false);
  const [showOnlineRoomModal, setShowOnlineRoomModal] = useState(
    Boolean(initialOnlineRoomCode || initialConfig?.isOnlineRoom)
  );

  const [player1, setPlayer1] = useState<ParticipantPlayer>(() => {
    if (initialConfig?.player1) return { ...initialConfig.player1 };
    const active = getCurrentPlayerProfile(DEFAULT_NEW_PLAYER);
    return {
      id: active.id || 'player-local',
      name: active.fullName || 'Jugador Local',
      nickname: active.nickname || 'Tú',
      avatarUrl: active.avatarUrl || active.photoUrl || '/images/iceman-perfil.png',
    };
  });

  const [player2, setPlayer2] = useState<ParticipantPlayer>(() => {
    if (initialConfig?.player2) return { ...initialConfig.player2 };
    return { id: 'guest-rival', name: 'Rival / Invitado', nickname: 'Rival', avatarUrl: '/logos/logo-mdq.png' };
  });

  const [p1Teammate, setP1Teammate] = useState<ParticipantPlayer>({ id: 'guest-team-p1', name: 'Pareja Jugador 1', nickname: 'Pareja 1' });
  const [p2Teammate, setP2Teammate] = useState<ParticipantPlayer>({ id: 'guest-team-p2', name: 'Pareja Jugador 2', nickname: 'Pareja 2' });
  const [editingSlot, setEditingSlot] = useState<'p2' | 'p1Team' | 'p2Team' | null>(null);

  const [inputFormat, setInputFormat] = useState<'SCORE' | 'DART_BY_DART'>('SCORE');
  const [distanceType, setDistanceType] = useState<'LEGS' | 'SETS'>(initialConfig?.distanceType || 'LEGS');
  const [setsCount, setSetsCount] = useState<number>(initialConfig?.bestOfSets || 1);
  const [legsCount, setLegsCount] = useState<number>(initialConfig?.bestOfLegs || 3);
  const [startScore, setStartScore] = useState<170 | 301 | 501 | 701>(initialConfig?.startingScore || 501);
  const [doubleIn, setDoubleIn] = useState(initialConfig?.doubleIn || false);
  const [doubleOut, setDoubleOut] = useState(initialConfig?.outMode !== 'SINGLE_OUT');
  const [twoClearLegs, setTwoClearLegs] = useState(initialConfig?.twoClearLegs || false);
  const [cloudPlayers, setCloudPlayers] = useState<PlayerProfile[]>([USER_ICEMAN]);

  useEffect(() => {
    if (initialConfig?.player1) return;
    const active = getCurrentPlayerProfile(DEFAULT_NEW_PLAYER);
    if (active?.fullName) {
      setPlayer1({
        id: active.id,
        name: active.fullName,
        nickname: active.nickname,
        avatarUrl: active.avatarUrl || active.photoUrl || '/images/iceman-perfil.png',
      });
    }
    const handleProfileUpdate = (e: any) => {
      if (e.detail?.fullName) {
        setPlayer1({
          id: e.detail.id,
          name: e.detail.fullName,
          nickname: e.detail.nickname,
          avatarUrl: e.detail.avatarUrl || e.detail.photoUrl || '/images/iceman-perfil.png',
        });
      }
    };
    window.addEventListener('lpld_profile_updated', handleProfileUpdate);
    return () => window.removeEventListener('lpld_profile_updated', handleProfileUpdate);
  }, [initialConfig?.player1]);

  useEffect(() => {
    fetchRegisteredPlayersFromCloud().then((players) => {
      if (players?.length) setCloudPlayers(players);
    });
  }, []);

  const registeredCommunityPlayers = useMemo(
    () =>
      cloudPlayers.filter(
        (p) =>
          p.id !== player1.id &&
          p.fullName !== player1.name &&
          p.nickname !== player1.nickname &&
          p.status !== 'SUSPENDED' &&
          p.status !== 'INACTIVE' &&
          p.status !== 'BLOCKED'
      ),
    [cloudPlayers, player1]
  );

  const buildCurrentMatchConfig = (): MatchConfig => {
    const finalP1: ParticipantPlayer = isDoubles
      ? { ...player1, teammateId: p1Teammate.id, teammateName: p1Teammate.name, teammateNickname: p1Teammate.nickname }
      : player1;
    const finalP2: ParticipantPlayer = isDoubles
      ? { ...player2, teammateId: p2Teammate.id, teammateName: p2Teammate.name, teammateNickname: p2Teammate.nickname }
      : player2;

    const isBotP2 = Boolean(finalP2.isBot || finalP2.id?.startsWith('bot-'));
    const resolvedLevel = isBotP2 ? clampBotLevel(finalP2.botLevel || 4) : undefined;
    const botSpec = resolvedLevel ? getAdaptiveBotLevelMeta(resolvedLevel) : null;

    return {
      gameType,
      cricketMode: gameType === 'CRICKET' ? cricketMode : undefined,
      startingScore: startScore,
      outMode: doubleOut ? 'DOUBLE_OUT' : 'SINGLE_OUT',
      inputFormat,
      distanceType,
      bestOfSets: setsCount,
      bestOfLegs: legsCount,
      doubleIn,
      twoClearLegs,
      isDoubles,
      isVsCpu: isBotP2,
      cpuDifficulty: botSpec ? botSpec.legacyDifficulty : 'MEDIUM',
      botLevel: resolvedLevel,
      botAdaptive: isBotP2 ? (finalP2.botAdaptive ?? true) : undefined,
      player1: finalP1,
      player2: finalP2,
      player1Name: isDoubles ? `${player1.nickname || player1.name} / ${p1Teammate.nickname || p1Teammate.name}` : player1.nickname || player1.name,
      player2Name: isDoubles ? `${player2.nickname || player2.name} / ${p2Teammate.nickname || p2Teammate.name}` : player2.name,
    };
  };

  return (
    <div className="w-full max-w-xl mx-auto bg-[#0f1422] border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-800 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button type="button" onClick={onBack} className="p-2 rounded-lg bg-[#07090e] hover:bg-slate-800 text-slate-300 border border-slate-800">
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-black text-white truncate">
              {gameType === 'X01' ? t('scorer.titleX01') : t('scorer.titleCricket')}
            </h2>
            <p className="text-xs text-slate-400 truncate">
              {gameType === 'X01' ? t('scorer.subtitleX01') : t('scorer.subtitleCricket')}
            </p>
          </div>
        </div>

        <div className="flex bg-[#07090e] p-1 rounded-lg border border-slate-800 flex-shrink-0">
          <button
            type="button"
            onClick={() => setGameType('X01')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${gameType === 'X01' ? 'bg-[#0f1422] border border-slate-700 text-[#00e676]' : 'text-slate-400 hover:text-white'}`}
          >
            501
          </button>
          <button
            type="button"
            onClick={() => setGameType('CRICKET')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${gameType === 'CRICKET' ? 'bg-[#0f1422] border border-slate-700 text-[#00e676]' : 'text-slate-400 hover:text-white'}`}
          >
            Cricket
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          if (!isTournamentContext && membershipHydrated && !membershipStatus.hasFeatureAccess) {
            setPaywallFeature('Salas Online 1v1 con Webcam / Cámara Móvil QR');
            return;
          }
          setPaywallFeature(null);
          setShowOnlineRoomModal(true);
        }}
        className="w-full py-3 px-4 rounded-xl bg-[#07090e] hover:border-slate-600 text-slate-100 font-bold text-xs tracking-wide flex items-center justify-center gap-2 border border-slate-800 transition"
      >
        <Globe className="w-4 h-4 text-[#38bdf8]" />
        <span>{t('scorer.onlineRoomCta')}</span>
      </button>

      {paywallFeature && (
        <SoftPaywallNoticeCard
          featureLabel={paywallFeature}
          compact
          onDismiss={() => setPaywallFeature(null)}
        />
      )}

      {(!membershipHydrated || membershipStatus.hasFeatureAccess || isTournamentContext) && (
        <ChallengePlayerPanel
          localPlayer={player1}
          communityPlayers={registeredCommunityPlayers}
          currentMatchConfig={buildCurrentMatchConfig()}
          onRoomReady={(room, localPlayerIndex) => {
            onStartMatch({
              ...room.config,
              isOnlineRoom: true,
              onlineRoomCode: room.code,
              localPlayerIndex,
              player1: room.player1,
              player2: room.player2 || player2,
              player1Name: room.player1.name,
              player2Name: room.player2?.name || player2.name,
            });
          }}
        />
      )}

      <button
        type="button"
        onClick={() => {
          const nextCfg = buildCurrentMatchConfig();
          if (
            nextCfg.isVsCpu &&
            !isTournamentContext &&
            membershipHydrated &&
            !membershipStatus.hasFeatureAccess
          ) {
            setPaywallFeature('Entrenamiento vs Bot Adaptativo de 10 Niveles');
            return;
          }
          setPaywallFeature(null);
          onStartMatch(nextCfg);
        }}
        className="w-full py-3.5 rounded-xl bg-[#00e676] hover:bg-[#00c864] text-[#07090e] font-black text-base tracking-wide flex items-center justify-center gap-2.5 transition active:scale-[0.99]"
      >
        <Play className="w-5 h-5 fill-current" />
        <span>{t('scorer.startLocal')}</span>
      </button>

      <CameraSetupCollapsible />

      <div className="bg-[#07090e] border border-slate-800 rounded-xl p-3.5 space-y-3">
        <CalmCheckboxRow checked={isDoubles} onChange={setIsDoubles} label={t('scorer.doublesMode')} description={t('scorer.doublesHint')} />

        <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-300 uppercase">{isDoubles ? t('scorer.pair1Label') : t('scorer.player1Label')}</span>
            <span className="text-[10px] font-bold text-[#00e676] flex items-center gap-1"><UserCheck className="w-3 h-3" /><span>{t('scorer.youLogged')}</span></span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#07090e] border border-slate-800 flex items-center justify-center font-black text-[#00e676] text-xs">
              {player1.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">{player1.name}</div>
              <div className="text-[11px] text-slate-400 truncate">@{player1.nickname || 'local'}</div>
            </div>
          </div>

          {isDoubles && (
            <div className="pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-200 truncate">{p1Teammate.name}</span>
                <button type="button" onClick={() => setEditingSlot(editingSlot === 'p1Team' ? null : 'p1Team')} className="text-xs font-semibold text-[#00e676] hover:underline">
                  {editingSlot === 'p1Team' ? t('scorer.closeSelector') : t('scorer.changePartner')}
                </button>
              </div>
              {editingSlot === 'p1Team' && (
                <MatchRivalSelectorPanel currentPlayer={p1Teammate} communityPlayers={registeredCommunityPlayers} allowBot={false} onSelectPlayer={setP1Teammate} onClose={() => setEditingSlot(null)} />
              )}
            </div>
          )}
        </div>

        <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-300 uppercase">{isDoubles ? t('scorer.pair2Label') : t('scorer.player2Label')}</span>
            <button type="button" onClick={() => setEditingSlot(editingSlot === 'p2' ? null : 'p2')} className="text-xs font-semibold text-[#00e676] hover:underline">
              {editingSlot === 'p2' ? t('scorer.closeSelector') : t('scorer.changeRival')}
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#07090e] border border-slate-800 flex items-center justify-center font-black text-slate-200 text-xs">
              {player2.isBot ? <Bot className="w-4 h-4 text-[#00e676]" /> : player2.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">{player2.name}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {player2.isBot && player2.botLevel ? formatAdaptiveBotLabel(getAdaptiveBotLevelMeta(player2.botLevel), locale) : `@${player2.nickname || 'rival'}`}
              </div>
            </div>
          </div>

          {editingSlot === 'p2' && (
            <MatchRivalSelectorPanel currentPlayer={player2} communityPlayers={registeredCommunityPlayers} allowBot={gameType === 'X01' && !isDoubles} onSelectPlayer={setPlayer2} onClose={() => setEditingSlot(null)} />
          )}

          {isDoubles && (
            <div className="pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-200 truncate">{p2Teammate.name}</span>
                <button type="button" onClick={() => setEditingSlot(editingSlot === 'p2Team' ? null : 'p2Team')} className="text-xs font-semibold text-[#00e676] hover:underline">
                  {editingSlot === 'p2Team' ? t('scorer.closeSelector') : t('scorer.changePartner')}
                </button>
              </div>
              {editingSlot === 'p2Team' && (
                <MatchRivalSelectorPanel currentPlayer={p2Teammate} communityPlayers={registeredCommunityPlayers} allowBot={false} onSelectPlayer={setP2Teammate} onClose={() => setEditingSlot(null)} />
              )}
            </div>
          )}
        </div>
      </div>

      <MatchFormatRulesPanel
        gameType={gameType}
        cricketMode={cricketMode}
        onChangeCricketMode={setCricketMode}
        whiteboardView={whiteboardView}
        onChangeWhiteboardView={setWhiteboardView}
        distanceType={distanceType}
        onChangeDistanceType={setDistanceType}
        setsCount={setsCount}
        onChangeSetsCount={setSetsCount}
        legsCount={legsCount}
        onChangeLegsCount={setLegsCount}
        startScore={startScore}
        onChangeStartScore={setStartScore}
        inputFormat={inputFormat}
        onChangeInputFormat={setInputFormat}
        doubleOut={doubleOut}
        onChangeDoubleOut={setDoubleOut}
        doubleIn={doubleIn}
        onChangeDoubleIn={setDoubleIn}
        twoClearLegs={twoClearLegs}
        onChangeTwoClearLegs={setTwoClearLegs}
        voiceCallerEnabled={voiceCallerEnabled}
        onToggleVoiceCaller={onToggleVoiceCaller}
        soundFxEnabled={soundFxEnabled}
        onToggleSoundFx={onToggleSoundFx}
      />

      <OnlineRoomModal
        isOpen={showOnlineRoomModal}
        onClose={() => setShowOnlineRoomModal(false)}
        currentMatchConfig={buildCurrentMatchConfig()}
        onRoomReady={(room, localPlayerIndex) => {
          setShowOnlineRoomModal(false);
          onStartMatch({
            ...room.config,
            isOnlineRoom: true,
            onlineRoomCode: room.code,
            localPlayerIndex,
            player1: room.player1,
            player2: room.player2 || player2,
            player1Name: room.player1.name,
            player2Name: room.player2?.name || player2.name,
          });
        }}
        initialCode={initialOnlineRoomCode}
        autoJoin={autoJoinOnlineRoom}
      />
    </div>
  );
};
