import type { AspectRatio, VideoCompositionConfig } from '../types/studio.ts';
import type { ScreenplayScene, StoryBible } from '../types/pipeline.ts';
import { compileStoryToDeterministicCode } from './storySuggestions.ts';

/**
 * Mulberry32 deterministic PRNG.
 * Guarantees bit-identical procedural placement, particles, and animation across renders.
 */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return function nextRandom(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Remotion-compatible deterministic random(seed) returning [0, 1).
 */
export function deterministicRandom(seed: number | string): number {
  let hash = 2166136261;
  const str = String(seed);
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return createSeededRandom(hash >>> 0)();
}

export interface InterpolateOptions {
  extrapolateLeft?: 'clamp' | 'extend' | 'identity';
  extrapolateRight?: 'clamp' | 'extend' | 'identity';
  easing?: (t: number) => number;
}

/**
 * Remotion-compatible piecewise linear interpolation with clamping and easing.
 */
export function interpolate(
  input: number,
  inputRange: readonly number[],
  outputRange: readonly number[],
  options: InterpolateOptions = {}
): number {
  if (inputRange.length < 2 || inputRange.length !== outputRange.length) {
    throw new Error('inputRange and outputRange must have the same length (>= 2)');
  }

  const {
    extrapolateLeft = 'extend',
    extrapolateRight = 'extend',
    easing = (t) => t,
  } = options;

  const lastIdx = inputRange.length - 1;

  if (input <= inputRange[0]) {
    if (extrapolateLeft === 'clamp') return outputRange[0];
    if (extrapolateLeft === 'identity') return input;
    const span = inputRange[1] - inputRange[0];
    const progress = span === 0 ? 0 : (input - inputRange[0]) / span;
    return outputRange[0] + progress * (outputRange[1] - outputRange[0]);
  }

  if (input >= inputRange[lastIdx]) {
    if (extrapolateRight === 'clamp') return outputRange[lastIdx];
    if (extrapolateRight === 'identity') return input;
    const span = inputRange[lastIdx] - inputRange[lastIdx - 1];
    const progress = span === 0 ? 0 : (input - inputRange[lastIdx - 1]) / span;
    return outputRange[lastIdx - 1] + progress * (outputRange[lastIdx] - outputRange[lastIdx - 1]);
  }

  for (let i = 0; i < lastIdx; i++) {
    const inMin = inputRange[i];
    const inMax = inputRange[i + 1];
    if (input >= inMin && input <= inMax) {
      const span = inMax - inMin;
      const rawT = span === 0 ? 0 : (input - inMin) / span;
      const easedT = easing(rawT);
      return outputRange[i] + easedT * (outputRange[i + 1] - outputRange[i]);
    }
  }

  return outputRange[lastIdx];
}

export interface SpringParams {
  frame: number;
  fps: number;
  config?: {
    damping?: number;
    stiffness?: number;
    mass?: number;
  };
  from?: number;
  to?: number;
}

/**
 * Remotion-compatible deterministic spring solver evaluated analytically at exact frame.
 */
export function spring({
  frame,
  fps,
  config = {},
  from = 0,
  to = 1,
}: SpringParams): number {
  if (frame <= 0) return from;
  const damping = config.damping ?? 12;
  const stiffness = config.stiffness ?? 120;
  const mass = config.mass ?? 1;

  const t = frame / fps;
  const omega0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));

  let displacement: number;
  if (zeta < 1) {
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    displacement =
      Math.exp(-zeta * omega0 * t) *
      (Math.cos(omegaD * t) + ((zeta * omega0) / omegaD) * Math.sin(omegaD * t));
  } else if (Math.abs(zeta - 1) < 1e-5) {
    displacement = Math.exp(-omega0 * t) * (1 + omega0 * t);
  } else {
    const r1 = -omega0 * (zeta - Math.sqrt(zeta * zeta - 1));
    const r2 = -omega0 * (zeta + Math.sqrt(zeta * zeta - 1));
    const c1 = r2 / (r2 - r1);
    const c2 = -r1 / (r2 - r1);
    displacement = c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
  }

  const progress = 1 - displacement;
  return from + (to - from) * progress;
}

export function getResolution(aspectRatio: AspectRatio): { width: number; height: number } {
  if (aspectRatio === '9:16') {
    return { width: 1080, height: 1920 };
  }
  return { width: 1920, height: 1080 };
}

export function formatTimecode(frame: number, fps: number): string {
  const clamped = Math.max(0, Math.floor(frame));
  const totalSeconds = Math.floor(clamped / fps);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const remFrames = clamped % fps;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(remFrames).padStart(2, '0')}`;
}

/**
 * Deterministic composition fingerprint (FNV-1a 32-bit hex) proving repeatable renders.
 */
export function hashCompositionSeed(config: VideoCompositionConfig): string {
  const canonical = JSON.stringify({
    seed: config.seed,
    fps: config.fps,
    durationInFrames: config.durationInFrames,
    aspectRatio: config.aspectRatio,
    camera: config.camera,
    biome: config.biome,
    roblox: config.roblox,
    sculta: config.sculta,
    worldAssets: config.worldAssets,
    weather: config.weather,
    script: config.script,
    chatterbox: config.chatterbox,
    captionStyle: config.captionStyle,
  });

  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Generates an executable Remotion StoryTimeline + Root + Composition + Ship Pipeline
 * synchronized deterministically to the current Voxel Drama Studio story and composition state.
 */
export function generateRemotionCodeBundle(
  config: VideoCompositionConfig,
  scenes?: ScreenplayScene[],
  storyBible?: StoryBible
): {
  storyTimelineTs: string;
  rootTsx: string;
  compositionTsx: string;
  shipScript: string;
} {
  const { width, height } = getResolution(config.aspectRatio);
  const seedHash = hashCompositionSeed(config);
  const safeId = config.title.replace(/[^a-zA-Z0-9]+/g, '') || 'VoxelDramaScene';
  const storyTimelineTs = compileStoryToDeterministicCode(config, scenes, storyBible);

  const rootTsx = `import React from 'react';
import { Composition } from 'remotion';
import { VoxelDramaComposition } from './Composition';
import { VOXEL_DRAMA_STORY } from './StoryTimeline';

export const RemotionRoot: React.FC = () => {
  const defaultProps = ${JSON.stringify(
    {
      seed: config.seed,
      seedHash,
      biome: config.biome,
      camera: config.camera,
      roblox: config.roblox,
      sculta: config.sculta,
      weather: config.weather,
      captionStyle: config.captionStyle,
      voiceProfile: config.chatterbox.voiceProfile,
      voiceEmotion: config.chatterbox.emotion,
      wordTimingsCount: config.wordTimings.length,
    },
    null,
    2
  )};

  return (
    <>
      <Composition
        id="${safeId}-Vertical"
        component={VoxelDramaComposition}
        durationInFrames={${config.durationInFrames}}
        fps={${config.fps}}
        width={1080}
        height={1920}
        defaultProps={{ ...defaultProps, aspectRatio: '9:16', storyTitle: VOXEL_DRAMA_STORY.title }}
      />
      <Composition
        id="${safeId}-Landscape"
        component={VoxelDramaComposition}
        durationInFrames={${config.durationInFrames}}
        fps={${config.fps}}
        width={1920}
        height={1080}
        defaultProps={{ ...defaultProps, aspectRatio: '16:9', storyTitle: VOXEL_DRAMA_STORY.title }}
      />
    </>
  );
};
`;

  const compositionTsx = `import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { DeterministicWorldScene } from './rigs/DeterministicWorldScene';
import { KineticCaptionsOverlay } from './components/stage/KineticCaptionsOverlay';
import { getSceneAtFrame } from './StoryTimeline';

export const VoxelDramaComposition: React.FC<any> = (props) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const activeScene = getSceneAtFrame(frame);

  return (
    <AbsoluteFill style={{ backgroundColor: '#0B0D12' }}>
      <ThreeCanvas width={width} height={height} shadows>
        <DeterministicWorldScene
          frame={frame}
          fps={fps}
          seed={props.seed}
          sceneId={activeScene.sceneId}
          biome={props.biome}
          camera={props.camera}
          roblox={props.roblox}
          sculta={props.sculta}
          weather={props.weather}
        />
      </ThreeCanvas>
      <KineticCaptionsOverlay
        frame={frame}
        fps={fps}
        style={props.captionStyle}
        wordTimings={props.wordTimings}
      />
    </AbsoluteFill>
  );
};
`;

  const shipScript = `#!/usr/bin/env node
/**
 * Programmatic Voxel Drama Studio Pipeline (Seed #${seedHash})
 * 1. Story -> Deterministic StoryTimeline.ts & 22-Field Screenplay
 * 2. Neural TTS -> WAV + Faster-Whisper Word-Level Timestamps
 * 3. Remotion Render -> ${width}x${height} (${config.aspectRatio}) & Dual Format
 * 4. Automated Publish -> TikTok Content Posting API + YouTube Shorts Data API v3
 */
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const INPUT_PROPS = {
  seed: ${config.seed},
  biome: '${config.biome}',
  weather: '${config.weather.type}',
  chatterbox: ${JSON.stringify(config.chatterbox)},
  captionStyle: '${config.captionStyle}',
};

async function ship() {
  const serveUrl = await bundle({ entryPoint: './src/remotion/index.ts' });

  for (const id of ['${safeId}-Vertical', '${safeId}-Landscape']) {
    const composition = await selectComposition({ serveUrl, id, inputProps: INPUT_PROPS });
    const outputLocation = \`./out/\${id}-${seedHash}.mp4\`;
    await renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      outputLocation,
      inputProps: INPUT_PROPS,
    });
    console.log('Voxel Drama Studio rendered deterministic output:', outputLocation);
  }
}

ship().catch(console.error);
`;

  return { storyTimelineTs, rootTsx, compositionTsx, shipScript };
}
