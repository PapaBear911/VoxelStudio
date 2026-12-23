import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AgentCliTool,
  AiProviderId,
  AiProviderStatus,
  AspectRatio,
  Compiled3DAsset,
  CustomEnvironmentSpec,
  ExportedArtifact,
  GeneratedSceneAudioTrack,
  PipelineAutomationOptions,
  PipelineSection,
  PipelineServiceStatus,
  PublishJob,
  RickClipsPoseClip,
  StudioModule,
  TtsEngineOption,
  VideoCompositionConfig,
  VideoTemplateStyle,
  VoiceEmotion,
  VoiceGenerationMode,
} from './types/studio';
import { STUDIO_PRESETS } from './engine/presets';
import { OBSIDIAN_CITADEL_ENVIRONMENT } from './engine/customEnvironment';
import { DEFAULT_RICK_CLIPS_KIT, mapRobloxActionToRickClip } from './engine/rickClipsKit';
import { getAnimationKitSpec, is2DStickmanKit } from './engine/animationKits';
import {
  VOICE_EMOTION_PRESETS,
  alignTranscriptDeterministic,
  getRecommendedDurationFrames,
  synthesizeDeterministicWav,
} from './engine/ttsAndWhisper';
import { renderDeterministicVideo } from './engine/videoExporter';
import { StageViewport } from './components/stage/StageViewport';
import { StudioSidebar } from './components/layout/StudioSidebar';
import { ProductionDashboard } from './components/pipeline/ProductionDashboard';
import {
  StoryStudioView,
  type FullAutoRunOptions,
  type FullAutoRunState,
} from './components/story/StoryStudioView';
import type { StorySuggestion } from './engine/storySuggestions';
import { hashCompositionSeed } from './engine/remotionCore';
import { ManualVoiceModal } from './components/modals/ManualVoiceModal';
import { KeyboardShortcutsModal } from './components/modals/KeyboardShortcutsModal';
import { CustomEnvironmentModal } from './components/modals/CustomEnvironmentModal';
import type { ExecutionMode, ProductionState, RealismMode } from './types/pipeline';
import {
  approveIdeaAndGenerate,
  approveStageGate,
  createCheckpoint,
  createInitialProductionState,
  injectFaultForQA,
  reEvaluateProduction,
  recordFrameEvidence,
  regenerateAssetsFromStoryBible,
  rollbackToCheckpoint,
  runAutoFixCycle,
  runAutonomousPipeline,
  submitIdea,
  submitManualScreenplay,
  switchExecutionMode,
  switchRealismMode,
  toggleStoryBibleLock,
  type QaFaultType,
} from './pipeline/orchestrator';
import { captureFrameEvidenceFromCanvas } from './pipeline/frameEvidence';
import { captureContactSheetQa } from './pipeline/contactSheetCapture';
import type { ContactSheetQaReport, SpliceReviewReport } from './pipeline/workflowEngine';

const STORAGE_KEY = 'voxelcast.studio.composition.v1';
const PRODUCTION_STORAGE_KEY = 'voxelcast.studio.production.v2';
const CUSTOM_ENVS_STORAGE_KEY = 'voxeldrama.customEnvironments.v1';
const MAX_UNDO_HISTORY = 25;

const VALID_EMOTIONS = new Set<VoiceEmotion>([
  'excited',
  'epic',
  'happy',
  'dramatic',
  'shocked',
  'calm',
]);

function inferEmotionFromBible(raw: string | undefined): VoiceEmotion {
  const lower = (raw ?? '').toLowerCase();
  for (const emo of VALID_EMOTIONS) {
    if (lower.includes(emo)) return emo;
  }
  return 'excited';
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function parseJsonResponse(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    const snippet = text.trim().slice(0, 80);
    throw new Error(
      `TTS endpoint returned non-JSON (HTTP ${res.status}${snippet.startsWith('<') ? ' HTML page' : ''}). Refresh or restart the server.`
    );
  }
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function loadInitialComposition(): VideoCompositionConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VideoCompositionConfig;
      if (parsed && parsed.roblox && parsed.weather && Array.isArray(parsed.wordTimings)) {
        return {
          ...parsed,
          worldAssets: {
            ...parsed.worldAssets,
            companion2D:
              parsed.worldAssets?.companion2D ?? STUDIO_PRESETS[0].config.worldAssets.companion2D,
          },
          chatterbox: {
            ...parsed.chatterbox,
            emotion: parsed.chatterbox?.emotion ?? 'excited',
          },
        };
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return STUDIO_PRESETS[0].config;
}

function loadInitialProduction(config: VideoCompositionConfig): ProductionState {
  try {
    const raw = localStorage.getItem(PRODUCTION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProductionState;
      if (parsed && parsed.productionId && parsed.storyBible && parsed.gates && parsed.faultFlags) {
        return reEvaluateProduction(parsed, config);
      }
    }
  } catch {
    // fallback to clean initial state
  }
  return createInitialProductionState(config, 'autonomous', 'stylized');
}

function loadCustomEnvironments(): CustomEnvironmentSpec[] {
  try {
    const raw = localStorage.getItem(CUSTOM_ENVS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CustomEnvironmentSpec[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((e) => Boolean(e && e.id && e.name && e.palette));
      }
    }
  } catch {
    // fallback to default seeded custom environment
  }
  return [OBSIDIAN_CITADEL_ENVIRONMENT];
}

export default function App() {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);

  const [config, setConfigRaw] = useState<VideoCompositionConfig>(() => loadInitialComposition());
  const [customEnvironments, setCustomEnvironments] = useState<CustomEnvironmentSpec[]>(() =>
    loadCustomEnvironments()
  );
  const [pastConfigs, setPastConfigs] = useState<VideoCompositionConfig[]>([]);
  const [futureConfigs, setFutureConfigs] = useState<VideoCompositionConfig[]>([]);

  const [production, setProduction] = useState<ProductionState>(() =>
    loadInitialProduction(loadInitialComposition())
  );
  const [activeModule, setActiveModule] = useState<StudioModule>('story_auto');
  const [pipelineSection, setPipelineSection] = useState<PipelineSection>('gates');
  const [automationOptions, setAutomationOptions] = useState<PipelineAutomationOptions>({
    autoAssetsFromBible: true,
    autoMatchEnvironment: true,
    autoVoiceover: true,
    autoQaAndFix: true,
    autoRenderVideo: true,
    autoPublish: false,
  });
  const [ideaInput, setIdeaInput] = useState<string>(() => production.idea.rawIdea);
  const [manualScriptInput, setManualScriptInput] = useState<string>(
    () => production.screenplay.rawManualText
  );
  const [frame, setFrame] = useState<number>(36);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<{ frame: number; total: number } | null>(
    null
  );
  const [exportError, setExportError] = useState<string | null>(null);
  const [artifacts, setArtifacts] = useState<ExportedArtifact[]>([]);

  const [voiceMode, setVoiceMode] = useState<VoiceGenerationMode>('auto');
  const [manualVoiceOpen, setManualVoiceOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [customEnvModalOpen, setCustomEnvModalOpen] = useState<boolean>(false);
  const [ttsEngine, setTtsEngine] = useState<TtsEngineOption>('gemini');

  // Multi-provider / Agent CLI + Target Shorts Runtime
  const [providerStatus, setProviderStatus] = useState<AiProviderStatus | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<AiProviderId>('auto');
  const [selectedCliTool, setSelectedCliTool] = useState<AgentCliTool>('gemini');
  const [targetDurationSec, setTargetDurationSec] = useState<number>(50);

  // Refined 8-Stage Workflow State (Contact Sheet & 4-Agent Splice Review)
  const [contactSheet, setContactSheet] = useState<ContactSheetQaReport | null>(null);
  const [isCapturingSheet, setIsCapturingSheet] = useState<boolean>(false);
  const [sheetProgress, setSheetProgress] = useState<number>(0);
  const [spliceReview, setSpliceReview] = useState<SpliceReviewReport | null>(null);
  const [isRunningSpliceReview, setIsRunningSpliceReview] = useState<boolean>(false);

  const [generatedWav, setGeneratedWav] = useState<ArrayBuffer | null>(null);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);
  const [sceneTracks, setSceneTracks] = useState<GeneratedSceneAudioTrack[]>([]);
  const [isRegeneratingPreview, setIsRegeneratingPreview] = useState<boolean>(false);
  const [voiceStatusMessage, setVoiceStatusMessage] = useState<string | null>(null);
  const [voiceErrorMessage, setVoiceErrorMessage] = useState<string | null>(null);

  const [pipelineFeedback, setPipelineFeedback] = useState<string | null>(null);
  const [autoRunState, setAutoRunState] = useState<FullAutoRunState>({
    isRunning: false,
    summary: null,
    error: null,
    steps: [],
  });

  const [serviceStatus, setServiceStatus] = useState<PipelineServiceStatus>({
    chatterboxConfigured: false,
    fasterWhisperConfigured: false,
    tiktokConfigured: false,
    youtubeConfigured: false,
    geminiTtsReady: true,
  });
  const [publishJobs, setPublishJobs] = useState<PublishJob[]>([]);

  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playbackTimerRef = useRef<number>(0);
  const feedbackTimerRef = useRef<number>(0);

  const showPipelineFeedback = useCallback((msg: string) => {
    setPipelineFeedback(msg);
    clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setPipelineFeedback(null);
    }, 4500);
  }, []);

  // Tracked composition setter with Undo/Redo support
  const setConfig = useCallback(
    (
      nextOrUpdater:
        | VideoCompositionConfig
        | ((prev: VideoCompositionConfig) => VideoCompositionConfig)
    ) => {
      setConfigRaw((prev) => {
        const next =
          typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
        if (next === prev) return prev;
        setPastConfigs((past) => [...past.slice(-(MAX_UNDO_HISTORY - 1)), prev]);
        setFutureConfigs([]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPastConfigs((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setConfigRaw((curr) => {
        setFutureConfigs((future) => [curr, ...future.slice(0, MAX_UNDO_HISTORY - 1)]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFutureConfigs((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setConfigRaw((curr) => {
        setPastConfigs((past) => [...past.slice(-(MAX_UNDO_HISTORY - 1)), curr]);
        return next;
      });
      return future.slice(1);
    });
  }, []);

  // Cleanly revoke previous WAV object URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (generatedAudioUrl) {
        URL.revokeObjectURL(generatedAudioUrl);
      }
    };
  }, [generatedAudioUrl]);

  // Cleanly revoke per-scene track object URLs when replaced or unmounted
  useEffect(() => {
    return () => {
      for (const track of sceneTracks) {
        URL.revokeObjectURL(track.audioUrl);
      }
    };
  }, [sceneTracks]);

  // Persist current composition to localStorage and keep all 16 QA gates live-synced
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage quota errors
    }
    setProduction((prev) => reEvaluateProduction(prev, config));
  }, [config]);

  // Persist production state for crash recovery (localStorage + debounced server backup)
  useEffect(() => {
    try {
      localStorage.setItem(PRODUCTION_STORAGE_KEY, JSON.stringify(production));
    } catch {
      // ignore quota
    }
    const timer = window.setTimeout(() => {
      fetch('/api/production/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: production }),
      }).catch(() => {});
    }, 650);
    return () => clearTimeout(timer);
  }, [production]);

  // Persist custom prompted 3D environments
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_ENVS_STORAGE_KEY, JSON.stringify(customEnvironments));
    } catch {
      // ignore quota
    }
  }, [customEnvironments]);

  useEffect(() => {
    setIdeaInput(production.idea.rawIdea);
  }, [production.idea.rawIdea]);

  useEffect(() => {
    setManualScriptInput(production.screenplay.rawManualText);
  }, [production.screenplay.rawManualText]);

  const fetchPipelineState = useCallback(async () => {
    try {
      const [statusRes, jobsRes, providerRes] = await Promise.all([
        fetch('/api/pipeline/status'),
        fetch('/api/publish/jobs'),
        fetch('/api/providers/status'),
      ]);
      if (statusRes.ok) {
        const s = (await statusRes.json()) as PipelineServiceStatus;
        setServiceStatus(s);
      }
      if (jobsRes.ok) {
        const j = (await jobsRes.json()) as { jobs?: PublishJob[] };
        if (Array.isArray(j.jobs)) {
          setPublishJobs(j.jobs);
        }
      }
      if (providerRes.ok) {
        const p = (await providerRes.json()) as AiProviderStatus;
        setProviderStatus(p);
      }
    } catch {
      // keep existing state when offline
    }
  }, []);

  useEffect(() => {
    fetchPipelineState();
  }, [fetchPipelineState]);

  const stopAudioPreview = useCallback(() => {
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {
        // ignore already stopped
      }
      audioSourceRef.current = null;
    }
  }, []);

  const startAudioPreview = useCallback(
    async (startFrame: number, overrideWavBuf?: ArrayBuffer | null) => {
      stopAudioPreview();
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtor();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const durationSec = config.durationInFrames / config.fps;
        const wavBuf =
          overrideWavBuf ??
          generatedWav ??
          synthesizeDeterministicWav(
            config.wordTimings,
            config.chatterbox,
            config.weather.type,
            durationSec,
            config.seed
          );
        const decoded = await ctx.decodeAudioData(wavBuf.slice(0));
        const source = ctx.createBufferSource();
        source.buffer = decoded;
        source.playbackRate.value = playbackRate;
        source.connect(ctx.destination);
        const offsetSec = Math.min(decoded.duration - 0.05, Math.max(0, startFrame / config.fps));
        source.start(0, offsetSec);
        audioSourceRef.current = source;
      } catch {
        // ignore headless audio denial
      }
    },
    [config, generatedWav, playbackRate, stopAudioPreview]
  );

  // Deterministic Playback Loop (GPU uses rAF delta pacing; Software GL uses GPU-sync afterDraw pacing)
  useEffect(() => {
    if (!isPlaying || isExporting) {
      cancelAnimationFrame(playbackTimerRef.current);
      clearTimeout(playbackTimerRef.current);
      return;
    }

    let cancelled = false;
    let lastTs = performance.now();
    let frameAccumulator = frame;

    const scheduleNext = (cb: () => void) => {
      if (cancelled) return;
      if (isSoftwareGl && webglCanvasRef.current) {
        const gl = webglCanvasRef.current.getContext('webgl2');
        if (gl) {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (cancelled) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              playbackTimerRef.current = window.setTimeout(poll, 10);
            } else {
              if (sync) gl.deleteSync(sync);
              playbackTimerRef.current = window.setTimeout(cb, 85);
            }
          };
          playbackTimerRef.current = window.setTimeout(poll, 10);
          return;
        }
      }
      playbackTimerRef.current = requestAnimationFrame(cb);
    };

    const tick = () => {
      if (cancelled) return;
      const now = performance.now();
      const dt = Math.min(0.15, (now - lastTs) / 1000);
      lastTs = now;
      frameAccumulator += dt * config.fps * playbackRate;
      if (frameAccumulator >= config.durationInFrames) {
        frameAccumulator = 0;
        if (audioEnabled) {
          startAudioPreview(0);
        }
      }
      setFrame(Math.floor(frameAccumulator));
      scheduleNext(tick);
    };

    scheduleNext(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(playbackTimerRef.current);
      clearTimeout(playbackTimerRef.current);
    };
  }, [
    isPlaying,
    isExporting,
    isSoftwareGl,
    config.fps,
    config.durationInFrames,
    playbackRate,
    audioEnabled,
    startAudioPreview,
  ]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (next && audioEnabled) {
        startAudioPreview(frame);
      } else {
        stopAudioPreview();
      }
      return next;
    });
  }, [audioEnabled, frame, startAudioPreview, stopAudioPreview]);

  const handleSetFrame = useCallback(
    (nextFrame: number) => {
      const clamped = Math.max(0, Math.min(config.durationInFrames - 1, nextFrame));
      setFrame(clamped);
      if (isPlaying) {
        setIsPlaying(false);
        stopAudioPreview();
      }
    },
    [config.durationInFrames, isPlaying, stopAudioPreview]
  );

  // Global Studio Keyboard Shortcuts (ignored while typing in form inputs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if (manualVoiceOpen || shortcutsOpen || customEnvModalOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSetFrame(frame - (e.shiftKey ? 10 : 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSetFrame(frame + (e.shiftKey ? 10 : 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        handleSetFrame(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        handleSetFrame(config.durationInFrames - 1);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setAudioEnabled((prev) => {
          const next = !prev;
          if (!next) stopAudioPreview();
          return next;
        });
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    config.durationInFrames,
    customEnvModalOpen,
    frame,
    handleRedo,
    handleSetFrame,
    handleTogglePlay,
    handleUndo,
    manualVoiceOpen,
    shortcutsOpen,
    stopAudioPreview,
  ]);

  const handleSelectPreset = (presetId: string) => {
    const found = STUDIO_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setIsPlaying(false);
    stopAudioPreview();
    setGeneratedWav(null);
    setGeneratedAudioUrl(null);
    setSceneTracks([]);
    setVoiceStatusMessage(null);
    setVoiceErrorMessage(null);
    setPastConfigs([]);
    setFutureConfigs([]);
    setConfigRaw(found.config);
    setProduction((prev) =>
      createInitialProductionState(found.config, prev.mode, prev.realismMode)
    );
    setFrame(36);
    showPipelineFeedback(`Loaded preset "${found.label}".`);
  };

  const handleResetCurrentPreset = () => {
    const matching =
      STUDIO_PRESETS.find((p) => p.id === config.id) ?? STUDIO_PRESETS[0];
    handleSelectPreset(matching.id);
  };

  const handleApplyCustomEnvironment = (env: CustomEnvironmentSpec) => {
    setCustomEnvironments((prev) => [env, ...prev.filter((item) => item.id !== env.id)].slice(0, 20));
    setConfig((prev) => ({
      ...prev,
      customEnvironment: env,
      biome: env.baseBiome,
      weather: {
        ...prev.weather,
        type: env.weather,
      },
      worldAssets: {
        ...prev.worldAssets,
        houseStyle: env.houseStyle,
      },
      sculta: {
        ...prev.sculta,
        enabled: true,
        style: env.scultaStyle,
      },
    }));
    showPipelineFeedback(`Applied custom 3D environment "${env.name}".`);
  };

  const handleSelectCustomEnvironment = (envId: string) => {
    const found = customEnvironments.find((e) => e.id === envId);
    if (!found) return;
    handleApplyCustomEnvironment(found);
  };

  const handleDeleteCustomEnvironment = (envId: string) => {
    setCustomEnvironments((prev) => prev.filter((e) => e.id !== envId));
    if (config.customEnvironment?.id === envId) {
      setConfig((prev) => ({ ...prev, customEnvironment: null }));
    }
  };

  const handleClearCustomEnvironment = () => {
    setConfig((prev) => ({ ...prev, customEnvironment: null }));
    showPipelineFeedback('Reverted to standard Minecraft biome environment.');
  };

  const handleBindGlbToStage = (asset: Compiled3DAsset) => {
    setConfig((prev) => ({
      ...prev,
      templateStyle: prev.templateStyle === 'voxel_3d' ? 'voxel_3d' : 'voxel_3d',
      sculta: {
        ...prev.sculta,
        enabled: true,
        customGlbUrl: asset.glbUrl,
        customAssetName: asset.name,
      },
    }));
    showPipelineFeedback(`Bound compiled 3D GLB "${asset.name}" to the live 3D stage.`);
  };

  const handleClearStageGlb = () => {
    setConfig((prev) => ({
      ...prev,
      sculta: {
        ...prev.sculta,
        customGlbUrl: null,
        customAssetName: null,
      },
    }));
    showPipelineFeedback('Reverted stage centerpiece to parametric Sculta landmark.');
  };

  const handleChangeTemplateStyle = (templateStyle: VideoTemplateStyle) => {
    const kit = getAnimationKitSpec(templateStyle);
    setConfig((prev) => ({
      ...prev,
      templateStyle,
      rickClips:
        prev.rickClips ?? {
          ...DEFAULT_RICK_CLIPS_KIT,
          clip: mapRobloxActionToRickClip(
            prev.roblox.animation,
            prev.chatterbox.emotion ?? 'excited'
          ),
          strokeWidth: kit.defaultStrokeWidth,
          cutCadenceSec: kit.defaultCutCadenceSec,
          accentColor: prev.roblox.shirtColor || DEFAULT_RICK_CLIPS_KIT.accentColor,
        },
    }));
    showPipelineFeedback(`Switched animation kit to ${kit.label}.`);
  };

  const handleChangeRickClipsClip = (clip: RickClipsPoseClip) => {
    setConfig((prev) => ({
      ...prev,
      templateStyle: is2DStickmanKit(prev.templateStyle)
        ? prev.templateStyle
        : 'rick_clips_2d_v3',
      rickClips: {
        ...(prev.rickClips ?? DEFAULT_RICK_CLIPS_KIT),
        clip,
      },
    }));
  };

  // Production Orchestrator Handlers
  const handleChangeMode = (mode: ExecutionMode) => {
    setProduction((prev) => switchExecutionMode(prev, mode, config));
    showPipelineFeedback(`Switched execution mode to ${mode}.`);
  };

  const handleChangeRealism = (realism: RealismMode) => {
    setProduction((prev) => switchRealismMode(prev, realism, config));
    showPipelineFeedback(`Physics realism set to ${realism.replace('_', ' ')}.`);
  };

  const handleSubmitIdea = (rawIdea: string) => {
    const res = submitIdea(
      production,
      rawIdea,
      production.idea.platform,
      config.aspectRatio,
      config,
      { targetDurationSec }
    );
    setConfig(res.nextConfig);
    setProduction(res.state);
    setFrame(36);
    if (res.state.idea.approvedByUser) {
      showPipelineFeedback(
        `Approved Idea → Auto-generated Story Bible, ${res.state.screenplay.scenes.length} scenes/events & ${res.state.assets.length} assets (${targetDurationSec}s).`
      );
    } else {
      showPipelineFeedback(
        'Idea staged! Click "Approve Idea" to build Story Bible, Screenplay, Assets, Characters & Events.'
      );
    }
  };

  const handleSubmitManualScreenplay = (manualText: string) => {
    const res = submitManualScreenplay(production, manualText, config);
    setConfig(res.nextConfig);
    setProduction(res.state);
    setFrame(36);
    showPipelineFeedback('Manual screenplay reviewed and synchronized.');
  };

  const handleApplyStorySuggestion = async (
    suggestion: StorySuggestion,
    generateMatchingEnv = false
  ) => {
    const effectiveDur = suggestion.targetDurationSec ?? targetDurationSec;
    if (suggestion.targetDurationSec) {
      setTargetDurationSec(suggestion.targetDurationSec);
    }
    const emoPreset = VOICE_EMOTION_PRESETS[suggestion.emotion];
    const seededConfig: VideoCompositionConfig = {
      ...config,
      title: suggestion.title,
      targetDurationSec: effectiveDur,
      biome: suggestion.biome,
      weather: {
        ...config.weather,
        type: suggestion.weather,
      },
      roblox: {
        ...config.roblox,
        face: emoPreset.recommendedFace,
        heldItem: suggestion.heldItem,
      },
      chatterbox: {
        ...config.chatterbox,
        emotion: suggestion.emotion,
        exaggeration: emoPreset.exaggeration,
        cfgWeight: emoPreset.cfgWeight,
        speed: emoPreset.speed,
        pitchShift: emoPreset.pitchShift,
      },
    };
    let res = submitIdea(
      production,
      suggestion.storyPrompt,
      production.idea.platform,
      config.aspectRatio,
      seededConfig,
      {
        targetDurationSec: effectiveDur,
        customScenes: suggestion.generatedScenes,
      }
    );
    if (!res.state.idea.approvedByUser) {
      res = approveIdeaAndGenerate(res.state, res.nextConfig, {
        targetDurationSec: effectiveDur,
      });
    }
    const syncedConfig: VideoCompositionConfig = {
      ...res.nextConfig,
      title: suggestion.title,
      targetDurationSec: effectiveDur,
      biome: suggestion.biome,
      weather: {
        ...res.nextConfig.weather,
        type: suggestion.weather,
      },
      roblox: {
        ...res.nextConfig.roblox,
        face: emoPreset.recommendedFace,
        heldItem: suggestion.heldItem,
      },
      chatterbox: {
        ...res.nextConfig.chatterbox,
        emotion: suggestion.emotion,
        exaggeration: emoPreset.exaggeration,
        cfgWeight: emoPreset.cfgWeight,
        speed: emoPreset.speed,
        pitchShift: emoPreset.pitchShift,
      },
    };
    const syncedBible = {
      ...res.state.storyBible,
      world: {
        ...res.state.storyBible.world,
        biome: suggestion.biome,
        weatherSystem: suggestion.weather,
      },
      audio: {
        ...res.state.storyBible.audio,
        dialogueDelivery: suggestion.emotion,
      },
      characters: res.state.storyBible.characters.map((ch, idx) =>
        idx === 0
          ? {
              ...ch,
              heldItem: suggestion.heldItem,
              faceStyle: emoPreset.recommendedFace,
              emotionDefault: suggestion.emotion,
            }
          : ch
      ),
    };
    const syncedScreenplay = {
      ...res.state.screenplay,
      scenes: res.state.screenplay.scenes.map((sc) => ({
        ...sc,
        environment: suggestion.biome,
        weather: suggestion.weather,
        requiredVisualAssets: [
          res.state.screenplay.protagonist,
          syncedConfig.worldAssets.companion2D?.name ?? 'Pixel Guide 2D',
          syncedBible.world.architecture,
          syncedBible.world.scultaLandmark,
          suggestion.heldItem,
          ...syncedBible.world.requiredAnimals,
          ...syncedBible.world.requiredProps,
        ],
      })),
    };
    const syncedState = reEvaluateProduction(
      {
        ...res.state,
        storyBible: syncedBible,
        screenplay: syncedScreenplay,
      },
      syncedConfig
    );
    setConfig(syncedConfig);
    setProduction(syncedState);
    setFrame(36);
    showPipelineFeedback(
      `Compiled "${suggestion.title}" (${effectiveDur}s · ${syncedState.screenplay.scenes.length} scenes) into 3D rigs & deterministic code.`
    );

    if (generateMatchingEnv && suggestion.customEnvironmentPrompt) {
      try {
        const envRes = await fetch('/api/ai/environment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: suggestion.customEnvironmentPrompt,
            provider: selectedProvider,
            cliTool: selectedCliTool,
          }),
        });
        const envData = (await envRes.json()) as { environment?: CustomEnvironmentSpec };
        if (envRes.ok && envData.environment) {
          handleApplyCustomEnvironment(envData.environment);
        }
      } catch {
        // non-blocking: story compilation already succeeded
      }
    }
  };

  const handleApproveGate = (stageId: 'idea' | 'screenplay' | 'story_bible') => {
    if (stageId === 'idea') {
      const res = approveIdeaAndGenerate(production, config, { targetDurationSec });
      setConfig(res.nextConfig);
      setProduction(res.state);
      setFrame(36);
      showPipelineFeedback(
        `Idea approved → Auto-generated Story Bible v${res.state.storyBible.version}, ${res.state.screenplay.scenes.length} events, ${res.state.storyBible.characters.length} characters & ${res.state.assets.length} assets!`
      );
      return;
    }
    setProduction((prev) => approveStageGate(prev, stageId, config));
    showPipelineFeedback(`Approved ${stageId.replace('_', ' ')} gate.`);
  };

  const handleRegenerateFromBible = () => {
    const res = regenerateAssetsFromStoryBible(production, config);
    setConfig(res.nextConfig);
    setProduction(res.state);
    showPipelineFeedback(
      `Auto-synced ${res.state.assets.length} assets, ${res.state.storyBible.characters.length} characters & ${res.state.events.length} events from Story Bible v${res.state.storyBible.version}.`
    );
  };

  const handleToggleBibleLock = (locked: boolean) => {
    setProduction((prev) => toggleStoryBibleLock(prev, locked, config));
    showPipelineFeedback(locked ? 'Story Bible locked.' : 'Story Bible unlocked for edits.');
  };

  const handleInjectFault = (fault: QaFaultType) => {
    const res = injectFaultForQA(production, fault, config);
    setConfig(res.nextConfig);
    setProduction(res.state);
    showPipelineFeedback(`Injected QA test fault (${fault.replace(/_/g, ' ')}).`);
  };

  const handleRunAutoFix = () => {
    const res = runAutoFixCycle(production, config);
    setConfig(res.nextConfig);
    setProduction(res.state);
    showPipelineFeedback(
      `Auto-Fix & Regression passed · Score ${res.state.qualityScore.totalScore}/100.`
    );
  };

  const handleCaptureFrameQa = () => {
    if (!webglCanvasRef.current) return;
    const sample = captureFrameEvidenceFromCanvas(webglCanvasRef.current, frame, config);
    if (sample) {
      setProduction((prev) => recordFrameEvidence(prev, sample, config));
      showPipelineFeedback(
        `Captured Frame #${frame} Pixel QA (Contrast ${sample.centerSubjectContrast}%, Luma ${sample.meanLuminance}).`
      );
    }
  };

  const handleCaptureContactSheet = async () => {
    if (!webglCanvasRef.current || isCapturingSheet) return;
    setIsPlaying(false);
    stopAudioPreview();
    setIsCapturingSheet(true);
    setSheetProgress(0);
    try {
      const report = await captureContactSheetQa({
        canvas: webglCanvasRef.current,
        config,
        seekFrame: (f) => setFrame(f),
        restoreFrame: frame,
        onProgress: (pct) => setSheetProgress(pct),
      });
      setContactSheet(report);
      showPipelineFeedback(
        report.gatePassed
          ? `Contact Sheet PASS · MAD ${report.lastFrameMad.toFixed(1)}, Osc ${report.maxOsc.toFixed(3)}`
          : `Contact Sheet ALERT · ${report.summary}`
      );
    } catch (err) {
      showPipelineFeedback(
        `Contact sheet failed: ${err instanceof Error ? err.message : 'Canvas error'}`
      );
    } finally {
      setIsCapturingSheet(false);
    }
  };

  const handleRunSpliceReview = async () => {
    if (isRunningSpliceReview) return;
    setIsRunningSpliceReview(true);
    try {
      const res = await fetch('/api/qa/splice-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: config.title,
          scenes: production.screenplay.scenes,
          contactSheetReport: contactSheet,
          collisionViolations: production.collisionViolations.length,
          provider: selectedProvider,
          cliTool: selectedCliTool,
        }),
      });
      const data = (await res.json()) as { report?: SpliceReviewReport; error?: string };
      if (res.ok && data.report) {
        setSpliceReview(data.report);
        showPipelineFeedback(
          `4-Agent Splice Audit complete · Score ${data.report.overallScore}/100 (${data.report.providerUsed}).`
        );
      } else {
        showPipelineFeedback(data.error || 'Splice review failed.');
      }
    } catch (err) {
      showPipelineFeedback(
        `Splice review error: ${err instanceof Error ? err.message : 'Network error'}`
      );
    } finally {
      setIsRunningSpliceReview(false);
    }
  };

  const handleSaveCheckpoint = () => {
    setProduction((prev) => {
      const next = createCheckpoint(prev, config);
      showPipelineFeedback(`Saved checkpoint #${next.checkpoints.length}.`);
      return next;
    });
  };

  const handleRollbackCheckpoint = (checkpointId: string) => {
    const res = rollbackToCheckpoint(production, checkpointId, config);
    setConfig(res.nextConfig);
    setProduction(res.state);
    showPipelineFeedback(`Rolled back to checkpoint ${checkpointId}.`);
  };

  const handleChangeEmotion = (nextEmotion: VoiceEmotion) => {
    const preset = VOICE_EMOTION_PRESETS[nextEmotion];
    setVoiceErrorMessage(null);
    setConfig((prev) => ({
      ...prev,
      roblox: {
        ...prev.roblox,
        face: preset.recommendedFace,
      },
      chatterbox: {
        ...prev.chatterbox,
        emotion: nextEmotion,
        exaggeration: preset.exaggeration,
        cfgWeight: preset.cfgWeight,
        speed: preset.speed,
        pitchShift: preset.pitchShift,
      },
    }));
  };

  const handleDownloadWav = () => {
    const activeEmotion = config.chatterbox.emotion ?? 'excited';
    const durationSec = config.durationInFrames / config.fps;
    const wavBuf =
      generatedWav ??
      synthesizeDeterministicWav(
        config.wordTimings,
        config.chatterbox,
        config.weather.type,
        durationSec,
        config.seed
      );
    const blob = new Blob([wavBuf], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voxeldrama-${activeEmotion}-seed-${config.seed}.wav`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // AUTO MODE: One-click Generate All Story Bible Scene Audios & Concatenate Master WAV
  const handleGenerateAllAudio = async (
    autoPlay = true,
    stateOverride?: ProductionState,
    configOverride?: VideoCompositionConfig
  ): Promise<{
    ok: boolean;
    wavBuffer?: ArrayBuffer;
    nextConfig?: VideoCompositionConfig;
    trackCount?: number;
    durationSec?: number;
    error?: string;
  }> => {
    const targetProduction = stateOverride ?? production;
    const targetConfig = configOverride ?? config;

    const scenesPayload = targetProduction.screenplay.scenes
      .filter((s) => s.dialogue.trim().length >= 2)
      .map((s) => ({
        sceneId: s.sceneId,
        sceneTitle: s.sceneTitle,
        dialogue: s.dialogue.trim(),
        emotion: inferEmotionFromBible(s.characterEmotionalState),
      }));

    if (scenesPayload.length === 0) {
      const msg = 'No Story Bible scenes with dialogue found to synthesize.';
      setVoiceErrorMessage(msg);
      return { ok: false, error: msg };
    }

    const bibleVoiceProfile =
      targetProduction.storyBible.characters[0]?.voiceProfile || targetConfig.chatterbox.voiceProfile;
    const bibleEmotion = inferEmotionFromBible(
      targetProduction.storyBible.audio.dialogueDelivery || scenesPayload[0].emotion
    );
    const emotionPreset = VOICE_EMOTION_PRESETS[bibleEmotion];

    setVoiceMode('auto');
    setIsPlaying(false);
    stopAudioPreview();
    setVoiceErrorMessage(null);
    setIsRegeneratingPreview(true);
    setVoiceStatusMessage(
      `Synthesizing all ${scenesPayload.length} Story Bible scenes via ${
        ttsEngine === 'piper' ? 'Local Piper ONNX' : 'Google TTS (Gemini 3.8)'
      }...`
    );

    try {
      const res = await fetch('/api/tts/generate-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenes: scenesPayload,
          voiceProfile: bibleVoiceProfile,
          fps: targetConfig.fps,
          seed: targetConfig.seed,
          exaggeration: emotionPreset.exaggeration,
          localEngine: ttsEngine,
          targetDurationSec: targetConfig.targetDurationSec ?? targetDurationSec,
        }),
      });

      const data = await parseJsonResponse(res);
      if (!res.ok) {
        const msg =
          (typeof data.error === 'string' && data.error) ||
          'Auto Story Bible audio generation failed.';
        setVoiceErrorMessage(msg);
        setVoiceStatusMessage(null);
        return { ok: false, error: msg };
      }

      if (typeof data.audioBase64 !== 'string' || data.audioBase64.length === 0) {
        const msg = 'Local TTS server returned empty audio payload.';
        setVoiceErrorMessage(msg);
        setVoiceStatusMessage(null);
        return { ok: false, error: msg };
      }

      const masterWav = base64ToArrayBuffer(data.audioBase64);
      setGeneratedWav(masterWav);
      const masterUrl = URL.createObjectURL(new Blob([masterWav], { type: 'audio/wav' }));
      setGeneratedAudioUrl(masterUrl);

      const tracks: GeneratedSceneAudioTrack[] = Array.isArray(data.sceneTracks)
        ? data.sceneTracks.map(
            (t: {
              sceneId: string;
              sceneTitle: string;
              emotion: string;
              durationSec: number;
              startSec: number;
              audioBase64: string;
            }) => {
              const clipBuf = base64ToArrayBuffer(t.audioBase64);
              const clipUrl = URL.createObjectURL(new Blob([clipBuf], { type: 'audio/wav' }));
              return {
                sceneId: t.sceneId,
                sceneTitle: t.sceneTitle,
                emotion: inferEmotionFromBible(t.emotion),
                durationSec: Number(t.durationSec) || 0,
                startSec: Number(t.startSec) || 0,
                audioUrl: clipUrl,
              };
            }
          )
        : [];
      setSceneTracks(tracks);

      const combinedScript = scenesPayload.map((s) => s.dialogue).join(' ');
      const alignedWords = Array.isArray(data.wordTimings)
        ? data.wordTimings
        : alignTranscriptDeterministic(
            combinedScript,
            targetConfig.fps,
            emotionPreset.speed,
            targetConfig.seed
          );
      const nextDuration = Math.max(
        getRecommendedDurationFrames(alignedWords, targetConfig.fps),
        Math.ceil((Number(data.durationSec) || 4) * targetConfig.fps) + 12
      );

      const updatedConfig: VideoCompositionConfig = {
        ...targetConfig,
        script: combinedScript,
        wordTimings: alignedWords,
        durationInFrames: nextDuration,
        roblox: {
          ...targetConfig.roblox,
          face: emotionPreset.recommendedFace,
        },
        chatterbox: {
          ...targetConfig.chatterbox,
          voiceProfile: bibleVoiceProfile as VideoCompositionConfig['chatterbox']['voiceProfile'],
          emotion: bibleEmotion,
          exaggeration: emotionPreset.exaggeration,
          cfgWeight: emotionPreset.cfgWeight,
          speed: emotionPreset.speed,
          pitchShift: emotionPreset.pitchShift,
        },
      };

      setConfig(updatedConfig);

      setVoiceStatusMessage(
        (typeof data.message === 'string' && data.message) ||
          `Generated ${tracks.length} Story Bible tracks (${data.durationSec}s master WAV).`
      );
      setFrame(0);
      setAudioEnabled(true);
      if (autoPlay) {
        setIsPlaying(true);
        startAudioPreview(0, masterWav);
      }
      return {
        ok: true,
        wavBuffer: masterWav,
        nextConfig: updatedConfig,
        trackCount: tracks.length,
        durationSec: Number(data.durationSec) || 0,
      };
    } catch (err) {
      const msg = `Unable to reach TTS service: ${err instanceof Error ? err.message : 'Network error'}`;
      setVoiceErrorMessage(msg);
      setVoiceStatusMessage(null);
      return { ok: false, error: msg };
    } finally {
      setIsRegeneratingPreview(false);
    }
  };

  // MANUAL POPUP MODE: Generate single custom voiceover with manual emotion & prosody
  const handleGenerateManualVoice = async (autoPlay = true) => {
    const trimmed = config.script.trim();
    if (trimmed.length < 3) {
      setVoiceErrorMessage('Enter at least 3 characters of narration script before generating.');
      return;
    }

    const activeEmotion = config.chatterbox.emotion ?? 'excited';
    const emotionLabel = VOICE_EMOTION_PRESETS[activeEmotion].shortLabel;

    setVoiceMode('manual');
    setIsPlaying(false);
    stopAudioPreview();
    setVoiceErrorMessage(null);
    setIsRegeneratingPreview(true);
    setVoiceStatusMessage(`Synthesizing ${emotionLabel} manual voiceover...`);

    try {
      const ttsRes = await fetch('/api/tts/chatterbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: trimmed,
          ...config.chatterbox,
          emotion: activeEmotion,
          fps: config.fps,
          seed: config.seed,
          localEngine: ttsEngine,
        }),
      });

      const ttsData = await parseJsonResponse(ttsRes);
      if (!ttsRes.ok) {
        setVoiceErrorMessage(
          (typeof ttsData.error === 'string' && ttsData.error) ||
            'Manual voiceover generation failed.'
        );
        setVoiceStatusMessage(null);
        return;
      }

      if (typeof ttsData.audioBase64 !== 'string' || ttsData.audioBase64.length === 0) {
        setVoiceErrorMessage('Voice server returned empty audio payload.');
        setVoiceStatusMessage(null);
        return;
      }

      const freshWav = base64ToArrayBuffer(ttsData.audioBase64);
      setGeneratedWav(freshWav);
      const blobUrl = URL.createObjectURL(new Blob([freshWav], { type: 'audio/wav' }));
      setGeneratedAudioUrl(blobUrl);
      setSceneTracks([]);

      const alignedWords = Array.isArray(ttsData.wordTimings)
        ? ttsData.wordTimings
        : alignTranscriptDeterministic(trimmed, config.fps, config.chatterbox.speed, config.seed);
      const nextDuration = Math.max(
        getRecommendedDurationFrames(alignedWords, config.fps),
        Math.ceil((Number(ttsData.durationSec) || 4) * config.fps) + 12
      );

      setConfig((prev) => ({
        ...prev,
        wordTimings: alignedWords,
        durationInFrames: nextDuration,
      }));

      setVoiceStatusMessage(
        (typeof ttsData.message === 'string' && ttsData.message) ||
          `Generated ${emotionLabel} manual voiceover (${ttsData.durationSec}s · ${ttsData.engine}).`
      );

      setFrame(0);
      setAudioEnabled(true);
      if (autoPlay) {
        setIsPlaying(true);
        startAudioPreview(0, freshWav);
      }
    } catch (err) {
      setVoiceErrorMessage(
        `Network error reaching TTS service: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
      setVoiceStatusMessage(null);
    } finally {
      setIsRegeneratingPreview(false);
    }
  };

  const handleRenderSingle = async (
    ratio: AspectRatio,
    highRes: boolean,
    configOverride?: VideoCompositionConfig,
    wavOverride?: ArrayBuffer | null
  ): Promise<{ ok: boolean; artifact?: ExportedArtifact; error?: string }> => {
    const activeConfig = configOverride ?? config;
    if (!webglCanvasRef.current || isExporting) {
      return { ok: false, error: '3D canvas is not ready or an export is already running.' };
    }
    setIsPlaying(false);
    stopAudioPreview();
    setExportError(null);

    const prevRatio = activeConfig.aspectRatio;
    if (prevRatio !== ratio) {
      setConfig((prev) => ({ ...prev, aspectRatio: ratio }));
      await new Promise((r) => setTimeout(r, 140));
    }

    setIsExporting(true);
    setExportProgress({
      frame: 0,
      total: Math.min(activeConfig.durationInFrames, activeConfig.fps * 60),
    });
    try {
      const artifact = await renderDeterministicVideo({
        webglCanvas: webglCanvasRef.current,
        config: { ...activeConfig, aspectRatio: ratio },
        aspectRatio: ratio,
        highRes,
        audioWavBuffer: wavOverride ?? generatedWav,
        setFrame: (f) => setFrame(f),
        onProgress: (f, total) => setExportProgress({ frame: f, total }),
      });
      setArtifacts((prev) => [artifact, ...prev]);
      return { ok: true, artifact };
    } catch (err) {
      const msg = `Render failed: ${err instanceof Error ? err.message : 'Browser MediaRecorder error.'}`;
      setExportError(msg);
      return { ok: false, error: msg };
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const handleRenderBoth = async (highRes: boolean) => {
    await handleRenderSingle('9:16', highRes);
    await handleRenderSingle('16:9', highRes);
  };

  // FULL AUTOMATED PIPELINE: Story -> Deterministic Code & 16 QA Gates -> Neural Voices -> WebM Video -> Optional Publish
  const handleFullAutomatedRun = async (
    options: FullAutoRunOptions,
    storyPromptOverride?: string
  ) => {
    if (autoRunState.isRunning) return;

    const makeSteps = (
      compile: [FullAutoRunState['steps'][number]['status'], string],
      qa: [FullAutoRunState['steps'][number]['status'], string],
      voice: [FullAutoRunState['steps'][number]['status'], string],
      render: [FullAutoRunState['steps'][number]['status'], string]
    ): FullAutoRunState['steps'] => [
      { id: 'compile', label: '1. Story → Code & 3D Scene', status: compile[0], detail: compile[1] },
      { id: 'qa', label: '2. 16-Gate QA & Auto-Fix', status: qa[0], detail: qa[1] },
      { id: 'voice', label: '3. Scene Voice Synthesis', status: voice[0], detail: voice[1] },
      { id: 'render', label: '4. Deterministic Render & Ship', status: render[0], detail: render[1] },
    ];

    setAutoRunState({
      isRunning: true,
      summary: null,
      error: null,
      steps: makeSteps(
        ['running', 'Compiling story into StoryTimeline.ts, Story Bible, and 3D rigs...'],
        ['pending', 'Waiting for story compilation'],
        [options.generateVoice ? 'pending' : 'skipped', options.generateVoice ? 'Queued Local Piper Neural TTS' : 'Disabled in options'],
        [options.renderVideo || options.autoPublish ? 'pending' : 'skipped', options.renderVideo ? `Queued ${config.aspectRatio} WebM render` : 'Disabled in options']
      ),
    });

    // Step 1: Compile Story -> Deterministic Code & 3D Scene
    const isSameStoryAsCurrent =
      !storyPromptOverride ||
      storyPromptOverride.trim() === production.idea.rawIdea.trim();
    const preservedTitle = isSameStoryAsCurrent && config.title.trim().length >= 3 ? config.title : null;
    const autoRes = runAutonomousPipeline(production, config, storyPromptOverride, {
      targetDurationSec,
    });
    let latestState = autoRes.state;
    let latestConfig: VideoCompositionConfig = preservedTitle
      ? { ...autoRes.nextConfig, title: preservedTitle }
      : autoRes.nextConfig;
    const seedHash = hashCompositionSeed(latestConfig);
    setConfig(latestConfig);
    setProduction(latestState);
    setFrame(36);

    // Step 2: Verify 16 QA Gates & Auto-Fix if needed
    if (latestState.releaseReport.blockingFailures.length > 0) {
      const fixed = runAutoFixCycle(latestState, latestConfig);
      latestState = fixed.state;
      latestConfig = fixed.nextConfig;
      setConfig(latestConfig);
      setProduction(latestState);
    }

    const compileMsg = `Compiled ${latestState.screenplay.scenes.length} scenes · Seed #${seedHash}`;
    const qaMsg = `Score ${latestState.qualityScore.totalScore}/100 · ${latestState.releaseStatus}`;

    setAutoRunState((prev) => ({
      ...prev,
      steps: makeSteps(
        ['done', compileMsg],
        ['done', qaMsg],
        [
          options.generateVoice ? 'running' : 'skipped',
          options.generateVoice
            ? `Synthesizing ${latestState.screenplay.scenes.length} scene voices via Local Piper ONNX...`
            : 'Skipped (voice toggle off)',
        ],
        [
          options.renderVideo || options.autoPublish ? 'pending' : 'skipped',
          options.renderVideo ? `Queued ${latestConfig.aspectRatio} WebM render` : 'Skipped',
        ]
      ),
    }));

    // Step 3: Synthesize All Scene Voices (if enabled)
    let masterWav: ArrayBuffer | null = generatedWav;
    let voiceDetail = 'Skipped (voice toggle off)';
    let voiceStatus: 'done' | 'skipped' | 'error' = 'skipped';

    if (options.generateVoice) {
      const voiceRes = await handleGenerateAllAudio(false, latestState, latestConfig);
      if (voiceRes.ok && voiceRes.wavBuffer && voiceRes.nextConfig) {
        masterWav = voiceRes.wavBuffer;
        latestConfig = voiceRes.nextConfig;
        voiceStatus = 'done';
        voiceDetail = `Generated ${voiceRes.trackCount ?? 3} scene tracks (${voiceRes.durationSec ?? 0}s WAV)`;
      } else {
        voiceStatus = 'error';
        voiceDetail = voiceRes.error || 'Voice synthesis failed';
        setAutoRunState({
          isRunning: false,
          summary: null,
          error: voiceDetail,
          steps: makeSteps(
            ['done', compileMsg],
            ['done', qaMsg],
            ['error', voiceDetail],
            ['skipped', 'Halted after voice error']
          ),
        });
        return;
      }
    }

    // Step 4: Render Deterministic WebM Video & Optional Auto-Publish
    let renderStatus: 'done' | 'skipped' | 'error' = 'skipped';
    let renderDetail = 'Skipped (render toggle off)';

    if (options.renderVideo || options.autoPublish) {
      setAutoRunState((prev) => ({
        ...prev,
        steps: makeSteps(
          ['done', compileMsg],
          ['done', qaMsg],
          [voiceStatus, voiceDetail],
          ['running', options.renderVideo ? `Encoding deterministic ${latestConfig.aspectRatio} WebM...` : 'Dispatching publish queue...']
        ),
      }));

      const renderNotes: string[] = [];

      if (options.renderVideo) {
        await new Promise((r) => setTimeout(r, 180));
        const renderRes = await handleRenderSingle(
          latestConfig.aspectRatio,
          false,
          latestConfig,
          masterWav
        );
        if (!renderRes.ok || !renderRes.artifact) {
          const errMsg = renderRes.error || 'Deterministic WebM render failed.';
          setAutoRunState({
            isRunning: false,
            summary: null,
            error: errMsg,
            steps: makeSteps(
              ['done', compileMsg],
              ['done', qaMsg],
              [voiceStatus, voiceDetail],
              ['error', errMsg]
            ),
          });
          return;
        }
        renderNotes.push(
          `Rendered ${renderRes.artifact.fileName} (${Math.round(renderRes.artifact.sizeBytes / 1024)} KB)`
        );
      }

      if (options.autoPublish && latestState.releaseStatus === 'RELEASE_APPROVED') {
        try {
          const durSec = Number((latestConfig.durationInFrames / latestConfig.fps).toFixed(1));
          const payload = {
            title: latestConfig.title,
            description: `Generated automatically in Voxel Drama Studio (Seed #${seedHash}).`,
            hashtags: ['#VoxelDrama', '#Shorts', '#Remotion'],
            aspectRatio: latestConfig.aspectRatio,
            privacy: 'public',
            seedHash,
            durationSec: durSec,
          };
          await Promise.all([
            fetch('/api/publish/tiktok', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...payload, aspectRatio: '9:16' }),
            }),
            fetch('/api/publish/youtube', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            }),
          ]);
          await fetchPipelineState();
          renderNotes.push('Queued TikTok & YouTube Shorts');
        } catch {
          renderNotes.push('Publish queue skipped (network error)');
        }
      }

      renderStatus = 'done';
      renderDetail = renderNotes.join(' · ') || 'Completed';
    }

    const finalSeedHash = hashCompositionSeed(latestConfig);
    setAutoRunState({
      isRunning: false,
      summary: `Automated run complete (Seed #${finalSeedHash}).`,
      error: null,
      steps: makeSteps(
        ['done', compileMsg],
        ['done', qaMsg],
        [voiceStatus, voiceDetail],
        [renderStatus, renderDetail]
      ),
    });

    showPipelineFeedback(`Full automated run complete · Seed #${finalSeedHash}.`);
    setFrame(0);
    setAudioEnabled(true);
    setIsPlaying(true);
    startAudioPreview(0, masterWav);
  };

  const handleAddArtifact = (artifact: ExportedArtifact) => {
    setArtifacts((prev) => [artifact, ...prev.filter((a) => a.id !== artifact.id)]);
    showPipelineFeedback(`Saved deterministic ${artifact.format?.toUpperCase() ?? 'VIDEO'} artifact (${artifact.fileName}).`);
  };

  const getMasterAudioBase64 = useCallback(() => {
    if (!generatedWav) return null;
    try {
      return arrayBufferToBase64(generatedWav);
    } catch {
      return null;
    }
  }, [generatedWav]);

  const handleRemoveArtifact = (id: string) => {
    setArtifacts((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target && target.blobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.blobUrl);
      }
      return prev.filter((a) => a.id !== id);
    });
  };

  const pipelineSectionLabels: Record<PipelineSection, string> = {
    gates: 'Gates',
    assets: 'Asset Generation',
    voice: 'Voice & Audio',
    qa: 'QA & Audit',
    export: 'Export & Publish',
  };

  return (
    <div className="flex min-h-screen lg:h-screen flex-col lg:overflow-hidden bg-[#0B0D12] text-[#F1F5F9]">
      {/* Minimal 3-Zone Top Header — No Redundant Menus */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-6 border-b border-white/10 bg-[#0F1219] px-4 sm:px-5">
        <span className="text-sm font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Voxel Drama Studio
        </span>

        <p className="hidden sm:block text-xs text-slate-400 truncate">
          {activeModule === 'story_auto'
            ? 'Story & Auto'
            : `Pipeline / ${pipelineSectionLabels[pipelineSection]}`}
        </p>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            data-testid="header-primary-cta"
            onClick={() => {
              if (activeModule === 'story_auto') {
                setActiveModule('pipeline');
              } else {
                setPipelineSection('export');
              }
            }}
            className="rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            {activeModule === 'story_auto' ? 'Open Pipeline' : 'Export Video'}
          </button>
        </div>
      </header>

      {/* Main 3-Pane Workspace: Left Modules Sidebar + Center 3D Stage + Right Active Module */}
      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row lg:overflow-hidden">
        <StudioSidebar
          activeModule={activeModule}
          onSelectModule={setActiveModule}
          config={config}
          production={production}
          targetDurationSec={targetDurationSec}
        />

        <main className="flex flex-1 flex-col lg:min-h-0 lg:flex-row lg:overflow-hidden min-w-0">
          <StageViewport
            config={config}
            frame={frame}
            isPlaying={isPlaying}
            playbackRate={playbackRate}
            audioEnabled={audioEnabled}
            isExporting={isExporting}
            isRegeneratingPreview={isRegeneratingPreview}
            voiceMode={voiceMode}
            voiceStatusMessage={voiceStatusMessage}
            voiceErrorMessage={voiceErrorMessage}
            exportProgress={exportProgress}
            canUndo={pastConfigs.length > 0}
            canRedo={futureConfigs.length > 0}
            onSetFrame={handleSetFrame}
            onTogglePlay={handleTogglePlay}
            onChangePlaybackRate={setPlaybackRate}
            onToggleAudio={() => {
              setAudioEnabled((prev) => {
                const next = !prev;
                if (!next) stopAudioPreview();
                return next;
              });
            }}
            onChangeAspectRatio={(aspectRatio) =>
              setConfig((prev) => ({
                ...prev,
                aspectRatio,
                showSafeZones: aspectRatio === '9:16',
              }))
            }
            onChangeTemplateStyle={handleChangeTemplateStyle}
            onToggleSafeZones={() =>
              setConfig((prev) => ({ ...prev, showSafeZones: !prev.showSafeZones }))
            }
            onGenerateAllAudio={() => handleGenerateAllAudio(true)}
            onOpenManualVoice={() => {
              setVoiceMode('manual');
              setManualVoiceOpen(true);
            }}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onOpenShortcuts={() => setShortcutsOpen(true)}
            onCanvasReady={(canvas) => {
              webglCanvasRef.current = canvas;
            }}
            isSoftwareGl={isSoftwareGl}
          />

          {/* Docked Right Active Module Panel */}
          <aside
            aria-label="Active Module Workspace"
            className="w-full shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#131720] lg:w-[420px] xl:w-[450px] lg:h-full lg:overflow-hidden"
          >
            {activeModule === 'story_auto' ? (
              <StoryStudioView
                state={production}
                config={config}
                ideaInput={ideaInput}
                manualScriptInput={manualScriptInput}
                autoRunState={autoRunState}
                automationOptions={automationOptions}
                providerStatus={providerStatus}
                selectedProvider={selectedProvider}
                selectedCliTool={selectedCliTool}
                targetDurationSec={targetDurationSec}
                actionFeedback={pipelineFeedback}
                onChangeAutomationOptions={setAutomationOptions}
                onChangeMode={handleChangeMode}
                onChangeRealism={handleChangeRealism}
                onChangeProvider={setSelectedProvider}
                onChangeCliTool={setSelectedCliTool}
                onChangeTargetDurationSec={setTargetDurationSec}
                onChangeTemplateStyle={handleChangeTemplateStyle}
                onChangeRickClipsClip={handleChangeRickClipsClip}
                onChangeIdeaInput={setIdeaInput}
                onChangeManualScriptInput={setManualScriptInput}
                onSubmitIdea={handleSubmitIdea}
                onApproveGate={handleApproveGate}
                onSubmitManualScreenplay={handleSubmitManualScreenplay}
                onApplySuggestion={handleApplyStorySuggestion}
                onRunFullAutomated={(opts, promptOverride) => {
                  void handleFullAutomatedRun(opts, promptOverride);
                }}
                onToggleBibleLock={handleToggleBibleLock}
                onOpenPipeline={() => setActiveModule('pipeline')}
              />
            ) : (
              <ProductionDashboard
                activeSection={pipelineSection}
                onChangeSection={setPipelineSection}
                state={production}
                config={config}
                serviceStatus={serviceStatus}
                actionFeedback={pipelineFeedback}
                autoRunState={autoRunState}
                automationOptions={automationOptions}
                voiceMode={voiceMode}
                onChangeVoiceMode={setVoiceMode}
                onOpenManualVoiceModal={() => {
                  setVoiceMode('manual');
                  setManualVoiceOpen(true);
                }}
                generatedAudioUrl={generatedAudioUrl}
                sceneTracks={sceneTracks}
                isRegeneratingVoice={isRegeneratingPreview}
                voiceStatusMessage={voiceStatusMessage}
                voiceErrorMessage={voiceErrorMessage}
                currentFrame={frame}
                onGenerateAllAudio={() => handleGenerateAllAudio(true)}
                onSeekFrame={handleSetFrame}
                onPreviewAudio={() => startAudioPreview(0)}
                onDownloadWav={handleDownloadWav}
                contactSheet={contactSheet}
                isCapturingSheet={isCapturingSheet}
                sheetProgress={sheetProgress}
                spliceReview={spliceReview}
                isRunningSpliceReview={isRunningSpliceReview}
                isExporting={isExporting}
                exportProgress={exportProgress}
                exportError={exportError}
                hasMasterAudio={Boolean(generatedWav)}
                getMasterAudioBase64={getMasterAudioBase64}
                artifacts={artifacts}
                publishJobs={publishJobs}
                onRenderSingle={(ratio, highRes) => {
                  void handleRenderSingle(ratio, highRes);
                }}
                onRenderBoth={handleRenderBoth}
                onAddArtifact={handleAddArtifact}
                onRemoveArtifact={handleRemoveArtifact}
                onRefreshPublishJobs={fetchPipelineState}
                customEnvironments={customEnvironments}
                onSelectPreset={handleSelectPreset}
                onSelectCustomEnvironment={handleSelectCustomEnvironment}
                onOpenCustomEnvModal={() => setCustomEnvModalOpen(true)}
                onClearCustomEnvironment={handleClearCustomEnvironment}
                onBindGlbToStage={handleBindGlbToStage}
                onClearStageGlb={handleClearStageGlb}
                onResetPreset={handleResetCurrentPreset}
                onRunFullAutomated={(opts) => {
                  void handleFullAutomatedRun(opts, ideaInput);
                }}
                onApproveGate={handleApproveGate}
                onRegenerateFromBible={handleRegenerateFromBible}
                onInjectFault={handleInjectFault}
                onRunAutoFix={handleRunAutoFix}
                onCaptureFrameQa={handleCaptureFrameQa}
                onCaptureContactSheet={handleCaptureContactSheet}
                onRunSpliceReview={handleRunSpliceReview}
                onSaveCheckpoint={handleSaveCheckpoint}
                onRollbackCheckpoint={handleRollbackCheckpoint}
                onChangeConfig={setConfig}
                onBackToStory={() => setActiveModule('story_auto')}
              />
            )}
          </aside>
        </main>
      </div>

      {/* Custom 3D Environment Prompt Generator Modal */}
      <CustomEnvironmentModal
        open={customEnvModalOpen}
        onClose={() => setCustomEnvModalOpen(false)}
        activeEnvironment={config.customEnvironment}
        savedEnvironments={customEnvironments}
        providerStatus={providerStatus}
        selectedProvider={selectedProvider}
        selectedCliTool={selectedCliTool}
        onChangeProvider={setSelectedProvider}
        onChangeCliTool={setSelectedCliTool}
        onApplyEnvironment={handleApplyCustomEnvironment}
        onDeleteEnvironment={handleDeleteCustomEnvironment}
        onClearEnvironment={handleClearCustomEnvironment}
      />

      {/* Manual Voice & Character Emotion Popup Modal */}
      <ManualVoiceModal
        open={manualVoiceOpen}
        onClose={() => setManualVoiceOpen(false)}
        config={config}
        serviceStatus={serviceStatus}
        ttsEngine={ttsEngine}
        onChangeTtsEngine={setTtsEngine}
        generatedAudioUrl={generatedAudioUrl}
        isGenerating={isRegeneratingPreview}
        statusMessage={voiceStatusMessage}
        errorMessage={voiceErrorMessage}
        onChange={setConfig}
        onChangeEmotion={handleChangeEmotion}
        onGenerateManual={() => handleGenerateManualVoice(true)}
        onPreviewAudio={() => startAudioPreview(0)}
        onDownloadWav={handleDownloadWav}
      />

      {/* Keyboard Shortcuts Reference Modal */}
      <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
