'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { MatchConfig, ParticipantPlayer, PlayerProfile } from '@/lib/types';
import { OnlineRoom } from '@/lib/online-rooms';
import { hostPeerRoom, setActiveWebRtcHandler } from '@/lib/webrtc-room';
import { SelectDropdown, CalmSelectOption } from '@/components/ui/CalmSelect';
import { Swords, Loader2, X, CheckCircle2, AlertCircle } from 'lucide-react';

interface ChallengePlayerPanelProps {
  localPlayer: ParticipantPlayer;
  communityPlayers: PlayerProfile[];
  currentMatchConfig: MatchConfig;
  onRoomReady: (room: OnlineRoom, localPlayerIndex: 0 | 1) => void;
  initialTargetId?: string;
}

export const ChallengePlayerPanel: React.FC<ChallengePlayerPanelProps> = ({
  localPlayer,
  communityPlayers,
  currentMatchConfig,
  onRoomReady,
  initialTargetId,
}) => {
  const [expanded, setExpanded] = useState<boolean>(Boolean(initialTargetId));
  const [selectedTargetId, setSelectedTargetId] = useState<string>(initialTargetId || '');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [activeChallenge, setActiveChallenge] = useState<{
    id: string;
    roomCode: string;
    targetName: string;
    status: 'WAITING' | 'DECLINED';
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const rivalOptions: CalmSelectOption<string>[] = useMemo(() => {
    return communityPlayers
      .filter(
        (p) =>
          p.id !== localPlayer.id &&
          (p.nickname || '').toLowerCase() !== (localPlayer.nickname || '').toLowerCase()
      )
      .map((p) => {
        const avg = p.stats?.overallAvg || p.estimatedAvg || 45;
        return {
          value: p.id,
          label: `${p.fullName || p.nickname} (@${p.nickname})`,
          description: `${p.city || 'Argentina'} • ${Number(avg).toFixed(1)} AVG`,
        };
      });
  }, [communityPlayers, localPlayer.id, localPlayer.nickname]);

  useEffect(() => {
    if (!selectedTargetId && rivalOptions.length > 0) {
      setSelectedTargetId(rivalOptions[0].value);
    }
  }, [rivalOptions, selectedTargetId]);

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

  const handleSendChallenge = async () => {
    setErrorMsg(null);
    const target = communityPlayers.find((p) => p.id === selectedTargetId);
    if (!target) {
      setErrorMsg('Selecciona un jugador registrado para enviar el desafío.');
      return;
    }

    // Solicitar permiso de notificaciones del navegador de forma oportuna
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      Notification.requestPermission().catch(() => {});
    }

    setIsSending(true);
    try {
      const configWithTarget: MatchConfig = {
        ...currentMatchConfig,
        player2: {
          id: target.id,
          name: target.fullName || target.nickname,
          nickname: target.nickname,
          avatarUrl: target.photoUrl || target.avatarUrl || '/logos/logo-mdq.png',
        },
        player2Name: target.fullName || target.nickname,
      };

      // 1. Crear sala online lista para ambos jugadores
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
        setErrorMsg(roomData?.error || 'No se pudo abrir la sala para el desafío.');
        setIsSending(false);
        return;
      }

      const code: string = roomData.room.code;

      // Inicializar WebRTC Host P2P
      hostPeerRoom(
        code,
        localPlayer,
        configWithTarget,
        (readyRoom) => onRoomReady(readyRoom, 0),
        () => {},
        () => {}
      )
        .then((handler) => setActiveWebRtcHandler(handler))
        .catch(() => {});

      // 2. Enviar notificación dirigida exclusivamente a ese jugador
      const chalRes = await fetch('/api/desafios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE',
          challengerId: localPlayer.id,
          challengerName: localPlayer.name,
          challengerNickname: localPlayer.nickname,
          targetId: target.id,
          targetName: target.fullName || target.nickname,
          targetNickname: target.nickname,
          roomCode: code,
          gameType: configWithTarget.gameType,
          startingScore: configWithTarget.startingScore,
          bestOfLegs: configWithTarget.bestOfLegs,
        }),
      });
      const chalData = await chalRes.json();
      if (!chalData?.success || !chalData.challenge) {
        setErrorMsg('No se pudo entregar la notificación al jugador.');
        setIsSending(false);
        return;
      }

      setActiveChallenge({
        id: chalData.challenge.id,
        roomCode: code,
        targetName: target.fullName || target.nickname,
        status: 'WAITING',
      });
    } catch {
      setErrorMsg('Error de conexión al enviar el desafío.');
    } finally {
      setIsSending(false);
    }
  };

  const handleCancelChallenge = async () => {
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

  return (
    <div className="bg-[#0f1422] border border-slate-800 rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full py-3.5 px-4 flex items-center justify-between gap-2.5 text-left hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-400">
            <Swords className="w-4 h-4" />
          </span>
          <div>
            <span className="text-xs sm:text-sm font-bold text-white block">
              Desafiar a un jugador
            </span>
            <span className="text-[11px] text-slate-400 block">
              Envía una notificación directa a su cuenta para jugar 1 vs 1 online
            </span>
          </div>
        </div>
        <span className="text-xs font-medium text-slate-400">
          {expanded ? 'Ocultar ▲' : 'Elegir rival ▼'}
        </span>
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 space-y-3">
          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!activeChallenge ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
              <div className="flex-1">
                <SelectDropdown
                  label="Jugador destinatario del desafío"
                  value={selectedTargetId}
                  onChange={setSelectedTargetId}
                  options={rivalOptions}
                  searchable
                  searchPlaceholder="Buscar por nombre, apodo o ciudad..."
                  placeholder="Seleccionar jugador..."
                />
              </div>

              <button
                type="button"
                disabled={isSending || !selectedTargetId}
                onClick={handleSendChallenge}
                className="h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors flex-shrink-0"
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Enviando...</span>
                  </>
                ) : (
                  <>
                    <Swords className="w-4 h-4" />
                    <span>Enviar desafío</span>
                  </>
                )}
              </button>
            </div>
          ) : activeChallenge.status === 'WAITING' ? (
            <div className="p-3.5 rounded-xl bg-[#0b0f19] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Loader2 className="w-4 h-4 text-[#00e676] animate-spin mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-white">
                    Notificación enviada a {activeChallenge.targetName}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Sala <span className="font-mono text-slate-200">{activeChallenge.roomCode}</span> lista • La partida comenzará automáticamente apenas acepte.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelChallenge}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 flex items-center gap-1 self-end sm:self-center flex-shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancelar</span>
              </button>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-[#0b0f19] border border-slate-800 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-300">
                {activeChallenge.targetName} rechazó el desafío en este momento.
              </span>
              <button
                type="button"
                onClick={() => setActiveChallenge(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white"
              >
                Elegir otro rival
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
