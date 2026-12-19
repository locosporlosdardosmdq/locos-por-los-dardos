'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  COMPANION_STORAGE_KEYS,
  getOrCreateCompanionPeerId,
  subscribeCompanionCameraReceiver,
} from '@/lib/companion-camera';
import {
  Camera,
  Mic,
  Smartphone,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';

interface WebcamSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentTitle?: string;
}

export const WebcamSetupModal: React.FC<WebcamSetupModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [useOtherDevice, setUseOtherDevice] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? localStorage.getItem(COMPANION_STORAGE_KEYS.ENABLED) === '1'
      : false
  );
  const [companionPeerId, setCompanionPeerId] = useState<string>(() =>
    getOrCreateCompanionPeerId(false)
  );
  const [companionConnected, setCompanionConnected] = useState<boolean>(false);
  const [copiedQrLink, setCopiedQrLink] = useState<boolean>(false);

  const [autoZoomOpponent, setAutoZoomOpponent] = useState(true);
  const [showAudioLevel, setShowAudioLevel] = useState(true);
  const [blockSpectatorCam, setBlockSpectatorCam] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? localStorage.getItem(COMPANION_STORAGE_KEYS.BLOCK_SPECTATORS) === '1'
      : false
  );
  const [useAudio, setUseAudio] = useState(true);

  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [availableAudios, setAvailableAudios] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>(() =>
    typeof window !== 'undefined' ? localStorage.getItem('lpld_camera_device_id') || '' : ''
  );
  const [selectedAudioId, setSelectedAudioId] = useState<string>(() =>
    typeof window !== 'undefined' ? localStorage.getItem('lpld_audio_device_id') || '' : ''
  );

  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Modo A: Recibir cámara remota del celular vía código QR
  useEffect(() => {
    if (!isOpen || !useOtherDevice) return;

    let unsubscribe: (() => void) | null = null;
    subscribeCompanionCameraReceiver(companionPeerId, (remoteStream) => {
      setCompanionConnected(Boolean(remoteStream));
      setCameraActive(Boolean(remoteStream));
      if (videoRef.current) {
        videoRef.current.srcObject = remoteStream;
        if (remoteStream) videoRef.current.play().catch(() => {});
      }
    }).then((unsub) => {
      unsubscribe = unsub;
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isOpen, useOtherDevice, companionPeerId]);

  // Modo B: Cámara USB / Webcam directa en este dispositivo
  useEffect(() => {
    if (!isOpen || useOtherDevice) return;

    let stream: MediaStream | null = null;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      const videoConstraint = selectedCameraId
        ? { deviceId: { ideal: selectedCameraId } }
        : true;
      const audioConstraint = useAudio
        ? selectedAudioId
          ? { deviceId: { ideal: selectedAudioId } }
          : true
        : false;

      navigator.mediaDevices
        .getUserMedia({ video: videoConstraint, audio: audioConstraint })
        .then((s) => {
          stream = s;
          setCameraActive(true);
          if (videoRef.current) {
            videoRef.current.srcObject = s;
          }

          if (navigator.mediaDevices.enumerateDevices) {
            navigator.mediaDevices
              .enumerateDevices()
              .then((devices) => {
                setAvailableCameras(devices.filter((d) => d.kind === 'videoinput'));
                setAvailableAudios(devices.filter((d) => d.kind === 'audioinput'));
              })
              .catch(() => {});
          }
        })
        .catch(() => {
          setCameraActive(false);
        });
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [isOpen, useOtherDevice, useAudio, selectedCameraId, selectedAudioId]);

  if (!isOpen) return null;

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://locosporlosdardos.com.ar';
  const mobileCamUrl = `${origin}/anotador/camara-movil?peer=${encodeURIComponent(
    companionPeerId
  )}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=8&data=${encodeURIComponent(
    mobileCamUrl
  )}`;

  const handleToggleOtherDevice = (checked: boolean) => {
    setUseOtherDevice(checked);
    setCompanionConnected(false);
    if (typeof window !== 'undefined') {
      if (checked) {
        localStorage.setItem(COMPANION_STORAGE_KEYS.ENABLED, '1');
      } else {
        localStorage.removeItem(COMPANION_STORAGE_KEYS.ENABLED);
      }
    }
  };

  const handleToggleBlockSpectators = (checked: boolean) => {
    setBlockSpectatorCam(checked);
    if (typeof window !== 'undefined') {
      if (checked) {
        localStorage.setItem(COMPANION_STORAGE_KEYS.BLOCK_SPECTATORS, '1');
      } else {
        localStorage.removeItem(COMPANION_STORAGE_KEYS.BLOCK_SPECTATORS);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 select-none animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-[#0b0f19] border border-slate-700/90 rounded-2xl overflow-hidden shadow-2xl">
        {/* Cabecera */}
        <div className="bg-[#0f1422] border-b border-slate-800 px-5 py-3.5 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs transition-colors"
          >
            Cancelar
          </button>
          <h2 className="text-sm sm:text-base font-bold text-white">
            Configuración de la Webcam
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-[#00e676] hover:bg-[#00c864] text-[#07090e] font-bold text-xs transition-colors"
          >
            Hecho
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          <div className="text-[11px] text-slate-300 bg-[#0f1422] border border-slate-800 rounded-xl p-3 leading-relaxed">
            Compatible con Chrome, Edge, Firefox y Safari (iOS y Android). Si usas iPhone como cámara remota, abre el enlace del código QR en Safari.
          </div>

          <div className="space-y-3.5 bg-[#0f1422] border border-slate-800 rounded-xl p-4">
            {/* Usar webcam en otro dispositivo (QR REAL FUNCIONAL) */}
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={useOtherDevice}
                onChange={(e) => handleToggleOtherDevice(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-600 accent-[#00e676] bg-[#07090e]"
              />
              <span className="text-xs sm:text-sm font-semibold text-white">
                Usar la cámara de otro dispositivo (celular apuntando a la diana)
              </span>
            </label>

            {useOtherDevice && (
              <div className="ml-7 p-3.5 bg-[#07090e] border border-slate-800 rounded-xl flex flex-col sm:flex-row items-center gap-4">
                <div className="bg-white p-1.5 rounded-lg flex-shrink-0">
                  <img
                    src={qrImageUrl}
                    alt="Código QR para conectar cámara del celular"
                    width={132}
                    height={132}
                    className="w-[132px] h-[132px] block"
                  />
                </div>
                <div className="space-y-2 text-center sm:text-left min-w-0 flex-1">
                  <div className="text-xs font-bold text-white flex items-center justify-center sm:justify-start gap-1.5">
                    <Smartphone className="w-4 h-4 text-[#00e676]" />
                    <span>Escanea este QR con la cámara de tu celular</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Se abrirá la cámara trasera de tu teléfono y transmitirá la imagen en vivo hacia esta pantalla.
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(mobileCamUrl);
                        setCopiedQrLink(true);
                        setTimeout(() => setCopiedQrLink(false), 2000);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-200 inline-flex items-center gap-1"
                    >
                      {copiedQrLink ? (
                        <>
                          <Check className="w-3 h-3 text-[#00e676]" />
                          <span>Enlace copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copiar enlace</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompanionPeerId(getOrCreateCompanionPeerId(true))}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-300 inline-flex items-center gap-1"
                      title="Generar un nuevo código QR"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Nuevo QR</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoZoomOpponent}
                onChange={(e) => setAutoZoomOpponent(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-600 accent-[#00e676] bg-[#07090e]"
              />
              <span className="text-xs sm:text-sm font-medium text-slate-200">
                Ampliar automáticamente el video del rival en su turno
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={showAudioLevel}
                onChange={(e) => setShowAudioLevel(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-600 accent-[#00e676] bg-[#07090e]"
              />
              <span className="text-xs sm:text-sm font-medium text-slate-200">
                Mostrar indicador de audio en el marco de la cámara
              </span>
            </label>

            {/* Privacidad ante espectadores explicada con claridad */}
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={blockSpectatorCam}
                onChange={(e) => handleToggleBlockSpectators(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-600 accent-[#00e676] bg-[#07090e]"
              />
              <div>
                <span className="text-xs sm:text-sm font-medium text-slate-200 block">
                  Modo privado: ocultar mi cámara a espectadores externos
                </span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  Solo tu rival de la partida verá tu cámara; quienes abran el enlace público de Espectadores verán únicamente el marcador y la llave.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={useAudio}
                onChange={(e) => setUseAudio(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-600 accent-[#00e676] bg-[#07090e]"
              />
              <span className="text-xs sm:text-sm font-medium text-slate-200">
                Usar audio (Micrófono)
              </span>
            </label>
          </div>

          {/* Selectores locales (solo cuando no usa cámara del celular) */}
          {!useOtherDevice && (
            <div className="space-y-3 bg-[#0f1422] border border-slate-800 rounded-xl p-4">
              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1.5">
                  Micrófono
                </label>
                <select
                  value={selectedAudioId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedAudioId(id);
                    if (typeof window !== 'undefined') {
                      if (id) localStorage.setItem('lpld_audio_device_id', id);
                      else localStorage.removeItem('lpld_audio_device_id');
                    }
                  }}
                  className="w-full bg-[#07090e] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none [&>option]:bg-[#0f1422]"
                >
                  <option value="">Predeterminado (Micrófono del sistema)</option>
                  {availableAudios.map((audio, idx) => (
                    <option key={audio.deviceId || idx} value={audio.deviceId}>
                      {audio.label || `Micrófono ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1.5">
                  Cámara local / USB
                </label>
                <select
                  value={selectedCameraId}
                  onChange={(e) => {
                    const devId = e.target.value;
                    setSelectedCameraId(devId);
                    if (typeof window !== 'undefined') {
                      if (devId) localStorage.setItem('lpld_camera_device_id', devId);
                      else localStorage.removeItem('lpld_camera_device_id');
                    }
                  }}
                  className="w-full bg-[#07090e] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none [&>option]:bg-[#0f1422]"
                >
                  <option value="">Predeterminada (Cámara automática del sistema)</option>
                  {availableCameras.map((cam, idx) => (
                    <option key={cam.deviceId || idx} value={cam.deviceId}>
                      {cam.label || `Cámara ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Vista Previa en Vivo */}
          <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-300 flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#00e676]" />
                <span>Vista previa de tu diana</span>
              </span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                  useOtherDevice
                    ? companionConnected
                      ? 'bg-[#00e676]/15 text-[#00e676]'
                      : 'bg-amber-500/15 text-amber-300'
                    : cameraActive
                    ? 'bg-[#00e676]/15 text-[#00e676]'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {useOtherDevice
                  ? companionConnected
                    ? 'CELULAR CONECTADO EN VIVO'
                    : 'ESPERANDO ESCANEO DE QR...'
                  : cameraActive
                  ? 'SEÑAL ACTIVA'
                  : 'SIN SEÑAL'}
              </span>
            </div>

            <div className="relative aspect-video rounded-xl bg-black border border-slate-800 overflow-hidden flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 gap-1.5 p-4 text-center">
                  <Camera className="w-7 h-7 text-slate-600" />
                  <span className="text-xs font-medium">
                    {useOtherDevice
                      ? 'Escanea el código QR con tu celular para recibir aquí el video de tu diana'
                      : 'Cámara lista para encender durante la partida'}
                  </span>
                </div>
              )}

              {showAudioLevel && cameraActive && (
                <div className="absolute bottom-2 left-2 right-2 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                  <Mic className="w-3.5 h-3.5 text-[#00e676]" />
                  <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden flex gap-0.5">
                    <div className="w-1/3 bg-[#00e676] rounded-full" />
                    <div className="w-1/4 bg-[#00e676] rounded-full" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
