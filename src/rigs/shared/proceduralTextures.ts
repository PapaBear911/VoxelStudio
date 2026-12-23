import * as THREE from 'three';
import type { RobloxFaceStyle, VoiceEmotion } from '../../types/studio';
import type { MouthViseme } from '../../engine/deterministicKinematics';
import { createSeededRandom } from '../../engine/remotionCore';
import { hashKey, shadeHex } from './colorUtils';

const textureCache = new Map<string, THREE.CanvasTexture>();

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

/**
 * Disposes all cached procedural CanvasTextures (useful for GPU cleanup / test teardown).
 */
export function disposeProceduralTextures(): void {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
}

function makeCanvasTexture(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  opts: {
    pixelated?: boolean;
    repeat?: number;
    isDataMap?: boolean;
    anisotropy?: number;
  } = {}
): THREE.CanvasTexture {
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  // Color maps MUST use sRGB; bump/roughness/metalness data maps stay linear (NoColorSpace)
  if (!opts.isDataMap) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (opts.repeat && opts.repeat !== 1) {
    tex.repeat.set(opts.repeat, opts.repeat);
  }
  if (opts.pixelated) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestMipmapLinearFilter;
  } else {
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = opts.anisotropy ?? 8;
  }
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function makePixelTexture(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  pixelated = true,
  repeat = 1
): THREE.CanvasTexture {
  return makeCanvasTexture(key, size, draw, { pixelated, repeat });
}

/**
 * Generates subtle micro-fabric weave or leather grain noise directly onto a 2D canvas.
 */
function paintMicroWeave(
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  step: number,
  alphaLight: number,
  alphaDark: number,
  diagonal = false
) {
  const rng = createSeededRandom(seed);
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const parity = diagonal ? ((x + y) / step) % 2 : ((x / step) + (y / step)) % 2;
      const jitter = (rng() - 0.5) * 0.04;
      if (parity < 1) {
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0.01, alphaLight + jitter).toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(0,0,0,${Math.max(0.01, alphaDark + jitter).toFixed(3)})`;
      }
      ctx.fillRect(x, y, step, step);
    }
  }
}

/**
 * Adds a subtle sculpted bevel/AO edge frame around a block face so voxel parts separate crisply.
 */
function paintBlockEdgeBevel(ctx: CanvasRenderingContext2D, size: number, strength = 0.16) {
  const topGrad = ctx.createLinearGradient(0, 0, 0, size * 0.14);
  topGrad.addColorStop(0, `rgba(255,255,255,${(strength * 0.75).toFixed(3)})`);
  topGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, size, size * 0.14);

  const botGrad = ctx.createLinearGradient(0, size * 0.84, 0, size);
  botGrad.addColorStop(0, 'rgba(0,0,0,0)');
  botGrad.addColorStop(1, `rgba(0,0,0,${(strength * 1.15).toFixed(3)})`);
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, size * 0.84, size, size * 0.16);

  const leftGrad = ctx.createLinearGradient(0, 0, size * 0.1, 0);
  leftGrad.addColorStop(0, `rgba(0,0,0,${(strength * 0.55).toFixed(3)})`);
  leftGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, size * 0.1, size);

  const rightGrad = ctx.createLinearGradient(size * 0.9, 0, size, 0);
  rightGrad.addColorStop(0, 'rgba(0,0,0,0)');
  rightGrad.addColorStop(1, `rgba(0,0,0,${(strength * 0.55).toFixed(3)})`);
  ctx.fillStyle = rightGrad;
  ctx.fillRect(size * 0.9, 0, size * 0.1, size);
}

// ============================================================================
// ENVIRONMENT VOXEL TEXTURES
// ============================================================================

export function getVoxelGroundTexture(
  biome: 'plains_village' | 'taiga_forest' | 'sunset_mesa' | 'snowy_peaks' | 'nether_bastion'
): THREE.CanvasTexture {
  return makePixelTexture(
    `ground-${biome}`,
    64,
    (ctx, size) => {
      const rng = createSeededRandom(biome.length * 9187);
      const palettes: Record<typeof biome, string[]> = {
        plains_village: ['#4f8c38', '#56973d', '#467e31', '#63a346', '#4a8535'],
        taiga_forest: ['#396340', '#417048', '#315437', '#49794f', '#385c3d'],
        sunset_mesa: ['#c46233', '#b3552b', '#d47441', '#a64d27', '#cc6b39'],
        snowy_peaks: ['#dbe6f2', '#e8f0f8', '#cbd9e8', '#f2f7fc', '#d2dfed'],
        nether_bastion: ['#3b242c', '#472a33', '#2e1b22', '#523039', '#351f26'],
      };
      const cols = palettes[biome];
      const cell = size / 16;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
      ctx.fillStyle = biome === 'nether_bastion' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(0,0,0,0.06)';
      for (let i = 0; i < 24; i++) {
        const px = Math.floor(rng() * 16) * cell;
        const py = Math.floor(rng() * 16) * cell;
        ctx.fillRect(px, py, cell, cell);
      }
    },
    true,
    18
  );
}

export function getCustomGroundTexture(
  specId: string,
  groundColors: [string, string, string, string],
  groundAccent: string
): THREE.CanvasTexture {
  const key = `custom-ground-${specId}-${groundColors.join('-')}-${groundAccent}`;
  return makePixelTexture(
    key,
    64,
    (ctx, size) => {
      const rng = createSeededRandom(hashKey(key));
      const cell = size / 16;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          ctx.fillStyle = groundColors[Math.floor(rng() * groundColors.length)];
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
      ctx.fillStyle = groundAccent;
      ctx.globalAlpha = 0.24;
      for (let i = 0; i < 28; i++) {
        const px = Math.floor(rng() * 16) * cell;
        const py = Math.floor(rng() * 16) * cell;
        ctx.fillRect(px, py, cell, cell);
      }
      ctx.globalAlpha = 1;
    },
    true,
    18
  );
}

export function getCobblestoneTexture(): THREE.CanvasTexture {
  return makePixelTexture(
    'cobblestone',
    64,
    (ctx, size) => {
      const rng = createSeededRandom(4421);
      ctx.fillStyle = '#5a6069';
      ctx.fillRect(0, 0, size, size);
      const tones = ['#737a84', '#646b75', '#858d97', '#535963', '#7b838e'];
      const stones = [
        [2, 2, 18, 14],
        [22, 2, 20, 14],
        [44, 2, 18, 14],
        [2, 18, 14, 14],
        [18, 18, 22, 14],
        [42, 18, 20, 14],
        [2, 34, 22, 14],
        [26, 34, 16, 14],
        [44, 34, 18, 14],
        [2, 50, 16, 12],
        [20, 50, 22, 12],
        [44, 50, 18, 12],
      ];
      for (const [x, y, w, h] of stones) {
        ctx.fillStyle = tones[Math.floor(rng() * tones.length)];
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x, y, w, 2);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x, y + h - 2, w, 2);
      }
    },
    true,
    4
  );
}

export function getOakPlanksTexture(): THREE.CanvasTexture {
  return makePixelTexture(
    'oak-planks',
    64,
    (ctx, size) => {
      const rng = createSeededRandom(8812);
      const shades = ['#a97d4f', '#9b7045', '#b58858', '#8f663e'];
      const plankH = size / 4;
      for (let row = 0; row < 4; row++) {
        ctx.fillStyle = shades[row % shades.length];
        ctx.fillRect(0, row * plankH, size, plankH);
        for (let g = 0; g < 6; g++) {
          ctx.fillStyle = rng() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,235,200,0.07)';
          ctx.fillRect(0, row * plankH + Math.floor(rng() * plankH), size, 2);
        }
        ctx.fillStyle = '#5c3f24';
        ctx.fillRect(0, row * plankH + plankH - 2, size, 2);
        const vX = ((row % 2) * 32 + 16) % size;
        ctx.fillRect(vX, row * plankH, 2, plankH);
      }
    },
    true,
    2
  );
}

export function getRoofShinglesTexture(): THREE.CanvasTexture {
  return makePixelTexture(
    'roof-shingles',
    64,
    (ctx, size) => {
      ctx.fillStyle = '#5e3528';
      ctx.fillRect(0, 0, size, size);
      const rows = 8;
      const rh = size / rows;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * 8;
        for (let x = -8; x < size + 8; x += 16) {
          ctx.fillStyle = (r + x) % 3 === 0 ? '#744030' : '#663829';
          ctx.fillRect(x + offset, r * rh, 14, rh - 2);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(x + offset, (r + 1) * rh - 2, 16, 2);
        }
      }
    },
    true,
    3
  );
}

// ============================================================================
// 3D CHARACTER RIG HIGH-FIDELITY PBR TEXTURE SETS
// ============================================================================

export interface RobloxFacialAttributes {
  eyebrowLift: number; // -1..1
  eyeSquint: number; // 0..1
  gazeX: number; // -1..1
  gazeY: number; // -1..1
  blushIntensity: number; // 0..1
  sweatDrop: boolean;
}

/**
 * 512x512 Studio-Grade Procedural Facial Texture with iris ring gradients,
 * sclera shading, upper lash line, dual catchlights, dynamic eyebrows,
 * sculpted nose highlight, warm cheek blush, and 5 articulated phoneme visemes.
 */
export function getRobloxFaceTexture(
  face: RobloxFaceStyle,
  skinColor: string,
  emotion: VoiceEmotion = 'excited',
  viseme: MouthViseme = 'closed',
  blink = false,
  attrs?: Partial<RobloxFacialAttributes>
): THREE.CanvasTexture {
  const eyebrowLift = Math.round((attrs?.eyebrowLift ?? 0) * 4) / 4;
  const eyeSquint = Math.round((attrs?.eyeSquint ?? 0) * 4) / 4;
  const gazeX = Math.round((attrs?.gazeX ?? 0) * 2) / 2;
  const gazeY = Math.round((attrs?.gazeY ?? 0) * 2) / 2;
  const blushIntensity =
    Math.round((attrs?.blushIntensity ?? (emotion === 'happy' || emotion === 'excited' ? 0.6 : 0)) * 4) / 4;
  const sweatDrop = Boolean(attrs?.sweatDrop);

  return makeCanvasTexture(
    `roblox-face-v3-${face}-${skinColor}-${emotion}-${viseme}-${blink ? 1 : 0}-${eyebrowLift}-${eyeSquint}-${gazeX}-${gazeY}-${blushIntensity}-${sweatDrop ? 1 : 0}`,
    512,
    (ctx, size) => {
      const s = size / 128; // scale factor = 4 for crisp 512x512 studio facial rendering
      ctx.save();
      ctx.scale(s, s);

      // Rich sculpted skin base with soft forehead glow & jaw shadow
      ctx.fillStyle = skinColor;
      ctx.fillRect(0, 0, 128, 128);

      const radialGlow = ctx.createRadialGradient(64, 48, 8, 64, 58, 76);
      radialGlow.addColorStop(0, 'rgba(255,250,240,0.22)');
      radialGlow.addColorStop(0.55, 'rgba(255,255,255,0)');
      radialGlow.addColorStop(1, 'rgba(60,25,10,0.16)');
      ctx.fillStyle = radialGlow;
      ctx.fillRect(0, 0, 128, 128);

      // Subtle hairline fringe shadow at top of forehead
      const browShadow = ctx.createLinearGradient(0, 0, 0, 18);
      browShadow.addColorStop(0, 'rgba(25, 18, 14, 0.24)');
      browShadow.addColorStop(1, 'rgba(25, 18, 14, 0)');
      ctx.fillStyle = browShadow;
      ctx.fillRect(0, 0, 128, 18);

      // Soft warm cheek & nose-bridge subsurface tone
      ctx.fillStyle = 'rgba(255, 150, 130, 0.08)';
      ctx.beginPath();
      ctx.ellipse(64, 65, 36, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted nose bridge highlight + subtle underside shadow
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.beginPath();
      ctx.roundRect(61.5, 57, 5, 11, 2.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(70,35,20,0.14)';
      ctx.beginPath();
      ctx.ellipse(64, 70, 5.5, 2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dynamic radial cheek blush + tiny anime gloss dots
      if (blushIntensity > 0.12) {
        for (const bx of [26, 102]) {
          const bGrad = ctx.createRadialGradient(bx, 73, 1, bx, 73, 13);
          bGrad.addColorStop(0, `rgba(244, 63, 94, ${(0.42 * blushIntensity).toFixed(2)})`);
          bGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.ellipse(bx, 73, 13, 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Expressive 5-viseme mouth renderer with shaded oral cavity, lip contour & gloss
      const drawMouth = () => {
        if (viseme === 'o_round') {
          const cavGrad = ctx.createRadialGradient(64, 86, 2, 64, 92, 15);
          cavGrad.addColorStop(0, '#3B1820');
          cavGrad.addColorStop(1, '#18090C');
          ctx.fillStyle = cavGrad;
          ctx.beginPath();
          ctx.ellipse(64, 90, 11.5, 14.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#18181B';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.ellipse(64, 98, 6.5, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.ellipse(64, 107, 6, 1.5, 0, 0, Math.PI * 2);
          ctx.fill();
          return;
        }

        if (viseme === 'wide') {
          ctx.fillStyle = '#241016';
          ctx.beginPath();
          if (emotion === 'shocked') {
            ctx.ellipse(64, 90, 15, 19, 0, 0, Math.PI * 2);
          } else {
            ctx.roundRect(41, 78, 46, 25, 10);
          }
          ctx.fill();
          ctx.strokeStyle = '#18181B';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          // Upper teeth with subtle enamel sheen
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.roundRect(46, 80, 36, 6.5, 2.5);
          ctx.fill();
          // Shaded tongue
          const tongueGrad = ctx.createLinearGradient(0, 92, 0, 103);
          tongueGrad.addColorStop(0, '#FB7185');
          tongueGrad.addColorStop(1, '#E11D48');
          ctx.fillStyle = tongueGrad;
          ctx.beginPath();
          ctx.ellipse(64, 97.5, 13.5, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          return;
        }

        if (viseme === 'smile_open') {
          ctx.fillStyle = '#241016';
          ctx.beginPath();
          ctx.moveTo(41, 83);
          ctx.quadraticCurveTo(64, 87, 87, 83);
          ctx.quadraticCurveTo(85, 102, 64, 102);
          ctx.quadraticCurveTo(43, 102, 41, 83);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#18181B';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(46, 84, 36, 5.5);
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.ellipse(64, 96.5, 10.5, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();
          return;
        }

        if (viseme === 'half') {
          ctx.fillStyle = '#241016';
          ctx.beginPath();
          ctx.roundRect(46, 82, 36, 15, 7);
          ctx.fill();
          ctx.strokeStyle = '#18181B';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(51, 84, 26, 4.5);
          return;
        }

        // Closed resting mouth matched to emotion & face
        ctx.strokeStyle = '#18181B';
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        if (emotion === 'shocked' || face === 'surprised') {
          ctx.fillStyle = '#241016';
          ctx.beginPath();
          ctx.ellipse(64, 89, 9.5, 11.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (emotion === 'dramatic') {
          ctx.beginPath();
          ctx.moveTo(46, 91);
          ctx.quadraticCurveTo(64, 84, 82, 91);
          ctx.stroke();
        } else if (emotion === 'epic' || face === 'hero_visor') {
          ctx.beginPath();
          ctx.moveTo(45, 90);
          ctx.quadraticCurveTo(66, 97, 85, 84);
          ctx.stroke();
        } else if (emotion === 'excited' || emotion === 'happy') {
          ctx.beginPath();
          ctx.moveTo(40, 84);
          ctx.quadraticCurveTo(64, 104, 88, 84);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(64, 71, 22, 0.24 * Math.PI, 0.76 * Math.PI);
          ctx.stroke();
        }
        // Subtle lower-lip shine
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.ellipse(64, 98, 7, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      };

      if (face === 'hero_visor') {
        const visorColors: Record<VoiceEmotion, [string, string, string]> = {
          excited: ['#F59E0B', '#FDE68A', '#78350F'],
          epic: ['#38BDF8', '#E0F2FE', '#0C4A6E'],
          happy: ['#34D399', '#D1FAE5', '#064E3B'],
          dramatic: ['#F43F5E', '#FFE4E6', '#881337'],
          shocked: ['#C084FC', '#F3E8FF', '#581C87'],
          calm: ['#60A5FA', '#DBEAFE', '#1E3A8A'],
        };
        const [mainGlow, sheen, darkRim] = visorColors[emotion];
        // Metallic frame
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(14, 33, 100, 40, 12);
        ctx.fill();
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Inner recessed HUD glass
        const glassGrad = ctx.createLinearGradient(0, 36, 0, 70);
        glassGrad.addColorStop(0, darkRim);
        glassGrad.addColorStop(0.5, '#090D16');
        glassGrad.addColorStop(1, darkRim);
        ctx.fillStyle = glassGrad;
        ctx.beginPath();
        ctx.roundRect(19, 38, 90, 30, 8);
        ctx.fill();

        // Scanline glow bar
        ctx.fillStyle = mainGlow;
        const barH = viseme === 'wide' ? 15 : viseme === 'o_round' ? 13 : 10;
        ctx.beginPath();
        ctx.roundRect(24, 53 - barH / 2, 80, barH, 4);
        ctx.fill();

        // Diagonal glossy glass reflection across visor
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.moveTo(28, 38);
        ctx.lineTo(48, 38);
        ctx.lineTo(36, 68);
        ctx.lineTo(22, 68);
        ctx.closePath();
        ctx.fill();

        // Gaze reticle on cyber visor
        ctx.fillStyle = sheen;
        ctx.fillRect(54 + gazeX * 14, 47 + gazeY * 3, 20, 4);
        drawMouth();
        ctx.restore();
        return;
      }

      // Layered Studio Eyes: shaded sclera, dual-tone iris gradient, limbal ring, catchlights & lashes
      const irisByEmotion: Record<VoiceEmotion, [string, string]> = {
        excited: ['#1D4ED8', '#60A5FA'],
        epic: ['#0369A1', '#38BDF8'],
        happy: ['#047857', '#34D399'],
        dramatic: ['#B91C1C', '#FB7185'],
        shocked: ['#6D28D9', '#C084FC'],
        calm: ['#334155', '#94A3B8'],
      };
      const [irisDeep, irisBright] = irisByEmotion[emotion] ?? ['#1D4ED8', '#60A5FA'];

      const drawEye = (cx: number, cy: number) => {
        if (blink) {
          ctx.strokeStyle = '#18181B';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - 11.5, cy + 2);
          ctx.quadraticCurveTo(cx, cy - 3.5, cx + 11.5, cy + 2);
          ctx.stroke();
          return;
        }

        const rx = emotion === 'shocked' ? 11.8 : 10.4;
        const ry = emotion === 'shocked' ? 13.8 : 11.8 * (1 - eyeSquint * 0.34);

        // Soft ambient eye socket shadow
        ctx.fillStyle = 'rgba(65,30,15,0.12)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1.2, rx + 2, ry + 1.8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Sclera with top shadow gradient
        const scleraGrad = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
        scleraGrad.addColorStop(0, '#CBD5E1');
        scleraGrad.addColorStop(0.28, '#FFFFFF');
        scleraGrad.addColorStop(1, '#F1F5F9');
        ctx.fillStyle = scleraGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Clip iris & pupil inside sclera cleanly
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx - 0.6, ry - 0.6, 0, 0, Math.PI * 2);
        ctx.clip();

        const px = cx + gazeX * 3.2;
        const py = cy + gazeY * 2.4;
        const irisGrad = ctx.createRadialGradient(px, py + ry * 0.25, 1.5, px, py, rx * 0.8);
        irisGrad.addColorStop(0, irisBright);
        irisGrad.addColorStop(0.65, irisDeep);
        irisGrad.addColorStop(1, '#0F172A');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(px, py, rx * 0.66, ry * 0.74, 0, 0, Math.PI * 2);
        ctx.fill();

        // Deep pupil
        const pupilScale = emotion === 'shocked' ? 0.32 : 0.42;
        ctx.fillStyle = '#09090B';
        ctx.beginPath();
        ctx.ellipse(px, py, rx * pupilScale, ry * (pupilScale + 0.06), 0, 0, Math.PI * 2);
        ctx.fill();

        // Dual glossy studio catchlights
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(
          px + 2.8,
          py - 3.4,
          emotion === 'excited' || emotion === 'happy' ? 3.1 : 2.5,
          emotion === 'excited' || emotion === 'happy' ? 2.5 : 2.1,
          -0.3,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px - 2.6, py + 3.0, 1.4, 0, Math.PI * 2);
        ctx.fill();

        // Upper squint eyelid cover
        if (eyeSquint > 0.15) {
          ctx.fillStyle = skinColor;
          ctx.fillRect(cx - rx - 2, cy - ry - 3, (rx + 2) * 2, ry * eyeSquint * 0.85);
          ctx.strokeStyle = '#18181B';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(cx - rx, cy - ry + ry * eyeSquint * 0.85);
          ctx.lineTo(cx + rx, cy - ry + ry * eyeSquint * 0.85);
          ctx.stroke();
        }
        ctx.restore();

        // Crisp eye outline + thicker top lash arc
        ctx.strokeStyle = '#18181B';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      };

      drawEye(41, 54);
      drawEye(87, 54);

      // Tapered dynamic eyebrows modulated by emotion + eyebrowLift
      const liftOffset = -eyebrowLift * 5.5;
      ctx.strokeStyle = '#1C1917';
      ctx.lineWidth = 5.2;
      ctx.lineCap = 'round';
      if (emotion === 'epic' || emotion === 'dramatic' || face === 'determined' || eyebrowLift < -0.3) {
        ctx.beginPath();
        ctx.moveTo(25, 34 + liftOffset * 0.4);
        ctx.lineTo(54, 42 - liftOffset * 0.35);
        ctx.moveTo(103, 34 + liftOffset * 0.4);
        ctx.lineTo(74, 42 - liftOffset * 0.35);
        ctx.stroke();
      } else if (emotion === 'shocked' || face === 'surprised' || eyebrowLift > 0.55) {
        ctx.beginPath();
        ctx.arc(41, 36 + liftOffset * 0.6, 11.5, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(87, 36 + liftOffset * 0.6, 11.5, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else if (emotion === 'excited' || emotion === 'happy') {
        ctx.beginPath();
        ctx.arc(41, 40 + liftOffset * 0.5, 12, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(87, 40 + liftOffset * 0.5, 12, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(29, 38 + liftOffset * 0.5);
        ctx.lineTo(52, 38 + liftOffset * 0.5);
        ctx.moveTo(76, 38 + liftOffset * 0.5);
        ctx.lineTo(99, 38 + liftOffset * 0.5);
        ctx.stroke();
      }

      // Glossy comic sweat drop on tense/shocked beats
      if (sweatDrop) {
        const dropGrad = ctx.createLinearGradient(104, 22, 118, 41);
        dropGrad.addColorStop(0, '#E0F2FE');
        dropGrad.addColorStop(0.5, '#38BDF8');
        dropGrad.addColorStop(1, '#0284C7');
        ctx.fillStyle = dropGrad;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(111, 22);
        ctx.quadraticCurveTo(118, 34, 111, 41);
        ctx.quadraticCurveTo(104, 34, 111, 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(109, 32, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      drawMouth();
      ctx.restore();
    },
    { pixelated: false, anisotropy: 8 }
  );
}

/**
 * Tactile sculpted skin texture (hands, neck, front head backing) with subtle bevel & pores.
 */
export function getRobloxSkinTextureSet(skinColor: string): PbrTextureSet {
  const key = `roblox-skin-v2-${skinColor}`;
  const map = makeCanvasTexture(
    `${key}-map`,
    128,
    (ctx, size) => {
      ctx.fillStyle = skinColor;
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, hashKey(key), 4, 0.03, 0.03);
      // Warm knuckle / palm gradient
      const g = ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, 'rgba(255,255,255,0.12)');
      g.addColorStop(0.7, 'rgba(244,114,102,0.06)');
      g.addColorStop(1, 'rgba(90,40,20,0.15)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      paintBlockEdgeBevel(ctx, size, 0.14);
    },
    { anisotropy: 8 }
  );

  const bumpMap = makeCanvasTexture(
    `${key}-bump`,
    128,
    (ctx, size) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, hashKey(key) + 17, 4, 0.08, 0.08);
    },
    { isDataMap: true, anisotropy: 4 }
  );

  return { map, bumpMap };
}

/**
 * Stylized layered voxel hair textures for head top, back, and sides (sideburns + ear detail).
 */
export function getRobloxHeadHairTextures(
  skinColor: string,
  hairColor = '#2A1F1B'
): { top: THREE.CanvasTexture; back: THREE.CanvasTexture; side: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const key = `roblox-hair-v2-${skinColor}-${hairColor}`;
  const hairHighlight = shadeHex(hairColor, 0.28);
  const hairShadow = shadeHex(hairColor, -0.35);

  const drawHairStrands = (ctx: CanvasRenderingContext2D, w: number, h: number, seed: number) => {
    const rng = createSeededRandom(seed);
    ctx.fillStyle = hairColor;
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = rng() > 0.5 ? hairHighlight : hairShadow;
      ctx.globalAlpha = 0.28 + rng() * 0.22;
      ctx.fillRect(x, 0, 4 + Math.floor(rng() * 4), h);
    }
    ctx.globalAlpha = 1;
    // Glossy anime-voxel sheen band across hair
    const sheen = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.45);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, h * 0.2, w, h * 0.25);
  };

  const top = makeCanvasTexture(
    `${key}-top`,
    256,
    (ctx, size) => {
      drawHairStrands(ctx, size, size, hashKey(key) + 1);
      // Hair crown swirl highlight
      const swirl = ctx.createRadialGradient(size * 0.5, size * 0.45, 8, size * 0.5, size * 0.45, size * 0.48);
      swirl.addColorStop(0, 'rgba(255,255,255,0.18)');
      swirl.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = swirl;
      ctx.fillRect(0, 0, size, size);
      paintBlockEdgeBevel(ctx, size, 0.16);
    },
    { anisotropy: 8 }
  );

  const back = makeCanvasTexture(
    `${key}-back`,
    256,
    (ctx, size) => {
      ctx.fillStyle = skinColor;
      ctx.fillRect(0, 0, size, size);
      drawHairStrands(ctx, size, Math.round(size * 0.78), hashKey(key) + 2);
      // Tapered voxel hairline teeth at nape of neck
      ctx.fillStyle = hairShadow;
      for (let i = 0; i < 8; i++) {
        const drop = (i % 2 === 0 ? 18 : 8) + (i === 3 || i === 4 ? 10 : 0);
        ctx.fillRect(i * 32, Math.round(size * 0.74), 32, drop);
      }
      paintBlockEdgeBevel(ctx, size, 0.15);
    },
    { anisotropy: 8 }
  );

  const side = makeCanvasTexture(
    `${key}-side`,
    256,
    (ctx, size) => {
      ctx.fillStyle = skinColor;
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, hashKey(key) + 9, 4, 0.025, 0.025);
      // Top hair cap + sideburn stepping
      drawHairStrands(ctx, size, Math.round(size * 0.34), hashKey(key) + 3);
      ctx.fillStyle = hairColor;
      ctx.fillRect(0, Math.round(size * 0.3), Math.round(size * 0.36), Math.round(size * 0.44));
      ctx.fillRect(Math.round(size * 0.36), Math.round(size * 0.3), Math.round(size * 0.16), Math.round(size * 0.24));
      // Subtle stylized ear shadow
      ctx.fillStyle = shadeHex(skinColor, -0.14);
      ctx.beginPath();
      ctx.roundRect(size * 0.44, size * 0.48, size * 0.14, size * 0.2, 10);
      ctx.fill();
      paintBlockEdgeBevel(ctx, size, 0.14);
    },
    { anisotropy: 8 }
  );

  const bump = makeCanvasTexture(
    `${key}-bump`,
    256,
    (ctx, size) => {
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, size, size);
      for (let x = 0; x < size; x += 8) {
        ctx.fillStyle = x % 16 === 0 ? '#a8a8a8' : '#525252';
        ctx.fillRect(x, 0, 5, size);
      }
    },
    { isDataMap: true, anisotropy: 4 }
  );

  return { top, back, side, bump };
}

/**
 * 256x256 Detailed Tactical Jacket / Hoodie Torso PBR Set (Albedo + Bump + Roughness).
 * Includes woven cloth grain, layered V-collar undershirt, metal zipper teeth, stitched chest pockets,
 * embroidered crest emblem, leather utility belt, pouches, and brushed gold buckle.
 */
export function getRobloxShirtTextureSet(shirtColor: string): PbrTextureSet {
  const key = `roblox-shirt-v3-${shirtColor}`;
  const lightCloth = shadeHex(shirtColor, 0.2);
  const darkCloth = shadeHex(shirtColor, -0.28);
  const deepSeam = shadeHex(shirtColor, -0.45);

  const map = makeCanvasTexture(
    `${key}-map`,
    256,
    (ctx, size) => {
      // Base woven cloth
      ctx.fillStyle = shirtColor;
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, hashKey(key), 4, 0.06, 0.07);

      // Subtle vertical jacket panel shading (chest volume)
      const chestGrad = ctx.createLinearGradient(0, 0, size, 0);
      chestGrad.addColorStop(0, 'rgba(0,0,0,0.18)');
      chestGrad.addColorStop(0.25, 'rgba(255,255,255,0.08)');
      chestGrad.addColorStop(0.5, 'rgba(0,0,0,0.04)');
      chestGrad.addColorStop(0.75, 'rgba(255,255,255,0.08)');
      chestGrad.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = chestGrad;
      ctx.fillRect(0, 0, size, size);

      // Collar & dark inner tee V-neck
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(92, 0);
      ctx.lineTo(164, 0);
      ctx.lineTo(128, 36);
      ctx.closePath();
      ctx.fill();

      // Raised jacket collar lapels
      ctx.fillStyle = darkCloth;
      ctx.beginPath();
      ctx.moveTo(74, 0);
      ctx.lineTo(94, 0);
      ctx.lineTo(128, 38);
      ctx.lineTo(108, 44);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(182, 0);
      ctx.lineTo(162, 0);
      ctx.lineTo(128, 38);
      ctx.lineTo(148, 44);
      ctx.closePath();
      ctx.fill();

      // Horizontal tactical yoke accent stripe
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(0, 62, size, 20);
      ctx.fillStyle = deepSeam;
      ctx.fillRect(0, 60, size, 3);
      ctx.fillRect(0, 82, size, 3);

      // Embroidered gold hero badge on left chest
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(34, 64, 52, 26, 6);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(42, 72, 36, 10);

      // Stitched right chest pocket with flap & snap stud
      ctx.fillStyle = darkCloth;
      ctx.beginPath();
      ctx.roundRect(166, 66, 56, 46, 6);
      ctx.fill();
      ctx.fillStyle = lightCloth;
      ctx.beginPath();
      ctx.roundRect(164, 64, 60, 18, 5);
      ctx.fill();
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(194, 75, 4, 0, Math.PI * 2);
      ctx.fill();

      // Center metal zipper track + individual metallic teeth
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(122, 34, 12, size - 78);
      for (let zy = 38; zy < size - 48; zy += 7) {
        ctx.fillStyle = zy % 14 === 0 ? '#E2E8F0' : '#94A3B8';
        ctx.fillRect(124, zy, 8, 3);
      }
      // Zipper pull tab
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(123, 42, 10, 14);

      // Diagonal fabric fold creases near waist
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(24, 166);
      ctx.quadraticCurveTo(68, 178, 106, 164);
      ctx.moveTo(232, 166);
      ctx.quadraticCurveTo(188, 178, 150, 164);
      ctx.stroke();

      // Dashed top-stitching along zipper
      ctx.strokeStyle = lightCloth;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(116, 40);
      ctx.lineTo(116, size - 48);
      ctx.moveTo(140, 40);
      ctx.lineTo(140, size - 48);
      ctx.stroke();
      ctx.setLineDash([]);

      // Heavy leather utility belt + side pouches + brushed brass buckle
      const beltY = size - 44;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, beltY, size, 36);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, beltY, size, 4);
      ctx.fillRect(0, beltY + 32, size, 4);

      // Belt leather pouches
      for (const px of [24, 186]) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(px, beltY + 3, 46, 30, 5);
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(px + 18, beltY + 14, 10, 6);
      }

      // Brushed brass center buckle
      const buckleGrad = ctx.createLinearGradient(102, beltY + 4, 154, beltY + 32);
      buckleGrad.addColorStop(0, '#FDE68A');
      buckleGrad.addColorStop(0.5, '#F59E0B');
      buckleGrad.addColorStop(1, '#B45309');
      ctx.fillStyle = buckleGrad;
      ctx.beginPath();
      ctx.roundRect(102, beltY + 4, 52, 28, 5);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(112, beltY + 11, 32, 14);
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(125, beltY + 9, 6, 18);

      paintBlockEdgeBevel(ctx, size, 0.14);
    },
    { anisotropy: 8 }
  );

  const bumpMap = makeCanvasTexture(
    `${key}-bump`,
    256,
    (ctx, size) => {
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, hashKey(key) + 5, 4, 0.12, 0.12);
      // Raised pocket, badge, zipper teeth, belt & buckle
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(34, 64, 52, 26);
      ctx.fillRect(164, 64, 60, 48);
      for (let zy = 38; zy < size - 48; zy += 7) {
        ctx.fillStyle = '#ececec';
        ctx.fillRect(124, zy, 8, 3);
      }
      ctx.fillStyle = '#d4d4d4';
      ctx.fillRect(0, size - 44, size, 36);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(102, size - 40, 52, 28);
    },
    { isDataMap: true, anisotropy: 4 }
  );

  const roughnessMap = makeCanvasTexture(
    `${key}-rough`,
    256,
    (ctx, size) => {
      // Matte fabric (high value ~0.82 -> #d0d0d0)
      ctx.fillStyle = '#d2d2d2';
      ctx.fillRect(0, 0, size, size);
      // Semi-gloss leather belt (~0.45 -> #747474)
      ctx.fillStyle = '#747474';
      ctx.fillRect(0, size - 44, size, 36);
      // Glossy metallic zipper, badge & brass buckle (~0.2 -> #343434)
      ctx.fillStyle = '#343434';
      ctx.fillRect(122, 34, 12, size - 78);
      ctx.fillRect(34, 64, 52, 26);
      ctx.fillRect(102, size - 40, 52, 28);
    },
    { isDataMap: true, anisotropy: 4 }
  );

  return { map, bumpMap, roughnessMap };
}

export function getRobloxShirtTexture(shirtColor: string): THREE.CanvasTexture {
  return getRobloxShirtTextureSet(shirtColor).map;
}

/**
 * 256x256 Articulated Sleeve Texture (fabric weave, shoulder stripe, elbow pad & ribbed wrist cuff).
 */
export function getRobloxSleeveTextureSet(shirtColor: string): PbrTextureSet {
  const key = `roblox-sleeve-v2-${shirtColor}`;
  const darkCloth = shadeHex(shirtColor, -0.26);
  const lightCloth = shadeHex(shirtColor, 0.22);

  const map = makeCanvasTexture(
    `${key}-map`,
    256,
    (ctx, size) => {
      ctx.fillStyle = shirtColor;
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, hashKey(key), 4, 0.06, 0.06);

      // Sporty upper-arm stripe
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, 32, size, 20);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, 52, size, 8);

      // Reinforced dark elbow/forearm tactical patch with stitching
      ctx.fillStyle = darkCloth;
      ctx.beginPath();
      ctx.roundRect(32, 108, size - 64, 66, 12);
      ctx.fill();
      ctx.strokeStyle = lightCloth;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ribbed elastic cuff at bottom of forearm
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, size - 36, size, 36);
      for (let x = 0; x < size; x += 12) {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x, size - 36, 4, 36);
      }

      paintBlockEdgeBevel(ctx, size, 0.15);
    },
    { anisotropy: 8 }
  );

  const bumpMap = makeCanvasTexture(
    `${key}-bump`,
    256,
    (ctx, size) => {
      ctx.fillStyle = '#7c7c7c';
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, hashKey(key) + 3, 4, 0.1, 0.1);
      ctx.fillStyle = '#bcbcbc';
      ctx.fillRect(32, 108, size - 64, 66);
      for (let x = 0; x < size; x += 12) {
        ctx.fillStyle = x % 24 === 0 ? '#dcdcdc' : '#585858';
        ctx.fillRect(x, size - 36, 6, 36);
      }
    },
    { isDataMap: true, anisotropy: 4 }
  );

  return { map, bumpMap };
}

/**
 * 256x256 Heavy Cargo/Denim Pants Texture (diagonal twill weave, knee guard, side pocket & seam stitching).
 */
export function getRobloxPantsTextureSet(pantsColor: string): PbrTextureSet {
  const key = `roblox-pants-v2-${pantsColor}`;
  const darkDenim = shadeHex(pantsColor, -0.32);
  const lightDenim = shadeHex(pantsColor, 0.2);

  const map = makeCanvasTexture(
    `${key}-map`,
    256,
    (ctx, size) => {
      ctx.fillStyle = pantsColor;
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, hashKey(key), 4, 0.06, 0.08, true);

      // Vertical leg seam + contrast stitching
      ctx.fillStyle = darkDenim;
      ctx.fillRect(122, 0, 12, size);
      ctx.strokeStyle = lightDenim;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(116, 0);
      ctx.lineTo(116, size);
      ctx.moveTo(140, 0);
      ctx.lineTo(140, size);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cargo side pocket & riveted knee pad
      ctx.fillStyle = darkDenim;
      ctx.beginPath();
      ctx.roundRect(22, 46, 84, 72, 10);
      ctx.fill();
      ctx.fillStyle = lightDenim;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(22, 46, 84, 18);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(64, 58, 4, 0, Math.PI * 2);
      ctx.fill();

      // Reinforced knee pad band
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(26, 146, size - 52, 62, 12);
      ctx.fill();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(36, 156, size - 72, 14);

      paintBlockEdgeBevel(ctx, size, 0.16);
    },
    { anisotropy: 8 }
  );

  const bumpMap = makeCanvasTexture(
    `${key}-bump`,
    256,
    (ctx, size) => {
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, hashKey(key) + 11, 4, 0.12, 0.12, true);
      ctx.fillStyle = '#c0c0c0';
      ctx.fillRect(22, 46, 84, 72);
      ctx.fillStyle = '#dedede';
      ctx.fillRect(26, 146, size - 52, 62);
    },
    { isDataMap: true, anisotropy: 4 }
  );

  return { map, bumpMap };
}

/**
 * 256x256 Pebbled Tactical Leather Boot Texture (stitched leather upper, laces, lugged sole).
 */
export function getRobloxBootTextureSet(): PbrTextureSet {
  const key = 'roblox-boot-v2';
  const map = makeCanvasTexture(
    `${key}-map`,
    256,
    (ctx, size) => {
      ctx.fillStyle = '#1C1E26';
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, 5151, 3, 0.05, 0.07);

      // Ankle collar padding
      ctx.fillStyle = '#2D3342';
      ctx.fillRect(0, 0, size, 40);
      // Lace straps & metal eyelets
      for (let ly = 56; ly <= 132; ly += 24) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(68, ly, 120, 9);
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(68, ly + 4, 5, 0, Math.PI * 2);
        ctx.arc(188, ly + 4, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Reinforced leather toe bumper
      ctx.fillStyle = '#111318';
      ctx.fillRect(0, 152, size, 48);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 158);
      ctx.lineTo(size, 158);
      ctx.stroke();
      ctx.setLineDash([]);

      // Thick contrasting rubber tread sole
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 200, size, 56);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, 200, size, 8);
      for (let x = 0; x < size; x += 24) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(x + 6, 224, 12, 32);
      }
    },
    { anisotropy: 8 }
  );

  const bumpMap = makeCanvasTexture(
    `${key}-bump`,
    256,
    (ctx, size) => {
      ctx.fillStyle = '#707070';
      ctx.fillRect(0, 0, size, size);
      paintMicroWeave(ctx, size, 5152, 3, 0.14, 0.14);
      ctx.fillStyle = '#d8d8d8';
      for (let ly = 56; ly <= 132; ly += 24) {
        ctx.fillRect(68, ly, 120, 9);
      }
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(0, 200, size, 56);
    },
    { isDataMap: true, anisotropy: 4 }
  );

  const roughnessMap = makeCanvasTexture(
    `${key}-rough`,
    256,
    (ctx, size) => {
      ctx.fillStyle = '#6e6e6e'; // semi-gloss leather
      ctx.fillRect(0, 0, size, 200);
      ctx.fillStyle = '#d6d6d6'; // matte rubber sole
      ctx.fillRect(0, 200, size, 56);
    },
    { isDataMap: true, anisotropy: 4 }
  );

  return { map, bumpMap, roughnessMap };
}

/**
 * 256x256 Brushed Metallic Armor Texture (pauldrons, helmet, crown, metal trim).
 */
export function getRobloxArmorMetalTextureSet(
  baseColor = '#334155',
  trimColor = '#F59E0B'
): PbrTextureSet {
  const key = `roblox-armor-v2-${baseColor}-${trimColor}`;
  const map = makeCanvasTexture(
    `${key}-map`,
    256,
    (ctx, size) => {
      const rng = createSeededRandom(hashKey(key));
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, shadeHex(baseColor, 0.24));
      grad.addColorStop(0.5, baseColor);
      grad.addColorStop(1, shadeHex(baseColor, -0.25));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Fine horizontal brushed metal grain
      for (let y = 0; y < size; y += 2) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, y, size, 2);
      }

      // Recessed armor bevel border + accent trim stripe
      ctx.strokeStyle = 'rgba(0,0,0,0.36)';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, size - 20, size - 20);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 18, size - 36, size - 36);

      // Corner metallic rivets
      for (const [rx, ry] of [
        [32, 32],
        [size - 32, 32],
        [32, size - 32],
        [size - 32, size - 32],
      ]) {
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(rx + 2, ry + 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(rx, ry, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { anisotropy: 8 }
  );

  const bumpMap = makeCanvasTexture(
    `${key}-bump`,
    256,
    (ctx, size) => {
      const rng = createSeededRandom(hashKey(key) + 19);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 2) {
        ctx.fillStyle = rng() > 0.5 ? '#969696' : '#6c6c6c';
        ctx.fillRect(0, y, size, 2);
      }
      ctx.strokeStyle = '#303030';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, size - 20, size - 20);
      for (const [rx, ry] of [
        [32, 32],
        [size - 32, 32],
        [32, size - 32],
        [size - 32, size - 32],
      ]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(rx, ry, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { isDataMap: true, anisotropy: 4 }
  );

  const roughnessMap = makeCanvasTexture(
    `${key}-rough`,
    256,
    (ctx, size) => {
      ctx.fillStyle = '#484848'; // sleek brushed metal
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#a0a0a0'; // rougher seam grooves
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, size - 20, size - 20);
    },
    { isDataMap: true, anisotropy: 4 }
  );

  return { map, bumpMap, roughnessMap };
}

/**
 * 256x256 Ripstop Canvas Backpack Texture with flap, straps & stitched grid.
 */
export function getRobloxBackpackTextureSet(): PbrTextureSet {
  const key = 'roblox-backpack-v2';
  const map = makeCanvasTexture(
    `${key}-map`,
    256,
    (ctx, size) => {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, size, size);
      // Ripstop grid weave
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < size; i += 16) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }
      // Top flap + webbing straps
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, size, 86);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(46, 0, 26, size);
      ctx.fillRect(size - 72, 0, 26, size);
      // Lower zipped pouch
      ctx.fillStyle = '#3B485B';
      ctx.beginPath();
      ctx.roundRect(22, 126, size - 44, 102, 10);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(36, 146, size - 72, 8);
      paintBlockEdgeBevel(ctx, size, 0.16);
    },
    { anisotropy: 8 }
  );

  const bumpMap = makeCanvasTexture(
    `${key}-bump`,
    256,
    (ctx, size) => {
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(46, 0, 26, size);
      ctx.fillRect(size - 72, 0, 26, size);
      ctx.fillRect(22, 126, size - 44, 102);
    },
    { isDataMap: true, anisotropy: 4 }
  );

  return { map, bumpMap };
}

/**
 * Equipment PBR textures for held weapons/shields (crystal facets, carved oak wood, forged netherite/gold).
 */
export function getEquipmentCrystalTexture(baseHex = '#38BDF8'): PbrTextureSet {
  const key = `equip-crystal-v2-${baseHex}`;
  const map = makeCanvasTexture(
    `${key}-map`,
    128,
    (ctx, size) => {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, shadeHex(baseHex, 0.45));
      grad.addColorStop(0.5, baseHex);
      grad.addColorStop(1, shadeHex(baseHex, -0.35));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      // Crystalline geometric facets
      const facets = [
        [0, 0, 64, 48, 'rgba(255,255,255,0.28)'],
        [64, 0, 128, 64, 'rgba(0,0,0,0.14)'],
        [0, 48, 84, 128, 'rgba(255,255,255,0.14)'],
        [44, 24, 108, 104, 'rgba(255,255,255,0.2)'],
      ] as const;
      for (const [x1, y1, x2, y2, col] of facets) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y1 + 18);
        ctx.lineTo(x2 - 14, y2);
        ctx.closePath();
        ctx.fill();
      }
    },
    { anisotropy: 8 }
  );

  const bumpMap = makeCanvasTexture(
    `${key}-bump`,
    128,
    (ctx, size) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(size, size);
      ctx.moveTo(size, 0);
      ctx.lineTo(0, size);
      ctx.stroke();
    },
    { isDataMap: true, anisotropy: 4 }
  );

  return { map, bumpMap };
}

export function getEquipmentWoodTexture(baseHex = '#8B5A2B'): PbrTextureSet {
  const key = `equip-wood-v2-${baseHex}`;
  const map = makeCanvasTexture(
    `${key}-map`,
    128,
    (ctx, size) => {
      const rng = createSeededRandom(hashKey(key));
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, size, size);
      for (let x = 0; x < size; x += 4) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,235,205,0.12)' : 'rgba(30,15,5,0.16)';
        ctx.fillRect(x, 0, 3, size);
      }
      // Plank seams for shields/handles
      ctx.fillStyle = 'rgba(20,10,4,0.35)';
      ctx.fillRect(41, 0, 3, size);
      ctx.fillRect(85, 0, 3, size);
    },
    { anisotropy: 8 }
  );

  const bumpMap = makeCanvasTexture(
    `${key}-bump`,
    128,
    (ctx, size) => {
      const rng = createSeededRandom(hashKey(key) + 7);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      for (let x = 0; x < size; x += 4) {
        ctx.fillStyle = rng() > 0.5 ? '#9c9c9c' : '#606060';
        ctx.fillRect(x, 0, 3, size);
      }
      ctx.fillStyle = '#282828';
      ctx.fillRect(41, 0, 3, size);
      ctx.fillRect(85, 0, 3, size);
    },
    { isDataMap: true, anisotropy: 4 }
  );

  return { map, bumpMap };
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  return makePixelTexture(
    'contact-shadow-radial',
    128,
    (ctx, size) => {
      const half = size / 2;
      const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
      grad.addColorStop(0, 'rgba(0,0,0,0.58)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.24)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    },
    false,
    1
  );
}
