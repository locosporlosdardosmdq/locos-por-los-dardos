'use client';

import React, { useState } from 'react';
import { SelectDropdown, CalmCheckboxRow } from '@/components/ui/CalmSelect';
import { CricketMode, GameType } from '@/lib/types';
import { useI18n } from '@/lib/i18n';
import { ChevronDown, ChevronUp, HelpCircle, Settings2 } from 'lucide-react';

interface MatchFormatRulesPanelProps {
  gameType: GameType;
  cricketMode: CricketMode;
  onChangeCricketMode: (mode: CricketMode) => void;
  whiteboardView: boolean;
  onChangeWhiteboardView: (val: boolean) => void;
  distanceType: 'LEGS' | 'SETS';
  onChangeDistanceType: (val: 'LEGS' | 'SETS') => void;
  setsCount: number;
  onChangeSetsCount: (val: number) => void;
  legsCount: number;
  onChangeLegsCount: (val: number) => void;
  startScore: 170 | 301 | 501 | 701;
  onChangeStartScore: (val: 170 | 301 | 501 | 701) => void;
  inputFormat: 'SCORE' | 'DART_BY_DART';
  onChangeInputFormat: (val: 'SCORE' | 'DART_BY_DART') => void;
  doubleOut: boolean;
  onChangeDoubleOut: (val: boolean) => void;
  doubleIn: boolean;
  onChangeDoubleIn: (val: boolean) => void;
  twoClearLegs: boolean;
  onChangeTwoClearLegs: (val: boolean) => void;
  voiceCallerEnabled: boolean;
  onToggleVoiceCaller: () => void;
  soundFxEnabled: boolean;
  onToggleSoundFx: () => void;
}

const SETS_OPTIONS = [
  { value: '1', label: '1 Set' },
  { value: '3', label: 'Best of 3 Sets' },
  { value: '5', label: 'Best of 5 Sets' },
];

const LEGS_OPTIONS = [
  { value: '1', label: 'Best of 1 Leg' },
  { value: '3', label: 'Best of 3 Legs' },
  { value: '5', label: 'Best of 5 Legs' },
  { value: '7', label: 'Best of 7 Legs' },
  { value: '9', label: 'Best of 9 Legs' },
  { value: '11', label: 'Best of 11 Legs' },
];

export const MatchFormatRulesPanel: React.FC<MatchFormatRulesPanelProps> = ({
  gameType,
  cricketMode,
  onChangeCricketMode,
  whiteboardView,
  onChangeWhiteboardView,
  distanceType,
  onChangeDistanceType,
  setsCount,
  onChangeSetsCount,
  legsCount,
  onChangeLegsCount,
  startScore,
  onChangeStartScore,
  inputFormat,
  onChangeInputFormat,
  doubleOut,
  onChangeDoubleOut,
  doubleIn,
  onChangeDoubleIn,
  twoClearLegs,
  onChangeTwoClearLegs,
  voiceCallerEnabled,
  onToggleVoiceCaller,
  soundFxEnabled,
  onToggleSoundFx,
}) => {
  const { t } = useI18n();
  const [showCricketRules, setShowCricketRules] = useState(false);
  const [showAudioPanel, setShowAudioPanel] = useState(false);

  return (
    <div className="space-y-4">
      {gameType === 'CRICKET' && (
        <div className="bg-[#07090e] border border-slate-800 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">{t('scorer.cricketMode')}</span>
            <button
              type="button"
              onClick={() => setShowCricketRules((v) => !v)}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#00e676]" />
              <span>{t('scorer.cricketRules')}</span>
            </button>
          </div>
          <SelectDropdown
            value={cricketMode}
            onChange={(v) => onChangeCricketMode(v as CricketMode)}
            options={[
              { value: 'DEFAULT', label: 'Default (Scoring estándar)', description: 'Suma puntos en sectores abiertos del rival' },
              { value: 'CUT_THROAT', label: 'Cut Throat (Garganta Cortada)', description: 'Penaliza con puntos al rival que no cerró' },
              { value: 'NO_SCORE', label: 'No Score (Solo Marcas)', description: 'Gana quien cierre los 7 sectores primero' },
            ]}
          />
          {showCricketRules && (
            <div className="p-3 rounded-lg bg-[#0f1422] border border-slate-800 text-xs text-slate-300 space-y-1.5">
              <p><strong className="text-white">Sectores 15 al 20 + Bull:</strong> 3 marcas cierran cada sector (Simple=1, Doble=2, Triple=3).</p>
              <p><strong className="text-[#00e676]">Default / Cut Throat / No Score:</strong> suma a favor, carga al rival abierto o compite solo a marcas.</p>
            </div>
          )}
          <CalmCheckboxRow checked={whiteboardView} onChange={onChangeWhiteboardView} label={t('scorer.whiteboard')} />
        </div>
      )}

      <div className="bg-[#07090e] border border-slate-800 rounded-xl p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <SelectDropdown
            label={t('scorer.distanceMode')}
            value={distanceType}
            onChange={(v) => onChangeDistanceType(v as 'LEGS' | 'SETS')}
            options={[
              { value: 'LEGS', label: t('scorer.bestOfLegs') },
              { value: 'SETS', label: t('scorer.bestOfSets') },
            ]}
            size="sm"
          />
          <SelectDropdown
            label="Sets"
            value={String(setsCount)}
            onChange={(v) => onChangeSetsCount(Number(v))}
            options={SETS_OPTIONS}
            disabled={distanceType === 'LEGS'}
            size="sm"
          />
          <SelectDropdown
            label="Legs"
            value={String(legsCount)}
            onChange={(v) => onChangeLegsCount(Number(v))}
            options={LEGS_OPTIONS}
            size="sm"
          />
        </div>

        {gameType === 'X01' && (
          <>
            <div>
              <span className="text-xs font-medium text-slate-300 block mb-1.5">{t('scorer.startScore')}</span>
              <div className="grid grid-cols-4 gap-2">
                {([170, 301, 501, 701] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => onChangeStartScore(sc)}
                    className={`py-2 rounded-lg font-bold text-xs border transition ${
                      startScore === sc
                        ? 'bg-[#0f1422] border-[#00e676] text-[#00e676]'
                        : 'bg-[#0f1422] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {sc}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['SCORE', 'DART_BY_DART'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onChangeInputFormat(fmt)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition ${
                    inputFormat === fmt
                      ? 'bg-[#0f1422] border-slate-600 text-white'
                      : 'bg-[#0f1422] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {fmt === 'SCORE' ? t('scorer.inputScore') : t('scorer.inputDartByDart')}
                </button>
              ))}
            </div>

            <div className="pt-1">
              <CalmCheckboxRow checked={doubleOut} onChange={onChangeDoubleOut} label={t('scorer.doubleOut')} />
              <CalmCheckboxRow checked={doubleIn} onChange={onChangeDoubleIn} label={t('scorer.doubleIn')} />
              <CalmCheckboxRow checked={twoClearLegs} onChange={onChangeTwoClearLegs} label={t('scorer.twoClearLegs')} />
            </div>
          </>
        )}
      </div>

      <div className="bg-[#07090e] border border-slate-800 rounded-xl px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setShowAudioPanel((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-semibold text-slate-300 hover:text-white"
        >
          <span className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-[#00e676]" />
            <span>{t('scorer.audioSection')}</span>
          </span>
          {showAudioPanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showAudioPanel && (
          <div className="mt-2 pt-2 border-t border-slate-800">
            <CalmCheckboxRow checked={voiceCallerEnabled} onChange={() => onToggleVoiceCaller()} label={t('scorer.voiceCaller')} />
            <CalmCheckboxRow checked={soundFxEnabled} onChange={() => onToggleSoundFx()} label={t('scorer.soundFx')} />
          </div>
        )}
      </div>
    </div>
  );
};
