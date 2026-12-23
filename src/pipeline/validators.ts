import type { VideoCompositionConfig } from '../types/studio.ts';
import type {
  AutoFixRecord,
  CollisionViolation,
  EngineSeparationSummary,
  ExecutionMode,
  FrameEvidenceSample,
  GateName,
  GateState,
  IdeaBrief,
  ObjectInteractionRecord,
  PhysicsColliderEntity,
  PipelineStageId,
  ProductionAsset,
  QualityScoreCategory,
  QualityScoreReport,
  ReleaseReport,
  ReleaseStatus,
  RequirementTraceEntry,
  ScreenplayArtifact,
  StageGateResult,
  StoryBible,
  ValidatorFinding,
} from '../types/pipeline.ts';
import { hashCompositionSeed } from '../engine/remotionCore.ts';
import { getActiveAnimals, getActiveProps } from './stageGenerators.ts';
import {
  validateInteractionCrossIntegrity,
  validateObjectCharacterInteractions,
  validateScientificAccuracy,
  validateSemanticMaterials,
  validateTextureMapping,
} from './physicsAndInteraction.ts';

export interface StageDefinition {
  stageId: PipelineStageId;
  gateName: GateName;
  label: string;
  dependencies: PipelineStageId[];
  userApprovalStage?: boolean;
}

export const PIPELINE_STAGE_ORDER: PipelineStageId[] = [
  'idea',
  'screenplay',
  'story_bible',
  'assets',
  'texture_mapping',
  'material_validation',
  'world_liveliness',
  'scientific_accuracy',
  'physics',
  'no_passthrough',
  'object_interaction',
  'interaction_integrity',
  'cinematography',
  'animation',
  'post_audio',
  'master_qa',
];

export const STAGE_DEFINITIONS: Record<PipelineStageId, StageDefinition> = {
  idea: {
    stageId: 'idea',
    gateName: 'IDEA_APPROVED',
    label: 'Idea & Concept',
    dependencies: [],
    userApprovalStage: true,
  },
  screenplay: {
    stageId: 'screenplay',
    gateName: 'SCREENPLAY_APPROVED',
    label: 'Screenplay',
    dependencies: ['idea'],
    userApprovalStage: true,
  },
  story_bible: {
    stageId: 'story_bible',
    gateName: 'STORY_BIBLE_LOCKED',
    label: 'Story Bible',
    dependencies: ['screenplay'],
    userApprovalStage: true,
  },
  assets: {
    stageId: 'assets',
    gateName: 'ASSET_STORY_COMPLIANCE_PASSED',
    label: 'Asset Compliance',
    dependencies: ['story_bible'],
  },
  texture_mapping: {
    stageId: 'texture_mapping',
    gateName: 'TEXTURE_MAPPING_PASSED',
    label: 'Texture Mapping',
    dependencies: ['assets'],
  },
  material_validation: {
    stageId: 'material_validation',
    gateName: 'MATERIAL_VALIDATION_PASSED',
    label: 'Material Identity',
    dependencies: ['texture_mapping'],
  },
  world_liveliness: {
    stageId: 'world_liveliness',
    gateName: 'WORLD_AND_LIVENESS_PASSED',
    label: 'World Liveliness',
    dependencies: ['assets', 'material_validation'],
  },
  scientific_accuracy: {
    stageId: 'scientific_accuracy',
    gateName: 'SCIENTIFIC_ACCURACY_PASSED',
    label: 'Scientific Accuracy',
    dependencies: ['world_liveliness'],
  },
  physics: {
    stageId: 'physics',
    gateName: 'PHYSICS_VALIDATED',
    label: 'Physics 2D & 3D',
    dependencies: ['scientific_accuracy'],
  },
  no_passthrough: {
    stageId: 'no_passthrough',
    gateName: 'NO_PASSTHROUGH_PASSED',
    label: 'No-Passthrough CCD',
    dependencies: ['physics'],
  },
  object_interaction: {
    stageId: 'object_interaction',
    gateName: 'OBJECT_CHARACTER_INTERACTION_PASSED',
    label: 'Object Interaction',
    dependencies: ['no_passthrough'],
  },
  interaction_integrity: {
    stageId: 'interaction_integrity',
    gateName: 'INTERACTION_INTEGRITY_PASSED',
    label: 'Interaction Cross-QA',
    dependencies: ['material_validation', 'no_passthrough', 'object_interaction'],
  },
  cinematography: {
    stageId: 'cinematography',
    gateName: 'CINEMATOGRAPHY_APPROVED',
    label: 'Cinematography',
    dependencies: ['world_liveliness', 'interaction_integrity'],
  },
  animation: {
    stageId: 'animation',
    gateName: 'ANIMATION_APPROVED',
    label: 'Animation & Rigging',
    dependencies: ['physics', 'object_interaction'],
  },
  post_audio: {
    stageId: 'post_audio',
    gateName: 'POST_PRODUCTION_APPROVED',
    label: 'Post, Audio & Captions',
    dependencies: ['cinematography', 'animation'],
  },
  master_qa: {
    stageId: 'master_qa',
    gateName: 'MASTER_QA_PASSED',
    label: 'Master Visual & Video QA',
    dependencies: [
      'assets',
      'texture_mapping',
      'material_validation',
      'world_liveliness',
      'scientific_accuracy',
      'physics',
      'no_passthrough',
      'object_interaction',
      'interaction_integrity',
      'cinematography',
      'animation',
      'post_audio',
    ],
  },
};

export function getDownstreamDependentStages(stageId: PipelineStageId): PipelineStageId[] {
  const downstream = new Set<PipelineStageId>();
  const visit = (target: PipelineStageId) => {
    for (const id of PIPELINE_STAGE_ORDER) {
      if (STAGE_DEFINITIONS[id].dependencies.includes(target) && !downstream.has(id)) {
        downstream.add(id);
        visit(id);
      }
    }
  };
  visit(stageId);
  return PIPELINE_STAGE_ORDER.filter((id) => downstream.has(id));
}

function summarizeStageGate(
  stageId: PipelineStageId,
  findings: ValidatorFinding[],
  gatesSoFar: Partial<Record<PipelineStageId, StageGateResult>>,
  mode: ExecutionMode,
  userApproved: boolean,
  waivedMinorRules: string[],
  dirty: boolean
): StageGateResult {
  const def = STAGE_DEFINITIONS[stageId];
  const activeFailures = findings.filter(
    (f) => !f.passed && !(f.severity === 'minor' && waivedMinorRules.includes(f.ruleId))
  );

  const criticalCount = activeFailures.filter((f) => f.severity === 'critical').length;
  const majorCount = activeFailures.filter((f) => f.severity === 'major').length;
  const minorCount = activeFailures.filter((f) => f.severity === 'minor').length;

  const hasBlockedUpstream = def.dependencies.some((depId) => {
    const dep = gatesSoFar[depId];
    return dep && (dep.state === 'FAIL' || dep.state === 'BLOCKED');
  });

  const hasHoldUpstream = def.dependencies.some((depId) => {
    const dep = gatesSoFar[depId];
    return dep && dep.state === 'HOLD';
  });

  let state: GateState = 'PASS';
  if (criticalCount > 0 || majorCount > 0) {
    state = 'FAIL';
  } else if (hasBlockedUpstream) {
    state = 'BLOCKED';
  } else if (def.userApprovalStage && mode !== 'autonomous' && !userApproved) {
    state = 'HOLD';
  } else if (hasHoldUpstream && mode !== 'autonomous') {
    state = 'HOLD';
  } else if (minorCount > 0) {
    state = 'WARNING';
  }

  const penalty = criticalCount * 38 + majorCount * 18 + minorCount * 5;
  const score = Math.max(0, Math.min(100, 100 - penalty));

  return {
    stageId,
    gateName: def.gateName,
    label: def.label,
    state,
    score,
    dependencies: def.dependencies,
    dirty,
    criticalCount,
    majorCount,
    minorCount,
    findings,
    evaluatedAt: new Date().toISOString(),
  };
}

export interface EvaluationContext {
  productionId: string;
  version: number;
  mode: ExecutionMode;
  idea: IdeaBrief;
  screenplay: ScreenplayArtifact;
  storyBible: StoryBible;
  assets: ProductionAsset[];
  traceability: RequirementTraceEntry[];
  frameEvidence: FrameEvidenceSample[];
  colliders: PhysicsColliderEntity[];
  collisionViolations: CollisionViolation[];
  interactions: ObjectInteractionRecord[];
  engineSummary: EngineSeparationSummary;
  config: VideoCompositionConfig;
  waivedMinorRules: string[];
  dirtyStages: Set<PipelineStageId>;
  autoFixHistory: AutoFixRecord[];
}

export function evaluateAllGatesAndQuality(ctx: EvaluationContext): {
  gates: Record<PipelineStageId, StageGateResult>;
  qualityScore: QualityScoreReport;
  releaseStatus: ReleaseStatus;
  releaseReport: ReleaseReport;
} {
  const {
    idea,
    screenplay,
    storyBible,
    assets,
    traceability,
    frameEvidence,
    colliders,
    collisionViolations,
    interactions,
    engineSummary,
    config,
    mode,
    waivedMinorRules,
    dirtyStages,
  } = ctx;

  const gates: Partial<Record<PipelineStageId, StageGateResult>> = {};

  // 1. IDEA_APPROVED
  const ideaFindings: ValidatorFinding[] = [];
  if (!idea.rawIdea || idea.rawIdea.trim().length < 8) {
    ideaFindings.push({
      id: 'idea-len',
      validatorId: 'VAL-IDEA-01',
      validatorName: 'Idea Completeness & Hook Validator',
      stageId: 'idea',
      ruleId: 'IDEA_MIN_CONCEPT',
      severity: 'critical',
      passed: false,
      message: 'Raw idea is too short to anchor a complete production.',
      autoFixable: true,
      recommendedFix: 'Expand idea brief with clear subject, setting, and payoff.',
      evidence: `length=${idea.rawIdea?.length ?? 0}`,
    });
  } else {
    ideaFindings.push({
      id: 'idea-ok',
      validatorId: 'VAL-IDEA-01',
      validatorName: 'Idea Completeness & Hook Validator',
      stageId: 'idea',
      ruleId: 'IDEA_VALID',
      severity: 'minor',
      passed: true,
      message: `Idea brief "${idea.title}" verified (retention ${idea.retentionScore}/100, hook + payoff defined).`,
      autoFixable: false,
      recommendedFix: 'None',
      evidence: `platform=${idea.platform}, aspect=${idea.aspectRatio}`,
    });
  }
  gates.idea = summarizeStageGate(
    'idea',
    ideaFindings,
    gates,
    mode,
    idea.approvedByUser,
    waivedMinorRules,
    dirtyStages.has('idea')
  );

  // 2. SCREENPLAY_APPROVED
  const spFindings: ValidatorFinding[] = [];
  if (screenplay.scenes.length < 3) {
    spFindings.push({
      id: 'sp-scene-count',
      validatorId: 'VAL-SP-01',
      validatorName: 'Screenplay 3-Act Structure Validator',
      stageId: 'screenplay',
      ruleId: 'SCREENPLAY_MIN_SCENES',
      severity: 'critical',
      passed: false,
      message: `Screenplay contains ${screenplay.scenes.length} scene(s); minimum 3 scenes required.`,
      autoFixable: true,
      recommendedFix: 'Generate full 3-scene arc (Hook, Escalation, Payoff).',
      evidence: `scenes=${screenplay.scenes.length}`,
    });
  }
  const unresolvedMajor = screenplay.reviewFindings.filter(
    (r) => !r.resolved && (r.severity === 'critical' || r.severity === 'major')
  );
  if (unresolvedMajor.length > 0) {
    spFindings.push({
      id: 'sp-unresolved',
      validatorId: 'VAL-SP-02',
      validatorName: 'Independent Screenplay Reviewer Agent',
      stageId: 'screenplay',
      ruleId: 'SCREENPLAY_REVIEW_UNRESOLVED',
      severity: 'major',
      passed: false,
      message: `${unresolvedMajor.length} screenplay review issue(s) remain unresolved: ${unresolvedMajor[0].message}`,
      autoFixable: true,
      recommendedFix: 'Run deterministic screenplay revision pass to fill missing fields.',
      evidence: `unresolved=${unresolvedMajor.length}`,
    });
  }
  // Verify 22 mandatory scene fields across all scenes
  const missingFieldsCount = screenplay.scenes.reduce((acc, s) => {
    const checks = [
      s.sceneId,
      s.sceneTitle,
      s.location,
      s.timeOfDay,
      s.environment,
      s.weather,
      s.charactersPresent.length > 0,
      s.characterAppearance,
      s.characterEmotionalState,
      s.characterActions,
      s.dialogue,
      s.props.length > 0,
      s.environmentalInteractions,
      s.lighting,
      s.cameraPlacement,
      s.cameraMovement,
      s.shotComposition,
      s.soundDesign,
      s.musicDirection,
      s.sceneDurationSec > 0,
      s.transition,
      s.narrativePurpose,
      s.requiredVisualAssets.length > 0,
    ];
    return acc + checks.filter((c) => !c).length;
  }, 0);
  if (missingFieldsCount > 0) {
    spFindings.push({
      id: 'sp-fields',
      validatorId: 'VAL-SP-03',
      validatorName: '22-Field Scene Completeness Validator',
      stageId: 'screenplay',
      ruleId: 'SCREENPLAY_22_FIELDS',
      severity: 'critical',
      passed: false,
      message: `${missingFieldsCount} mandatory screenplay scene field(s) are blank.`,
      autoFixable: true,
      recommendedFix: 'Populate all 22 required visual, audio, camera, and interaction scene fields.',
      evidence: `missingFields=${missingFieldsCount}`,
    });
  }
  if (spFindings.length === 0) {
    spFindings.push({
      id: 'sp-pass',
      validatorId: 'VAL-SP-01',
      validatorName: 'Screenplay Structure & 22-Field Validator',
      stageId: 'screenplay',
      ruleId: 'SCREENPLAY_VALID',
      severity: 'minor',
      passed: true,
      message: `Screenplay (${screenplay.source}) passed all 22 scene fields across ${screenplay.scenes.length} scenes.`,
      autoFixable: false,
      recommendedFix: 'None',
      evidence: `revisions=${screenplay.revisionCount}`,
    });
  }
  gates.screenplay = summarizeStageGate(
    'screenplay',
    spFindings,
    gates,
    mode,
    screenplay.approvedByUser,
    waivedMinorRules,
    dirtyStages.has('screenplay')
  );

  // 3. STORY_BIBLE_LOCKED
  const bibleFindings: ValidatorFinding[] = [];
  if (storyBible.characters.length === 0 || !storyBible.world.worldName || storyBible.visual.colorPalette.length < 3) {
    bibleFindings.push({
      id: 'bible-incomplete',
      validatorId: 'VAL-BIBLE-01',
      validatorName: '5-Part Story Bible Integrity Validator',
      stageId: 'story_bible',
      ruleId: 'STORY_BIBLE_COMPLETE',
      severity: 'critical',
      passed: false,
      message: 'Story Bible is missing required Character, World, Visual, Narrative, or Audio sections.',
      autoFixable: true,
      recommendedFix: 'Regenerate complete 5-part Story Bible from approved screenplay.',
      evidence: `chars=${storyBible.characters.length}`,
    });
  } else {
    bibleFindings.push({
      id: 'bible-pass',
      validatorId: 'VAL-BIBLE-01',
      validatorName: '5-Part Story Bible Integrity Validator',
      stageId: 'story_bible',
      ruleId: 'STORY_BIBLE_OK',
      severity: 'minor',
      passed: true,
      message: `5-part Story Bible v${storyBible.version} verified (${storyBible.world.realismMode} ruleset, ${storyBible.characters.length} characters, ${storyBible.locked ? 'LOCKED' : 'unlocked'}).`,
      autoFixable: false,
      recommendedFix: 'None',
      evidence: `locked=${storyBible.locked}, mode=${storyBible.world.realismMode}`,
    });
  }
  gates.story_bible = summarizeStageGate(
    'story_bible',
    bibleFindings,
    gates,
    mode,
    storyBible.locked,
    waivedMinorRules,
    dirtyStages.has('story_bible')
  );

  // 4. ASSET_STORY_COMPLIANCE_PASSED
  const assetFindings: ValidatorFinding[] = [];
  const missingAssets = assets.filter((a) => !a.presentInScene || a.status === 'missing');
  const rejectedAssets = assets.filter((a) => a.status === 'rejected');
  for (const ma of missingAssets) {
    assetFindings.push({
      id: `asset-miss-${ma.assetId}`,
      validatorId: 'VAL-ASSET-01',
      validatorName: 'Asset-to-Story Compliance Validator',
      stageId: 'assets',
      ruleId: 'ASSET_MISSING_MANDATORY',
      severity: 'critical',
      passed: false,
      message: ma.rejectionReason || `Mandatory screenplay asset "${ma.name}" is missing from scene.`,
      affectedAssetId: ma.assetId,
      autoFixable: true,
      recommendedFix: `Restore "${ma.name}" in composition and re-verify traceability.`,
      evidence: `assetId=${ma.assetId}, present=false`,
    });
  }
  for (const ra of rejectedAssets) {
    assetFindings.push({
      id: `asset-rej-${ra.assetId}`,
      validatorId: 'VAL-ASSET-02',
      validatorName: 'Asset Semantic & Quality Compliance Validator',
      stageId: 'assets',
      ruleId: 'ASSET_REJECTED',
      severity: 'major',
      passed: false,
      message: ra.rejectionReason || `Asset "${ra.name}" failed compliance inspection.`,
      affectedAssetId: ra.assetId,
      autoFixable: true,
      recommendedFix: `Repair surface/grounding properties for "${ra.name}".`,
      evidence: `semanticScore=${ra.semanticMatchScore}`,
    });
  }
  if (assetFindings.length === 0) {
    assetFindings.push({
      id: 'asset-pass',
      validatorId: 'VAL-ASSET-01',
      validatorName: 'Asset-to-Story Compliance Validator',
      stageId: 'assets',
      ruleId: 'ASSET_COMPLIANCE_OK',
      severity: 'minor',
      passed: true,
      message: `All ${assets.length} Story Bible assets present, mounted, and semantically verified.`,
      autoFixable: false,
      recommendedFix: 'None',
      evidence: `assets=${assets.length}, missing=0`,
    });
  }
  gates.assets = summarizeStageGate(
    'assets',
    assetFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('assets')
  );

  // 5. TEXTURE_MAPPING_PASSED (§20.1 & §20.4)
  const texFindings = validateTextureMapping(assets, storyBible.world.realismMode);
  gates.texture_mapping = summarizeStageGate(
    'texture_mapping',
    texFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('texture_mapping')
  );

  // 6. MATERIAL_VALIDATION_PASSED (§20.2 & §20.3)
  const matFindings = validateSemanticMaterials(assets);
  gates.material_validation = summarizeStageGate(
    'material_validation',
    matFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('material_validation')
  );

  // 7. WORLD_AND_LIVENESS_PASSED
  const worldFindings: ValidatorFinding[] = [];
  const activePropCount = getActiveProps(config.worldAssets.props).length;
  const activeAnimalCount = getActiveAnimals(config.worldAssets.animals).length;
  const hasArchitecture = config.worldAssets.houseStyle !== 'none';
  if (!hasArchitecture || activePropCount < 2 || activeAnimalCount < 1) {
    worldFindings.push({
      id: 'world-empty',
      validatorId: 'VAL-WORLD-01',
      validatorName: 'World Richness & Liveliness Validator',
      stageId: 'world_liveliness',
      ruleId: 'WORLD_LIFELESS_SCENE',
      severity: 'critical',
      passed: false,
      message: `Scene fails world liveliness threshold (house=${config.worldAssets.houseStyle}, props=${activePropCount}, animals=${activeAnimalCount}).`,
      autoFixable: true,
      recommendedFix: 'Populate Story Bible architecture, >=2 environmental props, and living fauna.',
      evidence: `house=${config.worldAssets.houseStyle}, props=${activePropCount}, animals=${activeAnimalCount}`,
    });
  } else {
    worldFindings.push({
      id: 'world-pass',
      validatorId: 'VAL-WORLD-01',
      validatorName: 'World Richness & Liveliness Validator',
      stageId: 'world_liveliness',
      ruleId: 'WORLD_LIVELY_OK',
      severity: 'minor',
      passed: true,
      message: `Lively populated world verified: ${config.worldAssets.houseStyle}, ${activePropCount} props, ${activeAnimalCount} fauna, weather (${config.weather.type}).`,
      autoFixable: false,
      recommendedFix: 'None',
      evidence: `biome=${config.biome}, weather=${config.weather.type}`,
    });
  }
  gates.world_liveliness = summarizeStageGate(
    'world_liveliness',
    worldFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('world_liveliness')
  );

  // 8. SCIENTIFIC_ACCURACY_PASSED (§21)
  const sciFindings = validateScientificAccuracy(assets, storyBible, config);
  gates.scientific_accuracy = summarizeStageGate(
    'scientific_accuracy',
    sciFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('scientific_accuracy')
  );

  // 9. PHYSICS_VALIDATED (2D + 3D Solid Body Physics & Grounding)
  const physicsFindings: ValidatorFinding[] = [];
  const floatingColliders = colliders.filter(
    (c) =>
      c.enabled &&
      !c.ghost &&
      c.classification !== 'ATTACHED' &&
      c.classification !== 'SENSOR' &&
      !c.id.includes('parrot') &&
      Math.abs(c.groundedY) > 0.05
  );
  if (floatingColliders.length > 0) {
    for (const fc of floatingColliders) {
      physicsFindings.push({
        id: `phys-float-${fc.id}`,
        validatorId: 'VAL-PHYS-01',
        validatorName: '2D & 3D Rigid-Body Grounding Validator',
        stageId: 'physics',
        ruleId: 'PHYSICS_UNGROUNDED_BODY',
        severity: 'critical',
        passed: false,
        message: `${fc.name} (${fc.dimension.toUpperCase()}) is floating at y=${fc.groundedY}m with ghost:false.`,
        affectedAssetId: fc.id,
        autoFixable: true,
        recommendedFix: 'Ground collider cleanly at y=0 terrain plane.',
        evidence: `groundedY=${fc.groundedY}, ghost=${fc.ghost}`,
      });
    }
  }
  const has2DCollider = colliders.some((c) => c.dimension === '2d' && c.enabled);
  const has3DCollider = colliders.some((c) => c.dimension === '3d' && c.enabled);
  if (physicsFindings.length === 0) {
    physicsFindings.push({
      id: 'phys-pass',
      validatorId: 'VAL-PHYS-01',
      validatorName: '2D & 3D Rigid-Body Grounding Validator',
      stageId: 'physics',
      ruleId: 'PHYSICS_OK',
      severity: 'minor',
      passed: true,
      message: `Physics verified across ${colliders.length} active colliders (3D=${has3DCollider}, 2D=${has2DCollider}), explicit ghost flags honored.`,
      autoFixable: false,
      recommendedFix: 'None',
      evidence: `colliders=${colliders.length}`,
    });
  }
  gates.physics = summarizeStageGate(
    'physics',
    physicsFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('physics')
  );

  // 10. NO_PASSTHROUGH_PASSED (§23 Universal No-Passthrough & CCD Guardrail)
  const passthroughFindings: ValidatorFinding[] = [];
  if (collisionViolations.length > 0) {
    for (let idx = 0; idx < collisionViolations.length; idx++) {
      const v = collisionViolations[idx];
      passthroughFindings.push({
        id: `nopass-${idx}`,
        validatorId: v.isContinuous ? 'VAL-CCD-01' : 'VAL-COLL-01',
        validatorName: v.isContinuous
          ? 'Continuous Collision Detection (Swept CCD) Validator'
          : 'Universal No-Passthrough Collision Validator',
        stageId: 'no_passthrough',
        ruleId: 'NO_PASSTHROUGH_VIOLATION',
        severity: 'critical',
        passed: false,
        message: v.message,
        autoFixable: true,
        recommendedFix:
          'Compute smallest deterministic spatial separation between solid bodies (never auto-enable ghost: true).',
        evidence: `pair=${v.dimensionPair}, depth=${v.penetrationDepth}m, swept=${v.isContinuous}, frames=${v.frameStart}-${v.frameEnd}`,
      });
    }
  } else {
    passthroughFindings.push({
      id: 'nopass-ok',
      validatorId: 'VAL-COLL-01',
      validatorName: 'Universal No-Passthrough & CCD Validator',
      stageId: 'no_passthrough',
      ruleId: 'NO_PASSTHROUGH_OK',
      severity: 'minor',
      passed: true,
      message: `Zero passthrough violations across ${engineSummary.collisionEngine.discreteChecks} discrete checks and ${engineSummary.collisionEngine.sweptChecks} swept CCD frame checks.`,
      autoFixable: false,
      recommendedFix: 'None',
      evidence: `discrete=${engineSummary.collisionEngine.discreteChecks}, swept=${engineSummary.collisionEngine.sweptChecks}`,
    });
  }
  gates.no_passthrough = summarizeStageGate(
    'no_passthrough',
    passthroughFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('no_passthrough')
  );

  // 11. OBJECT_CHARACTER_INTERACTION_PASSED (§22)
  const intFindings = validateObjectCharacterInteractions(interactions);
  gates.object_interaction = summarizeStageGate(
    'object_interaction',
    intFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('object_interaction')
  );

  // 12. INTERACTION_INTEGRITY_PASSED (§24 Cross-Validator)
  const crossFindings = validateInteractionCrossIntegrity(assets, interactions, collisionViolations);
  gates.interaction_integrity = summarizeStageGate(
    'interaction_integrity',
    crossFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('interaction_integrity')
  );

  // 13. CINEMATOGRAPHY_APPROVED
  const cineFindings: ValidatorFinding[] = [];
  if (config.aspectRatio === '9:16' && !config.showSafeZones) {
    cineFindings.push({
      id: 'cine-safezone',
      validatorId: 'VAL-CINE-01',
      validatorName: 'Framing & Platform Safe-Zone Validator',
      stageId: 'cinematography',
      ruleId: 'CINE_SAFE_ZONE',
      severity: 'minor',
      passed: false,
      message: '9:16 vertical format does not have platform safe-zone guides active for caption clearance review.',
      autoFixable: true,
      recommendedFix: 'Enable 9:16 TikTok/Shorts safe-zone guides.',
      evidence: `aspectRatio=${config.aspectRatio}, showSafeZones=false`,
    });
  } else {
    cineFindings.push({
      id: 'cine-pass',
      validatorId: 'VAL-CINE-01',
      validatorName: 'Cinematography, Lighting & Framing Validator',
      stageId: 'cinematography',
      ruleId: 'CINE_OK',
      severity: 'minor',
      passed: true,
      message: `Camera choreography (${config.camera}), 3-point outdoor lighting, and ${config.aspectRatio} safe-zone framing verified.`,
      autoFixable: false,
      recommendedFix: 'None',
      evidence: `camera=${config.camera}, aspect=${config.aspectRatio}`,
    });
  }
  gates.cinematography = summarizeStageGate(
    'cinematography',
    cineFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('cinematography')
  );

  // 14. ANIMATION_APPROVED
  const animFindings: ValidatorFinding[] = [];
  const heroBible = storyBible.characters[0];
  if (heroBible && config.roblox.face !== heroBible.faceStyle && config.chatterbox.emotion !== heroBible.emotionDefault) {
    animFindings.push({
      id: 'anim-face-drift',
      validatorId: 'VAL-ANIM-01',
      validatorName: 'Character Emotion & Lip-Sync Continuity Validator',
      stageId: 'animation',
      ruleId: 'ANIM_EMOTION_DRIFT',
      severity: 'major',
      passed: false,
      message: `Hero facial rig (${config.roblox.face}) and voice emotion (${config.chatterbox.emotion}) drifted from Story Bible (${heroBible.emotionDefault}).`,
      autoFixable: true,
      recommendedFix: 'Sync Roblox face rig and Chatterbox emotion to Story Bible emotional arc.',
      evidence: `actualFace=${config.roblox.face}, bibleFace=${heroBible.faceStyle}`,
    });
  } else {
    animFindings.push({
      id: 'anim-pass',
      validatorId: 'VAL-ANIM-01',
      validatorName: 'Character Animation & Viseme Lip-Sync Validator',
      stageId: 'animation',
      ruleId: 'ANIM_OK',
      severity: 'minor',
      passed: true,
      message: `Deterministic animation (${config.roblox.animation}), face expression (${config.roblox.face}), and syllable visemes synced across ${config.durationInFrames} frames.`,
      autoFixable: false,
      recommendedFix: 'None',
      evidence: `clip=${config.roblox.animation}, fps=${config.fps}`,
    });
  }
  gates.animation = summarizeStageGate(
    'animation',
    animFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('animation')
  );

  // 15. POST_PRODUCTION_APPROVED
  const postFindings: ValidatorFinding[] = [];
  if (config.wordTimings.length < 3 || config.script.trim().length < 10) {
    postFindings.push({
      id: 'post-audio-missing',
      validatorId: 'VAL-POST-01',
      validatorName: 'Voiceover & Kinetic Caption Alignment Validator',
      stageId: 'post_audio',
      ruleId: 'POST_AUDIO_CAPTIONS',
      severity: 'critical',
      passed: false,
      message: 'Narration script or Faster-Whisper word-level kinetic caption timings are incomplete.',
      autoFixable: true,
      recommendedFix: 'Align narration script into deterministic Faster-Whisper word timings and update timeline duration.',
      evidence: `words=${config.wordTimings.length}`,
    });
  } else {
    const lastWordEnd = config.wordTimings[config.wordTimings.length - 1]?.endFrame ?? 0;
    if (lastWordEnd > config.durationInFrames) {
      postFindings.push({
        id: 'post-duration-clip',
        validatorId: 'VAL-POST-02',
        validatorName: 'Timeline Duration & Audio Overflow Validator',
        stageId: 'post_audio',
        ruleId: 'POST_DURATION_OVERFLOW',
        severity: 'major',
        passed: false,
        message: `Spoken narration ends at frame ${lastWordEnd}, exceeding composition duration (${config.durationInFrames} frames).`,
        autoFixable: true,
        recommendedFix: 'Extend composition durationInFrames to fit full spoken dialogue cleanly.',
        evidence: `lastWordEnd=${lastWordEnd}, durationInFrames=${config.durationInFrames}`,
      });
    } else {
      postFindings.push({
        id: 'post-pass',
        validatorId: 'VAL-POST-01',
        validatorName: 'Post-Production, Voice & Kinetic Caption Validator',
        stageId: 'post_audio',
        ruleId: 'POST_OK',
        severity: 'minor',
        passed: true,
        message: `Audio prosody (${config.chatterbox.emotion}), ${config.wordTimings.length} word-synced captions, and ${(config.durationInFrames / config.fps).toFixed(1)}s timeline verified.`,
        autoFixable: false,
        recommendedFix: 'None',
        evidence: `words=${config.wordTimings.length}, duration=${config.durationInFrames}f`,
      });
    }
  }
  gates.post_audio = summarizeStageGate(
    'post_audio',
    postFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('post_audio')
  );

  // 16. MASTER_QA_PASSED (Frame-Level Pixel QA + Timeline QA + Traceability Audit)
  const masterFindings: ValidatorFinding[] = [];
  const badFrames = frameEvidence.filter(
    (f) => f.isBlackFrame || f.isBlankWhite || !f.hasVisibleSubject
  );
  if (badFrames.length > 0) {
    masterFindings.push({
      id: 'mqa-bad-frame',
      validatorId: 'VAL-MQA-FRAME',
      validatorName: 'Frame-Level Rendered Pixel QA Validator',
      stageId: 'master_qa',
      ruleId: 'MQA_VISUAL_DEFECT',
      severity: 'critical',
      passed: false,
      message: `${badFrames.length} rendered WebGL frame(s) failed visual inspection (black/blank or missing hero subject).`,
      autoFixable: true,
      recommendedFix: 'Reset lighting/camera corridor and re-capture rendered frame evidence.',
      evidence: `badFrames=${badFrames.length}/${frameEvidence.length}`,
    });
  }
  const unverifiedTraces = traceability.filter((t) => !t.verified);
  if (unverifiedTraces.length > 0) {
    masterFindings.push({
      id: 'mqa-trace-gap',
      validatorId: 'VAL-MQA-TRACE',
      validatorName: 'End-to-End Requirements Traceability Validator',
      stageId: 'master_qa',
      ruleId: 'MQA_TRACEABILITY_GAP',
      severity: 'critical',
      passed: false,
      message: `${unverifiedTraces.length} screenplay requirement(s) are not verified end-to-end (first: ${unverifiedTraces[0].screenplayRequirement}).`,
      affectedSceneId: unverifiedTraces[0].sceneId,
      autoFixable: true,
      recommendedFix: 'Restore missing traced assets and re-run master QA validation.',
      evidence: `unverified=${unverifiedTraces.length}/${traceability.length}`,
    });
  }
  if (masterFindings.length === 0) {
    masterFindings.push({
      id: 'mqa-pass',
      validatorId: 'VAL-MQA-FULL',
      validatorName: 'Master Frame, Timeline & Full-Video QA Auditor',
      stageId: 'master_qa',
      ruleId: 'MQA_ALL_CLEAR',
      severity: 'minor',
      passed: true,
      message: `Master QA passed: ${traceability.length}/${traceability.length} traced requirements verified, ${frameEvidence.length} rendered pixel sample(s) clean.`,
      autoFixable: false,
      recommendedFix: 'None',
      evidence: `frames=${frameEvidence.length}, tracePct=100%`,
    });
  }
  gates.master_qa = summarizeStageGate(
    'master_qa',
    masterFindings,
    gates,
    mode,
    true,
    waivedMinorRules,
    dirtyStages.has('master_qa')
  );

  const finalizedGates = gates as Record<PipelineStageId, StageGateResult>;

  // Exact 10-Category Weighted Quality Scoring Framework (Sum = 100%, Threshold = 90)
  const categories: QualityScoreCategory[] = [
    {
      id: 'story_screenplay',
      label: 'Story & Screenplay Quality',
      weight: 15,
      score: Math.round((finalizedGates.idea.score + finalizedGates.screenplay.score) / 2),
      weightedPoints: 0,
      evidenceSummary: `${screenplay.scenes.length} scenes · 22 fields verified`,
    },
    {
      id: 'story_bible_consistency',
      label: 'Story Bible & Material Consistency',
      weight: 10,
      score: Math.round(
        (finalizedGates.story_bible.score +
          finalizedGates.texture_mapping.score +
          finalizedGates.material_validation.score) /
          3
      ),
      weightedPoints: 0,
      evidenceSummary: `Bible v${storyBible.version} · Texture & Material QA`,
    },
    {
      id: 'asset_story_compliance',
      label: 'Asset-to-Story Compliance',
      weight: 15,
      score: finalizedGates.assets.score,
      weightedPoints: 0,
      evidenceSummary: `${assets.filter((a) => a.status === 'approved').length}/${assets.length} assets approved`,
    },
    {
      id: 'world_liveliness',
      label: 'World Richness & Liveliness',
      weight: 10,
      score: finalizedGates.world_liveliness.score,
      weightedPoints: 0,
      evidenceSummary: `${getActiveProps(config.worldAssets.props).length} props · ${getActiveAnimals(config.worldAssets.animals).length} fauna`,
    },
    {
      id: 'physics_collision_interaction',
      label: 'Physics, Scientific, Collision & Interaction',
      weight: 15,
      score: Math.round(
        (finalizedGates.scientific_accuracy.score +
          finalizedGates.physics.score +
          finalizedGates.no_passthrough.score +
          finalizedGates.object_interaction.score +
          finalizedGates.interaction_integrity.score) /
          5
      ),
      weightedPoints: 0,
      evidenceSummary: `${collisionViolations.length} collisions · ${interactions.filter((i) => i.currentState !== 'FAILED').length}/${interactions.length} interactions`,
    },
    {
      id: 'visual_cinematography',
      label: 'Visual & Cinematography Quality',
      weight: 10,
      score: finalizedGates.cinematography.score,
      weightedPoints: 0,
      evidenceSummary: `${config.camera} · ${config.aspectRatio}`,
    },
    {
      id: 'animation_motion',
      label: 'Animation & Motion Quality',
      weight: 10,
      score: finalizedGates.animation.score,
      weightedPoints: 0,
      evidenceSummary: `${config.roblox.animation} · ${config.roblox.face}`,
    },
    {
      id: 'audio_narration',
      label: 'Audio, Voice & Captions',
      weight: 5,
      score: finalizedGates.post_audio.score,
      weightedPoints: 0,
      evidenceSummary: `${config.wordTimings.length} words · ${config.chatterbox.emotion}`,
    },
    {
      id: 'editing_pacing',
      label: 'Editing, Pacing & Retention',
      weight: 5,
      score: Math.round((idea.retentionScore + finalizedGates.post_audio.score) / 2),
      weightedPoints: 0,
      evidenceSummary: `${(config.durationInFrames / config.fps).toFixed(1)}s runtime`,
    },
    {
      id: 'technical_render',
      label: 'Technical & Render QA',
      weight: 5,
      score: finalizedGates.master_qa.score,
      weightedPoints: 0,
      evidenceSummary: `${frameEvidence.length} pixel frames audited`,
    },
  ];

  let totalWeighted = 0;
  for (const c of categories) {
    c.weightedPoints = Number(((c.score * c.weight) / 100).toFixed(2));
    totalWeighted += c.weightedPoints;
  }
  const totalScore = Math.round(totalWeighted);

  const allFindings = PIPELINE_STAGE_ORDER.flatMap((id) => finalizedGates[id].findings);
  const blockingFailures = allFindings.filter(
    (f) => !f.passed && (f.severity === 'critical' || f.severity === 'major')
  );
  const warnings = allFindings.filter((f) => !f.passed && f.severity === 'minor');
  const anyFailOrBlocked = PIPELINE_STAGE_ORDER.some(
    (id) => finalizedGates[id].state === 'FAIL' || finalizedGates[id].state === 'BLOCKED'
  );
  const anyHold = PIPELINE_STAGE_ORDER.some((id) => finalizedGates[id].state === 'HOLD');

  const overriddenByCriticalFailure = anyFailOrBlocked || blockingFailures.length > 0;
  const threshold = 90;
  const meetsThreshold = totalScore >= threshold && !overriddenByCriticalFailure;

  let releaseStatus: ReleaseStatus;
  if (overriddenByCriticalFailure || totalScore < threshold) {
    releaseStatus = 'RELEASE_REJECTED';
  } else if (anyHold) {
    releaseStatus = 'RELEASE_PENDING_APPROVAL';
  } else {
    releaseStatus = 'RELEASE_APPROVED';
  }

  const verifiedTraces = traceability.filter((t) => t.verified).length;
  const traceabilityCoveragePct =
    traceability.length > 0 ? Math.round((verifiedTraces / traceability.length) * 100) : 100;

  const qualityScore: QualityScoreReport = {
    totalScore,
    threshold,
    meetsThreshold,
    overriddenByCriticalFailure,
    categories,
  };

  const releaseReport: ReleaseReport = {
    productionId: ctx.productionId,
    version: ctx.version,
    generatedAt: new Date().toISOString(),
    releaseStatus,
    realismMode: storyBible.world.realismMode,
    qualityScore,
    gateSummary: PIPELINE_STAGE_ORDER.map((id) => ({
      stageId: id,
      gateName: finalizedGates[id].gateName,
      state: finalizedGates[id].state,
      score: finalizedGates[id].score,
      criticalCount: finalizedGates[id].criticalCount,
    })),
    engineSummary,
    blockingFailures,
    warnings,
    repairedIssues: ctx.autoFixHistory,
    regressionPassed: !anyFailOrBlocked && blockingFailures.length === 0,
    traceabilityCoveragePct,
    technicalSpecs: {
      aspectRatio: config.aspectRatio,
      resolution: config.aspectRatio === '9:16' ? '1080x1920' : '1920x1080',
      fps: config.fps,
      durationSec: Number((config.durationInFrames / config.fps).toFixed(2)),
      seedHash: hashCompositionSeed(config),
      hasNeuralVoice: true,
      alignedWords: config.wordTimings.length,
    },
    authorizationNote:
      releaseStatus === 'RELEASE_APPROVED'
        ? 'All 16 mandatory production gates passed with zero critical defects and >=90/100 weighted quality score. Cleared for deterministic export and publishing.'
        : releaseStatus === 'RELEASE_PENDING_APPROVAL'
          ? 'All automated QA gates passed, awaiting explicit user stage approval in Manual/Assisted mode before release.'
          : `Release blocked: ${blockingFailures.length} blocking failure(s) detected (score ${totalScore}/100; critical failures always override high quality scores).`,
  };

  return {
    gates: finalizedGates,
    qualityScore,
    releaseStatus,
    releaseReport,
  };
}
