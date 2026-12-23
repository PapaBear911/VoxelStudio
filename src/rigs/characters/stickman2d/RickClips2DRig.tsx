import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type {
  RickClipsKitConfig,
  RobloxCharacterConfig,
  Stickman2DKitStyle,
  VoiceEmotion,
  WordTiming,
} from '../../../types/studio';
import { computeRickClipsPose, mapRobloxActionToRickClip } from '../../../engine/rickClipsKit';
import { healRickClipsPose, STICKMAN_2D_METRICS } from '../../../engine/rigAutoEngine';
import {
  computeKitEffectiveFrame,
  computePaperBoilOffset,
  getAnimationKitSpec,
} from '../../../engine/animationKits';
import { ContactShadow } from '../../shared/ContactShadow';
import { drawRickClipsCharacterCanvas } from './stickmanCharacterCanvas';

interface RickClips2DRigProps {
  kitStyle?: Stickman2DKitStyle;
  rickClips: RickClipsKitConfig;
  roblox: RobloxCharacterConfig;
  wordTimings: WordTiming[];
  emotion: VoiceEmotion;
  exaggeration: number;
  frame: number;
  fps: number;
  seed?: number;
  position?: [number, number, number];
}

/**
 * Deterministic 2D Stickman Cutout Character Rig rendered as grounded billboards in 3D space.
 * Supports all 3 compiled 2D stickman kits (`rick_clips_2d_v3`, `paper_stickman`, `modern_stickman`)
 * with single-stage frame stepping (zero double-quantization) and unified soft radial ContactShadow.
 */
export const RickClips2DRig: React.FC<RickClips2DRigProps> = ({
  kitStyle = 'rick_clips_2d_v3',
  rickClips,
  roblox,
  wordTimings,
  emotion,
  exaggeration,
  frame,
  fps,
  seed = 1337,
  position = [0, 0, 0],
}) => {
  const kitSpec = getAnimationKitSpec(kitStyle);
  const kitFrame = computeKitEffectiveFrame(frame, kitStyle);
  const heroBoil = computePaperBoilOffset(frame, seed, kitStyle);
  const sidekickBoil = computePaperBoilOffset(frame, seed + 17, kitStyle);

  const activeClip =
    rickClips.clip || mapRobloxActionToRickClip(roblox.animation, emotion);

  // Pass stepCadenceFrames = 1 because kitFrame is already stepped to the active kit's exact cadence
  const heroPose = healRickClipsPose(
    computeRickClipsPose(
      activeClip,
      kitFrame,
      fps,
      wordTimings,
      emotion,
      exaggeration,
      roblox.heldItem,
      1
    )
  ).pose;

  const sidekickClip =
    activeClip === 'shock_freeze'
      ? 'shock_freeze'
      : activeClip === 'run_panic'
        ? 'run_panic'
        : 'explain_point';

  const sidekickPose = healRickClipsPose(
    computeRickClipsPose(
      sidekickClip,
      Math.max(0, kitFrame - 4),
      fps,
      wordTimings,
      emotion,
      exaggeration * 0.75,
      'none',
      1
    )
  ).pose;

  const { heroCanvas, heroTexture, sidekickCanvas, sidekickTexture } = useMemo(() => {
    const hCanvas = document.createElement('canvas');
    hCanvas.width = 768;
    hCanvas.height = 1024;
    const hTex = new THREE.CanvasTexture(hCanvas);
    hTex.colorSpace = THREE.SRGBColorSpace;
    hTex.anisotropy = 8;

    const sCanvas = document.createElement('canvas');
    sCanvas.width = 768;
    sCanvas.height = 1024;
    const sTex = new THREE.CanvasTexture(sCanvas);
    sTex.colorSpace = THREE.SRGBColorSpace;
    sTex.anisotropy = 8;

    return {
      heroCanvas: hCanvas,
      heroTexture: hTex,
      sidekickCanvas: sCanvas,
      sidekickTexture: sTex,
    };
  }, []);

  useEffect(() => {
    return () => {
      heroTexture.dispose();
      sidekickTexture.dispose();
    };
  }, [heroTexture, sidekickTexture]);

  // Redraw hero 2D cutout canvas deterministically for the current kitFrame
  useEffect(() => {
    const ctx = heroCanvas.getContext('2d');
    if (!ctx) return;
    drawRickClipsCharacterCanvas(ctx, heroCanvas.width, heroCanvas.height, {
      kitStyle,
      pose: heroPose,
      strokeWidth: rickClips.strokeWidth || kitSpec.defaultStrokeWidth,
      paperBorder: rickClips.paperBorder,
      comicFxEnabled: rickClips.comicFxEnabled,
      accentColor: rickClips.accentColor,
      shirtColor: roblox.shirtColor,
      pantsColor: roblox.pantsColor,
      skinColor: roblox.skinColor,
      heldItem: roblox.heldItem,
      accessory: roblox.accessory,
      emotion,
      isSidekick: false,
      paperBoil: heroBoil,
    });
    heroTexture.needsUpdate = true;
  }, [
    emotion,
    heroBoil.dx,
    heroBoil.dy,
    heroBoil.rotRad,
    heroCanvas,
    heroPose,
    heroTexture,
    kitSpec.defaultStrokeWidth,
    kitStyle,
    rickClips.accentColor,
    rickClips.comicFxEnabled,
    rickClips.paperBorder,
    rickClips.strokeWidth,
    roblox.accessory,
    roblox.heldItem,
    roblox.pantsColor,
    roblox.shirtColor,
    roblox.skinColor,
  ]);

  // Redraw sidekick 2D cutout canvas when enabled
  useEffect(() => {
    if (!rickClips.secondaryCharacterEnabled) return;
    const ctx = sidekickCanvas.getContext('2d');
    if (!ctx) return;
    drawRickClipsCharacterCanvas(ctx, sidekickCanvas.width, sidekickCanvas.height, {
      kitStyle,
      pose: sidekickPose,
      strokeWidth: Math.max(8, (rickClips.strokeWidth || kitSpec.defaultStrokeWidth) - 1),
      paperBorder: rickClips.paperBorder,
      comicFxEnabled: false,
      accentColor: '#38BDF8',
      shirtColor: '#0284C7',
      pantsColor: '#1E293B',
      skinColor: '#FDE68A',
      heldItem: 'none',
      accessory: 'none',
      emotion,
      isSidekick: true,
      paperBoil: sidekickBoil,
    });
    sidekickTexture.needsUpdate = true;
  }, [
    emotion,
    kitSpec.defaultStrokeWidth,
    kitStyle,
    rickClips.paperBorder,
    rickClips.secondaryCharacterEnabled,
    rickClips.strokeWidth,
    sidekickBoil.dx,
    sidekickBoil.dy,
    sidekickBoil.rotRad,
    sidekickCanvas,
    sidekickPose,
    sidekickTexture,
  ]);

  const heroShadowOpacity = Math.max(0.22, 0.56 - heroPose.offsetY * 0.008);

  return (
    <group position={position}>
      {/* Hero Stickman Cutout Billboard + Grounded Contact Shadow */}
      <ContactShadow radius={1.06} opacity={heroShadowOpacity} yOffset={STICKMAN_2D_METRICS.contactShadowY} />
      <mesh position={[0, STICKMAN_2D_METRICS.heroCenterY, 0]} castShadow renderOrder={2}>
        <planeGeometry args={[2.35, STICKMAN_2D_METRICS.heroPlaneHeightM]} />
        <meshStandardMaterial
          map={heroTexture}
          color="#FFFFFF"
          transparent
          alphaTest={0.28}
          roughness={kitStyle === 'paper_stickman' ? 0.88 : 0.62}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Secondary Stickman Sidekick Cutout */}
      {rickClips.secondaryCharacterEnabled && (
        <group position={[-1.95, 0, -0.45]} rotation={[0, 0.22, 0]}>
          <ContactShadow radius={0.82} opacity={0.44} yOffset={STICKMAN_2D_METRICS.contactShadowY} />
          <mesh position={[0, STICKMAN_2D_METRICS.sidekickCenterY, 0]} castShadow renderOrder={1}>
            <planeGeometry args={[1.95, STICKMAN_2D_METRICS.sidekickPlaneHeightM]} />
            <meshStandardMaterial
              map={sidekickTexture}
              color="#FFFFFF"
              transparent
              alphaTest={0.28}
              roughness={kitStyle === 'paper_stickman' ? 0.88 : 0.62}
              metalness={0.02}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}
    </group>
  );
};
