import React, { useMemo } from 'react';
import { Download, Sparkles } from 'lucide-react';
import type { CustomEnvironmentSpec, VideoCompositionConfig } from '../../types/studio';
import type { GateState, ProductionState } from '../../types/pipeline';
import { PIPELINE_STAGE_ORDER } from '../../pipeline/validators';
import { STUDIO_PRESETS } from '../../engine/presets';
import { RigHealthPanel } from './RigHealthPanel';

export function gateColorClass(state: GateState): string {
  switch (state) {
    case 'PASS':
      return 'text-emerald-400';
    case 'FAIL':
    case 'BLOCKED':
      return 'text-rose-400';
    case 'HOLD':
    case 'WARNING':
      return 'text-amber-300';
  }
}

interface AssetsTraceViewProps {
  state: ProductionState;
  config: VideoCompositionConfig;
  customEnvironments: CustomEnvironmentSpec[];
  onSelectPreset: (presetId: string) => void;
  onSelectCustomEnvironment: (envId: string) => void;
  onOpenCustomEnvModal: () => void;
  onClearCustomEnvironment: () => void;
  onRegenerateFromBible: () => void;
}

export const AssetsTraceView: React.FC<AssetsTraceViewProps> = ({
  state,
  config,
  customEnvironments,
  onSelectPreset,
  onSelectCustomEnvironment,
  onOpenCustomEnvModal,
  onClearCustomEnvironment,
  onRegenerateFromBible,
}) => {
  const events = state.events ?? [];

  const activeEnvSelectValue = useMemo(() => {
    if (
      config.customEnvironment &&
      customEnvironments.some((e) => e.id === config.customEnvironment?.id) &&
      !STUDIO_PRESETS.some(
        (p) => p.id === config.id && p.config.customEnvironment?.id === config.customEnvironment?.id
      )
    ) {
      return `env:${config.customEnvironment.id}`;
    }
    if (STUDIO_PRESETS.some((p) => p.id === config.id)) {
      return config.id;
    }
    return 'custom';
  }, [config.id, config.customEnvironment, customEnvironments]);

  return (
    <div className="space-y-4">
      {/* Environment & World Asset — First-Class Production Asset */}
      <section
        data-testid="pipeline-assets-environment"
        className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-white">Environment & World Asset</h3>
          <span className="font-mono text-[10px] text-emerald-400 uppercase">
            {config.customEnvironment ? 'CUSTOM WORLD' : config.biome.replace(/_/g, ' ')}
          </span>
        </div>

        <div className="space-y-2">
          <label htmlFor="pipeline-env-select" className="block text-[11px] text-slate-400">
            Active World Preset / Prompted Environment
          </label>
          <select
            id="pipeline-env-select"
            data-testid="pipeline-env-select"
            value={activeEnvSelectValue}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__prompt_new__') {
                onOpenCustomEnvModal();
              } else if (val.startsWith('env:')) {
                onSelectCustomEnvironment(val.slice(4));
              } else if (val !== 'custom') {
                onSelectPreset(val);
              }
            }}
            className="w-full rounded-md border border-white/12 bg-[#181D29] px-2.5 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
          >
            <optgroup label="Built-in World Presets">
              {STUDIO_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </optgroup>
            {customEnvironments.length > 0 && (
              <optgroup label="Custom Prompted Environments">
                {customEnvironments.map((env) => (
                  <option key={env.id} value={`env:${env.id}`}>
                    Env: {env.name}
                  </option>
                ))}
              </optgroup>
            )}
            <option value="__prompt_new__">+ Prompt New Custom Environment...</option>
            {activeEnvSelectValue === 'custom' && (
              <option value="custom">Story-Compiled Biome ({config.biome.replace(/_/g, ' ')})</option>
            )}
          </select>

          {config.customEnvironment ? (
            <div className="space-y-1.5 pt-0.5">
              <p className="text-[11px] font-medium text-amber-300">
                {config.customEnvironment.name}
              </p>
              <p className="text-[10px] text-slate-400 leading-snug">
                {config.customEnvironment.summary}
              </p>
              <div className="flex items-center gap-1.5">
                {[
                  config.customEnvironment.palette.sky,
                  config.customEnvironment.palette.groundColors[0],
                  config.customEnvironment.palette.leaves[0],
                  config.customEnvironment.palette.ore,
                  config.customEnvironment.palette.water,
                ].map((hex, i) => (
                  <span
                    key={`${hex}-${i}`}
                    className="h-4 w-4 rounded border border-white/20"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>
          ) : (
            <p className="text-[10px] text-slate-400">
              Biome: {config.biome.replace(/_/g, ' ')} · Weather: {config.weather.type.replace(/_/g, ' ')} · House: {config.worldAssets.houseStyle.replace(/_/g, ' ')}
            </p>
          )}

          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              data-testid="pipeline-prompt-env-btn"
              onClick={onOpenCustomEnvModal}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/12 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {config.customEnvironment ? 'Edit / Prompt New 3D Env' : 'Prompt Custom 3D Env'}
              </span>
            </button>
            {config.customEnvironment && (
              <button
                type="button"
                onClick={onClearCustomEnvironment}
                className="rounded-md border border-white/12 bg-[#181D29] px-2.5 py-1.5 text-xs text-slate-300 hover:text-white whitespace-nowrap"
              >
                Revert
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Characters Created from Story Bible */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-white">
            Characters from Story Bible ({state.storyBible.characters.length})
          </h3>
          <button
            type="button"
            onClick={onRegenerateFromBible}
            className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
          >
            Auto-Generate from Bible
          </button>
        </div>
        <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
          {state.storyBible.characters.map((char) => (
            <div key={char.id} className="p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-slate-100">{char.name}</span>
                <span className="font-mono text-[10px] text-amber-300 uppercase">
                  {char.dimension} · {char.role}
                </span>
              </div>
              <p className="text-[10px] text-slate-400">
                Item: {char.heldItem.replace(/_/g, ' ')} · Emotion: {char.emotionDefault} · Voice:{' '}
                {char.voiceProfile} · ghost:{String(char.ghost)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Auto-Generated Story Events Timeline */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">
            Story Events Timeline ({events.length})
          </h3>
          <span className="font-mono text-[10px] text-emerald-400">
            {state.idea.approvedByUser ? 'GENERATED' : 'PENDING IDEA APPROVAL'}
          </span>
        </div>
        <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
          {events.map((evt) => (
            <div key={evt.eventId} className="p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-slate-100">
                  {evt.eventId} · {evt.title}
                </span>
                <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                  F{evt.startFrame}–F{evt.endFrame} ({evt.durationSec}s)
                </span>
              </div>
              <p className="text-[10px] text-slate-300 leading-snug">{evt.actionSummary}</p>
              <p className="font-mono text-[10px] text-slate-500 truncate">
                {evt.triggerType.replace(/_/g, ' ')} · {evt.cameraCue} · {evt.emotion} ·{' '}
                {evt.characters.join(', ')}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Asset Registry with Texture/Material & Physical Properties */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">
            Auto-Generated Asset Registry ({state.assets.length})
          </h3>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {state.assets.filter((a) => a.status === 'approved').length} Approved
          </span>
        </div>

        <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
          {state.assets.map((asset) => (
            <div key={asset.assetId} className="p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-slate-100">{asset.name}</span>
                <span
                  className={`font-mono text-[11px] font-semibold uppercase ${
                    asset.status === 'approved'
                      ? 'text-emerald-400'
                      : asset.status === 'pending'
                        ? 'text-amber-300'
                        : 'text-rose-400'
                  }`}
                >
                  {asset.status}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-400 tabular-nums">
                <span>Mat: {asset.textureSpec.actualMaterial}</span>
                <span aria-hidden="true">·</span>
                <span>UV {asset.textureSpec.uvStretchRatio}x</span>
                <span aria-hidden="true">·</span>
                <span>{asset.textureSpec.texelDensity}px/m</span>
                <span aria-hidden="true">·</span>
                <span>{asset.physicalProps.collisionClass}</span>
                <span aria-hidden="true">·</span>
                <span>{asset.physicalProps.massKg}kg</span>
                <span aria-hidden="true">·</span>
                <span>ghost:{String(asset.physicalProps.ghost)}</span>
              </div>
              {asset.rejectionReason && (
                <p className="text-[11px] text-rose-400">{asset.rejectionReason}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* End-to-End Requirements Traceability Matrix */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">
            Requirements Traceability Chain
          </h3>
          <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
            {state.releaseReport.traceabilityCoveragePct}% Verified
          </span>
        </div>

        <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
          {state.traceability.slice(0, 12).map((row) => (
            <div key={row.requirementId} className="p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-medium text-slate-200">
                  {row.screenplayRequirement}
                </span>
                <span
                  className={`font-mono text-[10px] font-semibold uppercase ${
                    row.verified ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {row.verified ? 'VERIFIED' : row.status.replace('_', ' ')}
                </span>
              </div>
              <p className="text-[10px] text-slate-400">
                {row.sceneImplementation} · {row.frameEvidenceSummary}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

interface QaPhysicsViewProps {
  state: ProductionState;
  config: VideoCompositionConfig;
  onChangeConfig: (next: VideoCompositionConfig) => void;
}

export const QaPhysicsView: React.FC<QaPhysicsViewProps> = ({
  state,
  config,
  onChangeConfig,
}) => {
  const comp = config.worldAssets.companion2D ?? {
    enabled: true,
    name: 'Pixel Guide 2D',
    position: [-1.65, 0, 0.45] as [number, number, number],
    ghost: false,
    accentColor: '#10B981',
  };

  const updateCompanion = (patch: Partial<typeof comp>) => {
    onChangeConfig({
      ...config,
      worldAssets: {
        ...config.worldAssets,
        companion2D: { ...comp, ...patch },
      },
    });
  };

  const allFindings = PIPELINE_STAGE_ORDER.flatMap((id) => state.gates[id].findings);
  const failedFirst = [...allFindings].sort((a, b) => Number(a.passed) - Number(b.passed));
  const engines = state.engineSummary;

  return (
    <div className="space-y-4">
      <RigHealthPanel config={config} />
      {/* §25 Explicit 5-Engine Separation Telemetry */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-white">5-Engine Separation Status</h3>
        <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822] text-[11px]">
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-slate-200">
              Collision + Swept CCD ({engines.collisionEngine.discreteChecks}d / {engines.collisionEngine.sweptChecks}s)
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                engines.collisionEngine.status === 'PASS' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {engines.collisionEngine.status} · {engines.collisionEngine.violations} err
            </span>
          </div>
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-slate-200">Contact Engine</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                engines.contactEngine.status === 'PASS' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {engines.contactEngine.status} · {engines.contactEngine.contactsVerified} ok
            </span>
          </div>
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-slate-200">Attachment Engine</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                engines.attachmentEngine.status === 'PASS' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {engines.attachmentEngine.status} · {engines.attachmentEngine.attachmentsVerified} bound
            </span>
          </div>
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-slate-200">Interaction State Machine</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                engines.interactionEngine.status === 'PASS' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {engines.interactionEngine.status} · {engines.interactionEngine.interactionsVerified}/
              {state.interactions.length}
            </span>
          </div>
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-slate-200">Visual Frame Pixel QA</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                engines.visualQaEngine.status === 'PASS'
                  ? 'text-emerald-400'
                  : engines.visualQaEngine.status === 'WARNING'
                    ? 'text-amber-300'
                    : 'text-rose-400'
              }`}
            >
              {engines.visualQaEngine.status} · {engines.visualQaEngine.framesInspected} frames
            </span>
          </div>
        </div>
      </section>

      {/* Live 2D Character Rig Physics & Explicit ghost: true/false Controls */}
      <section className="space-y-2.5 rounded-md border border-white/10 bg-[#141822] p-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">2D Character Physics & Collision</h3>
          <span className="font-mono text-[10px] text-slate-400">
            ghost: {String(comp.ghost)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={comp.enabled}
              onChange={(e) => updateCompanion({ enabled: e.target.checked })}
              className="h-3.5 w-3.5 accent-amber-500"
            />
            <span>2D Rig Enabled</span>
          </label>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={comp.ghost}
              onChange={(e) => updateCompanion({ ghost: e.target.checked })}
              className="h-3.5 w-3.5 accent-amber-500"
            />
            <span>Explicit ghost: true</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 text-[11px]">
          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span>2D Pos X</span>
              <span className="font-mono tabular-nums text-slate-200">
                {comp.position[0].toFixed(2)}m
              </span>
            </div>
            <input
              type="range"
              min={-3.5}
              max={2.5}
              step={0.05}
              value={comp.position[0]}
              onChange={(e) =>
                updateCompanion({
                  position: [Number(e.target.value), comp.position[1], comp.position[2]],
                })
              }
              className="w-full accent-amber-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span>2D Pos Z</span>
              <span className="font-mono tabular-nums text-slate-200">
                {comp.position[2].toFixed(2)}m
              </span>
            </div>
            <input
              type="range"
              min={-2.5}
              max={2.5}
              step={0.05}
              value={comp.position[2]}
              onChange={(e) =>
                updateCompanion({
                  position: [comp.position[0], comp.position[1], Number(e.target.value)],
                })
              }
              className="w-full accent-amber-500"
            />
          </div>
        </div>

        {state.collisionViolations.length > 0 && (
          <div className="space-y-1 border-t border-white/10 pt-2">
            {state.collisionViolations.map((v, idx) => (
              <p key={idx} className="text-[11px] font-medium text-rose-400">
                {v.message}
              </p>
            ))}
          </div>
        )}
      </section>

      {/* §22 Object-to-Character Interaction Lifecycles */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-white">
          Object-Character Interactions ({state.interactions.length})
        </h3>
        <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
          {state.interactions.map((rec) => (
            <div key={rec.interactionId} className="p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-100">
                  {rec.characterName} → {rec.objectName}
                </span>
                <span
                  className={`font-mono text-[10px] font-semibold ${
                    rec.currentState === 'FAILED' ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {rec.currentState}
                </span>
              </div>
              <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                {rec.stateHistory.join(' → ')} · dist {rec.handToObjectDistance}m/{rec.reachLimit}m
              </p>
              {rec.failureReason && (
                <p className="text-[11px] text-rose-400">{rec.failureReason}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Live WebGL Frame Pixel QA Evidence */}
      {state.frameEvidence.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-white">
            Rendered Frame Pixel QA ({state.frameEvidence.length})
          </h3>
          <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
            {state.frameEvidence.slice(0, 3).map((fe, idx) => (
              <div key={idx} className="px-3 py-2 font-mono text-[11px] text-slate-300 tabular-nums">
                <div className="flex items-center justify-between">
                  <span>Frame #{fe.frame} ({fe.width}x{fe.height})</span>
                  <span
                    className={
                      fe.hasVisibleSubject && !fe.isBlackFrame && !fe.isBlankWhite
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }
                  >
                    {fe.hasVisibleSubject ? 'SUBJECT VISIBLE' : 'DEFECT'}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  Luma {fe.meanLuminance} · Contrast {fe.centerSubjectContrast}% · Variance{' '}
                  {fe.colorVariance}% · Caption {fe.captionVisible ? 'Active' : 'Idle'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Independent QA Validator Audit List */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-white">
          Independent QA Validators ({failedFirst.length})
        </h3>
        <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
          {failedFirst.map((f) => (
            <div key={f.id} className="p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-medium text-slate-200">
                  {f.validatorName}
                </span>
                <span
                  className={`font-mono text-[10px] font-semibold uppercase ${
                    f.passed
                      ? 'text-emerald-400'
                      : f.severity === 'critical'
                        ? 'text-rose-400'
                        : 'text-amber-300'
                  }`}
                >
                  {f.passed ? 'PASS' : f.severity}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{f.message}</p>
              {!f.passed && (
                <p className="font-mono text-[10px] text-amber-300">
                  Fix: {f.recommendedFix}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

interface ReleaseViewProps {
  state: ProductionState;
  onGoToPublish: () => void;
}

export const ReleaseView: React.FC<ReleaseViewProps> = ({ state, onGoToPublish }) => {
  const report = state.releaseReport;

  const handleDownloadReport = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `release-report-${state.productionId}-v${state.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <section className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">Final Release Authorization</span>
          <span
            data-testid="release-gate-status"
            className={`font-mono text-xs font-bold ${
              state.releaseStatus === 'RELEASE_APPROVED'
                ? 'text-emerald-400'
                : state.releaseStatus === 'RELEASE_PENDING_APPROVAL'
                  ? 'text-amber-300'
                  : 'text-rose-400'
            }`}
          >
            {state.releaseStatus}
          </span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-300">{report.authorizationNote}</p>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400 tabular-nums">
          <span>Score {state.qualityScore.totalScore}/100</span>
          <span aria-hidden="true">·</span>
          <span>Threshold {state.qualityScore.threshold}</span>
          <span aria-hidden="true">·</span>
          <span>{report.technicalSpecs.resolution}</span>
          <span aria-hidden="true">·</span>
          <span>Seed #{report.technicalSpecs.seedHash}</span>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleDownloadReport}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-white/15 bg-[#1C2230] px-3 py-2 text-xs font-medium text-slate-100 hover:bg-[#252C3E] transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Report</span>
          </button>
          <button
            type="button"
            onClick={onGoToPublish}
            disabled={state.releaseStatus === 'RELEASE_REJECTED'}
            className="flex-1 rounded-md bg-amber-500 px-3 py-2 text-xs font-bold text-[#0B0D12] hover:bg-amber-400 disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            Open Publish Gate
          </button>
        </div>
      </section>

      {/* Blocking Failures */}
      {report.blockingFailures.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-rose-400">
            Blocking Release Failures ({report.blockingFailures.length})
          </h3>
          <div className="divide-y divide-white/10 rounded-md border border-rose-500/30 bg-[#1A1318]">
            {report.blockingFailures.map((f) => (
              <div key={f.id} className="p-2.5 space-y-1">
                <div className="flex justify-between font-mono text-[10px] text-rose-300">
                  <span>{f.ruleId}</span>
                  <span className="uppercase">{f.severity}</span>
                </div>
                <p className="text-[11px] text-slate-200">{f.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Auto-Fix & Regression History */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-white">
          Auto-Fix & Regression History ({state.autoFixHistory.length})
        </h3>
        {state.autoFixHistory.length === 0 ? (
          <p className="rounded-md border border-dashed border-white/10 bg-[#141822] px-3 py-3 text-xs text-slate-400">
            No auto-repairs triggered yet. Inject a QA fault or edit scene assets to test self-healing.
          </p>
        ) : (
          <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
            {state.autoFixHistory.slice(0, 8).map((fix) => (
              <div key={fix.id} className="p-2.5 space-y-1">
                <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
                  <span className="text-slate-200">
                    P{fix.priority} · {fix.ruleId}
                  </span>
                  <span className={fix.regressionPassed ? 'text-emerald-400' : 'text-rose-400'}>
                    {fix.regressionPassed ? 'REGRESSION PASS' : 'NEEDS RETRY'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">{fix.actionTaken}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Production Audit Log */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-white">Audit Log ({state.auditLog.length})</h3>
        <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#141822]">
          {state.auditLog.slice(0, 10).map((entry) => (
            <div key={entry.id} className="px-3 py-2 space-y-0.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-200">{entry.action}</span>
                <span
                  className={`font-mono text-[10px] uppercase ${
                    entry.outcome === 'pass' || entry.outcome === 'fixed'
                      ? 'text-emerald-400'
                      : entry.outcome === 'fail'
                        ? 'text-rose-400'
                        : 'text-slate-400'
                  }`}
                >
                  {entry.outcome}
                </span>
              </div>
              <p className="text-[10px] text-slate-400">{entry.details}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
