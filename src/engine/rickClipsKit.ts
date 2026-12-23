import type {
  MinecraftEquipmentType,
  RickClipsKitConfig,
  RickClipsPoseClip,
  RobloxAnimationClip,
  VoiceEmotion,
  WordTiming,
} from '../types/studio';
import { interpolate } from './remotionCore.ts';
import { computeSpeechExpression, type SpeechExpressionState } from './deterministicKinematics.ts';

export const DEFAULT_RICK_CLIPS_KIT: RickClipsKitConfig = {
  clip: 'explain_point',
  strokeWidth: 10,
  paperBorder: true,
  comicFxEnabled: true,
  accentColor: '#F59E0B',
  secondaryCharacterEnabled: true,
  cutCadenceSec: 3,
};

export const RICK_CLIPS_CLIP_LABELS: Record<RickClipsPoseClip, string> = {
  explain_point: 'Explain & Point',
  dramatic_reveal: 'Dramatic Reveal',
  walk_talk: 'Walk & Talk',
  shock_freeze: 'Shock Freeze',
  table_slam: 'Impact Slam',
  victory_jump: 'Victory Jump',
  run_panic: 'Panic Sprint',
  hero_slash: 'Action Slash',
};

export function mapRobloxActionToRickClip(
  animation: RobloxAnimationClip,
  emotion: VoiceEmotion
): RickClipsPoseClip {
  if (animation === 'sword_swing' || animation === 'mine_swing') return 'hero_slash';
  if (animation === 'run') return 'run_panic';
  if (animation === 'walk') return 'walk_talk';
  if (animation === 'jump' || animation === 'victory_dance') return 'victory_jump';
  if (animation === 'shock_recoil' || emotion === 'shocked') return 'shock_freeze';
  if (animation === 'shield_block') return 'table_slam';
  if (animation === 'point_callout' || animation === 'wave') return 'explain_point';
  if (emotion === 'dramatic' || emotion === 'epic') return 'dramatic_reveal';
  return 'explain_point';
}

export interface RickClips2DPose {
  clip: RickClipsPoseClip;
  // Root transform in normalized 2D cutout coordinates
  offsetX: number;
  offsetY: number;
  squashX: number;
  squashY: number;
  bodyLeanRad: number;
  // Articulated 2D stickman joint angles (radians)
  headTiltRad: number;
  leftShoulderRad: number;
  leftElbowRad: number;
  rightShoulderRad: number;
  rightElbowRad: number;
  leftHipRad: number;
  leftKneeRad: number;
  rightHipRad: number;
  rightKneeRad: number;
  // Hand-to-object 2D physics
  propRecoilRad: number;
  propImpactFlash: number;
  // Comic callout & snappy v3 cutout pop-in
  popScale: number;
  comicBurstIntensity: number;
  calloutSymbol: '!' | '?' | '⚡' | null;
  speech: SpeechExpressionState;
}

/**
 * Deterministic 2D Rick Clips v3 Animation Clip Kit solver.
 * Generates snappy stepped/pop-in 2D stickman joint poses, expressive comic bursts,
 * and hand-to-object recoil synchronized strictly to (frame, fps, wordTimings, emotion).
 */
export function computeRickClipsPose(
  clip: RickClipsPoseClip,
  frame: number,
  fps: number,
  wordTimings: WordTiming[],
  emotion: VoiceEmotion,
  exaggeration: number,
  heldItem: MinecraftEquipmentType,
  stepCadenceFrames = 2
): RickClips2DPose {
  // Respect the caller's cadence (1 = smooth 30fps Modern Stickman or already-stepped kitFrame, 2 = 15fps Rick Clips v3)
  const safeCadence = Math.max(1, Math.floor(stepCadenceFrames));
  const safeFrame = Math.max(0, Math.floor(frame));
  const steppedFrame =
    safeCadence <= 1 ? safeFrame : Math.floor(safeFrame / safeCadence) * safeCadence;
  const t = steppedFrame / Math.max(1, fps);
  const speech = computeSpeechExpression(wordTimings, frame, fps, emotion, exaggeration);

  // Snappy pop-in entrance on first 8 frames or every cut boundary
  const localCutFrame = frame % Math.max(30, Math.round(fps * 3));
  const popScale =
    localCutFrame < 6
      ? interpolate(localCutFrame, [0, 3, 6], [0.84, 1.07, 1.0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1.0;

  const heavyFactor =
    heldItem === 'netherite_pickaxe' || heldItem === 'oak_shield'
      ? 1.25
      : heldItem === 'diamond_sword'
        ? 1.1
        : 0.85;

  let offsetX = 0;
  let offsetY = 0;
  let squashX = 1;
  let squashY = 1;
  let bodyLeanRad = 0;
  let headTiltRad = speech.headTiltZ * 1.4;
  let leftShoulderRad = 0.55;
  let leftElbowRad = 0.45;
  let rightShoulderRad = -0.55;
  let rightElbowRad = -0.45;
  let leftHipRad = 0.22;
  let leftKneeRad = 0.08;
  let rightHipRad = -0.22;
  let rightKneeRad = 0.08;
  let propRecoilRad = 0;
  let propImpactFlash = 0;

  switch (clip) {
    case 'explain_point': {
      const gesture = Math.sin(t * 5.2);
      offsetY = Math.abs(Math.sin(t * 2.6)) * 6 + speech.energyPulse * 6;
      bodyLeanRad = 0.08 + speech.energyPulse * 0.06;
      leftShoulderRad = 0.45 + gesture * 0.28;
      leftElbowRad = 0.7 + speech.armGestureBoost * 0.9;
      rightShoulderRad = -1.35 - speech.armGestureBoost * 0.55;
      rightElbowRad = -0.25 + gesture * 0.2;
      break;
    }
    case 'dramatic_reveal': {
      const surge = Math.sin(t * 3.1);
      offsetY = Math.max(0, surge) * 8;
      bodyLeanRad = -0.1 + surge * 0.08;
      leftShoulderRad = 1.9 + surge * 0.22;
      leftElbowRad = 0.35;
      rightShoulderRad = -1.85 - speech.energyPulse * 0.35;
      rightElbowRad = -0.3;
      leftHipRad = 0.36;
      rightHipRad = -0.36;
      propRecoilRad = -0.18 * heavyFactor;
      break;
    }
    case 'walk_talk': {
      const cycle = t * 6.4;
      const stride = Math.sin(cycle);
      offsetY = Math.abs(Math.cos(cycle)) * 12;
      bodyLeanRad = 0.14;
      leftShoulderRad = stride * 0.75 + 0.25;
      leftElbowRad = 0.5;
      rightShoulderRad = -stride * 0.65 - 0.55;
      rightElbowRad = -0.6;
      leftHipRad = -stride * 0.75;
      leftKneeRad = Math.max(0, stride) * 0.55;
      rightHipRad = stride * 0.75;
      rightKneeRad = Math.max(0, -stride) * 0.55;
      break;
    }
    case 'shock_freeze': {
      const jitter = Math.sin(frame * 1.9) * 4;
      offsetX = jitter;
      offsetY = 10 + Math.abs(jitter);
      squashY = 1.09;
      squashX = Number((1 / squashY).toFixed(4));
      bodyLeanRad = -0.18;
      headTiltRad = -0.14 + jitter * 0.01;
      leftShoulderRad = 2.45;
      leftElbowRad = 1.15;
      rightShoulderRad = -2.45;
      rightElbowRad = -1.15;
      leftHipRad = 0.42;
      rightHipRad = -0.42;
      break;
    }
    case 'table_slam': {
      const phase = (t * 2.2) % 1;
      const slam = interpolate(phase, [0, 0.35, 0.52, 0.7, 1], [-1.9, -2.5, 0.45, 0.25, -1.9], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      const impact = phase >= 0.48 && phase <= 0.62 ? 1 : 0;
      offsetY = impact ? 0 : 6;
      squashY = impact ? 0.86 : 1.04;
      squashX = Number((1 / squashY).toFixed(4));
      bodyLeanRad = impact ? 0.28 : -0.12;
      leftShoulderRad = -slam * 0.8;
      rightShoulderRad = slam;
      rightElbowRad = impact ? -0.15 : -0.7;
      propImpactFlash = impact;
      propRecoilRad = impact ? 0.42 * heavyFactor : -0.25;
      break;
    }
    case 'victory_jump': {
      const phase = (t * 2.8) % 1;
      const arc = Math.sin(phase * Math.PI);
      offsetY = arc * 36;
      squashY = arc > 0.2 ? 1.1 : 0.9;
      squashX = Number((1 / squashY).toFixed(4));
      leftShoulderRad = 2.55;
      leftElbowRad = 0.2;
      rightShoulderRad = -2.55;
      rightElbowRad = -0.2;
      leftHipRad = 0.55 * arc + 0.15;
      leftKneeRad = 0.65 * arc;
      rightHipRad = -0.55 * arc - 0.15;
      rightKneeRad = 0.65 * arc;
      break;
    }
    case 'run_panic': {
      const cycle = t * 11.5;
      const stride = Math.sin(cycle);
      offsetY = Math.abs(Math.cos(cycle)) * 18;
      bodyLeanRad = 0.32;
      leftShoulderRad = 2.1 + stride * 0.55;
      leftElbowRad = 0.65;
      rightShoulderRad = -2.1 - stride * 0.55;
      rightElbowRad = -0.65;
      leftHipRad = -stride * 1.05;
      leftKneeRad = Math.max(0, stride) * 0.9;
      rightHipRad = stride * 1.05;
      rightKneeRad = Math.max(0, -stride) * 0.9;
      break;
    }
    case 'hero_slash': {
      const phase = (t * 2.1) % 1;
      const slash = interpolate(phase, [0, 0.38, 0.54, 0.72, 1], [-0.8, -2.55, 0.65, 0.3, -0.8], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      const hit = phase >= 0.48 && phase <= 0.62 ? 1 : 0;
      offsetX = hit ? 14 : 0;
      offsetY = hit ? 4 : 0;
      squashY = hit ? 0.93 : 1.0;
      squashX = Number((1 / squashY).toFixed(4));
      bodyLeanRad = hit ? 0.26 : -0.14;
      leftShoulderRad = 1.1;
      leftElbowRad = 0.8;
      rightShoulderRad = slash;
      rightElbowRad = hit ? -0.1 : -0.55;
      leftHipRad = -0.45;
      rightHipRad = 0.5;
      propImpactFlash = hit;
      propRecoilRad = hit ? 0.45 * heavyFactor : -0.3 * heavyFactor;
      break;
    }
  }

  const comicBurstIntensity = Math.min(
    1,
    Math.max(propImpactFlash, speech.isEmphasis ? 0.85 : 0, clip === 'shock_freeze' ? 0.75 : 0)
  );
  const calloutSymbol: '!' | '?' | '⚡' | null =
    clip === 'shock_freeze' || emotion === 'shocked'
      ? '!'
      : propImpactFlash > 0.5
        ? '⚡'
        : speech.isEmphasis && emotion === 'dramatic'
          ? '?'
          : speech.isEmphasis
            ? '!'
            : null;

  return {
    clip,
    offsetX,
    offsetY,
    squashX,
    squashY,
    bodyLeanRad,
    headTiltRad,
    leftShoulderRad,
    leftElbowRad,
    rightShoulderRad,
    rightElbowRad,
    leftHipRad,
    leftKneeRad,
    rightHipRad,
    rightKneeRad,
    propRecoilRad,
    propImpactFlash,
    popScale,
    comicBurstIntensity,
    calloutSymbol,
    speech,
  };
}
