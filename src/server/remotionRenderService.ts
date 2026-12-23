import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn, spawnSync } from 'child_process';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import type {
  RemotionServerRenderJob,
  VideoCompositionConfig,
  VideoQaGateMetrics,
} from '../types/studio.ts';

const renderJobs = new Map<string, RemotionServerRenderJob>();
let cachedServeUrl: string | null = null;
let bundlePromise: Promise<string> | null = null;

export function detectHeadlessBrowserExecutable(): string | undefined {
  const candidates = [
    process.env.REMOTION_BROWSER_EXECUTABLE?.trim(),
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter((c): c is string => Boolean(c));

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }

  // Fallback search inside /ms-playwright if versioned dir exists
  try {
    if (fs.existsSync('/ms-playwright')) {
      const dirs = fs.readdirSync('/ms-playwright');
      for (const dir of dirs) {
        if (dir.startsWith('chromium_headless_shell')) {
          const nested = path.join('/ms-playwright', dir, 'chrome-linux', 'headless_shell');
          if (fs.existsSync(nested)) return nested;
        }
      }
    }
  } catch {
    // ignore
  }
  return undefined;
}

function runCommandCollect(
  bin: string,
  args: string[],
  timeoutMs = 45000
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`${bin} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stdout.on('data', (c) => {
      if (stdout.length < 32000) stdout += c.toString();
    });
    child.stderr.on('data', (c) => {
      if (stderr.length < 32000) stderr += c.toString();
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

/**
 * Automated FFmpeg Post-Render Video QA Gate:
 * Validates H.264 stream metadata via ffprobe, counts black frames (blackdetect),
 * and checks freeze frames (freezedetect).
 */
export async function runFfmpegVideoQaGate(mp4Path: string): Promise<VideoQaGateMetrics> {
  const probe = await runCommandCollect('ffprobe', [
    '-v',
    'error',
    '-print_format',
    'json',
    '-show_streams',
    '-show_format',
    mp4Path,
  ]);

  let codec = 'h264';
  let width = 0;
  let height = 0;
  let fps = 30;
  let durationSec = 0;
  let audioPresent = false;

  if (probe.code === 0 && probe.stdout.trim()) {
    try {
      const parsed = JSON.parse(probe.stdout) as {
        streams?: Array<{
          codec_type?: string;
          codec_name?: string;
          width?: number;
          height?: number;
          r_frame_rate?: string;
        }>;
        format?: { duration?: string };
      };
      const vStream = parsed.streams?.find((s) => s.codec_type === 'video');
      const aStream = parsed.streams?.find((s) => s.codec_type === 'audio');
      audioPresent = Boolean(aStream);
      if (vStream) {
        codec = vStream.codec_name || 'h264';
        width = Number(vStream.width) || 0;
        height = Number(vStream.height) || 0;
        if (vStream.r_frame_rate && vStream.r_frame_rate.includes('/')) {
          const [n, d] = vStream.r_frame_rate.split('/').map(Number);
          if (d > 0) fps = Math.round(n / d);
        }
      }
      durationSec = Number(Number(parsed.format?.duration || 0).toFixed(2));
    } catch {
      // ignore parse issue
    }
  }

  const defectScan = await runCommandCollect(
    'ffmpeg',
    [
      '-v',
      'info',
      '-i',
      mp4Path,
      '-vf',
      'blackdetect=d=0.12:pix_th=0.10,freezedetect=n=-60dB:d=1.2',
      '-f',
      'null',
      '-',
    ],
    45000
  );

  const blackMatches = defectScan.stderr.match(/black_start:/g);
  const freezeMatches = defectScan.stderr.match(/freeze_start:/g);
  const blackEvents = blackMatches ? blackMatches.length : 0;
  const freezeEvents = freezeMatches ? freezeMatches.length : 0;
  const gatePassed = width > 0 && height > 0 && durationSec > 0.3 && blackEvents === 0 && freezeEvents === 0;

  return {
    gatePassed,
    codec,
    width,
    height,
    fps,
    durationSec,
    blackEvents,
    freezeEvents,
    audioPresent,
    summary: gatePassed
      ? `PASS · ${width}×${height} ${codec} @ ${fps}fps (${durationSec}s) · 0 black / 0 freeze events`
      : `ALERT · ${blackEvents} black, ${freezeEvents} freeze events (${width}×${height})`,
  };
}

async function ensureRemotionBundle(rootDir: string): Promise<string> {
  if (cachedServeUrl && fs.existsSync(cachedServeUrl)) {
    return cachedServeUrl;
  }
  if (bundlePromise) return bundlePromise;

  bundlePromise = (async () => {
    const entryPoint = path.resolve(rootDir, 'remotion/index.ts');
    const serveUrl = await bundle({
      entryPoint,
      onProgress: () => {},
    });
    cachedServeUrl = serveUrl;
    return serveUrl;
  })();

  try {
    return await bundlePromise;
  } finally {
    bundlePromise = null;
  }
}

export function getRemotionRenderJob(jobId: string): RemotionServerRenderJob | null {
  return renderJobs.get(jobId) ?? null;
}

export function listRemotionRenderJobs(): RemotionServerRenderJob[] {
  return Array.from(renderJobs.values()).slice(0, 12);
}

export function getRemotionEngineStatus(rootDir: string) {
  const browser = detectHeadlessBrowserExecutable();
  const ffmpegOk = spawnSync('which', ['ffmpeg'], { shell: false, encoding: 'utf-8' }).status === 0;
  const entryExists = fs.existsSync(path.resolve(rootDir, 'remotion/index.ts'));
  return {
    remotionReady: entryExists && ffmpegOk,
    browserExecutableDetected: Boolean(browser),
    browserPath: browser ?? 'auto-managed',
    ffmpegReady: ffmpegOk,
    bundleCached: Boolean(cachedServeUrl),
  };
}

export function startRemotionServerRenderJob(params: {
  rootDir: string;
  artifactsDir: string;
  config: VideoCompositionConfig;
  highRes: boolean;
  audioBase64?: string | null;
  maxFrames?: number;
}): RemotionServerRenderJob {
  const jobId = `rem-${crypto.randomBytes(5).toString('hex')}`;
  const isWide = params.config.aspectRatio === '16:9';
  const width = isWide ? (params.highRes ? 1920 : 1280) : params.highRes ? 1080 : 720;
  const height = isWide ? (params.highRes ? 1080 : 720) : params.highRes ? 1920 : 1280;
  const clampedFrames = Math.max(
    30,
    Math.min(params.maxFrames ?? params.config.durationInFrames, params.config.fps * 30)
  );

  const job: RemotionServerRenderJob = {
    jobId,
    status: 'queued',
    progress: 2,
    renderedFrames: 0,
    totalFrames: clampedFrames,
    aspectRatio: params.config.aspectRatio,
    resolution: `${width}×${height}`,
    message: 'Queued Remotion 4 headless Chromium render...',
    createdAt: new Date().toISOString(),
  };

  renderJobs.set(jobId, job);

  // Execute asynchronously so HTTP client polls progress smoothly
  void (async () => {
    fs.mkdirSync(params.artifactsDir, { recursive: true });
    const rawMp4Path = path.resolve(params.artifactsDir, `${jobId}-raw.mp4`);
    const finalMp4Name = `voxeldrama-remotion-${jobId}.mp4`;
    const finalMp4Path = path.resolve(params.artifactsDir, finalMp4Name);
    const wavPath = path.resolve(params.artifactsDir, `${jobId}-audio.wav`);

    if (
      !rawMp4Path.startsWith(params.artifactsDir + path.sep) ||
      !finalMp4Path.startsWith(params.artifactsDir + path.sep) ||
      !wavPath.startsWith(params.artifactsDir + path.sep)
    ) {
      job.status = 'error';
      job.error = 'Confined artifact path check failed.';
      return;
    }

    try {
      job.status = 'bundling';
      job.progress = 8;
      job.message = 'Bundling Remotion 4 + R3F ThreeCanvas composition...';
      const serveUrl = await ensureRemotionBundle(params.rootDir);

      const browserExecutable = detectHeadlessBrowserExecutable();
      const renderConfig: VideoCompositionConfig = {
        ...params.config,
        durationInFrames: clampedFrames,
      };
      const inputProps = {
        config: renderConfig,
        highRes: params.highRes,
        audioUrl: null,
      };

      job.status = 'rendering';
      job.progress = 15;
      job.message = `Rendering ${clampedFrames} deterministic frames via Chromium swangle...`;

      const composition = await selectComposition({
        serveUrl,
        id: 'VoxelDramaMaster',
        inputProps,
        browserExecutable,
        chromiumOptions: { gl: 'swangle' },
      });

      await renderMedia({
        composition,
        serveUrl,
        codec: 'h264',
        outputLocation: rawMp4Path,
        inputProps,
        browserExecutable,
        chromiumOptions: { gl: 'swangle' },
        imageFormat: 'jpeg',
        jpegQuality: 88,
        x264Preset: 'fast',
        crf: 18,
        concurrency: 2,
        onProgress: ({ renderedFrames, progress }) => {
          job.renderedFrames = renderedFrames;
          job.progress = Math.min(86, Math.max(16, Math.round(16 + progress * 70)));
          job.message = `Rendering frame ${renderedFrames} / ${clampedFrames} (${Math.round(progress * 100)}%)...`;
        },
      });

      // Mux mastered audio if provided, or faststart copy
      job.status = 'muxing';
      job.progress = 90;
      job.message = 'Muxing mastered -16 LUFS audio & H.264 +faststart...';

      if (typeof params.audioBase64 === 'string' && params.audioBase64.length > 200) {
        fs.writeFileSync(wavPath, Buffer.from(params.audioBase64, 'base64'));
        const mux = await runCommandCollect('ffmpeg', [
          '-y',
          '-v',
          'error',
          '-i',
          rawMp4Path,
          '-i',
          wavPath,
          '-map',
          '0:v:0',
          '-map',
          '1:a:0',
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-b:a',
          '192k',
          '-movflags',
          '+faststart',
          '-shortest',
          finalMp4Path,
        ]);
        if (mux.code !== 0 || !fs.existsSync(finalMp4Path)) {
          fs.copyFileSync(rawMp4Path, finalMp4Path);
        }
      } else {
        fs.copyFileSync(rawMp4Path, finalMp4Path);
      }

      // Automated FFmpeg Post-Render Video QA Gate
      job.status = 'qa_checking';
      job.progress = 95;
      job.message = 'Running FFmpeg blackdetect, freezedetect & ffprobe QA gate...';
      const qaMetrics = await runFfmpegVideoQaGate(finalMp4Path);

      const stat = fs.statSync(finalMp4Path);
      job.status = 'done';
      job.progress = 100;
      job.renderedFrames = clampedFrames;
      job.mp4Url = `/api/artifacts/${finalMp4Name}`;
      job.fileName = finalMp4Name;
      job.sizeBytes = stat.size;
      job.qaMetrics = qaMetrics;
      job.message = `Remotion MP4 complete (${(stat.size / 1024).toFixed(0)} KB) · ${qaMetrics.summary}`;
    } catch (err) {
      job.status = 'error';
      job.error = err instanceof Error ? err.message : 'Remotion server render failed.';
      job.message = `Render failed: ${job.error}`;
    } finally {
      fs.unlink(rawMp4Path, () => {});
      fs.unlink(wavPath, () => {});
    }
  })();

  return job;
}
