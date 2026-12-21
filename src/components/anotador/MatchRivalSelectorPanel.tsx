'use client';

import React, { useMemo, useState } from 'react';
import { SelectDropdown, CalmCheckboxRow } from '@/components/ui/CalmSelect';
import {
  AdaptiveBotLevel,
  ParticipantPlayer,
  PlayerProfile,
} from '@/lib/types';
import {
  buildBotParticipant,
  clampBotLevel,
  getAdaptiveBotSelectOptions,
} from '@/lib/adaptive-bot';
import { useI18n } from '@/lib/i18n';
import { Bot, Check, UserPlus, Users } from 'lucide-react';

interface MatchRivalSelectorPanelProps {
  currentPlayer: ParticipantPlayer;
  communityPlayers: PlayerProfile[];
  allowBot?: boolean;
  onSelectPlayer: (player: ParticipantPlayer) => void;
  onClose: () => void;
}

type RivalSourceTab = 'BOT' | 'COMMUNITY' | 'GUEST';

export const MatchRivalSelectorPanel: React.FC<MatchRivalSelectorPanelProps> = ({
  currentPlayer,
  communityPlayers,
  allowBot = true,
  onSelectPlayer,
  onClose,
}) => {
  const { locale, t } = useI18n();

  const initialTab: RivalSourceTab = currentPlayer.isBot && allowBot
    ? 'BOT'
    : currentPlayer.id?.startsWith('guest-')
    ? 'GUEST'
    : 'COMMUNITY';

  const [tab, setTab] = useState<RivalSourceTab>(initialTab);
  const [botLevel, setBotLevel] = useState<AdaptiveBotLevel>(
    clampBotLevel(currentPlayer.botLevel || 4)
  );
  const [botAdaptive, setBotAdaptive] = useState<boolean>(
    currentPlayer.botAdaptive ?? true
  );
  const [guestName, setGuestName] = useState<string>(
    currentPlayer.id?.startsWith('guest-') ? currentPlayer.name : ''
  );

  const botOptions = useMemo(() => getAdaptiveBotSelectOptions(locale), [locale]);

  const communityOptions = useMemo(
    () =>
      communityPlayers.map((p) => ({
        value: p.id,
        label: `${p.fullName || p.nickname} (@${p.nickname})`,
        description: `${p.estimatedAvg.toFixed(1)} AVG • ${p.category}`,
      })),
    [communityPlayers]
  );

  const handleApplyBot = (nextLevel: AdaptiveBotLevel, nextAdaptive: boolean) => {
    setBotLevel(nextLevel);
    setBotAdaptive(nextAdaptive);
    onSelectPlayer(buildBotParticipant(nextLevel, nextAdaptive, locale));
  };

  const handlePickCommunity = (playerId: string) => {
    const found = communityPlayers.find((p) => p.id === playerId);
    if (!found) return;
    onSelectPlayer({
      id: found.id,
      name: found.fullName || found.nickname,
      nickname: found.nickname,
      avatarUrl: found.avatarUrl || found.photoUrl,
      isBot: false,
    });
    onClose();
  };

  const handleApplyGuest = () => {
    const trimmed = guestName.trim();
    if (!trimmed) return;
    onSelectPlayer({
      id: `guest-${Date.now()}`,
      name: trimmed,
      nickname: trimmed,
      isBot: false,
    });
    onClose();
  };

  return (
    <div className="mt-2.5 pt-3 border-t border-slate-800 space-y-3">
      {/* Pestañas sobrias en 1 línea (0 modales) */}
      <div
        className={`grid ${
          allowBot ? 'grid-cols-3' : 'grid-cols-2'
        } gap-1.5 bg-[#07090e] p-1 rounded-lg border border-slate-800`}
      >
        {allowBot && (
          <button
            type="button"
            onClick={() => {
              setTab('BOT');
              handleApplyBot(botLevel, botAdaptive);
            }}
            className={`py-1.5 px-2 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              tab === 'BOT'
                ? 'bg-[#0f1422] border border-slate-700 text-[#00e676]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span className="truncate">{t('scorer.rivalBot')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setTab('COMMUNITY')}
          className={`py-1.5 px-2 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            tab === 'COMMUNITY'
              ? 'bg-[#0f1422] border border-slate-700 text-[#00e676]'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span className="truncate">{t('scorer.rivalCommunity')}</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('GUEST')}
          className={`py-1.5 px-2 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            tab === 'GUEST'
              ? 'bg-[#0f1422] border border-slate-700 text-[#00e676]'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span className="truncate">{t('scorer.rivalGuest')}</span>
        </button>
      </div>

      {/* Contenido de cada fuente inline */}
      {tab === 'BOT' && allowBot && (
        <div className="space-y-2 bg-[#07090e] border border-slate-800 rounded-xl p-3">
          <SelectDropdown
            label={t('training.botLevelLabel')}
            value={String(botLevel)}
            onChange={(val) => handleApplyBot(clampBotLevel(Number(val)), botAdaptive)}
            options={botOptions}
            searchable={false}
            size="sm"
          />
          <CalmCheckboxRow
            checked={botAdaptive}
            onChange={(checked) => handleApplyBot(botLevel, checked)}
            label={t('scorer.botAdaptiveToggle')}
          />
        </div>
      )}

      {tab === 'COMMUNITY' && (
        <div className="bg-[#07090e] border border-slate-800 rounded-xl p-3">
          <SelectDropdown
            value={currentPlayer.isBot ? '' : currentPlayer.id}
            onChange={handlePickCommunity}
            options={communityOptions}
            searchable={true}
            placeholder="Seleccionar jugador registrado..."
            searchPlaceholder="Buscar por nombre o apodo..."
            size="sm"
          />
        </div>
      )}

      {tab === 'GUEST' && (
        <div className="flex items-center gap-2 bg-[#07090e] border border-slate-800 rounded-xl p-2.5">
          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleApplyGuest()}
            placeholder={t('scorer.guestPlaceholder')}
            className="flex-1 h-9 rounded-lg bg-[#0f1422] border border-slate-700 px-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00e676]"
          />
          <button
            type="button"
            onClick={handleApplyGuest}
            className="h-9 px-3 rounded-lg bg-[#00e676] text-[#07090e] text-xs font-bold flex items-center gap-1 flex-shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{t('scorer.useGuest')}</span>
          </button>
        </div>
      )}
    </div>
  );
};
