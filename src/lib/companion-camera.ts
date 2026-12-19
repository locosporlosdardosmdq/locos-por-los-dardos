'use client';

/**
 * Puente WebRTC P2P para usar un segundo dispositivo (celular escaneando el QR)
 * como cámara remota de diana vinculada a la PC del jugador.
 */

const COMPANION_PEER_CONFIG = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.relay.metered.ca:80' },
      {
        urls: 'turn:relay.metered.ca:80',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
      {
        urls: 'turn:relay.metered.ca:443?transport=tcp',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
    ],
  },
};

export const COMPANION_STORAGE_KEYS = {
  ENABLED: 'lpld_use_companion_cam',
  PEER_ID: 'lpld_companion_cam_id',
  BLOCK_SPECTATORS: 'lpld_block_spectator_cam',
};

export function getOrCreateCompanionPeerId(forceNew = false): string {
  if (typeof window === 'undefined') return 'lpld-cam-preview';
  const existing = localStorage.getItem(COMPANION_STORAGE_KEYS.PEER_ID);
  if (existing && !forceNew) return existing;
  const fresh = `lpld-cam-${Math.random().toString(36).substring(2, 9)}`;
  localStorage.setItem(COMPANION_STORAGE_KEYS.PEER_ID, fresh);
  return fresh;
}

let activeReceiverPeer: any = null;
let activeCompanionStream: MediaStream | null = null;
let companionListeners = new Set<(stream: MediaStream | null) => void>();

export function getActiveCompanionStream(): MediaStream | null {
  return activeCompanionStream;
}

/**
 * Inicia en la PC el receptor WebRTC esperando que el celular escanee el QR y envíe su cámara.
 */
export async function subscribeCompanionCameraReceiver(
  companionPeerId: string,
  onStream: (stream: MediaStream | null) => void
): Promise<() => void> {
  companionListeners.add(onStream);
  if (activeCompanionStream) {
    onStream(activeCompanionStream);
  }

  if (!activeReceiverPeer || activeReceiverPeer.destroyed || activeReceiverPeer.id !== companionPeerId) {
    if (activeReceiverPeer && !activeReceiverPeer.destroyed) {
      try {
        activeReceiverPeer.destroy();
      } catch {}
    }

    try {
      const { Peer } = await import('peerjs');
      const peer = new Peer(companionPeerId, COMPANION_PEER_CONFIG);
      activeReceiverPeer = peer;

      peer.on('call', (call: any) => {
        call.answer();
        call.on('stream', (remoteStream: MediaStream) => {
          activeCompanionStream = remoteStream;
          companionListeners.forEach((cb) => cb(remoteStream));
        });
        call.on('close', () => {
          activeCompanionStream = null;
          companionListeners.forEach((cb) => cb(null));
        });
      });

      peer.on('error', (err: any) => {
        console.warn('[CompanionCam Receiver Notice]:', err?.type || err);
      });
    } catch (err) {
      console.warn('[CompanionCam] No se pudo inicializar receptor PeerJS:', err);
    }
  }

  return () => {
    companionListeners.delete(onStream);
    if (companionListeners.size === 0 && activeReceiverPeer) {
      // Mantenemos vivo si el modo celular sigue activo para no cortar al cerrar el modal de prueba
      const stillEnabled =
        typeof window !== 'undefined' &&
        localStorage.getItem(COMPANION_STORAGE_KEYS.ENABLED) === '1';
      if (!stillEnabled) {
        try {
          activeReceiverPeer.destroy();
        } catch {}
        activeReceiverPeer = null;
        activeCompanionStream = null;
      }
    }
  };
}

/**
 * Envía el video desde el celular hacia el `targetPeerId` de la PC.
 */
export async function connectMobileCameraToPc(
  targetPeerId: string,
  stream: MediaStream,
  onStatusChange: (status: 'CONNECTING' | 'LIVE' | 'ERROR', detail?: string) => void
): Promise<{ destroy: () => void }> {
  onStatusChange('CONNECTING');
  const { Peer } = await import('peerjs');
  const senderId = `lpld-mob-${Math.random().toString(36).substring(2, 9)}`;
  const peer = new Peer(senderId, COMPANION_PEER_CONFIG);
  let retryTimer: any = null;
  let currentCall: any = null;

  const dialPc = () => {
    if (!peer || peer.destroyed) return;
    try {
      currentCall = peer.call(targetPeerId, stream);
      if (currentCall) {
        onStatusChange('LIVE');
        currentCall.on('error', () => {
          onStatusChange('ERROR', 'Se perdió la conexión con la PC. Reintentando...');
        });
      }
    } catch {
      onStatusChange('ERROR', 'Esperando que la PC esté lista...');
    }
  };

  peer.on('open', () => {
    dialPc();
    // Re-llamar periódicamente si la PC cambia entre configuración y partida
    retryTimer = setInterval(() => {
      if (!currentCall || !currentCall.open) {
        dialPc();
      }
    }, 5000);
  });

  peer.on('error', (err: any) => {
    onStatusChange(
      'ERROR',
      err?.type === 'peer-unavailable'
        ? 'Buscando tu PC... Asegúrate de tener abierta la pantalla de cámara o partida.'
        : 'Reconectando cámara móvil...'
    );
  });

  return {
    destroy: () => {
      if (retryTimer) clearInterval(retryTimer);
      try {
        currentCall?.close();
        peer.destroy();
      } catch {}
    },
  };
}
