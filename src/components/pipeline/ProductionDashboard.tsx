import React, { useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  AspectRatio,
  Compiled3DAsset,
  CustomEnvironmentSpec,
  ExportedArtifact,
  GeneratedSceneAudioTrack,
  PipelineAutomationOptions,
  PipelineSection,
  PipelineServiceStatus,
  PublishJob,
  VideoCompositionConfig,
  VoiceGenerationMode,
} from '../../types/studio';
import type { PipelineStageId, ProductionState } from '../../types/pipeline';
import type { QaFaultType } from '../../pipeline/orchestrator';
import type { ContactSheetQaReport, SpliceReviewReport } from '../../pipeline/workflowEngine';
import { PIPELINE_STAGE_ORDER } from '../../pipeline/validators';
import {
  AssetsTraceView,
  QaPhysicsView,
  ReleaseView,
  gateColorClass,
} from './ProductionQaViews';
import { WorkflowPipelinePanel } from './WorkflowPipelinePanel';
import { SceneRigsPanel } from './SceneRigsPanel';
import { ScultaBlenderLab } from './ScultaBlenderLab';
import { VoiceCaptionsPanel } from './VoiceCaptionsPanel';
import { RenderCodePanel } from './RenderCodePanel';
import { DistilledSkillsPanel } from './DistilledSkillsPanel';
import { PublishPanel } from './PublishPanel';
import type { FullAutoRunOptions, FullAutoRunState } from '../story/StoryStudioView';

interface ProductionDashboardProps {
  activeSection: PipelineSection;
  onChangeSection: (section: PipelineSection) => void;
  state: ProductionState;
  config: VideoCompositionConfig;
  serviceStatus: PipelineServiceStatus;
  actionFeedback: string | null;
  autoRunState: FullAutoRunState;
  automationOptions: PipelineAutomationOptions;
  // Voice props
  voiceMode: VoiceGenerationMode;
  onChangeVoiceMode: (mode: VoiceGenerationMode) => void;
  onOpenManualVoiceModal: () => void;
  generatedAudioUrl: string | null;
  sceneTracks: GeneratedSceneAudioTrack[];
  isRegeneratingVoice: boolean;
  voiceStatusMessage: string | null;
  voiceErrorMessage: string | null;
  currentFrame: number;
  onGenerateAllAudio: () => void;
  onSeekFrame: (frame: number) => void;
  onPreviewAudio: () => void;
  onDownloadWav: () => void;
  // QA / Workflow props
  contactSheet: ContactSheetQaReport | null;
  isCapturingSheet: boolean;
  sheetProgress: number;
  spliceReview: SpliceReviewReport | null;
  isRunningSpliceReview: boolean;
  // Render & Publish props
  isExporting: boolean;
  exportProgress: { frame: number; total: number } | null;
  exportError: string | null;
  hasMasterAudio: boolean;
  getMasterAudioBase64?: () => string | null;
  artifacts: ExportedArtifact[];
  publishJobs: PublishJob[];
  onRenderSingle: (ratio: AspectRatio, highRes: boolean) => void;
  onRenderBoth: (highRes: boolean) => void;
  onAddArtifact: (artifact: ExportedArtifact) => void;
  onRemoveArtifact: (id: string) => void;
  onRefreshPublishJobs: () => void;
  // Pipeline actions
  customEnvironments: CustomEnvironmentSpec[];
  onSelectPreset: (presetId: string) => void;
  onSelectCustomEnvironment: (envId: string) => void;
  onOpenCustomEnvModal: () => void;
  onClearCustomEnvironment: () => void;
  onBindGlbToStage: (asset: Compiled3DAsset) => void;
  onClearStageGlb: () => void;
  onResetPreset: () => void;
  onRunFullAutomated: (options: FullAutoRunOptions) => void;
  onApproveGate: (stageId: 'idea' | 'screenplay' | 'story_bible') => void;
  onRegenerateFromBible: () => void;
  onInjectFault: (fault: QaFaultType) => void;
  onRunAutoFix: () => void;
  onCaptureFrameQa: () => void;
  onCaptureContactSheet: () => void;
  onRunSpliceReview: () => void;
  onSaveCheckpoint: () => void;
  onRollbackCheckpoint: (checkpointId: string) => void;
  onChangeConfig: (
    nextOrUpdater:
      | VideoCompositionConfig
      | ((prev: VideoCompositionConfig) => VideoCompositionConfig)
  ) => void;
  onBackToStory: () => void;
}

export const ProductionDashboard: React.FC<ProductionDashboardProps> = ({
  activeSection,
  onChangeSection,
  state,
  config,
  serviceStatus,
  actionFeedback,
  autoRunState,
  automationOptions,
  voiceMode,
  onChangeVoiceMode,
  onOpenManualVoiceModal,
  generatedAudioUrl,
  sceneTracks,
  isRegeneratingVoice,
  voiceStatusMessage,
  voiceErrorMessage,
  currentFrame,
  onGenerateAllAudio,
  onSeekFrame,
  onPreviewAudio,
  onDownloadWav,
  contactSheet,
  isCapturingSheet,
  sheetProgress,
  spliceReview,
  isRunningSpliceReview,
  isExporting,
  exportProgress,
  exportError,
  hasMasterAudio,
  getMasterAudioBase64,
  artifacts,
  publishJobs,
  onRenderSingle,
  onRenderBoth,
  onAddArtifact,
  onRemoveArtifact,
  onRefreshPublishJobs,
  customEnvironments,
  onSelectPreset,
  onSelectCustomEnvironment,
  onOpenCustomEnvModal,
  onClearCustomEnvironment,
  onBindGlbToStage,
  onClearStageGlb,
  onResetPreset,
  onRunFullAutomated,
  onApproveGate,
  onRegenerateFromBible,
  onInjectFault,
  onRunAutoFix,
  onCaptureFrameQa,
  onCaptureContactSheet,
  onRunSpliceReview,
  onSaveCheckpoint,
  onRollbackCheckpoint,
  onChangeConfig,
  onBackToStory,
}) => {
  const [expandedGateId, setExpandedGateId] = useState<PipelineStageId | null>(null);
  const [assetsView, setAssetsView] = useState<'registry' | 'scene_rigs' | 'sculta_lab'>('registry');
  const [qaView, setQaView] = useState<'workflow' | 'physics'>('workflow');
  const [exportView, setExportView] = useState<'render' | 'skills' | 'publish'>('render');
  const [showFaultTests, setShowFaultTests] = useState(false);

  const passedGates = PIPELINE_STAGE_ORDER.filter(
    (id) => state.gates[id].state === 'PASS' || state.gates[id].state === 'WARNING'
  ).length;

  const sections: Array<{ id: PipelineSection; label: string }> = [
    { id: 'gates', label: 'Gates' },
    { id: 'assets', label: 'Assets' },
    { id: 'voice', label: 'Voice' },
    { id: 'qa', label: 'QA' },
    { id: 'export', label: 'Export' },
  ];

  const getGateAction = (id: PipelineStageId): { label: string; run: () => void } => {
    if (id === 'idea' || id === 'screenplay' || id === 'story_bible') {
      return { label: 'Review in Story & Auto', run: onBackToStory };
    }
    if (id === 'assets' || id === 'texture_mapping' || id === 'material_validation') {
      return {
        label: 'Open Asset Generation',
        run: () => {
          setAssetsView('registry');
          onChangeSection('assets');
        },
      };
    }
    if (id === 'post_audio') {
      return { label: 'Open Voice & Audio', run: () => onChangeSection('voice') };
    }
    if (id === 'world_liveliness' || id === 'cinematography' || id === 'animation') {
      return {
        label: 'Open 3D Scene & Rigs',
        run: () => {
          setAssetsView('scene_rigs');
          onChangeSection('assets');
        },
      };
    }
    return {
      label: 'Open QA & Physics',
      run: () => {
        setQaView('physics');
        onChangeSection('qa');
      },
    };
  };

  const handleStartPipeline = () => {
    onRunFullAutomated({
      generateVoice: automationOptions.autoVoiceover,
      renderVideo: automationOptions.autoRenderVideo,
      autoPublish: automationOptions.autoPublish,
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Unified Pipeline Header */}
      <div className="shrink-0 border-b border-white/10 bg-[#10141D] px-4 pt-3 pb-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Pipeline</h2>
            <p className="font-mono text-[11px] text-slate-400 tabular-nums">
              {passedGates}/{PIPELINE_STAGE_ORDER.length} Gates · Score{' '}
              <span className="text-slate-100">{state.qualityScore.totalScore}/100</span> · Trace{' '}
              {state.releaseReport.traceabilityCoveragePct}%
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              data-testid="pipeline-release-status"
              className={`font-mono text-[11px] font-bold whitespace-nowrap ${
                state.releaseStatus === 'RELEASE_APPROVED'
                  ? 'text-emerald-400'
                  : state.releaseStatus === 'RELEASE_PENDING_APPROVAL'
                    ? 'text-amber-300'
                    : 'text-rose-400'
              }`}
            >
              {state.releaseStatus === 'RELEASE_APPROVED'
                ? 'READY'
                : state.releaseStatus === 'RELEASE_PENDING_APPROVAL'
                  ? 'PENDING'
                  : 'BLOCKED'}
            </span>
            {state.releaseReport.blockingFailures.length > 0 && (
              <button
                type="button"
                onClick={onRunAutoFix}
                title="Auto-Fix blocking QA failures"
                className="flex items-center gap-1 rounded bg-rose-500/20 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/30 whitespace-nowrap"
              >
                <Wrench className="h-3 w-3" />
                <span>Fix</span>
              </button>
            )}
            <button
              type="button"
              onClick={onCaptureFrameQa}
              aria-label="Capture Frame QA"
              title="Capture Frame Pixel QA"
              className="flex h-7 w-7 items-center justify-center rounded border border-white/12 bg-[#151A25] text-slate-300 hover:border-amber-500/40 hover:text-amber-300 transition-colors"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onSaveCheckpoint}
              aria-label="Save Checkpoint"
              title="Save Production Checkpoint"
              className="flex h-7 w-7 items-center justify-center rounded border border-white/12 bg-[#151A25] text-slate-300 hover:border-amber-500/40 hover:text-amber-300 transition-colors"
            >
              <Save className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Primary Production Trigger Bar */}
        {!state.idea.approvedByUser ? (
          <button
            type="button"
            data-testid="pipeline-approve-idea-btn"
            onClick={() => onApproveGate('idea')}
            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-500 px-3 py-2 text-xs font-bold text-[#0B0D12] hover:bg-emerald-400 transition-colors whitespace-nowrap"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Approve Idea & Begin Asset Generation</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={autoRunState.isRunning}
            data-testid="pipeline-start-production-btn"
            onClick={handleStartPipeline}
            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 py-2 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {autoRunState.isRunning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>
              {autoRunState.isRunning ? 'Running Production Pipeline...' : 'Start Production Pipeline'}
            </span>
          </button>
        )}

        {actionFeedback && (
          <p
            role="status"
            data-testid="pipeline-action-feedback"
            className="text-[11px] font-medium text-emerald-400"
          >
            {actionFeedback}
          </p>
        )}

        {/* 5-Stage Pipeline Stepper */}
        <nav aria-label="Pipeline Stages" className="grid grid-cols-5 gap-1">
          {sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              data-testid={`pipeline-tab-${sec.id}`}
              onClick={() => onChangeSection(sec.id)}
              className={`rounded py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                activeSection === sec.id
                  ? 'bg-amber-500/15 text-amber-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Stage Body */}
      {activeSection === 'voice' ? (
        <div className="flex-1 min-h-0 overflow-hidden">
          <VoiceCaptionsPanel
            config={config}
            productionState={state}
            storyBible={state.storyBible}
            scenes={state.screenplay.scenes}
            serviceStatus={serviceStatus}
            voiceMode={voiceMode}
            onChangeVoiceMode={onChangeVoiceMode}
            onOpenManualModal={onOpenManualVoiceModal}
            generatedAudioUrl={generatedAudioUrl}
            getMasterAudioBase64={getMasterAudioBase64}
            sceneTracks={sceneTracks}
            isRegenerating={isRegeneratingVoice}
            statusMessage={voiceStatusMessage}
            errorMessage={voiceErrorMessage}
            currentFrame={currentFrame}
            onChange={onChangeConfig}
            onGenerateAllAudio={onGenerateAllAudio}
            onSeekFrame={onSeekFrame}
            onPreviewAudio={onPreviewAudio}
            onDownloadWav={onDownloadWav}
          />
        </div>
      ) : activeSection === 'assets' && assetsView === 'scene_rigs' ? (
        <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121621] px-4 py-2">
            <div className="flex items-center gap-1 rounded-md bg-[#0D1017] p-0.5">
              <button
                type="button"
                data-testid="assets-subtab-registry"
                onClick={() => setAssetsView('registry')}
                className="rounded px-2 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
              >
                Assets ({state.assets.length})
              </button>
              <button
                type="button"
                data-testid="assets-subtab-sculta"
                onClick={() => setAssetsView('sculta_lab')}
                className="rounded px-2 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
              >
                Sculta/Blender Lab
              </button>
              <button
                type="button"
                data-testid="assets-subtab-rigs"
                onClick={() => setAssetsView('scene_rigs')}
                className="rounded bg-[#1D2434] px-2 py-1 text-[11px] font-semibold text-amber-300 whitespace-nowrap"
              >
                3D Rigs
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenCustomEnvModal}
              className="flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap"
            >
              <Sparkles className="h-3 w-3" />
              <span>Prompt Env</span>
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <SceneRigsPanel
              config={config}
              onChange={onChangeConfig}
              onResetPreset={onResetPreset}
              onOpenCustomEnvModal={onOpenCustomEnvModal}
              onClearCustomEnvironment={onClearCustomEnvironment}
            />
          </div>
        </div>
      ) : activeSection === 'export' && exportView === 'render' ? (
        <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/10 bg-[#121621] px-4 py-2">
            <div className="flex items-center gap-1 rounded-md bg-[#0D1017] p-0.5">
              <button
                type="button"
                data-testid="export-subtab-render"
                onClick={() => setExportView('render')}
                className="rounded bg-[#1D2434] px-2.5 py-1 text-[11px] font-semibold text-amber-300 whitespace-nowrap"
              >
                Code & Render
              </button>
              <button
                type="button"
                data-testid="export-subtab-skills"
                onClick={() => setExportView('skills')}
                className="rounded px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
              >
                Motion & Skills
              </button>
              <button
                type="button"
                data-testid="export-subtab-publish"
                onClick={() => setExportView('publish')}
                className="rounded px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
              >
                Release & Publish
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <RenderCodePanel
              config={config}
              scenes={state.screenplay.scenes}
              storyBible={state.storyBible}
              isExporting={isExporting}
              exportProgress={exportProgress}
              exportError={exportError}
              hasMasterAudio={hasMasterAudio}
              getMasterAudioBase64={getMasterAudioBase64}
              artifacts={artifacts}
              onRenderSingle={onRenderSingle}
              onRenderBoth={onRenderBoth}
              onAddArtifact={onAddArtifact}
              onRemoveArtifact={onRemoveArtifact}
              onGoToVoice={() => onChangeSection('voice')}
              onGoToPublish={() => setExportView('publish')}
            />
          </div>
        </div>
      ) : activeSection === 'export' && exportView === 'skills' ? (
        <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/10 bg-[#121621] px-4 py-2">
            <div className="flex items-center gap-1 rounded-md bg-[#0D1017] p-0.5">
              <button
                type="button"
                data-testid="export-subtab-render"
                onClick={() => setExportView('render')}
                className="rounded px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
              >
                Code & Render
              </button>
              <button
                type="button"
                data-testid="export-subtab-skills"
                onClick={() => setExportView('skills')}
                className="rounded bg-[#1D2434] px-2.5 py-1 text-[11px] font-semibold text-amber-300 whitespace-nowrap"
              >
                Motion & Skills
              </button>
              <button
                type="button"
                data-testid="export-subtab-publish"
                onClick={() => setExportView('publish')}
                className="rounded px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
              >
                Release & Publish
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <DistilledSkillsPanel
              config={config}
              scenes={state.screenplay.scenes}
              storyBible={state.storyBible}
              onChangeConfig={onChangeConfig}
            />
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {activeSection === 'gates' && (
            <>
              {/* 16 Mandatory Automation Gates */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white">
                    16 Production & Automation Gates
                  </h3>
                  <span className="text-[11px] text-slate-400">Select gate to inspect</span>
                </div>

                <div className="divide-y divide-white/8 rounded-md border border-white/10 bg-[#141822]">
                  {PIPELINE_STAGE_ORDER.map((id, idx) => {
                    const gate = state.gates[id];
                    const isExpanded = expandedGateId === id;
                    const canApprove =
                      gate.state === 'HOLD' &&
                      (id === 'idea' || id === 'screenplay' || id === 'story_bible');
                    const jumpAction = getGateAction(id);

                    return (
                      <div key={id}>
                        <div className="px-3 py-2 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedGateId(isExpanded ? null : id)}
                            aria-expanded={isExpanded}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-white"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                                  {String(idx + 1).padStart(2, '0')}
                                </span>
                                <span className="truncate text-xs font-medium text-slate-100">
                                  {gate.label}
                                </span>
                              </div>
                              <p className="truncate font-mono text-[10px] text-slate-400 tabular-nums">
                                {gate.gateName} · {gate.score}/100
                              </p>
                            </div>
                          </button>
                          <div className="flex items-center gap-2 shrink-0">
                            {canApprove && (
                              <button
                                type="button"
                                onClick={() => onApproveGate(id)}
                                className="flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
                              >
                                <Check className="h-3 w-3" />
                                <span>Approve</span>
                              </button>
                            )}
                            <span
                              className={`font-mono text-[11px] font-semibold ${gateColorClass(gate.state)}`}
                            >
                              {gate.state}
                            </span>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="border-t border-white/5 bg-[#10141E] px-3 py-2.5 space-y-2 text-[11px]">
                            {gate.findings.length === 0 ? (
                              <p className="text-slate-400">
                                All invariants verified for {gate.label}.
                              </p>
                            ) : (
                              <div className="space-y-1.5">
                                {gate.findings.map((finding) => (
                                  <div key={finding.id} className="space-y-0.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-medium text-slate-200">
                                        {finding.validatorName}
                                      </span>
                                      <span
                                        className={`font-mono text-[10px] uppercase ${
                                          finding.passed ? 'text-emerald-400' : 'text-rose-400'
                                        }`}
                                      >
                                        {finding.passed ? 'PASS' : finding.severity}
                                      </span>
                                    </div>
                                    <p className="text-slate-400">{finding.message}</p>
                                    {!finding.passed && (
                                      <p className="font-mono text-[10px] text-amber-300">
                                        Fix: {finding.recommendedFix}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="flex items-center justify-end gap-2 pt-1">
                              {gate.state === 'FAIL' && (
                                <button
                                  type="button"
                                  onClick={onRunAutoFix}
                                  className="rounded bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/30"
                                >
                                  Run Auto-Fix
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={jumpAction.run}
                                className="rounded border border-white/15 bg-[#181D29] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-500/50 hover:text-white"
                              >
                                {jumpAction.label}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Weighted Quality Score */}
              <section className="border-t border-white/10 pt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white">Quality Score Breakdown</h3>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      state.qualityScore.meetsThreshold ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {state.qualityScore.totalScore} / 100
                  </span>
                </div>
                <div className="divide-y divide-white/8 rounded-md border border-white/10 bg-[#141822]">
                  {state.qualityScore.categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="truncate text-slate-300">
                        {cat.label} ({cat.weight}%)
                      </span>
                      <span className="font-mono text-slate-100 tabular-nums shrink-0">
                        {cat.weightedPoints.toFixed(1)}/{cat.weight}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Collapsible QA Fault Injection & Checkpoints */}
              <section className="border-t border-white/10 pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowFaultTests((prev) => !prev)}
                  aria-expanded={showFaultTests}
                  className="flex w-full items-center justify-between text-xs font-semibold text-slate-300 hover:text-white"
                >
                  <span>QA Stress Tests & Checkpoints ({state.checkpoints.length})</span>
                  {showFaultTests ? (
                    <ChevronDown className="h-3.5 w-3.5 text-amber-400" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                  )}
                </button>

                {showFaultTests && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInjectFault('collision_2d_3d')}
                        className="rounded border border-white/12 bg-[#191E2A] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-rose-400/50 hover:text-rose-300 text-left"
                      >
                        Test 2D/3D Collision
                      </button>
                      <button
                        type="button"
                        onClick={() => onInjectFault('missing_assets')}
                        className="rounded border border-white/12 bg-[#191E2A] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-rose-400/50 hover:text-rose-300 text-left"
                      >
                        Test Missing Assets
                      </button>
                      <button
                        type="button"
                        onClick={() => onInjectFault('fallback_material')}
                        className="rounded border border-white/12 bg-[#191E2A] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-rose-400/50 hover:text-rose-300 text-left"
                      >
                        Test Pink Material
                      </button>
                      <button
                        type="button"
                        onClick={() => onInjectFault('floating_prop')}
                        className="rounded border border-white/12 bg-[#191E2A] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-rose-400/50 hover:text-rose-300 text-left"
                      >
                        Test Floating Prop
                      </button>
                      <button
                        type="button"
                        onClick={() => onInjectFault('broken_interaction')}
                        className="col-span-2 rounded border border-white/12 bg-[#191E2A] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-rose-400/50 hover:text-rose-300 text-left"
                      >
                        Test Detached Hand-Object Interaction
                      </button>
                    </div>

                    {state.checkpoints.length > 0 && (
                      <div className="divide-y divide-white/8 rounded-md border border-white/10 bg-[#141822]">
                        {state.checkpoints.map((chk) => (
                          <div
                            key={chk.checkpointId}
                            className="px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs text-slate-200">{chk.label}</p>
                              <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                                {chk.checkpointId} · Score {chk.qualityScore}/100
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRollbackCheckpoint(chk.checkpointId)}
                              className="flex items-center gap-1 rounded border border-white/15 px-2 py-1 text-[10px] font-medium text-slate-200 hover:bg-white/10 shrink-0"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Rollback</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </>
          )}

          {activeSection === 'assets' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-md bg-[#0D1017] p-0.5">
                  <button
                    type="button"
                    data-testid="assets-subtab-registry"
                    onClick={() => setAssetsView('registry')}
                    className={`rounded px-2 py-1 text-[11px] transition-colors whitespace-nowrap ${
                      assetsView === 'registry'
                        ? 'bg-[#1D2434] font-semibold text-amber-300'
                        : 'font-medium text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Assets ({state.assets.length})
                  </button>
                  <button
                    type="button"
                    data-testid="assets-subtab-sculta"
                    onClick={() => setAssetsView('sculta_lab')}
                    className={`rounded px-2 py-1 text-[11px] transition-colors whitespace-nowrap ${
                      assetsView === 'sculta_lab'
                        ? 'bg-[#1D2434] font-semibold text-sky-300'
                        : 'font-medium text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Sculta/Blender Lab
                  </button>
                  <button
                    type="button"
                    data-testid="assets-subtab-rigs"
                    onClick={() => setAssetsView('scene_rigs')}
                    className="rounded px-2 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
                  >
                    3D Rigs
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onOpenCustomEnvModal}
                  className="flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Prompt Env</span>
                </button>
              </div>
              {assetsView === 'sculta_lab' ? (
                <ScultaBlenderLab
                  config={config}
                  onBindGlbToStage={onBindGlbToStage}
                  onClearStageGlb={onClearStageGlb}
                />
              ) : (
                <AssetsTraceView
                  state={state}
                  config={config}
                  customEnvironments={customEnvironments}
                  onSelectPreset={onSelectPreset}
                  onSelectCustomEnvironment={onSelectCustomEnvironment}
                  onOpenCustomEnvModal={onOpenCustomEnvModal}
                  onClearCustomEnvironment={onClearCustomEnvironment}
                  onRegenerateFromBible={onRegenerateFromBible}
                />
              )}
            </div>
          )}

          {activeSection === 'qa' && (
            <div className="space-y-4">
              <div className="flex items-center gap-1 rounded-md bg-[#0D1017] p-0.5 w-fit">
                <button
                  type="button"
                  data-testid="qa-subtab-workflow"
                  onClick={() => setQaView('workflow')}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    qaView === 'workflow'
                      ? 'bg-[#1D2434] text-amber-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Contact Sheet & 4-Agent Audit
                </button>
                <button
                  type="button"
                  data-testid="qa-subtab-physics"
                  onClick={() => setQaView('physics')}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    qaView === 'physics'
                      ? 'bg-[#1D2434] text-amber-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Physics & Materials
                </button>
              </div>

              {qaView === 'workflow' ? (
                <WorkflowPipelinePanel
                  state={state}
                  config={config}
                  contactSheet={contactSheet}
                  isCapturingSheet={isCapturingSheet}
                  sheetProgress={sheetProgress}
                  spliceReview={spliceReview}
                  isRunningSpliceReview={isRunningSpliceReview}
                  onCaptureContactSheet={onCaptureContactSheet}
                  onRunSpliceReview={onRunSpliceReview}
                  onApplyPolishPass={onRunAutoFix}
                />
              ) : (
                <QaPhysicsView state={state} config={config} onChangeConfig={onChangeConfig} />
              )}
            </div>
          )}

          {activeSection === 'export' && (
            <div className="space-y-4">
              <div className="flex items-center gap-1 rounded-md bg-[#0D1017] p-0.5 w-fit">
                <button
                  type="button"
                  data-testid="export-subtab-render"
                  onClick={() => setExportView('render')}
                  className="rounded px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
                >
                  Code & Render
                </button>
                <button
                  type="button"
                  data-testid="export-subtab-skills"
                  onClick={() => setExportView('skills')}
                  className="rounded px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
                >
                  Motion & Skills
                </button>
                <button
                  type="button"
                  data-testid="export-subtab-publish"
                  onClick={() => setExportView('publish')}
                  className="rounded bg-[#1D2434] px-2.5 py-1 text-[11px] font-semibold text-amber-300 whitespace-nowrap"
                >
                  Release & Publish
                </button>
              </div>
              <ReleaseView state={state} onGoToPublish={() => setExportView('publish')} />
              <div className="border-t border-white/10 pt-3">
                <PublishPanel
                  config={config}
                  serviceStatus={serviceStatus}
                  jobs={publishJobs}
                  releaseStatus={state.releaseStatus}
                  qualityScore={state.qualityScore.totalScore}
                  blockingFailureCount={state.releaseReport.blockingFailures.length}
                  onGoToProduction={() => onChangeSection('gates')}
                  onJobsChanged={onRefreshPublishJobs}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
