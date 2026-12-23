export type AspectRatio = '9:16' | '16:9';

export type RobloxFaceStyle = 'classic_smile' | 'determined' | 'hero_visor' | 'surprised';

export type RobloxAnimationClip =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'wave'
  | 'sword_swing'
  | 'mine_swing'
  | 'victory_dance'
  | 'point_callout'
  | 'shield_block'
  | 'shock_recoil'
  | 'inspect_item';

export type VideoTemplateStyle =
  | 'voxel_3d'
  | 'rick_clips_2d_v3'
  | 'paper_stickman'
  | 'modern_stickman';

export type Stickman2DKitStyle = 'rick_clips_2d_v3' | 'paper_stickman' | 'modern_stickman';

export type RickClipsPoseClip =
  | 'explain_point'
  | 'dramatic_reveal'
  | 'walk_talk'
  | 'shock_freeze'
  | 'table_slam'
  | 'victory_jump'
  | 'run_panic'
  | 'hero_slash';

export interface RickClipsKitConfig {
  clip: RickClipsPoseClip;
  strokeWidth: number;
  paperBorder: boolean;
  comicFxEnabled: boolean;
  accentColor: string;
  secondaryCharacterEnabled: boolean;
  cutCadenceSec: number;
}

export type RobloxAccessory = 'crown' | 'helmet' | 'cap' | 'headphones' | 'none';

export type MinecraftEquipmentType =
  | 'diamond_sword'
  | 'netherite_pickaxe'
  | 'enchanted_bow'
  | 'golden_apple'
  | 'redstone_torch'
  | 'oak_shield'
  | 'none';

export type BiomeType =
  | 'plains_village'
  | 'taiga_forest'
  | 'sunset_mesa'
  | 'snowy_peaks'
  | 'nether_bastion';

export type ScultaStyle = 'crystal_monolith' | 'carved_totem' | 'voxel_arch' | 'trophy_pedestal';

export type HouseStyle = 'oak_cottage' | 'modern_villa' | 'none';

export type WeatherType =
  | 'golden_hour'
  | 'rain_storm'
  | 'snow_blizzard'
  | 'neon_dusk'
  | 'sandstorm';

export type CameraChoreography =
  | 'orbit_hero'
  | 'dolly_push'
  | 'crane_reveal'
  | 'action_low'
  | 'isometric_pan';

export type VoiceProfile =
  | 'creator_energetic'
  | 'narrator_bold'
  | 'storyteller_warm'
  | 'calm_documentary';

export type VoiceEmotion =
  | 'excited'
  | 'epic'
  | 'happy'
  | 'dramatic'
  | 'shocked'
  | 'calm';

export type VoiceGenerationMode = 'auto' | 'manual';

export type TtsEngineOption = 'gemini' | 'piper' | 'chatterbox';

export interface GeneratedSceneAudioTrack {
  sceneId: string;
  sceneTitle: string;
  emotion: VoiceEmotion;
  durationSec: number;
  startSec: number;
  audioUrl: string;
}

export type CaptionStyle = 'hormozi_pop' | 'beast_bounce' | 'clean_minimal' | 'arcade_block';

export type StudioTab = 'production' | 'scene' | 'voice' | 'render' | 'publish';

export type StudioModule = 'story_auto' | 'pipeline';

export type PipelineSection = 'gates' | 'assets' | 'voice' | 'qa' | 'export';

export interface PipelineAutomationOptions {
  autoAssetsFromBible: boolean;
  autoMatchEnvironment: boolean;
  autoVoiceover: boolean;
  autoQaAndFix: boolean;
  autoRenderVideo: boolean;
  autoPublish: boolean;
}

export interface RobloxCharacterConfig {
  name: string;
  face: RobloxFaceStyle;
  animation: RobloxAnimationClip;
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  accessory: RobloxAccessory;
  heldItem: MinecraftEquipmentType;
  showcaseItem: MinecraftEquipmentType;
}

export interface ScultaConfig {
  enabled: boolean;
  style: ScultaStyle;
  twist: number; // 0 to 1
  bevel: number; // 0 to 1
  color: string;
  metalness: number; // 0 to 1
  customGlbUrl?: string | null;
  customAssetName?: string | null;
}

export interface Companion2DConfig {
  enabled: boolean;
  name: string;
  position: [number, number, number];
  ghost: boolean;
  accentColor: string;
}

export interface WorldAssetsConfig {
  houseStyle: HouseStyle;
  animals: {
    wolf: boolean;
    sheep: boolean;
    chicken: boolean;
    parrot: boolean;
  };
  props: {
    campfire: boolean;
    chest: boolean;
    minecart: boolean;
    lantern: boolean;
  };
  companion2D?: Companion2DConfig;
}

export interface WeatherConfig {
  type: WeatherType;
  intensity: number; // 0 to 1
  windSpeed: number; // 0 to 1
  cloudCoverage: number; // 0 to 1
  lightningEnabled: boolean;
}

export interface ChatterboxConfig {
  voiceProfile: VoiceProfile;
  emotion: VoiceEmotion;
  exaggeration: number; // 0 to 1
  cfgWeight: number; // 0 to 1
  speed: number; // 0.75 to 1.4
  pitchShift: number; // -6 to +6 semitones
}

export interface WordTiming {
  id: string;
  word: string;
  startFrame: number;
  endFrame: number;
  startSec: number;
  endSec: number;
  confidence: number;
  emphasis: boolean;
}

export type AiProviderId = 'auto' | 'gemini' | 'openai' | 'anthropic' | 'agent_cli';

export type AgentCliTool = 'gemini' | 'claude' | 'codex' | 'ollama';

export interface AiProviderStatus {
  geminiReady: boolean;
  geminiModel: string;
  openaiReady: boolean;
  openaiModel: string;
  anthropicReady: boolean;
  anthropicModel: string;
  agentClisAvailable: AgentCliTool[];
  recommendedProvider: Exclude<AiProviderId, 'auto'> | null;
}

export interface CustomEnvironmentPalette {
  groundColors: [string, string, string, string];
  groundAccent: string;
  trunk: string;
  leaves: [string, string, string];
  rock: string;
  ore: string;
  water: string;
  waterEmissive: string;
  waterEmissiveIntensity: number;
  fence: string;
  sky: string;
  fog: string;
  fogDensity: number;
  keyColor: string;
  keyIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
}

export interface CustomEnvironmentSpec {
  id: string;
  name: string;
  prompt: string;
  summary: string;
  baseBiome: BiomeType;
  weather: WeatherType;
  houseStyle: HouseStyle;
  scultaStyle: ScultaStyle;
  palette: CustomEnvironmentPalette;
  treeScale: number;
  cliffHeightScale: number;
  providerUsed?: string;
  createdAt: string;
}

export interface VideoCompositionConfig {
  id: string;
  title: string;
  seed: number;
  fps: 30 | 60;
  durationInFrames: number;
  targetDurationSec?: number;
  aspectRatio: AspectRatio;
  templateStyle?: VideoTemplateStyle;
  rickClips?: RickClipsKitConfig;
  showSafeZones: boolean;
  camera: CameraChoreography;
  biome: BiomeType;
  customEnvironment?: CustomEnvironmentSpec | null;
  roblox: RobloxCharacterConfig;
  sculta: ScultaConfig;
  worldAssets: WorldAssetsConfig;
  weather: WeatherConfig;
  script: string;
  chatterbox: ChatterboxConfig;
  captionStyle: CaptionStyle;
  captionsEnabled: boolean;
  wordTimings: WordTiming[];
}

export interface PipelineServiceStatus {
  chatterboxConfigured: boolean;
  fasterWhisperConfigured: boolean;
  tiktokConfigured: boolean;
  youtubeConfigured: boolean;
  geminiTtsReady?: boolean;
  localChatterboxInstalled?: boolean;
  localPiperReady?: boolean;
  localFasterWhisperReady?: boolean;
}

export interface PublishJob {
  id: string;
  platform: 'tiktok' | 'youtube_shorts' | 'youtube_landscape';
  title: string;
  description: string;
  hashtags: string[];
  aspectRatio: AspectRatio;
  privacy: 'public' | 'unlisted' | 'private';
  scheduledFor?: string;
  seedHash: string;
  durationSec: number;
  status: 'published' | 'queued_dry_run' | 'failed';
  mode: 'live_api' | 'validated_sandbox';
  externalId?: string;
  message: string;
  createdAt: string;
}

export interface ExportedArtifact {
  id: string;
  aspectRatio: AspectRatio;
  resolution: string;
  durationSec: number;
  fps: number;
  seedHash: string;
  sizeBytes: number;
  blobUrl: string;
  fileName: string;
  createdAt: string;
  format?: 'webm' | 'mp4';
  engine?: 'browser_webm' | 'remotion_server_mp4';
}

export interface Compiled3DAsset {
  id: string;
  name: string;
  engineRequested: 'sculta' | 'blender';
  engineUsed: 'sculta-3d-wasm' | 'blender-cli' | 'sculta-3d-cloud-fallback';
  fallbackReason?: string;
  script: string;
  glbUrl: string;
  previewPngUrl?: string;
  watertight: boolean;
  verts: number;
  faces: number;
  tris: number;
  nonManifoldEdges: number;
  bboxSize: [number, number, number];
  warnings: string[];
  elapsedMs: number;
  createdAt: string;
}

export interface ModelingCapabilities {
  scultaReady: boolean;
  scultaVersion: string;
  blenderInstalled: boolean;
  blenderVersion: string | null;
  cloudSafeFallback: boolean;
}

export interface GeneratedScoreResult {
  provider: 'local_procedural_synth' | 'lyria_fallback';
  fallbackNote?: string;
  mood: string;
  bpm: number;
  musicalKey: string;
  durationSec: number;
  lufsTarget: number;
  duckedWithVoice: boolean;
  audioUrl: string;
  audioBase64?: string;
  srtCaptions?: string;
  assCaptions?: string;
}

export interface VideoQaGateMetrics {
  gatePassed: boolean;
  codec: string;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  blackEvents: number;
  freezeEvents: number;
  audioPresent: boolean;
  summary: string;
}

export interface RemotionServerRenderJob {
  jobId: string;
  status: 'queued' | 'bundling' | 'rendering' | 'muxing' | 'qa_checking' | 'done' | 'error';
  progress: number; // 0..100
  renderedFrames: number;
  totalFrames: number;
  aspectRatio: AspectRatio;
  resolution: string;
  mp4Url?: string;
  fileName?: string;
  sizeBytes?: number;
  qaMetrics?: VideoQaGateMetrics;
  message: string;
  error?: string;
  createdAt: string;
}

export interface CliGateLayerResult {
  layer: number;
  id: string;
  name: string;
  status: 'PASS' | 'WARN' | 'FAIL' | 'SKIP';
  durationMs: number;
  summary: string;
  details: string[];
}

export interface CliLayeredGateReport {
  runId: string;
  strict: boolean;
  passed: boolean;
  executedAt: string;
  totalDurationMs: number;
  layers: CliGateLayerResult[];
}

