import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { BiomeType, CustomEnvironmentSpec } from '../../types/studio';
import { createSeededRandom } from '../../engine/remotionCore';
import {
  getCobblestoneTexture,
  getCustomGroundTexture,
  getVoxelGroundTexture,
} from '../shared/proceduralTextures';

const _envDummy = new THREE.Object3D();
const _envColor = new THREE.Color();

interface MinecraftEnvironmentRigProps {
  biome: BiomeType;
  customEnvironment?: CustomEnvironmentSpec | null;
  seed: number;
  frame: number;
  fps: number;
}

const BIOME_PALETTE: Record<
  BiomeType,
  {
    trunk: string;
    leaves: string[];
    rock: string;
    ore: string;
    water: string;
    fence: string;
  }
> = {
  plains_village: {
    trunk: '#6E4A2E',
    leaves: ['#3F8230', '#4A9338', '#367428'],
    rock: '#64748B',
    ore: '#38BDF8',
    water: '#2563EB',
    fence: '#8B5E34',
  },
  taiga_forest: {
    trunk: '#4E3423',
    leaves: ['#1F4D36', '#285F43', '#183E2B'],
    rock: '#475569',
    ore: '#94A3B8',
    water: '#1D4ED8',
    fence: '#5C3D28',
  },
  sunset_mesa: {
    trunk: '#7C4D30',
    leaves: ['#788635', '#8C9A3E', '#67742B'],
    rock: '#B45309',
    ore: '#FBBF24',
    water: '#0284C7',
    fence: '#92400E',
  },
  snowy_peaks: {
    trunk: '#543A28',
    leaves: ['#CBD5E1', '#E2E8F0', '#476E5D'],
    rock: '#64748B',
    ore: '#38BDF8',
    water: '#3B82F6',
    fence: '#6B4F3B',
  },
  nether_bastion: {
    trunk: '#4A1D35',
    leaves: ['#991B1B', '#B91C1C', '#7F1D1D'],
    rock: '#292524',
    ore: '#F59E0B',
    water: '#EA580C',
    fence: '#44403C',
  },
};

/**
 * Minecraft Environment Rig with natural voxel cliff perimeters, instanced biome trees,
 * cobblestone village road, ore boulders, and animated water/lava pond.
 */
export const MinecraftEnvironmentRig: React.FC<MinecraftEnvironmentRigProps> = ({
  biome,
  customEnvironment,
  seed,
  frame,
  fps,
}) => {
  const groundTex = useMemo(
    () =>
      customEnvironment
        ? getCustomGroundTexture(
            customEnvironment.id,
            customEnvironment.palette.groundColors,
            customEnvironment.palette.groundAccent
          )
        : getVoxelGroundTexture(biome),
    [biome, customEnvironment]
  );
  const cobbleTex = useMemo(() => getCobblestoneTexture(), []);
  const palette = useMemo(() => {
    if (customEnvironment) {
      const p = customEnvironment.palette;
      return {
        trunk: p.trunk,
        leaves: [...p.leaves],
        rock: p.rock,
        cliff: p.rock,
        ore: p.ore,
        water: p.water,
        waterEmissive: p.waterEmissive,
        fence: p.fence,
      };
    }
    const base = BIOME_PALETTE[biome];
    return {
      ...base,
      cliff: base.rock,
      waterEmissive: biome === 'nether_bastion' ? '#EA580C' : '#0284C7',
    };
  }, [biome, customEnvironment]);
  const treeScaleMul = customEnvironment?.treeScale ?? 1.0;
  const cliffHeightMul = customEnvironment?.cliffHeightScale ?? 1.0;

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyBottomRef = useRef<THREE.InstancedMesh>(null);
  const canopyTopRef = useRef<THREE.InstancedMesh>(null);
  const cliffRef = useRef<THREE.InstancedMesh>(null);

  // Deterministic placement of trees and perimeter cliff outcrops
  const { trees, cliffs } = useMemo(() => {
    const rng = createSeededRandom(seed ^ 0x9e3779b9);
    const treeList: Array<{ x: number; z: number; scale: number; tintIdx: number; rotY: number }> = [];
    const cliffList: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];

    // Outer perimeter tree grove surrounding the clearing (strictly clear of front camera sightline)
    for (let i = 0; i < 40; i++) {
      const angle = (i / 40) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const radius = 9.0 + rng() * 11.5;
      const x = Math.sin(angle) * radius;
      const z = Math.cos(angle) * radius;
      // Keep the entire front camera cone clear so no tree ever blocks the hero in 9:16 or 16:9
      if (z > 1.2 && Math.abs(x) < 13.5) continue;
      // Avoid house footprint around (-4.6, -5.0)
      if (x > -8.5 && x < -0.5 && z > -9 && z < -2) continue;
      treeList.push({
        x,
        z,
        scale: 0.85 + rng() * 0.35,
        tintIdx: Math.floor(rng() * 3),
        rotY: Math.floor(rng() * 4) * (Math.PI / 2),
      });
    }

    // Natural perimeter voxel cliffs / hills along the back and side horizon ring
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2 + (rng() - 0.5) * 0.1;
      const radius = 19 + rng() * 10;
      const x = Math.sin(angle) * radius;
      const z = Math.cos(angle) * radius;
      if (z > 6 && Math.abs(x) < 15) continue;
      const sy = 2.2 + rng() * 5.2;
      const sx = 2.4 + rng() * 3.2;
      const sz = 2.4 + rng() * 3.2;
      cliffList.push({ x, y: sy / 2 - 0.1, z, sx, sy, sz });
    }

    return { trees: treeList, cliffs: cliffList };
  }, [seed]);

  useEffect(() => {
    if (trunkRef.current && canopyBottomRef.current && canopyTopRef.current) {
      trees.forEach((tr, idx) => {
        const s = tr.scale * treeScaleMul;
        // Trunk
        _envDummy.position.set(tr.x, 1.35 * s, tr.z);
        _envDummy.rotation.set(0, tr.rotY, 0);
        _envDummy.scale.set(0.65 * s, 2.7 * s, 0.65 * s);
        _envDummy.updateMatrix();
        trunkRef.current!.setMatrixAt(idx, _envDummy.matrix);

        // Lower voxel canopy tier
        _envDummy.position.set(tr.x, 2.85 * s, tr.z);
        _envDummy.scale.set(2.3 * s, 1.35 * s, 2.3 * s);
        _envDummy.updateMatrix();
        canopyBottomRef.current!.setMatrixAt(idx, _envDummy.matrix);

        // Upper voxel canopy tier
        _envDummy.position.set(tr.x, 3.85 * s, tr.z);
        _envDummy.scale.set(1.45 * s, 1.0 * s, 1.45 * s);
        _envDummy.updateMatrix();
        canopyTopRef.current!.setMatrixAt(idx, _envDummy.matrix);

        _envColor.set(palette.leaves[tr.tintIdx % palette.leaves.length]);
        canopyBottomRef.current!.setColorAt(idx, _envColor);
        canopyTopRef.current!.setColorAt(idx, _envColor);
      });

      trunkRef.current.instanceMatrix.needsUpdate = true;
      trunkRef.current.computeBoundingSphere();
      canopyBottomRef.current.instanceMatrix.needsUpdate = true;
      if (canopyBottomRef.current.instanceColor) {
        canopyBottomRef.current.instanceColor.needsUpdate = true;
      }
      canopyBottomRef.current.computeBoundingSphere();
      canopyTopRef.current.instanceMatrix.needsUpdate = true;
      if (canopyTopRef.current.instanceColor) {
        canopyTopRef.current.instanceColor.needsUpdate = true;
      }
      canopyTopRef.current.computeBoundingSphere();
    }

    if (cliffRef.current) {
      cliffs.forEach((cl, idx) => {
        const scaledSy = cl.sy * cliffHeightMul;
        _envDummy.position.set(cl.x, scaledSy / 2 - 0.1, cl.z);
        _envDummy.rotation.set(0, 0, 0);
        _envDummy.scale.set(cl.sx, scaledSy, cl.sz);
        _envDummy.updateMatrix();
        cliffRef.current!.setMatrixAt(idx, _envDummy.matrix);
      });
      cliffRef.current.instanceMatrix.needsUpdate = true;
      cliffRef.current.computeBoundingSphere();
    }
  }, [trees, cliffs, palette, treeScaleMul, cliffHeightMul]);

  // Deterministic water/lava shimmer
  const waterPulse = Math.sin((frame / fps) * 2.6) * 0.03;

  return (
    <group>
      {/* Extended Outdoor Voxel Terrain Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[96, 96]} />
        <meshStandardMaterial
          map={groundTex}
          color="#FFFFFF"
          roughness={0.92}
          metalness={0.0}
        />
      </mesh>

      {/* Cobblestone Village Road (offset +0.025 on Y to prevent Z-fighting) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 1.2]} receiveShadow>
        <planeGeometry args={[2.8, 15]} />
        <meshStandardMaterial
          map={cobbleTex}
          color="#FFFFFF"
          roughness={0.86}
          metalness={0.04}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-2.2, 0.028, -2.1]} receiveShadow>
        <planeGeometry args={[2.2, 8.6]} />
        <meshStandardMaterial
          map={cobbleTex}
          color="#FFFFFF"
          roughness={0.86}
          metalness={0.04}
        />
      </mesh>

      {/* Voxel Pond / Lava Pool on Right Flank */}
      <group position={[4.6, 0, 2.2]}>
        {/* Raised Stone Basin Rim */}
        <mesh position={[0, 0.09, 0]} receiveShadow>
          <boxGeometry args={[3.4, 0.18, 2.8]} />
          <meshStandardMaterial color={palette.rock} roughness={0.88} />
        </mesh>
        {/* Animated Water / Lava Surface */}
        <mesh position={[0, 0.19 + waterPulse, 0]}>
          <boxGeometry args={[2.9, 0.06, 2.3]} />
          <meshStandardMaterial
            color={palette.water}
            emissive={palette.waterEmissive}
            emissiveIntensity={customEnvironment ? 0.55 : biome === 'nether_bastion' ? 0.85 : 0.12}
            roughness={0.14}
            metalness={0.22}
          />
        </mesh>
      </group>

      {/* Ore Boulder Vignette (Minecraft Stone + Diamond/Gold Ore Blocks) */}
      <group position={[3.8, 0, -4.6]}>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.0, 1.0, 1.0]} />
          <meshStandardMaterial color={palette.rock} roughness={0.86} />
        </mesh>
        <mesh position={[0.92, 0.42, 0.25]} castShadow receiveShadow>
          <boxGeometry args={[0.84, 0.84, 0.84]} />
          <meshStandardMaterial color={palette.rock} roughness={0.88} />
        </mesh>
        <mesh position={[0.25, 1.35, -0.1]} castShadow receiveShadow>
          <boxGeometry args={[0.72, 0.72, 0.72]} />
          <meshStandardMaterial color={palette.rock} roughness={0.85} />
        </mesh>
        {/* Glowing Ore Veins embedded flush on face */}
        <mesh position={[0.16, 0.56, 0.515]}>
          <boxGeometry args={[0.2, 0.2, 0.04]} />
          <meshStandardMaterial
            color={palette.ore}
            emissive={palette.ore}
            emissiveIntensity={0.45}
            roughness={0.2}
            metalness={0.7}
          />
        </mesh>
        <mesh position={[-0.22, 0.34, 0.515]}>
          <boxGeometry args={[0.16, 0.16, 0.04]} />
          <meshStandardMaterial
            color={palette.ore}
            emissive={palette.ore}
            emissiveIntensity={0.45}
            roughness={0.2}
            metalness={0.7}
          />
        </mesh>
      </group>

      {/* Wooden Fence Micro-Vignette */}
      <group position={[-3.2, 0, 2.8]}>
        {[-1.2, 0, 1.2].map((fx, i) => (
          <mesh key={i} position={[fx, 0.48, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.22, 0.96, 0.22]} />
            <meshStandardMaterial color={palette.fence} roughness={0.86} />
          </mesh>
        ))}
        <mesh position={[0, 0.72, 0]} castShadow>
          <boxGeometry args={[2.6, 0.14, 0.12]} />
          <meshStandardMaterial color={palette.fence} roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.36, 0]} castShadow>
          <boxGeometry args={[2.6, 0.14, 0.12]} />
          <meshStandardMaterial color={palette.fence} roughness={0.86} />
        </mesh>
      </group>

      {/* Instanced Biome Voxel Trees */}
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, trees.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={palette.trunk} roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={canopyBottomRef}
        args={[undefined, undefined, trees.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.82} />
      </instancedMesh>
      <instancedMesh
        ref={canopyTopRef}
        args={[undefined, undefined, trees.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.82} />
      </instancedMesh>

      {/* Instanced Natural Horizon Cliff Perimeter */}
      <instancedMesh
        ref={cliffRef}
        args={[undefined, undefined, cliffs.length]}
        receiveShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={palette.cliff} roughness={0.9} />
      </instancedMesh>
    </group>
  );
};
