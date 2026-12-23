import React, { useMemo, useState } from 'react';
import { Activity, ChevronDown, ChevronUp, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import type { VideoCompositionConfig } from '../../types/studio';
import {
  getAdaptiveCalibration,
  loadRigMemory,
  recordRigValidationAndImprove,
  saveRigMemory,
  validateRigAcrossTimeline,
  type RigImprovementMemory,
  type RigValidationReport,
} from '../../engine/rigAutoEngine';

interface RigHealthPanelProps {
  config: VideoCompositionConfig;
}

/**
 * Interactive Rig Automation & Self-Healing Health Panel mounted inside QA -> Physics & Materials.
 * Runs live timeline self-checks, full 12x8x5 matrix validation, and persistent self-improvement cycles.
 */
export const RigHealthPanel: React.FC<RigHealthPanelProps> = ({ config }) => {
  const [memory, setMemory] = useState<RigImprovementMemory>(() => loadRigMemory());
  const [manualReport, setManualReport] = useState<RigValidationReport | null>(null);
  const [showHealLog, setShowHealLog] = useState(false);

  const liveReport = useMemo(
    () =>
      validateRigAcrossTimeline(config, {
        fullMatrix: false,
        sampleFrames: 18,
        calibration: getAdaptiveCalibration(memory),
      }),
    [config, memory]
  );

  const report = manualReport ?? liveReport;

  const handleRunFullMatrix = () => {
    const res = validateRigAcrossTimeline(config, {
      fullMatrix: true,
      sampleFrames: 16,
      calibration: getAdaptiveCalibration(memory),
    });
    setManualReport(res);
  };

  const handleSelfImprove = () => {
    const full = validateRigAcrossTimeline(config, {
      fullMatrix: true,
      sampleFrames: 16,
      calibration: getAdaptiveCalibration(memory),
    });
    const updated = recordRigValidationAndImprove(memory, full);
    saveRigMemory(updated);
    setMemory(updated);
    setManualReport(
      validateRigAcrossTimeline(config, {
        fullMatrix: true,
        sampleFrames: 16,
        calibration: getAdaptiveCalibration(updated),
      })
    );
  };

  const gradeStyle =
    report.grade === 'PASS'
      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
      : report.grade === 'HEALED'
        ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
        : 'border-rose-500/30 bg-rose-500/10 text-rose-300';

  return (
    <section
      className="space-y-3 rounded-md border border-white/10 bg-[#141822] p-3"
      data-testid="rig-health-panel"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <div>
            <h3 className="text-xs font-semibold text-white">Rig Automation & Self-Validation</h3>
            <p className="text-[10px] text-slate-400">
              {report.mode === 'full_matrix'
                ? `Full matrix (${report.matrixCoverage.robloxClips}×${report.matrixCoverage.stickmanClips}×${report.matrixCoverage.cameras})`
                : 'Active timeline sweep'}{' '}
              · {report.framesAudited} checks · Iter #{memory.iterations}
            </p>
          </div>
        </div>
        <span
          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${gradeStyle}`}
          data-testid="rig-health-grade"
        >
          {report.grade} · {report.scoreAfter}/100
        </span>
      </div>

      {/* Subsystem Score Meters */}
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {report.subsystems.map((sub) => {
          const barColor =
            sub.status === 'PASS'
              ? 'bg-emerald-400'
              : sub.status === 'HEALED'
                ? 'bg-amber-400'
                : 'bg-rose-500';
          return (
            <div
              key={sub.subsystem}
              className="rounded border border-white/5 bg-[#0D1017] px-2.5 py-1.5"
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-medium text-slate-200">{sub.label}</span>
                <span className="font-mono tabular-nums text-slate-300">
                  {sub.score}%
                  {sub.healedCount > 0 ? ` · ${sub.healedCount} healed` : ''}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all ${barColor}`}
                  style={{ width: `${Math.max(4, Math.min(100, sub.score))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Calibration Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-white/5 bg-[#0D1017] px-2.5 py-1.5 font-mono text-[10px] text-slate-400">
        <span>
          raw:{report.rawDefects} · healed:{report.healedCount} · err:{report.remainingErrors}
        </span>
        {report.healLog.length > 0 ? (
          <button
            type="button"
            onClick={() => setShowHealLog((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <Wrench className="h-3 w-3" />
            Log ({report.healLog.length})
            {showHealLog ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        ) : (
          <span>
            lift:+{memory.calibration.rootLiftBias.toFixed(2)}m · arm:{memory.calibration.armClearanceBias.toFixed(3)}m
          </span>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleRunFullMatrix}
          data-testid="btn-run-full-matrix"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded border border-sky-400/30 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 cursor-pointer"
        >
          <Activity className="h-3.5 w-3.5" />
          Run Full Matrix Audit
        </button>
        <button
          type="button"
          onClick={handleSelfImprove}
          data-testid="btn-self-improve"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded border border-amber-400/30 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25 cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Self-Improve Cycle
        </button>
      </div>

      {/* Expandable Heal Log */}
      {showHealLog && report.healLog.length > 0 && (
        <div className="max-h-36 space-y-1 overflow-y-auto rounded border border-white/5 bg-[#0D1017] p-2 font-mono text-[10px]">
          {report.healLog.slice(0, 24).map((h, idx) => (
            <div key={`${h.ruleId}-${idx}`} className="flex items-start justify-between gap-2 text-slate-300">
              <span className="truncate">
                <span className="text-amber-300">{h.ruleId}</span> · {h.field}
              </span>
              <span className="shrink-0 text-slate-400">
                {h.before.toFixed(2)} → <span className="text-emerald-300">{h.after.toFixed(2)}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Recent Self-Improvement Iteration Note */}
      {memory.history.length > 0 && (
        <div className="text-[10px] text-slate-400">
          Last cycle (#{memory.history[memory.history.length - 1].iteration}):{' '}
          <span className="font-mono text-slate-200">
            {memory.history[memory.history.length - 1].calibrationDelta}
          </span>
        </div>
      )}
    </section>
  );
};
