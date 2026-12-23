import type {
  AspectRatio,
  CameraChoreography,
  MinecraftEquipmentType,
  RickClipsPoseClip,
  RobloxAnimationClip,
  VideoCompositionConfig,
  VoiceEmotion,
  WordTiming,
} from '../types/studio.ts';
import {
  computeCameraPose,
  computeHandObjectPhysics,
  computeRobloxPose,
  type CameraPose,
  type RobloxLimbPose,
} from './deterministicKinematics.ts';
import { computeRickClipsPose, type RickClips2DPose } from './rickClipsKit.ts';

/**
 * Exact rest-space geometric metrics matching RobloxRig.tsx (`ArticulatedLeg`, torso, arms, head).
 */
export const ROBLOX_RIG_METRICS = {
  hipY: 1.05,
  thighLen: 0.48,
  shinToBootCenterLen: 0.45,
  bootHalfH: 0.12,
  bootHalfD: 0.28,
  waistY: 1.08,
  torsoHalfW: 0.52,
  torsoHalfD: 0.27,
  torsoTopLocalY: 1.08,
  headHalfW: 0.38,
  headBottomLocalY: 1.16,
  shoulderX: 0.75,
  shoulderLocalY: 0.9,
  upperArmLen: 0.44,
  forearmLen: 0.36,
  handCenterLen: 0.1,
  armHalfThickness: 0.19,
  minFootClearanceY: 0.0,
  minHandClearanceY: 0.04,
  minCameraY: 0.8,
  minCameraDist: 2.2,
  maxCameraDist: 24.0,
  minFov: 24,
  maxFov: 68,
} as const;

/**
 * Exact pixel-space geometric metrics matching stickmanCharacterCanvas.ts & RickClips2DRig.tsx.
 */
export const STICKMAN_2D_METRICS = {
  canvasW: 768,
  canvasH: 1024,
  groundY: 1024 - 86,
  pelvisY: -232,
  torsoLen: 178,
  upperLegLen: 114,
  lowerLegLen: 114,
  sneakerBottomOffsetPx: 11,
  shoeBottomMarginPx: 75, // 1024 - (938 + 11)
  headRadiusHero: 58,
  headRadiusSidekick: 52,
  heroPlaneHeightM: 3.13,
  sidekickPlaneHeightM: 2.6,
  contactShadowY: 0.025,
  heroCenterY: Number((3.13 / 2 - (75 / 1024) * 3.13 + 0.025).toFixed(3)), // ~1.361m flush
  sidekickCenterY: Number((2.6 / 2 - (75 / 1024) * 2.6 + 0.025).toFixed(3)), // ~1.135m flush
  minCrownMarginPx: 44,
  maxSquashProductDrift: 0.04,
  maxPopScale: 1.12,
  minPopScale: 0.72,
} as const;

export const ALL_ROBLOX_CLIPS: readonly RobloxAnimationClip[] = [
  'idle',
  'walk',
  'run',
  'jump',
  'wave',
  'sword_swing',
  'mine_swing',
  'victory_dance',
  'point_callout',
  'shield_block',
  'shock_recoil',
  'inspect_item',
];

export const ALL_RICK_CLIPS: readonly RickClipsPoseClip[] = [
  'explain_point',
  'dramatic_reveal',
  'walk_talk',
  'shock_freeze',
  'table_slam',
  'victory_jump',
  'run_panic',
  'hero_slash',
];

export const ALL_CAMERA_CHOREOGRAPHIES: readonly CameraChoreography[] = [
  'orbit_hero',
  'dolly_push',
  'crane_reveal',
  'action_low',
  'isometric_pan',
];

export type RigSubsystem = 'roblox_3d' | 'stickman_2d' | 'camera' | 'hand_physics' | 'grounding';

export interface RigDefect {
  ruleId: string;
  subsystem: RigSubsystem;
  severity: 'error' | 'warning';
  context: string;
  metric: number;
  limit: number;
  message: string;
}

export interface RigHealAction {
  ruleId: string;
  subsystem: RigSubsystem;
  field: string;
  before: number;
  after: number;
  reason: string;
}

export interface RigCalibrationProfile {
  rootLiftBias: number;
  armClearanceBias: number;
  squashDamping: number;
  maxPopScale: number;
  cameraMinDistBias: number;
  cameraMinYBias: number;
}

export interface RigImprovementHistoryEntry {
  iteration: number;
  timestampIso: string;
  rawDefects: number;
  healedCount: number;
  scoreBefore: number;
  scoreAfter: number;
  calibrationDelta: string;
}

export interface RigImprovementMemory {
  version: 1;
  iterations: number;
  recurringDefectCounts: Record<string, number>;
  calibration: RigCalibrationProfile;
  lastScoreBefore: number;
  lastScoreAfter: number;
  history: RigImprovementHistoryEntry[];
}

export interface RigSubsystemScore {
  subsystem: RigSubsystem;
  label: string;
  checksRun: number;
  rawDefects: number;
  healedCount: number;
  remainingErrors: number;
  score: number; // 0..100
  status: 'PASS' | 'HEALED' | 'FAIL';
}

export interface RigValidationReport {
  mode: 'single_timeline' | 'full_matrix';
  grade: 'PASS' | 'HEALED' | 'FAIL';
  scoreBefore: number;
  scoreAfter: number;
  framesAudited: number;
  rawDefects: number;
  healedCount: number;
  remainingErrors: number;
  remainingWarnings: number;
  subsystems: RigSubsystemScore[];
  defects: RigDefect[];
  healLog: RigHealAction[];
  calibrationUsed: RigCalibrationProfile;
  matrixCoverage: {
    robloxClips: number;
    stickmanClips: number;
    cameras: number;
  };
}

export const DEFAULT_RIG_CALIBRATION: RigCalibrationProfile = {
  rootLiftBias: 0,
  armClearanceBias: 0.02,
  squashDamping: 0,
  maxPopScale: 1.08,
  cameraMinDistBias: 0,
  cameraMinYBias: 0,
};

const STORAGE_KEY = 'ai_video_studio_rig_memory_v1';

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function safeNum(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}

/**
 * Exact 2-link leg Forward Kinematics boot sole Y height in world space.
 * Mirrors ArticulatedLeg in src/rigs/characters/RobloxRig.tsx verbatim.
 */
export function computeRobloxFootSoleY(
  rootY: number,
  squashY: number,
  hipRotX: number,
  kneeRotX: number
): number {
  const m = ROBLOX_RIG_METRICS;
  const theta = hipRotX + kneeRotX;
  const ankleLocalY = m.hipY - m.thighLen * Math.cos(hipRotX) - m.shinToBootCenterLen * Math.cos(theta);
  const soleExtentY = m.bootHalfH * Math.abs(Math.cos(theta)) + m.bootHalfD * Math.abs(Math.sin(theta));
  const localSoleY = ankleLocalY - soleExtentY;
  return rootY + localSoleY * squashY;
}

/**
 * Exact 3D Forward Kinematics helper matching Three.js default Euler `'XYZ'` rotation order.
 * Transforms a local vector (lx, ly, lz) through R = Rx(rx) * Ry(ry) * Rz(rz).
 */
function rotateEulerXYZ(
  lx: number,
  ly: number,
  lz: number,
  rx: number,
  ry: number,
  rz: number
): [number, number, number] {
  // 1. Z
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x1 = lx * cz - ly * sz;
  const y1 = lx * sz + ly * cz;
  const z1 = lz;
  // 2. Y
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = x1 * cy + z1 * sy;
  const y2 = y1;
  const z2 = -x1 * sy + z1 * cy;
  // 3. X
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const x3 = x2;
  const y3 = y2 * cx - z2 * sx;
  const z3 = y2 * sx + z2 * cx;
  return [x3, y3, z3];
}

/**
 * Exact 3D FK world-space hand socket position for the Roblox R15 character rig.
 * Used by both hand-object ground clearance physics and arm-torso clearance validation.
 */
export function computeRobloxHandSocketWorldPos(
  pose: RobloxLimbPose,
  side: 'left' | 'right',
  socketOffset: [number, number, number] = [0, -0.34, 0.2],
  bodyRecoilX = 0,
  bodyRecoilZ = 0
): [number, number, number] {
  const m = ROBLOX_RIG_METRICS;
  const isLeft = side === 'left';
  const sx = isLeft ? -m.shoulderX : m.shoulderX;
  const sy = m.shoulderLocalY + (isLeft ? pose.shoulderLeftY : pose.shoulderRightY);
  const armX = isLeft ? pose.leftArmX : pose.rightArmX;
  const armZ = isLeft ? pose.leftArmZ : pose.rightArmZ;
  const forearmX = isLeft ? pose.leftForearmX : pose.rightForearmX;
  const wristX = isLeft ? pose.leftWristX : pose.rightWristX;
  const wristZ = isLeft ? 0 : pose.rightWristZ;

  // Wrist-local socket offset (matches RobloxRig.tsx offset + 0.24 adjustment)
  const localX = socketOffset[0];
  const localY = isLeft ? -m.handCenterLen : socketOffset[1] + 0.24;
  const localZ = isLeft ? 0 : socketOffset[2];

  // Wrist -> Forearm
  const [wx, wy, wz] = rotateEulerXYZ(localX, localY, localZ, wristX, 0, wristZ);
  // Forearm -> Shoulder
  const [fx, fy, fz] = rotateEulerXYZ(wx, wy - m.forearmLen, wz, forearmX, 0, 0);
  // Shoulder -> Torso
  const [ax, ay, az] = rotateEulerXYZ(fx, fy - m.upperArmLen, fz, armX, 0, armZ);
  // Torso -> Root
  const [tx, ty, tz] = rotateEulerXYZ(
    sx + ax,
    sy + ay,
    az,
    pose.torsoRotX + bodyRecoilX,
    pose.torsoRotY,
    pose.torsoRotZ + bodyRecoilZ
  );
  // Root scale + lift
  const squashY = clamp(safeNum(pose.squashY, 1), 0.7, 1.3);
  const squashXZ = 1 / Math.sqrt(Math.max(0.75, squashY));
  const [rx, ry, rz] = rotateEulerXYZ(tx * squashXZ, (m.waistY + ty) * squashY, tz * squashXZ, 0, pose.rootRotY, 0);
  return [rx, pose.rootY + ry, rz];
}

/**
 * Checks whether an articulated arm penetrates the torso box in torso-local space
 * using exact Three.js Euler `'XYZ'` rotation order.
 */
export function checkArmTorsoClearance(
  pose: RobloxLimbPose,
  side: 'left' | 'right',
  armClearanceBias = 0
): { penetrates: boolean; penetrationDepth: number; handLocal: [number, number, number] } {
  const m = ROBLOX_RIG_METRICS;
  const isLeft = side === 'left';
  const sx = isLeft ? -m.shoulderX : m.shoulderX;
  const sy = m.shoulderLocalY + (isLeft ? pose.shoulderLeftY : pose.shoulderRightY);
  const armX = isLeft ? pose.leftArmX : pose.rightArmX;
  const armZ = isLeft ? pose.leftArmZ : pose.rightArmZ;
  const forearmX = isLeft ? pose.leftForearmX : pose.rightForearmX;

  // Sample both elbow and hand center in torso-local space
  const [ex, ey, ez] = rotateEulerXYZ(0, -m.upperArmLen, 0, armX, 0, armZ);
  const [hx1, hy1, hz1] = rotateEulerXYZ(0, -m.forearmLen, 0, forearmX, 0, 0);
  const [hx2, hy2, hz2] = rotateEulerXYZ(hx1, hy1 - m.upperArmLen, hz1, armX, 0, armZ);

  const checkPt = (px: number, py: number, pz: number): number => {
    const insideY = py > 0.04 && py < m.torsoTopLocalY + 0.04;
    const insideHeadY = py >= m.headBottomLocalY && py <= m.headBottomLocalY + 0.72;
    const insideZ = Math.abs(pz) < m.torsoHalfD + m.armHalfThickness * 0.65;
    if (!insideZ) return 0;
    if (insideY) {
      const limitX = m.torsoHalfW + m.armHalfThickness - armClearanceBias;
      const depth = limitX - Math.abs(px);
      return depth > 0.01 ? depth : 0;
    }
    if (insideHeadY) {
      const limitHeadX = m.headHalfW + m.armHalfThickness - armClearanceBias;
      const depth = limitHeadX - Math.abs(px);
      return depth > 0.02 ? depth : 0;
    }
    return 0;
  };

  const elbowPen = checkPt(sx + ex, sy + ey, ez);
  const handPen = checkPt(sx + hx2, sy + hy2, hz2);
  const maxPen = Math.max(elbowPen, handPen);

  return {
    penetrates: maxPen > 0.02,
    penetrationDepth: maxPen,
    handLocal: [sx + hx2, sy + hy2, hz2],
  };
}

/**
 * Self-check a Roblox R15 limb pose for finiteness, anatomical bounds, grounding,
 * squash integrity, and Three.js arm-torso/head clearance.
 */
export function checkRobloxPose(
  pose: RobloxLimbPose,
  context: string,
  calibration: RigCalibrationProfile = DEFAULT_RIG_CALIBRATION
): RigDefect[] {
  const defects: RigDefect[] = [];
  const entries = Object.entries(pose) as Array<[keyof RobloxLimbPose, number]>;
  for (const [k, v] of entries) {
    if (!isFiniteNum(v)) {
      defects.push({
        ruleId: 'r15_nan_value',
        subsystem: 'roblox_3d',
        severity: 'error',
        context,
        metric: 0,
        limit: 0,
        message: `Non-finite joint value on ${k}`,
      });
    }
  }

  if (defects.length > 0) return defects;

  if (pose.rootY < -0.001) {
    defects.push({
      ruleId: 'r15_negative_root',
      subsystem: 'grounding',
      severity: 'error',
      context,
      metric: round4(pose.rootY),
      limit: 0,
      message: `Negative rootY (${pose.rootY.toFixed(3)}m) sinks character below floor`,
    });
  }

  const leftSoleY = computeRobloxFootSoleY(pose.rootY, pose.squashY, pose.leftLegX, pose.leftKneeX);
  const rightSoleY = computeRobloxFootSoleY(pose.rootY, pose.squashY, pose.rightLegX, pose.rightKneeX);
  const minSoleY = Math.min(leftSoleY, rightSoleY);
  if (minSoleY < -0.045) {
    defects.push({
      ruleId: 'r15_foot_penetration',
      subsystem: 'grounding',
      severity: 'error',
      context,
      metric: round4(minSoleY),
      limit: -0.045,
      message: `Boot sole penetrates ground (${minSoleY.toFixed(3)}m)`,
    });
  }

  if (pose.leftKneeX < -0.02 || pose.rightKneeX < -0.02 || pose.leftKneeX > 2.35 || pose.rightKneeX > 2.35) {
    defects.push({
      ruleId: 'r15_knee_hyperextension',
      subsystem: 'roblox_3d',
      severity: 'warning',
      context,
      metric: round4(Math.min(pose.leftKneeX, pose.rightKneeX)),
      limit: 0,
      message: `Knee flexion outside anatomical [0, 2.35] rad`,
    });
  }

  if (pose.squashY < 0.8 || pose.squashY > 1.2) {
    defects.push({
      ruleId: 'r15_squash_bounds',
      subsystem: 'roblox_3d',
      severity: 'warning',
      context,
      metric: round4(pose.squashY),
      limit: 1.2,
      message: `squashY (${pose.squashY.toFixed(3)}) outside [0.80, 1.20]`,
    });
  }

  const leftClear = checkArmTorsoClearance(pose, 'left', calibration.armClearanceBias);
  if (leftClear.penetrates) {
    defects.push({
      ruleId: 'r15_left_arm_clip',
      subsystem: 'roblox_3d',
      severity: 'warning',
      context,
      metric: round4(leftClear.penetrationDepth),
      limit: 0.02,
      message: `Left arm intersects torso/head by ${leftClear.penetrationDepth.toFixed(3)}m`,
    });
  }

  const rightClear = checkArmTorsoClearance(pose, 'right', calibration.armClearanceBias);
  if (rightClear.penetrates) {
    defects.push({
      ruleId: 'r15_right_arm_clip',
      subsystem: 'roblox_3d',
      severity: 'warning',
      context,
      metric: round4(rightClear.penetrationDepth),
      limit: 0.02,
      message: `Right arm intersects torso/head by ${rightClear.penetrationDepth.toFixed(3)}m`,
    });
  }

  return defects;
}

/**
 * Self-healing solver for Roblox R15 limb poses.
 * Guarantees finite values, anatomical joint bounds, arm-torso clearance, and exact FK foot grounding.
 */
export function healRobloxPose(
  pose: RobloxLimbPose,
  calibration: RigCalibrationProfile = DEFAULT_RIG_CALIBRATION
): { pose: RobloxLimbPose; heals: RigHealAction[] } {
  const heals: RigHealAction[] = [];
  const next: RobloxLimbPose = { ...pose };

  const sanitize = (key: keyof RobloxLimbPose, fallback = 0) => {
    const val = next[key];
    if (!isFiniteNum(val)) {
      heals.push({
        ruleId: 'r15_nan_value',
        subsystem: 'roblox_3d',
        field: key,
        before: Number.isNaN(val) ? 0 : val,
        after: fallback,
        reason: `Replaced non-finite ${key}`,
      });
      next[key] = fallback;
    }
  };

  (Object.keys(next) as Array<keyof RobloxLimbPose>).forEach((k) =>
    sanitize(k, k === 'squashY' ? 1 : 0)
  );

  // Squash damping toward 1.0 learned by calibration
  const rawSquash = next.squashY;
  const dampedSquash = 1 + (rawSquash - 1) * (1 - clamp(calibration.squashDamping, 0, 0.5));
  const clampedSquash = clamp(dampedSquash, 0.84, 1.16);
  if (Math.abs(clampedSquash - rawSquash) > 0.002) {
    heals.push({
      ruleId: 'r15_squash_bounds',
      subsystem: 'roblox_3d',
      field: 'squashY',
      before: round4(rawSquash),
      after: round4(clampedSquash),
      reason: 'Clamped/damped squashY for volume safety',
    });
    next.squashY = clampedSquash;
  }

  // Prevent knee hyperextension
  for (const k of ['leftKneeX', 'rightKneeX'] as const) {
    const clamped = clamp(next[k], 0, 2.25);
    if (Math.abs(clamped - next[k]) > 0.001) {
      heals.push({
        ruleId: 'r15_knee_hyperextension',
        subsystem: 'roblox_3d',
        field: k,
        before: round4(next[k]),
        after: round4(clamped),
        reason: `Clamped ${k} into anatomical flexion range`,
      });
      next[k] = clamped;
    }
  }

  // Arm-torso clearance healing: flare left arm negative Z, right arm positive Z (Three.js XYZ)
  const leftClear = checkArmTorsoClearance(next, 'left', calibration.armClearanceBias);
  if (leftClear.penetrates) {
    const delta = Math.max(0.08, Math.asin(clamp(leftClear.penetrationDepth / 0.65, 0, 0.85)));
    const healedZ = clamp(next.leftArmZ - delta, -1.25, 0.35);
    heals.push({
      ruleId: 'r15_left_arm_clip',
      subsystem: 'roblox_3d',
      field: 'leftArmZ',
      before: round4(next.leftArmZ),
      after: round4(healedZ),
      reason: `Flared left arm outward (${leftClear.penetrationDepth.toFixed(3)}m torso clearance)`,
    });
    next.leftArmZ = healedZ;
  }

  const rightClear = checkArmTorsoClearance(next, 'right', calibration.armClearanceBias);
  if (rightClear.penetrates) {
    const delta = Math.max(0.08, Math.asin(clamp(rightClear.penetrationDepth / 0.65, 0, 0.85)));
    const healedZ = clamp(next.rightArmZ + delta, -0.35, 1.25);
    heals.push({
      ruleId: 'r15_right_arm_clip',
      subsystem: 'roblox_3d',
      field: 'rightArmZ',
      before: round4(next.rightArmZ),
      after: round4(healedZ),
      reason: `Flared right arm outward (${rightClear.penetrationDepth.toFixed(3)}m torso clearance)`,
    });
    next.rightArmZ = healedZ;
  }

  // Clamp non-negative rootY first
  if (next.rootY < 0) {
    heals.push({
      ruleId: 'r15_negative_root',
      subsystem: 'grounding',
      field: 'rootY',
      before: round4(next.rootY),
      after: 0,
      reason: 'Clamped negative rootY to ground plane y=0',
    });
    next.rootY = 0;
  }

  // Exact 2-link leg FK boot-sole ground lift so boots never penetrate y = 0
  const minSoleY = Math.min(
    computeRobloxFootSoleY(next.rootY, next.squashY, next.leftLegX, next.leftKneeX),
    computeRobloxFootSoleY(next.rootY, next.squashY, next.rightLegX, next.rightKneeX)
  );
  const targetFloor = -0.02 + Math.max(0, calibration.rootLiftBias);
  if (minSoleY < targetFloor) {
    const lift = targetFloor - minSoleY;
    heals.push({
      ruleId: 'r15_foot_penetration',
      subsystem: 'grounding',
      field: 'rootY',
      before: round4(next.rootY),
      after: round4(next.rootY + lift),
      reason: `FK boot-sole lift +${lift.toFixed(3)}m to clear ground`,
    });
    next.rootY += lift;
  }

  return { pose: next, heals };
}

/**
 * Self-check a 2D Stickman cutout pose (Rick Clips v3, Paper Stickman, Modern Stickman).
 */
export function checkRickClipsPose(
  pose: RickClips2DPose,
  context: string,
  calibration: RigCalibrationProfile = DEFAULT_RIG_CALIBRATION
): RigDefect[] {
  const defects: RigDefect[] = [];
  const m = STICKMAN_2D_METRICS;
  const numericFields: Array<keyof RickClips2DPose> = [
    'offsetX',
    'offsetY',
    'squashX',
    'squashY',
    'bodyLeanRad',
    'headTiltRad',
    'leftShoulderRad',
    'leftElbowRad',
    'rightShoulderRad',
    'rightElbowRad',
    'leftHipRad',
    'leftKneeRad',
    'rightHipRad',
    'rightKneeRad',
    'propRecoilRad',
    'propImpactFlash',
    'popScale',
    'comicBurstIntensity',
  ];

  for (const field of numericFields) {
    if (!isFiniteNum(pose[field])) {
      defects.push({
        ruleId: 's2d_nan_value',
        subsystem: 'stickman_2d',
        severity: 'error',
        context,
        metric: 0,
        limit: 0,
        message: `Non-finite 2D rig value on ${field}`,
      });
    }
  }
  if (defects.length > 0) return defects;

  if (pose.offsetY < -0.5) {
    defects.push({
      ruleId: 's2d_floor_clip',
      subsystem: 'grounding',
      severity: 'error',
      context,
      metric: round4(pose.offsetY),
      limit: 0,
      message: `2D cutout offsetY (${pose.offsetY.toFixed(1)}px) sinks sneakers below groundY`,
    });
  }

  const volProduct = pose.squashX * pose.squashY;
  if (Math.abs(volProduct - 1) > m.maxSquashProductDrift) {
    defects.push({
      ruleId: 's2d_squash_volume',
      subsystem: 'stickman_2d',
      severity: 'warning',
      context,
      metric: round4(volProduct),
      limit: 1,
      message: `2D squash area drift (${volProduct.toFixed(3)} vs 1.000)`,
    });
  }

  if (pose.popScale > calibration.maxPopScale || pose.popScale < m.minPopScale) {
    defects.push({
      ruleId: 's2d_pop_bounds',
      subsystem: 'stickman_2d',
      severity: 'warning',
      context,
      metric: round4(pose.popScale),
      limit: calibration.maxPopScale,
      message: `2D popScale (${pose.popScale.toFixed(3)}) outside safe bounds`,
    });
  }

  // Approximate head crown top pixel Y in canvas coordinates
  const crownExtentPx =
    (Math.abs(m.pelvisY) + m.torsoLen + m.headRadiusHero * 2 + 24) * pose.squashY * pose.popScale;
  const crownTopY = m.groundY - pose.offsetY * 1.2 - crownExtentPx;
  if (crownTopY < m.minCrownMarginPx) {
    defects.push({
      ruleId: 's2d_crown_clip',
      subsystem: 'stickman_2d',
      severity: 'warning',
      context,
      metric: round4(crownTopY),
      limit: m.minCrownMarginPx,
      message: `Character head crown near/above canvas top edge (y=${crownTopY.toFixed(0)}px)`,
    });
  }

  return defects;
}

/**
 * Self-healing solver for 2D Stickman cutout poses (preserves volume, floor lock, crown safety).
 */
export function healRickClipsPose(
  pose: RickClips2DPose,
  calibration: RigCalibrationProfile = DEFAULT_RIG_CALIBRATION
): { pose: RickClips2DPose; heals: RigHealAction[] } {
  const heals: RigHealAction[] = [];
  const m = STICKMAN_2D_METRICS;
  const next: RickClips2DPose = { ...pose };

  const fixNum = (field: keyof RickClips2DPose, fallback: number) => {
    const val = next[field];
    if (typeof val === 'number' && !Number.isFinite(val)) {
      heals.push({
        ruleId: 's2d_nan_value',
        subsystem: 'stickman_2d',
        field,
        before: 0,
        after: fallback,
        reason: `Replaced non-finite 2D ${field}`,
      });
      (next as unknown as Record<string, number>)[field] = fallback;
    }
  };

  fixNum('offsetX', 0);
  fixNum('offsetY', 0);
  fixNum('squashX', 1);
  fixNum('squashY', 1);
  fixNum('bodyLeanRad', 0);
  fixNum('headTiltRad', 0);
  fixNum('leftShoulderRad', 0.55);
  fixNum('leftElbowRad', 0.45);
  fixNum('rightShoulderRad', -0.55);
  fixNum('rightElbowRad', -0.45);
  fixNum('leftHipRad', 0.22);
  fixNum('leftKneeRad', 0.08);
  fixNum('rightHipRad', -0.22);
  fixNum('rightKneeRad', 0.08);
  fixNum('propRecoilRad', 0);
  fixNum('propImpactFlash', 0);
  fixNum('popScale', 1);
  fixNum('comicBurstIntensity', 0);

  // Floor lock so sneakers never dip below the contact shadow
  if (next.offsetY < 0) {
    heals.push({
      ruleId: 's2d_floor_clip',
      subsystem: 'grounding',
      field: 'offsetY',
      before: round4(next.offsetY),
      after: 0,
      reason: 'Clamped negative 2D offsetY flush to groundY',
    });
    next.offsetY = 0;
  }

  // Clamp popScale
  const safePop = clamp(next.popScale, m.minPopScale, calibration.maxPopScale);
  if (Math.abs(safePop - next.popScale) > 0.002) {
    heals.push({
      ruleId: 's2d_pop_bounds',
      subsystem: 'stickman_2d',
      field: 'popScale',
      before: round4(next.popScale),
      after: round4(safePop),
      reason: 'Clamped popScale to avoid canvas clipping',
    });
    next.popScale = safePop;
  }

  // Dampen + re-normalize squash volume (squashX * squashY === 1)
  const damp = clamp(calibration.squashDamping, 0, 0.5);
  const targetSquashY = clamp(1 + (next.squashY - 1) * (1 - damp), 0.84, 1.18);
  const targetSquashX = 1 / targetSquashY;
  if (Math.abs(next.squashX * next.squashY - 1) > m.maxSquashProductDrift || Math.abs(targetSquashY - next.squashY) > 0.005) {
    heals.push({
      ruleId: 's2d_squash_volume',
      subsystem: 'stickman_2d',
      field: 'squashX/Y',
      before: round4(next.squashX * next.squashY),
      after: 1.0,
      reason: 'Normalized 2D squash area for exact volume preservation',
    });
    next.squashY = round4(targetSquashY);
    next.squashX = round4(targetSquashX);
  }

  // Keep head crown safely inside the top margin of the 1024px billboard texture
  const crownExtentPx =
    (Math.abs(m.pelvisY) + m.torsoLen + m.headRadiusHero * 2 + 24) * next.squashY * next.popScale;
  const maxOffsetY = Math.max(0, (m.groundY - m.minCrownMarginPx - crownExtentPx) / 1.2);
  if (next.offsetY > maxOffsetY) {
    heals.push({
      ruleId: 's2d_crown_clip',
      subsystem: 'stickman_2d',
      field: 'offsetY',
      before: round4(next.offsetY),
      after: round4(maxOffsetY),
      reason: 'Capped jump offsetY to keep head crown inside billboard frame',
    });
    next.offsetY = maxOffsetY;
  }

  return { pose: next, heals };
}

/**
 * Self-check a camera pose for finiteness, ground clearance, distance, and FOV bounds.
 */
export function checkCameraPose(
  pose: CameraPose,
  context: string,
  calibration: RigCalibrationProfile = DEFAULT_RIG_CALIBRATION
): RigDefect[] {
  const defects: RigDefect[] = [];
  const m = ROBLOX_RIG_METRICS;
  const allVals = [...pose.position, ...pose.target, pose.fov];
  if (allVals.some((v) => !isFiniteNum(v))) {
    defects.push({
      ruleId: 'cam_nan_value',
      subsystem: 'camera',
      severity: 'error',
      context,
      metric: 0,
      limit: 0,
      message: 'Camera pose contains NaN/Infinity coordinate or FOV',
    });
    return defects;
  }

  const minY = m.minCameraY + Math.max(0, calibration.cameraMinYBias);
  if (pose.position[1] < minY) {
    defects.push({
      ruleId: 'cam_ground_clip',
      subsystem: 'camera',
      severity: 'error',
      context,
      metric: round4(pose.position[1]),
      limit: minY,
      message: `Camera Y (${pose.position[1].toFixed(2)}m) below safe ground floor (${minY.toFixed(2)}m)`,
    });
  }

  const dx = pose.position[0] - pose.target[0];
  const dy = pose.position[1] - pose.target[1];
  const dz = pose.position[2] - pose.target[2];
  const dist = Math.hypot(dx, dy, dz);
  const minDist = m.minCameraDist + Math.max(0, calibration.cameraMinDistBias);
  if (dist < minDist || dist > m.maxCameraDist) {
    defects.push({
      ruleId: 'cam_distance_bounds',
      subsystem: 'camera',
      severity: 'warning',
      context,
      metric: round4(dist),
      limit: dist < minDist ? minDist : m.maxCameraDist,
      message: `Camera distance (${dist.toFixed(2)}m) outside [${minDist.toFixed(1)}, ${m.maxCameraDist}]m`,
    });
  }

  if (pose.fov < m.minFov || pose.fov > m.maxFov) {
    defects.push({
      ruleId: 'cam_fov_bounds',
      subsystem: 'camera',
      severity: 'warning',
      context,
      metric: round4(pose.fov),
      limit: pose.fov < m.minFov ? m.minFov : m.maxFov,
      message: `Camera FOV (${pose.fov.toFixed(1)}°) outside [${m.minFov}, ${m.maxFov}]°`,
    });
  }

  return defects;
}

/**
 * Self-healing solver for camera poses.
 */
export function healCameraPose(
  pose: CameraPose,
  calibration: RigCalibrationProfile = DEFAULT_RIG_CALIBRATION
): { pose: CameraPose; heals: RigHealAction[] } {
  const heals: RigHealAction[] = [];
  const m = ROBLOX_RIG_METRICS;
  const pos: [number, number, number] = [
    isFiniteNum(pose.position[0]) ? pose.position[0] : 0,
    isFiniteNum(pose.position[1]) ? pose.position[1] : 2.8,
    isFiniteNum(pose.position[2]) ? pose.position[2] : 7.8,
  ];
  const target: [number, number, number] = [
    isFiniteNum(pose.target[0]) ? pose.target[0] : 0,
    isFiniteNum(pose.target[1]) ? pose.target[1] : 1.85,
    isFiniteNum(pose.target[2]) ? pose.target[2] : 0,
  ];
  let fov = isFiniteNum(pose.fov) ? pose.fov : 38;

  if (
    pos[0] !== pose.position[0] ||
    pos[1] !== pose.position[1] ||
    pos[2] !== pose.position[2] ||
    !isFiniteNum(pose.fov)
  ) {
    heals.push({
      ruleId: 'cam_nan_value',
      subsystem: 'camera',
      field: 'position/fov',
      before: 0,
      after: 1,
      reason: 'Replaced non-finite camera values with safe hero framing',
    });
  }

  const minY = m.minCameraY + Math.max(0, calibration.cameraMinYBias);
  if (pos[1] < minY) {
    heals.push({
      ruleId: 'cam_ground_clip',
      subsystem: 'camera',
      field: 'position.y',
      before: round4(pos[1]),
      after: round4(minY),
      reason: 'Lifted camera above terrain floor',
    });
    pos[1] = minY;
  }

  const dx = pos[0] - target[0];
  const dy = pos[1] - target[1];
  const dz = pos[2] - target[2];
  const dist = Math.hypot(dx, dy, dz);
  const minDist = m.minCameraDist + Math.max(0, calibration.cameraMinDistBias);
  if (dist < minDist || dist > m.maxCameraDist) {
    const safeDist = clamp(dist || minDist, minDist, m.maxCameraDist);
    const scale = dist > 0.0001 ? safeDist / dist : 1;
    let nx = dist > 0.0001 ? target[0] + dx * scale : 0;
    const ny = Math.max(minY, dist > 0.0001 ? target[1] + dy * scale : 2.8);
    let nz = dist > 0.0001 ? target[2] + dz * scale : safeDist;

    // If clamping Y up to minY shortened 3D distance below minDist, push out horizontally on XZ plane
    const adjDy = ny - target[1];
    const adjDist = Math.hypot(nx - target[0], adjDy, nz - target[2]);
    if (adjDist < minDist) {
      const reqHoriz = Math.sqrt(Math.max(0.01, minDist * minDist - adjDy * adjDy));
      const curHoriz = Math.hypot(nx - target[0], nz - target[2]);
      if (curHoriz > 0.0001) {
        const hScale = reqHoriz / curHoriz;
        nx = target[0] + (nx - target[0]) * hScale;
        nz = target[2] + (nz - target[2]) * hScale;
      } else {
        nx = target[0];
        nz = target[2] + reqHoriz;
      }
    }

    pos[0] = nx;
    pos[1] = ny;
    pos[2] = nz;
    heals.push({
      ruleId: 'cam_distance_bounds',
      subsystem: 'camera',
      field: 'distance',
      before: round4(dist),
      after: round4(safeDist),
      reason: 'Normalized camera distance inside framing envelope',
    });
  }

  const clampedFov = clamp(fov, m.minFov, m.maxFov);
  if (Math.abs(clampedFov - fov) > 0.01) {
    heals.push({
      ruleId: 'cam_fov_bounds',
      subsystem: 'camera',
      field: 'fov',
      before: round4(fov),
      after: round4(clampedFov),
      reason: 'Clamped camera FOV into distortion-free bounds',
    });
    fov = clampedFov;
  }

  return { pose: { position: pos, target, fov }, heals };
}

function buildSubsystemScores(
  checks: Record<RigSubsystem, number>,
  rawDefects: Record<RigSubsystem, number>,
  healed: Record<RigSubsystem, number>,
  remainingErrors: Record<RigSubsystem, number>
): RigSubsystemScore[] {
  const labels: Record<RigSubsystem, string> = {
    roblox_3d: '3D R15 Rig',
    stickman_2d: '2D Stickman',
    camera: 'Camera Rig',
    hand_physics: 'Hand Physics',
    grounding: 'Grounding FK',
  };
  const order: RigSubsystem[] = ['roblox_3d', 'stickman_2d', 'camera', 'hand_physics', 'grounding'];
  return order.map((sub) => {
    const c = Math.max(1, checks[sub]);
    const err = remainingErrors[sub];
    const heal = healed[sub];
    const raw = rawDefects[sub];
    const penalty = err * 25 + Math.max(0, raw - heal) * 5;
    const score = clamp(Math.round(100 - (penalty / Math.max(1, c / 12)) * 4), 0, 100);
    const status: RigSubsystemScore['status'] =
      err > 0 ? 'FAIL' : heal > 0 ? 'HEALED' : 'PASS';
    return {
      subsystem: sub,
      label: labels[sub],
      checksRun: checks[sub],
      rawDefects: raw,
      healedCount: heal,
      remainingErrors: err,
      score: err === 0 && heal === 0 ? 100 : err === 0 ? Math.max(92, score) : score,
      status,
    };
  });
}

/**
 * Self-validates all rigs across either the active composition timeline OR the full
 * 12 Roblox × 8 Stickman × 5 Camera choreography matrix, running self-check → self-heal → re-verify.
 */
export function validateRigAcrossTimeline(
  config: VideoCompositionConfig,
  options?: {
    fullMatrix?: boolean;
    sampleFrames?: number;
    calibration?: RigCalibrationProfile;
  }
): RigValidationReport {
  const fullMatrix = options?.fullMatrix ?? false;
  const calibration = options?.calibration ?? DEFAULT_RIG_CALIBRATION;
  const fps = Math.max(1, config.fps || 30);
  const duration = Math.max(30, config.durationInFrames || 180);
  const sampleCount = options?.sampleFrames ?? (fullMatrix ? 16 : 24);
  const emotion: VoiceEmotion = config.chatterbox?.emotion ?? 'excited';
  const exaggeration = config.chatterbox?.exaggeration ?? 0.6;
  const wordTimings: WordTiming[] = config.wordTimings ?? [];
  const heldItem: MinecraftEquipmentType = config.roblox?.heldItem ?? 'diamond_sword';
  const aspectRatio: AspectRatio = config.aspectRatio ?? '9:16';

  const frames: number[] = [];
  for (let i = 0; i < sampleCount; i++) {
    frames.push(Math.round((i / Math.max(1, sampleCount - 1)) * (duration - 1)));
  }

  const robloxClips = fullMatrix ? ALL_ROBLOX_CLIPS : [config.roblox.animation];
  const stickmanClips = fullMatrix
    ? ALL_RICK_CLIPS
    : [config.rickClips?.clip ?? 'explain_point'];
  const cameras = fullMatrix ? ALL_CAMERA_CHOREOGRAPHIES : [config.camera];

  const defects: RigDefect[] = [];
  const healLog: RigHealAction[] = [];
  const checks: Record<RigSubsystem, number> = {
    roblox_3d: 0,
    stickman_2d: 0,
    camera: 0,
    hand_physics: 0,
    grounding: 0,
  };
  const rawDefectsBySub: Record<RigSubsystem, number> = {
    roblox_3d: 0,
    stickman_2d: 0,
    camera: 0,
    hand_physics: 0,
    grounding: 0,
  };
  const healedBySub: Record<RigSubsystem, number> = {
    roblox_3d: 0,
    stickman_2d: 0,
    camera: 0,
    hand_physics: 0,
    grounding: 0,
  };
  const remainingErrorsBySub: Record<RigSubsystem, number> = {
    roblox_3d: 0,
    stickman_2d: 0,
    camera: 0,
    hand_physics: 0,
    grounding: 0,
  };

  let remainingWarnings = 0;
  let remainingErrors = 0;

  // 1. Roblox 3D R15 + Grounding FK + Hand Physics FK
  for (const clip of robloxClips) {
    for (const f of frames) {
      checks.roblox_3d++;
      checks.grounding++;
      checks.hand_physics++;
      const ctx = `roblox:${clip}@f${f}`;
      const rawPose = computeRobloxPose(clip, f, fps);
      const found = checkRobloxPose(rawPose, ctx, calibration);
      for (const d of found) {
        rawDefectsBySub[d.subsystem]++;
        defects.push(d);
      }

      const { pose: healedPose, heals } = healRobloxPose(rawPose, calibration);
      for (const h of heals) {
        healedBySub[h.subsystem]++;
        if (healLog.length < 120) healLog.push(h);
      }

      // Re-verify post-heal pose
      const after = checkRobloxPose(healedPose, ctx, calibration);
      for (const a of after) {
        if (a.severity === 'error') {
          remainingErrors++;
          remainingErrorsBySub[a.subsystem]++;
        } else {
          remainingWarnings++;
        }
      }

      // Hand object FK physics check
      const hp = computeHandObjectPhysics(heldItem, clip, f, fps, emotion);
      if (!isFiniteNum(hp.groundClearanceY) || hp.groundClearanceY < 0.02) {
        rawDefectsBySub.hand_physics++;
        defects.push({
          ruleId: 'hand_ground_clip',
          subsystem: 'hand_physics',
          severity: 'error',
          context: ctx,
          metric: round4(hp.groundClearanceY),
          limit: 0.02,
          message: `Held prop socket clearance too low (${hp.groundClearanceY.toFixed(3)}m)`,
        });
        // Self-healing in solver clamps >= 0.04; count only if still violated
        if (!isFiniteNum(hp.groundClearanceY) || hp.groundClearanceY < 0.02) {
          remainingErrors++;
          remainingErrorsBySub.hand_physics++;
        }
      }
    }
  }

  // 2. 2D Stickman Kits (Rick Clips v3 / Paper / Modern)
  for (const clip of stickmanClips) {
    for (const f of frames) {
      checks.stickman_2d++;
      checks.grounding++;
      const ctx = `stickman:${clip}@f${f}`;
      const rawPose = computeRickClipsPose(clip, f, fps, wordTimings, emotion, exaggeration, heldItem, 1);
      const found = checkRickClipsPose(rawPose, ctx, calibration);
      for (const d of found) {
        rawDefectsBySub[d.subsystem]++;
        defects.push(d);
      }

      const { pose: healedPose, heals } = healRickClipsPose(rawPose, calibration);
      for (const h of heals) {
        healedBySub[h.subsystem]++;
        if (healLog.length < 120) healLog.push(h);
      }

      const after = checkRickClipsPose(healedPose, ctx, calibration);
      for (const a of after) {
        if (a.severity === 'error') {
          remainingErrors++;
          remainingErrorsBySub[a.subsystem]++;
        } else {
          remainingWarnings++;
        }
      }
    }
  }

  // 3. Camera Choreographies (standard + snappy cut cadence)
  for (const cam of cameras) {
    for (const f of frames) {
      checks.camera++;
      const ctx = `camera:${cam}@f${f}`;
      const rawCam = computeCameraPose(cam, f, duration, aspectRatio, undefined, fps);
      const found = checkCameraPose(rawCam, ctx, calibration);
      for (const d of found) {
        rawDefectsBySub[d.subsystem]++;
        defects.push(d);
      }
      const { pose: healedCam, heals } = healCameraPose(rawCam, calibration);
      for (const h of heals) {
        healedBySub[h.subsystem]++;
        if (healLog.length < 120) healLog.push(h);
      }
      const after = checkCameraPose(healedCam, ctx, calibration);
      for (const a of after) {
        if (a.severity === 'error') {
          remainingErrors++;
          remainingErrorsBySub[a.subsystem]++;
        } else {
          remainingWarnings++;
        }
      }
    }
  }

  const totalRawDefects = defects.length;
  const totalHealed = Object.values(healedBySub).reduce((a, b) => a + b, 0);
  const totalChecks = Object.values(checks).reduce((a, b) => a + b, 0);
  const scoreBefore = clamp(
    Math.round(100 - (totalRawDefects / Math.max(1, totalChecks / 20)) * 6),
    0,
    100
  );
  const scoreAfter = remainingErrors > 0
    ? clamp(Math.round(100 - remainingErrors * 15 - remainingWarnings * 1.5), 0, 99)
    : remainingWarnings > 0
      ? clamp(Math.round(100 - remainingWarnings * 0.5), 94, 99)
      : 100;

  const grade: RigValidationReport['grade'] =
    remainingErrors > 0 ? 'FAIL' : totalHealed > 0 ? 'HEALED' : 'PASS';

  return {
    mode: fullMatrix ? 'full_matrix' : 'single_timeline',
    grade,
    scoreBefore,
    scoreAfter,
    framesAudited:
      robloxClips.length * frames.length +
      stickmanClips.length * frames.length +
      cameras.length * frames.length,
    rawDefects: totalRawDefects,
    healedCount: totalHealed,
    remainingErrors,
    remainingWarnings,
    subsystems: buildSubsystemScores(checks, rawDefectsBySub, healedBySub, remainingErrorsBySub),
    defects: defects.slice(0, 60),
    healLog,
    calibrationUsed: { ...calibration },
    matrixCoverage: {
      robloxClips: robloxClips.length,
      stickmanClips: stickmanClips.length,
      cameras: cameras.length,
    },
  };
}

export function createDefaultRigMemory(): RigImprovementMemory {
  return {
    version: 1,
    iterations: 0,
    recurringDefectCounts: {},
    calibration: { ...DEFAULT_RIG_CALIBRATION },
    lastScoreBefore: 100,
    lastScoreAfter: 100,
    history: [],
  };
}

export function getAdaptiveCalibration(memory: RigImprovementMemory): RigCalibrationProfile {
  return { ...memory.calibration };
}

/**
 * Self-improving feedback loop: analyzes recurring defect categories from a validation report
 * and monotonically tightens calibration biases so subsequent generations have fewer raw defects.
 */
export function recordRigValidationAndImprove(
  memory: RigImprovementMemory,
  report: RigValidationReport
): RigImprovementMemory {
  const counts: Record<string, number> = { ...memory.recurringDefectCounts };
  for (const d of report.defects) {
    counts[d.ruleId] = (counts[d.ruleId] ?? 0) + 1;
  }

  const nextCal: RigCalibrationProfile = { ...memory.calibration };
  const deltas: string[] = [];

  if ((counts['r15_foot_penetration'] ?? 0) > 0 && nextCal.rootLiftBias < 0.08) {
    nextCal.rootLiftBias = round4(Math.min(0.08, nextCal.rootLiftBias + 0.01));
    deltas.push(`rootLiftBias+${0.01}`);
  }
  if (
    ((counts['r15_left_arm_clip'] ?? 0) > 0 || (counts['r15_right_arm_clip'] ?? 0) > 0) &&
    nextCal.armClearanceBias > -0.06
  ) {
    nextCal.armClearanceBias = round4(Math.max(-0.06, nextCal.armClearanceBias - 0.015));
    deltas.push(`armClearance-0.015`);
  }
  if (
    ((counts['r15_squash_bounds'] ?? 0) > 0 || (counts['s2d_squash_volume'] ?? 0) > 0) &&
    nextCal.squashDamping < 0.35
  ) {
    nextCal.squashDamping = round4(Math.min(0.35, nextCal.squashDamping + 0.05));
    deltas.push(`squashDamp+0.05`);
  }
  if (
    ((counts['s2d_pop_bounds'] ?? 0) > 0 || (counts['s2d_crown_clip'] ?? 0) > 0) &&
    nextCal.maxPopScale > 1.03
  ) {
    nextCal.maxPopScale = round4(Math.max(1.03, nextCal.maxPopScale - 0.01));
    deltas.push(`maxPop-0.01`);
  }
  if ((counts['cam_distance_bounds'] ?? 0) > 0 && nextCal.cameraMinDistBias < 0.8) {
    nextCal.cameraMinDistBias = round4(Math.min(0.8, nextCal.cameraMinDistBias + 0.15));
    deltas.push(`camMinDist+0.15`);
  }
  if ((counts['cam_ground_clip'] ?? 0) > 0 && nextCal.cameraMinYBias < 0.6) {
    nextCal.cameraMinYBias = round4(Math.min(0.6, nextCal.cameraMinYBias + 0.15));
    deltas.push(`camMinY+0.15`);
  }

  const iteration = memory.iterations + 1;
  const entry: RigImprovementHistoryEntry = {
    iteration,
    timestampIso: new Date().toISOString(),
    rawDefects: report.rawDefects,
    healedCount: report.healedCount,
    scoreBefore: report.scoreBefore,
    scoreAfter: report.scoreAfter,
    calibrationDelta: deltas.length > 0 ? deltas.join(', ') : 'optimal (no drift)',
  };

  return {
    version: 1,
    iterations: iteration,
    recurringDefectCounts: counts,
    calibration: nextCal,
    lastScoreBefore: report.scoreBefore,
    lastScoreAfter: report.scoreAfter,
    history: [...memory.history.slice(-11), entry],
  };
}

export function loadRigMemory(): RigImprovementMemory {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultRigMemory();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultRigMemory();
    const parsed = JSON.parse(raw) as Partial<RigImprovementMemory>;
    if (parsed.version !== 1 || !parsed.calibration) return createDefaultRigMemory();
    return {
      version: 1,
      iterations: Number.isFinite(parsed.iterations) ? Number(parsed.iterations) : 0,
      recurringDefectCounts: parsed.recurringDefectCounts ?? {},
      calibration: { ...DEFAULT_RIG_CALIBRATION, ...parsed.calibration },
      lastScoreBefore: Number.isFinite(parsed.lastScoreBefore) ? Number(parsed.lastScoreBefore) : 100,
      lastScoreAfter: Number.isFinite(parsed.lastScoreAfter) ? Number(parsed.lastScoreAfter) : 100,
      history: Array.isArray(parsed.history) ? parsed.history.slice(-12) : [],
    };
  } catch {
    return createDefaultRigMemory();
  }
}

export function saveRigMemory(memory: RigImprovementMemory): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
