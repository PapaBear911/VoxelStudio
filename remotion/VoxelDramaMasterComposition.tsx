import React from 'react';
import { AbsoluteFill, Audio, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import * as THREE from 'three';
import type { VideoCompositionConfig } from '../src/types/studio';
import { DeterministicWorldScene } from '../src/rigs/DeterministicWorldScene';
import { KineticCaptionsOverlay } from '../src/components/stage/KineticCaptionsOverlay';

export type VoxelDramaMasterProps = {
  config: VideoCompositionConfig;
  audioUrl?: string | null;
  highRes?: boolean;
};

/**
 * Deterministic Remotion 4 + React Three Fiber Master Composition.
 * Drives the exact same DeterministicWorldScene & KineticCaptionsOverlay as the live viewport,
 * strictly from Remotion's useCurrentFrame() for zero-drift frame-accurate MP4 rendering.
 */
export const VoxelDramaMasterComposition: React.FC<VoxelDramaMasterProps> = ({
  config,
  audioUrl,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: '#0B0D12', overflow: 'hidden' }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows={false}
        dpr={1}
        camera={{
          fov: config.aspectRatio === '9:16' ? 48 : 38,
          near: 0.1,
          far: 120,
        }}
        gl={{
          antialias: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
      >
        <DeterministicWorldScene config={config} frame={frame} isSoftwareGl={true} />
      </ThreeCanvas>

      <KineticCaptionsOverlay
        frame={frame}
        fps={config.fps}
        wordTimings={config.wordTimings}
        style={config.captionStyle}
        enabled={config.captionsEnabled}
        aspectRatio={config.aspectRatio}
        showSafeZones={false}
      />

      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
};
