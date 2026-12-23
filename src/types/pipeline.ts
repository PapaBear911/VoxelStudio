import type {
  AspectRatio,
  BiomeType,
  CameraChoreography,
  HouseStyle,
  MinecraftEquipmentType,
  RobloxAnimationClip,
  RobloxFaceStyle,
  ScultaStyle,
  VoiceEmotion,
  WeatherType,
} from './studio.ts';

export type ExecutionMode = 'manual' | 'assisted' | 'autonomous';

export type RealismMode = 'realistic' | 'stylized' | 'fantasy' | 'exaggerated_physics';

export type GateState = 'PASS' | 'FAIL' | 'HOLD' | 'WARNING' | 'BLOCKED';

export type ReleaseStatus =
  | 'RELEASE_APPROVED'
  | 'RELEASE_REJECTED'
  | 'RELEASE_PENDING_APPROVAL';

export type PipelineStageId =
  | 'idea'
  | 'screenplay'
  | 'story_bible'
  | 'assets'
  | 'texture_mapping'
  | 'material_validation'
  | 'world_liveliness'
  | 'scientific_accuracy'
  | 'physics'
  | 'no_passthrough'
  | 'object_interaction'
  | 'interaction_integrity'
  | 'cinematography'
  | 'animation'
  | 'post_audio'
  | 'master_qa';

export type GateName =
  | 'IDEA_APPROVED'
  | 'SCREENPLAY_APPROVED'
  | 'STORY_BIBLE_LOCKED'
  | 'ASSET_STORY_COMPLIANCE_PASSED'
  | 'TEXTURE_MAPPING_PASSED'
  | 'MATERIAL_VALIDATION_PASSED'
  | 'WORLD_AND_LIVENESS_PASSED'
  | 'SCIENTIFIC_ACCURACY_PASSED'
  | 'PHYSICS_VALIDATED'
  | 'NO_PASSTHROUGH_PASSED'
  | 'OBJECT_CHARACTER_INTERACTION_PASSED'
  | 'INTERACTION_INTEGRITY_PASSED'
  | 'CINEMATOGRAPHY_APPROVED'
  | 'ANIMATION_APPROVED'
  | 'POST_PRODUCTION_APPROVED'
  | 'MASTER_QA_PASSED';

export type SeverityLevel = 'critical' | 'major' | 'minor';

export type CollisionClassification =
  | 'SOLID'
  | 'TRIGGER'
  | 'GHOST'
  | 'SENSOR'
  | 'ATTACHED'
  | 'KINEMATIC'
  | 'DYNAMIC';

export type SemanticMaterialType =
  | 'window'
  | 'wood'
  | 'metal'
  | 'water'
  | 'skin'
  | 'clothing'
  | 'stone'
  | 'crystal'
  | 'foliage'
  | 'emissive'
  | 'fallback_pink';

export type InteractionState =
  | 'IDLE'
  | 'APPROACHING'
  | 'ALIGNING'
  | 'CONTACT_PENDING'
  | 'CONTACT_CONFIRMED'
  | 'ATTACHED'
  | 'INTERACTING'
  | 'RELEASING'
  | 'RELEASED'
  | 'FAILED';

export interface IdeaBrief {
  rawIdea: string;
  title: string;
  conceptSummary: string;
  targetAudience: string;
  genre: string;
  centralMessage: string;
  emotionalObjective: VoiceEmotion;
  platform: 'tiktok' | 'youtube_shorts' | 'youtube_landscape' | 'dual_shorts_wide';
  targetDurationSec: number;
  aspectRatio: AspectRatio;
  openingHook: string;
  narrativeDirection: string;
  endingPayoff: string;
  differentiator: string;
  retentionScore: number;
  alternativeDirections: string[];
  approvedByUser: boolean;
  version: number;
}

export interface ScreenplayScene {
  sceneId: string;
  sceneTitle: string;
  location: string;
  timeOfDay: 'morning' | 'golden_hour' | 'dusk' | 'midnight' | 'overcast';
  environment: BiomeType;
  weather: WeatherType;
  charactersPresent: string[];
  characterAppearance: string;
  characterEmotionalState: VoiceEmotion;
  characterActions: string;
  dialogue: string;
  props: string[];
  environmentalInteractions: string;
  lighting: string;
  cameraPlacement: string;
  cameraMovement: CameraChoreography;
  shotComposition:
    | 'wide_establishing'
    | 'medium_action'
    | 'hero_closeup'
    | 'low_angle_reveal'
    | 'isometric_overview';
  soundDesign: string;
  musicDirection: string;
  sceneDurationSec: number;
  transition: 'cut' | 'match_cut' | 'whip_pan' | 'dissolve' | 'hard_beat';
  narrativePurpose: string;
  requiredVisualAssets: string[];
}

export interface ScreenplayReviewFinding {
  id: string;
  category: string;
  severity: SeverityLevel;
  message: string;
  resolved: boolean;
  revisionNote?: string;
}

export interface ScreenplayArtifact {
  source: 'manual' | 'autonomous';
  rawManualText: string;
  premise: string;
  protagonist: string;
  supportingCast: string[];
  conflict: string;
  climax: string;
  resolution: string;
  scenes: ScreenplayScene[];
  reviewFindings: ScreenplayReviewFinding[];
  revisionCount: number;
  approvedByUser: boolean;
  version: number;
}

export interface CharacterBibleEntry {
  id: string;
  name: string;
  dimension: '3d' | '2d';
  role: 'protagonist' | 'companion' | 'background';
  appearance: string;
  proportions: string;
  clothing: string;
  shirtColor: string;
  pantsColor: string;
  accessories: string;
  heldItem: MinecraftEquipmentType;
  personality: string;
  voiceProfile: string;
  emotionDefault: VoiceEmotion;
  faceStyle: RobloxFaceStyle;
  movementStyle: RobloxAnimationClip;
  ghost: boolean;
  physicalConstraints: string;
}

export interface WorldBible {
  worldName: string;
  realismMode: RealismMode;
  gravityMps2: number;
  documentedPhysicsDeviations: string[];
  biome: BiomeType;
  architecture: HouseStyle;
  geography: string;
  environmentalLayout: string;
  vegetationDensity: 'sparse' | 'moderate' | 'dense';
  weatherSystem: WeatherType;
  timeOfDay: string;
  requiredProps: string[];
  requiredAnimals: string[];
  scultaLandmark: ScultaStyle;
}

export interface VisualBible {
  artDirection: string;
  colorPalette: string[];
  materialRules: string;
  lightingStyle: string;
  renderingStyle: string;
  cameraLanguage: string;
  consistencyRules: string[];
}

export interface NarrativeBible {
  timelineOrder: string[];
  relationships: string[];
  worldRules: string[];
  establishedFacts: string[];
  continuityConstraints: string[];
}

export interface AudioBible {
  narratorVoice: string;
  dialogueDelivery: VoiceEmotion;
  musicDirection: string;
  ambientBed: string;
  recurringMotifs: string[];
}

export interface StoryBible {
  locked: boolean;
  version: number;
  characters: CharacterBibleEntry[];
  world: WorldBible;
  visual: VisualBible;
  narrative: NarrativeBible;
  audio: AudioBible;
}

export type AssetCategory =
  | 'character_3d'
  | 'character_2d'
  | 'building'
  | 'environment'
  | 'prop'
  | 'vegetation'
  | 'weather'
  | 'lighting'
  | 'sculpt'
  | 'animal'
  | 'audio'
  | 'animation';

export interface TextureMaterialSpec {
  expectedMaterial: SemanticMaterialType;
  actualMaterial: SemanticMaterialType;
  uvMapped: boolean;
  uvStretchRatio: number; // 1.0 ideal; >1.45 triggers stretch defect
  texelDensity: number; // px/meter
  hasSeams: boolean;
  zFightingDetected: boolean;
  fallbackMaterialDetected: boolean;
  roughness: number;
  metalness: number;
  transparency: number; // 0 opaque .. 1 transparent
  hasNormalMap: boolean;
  hasRoughnessMap: boolean;
  crossSceneHash: string;
}

export interface ObjectPhysicalProperties {
  massKg: number;
  centerOfMassY: number;
  rigidity: 'rigid' | 'semi_rigid' | 'flexible' | 'fluid';
  friction: number;
  restitution: number;
  gravityAffected: boolean;
  groundedY: number;
  floatingAllowed: boolean;
  collisionClass: CollisionClassification;
  ghost: boolean;
}

export interface ProductionAsset {
  assetId: string;
  name: string;
  category: AssetCategory;
  description: string;
  sceneIds: string[];
  associatedEntity: string;
  requiredCharacteristics: string[];
  actualCharacteristics: string[];
  dimensions: { width: number; height: number; depth: number };
  scale: number;
  position: [number, number, number];
  presentInScene: boolean;
  semanticMatchScore: number; // 0..100
  textureSpec: TextureMaterialSpec;
  physicalProps: ObjectPhysicalProperties;
  version: number;
  status: 'approved' | 'missing' | 'rejected' | 'pending';
  rejectionReason?: string;
}

export interface PhysicsColliderEntity {
  id: string;
  name: string;
  dimension: '3d' | '2d';
  classification: CollisionClassification;
  position: [number, number, number];
  halfExtents: [number, number, number];
  groundedY: number;
  ghost: boolean;
  enabled: boolean;
  attachedToId?: string;
  massKg: number;
}

export interface CollisionViolation {
  entityA: string;
  entityB: string;
  classificationA: CollisionClassification;
  classificationB: CollisionClassification;
  overlapX: number;
  overlapY: number;
  overlapZ: number;
  penetrationDepth: number;
  dimensionPair: '3d-3d' | '2d-3d' | '2d-2d';
  isContinuous: boolean;
  frameStart: number;
  frameEnd: number;
  message: string;
}

export interface ObjectInteractionRecord {
  interactionId: string;
  characterId: string;
  characterName: string;
  objectId: string;
  objectName: string;
  interactionType: 'wield_hold' | 'open_prop' | 'ground_support' | 'companion_proximity';
  stateHistory: InteractionState[];
  currentState: InteractionState;
  handToObjectDistance: number;
  reachLimit: number;
  contactPointValid: boolean;
  attachmentParentId?: string;
  objectResponseVerified: boolean;
  releasePhysicsVerified: boolean;
  materialCompatible: boolean;
  failureReason?: string;
}

export interface EngineSeparationSummary {
  collisionEngine: {
    status: 'PASS' | 'FAIL';
    discreteChecks: number;
    sweptChecks: number;
    violations: number;
  };
  contactEngine: {
    status: 'PASS' | 'FAIL';
    contactsVerified: number;
    failedContacts: number;
  };
  attachmentEngine: {
    status: 'PASS' | 'FAIL';
    attachmentsVerified: number;
    failedAttachments: number;
  };
  interactionEngine: {
    status: 'PASS' | 'FAIL';
    interactionsVerified: number;
    failedInteractions: number;
  };
  visualQaEngine: {
    status: 'PASS' | 'FAIL' | 'WARNING';
    framesInspected: number;
    anomalies: number;
  };
}

export interface FaultInjectionFlags {
  forceMaterialFallback: boolean;
  forceFloatingProp: boolean;
  forceBrokenInteraction: boolean;
}

export interface FrameEvidenceSample {
  frame: number;
  capturedAt: string;
  width: number;
  height: number;
  meanLuminance: number; // 0..255
  darkPixelRatio: number; // 0..1
  whitePixelRatio: number; // 0..1
  colorVariance: number; // 0..100
  centerSubjectContrast: number; // 0..100
  isBlackFrame: boolean;
  isBlankWhite: boolean;
  hasVisibleSubject: boolean;
  captionVisible: boolean;
}

export interface RequirementTraceEntry {
  requirementId: string;
  sceneId: string;
  screenplayRequirement: string;
  storyBibleSpec: string;
  assetIds: string[];
  sceneImplementation: string;
  frameEvidenceSummary: string;
  verified: boolean;
  status: 'verified' | 'missing_asset' | 'unimplemented' | 'unverified_frame';
}

export interface ValidatorFinding {
  id: string;
  validatorId: string;
  validatorName: string;
  stageId: PipelineStageId;
  ruleId: string;
  severity: SeverityLevel;
  passed: boolean;
  message: string;
  affectedSceneId?: string;
  affectedAssetId?: string;
  autoFixable: boolean;
  recommendedFix: string;
  evidence: string;
}

export interface StageGateResult {
  stageId: PipelineStageId;
  gateName: GateName;
  label: string;
  state: GateState;
  score: number; // 0..100
  dependencies: PipelineStageId[];
  dirty: boolean;
  criticalCount: number;
  majorCount: number;
  minorCount: number;
  findings: ValidatorFinding[];
  evaluatedAt: string;
}

export interface QualityScoreCategory {
  id: string;
  label: string;
  weight: number;
  score: number; // 0..100
  weightedPoints: number;
  evidenceSummary: string;
}

export interface QualityScoreReport {
  totalScore: number; // 0..100
  threshold: number; // 90
  meetsThreshold: boolean;
  overriddenByCriticalFailure: boolean;
  categories: QualityScoreCategory[];
}

export interface AutoFixRecord {
  id: string;
  attempt: number;
  timestamp: string;
  priority: 1 | 2 | 3;
  ruleId: string;
  stageId: PipelineStageId;
  rootCause: string;
  actionTaken: string;
  affectedDependencies: PipelineStageId[];
  regressionPassed: boolean;
  resolved: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: 'user' | 'orchestrator' | 'validator' | 'auto_fix' | 'reviewer_agent';
  stageId?: PipelineStageId;
  action: string;
  outcome: 'info' | 'pass' | 'fail' | 'fixed' | 'hold';
  details: string;
}

export interface ProductionCheckpoint {
  checkpointId: string;
  version: number;
  label: string;
  createdAt: string;
  releaseStatus: ReleaseStatus;
  qualityScore: number;
  snapshotJson: string;
}

export interface ReleaseReport {
  productionId: string;
  version: number;
  generatedAt: string;
  releaseStatus: ReleaseStatus;
  realismMode: RealismMode;
  qualityScore: QualityScoreReport;
  gateSummary: Array<{
    stageId: PipelineStageId;
    gateName: GateName;
    state: GateState;
    score: number;
    criticalCount: number;
  }>;
  engineSummary: EngineSeparationSummary;
  blockingFailures: ValidatorFinding[];
  warnings: ValidatorFinding[];
  repairedIssues: AutoFixRecord[];
  regressionPassed: boolean;
  traceabilityCoveragePct: number;
  technicalSpecs: {
    aspectRatio: AspectRatio;
    resolution: string;
    fps: number;
    durationSec: number;
    seedHash: string;
    hasNeuralVoice: boolean;
    alignedWords: number;
  };
  authorizationNote: string;
}

export interface StoryEvent {
  eventId: string;
  sceneId: string;
  title: string;
  startFrame: number;
  endFrame: number;
  durationSec: number;
  characters: string[];
  requiredAssets: string[];
  cameraCue: CameraChoreography;
  weatherCue: WeatherType;
  emotion: VoiceEmotion;
  actionSummary: string;
  triggerType:
    | 'opening_hook'
    | 'character_action'
    | 'world_event'
    | 'twist_escalation'
    | 'climax'
    | 'resolution';
  status: 'generated' | 'pending_idea_approval';
}

export interface ProductionState {
  productionId: string;
  version: number;
  mode: ExecutionMode;
  realismMode: RealismMode;
  currentStage: PipelineStageId;
  maxAutoFixRetries: number;
  autoFixAttemptsUsed: number;
  waivedMinorRules: string[];
  faultFlags: FaultInjectionFlags;
  idea: IdeaBrief;
  screenplay: ScreenplayArtifact;
  storyBible: StoryBible;
  assets: ProductionAsset[];
  events: StoryEvent[];
  traceability: RequirementTraceEntry[];
  frameEvidence: FrameEvidenceSample[];
  colliders: PhysicsColliderEntity[];
  collisionViolations: CollisionViolation[];
  interactions: ObjectInteractionRecord[];
  engineSummary: EngineSeparationSummary;
  gates: Record<PipelineStageId, StageGateResult>;
  qualityScore: QualityScoreReport;
  releaseStatus: ReleaseStatus;
  releaseReport: ReleaseReport;
  autoFixHistory: AutoFixRecord[];
  auditLog: AuditLogEntry[];
  checkpoints: ProductionCheckpoint[];
  updatedAt: string;
}
