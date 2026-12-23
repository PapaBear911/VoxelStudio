import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CAMERA_CHOREOGRAPHIES,
  ALL_RICK_CLIPS,
  ALL_ROBLOX_CLIPS,
  checkArmTorsoClearance,
  checkCameraPose,
  checkRickClipsPose,
  checkRobloxPose,
  computeRobloxFootSoleY,
  computeRobloxHandSocketWorldPos,
  createDefaultRigMemory,
  getAdaptiveCalibration,
  healCameraPose,
  healRickClipsPose,
  healRobloxPose,
  recordRigValidationAndImprove,
  STICKMAN_2D_METRICS,
  validateRigAcrossTimeline,
} from './rigAutoEngine.ts';
import { computeHandObjectPhysics, computeRobloxPose } from './deterministicKinematics.ts';
import { computeRickClipsPose } from './rickClipsKit.ts';
import { STUDIO_PRESETS } from './presets.ts';

test('exact 2-link leg FK places rest boot sole flush at y = 0', () => {
  const restSole = computeRobloxFootSoleY(0, 1, 0, 0);
  assert.ok(Math.abs(restSole) < 0.0001, `expected rest sole 0, got ${restSole}`);
});

test('Three.js Euler XYZ arm-torso clearance flags inward clip and heals outward', () => {
  const base = computeRobloxPose('idle', 0, 30);
  const clipped = { ...base, leftArmX: 0, leftArmZ: 0.45, rightArmX: 0, rightArmZ: -0.45 };
  assert.equal(checkArmTorsoClearance(clipped, 'left').penetrates, true);
  assert.equal(checkArmTorsoClearance(clipped, 'right').penetrates, true);

  const { pose: healed, heals } = healRobloxPose(clipped);
  assert.ok(heals.length >= 2, 'expected heals for both inward-clipped arms');
  assert.equal(checkArmTorsoClearance(healed, 'left').penetrates, false);
  assert.equal(checkArmTorsoClearance(healed, 'right').penetrates, false);
});

test('Roblox shield_block guards in front of chest with grounded non-negative rootY', () => {
  for (let f = 0; f < 60; f++) {
    const p = computeRobloxPose('shield_block', f, 30);
    assert.ok(p.rootY >= 0, `shield_block rootY must be >= 0 at f=${f}, got ${p.rootY}`);
    const socket = computeRobloxHandSocketWorldPos(p, 'right');
    assert.ok(socket[1] > 0.2, `shield hand socket must clear floor at f=${f}`);
  }
});

test('computeHandObjectPhysics returns real 3D FK world-space groundClearanceY', () => {
  const swingLow = computeHandObjectPhysics('diamond_sword', 'sword_swing', 22, 30, 'epic');
  const swingHigh = computeHandObjectPhysics('diamond_sword', 'sword_swing', 6, 30, 'epic');
  assert.ok(Number.isFinite(swingLow.groundClearanceY) && swingLow.groundClearanceY >= 0.04);
  assert.ok(Number.isFinite(swingHigh.groundClearanceY) && swingHigh.groundClearanceY >= 0.04);
  assert.ok(
    Math.abs(swingHigh.groundClearanceY - swingLow.groundClearanceY) > 0.15,
    `expected real 3D FK swing height delta, got high=${swingHigh.groundClearanceY} low=${swingLow.groundClearanceY}`
  );
});

test('self-healing recovers cleanly from injected NaN poses across 3D, 2D, and Camera', () => {
  const bad3d = { ...computeRobloxPose('idle', 0, 30), rootY: Number.NaN, squashY: Number.POSITIVE_INFINITY };
  assert.ok(checkRobloxPose(bad3d, 'test').length > 0);
  const fixed3d = healRobloxPose(bad3d);
  assert.equal(checkRobloxPose(fixed3d.pose, 'test').filter((d) => d.severity === 'error').length, 0);

  const bad2d = { ...computeRickClipsPose('table_slam', 12, 30, [], 'excited', 0.6, 'none', 1), offsetY: -18, squashX: 1.5, squashY: 1.2 };
  const fixed2d = healRickClipsPose(bad2d);
  assert.ok(fixed2d.pose.offsetY >= 0);
  assert.ok(Math.abs(fixed2d.pose.squashX * fixed2d.pose.squashY - 1) < 0.01);
  assert.equal(checkRickClipsPose(fixed2d.pose, 'test').filter((d) => d.severity === 'error').length, 0);

  const badCam = { position: [Number.NaN, -3, 0.2] as [number, number, number], target: [0, 1.85, 0] as [number, number, number], fov: 120 };
  assert.ok(checkCameraPose(badCam, 'test').length > 0);
  const fixedCam = healCameraPose(badCam);
  assert.equal(checkCameraPose(fixedCam.pose, 'test').length, 0);
});

test('2D billboard flush grounding metrics place sneakers right on contact shadow', () => {
  const heroBottomM = STICKMAN_2D_METRICS.heroCenterY - STICKMAN_2D_METRICS.heroPlaneHeightM / 2;
  const shoeWorldY = heroBottomM + (STICKMAN_2D_METRICS.shoeBottomMarginPx / STICKMAN_2D_METRICS.canvasH) * STICKMAN_2D_METRICS.heroPlaneHeightM;
  assert.ok(Math.abs(shoeWorldY - STICKMAN_2D_METRICS.contactShadowY) < 0.01, `expected shoe flush at ${STICKMAN_2D_METRICS.contactShadowY}, got ${shoeWorldY}`);
});

test('full 12x8x5 rig validation matrix passes with zero remaining errors', () => {
  const preset = STUDIO_PRESETS[0].config;
  const report = validateRigAcrossTimeline(preset, { fullMatrix: true, sampleFrames: 16 });
  assert.equal(report.matrixCoverage.robloxClips, ALL_ROBLOX_CLIPS.length);
  assert.equal(report.matrixCoverage.stickmanClips, ALL_RICK_CLIPS.length);
  assert.equal(report.matrixCoverage.cameras, ALL_CAMERA_CHOREOGRAPHIES.length);
  assert.equal(report.remainingErrors, 0, `expected 0 remaining errors, got ${report.remainingErrors}: ${JSON.stringify(report.defects.slice(0, 5))}`);
  assert.ok(report.grade === 'PASS' || report.grade === 'HEALED');
  assert.ok(report.scoreAfter >= 94, `expected scoreAfter >= 94, got ${report.scoreAfter}`);
});

test('self-improving memory adapts calibration biases from recurring defects', () => {
  const memory0 = createDefaultRigMemory();
  const syntheticReport = {
    ...validateRigAcrossTimeline(STUDIO_PRESETS[0].config, { fullMatrix: false, sampleFrames: 8 }),
    rawDefects: 3,
    healedCount: 3,
    defects: [
      { ruleId: 'r15_foot_penetration', subsystem: 'grounding' as const, severity: 'error' as const, context: 't', metric: -0.06, limit: -0.045, message: 'test' },
      { ruleId: 's2d_crown_clip', subsystem: 'stickman_2d' as const, severity: 'warning' as const, context: 't', metric: 10, limit: 44, message: 'test' },
      { ruleId: 'cam_ground_clip', subsystem: 'camera' as const, severity: 'error' as const, context: 't', metric: 0.4, limit: 0.8, message: 'test' },
    ],
  };

  const memory1 = recordRigValidationAndImprove(memory0, syntheticReport);
  const cal1 = getAdaptiveCalibration(memory1);
  assert.equal(memory1.iterations, 1);
  assert.ok(cal1.rootLiftBias > memory0.calibration.rootLiftBias);
  assert.ok(cal1.maxPopScale < memory0.calibration.maxPopScale);
  assert.ok(cal1.cameraMinYBias > memory0.calibration.cameraMinYBias);
});
