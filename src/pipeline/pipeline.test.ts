import test from 'node:test';
import assert from 'node:assert/strict';
import { STUDIO_PRESETS } from '../engine/presets';
import {
  approveIdeaAndGenerate,
  approveStageGate,
  createCheckpoint,
  createInitialProductionState,
  injectFaultForQA,
  reEvaluateProduction,
  regenerateAssetsFromStoryBible,
  rollbackToCheckpoint,
  runAutoFixCycle,
  runAutonomousPipeline,
  submitIdea,
  submitManualScreenplay,
  switchExecutionMode,
  switchRealismMode,
} from './orchestrator';
import { PIPELINE_STAGE_ORDER } from './validators';

test('1. Autonomous end-to-end pipeline passes all 16 mandatory gates and reaches RELEASE_APPROVED', () => {
  const baseConfig = STUDIO_PRESETS[0].config;
  const init = createInitialProductionState(baseConfig, 'autonomous', 'stylized');
  const { state, nextConfig } = runAutonomousPipeline(
    init,
    baseConfig,
    'Roblox hero raids a glowing crystal dragon vault in a snow village during a blizzard'
  );

  assert.equal(PIPELINE_STAGE_ORDER.length, 16);
  assert.equal(state.releaseStatus, 'RELEASE_APPROVED');
  assert.ok(state.qualityScore.totalScore >= 90, `Expected >=90, got ${state.qualityScore.totalScore}`);
  assert.equal(state.releaseReport.traceabilityCoveragePct, 100);
  assert.equal(state.collisionViolations.length, 0);
  assert.equal(state.engineSummary.collisionEngine.status, 'PASS');
  assert.equal(state.engineSummary.contactEngine.status, 'PASS');
  assert.equal(state.engineSummary.attachmentEngine.status, 'PASS');
  assert.equal(state.engineSummary.interactionEngine.status, 'PASS');
  assert.equal(nextConfig.biome, 'snowy_peaks');
  assert.equal(nextConfig.weather.type, 'snow_blizzard');
});

test('2. Manual and Assisted modes enforce HOLD gates until explicit user approval without rebuilding', () => {
  const baseConfig = STUDIO_PRESETS[0].config;
  const init = createInitialProductionState(baseConfig, 'manual', 'stylized');

  assert.equal(init.gates.idea.state, 'HOLD');
  assert.equal(init.releaseStatus, 'RELEASE_PENDING_APPROVAL');

  const s1 = approveStageGate(init, 'idea', baseConfig);
  assert.equal(s1.gates.idea.state, 'PASS');
  assert.equal(s1.gates.screenplay.state, 'HOLD');

  const s2 = approveStageGate(s1, 'screenplay', baseConfig);
  const s3 = approveStageGate(s2, 'story_bible', baseConfig);
  assert.equal(s3.storyBible.locked, true);
  assert.equal(s3.releaseStatus, 'RELEASE_APPROVED');

  // Switch seamlessly to assisted without losing version/story bible
  const assisted = switchExecutionMode(s3, 'assisted', baseConfig);
  assert.equal(assisted.mode, 'assisted');
  assert.equal(assisted.storyBible.locked, true);
  assert.equal(assisted.releaseStatus, 'RELEASE_APPROVED');
});

test('3. Manual screenplay input runs reviewer agent and populates all 22 mandatory scene fields', () => {
  const baseConfig = STUDIO_PRESETS[0].config;
  const init = createInitialProductionState(baseConfig, 'autonomous', 'stylized');
  const { state } = submitManualScreenplay(
    init,
    'Hero sprints across the oak courtyard.\nThe dragon monolith lights up in golden sparks.\nHero unlocks the vault and claims the diamond blade!',
    baseConfig
  );

  assert.equal(state.screenplay.source, 'manual');
  assert.equal(state.screenplay.scenes.length, 3);
  for (const sc of state.screenplay.scenes) {
    assert.ok(sc.dialogue.length >= 10);
    assert.ok(sc.environmentalInteractions.length >= 10);
    assert.ok(sc.requiredVisualAssets.length > 0);
  }
  assert.equal(state.gates.screenplay.state, 'PASS');
});

test('4. Universal No-Passthrough & CCD blocks 2D-3D solid collision, honors ghost:true, and Auto-Fix NEVER cheats with ghost:true', () => {
  const baseConfig = STUDIO_PRESETS[0].config;
  const init = createInitialProductionState(baseConfig, 'autonomous', 'stylized');

  // Inject solid-body 2D-3D collision with ghost: false
  const injected = injectFaultForQA(init, 'collision_2d_3d', baseConfig);
  assert.ok(injected.state.collisionViolations.length > 0);
  assert.equal(injected.state.gates.no_passthrough.state, 'FAIL');
  assert.equal(injected.state.gates.interaction_integrity.state, 'FAIL');
  assert.equal(injected.state.releaseStatus, 'RELEASE_REJECTED');
  assert.equal(injected.state.qualityScore.overriddenByCriticalFailure, true);

  // Explicit ghost: true exempts the 2D character cleanly
  const ghostConfig = {
    ...injected.nextConfig,
    worldAssets: {
      ...injected.nextConfig.worldAssets,
      companion2D: {
        ...injected.nextConfig.worldAssets.companion2D!,
        ghost: true,
      },
    },
  };
  const ghostEvaluated = reEvaluateProduction(injected.state, ghostConfig);
  assert.equal(ghostEvaluated.collisionViolations.length, 0);
  assert.equal(ghostEvaluated.gates.no_passthrough.state, 'PASS');

  // Auto-Fix on the solid (ghost:false) collision MUST separate spatially and NEVER set ghost: true!
  const fixed = runAutoFixCycle(injected.state, injected.nextConfig);
  assert.equal(fixed.nextConfig.worldAssets.companion2D?.ghost, false);
  assert.equal(fixed.state.collisionViolations.length, 0);
  assert.equal(fixed.state.gates.no_passthrough.state, 'PASS');
  assert.equal(fixed.state.releaseStatus, 'RELEASE_APPROVED');
  assert.ok(fixed.state.autoFixHistory.length > 0);
  assert.equal(fixed.state.autoFixHistory[0].regressionPassed, true);
});

test('5. §20 Texture & Material Validation rejects fallback pink materials and Auto-Fix restores semantic PBR glass/wood', () => {
  const baseConfig = STUDIO_PRESETS[0].config;
  const init = createInitialProductionState(baseConfig, 'autonomous', 'stylized');

  const injected = injectFaultForQA(init, 'fallback_material', baseConfig);
  assert.equal(injected.state.gates.texture_mapping.state, 'FAIL');
  assert.equal(injected.state.gates.material_validation.state, 'FAIL');
  assert.equal(injected.state.gates.interaction_integrity.state, 'FAIL');
  assert.equal(injected.state.releaseStatus, 'RELEASE_REJECTED');

  const fixed = runAutoFixCycle(injected.state, injected.nextConfig);
  assert.equal(fixed.state.gates.texture_mapping.state, 'PASS');
  assert.equal(fixed.state.gates.material_validation.state, 'PASS');
  assert.equal(fixed.state.releaseStatus, 'RELEASE_APPROVED');
});

test('6. §21 Scientific Accuracy catches unexplained floating props & adapts gravity across Realism Modes', () => {
  const baseConfig = STUDIO_PRESETS[0].config;
  const init = createInitialProductionState(baseConfig, 'autonomous', 'realistic');
  assert.equal(init.storyBible.world.gravityMps2, 9.81);

  const fantasy = switchRealismMode(init, 'fantasy', baseConfig);
  assert.equal(fantasy.storyBible.world.gravityMps2, 7.5);

  const floating = injectFaultForQA(init, 'floating_prop', baseConfig);
  assert.equal(floating.state.gates.scientific_accuracy.state, 'FAIL');
  assert.equal(floating.state.releaseStatus, 'RELEASE_REJECTED');

  const fixed = runAutoFixCycle(floating.state, floating.nextConfig);
  assert.equal(fixed.state.gates.scientific_accuracy.state, 'PASS');
  assert.equal(fixed.state.releaseStatus, 'RELEASE_APPROVED');
});

test('7. §22 & §24 Object-Character 10-State Interaction Engine catches detached hand weapon and repairs cleanly', () => {
  const baseConfig = STUDIO_PRESETS[0].config;
  const init = createInitialProductionState(baseConfig, 'autonomous', 'stylized');

  const broken = injectFaultForQA(init, 'broken_interaction', baseConfig);
  const wieldInt = broken.state.interactions.find((i) => i.interactionId === 'INT-HERO-WIELD');
  assert.equal(wieldInt?.currentState, 'FAILED');
  assert.equal(broken.state.gates.object_interaction.state, 'FAIL');
  assert.equal(broken.state.gates.interaction_integrity.state, 'FAIL');
  assert.equal(broken.state.releaseStatus, 'RELEASE_REJECTED');

  const fixed = runAutoFixCycle(broken.state, broken.nextConfig);
  const repairedWield = fixed.state.interactions.find((i) => i.interactionId === 'INT-HERO-WIELD');
  assert.equal(repairedWield?.currentState, 'INTERACTING');
  assert.equal(fixed.state.gates.object_interaction.state, 'PASS');
  assert.equal(fixed.state.gates.interaction_integrity.state, 'PASS');
  assert.equal(fixed.state.releaseStatus, 'RELEASE_APPROVED');
});

test('8. Missing mandatory Story Bible assets block release even if other categories score high, and Checkpoint Rollback restores clean state', () => {
  const baseConfig = STUDIO_PRESETS[0].config;
  const init = createInitialProductionState(baseConfig, 'autonomous', 'stylized');
  const saved = createCheckpoint(init, baseConfig, 'Clean Baseline');

  const missing = injectFaultForQA(saved, 'missing_assets', baseConfig);
  assert.equal(missing.state.gates.assets.state, 'FAIL');
  assert.equal(missing.state.gates.world_liveliness.state, 'FAIL');
  assert.equal(missing.state.releaseStatus, 'RELEASE_REJECTED');
  assert.ok(missing.state.releaseReport.traceabilityCoveragePct < 100);

  // Rollback restores clean baseline
  const rolledBack = rollbackToCheckpoint(
    missing.state,
    saved.checkpoints[0].checkpointId,
    missing.nextConfig
  );
  assert.equal(rolledBack.state.releaseStatus, 'RELEASE_APPROVED');
  assert.equal(rolledBack.state.releaseReport.traceabilityCoveragePct, 100);
  assert.notEqual(rolledBack.nextConfig.worldAssets.houseStyle, 'none');

  // Verify submitIdea regenerates downstream & keeps traceability 100%
  const newIdea = submitIdea(
    rolledBack.state,
    'Desert pyramid raid with treasure chest and carved totem',
    'dual_shorts_wide',
    '16:9',
    rolledBack.nextConfig
  );
  assert.equal(newIdea.nextConfig.aspectRatio, '16:9');
  assert.equal(newIdea.nextConfig.biome, 'sunset_mesa');
  assert.equal(newIdea.state.releaseStatus, 'RELEASE_APPROVED');
});

test('9. Idea approval triggers Story Bible & Screenplay and auto-generates required Assets, Characters, and Events', () => {
  const baseConfig = STUDIO_PRESETS[0].config;
  const init = createInitialProductionState(baseConfig, 'assisted', 'stylized');

  // Step 1: Submit idea in Assisted mode -> staged awaiting approval
  const staged = submitIdea(
    init,
    'Snowy alpine blizzard rescue with glowing ancient totem and wolf companion',
    'dual_shorts_wide',
    '9:16',
    baseConfig,
    { targetDurationSec: 50 }
  );
  assert.equal(staged.state.idea.approvedByUser, false);
  assert.equal(staged.state.gates.idea.state, 'HOLD');
  assert.equal(staged.nextConfig.biome, baseConfig.biome); // not spawned before idea approval

  // Step 2: Approve Idea -> generates Story Bible, 6-scene 50s Screenplay, Assets, Characters & Events
  const approved = approveIdeaAndGenerate(staged.state, staged.nextConfig, {
    targetDurationSec: 50,
  });
  assert.equal(approved.state.idea.approvedByUser, true);
  assert.equal(approved.state.gates.idea.state, 'PASS');
  assert.equal(approved.nextConfig.biome, 'snowy_peaks');
  assert.equal(approved.nextConfig.weather.type, 'snow_blizzard');
  assert.equal(approved.state.screenplay.scenes.length, 6);
  assert.equal(approved.state.events.length, 6);
  assert.equal(approved.state.events[0].status, 'generated');
  assert.ok(approved.state.storyBible.characters.length >= 2);
  assert.ok(approved.state.assets.length >= 6);
  assert.equal(approved.state.releaseReport.traceabilityCoveragePct, 100);
  assert.ok(approved.state.assets.every((a) => a.status === 'approved'));

  // Step 3: Approve Screenplay + Lock Story Bible -> assets gate PASS & RELEASE_APPROVED
  const sScreenplay = approveStageGate(approved.state, 'screenplay', approved.nextConfig);
  const sLocked = approveStageGate(sScreenplay, 'story_bible', approved.nextConfig);
  assert.equal(sLocked.gates.assets.state, 'PASS');
  assert.equal(sLocked.releaseStatus, 'RELEASE_APPROVED');

  // Step 4: Re-sync assets from Story Bible preserves clean 3D state
  const resynced = regenerateAssetsFromStoryBible(sLocked, approved.nextConfig);
  assert.equal(resynced.state.gates.assets.state, 'PASS');
  assert.equal(resynced.state.events.length, 6);
});
