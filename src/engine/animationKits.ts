import type {
  Stickman2DKitStyle,
  VideoTemplateStyle,
  VoiceEmotion,
} from '../types/studio.ts';

export interface AnimationKitSpec {
  id: VideoTemplateStyle;
  label: string;
  shortLabel: string;
  tagline: string;
  dimension: '3d' | '2d_cutout';
  stepCadenceFrames: number; // 1 = smooth 30/60fps, 2 = 15fps stepped, 3 = 10-12fps paper stop-motion
  paperBoilPx: number;
  inkColor: string;
  outlineStyle: 'comic_ink' | 'graphite_paper' | 'modern_vector' | 'voxel_pbr';
  cardstockColor: string;
  enableHalftone: boolean;
  enablePaperGrain: boolean;
  enableMotionTrails: boolean;
  defaultStrokeWidth: number;
  defaultCutCadenceSec: number;
  rimLightBoost: number;
  recommendedCameraFovDelta: number;
}

export const ANIMATION_KIT_CATALOG: Record<VideoTemplateStyle, AnimationKitSpec> = {
  voxel_3d: {
    id: 'voxel_3d',
    label: 'Drama Animation Kit (3D)',
    shortLabel: 'Drama 3D',
    tagline: '3D Voxel & Sculta acting grammar, rim lighting, recoil physics & grip IK',
    dimension: '3d',
    stepCadenceFrames: 1,
    paperBoilPx: 0,
    inkColor: '#0B0D12',
    outlineStyle: 'voxel_pbr',
    cardstockColor: '#FAF8F2',
    enableHalftone: false,
    enablePaperGrain: false,
    enableMotionTrails: false,
    defaultStrokeWidth: 8,
    defaultCutCadenceSec: 4,
    rimLightBoost: 1.25,
    recommendedCameraFovDelta: -2,
  },
  rick_clips_2d_v3: {
    id: 'rick_clips_2d_v3',
    label: '2D Stickman Rick Clips v3',
    shortLabel: 'Rick Clips v3',
    tagline: '15fps stepped cutout ink, Ben-Day halftones, cardstock border & comic FX',
    dimension: '2d_cutout',
    stepCadenceFrames: 2,
    paperBoilPx: 0,
    inkColor: '#0B0D12',
    outlineStyle: 'comic_ink',
    cardstockColor: '#FAF8F2',
    enableHalftone: true,
    enablePaperGrain: true,
    enableMotionTrails: false,
    defaultStrokeWidth: 10,
    defaultCutCadenceSec: 3,
    rimLightBoost: 1.0,
    recommendedCameraFovDelta: 0,
  },
  paper_stickman: {
    id: 'paper_stickman',
    label: 'Paper Stickman Kit',
    shortLabel: 'Paper Stickman',
    tagline: '12fps stop-motion paper boil, torn craft-cardstock cutout & graphite ink',
    dimension: '2d_cutout',
    stepCadenceFrames: 3,
    paperBoilPx: 2.2,
    inkColor: '#1F1B18',
    outlineStyle: 'graphite_paper',
    cardstockColor: '#F5EFE1',
    enableHalftone: false,
    enablePaperGrain: true,
    enableMotionTrails: false,
    defaultStrokeWidth: 9,
    defaultCutCadenceSec: 3.5,
    rimLightBoost: 0.95,
    recommendedCameraFovDelta: 1,
  },
  modern_stickman: {
    id: 'modern_stickman',
    label: 'Modern Stickman Kit',
    shortLabel: 'Modern Stickman',
    tagline: '30fps spring-eased vector geometry, flat editorial palette & motion trails',
    dimension: '2d_cutout',
    stepCadenceFrames: 1,
    paperBoilPx: 0,
    inkColor: '#0F172A',
    outlineStyle: 'modern_vector',
    cardstockColor: '#F8FAFC',
    enableHalftone: false,
    enablePaperGrain: false,
    enableMotionTrails: true,
    defaultStrokeWidth: 11,
    defaultCutCadenceSec: 2.5,
    rimLightBoost: 1.05,
    recommendedCameraFovDelta: 0,
  },
};

export const ANIMATION_KIT_ORDER: VideoTemplateStyle[] = [
  'voxel_3d',
  'rick_clips_2d_v3',
  'paper_stickman',
  'modern_stickman',
];

export function is2DStickmanKit(style: VideoTemplateStyle | undefined): style is Stickman2DKitStyle {
  return (
    style === 'rick_clips_2d_v3' ||
    style === 'paper_stickman' ||
    style === 'modern_stickman'
  );
}

export function getAnimationKitSpec(style: VideoTemplateStyle | undefined): AnimationKitSpec {
  return ANIMATION_KIT_CATALOG[style ?? 'voxel_3d'] ?? ANIMATION_KIT_CATALOG.voxel_3d;
}

/**
 * Deterministic stepped frame clock per animation kit.
 * Rick Clips v3 steps at ~15fps, Paper Stickman steps at ~10-12fps for tactile stop-motion,
 * Modern Stickman & Drama 3D run full-rate smooth interpolation.
 */
export function computeKitEffectiveFrame(
  frame: number,
  style: VideoTemplateStyle | undefined
): number {
  const spec = getAnimationKitSpec(style);
  const safeFrame = Math.max(0, Math.floor(frame));
  if (spec.stepCadenceFrames <= 1) return safeFrame;
  return Math.floor(safeFrame / spec.stepCadenceFrames) * spec.stepCadenceFrames;
}

/**
 * Deterministic paper-boil micro-offset for Paper Stickman stop-motion aesthetics.
 * Strictly pure function of (frame, seed) — never uses Math.random().
 */
export function computePaperBoilOffset(
  frame: number,
  seed: number,
  style: VideoTemplateStyle | undefined
): { dx: number; dy: number; rotRad: number } {
  const spec = getAnimationKitSpec(style);
  if (spec.paperBoilPx <= 0) return { dx: 0, dy: 0, rotRad: 0 };
  const stepIndex = Math.floor(Math.max(0, frame) / spec.stepCadenceFrames);
  const hashA = Math.sin((stepIndex + 1) * 12.9898 + seed * 78.233) * 43758.5453;
  const hashB = Math.sin((stepIndex + 7) * 93.9898 + seed * 37.719) * 24634.6345;
  const fracA = hashA - Math.floor(hashA);
  const fracB = hashB - Math.floor(hashB);
  const dx = (fracA - 0.5) * 2 * spec.paperBoilPx;
  const dy = (fracB - 0.5) * 2 * spec.paperBoilPx;
  const rotRad = (fracA - 0.5) * 0.022;
  return { dx, dy, rotRad };
}

/**
 * Drama Animation Kit intensity profile derived from emotional beats.
 * Drives heightened rim contrast, slow push-in dolly tension, and acting pause cadence.
 */
export function computeDramaIntensityProfile(emotion: VoiceEmotion, exaggeration: number): {
  rimMultiplier: number;
  dollyTension: number;
  recoilAmplifier: number;
} {
  const ex = Math.max(0, Math.min(1, exaggeration));
  switch (emotion) {
    case 'dramatic':
      return { rimMultiplier: 1.45 + ex * 0.3, dollyTension: 1.25, recoilAmplifier: 1.25 };
    case 'epic':
      return { rimMultiplier: 1.5 + ex * 0.35, dollyTension: 1.35, recoilAmplifier: 1.35 };
    case 'shocked':
      return { rimMultiplier: 1.35 + ex * 0.25, dollyTension: 1.15, recoilAmplifier: 1.45 };
    case 'excited':
      return { rimMultiplier: 1.2 + ex * 0.2, dollyTension: 1.1, recoilAmplifier: 1.15 };
    case 'happy':
      return { rimMultiplier: 1.1, dollyTension: 1.0, recoilAmplifier: 1.0 };
    case 'calm':
    default:
      return { rimMultiplier: 0.95, dollyTension: 0.85, recoilAmplifier: 0.85 };
  }
}
