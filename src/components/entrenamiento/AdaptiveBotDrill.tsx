'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { SelectDropdown, CalmCheckboxRow } from '@/components/ui/CalmSelect';
import { X01Board } from '@/components/anotador/X01Board';
import { MatchPdcStatsModal } from '@/components/anotador/MatchPdcStatsModal';
import { AdaptiveBotLevel, MatchConfig, ParticipantPlayer } from '@/lib/types';
import {
  buildBotParticipant,
  clampBotLevel,
  formatAdaptiveBotLabel,
  getAdaptiveBotLevelMeta,
  getAdaptiveBotSelectOptions,
} from '@/lib/adaptive-bot';
import { MOCK_CURRENT_USER } from '@/lib/constants';
import { clearActiveMatchSession, getCurrentPlayerProfile, saveCompletedMatch } from '@/lib/storage';
import { recordAdaptiveBotTrainingOutcome } from '@/lib/training-storage';
import { isAppAudioMuted, setAppAudioMuted } from '@/lib/sound-effects';
import { useI18n } from '@/lib/i18n';
import { ArrowLeft, Award, Bot, Check, Play, Plus, Volume2, VolumeX, X } from 'lucide-react';

interface AdaptiveBotDrillProps {
  highestBotLevelBeaten: number | null;
  onSessionSaved?: () => void;
  presetBestOfLegs?: number;
}

interface QuickTrainingProfile {
  id: string;
  name: string;
  nickname: string;
}

const QUICK_PROFILES_KEY = 'lpld_training_quick_profiles_v1';
const LEGS_OPTIONS = [
  { value: '1', label: 'Mejor de 1 Leg' },
  { value: '3', label: 'Mejor de 3 Legs' },
  { value: '5', label: 'Mejor de 5 Legs' },
  { value: '7', label: 'Mejor de 7 Legs' },
  { value: '9', label: 'Mejor de 9 Legs' },
];

export const AdaptiveBotDrill: React.FC<AdaptiveBotDrillProps> = ({
  highestBotLevelBeaten,
  onSessionSaved,
  presetBestOfLegs,
}) => {
  const { locale, t } = useI18n();
  const defaultLevel = useMemo<AdaptiveBotLevel>(() => {
    if (highestBotLevelBeaten && highestBotLevelBeaten < 10) return clampBotLevel(highestBotLevelBeaten + 1);
    return clampBotLevel(highestBotLevelBeaten || 4);
  }, [highestBotLevelBeaten]);

  const [botLevel, setBotLevel] = useState<AdaptiveBotLevel>(defaultLevel);
  const [startingScore, setStartingScore] = useState<301 | 501>(501);
  const [bestOfLegs, setBestOfLegs] = useState<number>(presetBestOfLegs || 3);

  useEffect(() => {
    if (presetBestOfLegs) setBestOfLegs(presetBestOfLegs);
  }, [presetBestOfLegs]);
  const [doubleOut, setDoubleOut] = useState<boolean>(true);
  const [botAdaptive, setBotAdaptive] = useState<boolean>(true);
  const [voiceCaller, setVoiceCaller] = useState<boolean>(true);
  const [soundFx, setSoundFx] = useState<boolean>(true);

  const [profiles, setProfiles] = useState<QuickTrainingProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('active');
  const [addingProfile, setAddingProfile] = useState<boolean>(false);
  const [newProfileName, setNewProfileName] = useState<string>('');
  const [activeMatchConfig, setActiveMatchConfig] = useState<MatchConfig | null>(null);
  const [completedStats, setCompletedStats] = useState<any | null>(null);
  const [showStatsSummary, setShowStatsSummary] = useState<boolean>(false);

  useEffect(() => {
    const active = getCurrentPlayerProfile(MOCK_CURRENT_USER);
    const primary: QuickTrainingProfile = {
      id: active?.id || 'player-local',
      name: active?.fullName || 'Jugador Local',
      nickname: active?.nickname || 'Tú',
    };
    let extras: QuickTrainingProfile[] = [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem(QUICK_PROFILES_KEY) || '[]');
      if (Array.isArray(parsed)) extras = parsed.filter((p) => p?.id && p.id !== primary.id);
    } catch {}
    setProfiles([primary, ...extras]);
    setSelectedProfileId(primary.id);
    setSoundFx(!isAppAudioMuted());
  }, []);

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === selectedProfileId) || profiles[0],
    [profiles, selectedProfileId]
  );
  const levelSpec = useMemo(() => getAdaptiveBotLevelMeta(botLevel), [botLevel]);
  const levelOptions = useMemo(() => getAdaptiveBotSelectOptions(locale), [locale]);
  const currentBot = useMemo(() => buildBotParticipant(botLevel, botAdaptive, locale), [botLevel, botAdaptive, locale]);

  const handleAddQuickProfile = () => {
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    const created: QuickTrainingProfile = {
      id: `trn-prof-${Date.now()}`,
      name: trimmed,
      nickname: trimmed.split(' ')[0] || trimmed,
    };
    const nextExtras = [...profiles.slice(1), created].slice(-8);
    try { window.localStorage.setItem(QUICK_PROFILES_KEY, JSON.stringify(nextExtras)); } catch {}
    setProfiles([profiles[0], ...nextExtras].filter(Boolean));
    setSelectedProfileId(created.id);
    setNewProfileName('');
    setAddingProfile(false);
  };

  const handleLaunchTraining = () => {
    const p1: ParticipantPlayer = {
      id: selectedProfile?.id || 'player-local',
      name: selectedProfile?.name || 'Jugador Local',
      nickname: selectedProfile?.nickname || 'Tú',
    };
    clearActiveMatchSession();
    setActiveMatchConfig({
      gameType: 'X01',
      startingScore,
      outMode: doubleOut ? 'DOUBLE_OUT' : 'SINGLE_OUT',
      inputFormat: 'SCORE',
      distanceType: 'LEGS',
      bestOfSets: 1,
      bestOfLegs,
      doubleIn: false,
      twoClearLegs: false,
      isDoubles: false,
      isVsCpu: true,
      cpuDifficulty: levelSpec.legacyDifficulty,
      botLevel,
      botAdaptive,
      player1: p1,
      player2: currentBot,
      player1Name: p1.nickname || p1.name,
      player2Name: currentBot.name,
      autoStartPlaying: true,
    });
  };

  const handleMatchComplete = (result: any, options?: { autoSaveOnly?: boolean }) => {
    if (!activeMatchConfig) return;
    clearActiveMatchSession();
    const isWin = result.winnerIndex === 0;
    const legsP1 = result.legsWon?.[0] ?? (isWin ? 1 : 0);
    const legsP2 = result.legsWon?.[1] ?? (isWin ? 0 : 1);
    const humanAvg = parseFloat(result.avgP1 || '0') || 0;
    const botAvg = parseFloat(result.avgP2 || '0') || 0;

    recordAdaptiveBotTrainingOutcome({
      matchId: result.matchId,
      level: botLevel,
      humanWon: isWin,
      humanAvg,
      legsHuman: legsP1,
      legsBot: legsP2,
      startingScore: activeMatchConfig.startingScore,
      durationSeconds: result.durationSeconds,
    });

    const mapSide = (idx: 0 | 1, p: ParticipantPlayer, legs: number, avg: number, win: boolean) => ({
      id: p.id, name: p.name, nickname: p.nickname,
      score: result.highestCheckout?.[idx] || 0, avg,
      first9Avg: parseFloat((idx === 0 ? result.first9P1 : result.first9P2) || '0'),
      legsWon: legs, dartsThrown: (idx === 0 ? result.totalDartsP1 : result.totalDartsP2) || 0,
      bestLegDarts: result.bestLegDarts?.[idx] < 99 ? result.bestLegDarts[idx] : 0,
      highestCheckout: result.highestCheckout?.[idx] || 0,
      count180s: result.count180s?.[idx] || 0, count140Plus: result.count140s?.[idx] || 0,
      count100Plus: result.count100s?.[idx] || 0, isWinner: win,
    });

    try {
      saveCompletedMatch({
        id: result.matchId, date: result.date || new Date().toISOString(),
        durationSeconds: result.durationSeconds, gameType: 'X01',
        startingScore: activeMatchConfig.startingScore, outMode: activeMatchConfig.outMode,
        distanceType: 'LEGS', isVsCpu: true, cpuDifficulty: activeMatchConfig.cpuDifficulty,
        legsBreakdown: result.legsBreakdown,
        players: [
          mapSide(0, activeMatchConfig.player1, legsP1, humanAvg, isWin),
          mapSide(1, activeMatchConfig.player2, legsP2, botAvg, !isWin),
        ],
        legsTotal: legsP1 + legsP2, winnerName: result.winnerName,
      });
    } catch {}

    onSessionSaved?.();
    setCompletedStats({
      gameType: 'X01', startingScore: activeMatchConfig.startingScore, legsP1, legsP2,
      avgP1: result.avgP1 || '0.00', avgP2: result.avgP2 || '0.00',
      first9P1: result.first9P1 || '0.00', first9P2: result.first9P2 || '0.00',
      count100sP1: result.count100s?.[0] || 0, count100sP2: result.count100s?.[1] || 0,
      count140sP1: result.count140s?.[0] || 0, count140sP2: result.count140s?.[1] || 0,
      count180sP1: result.count180s?.[0] || 0, count180sP2: result.count180s?.[1] || 0,
      highFinishP1: result.highestCheckout?.[0] || 0, highFinishP2: result.highestCheckout?.[1] || 0,
      bestLegP1: result.bestLegDarts?.[0] < 99 && legsP1 > 0 ? result.bestLegDarts[0] : 0,
      bestLegP2: result.bestLegDarts?.[1] < 99 && legsP2 > 0 ? result.bestLegDarts[1] : 0,
      legsBreakdown: result.legsBreakdown,
    });
    if (options?.autoSaveOnly) return;
    setActiveMatchConfig(null);
    setShowStatsSummary(true);
  };

  if (activeMatchConfig) {
    return (
      <div className="space-y-3">
        <div className="bg-[#0f1422] border border-slate-800 rounded-xl px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-300 min-w-0">
            <Bot className="w-4 h-4 text-[#00e676] flex-shrink-0" />
            <span className="font-bold text-white truncate">{formatAdaptiveBotLabel(levelSpec, locale)}</span>
          </div>
          <button
            type="button"
            onClick={() => { clearActiveMatchSession(); setActiveMatchConfig(null); }}
            className="px-3 py-1.5 rounded-lg bg-[#07090e] border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('training.backToSetup')}</span>
          </button>
        </div>
        <X01Board
          config={activeMatchConfig}
          onExit={() => { clearActiveMatchSession(); setActiveMatchConfig(null); }}
          onMatchComplete={handleMatchComplete}
          voiceCallerEnabled={voiceCaller}
          soundFxEnabled={soundFx}
          onOpenStats={() => completedStats && setShowStatsSummary(true)}
        />
      </div>
    );
  }

  return (
    <section className="bg-[#0f1422] border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#07090e] border border-slate-800 text-[#00e676]"><Bot className="w-5 h-5" /></div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-white">{t('training.botCardTitle')}</h2>
            <p className="text-xs text-slate-400 mt-0.5">{t('training.botCardDesc')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-[#07090e] border border-slate-800 rounded-xl px-3 py-2 self-start sm:self-auto">
          <Award className="w-4 h-4 text-[#00e676] flex-shrink-0" />
          <div className="text-xs">
            <span className="text-slate-400 block text-[10px] uppercase tracking-wider">{t('training.maxBotBeaten')}</span>
            <strong className="text-white font-mono">
              {highestBotLevelBeaten ? formatAdaptiveBotLabel(getAdaptiveBotLevelMeta(highestBotLevelBeaten), locale) : t('training.noBotBeatenYet')}
            </strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <SelectDropdown
                label={t('training.activePlayer')}
                value={selectedProfileId}
                onChange={setSelectedProfileId}
                options={profiles.map((p) => ({ value: p.id, label: `${p.name} (@${p.nickname})` }))}
              />
            </div>
            <button
              type="button"
              onClick={() => setAddingProfile((v) => !v)}
              title={t('training.quickAddProfile')}
              className="h-10 w-10 rounded-lg bg-[#07090e] border border-slate-800 hover:border-[#00e676] text-[#00e676] flex items-center justify-center flex-shrink-0"
            >
              {addingProfile ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>
          {addingProfile && (
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddQuickProfile()}
                placeholder={t('training.quickAddProfile')}
                className="flex-1 h-9 rounded-lg bg-[#07090e] border border-slate-700 px-3 text-xs text-white focus:outline-none focus:border-[#00e676]"
              />
              <button type="button" onClick={handleAddQuickProfile} className="h-9 px-3 rounded-lg bg-[#00e676] text-[#07090e] text-xs font-bold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /><span>OK</span>
              </button>
            </div>
          )}
        </div>

        <SelectDropdown label={t('training.botLevelLabel')} value={String(botLevel)} onChange={(val) => setBotLevel(clampBotLevel(Number(val)))} options={levelOptions} searchable={false} />

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">{t('scorer.startScore')}</label>
          <div className="grid grid-cols-2 gap-2 bg-[#07090e] p-1 rounded-lg border border-slate-800 h-10">
            {([501, 301] as const).map((sc) => (
              <button key={sc} type="button" onClick={() => setStartingScore(sc)} className={`rounded-md text-xs font-bold transition ${startingScore === sc ? 'bg-[#0f1422] border border-slate-700 text-[#00e676]' : 'text-slate-400 hover:text-white'}`}>{sc}</button>
            ))}
          </div>
        </div>

        <SelectDropdown label={t('scorer.distance')} value={String(bestOfLegs)} onChange={(v) => setBestOfLegs(Number(v))} options={LEGS_OPTIONS} />
      </div>

      <div className="bg-[#07090e] border border-slate-800 rounded-xl px-4 py-2">
        <CalmCheckboxRow checked={doubleOut} onChange={setDoubleOut} label={t('scorer.doubleOut')} />
        <CalmCheckboxRow checked={botAdaptive} onChange={setBotAdaptive} label={t('scorer.botAdaptiveToggle')} description={`${levelSpec.minAvg}–${levelSpec.maxAvg} AVG`} />
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { const next = !soundFx; setSoundFx(next); setAppAudioMuted(!next); }}
            className="px-3 py-2.5 rounded-xl bg-[#07090e] border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 flex items-center gap-1.5"
          >
            {soundFx ? <Volume2 className="w-3.5 h-3.5 text-[#00e676]" /> : <VolumeX className="w-3.5 h-3.5 text-slate-500" />}
            <span>{soundFx ? t('training.soundOn') : t('training.soundOff')}</span>
          </button>
          <button
            type="button"
            onClick={() => setVoiceCaller((v) => !v)}
            className={`px-3 py-2.5 rounded-xl border text-xs font-medium ${voiceCaller ? 'bg-[#07090e] border-slate-700 text-[#00e676]' : 'bg-[#07090e] border-slate-800 text-slate-500'}`}
          >
            {t('scorer.voiceCaller')}
          </button>
        </div>
        <button type="button" onClick={handleLaunchTraining} className="py-3 px-6 rounded-xl bg-[#00e676] hover:bg-[#00c864] text-[#07090e] font-black text-sm tracking-wide flex items-center justify-center gap-2">
          <Play className="w-4 h-4 fill-current" />
          <span>{t('training.trainNow')}</span>
        </button>
      </div>

      {completedStats && (
        <MatchPdcStatsModal
          isOpen={showStatsSummary}
          onClose={() => setShowStatsSummary(false)}
          p1Name={selectedProfile?.name || 'Jugador Local'}
          p2Name={currentBot.name}
          stats={completedStats}
        />
      )}
    </section>
  );
};
