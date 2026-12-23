import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import type { GeneratedScoreResult, WordTiming } from '../types/studio.ts';
import type { MusicalScoreBlueprint } from '../engine/filmCrewAgents.ts';
import { generateAssSubtitles } from '../pipeline/workflowEngine.ts';

function runFfmpegSafe(args: string[], timeoutMs = 40000): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args, {
      shell: false,
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`ffmpeg timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stderr.on('data', (chunk) => {
      if (stderr.length < 8000) stderr += chunk.toString();
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, stderr });
    });
  });
}

function encodeMonoWav16(samples: Float32Array, sampleRate: number): Buffer {
  const numSamples = samples.length;
  const dataBytes = numSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0, 4, 'ascii');
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8, 4, 'ascii');
  buf.write('fmt ', 12, 4, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 4, 'ascii');
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  return buf;
}

const KEY_ROOT_HZ: Record<string, number> = {
  'C minor': 130.81,
  'D minor': 146.83,
  'F# minor': 185.0,
  'A minor': 110.0,
  'C major': 130.81,
  'G major': 98.0,
};

/**
 * Deterministic Local Procedural Musical Score & Foley Synthesizer (Primary Workspace Engine).
 * Synthesizes harmonic chords, sub-bass pulse, rhythmic percussion ticks, tension risers,
 * and climax impacts strictly from (blueprint, durationSec, seed). Zero external API calls.
 */
export function synthesizeLocalProceduralScoreWav(params: {
  blueprint: MusicalScoreBlueprint;
  durationSec: number;
  seed: number;
  sampleRate?: number;
}): Buffer {
  const sampleRate = params.sampleRate ?? 24000;
  const clampedDur = Math.max(3, Math.min(65, Number(params.durationSec) || 12));
  const totalSamples = Math.floor(clampedDur * sampleRate);
  const out = new Float32Array(totalSamples);

  const rootHz = KEY_ROOT_HZ[params.blueprint.musicalKey] ?? 130.81;
  const isMinor = params.blueprint.musicalKey.toLowerCase().includes('minor');
  const chordIntervals = isMinor ? [0, 3, 7, 10] : [0, 4, 7, 11];
  const progressionOffsets = isMinor ? [0, 8, 3, 7] : [0, 7, 9, 5]; // i-VI-III-v or I-V-vi-IV
  const beatDurSec = 60 / Math.max(70, Math.min(160, params.blueprint.bpm));
  const barDurSec = beatDurSec * 4;
  const fadeOutSec = Math.max(0.2, Math.min(1.0, params.blueprint.fadeOutSec || 0.35));

  // Deterministic noise generator for snare/hi-hat & Foley transients
  let rngState = (params.seed ^ 0x5f3759df) >>> 0;
  const nextNoise = () => {
    rngState = (Math.imul(1664525, rngState) + 1013904223) >>> 0;
    return (rngState / 0xffffffff) * 2 - 1;
  };

  const cues = params.blueprint.cues.length > 0
    ? params.blueprint.cues
    : [{ sceneId: 'SC-01', sceneTitle: 'Main', startSec: 0, durationSec: clampedDur, tension: 0.65, energy: 0.7, foleyCue: 'Pulse', instrumentLayer: 'Synth' }];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    // Locate active scene cue for tension & energy shaping
    let activeCue = cues[cues.length - 1];
    for (const c of cues) {
      if (t >= c.startSec && t < c.startSec + c.durationSec) {
        activeCue = c;
        break;
      }
    }

    const barIndex = Math.floor(t / barDurSec);
    const beatPos = (t % beatDurSec) / beatDurSec;
    const eighthPos = (t % (beatDurSec * 0.5)) / (beatDurSec * 0.5);
    const semiShift = progressionOffsets[barIndex % progressionOffsets.length];
    const barRoot = rootHz * Math.pow(2, semiShift / 12);

    // 1. Warm Harmonic Pad + Tension Fifths
    let pad = 0;
    for (let k = 0; k < chordIntervals.length; k++) {
      const freq = barRoot * Math.pow(2, chordIntervals[k] / 12) * 2;
      pad += Math.sin(2 * Math.PI * freq * t + k * 0.4) * (k === 0 ? 0.14 : 0.075);
    }

    // 2. Rhythmic Sub-Bass Pulse (drives dramatic forward motion)
    const bassEnv = Math.exp(-beatPos * 5.2);
    const bass = Math.sin(2 * Math.PI * barRoot * t) * 0.24 * bassEnv * (0.65 + activeCue.tension * 0.4);

    // 3. Arpeggiated Pluck / Motif synced to 8th notes
    const arpIdx = Math.floor(t / (beatDurSec * 0.5)) % chordIntervals.length;
    const arpFreq = barRoot * Math.pow(2, chordIntervals[arpIdx] / 12) * 4;
    const arpEnv = Math.exp(-eighthPos * 8.5);
    const arp = Math.sin(2 * Math.PI * arpFreq * t) * 0.08 * arpEnv * activeCue.energy;

    // 4. Kick & Crisp Percussion Tick
    const kickEnv = Math.exp(-beatPos * 14);
    const kickFreq = 52 + 88 * Math.exp(-beatPos * 26);
    const kick = Math.sin(2 * Math.PI * kickFreq * (t % beatDurSec)) * 0.22 * kickEnv * activeCue.energy;

    const hatEnv = Math.exp(-eighthPos * 28);
    const hat = nextNoise() * 0.045 * hatEnv * activeCue.tension;

    // 5. Scene Cut Impact Foley Sting (subtle low thump at scene starts)
    const localSceneT = Math.max(0, t - activeCue.startSec);
    const sceneImpact =
      localSceneT < 0.22
        ? Math.sin(2 * Math.PI * (65 - localSceneT * 120) * localSceneT) *
          Math.exp(-localSceneT * 16) *
          0.28
        : 0;

    // Envelope: gentle 0.18s fade-in + mandatory 0.35s end fade-out
    const fadeIn = Math.min(1, t / 0.18);
    const remaining = Math.max(0, clampedDur - t);
    const fadeOut = remaining < fadeOutSec ? remaining / fadeOutSec : 1;

    out[i] = (pad + bass + arp + kick + hat + sceneImpact) * 0.65 * fadeIn * fadeOut;
  }

  return encodeMonoWav16(out, sampleRate);
}

/**
 * Generates broadcast-ready SRT captions synced to word timings (grouped in clean 3-word phrases).
 */
export function generateSrtCaptions(wordTimings: WordTiming[]): string {
  if (!Array.isArray(wordTimings) || wordTimings.length === 0) return '';

  const formatSrtTime = (sec: number): string => {
    const safe = Math.max(0, sec);
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = Math.floor(safe % 60);
    const ms = Math.round((safe - Math.floor(safe)) * 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(Math.min(999, ms)).padStart(3, '0')}`;
  };

  const blocks: string[] = [];
  let index = 1;
  for (let i = 0; i < wordTimings.length; i += 3) {
    const chunk = wordTimings.slice(i, i + 3);
    if (chunk.length === 0) continue;
    const start = chunk[0].startSec;
    const end = Math.max(start + 0.18, chunk[chunk.length - 1].endSec);
    const line = chunk.map((w) => (w.emphasis ? w.word.toUpperCase() : w.word)).join(' ');
    blocks.push(`${index}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${line}`);
    index++;
  }
  return blocks.join('\n\n') + '\n';
}

/**
 * Generates the local-primary Musical Score WAV, optionally mixes it with voiceover using
 * FFmpeg sidechain ducking (`sidechaincompress`) + `-16 LUFS` / `-1.5 dBTP` loudness mastering,
 * and saves the artifact into the confined artifacts directory.
 */
export async function buildMasteredScoreAndMix(params: {
  blueprint: MusicalScoreBlueprint;
  durationSec: number;
  seed: number;
  voiceAudioBase64?: string;
  wordTimings?: WordTiming[];
  aspectRatio?: '9:16' | '16:9';
  title?: string;
  requestLyriaFallback?: boolean;
  artifactsDir: string;
}): Promise<GeneratedScoreResult> {
  fs.mkdirSync(params.artifactsDir, { recursive: true });
  const id = `score-${crypto.randomBytes(5).toString('hex')}`;
  const rawScorePath = path.resolve(params.artifactsDir, `${id}-raw.wav`);
  const voicePath = path.resolve(params.artifactsDir, `${id}-vo.wav`);
  const finalWavFile = `${id}-master.wav`;
  const finalWavPath = path.resolve(params.artifactsDir, finalWavFile);

  if (
    !rawScorePath.startsWith(params.artifactsDir + path.sep) ||
    !voicePath.startsWith(params.artifactsDir + path.sep) ||
    !finalWavPath.startsWith(params.artifactsDir + path.sep)
  ) {
    throw new Error('Invalid confined score artifact path.');
  }

  const rawScoreWav = synthesizeLocalProceduralScoreWav({
    blueprint: params.blueprint,
    durationSec: params.durationSec,
    seed: params.seed,
  });

  fs.writeFileSync(rawScorePath, rawScoreWav);
  let duckedWithVoice = false;

  try {
    const hasVoice =
      typeof params.voiceAudioBase64 === 'string' && params.voiceAudioBase64.length > 200;

    if (hasVoice) {
      fs.writeFileSync(voicePath, Buffer.from(params.voiceAudioBase64!, 'base64'));
      // Mix Voiceover + Sidechain-Ducked Local Score + -16 LUFS Broadcast Normalization + 0.35s fade-out
      const fadeStart = Math.max(0.5, params.durationSec - (params.blueprint.fadeOutSec || 0.35) - 0.05);
      const filterComplex = [
        `[0:a]aformat=sample_rates=24000:channel_layouts=mono,volume=0.38[music_lvl]`,
        `[1:a]aformat=sample_rates=24000:channel_layouts=mono,asplit=2[vo_sc][vo_mix]`,
        `[music_lvl][vo_sc]sidechaincompress=threshold=0.04:ratio=7:attack=15:release=260[music_ducked]`,
        `[vo_mix][music_ducked]amix=inputs=2:duration=longest:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=${fadeStart.toFixed(2)}:d=${(params.blueprint.fadeOutSec || 0.35).toFixed(2)}[out]`,
      ].join(';');

      const ff = await runFfmpegSafe([
        '-y',
        '-v',
        'error',
        '-i',
        rawScorePath,
        '-i',
        voicePath,
        '-filter_complex',
        filterComplex,
        '-map',
        '[out]',
        '-ar',
        '24000',
        '-ac',
        '1',
        finalWavPath,
      ]);

      if (ff.code === 0 && fs.existsSync(finalWavPath) && fs.statSync(finalWavPath).size > 400) {
        duckedWithVoice = true;
      } else {
        fs.copyFileSync(rawScorePath, finalWavPath);
      }
    } else {
      // Loudness normalize standalone musical score to -16 LUFS
      const ff = await runFfmpegSafe([
        '-y',
        '-v',
        'error',
        '-i',
        rawScorePath,
        '-af',
        'loudnorm=I=-16:TP=-1.5:LRA=11',
        '-ar',
        '24000',
        '-ac',
        '1',
        finalWavPath,
      ]);
      if (ff.code !== 0 || !fs.existsSync(finalWavPath)) {
        fs.copyFileSync(rawScorePath, finalWavPath);
      }
    }

    const finalBuf = fs.readFileSync(finalWavPath);
    const srtCaptions = params.wordTimings ? generateSrtCaptions(params.wordTimings) : undefined;
    const assCaptions = params.wordTimings
      ? generateAssSubtitles(params.wordTimings, params.aspectRatio ?? '9:16', params.title ?? 'Voxel Drama')
      : undefined;

    return {
      provider: 'local_procedural_synth',
      fallbackNote: params.requestLyriaFallback
        ? 'Lyria (lyria-3-clip-preview) fallback requires a paid Gemini API key; generated via Local Procedural Score Engine (Primary) instead.'
        : 'Generated via Local Procedural Musical Score Engine (Primary · -16 LUFS).',
      mood: params.blueprint.mood,
      bpm: params.blueprint.bpm,
      musicalKey: params.blueprint.musicalKey,
      durationSec: Number(params.durationSec.toFixed(2)),
      lufsTarget: -16,
      duckedWithVoice,
      audioUrl: `/api/artifacts/${finalWavFile}`,
      audioBase64: finalBuf.toString('base64'),
      srtCaptions,
      assCaptions,
    };
  } finally {
    fs.unlink(rawScorePath, () => {});
    fs.unlink(voicePath, () => {});
  }
}
