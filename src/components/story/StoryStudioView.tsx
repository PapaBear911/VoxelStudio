import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Loader2,
  Lock,
  Play,
  Sparkles,
  Unlock,
  XCircle,
} from 'lucide-react';
import type {
  AgentCliTool,
  AiProviderId,
  AiProviderStatus,
  PipelineAutomationOptions,
  RickClipsPoseClip,
  VideoCompositionConfig,
  VideoTemplateStyle,
} from '../../types/studio';
import type { ExecutionMode, ProductionState, RealismMode } from '../../types/pipeline';
import {
  CURATED_DRAMA_SUGGESTIONS,
  DRAMA_GENRE_LABELS,
  type StorySuggestion,
} from '../../engine/storySuggestions';
import { DEFAULT_RICK_CLIPS_KIT, RICK_CLIPS_CLIP_LABELS } from '../../engine/rickClipsKit';
import {
  ANIMATION_KIT_CATALOG,
  ANIMATION_KIT_ORDER,
  getAnimationKitSpec,
  is2DStickmanKit,
} from '../../engine/animationKits';

export type AutoRunStepStatus = 'pending' | 'running' | 'done' | 'error' | 'skipped';

export interface AutoRunStep {
  id: string;
  label: string;
  status: AutoRunStepStatus;
  detail: string;
}

export interface FullAutoRunState {
  isRunning: boolean;
  steps: AutoRunStep[];
  summary: string | null;
  error: string | null;
}

export interface FullAutoRunOptions {
  generateVoice: boolean;
  renderVideo: boolean;
  autoPublish: boolean;
}

interface StoryStudioViewProps {
  state: ProductionState;
  config: VideoCompositionConfig;
  ideaInput: string;
  manualScriptInput: string;
  autoRunState: FullAutoRunState;
  automationOptions: PipelineAutomationOptions;
  providerStatus: AiProviderStatus | null;
  selectedProvider: AiProviderId;
  selectedCliTool: AgentCliTool;
  targetDurationSec: number;
  actionFeedback: string | null;
  onChangeAutomationOptions: (next: PipelineAutomationOptions) => void;
  onChangeMode: (mode: ExecutionMode) => void;
  onChangeRealism: (realism: RealismMode) => void;
  onChangeProvider: (provider: AiProviderId) => void;
  onChangeCliTool: (cli: AgentCliTool) => void;
  onChangeTargetDurationSec: (sec: number) => void;
  onChangeTemplateStyle: (style: VideoTemplateStyle) => void;
  onChangeRickClipsClip: (clip: RickClipsPoseClip) => void;
  onChangeIdeaInput: (value: string) => void;
  onChangeManualScriptInput: (value: string) => void;
  onSubmitIdea: (rawIdea: string) => void;
  onApproveGate: (stageId: 'idea' | 'screenplay' | 'story_bible') => void;
  onSubmitManualScreenplay: (manualText: string) => void;
  onApplySuggestion: (suggestion: StorySuggestion, generateMatchingEnv?: boolean) => void;
  onRunFullAutomated: (options: FullAutoRunOptions, storyPromptOverride?: string) => void;
  onToggleBibleLock: (locked: boolean) => void;
  onOpenPipeline: () => void;
}

const RUNTIME_PRESETS = [
  { sec: 15, label: '15s' },
  { sec: 30, label: '30s' },
  { sec: 50, label: '50s Shorts' },
  { sec: 60, label: '60s' },
];

export const StoryStudioView: React.FC<StoryStudioViewProps> = ({
  state,
  config,
  ideaInput,
  manualScriptInput,
  autoRunState,
  automationOptions,
  providerStatus,
  selectedProvider,
  selectedCliTool,
  targetDurationSec,
  actionFeedback,
  onChangeAutomationOptions,
  onChangeMode,
  onChangeRealism,
  onChangeProvider,
  onChangeCliTool,
  onChangeTargetDurationSec,
  onChangeTemplateStyle,
  onChangeRickClipsClip,
  onChangeIdeaInput,
  onChangeManualScriptInput,
  onSubmitIdea,
  onApproveGate,
  onSubmitManualScreenplay,
  onApplySuggestion,
  onRunFullAutomated,
  onToggleBibleLock,
  onOpenPipeline,
}) => {
  const activeStyle: VideoTemplateStyle = config.templateStyle ?? 'voxel_3d';
  const activeRickClip: RickClipsPoseClip = config.rickClips?.clip ?? DEFAULT_RICK_CLIPS_KIT.clip;
  const [storyMode, setStoryMode] = useState<'ai_ideas' | 'custom'>('ai_ideas');
  const [reviewTab, setReviewTab] = useState<'bible' | 'screenplay'>('bible');
  const [showManualScriptEditor, setShowManualScriptEditor] = useState(false);
  const [themeHint, setThemeHint] = useState('');
  const [aiIdeas, setAiIdeas] = useState<StorySuggestion[]>([]);
  const [activeSuggestionId, setActiveSuggestionId] = useState<string | null>(null);
  const [isGeneratingIdeas, setIsGeneratingIdeas] = useState(false);
  const [ideasError, setIdeasError] = useState<string | null>(null);

  const isFullyAutomated = state.mode === 'autonomous';

  const displayedIdeas = useMemo(() => {
    if (aiIdeas.length > 0) return aiIdeas.slice(0, 5);
    return CURATED_DRAMA_SUGGESTIONS.slice(0, 5);
  }, [aiIdeas]);

  const providerLabel = useMemo(() => {
    if (!providerStatus) return 'Checking AI provider...';
    if (selectedProvider === 'auto') {
      return providerStatus.recommendedProvider
        ? `Auto (${providerStatus.recommendedProvider})`
        : 'Deterministic fallback';
    }
    if (selectedProvider === 'agent_cli') {
      const ready = providerStatus.agentClisAvailable.includes(selectedCliTool);
      return ready ? `${selectedCliTool} CLI ready` : `${selectedCliTool} CLI unavailable`;
    }
    return `${selectedProvider} ready`;
  }, [providerStatus, selectedProvider, selectedCliTool]);

  const handleGenerateFiveIdeas = async () => {
    setIsGeneratingIdeas(true);
    setIdeasError(null);
    try {
      const res = await fetch('/api/ai/story-ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: themeHint.trim().slice(0, 200),
          genre: 'all',
          durationSec: targetDurationSec,
          aspectRatio: config.aspectRatio,
          provider: selectedProvider,
          cliTool: selectedCliTool,
          count: 5,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setIdeasError(data.error || 'Unable to generate 5 story ideas.');
        return;
      }
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setAiIdeas((data.suggestions as StorySuggestion[]).slice(0, 5));
        setStoryMode('ai_ideas');
      } else {
        setIdeasError('No story ideas returned. Try clicking Generate Ideas again.');
      }
    } catch (err) {
      setIdeasError(
        `Could not reach story generator: ${err instanceof Error ? err.message : 'Network error'}`
      );
    } finally {
      setIsGeneratingIdeas(false);
    }
  };

  const handleSelectIdeaCard = (idea: StorySuggestion) => {
    setActiveSuggestionId(idea.id);
    onChangeIdeaInput(idea.storyPrompt);
    onApplySuggestion(idea, automationOptions.autoMatchEnvironment);
  };

  const toggleAutomation = (key: keyof PipelineAutomationOptions) => {
    onChangeAutomationOptions({
      ...automationOptions,
      [key]: !automationOptions[key],
    });
  };

  const handleLaunchProduction = () => {
    if (isFullyAutomated) {
      onRunFullAutomated(
        {
          generateVoice: automationOptions.autoVoiceover,
          renderVideo: automationOptions.autoRenderVideo,
          autoPublish: automationOptions.autoPublish,
        },
        ideaInput
      );
      return;
    }
    onOpenPipeline();
  };

  const renderStepIcon = (status: AutoRunStepStatus) => {
    if (status === 'done') return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
    if (status === 'running')
      return <Loader2 className="h-3.5 w-3.5 text-amber-400 animate-spin shrink-0" />;
    if (status === 'error') return <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />;
    return <Circle className="h-3.5 w-3.5 text-slate-600 shrink-0" />;
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Clean Module Header */}
      <div className="shrink-0 border-b border-white/10 bg-[#10141D] px-4 py-3 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Story & Auto</h2>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {targetDurationSec}s · {state.screenplay.scenes.length} scenes
          </span>
        </div>
        <p className="text-xs text-slate-400">
          Pick or write your story, choose automation vs. manual review, and review the Story Bible & Screenplay.
        </p>
        {actionFeedback && (
          <p
            role="status"
            data-testid="pipeline-action-feedback"
            className="pt-1 text-xs font-medium text-emerald-400"
          >
            {actionFeedback}
          </p>
        )}
      </div>

      {/* Scrollable Body — Clean Hairline-Separated Sections */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
        {/* 01. Story Source: Generate 5 Random AI Ideas OR Custom Story */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-white">01. Story Selection</h3>
            <div
              role="group"
              aria-label="Story Input Mode"
              className="flex items-center gap-1 rounded-md bg-[#0D1017] p-0.5"
            >
              <button
                type="button"
                data-testid="story-mode-ai-btn"
                onClick={() => setStoryMode('ai_ideas')}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  storyMode === 'ai_ideas'
                    ? 'bg-[#1D2434] text-amber-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                5 AI Ideas
              </button>
              <button
                type="button"
                data-testid="story-mode-custom-btn"
                onClick={() => setStoryMode('custom')}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  storyMode === 'custom'
                    ? 'bg-[#1D2434] text-amber-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Custom Story
              </button>
            </div>
          </div>

          {/* 4 Compiled Deterministic Animation Kits Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Compiled Animation Kit</span>
              <span className="font-mono text-amber-300/90">
                {getAnimationKitSpec(activeStyle).shortLabel} ·{' '}
                {getAnimationKitSpec(activeStyle).dimension === '3d' ? '3D R15/Sculta' : '2D Cutout'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Compiled Animation Kits">
              {ANIMATION_KIT_ORDER.map((kitId) => {
                const kit = ANIMATION_KIT_CATALOG[kitId];
                const testId =
                  kitId === 'voxel_3d'
                    ? 'story-style-voxel-btn'
                    : kitId === 'rick_clips_2d_v3'
                      ? 'story-style-rick-btn'
                      : `story-style-${kitId}-btn`;
                return (
                  <button
                    key={kitId}
                    type="button"
                    data-testid={testId}
                    onClick={() => onChangeTemplateStyle(kitId)}
                    className={`rounded-md border px-2.5 py-2 text-left transition-colors ${
                      activeStyle === kitId
                        ? 'border-amber-500 bg-amber-500/12 text-white'
                        : 'border-white/10 bg-[#151A25] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span className="block text-xs font-semibold leading-tight">
                      {kit.shortLabel}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-slate-400 line-clamp-2 leading-snug">
                      {kit.tagline}
                    </span>
                  </button>
                );
              })}
            </div>
            {is2DStickmanKit(activeStyle) && (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label htmlFor="story-rick-clip" className="text-[11px] text-slate-400 whitespace-nowrap">
                  2D Clip Pose
                </label>
                <select
                  id="story-rick-clip"
                  data-testid="story-rick-clip-select"
                  value={activeRickClip}
                  onChange={(e) => onChangeRickClipsClip(e.target.value as RickClipsPoseClip)}
                  className="flex-1 rounded-md border border-white/12 bg-[#161B26] px-2.5 py-1 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {(Object.entries(RICK_CLIPS_CLIP_LABELS) as Array<[RickClipsPoseClip, string]>).map(
                    ([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    )
                  )}
                </select>
              </div>
            )}
          </div>

          {/* Runtime + AI Provider Row */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-400">Runtime</span>
              <span className="font-mono text-slate-400">{providerLabel}</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {RUNTIME_PRESETS.map((preset) => (
                <button
                  key={preset.sec}
                  type="button"
                  data-testid={`runtime-btn-${preset.sec}`}
                  onClick={() => onChangeTargetDurationSec(preset.sec)}
                  className={`rounded-md py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    targetDurationSec === preset.sec
                      ? 'bg-amber-500 text-[#0B0D12] font-semibold'
                      : 'border border-white/10 bg-[#151A25] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="AI Provider"
                data-testid="story-provider-select"
                value={selectedProvider}
                onChange={(e) => onChangeProvider(e.target.value as AiProviderId)}
                className="rounded-md border border-white/12 bg-[#161B26] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="auto">Auto Provider</option>
                <option value="gemini">Gemini API</option>
                <option value="openai">OpenAI API</option>
                <option value="anthropic">Anthropic API</option>
                <option value="agent_cli">Agent CLI</option>
              </select>

              {selectedProvider === 'agent_cli' ? (
                <select
                  aria-label="Local CLI Tool"
                  value={selectedCliTool}
                  onChange={(e) => onChangeCliTool(e.target.value as AgentCliTool)}
                  className="rounded-md border border-white/12 bg-[#161B26] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="gemini">gemini CLI</option>
                  <option value="claude">claude CLI</option>
                  <option value="codex">codex CLI</option>
                  <option value="ollama">ollama CLI</option>
                </select>
              ) : (
                <input
                  type="text"
                  value={themeHint}
                  onChange={(e) => setThemeHint(e.target.value)}
                  placeholder="Optional theme (or leave blank)"
                  aria-label="Optional story theme"
                  className="rounded-md border border-white/12 bg-[#161B26] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              )}
            </div>
          </div>

          {storyMode === 'ai_ideas' ? (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={isGeneratingIdeas}
                data-testid="generate-ideas-btn"
                onClick={handleGenerateFiveIdeas}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-amber-500 px-4 py-2 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {isGeneratingIdeas ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {isGeneratingIdeas ? 'Generating 5 Random AI Ideas...' : 'Generate Ideas (5 Random)'}
                </span>
              </button>

              {ideasError && (
                <p role="alert" className="text-xs text-rose-400">
                  {ideasError}
                </p>
              )}

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  {aiIdeas.length > 0
                    ? `${displayedIdeas.length} AI-generated ideas · click one to load`
                    : 'Starter ideas · click Generate Ideas for 5 fresh AI concepts'}
                </span>
              </div>

              {isGeneratingIdeas ? (
                <div className="space-y-2" aria-busy="true">
                  {[0, 1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-16 rounded-md border border-white/8 bg-[#151A25] animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-2" data-testid="story-suggestions-list">
                  {displayedIdeas.map((item, idx) => {
                    const isActive = activeSuggestionId === item.id;
                    const sceneCount = item.generatedScenes?.length ?? item.sceneBeats.length;
                    const durLabel = item.targetDurationSec ?? targetDurationSec;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`story-idea-card-${idx}`}
                        onClick={() => handleSelectIdeaCard(item)}
                        className={`w-full rounded-md border p-3 text-left transition-colors space-y-1 ${
                          isActive
                            ? 'border-amber-500/70 bg-amber-500/10'
                            : 'border-white/10 bg-[#151A25] hover:border-white/25 hover:bg-[#1A202E]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-white leading-snug">
                            {idx + 1}. {item.title}
                          </span>
                          <span className="font-mono text-[10px] text-amber-300/90 whitespace-nowrap shrink-0 tabular-nums">
                            {durLabel}s · {sceneCount}sc
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug">{item.hook}</p>
                        <p className="text-[10px] text-slate-400">
                          {DRAMA_GENRE_LABELS[item.genre]} · {item.biome.replace('_', ' ')} ·{' '}
                          {item.weather.replace('_', ' ')} · {item.emotion}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <label htmlFor="custom-story-input" className="block text-xs text-slate-300">
                Write your own custom story idea
              </label>
              <textarea
                id="custom-story-input"
                data-testid="custom-story-input"
                rows={4}
                value={ideaInput}
                onChange={(e) => onChangeIdeaInput(e.target.value)}
                placeholder="Describe your protagonist, setting, dramatic twist, and climax..."
                className="w-full rounded-md border border-white/12 bg-[#161B26] p-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
              <button
                type="button"
                data-testid="compile-custom-story-btn"
                onClick={() => onSubmitIdea(ideaInput)}
                className="flex w-full items-center justify-center gap-1.5 rounded-md bg-amber-500 px-4 py-2 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 transition-colors whitespace-nowrap"
              >
                <span>Compile Custom Story</span>
              </button>
            </div>
          )}
        </section>

        {/* 02. Automation Mode: Fully Automated vs Add Manual Review */}
        <section className="border-t border-white/10 pt-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-white">02. Pipeline Review Mode</h3>
            <span className="font-mono text-[11px] text-slate-400">
              {isFullyAutomated ? 'Autonomous' : 'Review Gates Active'}
            </span>
          </div>

          <div
            role="group"
            aria-label="Pipeline Review Mode"
            className="grid grid-cols-2 gap-2"
          >
            <button
              type="button"
              data-testid="mode-fully-automated-btn"
              onClick={() => onChangeMode('autonomous')}
              className={`rounded-md border p-2.5 text-left transition-colors ${
                isFullyAutomated
                  ? 'border-amber-500 bg-amber-500/12 text-white'
                  : 'border-white/10 bg-[#151A25] text-slate-300 hover:border-white/25'
              }`}
            >
              <span className="block text-xs font-semibold">Fully Automated</span>
              <span className="mt-0.5 block text-[11px] text-slate-400 leading-snug">
                All gates auto-approve and run end-to-end.
              </span>
            </button>

            <button
              type="button"
              data-testid="mode-manual-review-btn"
              onClick={() => onChangeMode('assisted')}
              className={`rounded-md border p-2.5 text-left transition-colors ${
                !isFullyAutomated
                  ? 'border-amber-500 bg-amber-500/12 text-white'
                  : 'border-white/10 bg-[#151A25] text-slate-300 hover:border-white/25'
              }`}
            >
              <span className="block text-xs font-semibold">Add Manual Review</span>
              <span className="mt-0.5 block text-[11px] text-slate-400 leading-snug">
                Pause at Idea, Script & Bible before generating assets.
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <label htmlFor="story-realism-mode" className="text-xs text-slate-400">
              Physics Realism
            </label>
            <select
              id="story-realism-mode"
              value={state.realismMode}
              onChange={(e) => onChangeRealism(e.target.value as RealismMode)}
              className="rounded-md border border-white/12 bg-[#161B26] px-2.5 py-1 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
            >
              <option value="stylized">Stylized (Voxel)</option>
              <option value="realistic">Realistic</option>
              <option value="fantasy">Fantasy</option>
              <option value="exaggerated_physics">Exaggerated</option>
            </select>
          </div>
        </section>

        {/* 03. Choose What to Automate in the Pipeline */}
        <section className="border-t border-white/10 pt-5 space-y-3">
          <h3 className="text-xs font-semibold text-white">03. What to Automate in Pipeline</h3>

          <div className="space-y-2 text-xs text-slate-200">
            <label className="flex items-center justify-between gap-3 cursor-pointer py-0.5">
              <span>Auto-generate assets, cast & events from Story Bible</span>
              <input
                type="checkbox"
                checked={automationOptions.autoAssetsFromBible}
                onChange={() => toggleAutomation('autoAssetsFromBible')}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer py-0.5">
              <span>Auto-generate matching 3D environment</span>
              <input
                type="checkbox"
                checked={automationOptions.autoMatchEnvironment}
                onChange={() => toggleAutomation('autoMatchEnvironment')}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer py-0.5">
              <span>Auto-synthesize scene voices (Google TTS · Gemini 3.8)</span>
              <input
                type="checkbox"
                checked={automationOptions.autoVoiceover}
                onChange={() => toggleAutomation('autoVoiceover')}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer py-0.5">
              <span>Auto-verify 16 QA gates & run Physics Auto-Fix</span>
              <input
                type="checkbox"
                checked={automationOptions.autoQaAndFix}
                onChange={() => toggleAutomation('autoQaAndFix')}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer py-0.5">
              <span>Auto-render deterministic video ({config.aspectRatio})</span>
              <input
                type="checkbox"
                checked={automationOptions.autoRenderVideo}
                onChange={() => toggleAutomation('autoRenderVideo')}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer py-0.5">
              <span>Auto-queue publish (TikTok & YouTube Shorts)</span>
              <input
                type="checkbox"
                checked={automationOptions.autoPublish}
                onChange={() => toggleAutomation('autoPublish')}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={autoRunState.isRunning}
            data-testid="launch-pipeline-btn"
            onClick={handleLaunchProduction}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-emerald-500 px-4 py-2.5 text-xs font-bold text-[#0B0D12] hover:bg-emerald-400 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {autoRunState.isRunning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isFullyAutomated ? (
              <Play className="h-3.5 w-3.5" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
            <span>
              {autoRunState.isRunning
                ? 'Running Automated Pipeline...'
                : isFullyAutomated
                  ? 'Run Automated Pipeline'
                  : 'Open Pipeline for Manual Review'}
            </span>
          </button>

          {autoRunState.steps.length > 0 && (
            <div
              data-testid="auto-run-progress"
              className="divide-y divide-white/8 rounded-md border border-white/10 bg-[#10141D]"
            >
              {autoRunState.steps.map((step) => (
                <div key={step.id} className="flex items-start gap-2 px-3 py-2 text-[11px]">
                  <div className="mt-0.5">{renderStepIcon(step.status)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-200">{step.label}</span>
                      <span className="font-mono text-[10px] uppercase text-slate-400">
                        {step.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{step.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {autoRunState.error && (
            <p role="alert" className="text-xs text-rose-400">
              {autoRunState.error}
            </p>
          )}
          {autoRunState.summary && !autoRunState.error && (
            <div className="flex items-center justify-between gap-2 text-xs text-emerald-400">
              <span>{autoRunState.summary}</span>
              <button
                type="button"
                onClick={onOpenPipeline}
                className="font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0"
              >
                Open Pipeline →
              </button>
            </div>
          )}
        </section>

        {/* 04. Review Story Bible & Screenplay */}
        <section className="border-t border-white/10 pt-5 space-y-3" data-testid="story-review-section">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-white">
              04. Story Bible & Screenplay Review
            </h3>
            <div
              role="group"
              aria-label="Review Artifact Selector"
              className="flex items-center gap-1 rounded-md bg-[#0D1017] p-0.5"
            >
              <button
                type="button"
                data-testid="review-tab-bible"
                onClick={() => setReviewTab('bible')}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  reviewTab === 'bible'
                    ? 'bg-[#1D2434] text-amber-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Story Bible
              </button>
              <button
                type="button"
                data-testid="review-tab-screenplay"
                onClick={() => setReviewTab('screenplay')}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  reviewTab === 'screenplay'
                    ? 'bg-[#1D2434] text-amber-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Screenplay ({state.screenplay.scenes.length})
              </button>
            </div>
          </div>

          {/* Pending Manual Approval Bar when Manual Review is active */}
          {!state.idea.approvedByUser && (
            <button
              type="button"
              data-testid="approve-idea-generate-btn"
              onClick={() => onApproveGate('idea')}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Approve Idea → Build Bible, Screenplay & Assets</span>
            </button>
          )}

          {reviewTab === 'bible' ? (
            <div className="space-y-3 rounded-md border border-white/10 bg-[#151A25] p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-white">
                    {state.storyBible.world.worldName}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Bible v{state.storyBible.version} · {state.storyBible.world.biome.replace('_', ' ')} ·{' '}
                    {state.storyBible.world.weatherSystem.replace('_', ' ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleBibleLock(!state.storyBible.locked)}
                  className="flex items-center gap-1 rounded border border-white/15 bg-[#1B2231] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-500/50 transition-colors whitespace-nowrap shrink-0"
                >
                  {state.storyBible.locked ? (
                    <>
                      <Lock className="h-3 w-3 text-emerald-400" />
                      <span>Locked</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3 w-3 text-amber-300" />
                      <span>Lock Bible</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-white/8 pt-2.5 font-mono text-[11px] tabular-nums">
                <div>
                  <span className="block text-[10px] text-slate-400">Assets</span>
                  <span className="font-semibold text-slate-100">{state.assets.length}</span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Characters</span>
                  <span className="font-semibold text-slate-100">
                    {state.storyBible.characters.length}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Events</span>
                  <span className="font-semibold text-slate-100">
                    {(state.events ?? []).length}
                  </span>
                </div>
              </div>

              <div className="border-t border-white/8 pt-2.5 space-y-1.5">
                <p className="text-[11px] font-medium text-slate-400">Cast & Equipment</p>
                {state.storyBible.characters.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between gap-2 text-xs text-slate-200"
                  >
                    <span className="font-medium truncate">
                      {ch.name} ({ch.role})
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0">
                      {ch.heldItem.replace('_', ' ')} · {ch.emotionDefault}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-white/8 pt-2.5 text-[11px] text-slate-300 space-y-1">
                <p>
                  <span className="text-slate-400">Architecture:</span>{' '}
                  {state.storyBible.world.architecture.replace('_', ' ')} ·{' '}
                  {state.storyBible.world.scultaLandmark.replace('_', ' ')}
                </p>
                <p>
                  <span className="text-slate-400">Audio Tone:</span>{' '}
                  {state.storyBible.audio.dialogueDelivery} ·{' '}
                  {state.storyBible.audio.musicDirection}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="divide-y divide-white/8 rounded-md border border-white/10 bg-[#151A25]">
                {state.screenplay.scenes.map((sc) => (
                  <div key={sc.sceneId} className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-white">
                        {sc.sceneId} · {sc.sceneTitle}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                        {sc.sceneDurationSec}s · {sc.characterEmotionalState}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">“{sc.dialogue}”</p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualScriptEditor((prev) => !prev)}
                  className="text-xs font-medium text-amber-300 hover:text-amber-200"
                >
                  {showManualScriptEditor ? 'Hide Script Editor' : 'Edit Screenplay Manually'}
                </button>
                {!state.screenplay.approvedByUser && (
                  <button
                    type="button"
                    onClick={() => onApproveGate('screenplay')}
                    className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                  >
                    Approve Screenplay
                  </button>
                )}
              </div>

              {showManualScriptEditor && (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    aria-label="Manual Screenplay Override"
                    value={manualScriptInput}
                    onChange={(e) => onChangeManualScriptInput(e.target.value)}
                    className="w-full rounded-md border border-white/12 bg-[#161B26] p-2.5 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onSubmitManualScreenplay(manualScriptInput)}
                    className="w-full rounded-md border border-white/15 bg-[#1B2231] px-3 py-2 text-xs font-semibold text-slate-100 hover:border-amber-500/50 transition-colors"
                  >
                    Sync Manual Screenplay
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
