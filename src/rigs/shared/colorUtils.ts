/**
 * Shared deterministic color and hashing utilities for all 2D & 3D procedural rigs.
 */

export function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [128, 128, 128];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Lightens (factor > 0) or darkens (factor < 0) a hex color deterministically.
 */
export function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  if (factor >= 0) {
    return `rgb(${clampByte(r + (255 - r) * factor)}, ${clampByte(g + (255 - g) * factor)}, ${clampByte(b + (255 - b) * factor)})`;
  }
  const mul = Math.max(0, 1 + factor);
  return `rgb(${clampByte(r * mul)}, ${clampByte(g * mul)}, ${clampByte(b * mul)})`;
}

export function hashKey(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
