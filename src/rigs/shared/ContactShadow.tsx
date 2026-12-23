import React, { useMemo } from 'react';
import { getContactShadowTexture } from './proceduralTextures';

interface ContactShadowProps {
  radius?: number;
  opacity?: number;
  yOffset?: number;
  tintColor?: string;
}

/**
 * Unified soft-radial ground contact shadow plane shared across all 3D & 2D rigs.
 * Guarantees consistent grounding height (y >= 0.025 to avoid Z-fighting) and feathering.
 */
export const ContactShadow: React.FC<ContactShadowProps> = ({
  radius = 1.0,
  opacity = 0.52,
  yOffset = 0.025,
  tintColor = '#FFFFFF',
}) => {
  const shadowTex = useMemo(() => getContactShadowTexture(), []);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, yOffset, 0]}>
      <circleGeometry args={[radius, 24]} />
      <meshBasicMaterial
        map={shadowTex}
        color={tintColor}
        transparent
        opacity={opacity}
        depthWrite={false}
      />
    </mesh>
  );
};
