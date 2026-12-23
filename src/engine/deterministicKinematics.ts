import type {
  AspectRatio,
  CameraChoreography,
  MinecraftEquipmentType,
  RobloxAnimationClip,
  VoiceEmotion,
  WeatherConfig,
  WordTiming,
} from '../types/studio';
import { createSeededRandom, interpolate } from './remotionCore.ts';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

/**
 * Computes exact deterministic camera trajectory from frame, fps, duration, and aspect ratio.
 * Optional snappyCutCadenceSec (e.g. 2.5s for 2D Rick Clips v3) inserts crisp dramatic cut angles
 * between story beats while keeping every frame 100% deterministic.
 */
export function computeCameraPose(
  choreography: CameraChoreography,
  frame: number,
  durationInFrames: number,
  aspectRatio: AspectRatio,
  snappyCutCadenceSec?: number,
  fps = 30
): CameraPose {
  const safeFrame = Number.isFinite(frame) ? Math.max(0, frame) : 0;
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const safeDuration = Math.max(1, (Number.isFinite(durationInFrames) ? durationInFrames : 180) - 1);
  const progress = Math.max(0, Math.min(1, safeFrame / safeDuration));
  const isVertical = aspectRatio === '9:16';
  const baseFov = isVertical ? 46 : 38;
  const distScale = isVertical ? 1.06 : 1.0;

  // Snappy 2-4s viral cut cadence mode (used by 2D Rick Clips v3 template)
  if (snappyCutCadenceSec && Number.isFinite(snappyCutCadenceSec) && snappyCutCadenceSec > 0) {
    const cutFrames = Math.max(15, Math.round(snappyCutCadenceSec * safeFps));
    const cutIndex = Math.floor(safeFrame / cutFrames);
    const localProgress = (safeFrame % cutFrames) / Math.max(1, cutFrames);
    const punchZoom = Math.min(1, localProgress * 5); // fast 0.2s punch-in settle

    const shots: Array<{ angle: number; radius: number; height: number; targetY: number; fovOffset: number }> = [
      { angle: 0.06, radius: 6.4, height: 2.35, targetY: 1.85, fovOffset: -2 }, // Front hero punch-in
      { angle: -0.44, radius: 5.7, height: 2.1, targetY: 1.9, fovOffset: -5 }, // Dramatic left 3/4 tight
      { angle: 0.48, radius: 7.4, height: 3.15, targetY: 1.75, fovOffset: 2 }, // High right establishing cut
      { angle: -0.18, radius: 5.2, height: 1.55, targetY: 2.05, fovOffset: 3 }, // Low power-angle reaction
      { angle: 0.28, radius: 6.8, height: 2.6, targetY: 1.8, fovOffset: -1 }, // Medium two-shot framing
    ];
    const shot = shots[cutIndex % shots.length];
    const driftAngle = shot.angle + (localProgress - 0.5) * 0.08;
    const radius = Math.max(2.2, (shot.radius + (1 - punchZoom) * 0.45) * distScale);

    return {
      position: [
        Math.sin(driftAngle) * radius,
        Math.max(0.8, shot.height + Math.sin(localProgress * Math.PI) * 0.12),
        Math.cos(driftAngle) * radius,
      ],
      target: [0, shot.targetY, 0],
      fov: Math.max(24, Math.min(68, baseFov + shot.fovOffset - punchZoom * 1.5)),
    };
  }

  // Multi-act camera phrasing for 30s-60s Shorts so long renders maintain cinematic motion
  const isLongForm = durationInFrames >= 750;
  const actWave = isLongForm ? Math.sin(progress * Math.PI * 3) : 0;
  const beatArc = isLongForm ? Math.sin(progress * Math.PI * 6) * 0.28 : 0;

  switch (choreography) {
    case 'orbit_hero': {
      const baseAngle = interpolate(progress, [0, 1], [-0.55, 0.72], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      const angle = isLongForm ? baseAngle + actWave * 0.34 : baseAngle;
      const radius = (8.4 - Math.abs(actWave) * 1.1) * distScale;
      const height = 3.2 + Math.sin(progress * Math.PI) * 0.85 + beatArc * 0.55;
      return {
        position: [Math.sin(angle) * radius, height, Math.cos(angle) * radius],
        target: [actWave * 0.35, 1.85, -0.4],
        fov: baseFov - Math.max(0, actWave) * 2,
      };
    }
    case 'dolly_push': {
      const zBase = interpolate(progress, [0, 1], [11.2 * distScale, 5.8 * distScale], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      const z = zBase + actWave * 1.15;
      const x =
        interpolate(progress, [0, 1], [-1.4, 0.65], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }) +
        beatArc * 0.9;
      const y =
        interpolate(progress, [0, 1], [3.6, 2.2], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }) +
        Math.abs(beatArc) * 0.35;
      return {
        position: [x, y, z],
        target: [0, 1.85, 0],
        fov: baseFov - progress * 3,
      };
    }
    case 'crane_reveal': {
      const y =
        interpolate(progress, [0, 1], [8.8, 2.8], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }) +
        actWave * 0.65;
      const angle =
        interpolate(progress, [0, 1], [0.65, -0.25], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }) +
        beatArc * 0.25;
      const radius = interpolate(progress, [0, 1], [12.5 * distScale, 8.0 * distScale], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      return {
        position: [Math.sin(angle) * radius, y, Math.cos(angle) * radius],
        target: [0, 1.9, -0.8],
        fov: baseFov,
      };
    }
    case 'action_low': {
      const angle =
        interpolate(progress, [0, 1], [-0.45, 0.45], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }) +
        actWave * 0.25;
      const radius = (6.9 + beatArc * 0.4) * distScale;
      const bob = Math.sin(progress * Math.PI * (isLongForm ? 8 : 4)) * 0.12;
      return {
        position: [Math.sin(angle) * radius, 1.45 + bob, Math.cos(angle) * radius],
        target: [0, 2.1, 0],
        fov: baseFov + 4,
      };
    }
    case 'isometric_pan': {
      const panX =
        interpolate(progress, [0, 1], [-4.5, 4.5], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }) +
        actWave * 0.85;
      return {
        position: [panX + 7.2 * distScale, 7.2 + beatArc * 0.4, 8.2 * distScale],
        target: [panX * 0.45, 1.6, -1.2],
        fov: baseFov - 6,
      };
    }
  }
}

export interface RobloxLimbPose {
  rootY: number;
  rootRotY: number;
  torsoRotX: number;
  torsoRotY: number;
  torsoRotZ: number;
  shoulderLeftY: number;
  shoulderRightY: number;
  headRotX: number;
  headRotY: number;
  leftArmX: number;
  leftArmZ: number;
  leftForearmX: number;
  leftWristX: number;
  rightArmX: number;
  rightArmZ: number;
  rightForearmX: number;
  rightWristX: number;
  rightWristZ: number;
  leftLegX: number;
  leftKneeX: number;
  rightLegX: number;
  rightKneeX: number;
  squashY: number;
  footPlantImpulse: number;
}

/**
 * Deterministic multi-joint Roblox R15 skeletal pose computed purely from clip, frame, and fps.
 * Drives elbows, wrists, knees, shoulder shrugs, torso roll, and squash-and-stretch anticipation.
 */
export function computeRobloxPose(
  clip: RobloxAnimationClip,
  frame: number,
  fps: number
): RobloxLimbPose {
  const t = frame / Math.max(1, fps);

  switch (clip) {
    case 'idle': {
      const breathe = Math.sin(t * 2.4);
      const weightShift = Math.sin(t * 1.05);
      return {
        rootY: Math.max(0, breathe * 0.015),
        rootRotY: Math.sin(t * 0.7) * 0.12,
        torsoRotX: breathe * 0.035,
        torsoRotY: Math.sin(t * 1.1) * 0.07,
        torsoRotZ: weightShift * 0.035,
        shoulderLeftY: breathe * 0.025,
        shoulderRightY: breathe * 0.025,
        headRotX: Math.sin(t * 1.6) * 0.06,
        headRotY: Math.sin(t * 0.9) * 0.2,
        leftArmX: Math.sin(t * 2.4) * 0.09,
        leftArmZ: -0.09 - breathe * 0.03,
        leftForearmX: -0.22 + breathe * 0.05,
        leftWristX: 0.06,
        rightArmX: -0.26 + Math.sin(t * 2.4 + 1) * 0.08,
        rightArmZ: 0.09 + breathe * 0.03,
        rightForearmX: -0.34 + Math.sin(t * 2.4 + 0.6) * 0.06,
        rightWristX: -0.08,
        rightWristZ: 0.04,
        leftLegX: weightShift * 0.04,
        leftKneeX: Math.max(0, -weightShift * 0.08),
        rightLegX: -weightShift * 0.04,
        rightKneeX: Math.max(0, weightShift * 0.08),
        squashY: 1 + breathe * 0.012,
        footPlantImpulse: 0,
      };
    }
    case 'walk': {
      const cycle = t * 5.2;
      const swing = Math.sin(cycle);
      const plant = Math.pow(Math.abs(Math.sin(cycle)), 6);
      return {
        rootY: Math.abs(Math.cos(cycle)) * 0.11,
        rootRotY: 0,
        torsoRotX: 0.09,
        torsoRotY: -swing * 0.15,
        torsoRotZ: swing * 0.045,
        shoulderLeftY: -swing * 0.02,
        shoulderRightY: swing * 0.02,
        headRotX: -0.05,
        headRotY: swing * 0.1,
        leftArmX: swing * 0.68,
        leftArmZ: -0.08,
        leftForearmX: -0.25 - Math.max(0, -swing) * 0.35,
        leftWristX: 0.05,
        rightArmX: -swing * 0.62 - 0.18,
        rightArmZ: 0.08,
        rightForearmX: -0.32 - Math.max(0, swing) * 0.3,
        rightWristX: -0.08,
        rightWristZ: 0,
        leftLegX: -swing * 0.68,
        leftKneeX: Math.max(0, swing * 0.62) + 0.06,
        rightLegX: swing * 0.68,
        rightKneeX: Math.max(0, -swing * 0.62) + 0.06,
        squashY: 1 - plant * 0.025,
        footPlantImpulse: plant,
      };
    }
    case 'run': {
      const cycle = t * 9.5;
      const swing = Math.sin(cycle);
      const plant = Math.pow(Math.abs(Math.sin(cycle)), 5);
      return {
        rootY: Math.abs(Math.cos(cycle)) * 0.24,
        rootRotY: 0,
        torsoRotX: 0.24,
        torsoRotY: -swing * 0.24,
        torsoRotZ: swing * 0.07,
        shoulderLeftY: -swing * 0.03,
        shoulderRightY: swing * 0.03,
        headRotX: -0.15,
        headRotY: swing * 0.08,
        leftArmX: swing * 1.12,
        leftArmZ: -0.15,
        leftForearmX: -0.82 - Math.max(0, -swing) * 0.35,
        leftWristX: 0.12,
        rightArmX: -swing * 1.05 - 0.22,
        rightArmZ: 0.15,
        rightForearmX: -0.78 - Math.max(0, swing) * 0.35,
        rightWristX: -0.14,
        rightWristZ: 0.05,
        leftLegX: -swing * 1.05,
        leftKneeX: Math.max(0, swing * 1.08) + 0.12,
        rightLegX: swing * 1.05,
        rightKneeX: Math.max(0, -swing * 1.08) + 0.12,
        squashY: 1 - plant * 0.045,
        footPlantImpulse: plant,
      };
    }
    case 'jump': {
      const cycle = (t * 1.6) % 1;
      const arc = Math.sin(cycle * Math.PI);
      const landSquash = cycle > 0.85 || cycle < 0.12 ? 0.08 : 0;
      return {
        rootY: arc * 1.15,
        rootRotY: Math.sin(t * 2) * 0.15,
        torsoRotX: -arc * 0.16 + landSquash * 1.6,
        torsoRotY: 0,
        torsoRotZ: Math.sin(t * 2) * 0.04,
        shoulderLeftY: arc * 0.05,
        shoulderRightY: arc * 0.05,
        headRotX: -arc * 0.14,
        headRotY: 0,
        leftArmX: -arc * 2.15,
        leftArmZ: -0.34 * arc - 0.1,
        leftForearmX: -0.35 * arc - 0.2,
        leftWristX: -0.15,
        rightArmX: -arc * 2.05,
        rightArmZ: 0.34 * arc + 0.1,
        rightForearmX: -0.35 * arc - 0.25,
        rightWristX: -0.15,
        rightWristZ: 0,
        leftLegX: -arc * 0.45,
        leftKneeX: arc * 0.85 + landSquash * 3.0,
        rightLegX: arc * 0.25,
        rightKneeX: arc * 0.55 + landSquash * 3.0,
        squashY: 1 + arc * 0.05 - landSquash,
        footPlantImpulse: landSquash > 0 ? 0.9 : 0,
      };
    }
    case 'wave': {
      const waveOsc = Math.sin(t * 8.5);
      return {
        rootY: Math.abs(Math.sin(t * 2.5)) * 0.05,
        rootRotY: 0.14,
        torsoRotX: -0.03,
        torsoRotY: 0.1,
        torsoRotZ: -0.06,
        shoulderLeftY: 0.05,
        shoulderRightY: -0.01,
        headRotX: -0.04,
        headRotY: Math.sin(t * 2.5) * 0.18,
        leftArmX: -2.35,
        leftArmZ: -0.42 - waveOsc * 0.28,
        leftForearmX: -0.45 + waveOsc * 0.32,
        leftWristX: waveOsc * 0.38,
        rightArmX: -0.35 + Math.sin(t * 2.4) * 0.08,
        rightArmZ: 0.12,
        rightForearmX: -0.38,
        rightWristX: -0.06,
        rightWristZ: 0,
        leftLegX: 0.06,
        leftKneeX: 0.08,
        rightLegX: -0.05,
        rightKneeX: 0.04,
        squashY: 1 + Math.abs(Math.sin(t * 2.5)) * 0.015,
        footPlantImpulse: 0,
      };
    }
    case 'sword_swing': {
      const phase = (t * 1.9) % 1;
      const rightArmX = interpolate(
        phase,
        [0, 0.36, 0.54, 0.72, 1],
        [-0.45, -2.55, 0.68, 0.35, -0.45],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const rightForearmX = interpolate(
        phase,
        [0, 0.36, 0.54, 0.72, 1],
        [-0.4, -0.95, -0.12, -0.32, -0.4],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const rightWristX = interpolate(
        phase,
        [0, 0.36, 0.54, 0.72, 1],
        [-0.1, -0.48, 0.44, 0.14, -0.1],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const torsoRotY = interpolate(
        phase,
        [0, 0.36, 0.54, 1],
        [-0.12, -0.52, 0.58, -0.12],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const lungeY = interpolate(
        phase,
        [0, 0.4, 0.56, 1],
        [0, 0.24, 0.01, 0],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const impact = phase > 0.48 && phase < 0.6 ? 1 : 0;
      return {
        rootY: lungeY,
        rootRotY: torsoRotY * 0.42,
        torsoRotX: phase > 0.38 && phase < 0.68 ? 0.22 : 0.04,
        torsoRotY,
        torsoRotZ: -torsoRotY * 0.14,
        shoulderLeftY: -0.02,
        shoulderRightY: phase < 0.42 ? 0.06 : -0.03,
        headRotX: -0.06,
        headRotY: -torsoRotY * 0.58,
        leftArmX: 0.38 + Math.sin(phase * Math.PI * 2) * 0.28,
        leftArmZ: -0.32,
        leftForearmX: -0.52,
        leftWristX: 0.1,
        rightArmX,
        rightArmZ: 0.22 + Math.sin(phase * Math.PI) * 0.26,
        rightForearmX,
        rightWristX,
        rightWristZ: -0.18 * Math.sin(phase * Math.PI),
        leftLegX: -0.34,
        leftKneeX: 0.32,
        rightLegX: 0.36,
        rightKneeX: 0.22,
        squashY: impact ? 0.95 : 1 + lungeY * 0.15,
        footPlantImpulse: impact,
      };
    }
    case 'mine_swing': {
      const phase = (t * 2.3) % 1;
      const swing = interpolate(
        phase,
        [0, 0.44, 0.6, 1],
        [-0.8, -2.62, 0.38, -0.8],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const bend = interpolate(
        phase,
        [0, 0.44, 0.6, 1],
        [0.05, -0.16, 0.36, 0.05],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const strike = phase > 0.54 && phase < 0.66 ? 1 : 0;
      return {
        rootY: strike ? 0 : 0.03 * Math.sin(phase * Math.PI),
        rootRotY: 0.16,
        torsoRotX: bend,
        torsoRotY: Math.sin(phase * Math.PI * 2) * 0.18,
        torsoRotZ: 0.05,
        shoulderLeftY: phase < 0.45 ? 0.04 : -0.02,
        shoulderRightY: phase < 0.45 ? 0.06 : -0.03,
        headRotX: bend * 0.55,
        headRotY: 0,
        leftArmX: swing * 0.58,
        leftArmZ: -0.16,
        leftForearmX: -0.55,
        leftWristX: 0.08,
        rightArmX: swing,
        rightArmZ: 0.14,
        rightForearmX: phase < 0.45 ? -0.82 : -0.22,
        rightWristX: strike ? 0.42 : -0.28,
        rightWristZ: 0.08,
        leftLegX: 0.22,
        leftKneeX: 0.25,
        rightLegX: -0.26,
        rightKneeX: 0.28,
        squashY: strike ? 0.94 : 1.01,
        footPlantImpulse: strike,
      };
    }
    case 'victory_dance': {
      const beat = t * 6.2;
      const bounce = Math.abs(Math.sin(beat));
      return {
        rootY: bounce * 0.4,
        rootRotY: Math.sin(beat * 0.5) * 0.5,
        torsoRotX: -0.06,
        torsoRotY: Math.cos(beat * 0.5) * 0.24,
        torsoRotZ: Math.sin(beat) * 0.09,
        shoulderLeftY: bounce * 0.05,
        shoulderRightY: bounce * 0.05,
        headRotX: Math.sin(beat) * 0.16,
        headRotY: -Math.sin(beat * 0.5) * 0.28,
        leftArmX: -2.45 + Math.sin(beat) * 0.42,
        leftArmZ: -0.42 - Math.cos(beat) * 0.24,
        leftForearmX: -0.45 + Math.cos(beat) * 0.3,
        leftWristX: Math.sin(beat * 2) * 0.25,
        rightArmX: -2.45 - Math.sin(beat) * 0.42,
        rightArmZ: 0.42 + Math.cos(beat) * 0.24,
        rightForearmX: -0.45 - Math.cos(beat) * 0.3,
        rightWristX: -Math.sin(beat * 2) * 0.25,
        rightWristZ: 0,
        leftLegX: Math.sin(beat) * 0.46,
        leftKneeX: Math.max(0, -Math.sin(beat) * 0.55) + 0.1,
        rightLegX: -Math.sin(beat) * 0.46,
        rightKneeX: Math.max(0, Math.sin(beat) * 0.55) + 0.1,
        squashY: 1 + bounce * 0.04,
        footPlantImpulse: bounce < 0.15 ? 0.7 : 0,
      };
    }
    case 'point_callout': {
      const pulse = Math.sin(t * 6.4);
      const thrust = 0.5 + 0.5 * Math.sin(t * 3.2);
      return {
        rootY: Math.abs(pulse) * 0.04,
        rootRotY: -0.18,
        torsoRotX: 0.12 + thrust * 0.05,
        torsoRotY: -0.22,
        torsoRotZ: -0.05,
        shoulderLeftY: 0.05,
        shoulderRightY: -0.02,
        headRotX: -0.08,
        headRotY: 0.24,
        leftArmX: -1.48 - thrust * 0.18,
        leftArmZ: -0.18,
        leftForearmX: -0.14 + pulse * 0.08,
        leftWristX: 0.15,
        rightArmX: -0.42 + pulse * 0.08,
        rightArmZ: 0.26,
        rightForearmX: -0.72,
        rightWristX: -0.12,
        rightWristZ: 0.1,
        leftLegX: -0.22,
        leftKneeX: 0.22,
        rightLegX: 0.24,
        rightKneeX: 0.16,
        squashY: 1.01,
        footPlantImpulse: 0.25,
      };
    }
    case 'shield_block': {
      const phase = (t * 1.8) % 1;
      const braceHit = phase > 0.45 && phase < 0.6 ? Math.sin(((phase - 0.45) / 0.15) * Math.PI) : 0;
      return {
        rootY: 0,
        rootRotY: -0.28,
        torsoRotX: 0.18 - braceHit * 0.12,
        torsoRotY: -0.34,
        torsoRotZ: 0.08,
        shoulderLeftY: 0.04,
        shoulderRightY: 0.06,
        headRotX: 0.12,
        headRotY: 0.3,
        leftArmX: -0.65,
        leftArmZ: -0.32,
        leftForearmX: -0.88,
        leftWristX: 0.1,
        rightArmX: -1.32 + braceHit * 0.22,
        rightArmZ: -0.35, // crosses forearm inward in front of chest (z > 0.65m) to guard
        rightForearmX: -0.92,
        rightWristX: 0.18,
        rightWristZ: -0.45,
        leftLegX: -0.36,
        leftKneeX: 0.48 + braceHit * 0.12,
        rightLegX: 0.38,
        rightKneeX: 0.35 + braceHit * 0.12,
        squashY: 0.94 - braceHit * 0.05,
        footPlantImpulse: braceHit,
      };
    }
    case 'shock_recoil': {
      const phase = (t * 2.1) % 1;
      const jolt = interpolate(
        phase,
        [0, 0.18, 0.52, 1],
        [0, 1, 0.55, 0],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const tremor = Math.sin(t * 28) * 0.05 * jolt;
      return {
        rootY: jolt * 0.28,
        rootRotY: tremor * 2.0,
        torsoRotX: -0.26 * jolt,
        torsoRotY: tremor,
        torsoRotZ: tremor * 1.4,
        shoulderLeftY: 0.08 * jolt,
        shoulderRightY: 0.08 * jolt,
        headRotX: -0.22 * jolt,
        headRotY: tremor * 2.4,
        leftArmX: -1.85 * jolt - 0.35,
        leftArmZ: -0.62 * jolt - 0.15,
        leftForearmX: -0.95 * jolt - 0.2,
        leftWristX: -0.35 * jolt,
        rightArmX: -1.7 * jolt - 0.35,
        rightArmZ: 0.58 * jolt + 0.15,
        rightForearmX: -0.92 * jolt - 0.2,
        rightWristX: -0.35 * jolt,
        rightWristZ: 0.18 * jolt,
        leftLegX: 0.28 * jolt,
        leftKneeX: 0.42 * jolt + 0.08,
        rightLegX: -0.22 * jolt,
        rightKneeX: 0.38 * jolt + 0.08,
        squashY: 1 + jolt * 0.07,
        footPlantImpulse: phase > 0.5 && phase < 0.65 ? 0.85 : 0,
      };
    }
    case 'inspect_item': {
      const examine = Math.sin(t * 2.2);
      const tilt = Math.cos(t * 1.6);
      return {
        rootY: Math.max(0, Math.sin(t * 2.2) * 0.02),
        rootRotY: 0.1,
        torsoRotX: 0.1,
        torsoRotY: -0.14,
        torsoRotZ: -0.04,
        shoulderLeftY: 0.01,
        shoulderRightY: 0.04,
        headRotX: 0.26 + examine * 0.05,
        headRotY: -0.26 + tilt * 0.08,
        leftArmX: -0.68,
        leftArmZ: -0.26,
        leftForearmX: -0.82,
        leftWristX: 0.12,
        rightArmX: -1.18 + examine * 0.08,
        rightArmZ: -0.18,
        rightForearmX: -1.04 + tilt * 0.1,
        rightWristX: 0.24 + examine * 0.22,
        rightWristZ: tilt * 0.38,
        leftLegX: -0.08,
        leftKneeX: 0.12,
        rightLegX: 0.1,
        rightKneeX: 0.1,
        squashY: 1.0,
        footPlantImpulse: 0,
      };
    }
  }
}

export interface HandObjectPhysicsState {
  hasItem: boolean;
  itemWeightKg: number;
  gripStrength: number; // 0..1
  massInertiaLagRad: number;
  wristTiltX: number;
  wristTiltZ: number;
  impactImpulse: number; // 0..1 (spikes on melee slash / mine strike / shield block)
  bodyRecoilX: number; // object-to-character recoil pitch
  bodyRecoilZ: number; // object-to-character recoil roll
  lookAtWeight: number; // 0..1 head/eye tracking toward active prop
  lookAtPitchX: number;
  lookAtYawY: number;
  socketOffset: [number, number, number];
  groundClearanceY: number;
}

const ITEM_MASS_KG: Record<MinecraftEquipmentType, number> = {
  none: 0,
  diamond_sword: 2.6,
  netherite_pickaxe: 3.8,
  enchanted_bow: 1.4,
  golden_apple: 0.45,
  redstone_torch: 0.6,
  oak_shield: 4.5,
};

/**
 * Deterministic Hand-to-Object & Object-to-Character physics solver.
 * Accounts for prop mass inertia, grip tension, melee/block recoil, and character eye/head tracking
 * toward the active item while guaranteeing groundClearanceY >= 0.02 (zero ground passthrough).
 */
export function computeHandObjectPhysics(
  heldItem: MinecraftEquipmentType,
  clip: RobloxAnimationClip,
  frame: number,
  fps: number,
  emotion: VoiceEmotion
): HandObjectPhysicsState {
  if (heldItem === 'none') {
    return {
      hasItem: false,
      itemWeightKg: 0,
      gripStrength: 0,
      massInertiaLagRad: 0,
      wristTiltX: 0,
      wristTiltZ: 0,
      impactImpulse: 0,
      bodyRecoilX: 0,
      bodyRecoilZ: 0,
      lookAtWeight: 0,
      lookAtPitchX: 0,
      lookAtYawY: 0,
      socketOffset: [0, -0.34, 0.18],
      groundClearanceY: 0.65,
    };
  }

  const t = frame / Math.max(1, fps);
  const weight = ITEM_MASS_KG[heldItem] ?? 1.5;
  const weightNorm = Math.min(1, weight / 4.5);

  // Compute angular velocity approximation from adjacent frame for deterministic inertia lag
  const poseNow = computeRobloxPose(clip, frame, fps);
  const posePrev = computeRobloxPose(clip, Math.max(0, frame - 1), fps);
  const armVelX = (poseNow.rightArmX - posePrev.rightArmX) * Math.max(1, fps);
  const massInertiaLagRad = Math.max(-0.45, Math.min(0.45, -armVelX * 0.032 * (0.4 + weightNorm)));

  // Impact impulse on active physical interactions
  let impactImpulse = 0;
  if (clip === 'sword_swing') {
    const phase = (t * 1.9) % 1;
    if (phase > 0.46 && phase < 0.62) {
      impactImpulse = Math.sin(((phase - 0.46) / 0.16) * Math.PI);
    }
  } else if (clip === 'mine_swing') {
    const phase = (t * 2.3) % 1;
    if (phase > 0.52 && phase < 0.66) {
      impactImpulse = Math.sin(((phase - 0.52) / 0.14) * Math.PI);
    }
  } else if (clip === 'shield_block') {
    const phase = (t * 1.8) % 1;
    if (phase > 0.45 && phase < 0.6) {
      impactImpulse = Math.sin(((phase - 0.45) / 0.15) * Math.PI);
    }
  }

  const emotionGripBoost =
    emotion === 'dramatic' || emotion === 'epic' || emotion === 'shocked' ? 0.16 : 0;
  const gripStrength = Math.min(1, 0.58 + weightNorm * 0.24 + impactImpulse * 0.22 + emotionGripBoost);

  // Object-to-character recoil transmitted from heavy tool impact back into torso/shoulder
  const bodyRecoilX = -impactImpulse * (0.08 + weightNorm * 0.1);
  const bodyRecoilZ = impactImpulse * (heldItem === 'oak_shield' ? 0.12 : -0.07) * (0.5 + weightNorm);

  // Character head/gaze tracking toward the held prop during inspect/block/combat wind-up
  const lookAtWeight =
    clip === 'inspect_item'
      ? 0.92
      : clip === 'shield_block'
      ? 0.45
      : clip === 'sword_swing' || clip === 'mine_swing'
      ? 0.35
      : 0.15;
  const lookAtPitchX = clip === 'inspect_item' ? 0.16 : impactImpulse * 0.08;
  const lookAtYawY = clip === 'inspect_item' ? -0.18 : -0.06 * lookAtWeight;

  // Tailored ergonomic socket offsets per item type so handles align inside the gripping palm
  const socketOffset: [number, number, number] =
    heldItem === 'oak_shield'
      ? [0.06, -0.26, 0.26]
      : heldItem === 'golden_apple'
      ? [0, -0.32, 0.2]
      : heldItem === 'enchanted_bow'
      ? [0, -0.34, 0.24]
      : [0, -0.36, 0.2];

  const wristTiltX = massInertiaLagRad + (heldItem === 'redstone_torch' ? -0.24 : 0);
  const wristTiltZ =
    heldItem === 'oak_shield'
      ? -0.28 + bodyRecoilZ
      : Math.sin(t * 2.2) * 0.04 * (1 - weightNorm * 0.5);

  // Real 3D FK world-space Y clearance of the right-hand equipment socket (waist -> shoulder -> elbow -> wrist)
  const fkRotateX = (x: number, y: number, z: number, rx: number): [number, number, number] => [
    x,
    y * Math.cos(rx) - z * Math.sin(rx),
    y * Math.sin(rx) + z * Math.cos(rx),
  ];
  const fkRotateZ = (x: number, y: number, z: number, rz: number): [number, number, number] => [
    x * Math.cos(rz) - y * Math.sin(rz),
    x * Math.sin(rz) + y * Math.cos(rz),
    z,
  ];
  const [w1x, w1y, w1z] = fkRotateZ(socketOffset[0], socketOffset[1] + 0.24, socketOffset[2], poseNow.rightWristZ + wristTiltZ);
  const [w2x, w2y, w2z] = fkRotateX(w1x, w1y, w1z, poseNow.rightWristX + wristTiltX);
  const [f1x, f1y, f1z] = fkRotateX(w2x, w2y - 0.36, w2z, poseNow.rightForearmX);
  const [a1x, a1y, a1z] = fkRotateZ(f1x, f1y - 0.44, f1z, poseNow.rightArmZ);
  const [a2x, a2y, a2z] = fkRotateX(a1x, a1y, a1z, poseNow.rightArmX);
  const [, t1y, t1z] = fkRotateZ(0.75 + a2x, 0.9 + poseNow.shoulderRightY + a2y, a2z, poseNow.torsoRotZ + bodyRecoilZ);
  const [, t2y] = fkRotateX(0, t1y, t1z, poseNow.torsoRotX + bodyRecoilX);
  const socketWorldY = Math.max(0, poseNow.rootY) + (1.08 + t2y) * Math.max(0.84, poseNow.squashY);
  const groundClearanceY = Math.max(0.04, socketWorldY);

  return {
    hasItem: true,
    itemWeightKg: weight,
    gripStrength,
    massInertiaLagRad,
    wristTiltX,
    wristTiltZ,
    impactImpulse,
    bodyRecoilX,
    bodyRecoilZ,
    lookAtWeight,
    lookAtPitchX,
    lookAtYawY,
    socketOffset,
    groundClearanceY,
  };
}

/**
 * Deterministic lightning intensity spike for storm weather rigs.
 */
export function computeLightningFlash(
  weather: WeatherConfig,
  frame: number,
  fps: number,
  seed: number
): number {
  if (weather.type !== 'rain_storm' || !weather.lightningEnabled) return 0;
  const bucket = Math.floor(frame / Math.max(1, Math.round(fps * 1.8)));
  const rng = createSeededRandom(seed ^ (bucket * 2654435761));
  const triggerOffset = Math.floor(rng() * Math.round(fps * 1.4));
  const localFrame = frame % Math.max(1, Math.round(fps * 1.8));
  const dist = localFrame - triggerOffset;

  if (dist === 0 || dist === 1) return 1.0 * weather.intensity;
  if (dist === 2) return 0.35 * weather.intensity;
  if (dist === 4) return 0.8 * weather.intensity;
  if (dist === 5) return 0.2 * weather.intensity;
  return 0;
}

export type MouthViseme = 'closed' | 'smile_open' | 'half' | 'wide' | 'o_round';

export interface SpeechExpressionState {
  isSpeaking: boolean;
  mouthOpen: number;
  viseme: MouthViseme;
  isEmphasis: boolean;
  headNodX: number;
  headTiltZ: number;
  armGestureBoost: number;
  energyPulse: number;
  blink: boolean;
  eyebrowLift: number; // -1 (furrowed) .. +1 (raised shock/excitement)
  eyeSquint: number; // 0 (wide open) .. 1 (squinted focus/happy)
  gazeX: number; // -1 (left) .. +1 (right)
  gazeY: number; // -1 (down) .. +1 (up)
  blushIntensity: number; // 0..1
  sweatDrop: boolean;
}

/**
 * Computes deterministic frame-locked 5-viseme lip-sync, micro-saccade eye gaze,
 * eyebrow lift, squint, blush, blink cadence, and emotional head/body reactivity.
 */
export function computeSpeechExpression(
  wordTimings: WordTiming[],
  frame: number,
  fps: number,
  emotion: VoiceEmotion,
  exaggeration: number
): SpeechExpressionState {
  const t = frame / Math.max(1, fps);
  const clampedExag = Math.max(0, Math.min(1, exaggeration));

  // Periodic natural eye blink (~3.4s cycle, ~0.12s blink duration)
  const blinkCycle = t % 3.4;
  const blink = emotion !== 'shocked' && blinkCycle > 3.26 && blinkCycle < 3.38;

  // Deterministic micro-saccade gaze shift (~2.2s dwell)
  const gazeBucket = Math.floor(t / 2.2);
  const gazeRng = createSeededRandom(7719 ^ (gazeBucket * 374761393));
  const rawGazeX = (gazeRng() - 0.5) * 1.4;
  const rawGazeY = (gazeRng() - 0.5) * 0.7;
  // Quantize to 3 crisp steps (-0.6, 0, +0.6) so procedural face texture cache stays small & snappy
  const quantizeGaze = (v: number) => (v > 0.25 ? 0.6 : v < -0.25 ? -0.6 : 0);
  const gazeX = emotion === 'shocked' ? 0 : quantizeGaze(rawGazeX);
  const gazeY = emotion === 'shocked' ? 0.3 : quantizeGaze(rawGazeY) * 0.5;

  const baseEyebrowLift: Record<VoiceEmotion, number> = {
    excited: 0.45,
    epic: -0.48,
    happy: 0.3,
    dramatic: -0.65,
    shocked: 0.92,
    calm: 0.0,
  };
  const baseSquint: Record<VoiceEmotion, number> = {
    excited: 0.12,
    epic: 0.35,
    happy: 0.25,
    dramatic: 0.48,
    shocked: 0.0,
    calm: 0.1,
  };
  const baseBlush: Record<VoiceEmotion, number> = {
    excited: 0.58,
    epic: 0.08,
    happy: 0.72,
    dramatic: 0.05,
    shocked: 0.25,
    calm: 0.14,
  };

  let activeWord: WordTiming | null = null;
  let activeIdx = -1;
  for (let i = 0; i < wordTimings.length; i++) {
    const w = wordTimings[i];
    if (frame >= w.startFrame && frame <= w.endFrame) {
      activeWord = w;
      activeIdx = i;
      break;
    }
  }

  const emotionScaleMap: Record<VoiceEmotion, number> = {
    excited: 1.25,
    epic: 1.15,
    happy: 1.1,
    dramatic: 1.18,
    shocked: 1.35,
    calm: 0.65,
  };
  const emotionScale = emotionScaleMap[emotion] ?? 1.0;

  if (!activeWord) {
    return {
      isSpeaking: false,
      mouthOpen: 0,
      viseme: 'closed',
      isEmphasis: false,
      headNodX: emotion === 'dramatic' ? 0.05 : 0,
      headTiltZ: emotion === 'happy' ? Math.sin(t * 2.1) * 0.06 : 0,
      armGestureBoost: 0,
      energyPulse: 0,
      blink,
      eyebrowLift: baseEyebrowLift[emotion] ?? 0,
      eyeSquint: baseSquint[emotion] ?? 0,
      gazeX,
      gazeY,
      blushIntensity: baseBlush[emotion] ?? 0.15,
      sweatDrop: emotion === 'shocked',
    };
  }

  const span = Math.max(1, activeWord.endFrame - activeWord.startFrame);
  const localProgress = Math.max(0, Math.min(1, (frame - activeWord.startFrame) / span));

  const syllableFreq = Math.max(1, Math.min(3, Math.ceil(activeWord.word.length / 4)));
  const syllableWave = Math.abs(Math.sin(localProgress * Math.PI * syllableFreq));
  const envelope = Math.sin(localProgress * Math.PI);
  const emphasisBoost = activeWord.emphasis ? 1.35 : 1.0;

  const mouthOpen = Math.min(
    1,
    Math.max(0, (0.28 + 0.72 * syllableWave) * envelope * (0.72 + clampedExag * 0.45) * emphasisBoost)
  );

  // Phoneme-aware 5-viseme classification from active word vowel character
  const cleanWord = activeWord.word.toLowerCase().replace(/[^a-z]/g, '');
  const charAt = cleanWord[Math.min(cleanWord.length - 1, Math.floor(localProgress * cleanWord.length))] ?? 'a';
  const hasRoundVowel = /[ouw]/.test(charAt) || (cleanWord.includes('oo') && mouthOpen > 0.3);
  const hasSmileVowel = /[ei]/.test(charAt);

  let viseme: MouthViseme = 'closed';
  if (mouthOpen <= 0.14) {
    viseme = 'closed';
  } else if (hasRoundVowel && mouthOpen > 0.28) {
    viseme = 'o_round';
  } else if (mouthOpen > 0.56) {
    viseme = 'wide';
  } else if (hasSmileVowel && (emotion === 'happy' || emotion === 'excited' || mouthOpen > 0.22)) {
    viseme = 'smile_open';
  } else {
    viseme = 'half';
  }

  const energyPulse = Math.min(1, mouthOpen * emotionScale * (activeWord.emphasis ? 1.2 : 0.85));
  const nodDir = activeIdx % 2 === 0 ? 1 : -1;
  const emphasisLift = activeWord.emphasis ? (emotion === 'dramatic' || emotion === 'epic' ? -0.25 : 0.35) : 0;
  const eyebrowLift = Math.max(-1, Math.min(1, (baseEyebrowLift[emotion] ?? 0) + emphasisLift));
  const eyeSquint = Math.max(
    0,
    Math.min(1, (baseSquint[emotion] ?? 0) + (activeWord.emphasis && emotion !== 'shocked' ? 0.15 : 0))
  );

  return {
    isSpeaking: true,
    mouthOpen,
    viseme,
    isEmphasis: activeWord.emphasis,
    headNodX:
      (emotion === 'shocked' ? -0.14 : 0.08) *
      energyPulse *
      (activeWord.emphasis ? 1.45 : 1.0),
    headTiltZ:
      nodDir *
      (emotion === 'happy' || emotion === 'excited' ? 0.12 : 0.06) *
      energyPulse,
    armGestureBoost: activeWord.emphasis ? 0.28 * emotionScale * envelope : 0.08 * energyPulse,
    energyPulse,
    blink: false,
    eyebrowLift,
    eyeSquint,
    gazeX: activeWord.emphasis ? 0 : gazeX, // lock eye contact on emphasis words!
    gazeY: activeWord.emphasis ? 0 : gazeY,
    blushIntensity: Math.min(1, (baseBlush[emotion] ?? 0.15) + (activeWord.emphasis ? 0.15 : 0)),
    sweatDrop: emotion === 'shocked' || (emotion === 'dramatic' && activeWord.emphasis),
  };
}
