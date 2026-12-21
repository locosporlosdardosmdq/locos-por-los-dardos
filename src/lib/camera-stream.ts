/**
 * Apertura robusta de cámara/micrófono. Las cámaras USB de aros tipo Autodarts
 * suelen rechazar constraints de resolución con `max` o tener el micrófono ocupado,
 * lo que hacía fallar todo el getUserMedia y caer silenciosamente a la webcam integrada.
 * Se prueban intentos progresivos con `exact` sobre la cámara elegida.
 */
export interface OpenCameraResult {
  stream: MediaStream;
  /** true si no se pudo usar la cámara elegida y se cayó a otra. */
  usedFallback: boolean;
  /** true si se abrió sin audio (micrófono ocupado o no disponible). */
  videoOnly: boolean;
}

export async function openCameraStream(
  cameraId: string,
  audio: MediaTrackConstraints | boolean = true
): Promise<OpenCameraResult> {
  const md = navigator.mediaDevices;
  const videoAttempts: MediaTrackConstraints[] = cameraId
    ? [
        { deviceId: { exact: cameraId }, width: { ideal: 1280 }, height: { ideal: 720 } },
        { deviceId: { exact: cameraId } },
      ]
    : [{ width: { ideal: 1280 }, height: { ideal: 720 } }, {}];

  let lastErr: unknown = null;
  for (const video of videoAttempts) {
    for (const withAudio of [true, false]) {
      try {
        const stream = await md.getUserMedia({
          video,
          audio: withAudio ? audio : false,
        });
        return { stream, usedFallback: false, videoOnly: !withAudio || !audio };
      } catch (err) {
        lastErr = err;
      }
    }
  }

  if (cameraId) {
    // Último recurso: cámara predeterminada, avisando al llamador.
    try {
      const stream = await md.getUserMedia({ video: true, audio: false });
      return { stream, usedFallback: true, videoOnly: true };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}
