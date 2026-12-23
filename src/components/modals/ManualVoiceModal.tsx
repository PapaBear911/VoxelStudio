import React, { useEffect } from 'react';
import { Download, Play, RefreshCw, X } from 'lucide-react';
import type {
  PipelineServiceStatus,
  TtsEngineOption,
  VideoCompositionConfig,
  VoiceEmotion,
  VoiceProfile,
} from '../../types/studio';
import { VOICE_EMOTION_PRESETS } from '../../engine/ttsAndWhisper';

interface ManualVoiceModalProps {
  open: boolean;
  onClose: () => void;
  config: VideoCompositionConfig;
  serviceStatus: PipelineServiceStatus;
  ttsEngine: TtsEngineOption;
  onChangeTtsEngine: (engine: TtsEngineOption) => void;
  generatedAudioUrl: string | null;
  isGenerating: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onChange: (updater: (prev: VideoCompositionConfig) => VideoCompositionConfig) => void;
  onChangeEmotion: (emotion: VoiceEmotion) => void;
  onGenerateManual: () => void;
  onPreviewAudio: () => void;
  onDownloadWav: () => void;
}

export const ManualVoiceModal: React.FC<ManualVoiceModalProps> = ({
  open,
  onClose,
  config,
  serviceStatus,
  ttsEngine,
  onChangeTtsEngine,
  generatedAudioUrl,
  isGenerating,
  statusMessage,
  errorMessage,
  onChange,
  onChangeEmotion,
  onGenerateManual,
  onPreviewAudio,
  onDownloadWav,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeEmotion = config.chatterbox.emotion ?? 'excited';
  const activeEmotionMeta = VOICE_EMOTION_PRESETS[activeEmotion];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-voice-modal-title"
        data-testid="manual-voice-modal"
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#121620] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 bg-[#0F1219] px-5 py-3.5">
          <div>
            <h2 id="manual-voice-modal-title" className="text-sm font-semibold text-white">
              Manual Voice & Character Emotion Studio
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Override Story Bible defaults to direct custom emotion, prosody, and narration script.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Manual Voice Studio"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#181D29] text-slate-300 hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Emotion Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">Character Emotion</span>
              <span className="font-mono text-xs text-amber-400">
                {activeEmotionMeta.shortLabel}
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Manual Voice and Character Emotion"
              className="grid grid-cols-3 gap-2"
            >
              {Object.values(VOICE_EMOTION_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={activeEmotion === preset.id}
                  onClick={() => onChangeEmotion(preset.id)}
                  className={`rounded-md border px-2.5 py-2 text-center text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                    activeEmotion === preset.id
                      ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                      : 'border-white/10 bg-[#181D29] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">{activeEmotionMeta.description}</p>
          </div>

          {/* Engine & Voice Profile */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="manual-tts-engine"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Neural TTS Engine
              </label>
              <select
                id="manual-tts-engine"
                value={ttsEngine}
                onChange={(e) => onChangeTtsEngine(e.target.value as TtsEngineOption)}
                className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="gemini">
                  Google TTS (Gemini 3.8) — Default ({serviceStatus.geminiTtsReady ? 'Ready' : 'API Key Needed'})
                </option>
                <option value="piper">
                  Local Piper ONNX — Fallback ({serviceStatus.localPiperReady ? 'Ready' : 'Auto-Install'})
                </option>
                <option value="chatterbox">
                  Local Chatterbox ({serviceStatus.localChatterboxInstalled ? 'Installed' : 'Not Installed'})
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="manual-voice-profile"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Voice Profile
              </label>
              <select
                id="manual-voice-profile"
                value={config.chatterbox.voiceProfile}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    chatterbox: {
                      ...prev.chatterbox,
                      voiceProfile: e.target.value as VoiceProfile,
                    },
                  }))
                }
                className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="creator_energetic">Creator Energetic (Puck)</option>
                <option value="narrator_bold">Narrator Bold (Fenrir)</option>
                <option value="storyteller_warm">Storyteller Warm (Kore)</option>
                <option value="calm_documentary">Calm Documentary (Charon)</option>
              </select>
            </div>
          </div>

          {/* Prosody Fine-Tuning */}
          <div className="grid grid-cols-2 gap-3 rounded-md border border-white/10 bg-[#151A25] p-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="modal-exag" className="text-slate-300">
                  Exaggeration
                </label>
                <span className="font-mono text-slate-400 tabular-nums">
                  {config.chatterbox.exaggeration.toFixed(2)}
                </span>
              </div>
              <input
                id="modal-exag"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={config.chatterbox.exaggeration}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    chatterbox: { ...prev.chatterbox, exaggeration: Number(e.target.value) },
                  }))
                }
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="modal-cfg" className="text-slate-300">
                  CFG Weight
                </label>
                <span className="font-mono text-slate-400 tabular-nums">
                  {config.chatterbox.cfgWeight.toFixed(2)}
                </span>
              </div>
              <input
                id="modal-cfg"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={config.chatterbox.cfgWeight}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    chatterbox: { ...prev.chatterbox, cfgWeight: Number(e.target.value) },
                  }))
                }
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="modal-speed" className="text-slate-300">
                  Speaking Rate
                </label>
                <span className="font-mono text-slate-400 tabular-nums">
                  {config.chatterbox.speed.toFixed(2)}x
                </span>
              </div>
              <input
                id="modal-speed"
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={config.chatterbox.speed}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    chatterbox: { ...prev.chatterbox, speed: Number(e.target.value) },
                  }))
                }
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="modal-pitch" className="text-slate-300">
                  Pitch Shift
                </label>
                <span className="font-mono text-slate-400 tabular-nums">
                  {config.chatterbox.pitchShift > 0
                    ? `+${config.chatterbox.pitchShift}`
                    : config.chatterbox.pitchShift}{' '}
                  st
                </span>
              </div>
              <input
                id="modal-pitch"
                type="range"
                min={-6}
                max={6}
                step={1}
                value={config.chatterbox.pitchShift}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    chatterbox: { ...prev.chatterbox, pitchShift: Number(e.target.value) },
                  }))
                }
                className="studio-slider w-full"
              />
            </div>
          </div>

          {/* Narration Script */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="modal-narration-script" className="text-xs font-medium text-slate-300">
                Narration Script
              </label>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {config.script.trim().split(/\s+/).filter(Boolean).length} words
              </span>
            </div>
            <textarea
              id="modal-narration-script"
              rows={4}
              value={config.script}
              onChange={(e) => onChange((prev) => ({ ...prev, script: e.target.value }))}
              placeholder="Write custom narration script. Use ALL CAPS or exclamation marks for emphasized caption words..."
              className="w-full rounded-md border border-white/12 bg-[#181D29] p-3 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          {/* Live Audio Player & Status */}
          {errorMessage && (
            <p role="alert" className="rounded-md border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {errorMessage}
            </p>
          )}
          {!errorMessage && statusMessage && (
            <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              {statusMessage}
            </p>
          )}

          {generatedAudioUrl && (
            <div className="rounded-md border border-white/10 bg-[#141822] p-2.5">
              <audio
                controls
                src={generatedAudioUrl}
                aria-label="Generated Manual Voiceover Audio"
                className="h-8 w-full"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0F1219] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPreviewAudio}
              className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white transition-colors whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Play</span>
            </button>
            <button
              type="button"
              onClick={onDownloadWav}
              className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>WAV</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors whitespace-nowrap"
            >
              Done
            </button>
            <button
              type="button"
              onClick={onGenerateManual}
              disabled={isGenerating}
              data-testid="generate-manual-voice-btn"
              className="flex items-center gap-1.5 rounded-md bg-amber-500 px-4 py-2 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{isGenerating ? 'Synthesizing...' : 'Generate Manual Voiceover'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
