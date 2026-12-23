import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_MOTION_LIBRARY_24,
  AI_MOTION_LIBRARY_CATEGORIES,
  BANG_MOTION_ANTI_SLIDE_RULES,
  DISTILLED_SKILLS_REGISTRY,
  FACELESS_SHORTS_TRACKS,
  STICKMAN_DIRECTOR_B_STYLES,
  VOX_EXPLAINER_PIPELINE_STAGES,
  buildBangMotionStyleBrief,
  buildFacelessBeatsJson,
  buildFacelessSfxPlanJson,
  buildVoxExplainerPlan,
  evaluateStickmanDualFormatGate,
  filterMotionLibrary,
} from './distilledSkills.ts';
import { compileHyperframesComposition, HYPERFRAMES_DISTILLATION } from './hyperframesExporter.ts';
import { STUDIO_PRESETS } from './presets.ts';
import { createInitialProductionState } from '../pipeline/orchestrator.ts';

const baseConfig = STUDIO_PRESETS[0].config;
const baseState = createInitialProductionState(baseConfig, 'autonomous', 'stylized');

test('DISTILLED_SKILLS_REGISTRY registers HyperFrames + all 5 GitHub skills', () => {
  assert.equal(DISTILLED_SKILLS_REGISTRY.length, 6);
  const hf = DISTILLED_SKILLS_REGISTRY.find((x) => x.id === 'hyperframes');
  assert.ok(hf);
  assert.equal(hf.installKind, 'npm_installed');
  for (const id of [
    'bang-motion',
    'vox-explainer-skill',
    'claude-faceless-shorts-creator',
    'ai-motion-library',
    'stickman-video-director',
  ] as const) {
    assert.ok(DISTILLED_SKILLS_REGISTRY.some((entry) => entry.id === id));
  }
});

test('AI Motion Library exposes 24 effects (6 per category) and filters accurately', () => {
  assert.equal(AI_MOTION_LIBRARY_24.length, 24);
  for (const cat of AI_MOTION_LIBRARY_CATEGORIES) {
    const count = AI_MOTION_LIBRARY_24.filter((fx) => fx.category === cat).length;
    assert.equal(count, 6, `Expected 6 effects in ${cat}`);
  }
  const mapHits = filterMotionLibrary('map path', 'Vox & Diagrams');
  assert.equal(mapHits.length, 1);
  assert.equal(mapHits[0].slug, 'cinematic-map-path-draw');
  const allTypography = filterMotionLibrary('', 'Kinetic Typography');
  assert.equal(allTypography.length, 6);
  assert.equal(filterMotionLibrary('nonexistent-xyz-token').length, 0);
});

test('Bang Motion Style Brief enforces anti-slide rules and timestamped easing', () => {
  assert.ok(BANG_MOTION_ANTI_SLIDE_RULES.length >= 5);
  const brief = buildBangMotionStyleBrief(baseConfig, baseState.screenplay.scenes, baseState.storyBible);
  assert.ok(brief.minCaptionPx >= 30);
  assert.ok(brief.sceneRundown.length >= 1);
  assert.equal(brief.sceneRundown[0].startSec, 0);
  assert.equal(brief.sceneRundown[0].easing, 'back.out(1.4)');
  assert.equal(brief.antiSlideChecklist.length, 5);
  assert.ok(brief.antiSlideChecklist.every((item) => item.passed));
});

test('Vox Explainer plan uses local-first engines with zero required paid API keys', () => {
  assert.equal(VOX_EXPLAINER_PIPELINE_STAGES.length, 6);
  assert.ok(VOX_EXPLAINER_PIPELINE_STAGES.every((s) => s.paidApiRequired === false));
  const plan = buildVoxExplainerPlan(baseConfig, baseState.screenplay.scenes, baseState.storyBible);
  assert.equal(plan.requiresPaidApiKey, false);
  assert.equal(plan.stages.length, 6);
});

test('Faceless Shorts generates deterministic beats.json and sfx-plan.json across all 3 tracks', () => {
  assert.equal(FACELESS_SHORTS_TRACKS.length, 3);
  for (const track of FACELESS_SHORTS_TRACKS) {
    const beats = buildFacelessBeatsJson(baseConfig, baseState.screenplay.scenes, track.id);
    const sfx = buildFacelessSfxPlanJson(baseConfig, baseState.screenplay.scenes, track.id);
    assert.equal(beats.schema, 'faceless.beats.v1');
    assert.equal(beats.track, track.id);
    assert.equal(beats.beats[0].role, 'hook');
    assert.equal(beats.beats[beats.beats.length - 1].role, 'payoff');
    assert.equal(sfx.schema, 'faceless.sfx-plan.v1');
    assert.equal(sfx.lufsTarget, -16);
    assert.ok(sfx.cues.some((c) => c.category === 'ambient_bed'));
    assert.ok(sfx.cues.some((c) => c.category === 'impact'));
  }
});

test('Stickman Video Director B-series styles and dual-format caption gate work', () => {
  const ids = STICKMAN_DIRECTOR_B_STYLES.map((s) => s.id);
  assert.deepEqual(ids, ['B1', 'B2', 'B3', 'B4', 'B5', 'B9']);
  const b9 = STICKMAN_DIRECTOR_B_STYLES.find((s) => s.id === 'B9');
  assert.ok(b9 && b9.zeroApiLocal);

  assert.equal(evaluateStickmanDualFormatGate('B1', '9:16', 1).passed, true);
  assert.equal(evaluateStickmanDualFormatGate('B1', '9:16', 3).passed, false);
  assert.equal(evaluateStickmanDualFormatGate('B5', '9:16', 3).passed, true);
});

test('HyperFrames exporter embeds Bang Motion anti-slide metadata and escapes HTML', () => {
  assert.equal(HYPERFRAMES_DISTILLATION.packageVersion, '0.10.63');
  const html = compileHyperframesComposition(
    { ...baseConfig, title: 'Test <script>alert(1)</script>' },
    baseState.screenplay.scenes,
    baseState.storyBible
  );
  assert.ok(html.includes('name="bang-motion:anti-slide"'));
  assert.ok(html.includes('data-persistent-world="true"'));
  assert.ok(html.includes('data-easing="back.out(1.4)"'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});
