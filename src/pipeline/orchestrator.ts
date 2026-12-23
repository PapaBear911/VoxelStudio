import type {
  AspectRatio,
  CustomEnvironmentSpec,
  VideoCompositionConfig,
} from '../types/studio.ts';
import type { StoryGeneratedScene } from '../engine/storySuggestions.ts';
import type {
  AuditLogEntry,
  ExecutionMode,
  FaultInjectionFlags,
  FrameEvidenceSample,
  IdeaBrief,
  PipelineStageId,
  ProductionCheckpoint,
  ProductionState,
  RealismMode,
} from '../types/pipeline.ts';
import {
  applyProductionToComposition,
  buildAssetRegistryAndTraceability,
  generateEventsFromStoryBible,
  generateIdeaBrief,
  generateScreenplayFromIdea,
  generateStoryBible,
  getActiveAnimals,
  getActiveProps,
  parseAndReviewManualScreenplay,
} from './stageGenerators.ts';
import {
  buildEngineSeparationSummary,
  buildPhysicsColliders,
  runCollisionAndCCDEngine,
  runContactAttachmentAndInteractionEngines,
} from './physicsAndInteraction.ts';
import {
  PIPELINE_STAGE_ORDER,
  evaluateAllGatesAndQuality,
  getDownstreamDependentStages,
} from './validators.ts';
import { computeDeterministicAutoFix } from './autoFixEngine.ts';

export type QaFaultType =
  | 'collision_2d_3d'
  | 'missing_assets'
  | 'fallback_material'
  | 'floating_prop'
  | 'broken_interaction';

function appendAudit(
  logs: AuditLogEntry[],
  actor: AuditLogEntry['actor'],
  action: string,
  outcome: AuditLogEntry['outcome'],
  details: string,
  stageId?: PipelineStageId
): AuditLogEntry[] {
  const entry: AuditLogEntry = {
    id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor,
    stageId,
    action,
    outcome,
    details,
  };
  return [entry, ...logs].slice(0, 80);
}

export function reEvaluateProduction(
  state: ProductionState,
  config: VideoCompositionConfig,
  dirtyList: PipelineStageId[] = []
): ProductionState {
  const dirtyStages = new Set<PipelineStageId>(dirtyList);
  const { assets, traceability } = buildAssetRegistryAndTraceability(
    state.screenplay,
    state.storyBible,
    config,
    state.frameEvidence,
    state.faultFlags
  );

  const colliders = buildPhysicsColliders(config, assets);
  const { violations, discreteChecks, sweptChecks } = runCollisionAndCCDEngine(colliders, config);
  const {
    interactions,
    contactsVerified,
    failedContacts,
    attachmentsVerified,
    failedAttachments,
  } = runContactAttachmentAndInteractionEngines(config, assets, state.faultFlags);

  const engineSummary = buildEngineSeparationSummary(
    discreteChecks,
    sweptChecks,
    violations,
    contactsVerified,
    failedContacts,
    attachmentsVerified,
    failedAttachments,
    interactions,
    state.frameEvidence
  );

  const { gates, qualityScore, releaseStatus, releaseReport } = evaluateAllGatesAndQuality({
    productionId: state.productionId,
    version: state.version,
    mode: state.mode,
    idea: state.idea,
    screenplay: state.screenplay,
    storyBible: state.storyBible,
    assets,
    traceability,
    frameEvidence: state.frameEvidence,
    colliders,
    collisionViolations: violations,
    interactions,
    engineSummary,
    config,
    waivedMinorRules: state.waivedMinorRules,
    dirtyStages,
    autoFixHistory: state.autoFixHistory,
  });

  const events = generateEventsFromStoryBible(
    state.screenplay,
    state.storyBible,
    config,
    state.idea.approvedByUser
  );

  // Determine first non-PASS stage for currentStage pointer
  const firstPending =
    PIPELINE_STAGE_ORDER.find((id) => gates[id].state !== 'PASS') ?? 'master_qa';

  return {
    ...state,
    currentStage: firstPending,
    assets,
    events,
    traceability,
    colliders,
    collisionViolations: violations,
    interactions,
    engineSummary,
    gates,
    qualityScore,
    releaseStatus,
    releaseReport,
    updatedAt: new Date().toISOString(),
  };
}

export function createInitialProductionState(
  config: VideoCompositionConfig,
  mode: ExecutionMode = 'autonomous',
  realismMode: RealismMode = 'stylized'
): ProductionState {
  const initialTargetSec =
    config.targetDurationSec ?? Math.max(12, Math.round(config.durationInFrames / Math.max(1, config.fps)));
  const idea = generateIdeaBrief(
    `${config.title}: ${config.script}`,
    'dual_shorts_wide',
    config.aspectRatio,
    1,
    initialTargetSec
  );
  idea.approvedByUser = mode === 'autonomous';

  const screenplay = generateScreenplayFromIdea(idea, 1);
  screenplay.approvedByUser = mode === 'autonomous';

  const storyBible = generateStoryBible(idea, screenplay, realismMode, 1);
  storyBible.locked = mode === 'autonomous';

  // Ensure initial Story Bible matches the active composition preset cleanly so first boot starts consistent
  storyBible.world.biome = config.biome;
  storyBible.world.architecture =
    config.worldAssets.houseStyle === 'none' ? 'oak_cottage' : config.worldAssets.houseStyle;
  storyBible.world.weatherSystem = config.weather.type;
  storyBible.world.scultaLandmark = config.sculta.style;
  const activeAnimals = getActiveAnimals(config.worldAssets.animals);
  const activeProps = getActiveProps(config.worldAssets.props);
  storyBible.world.requiredAnimals =
    activeAnimals.length > 0 ? activeAnimals : ['wolf', 'sheep'];
  storyBible.world.requiredProps =
    activeProps.length > 0 ? activeProps : ['chest', 'campfire', 'lantern'];
  // Sync screenplay requiredVisualAssets with active preset so initial traceability starts 100% clean
  for (const sc of screenplay.scenes) {
    sc.requiredVisualAssets = [
      screenplay.protagonist,
      config.worldAssets.companion2D?.name ?? 'Pixel Guide 2D',
      storyBible.world.architecture,
      storyBible.world.scultaLandmark,
      config.roblox.heldItem,
      ...storyBible.world.requiredAnimals,
      ...storyBible.world.requiredProps,
    ];
  }
  if (storyBible.characters[0]) {
    storyBible.characters[0].heldItem = config.roblox.heldItem;
    storyBible.characters[0].shirtColor = config.roblox.shirtColor;
    storyBible.characters[0].pantsColor = config.roblox.pantsColor;
    storyBible.characters[0].faceStyle = config.roblox.face;
    storyBible.characters[0].emotionDefault = config.chatterbox.emotion ?? 'excited';
    storyBible.characters[0].movementStyle = config.roblox.animation;
  }
  if (storyBible.characters[1] && config.worldAssets.companion2D) {
    storyBible.characters[1].name = config.worldAssets.companion2D.name;
    storyBible.characters[1].ghost = config.worldAssets.companion2D.ghost;
  }
  storyBible.audio.dialogueDelivery = config.chatterbox.emotion ?? 'excited';

  const faultFlags: FaultInjectionFlags = {
    forceMaterialFallback: false,
    forceFloatingProp: false,
    forceBrokenInteraction: false,
  };

  const baseState = {
    productionId: `PROD-${Date.now().toString(36).toUpperCase()}`,
    version: 1,
    mode,
    realismMode,
    currentStage: 'idea' as PipelineStageId,
    maxAutoFixRetries: 5,
    autoFixAttemptsUsed: 0,
    waivedMinorRules: [],
    faultFlags,
    idea,
    screenplay,
    storyBible,
    assets: [],
    events: [],
    traceability: [],
    frameEvidence: [],
    colliders: [],
    collisionViolations: [],
    interactions: [],
    engineSummary: {
      collisionEngine: { status: 'PASS' as const, discreteChecks: 0, sweptChecks: 0, violations: 0 },
      contactEngine: { status: 'PASS' as const, contactsVerified: 0, failedContacts: 0 },
      attachmentEngine: { status: 'PASS' as const, attachmentsVerified: 0, failedAttachments: 0 },
      interactionEngine: { status: 'PASS' as const, interactionsVerified: 0, failedInteractions: 0 },
      visualQaEngine: { status: 'WARNING' as const, framesInspected: 0, anomalies: 0 },
    },
    gates: {} as ProductionState['gates'],
    qualityScore: {
      totalScore: 0,
      threshold: 90,
      meetsThreshold: false,
      overriddenByCriticalFailure: false,
      categories: [],
    },
    releaseStatus: 'RELEASE_PENDING_APPROVAL' as const,
    releaseReport: {} as ProductionState['releaseReport'],
    autoFixHistory: [],
    auditLog: appendAudit(
      [],
      'orchestrator',
      'Initialized Unified 16-Gate Production Pipeline',
      'info',
      `Mode=${mode}, Realism=${realismMode}, 5-Engine QA & No-Passthrough Guardrails active.`
    ),
    checkpoints: [],
    updatedAt: new Date().toISOString(),
  };

  return reEvaluateProduction(baseState, config);
}

export function switchExecutionMode(
  state: ProductionState,
  mode: ExecutionMode,
  config: VideoCompositionConfig
): ProductionState {
  const next: ProductionState = {
    ...state,
    mode,
    auditLog: appendAudit(
      state.auditLog,
      'user',
      `Switched execution mode to ${mode.toUpperCase()}`,
      'info',
      'Preserved production artifacts, Story Bible, and history without rebuilding.'
    ),
  };
  return reEvaluateProduction(next, config);
}

export function switchRealismMode(
  state: ProductionState,
  realismMode: RealismMode,
  config: VideoCompositionConfig
): ProductionState {
  const nextBible = generateStoryBible(
    state.idea,
    state.screenplay,
    realismMode,
    state.storyBible.version + 1
  );
  // Keep locked state and synchronized world layout
  nextBible.locked = state.storyBible.locked;
  nextBible.world.biome = state.storyBible.world.biome;
  nextBible.world.architecture = state.storyBible.world.architecture;
  nextBible.world.weatherSystem = state.storyBible.world.weatherSystem;
  nextBible.world.scultaLandmark = state.storyBible.world.scultaLandmark;
  nextBible.world.requiredAnimals = [...state.storyBible.world.requiredAnimals];
  nextBible.world.requiredProps = [...state.storyBible.world.requiredProps];
  nextBible.characters = state.storyBible.characters;

  const next: ProductionState = {
    ...state,
    realismMode,
    storyBible: nextBible,
    auditLog: appendAudit(
      state.auditLog,
      'user',
      `Updated World Realism Mode to ${realismMode}`,
      'info',
      `World gravity=${nextBible.world.gravityMps2}m/s²; scientific & texture QA thresholds updated.`,
      'scientific_accuracy'
    ),
  };
  return reEvaluateProduction(next, config, ['scientific_accuracy', 'texture_mapping']);
}

export interface SubmitIdeaOptions {
  targetDurationSec?: number;
  customScenes?: StoryGeneratedScene[];
  customEnvironment?: CustomEnvironmentSpec | null;
}

export function submitIdea(
  state: ProductionState,
  rawIdea: string,
  platform: IdeaBrief['platform'],
  aspectRatio: AspectRatio,
  config: VideoCompositionConfig,
  options?: SubmitIdeaOptions
): { state: ProductionState; nextConfig: VideoCompositionConfig } {
  const targetSec =
    options?.targetDurationSec ??
    config.targetDurationSec ??
    state.idea.targetDurationSec ??
    12;
  const idea = generateIdeaBrief(
    rawIdea,
    platform,
    aspectRatio,
    state.idea.version + 1,
    targetSec
  );
  const autoApproved = state.mode === 'autonomous';
  idea.approvedByUser = autoApproved;

  const baseConfig: VideoCompositionConfig =
    options && 'customEnvironment' in options
      ? { ...config, customEnvironment: options.customEnvironment ?? null }
      : config;

  // In Manual / Assisted mode, stage the Idea for approval first.
  // Once the Idea is approved (or immediately in Autonomous mode), the Story Bible,
  // Screenplay, Assets, Characters, and Events are auto-generated and spawned in 3D.
  if (!autoApproved) {
    const dirty = getDownstreamDependentStages('idea');
    const updated: ProductionState = {
      ...state,
      version: state.version + 1,
      idea,
      auditLog: appendAudit(
        state.auditLog,
        'user',
        'Submitted Idea Brief (Awaiting Approval)',
        'hold',
        `"${idea.title}" (${aspectRatio}, ${idea.targetDurationSec}s) staged. Approve Idea to auto-generate Story Bible, Screenplay, Assets, Characters & Events.`,
        'idea'
      ),
    };
    return {
      state: reEvaluateProduction(updated, baseConfig, dirty),
      nextConfig: { ...baseConfig, targetDurationSec: idea.targetDurationSec },
    };
  }

  const screenplay = generateScreenplayFromIdea(
    idea,
    state.screenplay.version + 1,
    options?.customScenes
  );
  screenplay.approvedByUser = true;
  const storyBible = generateStoryBible(
    idea,
    screenplay,
    state.realismMode,
    state.storyBible.version + 1
  );
  storyBible.locked = true;

  const nextConfig = applyProductionToComposition(idea, screenplay, storyBible, baseConfig);
  const dirty = getDownstreamDependentStages('idea');

  const updated: ProductionState = {
    ...state,
    version: state.version + 1,
    idea,
    screenplay,
    storyBible,
    faultFlags: {
      forceMaterialFallback: false,
      forceFloatingProp: false,
      forceBrokenInteraction: false,
    },
    auditLog: appendAudit(
      state.auditLog,
      'user',
      `Approved Idea -> Auto-Generated Story Bible, Screenplay, Assets, Characters & Events`,
      'pass',
      `"${idea.title}" (${aspectRatio}, ${idea.targetDurationSec}s) -> ${screenplay.scenes.length} scenes, ${storyBible.characters.length} characters, and auto-spawned 3D/2D assets.`,
      'idea'
    ),
  };

  return {
    state: reEvaluateProduction(updated, nextConfig, dirty),
    nextConfig,
  };
}

/**
 * Explicit Idea Approval gate -> triggers Story Bible & Screenplay generation and
 * automatically creates & spawns all required Assets, Characters, and Story Events.
 */
export function approveIdeaAndGenerate(
  state: ProductionState,
  config: VideoCompositionConfig,
  options?: SubmitIdeaOptions
): { state: ProductionState; nextConfig: VideoCompositionConfig } {
  const approvedIdea: IdeaBrief = {
    ...state.idea,
    approvedByUser: true,
    targetDurationSec: options?.targetDurationSec ?? state.idea.targetDurationSec,
  };
  const screenplay = generateScreenplayFromIdea(
    approvedIdea,
    state.screenplay.version + 1,
    options?.customScenes
  );
  screenplay.approvedByUser = state.mode === 'autonomous';
  const storyBible = generateStoryBible(
    approvedIdea,
    screenplay,
    state.realismMode,
    state.storyBible.version + 1
  );
  storyBible.locked = state.mode === 'autonomous';

  const baseConfig: VideoCompositionConfig =
    options && 'customEnvironment' in options
      ? { ...config, customEnvironment: options.customEnvironment ?? null }
      : config;
  const nextConfig = applyProductionToComposition(approvedIdea, screenplay, storyBible, baseConfig);

  const updated: ProductionState = {
    ...state,
    version: state.version + 1,
    idea: approvedIdea,
    screenplay,
    storyBible,
    faultFlags: {
      forceMaterialFallback: false,
      forceFloatingProp: false,
      forceBrokenInteraction: false,
    },
    auditLog: appendAudit(
      state.auditLog,
      'orchestrator',
      'Idea Approved -> Auto-Generated Story Bible, Screenplay, Assets, Characters & Events',
      'pass',
      `Built Story Bible v${storyBible.version}, ${screenplay.scenes.length} screenplay scenes/events, ${storyBible.characters.length} characters, and spawned required 3D/2D assets.`,
      'assets'
    ),
  };

  return {
    state: reEvaluateProduction(updated, nextConfig),
    nextConfig,
  };
}

/**
 * Auto-generates and synchronizes all required 3D/2D assets, characters, and timeline
 * events directly from the canonical Story Bible & Screenplay into the active 3D scene.
 */
export function regenerateAssetsFromStoryBible(
  state: ProductionState,
  config: VideoCompositionConfig
): { state: ProductionState; nextConfig: VideoCompositionConfig } {
  const nextConfig = applyProductionToComposition(
    state.idea,
    state.screenplay,
    state.storyBible,
    config
  );
  const updated: ProductionState = {
    ...state,
    version: state.version + 1,
    faultFlags: {
      forceMaterialFallback: false,
      forceFloatingProp: false,
      forceBrokenInteraction: false,
    },
    auditLog: appendAudit(
      state.auditLog,
      'orchestrator',
      'Auto-Generated Assets, Characters & Events from Story Bible',
      'pass',
      `Synchronized ${state.storyBible.world.requiredProps.length} props, ${state.storyBible.world.requiredAnimals.length} fauna, ${state.storyBible.characters.length} characters, and ${state.screenplay.scenes.length} events from Story Bible v${state.storyBible.version}.`,
      'assets'
    ),
  };
  return {
    state: reEvaluateProduction(updated, nextConfig),
    nextConfig,
  };
}

export function submitManualScreenplay(
  state: ProductionState,
  manualText: string,
  config: VideoCompositionConfig
): { state: ProductionState; nextConfig: VideoCompositionConfig } {
  const screenplay = parseAndReviewManualScreenplay(
    manualText,
    state.idea,
    state.screenplay.version
  );
  screenplay.approvedByUser = state.mode === 'autonomous';
  const storyBible = generateStoryBible(
    state.idea,
    screenplay,
    state.realismMode,
    state.storyBible.version + 1
  );
  storyBible.locked = state.mode === 'autonomous';

  const nextConfig = applyProductionToComposition(state.idea, screenplay, storyBible, config);
  const dirty = getDownstreamDependentStages('screenplay');

  const updated: ProductionState = {
    ...state,
    version: state.version + 1,
    screenplay,
    storyBible,
    auditLog: appendAudit(
      state.auditLog,
      'reviewer_agent',
      'Reviewed & Revised Manual Screenplay',
      screenplay.reviewFindings.some((f) => !f.resolved) ? 'fail' : 'pass',
      `Parsed ${screenplay.scenes.length} scenes; ${screenplay.reviewFindings.length} reviewer note(s).`,
      'screenplay'
    ),
  };

  return {
    state: reEvaluateProduction(updated, nextConfig, dirty),
    nextConfig,
  };
}

export function approveStageGate(
  state: ProductionState,
  stageId: 'idea' | 'screenplay' | 'story_bible',
  config: VideoCompositionConfig
): ProductionState {
  const next: ProductionState = {
    ...state,
    idea: stageId === 'idea' ? { ...state.idea, approvedByUser: true } : state.idea,
    screenplay:
      stageId === 'screenplay'
        ? { ...state.screenplay, approvedByUser: true }
        : state.screenplay,
    storyBible:
      stageId === 'story_bible' ? { ...state.storyBible, locked: true } : state.storyBible,
    auditLog: appendAudit(
      state.auditLog,
      'user',
      `Approved ${stageId.replace('_', ' ').toUpperCase()} gate`,
      'pass',
      `Explicit user sign-off recorded in ${state.mode} mode.`,
      stageId
    ),
  };
  return reEvaluateProduction(next, config);
}

export function toggleStoryBibleLock(
  state: ProductionState,
  locked: boolean,
  config: VideoCompositionConfig
): ProductionState {
  const next: ProductionState = {
    ...state,
    storyBible: { ...state.storyBible, locked },
    auditLog: appendAudit(
      state.auditLog,
      'user',
      locked ? 'Locked Story Bible invariants' : 'Unlocked Story Bible for revision',
      locked ? 'pass' : 'hold',
      locked
        ? 'Auto-fix and downstream generators cannot silently mutate locked Story Bible specs.'
        : 'Downstream stages marked pending until Story Bible is re-locked.',
      'story_bible'
    ),
  };
  return reEvaluateProduction(next, config, locked ? [] : getDownstreamDependentStages('story_bible'));
}

export function injectFaultForQA(
  state: ProductionState,
  faultType: QaFaultType,
  config: VideoCompositionConfig
): { state: ProductionState; nextConfig: VideoCompositionConfig } {
  const nextConfig: VideoCompositionConfig = {
    ...config,
    sculta: { ...config.sculta },
    worldAssets: {
      ...config.worldAssets,
      animals: { ...config.worldAssets.animals },
      props: { ...config.worldAssets.props },
      companion2D: config.worldAssets.companion2D
        ? {
            ...config.worldAssets.companion2D,
            position: [...config.worldAssets.companion2D.position] as [number, number, number],
          }
        : {
            enabled: true,
            name: 'Pixel Guide 2D',
            position: [-1.65, 0, 0.45],
            ghost: false,
            accentColor: '#10B981',
          },
    },
  };

  const nextFaultFlags: FaultInjectionFlags = { ...state.faultFlags };
  let faultDesc = '';
  let targetStage: PipelineStageId = 'master_qa';

  switch (faultType) {
    case 'collision_2d_3d':
      if (nextConfig.worldAssets.companion2D) {
        nextConfig.worldAssets.companion2D.enabled = true;
        nextConfig.worldAssets.companion2D.ghost = false;
        nextConfig.worldAssets.companion2D.position = [0.1, 0, 0.05]; // Directly overlapping 3D Hero at (0,0,0)!
      }
      faultDesc =
        'Injected 2D-3D solid-body collision: moved Pixel Guide 2D (ghost:false) to [0.1, 0, 0.05] penetrating Roblox Hero.';
      targetStage = 'no_passthrough';
      break;
    case 'missing_assets':
      nextConfig.worldAssets.houseStyle = 'none';
      nextConfig.worldAssets.animals = {
        wolf: false,
        sheep: false,
        chicken: false,
        parrot: false,
      };
      nextConfig.sculta.enabled = false;
      faultDesc =
        'Injected missing mandatory Story Bible assets: removed house architecture, fauna, and Sculta landmark.';
      targetStage = 'assets';
      break;
    case 'fallback_material':
      nextFaultFlags.forceMaterialFallback = true;
      faultDesc =
        'Injected §20 texture/material defect: fallback pink shader, UV stretch 2.15x, and Z-fighting on architectural windows & facade.';
      targetStage = 'texture_mapping';
      break;
    case 'floating_prop':
      nextFaultFlags.forceFloatingProp = true;
      faultDesc =
        'Injected §21 scientific gravity defect: Treasure Chest (42kg) floating unexplained at y=1.45m.';
      targetStage = 'scientific_accuracy';
      break;
    case 'broken_interaction':
      nextFaultFlags.forceBrokenInteraction = true;
      faultDesc =
        'Injected §22 object-character interaction defect: detached held equipment from right-hand socket (1.85m > 0.25m reach limit).';
      targetStage = 'object_interaction';
      break;
  }

  const nextState: ProductionState = {
    ...state,
    faultFlags: nextFaultFlags,
    auditLog: appendAudit(
      state.auditLog,
      'user',
      `Injected QA Fault (${faultType})`,
      'fail',
      faultDesc,
      targetStage
    ),
  };

  return {
    state: reEvaluateProduction(nextState, nextConfig, getDownstreamDependentStages(targetStage)),
    nextConfig,
  };
}

export function runAutoFixCycle(
  state: ProductionState,
  config: VideoCompositionConfig
): { state: ProductionState; nextConfig: VideoCompositionConfig } {
  if (state.autoFixAttemptsUsed >= state.maxAutoFixRetries) {
    const maxed: ProductionState = {
      ...state,
      auditLog: appendAudit(
        state.auditLog,
        'auto_fix',
        'Auto-Fix retry ceiling reached',
        'fail',
        `Used ${state.autoFixAttemptsUsed}/${state.maxAutoFixRetries} repair cycles. Manual intervention or checkpoint rollback required.`
      ),
    };
    return { state: maxed, nextConfig: config };
  }

  const patch = computeDeterministicAutoFix(state, config);
  if (patch.appliedRecords.length === 0) {
    return { state, nextConfig: config };
  }

  const intermediateState: ProductionState = {
    ...state,
    version: state.version + 1,
    autoFixAttemptsUsed: state.autoFixAttemptsUsed + 1,
    faultFlags: patch.nextFaultFlags,
    storyBible: {
      ...state.storyBible,
      world: {
        ...state.storyBible.world,
        gravityMps2: patch.nextStoryBibleGravity,
      },
    },
  };

  // Mandatory Full Regression Re-Validation across all 16 gates!
  const regressed = reEvaluateProduction(intermediateState, patch.nextConfig, patch.touchedStages);
  const regressionClean = regressed.releaseReport.regressionPassed;

  const finalizedRecords = patch.appliedRecords.map((rec) => {
    const gateAfter = regressed.gates[rec.stageId];
    return {
      ...rec,
      regressionPassed: regressionClean,
      resolved: gateAfter.state === 'PASS' || gateAfter.state === 'WARNING' || gateAfter.state === 'HOLD',
    };
  });

  const finalState: ProductionState = {
    ...regressed,
    autoFixHistory: [...finalizedRecords, ...state.autoFixHistory].slice(0, 40),
    releaseReport: {
      ...regressed.releaseReport,
      repairedIssues: [...finalizedRecords, ...state.autoFixHistory].slice(0, 40),
    },
    auditLog: appendAudit(
      state.auditLog,
      'auto_fix',
      `Auto-Fix Cycle #${intermediateState.autoFixAttemptsUsed} (${finalizedRecords.length} repair${finalizedRecords.length === 1 ? '' : 's'})`,
      regressionClean ? 'fixed' : 'fail',
      `${finalizedRecords.map((r) => r.ruleId).join(', ')} -> Regression ${regressionClean ? 'PASSED' : 'STILL FAILING'} (${regressed.releaseStatus}).`
    ),
  };

  return { state: finalState, nextConfig: patch.nextConfig };
}

export function runAutonomousPipeline(
  state: ProductionState,
  config: VideoCompositionConfig,
  rawIdeaOverride?: string,
  options?: SubmitIdeaOptions
): { state: ProductionState; nextConfig: VideoCompositionConfig } {
  let workingConfig = config;
  let workingState: ProductionState = {
    ...state,
    mode: 'autonomous',
    autoFixAttemptsUsed: 0,
  };

  if (rawIdeaOverride && rawIdeaOverride.trim().length >= 8) {
    const submitted = submitIdea(
      workingState,
      rawIdeaOverride,
      workingState.idea.platform,
      workingConfig.aspectRatio,
      workingConfig,
      options
    );
    workingState = submitted.state;
    workingConfig = submitted.nextConfig;
  } else {
    // Approve and lock stages autonomously and sync 3D composition
    workingState = {
      ...workingState,
      idea: { ...workingState.idea, approvedByUser: true },
      screenplay: { ...workingState.screenplay, approvedByUser: true },
      storyBible: { ...workingState.storyBible, locked: true },
    };
    workingConfig = applyProductionToComposition(
      workingState.idea,
      workingState.screenplay,
      workingState.storyBible,
      workingConfig
    );
    workingState = reEvaluateProduction(workingState, workingConfig);
  }

  // Self-healing loop until RELEASE_APPROVED or retry limit
  let guard = 0;
  while (workingState.releaseStatus === 'RELEASE_REJECTED' && guard < 3) {
    const fixed = runAutoFixCycle(workingState, workingConfig);
    workingState = fixed.state;
    workingConfig = fixed.nextConfig;
    guard++;
  }

  workingState = {
    ...workingState,
    auditLog: appendAudit(
      workingState.auditLog,
      'orchestrator',
      'Completed Autonomous End-to-End Production Run',
      workingState.releaseStatus === 'RELEASE_APPROVED' ? 'pass' : 'fail',
      `Final Status: ${workingState.releaseStatus} · Weighted Score ${workingState.qualityScore.totalScore}/100 · Traceability ${workingState.releaseReport.traceabilityCoveragePct}%.`
    ),
  };

  return { state: workingState, nextConfig: workingConfig };
}

export function createCheckpoint(
  state: ProductionState,
  config: VideoCompositionConfig,
  label?: string
): ProductionState {
  const checkpointId = `CHK-${Date.now().toString(36).toUpperCase()}`;
  const snapshotPayload = {
    version: state.version,
    mode: state.mode,
    realismMode: state.realismMode,
    faultFlags: state.faultFlags,
    idea: state.idea,
    screenplay: state.screenplay,
    storyBible: state.storyBible,
    config,
  };

  const checkpoint: ProductionCheckpoint = {
    checkpointId,
    version: state.version,
    label: label?.trim() || `v${state.version} (${state.releaseStatus})`,
    createdAt: new Date().toISOString(),
    releaseStatus: state.releaseStatus,
    qualityScore: state.qualityScore.totalScore,
    snapshotJson: JSON.stringify(snapshotPayload),
  };

  return {
    ...state,
    checkpoints: [checkpoint, ...state.checkpoints].slice(0, 12),
    auditLog: appendAudit(
      state.auditLog,
      'orchestrator',
      `Saved Checkpoint ${checkpointId}`,
      'info',
      `${checkpoint.label} · Score ${checkpoint.qualityScore}/100.`
    ),
  };
}

export function rollbackToCheckpoint(
  state: ProductionState,
  checkpointId: string,
  fallbackConfig: VideoCompositionConfig
): { state: ProductionState; nextConfig: VideoCompositionConfig } {
  const found = state.checkpoints.find((c) => c.checkpointId === checkpointId);
  if (!found) {
    return { state, nextConfig: fallbackConfig };
  }

  try {
    const parsed = JSON.parse(found.snapshotJson) as {
      version: number;
      mode: ExecutionMode;
      realismMode: RealismMode;
      faultFlags: FaultInjectionFlags;
      idea: IdeaBrief;
      screenplay: ProductionState['screenplay'];
      storyBible: ProductionState['storyBible'];
      config: VideoCompositionConfig;
    };

    const restored: ProductionState = {
      ...state,
      version: state.version + 1,
      mode: parsed.mode,
      realismMode: parsed.realismMode,
      faultFlags: parsed.faultFlags,
      idea: parsed.idea,
      screenplay: parsed.screenplay,
      storyBible: parsed.storyBible,
      auditLog: appendAudit(
        state.auditLog,
        'user',
        `Rolled back to Checkpoint ${checkpointId}`,
        'info',
        `Restored "${found.label}" and triggered full 16-gate re-evaluation.`
      ),
    };

    return {
      state: reEvaluateProduction(restored, parsed.config),
      nextConfig: parsed.config,
    };
  } catch {
    return { state, nextConfig: fallbackConfig };
  }
}

export function recordFrameEvidence(
  state: ProductionState,
  sample: FrameEvidenceSample,
  config: VideoCompositionConfig
): ProductionState {
  const next: ProductionState = {
    ...state,
    frameEvidence: [sample, ...state.frameEvidence].slice(0, 10),
    auditLog: appendAudit(
      state.auditLog,
      'validator',
      `Captured Frame #${sample.frame} Pixel QA Evidence`,
      sample.isBlackFrame || sample.isBlankWhite || !sample.hasVisibleSubject ? 'fail' : 'pass',
      `Luma ${Math.round(sample.meanLuminance)} · Contrast ${Math.round(sample.centerSubjectContrast)}% · Variance ${Math.round(sample.colorVariance)}%.`,
      'master_qa'
    ),
  };
  return reEvaluateProduction(next, config, ['master_qa']);
}
