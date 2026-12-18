'use client';

/**
 * Recorte automático de silueta de jugador en navegador (0 costo de servidor / 0 peso en bundle).
 * Carga bajo demanda MediaPipe Vision ImageSegmenter (selfie_segmenter float16 ~250 KB)
 * únicamente cuando el jugador sube o recorta su foto de perfil, exportando WebP transparente (240x312).
 */

let cachedSegmenterPromise: Promise<any> | null = null;

async function getSelfieSegmenter(): Promise<any> {
  if (typeof window === 'undefined') return null;
  if (!cachedSegmenterPromise) {
    cachedSegmenterPromise = (async () => {
      try {
        const cdnModuleUrl =
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs';
        const visionModule: any = await import(
          /* webpackIgnore: true */
          cdnModuleUrl
        );
        const { FilesetResolver, ImageSegmenter } = visionModule;
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
        );
        return await ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
          },
          runningMode: 'IMAGE',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        });
      } catch (err) {
        console.warn('[PortraitCutout] Fallback sin recorte IA (offline o bloqueado):', err);
        cachedSegmenterPromise = null;
        return null;
      }
    })();
  }
  return cachedSegmenterPromise;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

export async function processPlayerPortrait(
  sourceDataUrl: string,
  options: { removeBackground?: boolean; width?: number; height?: number } = {}
): Promise<{ dataUrl: string; backgroundRemoved: boolean }> {
  const width = options.width || 240;
  const height = options.height || 312;
  const wantCutout = options.removeBackground !== false;

  const img = await loadImageElement(sourceDataUrl);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { dataUrl: sourceDataUrl, backgroundRemoved: false };
  }

  ctx.clearRect(0, 0, width, height);
  const scale = Math.max(width / img.width, height / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const offsetX = (width - drawW) / 2;
  // Priorizar encuadre superior para no cortar la cabeza del jugador
  const offsetY = Math.min(0, (height - drawH) * 0.2);
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

  let backgroundRemoved = false;

  if (wantCutout) {
    const segmenter = await getSelfieSegmenter();
    if (segmenter) {
      try {
        const result = segmenter.segment(canvas);
        const masks = result?.confidenceMasks;
        if (masks && masks.length > 0) {
          const rawMask: Float32Array = masks[0].getAsFloat32Array();
          const imgData = ctx.getImageData(0, 0, width, height);
          const pixels = imgData.data;

          // Verificar polaridad centro vs esquinas superiores para garantizar máscara directa de persona
          let centerSum = 0;
          let centerCount = 0;
          let cornerSum = 0;
          let cornerCount = 0;

          for (let y = 0; y < height; y += 4) {
            for (let x = 0; x < width; x += 4) {
              const v = rawMask[y * width + x];
              if (x > width * 0.35 && x < width * 0.65 && y > height * 0.25 && y < height * 0.8) {
                centerSum += v;
                centerCount++;
              } else if ((x < width * 0.12 || x > width * 0.88) && y < height * 0.18) {
                cornerSum += v;
                cornerCount++;
              }
            }
          }

          const centerAvg = centerCount > 0 ? centerSum / centerCount : 1;
          const cornerAvg = cornerCount > 0 ? cornerSum / cornerCount : 0;
          const invert = masks.length > 1 || cornerAvg > centerAvg;

          for (let i = 0; i < rawMask.length; i++) {
            const prob = invert ? 1 - rawMask[i] : rawMask[i];
            const alphaFactor = smoothstep(0.32, 0.66, prob);
            const origAlpha = pixels[i * 4 + 3];
            pixels[i * 4 + 3] = Math.round(origAlpha * alphaFactor);
          }

          ctx.putImageData(imgData, 0, 0);
          backgroundRemoved = true;
        }
        if (result && typeof result.close === 'function') {
          result.close();
        }
      } catch (segErr) {
        console.warn('[PortraitCutout] Error segmentando retrato, conservando foto original:', segErr);
      }
    }
  }

  // Exportar en WebP (soporta transparencia alfa con ~15-22 KB); fallback PNG si transparente o JPEG si opaco
  let outUrl = canvas.toDataURL('image/webp', 0.78);
  if (!outUrl.startsWith('data:image/webp')) {
    outUrl = backgroundRemoved
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.78);
  }

  return { dataUrl: outUrl, backgroundRemoved };
}
