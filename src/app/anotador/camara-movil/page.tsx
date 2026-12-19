'use client';

import React, { useEffect, useRef, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { connectMobileCameraToPc } from '@/lib/companion-camera';
import { Camera, SwitchCamera, Mic, MicOff, CheckCircle2, Loader2, AlertTriangle } from 'lucide-react';

function CamaraMovilContent() {
  const searchParams = useSearchParams();
  const targetPeerId = searchParams.get('peer')?.trim() || '';

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [micEnabled, setMicEnabled] = useState<boolean>(false);
  const [status, setStatus] = useState<'CONNECTING' | 'LIVE' | 'ERROR'>('CONNECTING');
  const [statusDetail, setStatusDetail] = useState<string>('Iniciando cámara trasera de diana...');

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const senderRef = useRef<{ destroy: () => void } | null>(null);

  useEffect(() => {
    // Evitar que la pantalla del celular se apague mientras apunta a la diana
    let wakeLock: any = null;
    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      (navigator as any).wakeLock
        .request('screen')
        .then((wl: any) => {
          wakeLock = wl;
        })
        .catch(() => {});
    }
    return () => {
      if (wakeLock) wakeLock.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!targetPeerId) {
      setStatus('ERROR');
      setStatusDetail('Código QR incompleto: falta el identificador de tu PC.');
      return;
    }

    let cancelled = false;

    const startCameraAndLink = async () => {
      if (senderRef.current) {
        senderRef.current.destroy();
        senderRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 960, max: 1280 },
            height: { ideal: 540, max: 720 },
            frameRate: { ideal: 20, max: 24 },
          },
          audio: micEnabled
            ? { echoCancellation: true, noiseSuppression: true }
            : false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }

        senderRef.current = await connectMobileCameraToPc(
          targetPeerId,
          stream,
          (nextStatus, detail) => {
            if (cancelled) return;
            setStatus(nextStatus);
            if (detail) {
              setStatusDetail(detail);
            } else if (nextStatus === 'LIVE') {
              setStatusDetail('Transmitiendo video en vivo hacia tu PC');
            }
          }
        );
      } catch {
        if (!cancelled) {
          setStatus('ERROR');
          setStatusDetail(
            'Permite el acceso a la cámara en tu navegador móvil (Safari en iPhone o Chrome en Android).'
          );
        }
      }
    };

    startCameraAndLink();

    return () => {
      cancelled = true;
      senderRef.current?.destroy();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [targetPeerId, facingMode, micEnabled]);

  return (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-4">
      <div className="bg-[#0b0f19] border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#00e676]" />
            <h1 className="text-sm sm:text-base font-bold text-white">
              Celular como Cámara de Diana
            </h1>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 ${
              status === 'LIVE'
                ? 'bg-[#00e676]/15 text-[#00e676] border border-[#00e676]/40'
                : status === 'CONNECTING'
                ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
            }`}
          >
            {status === 'LIVE' ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>En vivo</span>
              </>
            ) : status === 'CONNECTING' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Conectando</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Atención</span>
              </>
            )}
          </span>
        </div>

        <p className="text-xs text-slate-400">{statusDetail}</p>

        <div className="relative aspect-video rounded-xl bg-black border border-slate-800 overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          {/* Mira sutil de encuadre para centrar el Bullseye */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-28 h-28 rounded-full border border-white/20" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() =>
              setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
            }
            className="py-2.5 px-3 rounded-xl bg-[#0f1422] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white flex items-center justify-center gap-2"
          >
            <SwitchCamera className="w-4 h-4 text-[#00e676]" />
            <span>{facingMode === 'environment' ? 'Cámara trasera' : 'Cámara frontal'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMicEnabled((prev) => !prev)}
            className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 ${
              micEnabled
                ? 'bg-[#00e676]/15 border-[#00e676]/40 text-[#00e676]'
                : 'bg-[#0f1422] border-slate-700 text-slate-300'
            }`}
          >
            {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span>{micEnabled ? 'Micrófono activo' : 'Micrófono apagado'}</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 text-center">
          Apunta tu teléfono fijo hacia la diana. Mantén esta pantalla abierta mientras dure la partida en tu PC.
        </p>
      </div>
    </div>
  );
}

export default function CamaraMovilPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-slate-400">
          Iniciando cámara remota...
        </div>
      }
    >
      <CamaraMovilContent />
    </Suspense>
  );
}
