import type { VideoCompositionConfig } from '../types/studio';
import {
  computeLuminanceOscillation,
  computePixelMad,
  type ContactSheetQaReport,
  type ContactSheetTile,
} from './workflowEngine';

/**
 * Captures a real 4x3 (12-frame) 1280x720 Contact Sheet + N-2/N-1 cut-boundary check
 * directly from the live WebGL stage canvas, computing last_frame_mad, max_osc,
 * black-frame count, and freeze-event count per Stage 5 of the refined workflow.
 */
export async function captureContactSheetQa(params: {
  canvas: HTMLCanvasElement;
  config: VideoCompositionConfig;
  seekFrame: (frame: number) => void;
  restoreFrame: number;
  onProgress?: (pct: number) => void;
}): Promise<ContactSheetQaReport> {
  const { canvas, config, seekFrame, restoreFrame, onProgress } = params;
  const totalFrames = Math.max(12, config.durationInFrames);
  const fps = config.fps || 30;

  // 12 evenly distributed frames spanning 0 .. N-1, with tile 11 = N-2 and tile 12 = N-1
  const sampleFrames: number[] = [];
  for (let i = 0; i < 10; i++) {
    sampleFrames.push(Math.round((i / 10) * (totalFrames - 3)));
  }
  sampleFrames.push(Math.max(0, totalFrames - 2));
  sampleFrames.push(Math.max(0, totalFrames - 1));

  // Output 1280x720 4x3 contact sheet canvas
  const sheetW = 1280;
  const sheetH = 720;
  const cols = 4;
  const rows = 3;
  const tileW = sheetW / cols;
  const tileH = sheetH / rows;

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = sheetW;
  sheetCanvas.height = sheetH;
  const sheetCtx = sheetCanvas.getContext('2d');

  // Small 64x64 probe canvas for deterministic pixel MAD & luminance oscillation metrics
  const probeCanvas = document.createElement('canvas');
  probeCanvas.width = 64;
  probeCanvas.height = 64;
  const probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });

  if (!sheetCtx || !probeCtx) {
    throw new Error('Could not acquire 2D canvas context for Contact Sheet capture.');
  }

  sheetCtx.fillStyle = '#0B0D12';
  sheetCtx.fillRect(0, 0, sheetW, sheetH);

  const tiles: ContactSheetTile[] = [];
  const luminanceSeries: number[] = [];
  let prevProbe: Uint8ClampedArray | null = null;
  let lastFrameMad = 0;
  let blackFrameCount = 0;
  let freezeEventCount = 0;

  const waitForRenderedFrame = async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise<void>((resolve) => setTimeout(resolve, 110));
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    gl?.finish?.();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  };

  try {
    for (let i = 0; i < sampleFrames.length; i++) {
      const f = sampleFrames[i];
      seekFrame(f);
      await waitForRenderedFrame();

      const col = i % cols;
      const row = Math.floor(i / cols);
      const dx = col * tileW;
      const dy = row * tileH;

      // Draw frame letterboxed cleanly inside the 320x240 tile
      const srcW = Math.max(1, canvas.width);
      const srcH = Math.max(1, canvas.height);
      const scale = Math.min((tileW - 8) / srcW, (tileH - 26) / srcH);
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const ox = dx + (tileW - drawW) / 2;
      const oy = dy + 4 + (tileH - 26 - drawH) / 2;

      sheetCtx.fillStyle = '#11151E';
      sheetCtx.fillRect(dx + 2, dy + 2, tileW - 4, tileH - 4);
      sheetCtx.drawImage(canvas, ox, oy, drawW, drawH);

      // Probe pixel metrics
      probeCtx.drawImage(canvas, 0, 0, 64, 64);
      const data = probeCtx.getImageData(0, 0, 64, 64).data;
      let sumLuma = 0;
      for (let p = 0; p < data.length; p += 4) {
        sumLuma += 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
      }
      const meanLuma = sumLuma / (64 * 64);
      luminanceSeries.push(meanLuma);
      const isBlack = meanLuma < 8;
      if (isBlack) blackFrameCount++;

      let madVsPrev = 0;
      if (prevProbe) {
        madVsPrev = computePixelMad(prevProbe, data);
        if (i === sampleFrames.length - 1) {
          lastFrameMad = madVsPrev;
        }
        // Only flag freeze if two widely spaced frames (not N-2/N-1) are pixel-identical
        if (i < sampleFrames.length - 1 && madVsPrev < 0.02) {
          freezeEventCount++;
        }
      }
      prevProbe = new Uint8ClampedArray(data);

      const timeSec = Number((f / fps).toFixed(2));
      const label =
        i === sampleFrames.length - 2
          ? `N-2 · F${f} (${timeSec}s)`
          : i === sampleFrames.length - 1
            ? `N-1 · F${f} (${timeSec}s)`
            : `T${i + 1} · F${f} (${timeSec}s)`;

      // Crisp bottom caption strip on each tile
      sheetCtx.fillStyle = 'rgba(11, 13, 18, 0.88)';
      sheetCtx.fillRect(dx + 2, dy + tileH - 22, tileW - 4, 20);
      sheetCtx.fillStyle = i >= sampleFrames.length - 2 ? '#F59E0B' : '#E2E8F0';
      sheetCtx.font = 'bold 11px monospace';
      sheetCtx.fillText(label, dx + 8, dy + tileH - 8);
      sheetCtx.fillStyle = '#94A3B8';
      sheetCtx.fillText(`L:${Math.round(meanLuma)}`, dx + tileW - 46, dy + tileH - 8);

      tiles.push({
        index: i,
        frame: f,
        timeSec,
        label,
        meanLuminance: Number(meanLuma.toFixed(1)),
        isBlack,
      });

      onProgress?.(Math.round(((i + 1) / sampleFrames.length) * 100));
    }
  } finally {
    seekFrame(restoreFrame);
  }

  const maxOsc = computeLuminanceOscillation(luminanceSeries);
  const gatePassed =
    lastFrameMad <= 22.0 && maxOsc <= 0.15 && blackFrameCount === 0 && freezeEventCount === 0;

  return {
    capturedAt: new Date().toISOString(),
    width: sheetW,
    height: sheetH,
    dataUrl: sheetCanvas.toDataURL('image/jpeg', 0.86),
    tiles,
    lastFrameMad,
    maxOsc,
    blackFrameCount,
    freezeEventCount,
    gatePassed,
    summary: gatePassed
      ? `PASS: last_frame_mad=${lastFrameMad.toFixed(2)} <= 22.0, max_osc=${maxOsc.toFixed(3)} <= 0.15, 0 black/freeze events.`
      : `ALERT: last_frame_mad=${lastFrameMad.toFixed(2)}, max_osc=${maxOsc.toFixed(3)}, black=${blackFrameCount}, freeze=${freezeEventCount}.`,
  };
}
