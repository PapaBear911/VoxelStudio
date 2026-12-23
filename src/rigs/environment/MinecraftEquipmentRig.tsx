import React, { useMemo } from 'react';
import type { MinecraftEquipmentType } from '../../types/studio';
import {
  getEquipmentCrystalTexture,
  getEquipmentWoodTexture,
  getRobloxArmorMetalTextureSet,
} from '../shared/proceduralTextures';

interface MinecraftEquipmentRigProps {
  type: MinecraftEquipmentType;
  scale?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

/**
 * Composite multi-part voxel Minecraft equipment & item rigs.
 * Textured with faceted crystal, oak wood grain, forged dark metal, and hammered gold PBR maps.
 */
export const MinecraftEquipmentRig: React.FC<MinecraftEquipmentRigProps> = ({
  type,
  scale = 1,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}) => {
  const diamondSet = useMemo(() => getEquipmentCrystalTexture('#38BDF8'), []);
  const goldSet = useMemo(() => getRobloxArmorMetalTextureSet('#F59E0B', '#FEF08A'), []);
  const netheriteSet = useMemo(() => getRobloxArmorMetalTextureSet('#3F393D', '#A855F7'), []);
  const ironSet = useMemo(() => getRobloxArmorMetalTextureSet('#94A3B8', '#E2E8F0'), []);
  const oakSet = useMemo(() => getEquipmentWoodTexture('#8B5A2B'), []);

  if (type === 'none') return null;

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {type === 'diamond_sword' && (
        <group>
          {/* Oak Wood Grip */}
          <mesh position={[0, -0.18, 0]} castShadow>
            <boxGeometry args={[0.1, 0.34, 0.1]} />
            <meshStandardMaterial
              map={oakSet.map}
              bumpMap={oakSet.bumpMap}
              bumpScale={0.025}
              color="#FFFFFF"
              roughness={0.86}
              metalness={0.0}
            />
          </mesh>
          {/* Pommel */}
          <mesh position={[0, -0.37, 0]} castShadow>
            <boxGeometry args={[0.16, 0.11, 0.15]} />
            <meshStandardMaterial
              map={diamondSet.map}
              color="#FFFFFF"
              roughness={0.2}
              metalness={0.75}
            />
          </mesh>
          {/* Crossguard */}
          <mesh position={[0, 0.02, 0]} castShadow>
            <boxGeometry args={[0.52, 0.11, 0.14]} />
            <meshStandardMaterial
              map={goldSet.map}
              bumpMap={goldSet.bumpMap}
              bumpScale={0.02}
              color="#FFFFFF"
              roughness={0.24}
              metalness={0.86}
            />
          </mesh>
          <mesh position={[-0.26, 0.07, 0]} castShadow>
            <boxGeometry args={[0.1, 0.1, 0.13]} />
            <meshStandardMaterial map={diamondSet.map} color="#FFFFFF" roughness={0.18} metalness={0.76} />
          </mesh>
          <mesh position={[0.26, 0.07, 0]} castShadow>
            <boxGeometry args={[0.1, 0.1, 0.13]} />
            <meshStandardMaterial map={diamondSet.map} color="#FFFFFF" roughness={0.18} metalness={0.76} />
          </mesh>
          {/* Faceted Diamond Blade */}
          <mesh position={[0, 0.54, 0]} castShadow>
            <boxGeometry args={[0.2, 0.96, 0.07]} />
            <meshStandardMaterial
              map={diamondSet.map}
              bumpMap={diamondSet.bumpMap}
              bumpScale={0.022}
              color="#FFFFFF"
              emissive="#0284C7"
              emissiveIntensity={0.24}
              roughness={0.14}
              metalness={0.72}
            />
          </mesh>
          {/* Blade Center Ridge */}
          <mesh position={[0, 0.54, 0]} castShadow>
            <boxGeometry args={[0.08, 0.86, 0.1]} />
            <meshStandardMaterial color="#BAE6FD" roughness={0.08} metalness={0.86} />
          </mesh>
          {/* Tapered Voxel Tip */}
          <mesh position={[0, 1.07, 0]} castShadow>
            <boxGeometry args={[0.13, 0.14, 0.065]} />
            <meshStandardMaterial map={diamondSet.map} color="#FFFFFF" roughness={0.14} metalness={0.76} />
          </mesh>
        </group>
      )}

      {type === 'netherite_pickaxe' && (
        <group>
          {/* Long Oak Handle */}
          <mesh position={[0, 0.25, 0]} castShadow>
            <boxGeometry args={[0.09, 1.05, 0.09]} />
            <meshStandardMaterial
              map={oakSet.map}
              bumpMap={oakSet.bumpMap}
              bumpScale={0.025}
              color="#FFFFFF"
              roughness={0.88}
              metalness={0.0}
            />
          </mesh>
          {/* Binding Collar */}
          <mesh position={[0, 0.72, 0]} castShadow>
            <boxGeometry args={[0.18, 0.16, 0.16]} />
            <meshStandardMaterial
              map={netheriteSet.map}
              bumpMap={netheriteSet.bumpMap}
              bumpScale={0.025}
              color="#FFFFFF"
              roughness={0.3}
              metalness={0.84}
            />
          </mesh>
          {/* Curved Netherite Pick Head */}
          <mesh position={[-0.24, 0.74, 0]} castShadow>
            <boxGeometry args={[0.32, 0.14, 0.11]} />
            <meshStandardMaterial
              map={netheriteSet.map}
              bumpMap={netheriteSet.bumpMap}
              bumpScale={0.028}
              color="#FFFFFF"
              roughness={0.26}
              metalness={0.88}
            />
          </mesh>
          <mesh position={[0.24, 0.74, 0]} castShadow>
            <boxGeometry args={[0.32, 0.14, 0.11]} />
            <meshStandardMaterial
              map={netheriteSet.map}
              bumpMap={netheriteSet.bumpMap}
              bumpScale={0.028}
              color="#FFFFFF"
              roughness={0.26}
              metalness={0.88}
            />
          </mesh>
          <mesh position={[-0.44, 0.62, 0]} rotation={[0, 0, 0.35]} castShadow>
            <boxGeometry args={[0.24, 0.11, 0.09]} />
            <meshStandardMaterial
              map={netheriteSet.map}
              color="#FFFFFF"
              emissive="#A855F7"
              emissiveIntensity={0.22}
              roughness={0.22}
              metalness={0.88}
            />
          </mesh>
          <mesh position={[0.44, 0.62, 0]} rotation={[0, 0, -0.35]} castShadow>
            <boxGeometry args={[0.24, 0.11, 0.09]} />
            <meshStandardMaterial
              map={netheriteSet.map}
              color="#FFFFFF"
              emissive="#A855F7"
              emissiveIntensity={0.22}
              roughness={0.22}
              metalness={0.88}
            />
          </mesh>
          {/* Gold Accent Trim */}
          <mesh position={[0, 0.76, 0]} castShadow>
            <boxGeometry args={[0.22, 0.06, 0.18]} />
            <meshStandardMaterial map={goldSet.map} color="#FFFFFF" roughness={0.2} metalness={0.92} />
          </mesh>
        </group>
      )}

      {type === 'enchanted_bow' && (
        <group>
          <mesh position={[0, 0, 0.12]} castShadow>
            <boxGeometry args={[0.1, 0.32, 0.1]} />
            <meshStandardMaterial
              map={oakSet.map}
              bumpMap={oakSet.bumpMap}
              bumpScale={0.022}
              color="#FFFFFF"
              roughness={0.82}
              metalness={0.05}
            />
          </mesh>
          <mesh position={[0, 0.32, 0.04]} rotation={[0.42, 0, 0]} castShadow>
            <boxGeometry args={[0.09, 0.44, 0.09]} />
            <meshStandardMaterial
              map={oakSet.map}
              color="#FFFFFF"
              emissive="#8B5CF6"
              emissiveIntensity={0.28}
              roughness={0.5}
              metalness={0.28}
            />
          </mesh>
          <mesh position={[0, -0.32, 0.04]} rotation={[-0.42, 0, 0]} castShadow>
            <boxGeometry args={[0.09, 0.44, 0.09]} />
            <meshStandardMaterial
              map={oakSet.map}
              color="#FFFFFF"
              emissive="#8B5CF6"
              emissiveIntensity={0.28}
              roughness={0.5}
              metalness={0.28}
            />
          </mesh>
          <mesh position={[0, 0, -0.09]}>
            <boxGeometry args={[0.025, 0.96, 0.025]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.6} metalness={0.1} />
          </mesh>
          <mesh position={[0, 0.02, 0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <boxGeometry args={[0.04, 0.65, 0.04]} />
            <meshStandardMaterial map={oakSet.map} color="#FFFFFF" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.02, 0.49]} castShadow>
            <boxGeometry args={[0.1, 0.1, 0.12]} />
            <meshStandardMaterial map={diamondSet.map} color="#FFFFFF" roughness={0.18} metalness={0.84} />
          </mesh>
        </group>
      )}

      {type === 'golden_apple' && (
        <group position={[0, 0.15, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.38, 0.42]} />
            <meshStandardMaterial
              map={goldSet.map}
              bumpMap={goldSet.bumpMap}
              bumpScale={0.018}
              color="#FFFFFF"
              emissive="#D97706"
              emissiveIntensity={0.22}
              roughness={0.18}
              metalness={0.9}
            />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[0.48, 0.28, 0.34]} />
            <meshStandardMaterial map={goldSet.map} color="#FFFFFF" roughness={0.2} metalness={0.9} />
          </mesh>
          <mesh position={[0, 0.26, 0]} castShadow>
            <boxGeometry args={[0.07, 0.16, 0.07]} />
            <meshStandardMaterial map={oakSet.map} color="#FFFFFF" roughness={0.9} />
          </mesh>
          <mesh position={[0.1, 0.28, 0]} rotation={[0, 0, -0.4]} castShadow>
            <boxGeometry args={[0.16, 0.07, 0.1]} />
            <meshStandardMaterial color="#22C55E" roughness={0.52} />
          </mesh>
        </group>
      )}

      {type === 'redstone_torch' && (
        <group>
          <mesh position={[0, 0.15, 0]} castShadow>
            <boxGeometry args={[0.12, 0.72, 0.12]} />
            <meshStandardMaterial
              map={oakSet.map}
              bumpMap={oakSet.bumpMap}
              bumpScale={0.025}
              color="#FFFFFF"
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <boxGeometry args={[0.18, 0.2, 0.18]} />
            <meshStandardMaterial
              color="#EF4444"
              emissive="#EF4444"
              emissiveIntensity={1.6}
              roughness={0.2}
            />
          </mesh>
          <pointLight position={[0, 0.65, 0]} color="#FF4433" intensity={2.2} distance={5} decay={2} />
        </group>
      )}

      {type === 'oak_shield' && (
        <group position={[0, 0.1, 0.08]}>
          {/* Carved Oak Planks Core */}
          <mesh castShadow>
            <boxGeometry args={[0.62, 0.96, 0.08]} />
            <meshStandardMaterial
              map={oakSet.map}
              bumpMap={oakSet.bumpMap}
              bumpScale={0.03}
              color="#FFFFFF"
              roughness={0.84}
              metalness={0.04}
            />
          </mesh>
          {/* Riveted Iron Rim Frame */}
          <mesh position={[0, 0.45, 0.02]} castShadow>
            <boxGeometry args={[0.68, 0.1, 0.1]} />
            <meshStandardMaterial
              map={ironSet.map}
              bumpMap={ironSet.bumpMap}
              bumpScale={0.024}
              color="#FFFFFF"
              roughness={0.28}
              metalness={0.86}
            />
          </mesh>
          <mesh position={[0, -0.45, 0.02]} castShadow>
            <boxGeometry args={[0.68, 0.1, 0.1]} />
            <meshStandardMaterial
              map={ironSet.map}
              bumpMap={ironSet.bumpMap}
              bumpScale={0.024}
              color="#FFFFFF"
              roughness={0.28}
              metalness={0.86}
            />
          </mesh>
          {/* Center Iron Boss */}
          <mesh position={[0, 0.05, 0.06]} castShadow>
            <boxGeometry args={[0.24, 0.24, 0.08]} />
            <meshStandardMaterial
              map={ironSet.map}
              color="#FFFFFF"
              roughness={0.18}
              metalness={0.92}
            />
          </mesh>
        </group>
      )}
    </group>
  );
};
