'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Tournament, TournamentBracketMatch } from '@/lib/types';
import { BroadcastMatchPayload } from '@/lib/broadcast';
import { getPeerIdFromRoomCode } from '@/lib/webrtc-room';
import { COMPANION_STORAGE_KEYS } from '@/lib/companion-camera';
import { Eye, Video, VideoOff, Tv, Radio, Lock, ArrowLeft } from 'lucide-react';

interface TournamentSpectatorLivePanelProps {
  tournament: Tournament;
  liveBroadcastMatch: BroadcastMatchPayload | null;
  isLoggedAdmin?: boolean;
  onExitSpectatorPreview?: () => void;
  onOpenTvView?: () => void;
}

export const TournamentSpectatorLivePanel: React.FC<TournamentSpectatorLivePanelProps> = ({
  tournament,
  liveBroadcastMatch,
  isLoggedAdmin = false,
  onExitSpectatorPreview,
  onOpenTvView,
}) => {
  const [watchingRoomCode, setWatchingRoomCode] = useState<string | null>(null);
  const [remoteVideoStream, setRemoteVideoStream] = useState<MediaStream | null>(null);
  const [camStatus, setCamStatus] = useState<'IDLE' | 'CONNECTING' | 'LIVE' | 'PRIVATE' | 'UNAVAILABLE'>('IDLE');
  const videoRef = useRef<HTMLVideoElement>(null);

  // Detectar partidos activos con código de sala online o marcados en vivo en la llave
  const activeOnlineMatches: TournamentBracketMatch[] = (tournament.matches || []).filter(
    (m) => m.status === 'LIVE' || (m.onlineRoomCode && m.status !== 'FINISHED')
  );

  useEffect(() => {
    if (!watchingRoomCode) {
      setRemoteVideoStream(null);
      setCamStatus('IDLE');
      return;
    }

    let peerInstance: any = null;
    let cancelled = false;
    setCamStatus('CONNECTING');

    const connectTimeout = setTimeout(() => {
      if (!cancelled) {
        setCamStatus((prev) => (prev === 'CONNECTING' ? 'UNAVAILABLE' : prev));
      }
    }, 7000);

    const connectSpectatorPeer = async () => {
      try {
        const { Peer } = await import('peerjs');
        const specId = `lpld-spec-${Math.random().toString(36).substring(2, 9)}`;
        const peer = new Peer(specId);
        peerInstance = peer;

        peer.on('open', () => {
          if (cancelled) return;
          const hostId = getPeerIdFromRoomCode(watchingRoomCode);
          // Crear pista vacía de solo recepción para solicitar stream de cámara de la sala
          const canvas = document.createElement('canvas');
          canvas.width = 16;
          canvas.height = 16;
          const dummyStream = canvas.captureStream(1);
          const call = peer.call(hostId, dummyStream, { metadata: { role: 'SPECTATOR' } });
          if (call) {
            call.on('stream', (stream: MediaStream) => {
              if (cancelled) return;
              setRemoteVideoStream(stream);
              setCamStatus('LIVE');
              if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.play().catch(() => {});
              }
            });
            call.on('close', () => {
              if (!cancelled) setCamStatus('UNAVAILABLE');
            });
          }
        });

        peer.on('error', () => {
          if (!cancelled) setCamStatus('UNAVAILABLE');
        });
      } catch {
        if (!cancelled) setCamStatus('UNAVAILABLE');
      }
    };

    connectSpectatorPeer();

    return () => {
      cancelled = true;
      clearTimeout(connectTimeout);
      if (peerInstance && !peerInstance.destroyed) {
        try {
          peerInstance.destroy();
        } catch {}
      }
    };
  }, [watchingRoomCode]);

  return (
    <div className="space-y-4">
      {/* Cabecera limpia Modo Espectador */}
      <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
              <Eye className="w-3.5 h-3.5" />
              <span>Vista Oficial de Espectador</span>
            </span>
            <span className="text-xs text-slate-400">
              {tournament.venueName} • {tournament.city}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-white">{tournament.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenTvView && (
            <button
              type="button"
              onClick={onOpenTvView}
              className="px-3.5 py-2 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              <Tv className="w-3.5 h-3.5 text-[#00e676]" />
              <span>Modo TV Pantalla Completa</span>
            </button>
          )}

          {isLoggedAdmin && onExitSpectatorPreview && (
            <button
              type="button"
              onClick={onExitSpectatorPreview}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver a vista Organizador</span>
            </button>
          )}
        </div>
      </div>

      {/* Panel de Transmisión de Marcador y Cámara en Vivo */}
      <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio
              className={`w-4 h-4 ${
                liveBroadcastMatch || activeOnlineMatches.length > 0
                  ? 'text-[#00e676] animate-pulse'
                  : 'text-slate-500'
              }`}
            />
            <span className="text-xs sm:text-sm font-semibold text-white">
              Seguimiento y Cámara en Vivo
            </span>
          </div>

          {activeOnlineMatches.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeOnlineMatches.map((m) => {
                const roomCode = m.onlineRoomCode || '';
                const isSelected = watchingRoomCode === roomCode && Boolean(roomCode);
                return roomCode ? (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setWatchingRoomCode(isSelected ? null : roomCode)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                      isSelected
                        ? 'bg-[#00e676] text-[#07090e] border-[#00e676]'
                        : 'bg-[#0f1422] hover:bg-slate-800 text-slate-200 border-slate-700'
                    }`}
                  >
                    {isSelected ? <VideoOff className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5 text-[#00e676]" />}
                    <span>
                      {isSelected ? 'Cerrar cámara' : `Ver cámara: ${m.player1?.name || 'P1'} vs ${m.player2?.name || 'P2'}`}
                    </span>
                  </button>
                ) : null;
              })}
            </div>
          )}
        </div>

        {/* Marcador instantáneo si hay partida transmitiendo */}
        {liveBroadcastMatch ? (
          <div className="grid grid-cols-3 items-center bg-[#0f1422] border border-slate-800 rounded-xl p-3 text-center">
            <div>
              <p className="text-xs font-semibold text-white truncate">
                {liveBroadcastMatch.player1Name}
              </p>
              <p className="text-2xl font-black text-[#00e676] mt-0.5">
                {liveBroadcastMatch.player1Score}
              </p>
              <p className="text-[11px] text-slate-400">
                {liveBroadcastMatch.player1Legs} legs • AVG {liveBroadcastMatch.player1Avg}
              </p>
            </div>
            <div className="text-xs font-bold text-slate-500 uppercase">En juego</div>
            <div>
              <p className="text-xs font-semibold text-white truncate">
                {liveBroadcastMatch.player2Name}
              </p>
              <p className="text-2xl font-black text-[#00e676] mt-0.5">
                {liveBroadcastMatch.player2Score}
              </p>
              <p className="text-[11px] text-slate-400">
                {liveBroadcastMatch.player2Legs} legs • AVG {liveBroadcastMatch.player2Avg}
              </p>
            </div>
          </div>
        ) : activeOnlineMatches.length === 0 ? (
          <p className="text-xs text-slate-400">
            El cuadro del torneo se actualiza automáticamente en tiempo real. Cuando una partida habilite cámara online aparecerá aquí el botón para verla en directo.
          </p>
        ) : null}

        {/* Visor de Cámara cuando el espectador abre una sala activa */}
        {watchingRoomCode && (
          <div className="rounded-xl bg-black border border-slate-800 overflow-hidden aspect-video max-w-2xl mx-auto relative flex items-center justify-center">
            {camStatus === 'PRIVATE' ? (
              <div className="p-6 text-center space-y-1.5">
                <Lock className="w-6 h-6 text-amber-400 mx-auto" />
                <p className="text-xs font-semibold text-slate-200">
                  Cámara reservada a los competidores
                </p>
                <p className="text-[11px] text-slate-400">
                  El jugador activó la opción de privacidad para no compartir video con espectadores externos.
                </p>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className={`w-full h-full object-contain ${
                    remoteVideoStream ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                {!remoteVideoStream && (
                  <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-slate-400">
                    {camStatus === 'CONNECTING'
                      ? `Conectando a cámara en vivo de sala ${watchingRoomCode}...`
                      : 'Esta partida tiene la cámara en modo privado (solo entre rivales) o no está emitiendo video en este momento.'}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
