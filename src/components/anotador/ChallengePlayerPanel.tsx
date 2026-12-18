'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { MatchConfig, ParticipantPlayer, PlayerProfile } from '@/lib/types';
import { OnlineRoom } from '@/lib/online-rooms';
import { hostPeerRoom, setActiveWebRtcHandler } from '@/lib/webrtc-room';
import { CANONICAL_PLAYERS } from '@/lib/players-data';
import { Swords, Loader2, X, Search, AlertCircle } from 'lucide-react';

interface ChallengePlayerPanelProps {
  localPlayer: ParticipantPlayer;
  communityPlayers: PlayerProfile[];
  currentMatchConfig: MatchConfig;
  onRoomReady: (room: OnlineRoom, localPlayerIndex: 0 | 1) => void;
  initialTargetId?: string;
}

interface CandidateRival {
  id: string;
  fullName: string;
  nickname: string;
  city: string;
  club: string;
  avg: number;
  category: string;
  photoUrl?: string;
}

export const ChallengePlayerPanel: React.FC<ChallengePlayerPanelProps> = ({
  localPlayer,
  communityPlayers,
  currentMatchConfig,
  onRoomReady,
  initialTargetId,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(Boolean(initialTargetId));
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sendingTargetId, setSendingTargetId] = useState<string | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<{
    id: string;
    roomCode: string;
    targetName: string;
    targetNickname: string;
    status: 'WAITING' | 'DECLINED';
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Unificar padrón de la nube + respaldo canónico deduplicado, excluyendo al usuario local
  const allCandidates: CandidateRival[] = useMemo(() => {
    const map = new Map<string, CandidateRival>();
    const localNick = (localPlayer.nickname || '').trim().toLowerCase();
    const localName = (localPlayer.name || '').trim().toLowerCase();

    for (const p of communityPlayers) {
      const pNick = (p.nickname || '').trim().toLowerCase();
      const pName = (p.fullName || '').trim().toLowerCase();
      if (
        p.id === localPlayer.id ||
        (localNick && pNick === localNick) ||
        (localName && pName === localName)
      ) {
        continue;
      }
      const key = pNick || p.id;
      const realPhoto =
        p.photoUrl && !p.photoUrl.includes('/logos/logo-mdq')
          ? p.photoUrl
          : p.avatarUrl && !p.avatarUrl.includes('/logos/logo-mdq')
          ? p.avatarUrl
          : undefined;
      map.set(key, {
        id: p.id,
        fullName: p.fullName || p.nickname || 'Jugador',
        nickname: p.nickname || p.fullName || 'Jugador',
        city: p.city || 'Argentina',
        club: p.club || 'Darderos MDQ',
        avg: Number(p.stats?.overallAvg || p.estimatedAvg || 45),
        category: p.category || 'INTERMEDIA',
        photoUrl: realPhoto,
      });
    }

    // Si la consulta en la nube aún está cargando o trajo pocos registros, completar con el padrón canónico activo
    if (map.size === 0) {
      for (const c of CANONICAL_PLAYERS) {
        const cNick = (c.nickname || '').trim().toLowerCase();
        const cName = (c.name || '').trim().toLowerCase();
        if (
          c.id === localPlayer.id ||
          (localNick && cNick === localNick) ||
          (localName && cName === localName)
        ) {
          continue;
        }
        const key = cNick || c.id;
        if (!map.has(key)) {
          map.set(key, {
            id: c.id,
            fullName: c.name,
            nickname: c.nickname,
            city: c.city || 'Mar del Plata',
            club: c.club || 'Darderos MDQ',
            avg: Number(c.avg || 45),
            category: c.category || 'INTERMEDIA',
            photoUrl:
              c.photoUrl && !c.photoUrl.includes('/logos/logo-mdq') ? c.photoUrl : undefined,
          });
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => b.avg - a.avg);
  }, [communityPlayers, localPlayer.id, localPlayer.name, localPlayer.nickname]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allCandidates;
    return allCandidates.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.nickname.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.club.toLowerCase().includes(q)
    );
  }, [allCandidates, searchQuery]);

  // Sondeo mientras se espera que el jugador desafiado acepte y entre a la sala
  useEffect(() => {
    if (!activeChallenge || activeChallenge.status !== 'WAITING') return;

    const timer = setInterval(async () => {
      try {
        const [roomRes, chalRes] = await Promise.all([
          fetch(`/api/salas?codigo=${encodeURIComponent(activeChallenge.roomCode)}`),
          fetch(`/api/desafios?challengeId=${encodeURIComponent(activeChallenge.id)}`),
        ]);

        if (roomRes.ok) {
          const roomData = await roomRes.json();
          if (roomData?.success && roomData.room?.status === 'PLAYING' && roomData.room.player2) {
            clearInterval(timer);
            setIsOpen(false);
            onRoomReady(roomData.room, 0);
            return;
          }
        }

        if (chalRes.ok) {
          const chalData = await chalRes.json();
          if (chalData?.challenge?.status === 'DECLINED') {
            setActiveChallenge((prev) => (prev ? { ...prev, status: 'DECLINED' } : null));
            clearInterval(timer);
          }
        }
      } catch {}
    }, 2000);

    return () => clearInterval(timer);
  }, [activeChallenge, onRoomReady]);

  const handleSendChallenge = async (target: CandidateRival) => {
    setErrorMsg(null);

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      Notification.requestPermission().catch(() => {});
    }

    setSendingTargetId(target.id);
    try {
      const configWithTarget: MatchConfig = {
        ...currentMatchConfig,
        player2: {
          id: target.id,
          name: target.fullName,
          nickname: target.nickname,
          avatarUrl: target.photoUrl || '/logos/logo-mdq.png',
        },
        player2Name: target.fullName,
      };

      const roomRes = await fetch('/api/salas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE',
          hostPlayer: localPlayer,
          config: configWithTarget,
        }),
      });
      const roomData = await roomRes.json();
      if (!roomData?.success || !roomData.room) {
        setErrorMsg(roomData?.error || 'No se pudo crear la sala online para el desafío.');
        setSendingTargetId(null);
        return;
      }

      const code: string = roomData.room.code;

      hostPeerRoom(
        code,
        localPlayer,
        configWithTarget,
        (readyRoom) => {
          setIsOpen(false);
          onRoomReady(readyRoom, 0);
        },
        () => {},
        () => {}
      )
        .then((handler) => setActiveWebRtcHandler(handler))
        .catch(() => {});

      const chalRes = await fetch('/api/desafios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE',
          challengerId: localPlayer.id,
          challengerName: localPlayer.name,
          challengerNickname: localPlayer.nickname,
          targetId: target.id,
          targetName: target.fullName,
          targetNickname: target.nickname,
          roomCode: code,
          gameType: configWithTarget.gameType,
          startingScore: configWithTarget.startingScore,
          bestOfLegs: configWithTarget.bestOfLegs,
        }),
      });
      const chalData = await chalRes.json();
      if (!chalData?.success || !chalData.challenge) {
        setErrorMsg('No se pudo enviar la notificación al jugador seleccionado.');
        setSendingTargetId(null);
        return;
      }

      setActiveChallenge({
        id: chalData.challenge.id,
        roomCode: code,
        targetName: target.fullName,
        targetNickname: target.nickname,
        status: 'WAITING',
      });
    } catch {
      setErrorMsg('Error de conexión al enviar el desafío.');
    } finally {
      setSendingTargetId(null);
    }
  };

  const handleCancelChallenge = () => {
    if (activeChallenge) {
      fetch('/api/desafios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESPOND',
          challengeId: activeChallenge.id,
          status: 'CANCELLED',
        }),
      }).catch(() => {});
    }
    setActiveChallenge(null);
  };

  const closeModal = () => {
    if (activeChallenge && activeChallenge.status === 'WAITING') {
      handleCancelChallenge();
    }
    setIsOpen(false);
    setErrorMsg(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full py-3 px-4 rounded-2xl bg-[#0f1422] hover:bg-slate-800/80 border border-amber-500/40 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-colors"
      >
        <Swords className="w-4 h-4 text-amber-400" />
        <span>DESAFIAR A UN JUGADOR (NOTIFICACIÓN DIRECTA)</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-[#0b0f19] border border-slate-700/90 rounded-2xl shadow-2xl flex flex-col max-h-[88vh]">
            {/* Cabecera del Modal */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-lg bg-amber-500/15 text-amber-400">
                  <Swords className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    Desafiar a un jugador
                  </h3>
                  <p className="text-xs text-slate-400">
                    {currentMatchConfig.gameType === 'CRICKET'
                      ? 'Cricket Oficial'
                      : `${currentMatchConfig.startingScore} Doble Out`}{' '}
                    • Mejor de {currentMatchConfig.bestOfLegs} legs
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Contenido */}
            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {!activeChallenge ? (
                <>
                  {/* Buscador amplio y siempre visible */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar jugador por nombre, apodo o ciudad..."
                      autoFocus
                      className="w-full h-10 rounded-lg bg-[#0f1422] border border-slate-800 focus:border-slate-500 pl-10 pr-3 text-sm text-white placeholder-slate-500 focus:outline-none"
                    />
                  </div>

                  {/* Lista completa scrollable de jugadores */}
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70 border border-slate-800 rounded-xl bg-[#0f1422]/60">
                    {filteredCandidates.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        No se encontraron jugadores con esa búsqueda.
                      </div>
                    ) : (
                      filteredCandidates.map((rival) => {
                        const isBusy = sendingTargetId === rival.id;
                        return (
                          <div
                            key={rival.id}
                            className="p-3 flex items-center justify-between gap-3 hover:bg-slate-800/40 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-[#07090e] border border-slate-700 overflow-hidden flex items-center justify-center flex-shrink-0 text-xs font-bold text-slate-300">
                                {rival.photoUrl ? (
                                  <img
                                    src={rival.photoUrl}
                                    alt={rival.fullName}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  rival.nickname.slice(0, 2).toUpperCase()
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-white truncate">
                                  {rival.fullName}
                                </p>
                                <p className="text-xs text-slate-400 truncate">
                                  @{rival.nickname} • {rival.city} •{' '}
                                  <span className="text-slate-300 font-medium">
                                    {rival.avg.toFixed(1)} AVG
                                  </span>
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={Boolean(sendingTargetId)}
                              onClick={() => handleSendChallenge(rival)}
                              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-1.5 flex-shrink-0 transition-colors"
                            >
                              {isBusy ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Enviando...</span>
                                </>
                              ) : (
                                <>
                                  <Swords className="w-3.5 h-3.5" />
                                  <span>Desafiar</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              ) : activeChallenge.status === 'WAITING' ? (
                <div className="py-6 px-4 text-center space-y-4">
                  <Loader2 className="w-8 h-8 text-[#00e676] animate-spin mx-auto" />
                  <div className="space-y-1">
                    <h4 className="text-base font-bold text-white">
                      Esperando a {activeChallenge.targetName} (@{activeChallenge.targetNickname})
                    </h4>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Ya recibió la notificación directa en su pantalla. Sala{' '}
                      <span className="font-mono text-slate-200">{activeChallenge.roomCode}</span>{' '}
                      abierta: entrarás automáticamente al tablero apenas acepte.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelChallenge}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
                  >
                    Cancelar desafío
                  </button>
                </div>
              ) : (
                <div className="py-6 px-4 text-center space-y-4">
                  <p className="text-sm text-slate-300">
                    <strong>{activeChallenge.targetName}</strong> no puede jugar en este momento.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveChallenge(null)}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-colors"
                  >
                    Elegir otro jugador
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
