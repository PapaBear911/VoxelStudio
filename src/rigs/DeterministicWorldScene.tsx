import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { VideoCompositionConfig } from '../types/studio';
import {
  computeCameraPose,
  computeLightningFlash,
  computeSpeechExpression,
} from '../engine/deterministicKinematics';
import { healCameraPose } from '../engine/rigAutoEngine';
import { VOICE_EMOTION_PRESETS } from '../engine/ttsAndWhisper';
import { RobloxRig } from './characters/RobloxRig';
import { RickClips2DRig } from './characters/stickman2d/RickClips2DRig';
import { Companion2DRig } from './characters/Companion2DRig';
import { MinecraftEnvironmentRig } from './environment/MinecraftEnvironmentRig';
import { ScultaRig } from './environment/ScultaRig';
import { WorldAssetsRig } from './environment/WorldAssetsRig';
import { WeatherRig } from './environment/WeatherRig';
import { DEFAULT_RICK_CLIPS_KIT } from '../engine/rickClipsKit';
import {
  computeDramaIntensityProfile,
  getAnimationKitSpec,
  is2DStickmanKit,
} from '../engine/animationKits';

const _skyCol = new THREE.Color();
const _fogCol = new THREE.Color();
const _flashSky = new THREE.Color('#E0F2FE');
const _flashFog = new THREE.Color('#BAE6FD');

interface DeterministicWorldSceneProps {
  config: VideoCompositionConfig;
  frame: number;
  isSoftwareGl: boolean;
}

const ATMOSPHERE_BY_WEATHER = {
  golden_hour: {
    sky: '#3A587A',
    fog: '#4E6B8A',
    keyColor: '#FFE4B5',
    keyIntensity: 2.35,
    hemiSky: '#93C5FD',
    hemiGround: '#5C4433',
    hemiIntensity: 0.85,
  },
  rain_storm: {
    sky: '#1E293B',
    fog: '#243244',
    keyColor: '#CBD5E1',
    keyIntensity: 1.35,
    hemiSky: '#64748B',
    hemiGround: '#1E293B',
    hemiIntensity: 0.7,
  },
  snow_blizzard: {
    sky: '#9EB3C8',
    fog: '#B1C4D6',
    keyColor: '#F8FAFC',
    keyIntensity: 1.9,
    hemiSky: '#DBEAFE',
    hemiGround: '#64748B',
    hemiIntensity: 0.95,
  },
  neon_dusk: {
    sky: '#2B1F3D',
    fog: '#452A4A',
    keyColor: '#FDBA74',
    keyIntensity: 1.85,
    hemiSky: '#C084FC',
    hemiGround: '#3B1E30',
    hemiIntensity: 0.78,
  },
  sandstorm: {
    sky: '#9A6338',
    fog: '#A87043',
    keyColor: '#FDE68A',
    keyIntensity: 2.0,
    hemiSky: '#FCD34D',
    hemiGround: '#78350F',
    hemiIntensity: 0.82,
  },
} as const;

/**
 * Master React Three Fiber deterministic scene.
 * Drives camera choreography, studio RoomEnvironment PMREM reflections,
 * warm/cool lighting, fog continuity, and all 4 Compiled Animation Kits strictly from (config, frame).
 */
export const DeterministicWorldScene: React.FC<DeterministicWorldSceneProps> = ({
  config,
  frame,
  isSoftwareGl,
}) => {
  const { gl, scene, camera, invalidate } = useThree();
  const activeStyle = config.templateStyle ?? 'voxel_3d';
  const is2DKit = is2DStickmanKit(activeStyle);
  const kitSpec = getAnimationKitSpec(activeStyle);
  const rickClipsCfg = config.rickClips ?? DEFAULT_RICK_CLIPS_KIT;

  // Studio PMREM RoomEnvironment for crisp PBR metallic reflections on swords, armor, and Sculta/Blender GLBs
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();
    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene]);

  const baseAtmos = ATMOSPHERE_BY_WEATHER[config.weather.type];
  const customPal = config.customEnvironment?.palette;
  const baseFogDensity = customPal?.fogDensity ?? (config.weather.type === 'sandstorm' ? 0.032 : 0.02);
  const atmos = {
    sky: customPal?.sky ?? baseAtmos.sky,
    fog: customPal?.fog ?? baseAtmos.fog,
    fogDensity: is2DKit ? baseFogDensity * 0.62 : baseFogDensity,
    keyColor: customPal?.keyColor ?? baseAtmos.keyColor,
    keyIntensity: (customPal?.keyIntensity ?? baseAtmos.keyIntensity) * (is2DKit ? 1.12 : 1.0),
    hemiSky: customPal?.hemiSky ?? baseAtmos.hemiSky,
    hemiGround: customPal?.hemiGround ?? baseAtmos.hemiGround,
    hemiIntensity: baseAtmos.hemiIntensity * (is2DKit ? 0.92 : 1.0),
    sunColor: customPal?.sunColor ?? (config.weather.type === 'neon_dusk' ? '#F59E0B' : '#FEF3C7'),
  };
  const lightningFlash = computeLightningFlash(config.weather, frame, config.fps, config.seed);
  const activeEmotion = config.chatterbox.emotion ?? 'excited';
  const emotionPreset = VOICE_EMOTION_PRESETS[activeEmotion];
  const dramaProfile = computeDramaIntensityProfile(activeEmotion, config.chatterbox.exaggeration);
  const speechExpr = computeSpeechExpression(
    config.wordTimings,
    frame,
    config.fps,
    activeEmotion,
    config.chatterbox.exaggeration
  );

  // Sync deterministic sky, horizon-matched fog, and Remotion camera pose on every frame change
  useEffect(() => {
    _skyCol.set(atmos.sky);
    _fogCol.set(atmos.fog);
    if (lightningFlash > 0) {
      _skyCol.lerp(_flashSky, lightningFlash * 0.55);
      _fogCol.lerp(_flashFog, lightningFlash * 0.45);
    }

    if (scene.background instanceof THREE.Color) {
      scene.background.copy(_skyCol);
    } else {
      scene.background = _skyCol.clone();
    }

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(_fogCol);
      scene.fog.density = atmos.fogDensity;
    } else {
      scene.fog = new THREE.FogExp2(_fogCol.getHex(), atmos.fogDensity);
    }

    const rawCamPose = computeCameraPose(
      config.camera,
      frame,
      config.durationInFrames,
      config.aspectRatio,
      is2DKit ? rickClipsCfg.cutCadenceSec : undefined,
      config.fps
    );
    const pose = healCameraPose(rawCamPose).pose;
    const perspCam = camera as THREE.PerspectiveCamera;
    perspCam.position.set(pose.position[0], pose.position[1], pose.position[2]);
    perspCam.lookAt(pose.target[0], pose.target[1], pose.target[2]);
    const targetFov = Math.max(28, Math.min(62, pose.fov + kitSpec.recommendedCameraFovDelta));
    if (Math.abs(perspCam.fov - targetFov) > 0.01) {
      perspCam.fov = targetFov;
      perspCam.updateProjectionMatrix();
    }

    invalidate();
  }, [
    atmos.fog,
    atmos.fogDensity,
    atmos.sky,
    camera,
    config,
    frame,
    invalidate,
    is2DKit,
    kitSpec.recommendedCameraFovDelta,
    lightningFlash,
    rickClipsCfg.cutCadenceSec,
    scene,
  ]);

  const rimIntensity =
    (0.82 + speechExpr.energyPulse * 0.42) *
    kitSpec.rimLightBoost *
    (is2DKit ? 1.0 : dramaProfile.rimMultiplier * 0.85);

  return (
    <>
      {/* Balanced 3-Point Warm/Cool Studio Outdoor Lighting (±18 shadow frustum per workflow spec) */}
      <hemisphereLight
        args={[atmos.hemiSky, atmos.hemiGround, atmos.hemiIntensity]}
        position={[0, 30, 0]}
      />
      <directionalLight
        position={[11, 18, 9]}
        intensity={atmos.keyIntensity}
        color={atmos.keyColor}
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={54}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      {/* Emotion & Kit-Synced Back Rim Light for Hero Silhouette & Speech Energy */}
      <directionalLight
        position={[-10, 8, -12]}
        intensity={rimIntensity}
        color={emotionPreset.rimLightColor}
      />

      {/* Sun / Moon Sky Disc */}
      <mesh position={[16, 18, -22]}>
        <boxGeometry args={[2.8, 2.8, 0.4]} />
        <meshBasicMaterial color={atmos.sunColor} fog={false} />
      </mesh>

      {/* 1. Minecraft Environment Rig (supports custom prompted environments) */}
      <MinecraftEnvironmentRig
        biome={config.biome}
        customEnvironment={config.customEnvironment}
        seed={config.seed}
        frame={frame}
        fps={config.fps}
      />

      {/* 2. Hero Character Rig — switches seamlessly across all 4 Compiled Animation Kits */}
      {is2DKit ? (
        <RickClips2DRig
          kitStyle={activeStyle}
          rickClips={rickClipsCfg}
          roblox={config.roblox}
          wordTimings={config.wordTimings}
          emotion={activeEmotion}
          exaggeration={config.chatterbox.exaggeration}
          frame={frame}
          fps={config.fps}
          seed={config.seed}
          position={[0, 0, 0]}
        />
      ) : (
        <RobloxRig
          config={config.roblox}
          wordTimings={config.wordTimings}
          emotion={activeEmotion}
          exaggeration={config.chatterbox.exaggeration}
          frame={frame}
          fps={config.fps}
          position={[0, 0, 0]}
        />
      )}

      {/* 3. Sculta Procedural & Compiled GLB Sculpt Rig */}
      <ScultaRig
        config={config.sculta}
        frame={frame}
        fps={config.fps}
        position={[2.75, 0, -1.35]}
      />

      {/* 4. Other Assets: Houses, Animals & Props */}
      <WorldAssetsRig config={config.worldAssets} frame={frame} fps={config.fps} />

      {/* 4b. 2D Companion Rig (in 3D Drama Kit mode; 2D stickman kits render their matched companion) */}
      {!is2DKit && config.worldAssets.companion2D && (
        <Companion2DRig
          config={config.worldAssets.companion2D}
          frame={frame}
          fps={config.fps}
        />
      )}

      {/* 5. Deterministic Weather Rig */}
      <WeatherRig
        config={config.weather}
        frame={frame}
        fps={config.fps}
        seed={config.seed}
      />
    </>
  );
};
