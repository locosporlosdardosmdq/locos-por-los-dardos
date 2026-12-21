'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Award, Crown, Flame, Medal, Sparkles, Target, Trophy, Zap } from 'lucide-react';
import {
  BadgeTone,
  PlayerBadgeId,
  PlayerBadgeSnapshotInput,
  computeCohortRecordLeaders,
  getBestLeg501DO,
  getBestSet501DO,
  getOfficialCompetition180s,
  getPlayerBadges,
  getTotalTonPlusCount,
  resolvePodiumSummary,
} from '@/lib/player-badges';

const TONE_STYLES: Record<BadgeTone, { pinBg: string; cardBorder: string; iconBox: string; metricText: string }> = {
  GOLD: {
    pinBg: 'bg-gradient-to-b from-[#2b2108] to-[#120e04] border-amber-400/70 text-amber-200',
    cardBorder: 'border-amber-500/35 bg-[#0c101a]',
    iconBox: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
    metricText: 'text-amber-300',
  },
  CRIMSON: {
    pinBg: 'bg-gradient-to-b from-[#2a0d12] to-[#130608] border-rose-400/60 text-rose-200',
    cardBorder: 'border-rose-500/30 bg-[#0c101a]',
    iconBox: 'bg-rose-500/15 border-rose-400/35 text-rose-300',
    metricText: 'text-rose-300',
  },
  EMERALD: {
    pinBg: 'bg-gradient-to-b from-[#08261a] to-[#04120c] border-emerald-400/60 text-emerald-200',
    cardBorder: 'border-emerald-500/30 bg-[#0c101a]',
    iconBox: 'bg-emerald-500/15 border-emerald-400/35 text-[#00e676]',
    metricText: 'text-[#00e676]',
  },
  PLATINUM: {
    pinBg: 'bg-gradient-to-b from-[#1e2636] to-[#0d121c] border-slate-300/60 text-slate-100',
    cardBorder: 'border-slate-600/50 bg-[#0c101a]',
    iconBox: 'bg-slate-400/15 border-slate-400/35 text-slate-200',
    metricText: 'text-slate-200',
  },
  STEEL: {
    pinBg: 'bg-gradient-to-b from-[#171e2c] to-[#0b0f18] border-slate-500/60 text-slate-200',
    cardBorder: 'border-slate-800 bg-[#0c101a]',
    iconBox: 'bg-slate-800 border-slate-700 text-slate-300',
    metricText: 'text-slate-300',
  },
};

function renderBadgeIcon(id: PlayerBadgeId, className = 'w-3.5 h-3.5') {
  if (id === 'REIGNING_NATIONAL_CHAMPION') return <Crown className={className} />;
  if (id === 'KING_180_OFFICIAL' || id === 'KING_180_APP') return <Flame className={className} />;
  if (id === 'TON_PLUS_MACHINE') return <Target className={className} />;
  if (id === 'LIGHTNING_LEG_501' || id === 'LIGHTNING_SET_501') return <Zap className={className} />;
  if (id === 'TOURNAMENT_TITLES') return <Trophy className={className} />;
  return <Medal className={className} />;
}

export const PlayerCardFrontPins: React.FC<{
  player: PlayerBadgeSnapshotInput;
  cohort?: PlayerBadgeSnapshotInput[];
  maxPins?: number;
}> = ({ player, cohort, maxPins = 3 }) => {
  const pins = useMemo(
    () => getPlayerBadges(player, cohort && cohort.length > 0 ? cohort : [player]).slice(0, maxPins),
    [player, cohort, maxPins]
  );
  if (pins.length === 0) return null;

  return (
    <div
      className="absolute left-[10.5%] top-[36.5%] z-20 flex flex-col gap-1 pointer-events-auto"
      onClick={(e) => e.stopPropagation()}
    >
      {pins.map((pin) => {
        const st = TONE_STYLES[pin.tone];
        return (
          <div key={pin.id} className="relative group/pin">
            <div
              title={`${pin.title} — ${pin.metricLabel}`}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border shadow-md backdrop-blur-sm text-[9px] font-extrabold tracking-tight uppercase select-none ${st.pinBg}`}
            >
              {renderBadgeIcon(pin.id, 'w-2.5 h-2.5 flex-shrink-0')}
              <span className="leading-none whitespace-nowrap">{pin.shortLabel}</span>
            </div>
            <div className="pointer-events-none opacity-0 group-hover/pin:opacity-100 transition-opacity duration-150 absolute left-0 bottom-full mb-1.5 w-52 p-2 rounded-lg bg-[#07090e] border border-slate-700 shadow-2xl z-40 text-left">
              <div className="text-[10px] font-bold text-white leading-tight">{pin.title}</div>
              <div className={`text-[10px] font-mono font-semibold mt-0.5 ${st.metricText}`}>{pin.metricLabel}</div>
              <div className="text-[9px] text-slate-400 leading-snug mt-0.5">{pin.description}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const PlayerDetailBadgesSection: React.FC<{
  player: PlayerBadgeSnapshotInput;
  cohort?: PlayerBadgeSnapshotInput[];
}> = ({ player, cohort }) => {
  const activeCohort = cohort && cohort.length > 0 ? cohort : [player];
  const badges = useMemo(() => getPlayerBadges(player, activeCohort), [player, activeCohort]);
  const podiums = useMemo(() => resolvePodiumSummary(player), [player]);
  const app180 = Number(player.stats?.count180s ?? player.count180s ?? 0);
  const off180 = getOfficialCompetition180s(player);
  const tonPlus = getTotalTonPlusCount(player);
  const bestLeg = getBestLeg501DO(player);
  const bestSet = getBestSet501DO(player);

  return (
    <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/90 pb-3">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-[#00e676]" />
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
            Insignias, Récords &amp; Medallero Oficial
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-300 font-semibold">1° Oro: {podiums.gold}</span>
          <span className="px-2 py-0.5 rounded-md bg-slate-400/10 border border-slate-500/30 text-slate-200 font-semibold">2° Plata: {podiums.silver}</span>
          <span className="px-2 py-0.5 rounded-md bg-orange-500/10 border border-orange-500/30 text-orange-300 font-semibold">3° Bronce: {podiums.bronze}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
        {[
          { label: '180s App / Ofic.', val: `${app180} / ${off180}`, color: 'text-white' },
          { label: 'Máquina 100+', val: String(tonPlus), color: 'text-white' },
          { label: 'Mejor Leg 501 DO', val: bestLeg > 0 ? `${bestLeg} dardos` : '—', color: 'text-[#00e676]' },
          { label: 'Mejor Set 501 DO', val: bestSet > 0 ? `${bestSet} dardos` : '—', color: 'text-[#00e676]' },
          { label: 'Títulos Oficiales', val: String(podiums.gold), color: 'text-amber-300' },
        ].map((item) => (
          <div key={item.label} className="bg-[#0f1422] border border-slate-800/90 rounded-xl p-2.5">
            <span className="text-[10px] text-slate-400 uppercase block">{item.label}</span>
            <span className={`text-sm font-mono font-bold mt-0.5 block ${item.color}`}>{item.val}</span>
          </div>
        ))}
      </div>

      {badges.length === 0 ? (
        <div className="p-3.5 rounded-xl bg-[#0f1422] border border-slate-800/80 text-xs text-slate-400 text-center">
          Sin insignias activas todavía. Disputa partidas oficiales 501 DO y torneos para desbloquear récords y distinciones.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {badges.map((b) => {
            const st = TONE_STYLES[b.tone];
            return (
              <div key={b.id} className={`p-3 rounded-xl border flex items-start gap-3 ${st.cardBorder}`}>
                <div className={`w-9 h-9 rounded-lg border flex items-center justify-center flex-shrink-0 ${st.iconBox}`}>
                  {renderBadgeIcon(b.id, 'w-4 h-4')}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{b.title}</span>
                    {b.isTransferable && (
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 whitespace-nowrap">
                        Líder activo
                      </span>
                    )}
                  </div>
                  <div className={`text-xs font-mono font-semibold mt-0.5 ${st.metricText}`}>{b.metricLabel}</div>
                  <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{b.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const GlobalLeaderboardBadgesShowcase: React.FC<{ players: PlayerBadgeSnapshotInput[] }> = ({ players }) => {
  const cards = useMemo(() => {
    const l = computeCohortRecordLeaders(players);
    const pick = (fn: (p: PlayerBadgeSnapshotInput) => boolean) => players.filter(fn);
    const maxTitles = players.reduce((m, p) => Math.max(m, resolvePodiumSummary(p).gold), 0);
    const nat = pick((p) => Boolean(p.isReigningNationalChampion));

    return [
      { id: 'REIGNING_NATIONAL_CHAMPION' as PlayerBadgeId, title: 'Último Campeón Nacional', subtitle: 'Insignia dorada transferible', tone: 'GOLD' as BadgeTone, metric: nat[0]?.reigningNationalTitle || 'Pendiente', holders: nat },
      { id: 'KING_180_OFFICIAL' as PlayerBadgeId, title: 'Rey de 180s Oficiales', subtitle: 'Exclusivo torneos y ligas', tone: 'CRIMSON' as BadgeTone, metric: l.maxOfficial180s > 0 ? `${l.maxOfficial180s} x 180` : 'Vacante', holders: l.maxOfficial180s > 0 ? pick((p) => getOfficialCompetition180s(p) === l.maxOfficial180s) : [] },
      { id: 'KING_180_APP' as PlayerBadgeId, title: 'Rey de 180s (App)', subtitle: 'Partidas PvP globales', tone: 'CRIMSON' as BadgeTone, metric: l.maxApp180s > 0 ? `${l.maxApp180s} x 180` : 'Vacante', holders: l.maxApp180s > 0 ? pick((p) => Number(p.stats?.count180s ?? p.count180s ?? 0) === l.maxApp180s) : [] },
      { id: 'TON_PLUS_MACHINE' as PlayerBadgeId, title: 'Máquina de 100+ (Ton+)', subtitle: 'Rondas 100+ • 140+ • 180s', tone: 'PLATINUM' as BadgeTone, metric: l.maxTonPlus > 0 ? `${l.maxTonPlus} visitas` : 'Vacante', holders: l.maxTonPlus > 0 ? pick((p) => getTotalTonPlusCount(p) === l.maxTonPlus) : [] },
      { id: 'LIGHTNING_LEG_501' as PlayerBadgeId, title: 'Cierre Relámpago (Leg)', subtitle: 'Menor dardos en 501 DO', tone: 'EMERALD' as BadgeTone, metric: l.minBestLeg501 > 0 ? `${l.minBestLeg501} dardos` : 'Vacante', holders: l.minBestLeg501 > 0 ? pick((p) => getBestLeg501DO(p) === l.minBestLeg501) : [] },
      { id: 'LIGHTNING_SET_501' as PlayerBadgeId, title: 'Cierre Relámpago (Set)', subtitle: 'Menor dardos por Set 501 DO', tone: 'EMERALD' as BadgeTone, metric: l.minBestSet501 > 0 ? `${l.minBestSet501} dardos` : 'Vacante', holders: l.minBestSet501 > 0 ? pick((p) => getBestSet501DO(p) === l.minBestSet501) : [] },
      { id: 'TOURNAMENT_TITLES' as PlayerBadgeId, title: 'Máximo Campeón Oficial', subtitle: 'Títulos y podios (1°/2°/3°)', tone: 'GOLD' as BadgeTone, metric: maxTitles > 0 ? `${maxTitles} ${maxTitles === 1 ? 'torneo' : 'torneos'}` : 'Vacante', holders: maxTitles > 0 ? pick((p) => resolvePodiumSummary(p).gold === maxTitles) : [] },
    ];
  }, [players]);

  return (
    <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
        <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0" />
        <div>
          <h2 className="text-sm font-bold text-white">Cuadro de Insignias &amp; Récords Transferibles de la Plataforma</h2>
          <p className="text-xs text-slate-400">Distinciones dinámicas auditadas sobre partidas 501 Double Out, ligas y torneos oficiales.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c) => {
          const st = TONE_STYLES[c.tone];
          const primary = c.holders[0];
          const extra = Math.max(0, c.holders.length - 1);
          return (
            <div key={c.id} className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${st.cardBorder}`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-lg border flex items-center justify-center flex-shrink-0 ${st.iconBox}`}>
                  {renderBadgeIcon(c.id, 'w-4 h-4')}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{c.title}</div>
                  <div className="text-[10px] text-slate-400 truncate">{c.subtitle}</div>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  {primary ? (
                    <Link href={`/jugadores/${encodeURIComponent(primary.id)}`} className="text-xs font-bold text-slate-100 hover:text-[#00e676] transition-colors truncate block">
                      {primary.nickname || primary.fullName || primary.name}
                      {extra > 0 ? ` +${extra}` : ''}
                    </Link>
                  ) : (
                    <span className="text-xs text-slate-500">Sin poseedor aún</span>
                  )}
                </div>
                <span className={`text-xs font-mono font-bold whitespace-nowrap ${st.metricText}`}>{c.metric}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
