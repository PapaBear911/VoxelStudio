import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Keyboard,
  Pause,
  Play,
  Redo2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AspectRatio,
  VideoCompositionConfig,
  VideoTemplateStyle,
  VoiceGenerationMode,
} from '../../types/studio';
import { formatTimecode, getResolution, hashCompositionSeed } from '../../engine/remotionCore';
import { VOICE_EMOTION_PRESETS } from '../../engine/ttsAndWhisper';
import { ANIMATION_KIT_CATALOG, ANIMATION_KIT_ORDER } from '../../engine/animationKits';
import { DeterministicWorldScene } from '../../rigs/DeterministicWorldScene';
import { KineticCaptionsOverlay } from './KineticCaptionsOverlay';

interface StageViewportProps {
  config: VideoCompositionConfig;
  frame: number;
  isPlaying: boolean;
  playbackRate: number;
  audioEnabled: boolean;
  isExporting: boolean;
  isRegeneratingPreview: boolean;
  voiceMode: VoiceGenerationMode;
  voiceStatusMessage: string | null;
  voiceErrorMessage: string | null;
  exportProgress: { frame: number; total: number } | null;
  canUndo: boolean;
  canRedo: boolean;
  onSetFrame: (frame: number) => void;
  onTogglePlay: () => void;
  onChangePlaybackRate: (rate: number) => void;
  onToggleAudio: () => void;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  onChangeTemplateStyle: (style: VideoTemplateStyle) => void;
  onToggleSafeZones: () => void;
  onGenerateAllAudio: () => void;
  onOpenManualVoice: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenShortcuts: () => void;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
  isSoftwareGl: boolean;
}

export const StageViewport: React.FC<StageViewportProps> = ({
  config,
  frame,
  isPlaying,
  playbackRate,
  audioEnabled,
  isExporting,
  isRegeneratingPreview,
  voiceMode,
  voiceStatusMessage,
  voiceErrorMessage,
  exportProgress,
  canUndo,
  canRedo,
  onSetFrame,
  onTogglePlay,
  onChangePlaybackRate,
  onToggleAudio,
  onChangeAspectRatio,
  onChangeTemplateStyle,
  onToggleSafeZones,
  onGenerateAllAudio,
  onOpenManualVoice,
  onUndo,
  onRedo,
  onOpenShortcuts,
  onCanvasReady,
  isSoftwareGl,
}) => {
  const [contextLost, setContextLost] = useState(false);
  const canvasHostRef = useRef<HTMLDivElement>(null);

  const resolution = getResolution(config.aspectRatio);
  const seedHash = useMemo(() => hashCompositionSeed(config), [config]);
  const timecode = formatTimecode(frame, config.fps);
  const totalTimecode = formatTimecode(config.durationInFrames, config.fps);
  const activeEmotion = config.chatterbox.emotion ?? 'excited';
  const activeEmotionLabel = VOICE_EMOTION_PRESETS[activeEmotion].shortLabel;
  const activeStyle: VideoTemplateStyle = config.templateStyle ?? 'voxel_3d';

  // Register WebGL context loss/restore listeners once canvas mounts
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const canvas = host.querySelector('canvas');
    if (!canvas) return;

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => setContextLost(false);
    canvas.addEventListener('webglcontextlost', handleLost);
    canvas.addEventListener('webglcontextrestored', handleRestored);
    return () => {
      canvas.removeEventListener('webglcontextlost', handleLost);
      canvas.removeEventListener('webglcontextrestored', handleRestored);
    };
  }, [config.aspectRatio]);

  return (
    <section
      aria-label="Deterministic 3D Video Stage"
      className="flex shrink-0 lg:min-h-0 lg:flex-1 flex-col bg-[#0B0D12]"
    >
      {/* Compact Single-Row Stage Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 sm:px-4 py-2 bg-[#0F1219]">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* 4 Compiled Animation Kits Switcher */}
          <div
            role="group"
            aria-label="Compiled Animation Kit"
            className="flex items-center rounded-md border border-white/10 bg-[#161B26] p-0.5"
          >
            {ANIMATION_KIT_ORDER.map((kitId) => {
              const kit = ANIMATION_KIT_CATALOG[kitId];
              const compactLabel =
                kitId === 'voxel_3d'
                  ? 'Drama 3D'
                  : kitId === 'rick_clips_2d_v3'
                    ? 'Rick v3'
                    : kitId === 'paper_stickman'
                      ? 'Paper'
                      : 'Modern';
              const testId =
                kitId === 'voxel_3d'
                  ? 'stage-style-voxel'
                  : kitId === 'rick_clips_2d_v3'
                    ? 'stage-style-rick'
                    : `stage-style-${kitId}`;
              return (
                <button
                  key={kitId}
                  type="button"
                  data-testid={testId}
                  title={kit.label}
                  onClick={() => onChangeTemplateStyle(kitId)}
                  aria-pressed={activeStyle === kitId}
                  className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    activeStyle === kitId
                      ? 'bg-amber-500 text-[#0B0D12]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {compactLabel}
                </button>
              );
            })}
          </div>

          {/* Aspect Ratio Segmented Control */}
          <div
            role="group"
            aria-label="Video Aspect Ratio"
            className="flex items-center rounded-md border border-white/10 bg-[#161B26] p-0.5"
          >
            <button
              type="button"
              onClick={() => onChangeAspectRatio('9:16')}
              aria-pressed={config.aspectRatio === '9:16'}
              className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                config.aspectRatio === '9:16'
                  ? 'bg-amber-500 text-[#0B0D12]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              9:16
            </button>
            <button
              type="button"
              onClick={() => onChangeAspectRatio('16:9')}
              aria-pressed={config.aspectRatio === '16:9'}
              className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                config.aspectRatio === '16:9'
                  ? 'bg-amber-500 text-[#0B0D12]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              16:9
            </button>
          </div>

          {config.aspectRatio === '9:16' && (
            <button
              type="button"
              onClick={onToggleSafeZones}
              aria-pressed={config.showSafeZones}
              className={`h-7 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                config.showSafeZones
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                  : 'border-white/10 bg-[#161B26] text-slate-300 hover:text-white'
              }`}
            >
              Safe Zones
            </button>
          )}
        </div>

        {/* Right Utility Group: Undo / Redo / Shortcuts + Compact Metadata */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Undo Composition Edit"
              title="Undo (Ctrl+Z)"
              className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#161B26] text-slate-300 hover:border-white/25 hover:text-white disabled:opacity-35 transition-colors"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Redo Composition Edit"
              title="Redo (Ctrl+Shift+Z)"
              className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#161B26] text-slate-300 hover:border-white/25 hover:text-white disabled:opacity-35 transition-colors"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenShortcuts}
              aria-label="Open Keyboard Shortcuts"
              title="Keyboard Shortcuts (?)"
              className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#161B26] text-slate-300 hover:border-white/25 hover:text-white transition-colors"
            >
              <Keyboard className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
            <span className="hidden 2xl:inline">
              {resolution.width}×{resolution.height} · {config.fps}fps ·
            </span>
            <span data-testid="seed-hash-readout" className="text-slate-300">
              #{seedHash}
            </span>
          </div>
        </div>
      </div>

      {/* Central Unobstructed 3D Composition Matte & Framed Viewport */}
      <div className="relative flex h-[320px] sm:h-[420px] lg:h-auto lg:min-h-0 lg:flex-1 items-center justify-center overflow-hidden bg-[#080A0F] p-2.5 sm:p-5">
        <div
          ref={canvasHostRef}
          data-testid="stage-canvas-frame"
          data-aspect={config.aspectRatio}
          data-frame={frame}
          data-emotion={activeEmotion}
          className={`@container relative overflow-hidden rounded-lg border border-white/15 bg-[#121621] shadow-2xl transition-all duration-200 ${
            config.aspectRatio === '9:16'
              ? 'h-full max-h-[600px] aspect-[9/16]'
              : 'w-full max-w-[820px] max-h-full aspect-[16/9]'
          }`}
        >
          {contextLost ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-slate-300">
              <p className="font-semibold text-white">WebGL context paused</p>
              <p className="text-xs text-slate-400">
                Graphics context was interrupted. Reload the stage to restore 3D rendering.
              </p>
            </div>
          ) : (
            <Canvas
              frameloop="demand"
              shadows={!isSoftwareGl}
              dpr={isSoftwareGl ? 1 : [1, 2]}
              camera={{ fov: config.aspectRatio === '9:16' ? 48 : 38, near: 0.1, far: 120 }}
              gl={{
                antialias: !isSoftwareGl,
                preserveDrawingBuffer: true,
                powerPreference: 'high-performance',
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.08,
                outputColorSpace: THREE.SRGBColorSpace,
              }}
              onCreated={({ gl }) => {
                onCanvasReady(gl.domElement);
              }}
              className="h-full w-full block"
            >
              <DeterministicWorldScene
                config={config}
                frame={frame}
                isSoftwareGl={isSoftwareGl}
              />
            </Canvas>
          )}

          {/* Live Synchronized Kinetic Captions + Safe Zones */}
          <KineticCaptionsOverlay
            frame={frame}
            fps={config.fps}
            wordTimings={config.wordTimings}
            style={config.captionStyle}
            enabled={config.captionsEnabled}
            aspectRatio={config.aspectRatio}
            showSafeZones={config.showSafeZones}
          />

          {/* Rendering Progress Banner */}
          {isExporting && exportProgress && (
            <div className="absolute inset-x-3 top-3 rounded-md border border-amber-500/40 bg-[#0B0D12]/95 px-3 py-2 text-xs text-amber-200">
              <div className="flex items-center justify-between font-mono tabular-nums">
                <span>Rendering deterministic frames</span>
                <span>
                  {exportProgress.frame} / {exportProgress.total}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-amber-500 transition-all duration-100"
                  style={{
                    width: `${Math.round((exportProgress.frame / Math.max(1, exportProgress.total)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Docked Remotion Deterministic Timeline & Voice Sync Bar */}
      <div className="border-t border-white/10 bg-[#0F1219] px-3 sm:px-4 py-2.5 sm:py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Transport Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSetFrame(0)}
              aria-label="Jump to Frame 0"
              title="Jump to Start (Home)"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-white/10 bg-[#161B26] text-slate-300 hover:border-white/20 hover:text-white transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSetFrame(Math.max(0, frame - 1))}
              aria-label="Step Back One Frame"
              title="Previous Frame (←)"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-white/10 bg-[#161B26] text-slate-300 hover:border-white/20 hover:text-white transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={isExporting || isRegeneratingPreview}
              aria-label={isPlaying ? 'Pause Timeline' : 'Play Timeline'}
              title="Play / Pause (Space)"
              className="flex h-8 sm:h-9 items-center gap-1.5 rounded-md bg-amber-500 px-3 sm:px-3.5 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => onSetFrame(Math.min(config.durationInFrames - 1, frame + 1))}
              aria-label="Step Forward One Frame"
              title="Next Frame (→)"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-white/10 bg-[#161B26] text-slate-300 hover:border-white/20 hover:text-white transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>

            {/* Playback Speed */}
            <label htmlFor="playback-speed" className="sr-only">
              Playback Speed
            </label>
            <select
              id="playback-speed"
              aria-label="Playback Speed"
              value={playbackRate}
              onChange={(e) => onChangePlaybackRate(Number(e.target.value))}
              className="h-8 sm:h-9 rounded-md border border-white/10 bg-[#161B26] px-1.5 font-mono text-[11px] text-slate-200 tabular-nums focus:border-amber-500 focus:outline-none"
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1.0x</option>
              <option value={1.5}>1.5x</option>
            </select>

            <button
              type="button"
              onClick={onToggleAudio}
              aria-label={audioEnabled ? 'Mute Voice Preview' : 'Enable Voice Preview'}
              aria-pressed={audioEnabled}
              title="Toggle Audio (M)"
              className={`flex h-8 sm:h-9 items-center gap-1.5 rounded-md border px-2 sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                audioEnabled
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-white/10 bg-[#161B26] text-slate-400 hover:text-white'
              }`}
            >
              {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden xl:inline">{audioEnabled ? 'Audio' : 'Muted'}</span>
            </button>

            {/* Story Bible Auto Generate All + Manual Popup Trigger */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onGenerateAllAudio}
                disabled={isExporting || isRegeneratingPreview}
                aria-label="Generate All Story Bible Audio"
                className="flex h-8 sm:h-9 items-center gap-1.5 rounded-md border border-amber-500/45 bg-amber-500/15 px-2.5 sm:px-3 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 hover:text-amber-200 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {isRegeneratingPreview ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <BookOpen className="h-3.5 w-3.5" />
                )}
                <span>{isRegeneratingPreview ? 'Generating...' : 'Generate All Audio'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenManualVoice}
                disabled={isExporting || isRegeneratingPreview}
                aria-label="Open Manual Voice & Emotion Popup"
                className="flex h-8 sm:h-9 items-center gap-1.5 rounded-md border border-white/12 bg-[#161B26] px-2.5 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
                <span className="hidden sm:inline">
                  {voiceMode === 'manual' ? `Manual (${activeEmotionLabel})` : 'Manual'}
                </span>
              </button>
            </div>
          </div>

          {/* Tabular Remotion Frame Counter */}
          <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
            <span data-testid="frame-counter" className="font-semibold text-amber-400">
              F{String(frame).padStart(3, '0')}
            </span>
            <span className="text-slate-500">/ {config.durationInFrames}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-slate-300">
              {timecode} / {totalTimecode}
            </span>
          </div>
        </div>

        {/* Timeline Scrubber + Interactive Click-to-Seek Word Beat Track */}
        <div className="mt-2.5">
          <label htmlFor="timeline-scrubber" className="sr-only">
            Timeline Frame Scrubber
          </label>
          <input
            id="timeline-scrubber"
            type="range"
            min={0}
            max={Math.max(1, config.durationInFrames - 1)}
            value={frame}
            disabled={isExporting}
            onChange={(e) => onSetFrame(Number(e.target.value))}
            className="studio-slider w-full"
          />
          {/* Interactive Word Alignment Track (Click any bar to jump to that word) */}
          <div
            role="group"
            aria-label="Interactive Word Alignment Timeline"
            className="relative mt-1.5 h-4 w-full rounded bg-[#161B26] overflow-hidden"
          >
            {config.wordTimings.map((w) => {
              const leftPct = (w.startFrame / Math.max(1, config.durationInFrames)) * 100;
              const widthPct = Math.max(
                1.0,
                ((w.endFrame - w.startFrame) / Math.max(1, config.durationInFrames)) * 100
              );
              const isActive = frame >= w.startFrame && frame <= w.endFrame;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSetFrame(w.startFrame)}
                  aria-label={`Seek to word ${w.word} at frame ${w.startFrame}`}
                  title={`"${w.word}" (F${w.startFrame}–F${w.endFrame})`}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-0.5 bottom-0.5 rounded-[1px] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-amber-400'
                      : w.emphasis
                        ? 'bg-sky-500/75 hover:bg-sky-400'
                        : 'bg-slate-500/50 hover:bg-slate-400'
                  }`}
                />
              );
            })}
            {/* Playhead line */}
            <div
              style={{
                left: `${(frame / Math.max(1, config.durationInFrames - 1)) * 100}%`,
              }}
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-400"
            />
          </div>

          {voiceErrorMessage && (
            <p role="alert" className="mt-2 text-xs text-rose-400">
              {voiceErrorMessage}
            </p>
          )}
          {!voiceErrorMessage && voiceStatusMessage && (
            <p data-testid="stage-voice-status" className="mt-2 text-xs text-emerald-400">
              {voiceStatusMessage}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
