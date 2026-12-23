import type {
  BiomeType,
  CameraChoreography,
  MinecraftEquipmentType,
  VideoCompositionConfig,
  VoiceEmotion,
  WeatherType,
} from '../types/studio.ts';
import type { ScreenplayScene, StoryBible } from '../types/pipeline.ts';
import { hashCompositionSeed } from './remotionCore.ts';

export type DramaGenre =
  | 'betrayal_twist'
  | 'mystery_vault'
  | 'survival_storm'
  | 'rivalry_showdown'
  | 'cozy_lore';

export interface StoryGeneratedScene {
  sceneId: string;
  sceneTitle: string;
  dialogue: string;
  emotion: VoiceEmotion;
  durationSec: number;
  camera: CameraChoreography;
  action: string;
}

export interface StorySuggestion {
  id: string;
  title: string;
  genre: DramaGenre;
  hook: string;
  storyPrompt: string;
  emotion: VoiceEmotion;
  biome: BiomeType;
  weather: WeatherType;
  heldItem: MinecraftEquipmentType;
  sceneBeats: [string, string, string];
  targetDurationSec?: number;
  customEnvironmentPrompt?: string;
  generatedScenes?: StoryGeneratedScene[];
  providerUsed?: string;
  source: 'curated' | 'gemini' | 'openai' | 'anthropic' | 'agent_cli';
}

export const DRAMA_GENRE_LABELS: Record<DramaGenre, string> = {
  betrayal_twist: 'Betrayal & Twist',
  mystery_vault: 'Mystery Vault',
  survival_storm: 'Survival Storm',
  rivalry_showdown: 'Rivalry Showdown',
  cozy_lore: 'Cozy Lore',
};

export const CURATED_DRAMA_SUGGESTIONS: StorySuggestion[] = [
  {
    id: 'drama-betrayal-crown',
    title: 'The Stolen Emerald Crown',
    genre: 'betrayal_twist',
    hook: 'He swore to guard the vault—until the midnight storm hit.',
    storyPrompt:
      'At midnight during a raging neon rain storm in the Plains Village, my best friend unlocked the guild chest and stole the Diamond Sword while the lightning flashed. I confronted him by the glowing crystal monolith with the village wolf watching in shock.',
    emotion: 'dramatic',
    biome: 'plains_village',
    weather: 'rain_storm',
    heldItem: 'diamond_sword',
    sceneBeats: [
      'Rain slams the oak cottage as the empty guild chest is discovered.',
      'Lightning reveals the traitor gripping the stolen blade by the monolith.',
      'Hero draws steel in the rain and vows to reclaim the village crown.',
    ],
    source: 'curated',
  },
  {
    id: 'drama-mystery-nether',
    title: 'The Whispering Bastion Vault',
    genre: 'mystery_vault',
    hook: 'No one who mined beneath this crimson arch ever came back.',
    storyPrompt:
      'Deep inside the Nether Bastion under a neon dusk sky, our explorer followed a pulsing redstone torch signal to a sealed obsidian vault. The 2D guide warned us not to break the lock—then the ancient totem woke up.',
    emotion: 'shocked',
    biome: 'nether_bastion',
    weather: 'neon_dusk',
    heldItem: 'redstone_torch',
    sceneBeats: [
      'A pulsing redstone beacon cuts through the dark bastion fog.',
      'The explorer inspects the carved totem lock as sparks fly.',
      'The vault hums alive and reveals a hidden golden secret.',
    ],
    source: 'curated',
  },
  {
    id: 'drama-survival-blizzard',
    title: 'Last Campfire on Frost Peak',
    genre: 'survival_storm',
    hook: 'One dying campfire. Zero backup. A whiteout blizzard closing in.',
    storyPrompt:
      'Stranded on Snowy Peaks in a blinding snow blizzard with only a Netherite Pickaxe and one flickering campfire, our survivor has 60 seconds to carve a shelter before the frost overtakes the ridge.',
    emotion: 'epic',
    biome: 'snowy_peaks',
    weather: 'snow_blizzard',
    heldItem: 'netherite_pickaxe',
    sceneBeats: [
      'Blizzard winds howl across the frozen summit around a lone lantern.',
      'The hero swings the netherite pickaxe to breach solid ice rock.',
      'Warm firelight breaks through as the shelter holds against the storm.',
    ],
    source: 'curated',
  },
  {
    id: 'drama-rivalry-mesa',
    title: 'High Noon at Canyon Spire',
    genre: 'rivalry_showdown',
    hook: 'Two undefeated builders. One sunset duel for the canyon trophy.',
    storyPrompt:
      'Across the Sunset Mesa as a golden sandstorm rises, two rival champions face off beside the voxel trophy pedestal. With an Enchanted Bow drawn tight, one decisive shot settles a year-long feud.',
    emotion: 'excited',
    biome: 'sunset_mesa',
    weather: 'sandstorm',
    heldItem: 'enchanted_bow',
    sceneBeats: [
      'Desert wind whips dust past the golden canyon trophy pedestal.',
      'The challenger raises the enchanted bow as the camera sweeps low.',
      'A decisive bullseye locks the victory under a blazing mesa sun.',
    ],
    source: 'curated',
  },
  {
    id: 'drama-cozy-taiga',
    title: 'The Golden Apple Pact',
    genre: 'cozy_lore',
    hook: 'Every autumn, the forest village lights one lantern for a lost friend.',
    storyPrompt:
      'In a quiet Taiga Forest at golden hour, a young traveler places a gleaming Golden Apple beside the oak cottage campfire, reuniting with a loyal wolf and a glowing 2D sprite companion before dusk falls.',
    emotion: 'calm',
    biome: 'taiga_forest',
    weather: 'golden_hour',
    heldItem: 'golden_apple',
    sceneBeats: [
      'Warm golden sunbeams filter through tall taiga pines over the cottage.',
      'The traveler offers a glowing golden apple by the crackling fire.',
      'The wolf and 2D companion gather close as twilight settles gently.',
    ],
    source: 'curated',
  },
];

export interface CompiledSceneFrameSlice {
  sceneId: string;
  sceneTitle: string;
  startFrame: number;
  endFrame: number;
  durationFrames: number;
  emotion: string;
  cameraShot: string;
  dialogue: string;
}

/**
 * Deterministically partitions total composition frames across screenplay scenes
 * so Story -> Scene Beats -> Video Frames remain strictly reproducible.
 */
export function computeDeterministicSceneSlices(
  config: VideoCompositionConfig,
  scenes: ScreenplayScene[]
): CompiledSceneFrameSlice[] {
  if (!scenes.length) {
    return [
      {
        sceneId: 'SC-01',
        sceneTitle: config.title,
        startFrame: 0,
        endFrame: config.durationInFrames,
        durationFrames: config.durationInFrames,
        emotion: config.chatterbox.emotion,
        cameraShot: config.camera,
        dialogue: config.script,
      },
    ];
  }

  const totalSec = scenes.reduce((acc, s) => acc + Math.max(1, s.sceneDurationSec), 0);
  let cursor = 0;
  return scenes.map((sc, idx) => {
    const isLast = idx === scenes.length - 1;
    const share = Math.max(1, sc.sceneDurationSec) / totalSec;
    const sliceFrames = isLast
      ? Math.max(15, config.durationInFrames - cursor)
      : Math.max(15, Math.round(config.durationInFrames * share));
    const startFrame = cursor;
    const endFrame = isLast ? config.durationInFrames : Math.min(config.durationInFrames, cursor + sliceFrames);
    cursor = endFrame;
    return {
      sceneId: sc.sceneId,
      sceneTitle: sc.sceneTitle,
      startFrame,
      endFrame,
      durationFrames: Math.max(1, endFrame - startFrame),
      emotion: sc.characterEmotionalState,
      cameraShot: `${sc.cameraMovement} (${sc.shotComposition})`,
      dialogue: sc.dialogue,
    };
  });
}

/**
 * Compiles the active Story, Story Bible, and 22-field Screenplay into an
 * executable deterministic TypeScript timeline module (`StoryTimeline.ts`).
 */
export function compileStoryToDeterministicCode(
  config: VideoCompositionConfig,
  scenes?: ScreenplayScene[],
  storyBible?: StoryBible
): string {
  const seedHash = hashCompositionSeed(config);
  const slices = computeDeterministicSceneSlices(config, scenes ?? []);
  const worldName = storyBible?.world.worldName ?? config.biome.replace('_', ' ');
  const realismMode = storyBible?.world.realismMode ?? 'stylized';
  const gravityMps2 = storyBible?.world.gravityMps2 ?? 9.81;

  const sceneEntries = slices
    .map(
      (s) => `  {
    sceneId: ${JSON.stringify(s.sceneId)},
    title: ${JSON.stringify(s.sceneTitle)},
    startFrame: ${s.startFrame},
    endFrame: ${s.endFrame},
    emotion: ${JSON.stringify(s.emotion)},
    camera: ${JSON.stringify(s.cameraShot)},
    dialogue: ${JSON.stringify(s.dialogue)},
  }`
    )
    .join(',\n');

  return `// Auto-compiled by Voxel Drama Studio — Story-to-Code Engine
// Seed Hash: ${seedHash} · Deterministic Lock: ${storyBible?.locked ? 'LOCKED' : 'DRAFT'}
export const VOXEL_DRAMA_STORY = {
  title: ${JSON.stringify(config.title)},
  seed: ${config.seed},
  seedHash: ${JSON.stringify(seedHash)},
  fps: ${config.fps},
  durationInFrames: ${config.durationInFrames},
  aspectRatio: ${JSON.stringify(config.aspectRatio)},
  world: {
    name: ${JSON.stringify(worldName)},
    biome: ${JSON.stringify(config.biome)},
    realismMode: ${JSON.stringify(realismMode)},
    gravityMps2: ${gravityMps2},
    weather: ${JSON.stringify(config.weather.type)},
    weatherIntensity: ${Number(config.weather.intensity.toFixed(2))},
  },
  cast: {
    protagonist: ${JSON.stringify(config.roblox.name)},
    face: ${JSON.stringify(config.roblox.face)},
    animation: ${JSON.stringify(config.roblox.animation)},
    heldItem: ${JSON.stringify(config.roblox.heldItem)},
    voiceProfile: ${JSON.stringify(config.chatterbox.voiceProfile)},
    voiceEmotion: ${JSON.stringify(config.chatterbox.emotion)},
  },
  scenes: [
${sceneEntries}
  ],
} as const;

export function getSceneAtFrame(frame: number) {
  return (
    VOXEL_DRAMA_STORY.scenes.find((s) => frame >= s.startFrame && frame < s.endFrame) ??
    VOXEL_DRAMA_STORY.scenes[VOXEL_DRAMA_STORY.scenes.length - 1]
  );
}
`;
}
