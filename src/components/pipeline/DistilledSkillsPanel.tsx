import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clapperboard,
  Copy,
  Download,
  Film,
  Loader2,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wand2,
} from 'lucide-react';
import type { VideoCompositionConfig } from '../../types/studio';
import type { ScreenplayScene, StoryBible } from '../../types/pipeline';
import {
  AI_MOTION_LIBRARY_CATEGORIES,
  DISTILLED_SKILLS_REGISTRY,
  FACELESS_SHORTS_SKILLS,
  FACELESS_SHORTS_TRACKS,
  STICKMAN_DIRECTOR_B_STYLES,
  buildBangMotionStyleBrief,
  buildFacelessBeatsJson,
  buildFacelessSfxPlanJson,
  buildVoxExplainerPlan,
  evaluateStickmanDualFormatGate,
  filterMotionLibrary,
  type FacelessShortsTrackId,
  type MotionEffectCategory,
  type StickmanDirectorStyleId,
} from '../../engine/distilledSkills';
import { compileHyperframesComposition } from '../../engine/hyperframesExporter';
import { hashCompositionSeed } from '../../engine/remotionCore';

interface HyperframesStatusResponse {
  installed: boolean;
  version: string | null;
  binaryPath: string | null;
  localizeFontsAvailable: boolean;
  nodeVersion: string;
}

interface HyperframesCommandResponse {
  ok: boolean;
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  elapsedMs: number;
}

interface DistilledSkillsPanelProps {
  config: VideoCompositionConfig;
  scenes: ScreenplayScene[];
  storyBible: StoryBible;
  onChangeConfig: (
    nextOrUpdater:
      | VideoCompositionConfig
      | ((prev: VideoCompositionConfig) => VideoCompositionConfig)
  ) => void;
}

type SkillsSectionTab = 'library' | 'director' | 'pipeline' | 'hyperframes';

function downloadTextFile(content: string, fileName: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const DistilledSkillsPanel: React.FC<DistilledSkillsPanelProps> = ({
  config,
  scenes,
  storyBible,
  onChangeConfig,
}) => {
  const [section, setSection] = useState<SkillsSectionTab>('library');
  const [motionQuery, setMotionQuery] = useState('');
  const [motionCategory, setMotionCategory] = useState<MotionEffectCategory | 'All'>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [track, setTrack] = useState<FacelessShortsTrackId>('make-short');
  const [activeDirectorStyle, setActiveDirectorStyle] = useState<StickmanDirectorStyleId>('B5');
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);
  const [hfStatus, setHfStatus] = useState<HyperframesStatusResponse | null>(null);
  const [hfBusy, setHfBusy] = useState<'doctor' | 'lint' | null>(null);
  const [hfResult, setHfResult] = useState<HyperframesCommandResponse | null>(null);

  const seedHash = useMemo(() => hashCompositionSeed(config), [config]);

  const filteredEffects = useMemo(
    () => filterMotionLibrary(motionQuery, motionCategory),
    [motionQuery, motionCategory]
  );

  const bangBrief = useMemo(
    () => buildBangMotionStyleBrief(config, scenes, storyBible),
    [config, scenes, storyBible]
  );

  const voxPlan = useMemo(
    () => buildVoxExplainerPlan(config, scenes, storyBible),
    [config, scenes, storyBible]
  );

  const beatsDoc = useMemo(
    () => buildFacelessBeatsJson(config, scenes, track),
    [config, scenes, track]
  );

  const sfxDoc = useMemo(
    () => buildFacelessSfxPlanJson(config, scenes, track),
    [config, scenes, track]
  );

  const directorGate = useMemo(
    () => evaluateStickmanDualFormatGate(activeDirectorStyle, config.aspectRatio, 1),
    [activeDirectorStyle, config.aspectRatio]
  );

  const hyperframesHtml = useMemo(
    () => compileHyperframesComposition(config, scenes, storyBible),
    [config, scenes, storyBible]
  );

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/hyperframes/status');
        if (!res.ok) return;
        const data = (await res.json()) as { status?: HyperframesStatusResponse };
        if (data.status) setHfStatus(data.status);
      } catch {
        // non-blocking
      }
    })();
  }, []);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore in headless browsers
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
  };

  const handleApplyDirectorStyle = (styleId: StickmanDirectorStyleId) => {
    const spec = STICKMAN_DIRECTOR_B_STYLES.find((s) => s.id === styleId);
    if (!spec) return;
    setActiveDirectorStyle(styleId);
    onChangeConfig((prev) => ({
      ...prev,
      templateStyle: spec.mappedKit,
      captionStyle: spec.mappedCaptionStyle,
      rickClips: {
        ...(prev.rickClips ?? {
          clip: spec.mappedClip,
          strokeWidth: spec.strokeWidth,
          paperBorder: spec.paperBorder,
          comicFxEnabled: spec.comicFxEnabled,
          accentColor: spec.accentColor,
          secondaryCharacterEnabled: spec.secondaryCharacterEnabled,
          cutCadenceSec: spec.cutCadenceSec,
        }),
        clip: spec.mappedClip,
        strokeWidth: spec.strokeWidth,
        paperBorder: spec.paperBorder,
        comicFxEnabled: spec.comicFxEnabled,
        accentColor: spec.accentColor,
        secondaryCharacterEnabled: spec.secondaryCharacterEnabled,
        cutCadenceSec: spec.cutCadenceSec,
      },
    }));
    setAppliedBanner(`Applied ${spec.id} ${spec.name} (${spec.mappedKit}) to live stage.`);
    setTimeout(() => setAppliedBanner(null), 3200);
  };

  const handleRunHfDoctor = async () => {
    setHfBusy('doctor');
    setHfResult(null);
    try {
      const res = await fetch('/api/hyperframes/doctor', { method: 'POST' });
      const data = (await res.json()) as { result?: HyperframesCommandResponse };
      if (data.result) setHfResult(data.result);
    } catch (err) {
      setHfResult({
        ok: false,
        command: 'hyperframes doctor',
        exitCode: null,
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Request failed',
        elapsedMs: 0,
      });
    } finally {
      setHfBusy(null);
    }
  };

  const handleRunHfLint = async () => {
    setHfBusy('lint');
    setHfResult(null);
    try {
      const res = await fetch('/api/hyperframes/lint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html: hyperframesHtml }),
      });
      const data = (await res.json()) as { result?: HyperframesCommandResponse; error?: string };
      if (data.result) {
        setHfResult(data.result);
      } else {
        setHfResult({
          ok: false,
          command: 'hyperframes lint',
          exitCode: null,
          stdout: '',
          stderr: data.error || 'Lint failed',
          elapsedMs: 0,
        });
      }
    } catch (err) {
      setHfResult({
        ok: false,
        command: 'hyperframes lint',
        exitCode: null,
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Request failed',
        elapsedMs: 0,
      });
    } finally {
      setHfBusy(null);
    }
  };

  return (
    <div
      data-testid="distilled-skills-panel"
      className="flex h-full flex-col overflow-y-auto p-4 space-y-4"
    >
      {/* Header & Registry Summary */}
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Motion & Director Skills</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              HyperFrames CLI + 5 distilled motion, Vox explainer, faceless shorts, and stickman director kits running locally.
            </p>
          </div>
          <span
            data-testid="hyperframes-cli-badge"
            className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
              hfStatus?.installed
                ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                : 'border-white/10 bg-[#141822] text-slate-400'
            }`}
          >
            {hfStatus ? (hfStatus.installed ? `HF v${hfStatus.version || '0.10'}` : 'HF Missing') : 'Checking…'}
          </span>
        </div>

        {/* Sub-navigation */}
        <div className="grid grid-cols-4 gap-1 rounded-md bg-[#0F1219] p-1">
          {(
            [
              ['library', '24 Effects', Sparkles],
              ['director', 'B-Styles', Clapperboard],
              ['pipeline', 'Vox & Shorts', Film],
              ['hyperframes', 'HyperFrames', Terminal],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              data-testid={`skills-tab-${id}`}
              onClick={() => setSection(id)}
              className={`flex items-center justify-center gap-1 rounded py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                section === id
                  ? 'bg-[#1F2636] text-amber-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {appliedBanner && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300"
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{appliedBanner}</span>
        </div>
      )}

      {/* TAB 1: AI Motion Library (24 Effects) */}
      {section === 'library' && (
        <div className="space-y-3" data-testid="motion-library-section">
          <div className="flex flex-col gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="search"
                value={motionQuery}
                onChange={(e) => setMotionQuery(e.target.value)}
                placeholder="Search 24 motion recipes (map, pop, glitch, cursor…)"
                aria-label="Search motion library"
                data-testid="motion-search-input"
                className="w-full rounded-md border border-white/10 bg-[#141822] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(['All', ...AI_MOTION_LIBRARY_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  data-testid={`motion-cat-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                  onClick={() => setMotionCategory(cat)}
                  className={`rounded border px-2 py-1 text-[10px] font-medium transition-colors whitespace-nowrap ${
                    motionCategory === cat
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                      : 'border-white/10 bg-[#141822] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <p className="font-mono text-[10px] text-slate-400 tabular-nums">
            Showing {filteredEffects.length} of 24 curated recipes (apenasdouglas/ai-motion-library)
          </p>

          <div className="space-y-2">
            {filteredEffects.map((fx) => (
              <div
                key={fx.id}
                data-testid={`motion-effect-${fx.id}`}
                className="rounded-md border border-white/10 bg-[#141822] p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {String(fx.id).padStart(2, '0')} · {fx.name}
                    </p>
                    <p className="font-mono text-[10px] text-slate-400">
                      {fx.category} · {fx.durationSec}s · {fx.easing} · {fx.stack}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        `fx-${fx.id}`,
                        `${fx.name} (${fx.stack}, ${fx.durationSec}s, easing: ${fx.easing}): ${fx.promptTemplate}`
                      )
                    }
                    className="flex shrink-0 items-center gap-1 rounded border border-white/10 bg-[#1B2130] px-2 py-1 text-[10px] font-medium text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
                  >
                    {copiedId === `fx-${fx.id}` ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedId === `fx-${fx.id}` ? 'Copied' : 'Prompt'}</span>
                  </button>
                </div>
                <p className="text-[11px] leading-snug text-slate-300">{fx.promptTemplate}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Stickman Video Director (B1–B5, B9 Whiteboard) */}
      {section === 'director' && (
        <div className="space-y-3" data-testid="stickman-director-section">
          <div className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">
                Dual-Format Safety Gate ({config.aspectRatio})
              </span>
              <span
                className={
                  directorGate.passed
                    ? 'font-mono text-[10px] font-semibold text-emerald-400'
                    : 'font-mono text-[10px] font-semibold text-amber-300'
                }
              >
                {directorGate.passed ? 'PASS' : 'CHECK'} · max {directorGate.maxAllowedLines} line(s)
              </span>
            </div>
            <p className="text-slate-400">
              Safe margins: top {directorGate.portraitSafeZone.topPct}% · bottom{' '}
              {directorGate.portraitSafeZone.bottomPct}% · sides {directorGate.portraitSafeZone.sidePct}%
            </p>
          </div>

          <div className="space-y-2">
            {STICKMAN_DIRECTOR_B_STYLES.map((st) => {
              const isSelected = activeDirectorStyle === st.id;
              return (
                <div
                  key={st.id}
                  data-testid={`director-style-${st.id}`}
                  className={`rounded-md border p-3 space-y-2 transition-colors ${
                    isSelected
                      ? 'border-amber-500/50 bg-[#181D29]'
                      : 'border-white/10 bg-[#141822]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: st.accentColor }}
                        />
                        <h3 className="text-xs font-semibold text-white">
                          {st.id} · {st.name}
                        </h3>
                        {st.id === 'B9' && (
                          <span className="font-mono text-[10px] text-sky-300 font-semibold">
                            $0-API Local
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300">{st.paletteDesc}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                        Kit: {st.mappedKit} · Captions: max {st.maxCaptionLines} line(s) · Cut: {st.cutCadenceSec}s
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid={`apply-director-${st.id}`}
                      onClick={() => handleApplyDirectorStyle(st.id)}
                      className="flex shrink-0 items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-[#0B0D12] hover:bg-amber-400 whitespace-nowrap"
                    >
                      <Wand2 className="h-3 w-3" />
                      <span>Apply</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Vox Explainer + Faceless Shorts + Bang Motion Style Brief */}
      {section === 'pipeline' && (
        <div className="space-y-4" data-testid="vox-faceless-section">
          {/* Faceless Shorts Track Selector */}
          <div className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-white">
                Faceless Shorts Tracks
              </h3>
              <span className="font-mono text-[10px] text-emerald-400">Local-First</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {FACELESS_SHORTS_TRACKS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`faceless-track-${t.id}`}
                  onClick={() => setTrack(t.id)}
                  className={`rounded border px-2 py-1.5 text-[10px] font-semibold transition-colors ${
                    track === t.id
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                      : 'border-white/10 bg-[#0F1219] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.id}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                data-testid="download-beats-json"
                onClick={() =>
                  downloadTextFile(
                    JSON.stringify(beatsDoc, null, 2),
                    `beats-${track}-${seedHash}.json`,
                    'application/json'
                  )
                }
                className="flex items-center gap-1 rounded border border-white/10 bg-[#1B2130] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-amber-500/50"
              >
                <Download className="h-3 w-3 text-amber-400" />
                <span>beats.json ({beatsDoc.beats.length})</span>
              </button>
              <button
                type="button"
                data-testid="download-sfx-json"
                onClick={() =>
                  downloadTextFile(
                    JSON.stringify(sfxDoc, null, 2),
                    `sfx-plan-${track}-${seedHash}.json`,
                    'application/json'
                  )
                }
                className="flex items-center gap-1 rounded border border-white/10 bg-[#1B2130] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-amber-500/50"
              >
                <Download className="h-3 w-3 text-sky-400" />
                <span>sfx-plan.json ({sfxDoc.cues.length})</span>
              </button>
            </div>
            <div className="border-t border-white/8 pt-2 grid grid-cols-1 gap-1 text-[10px] text-slate-400">
              {FACELESS_SHORTS_SKILLS.map((sk) => (
                <div key={sk.id} className="flex gap-1.5">
                  <code className="text-amber-300 font-mono shrink-0">{sk.id}</code>
                  <span>— {sk.role}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Vox Explainer 6-Stage Local Blueprint */}
          <div className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-white">Vox Explainer Local Blueprint</h3>
              <span className="font-mono text-[10px] text-emerald-400">No Paid Keys</span>
            </div>
            <div className="space-y-1.5">
              {voxPlan.stages.map((st) => (
                <div
                  key={st.id}
                  className="flex items-start justify-between gap-2 rounded bg-[#0F1219] px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-100">
                      {st.step}. {st.label}
                    </p>
                    <p className="text-[10px] text-slate-400">{st.detail}</p>
                  </div>
                  <span
                    className={`font-mono text-[10px] shrink-0 font-semibold ${
                      st.status === 'ready' ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {st.status.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Bang Motion Anti-Slide Style Brief */}
          <div className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-white">Bang Motion Style Brief</h3>
              <button
                type="button"
                data-testid="copy-bang-brief"
                onClick={() => void handleCopy('bang-brief', JSON.stringify(bangBrief, null, 2))}
                className="flex items-center gap-1 rounded border border-white/10 bg-[#1B2130] px-2 py-1 text-[10px] text-slate-200 hover:border-amber-500/50"
              >
                {copiedId === 'bang-brief' ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>{copiedId === 'bang-brief' ? 'Copied' : 'Brief JSON'}</span>
              </button>
            </div>
            <p className="font-mono text-[10px] text-amber-300">
              {bangBrief.motionSignature} · {bangBrief.displayFont}
            </p>
            <ul className="space-y-1 text-[11px]">
              {bangBrief.antiSlideChecklist.map((rule) => (
                <li key={rule.id} className="flex items-start gap-1.5 text-slate-300">
                  <span className={rule.passed ? 'text-emerald-400' : 'text-amber-400'}>
                    {rule.passed ? '✓' : '!'}
                  </span>
                  <span>
                    <strong className="text-slate-100">{rule.label}:</strong> {rule.note}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 4: HyperFrames Live CLI & Registry */}
      {section === 'hyperframes' && (
        <div className="space-y-3" data-testid="hyperframes-cli-section">
          <div className="rounded-md border border-sky-500/30 bg-[#121722] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 text-sky-400" />
                <h3 className="text-xs font-semibold text-white">HyperFrames CLI Control</h3>
              </div>
              <span className="font-mono text-[10px] text-slate-300">
                {hfStatus?.installed
                  ? `v${hfStatus.version || 'installed'} · ${hfStatus.nodeVersion}`
                  : 'Not detected'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="run-hf-doctor"
                disabled={hfBusy !== null}
                onClick={() => void handleRunHfDoctor()}
                className="flex items-center justify-center gap-1.5 rounded-md bg-sky-500 px-3 py-1.5 text-xs font-bold text-[#0B0D12] hover:bg-sky-400 disabled:opacity-50"
              >
                {hfBusy === 'doctor' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                <span>Run Doctor</span>
              </button>
              <button
                type="button"
                data-testid="run-hf-lint"
                disabled={hfBusy !== null}
                onClick={() => void handleRunHfLint()}
                className="flex items-center justify-center gap-1.5 rounded-md border border-sky-500/45 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
              >
                {hfBusy === 'lint' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>Lint HTML</span>
              </button>
            </div>

            {hfResult && (
              <div
                data-testid="hf-command-output"
                className="rounded border border-white/10 bg-[#090B10] p-2.5 space-y-1 text-[10px] font-mono"
              >
                <div className="flex items-center justify-between">
                  <span className={hfResult.ok ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                    {hfResult.command} · {hfResult.ok ? 'PASS' : `EXIT ${hfResult.exitCode ?? '?'}`}
                  </span>
                  <span className="text-slate-400 tabular-nums">{hfResult.elapsedMs}ms</span>
                </div>
                <pre className="max-h-40 overflow-auto whitespace-pre-wrap text-slate-300">
                  {(hfResult.stdout || hfResult.stderr || 'No output').trim()}
                </pre>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-200">
              Installed & Distilled Sources ({DISTILLED_SKILLS_REGISTRY.length})
            </h3>
            {DISTILLED_SKILLS_REGISTRY.map((entry) => (
              <div
                key={entry.id}
                className="rounded-md border border-white/10 bg-[#141822] p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-white">{entry.name}</p>
                  <span
                    className={`font-mono text-[10px] ${
                      entry.installKind === 'npm_installed' ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {entry.installKind === 'npm_installed' ? 'npm installed' : 'distilled'}
                  </span>
                </div>
                <p className="font-mono text-[10px] text-slate-400">{entry.source}</p>
                <p className="text-[11px] text-slate-300">{entry.localAdaptation}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
