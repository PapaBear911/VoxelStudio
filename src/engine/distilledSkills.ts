import type {
  AspectRatio,
  CaptionStyle,
  RickClipsPoseClip,
  Stickman2DKitStyle,
  VideoCompositionConfig,
} from '../types/studio.ts';
import type { ScreenplayScene, StoryBible } from '../types/pipeline.ts';

export type DistilledSourceId =
  | 'hyperframes'
  | 'bang-motion'
  | 'vox-explainer-skill'
  | 'claude-faceless-shorts-creator'
  | 'ai-motion-library'
  | 'stickman-video-director';

export interface DistilledSkillEntry {
  id: DistilledSourceId;
  name: string;
  source: string;
  installKind: 'npm_installed' | 'distilled_local';
  licenseNote: string;
  summary: string;
  localAdaptation: string;
  cliReference: string;
}

export const DISTILLED_SKILLS_REGISTRY: DistilledSkillEntry[] = [
  {
    id: 'hyperframes',
    name: 'HyperFrames',
    source: 'npm: hyperframes@0.10.63 (heygen-com/hyperframes)',
    installKind: 'npm_installed',
    licenseNote: 'Open Source CLI & Renderer',
    summary: 'Write HTML/CSS/GSAP compositions timed via data-start/data-duration and render deterministic MP4 via Headless Chrome + FFmpeg.',
    localAdaptation: 'Installed directly in node_modules/.bin/hyperframes with live server status, doctor, and standalone HTML lint/export.',
    cliReference: 'npx hyperframes doctor && npx hyperframes lint ./hyperframes-composition',
  },
  {
    id: 'bang-motion',
    name: 'Bang Motion',
    source: 'github: bangtutorial/bang-motion',
    installKind: 'distilled_local',
    licenseNote: 'Distilled Pattern Library',
    summary: 'Anti-slide motion design rules, Style Brief workflow, persistent world continuity, and GSAP timestamped easing signatures.',
    localAdaptation: 'Enforced in compiled HyperFrames HTML export and live Style Brief generator inside the studio.',
    cliReference: 'Applied automatically via buildBangMotionStyleBrief()',
  },
  {
    id: 'vox-explainer-skill',
    name: 'Vox Explainer Skill',
    source: 'github: CK42BB/vox-explainer-skill',
    installKind: 'distilled_local',
    licenseNote: 'Distilled Local-First Workflow',
    summary: 'One-prompt documentary explainer pipeline: script → keyframes → animation → voiceover → score → FFmpeg assembly.',
    localAdaptation: 'Re-routed from paid external APIs to local-first studio engines (Story Bible + 2D/3D Kits + Google TTS/Piper + Local Procedural Score + FFmpeg).',
    cliReference: 'Applied via buildVoxExplainerPlan()',
  },
  {
    id: 'claude-faceless-shorts-creator',
    name: 'Faceless Shorts Creator',
    source: 'github: hassancs91/claude-faceless-shorts-creator',
    installKind: 'distilled_local',
    licenseNote: 'Distilled Track & Beat Grammar',
    summary: 'Three production tracks (make-short, make-ai-short, make-vox), beats.json retention grammar, sfx-plan.json, and phone-scale packaging.',
    localAdaptation: 'Generates downloadable deterministic beats.json and sfx-plan.json directly from active screenplay scenes.',
    cliReference: 'Applied via buildFacelessBeatsJson() & buildFacelessSfxPlanJson()',
  },
  {
    id: 'ai-motion-library',
    name: 'AI Motion Library (24 Effects)',
    source: 'github: apenasdouglas/ai-motion-library',
    installKind: 'distilled_local',
    licenseNote: 'Distilled 24-Effect Catalog',
    summary: 'Curated 24 motion graphics recipes across Kinetic Typography, UI/SaaS, Vox Maps/Diagrams, and Transitions/Shapes.',
    localAdaptation: 'Searchable, category-filtered catalog with easing curves, durations, stack targets, and deterministic prompt templates.',
    cliReference: 'Query via filterMotionLibrary()',
  },
  {
    id: 'stickman-video-director',
    name: 'Stickman Video Director',
    source: 'github: doorlessai/stickman-video-director',
    installKind: 'distilled_local',
    licenseNote: 'MIT — Distilled B-Series Catalog',
    summary: 'B1–B5 and B9 Whiteboard ($0-API) stickman visual styles with strict dual-format caption-line and portrait safety-area gates.',
    localAdaptation: 'Maps every B-series style directly to studio 2D animation kits (Paper, Modern, Rick v3) with live style application.',
    cliReference: 'Check via evaluateStickmanDualFormatGate()',
  },
];

// ============================================================================
// 1. BANG MOTION (bangtutorial/bang-motion)
// ============================================================================

export interface BangMotionAntiSlideRule {
  id: string;
  label: string;
  requirement: string;
  minMetric?: string;
}

export const BANG_MOTION_ANTI_SLIDE_RULES: BangMotionAntiSlideRule[] = [
  {
    id: 'persistent_world',
    label: 'Persistent World Thread',
    requirement: 'Keep a continuous stage background, subject silhouette, or camera drift across scene cuts instead of flat fade-ins.',
  },
  {
    id: 'no_bullet_decks',
    label: 'Ban Stacked Bullet Lists',
    requirement: 'Replace static slide-deck bullet stacks with one focal kinetic phrase and supporting visual beat per shot.',
  },
  {
    id: 'expressive_easing',
    label: 'Timestamped Expressive Easing',
    requirement: 'Drive transforms with power2.out, power3.out, back.out, or spring physics on absolute timestamps rather than linear motion.',
  },
  {
    id: 'min_font_scale',
    label: 'Mobile-Safe Minimum Type',
    requirement: 'Maintain large display captions (minimum 30px–44px on 1080p) inside high-contrast text pockets.',
    minMetric: '30px–44px min',
  },
  {
    id: 'camera_motion_continuity',
    label: 'No Static Zoom Slides',
    requirement: 'Pair foreground motion (characters, props, vector callouts) with subtle parallax or camera choreography every shot.',
  },
];

export const BANG_MOTION_EASINGS = {
  punchIn: 'back.out(1.4)',
  smoothGlide: 'power3.out',
  editorialSlide: 'power2.out',
  dramaticHold: 'expo.inOut',
  uiSnap: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

export interface BangMotionStyleBrief {
  concept: string;
  structureFingerprint: string;
  palette: {
    canvas: string;
    surface: string;
    ink: string;
    accent: string;
  };
  displayFont: string;
  motionSignature: string;
  minCaptionPx: number;
  aspectRatio: AspectRatio;
  antiSlideChecklist: Array<{ id: string; label: string; passed: boolean; note: string }>;
  sceneRundown: Array<{
    sceneId: string;
    startSec: number;
    durationSec: number;
    easing: string;
    headline: string;
    cameraCue: string;
  }>;
}

export function buildBangMotionStyleBrief(
  config: VideoCompositionConfig,
  scenes: ScreenplayScene[],
  storyBible?: StoryBible
): BangMotionStyleBrief {
  const is2D = config.templateStyle && config.templateStyle !== 'voxel_3d';
  const accent = is2D ? (config.rickClips?.accentColor ?? '#F59E0B') : '#F59E0B';
  const canvas =
    config.templateStyle === 'paper_stickman'
      ? '#F4EFE6'
      : config.templateStyle === 'modern_stickman'
        ? '#0E121B'
        : '#0B0D12';
  const ink = config.templateStyle === 'paper_stickman' ? '#141821' : '#F8FAFC';
  const surface =
    config.templateStyle === 'paper_stickman' ? 'rgba(255,255,255,0.92)' : 'rgba(11,13,18,0.88)';
  const minCaptionPx = config.aspectRatio === '9:16' ? 44 : 36;

  const sourceScenes: Array<
    Pick<ScreenplayScene, 'sceneId' | 'sceneTitle' | 'dialogue' | 'sceneDurationSec' | 'cameraMovement'>
  > =
    scenes.length > 0
      ? scenes
      : [
          {
            sceneId: 'SC-01',
            sceneTitle: config.title,
            dialogue: config.script,
            sceneDurationSec: Math.max(3, Number((config.durationInFrames / Math.max(1, config.fps)).toFixed(2))),
            cameraMovement: config.camera,
          },
        ];

  let cursor = 0;
  const sceneRundown = sourceScenes.map((sc, idx) => {
    const startSec = Number(cursor.toFixed(2));
    const durationSec = Math.max(2, Number(sc.sceneDurationSec || 4));
    cursor += durationSec;
    const easing =
      idx === 0
        ? BANG_MOTION_EASINGS.punchIn
        : idx === sourceScenes.length - 1
          ? BANG_MOTION_EASINGS.dramaticHold
          : idx % 2 === 1
            ? BANG_MOTION_EASINGS.smoothGlide
            : BANG_MOTION_EASINGS.editorialSlide;
    const words = (sc.dialogue || sc.sceneTitle || '').trim().split(/\s+/);
    const headline = words.slice(0, 7).join(' ') + (words.length > 7 ? '…' : '');
    return {
      sceneId: sc.sceneId || `SC-0${idx + 1}`,
      startSec,
      durationSec,
      easing,
      headline: headline || `Beat ${idx + 1}`,
      cameraCue: String(sc.cameraMovement || config.camera),
    };
  });

  const hasLongBulletLines = sourceScenes.some((sc) => (sc.dialogue || '').includes('\n- '));
  const antiSlideChecklist = [
    {
      id: 'persistent_world',
      label: 'Persistent World Thread',
      passed: true,
      note: `World "${storyBible?.world.worldName ?? config.biome}" stays anchored across ${sceneRundown.length} shots.`,
    },
    {
      id: 'no_bullet_decks',
      label: 'No Stacked Bullet Lists',
      passed: !hasLongBulletLines,
      note: hasLongBulletLines
        ? 'Detected bullet-style line breaks in dialogue; split into kinetic single-beat captions.'
        : 'All scene captions stay within single kinetic focal beats.',
    },
    {
      id: 'expressive_easing',
      label: 'Timestamped Expressive Easing',
      passed: true,
      note: `Assigned ${BANG_MOTION_EASINGS.punchIn} opener → ${BANG_MOTION_EASINGS.smoothGlide} body → ${BANG_MOTION_EASINGS.dramaticHold} payoff.`,
    },
    {
      id: 'min_font_scale',
      label: 'Mobile-Safe Minimum Type',
      passed: minCaptionPx >= 30,
      note: `Compiled HTML locks caption size >= ${minCaptionPx}px with high-contrast backing.`,
    },
    {
      id: 'camera_motion_continuity',
      label: 'Continuous Camera Choreography',
      passed: config.camera.length > 0,
      note: `Primary rig camera "${config.camera}" paired with foreground animation kit.`,
    },
  ];

  return {
    concept: `${config.title} (${config.templateStyle ?? 'voxel_3d'})`,
    structureFingerprint: `hook(0-${sceneRundown[0]?.durationSec ?? 3}s)->${sceneRundown.length}beats->payoff`,
    palette: { canvas, surface, ink, accent },
    displayFont: is2D ? 'Space Grotesk' : 'Plus Jakarta Sans',
    motionSignature: `${BANG_MOTION_EASINGS.punchIn} + ${BANG_MOTION_EASINGS.smoothGlide} · ${config.fps}fps locked`,
    minCaptionPx,
    aspectRatio: config.aspectRatio,
    antiSlideChecklist,
    sceneRundown,
  };
}

// ============================================================================
// 2. VOX EXPLAINER SKILL (CK42BB/vox-explainer-skill) — Local-First Adaptation
// ============================================================================

export interface VoxExplainerStageSpec {
  step: number;
  id: 'script' | 'keyframes' | 'animation' | 'voiceover' | 'score' | 'assemble';
  label: string;
  originalStage: string;
  localEngine: string;
  paidApiRequired: false;
  deliverable: string;
}

export const VOX_EXPLAINER_PIPELINE_STAGES: VoxExplainerStageSpec[] = [
  {
    step: 1,
    id: 'script',
    label: 'Documentary Script & Story Bible',
    originalStage: 'Vox narrative research & structured hook-to-payoff script',
    localEngine: 'Studio Story Bible + Screenplay Gate',
    paidApiRequired: false,
    deliverable: 'Structured scenes with narration, visual callouts, and durations',
  },
  {
    step: 2,
    id: 'keyframes',
    label: 'Visual Keyframes & Paper Collage Layout',
    originalStage: 'Seedream 5.0 Pro collage stills (replaced locally)',
    localEngine: 'Sculta-3D WASM / 2D Stickman Layer Specs / HyperFrames HTML',
    paidApiRequired: false,
    deliverable: 'Deterministic frame composition & high-contrast graphic pockets',
  },
  {
    step: 3,
    id: 'animation',
    label: 'Programmatic Motion & Camera Drift',
    originalStage: 'Gemini Omni Flash image-to-video (replaced locally)',
    localEngine: 'Remotion 4 + React Three Fiber / 2D Canvas Animation Kits',
    paidApiRequired: false,
    deliverable: 'Deterministic frame-accurate motion clips with spring/easing curves',
  },
  {
    step: 4,
    id: 'voiceover',
    label: 'Narration Voiceover & Word Alignment',
    originalStage: 'xAI / external TTS (replaced with configured studio voices)',
    localEngine: 'Google TTS (gemini-3.8-flash-lite-tts) or Local Piper ONNX fallback',
    paidApiRequired: false,
    deliverable: 'Broadcast-normalized narration WAV + word-exact SRT/ASS timings',
  },
  {
    step: 5,
    id: 'score',
    label: 'Documentary Bed Score & Sidechain Ducking',
    originalStage: 'MiniMax Music API (replaced locally)',
    localEngine: 'Local Procedural Score Synth WAV (-16 LUFS, Lyria guarded)',
    paidApiRequired: false,
    deliverable: 'Sidechain-ducked background bed matched to BPM and mood',
  },
  {
    step: 6,
    id: 'assemble',
    label: 'FFmpeg Final Assembly & QA Gate',
    originalStage: 'Local FFmpeg stitch with subtitles & loudness norm',
    localEngine: 'FFmpeg + HyperFrames Lint / Remotion MP4 QA Gate',
    paidApiRequired: false,
    deliverable: 'Final 1080p MP4 verified for black/freeze defects & loudness',
  },
];

export interface VoxExplainerPlan {
  title: string;
  aspectRatio: AspectRatio;
  totalDurationSec: number;
  stages: Array<VoxExplainerStageSpec & { status: 'ready' | 'pending'; detail: string }>;
  requiresPaidApiKey: false;
}

export function buildVoxExplainerPlan(
  config: VideoCompositionConfig,
  scenes: ScreenplayScene[],
  storyBible?: StoryBible
): VoxExplainerPlan {
  const totalDurationSec = Number((config.durationInFrames / Math.max(1, config.fps)).toFixed(2));
  const hasWords = config.wordTimings.length > 0;
  const stages = VOX_EXPLAINER_PIPELINE_STAGES.map((stage) => {
    if (stage.id === 'script') {
      return {
        ...stage,
        status: scenes.length > 0 ? ('ready' as const) : ('pending' as const),
        detail: `${scenes.length} scene(s) · World: ${storyBible?.world.worldName ?? config.biome}`,
      };
    }
    if (stage.id === 'keyframes') {
      return {
        ...stage,
        status: 'ready' as const,
        detail: `Kit: ${config.templateStyle ?? 'voxel_3d'} · Aspect ${config.aspectRatio}`,
      };
    }
    if (stage.id === 'animation') {
      return {
        ...stage,
        status: 'ready' as const,
        detail: `${config.durationInFrames} frames @ ${config.fps}fps (${totalDurationSec}s)`,
      };
    }
    if (stage.id === 'voiceover') {
      return {
        ...stage,
        status: hasWords ? ('ready' as const) : ('pending' as const),
        detail: hasWords
          ? `${config.wordTimings.length} aligned word timings (${config.chatterbox.voiceProfile})`
          : 'Awaiting voice synthesis & alignment',
      };
    }
    if (stage.id === 'score') {
      return {
        ...stage,
        status: 'ready' as const,
        detail: 'Local procedural WAV synth (-16 LUFS target; paid Lyria disabled)',
      };
    }
    return {
      ...stage,
      status: 'ready' as const,
      detail: `FFmpeg + HyperFrames CLI lint + Remotion H.264 QA ready`,
    };
  });

  return {
    title: config.title,
    aspectRatio: config.aspectRatio,
    totalDurationSec,
    stages,
    requiresPaidApiKey: false,
  };
}

// ============================================================================
// 3. CLAUDE FACELESS SHORTS CREATOR (hassancs91/claude-faceless-shorts-creator)
// ============================================================================

export type FacelessShortsTrackId = 'make-short' | 'make-ai-short' | 'make-vox';

export interface FacelessShortsTrack {
  id: FacelessShortsTrackId;
  label: string;
  renderStack: string;
  bestFor: string;
  localReady: boolean;
  recommendedKit: Stickman2DKitStyle | 'voxel_3d';
}

export const FACELESS_SHORTS_TRACKS: FacelessShortsTrack[] = [
  {
    id: 'make-short',
    label: 'make-short (Pure TSX)',
    renderStack: 'Remotion 4 / HyperFrames HTML + 2D/3D procedural rigs',
    bestFor: 'Fast deterministic faceless explainers, trivia, and stickman shorts.',
    localReady: true,
    recommendedKit: 'modern_stickman',
  },
  {
    id: 'make-ai-short',
    label: 'make-ai-short (Loopable Visuals)',
    renderStack: 'Looping 3D R3F / Sculta backdrop + kinetic captions',
    bestFor: 'High-retention dramatic stories with seamless ambient loop backgrounds.',
    localReady: true,
    recommendedKit: 'voxel_3d',
  },
  {
    id: 'make-vox',
    label: 'make-vox (Layered Collage)',
    renderStack: 'Paper texture canvas + Vox callout arrows + documentary score',
    bestFor: 'Editorial mini-documentaries with layered paper depth and map paths.',
    localReady: true,
    recommendedKit: 'paper_stickman',
  },
];

export const FACELESS_SHORTS_SKILLS = [
  { id: 'make-short', role: 'Builds persistent 1080×1920 pure-code TSX composition' },
  { id: 'make-ai-short', role: 'Structures loopable visual beds & seamless end-to-start hooks' },
  { id: 'clean-audio', role: 'Trims dead air, normalizes to -16 LUFS, adds 0.35s fade-out' },
  { id: 'suggest-sfx', role: 'Auditions library-first impacts, whooshes, and risers in sfx-plan.json' },
  { id: 'packaging', role: 'Phone-scale safe-zone QA, thumbnail hook frame, and metadata export' },
] as const;

export interface FacelessBeatEntry {
  index: number;
  sceneId: string;
  role: 'hook' | 'pacing' | 'core_lesson' | 'payoff';
  startSec: number;
  durationSec: number;
  narration: string;
  visualCue: string;
  retentionRule: string;
}

export interface FacelessBeatsDocument {
  schema: 'faceless.beats.v1';
  track: FacelessShortsTrackId;
  aspectRatio: AspectRatio;
  title: string;
  totalDurationSec: number;
  beats: FacelessBeatEntry[];
}

export function buildFacelessBeatsJson(
  config: VideoCompositionConfig,
  scenes: ScreenplayScene[],
  track: FacelessShortsTrackId = 'make-short'
): FacelessBeatsDocument {
  const sourceScenes: Array<
    Pick<ScreenplayScene, 'sceneId' | 'sceneTitle' | 'dialogue' | 'sceneDurationSec' | 'characterActions'>
  > =
    scenes.length > 0
      ? scenes
      : [
          {
            sceneId: 'SC-01',
            sceneTitle: config.title,
            dialogue: config.script,
            sceneDurationSec: Math.max(3, Number((config.durationInFrames / Math.max(1, config.fps)).toFixed(2))),
            characterActions: 'Opening hero shot with kinetic caption reveal',
          },
        ];

  let cursor = 0;
  const beats: FacelessBeatEntry[] = sourceScenes.map((sc, idx) => {
    const startSec = Number(cursor.toFixed(2));
    const durationSec = Math.max(1.5, Number(sc.sceneDurationSec || 4));
    cursor += durationSec;
    const role: FacelessBeatEntry['role'] =
      idx === 0
        ? 'hook'
        : idx === sourceScenes.length - 1
          ? 'payoff'
          : idx === Math.floor(sourceScenes.length / 2)
            ? 'core_lesson'
            : 'pacing';
    const retentionRule =
      role === 'hook'
        ? 'Visual change + headline punch inside first 1.5s; zero preamble.'
        : role === 'core_lesson'
          ? 'Anchor key insight with diagram/callout + contrast pop.'
          : role === 'payoff'
            ? 'Resolve open loop cleanly and prepare seamless replay cut.'
            : 'Trigger motion beat or camera angle shift every 2.0–3.5s.';
    return {
      index: idx + 1,
      sceneId: sc.sceneId || `SC-0${idx + 1}`,
      role,
      startSec,
      durationSec,
      narration: (sc.dialogue || '').trim(),
      visualCue: sc.characterActions || sc.sceneTitle || `Visual beat ${idx + 1}`,
      retentionRule,
    };
  });

  return {
    schema: 'faceless.beats.v1',
    track,
    aspectRatio: config.aspectRatio,
    title: config.title,
    totalDurationSec: Number(cursor.toFixed(2)),
    beats,
  };
}

export interface FacelessSfxCue {
  id: string;
  atSec: number;
  category: 'whoosh' | 'impact' | 'riser' | 'pop' | 'ui_click' | 'ambient_bed';
  gainDb: number;
  reason: string;
  libraryKey: string;
}

export interface FacelessSfxPlanDocument {
  schema: 'faceless.sfx-plan.v1';
  track: FacelessShortsTrackId;
  lufsTarget: number;
  sidechainDuckDb: number;
  cues: FacelessSfxCue[];
}

export function buildFacelessSfxPlanJson(
  config: VideoCompositionConfig,
  scenes: ScreenplayScene[],
  track: FacelessShortsTrackId = 'make-short'
): FacelessSfxPlanDocument {
  const beatsDoc = buildFacelessBeatsJson(config, scenes, track);
  const cues: FacelessSfxCue[] = [
    {
      id: 'sfx-bed-0',
      atSec: 0,
      category: 'ambient_bed',
      gainDb: -22,
      reason: 'Continuous documentary bed under voiceover',
      libraryKey: track === 'make-vox' ? 'bed_paper_pulse' : 'bed_cinema_sub',
    },
  ];

  beatsDoc.beats.forEach((beat, idx) => {
    if (idx === 0) {
      cues.push({
        id: `sfx-hook-${idx + 1}`,
        atSec: 0,
        category: 'impact',
        gainDb: -8,
        reason: 'Opening hook punch within first 200ms',
        libraryKey: 'impact_soft_boom',
      });
    } else {
      cues.push({
        id: `sfx-cut-${idx + 1}`,
        atSec: beat.startSec,
        category: 'whoosh',
        gainDb: -14,
        reason: `Scene transition into ${beat.sceneId}`,
        libraryKey: track === 'make-vox' ? 'whoosh_paper_swipe' : 'whoosh_air_fast',
      });
    }
    if (beat.role === 'core_lesson') {
      cues.push({
        id: `sfx-callout-${idx + 1}`,
        atSec: Number((beat.startSec + 0.4).toFixed(2)),
        category: 'pop',
        gainDb: -13,
        reason: 'Emphasize core insight callout reveal',
        libraryKey: 'pop_crisp_marker',
      });
    }
    if (beat.role === 'payoff' && beat.durationSec > 2.2) {
      cues.push({
        id: `sfx-riser-${idx + 1}`,
        atSec: Number(Math.max(0, beat.startSec - 0.8).toFixed(2)),
        category: 'riser',
        gainDb: -16,
        reason: 'Build anticipation into final payoff beat',
        libraryKey: 'riser_tension_short',
      });
    }
  });

  return {
    schema: 'faceless.sfx-plan.v1',
    track,
    lufsTarget: -16,
    sidechainDuckDb: -10,
    cues,
  };
}

// ============================================================================
// 4. AI MOTION LIBRARY (apenasdouglas/ai-motion-library) — 24 Effects
// ============================================================================

export type MotionEffectCategory =
  | 'Kinetic Typography'
  | 'UI & SaaS'
  | 'Vox & Diagrams'
  | 'Transitions & Shapes';

export interface MotionEffectRecipe {
  id: number;
  slug: string;
  name: string;
  category: MotionEffectCategory;
  durationSec: number;
  easing: string;
  stack: 'Remotion' | 'HyperFrames HTML/GSAP' | 'Canvas 2D' | 'CSS';
  promptTemplate: string;
}

export const AI_MOTION_LIBRARY_CATEGORIES: MotionEffectCategory[] = [
  'Kinetic Typography',
  'UI & SaaS',
  'Vox & Diagrams',
  'Transitions & Shapes',
];

export const AI_MOTION_LIBRARY_24: MotionEffectRecipe[] = [
  // Category 1: Kinetic Typography (6)
  {
    id: 1,
    slug: 'word-by-word-pop',
    name: 'Word-by-Word Pop',
    category: 'Kinetic Typography',
    durationSec: 0.45,
    easing: 'spring(1, 220, 18)',
    stack: 'Remotion',
    promptTemplate: 'Animate each caption word popping in with scale 0.72→1.06→1.0 and 12px upward settle synced to wordTimings.',
  },
  {
    id: 2,
    slug: 'smooth-kinetic-slide',
    name: 'Smooth Kinetic Slide',
    category: 'Kinetic Typography',
    durationSec: 0.6,
    easing: 'power3.out',
    stack: 'HyperFrames HTML/GSAP',
    promptTemplate: 'Mask each headline line inside overflow:hidden and slide from translateY(110%) to 0 with 0.08s stagger.',
  },
  {
    id: 3,
    slug: 'glitch-text-reveal',
    name: 'Glitch Text Reveal',
    category: 'Kinetic Typography',
    durationSec: 0.5,
    easing: 'steps(6, end)',
    stack: 'CSS',
    promptTemplate: 'Trigger brief RGB clip-path slice offsets for 6 frames before snapping to crisp high-contrast title text.',
  },
  {
    id: 4,
    slug: 'typewriter-code-style',
    name: 'Typewriter Code Style',
    category: 'Kinetic Typography',
    durationSec: 1.1,
    easing: 'linear(char-step)',
    stack: 'HyperFrames HTML/GSAP',
    promptTemplate: 'Reveal monospaced characters deterministically using floor(progress * text.length) with a 2Hz blinking block cursor.',
  },
  {
    id: 5,
    slug: 'elastic-stretch-text',
    name: 'Elastic Stretch Text',
    category: 'Kinetic Typography',
    durationSec: 0.75,
    easing: 'elastic.out(1, 0.45)',
    stack: 'Remotion',
    promptTemplate: 'Animate horizontal scaleX 1.38→0.94→1.0 with slight letter-spacing compression for high-energy punchlines.',
  },
  {
    id: 6,
    slug: 'liquid-wave-typography',
    name: 'Liquid Wave Typography',
    category: 'Kinetic Typography',
    durationSec: 1.4,
    easing: 'sine.inOut',
    stack: 'Canvas 2D',
    promptTemplate: 'Offset each glyph baseline by sin(phase + index * 0.45) * 10px for smooth looping hero titles.',
  },

  // Category 2: UI & SaaS (6)
  {
    id: 7,
    slug: 'smooth-mouse-click-cursor',
    name: 'Smooth Mouse Click & Cursor',
    category: 'UI & SaaS',
    durationSec: 0.85,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    stack: 'HyperFrames HTML/GSAP',
    promptTemplate: 'Move an SVG cursor along a quadratic Bezier path onto the target CTA, apply scale 0.88 click press, and emit a ring ripple.',
  },
  {
    id: 8,
    slug: 'floating-dashboard-cards',
    name: 'Floating Dashboard Cards',
    category: 'UI & SaaS',
    durationSec: 1.2,
    easing: 'power2.out',
    stack: 'Remotion',
    promptTemplate: 'Fan three glassmorphic KPI cards with subtle perspective tilt and staggered 3D Z-elevation drift.',
  },
  {
    id: 9,
    slug: 'notification-popup-drop',
    name: 'Notification Pop-Up & Drop',
    category: 'UI & SaaS',
    durationSec: 0.65,
    easing: 'back.out(1.6)',
    stack: 'HyperFrames HTML/GSAP',
    promptTemplate: 'Drop a compact alert toast from top safe zone with overshoot bounce and subtle shadow expansion.',
  },
  {
    id: 10,
    slug: 'toggle-switch-loading',
    name: 'Toggle Switch & Loading States',
    category: 'UI & SaaS',
    durationSec: 0.7,
    easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    stack: 'CSS',
    promptTemplate: 'Flip toggle thumb across track, morph label to progress shimmer, then snap to verified checkmark.',
  },
  {
    id: 11,
    slug: 'data-counter-increment',
    name: 'Data Counter Increment',
    category: 'UI & SaaS',
    durationSec: 1.0,
    easing: 'expo.out',
    stack: 'Remotion',
    promptTemplate: 'Interpolate tabular-nums metric from 0 to target value with rapid deceleration and accent pulse on completion.',
  },
  {
    id: 12,
    slug: 'dropdown-menu-expansion',
    name: 'Dropdown Menu Expansion',
    category: 'UI & SaaS',
    durationSec: 0.5,
    easing: 'power3.out',
    stack: 'HyperFrames HTML/GSAP',
    promptTemplate: 'Expand menu from transform-origin top with height/opacity clip and reveal child rows at 0.04s stagger.',
  },

  // Category 3: Vox & Diagrams (6)
  {
    id: 13,
    slug: 'cinematic-map-path-draw',
    name: 'Cinematic Map Path Draw',
    category: 'Vox & Diagrams',
    durationSec: 1.8,
    easing: 'power2.inOut',
    stack: 'HyperFrames HTML/GSAP',
    promptTemplate: 'Animate SVG stroke-dashoffset from full length to 0 along a dashed route line while pushing camera scale 1.0→1.18.',
  },
  {
    id: 14,
    slug: 'animated-process-flowchart',
    name: 'Animated Process Flowchart',
    category: 'Vox & Diagrams',
    durationSec: 1.5,
    easing: 'power3.out',
    stack: 'Canvas 2D',
    promptTemplate: 'Draw sequential rounded nodes connected by animated ink arrows highlighting each active step in sync with narration.',
  },
  {
    id: 15,
    slug: 'apple-style-product-rotation',
    name: 'Apple-Style Product Rotation',
    category: 'Vox & Diagrams',
    durationSec: 2.2,
    easing: 'power2.inOut',
    stack: 'Remotion',
    promptTemplate: 'Orbit studio rim lighting smoothly around a centered 3D asset turntable with clean dark radial studio backdrop.',
  },
  {
    id: 16,
    slug: 'isometric-data-growth',
    name: 'Isometric Data Growth',
    category: 'Vox & Diagrams',
    durationSec: 1.3,
    easing: 'back.out(1.2)',
    stack: 'Remotion',
    promptTemplate: 'Grow isometric bar columns upward in staggered cadence with floating value labels and subtle cast shadows.',
  },
  {
    id: 17,
    slug: 'magnifying-glass-focus',
    name: 'Magnifying Glass Focus',
    category: 'Vox & Diagrams',
    durationSec: 1.1,
    easing: 'power3.out',
    stack: 'Canvas 2D',
    promptTemplate: 'Sweep a circular 1.6× zoom lens over a document/chart region while gently dimming the outer context to 45%.',
  },
  {
    id: 18,
    slug: 'timeline-year-scroller',
    name: 'Timeline Year Scroller',
    category: 'Vox & Diagrams',
    durationSec: 1.6,
    easing: 'expo.out',
    stack: 'HyperFrames HTML/GSAP',
    promptTemplate: 'Pan a horizontal editorial ruler past pinned archival callout cards and land squarely on the focal year marker.',
  },

  // Category 4: Transitions & Shapes (6)
  {
    id: 19,
    slug: 'geometric-shape-mask-wipe',
    name: 'Geometric Shape Mask Wipe',
    category: 'Transitions & Shapes',
    durationSec: 0.65,
    easing: 'expo.inOut',
    stack: 'CSS',
    promptTemplate: 'Expand a diagonal polygon clip-path mask from 0% to 100% coverage over the outgoing scene to reveal the next beat.',
  },
  {
    id: 20,
    slug: 'fluid-organic-blob-morph',
    name: 'Fluid Organic Blob Morph',
    category: 'Transitions & Shapes',
    durationSec: 1.5,
    easing: 'sine.inOut',
    stack: 'Canvas 2D',
    promptTemplate: 'Interpolate radial control vertices smoothly with dual harmonic sine waves for a looping ambient backdrop accent.',
  },
  {
    id: 21,
    slug: 'particle-burst-confetti',
    name: 'Particle Burst & Confetti',
    category: 'Transitions & Shapes',
    durationSec: 1.0,
    easing: 'power2.out',
    stack: 'Canvas 2D',
    promptTemplate: 'Spawn deterministic seeded particles from the focal hit coordinate with gravity drag and alpha fade over 30 frames.',
  },
  {
    id: 22,
    slug: 'neon-vector-line-waves',
    name: 'Neon Vector Line Waves',
    category: 'Transitions & Shapes',
    durationSec: 2.0,
    easing: 'sine.inOut',
    stack: 'Canvas 2D',
    promptTemplate: 'Draw layered parallel sine ribbons with low-alpha glow strokes traveling seamlessly across a dark CRT backdrop.',
  },
  {
    id: 23,
    slug: 'split-screen-kinetic-reveal',
    name: 'Split-Screen Kinetic Reveal',
    category: 'Transitions & Shapes',
    durationSec: 0.7,
    easing: 'power3.inOut',
    stack: 'HyperFrames HTML/GSAP',
    promptTemplate: 'Slide two complementary comparison panels from opposite edges, meeting along a crisp 3px accent divider line.',
  },
  {
    id: 24,
    slug: 'minimalist-loading-progress',
    name: 'Minimalist Loading Bar & Progress',
    category: 'Transitions & Shapes',
    durationSec: 1.0,
    easing: 'power1.inOut',
    stack: 'CSS',
    promptTemplate: 'Track total episode playback along a subtle 4px edge bar with rounded caps and active beat tick markers.',
  },
];

export function filterMotionLibrary(
  query: string,
  category: MotionEffectCategory | 'All' = 'All'
): MotionEffectRecipe[] {
  const q = query.trim().toLowerCase();
  return AI_MOTION_LIBRARY_24.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.stack.toLowerCase().includes(q) ||
      item.promptTemplate.toLowerCase().includes(q)
    );
  });
}

// ============================================================================
// 5. STICKMAN VIDEO DIRECTOR (doorlessai/stickman-video-director) — B-Series
// ============================================================================

export type StickmanDirectorStyleId = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B9';

export interface StickmanDirectorStyleSpec {
  id: StickmanDirectorStyleId;
  name: string;
  paletteDesc: string;
  bestFor: string;
  maxCaptionLines: number;
  zeroApiLocal: boolean;
  mappedKit: Stickman2DKitStyle;
  mappedClip: RickClipsPoseClip;
  mappedCaptionStyle: CaptionStyle;
  accentColor: string;
  strokeWidth: number;
  paperBorder: boolean;
  comicFxEnabled: boolean;
  secondaryCharacterEnabled: boolean;
  cutCadenceSec: number;
}

export const STICKMAN_DIRECTOR_B_STYLES: StickmanDirectorStyleSpec[] = [
  {
    id: 'B1',
    name: 'Minimal Line Art',
    paletteDesc: 'Near-white paper, stark black ink lines, expressive simple faces',
    bestFor: 'Sharp hooks, clean storytelling, and rapid visual punchlines.',
    maxCaptionLines: 1,
    zeroApiLocal: true,
    mappedKit: 'paper_stickman',
    mappedClip: 'explain_point',
    mappedCaptionStyle: 'clean_minimal',
    accentColor: '#111827',
    strokeWidth: 3.5,
    paperBorder: true,
    comicFxEnabled: false,
    secondaryCharacterEnabled: false,
    cutCadenceSec: 2.8,
  },
  {
    id: 'B2',
    name: 'Colorful Hand-Drawn',
    paletteDesc: 'Warm cream paper with soft everyday marker accents',
    bestFor: 'Cozy psychology explainers, habits, and relatable life lessons.',
    maxCaptionLines: 1,
    zeroApiLocal: true,
    mappedKit: 'paper_stickman',
    mappedClip: 'walk_talk',
    mappedCaptionStyle: 'beast_bounce',
    accentColor: '#D97706',
    strokeWidth: 4,
    paperBorder: true,
    comicFxEnabled: true,
    secondaryCharacterEnabled: true,
    cutCadenceSec: 3.2,
  },
  {
    id: 'B3',
    name: 'Retro TV',
    paletteDesc: 'Glowing chalk-white figures on dark CRT scanlines with bloom',
    bestFor: 'Late-night mysteries, urban legends, and creepy facts.',
    maxCaptionLines: 1,
    zeroApiLocal: true,
    mappedKit: 'modern_stickman',
    mappedClip: 'dramatic_reveal',
    mappedCaptionStyle: 'arcade_block',
    accentColor: '#38BDF8',
    strokeWidth: 4,
    paperBorder: false,
    comicFxEnabled: false,
    secondaryCharacterEnabled: false,
    cutCadenceSec: 3.0,
  },
  {
    id: 'B4',
    name: 'Survival Thriller',
    paletteDesc: 'High-contrast harsh lighting, countdown hook, dual-role tension',
    bestFor: 'Rule-based survival stories and two-choice cliffhanger endings.',
    maxCaptionLines: 1,
    zeroApiLocal: true,
    mappedKit: 'rick_clips_2d_v3',
    mappedClip: 'shock_freeze',
    mappedCaptionStyle: 'hormozi_pop',
    accentColor: '#EF4444',
    strokeWidth: 5,
    paperBorder: false,
    comicFxEnabled: true,
    secondaryCharacterEnabled: true,
    cutCadenceSec: 2.0,
  },
  {
    id: 'B5',
    name: 'Character Explainer',
    paletteDesc: 'Locked presenter avatar + acting secondary stickmen for concepts',
    bestFor: 'Educational breakdowns, tech tutorials, and host-led shorts.',
    maxCaptionLines: 3,
    zeroApiLocal: true,
    mappedKit: 'rick_clips_2d_v3',
    mappedClip: 'explain_point',
    mappedCaptionStyle: 'hormozi_pop',
    accentColor: '#F59E0B',
    strokeWidth: 4.5,
    paperBorder: true,
    comicFxEnabled: true,
    secondaryCharacterEnabled: true,
    cutCadenceSec: 2.6,
  },
  {
    id: 'B9',
    name: 'Whiteboard Animation',
    paletteDesc: '$0-API pure-code stroke-by-stroke canvas rendering + FFmpeg',
    bestFor: 'Zero-cost classroom/business explainers built 100% locally.',
    maxCaptionLines: 1,
    zeroApiLocal: true,
    mappedKit: 'paper_stickman',
    mappedClip: 'table_slam',
    mappedCaptionStyle: 'clean_minimal',
    accentColor: '#0EA5E9',
    strokeWidth: 3.2,
    paperBorder: true,
    comicFxEnabled: false,
    secondaryCharacterEnabled: false,
    cutCadenceSec: 3.5,
  },
];

export interface StickmanDualFormatGateResult {
  styleId: StickmanDirectorStyleId;
  aspectRatio: AspectRatio;
  captionLines: number;
  maxAllowedLines: number;
  portraitSafeZone: { topPct: number; bottomPct: number; sidePct: number };
  passed: boolean;
  warnings: string[];
}

export function evaluateStickmanDualFormatGate(
  styleId: StickmanDirectorStyleId,
  aspectRatio: AspectRatio,
  captionLines: number
): StickmanDualFormatGateResult {
  const spec = STICKMAN_DIRECTOR_B_STYLES.find((s) => s.id === styleId) ?? STICKMAN_DIRECTOR_B_STYLES[0];
  const warnings: string[] = [];
  if (captionLines > spec.maxCaptionLines) {
    warnings.push(
      `Style ${spec.id} allows max ${spec.maxCaptionLines} semantic caption line(s), got ${captionLines}.`
    );
  }
  const portraitSafeZone =
    aspectRatio === '9:16'
      ? { topPct: 12, bottomPct: 22, sidePct: 7 }
      : { topPct: 6, bottomPct: 10, sidePct: 5 };
  if (aspectRatio === '9:16' && captionLines >= 3 && spec.id !== 'B5') {
    warnings.push('Portrait 9:16 clips should avoid 3-line stacked captions outside B5 presenter mode.');
  }
  return {
    styleId: spec.id,
    aspectRatio,
    captionLines,
    maxAllowedLines: spec.maxCaptionLines,
    portraitSafeZone,
    passed: warnings.length === 0,
    warnings,
  };
}
