import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Download,
  Film,
  Layers,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AspectRatio,
  ExportedArtifact,
  RemotionServerRenderJob,
  VideoCompositionConfig,
} from '../../types/studio';
import type { ScreenplayScene, StoryBible } from '../../types/pipeline';
import { generateRemotionCodeBundle, hashCompositionSeed } from '../../engine/remotionCore';
import {
  compileHyperframesComposition,
  HYPERFRAMES_DISTILLATION,
} from '../../engine/hyperframesExporter';

interface RemotionEngineStatusClient {
  remotionReady: boolean;
  browserExecutableDetected: boolean;
  ffmpegReady: boolean;
  bundleCached: boolean;
}

interface RenderCodePanelProps {
  config: VideoCompositionConfig;
  scenes: ScreenplayScene[];
  storyBible: StoryBible;
  isExporting: boolean;
  exportProgress: { frame: number; total: number } | null;
  exportError: string | null;
  hasMasterAudio: boolean;
  getMasterAudioBase64?: () => string | null;
  artifacts: ExportedArtifact[];
  onRenderSingle: (ratio: AspectRatio, highRes: boolean) => void;
  onRenderBoth: (highRes: boolean) => void;
  onAddArtifact?: (artifact: ExportedArtifact) => void;
  onRemoveArtifact: (id: string) => void;
  onGoToVoice: () => void;
  onGoToPublish: () => void;
}

type CodeTab = 'story' | 'hyperframes' | 'root' | 'composition' | 'ship' | 'manifest';

export const RenderCodePanel: React.FC<RenderCodePanelProps> = ({
  config,
  scenes,
  storyBible,
  isExporting,
  exportProgress,
  exportError,
  hasMasterAudio,
  getMasterAudioBase64,
  artifacts,
  onRenderSingle,
  onRenderBoth,
  onAddArtifact,
  onRemoveArtifact,
  onGoToVoice,
  onGoToPublish,
}) => {
  const [highRes, setHighRes] = useState(false);
  const [codeTab, setCodeTab] = useState<CodeTab>('story');
  const [copied, setCopied] = useState(false);
  const [engineStatus, setEngineStatus] = useState<RemotionEngineStatusClient | null>(null);
  const [serverJob, setServerJob] = useState<RemotionServerRenderJob | null>(null);
  const [serverRenderError, setServerRenderError] = useState<string | null>(null);
  const [fastPreviewClip, setFastPreviewClip] = useState<boolean>(true);
  const pollTimerRef = useRef<number>(0);

  const seedHash = useMemo(() => hashCompositionSeed(config), [config]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/render/status');
        if (!res.ok) return;
        const data = (await res.json()) as { engine?: RemotionEngineStatusClient };
        if (data.engine) setEngineStatus(data.engine);
      } catch {
        // non-blocking
      }
    })();
    return () => {
      window.clearInterval(pollTimerRef.current);
    };
  }, []);

  const isServerRendering = Boolean(
    serverJob &&
      serverJob.status !== 'done' &&
      serverJob.status !== 'error'
  );

  const handleStartServerMp4 = async (ratio: AspectRatio) => {
    setServerRenderError(null);
    window.clearInterval(pollTimerRef.current);
    try {
      const audioBase64 = getMasterAudioBase64 ? getMasterAudioBase64() : null;
      const res = await fetch('/api/render/mp4', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: { ...config, aspectRatio: ratio },
          highRes,
          audioBase64,
          maxFrames: fastPreviewClip ? Math.min(config.durationInFrames, config.fps * 3) : undefined,
        }),
      });
      const data = (await res.json()) as { job?: RemotionServerRenderJob; error?: string };
      if (!res.ok || !data.job) {
        setServerRenderError(data.error || 'Could not start Server Remotion MP4 render.');
        return;
      }
      setServerJob(data.job);
      const jobId = data.job.jobId;
      pollTimerRef.current = window.setInterval(async () => {
        try {
          const pollRes = await fetch(`/api/render/mp4/${encodeURIComponent(jobId)}`);
          if (!pollRes.ok) return;
          const pollData = (await pollRes.json()) as { job?: RemotionServerRenderJob };
          if (!pollData.job) return;
          setServerJob(pollData.job);
          if (pollData.job.status === 'done') {
            window.clearInterval(pollTimerRef.current);
            if (pollData.job.mp4Url && onAddArtifact) {
              onAddArtifact({
                id: pollData.job.jobId,
                aspectRatio: pollData.job.aspectRatio,
                resolution: pollData.job.resolution,
                durationSec: Number(
                  (pollData.job.totalFrames / Math.max(1, config.fps)).toFixed(1)
                ),
                fps: config.fps,
                seedHash,
                sizeBytes: pollData.job.sizeBytes ?? 0,
                blobUrl: pollData.job.mp4Url,
                fileName: pollData.job.fileName ?? `${config.id}.mp4`,
                createdAt: new Date().toISOString(),
                format: 'mp4',
                engine: 'remotion_server_mp4',
              });
            }
          } else if (pollData.job.status === 'error') {
            window.clearInterval(pollTimerRef.current);
            setServerRenderError(pollData.job.error || 'Remotion server render failed.');
          }
        } catch {
          // retry next tick
        }
      }, 1100);
    } catch (err) {
      setServerRenderError(err instanceof Error ? err.message : 'Remotion MP4 request failed.');
    }
  };
  const codeBundle = useMemo(
    () => generateRemotionCodeBundle(config, scenes, storyBible),
    [config, scenes, storyBible]
  );

  const manifestJson = useMemo(
    () =>
      JSON.stringify(
        {
          schema: 'voxeldrama.remotion.v1',
          studio: 'Voxel Drama Studio',
          seedHash,
          seed: config.seed,
          fps: config.fps,
          durationInFrames: config.durationInFrames,
          formats: [
            { aspectRatio: '9:16', width: 1080, height: 1920 },
            { aspectRatio: '16:9', width: 1920, height: 1080 },
          ],
          story: {
            title: config.title,
            world: storyBible.world.worldName,
            realismMode: storyBible.world.realismMode,
            scenesCount: scenes.length,
          },
          rigs: {
            roblox: config.roblox,
            biome: config.biome,
            sculta: config.sculta,
            worldAssets: config.worldAssets,
            weather: config.weather,
          },
          chatterbox: config.chatterbox,
          captionStyle: config.captionStyle,
          alignedWords: config.wordTimings.length,
        },
        null,
        2
      ),
    [config, scenes.length, seedHash, storyBible.world.realismMode, storyBible.world.worldName]
  );

  const hyperframesHtml = useMemo(
    () => compileHyperframesComposition(config, scenes, storyBible),
    [config, scenes, storyBible]
  );

  const activeCode =
    codeTab === 'story'
      ? codeBundle.storyTimelineTs
      : codeTab === 'hyperframes'
        ? hyperframesHtml
        : codeTab === 'root'
          ? codeBundle.rootTsx
          : codeTab === 'composition'
            ? codeBundle.compositionTsx
            : codeTab === 'ship'
              ? codeBundle.shipScript
              : manifestJson;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard denial in headless environment
    }
  };

  const handleDownloadManifest = () => {
    const blob = new Blob([manifestJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voxeldrama-remotion-${seedHash}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadHyperframes = () => {
    const blob = new Blob([hyperframesHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hyperframes-composition-${seedHash}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto p-4 space-y-5">
      {/* Programmatic Story-to-Code Render Controls */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Video Generation Through Code</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Inspect compiled Story-to-Code TypeScript modules and render deterministic 9:16 or 16:9
            WebM videos with synced voiceover and kinetic captions.
          </p>
        </div>

        {/* Audio Track Readiness Readout */}
        <div className="flex items-center justify-between rounded-md border border-white/10 bg-[#141822] px-3 py-2 text-[11px]">
          <span className="text-slate-300">
            Voiceover Track:{' '}
            <strong className={hasMasterAudio ? 'text-emerald-400 font-medium' : 'text-amber-300 font-medium'}>
              {hasMasterAudio ? 'Synthesized Neural WAV' : 'Procedural Fallback'}
            </strong>
          </span>
          {!hasMasterAudio && (
            <button
              type="button"
              onClick={onGoToVoice}
              className="font-semibold text-amber-400 hover:text-amber-300 whitespace-nowrap"
            >
              Generate Voice →
            </button>
          )}
        </div>

        <label className="flex items-center justify-between rounded-md border border-white/10 bg-[#181D29] px-3 py-2 text-xs text-slate-200 cursor-pointer">
          <span>Full 1080p HD Output (1080×1920 / 1920×1080)</span>
          <input
            type="checkbox"
            checked={highRes}
            onChange={(e) => setHighRes(e.target.checked)}
            className="h-4 w-4 accent-amber-500"
          />
        </label>

        {exportError && (
          <p role="alert" className="rounded-md border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {exportError}
          </p>
        )}

        {/* Server-Side Remotion 4 Deterministic MP4 Master */}
        <div
          data-testid="remotion-server-mp4-section"
          className="rounded-md border border-sky-500/30 bg-[#121722] p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-sky-400" />
              <h3 className="text-xs font-semibold text-white">Server Remotion 4 MP4 Master</h3>
            </div>
            <span data-testid="remotion-engine-status" className="font-mono text-[10px] text-emerald-400">
              {engineStatus
                ? engineStatus.remotionReady && engineStatus.browserExecutableDetected
                  ? 'H.264 + FFmpeg QA Ready'
                  : 'Remotion Fallback Mode'
                : 'Checking Remotion…'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Deterministic headless Chromium + SwANGLE + libx264 MP4 pipeline with automatic FFmpeg black/freeze frame QA.
          </p>

          <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
            <span>Fast 3s Deterministic Proof Clip (uncheck for full timeline)</span>
            <input
              type="checkbox"
              checked={fastPreviewClip}
              onChange={(e) => setFastPreviewClip(e.target.checked)}
              className="h-3.5 w-3.5 accent-sky-400"
            />
          </label>

          {serverRenderError && (
            <p role="alert" className="text-[11px] text-rose-400">
              {serverRenderError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="render-remotion-mp4-916"
              disabled={isServerRendering}
              onClick={() => void handleStartServerMp4('9:16')}
              className="flex items-center justify-center gap-1.5 rounded-md bg-sky-500 px-3 py-2 text-xs font-bold text-[#0B0D12] hover:bg-sky-400 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isServerRendering ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Film className="h-3.5 w-3.5" />
              )}
              <span>MP4 9:16</span>
            </button>
            <button
              type="button"
              data-testid="render-remotion-mp4-169"
              disabled={isServerRendering}
              onClick={() => void handleStartServerMp4('16:9')}
              className="flex items-center justify-center gap-1.5 rounded-md border border-sky-500/45 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Film className="h-3.5 w-3.5" />
              <span>MP4 16:9</span>
            </button>
          </div>

          {serverJob && (
            <div
              data-testid="remotion-job-status"
              className="rounded border border-white/10 bg-[#0B0E16] p-2.5 space-y-1.5 text-[11px]"
            >
              <div className="flex items-center justify-between font-mono tabular-nums">
                <span className="uppercase text-sky-300 font-semibold">{serverJob.status}</span>
                <span className="text-slate-300">
                  {serverJob.progress}% ({serverJob.renderedFrames}/{serverJob.totalFrames}f)
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-sky-400 transition-all duration-200"
                  style={{ width: `${serverJob.progress}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400">{serverJob.message}</p>
              {serverJob.qaMetrics && (
                <div className="flex items-center justify-between border-t border-white/10 pt-1.5 font-mono text-[10px]">
                  <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                    <ShieldCheck className="h-3 w-3" />
                    {serverJob.qaMetrics.gatePassed ? 'FFMPEG QA PASS' : 'QA ALERT'}
                  </span>
                  <span className="text-slate-300 tabular-nums">
                    {serverJob.qaMetrics.codec} · {serverJob.qaMetrics.width}×{serverJob.qaMetrics.height} · black:{serverJob.qaMetrics.blackEvents} freeze:{serverJob.qaMetrics.freezeEvents}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Fast Browser WebM Preview Controls */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-semibold text-slate-200">Fast Browser WebM Preview</span>
            <span>Instant canvas capture</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onRenderSingle('9:16', highRes)}
              className="flex items-center justify-center gap-1.5 rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs font-semibold text-slate-100 hover:border-amber-500/60 hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Film className="h-3.5 w-3.5 text-amber-400" />
              <span>WebM 9:16</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onRenderSingle('16:9', highRes)}
              className="flex items-center justify-center gap-1.5 rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs font-semibold text-slate-100 hover:border-amber-500/60 hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Film className="h-3.5 w-3.5 text-sky-400" />
              <span>WebM 16:9</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => onRenderBoth(highRes)}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-amber-500 px-4 py-2 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Layers className="h-4 w-4" />
            <span>
              {isExporting && exportProgress
                ? `Rendering Frame ${exportProgress.frame} / ${exportProgress.total}...`
                : 'Batch WebM Preview (9:16 + 16:9)'}
            </span>
          </button>
        </div>
      </div>

      {/* Rendered Artifacts */}
      <div className="border-t border-white/10 pt-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-200">
            Rendered Output Files ({artifacts.length})
          </h3>
          {artifacts.length > 0 && (
            <button
              type="button"
              onClick={onGoToPublish}
              className="text-xs font-medium text-amber-400 hover:text-amber-300"
            >
              Send to Publish Queue
            </button>
          )}
        </div>

        {artifacts.length === 0 ? (
          <p className="rounded-md border border-dashed border-white/10 bg-[#141822] px-3 py-4 text-center text-xs text-slate-400">
            No video files rendered yet. Click Render 9:16, Render 16:9, or run the Full Automated
            Pipeline to generate playable WebM files.
          </p>
        ) : (
          <div className="space-y-3">
            {artifacts.map((art) => (
              <div
                key={art.id}
                className="rounded-md border border-white/10 bg-[#161B26] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">{art.fileName}</p>
                    <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {art.aspectRatio} · {art.resolution} · {art.durationSec}s ·{' '}
                      {(art.sizeBytes / 1024).toFixed(0)} KB
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={art.blobUrl}
                      download={art.fileName}
                      className="flex items-center gap-1 rounded-md bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Save</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemoveArtifact(art.id)}
                      aria-label={`Remove rendered file ${art.fileName}`}
                      className="rounded p-1.5 text-slate-500 hover:bg-white/10 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <video
                  src={art.blobUrl}
                  controls
                  playsInline
                  className="max-h-44 w-full rounded bg-black"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Story-to-Code Executable Remotion Bundle */}
      <div className="border-t border-white/10 pt-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-200">Compiled Video Code (Seed #{seedHash})</h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-1 rounded border border-white/10 bg-[#181D29] px-2 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadManifest}
              className="flex items-center gap-1 rounded border border-white/10 bg-[#181D29] px-2 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
            >
              <Download className="h-3 w-3" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 rounded-md bg-[#0F1219] p-1">
          {(
            [
              ['story', 'Story.ts'],
              ['hyperframes', 'Hyper.html'],
              ['root', 'Root.tsx'],
              ['composition', 'Scene.tsx'],
              ['ship', 'ship.mjs'],
              ['manifest', 'JSON'],
            ] as Array<[CodeTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`code-tab-${id}`}
              onClick={() => setCodeTab(id)}
              className={`rounded py-1 text-[10px] font-mono transition-colors whitespace-nowrap ${
                codeTab === id
                  ? 'bg-[#1F2636] text-amber-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <pre
          data-testid="compiled-code-viewer"
          className="max-h-64 overflow-auto rounded-md border border-white/10 bg-[#090B10] p-3 font-mono text-[11px] leading-relaxed text-slate-300"
        >
          <code>{activeCode}</code>
        </pre>
      </div>

      {/* Distilled HyperFrames Setup & Standalone HTML Export */}
      <div
        data-testid="hyperframes-setup-section"
        className="border-t border-white/10 pt-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-white">
              {HYPERFRAMES_DISTILLATION.framework}
            </h3>
            <p className="text-[11px] text-slate-400">
              Setup: <span className="text-emerald-400 font-medium">{HYPERFRAMES_DISTILLATION.setupDifficulty}</span> · {HYPERFRAMES_DISTILLATION.nodeRequired}
            </p>
          </div>
          <button
            type="button"
            data-testid="download-hyperframes-btn"
            onClick={handleDownloadHyperframes}
            className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap shrink-0"
          >
            <Download className="h-3 w-3" />
            <span>composition.html</span>
          </button>
        </div>

        <div className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2 text-[11px]">
          <p className="font-medium text-slate-200">Workspace Readiness</p>
          <ul className="space-y-1 text-slate-300">
            {HYPERFRAMES_DISTILLATION.prerequisitesReady.map((item) => (
              <li key={item} className="flex items-start gap-1.5">
                <span className="text-emerald-400">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-white/8 pt-2 space-y-1.5">
            <p className="font-medium text-slate-200">CLI Workflow</p>
            {HYPERFRAMES_DISTILLATION.cliCommands.map((cmd) => (
              <div key={cmd.command} className="space-y-0.5">
                <p className="text-[10px] text-slate-400">{cmd.label}</p>
                <code className="block rounded bg-[#090B10] px-2 py-1 font-mono text-[10px] text-amber-300 overflow-x-auto">
                  {cmd.command}
                </code>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
