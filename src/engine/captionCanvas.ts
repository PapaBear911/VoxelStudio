import type { AspectRatio, CaptionStyle, WordTiming } from '../types/studio';
import { getActiveCaptionWindow } from './ttsAndWhisper';

/**
 * Draws synchronized Kinetic Captions directly onto a 2D export canvas so exported
 * 9:16 and 16:9 WebM/MP4 files contain pixel-sharp burned-in typography.
 */
export function drawKineticCaptionsToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: number,
  fps: number,
  wordTimings: WordTiming[],
  style: CaptionStyle,
  aspectRatio: AspectRatio
): void {
  const windowData = getActiveCaptionWindow(wordTimings, frame, fps, aspectRatio === '9:16' ? 3 : 4);
  if (!windowData) return;

  const { chunk, activeIndex, wordSpring } = windowData;
  const isVertical = aspectRatio === '9:16';

  // Keep comfortably inside TikTok & YouTube Shorts safe zones
  const centerY = isVertical ? height * 0.72 : height * 0.84;
  const baseFontSize = Math.round(width * (isVertical ? 0.072 : 0.042));

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  if (style === 'clean_minimal') {
    const fullText = chunk.map((w) => w.word).join(' ');
    ctx.font = `700 ${Math.round(baseFontSize * 0.72)}px "Plus Jakarta Sans", sans-serif`;
    const metrics = ctx.measureText(fullText);
    const padX = Math.round(baseFontSize * 0.7);
    const boxW = Math.min(width * 0.86, metrics.width + padX * 2);
    const boxH = Math.round(baseFontSize * 1.45);
    const x = (width - boxW) / 2;
    const y = centerY - boxH / 2;

    ctx.fillStyle = 'rgba(11, 13, 18, 0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, boxH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw words individually with active highlight
    const gap = Math.round(baseFontSize * 0.24);
    const widths = chunk.map((w) => ctx.measureText(w.word).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (chunk.length - 1);
    let cursorX = (width - totalW) / 2;

    chunk.forEach((item, idx) => {
      const wCenter = cursorX + widths[idx] / 2;
      const isActive = idx === activeIndex;
      ctx.fillStyle = isActive ? '#F59E0B' : idx < activeIndex ? '#F8FAFC' : '#94A3B8';
      ctx.fillText(item.word, wCenter, centerY);
      cursorX += widths[idx] + gap;
    });

    ctx.restore();
    return;
  }

  // Bold kinetic styles: hormozi_pop, beast_bounce, arcade_block
  const isUpper = style === 'hormozi_pop' || style === 'arcade_block';
  const fontFamily =
    style === 'arcade_block'
      ? '"JetBrains Mono", monospace'
      : '"Barlow Condensed", "Plus Jakarta Sans", sans-serif';
  const fontWeight = style === 'arcade_block' ? '700' : '800';
  const fontSize = style === 'arcade_block' ? Math.round(baseFontSize * 0.68) : baseFontSize;

  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;

  const labels = chunk.map((w) => (isUpper ? w.word.toUpperCase() : w.word));
  const gap = Math.round(fontSize * 0.34);
  const wordWidths = labels.map((label) => ctx.measureText(label).width);
  const totalWidth = wordWidths.reduce((a, b) => a + b, 0) + gap * (labels.length - 1);

  let cursorX = (width - totalWidth) / 2;

  labels.forEach((label, idx) => {
    const item = chunk[idx];
    const isActive = idx === activeIndex;
    const wordCenterX = cursorX + wordWidths[idx] / 2;
    const popScale = isActive ? 0.94 + wordSpring * 0.18 : 1.0;
    const bounceY = isActive && style === 'beast_bounce' ? (1 - wordSpring) * -14 : 0;

    ctx.save();
    ctx.translate(wordCenterX, centerY + bounceY);
    ctx.scale(popScale, popScale);

    if (style === 'arcade_block' && isActive) {
      const padX = Math.round(fontSize * 0.25);
      const padY = Math.round(fontSize * 0.18);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(
        -wordWidths[idx] / 2 - padX,
        -fontSize / 2 - padY,
        wordWidths[idx] + padX * 2,
        fontSize + padY * 2
      );
      ctx.strokeStyle = '#0B0D12';
      ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.08));
      ctx.strokeRect(
        -wordWidths[idx] / 2 - padX,
        -fontSize / 2 - padY,
        wordWidths[idx] + padX * 2,
        fontSize + padY * 2
      );
    }

    // Heavy contrast outline for high legibility on bright 3D scenes
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(5, Math.round(fontSize * 0.16));
    ctx.strokeStyle = '#090B10';
    if (style !== 'arcade_block' || !isActive) {
      ctx.strokeText(label, 0, 0);
    }

    if (style === 'arcade_block' && isActive) {
      ctx.fillStyle = '#0B0D12';
    } else if (isActive) {
      ctx.fillStyle = item.emphasis ? '#F59E0B' : '#38BDF8';
    } else if (item.emphasis) {
      ctx.fillStyle = '#FDE68A';
    } else {
      ctx.fillStyle = '#FFFFFF';
    }

    ctx.fillText(label, 0, 0);
    ctx.restore();

    cursorX += wordWidths[idx] + gap;
  });

  ctx.restore();
}
