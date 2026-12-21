'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { SelectDropdown, CalmCheckboxRow, CalmSelectOption } from '@/components/ui/CalmSelect';
import { openCameraStream } from '@/lib/camera-stream';
import { Camera, Mic, RefreshCw, Video, VideoOff, CheckCircle2, AlertTriangle } from 'lucide-react';

export const HARDWARE_STORAGE_KEYS = {
  CAMERA_ID: 'lpld_camera_device_id',
  AUDIO_ID: 'lpld_audio_device_id',
  ROTATION: 'lpld_camera_rotation',
  MIRROR: 'lpld_camera_mirror',
};

const ROTATION_OPTIONS: CalmSelectOption<string>[] = [
  { value: '0', label: '0° — Orientación estándar' },
  { value: '90', label: '90° — Girar a la derecha (cámara lateral de aro)' },
  { value: '180', label: '180° — Invertida (cámara superior/inferior de aro)' },
  { value: '270', label: '270° — Girar a la izquierda (cámara lateral de aro)' },
];

export const OnlineHardwareSettingsPanel: React.FC = () => {
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);

  const [selectedCameraId, setSelectedCameraId] = useState<string>(() =>
    typeof window !== 'undefined' ? localStorage.getItem(HARDWARE_STORAGE_KEYS.CAMERA_ID) || '' : ''
  );
  const [selectedAudioId, setSelectedAudioId] = useState<string>(() =>
    typeof window !== 'undefined' ? localStorage.getItem(HARDWARE_STORAGE_KEYS.AUDIO_ID) || '' : ''
  );
  const [rotation, setRotation] = useState<string>(() =>
    typeof window !== 'undefined' ? localStorage.getItem(HARDWARE_STORAGE_KEYS.ROTATION) || '0' : '0'
  );
  const [mirror, setMirror] = useState<boolean>(() =>
    typeof window !== 'undefined' ? localStorage.getItem(HARDWARE_STORAGE_KEYS.MIRROR) === '1' : false
  );

  const [isPreviewActive, setIsPreviewActive] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopStream = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setMicLevel(0);
  }, []);

  const refreshDeviceList = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setVideoDevices(devices.filter((d) => d.kind === 'videoinput'));
      setAudioDevices(devices.filter((d) => d.kind === 'audioinput'));
    } catch {}
  }, []);

  const startLivePreview = useCallback(
    async (camId: string, micId: string) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setErrorMsg('Este navegador no soporta acceso a cámara o micrófono WebRTC.');
        return;
      }
      setErrorMsg(null);
      stopStream();

      try {

        const audioConstraint: MediaTrackConstraints = micId
          ? {
              deviceId: { ideal: micId },
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            }
          : {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            };

        const opened = await openCameraStream(camId, audioConstraint);
        const stream = opened.stream;
        if (opened.usedFallback) {
          setErrorMsg('No se pudo abrir la cámara elegida (¿la usa Autodarts Desktop u otra app?). Se muestra la cámara predeterminada.');
        } else if (opened.videoOnly) {
          setErrorMsg('Cámara abierta sin micrófono: el micrófono elegido está ocupado o no disponible.');
        }

        streamRef.current = stream;
        setIsPreviewActive(true);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }

        // Medidor de nivel de micrófono en tiempo real
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length > 0 && typeof AudioContext !== 'undefined') {
          const Ctx = window.AudioContext || (window as any).webkitAudioContext;
          const ctx: AudioContext = new Ctx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);

          const tick = () => {
            analyser.getByteFrequencyData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) sum += buf[i];
            const avg = sum / buf.length;
            setMicLevel(Math.min(100, Math.round((avg / 75) * 100)));
            rafRef.current = requestAnimationFrame(tick);
          };
          tick();
        }

        // Una vez otorgado el permiso, re-enumerar para mostrar los nombres reales de cámaras USB
        await refreshDeviceList();
      } catch (err: any) {
        setIsPreviewActive(false);
        setErrorMsg(
          'No se pudo abrir la cámara o el micrófono. Verifica los permisos del navegador o que el puerto USB no esté ocupado por otra aplicación (ej. Autodarts Desktop).'
        );
      }
    },
    [refreshDeviceList, stopStream]
  );

  useEffect(() => {
    refreshDeviceList();
    return () => stopStream();
  }, [refreshDeviceList, stopStream]);

  const persistSetting = (key: string, val: string) => {
    if (typeof window === 'undefined') return;
    if (val) {
      localStorage.setItem(key, val);
    } else {
      localStorage.removeItem(key);
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const cameraOptions: CalmSelectOption<string>[] = useMemo(() => {
    const base: CalmSelectOption<string>[] = [
      { value: '', label: 'Automática del sistema (predeterminada)' },
    ];
    videoDevices.forEach((cam, idx) => {
      base.push({
        value: cam.deviceId,
        label: cam.label || `Cámara USB / Video #${idx + 1}`,
      });
    });
    return base;
  }, [videoDevices]);

  const micOptions: CalmSelectOption<string>[] = useMemo(() => {
    const base: CalmSelectOption<string>[] = [
      { value: '', label: 'Micrófono predeterminado del sistema' },
    ];
    audioDevices.forEach((mic, idx) => {
      base.push({
        value: mic.deviceId,
        label: mic.label || `Micrófono #${idx + 1}`,
      });
    });
    return base;
  }, [audioDevices]);

  const transformStyle = useMemo(() => {
    const deg = Number(rotation) || 0;
    const scaleX = mirror ? -1 : 1;
    return `rotate(${deg}deg) scaleX(${scaleX})`;
  }, [rotation, mirror]);

  return (
    <div className="bg-[#0b0f19] border border-slate-800/90 rounded-xl divide-y divide-slate-800/80">
      <section className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#00e676]" />
            <span>Configuración de Cámara y Micrófono (Partidas Online)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Compatible con webcams integradas, celulares y cámaras USB individuales de aros tipo Autodarts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="text-xs text-[#00e676] flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Guardado</span>
            </span>
          )}

          {!isPreviewActive ? (
            <button
              type="button"
              onClick={() => startLivePreview(selectedCameraId, selectedAudioId)}
              className="px-3.5 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Video className="w-4 h-4" />
              <span>Probar cámara y detectar USB</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                stopStream();
                setIsPreviewActive(false);
              }}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <VideoOff className="w-4 h-4" />
              <span>Detener prueba</span>
            </button>
          )}
        </div>
      </section>

      {errorMsg && (
        <div className="px-4 sm:px-6 py-3 bg-amber-500/10 text-xs text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <section className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Selectores de Hardware */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <SelectDropdown
                label={`Cámara de diana (${videoDevices.length} detectadas)`}
                value={selectedCameraId}
                onChange={(val) => {
                  setSelectedCameraId(val);
                  persistSetting(HARDWARE_STORAGE_KEYS.CAMERA_ID, val);
                  if (isPreviewActive) startLivePreview(val, selectedAudioId);
                }}
                options={cameraOptions}
              />
            </div>
            <button
              type="button"
              onClick={refreshDeviceList}
              title="Actualizar dispositivos USB"
              className="h-10 px-3 rounded-lg bg-[#0f1422] hover:bg-slate-800 border border-slate-800 text-slate-300"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <SelectDropdown
            label="Orientación / Rotación de cámara (útil en aros USB)"
            value={rotation}
            onChange={(val) => {
              setRotation(val);
              persistSetting(HARDWARE_STORAGE_KEYS.ROTATION, val);
            }}
            options={ROTATION_OPTIONS}
          />

          <CalmCheckboxRow
            checked={mirror}
            onChange={(checked) => {
              setMirror(checked);
              persistSetting(HARDWARE_STORAGE_KEYS.MIRROR, checked ? '1' : '');
            }}
            label="Espejar imagen horizontalmente"
          />

          <div className="pt-2 border-t border-slate-800/80 space-y-3">
            <SelectDropdown
              label={`Micrófono de partida (${audioDevices.length} detectados)`}
              value={selectedAudioId}
              onChange={(val) => {
                setSelectedAudioId(val);
                persistSetting(HARDWARE_STORAGE_KEYS.AUDIO_ID, val);
                if (isPreviewActive) startLivePreview(selectedCameraId, val);
              }}
              options={micOptions}
            />

            {/* Medidor visual de micrófono */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-slate-300" />
                  <span>Nivel de entrada de voz</span>
                </span>
                <span>{isPreviewActive ? `${micLevel}%` : 'Inicia la prueba para medir'}</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#0f1422] border border-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#00e676] transition-all duration-75"
                  style={{ width: `${micLevel}%` }}
                />
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Nota para usuarios de aro USB (Autodarts): si tienes el servicio de Autodarts Desktop abierto en Windows, ciérralo o detén la detección mientras juegas aquí para liberar el acceso exclusivo a la cámara USB elegida.
          </p>
        </div>

        {/* Monitor de Vista Previa */}
        <div className="lg:col-span-6">
          <div className="aspect-video w-full rounded-xl bg-black border border-slate-800 overflow-hidden relative flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ transform: transformStyle }}
              className={`w-full h-full object-contain transition-transform duration-200 ${
                isPreviewActive ? 'opacity-100' : 'opacity-0'
              }`}
            />
            {!isPreviewActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4 space-y-2">
                <Camera className="w-8 h-8 text-slate-600" />
                <p className="text-xs text-slate-400 max-w-xs">
                  Pulsa <strong>&ldquo;Probar cámara y detectar USB&rdquo;</strong> para ver el encuadre de tu diana y elegir cuál de las cámaras del aro USB usar en tus partidos online.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
