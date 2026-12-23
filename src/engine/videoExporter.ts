import type { AspectRatio, ExportedArtifact, VideoCompositionConfig } from '../types/studio';
import { hashCompositionSeed } from './remotionCore';
import { drawKineticCaptionsToCanvas } from './captionCanvas';
import { synthesizeDeterministicWav } from './ttsAndWhisper';

export interface RenderVideoOptions {
  webglCanvas: HTMLCanvasElement;
  config: VideoCompositionConfig;
  aspectRatio: AspectRatio;
  highRes?: boolean;
  audioWavBuffer?: ArrayBuffer | null;
  setFrame: (frame: number) => void;
  onProgress: (frame: number, totalFrames: number) => void;
  signal?: AbortSignal;
}

function waitAnimationFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    let remaining = count;
    const step = () => {
      remaining -= 1;
      if (remaining <= 0) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/**
 * Programmatically renders a deterministic video (.webm) by stepping the React Three Fiber
 * scene frame-by-frame, compositing burned-in Kinetic Captions, and muxing the real local
 * neural TTS WAV (or deterministic fallback WAV) audio track via MediaRecorder.
 */
export async function renderDeterministicVideo({
  webglCanvas,
  config,
  aspectRatio,
  highRes = false,
  audioWavBuffer = null,
  setFrame,
  onProgress,
  signal,
}: RenderVideoOptions): Promise<ExportedArtifact> {
  const width = aspectRatio === '9:16' ? (highRes ? 1080 : 540) : highRes ? 1920 : 960;
  const height = aspectRatio === '9:16' ? (highRes ? 1920 : 960) : highRes ? 1080 : 540;
  const fps = config.fps;
  // Support full YouTube Shorts / TikTok exports up to 60 seconds (e.g., 50s = 1500 frames @ 30fps)
  const totalFrames = Math.min(config.durationInFrames, fps * 60);
  const durationSec = totalFrames / fps;

  const compositeCanvas = document.createElement('canvas');
  compositeCanvas.width = width;
  compositeCanvas.height = height;
  const ctx = compositeCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D compositing context.');
  }

  // Build MediaStream (Video + Local Neural or Deterministic Audio Track)
  const videoStream = compositeCanvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;

  try {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor) {
      audioCtx = new AudioCtor();
      const wavBuffer =
        audioWavBuffer ??
        synthesizeDeterministicWav(
          config.wordTimings,
          config.chatterbox,
          config.weather.type,
          durationSec,
          config.seed
        );
      const decoded = await audioCtx.decodeAudioData(wavBuffer.slice(0));
      const dest = audioCtx.createMediaStreamDestination();
      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = decoded;
      audioSource.connect(dest);
      dest.stream.getAudioTracks().forEach((track) => videoStream.addTrack(track));
    }
  } catch {
    // Proceed with video-only stream if headless browser blocks WebAudio decoding
  }

  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm',
  ];
  const selectedMime =
    typeof MediaRecorder !== 'undefined'
      ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm'
      : 'video/webm';

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(videoStream, {
    mimeType: selectedMime,
    videoBitsPerSecond: highRes ? 6_000_000 : 2_800_000,
  });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: selectedMime }));
    recorder.onerror = () => reject(new Error('MediaRecorder encountered an encoding error.'));
  });

  recorder.start(120);
  if (audioSource && audioCtx) {
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }
    audioSource.start(0);
  }

  // Step frame-by-frame deterministically
  const frameStep = Math.max(1, Math.round(fps / 30));
  for (let f = 0; f < totalFrames; f += frameStep) {
    if (signal?.aborted) {
      recorder.stop();
      throw new Error('Render cancelled.');
    }
    setFrame(f);
    onProgress(f, totalFrames);
    await waitAnimationFrames(2);

    ctx.fillStyle = '#0B0D12';
    ctx.fillRect(0, 0, width, height);

    // Center-crop / cover WebGL canvas cleanly into target 9:16 or 16:9 export frame
    const srcW = webglCanvas.width || 1;
    const srcH = webglCanvas.height || 1;
    const srcAspect = srcW / srcH;
    const dstAspect = width / height;
    let drawW = width;
    let drawH = height;
    let offsetX = 0;
    let offsetY = 0;
    if (srcAspect > dstAspect) {
      drawH = height;
      drawW = height * srcAspect;
      offsetX = (width - drawW) / 2;
    } else {
      drawW = width;
      drawH = width / srcAspect;
      offsetY = (height - drawH) / 2;
    }
    ctx.drawImage(webglCanvas, offsetX, offsetY, drawW, drawH);

    // Burn in Kinetic Captions deterministically
    if (config.captionsEnabled) {
      drawKineticCaptionsToCanvas(
        ctx,
        width,
        height,
        f,
        fps,
        config.wordTimings,
        config.captionStyle,
        aspectRatio
      );
    }
  }

  onProgress(totalFrames, totalFrames);
  recorder.stop();
  if (audioSource) {
    try {
      audioSource.stop();
    } catch {
      // ignore if already ended
    }
  }
  if (audioCtx) {
    audioCtx.close().catch(() => {});
  }

  const blob = await stopPromise;
  const seedHash = hashCompositionSeed({ ...config, aspectRatio });
  const slug = config.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'voxeldrama';
  const ratioTag = aspectRatio === '9:16' ? '9x16' : '16x9';

  return {
    id: `art-${Date.now().toString(36)}-${ratioTag}`,
    aspectRatio,
    resolution: `${width}×${height}`,
    durationSec: Number(durationSec.toFixed(1)),
    fps,
    seedHash,
    sizeBytes: blob.size,
    blobUrl: URL.createObjectURL(blob),
    fileName: `${slug}-${ratioTag}-${seedHash}.webm`,
    createdAt: new Date().toISOString(),
  };
}
