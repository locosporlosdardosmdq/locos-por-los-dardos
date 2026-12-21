'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Tournament } from '@/lib/types';
import {
  assignMatchToClubBoard,
  autoAssignFreeClubBoards,
  getClubBoardStates,
  getQueuedUnassignedMatches,
  patchTournamentBoardInCloud,
  releaseClubBoard,
} from '@/lib/club-boards';
import { CalmCheckboxRow, SelectDropdown } from '@/components/ui/CalmSelect';
import { ClubBoardsQrPosterSheet } from './ClubBoardsQrPosterSheet';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Pause,
  Play,
  QrCode,
  Sparkles,
  Target,
  Tv,
  X,
} from 'lucide-react';

interface ClubBoardsControlPanelProps {
  tournament: Tournament;
  canManage: boolean;
  onTournamentUpdated: (next: Tournament) => void;
  onOpenTvView?: () => void;
}

const BOARD_COUNT_OPTIONS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 24, 32].map((n) => ({
  value: String(n),
  label:
    n === 0
      ? 'Desactivado (sin dianas numeradas)'
      : n === 1
      ? '1 diana (Diana 1)'
      : `${n} dianas (Diana 1 – ${n})`,
}));

export const ClubBoardsControlPanel: React.FC<ClubBoardsControlPanelProps> = ({
  tournament,
  canManage,
  onTournamentUpdated,
  onOpenTvView,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [showQrSheet, setShowQrSheet] = useState(false);
  const [copiedBoard, setCopiedBoard] = useState<number | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const boardsCount = Math.max(0, Number(tournament.boardsCount || 0));
  const boardStates = useMemo(() => getClubBoardStates(tournament), [tournament]);
  const queuedMatches = useMemo(() => getQueuedUnassignedMatches(tournament), [tournament]);

  if (tournament.type === 'ONLINE') return null;
  if (boardsCount === 0 && !canManage) return null;

  const activeOccupiedCount = boardStates.filter((b) => Boolean(b.assignedMatch)).length;
  const freeEnabledCount = boardStates.filter((b) => !b.isDisabled && !b.assignedMatch).length;
  const readyQueueCount = queuedMatches.filter((m) => !m.hasBusyPlayerConflict).length;
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://locosporlosdardos.com.ar';

  const commitUpdate = async (
    optimistic: Tournament,
    patchPayload: Parameters<typeof patchTournamentBoardInCloud>[1]
  ) => {
    onTournamentUpdated(optimistic);
    setIsBusy(true);
    const cloud = await patchTournamentBoardInCloud(tournament.id, patchPayload);
    if (cloud) onTournamentUpdated(cloud);
    setIsBusy(false);
  };

  const handleChangeBoardsCount = async (val: string) => {
    const nextCount = Math.max(0, Number(val));
    const nextAuto = nextCount > 0 ? (tournament.autoAssignBoards ?? true) : false;
    await commitUpdate(
      { ...tournament, boardsCount: nextCount, autoAssignBoards: nextAuto },
      { action: 'UPDATE_BOARDS_CONFIG', boardsCount: nextCount, autoAssignBoards: nextAuto }
    );
  };

  const handleToggleAutoAssign = async (checked: boolean) => {
    let optimistic: Tournament = { ...tournament, autoAssignBoards: checked };
    if (checked) optimistic = autoAssignFreeClubBoards(optimistic);
    await commitUpdate(optimistic, {
      action: 'UPDATE_BOARDS_CONFIG',
      boardsCount,
      autoAssignBoards: checked,
    });
    if (checked) {
      const cloud = await patchTournamentBoardInCloud(tournament.id, { action: 'AUTO_ASSIGN_BOARDS' });
      if (cloud) onTournamentUpdated(cloud);
    }
  };

  const handleToggleDisableBoard = async (boardNum: number) => {
    const set = new Set(tournament.disabledBoards || []);
    if (set.has(boardNum)) set.delete(boardNum);
    else set.add(boardNum);
    const nextDisabled = Array.from(set).sort((a, b) => a - b);
    const base = nextDisabled.includes(boardNum) ? releaseClubBoard(tournament, boardNum) : tournament;
    await commitUpdate(
      { ...base, disabledBoards: nextDisabled },
      { action: 'UPDATE_BOARDS_CONFIG', disabledBoards: nextDisabled }
    );
  };

  const handleCopyBoardLink = (boardNum: number) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(`${origin}/torneos/${encodeURIComponent(tournament.id)}/diana/${boardNum}`);
      setCopiedBoard(boardNum);
      setTimeout(() => setCopiedBoard(null), 1800);
    }
  };

  return (
    <section className="bg-[#0b0f19] border border-slate-800 rounded-2xl">
      <div
        className={`px-4 py-3 bg-[#0f1422] flex flex-wrap items-center justify-between gap-3 ${
          expanded ? 'rounded-t-2xl border-b border-slate-800/80' : 'rounded-2xl'
        }`}
      >
        <button type="button" onClick={() => setExpanded((v) => !v)} className="flex items-center gap-2.5 text-left">
          <span className="p-1.5 rounded-lg bg-[#00e676]/15 border border-[#00e676]/30 text-[#00e676]">
            <Target className="w-4 h-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-white">
                Pistas del Club {boardsCount > 0 ? `(Diana 1 a ${boardsCount})` : '(Dianas en sala)'}
              </span>
              {boardsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                  {activeOccupiedCount} ocupadas • {freeEnabledCount} libres
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              {boardsCount > 0
                ? `${readyQueueCount} cruces listos para llamar • QR fijo /diana/1..${boardsCount}`
                : 'Activa la numeración de dianas físicas para llamado en TV 32" y tablets QR.'}
            </p>
          </div>
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-400 ml-1" /> : <ChevronDown className="w-4 h-4 text-slate-400 ml-1" />}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && boardsCount > 0 && (
            <>
              <button
                type="button"
                disabled={isBusy || freeEnabledCount === 0 || readyQueueCount === 0}
                onClick={() => commitUpdate(autoAssignFreeClubBoards(tournament), { action: 'AUTO_ASSIGN_BOARDS' })}
                className="px-3 py-1.5 rounded-lg bg-[#00e676] hover:bg-[#00c853] disabled:opacity-40 text-[#07090e] font-bold text-xs flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-asignar libres</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQrSheet((v) => !v)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  showQrSheet ? 'bg-slate-800 text-white border-slate-600' : 'bg-[#07090e] hover:bg-slate-800/80 text-slate-300 border-slate-800'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 text-[#00e676]" />
                <span>Carteles QR ({boardsCount})</span>
              </button>
            </>
          )}
          {boardsCount > 0 && onOpenTvView && (
            <button
              type="button"
              onClick={onOpenTvView}
              className="px-3 py-1.5 rounded-lg bg-[#07090e] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 flex items-center gap-1.5 transition-colors"
            >
              <Tv className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden sm:inline">TV 32&quot;</span>
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="p-4 space-y-4">
          {canManage && (
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-slate-800/80">
              <div className="w-full sm:w-64">
                <SelectDropdown
                  label="Cantidad de dianas habilitadas"
                  size="sm"
                  searchable={false}
                  value={String(boardsCount)}
                  onChange={handleChangeBoardsCount}
                  options={BOARD_COUNT_OPTIONS}
                />
              </div>
              {boardsCount > 0 && (
                <div className="flex-1">
                  <CalmCheckboxRow
                    checked={Boolean(tournament.autoAssignBoards)}
                    onChange={handleToggleAutoAssign}
                    label="Llamado automático continuo al finalizar cada partido"
                  />
                </div>
              )}
            </div>
          )}

          {boardsCount > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {boardStates.map((b) => {
                const match = b.assignedMatch;
                const isLive = match?.status === 'LIVE';
                const matchOptions = [
                  { value: '', label: 'Asignar cruce disponible...' },
                  ...queuedMatches.map((qm) => ({
                    value: qm.id,
                    label: `${qm.player1.name} vs ${qm.player2.name}`,
                    description: `${qm.stageLabel}${qm.hasBusyPlayerConflict ? ' • Jugador en otra diana' : ''}`,
                    disabled: qm.hasBusyPlayerConflict,
                  })),
                ];

                return (
                  <div
                    key={b.boardNumber}
                    className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                      b.isDisabled
                        ? 'bg-[#07090e] border-slate-800/60 opacity-60'
                        : match
                        ? 'bg-[#0f1422] border-[#00e676]/45'
                        : 'bg-[#0f1422]/70 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 text-white font-bold text-xs border border-slate-700">
                          DIANA {b.boardNumber}
                        </span>
                        {b.isDisabled ? (
                          <span className="text-[10px] font-semibold text-slate-500">Pausada</span>
                        ) : match ? (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                              isLive
                                ? 'bg-[#00e676]/15 text-[#00e676] border border-[#00e676]/30'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-[#00e676] animate-pulse' : 'bg-amber-400'}`} />
                            {isLive ? 'EN JUEGO' : 'LLAMADO'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">Libre</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <Link
                          href={`/torneos/${encodeURIComponent(tournament.id)}/diana/${b.boardNumber}`}
                          target="_blank"
                          title={`Abrir tablet de Diana ${b.boardNumber}`}
                          className="p-1 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        {canManage && !match && (
                          <button
                            type="button"
                            onClick={() => handleToggleDisableBoard(b.boardNumber)}
                            title={b.isDisabled ? 'Reactivar diana' : 'Pausar diana'}
                            className="p-1 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                          >
                            {b.isDisabled ? <Play className="w-3.5 h-3.5 text-[#00e676]" /> : <Pause className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </div>

                    {match ? (
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                          {match.stageLabel} • 1º a {match.legTarget}L
                        </div>
                        <div className="bg-[#07090e] border border-slate-800 rounded-lg px-2.5 py-1.5 space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-white truncate">{match.player1.name}</span>
                            <span className="font-mono font-bold text-[#00e676]">{match.scoreP1}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-white truncate">{match.player2.name}</span>
                            <span className="font-mono font-bold text-[#00e676]">{match.scoreP2}</span>
                          </div>
                        </div>
                        {canManage && (
                          <div className="flex items-center justify-between pt-1">
                            <button
                              type="button"
                              onClick={() => handleCopyBoardLink(b.boardNumber)}
                              className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
                            >
                              {copiedBoard === b.boardNumber ? (
                                <><Check className="w-3 h-3 text-[#00e676]" /><span className="text-[#00e676]">Copiado</span></>
                              ) : (
                                <><Copy className="w-3 h-3" /><span>Link pista</span></>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                commitUpdate(releaseClubBoard(tournament, b.boardNumber), {
                                  action: 'RELEASE_BOARD',
                                  boardNumber: b.boardNumber,
                                })
                              }
                              className="text-[11px] text-slate-400 hover:text-red-400 flex items-center gap-1"
                            >
                              <X className="w-3 h-3" />
                              <span>Liberar</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ) : canManage && !b.isDisabled ? (
                      <SelectDropdown
                        size="sm"
                        value=""
                        onChange={(mId) => {
                          if (!mId) return;
                          commitUpdate(assignMatchToClubBoard(tournament, mId, b.boardNumber), {
                            action: 'ASSIGN_BOARD',
                            boardNumber: b.boardNumber,
                            matchId: mId,
                          });
                        }}
                        options={matchOptions}
                        placeholder="Asignar cruce disponible..."
                      />
                    ) : (
                      <p className="text-xs text-slate-500 py-2">
                        {b.isDisabled ? 'Fuera de servicio temporal' : 'Sin partido asignado'}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {showQrSheet && boardsCount > 0 && (
            <ClubBoardsQrPosterSheet
              tournamentId={tournament.id}
              associationSlug={tournament.associationSlug}
              venueName={tournament.venueName}
              boardStates={boardStates}
            />
          )}
        </div>
      )}
    </section>
  );
};
