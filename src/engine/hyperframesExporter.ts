import type { VideoCompositionConfig } from '../types/studio.ts';
import type { ScreenplayScene, StoryBible } from '../types/pipeline.ts';
import { getResolution, hashCompositionSeed } from './remotionCore.ts';
import { buildBangMotionStyleBrief } from './distilledSkills.ts';

export interface HyperframesSetupReport {
  framework: string;
  packageVersion: string;
  nodeRequired: string;
  setupDifficulty: 'Installed (ready)';
  prerequisitesReady: string[];
  cliCommands: Array<{ label: string; command: string; purpose: string }>;
  coreConcepts: string[];
}

export const HYPERFRAMES_DISTILLATION: HyperframesSetupReport = {
  framework: 'HyperFrames (heygen-com/hyperframes)',
  packageVersion: '0.10.63',
  nodeRequired: 'Node.js 22.19+ & FFmpeg',
  setupDifficulty: 'Installed (ready)',
  prerequisitesReady: [
    'hyperframes@0.10.63 installed locally in node_modules/.bin/hyperframes',
    'hyperframes-localize-fonts helper binary available',
    'Node.js 22.19+ runtime & FFmpeg ready on server',
    'Bang Motion anti-slide & easing signatures embedded into exported HTML',
  ],
  cliCommands: [
    {
      label: '1. Verify environment',
      command: 'npx hyperframes doctor',
      purpose: 'Confirms Node 22.19+, FFmpeg, and Headless Chrome are ready.',
    },
    {
      label: '2. Preview timeline live',
      command: 'npx hyperframes preview ./hyperframes-composition',
      purpose: 'Opens interactive HTML/CSS/GSAP timeline preview in browser.',
    },
    {
      label: '3. Lint layout & WCAG contrast',
      command: 'npx hyperframes lint ./hyperframes-composition',
      purpose: 'Checks safe-zone overflow, determinism, and contrast before rendering.',
    },
    {
      label: '4. Localize Google fonts offline',
      command: 'npx hyperframes-localize-fonts ./hyperframes-composition',
      purpose: 'Bundles fonts locally so renders remain deterministic offline.',
    },
    {
      label: '5. Render deterministic MP4',
      command: 'npx hyperframes render ./hyperframes-composition -o output.mp4',
      purpose: 'Captures every frame via Headless Chromium and encodes MP4 via FFmpeg.',
    },
  ],
  coreConcepts: [
    'Declarative HTML/CSS/JS scenes timed via data-start and data-duration attributes',
    'Zero heavy NLE timelines — works directly with GSAP, Canvas, SVG, and Three.js',
    'Built-in static lint gate for layout bounds, contrast, and deterministic playback',
    'Bang Motion anti-slide rules enforced: persistent world, >=36px–44px captions, expressive easing',
  ],
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Compiles the active studio story into a standalone HyperFrames HTML composition
 * enhanced with Bang Motion anti-slide rules, timestamped easing metadata, and
 * persistent world continuity cues.
 */
export function compileHyperframesComposition(
  config: VideoCompositionConfig,
  scenes: ScreenplayScene[],
  storyBible?: StoryBible
): string {
  const res = getResolution(config.aspectRatio);
  const seedHash = hashCompositionSeed(config);
  const totalSec = Number((config.durationInFrames / Math.max(1, config.fps)).toFixed(2));
  const templateStyle = config.templateStyle ?? 'voxel_3d';
  const brief = buildBangMotionStyleBrief(config, scenes, storyBible);
  const accent = brief.palette.accent;

  const safeCompId = escapeHtml(config.id || 'voxel-drama-comp');

  const sceneMarkup = (scenes.length > 0
    ? scenes
    : [
        {
          sceneId: 'SC-01',
          sceneTitle: config.title,
          dialogue: config.script,
          sceneDurationSec: totalSec,
          characterEmotionalState: config.chatterbox.emotion ?? 'excited',
          cameraMovement: config.camera,
        },
      ]
  )
    .map((sc, idx) => {
      const rundown = brief.sceneRundown[idx];
      const start = rundown ? rundown.startSec : 0;
      const dur = rundown ? rundown.durationSec : Math.max(2, Number(sc.sceneDurationSec || 4));
      const easing = rundown ? rundown.easing : 'power3.out';
      const rawId = (sc.sceneId || `scene-${idx + 1}`).toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
      return `    <section
      id="clip-${escapeHtml(rawId)}"
      class="hf-scene clip"
      data-scene-id="${escapeHtml(sc.sceneId || `SC-0${idx + 1}`)}"
      data-start="${start}"
      data-duration="${dur}"
      data-easing="${escapeHtml(easing)}"
      data-emotion="${escapeHtml(String(sc.characterEmotionalState || 'dramatic'))}"
      data-camera="${escapeHtml(String(sc.cameraMovement || config.camera))}"
    >
      <div class="hf-kicker">${escapeHtml(sc.sceneId || `SC-0${idx + 1}`)} · ${escapeHtml(sc.sceneTitle || 'Scene')}</div>
      <h2 class="hf-caption">${escapeHtml(sc.dialogue || '')}</h2>
    </section>`;
    })
    .join('\n');

  const safePad = config.aspectRatio === '9:16' ? '120px 68px 230px' : '72px 96px 104px';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(config.title)} — HyperFrames Composition</title>
  <meta name="hyperframes:width" content="${res.width}" />
  <meta name="hyperframes:height" content="${res.height}" />
  <meta name="hyperframes:fps" content="${config.fps}" />
  <meta name="hyperframes:duration" content="${totalSec}" />
  <meta name="hyperframes:seed" content="${seedHash}" />
  <meta name="hyperframes:template" content="${escapeHtml(templateStyle)}" />
  <meta name="bang-motion:fingerprint" content="${escapeHtml(brief.structureFingerprint)}" />
  <meta name="bang-motion:signature" content="${escapeHtml(brief.motionSignature)}" />
  <meta name="bang-motion:anti-slide" content="persistent-world,no-bullets,min-type-${brief.minCaptionPx}px" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: ${res.width}px;
      height: ${res.height}px;
      overflow: hidden;
      background: ${brief.palette.canvas};
      color: ${brief.palette.ink};
      font-family: system-ui, -apple-system, sans-serif;
    }
    .hf-stage {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      padding: ${safePad};
      background:
        radial-gradient(circle at 20% 18%, color-mix(in srgb, ${accent} 18%, transparent), transparent 46%),
        ${brief.palette.canvas};
    }
    .hf-world-thread {
      position: absolute;
      inset: 0;
      border-top: 6px solid ${accent};
      pointer-events: none;
    }
    .hf-scene {
      position: relative;
      border: 3px solid ${accent};
      background: ${brief.palette.surface};
      padding: 36px;
      border-radius: 16px;
    }
    .hf-kicker {
      font-size: 26px;
      font-weight: 700;
      color: ${accent};
      margin-bottom: 14px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .hf-caption {
      font-size: ${Math.max(44, brief.minCaptionPx)}px;
      line-height: 1.16;
      font-weight: 800;
      color: ${brief.palette.ink};
    }
  </style>
</head>
<body>
  <!-- World: ${escapeHtml(storyBible?.world.worldName ?? config.biome)} | Style: ${escapeHtml(templateStyle)} | Font: ${escapeHtml(brief.displayFont)} | Motion: ${escapeHtml(brief.motionSignature)} -->
  <main
    id="root-composition"
    class="hf-stage clip"
    data-composition-id="${safeCompId}"
    data-composition="${safeCompId}"
    data-width="${res.width}"
    data-height="${res.height}"
    data-start="0"
    data-duration="${totalSec}"
    data-persistent-world="true"
  >
    <div class="hf-world-thread" aria-hidden="true"></div>
${sceneMarkup}
  </main>
  <script>
    window.__timelines = window.__timelines || {};
    window.__timelines["${safeCompId}"] = {
      id: "${safeCompId}",
      duration: ${totalSec},
      fps: ${config.fps},
      seek: function (t) {
        var clips = document.querySelectorAll('.hf-scene');
        for (var i = 0; i < clips.length; i++) {
          var el = clips[i];
          var start = Number(el.getAttribute('data-start') || 0);
          var dur = Number(el.getAttribute('data-duration') || 0);
          el.style.display = t >= start && t < start + dur ? 'block' : 'none';
        }
      }
    };
  </script>
</body>
</html>
`;
}
