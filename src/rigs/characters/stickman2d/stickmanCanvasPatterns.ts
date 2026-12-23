import { createSeededRandom } from '../../../engine/remotionCore';

let cachedPaperGrainCanvas: HTMLCanvasElement | null = null;
let cachedHalftoneCanvas: HTMLCanvasElement | null = null;

/**
 * Cached cold-press watercolor/cardstock fiber pattern (zero per-frame GC).
 */
export function getPaperGrainCanvas(): HTMLCanvasElement {
  if (cachedPaperGrainCanvas) return cachedPaperGrainCanvas;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const rng = createSeededRandom(9031);

  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = rng();
      if (v > 0.62) {
        ctx.fillStyle = 'rgba(255, 250, 240, 0.09)';
        ctx.fillRect(x, y, 2, 2);
      } else if (v < 0.34) {
        ctx.fillStyle = 'rgba(24, 24, 34, 0.055)';
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  ctx.strokeStyle = 'rgba(120, 105, 90, 0.07)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 28; i++) {
    const px = rng() * 124;
    const py = rng() * 124;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + (rng() - 0.5) * 10, py + (rng() - 0.5) * 8);
    ctx.stroke();
  }
  cachedPaperGrainCanvas = c;
  return c;
}

/**
 * Cached Ben-Day comic halftone dot pattern (zero per-frame GC).
 */
export function getHalftoneCanvas(): HTMLCanvasElement {
  if (cachedHalftoneCanvas) return cachedHalftoneCanvas;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.beginPath();
  ctx.arc(4, 4, 2.2, 0, Math.PI * 2);
  ctx.arc(12, 12, 2.2, 0, Math.PI * 2);
  ctx.fill();
  cachedHalftoneCanvas = c;
  return c;
}
