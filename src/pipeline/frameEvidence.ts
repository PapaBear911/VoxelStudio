import type { VideoCompositionConfig } from '../types/studio';
import type { FrameEvidenceSample } from '../types/pipeline';

/**
 * Inspects real rendered pixels from the live WebGL canvas by downsampling onto
 * a 160x90 offscreen 2D canvas. Detects black frames, blank white frames,
 * flat/empty frames, and center-subject contrast.
 */
export function captureFrameEvidenceFromCanvas(
  webglCanvas: HTMLCanvasElement,
  frame: number,
  config: VideoCompositionConfig
): FrameEvidenceSample | null {
  try {
    const sampleW = 160;
    const sampleH = 90;
    const offscreen = document.createElement('canvas');
    offscreen.width = sampleW;
    offscreen.height = sampleH;
    const ctx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(webglCanvas, 0, 0, sampleW, sampleH);
    const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

    const totalPixels = sampleW * sampleH;
    let sumLuma = 0;
    let sumLumaSq = 0;
    let darkCount = 0;
    let whiteCount = 0;

    // Center hero ROI (30%..70% X, 22%..78% Y)
    let centerMin = 255;
    let centerMax = 0;

    for (let y = 0; y < sampleH; y++) {
      for (let x = 0; x < sampleW; x++) {
        const idx = (y * sampleW + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

        sumLuma += luma;
        sumLumaSq += luma * luma;
        if (luma < 14) darkCount++;
        if (luma > 246) whiteCount++;

        if (x >= sampleW * 0.3 && x <= sampleW * 0.7 && y >= sampleH * 0.22 && y <= sampleH * 0.78) {
          if (luma < centerMin) centerMin = luma;
          if (luma > centerMax) centerMax = luma;
        }
      }
    }

    const meanLuminance = sumLuma / totalPixels;
    const variance = Math.max(0, sumLumaSq / totalPixels - meanLuminance * meanLuminance);
    const stdDev = Math.sqrt(variance);
    const colorVariance = Math.min(100, (stdDev / 72) * 100);
    const centerSubjectContrast = Math.min(100, ((centerMax - centerMin) / 210) * 100);
    const darkPixelRatio = darkCount / totalPixels;
    const whitePixelRatio = whiteCount / totalPixels;

    const isBlackFrame = meanLuminance < 12 || darkPixelRatio > 0.94;
    const isBlankWhite = meanLuminance > 244 || whitePixelRatio > 0.94;
    const hasVisibleSubject = !isBlackFrame && !isBlankWhite && centerSubjectContrast >= 16;

    const captionVisible = config.wordTimings.some(
      (w) => frame >= w.startFrame && frame <= w.endFrame
    );

    return {
      frame,
      capturedAt: new Date().toISOString(),
      width: webglCanvas.width,
      height: webglCanvas.height,
      meanLuminance: Number(meanLuminance.toFixed(1)),
      darkPixelRatio: Number(darkPixelRatio.toFixed(3)),
      whitePixelRatio: Number(whitePixelRatio.toFixed(3)),
      colorVariance: Number(colorVariance.toFixed(1)),
      centerSubjectContrast: Number(centerSubjectContrast.toFixed(1)),
      isBlackFrame,
      isBlankWhite,
      hasVisibleSubject,
      captionVisible,
    };
  } catch {
    return null;
  }
}
