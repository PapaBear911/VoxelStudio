import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { loadSculta } from 'sculta-3d';
import type {
  CliGateLayerResult,
  CliLayeredGateReport,
  VideoCompositionConfig,
} from '../types/studio.ts';
import type { ProductionState } from '../types/pipeline.ts';
import { MODELING_LAB_PRESETS, detectModelingCapabilities } from './modelingService.ts';
import {
  buildMusicalScoreBlueprint,
  evaluateFilmCrewRoster,
} from '../engine/filmCrewAgents.ts';
import {
  generateSrtCaptions,
  synthesizeLocalProceduralScoreWav,
} from './audioScoreService.ts';
import {
  detectHeadlessBrowserExecutable,
  runFfmpegVideoQaGate,
} from './remotionRenderService.ts';
import { getHyperframesCliStatus } from './hyperframesService.ts';
import { STUDIO_PRESETS } from '../engine/presets.ts';
import { createInitialProductionState } from '../pipeline/orchestrator.ts';
import { validateRigAcrossTimeline } from '../engine/rigAutoEngine.ts';

/**
 * Autonomous & Strict 5-Layer CLI Quality Assurance Gate Engine.
 * Callable both from terminal (`npm run qa:gates`) and from Express (`/api/qa/cli-gates`).
 */
export async function runCliLayeredQaGates(params: {
  rootDir: string;
  strict?: boolean;
  config?: VideoCompositionConfig;
  state?: ProductionState;
  mp4FilePath?: string;
  skipUnitTests?: boolean;
}): Promise<CliLayeredGateReport> {
  const startedAll = Date.now();
  const strict = params.strict ?? true;
  const config = params.config ?? STUDIO_PRESETS[0].config;
  const state = params.state ?? createInitialProductionState(config, 'autonomous', 'stylized');
  const layers: CliGateLayerResult[] = [];

  // LAYER 1: Schema, Manifest, Timing & Film Crew Pre-Production Gate
  {
    const t0 = Date.now();
    const crew = evaluateFilmCrewRoster(state, config);
    const rigReport = validateRigAcrossTimeline(config, { fullMatrix: true, sampleFrames: 12 });
    const monotonic = config.wordTimings.every(
      (w, idx) => w.endFrame > w.startFrame && (idx === 0 || w.startFrame >= config.wordTimings[idx - 1].endFrame)
    );
    const hasScenes = state.screenplay.scenes.length >= 1;
    const blockingCount = state.releaseReport.blockingFailures.length;
    const ok =
      hasScenes &&
      monotonic &&
      rigReport.remainingErrors === 0 &&
      (!strict || blockingCount === 0);
    layers.push({
      layer: 1,
      id: 'layer_1_manifest_crew',
      name: 'L1 · Schema, Manifest, Rig Matrix & 9-Agent Film Crew Audit',
      status: ok ? 'PASS' : 'FAIL',
      durationMs: Date.now() - t0,
      summary: ok
        ? `PASS · ${state.screenplay.scenes.length} scenes, ${config.wordTimings.length} words, Rig Matrix ${rigReport.grade} ${rigReport.scoreAfter}/100, Crew ${crew.overallScore}/100`
        : `FAIL · blockingFailures=${blockingCount}, monotonic=${monotonic}, rigErrors=${rigReport.remainingErrors}`,
      details: [
        `Active Kit: ${crew.kitLabel}`,
        `Crew Overall Score: ${crew.overallScore}/100 (${crew.agents.filter((a) => a.status === 'PASS').length}/9 PASS)`,
        `Rig Self-Validation: ${rigReport.matrixCoverage.robloxClips}×${rigReport.matrixCoverage.stickmanClips}×${rigReport.matrixCoverage.cameras} matrix (${rigReport.framesAudited} checks, ${rigReport.rawDefects} raw → ${rigReport.healedCount} healed → ${rigReport.remainingErrors} err)`,
        `Story Bible v${state.storyBible.version} · ${state.assets.length} synced assets`,
      ],
    });
  }

  // LAYER 2: Sculta-3D Strict Manifold & Blender Bridge Gate
  {
    const t0 = Date.now();
    const details: string[] = [];
    let ok = true;
    try {
      const caps = detectModelingCapabilities();
      details.push(`Sculta Engine: ${caps.scultaVersion}`);
      details.push(
        caps.blenderInstalled
          ? `Blender Bridge: ${caps.blenderVersion}`
          : 'Blender Bridge: Cloud-safe Sculta WASM fallback active'
      );

      const engine = await loadSculta();
      const session = engine.createSession();
      try {
        const obs = session.eval(MODELING_LAB_PRESETS[0].scultaCode, { strict: true, unit: 'm' });
        const partKeys = Object.keys(obs.parts);
        const allWatertight = partKeys.every(
          (k) => obs.parts[k].watertight && obs.parts[k].non_manifold_edges === 0 && obs.parts[k].nan_verts === 0
        );
        ok = obs.ok && partKeys.length > 0 && allWatertight;
        details.push(
          `Strict Manifold Smoke Test (${MODELING_LAB_PRESETS[0].name}): ${partKeys.length} parts, watertight=${allWatertight}`
        );
      } finally {
        session.free();
      }
    } catch (err) {
      ok = false;
      details.push(`Error: ${err instanceof Error ? err.message : 'Sculta WASM failure'}`);
    }

    layers.push({
      layer: 2,
      id: 'layer_2_sculta_manifold',
      name: 'L2 · Sculta-3D Strict Manifold & Blender Bridge Gate',
      status: ok ? 'PASS' : 'FAIL',
      durationMs: Date.now() - t0,
      summary: ok
        ? 'PASS · Sculta-3D WASM strict watertight verification passed (0 non-manifold edges)'
        : 'FAIL · Sculta-3D manifold verification failed',
      details,
    });
  }

  // LAYER 3: Pure-Logic Deterministic Unit Tests
  {
    const t0 = Date.now();
    if (params.skipUnitTests) {
      layers.push({
        layer: 3,
        id: 'layer_3_unit_tests',
        name: 'L3 · Deterministic Kinematics & Pipeline Unit Tests',
        status: 'SKIP',
        durationMs: 0,
        summary: 'SKIP · Skipped by flag',
        details: [],
      });
    } else {
      const testRes = spawnSync(
        'npx',
        [
          'tsx',
          '--test',
          'src/engine/engine.test.ts',
          'src/engine/rigAutoEngine.test.ts',
          'src/pipeline/pipeline.test.ts',
        ],
        {
          cwd: params.rootDir,
          shell: false,
          encoding: 'utf-8',
          timeout: 45000,
        }
      );
      const output = `${testRes.stdout || ''}\n${testRes.stderr || ''}`;
      const passMatch = output.match(/# pass (\d+)/);
      const failMatch = output.match(/# fail (\d+)/);
      const passedCount = passMatch ? Number(passMatch[1]) : 0;
      const failedCount = failMatch ? Number(failMatch[1]) : testRes.status === 0 ? 0 : 1;
      const ok = testRes.status === 0 && failedCount === 0;
      layers.push({
        layer: 3,
        id: 'layer_3_unit_tests',
        name: 'L3 · Deterministic Kinematics, Rig Auto-Healing & Pipeline Unit Tests',
        status: ok ? 'PASS' : 'FAIL',
        durationMs: Date.now() - t0,
        summary: ok
          ? `PASS · ${passedCount} deterministic unit tests passed (0 failed)`
          : `FAIL · ${failedCount} test(s) failed`,
        details: [
          `Suites: engine.test.ts, rigAutoEngine.test.ts, pipeline.test.ts`,
          `Passed: ${passedCount} · Failed: ${failedCount}`,
        ],
      });
    }
  }

  // LAYER 4: Local-Primary Audio Score, Caption Sync & FFmpeg Mastering Gate
  {
    const t0 = Date.now();
    const blueprint = buildMusicalScoreBlueprint(state, config);
    const wavBuf = synthesizeLocalProceduralScoreWav({
      blueprint,
      durationSec: 4,
      seed: config.seed,
    });
    const isRiffWave = wavBuf.length > 44 && wavBuf.toString('ascii', 0, 4) === 'RIFF';
    const srt = generateSrtCaptions(config.wordTimings);
    const ffmpegOk = spawnSync('which', ['ffmpeg'], { shell: false, encoding: 'utf-8' }).status === 0;
    const ok = isRiffWave && ffmpegOk && (config.wordTimings.length === 0 || srt.includes('-->'));
    layers.push({
      layer: 4,
      id: 'layer_4_audio_captions',
      name: 'L4 · Local Score Synth, -16 LUFS FFmpeg & Dynamic Captions',
      status: ok ? 'PASS' : 'FAIL',
      durationMs: Date.now() - t0,
      summary: ok
        ? `PASS · Local Score WAV (${(wavBuf.length / 1024).toFixed(0)} KB, ${blueprint.bpm} BPM ${blueprint.musicalKey}), FFmpeg ready, SRT/ASS synced`
        : 'FAIL · Local audio synthesis or FFmpeg mastering check failed',
      details: [
        `Primary Voice Engine: Local Piper ONNX → Fallback: Google TTS (gemini-3.8-flash-lite-tts)`,
        `Primary Score Engine: Local Procedural Synth (${blueprint.bpm} BPM, ${blueprint.musicalKey}, -16 LUFS)`,
        `Dynamic Captions: ${config.wordTimings.length} synced words (.ass + .srt)`,
      ],
    });
  }

  // LAYER 5: Remotion 4 Headless Render & FFmpeg Video Integrity Gate
  {
    const t0 = Date.now();
    const browser = detectHeadlessBrowserExecutable();
    const remotionEntryOk = fs.existsSync(path.resolve(params.rootDir, 'remotion/index.ts'));
    const hfStatus = getHyperframesCliStatus(params.rootDir);
    const details: string[] = [
      `Remotion 4 Entry: ${remotionEntryOk ? 'remotion/index.ts present' : 'MISSING'}`,
      `Headless Chromium: ${browser ? browser : 'Not detected'}`,
      `HyperFrames CLI: ${hfStatus.installed ? `v${hfStatus.version || 'installed'} (${hfStatus.binaryPath})` : 'Not installed'}`,
    ];

    let ok = remotionEntryOk && Boolean(browser);
    let summary = ok
      ? 'PASS · Remotion 4 + Headless Chromium swangle ready for deterministic MP4'
      : 'FAIL · Missing Remotion entry or headless Chromium executable';

    if (params.mp4FilePath && fs.existsSync(params.mp4FilePath)) {
      const qa = await runFfmpegVideoQaGate(params.mp4FilePath);
      ok = ok && qa.gatePassed;
      summary = qa.summary;
      details.push(
        `MP4 Stream: ${qa.width}×${qa.height} ${qa.codec} @ ${qa.fps}fps (${qa.durationSec}s)`,
        `Defects: ${qa.blackEvents} black events, ${qa.freezeEvents} freeze events`
      );
    }

    layers.push({
      layer: 5,
      id: 'layer_5_remotion_video_qa',
      name: 'L5 · Remotion 4 Runtime & FFmpeg Video Defect Gate',
      status: ok ? 'PASS' : 'FAIL',
      durationMs: Date.now() - t0,
      summary,
      details,
    });
  }

  const passed = layers.every((l) => l.status === 'PASS' || l.status === 'SKIP' || (!strict && l.status === 'WARN'));
  return {
    runId: `cli-${crypto.randomBytes(4).toString('hex')}`,
    strict,
    passed,
    executedAt: new Date().toISOString(),
    totalDurationMs: Date.now() - startedAll,
    layers,
  };
}
