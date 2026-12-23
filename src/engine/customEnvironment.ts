import type {
  BiomeType,
  CustomEnvironmentPalette,
  CustomEnvironmentSpec,
  HouseStyle,
  ScultaStyle,
  WeatherType,
} from '../types/studio.ts';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

const VALID_BIOMES = new Set<BiomeType>([
  'plains_village',
  'taiga_forest',
  'sunset_mesa',
  'snowy_peaks',
  'nether_bastion',
]);

const VALID_WEATHERS = new Set<WeatherType>([
  'golden_hour',
  'rain_storm',
  'snow_blizzard',
  'neon_dusk',
  'sandstorm',
]);

const VALID_HOUSES = new Set<HouseStyle>(['oak_cottage', 'modern_villa', 'none']);

const VALID_SCULTAS = new Set<ScultaStyle>([
  'crystal_monolith',
  'carved_totem',
  'voxel_arch',
  'trophy_pedestal',
]);

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
    if (/^[0-9A-Fa-f]{6}$/.test(trimmed)) return `#${trimmed.toUpperCase()}`;
  }
  return fallback;
}

function clampNumber(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export const OBSIDIAN_CITADEL_ENVIRONMENT: CustomEnvironmentSpec = {
  id: 'env-obsidian-citadel',
  name: 'Bioluminescent Obsidian Citadel',
  prompt:
    'Volcanic obsidian canyon at twilight illuminated by glowing jade crystal veins, mist-wrapped emerald pools, and ancient carved towers.',
  summary:
    'Deep slate obsidian terrain lit by jade crystal veins, glowing turquoise lava-springs, and atmospheric violet twilight.',
  baseBiome: 'nether_bastion',
  weather: 'neon_dusk',
  houseStyle: 'modern_villa',
  scultaStyle: 'crystal_monolith',
  palette: {
    groundColors: ['#1E2230', '#252B3B', '#171B26', '#2C3347'],
    groundAccent: '#10B981',
    trunk: '#2D2640',
    leaves: ['#0D9488', '#14B8A6', '#0F766E'],
    rock: '#1E293B',
    ore: '#34D399',
    water: '#06B6D4',
    waterEmissive: '#10B981',
    waterEmissiveIntensity: 0.72,
    fence: '#475569',
    sky: '#18152E',
    fog: '#261F42',
    fogDensity: 0.022,
    keyColor: '#FDE68A',
    keyIntensity: 2.05,
    hemiSky: '#67E8F9',
    hemiGround: '#1E1B4B',
    hemiIntensity: 0.88,
    sunColor: '#34D399',
  },
  treeScale: 1.15,
  cliffHeightScale: 1.35,
  providerUsed: 'preset',
  createdAt: '2026-12-13T00:00:00.000Z',
};

export const ENVIRONMENT_STARTER_PROMPTS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Cyberpunk Sakura Shrine',
    prompt:
      'Neon twilight cherry blossom village with glowing pink sakura canopies, dark basalt cobblestone, cyan lantern water ponds, and misty purple horizon.',
  },
  {
    label: 'Volcanic Obsidian Citadel',
    prompt:
      'Ancient volcanic obsidian fortress surrounded by glowing emerald lava rivers, dark basalt cliffs, and golden ember twilight sky.',
  },
  {
    label: 'Sunken Coral Sanctuary',
    prompt:
      'Bioluminescent deep-sea coral temple with turquoise crystal pillars, teal glowing water pools, pale limestone ruins, and shimmering aqua mist.',
  },
  {
    label: 'Golden Sky Ruin',
    prompt:
      'Sun-drenched floating sandstone sanctuary with warm amber cliffs, gilded oasis pools, lush olive palms, and radiant golden hour clouds.',
  },
];

/**
 * Validates and clamps any untrusted AI provider or Agent CLI environment JSON
 * into a safe, Three.js-ready CustomEnvironmentSpec.
 */
export function sanitizeCustomEnvironmentSpec(
  raw: Record<string, unknown>,
  fallbackPrompt: string,
  providerUsed?: string
): CustomEnvironmentSpec {
  const basePalette = OBSIDIAN_CITADEL_ENVIRONMENT.palette;
  const rawPalette =
    raw.palette && typeof raw.palette === 'object'
      ? (raw.palette as Record<string, unknown>)
      : {};

  const rawGround = Array.isArray(rawPalette.groundColors) ? rawPalette.groundColors : [];
  const g0 = sanitizeHexColor(rawGround[0], basePalette.groundColors[0]);
  const g1 = sanitizeHexColor(rawGround[1], basePalette.groundColors[1]);
  const g2 = sanitizeHexColor(rawGround[2], basePalette.groundColors[2]);
  const g3 = sanitizeHexColor(rawGround[3], basePalette.groundColors[3]);

  const rawLeaves = Array.isArray(rawPalette.leaves) ? rawPalette.leaves : [];
  const l0 = sanitizeHexColor(rawLeaves[0], basePalette.leaves[0]);
  const l1 = sanitizeHexColor(rawLeaves[1], basePalette.leaves[1]);
  const l2 = sanitizeHexColor(rawLeaves[2], basePalette.leaves[2]);

  const palette: CustomEnvironmentPalette = {
    groundColors: [g0, g1, g2, g3],
    groundAccent: sanitizeHexColor(rawPalette.groundAccent, basePalette.groundAccent),
    trunk: sanitizeHexColor(rawPalette.trunk, basePalette.trunk),
    leaves: [l0, l1, l2],
    rock: sanitizeHexColor(rawPalette.rock, basePalette.rock),
    ore: sanitizeHexColor(rawPalette.ore, basePalette.ore),
    water: sanitizeHexColor(rawPalette.water, basePalette.water),
    waterEmissive: sanitizeHexColor(rawPalette.waterEmissive, basePalette.waterEmissive),
    waterEmissiveIntensity: clampNumber(rawPalette.waterEmissiveIntensity, 0, 1.2, 0.35),
    fence: sanitizeHexColor(rawPalette.fence, basePalette.fence),
    sky: sanitizeHexColor(rawPalette.sky, basePalette.sky),
    fog: sanitizeHexColor(rawPalette.fog, basePalette.fog),
    fogDensity: clampNumber(rawPalette.fogDensity, 0.01, 0.04, 0.02),
    keyColor: sanitizeHexColor(rawPalette.keyColor, basePalette.keyColor),
    keyIntensity: clampNumber(rawPalette.keyIntensity, 1.1, 2.7, 2.0),
    hemiSky: sanitizeHexColor(rawPalette.hemiSky, basePalette.hemiSky),
    hemiGround: sanitizeHexColor(rawPalette.hemiGround, basePalette.hemiGround),
    hemiIntensity: clampNumber(rawPalette.hemiIntensity, 0.5, 1.25, 0.85),
    sunColor: sanitizeHexColor(rawPalette.sunColor, basePalette.sunColor),
  };

  const baseBiome =
    typeof raw.baseBiome === 'string' && VALID_BIOMES.has(raw.baseBiome as BiomeType)
      ? (raw.baseBiome as BiomeType)
      : 'plains_village';
  const weather =
    typeof raw.weather === 'string' && VALID_WEATHERS.has(raw.weather as WeatherType)
      ? (raw.weather as WeatherType)
      : 'golden_hour';
  const houseStyle =
    typeof raw.houseStyle === 'string' && VALID_HOUSES.has(raw.houseStyle as HouseStyle)
      ? (raw.houseStyle as HouseStyle)
      : 'oak_cottage';
  const scultaStyle =
    typeof raw.scultaStyle === 'string' && VALID_SCULTAS.has(raw.scultaStyle as ScultaStyle)
      ? (raw.scultaStyle as ScultaStyle)
      : 'crystal_monolith';

  const cleanPrompt = fallbackPrompt.trim().slice(0, 480);
  const nameRaw =
    typeof raw.name === 'string' && raw.name.trim().length >= 3
      ? raw.name.trim()
      : cleanPrompt.split(/\s+/).slice(0, 4).join(' ') || 'Custom Prompted World';
  const summaryRaw =
    typeof raw.summary === 'string' && raw.summary.trim().length >= 8
      ? raw.summary.trim()
      : `Custom voxel environment generated from: "${cleanPrompt.slice(0, 120)}"`;

  const slug = nameRaw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);

  return {
    id:
      typeof raw.id === 'string' && raw.id.startsWith('env-')
        ? raw.id.slice(0, 48)
        : `env-${slug || 'custom'}-${Date.now().toString(36)}`,
    name: nameRaw.slice(0, 56),
    prompt: cleanPrompt,
    summary: summaryRaw.slice(0, 220),
    baseBiome,
    weather,
    houseStyle,
    scultaStyle,
    palette,
    treeScale: clampNumber(raw.treeScale, 0.7, 1.6, 1.05),
    cliffHeightScale: clampNumber(raw.cliffHeightScale, 0.6, 1.8, 1.15),
    providerUsed: providerUsed || (typeof raw.providerUsed === 'string' ? raw.providerUsed : undefined),
    createdAt: new Date().toISOString(),
  };
}

/**
 * Computes exact balanced scene durations (in whole seconds) so multi-scene
 * Shorts compositions hit the target duration (e.g. 50s Shorts -> 1500 frames @ 30fps).
 */
export function distributeSceneDurations(sceneCount: number, targetDurationSec: number): number[] {
  const safeCount = Math.max(1, Math.min(12, Math.floor(sceneCount)));
  const clampedTarget = Math.max(6, Math.min(60, Math.round(targetDurationSec)));
  const base = Math.floor(clampedTarget / safeCount);
  const remainder = clampedTarget - base * safeCount;
  return Array.from({ length: safeCount }, (_, idx) => Math.max(2, base + (idx < remainder ? 1 : 0)));
}
