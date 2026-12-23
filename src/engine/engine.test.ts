import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeededRandom,
  deterministicRandom,
  formatTimecode,
  generateRemotionCodeBundle,
  getResolution,
  hashCompositionSeed,
  interpolate,
  spring,
} from './remotionCore';
import {
  VOICE_EMOTION_PRESETS,
  alignTranscriptDeterministic,
  getActiveCaptionWindow,
  getRecommendedDurationFrames,
  synthesizeDeterministicWav,
} from './ttsAndWhisper';
import {
  computeCameraPose,
  computeLightningFlash,
  computeRobloxPose,
  computeSpeechExpression,
} from './deterministicKinematics';
import { STUDIO_PRESETS } from './presets';

test('Mulberry32 seeded PRNG produces identical sequences for identical seeds', () => {
  const rngA = createSeededRandom(42088);
  const rngB = createSeededRandom(42088);
  for (let i = 0; i < 20; i++) {
    assert.equal(rngA(), rngB());
  }
  assert.equal(deterministicRandom('frame-12-seed-99'), deterministicRandom('frame-12-seed-99'));
});

test('interpolate clamps and interpolates piecewise linear ranges', () => {
  assert.equal(interpolate(5, [0, 10], [0, 100]), 50);
  assert.equal(
    interpolate(-10, [0, 10], [0, 100], { extrapolateLeft: 'clamp' }),
    0
  );
  assert.equal(
    interpolate(25, [0, 10], [0, 100], { extrapolateRight: 'clamp' }),
    100
  );
  assert.equal(interpolate(15, [0, 10, 20], [0, 100, 0]), 50);
});

test('spring converges deterministically from 0 to 1', () => {
  assert.equal(spring({ frame: 0, fps: 30 }), 0);
  const mid = spring({ frame: 10, fps: 30 });
  const end = spring({ frame: 90, fps: 30 });
  assert.ok(mid > 0.4, `expected mid spring > 0.4, got ${mid}`);
  assert.ok(Math.abs(end - 1) < 0.01, `expected end spring near 1, got ${end}`);
  assert.equal(spring({ frame: 15, fps: 30 }), spring({ frame: 15, fps: 30 }));
});

test('resolution and timecode utilities format accurately for 9:16 and 16:9', () => {
  assert.deepEqual(getResolution('9:16'), { width: 1080, height: 1920 });
  assert.deepEqual(getResolution('16:9'), { width: 1920, height: 1080 });
  assert.equal(formatTimecode(0, 30), '00:00:00');
  assert.equal(formatTimecode(95, 30), '00:03:05');
});

test('composition seed hash is deterministic and sensitive to rig changes', () => {
  const base = STUDIO_PRESETS[0].config;
  const hash1 = hashCompositionSeed(base);
  const hash2 = hashCompositionSeed({ ...base });
  const hashChanged = hashCompositionSeed({
    ...base,
    weather: { ...base.weather, type: 'rain_storm' },
  });
  assert.equal(hash1, hash2);
  assert.equal(hash1.length, 8);
  assert.notEqual(hash1, hashChanged);
});

test('Faster-Whisper deterministic aligner generates monotonic frame-accurate word timings', () => {
  const script = 'Watch this DIAMOND sword swing! Shipped to TikTok.';
  const wordsA = alignTranscriptDeterministic(script, 30, 1.0, 1234);
  const wordsB = alignTranscriptDeterministic(script, 30, 1.0, 1234);
  assert.deepEqual(wordsA, wordsB);
  assert.equal(wordsA.length, 8);
  for (let i = 0; i < wordsA.length; i++) {
    assert.ok(wordsA[i].endFrame > wordsA[i].startFrame);
    if (i > 0) {
      assert.ok(wordsA[i].startFrame >= wordsA[i - 1].endFrame);
    }
  }
  assert.equal(wordsA[2].emphasis, true); // DIAMOND
  const recFrames = getRecommendedDurationFrames(wordsA, 30);
  assert.ok(recFrames >= wordsA[wordsA.length - 1].endFrame);

  const active = getActiveCaptionWindow(wordsA, wordsA[2].startFrame + 1, 30, 3);
  assert.ok(active !== null);
  assert.equal(active!.chunk[active!.activeIndex].word, 'DIAMOND');
});

test('Chatterbox deterministic WAV synthesizer outputs valid RIFF WAVE PCM buffer', () => {
  const preset = STUDIO_PRESETS[0].config;
  const wav = synthesizeDeterministicWav(
    preset.wordTimings,
    preset.chatterbox,
    preset.weather.type,
    2.0,
    preset.seed
  );
  const view = new DataView(wav);
  const riff = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3)
  );
  const wave = String.fromCharCode(
    view.getUint8(8),
    view.getUint8(9),
    view.getUint8(10),
    view.getUint8(11)
  );
  assert.equal(riff, 'RIFF');
  assert.equal(wave, 'WAVE');
  assert.ok(wav.byteLength > 44100);
});

test('camera, Roblox pose, and lightning kinematics are strictly deterministic', () => {
  const pose1 = computeRobloxPose('sword_swing', 42, 30);
  const pose2 = computeRobloxPose('sword_swing', 42, 30);
  assert.deepEqual(pose1, pose2);

  const cam916 = computeCameraPose('orbit_hero', 60, 180, '9:16');
  const cam169 = computeCameraPose('orbit_hero', 60, 180, '16:9');
  assert.notEqual(cam916.fov, cam169.fov);

  const flashOff = computeLightningFlash(
    { type: 'golden_hour', intensity: 1, windSpeed: 0.2, cloudCoverage: 0.5, lightningEnabled: true },
    10,
    30,
    100
  );
  assert.equal(flashOff, 0);
});

test('Remotion code bundle generator includes StoryTimeline.ts, 9:16, and 16:9 Voxel Drama compositions', () => {
  const bundle = generateRemotionCodeBundle(STUDIO_PRESETS[0].config);
  assert.ok(bundle.storyTimelineTs.includes('VOXEL_DRAMA_STORY'));
  assert.ok(bundle.storyTimelineTs.includes('getSceneAtFrame'));
  assert.ok(bundle.rootTsx.includes('VoxelDramaComposition'));
  assert.ok(bundle.rootTsx.includes('width={1080}'));
  assert.ok(bundle.rootTsx.includes('height={1920}'));
  assert.ok(bundle.rootTsx.includes('width={1920}'));
  assert.ok(bundle.rootTsx.includes('height={1080}'));
  assert.ok(bundle.compositionTsx.includes('useCurrentFrame'));
  assert.ok(bundle.shipScript.includes('Voxel Drama Studio'));
});

test('speech lip-sync expression and voice emotion presets are deterministic and reactive', () => {
  const emotions = ['excited', 'epic', 'happy', 'dramatic', 'shocked', 'calm'] as const;
  for (const emotion of emotions) {
    assert.ok(VOICE_EMOTION_PRESETS[emotion].label.length > 0);
    assert.ok(VOICE_EMOTION_PRESETS[emotion].rimLightColor.startsWith('#'));
  }

  const words = alignTranscriptDeterministic('Watch this DIAMOND sword swing!', 30, 1.0, 42088);
  const silentExpr = computeSpeechExpression(words, 0, 30, 'excited', 0.8);
  assert.equal(silentExpr.isSpeaking, false);
  assert.equal(silentExpr.viseme, 'closed');

  const diamondWord = words[2];
  const midFrame = Math.floor((diamondWord.startFrame + diamondWord.endFrame) / 2);
  const speakA = computeSpeechExpression(words, midFrame, 30, 'excited', 0.85);
  const speakB = computeSpeechExpression(words, midFrame, 30, 'excited', 0.85);
  assert.deepEqual(speakA, speakB);
  assert.equal(speakA.isSpeaking, true);
  assert.equal(speakA.isEmphasis, true);
  assert.ok(speakA.mouthOpen > 0.2);
  assert.notEqual(speakA.viseme, 'closed');
});

test('curated Voxel Drama story suggestions and deterministic scene slices are valid', async () => {
  const { CURATED_DRAMA_SUGGESTIONS, compileStoryToDeterministicCode, computeDeterministicSceneSlices } =
    await import('./storySuggestions');
  const { createInitialProductionState } = await import('../pipeline/orchestrator');

  assert.ok(CURATED_DRAMA_SUGGESTIONS.length >= 5);
  for (const item of CURATED_DRAMA_SUGGESTIONS) {
    assert.ok(item.title.length >= 4);
    assert.ok(item.storyPrompt.length >= 30);
    assert.equal(item.sceneBeats.length, 3);
  }

  const config = STUDIO_PRESETS[0].config;
  const prod = createInitialProductionState(config, 'autonomous', 'stylized');
  const slices = computeDeterministicSceneSlices(config, prod.screenplay.scenes);
  assert.equal(slices.length, prod.screenplay.scenes.length);
  assert.equal(slices[0].startFrame, 0);
  assert.equal(slices[slices.length - 1].endFrame, config.durationInFrames);

  const codeA = compileStoryToDeterministicCode(config, prod.screenplay.scenes, prod.storyBible);
  const codeB = compileStoryToDeterministicCode(config, prod.screenplay.scenes, prod.storyBible);
  assert.equal(codeA, codeB);
  assert.ok(codeA.includes('SC-01'));
  assert.ok(codeA.includes('SC-03'));
});

test('custom environment sanitizer clamps scales, validates hex colors, and distributes 50s Shorts scenes', async () => {
  const { sanitizeCustomEnvironmentSpec, distributeSceneDurations } = await import(
    './customEnvironment'
  );
  const spec = sanitizeCustomEnvironmentSpec(
    {
      name: 'Neon Crystal Cavern',
      baseBiome: 'invalid_biome',
      weather: 'neon_dusk',
      treeScale: 9.5,
      cliffHeightScale: 0.1,
      palette: {
        sky: 'not-a-color',
        water: '#00ffd5',
        groundColors: ['#112233', 'bad', '#445566'],
      },
    },
    'A glowing crystal cavern with neon pools',
    'gemini'
  );

  assert.equal(spec.baseBiome, 'plains_village');
  assert.equal(spec.weather, 'neon_dusk');
  assert.equal(spec.treeScale, 1.6);
  assert.equal(spec.cliffHeightScale, 0.6);
  assert.match(spec.palette.sky, /^#[0-9A-F]{6}$/);
  assert.equal(spec.palette.water, '#00FFD5');
  assert.equal(spec.palette.groundColors.length, 4);

  const durs = distributeSceneDurations(6, 50);
  assert.equal(durs.length, 6);
  assert.equal(
    durs.reduce((a, b) => a + b, 0),
    50
  );
});

test('workflow engine generates valid ASS subtitles, MAD/oscillation metrics, and production manifest bundle', async () => {
  const {
    generateAssSubtitles,
    computePixelMad,
    computeLuminanceOscillation,
    buildProductionManifestBundle,
    DEFAULT_LEARNING_BLOCKS,
  } = await import('../pipeline/workflowEngine');
  const { createInitialProductionState } = await import('../pipeline/orchestrator');
  const { generateIdeaBrief, generateScreenplayFromIdea } = await import(
    '../pipeline/stageGenerators'
  );

  assert.ok(DEFAULT_LEARNING_BLOCKS.length >= 6);

  const words = alignTranscriptDeterministic(
    'Watch the vault open right now! Every crystal lights up at once!',
    30,
    1.0,
    42088
  );
  const ass = generateAssSubtitles(words, '9:16', 'Obsidian Citadel 50s');
  assert.ok(ass.includes('[Script Info]'));
  assert.ok(ass.includes('[Events]'));
  assert.ok(ass.includes('Dialogue: 0,'));

  const frameA = new Uint8ClampedArray([100, 100, 100, 255, 110, 110, 110, 255]);
  const frameB = new Uint8ClampedArray([102, 100, 104, 255, 112, 110, 114, 255]);
  const mad = computePixelMad(frameA, frameB);
  assert.ok(mad >= 0 && mad <= 22.0, `Expected MAD <= 22, got ${mad}`);

  const smoothOsc = computeLuminanceOscillation([120, 122, 124, 125, 126]);
  assert.ok(smoothOsc <= 0.15, `Expected smooth oscillation <= 0.15, got ${smoothOsc}`);

  const idea50 = generateIdeaBrief(
    'Volcanic obsidian fortress twist with glowing emerald portal',
    'dual_shorts_wide',
    '9:16',
    1,
    50
  );
  const screenplay50 = generateScreenplayFromIdea(idea50, 1);
  assert.equal(screenplay50.scenes.length, 6);
  assert.equal(
    screenplay50.scenes.reduce((s, sc) => s + sc.sceneDurationSec, 0),
    50
  );

  const preset50 = STUDIO_PRESETS.find((p) => p.id === 'obsidian-citadel-50s-shorts')!;
  assert.ok(preset50, 'Obsidian Citadel 50s Shorts preset must exist');
  assert.equal(preset50.config.durationInFrames, 1500);
  const prod = createInitialProductionState(preset50.config, 'autonomous', 'stylized');
  const bundle = buildProductionManifestBundle(prod, preset50.config);
  assert.equal(bundle.storyboard.shots.length, prod.screenplay.scenes.length);
  assert.ok(bundle.assetManifest.assets.length > 0);
  assert.ok(bundle.voiceCast.cast.length >= 2);
});

test('enhanced multi-joint poses, hand-to-object physics, and 5-viseme facial attributes are deterministic', async () => {
  const { computeHandObjectPhysics } = await import('./deterministicKinematics');
  const newClips = ['point_callout', 'shield_block', 'shock_recoil', 'inspect_item'] as const;
  for (const clip of newClips) {
    const a = computeRobloxPose(clip, 36, 30);
    const b = computeRobloxPose(clip, 36, 30);
    assert.deepEqual(a, b);
    assert.ok(typeof a.leftForearmX === 'number');
    assert.ok(typeof a.rightKneeX === 'number');
    assert.ok(a.squashY >= 0.85 && a.squashY <= 1.2);
  }

  const swordPhys = computeHandObjectPhysics('diamond_sword', 'sword_swing', 25, 30, 'epic');
  const applePhys = computeHandObjectPhysics('golden_apple', 'inspect_item', 25, 30, 'happy');
  const emptyPhys = computeHandObjectPhysics('none', 'idle', 25, 30, 'calm');
  assert.equal(emptyPhys.hasItem, false);
  assert.ok(swordPhys.itemWeightKg > applePhys.itemWeightKg);
  assert.ok(swordPhys.groundClearanceY >= 0.02);
  assert.ok(applePhys.lookAtWeight > 0.8);

  const words = alignTranscriptDeterministic('Whoa look out NOW!', 30, 1.0, 42088);
  const shocked = computeSpeechExpression(words, words[0].startFrame + 3, 30, 'shocked', 0.8);
  assert.ok(shocked.eyebrowLift > 0.5);
  assert.equal(shocked.sweatDrop, true);
  assert.ok(shocked.gazeX >= -1 && shocked.gazeX <= 1);
});

test('2D Rick Clips v3 clip kit and HyperFrames HTML exporter are deterministic', async () => {
  const { computeRickClipsPose, mapRobloxActionToRickClip, RICK_CLIPS_CLIP_LABELS } = await import(
    './rickClipsKit'
  );
  const { compileHyperframesComposition, HYPERFRAMES_DISTILLATION } = await import(
    './hyperframesExporter'
  );

  assert.equal(Object.keys(RICK_CLIPS_CLIP_LABELS).length, 8);
  assert.equal(mapRobloxActionToRickClip('sword_swing', 'epic'), 'hero_slash');
  assert.equal(mapRobloxActionToRickClip('shock_recoil', 'shocked'), 'shock_freeze');

  const words = alignTranscriptDeterministic('BOOM! Watch this twist!', 30, 1.0, 123);
  const poseA = computeRickClipsPose('table_slam', 18, 30, words, 'dramatic', 0.8, 'oak_shield');
  const poseB = computeRickClipsPose('table_slam', 18, 30, words, 'dramatic', 0.8, 'oak_shield');
  assert.deepEqual(poseA, poseB);
  assert.ok(poseA.popScale >= 0.8 && poseA.popScale <= 1.15);

  const cfg = { ...STUDIO_PRESETS[0].config, templateStyle: 'rick_clips_2d_v3' as const };
  const html = compileHyperframesComposition(cfg, []);
  assert.ok(html.includes('<!doctype html>'));
  assert.ok(html.includes('data-start="0"'));
  assert.ok(html.includes('data-composition-id='));
  assert.ok(html.includes('window.__timelines'));
  assert.ok(html.includes('data-duration='));
  assert.ok(html.includes('hyperframes:template" content="rick_clips_2d_v3"'));
  assert.ok(HYPERFRAMES_DISTILLATION.cliCommands.length >= 4);
});

test('all 4 compiled animation kits compute deterministic cadence, paper boil, and drama intensity', async () => {
  const {
    ANIMATION_KIT_ORDER,
    ANIMATION_KIT_CATALOG,
    is2DStickmanKit,
    computeKitEffectiveFrame,
    computePaperBoilOffset,
    computeDramaIntensityProfile,
  } = await import('./animationKits');

  assert.deepEqual(ANIMATION_KIT_ORDER, [
    'voxel_3d',
    'rick_clips_2d_v3',
    'paper_stickman',
    'modern_stickman',
  ]);
  assert.equal(is2DStickmanKit('voxel_3d'), false);
  assert.equal(is2DStickmanKit('rick_clips_2d_v3'), true);
  assert.equal(is2DStickmanKit('paper_stickman'), true);
  assert.equal(is2DStickmanKit('modern_stickman'), true);

  assert.equal(computeKitEffectiveFrame(17, 'voxel_3d'), 17);
  assert.equal(computeKitEffectiveFrame(17, 'rick_clips_2d_v3'), 16); // stepped by 2
  assert.equal(computeKitEffectiveFrame(17, 'paper_stickman'), 15); // stepped by 3
  assert.equal(computeKitEffectiveFrame(17, 'modern_stickman'), 17);

  const boilA = computePaperBoilOffset(14, 42088, 'paper_stickman');
  const boilB = computePaperBoilOffset(14, 42088, 'paper_stickman');
  assert.deepEqual(boilA, boilB);
  assert.ok(Math.abs(boilA.dx) <= ANIMATION_KIT_CATALOG.paper_stickman.paperBoilPx);
  assert.deepEqual(computePaperBoilOffset(14, 42088, 'modern_stickman'), {
    dx: 0,
    dy: 0,
    rotRad: 0,
  });

  const epicDrama = computeDramaIntensityProfile('epic', 0.9);
  const calmDrama = computeDramaIntensityProfile('calm', 0.2);
  assert.ok(epicDrama.rimMultiplier > calmDrama.rimMultiplier);
  assert.ok(epicDrama.recoilAmplifier > calmDrama.recoilAmplifier);
});

test('9-Specialist Film Crew Roster and Musical Score Blueprint evaluate deterministically', async () => {
  const { evaluateFilmCrewRoster, buildMusicalScoreBlueprint } = await import('./filmCrewAgents');
  const { createInitialProductionState } = await import('../pipeline/orchestrator');

  const config = STUDIO_PRESETS[0].config;
  const prod = createInitialProductionState(config, 'autonomous', 'stylized');
  const audit = evaluateFilmCrewRoster(prod, config);

  assert.equal(audit.agents.length, 9);
  assert.ok(audit.overallScore >= 80 && audit.overallScore <= 100);
  assert.equal(audit.readyForMasterRender, true);

  const score = buildMusicalScoreBlueprint(prod, config);
  assert.equal(score.primaryEngine, 'local_procedural_synth');
  assert.equal(score.lufsTarget, -16);
  assert.equal(score.duckingDepthDb, -10);
  assert.equal(score.cues.length, prod.screenplay.scenes.length);
});

test('Local Procedural Score WAV synthesizer and SRT caption generator produce valid deterministic outputs', async () => {
  const { synthesizeLocalProceduralScoreWav, generateSrtCaptions } = await import(
    '../server/audioScoreService'
  );
  const { buildMusicalScoreBlueprint } = await import('./filmCrewAgents');
  const { createInitialProductionState } = await import('../pipeline/orchestrator');

  const config = STUDIO_PRESETS[0].config;
  const prod = createInitialProductionState(config, 'autonomous', 'stylized');
  const bp = buildMusicalScoreBlueprint(prod, config);

  const wavA = synthesizeLocalProceduralScoreWav({ blueprint: bp, durationSec: 3, seed: 42088 });
  const wavB = synthesizeLocalProceduralScoreWav({ blueprint: bp, durationSec: 3, seed: 42088 });
  assert.equal(wavA.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wavA.toString('ascii', 8, 12), 'WAVE');
  assert.equal(Buffer.compare(wavA, wavB), 0);
  assert.ok(wavA.length > 44100 * 2);

  const srt = generateSrtCaptions(config.wordTimings);
  assert.ok(srt.includes(' --> '));
  assert.ok(srt.startsWith('1\n00:'));
});

test('Blender Python static safety validator accepts safe bpy code and rejects dangerous calls', async () => {
  const { validateBlenderPythonScript, MODELING_LAB_PRESETS } = await import(
    '../server/modelingService'
  );

  for (const preset of MODELING_LAB_PRESETS) {
    const check = validateBlenderPythonScript(preset.blenderPython);
    assert.equal(check.ok, true, `Preset ${preset.id} should pass validation: ${check.error}`);
  }

  const badSubprocess = validateBlenderPythonScript('import bpy\nimport subprocess\nsubprocess.run(["id"])');
  assert.equal(badSubprocess.ok, false);

  const badSocket = validateBlenderPythonScript('import bpy\nimport socket\nsocket.create_connection(("1.1.1.1", 80))');
  assert.equal(badSocket.ok, false);
});

test('2D stickman rig avoids double frame-stepping for smooth modern_stickman and 3-frame paper_stickman', async () => {
  const { computeRickClipsPose } = await import('./rickClipsKit');
  const { computeKitEffectiveFrame } = await import('./animationKits');
  const words = alignTranscriptDeterministic('Watch the lightning strike fast!', 30, 1.0, 42088);

  // Modern Stickman (stepCadenceFrames = 1): consecutive frames produce distinct smooth poses
  const modFrame10 = computeKitEffectiveFrame(10, 'modern_stickman');
  const modFrame11 = computeKitEffectiveFrame(11, 'modern_stickman');
  assert.equal(modFrame10, 10);
  assert.equal(modFrame11, 11);
  const modPose10 = computeRickClipsPose('walk_talk', modFrame10, 30, words, 'excited', 0.8, 'none', 1);
  const modPose11 = computeRickClipsPose('walk_talk', modFrame11, 30, words, 'excited', 0.8, 'none', 1);
  assert.notEqual(
    modPose10.leftHipRad,
    modPose11.leftHipRad,
    'modern_stickman should animate smoothly on every frame without double-stepping'
  );

  // Paper Stickman (stepCadenceFrames = 3): frames 0,1,2 identical; frames 3,4,5 identical; 0 !== 3
  const paperFrames = [0, 1, 2, 3, 4, 5].map((f) => computeKitEffectiveFrame(f, 'paper_stickman'));
  assert.deepEqual(paperFrames, [0, 0, 0, 3, 3, 3]);
  const paperPose0 = computeRickClipsPose('walk_talk', paperFrames[0], 30, words, 'calm', 0.5, 'none', 1);
  const paperPose2 = computeRickClipsPose('walk_talk', paperFrames[2], 30, words, 'calm', 0.5, 'none', 1);
  const paperPose3 = computeRickClipsPose('walk_talk', paperFrames[3], 30, words, 'calm', 0.5, 'none', 1);
  const paperPose5 = computeRickClipsPose('walk_talk', paperFrames[5], 30, words, 'calm', 0.5, 'none', 1);
  assert.equal(paperPose0.leftHipRad, paperPose2.leftHipRad);
  assert.equal(paperPose3.leftHipRad, paperPose5.leftHipRad);
  assert.notEqual(paperPose0.leftHipRad, paperPose3.leftHipRad);
});

test('shared rig colorUtils clampByte, hexToRgb, shadeHex, and hashKey are deterministic', async () => {
  const { clampByte, hexToRgb, shadeHex, hashKey } = await import('../rigs/shared/colorUtils');

  assert.equal(clampByte(-12), 0);
  assert.equal(clampByte(300), 255);
  assert.equal(clampByte(127.6), 128);

  assert.deepEqual(hexToRgb('#FF8000'), [255, 128, 0]);
  assert.deepEqual(hexToRgb('#0f8'), [0, 255, 136]);
  assert.deepEqual(hexToRgb('invalid'), [128, 128, 128]);

  assert.equal(shadeHex('#804020', 0), 'rgb(128, 64, 32)');
  assert.equal(shadeHex('#804020', -0.5), 'rgb(64, 32, 16)');
  assert.equal(shadeHex('#000000', 1), 'rgb(255, 255, 255)');

  assert.equal(hashKey('roblox-shirt-v3-#3B82F6'), hashKey('roblox-shirt-v3-#3B82F6'));
  assert.notEqual(hashKey('roblox-shirt-v3-#3B82F6'), hashKey('roblox-shirt-v3-#EF4444'));
});


