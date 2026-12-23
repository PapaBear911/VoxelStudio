import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clapperboard,
  Download,
  Film,
  Grid,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import type { CliLayeredGateReport, VideoCompositionConfig } from '../../types/studio';
import type { ProductionState } from '../../types/pipeline';
import {
  buildProductionManifestBundle,
  generateAssSubtitles,
  type ContactSheetQaReport,
  type LearningBlock,
  type SpliceReviewReport,
} from '../../pipeline/workflowEngine';
import { evaluateFilmCrewRoster } from '../../engine/filmCrewAgents';

interface WorkflowPipelinePanelProps {
  state: ProductionState;
  config: VideoCompositionConfig;
  contactSheet: ContactSheetQaReport | null;
  isCapturingSheet: boolean;
  sheetProgress: number;
  spliceReview: SpliceReviewReport | null;
  isRunningSpliceReview: boolean;
  onCaptureContactSheet: () => void;
  onRunSpliceReview: () => void;
  onApplyPolishPass: () => void;
  onExportMasterMp4?: () => void;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const WorkflowPipelinePanel: React.FC<WorkflowPipelinePanelProps> = ({
  state,
  config,
  contactSheet,
  isCapturingSheet,
  sheetProgress,
  spliceReview,
  isRunningSpliceReview,
  onCaptureContactSheet,
  onRunSpliceReview,
  onApplyPolishPass,
}) => {
  const [blocks, setBlocks] = useState<LearningBlock[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [diskFreeGb, setDiskFreeGb] = useState<number | null>(null);
  const [cleanupMsg, setCleanupMsg] = useState<string | null>(null);
  const [isCleaning, setIsCleaning] = useState(false);

  // Extract /learn form
  const [showLearnForm, setShowLearnForm] = useState(false);
  const [learnTitle, setLearnTitle] = useState('');
  const [learnRule, setLearnRule] = useState('');
  const [learnSaving, setLearnSaving] = useState(false);

  // 9-Specialist Film Crew Audit + 5-Layer Autonomous CLI QA Gates
  const filmCrewAudit = useMemo(
    () => evaluateFilmCrewRoster(state, config),
    [state, config]
  );
  const [cliGateReport, setCliGateReport] = useState<CliLayeredGateReport | null>(null);
  const [isRunningCliGates, setIsRunningCliGates] = useState(false);
  const [cliGateError, setCliGateError] = useState<string | null>(null);

  const handleRunCliLayeredGates = async () => {
    setIsRunningCliGates(true);
    setCliGateError(null);
    try {
      const res = await fetch('/api/qa/cli-gates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strict: true,
          config,
          state,
          skipUnitTests: false,
        }),
      });
      const data = (await res.json()) as { report?: CliLayeredGateReport; error?: string };
      if (!res.ok || !data.report) {
        setCliGateError(data.error || '5-Layer CLI QA Gate run failed.');
        return;
      }
      setCliGateReport(data.report);
    } catch (err) {
      setCliGateError(err instanceof Error ? err.message : 'CLI QA Gate network error.');
    } finally {
      setIsRunningCliGates(false);
    }
  };

  const loadLearningBlocks = async (q = '') => {
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      const res = await fetch(`/api/learning/blocks${qs}`);
      if (!res.ok) return;
      const data = (await res.json()) as { blocks?: LearningBlock[]; diskFreeGb?: number };
      if (Array.isArray(data.blocks)) setBlocks(data.blocks);
      if (typeof data.diskFreeGb === 'number') setDiskFreeGb(data.diskFreeGb);
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    void loadLearningBlocks('');
  }, []);

  const handleExtractLearn = async () => {
    if (learnTitle.trim().length < 3 || learnRule.trim().length < 8) return;
    setLearnSaving(true);
    try {
      const res = await fetch('/api/learning/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: learnTitle.trim(),
          rule: learnRule.trim(),
          scope: 'GLOBAL',
          projectId: state.productionId,
          tags: ['qa', 'verified', 'workflow'],
        }),
      });
      if (res.ok) {
        setLearnTitle('');
        setLearnRule('');
        setShowLearnForm(false);
        await loadLearningBlocks(searchQuery);
      }
    } finally {
      setLearnSaving(false);
    }
  };

  const handleCleanupWorkspace = async () => {
    setIsCleaning(true);
    setCleanupMsg(null);
    try {
      const res = await fetch('/api/workspace/cleanup', { method: 'POST' });
      const data = (await res.json()) as { message?: string; diskFreeGb?: number };
      if (typeof data.diskFreeGb === 'number') setDiskFreeGb(data.diskFreeGb);
      setCleanupMsg(data.message ?? 'Workspace temp files cleaned.');
    } catch {
      setCleanupMsg('Cleanup request failed.');
    } finally {
      setIsCleaning(false);
    }
  };

  const handleDownloadManifests = () => {
    const bundle = buildProductionManifestBundle(state, config);
    triggerDownload(
      `manifest-bundle-${config.id}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json'
    );
  };

  const handleDownloadAss = () => {
    const ass = generateAssSubtitles(config.wordTimings, config.aspectRatio, config.title);
    triggerDownload(`subtitles-${config.id}.ass`, ass, 'text/plain;charset=utf-8');
  };

  return (
    <div className="space-y-4">
      {/* Compact 8-Stage Pipeline Banner */}
      <section className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-white">8-Stage Production Workflow</h3>
            <p className="text-[11px] text-slate-400">
              Native workspace pipeline: KB Retrieval · Manifests · -16 LUFS · 4×3 Contact Sheet · 4-Agent QA
            </p>
          </div>
          {diskFreeGb !== null && (
            <span
              className={`font-mono text-[10px] font-semibold tabular-nums whitespace-nowrap ${
                diskFreeGb >= 2.5 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {diskFreeGb} GB free
            </span>
          )}
        </div>

        {/* Stage 2 & 4 Quick Exports */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={handleDownloadManifests}
            data-testid="download-manifest-bundle"
            className="flex items-center justify-center gap-1.5 rounded border border-white/12 bg-[#191E2A] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-amber-500/50 hover:text-white transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" />
            <span>Manifest Bundle</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadAss}
            data-testid="download-subtitles-ass"
            className="flex items-center justify-center gap-1.5 rounded border border-white/12 bg-[#191E2A] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-amber-500/50 hover:text-white transition-colors"
          >
            <Film className="h-3.5 w-3.5 text-sky-400" />
            <span>subtitles.ass</span>
          </button>
        </div>
      </section>

      {/* 9-Specialist Film Crew Production Roster */}
      <section
        data-testid="film-crew-audit-section"
        className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Clapperboard className="h-3.5 w-3.5 text-amber-400" />
            <h3 className="text-xs font-semibold text-white">9-Specialist Film Crew Roster</h3>
          </div>
          <span
            data-testid="film-crew-overall-score"
            className={`font-mono text-[10px] font-bold tabular-nums ${
              filmCrewAudit.readyForMasterRender ? 'text-emerald-400' : 'text-amber-300'
            }`}
          >
            {filmCrewAudit.overallScore}/100 · {filmCrewAudit.readyForMasterRender ? 'CLEARED' : 'REVIEW'}
          </span>
        </div>
        <p className="text-[11px] text-slate-400">
          Live pre-production to master-render audit for{' '}
          <span className="text-slate-200 font-medium">{filmCrewAudit.kitLabel}</span>.
        </p>
        <div className="divide-y divide-white/8 rounded border border-white/10 bg-[#0F131C] max-h-60 overflow-y-auto">
          {filmCrewAudit.agents.map((agent) => (
            <div key={agent.roleId} className="px-2.5 py-2 space-y-0.5 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-100 truncate">
                  {agent.roleTitle}
                </span>
                <span
                  className={`font-mono text-[10px] font-bold shrink-0 tabular-nums ${
                    agent.status === 'PASS'
                      ? 'text-emerald-400'
                      : agent.status === 'WARN'
                        ? 'text-amber-300'
                        : 'text-rose-400'
                  }`}
                >
                  {agent.status} · {agent.score}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 leading-snug">{agent.verdict}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5-Layer Autonomous & Strict CLI QA Gates */}
      <section
        data-testid="cli-layered-gates-section"
        className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Terminal className="h-3.5 w-3.5 text-emerald-400" />
            <h3 className="text-xs font-semibold text-white">5-Layer Autonomous CLI QA Gate</h3>
          </div>
          {cliGateReport && (
            <span
              data-testid="cli-gate-verdict"
              className={`font-mono text-[10px] font-bold ${
                cliGateReport.passed ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {cliGateReport.passed ? '5/5 PASS' : 'GATE FAIL'} · {cliGateReport.totalDurationMs}ms
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-400">
          Runs L1 Schema &amp; Crew → L2 Sculta Strict Manifold → L3 Pure-Logic Tests → L4 Score/FFmpeg → L5 Remotion &amp; Video QA. CLI:{' '}
          <code className="font-mono text-[10px] text-amber-300">npm run qa:gates</code>
        </p>

        {cliGateError && (
          <p role="alert" className="text-[11px] text-rose-400">
            {cliGateError}
          </p>
        )}

        <button
          type="button"
          data-testid="run-cli-gates-btn"
          disabled={isRunningCliGates}
          onClick={handleRunCliLayeredGates}
          className="flex w-full items-center justify-center gap-1.5 rounded bg-emerald-500 px-3 py-1.5 text-xs font-bold text-[#0B0D12] hover:bg-emerald-400 disabled:opacity-60 transition-colors"
        >
          {isRunningCliGates ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Running 5 Strict QA Layers…</span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Run 5-Layer Strict CLI Gate</span>
            </>
          )}
        </button>

        {cliGateReport && (
          <div
            data-testid="cli-gate-results"
            className="divide-y divide-white/8 rounded border border-white/10 bg-[#0F131C]"
          >
            {cliGateReport.layers.map((layer) => (
              <div key={layer.id} className="px-2.5 py-2 space-y-0.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-100 truncate">
                    L{layer.layer} · {layer.name}
                  </span>
                  <span
                    className={`font-mono text-[10px] font-bold shrink-0 tabular-nums ${
                      layer.status === 'PASS'
                        ? 'text-emerald-400'
                        : layer.status === 'WARN'
                          ? 'text-amber-300'
                          : 'text-rose-400'
                    }`}
                  >
                    {layer.status} · {layer.durationMs}ms
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 leading-snug">{layer.summary}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Stage 5: Pre-Render 4x3 Contact Sheet & Cut-Boundary Gate */}
      <section className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Grid className="h-3.5 w-3.5 text-amber-400" />
            <h3 className="text-xs font-semibold text-white">Pre-Render 4×3 Contact Sheet Gate</h3>
          </div>
          {contactSheet && (
            <span
              data-testid="contact-sheet-gate-status"
              className={`font-mono text-[10px] font-bold ${
                contactSheet.gatePassed ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {contactSheet.gatePassed ? 'GATE PASS' : 'GATE ALERT'}
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-400">
          Captures 12 frames (1280×720) + N-2/N-1 cut boundary and validates{' '}
          <span className="font-mono text-slate-300">last_frame_mad &lt;= 22.0</span> &amp;{' '}
          <span className="font-mono text-slate-300">max_osc &lt;= 0.15</span>.
        </p>

        <button
          type="button"
          onClick={onCaptureContactSheet}
          disabled={isCapturingSheet}
          data-testid="capture-contact-sheet-btn"
          className="flex w-full items-center justify-center gap-2 rounded bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors"
        >
          {isCapturingSheet ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Capturing 4×3 Sheet ({sheetProgress}%)…</span>
            </>
          ) : (
            <>
              <Grid className="h-3.5 w-3.5" />
              <span>Capture 4×3 Contact Sheet &amp; Cut Gate</span>
            </>
          )}
        </button>

        {contactSheet && (
          <div className="space-y-2 pt-1">
            <img
              src={contactSheet.dataUrl}
              alt="4x3 Pre-Render Contact Sheet"
              className="w-full rounded border border-white/10 bg-[#0B0D12]"
            />
            <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] tabular-nums">
              <div className="rounded bg-[#0F131C] px-2 py-1 border border-white/5">
                <span className="block text-slate-500">N-2/N-1 MAD</span>
                <span
                  className={
                    contactSheet.lastFrameMad <= 22 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'
                  }
                >
                  {contactSheet.lastFrameMad.toFixed(2)} / 22
                </span>
              </div>
              <div className="rounded bg-[#0F131C] px-2 py-1 border border-white/5">
                <span className="block text-slate-500">MAX OSC</span>
                <span
                  className={
                    contactSheet.maxOsc <= 0.15 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'
                  }
                >
                  {contactSheet.maxOsc.toFixed(3)} / 0.15
                </span>
              </div>
              <div className="rounded bg-[#0F131C] px-2 py-1 border border-white/5">
                <span className="block text-slate-500">BLACK/FREEZE</span>
                <span
                  className={
                    contactSheet.blackFrameCount === 0 && contactSheet.freezeEventCount === 0
                      ? 'text-emerald-400 font-semibold'
                      : 'text-rose-400 font-semibold'
                  }
                >
                  {contactSheet.blackFrameCount} / {contactSheet.freezeEventCount}
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Stage 6: First-Render 4-Agent Parallel Splice Review */}
      <section className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-sky-400" />
            <h3 className="text-xs font-semibold text-white">4-Agent Parallel Splice Review</h3>
          </div>
          {spliceReview && (
            <span className="font-mono text-[10px] text-slate-300 tabular-nums">
              P0:{spliceReview.p0Count} · P1:{spliceReview.p1Count} · P2:{spliceReview.p2Count}
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-400">
          Spawns 4 specialist reviewers (Screenplay/Bible, Technical QA, Physics/Emotion, Cinematography) across all {state.screenplay.scenes.length} scene splices.
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRunSpliceReview}
            disabled={isRunningSpliceReview}
            data-testid="run-splice-review-btn"
            className="flex flex-1 items-center justify-center gap-1.5 rounded border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-60 transition-colors"
          >
            {isRunningSpliceReview ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Auditing 4 Agents…</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Run 4-Agent Splice Audit</span>
              </>
            )}
          </button>
          {spliceReview && (
            <button
              type="button"
              onClick={onApplyPolishPass}
              className="flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap"
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>Polish Pass</span>
            </button>
          )}
        </div>

        {spliceReview && (
          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] text-emerald-300 font-medium">
              {spliceReview.consolidatedPolishSummary}
            </p>
            <div className="divide-y divide-white/10 rounded border border-white/10 bg-[#0F131C]">
              {spliceReview.findings.map((f) => (
                <div key={f.id} className="px-2.5 py-2 space-y-0.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-200 truncate">{f.agent}</span>
                    <span
                      className={`font-mono text-[10px] font-bold shrink-0 ${
                        f.severity === 'P0'
                          ? 'text-rose-400'
                          : f.severity === 'P1'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      {f.severity} · {f.sceneId}
                    </span>
                  </div>
                  <p className="text-slate-400">{f.summary}</p>
                  <p className="font-mono text-[10px] text-slate-300">Action: {f.fixAction}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Stage 1 & 8: Learning Blocks KB + /learn Extraction + Workspace Cleanup */}
      <section className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
            <h3 className="text-xs font-semibold text-white">
              Learning Blocks KB ({blocks.length})
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowLearnForm((v) => !v)}
              data-testid="toggle-learn-form-btn"
              className="flex items-center gap-1 rounded border border-white/15 bg-[#191E2A] px-2 py-1 text-[10px] font-medium text-slate-200 hover:border-emerald-500/40"
            >
              <Plus className="h-3 w-3" />
              <span>/learn</span>
            </button>
            <button
              type="button"
              onClick={handleCleanupWorkspace}
              disabled={isCleaning}
              data-testid="cleanup-workspace-btn"
              className="flex items-center gap-1 rounded border border-white/15 bg-[#191E2A] px-2 py-1 text-[10px] font-medium text-slate-200 hover:border-amber-500/40 disabled:opacity-60"
            >
              <Trash2 className="h-3 w-3" />
              <span>{isCleaning ? 'Cleaning…' : 'Cleanup'}</span>
            </button>
          </div>
        </div>

        {cleanupMsg && (
          <p className="text-[11px] text-emerald-300 font-mono">{cleanupMsg}</p>
        )}

        {showLearnForm && (
          <div className="rounded border border-emerald-500/30 bg-[#0F131C] p-2.5 space-y-2">
            <input
              type="text"
              value={learnTitle}
              onChange={(e) => setLearnTitle(e.target.value)}
              placeholder="Learning block title (e.g. Rim light balance on obsidian cliffs)"
              className="w-full rounded border border-white/12 bg-[#161B26] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <textarea
              rows={2}
              value={learnRule}
              onChange={(e) => setLearnRule(e.target.value)}
              placeholder="Verified production rule to enforce on future runs..."
              className="w-full rounded border border-white/12 bg-[#161B26] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleExtractLearn}
              disabled={learnSaving || learnTitle.trim().length < 3 || learnRule.trim().length < 8}
              className="flex items-center gap-1.5 rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{learnSaving ? 'Saving…' : 'Save Verified Learning Block'}</span>
            </button>
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              void loadLearningBlocks(e.target.value);
            }}
            placeholder="Search Learning Blocks (depthWrite, LUFS, MAD, 50s)..."
            className="w-full rounded border border-white/12 bg-[#10141E] pl-8 pr-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="divide-y divide-white/10 rounded border border-white/10 bg-[#0F131C] max-h-56 overflow-y-auto">
          {blocks.map((b) => (
            <div key={b.id} className="px-2.5 py-2 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold text-amber-300 truncate">
                  {b.id}
                </span>
                <span className="font-mono text-[10px] text-slate-500 shrink-0">{b.qaCode}</span>
              </div>
              <p className="text-[11px] font-medium text-slate-200">{b.title}</p>
              <p className="text-[11px] text-slate-400 leading-relaxed">{b.rule}</p>
            </div>
          ))}
          {blocks.length === 0 && (
            <p className="px-3 py-3 text-[11px] text-slate-500">No matching Learning Blocks.</p>
          )}
        </div>
      </section>
    </div>
  );
};
