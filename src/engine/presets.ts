import type { VideoCompositionConfig } from '../types/studio.ts';
import { alignTranscriptDeterministic, getRecommendedDurationFrames } from './ttsAndWhisper.ts';
import { OBSIDIAN_CITADEL_ENVIRONMENT } from './customEnvironment.ts';

export interface CompositionPreset {
  id: string;
  label: string;
  summary: string;
  config: VideoCompositionConfig;
}

function buildPreset(
  base: Omit<VideoCompositionConfig, 'wordTimings' | 'durationInFrames'> & {
    durationInFrames?: number;
  }
): VideoCompositionConfig {
  const wordTimings = alignTranscriptDeterministic(
    base.script,
    base.fps,
    base.chatterbox.speed,
    base.seed
  );
  const durationInFrames =
    base.durationInFrames ?? getRecommendedDurationFrames(wordTimings, base.fps);
  return {
    ...base,
    wordTimings,
    durationInFrames,
  };
}

export const STUDIO_PRESETS: CompositionPreset[] = [
  {
    id: 'diamond-raid-shorts',
    label: 'Diamond Raid Shorts',
    summary: '9:16 Roblox hero with Diamond Sword in Plains Village + Oak Cottage',
    config: buildPreset({
      id: 'diamond-raid-shorts',
      title: 'Diamond Raid in Oak Village',
      seed: 42088,
      fps: 30,
      aspectRatio: '9:16',
      showSafeZones: true,
      camera: 'orbit_hero',
      biome: 'plains_village',
      roblox: {
        name: 'Blocky Knight',
        face: 'determined',
        animation: 'sword_swing',
        shirtColor: '#2563EB',
        pantsColor: '#1E293B',
        skinColor: '#F4C28C',
        accessory: 'crown',
        heldItem: 'diamond_sword',
        showcaseItem: 'golden_apple',
      },
      sculta: {
        enabled: true,
        style: 'crystal_monolith',
        twist: 0.45,
        bevel: 0.6,
        color: '#38BDF8',
        metalness: 0.65,
      },
      worldAssets: {
        houseStyle: 'oak_cottage',
        animals: { wolf: true, sheep: true, chicken: true, parrot: true },
        props: { campfire: true, chest: true, minecart: true, lantern: true },
        companion2D: {
          enabled: true,
          name: 'Pixel Guide 2D',
          position: [-1.65, 0, 0.45],
          ghost: false,
          accentColor: '#10B981',
        },
      },
      weather: {
        type: 'golden_hour',
        intensity: 0.45,
        windSpeed: 0.35,
        cloudCoverage: 0.55,
        lightningEnabled: false,
      },
      script:
        'Every single frame is 100% deterministic! Watch this Roblox hero swing a DIAMOND sword across a voxel village, synced with Faster-Whisper captions and shipped straight to TikTok and YouTube Shorts.',
      chatterbox: {
        voiceProfile: 'creator_energetic',
        emotion: 'excited',
        exaggeration: 0.78,
        cfgWeight: 0.56,
        speed: 1.08,
        pitchShift: 1,
      },
      captionStyle: 'hormozi_pop',
      captionsEnabled: true,
    }),
  },
  {
    id: 'obsidian-citadel-50s-shorts',
    label: 'Obsidian Citadel 50s Shorts',
    summary: '50-second 9:16 6-beat drama inside a prompted Obsidian & Emerald Citadel',
    config: buildPreset({
      id: 'obsidian-citadel-50s-shorts',
      title: 'The Last Lantern of Obsidian Citadel',
      seed: 50501,
      fps: 30,
      durationInFrames: 1500,
      targetDurationSec: 50,
      aspectRatio: '9:16',
      showSafeZones: true,
      camera: 'orbit_hero',
      biome: 'nether_bastion',
      customEnvironment: OBSIDIAN_CITADEL_ENVIRONMENT,
      roblox: {
        name: 'Kael the Lantern Keeper',
        face: 'determined',
        animation: 'sword_swing',
        shirtColor: '#0F766E',
        pantsColor: '#0F172A',
        skinColor: '#F4C28C',
        accessory: 'crown',
        heldItem: 'diamond_sword',
        showcaseItem: 'redstone_torch',
      },
      sculta: {
        enabled: true,
        style: 'crystal_monolith',
        twist: 0.52,
        bevel: 0.65,
        color: '#10B981',
        metalness: 0.78,
      },
      worldAssets: {
        houseStyle: 'modern_villa',
        animals: { wolf: true, sheep: false, chicken: false, parrot: true },
        props: { campfire: true, chest: true, minecart: true, lantern: true },
        companion2D: {
          enabled: true,
          name: 'Ember Wisp 2D',
          position: [-1.75, 0, 0.55],
          ghost: true,
          accentColor: '#34D399',
        },
      },
      weather: {
        type: 'neon_dusk',
        intensity: 0.68,
        windSpeed: 0.48,
        cloudCoverage: 0.65,
        lightningEnabled: false,
      },
      script:
        'Fifty seconds ago, every lantern in Obsidian Citadel went dark except ONE. Watch closely, because the shadow beneath the emerald monolith just moved! Kael swore he would never draw the diamond blade again, yet the vault chest is trembling on solid basalt while the spirit wisp warns him not to look behind the glass archway. Step by step, the ancient seal cracks open and emerald fire spills across the stone courtyard. Everyone told the lantern keeper this debt could never be repaid in one night. With one decisive strike, the crystal monolith answers, the forge embers surge back to life, and the whole citadel ignites under the twilight sky. No luck, no shortcuts—just pure voxel craft built frame by deterministic frame.',
      chatterbox: {
        voiceProfile: 'narrator_bold',
        emotion: 'dramatic',
        exaggeration: 0.72,
        cfgWeight: 0.58,
        speed: 1.0,
        pitchShift: -1,
      },
      captionStyle: 'hormozi_pop',
      captionsEnabled: true,
    }),
  },
  {
    id: 'stormy-bastion-lore',
    label: 'Stormy Cottage Lore',
    summary: '9:16 Heavy rain, lightning spikes, Netherite Pickaxe, and glowing lanterns',
    config: buildPreset({
      id: 'stormy-bastion-lore',
      title: 'Midnight Storm Over Timber Ridge',
      seed: 91731,
      fps: 30,
      aspectRatio: '9:16',
      showSafeZones: true,
      camera: 'action_low',
      biome: 'taiga_forest',
      roblox: {
        name: 'Storm Miner',
        face: 'hero_visor',
        animation: 'mine_swing',
        shirtColor: '#DC2626',
        pantsColor: '#0F172A',
        skinColor: '#E5B285',
        accessory: 'helmet',
        heldItem: 'netherite_pickaxe',
        showcaseItem: 'redstone_torch',
      },
      sculta: {
        enabled: true,
        style: 'carved_totem',
        twist: 0.25,
        bevel: 0.4,
        color: '#F59E0B',
        metalness: 0.45,
      },
      worldAssets: {
        houseStyle: 'oak_cottage',
        animals: { wolf: true, sheep: false, chicken: false, parrot: false },
        props: { campfire: true, chest: true, minecart: true, lantern: true },
        companion2D: {
          enabled: true,
          name: 'Storm Wisp 2D',
          position: [-2.2, 0, 1.9],
          ghost: true,
          accentColor: '#F59E0B',
        },
      },
      weather: {
        type: 'rain_storm',
        intensity: 0.85,
        windSpeed: 0.72,
        cloudCoverage: 0.9,
        lightningEnabled: true,
      },
      script:
        'When the STORM hits Timber Ridge, every raindrop and LIGHTNING flash repeats on the exact same frame. Zero randomness, instant Remotion exports!',
      chatterbox: {
        voiceProfile: 'narrator_bold',
        emotion: 'epic',
        exaggeration: 0.75,
        cfgWeight: 0.62,
        speed: 0.98,
        pitchShift: -2,
      },
      captionStyle: 'beast_bounce',
      captionsEnabled: true,
    }),
  },
  {
    id: 'snowy-peaks-widescreen',
    label: 'Snowy Villa Showcase',
    summary: '16:9 Widescreen Modern Voxel Villa in a Blizzard with Sculta Arch',
    config: buildPreset({
      id: 'snowy-peaks-widescreen',
      title: 'Alpine Voxel Villa Tour',
      seed: 12804,
      fps: 30,
      aspectRatio: '16:9',
      showSafeZones: false,
      camera: 'crane_reveal',
      biome: 'snowy_peaks',
      roblox: {
        name: 'Frost Architect',
        face: 'classic_smile',
        animation: 'wave',
        shirtColor: '#0EA5E9',
        pantsColor: '#334155',
        skinColor: '#F3C7A0',
        accessory: 'headphones',
        heldItem: 'redstone_torch',
        showcaseItem: 'oak_shield',
      },
      sculta: {
        enabled: true,
        style: 'voxel_arch',
        twist: 0.15,
        bevel: 0.75,
        color: '#E2E8F0',
        metalness: 0.3,
      },
      worldAssets: {
        houseStyle: 'modern_villa',
        animals: { wolf: true, sheep: true, chicken: false, parrot: true },
        props: { campfire: true, chest: false, minecart: false, lantern: true },
        companion2D: {
          enabled: true,
          name: 'Frost Guide 2D',
          position: [-1.65, 0, 0.45],
          ghost: false,
          accentColor: '#38BDF8',
        },
      },
      weather: {
        type: 'snow_blizzard',
        intensity: 0.75,
        windSpeed: 0.6,
        cloudCoverage: 0.7,
        lightningEnabled: false,
      },
      script:
        'Switch from vertical Shorts to 16 by 9 widescreen in one click. Build custom Sculta arches, weather rigs, and kinetic captions ready for YouTube.',
      chatterbox: {
        voiceProfile: 'calm_documentary',
        emotion: 'calm',
        exaggeration: 0.35,
        cfgWeight: 0.45,
        speed: 0.96,
        pitchShift: 0,
      },
      captionStyle: 'clean_minimal',
      captionsEnabled: true,
    }),
  },
  {
    id: 'mesa-treasure-hunt',
    label: 'Sunset Mesa Treasure',
    summary: '9:16 Sunset Mesa with Golden Apple, Enchanted Bow, and Sculta Trophy',
    config: buildPreset({
      id: 'mesa-treasure-hunt',
      title: 'Hidden Treasure of Sunset Mesa',
      seed: 77412,
      fps: 30,
      aspectRatio: '9:16',
      showSafeZones: true,
      camera: 'dolly_push',
      biome: 'sunset_mesa',
      roblox: {
        name: 'Canyon Scout',
        face: 'surprised',
        animation: 'victory_dance',
        shirtColor: '#D97706',
        pantsColor: '#292524',
        skinColor: '#D99B66',
        accessory: 'cap',
        heldItem: 'enchanted_bow',
        showcaseItem: 'golden_apple',
      },
      sculta: {
        enabled: true,
        style: 'trophy_pedestal',
        twist: 0.6,
        bevel: 0.5,
        color: '#FBBF24',
        metalness: 0.85,
      },
      worldAssets: {
        houseStyle: 'oak_cottage',
        animals: { wolf: false, sheep: true, chicken: true, parrot: true },
        props: { campfire: true, chest: true, minecart: true, lantern: true },
        companion2D: {
          enabled: true,
          name: 'Mesa Scout 2D',
          position: [-1.65, 0, 0.45],
          ghost: false,
          accentColor: '#F59E0B',
        },
      },
      weather: {
        type: 'neon_dusk',
        intensity: 0.6,
        windSpeed: 0.4,
        cloudCoverage: 0.4,
        lightningEnabled: false,
      },
      script:
        'We hid a TREASURE chest right inside Sunset Mesa! Rendered with React Three Fiber and Chatterbox TTS for instant programmatic shipping.',
      chatterbox: {
        voiceProfile: 'storyteller_warm',
        emotion: 'shocked',
        exaggeration: 0.85,
        cfgWeight: 0.55,
        speed: 1.08,
        pitchShift: 2,
      },
      captionStyle: 'arcade_block',
      captionsEnabled: true,
    }),
  },
];
