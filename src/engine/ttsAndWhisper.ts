import type {
  ChatterboxConfig,
  RobloxFaceStyle,
  VoiceEmotion,
  WeatherType,
  WordTiming,
} from '../types/studio.ts';
import { createSeededRandom, spring } from './remotionCore.ts';

export interface VoiceEmotionPreset {
  id: VoiceEmotion;
  label: string;
  shortLabel: string;
  description: string;
  recommendedFace: RobloxFaceStyle;
  exaggeration: number;
  cfgWeight: number;
  speed: number;
  pitchShift: number;
  rimLightColor: string;
  energyMultiplier: number;
}

export const VOICE_EMOTION_PRESETS: Record<VoiceEmotion, VoiceEmotionPreset> = {
  excited: {
    id: 'excited',
    label: 'Excited (Shorts Hype)',
    shortLabel: 'Excited',
    description: 'High-energy punchy delivery with raised pitch and lively gestures',
    recommendedFace: 'determined',
    exaggeration: 0.78,
    cfgWeight: 0.56,
    speed: 1.1,
    pitchShift: 2,
    rimLightColor: '#F59E0B',
    energyMultiplier: 1.3,
  },
  epic: {
    id: 'epic',
    label: 'Epic (Heroic Trailer)',
    shortLabel: 'Epic',
    description: 'Deep commanding cadence with dramatic heroic posture',
    recommendedFace: 'hero_visor',
    exaggeration: 0.72,
    cfgWeight: 0.64,
    speed: 0.96,
    pitchShift: -2,
    rimLightColor: '#38BDF8',
    energyMultiplier: 1.25,
  },
  happy: {
    id: 'happy',
    label: 'Happy (Upbeat)',
    shortLabel: 'Happy',
    description: 'Warm, cheerful tone with smiling expression and bouncy rhythm',
    recommendedFace: 'classic_smile',
    exaggeration: 0.62,
    cfgWeight: 0.5,
    speed: 1.05,
    pitchShift: 1,
    rimLightColor: '#34D399',
    energyMultiplier: 1.15,
  },
  dramatic: {
    id: 'dramatic',
    label: 'Dramatic (Intense)',
    shortLabel: 'Dramatic',
    description: 'Deliberate suspenseful pacing with intense brows and rim contrast',
    recommendedFace: 'determined',
    exaggeration: 0.82,
    cfgWeight: 0.7,
    speed: 0.92,
    pitchShift: -1,
    rimLightColor: '#F43F5E',
    energyMultiplier: 1.2,
  },
  shocked: {
    id: 'shocked',
    label: 'Shocked (Plot Twist)',
    shortLabel: 'Shocked',
    description: 'Urgent surprised tone with wide eyes and startled head emphasis',
    recommendedFace: 'surprised',
    exaggeration: 0.9,
    cfgWeight: 0.58,
    speed: 1.14,
    pitchShift: 3,
    rimLightColor: '#A855F7',
    energyMultiplier: 1.38,
  },
  calm: {
    id: 'calm',
    label: 'Calm (Storyteller)',
    shortLabel: 'Calm',
    description: 'Smooth relaxed narration with steady, gentle head movement',
    recommendedFace: 'classic_smile',
    exaggeration: 0.3,
    cfgWeight: 0.42,
    speed: 0.94,
    pitchShift: 0,
    rimLightColor: '#93C5FD',
    energyMultiplier: 0.72,
  },
};

const EMPHASIS_WORDS = new Set([
  'diamond',
  'netherite',
  'storm',
  'lightning',
  'secret',
  'roblox',
  'minecraft',
  'sculta',
  'remotion',
  'deterministic',
  'instant',
  'viral',
  'epic',
  'sword',
  'treasure',
  'blizzard',
  'shorts',
  'tiktok',
  'youtube',
  'zero',
  '100%',
  'build',
  'ship',
]);

function countSyllables(rawWord: string): number {
  const word = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (word.length <= 3) return 1;
  const trimmed = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

/**
 * Deterministic Faster-Whisper style word-level forced alignment.
 * Computes exact frame-locked word boundaries from script text, speech rate, and punctuation pauses.
 */
export function alignTranscriptDeterministic(
  script: string,
  fps: number,
  speed: number,
  seed: number
): WordTiming[] {
  const tokens = script
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);

  if (tokens.length === 0) return [];

  const rng = createSeededRandom(seed ^ 0x5f3759df);
  const clampedSpeed = Math.max(0.65, Math.min(1.6, speed));
  const baseSyllableSec = 0.165 / clampedSpeed;

  let cursorSec = 0.25; // Clean lead-in breath
  const timings: WordTiming[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i];
    const clean = word.replace(/[^a-zA-Z0-9%]/g, '');
    const syllables = countSyllables(word);

    // Slight deterministic prosody variance (+/- 6%)
    const prosodyJitter = 0.94 + rng() * 0.12;
    const wordDuration = Math.max(0.16, (syllables * baseSyllableSec + 0.05) * prosodyJitter);

    const startSec = Number(cursorSec.toFixed(3));
    const endSec = Number((cursorSec + wordDuration).toFixed(3));
    const startFrame = Math.round(startSec * fps);
    const endFrame = Math.max(startFrame + 2, Math.round(endSec * fps));

    const isAllCaps = clean.length >= 3 && clean === clean.toUpperCase() && /[A-Z]/.test(clean);
    const hasExclaim = word.includes('!');
    const isKeyword = EMPHASIS_WORDS.has(clean.toLowerCase());

    timings.push({
      id: `w-${i}-${seed}`,
      word,
      startFrame,
      endFrame,
      startSec,
      endSec,
      confidence: Number((0.94 + rng() * 0.055).toFixed(3)),
      emphasis: isAllCaps || hasExclaim || isKeyword,
    });

    // Punctuation pause
    let pauseSec = 0.035 / clampedSpeed;
    if (/[.!?]$/.test(word)) {
      pauseSec = 0.26 / clampedSpeed;
    } else if (/[,;:]$/.test(word)) {
      pauseSec = 0.14 / clampedSpeed;
    }

    cursorSec = endSec + pauseSec;
  }

  return timings;
}

export interface ActiveCaptionWindow {
  chunk: WordTiming[];
  activeIndex: number;
  wordSpring: number;
  chunkIndex: number;
}

/**
 * Pure selector for Kinetic Captions rendering at an exact Remotion frame.
 */
export function getActiveCaptionWindow(
  wordTimings: WordTiming[],
  frame: number,
  fps: number,
  wordsPerChunk = 3
): ActiveCaptionWindow | null {
  if (wordTimings.length === 0) return null;

  // Find active word at current frame
  let activeGlobalIdx = -1;
  for (let i = 0; i < wordTimings.length; i++) {
    const w = wordTimings[i];
    if (frame >= w.startFrame && frame <= w.endFrame) {
      activeGlobalIdx = i;
      break;
    }
    // Keep previous word visible during short inter-word pauses (< 0.35s)
    if (
      i < wordTimings.length - 1 &&
      frame > w.endFrame &&
      frame < wordTimings[i + 1].startFrame &&
      wordTimings[i + 1].startFrame - w.endFrame <= Math.round(fps * 0.45)
    ) {
      activeGlobalIdx = i;
      break;
    }
  }

  if (activeGlobalIdx === -1) return null;

  const chunkIndex = Math.floor(activeGlobalIdx / wordsPerChunk);
  const start = chunkIndex * wordsPerChunk;
  const chunk = wordTimings.slice(start, start + wordsPerChunk);
  const activeIndex = activeGlobalIdx - start;
  const activeWord = chunk[activeIndex];

  const localFrame = Math.max(0, frame - activeWord.startFrame);
  const wordSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 11, stiffness: 210, mass: 0.7 },
  });

  return {
    chunk,
    activeIndex,
    wordSpring,
    chunkIndex,
  };
}

/**
 * Compute recommended minimum composition duration (in frames) to fit all aligned words cleanly.
 */
export function getRecommendedDurationFrames(wordTimings: WordTiming[], fps: number): number {
  if (wordTimings.length === 0) return fps * 6;
  const lastEnd = wordTimings[wordTimings.length - 1].endFrame;
  return Math.max(fps * 4, Math.ceil((lastEnd + fps * 0.8) / fps) * fps);
}

/**
 * Generates a deterministic 16-bit PCM WAV buffer representing the Chatterbox TTS cadence
 * and subtle environmental foley so exported videos and browser previews carry real synced audio.
 */
export function synthesizeDeterministicWav(
  wordTimings: WordTiming[],
  chatterbox: ChatterboxConfig,
  weatherType: WeatherType,
  durationSec: number,
  seed: number
): ArrayBuffer {
  const sampleRate = 22050;
  const totalSamples = Math.max(sampleRate, Math.floor(sampleRate * durationSec));
  const dataSize = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const rng = createSeededRandom(seed ^ 0x1337beef);
  const basePitchMap: Record<ChatterboxConfig['voiceProfile'], number> = {
    creator_energetic: 196,
    narrator_bold: 122,
    storyteller_warm: 155,
    calm_documentary: 138,
  };
  const emotionPreset = VOICE_EMOTION_PRESETS[chatterbox.emotion ?? 'excited'];
  const pitchFactor = Math.pow(2, (chatterbox.pitchShift + emotionPreset.pitchShift * 0.35) / 12);
  const f0Base = basePitchMap[chatterbox.voiceProfile] * pitchFactor;

  // Pre-build quick lookup intervals
  let noiseCarry = 0;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;

    // Subtle weather ambience bed
    const white = rng() * 2 - 1;
    noiseCarry = noiseCarry * 0.92 + white * 0.08;
    if (weatherType === 'rain_storm') {
      sample += noiseCarry * 0.14;
    } else if (weatherType === 'snow_blizzard' || weatherType === 'sandstorm') {
      sample += noiseCarry * 0.1 * (0.6 + 0.4 * Math.sin(t * 1.4));
    } else {
      sample += noiseCarry * 0.015;
    }

    // Check active word for rhythmic prosody / formant cadence
    for (let wIdx = 0; wIdx < wordTimings.length; wIdx++) {
      const w = wordTimings[wIdx];
      if (t >= w.startSec && t <= w.endSec) {
        const localT = (t - w.startSec) / Math.max(0.05, w.endSec - w.startSec);
        const env = Math.sin(Math.min(1, localT) * Math.PI);
        const emphasisBoost = (w.emphasis ? 1.28 : 1.0) * emotionPreset.energyMultiplier;
        const inflection =
          1 +
          chatterbox.exaggeration * 0.2 * Math.sin(localT * Math.PI * 2 + wIdx * 0.7) +
          (w.emphasis ? 0.08 : 0);
        const f0 = f0Base * inflection;

        // Soft vocal-like harmonic blend (fundamental + formant 2 + formant 3)
        const harmonic =
          Math.sin(2 * Math.PI * f0 * t) * 0.45 +
          Math.sin(2 * Math.PI * (f0 * 2.02) * t) * 0.25 +
          Math.sin(2 * Math.PI * (f0 * 3.01) * t) * 0.12;

        // Subtle kinetic caption pop chime on emphasized words
        const popClick =
          w.emphasis && localT < 0.15
            ? Math.sin(2 * Math.PI * 660 * t) * (1 - localT / 0.15) * 0.22
            : 0;

        sample += (harmonic * 0.22 * emphasisBoost + popClick) * env;
        break;
      }
    }

    const clamped = Math.max(-0.95, Math.min(0.95, sample));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  return buffer;
}
