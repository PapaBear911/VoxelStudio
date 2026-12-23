import type { VideoCompositionConfig, WordTiming } from '../types/studio.ts';
import type { ProductionState } from '../types/pipeline.ts';
import { hashCompositionSeed } from '../engine/remotionCore.ts';

export interface LearningBlock {
  id: string;
  scope: 'GLOBAL' | 'PROJECT';
  projectId?: string;
  stage?: string;
  title: string;
  rule: string;
  tags?: string[];
  qaCode?: string;
  verifiedCount?: number;
  verifiedAt?: string;
  createdAt?: string;
}

export interface ContactSheetTile {
  index: number;
  frame: number;
  timeSec: number;
  label?: string;
  meanLuminance: number;
  isBlack: boolean;
  isCutBoundary?: boolean;
}

export interface ContactSheetQaReport {
  capturedAt: string;
  width: number;
  height: number;
  dataUrl: string;
  tiles: ContactSheetTile[];
  lastFrameMad: number;
  maxOsc: number;
  blackFrameCount: number;
  freezeEventCount: number;
  gatePassed: boolean;
  summary: string;
}

export interface SpliceAgentFinding {
  id: string;
  severity: 'P0' | 'P1' | 'P2';
  sceneId: string;
  agent:
    | 'Screenplay & Video Bible Auditor'
    | 'Flicker, Transition & Technical QA Inspector'
    | 'Animation, Physics Motion & Emotion Reviewer'
    | 'Visual Design & Cinematography Director';
  summary: string;
  fixAction: string;
}

export interface SpliceReviewReport {
  id?: string;
  providerUsed: string;
  gateId?: 'LB-GLOBAL-MULTIAGENT-SPLICE-QA';
  passed?: boolean;
  overallScore?: number;
  consolidatedPolishSummary: string;
  findings: SpliceAgentFinding[];
  p0Count: number;
  p1Count: number;
  p2Count: number;
  reviewedAt: string;
}

export const DEFAULT_LEARNING_BLOCKS: LearningBlock[] = [
  {
    id: 'LB-GLOBAL-MULTIAGENT-SPLICE-QA',
    scope: 'GLOBAL',
    stage: 'First-Render Multi-Agent Splice Review',
    title: 'Parallel 4-Agent Per-Scene Splice Audit',
    rule: 'On every first render of a multi-scene video, split into per-scene splices and run 4 parallel audits (Screenplay/Bible, Technical/Flicker, Physics/Emotion, Cinematography), consolidating P0/P1/P2 fixes into a single polish pass.',
    verifiedCount: 6,
    createdAt: '2026-12-13T00:00:00.000Z',
  },
  {
    id: 'LB-GLOBAL-DEPTHWRITE-RENDERORDER',
    scope: 'GLOBAL',
    stage: 'Physics-First 3D Scene & Rig Assembly',
    title: 'Explicit depthWrite & renderOrder for Decals and Ghost Shells',
    rule: 'Set depthWrite: false with explicit renderOrder (1 on Roblox face decals, 2 on GhostRingAura / transparent companion shells) so facial expressions and ghost halos never Z-fight or flicker.',
    verifiedCount: 5,
    createdAt: '2026-12-13T00:00:00.000Z',
  },
  {
    id: 'LB-GLOBAL-LUFS-AUDIO-DUCK',
    scope: 'GLOBAL',
    stage: 'Audio Timing & Mix (-16 LUFS)',
    title: 'Broadcast -16 LUFS Normalization & Window Fit',
    rule: 'Trim silence, apply pitch-preserving FFmpeg atempo so TTS fits each shot window, normalize master mix to -16 LUFS (-1.5 dBTP), and apply a clean 0.35s end fade-out.',
    verifiedCount: 5,
    createdAt: '2026-12-13T00:00:00.000Z',
  },
  {
    id: 'LB-GLOBAL-LAST-FRAME-MAD',
    scope: 'GLOBAL',
    stage: 'Pre-Render Contact Sheet & Cut-Boundary Gate',
    title: '4x3 Contact Sheet & Cut-Boundary Stability Thresholds',
    rule: 'Render a 4x3 (12-frame) preview sheet plus N-2/N-1 final frames and assert last_frame_mad <= 22.0, max_osc <= 0.15, and 0 black/freeze events before full 1080p30 export.',
    verifiedCount: 4,
    createdAt: '2026-12-13T00:00:00.000Z',
  },
  {
    id: 'LB-GLOBAL-SOLID-VS-GHOST-COLLIDER',
    scope: 'GLOBAL',
    stage: 'Physics-First 3D Scene & Rig Assembly',
    title: 'Solid-Body vs. Ghost Collider Separation',
    rule: 'Enforce strict solid-body AABB + swept CCD non-passthrough unless an entity is explicitly tagged ghost: true in both Story Bible and 3D rig config.',
    verifiedCount: 4,
    createdAt: '2026-12-13T00:00:00.000Z',
  },
  {
    id: 'LB-GLOBAL-REPEAT-WRAP-UV',
    scope: 'GLOBAL',
    stage: 'Physics-First 3D Scene & Rig Assembly',
    title: 'Memoized RepeatWrapping UVs & ±18 Shadow Frustum',
    rule: 'Use memoized THREE.RepeatWrapping procedural CanvasTextures on voxel ground/walls/roofs, paired with rim directionalLight and a ±18 orthographic shadow frustum.',
    verifiedCount: 4,
    createdAt: '2026-12-13T00:00:00.000Z',
  },
];

function formatAssTime(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const cs = Math.min(99, Math.round((safe - Math.floor(safe)) * 100));
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

/**
 * Generates an Advanced SubStation Alpha (subtitles.ass) file synced to
 * word-level timings for FFmpeg burn-in during 1080p30 / 9:16 Shorts mastering.
 */
export function generateAssSubtitles(
  wordTimings: WordTiming[],
  aspectRatio: '9:16' | '16:9',
  title = 'Voxel Drama Studio'
): string {
  const playResX = aspectRatio === '9:16' ? 1080 : 1920;
  const playResY = aspectRatio === '9:16' ? 1920 : 1080;
  const fontSize = aspectRatio === '9:16' ? 68 : 54;
  const marginV = aspectRatio === '9:16' ? 380 : 90;

  const header = `[Script Info]
Title: ${title.replace(/[\r\n]+/g, ' ').slice(0, 80)}
ScriptType: v4.00+
PlayResX: ${playResX}
PlayResY: ${playResY}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,${fontSize},&H00FFFFFF,&H0000B4FF,&H00120D0B,&H80000000,-1,0,0,0,100,100,0,0,1,4,2,2,60,60,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`;

  const lines: string[] = [];
  const chunkSize = aspectRatio === '9:16' ? 3 : 5;
  for (let i = 0; i < wordTimings.length; i += chunkSize) {
    const group = wordTimings.slice(i, i + chunkSize);
    if (group.length === 0) continue;
    const start = formatAssTime(group[0].startSec);
    const end = formatAssTime(group[group.length - 1].endSec);
    const text = group
      .map((w) => {
        const clean = w.word.replace(/[{}]/g, '');
        return w.emphasis ? `{\\c&H0012B5FA&}${clean.toUpperCase()}{\\c&H00FFFFFF&}` : clean;
      })
      .join(' ');
    lines.push(`Dialogue: 0,${start},${end},Default,,0,0,0,,${text}`);
  }

  return `${header}\n${lines.join('\n')}\n`;
}

/**
 * Pure pixel-level Mean Absolute Difference (0..255) between two RGBA buffers.
 * Used for last_frame_mad <= 22.0 and temporal oscillation checks.
 */
export function computePixelMad(bufA: Uint8ClampedArray, bufB: Uint8ClampedArray): number {
  const len = Math.min(bufA.length, bufB.length);
  if (len === 0) return 0;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < len; i += 4) {
    const lumA = 0.299 * bufA[i] + 0.587 * bufA[i + 1] + 0.114 * bufA[i + 2];
    const lumB = 0.299 * bufB[i] + 0.587 * bufB[i + 1] + 0.114 * bufB[i + 2];
    sum += Math.abs(lumA - lumB);
    count++;
  }
  return count > 0 ? Number((sum / count).toFixed(2)) : 0;
}

/**
 * Computes normalized oscillation score (0..1) across sequential frame luminances
 * to detect flicker/strobing anomalies (must stay <= 0.15).
 */
export function computeLuminanceOscillation(luminances: number[]): number {
  if (luminances.length < 3) return 0;
  let maxOsc = 0;
  for (let i = 1; i < luminances.length - 1; i++) {
    const d1 = luminances[i] - luminances[i - 1];
    const d2 = luminances[i + 1] - luminances[i];
    if (d1 * d2 < 0) {
      const swing = Math.min(Math.abs(d1), Math.abs(d2)) / 255;
      if (swing > maxOsc) maxOsc = swing;
    }
  }
  return Number(maxOsc.toFixed(4));
}

/**
 * Builds the Pre-Production Manifest Bundle (storyboard.json, asset_manifest.json,
 * continuity_state.json, voice_cast.json, subtitles.ass) synced to current state.
 */
export function buildProductionManifestBundle(
  state: ProductionState,
  config: VideoCompositionConfig
) {
  const seedHash = hashCompositionSeed(config);
  const totalSec = Number((config.durationInFrames / config.fps).toFixed(2));
  const sceneCount = Math.max(1, state.screenplay.scenes.length);
  const storyboard = {
    schema: 'voxeldrama.storyboard.v2',
    projectId: state.productionId,
    title: config.title,
    seed: config.seed,
    seedHash,
    fps: config.fps,
    durationSec: totalSec,
    durationInFrames: config.durationInFrames,
    aspectRatio: config.aspectRatio,
    customEnvironment: config.customEnvironment ?? null,
    shots: state.screenplay.scenes.map((sc, idx) => ({
      shotIndex: idx + 1,
      sceneId: sc.sceneId,
      title: sc.sceneTitle,
      durationSec: sc.sceneDurationSec,
      cameraRoute: sc.cameraMovement,
      shotComposition: sc.shotComposition,
      emotion: sc.characterEmotionalState,
      dialogue: sc.dialogue,
    })),
  };

  const assetManifest = {
    schema: 'voxeldrama.asset_manifest.v2',
    assetCount: state.assets.length,
    biome: config.biome,
    customEnvironmentId: config.customEnvironment?.id ?? null,
    assets: state.assets.map((a) => ({
      id: a.assetId,
      name: a.name,
      category: a.category,
      status: a.status,
      groundedY: a.physicalProps.groundedY,
      collisionClass: a.physicalProps.collisionClass,
      ghost: a.physicalProps.ghost,
      material: a.textureSpec.actualMaterial,
    })),
  };

  const continuityState = {
    schema: 'voxeldrama.continuity_state.v2',
    storyBibleVersion: state.storyBible.version,
    locked: state.storyBible.locked,
    realismMode: state.realismMode,
    gravityMps2: state.storyBible.world.gravityMps2,
    sceneCount,
    collisionViolations: state.collisionViolations.length,
    releaseStatus: state.releaseStatus,
    qualityScore: state.qualityScore.totalScore,
  };

  const voiceCast = {
    schema: 'voxeldrama.voice_cast.v2',
    engine: 'local_piper_onnx',
    targetLufs: -16,
    truePeakDb: -1.5,
    endFadeOutSec: 0.35,
    primaryVoice: config.chatterbox.voiceProfile,
    defaultEmotion: config.chatterbox.emotion,
    cast: state.storyBible.characters.map((c) => ({
      id: c.id,
      name: c.name,
      dimension: c.dimension,
      voiceProfile: c.voiceProfile,
      emotionDefault: c.emotionDefault,
      ghost: c.ghost,
    })),
  };

  const subtitlesAss = generateAssSubtitles(config.wordTimings, config.aspectRatio, config.title);

  return {
    storyboard,
    assetManifest,
    continuityState,
    voiceCast,
    subtitlesAss,
  };
}
