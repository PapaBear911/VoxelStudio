import React from 'react';
import { Composition } from 'remotion';
import { STUDIO_PRESETS } from '../src/engine/presets';
import {
  VoxelDramaMasterComposition,
  type VoxelDramaMasterProps,
} from './VoxelDramaMasterComposition';

const DEFAULT_PROPS: VoxelDramaMasterProps = {
  config: STUDIO_PRESETS[0].config,
  audioUrl: null,
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="VoxelDramaMaster"
      component={VoxelDramaMasterComposition}
      durationInFrames={DEFAULT_PROPS.config.durationInFrames}
      fps={DEFAULT_PROPS.config.fps}
      width={720}
      height={1280}
      defaultProps={DEFAULT_PROPS}
      calculateMetadata={({ props }) => {
        const typedProps = props as VoxelDramaMasterProps;
        const cfg = typedProps.config ?? DEFAULT_PROPS.config;
        const isWide = cfg.aspectRatio === '16:9';
        const highRes = Boolean(typedProps.highRes);
        const width = isWide ? (highRes ? 1920 : 1280) : highRes ? 1080 : 720;
        const height = isWide ? (highRes ? 1080 : 720) : highRes ? 1920 : 1280;
        const maxFrames = Math.max(30, Math.min(cfg.durationInFrames || 180, (cfg.fps || 30) * 60));
        return {
          durationInFrames: maxFrames,
          fps: cfg.fps || 30,
          width,
          height,
        };
      }}
    />
  );
};
