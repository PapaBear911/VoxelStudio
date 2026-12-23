import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Loader2,
  Music,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import type {
  CaptionStyle,
  GeneratedSceneAudioTrack,
  GeneratedScoreResult,
  PipelineServiceStatus,
  VideoCompositionConfig,
  VoiceEmotion,
  VoiceGenerationMode,
} from '../../types/studio';
import type { ProductionState, ScreenplayScene, StoryBible } from '../../types/pipeline';
import { VOICE_EMOTION_PRESETS } from '../../engine/ttsAndWhisper';
import { buildMusicalScoreBlueprint } from '../../engine/filmCrewAgents';

interface VoiceCaptionsPanelProps {
  config: VideoCompositionConfig;
  productionState: ProductionState;
  storyBible: StoryBible;
  scenes: ScreenplayScene[];
  serviceStatus: PipelineServiceStatus;
  voiceMode: VoiceGenerationMode;
  onChangeVoiceMode: (mode: VoiceGenerationMode) => void;
  onOpenManualModal: () => void;
  generatedAudioUrl: string | null;
  getMasterAudioBase64?: () => string | null;
  sceneTracks: GeneratedSceneAudioTrack[];
  isRegenerating: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  currentFrame: number;
  onChange: (updater: (prev: VideoCompositionConfig) => VideoCompositionConfig) => void;
  onGenerateAllAudio: () => void;
  onSeekFrame: (frame: number) => void;
  onPreviewAudio: () => void;
  onDownloadWav: () => void;
}

const VALID_EMOTIONS = new Set<VoiceEmotion>([
  'excited',
  'epic',
  'happy',
  'dramatic',
  'shocked',
  'calm',
]);

function normalizeSceneEmotion(raw: string): VoiceEmotion {
  const lower = raw.toLowerCase() as VoiceEmotion;
  return VALID_EMOTIONS.has(lower) ? lower : 'excited';
}

export const VoiceCaptionsPanel: React.FC<VoiceCaptionsPanelProps> = ({
  config,
  productionState,
  storyBible,
  scenes,
  serviceStatus,
  voiceMode,
  onChangeVoiceMode,
  onOpenManualModal,
  generatedAudioUrl,
  getMasterAudioBase64,
  sceneTracks,
  isRegenerating,
  statusMessage,
  errorMessage,
  currentFrame,
  onChange,
  onGenerateAllAudio,
  onSeekFrame,
  onPreviewAudio,
  onDownloadWav,
}) => {
  const [isGeneratingScore, setIsGeneratingScore] = useState(false);
  const [scoreResult, setScoreResult] = useState<GeneratedScoreResult | null>(null);
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [captionExportError, setCaptionExportError] = useState<string | null>(null);

  const activeEmotion = config.chatterbox.emotion ?? 'excited';
  const activeEmotionMeta = VOICE_EMOTION_PRESETS[activeEmotion];
  const bibleVoiceProfile = storyBible.characters[0]?.voiceProfile || config.chatterbox.voiceProfile;
  const scoreBlueprint = useMemo(
    () => buildMusicalScoreBlueprint(productionState, config),
    [productionState, config]
  );

  const handleGenerateLocalScore = async () => {
    setIsGeneratingScore(true);
    setScoreError(null);
    try {
      const voiceBase64 = getMasterAudioBase64 ? getMasterAudioBase64() : null;
      const res = await fetch('/api/audio/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config,
          state: productionState,
          durationSec: Math.max(3, Math.round(config.durationInFrames / config.fps)),
          voiceAudioBase64: voiceBase64 || undefined,
          requestLyriaFallback: false,
        }),
      });
      const data = (await res.json()) as { score?: GeneratedScoreResult; error?: string };
      if (!res.ok || !data.score) {
        setScoreError(data.error || 'Unable to synthesize local musical score.');
        return;
      }
      setScoreResult(data.score);
    } catch (err) {
      setScoreError(err instanceof Error ? err.message : 'Score synthesis request failed.');
    } finally {
      setIsGeneratingScore(false);
    }
  };

  const handleExportCaptions = async (format: 'srt' | 'ass') => {
    setCaptionExportError(null);
    try {
      const res = await fetch('/api/captions/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordTimings: config.wordTimings,
          aspectRatio: config.aspectRatio,
          title: config.title,
        }),
      });
      const data = (await res.json()) as { srt?: string; ass?: string; error?: string };
      if (!res.ok) {
        setCaptionExportError(data.error || 'Caption export failed.');
        return;
      }
      const content = format === 'srt' ? data.srt : data.ass;
      if (!content) return;
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${config.id}-captions.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setCaptionExportError(err instanceof Error ? err.message : 'Caption export failed.');
    }
  };

  const toggleWordEmphasis = (id: string) => {
    onChange((prev) => ({
      ...prev,
      wordTimings: prev.wordTimings.map((w) =>
        w.id === id ? { ...w, emphasis: !w.emphasis } : w
      ),
    }));
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto p-4 space-y-5">
      {/* Header + Auto (Story Bible) vs Manual (Popup) Mode Switcher */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Voice & Character Emotion</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Auto-generate every Story Bible scene in one click or fine-tune manually in a popup.
          </p>
        </div>

        {/* Mode Segmented Control */}
        <div
          role="group"
          aria-label="Voice Generation Mode"
          className="grid grid-cols-2 gap-1 rounded-md border border-white/10 bg-[#0F1219] p-1"
        >
          <button
            type="button"
            onClick={() => onChangeVoiceMode('auto')}
            aria-pressed={voiceMode === 'auto'}
            data-testid="voice-mode-auto"
            className={`flex items-center justify-center gap-1.5 rounded px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              voiceMode === 'auto'
                ? 'bg-amber-500 text-[#0B0D12]'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span>Auto (Story Bible)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeVoiceMode('manual');
              onOpenManualModal();
            }}
            aria-pressed={voiceMode === 'manual'}
            data-testid="voice-mode-manual"
            className={`flex items-center justify-center gap-1.5 rounded px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              voiceMode === 'manual'
                ? 'bg-amber-500 text-[#0B0D12]'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>Manual (Popup)</span>
          </button>
        </div>

        {/* Clean Unboxed TTS/STT Engine Readiness */}
        <div className="rounded-md border border-white/10 bg-[#141822] px-3 py-2 text-[11px] text-slate-300 space-y-1">
          <div className="flex items-center justify-between">
            <span>Google TTS Primary (Gemini 3.8 Lite)</span>
            <span
              data-testid="gemini-tts-status"
              className={
                serviceStatus.geminiTtsReady
                  ? 'text-emerald-400 font-medium'
                  : 'text-amber-300'
              }
            >
              {serviceStatus.geminiTtsReady ? 'Active · Primary' : 'API Key Needed'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Local Workspace TTS (Piper ONNX)</span>
            <span
              data-testid="local-piper-status"
              className={serviceStatus.localPiperReady ? 'text-slate-300' : 'text-slate-500'}
            >
              {serviceStatus.localPiperReady ? 'Fallback Ready' : 'Auto-Install On Run'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Word Alignment Sync</span>
            <span className="text-emerald-400">
              {serviceStatus.localFasterWhisperReady ? 'Faster-Whisper INT8' : 'Duration-Synced'}
            </span>
          </div>
        </div>

        {/* AUTO MODE: Story Bible Driven One-Click Generate All Audio */}
        {voiceMode === 'auto' ? (
          <div className="space-y-3" data-testid="voice-auto-panel">
            <div className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">Story Bible Audio Direction</span>
                <span className="font-mono text-[11px] text-amber-400">
                  v{storyBible.version} · {scenes.length} Scenes
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                <span>
                  Voice: <strong className="font-medium text-slate-200">{bibleVoiceProfile}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Delivery:{' '}
                  <strong className="font-medium text-slate-200">
                    {storyBible.audio.dialogueDelivery}
                  </strong>
                </span>
              </div>

              {/* Per-Scene Story Bible Queue */}
              <div className="divide-y divide-white/10 border-t border-white/10 pt-1">
                {scenes.map((sc) => {
                  const emoKey = normalizeSceneEmotion(sc.characterEmotionalState);
                  const emoLabel = VOICE_EMOTION_PRESETS[emoKey].shortLabel;
                  return (
                    <div key={sc.sceneId} className="py-2 space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-slate-100 truncate">
                          {sc.sceneId} · {sc.sceneTitle}
                        </span>
                        <span className="font-mono text-[10px] text-amber-300 shrink-0">
                          {emoLabel}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug text-slate-400 line-clamp-2">
                        “{sc.dialogue}”
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-md border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              >
                {errorMessage}
              </p>
            )}

            {/* Primary One-Click Generate All Audio CTA */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onGenerateAllAudio}
                disabled={isRegenerating}
                data-testid="generate-all-audio-btn"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 py-2.5 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
                <span>
                  {isRegenerating ? 'Generating All Scenes...' : 'Generate All Audio'}
                </span>
              </button>
              <button
                type="button"
                onClick={onPreviewAudio}
                aria-label="Play Master Voiceover"
                className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#181D29] px-3 py-2.5 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={onDownloadWav}
                aria-label="Download Master WAV Audio"
                className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#181D29] px-3 py-2.5 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>WAV</span>
              </button>
            </div>
          </div>
        ) : (
          /* MANUAL MODE SUMMARY + POPUP TRIGGER */
          <div className="space-y-3" data-testid="voice-manual-panel">
            <div className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">Manual Override Settings</span>
                <span className="font-mono text-[11px] text-amber-400">
                  {activeEmotionMeta.shortLabel}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                <span>{config.chatterbox.voiceProfile}</span>
                <span aria-hidden="true">·</span>
                <span>Exag {config.chatterbox.exaggeration.toFixed(2)}</span>
                <span aria-hidden="true">·</span>
                <span>{config.chatterbox.speed.toFixed(2)}x</span>
                <span aria-hidden="true">·</span>
                <span>
                  {config.chatterbox.pitchShift > 0
                    ? `+${config.chatterbox.pitchShift}`
                    : config.chatterbox.pitchShift}{' '}
                  st
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-300 line-clamp-3">
                “{config.script}”
              </p>
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-md border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              >
                {errorMessage}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenManualModal}
                data-testid="open-manual-voice-popup-btn"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 py-2.5 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Open Manual Voice Popup</span>
              </button>
              <button
                type="button"
                onClick={onPreviewAudio}
                aria-label="Play Manual Voiceover"
                className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#181D29] px-3 py-2.5 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={onDownloadWav}
                aria-label="Download Synthesized WAV Audio"
                className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#181D29] px-3 py-2.5 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>WAV</span>
              </button>
            </div>
          </div>
        )}

        {/* Master Audio Player */}
        {generatedAudioUrl && (
          <div className="rounded-md border border-white/10 bg-[#141822] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-200">Master Voiceover Track</span>
              <span className="font-mono text-slate-400 tabular-nums">WAV · Ready</span>
            </div>
            <audio
              controls
              src={generatedAudioUrl}
              aria-label="Master Generated Voiceover Audio"
              className="h-8 w-full"
            />
          </div>
        )}

        {statusMessage && !errorMessage && (
          <p data-testid="voice-panel-status" className="text-xs text-emerald-400">
            {statusMessage}
          </p>
        )}

        {/* Per-Scene Synthesized Tracks from Auto Mode */}
        {sceneTracks.length > 0 && (
          <div className="space-y-2" data-testid="scene-audio-tracks">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-200">
                Scene Audio Clips ({sceneTracks.length})
              </h3>
              <span className="text-[11px] text-slate-400">Click scene to jump</span>
            </div>
            <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
              {sceneTracks.map((track) => (
                <div key={track.sceneId} className="p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onSeekFrame(Math.round(track.startSec * config.fps))}
                      className="truncate font-medium text-slate-100 hover:text-amber-300 text-left"
                    >
                      {track.sceneId} · {track.sceneTitle}
                    </button>
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                      {VOICE_EMOTION_PRESETS[track.emotion]?.shortLabel ?? track.emotion} ·{' '}
                      {track.durationSec.toFixed(1)}s
                    </span>
                  </div>
                  <audio
                    controls
                    src={track.audioUrl}
                    aria-label={`${track.sceneId} ${track.sceneTitle} Audio`}
                    className="h-7 w-full"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

        {/* Musical Score Experts — Local Primary + Guarded Lyria Fallback */}
        <div
          data-testid="musical-score-section"
          className="border-t border-white/10 pt-4 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Music className="h-3.5 w-3.5 text-sky-400" />
              <h3 className="text-xs font-semibold text-white">Musical Score Experts</h3>
            </div>
            <span className="font-mono text-[10px] text-emerald-400">
              Local Synth Primary
            </span>
          </div>

          <div className="rounded-md border border-white/10 bg-[#141822] p-2.5 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2 font-mono text-slate-200 tabular-nums">
              <span>
                {scoreBlueprint.bpm} BPM · {scoreBlueprint.musicalKey}
              </span>
              <span className="text-amber-300">
                {scoreBlueprint.mood.replace(/_/g, ' ')}
              </span>
            </div>
            <p className="text-slate-400 leading-snug">
              Sidechain duck {scoreBlueprint.duckingDepthDb}dB under dialogue · {scoreBlueprint.lufsTarget} LUFS / {scoreBlueprint.truePeakDb} dBTP · {scoreBlueprint.cues.length} scene tension cues.
            </p>
            <p className="text-[10px] text-slate-500">
              Lyria 3 requires a billing-enabled API key in Settings &gt; Secrets; Local Procedural Score is active.
            </p>
          </div>

          {scoreError && (
            <p role="alert" className="text-xs text-rose-400">
              {scoreError}
            </p>
          )}

          <button
            type="button"
            data-testid="generate-local-score-btn"
            disabled={isGeneratingScore}
            onClick={handleGenerateLocalScore}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50 transition-colors"
          >
            {isGeneratingScore ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Music className="h-3.5 w-3.5" />
            )}
            <span>
              {isGeneratingScore
                ? 'Synthesizing Score & Mastering -16 LUFS...'
                : 'Generate Local Score & Sidechain Mix (-16 LUFS)'}
            </span>
          </button>

          {scoreResult && (
            <div
              data-testid="generated-score-player"
              className="rounded-md border border-sky-500/30 bg-[#121722] p-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-sky-200">
                  {scoreResult.duckedWithVoice
                    ? 'Mastered Voice + Ducked Score Mix'
                    : 'Local Procedural Score Master'}
                </span>
                <span className="font-mono text-[10px] text-emerald-400 tabular-nums">
                  {scoreResult.durationSec.toFixed(1)}s · {scoreResult.lufsTarget} LUFS
                </span>
              </div>
              <audio
                controls
                src={scoreResult.audioUrl}
                aria-label="Generated Musical Score Audio"
                className="h-8 w-full"
              />
            </div>
          )}
        </div>

        {/* Dynamic Caption Formats (.SRT + .ASS) */}
        <div className="border-t border-white/10 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-200">Kinetic Captions Engine</h3>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.captionsEnabled}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, captionsEnabled: e.target.checked }))
                }
                className="h-3.5 w-3.5 accent-amber-500"
              />
              <span>Burn Captions</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Kinetic Caption Style">
            {(
              [
                ['hormozi_pop', 'Hormozi Pop'],
                ['beast_bounce', 'Bounce Impact'],
                ['clean_minimal', 'Clean Minimal'],
                ['arcade_block', 'Arcade Block'],
              ] as Array<[CaptionStyle, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={config.captionStyle === id}
                onClick={() => onChange((prev) => ({ ...prev, captionStyle: id }))}
                className={`rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  config.captionStyle === id
                    ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                    : 'border-white/10 bg-[#181D29] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="export-srt-btn"
              onClick={() => void handleExportCaptions('srt')}
              className="flex items-center justify-center gap-1.5 rounded border border-white/12 bg-[#181D29] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-amber-500/50 hover:text-white transition-colors"
            >
              <FileText className="h-3.5 w-3.5 text-amber-400" />
              <span>Export .SRT</span>
            </button>
            <button
              type="button"
              data-testid="export-ass-btn"
              onClick={() => void handleExportCaptions('ass')}
              className="flex items-center justify-center gap-1.5 rounded border border-white/12 bg-[#181D29] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-sky-500/50 hover:text-white transition-colors"
            >
              <FileText className="h-3.5 w-3.5 text-sky-400" />
              <span>Export .ASS</span>
            </button>
          </div>
          {captionExportError && (
            <p role="alert" className="text-[11px] text-rose-400">
              {captionExportError}
            </p>
          )}
        </div>

      {/* Faster-Whisper Word-Level Timestamps */}
      <div className="border-t border-white/10 pt-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-200">
            Word Alignment ({config.wordTimings.length})
          </h3>
          <span className="text-[11px] text-slate-400">Click word to seek</span>
        </div>

        <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
          {config.wordTimings.map((w) => {
            const isActive = currentFrame >= w.startFrame && currentFrame <= w.endFrame;
            return (
              <div
                key={w.id}
                className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs ${
                  isActive
                    ? 'border-amber-500/60 bg-amber-500/15 text-white'
                    : 'border-white/5 bg-[#161B26] text-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSeekFrame(w.startFrame)}
                  className="flex flex-1 items-center justify-between gap-2 text-left hover:text-white"
                >
                  <span className={`font-medium ${w.emphasis ? 'text-amber-300' : ''}`}>
                    {w.word}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    F{String(w.startFrame).padStart(3, '0')}–F{String(w.endFrame).padStart(3, '0')}
                    {' · '}
                    {Math.round(w.confidence * 100)}%
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleWordEmphasis(w.id)}
                  aria-label={`Toggle emphasis for ${w.word}`}
                  aria-pressed={w.emphasis}
                  className={`rounded p-1 transition-colors ${
                    w.emphasis
                      ? 'text-amber-400 hover:bg-amber-500/20'
                      : 'text-slate-500 hover:bg-white/10 hover:text-slate-300'
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${w.emphasis ? 'fill-amber-400' : ''}`} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
