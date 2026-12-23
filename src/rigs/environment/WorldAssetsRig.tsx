import React, { useMemo } from 'react';
import type { WorldAssetsConfig } from '../../types/studio';
import {
  getCobblestoneTexture,
  getOakPlanksTexture,
  getRoofShinglesTexture,
} from '../shared/proceduralTextures';

interface WorldAssetsRigProps {
  config: WorldAssetsConfig;
  frame: number;
  fps: number;
}

/**
 * Other World Assets Rig: Houses (Oak Cottage & Modern Voxel Villa),
 * Articulated Animals (Wolf, Sheep, Chicken, Parrot), and Props (Campfire, Chest, Minecart, Lantern).
 */
export const WorldAssetsRig: React.FC<WorldAssetsRigProps> = ({ config, frame, fps }) => {
  const t = Math.max(0, frame) / Math.max(1, fps);
  const cobbleTex = useMemo(() => getCobblestoneTexture(), []);
  const oakTex = useMemo(() => getOakPlanksTexture(), []);
  const roofTex = useMemo(() => getRoofShinglesTexture(), []);

  // Deterministic animal locomotion cycles
  const wolfTailWag = Math.sin(t * 9.0) * 0.45;
  const wolfBob = Math.abs(Math.sin(t * 4.2)) * 0.05;
  const sheepGraze = Math.max(0, Math.sin(t * 1.4)) * 0.55;
  const sheepWalk = Math.sin(t * 3.0) * 0.25;
  const chickenPeck = Math.abs(Math.sin(t * 4.8)) * 0.45;
  const parrotAngle = t * 0.9;
  const parrotFlap = Math.sin(t * 14.0) * 0.65;

  // Deterministic treasure chest lid open/close cycle
  const chestOpen = (Math.sin(t * 1.6 - 0.8) * 0.5 + 0.5) * 0.95;
  // Deterministic minecart shuttle along track
  const minecartX = Math.sin(t * 1.1) * 2.1;

  return (
    <group>
      {/* 1. HOUSE RIGS */}
      {config.houseStyle === 'oak_cottage' && (
        <group position={[-4.6, 0, -5.0]} rotation={[0, 0.34, 0]}>
          {/* Stone Foundation */}
          <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.4, 0.6, 3.8]} />
            <meshStandardMaterial map={cobbleTex} color="#FFFFFF" roughness={0.88} />
          </mesh>
          {/* Main Oak Plank Walls */}
          <mesh position={[0, 1.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.0, 2.3, 3.4]} />
            <meshStandardMaterial map={oakTex} color="#FFFFFF" roughness={0.82} />
          </mesh>
          {/* Corner Structural Timber Logs */}
          {[
            [-2.02, -1.72],
            [2.02, -1.72],
            [-2.02, 1.72],
            [2.02, 1.72],
          ].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 1.65, lz]} castShadow receiveShadow>
              <boxGeometry args={[0.34, 2.75, 0.34]} />
              <meshStandardMaterial color="#4A2E1B" roughness={0.92} />
            </mesh>
          ))}
          {/* Framed Front Doorway with Solid Jambs & Stone Step */}
          <mesh position={[0, 0.14, 1.98]} receiveShadow>
            <boxGeometry args={[1.3, 0.28, 0.5]} />
            <meshStandardMaterial color="#64748B" roughness={0.85} />
          </mesh>
          <mesh position={[-0.58, 1.28, 1.74]} castShadow>
            <boxGeometry args={[0.2, 1.72, 0.18]} />
            <meshStandardMaterial color="#3E2515" roughness={0.9} />
          </mesh>
          <mesh position={[0.58, 1.28, 1.74]} castShadow>
            <boxGeometry args={[0.2, 1.72, 0.18]} />
            <meshStandardMaterial color="#3E2515" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.24, 1.72]} castShadow>
            <boxGeometry args={[0.96, 1.62, 0.1]} />
            <meshStandardMaterial color="#6E4427" roughness={0.8} />
          </mesh>
          <mesh position={[0.32, 1.22, 1.79]}>
            <boxGeometry args={[0.1, 0.1, 0.08]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.22} metalness={0.88} />
          </mesh>
          {/* Warm Glowing Windows with Mullions */}
          {[-1.32, 1.32].map((wx, i) => (
            <group key={i} position={[wx, 1.85, 1.72]}>
              <mesh>
                <boxGeometry args={[0.78, 0.78, 0.1]} />
                <meshStandardMaterial color="#3E2515" roughness={0.88} />
              </mesh>
              <mesh position={[0, 0, 0.04]}>
                <boxGeometry args={[0.62, 0.62, 0.06]} />
                <meshStandardMaterial
                  color="#FDE68A"
                  emissive="#F59E0B"
                  emissiveIntensity={0.85}
                  roughness={0.18}
                />
              </mesh>
            </group>
          ))}
          {/* Pitched Overhanging Roof */}
          <mesh position={[-1.12, 3.45, 0]} rotation={[0, 0, 0.56]} castShadow receiveShadow>
            <boxGeometry args={[2.85, 0.28, 4.15]} />
            <meshStandardMaterial map={roofTex} color="#FFFFFF" roughness={0.84} />
          </mesh>
          <mesh position={[1.12, 3.45, 0]} rotation={[0, 0, -0.56]} castShadow receiveShadow>
            <boxGeometry args={[2.85, 0.28, 4.15]} />
            <meshStandardMaterial map={roofTex} color="#FFFFFF" roughness={0.84} />
          </mesh>
          <mesh position={[0, 4.12, 0]} castShadow>
            <boxGeometry args={[0.45, 0.34, 4.25]} />
            <meshStandardMaterial color="#3E2515" roughness={0.88} />
          </mesh>
          {/* Stone Chimney + Deterministic Rising Smoke Puffs */}
          <mesh position={[1.25, 3.85, -0.8]} castShadow>
            <boxGeometry args={[0.72, 1.8, 0.72]} />
            <meshStandardMaterial map={cobbleTex} color="#FFFFFF" roughness={0.9} />
          </mesh>
          {[0, 1, 2].map((puffIdx) => {
            const p = ((t * 0.55 + puffIdx * 0.33) % 1);
            const scale = 0.28 + p * 0.42;
            return (
              <mesh
                key={puffIdx}
                position={[
                  1.25 + Math.sin(p * Math.PI * 2 + puffIdx) * 0.22,
                  4.85 + p * 1.9,
                  -0.8 + p * 0.3,
                ]}
                scale={scale}
              >
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardMaterial
                  color="#CBD5E1"
                  transparent
                  opacity={Math.max(0, 0.55 * (1 - p))}
                  roughness={1}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {config.houseStyle === 'modern_villa' && (
        <group position={[-4.8, 0, -5.2]} rotation={[0, 0.32, 0]}>
          {/* Ground Floor Concrete Plinth */}
          <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.6, 2.2, 3.6]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.74} metalness={0.05} />
          </mesh>
          {/* Warm Curtain Glass Front */}
          <mesh position={[0.4, 1.15, 1.82]}>
            <boxGeometry args={[2.8, 1.65, 0.08]} />
            <meshStandardMaterial
              color="#93C5FD"
              emissive="#F59E0B"
              emissiveIntensity={0.38}
              roughness={0.12}
              metalness={0.65}
            />
          </mesh>
          {/* Dark Structural Entrance Frame */}
          <mesh position={[-1.4, 1.05, 1.84]} castShadow>
            <boxGeometry args={[0.92, 1.85, 0.14]} />
            <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.35} />
          </mesh>
          {/* Cantilevered Second Floor */}
          <mesh position={[0.55, 3.15, 0.35]} castShadow receiveShadow>
            <boxGeometry args={[4.9, 1.9, 4.1]} />
            <meshStandardMaterial color="#1E293B" roughness={0.6} metalness={0.15} />
          </mesh>
          <mesh position={[0.55, 3.15, 2.42]}>
            <boxGeometry args={[3.9, 1.25, 0.08]} />
            <meshStandardMaterial
              color="#BAE6FD"
              emissive="#38BDF8"
              emissiveIntensity={0.35}
              roughness={0.1}
              metalness={0.7}
            />
          </mesh>
          {/* Rooftop Garden Planter */}
          <mesh position={[0.55, 4.24, 0.35]} castShadow>
            <boxGeometry args={[4.5, 0.28, 3.7]} />
            <meshStandardMaterial color="#3F8230" roughness={0.9} />
          </mesh>
        </group>
      )}

      {/* 2. ARTICULATED ANIMALS */}
      {config.animals.wolf && (
        <group position={[1.95, wolfBob, 1.75]} rotation={[0, -0.58, 0]}>
          {/* Body & Mane */}
          <mesh position={[0, 0.56, 0]} castShadow>
            <boxGeometry args={[0.52, 0.48, 0.92]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.62, 0.36]} castShadow>
            <boxGeometry args={[0.6, 0.54, 0.36]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.9} />
          </mesh>
          {/* Red Collar */}
          <mesh position={[0, 0.64, 0.56]}>
            <boxGeometry args={[0.46, 0.46, 0.1]} />
            <meshStandardMaterial color="#DC2626" roughness={0.5} />
          </mesh>
          {/* Head + Snout + Ears */}
          <group position={[0, 0.72, 0.78]}>
            <mesh castShadow>
              <boxGeometry args={[0.46, 0.42, 0.44]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.86} />
            </mesh>
            <mesh position={[0, -0.06, 0.3]} castShadow>
              <boxGeometry args={[0.24, 0.18, 0.24]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.0, 0.43]}>
              <boxGeometry args={[0.1, 0.08, 0.06]} />
              <meshStandardMaterial color="#0F172A" roughness={0.25} />
            </mesh>
            <mesh position={[-0.15, 0.28, -0.05]} castShadow>
              <boxGeometry args={[0.12, 0.16, 0.1]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.85} />
            </mesh>
            <mesh position={[0.15, 0.28, -0.05]} castShadow>
              <boxGeometry args={[0.12, 0.16, 0.1]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.85} />
            </mesh>
          </group>
          {/* 4 Legs */}
          {[
            [-0.16, 0.32],
            [0.16, 0.32],
            [-0.16, -0.32],
            [0.16, -0.32],
          ].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.22, lz]} castShadow>
              <boxGeometry args={[0.16, 0.44, 0.16]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.88} />
            </mesh>
          ))}
          {/* Wagging Tail */}
          <group position={[0, 0.64, -0.46]} rotation={[0.4, wolfTailWag, 0]}>
            <mesh position={[0, 0, -0.24]} castShadow>
              <boxGeometry args={[0.14, 0.14, 0.5]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.88} />
            </mesh>
          </group>
        </group>
      )}

      {config.animals.sheep && (
        <group position={[-2.9, 0, -0.6]} rotation={[0, 0.85 + sheepWalk * 0.2, 0]}>
          {/* Fluffy Wool Coat */}
          <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.88, 0.76, 1.15]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.96} />
          </mesh>
          {/* Grazing Head */}
          <group position={[0, 0.86, 0.68]} rotation={[sheepGraze, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.48, 0.46, 0.52]} />
              <meshStandardMaterial color="#334155" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.14, -0.06]}>
              <boxGeometry args={[0.52, 0.24, 0.42]} />
              <meshStandardMaterial color="#F1F5F9" roughness={0.95} />
            </mesh>
          </group>
          {/* 4 Legs */}
          {[
            [-0.26, 0.36],
            [0.26, 0.36],
            [-0.26, -0.36],
            [0.26, -0.36],
          ].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.24, lz]} castShadow>
              <boxGeometry args={[0.18, 0.48, 0.18]} />
              <meshStandardMaterial color="#475569" roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {config.animals.chicken && (
        <group position={[-1.4, 0, 2.35]} rotation={[0, 0.4, 0]}>
          <mesh position={[0, 0.34, 0]} castShadow>
            <boxGeometry args={[0.38, 0.34, 0.46]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.9} />
          </mesh>
          <group position={[0, 0.54, 0.22]} rotation={[chickenPeck, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.24, 0.28, 0.24]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.88} />
            </mesh>
            {/* Beak & Red Wattle */}
            <mesh position={[0, 0.0, 0.18]}>
              <boxGeometry args={[0.12, 0.08, 0.14]} />
              <meshStandardMaterial color="#F59E0B" roughness={0.5} />
            </mesh>
            <mesh position={[0, -0.09, 0.15]}>
              <boxGeometry args={[0.08, 0.1, 0.08]} />
              <meshStandardMaterial color="#DC2626" roughness={0.6} />
            </mesh>
          </group>
          {/* Feet */}
          <mesh position={[-0.1, 0.1, 0]}>
            <boxGeometry args={[0.06, 0.2, 0.06]} />
            <meshStandardMaterial color="#D97706" roughness={0.6} />
          </mesh>
          <mesh position={[0.1, 0.1, 0]}>
            <boxGeometry args={[0.06, 0.2, 0.06]} />
            <meshStandardMaterial color="#D97706" roughness={0.6} />
          </mesh>
        </group>
      )}

      {config.animals.parrot && (
        <group
          position={[Math.cos(parrotAngle) * 3.8, 4.35 + Math.sin(t * 2.2) * 0.28, Math.sin(parrotAngle) * 3.8]}
          rotation={[0, -parrotAngle, 0]}
        >
          <mesh castShadow>
            <boxGeometry args={[0.28, 0.24, 0.48]} />
            <meshStandardMaterial color="#EF4444" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.08, 0.26]}>
            <boxGeometry args={[0.2, 0.2, 0.2]} />
            <meshStandardMaterial color="#38BDF8" roughness={0.55} />
          </mesh>
          {/* Flapping Wings */}
          <mesh position={[-0.28, 0.04, 0]} rotation={[0, 0, parrotFlap]}>
            <boxGeometry args={[0.42, 0.06, 0.28]} />
            <meshStandardMaterial color="#FBBF24" roughness={0.6} />
          </mesh>
          <mesh position={[0.28, 0.04, 0]} rotation={[0, 0, -parrotFlap]}>
            <boxGeometry args={[0.42, 0.06, 0.28]} />
            <meshStandardMaterial color="#FBBF24" roughness={0.6} />
          </mesh>
        </group>
      )}

      {/* 3. WORLD PROPS */}
      {config.props.campfire && (
        <group position={[1.45, 0, -2.55]}>
          {/* Ring of Stones */}
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const ang = (idx / 6) * Math.PI * 2;
            return (
              <mesh key={idx} position={[Math.cos(ang) * 0.55, 0.1, Math.sin(ang) * 0.55]} receiveShadow>
                <boxGeometry args={[0.26, 0.2, 0.26]} />
                <meshStandardMaterial color="#64748B" roughness={0.9} />
              </mesh>
            );
          })}
          {/* Crossed Logs */}
          <mesh position={[0, 0.14, 0]} rotation={[0, 0.6, 0]} castShadow>
            <boxGeometry args={[0.92, 0.18, 0.22]} />
            <meshStandardMaterial color="#4A2E1B" roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.18, 0]} rotation={[0, -0.7, 0]} castShadow>
            <boxGeometry args={[0.92, 0.18, 0.22]} />
            <meshStandardMaterial color="#3E2515" roughness={0.92} />
          </mesh>
          {/* Animated Flame Core */}
          <mesh position={[0, 0.45 + Math.sin(t * 11) * 0.05, 0]} scale={[1, 1 + Math.sin(t * 9) * 0.18, 1]}>
            <coneGeometry args={[0.28, 0.65, 4]} />
            <meshStandardMaterial
              color="#F97316"
              emissive="#F59E0B"
              emissiveIntensity={1.6}
              roughness={0.3}
            />
          </mesh>
          <pointLight position={[0, 0.85, 0]} color="#FB923C" intensity={2.6} distance={7} decay={2} />
        </group>
      )}

      {config.props.chest && (
        <group position={[2.2, 0, -0.35]} rotation={[0, -0.5, 0]}>
          {/* Chest Base */}
          <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.96, 0.64, 0.72]} />
            <meshStandardMaterial color="#8B5A2B" roughness={0.82} />
          </mesh>
          {/* Hinged Lid */}
          <group position={[0, 0.64, -0.36]} rotation={[-chestOpen, 0, 0]}>
            <mesh position={[0, 0.12, 0.36]} castShadow>
              <boxGeometry args={[0.98, 0.24, 0.74]} />
              <meshStandardMaterial color="#9C6635" roughness={0.78} />
            </mesh>
            {/* Gold Latch */}
            <mesh position={[0, -0.02, 0.74]}>
              <boxGeometry args={[0.16, 0.22, 0.08]} />
              <meshStandardMaterial color="#FBBF24" roughness={0.2} metalness={0.88} />
            </mesh>
          </group>
          {/* Treasure Glow Inside */}
          {chestOpen > 0.15 && (
            <mesh position={[0, 0.56, 0]}>
              <boxGeometry args={[0.74, 0.12, 0.52]} />
              <meshStandardMaterial
                color="#FDE047"
                emissive="#F59E0B"
                emissiveIntensity={1.2}
                roughness={0.2}
              />
            </mesh>
          )}
        </group>
      )}

      {config.props.minecart && (
        <group position={[0.4, 0, 4.35]}>
          {/* Rail Track Ties & Steel Rails */}
          {[-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4].map((tx, i) => (
            <mesh key={i} position={[tx, 0.035, 0]} receiveShadow>
              <boxGeometry args={[0.2, 0.05, 1.05]} />
              <meshStandardMaterial color="#5C3D28" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, 0.075, -0.36]}>
            <boxGeometry args={[5.8, 0.05, 0.07]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.3} metalness={0.85} />
          </mesh>
          <mesh position={[0, 0.075, 0.36]}>
            <boxGeometry args={[5.8, 0.05, 0.07]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.3} metalness={0.85} />
          </mesh>
          {/* Moving Iron Minecart */}
          <group position={[minecartX, 0.44, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.15, 0.64, 0.88]} />
              <meshStandardMaterial color="#64748B" roughness={0.35} metalness={0.78} />
            </mesh>
            <mesh position={[0, 0.24, 0]}>
              <boxGeometry args={[0.92, 0.24, 0.66]} />
              <meshStandardMaterial color="#1E293B" roughness={0.8} />
            </mesh>
          </group>
        </group>
      )}

      {config.props.lantern && (
        <group position={[-1.95, 0, -2.55]}>
          <mesh position={[0, 1.55, 0]} castShadow>
            <boxGeometry args={[0.2, 3.1, 0.2]} />
            <meshStandardMaterial color="#4A2E1B" roughness={0.9} />
          </mesh>
          <mesh position={[0.42, 3.0, 0]} castShadow>
            <boxGeometry args={[0.95, 0.16, 0.16]} />
            <meshStandardMaterial color="#4A2E1B" roughness={0.9} />
          </mesh>
          {/* Hanging Iron Lantern */}
          <mesh position={[0.78, 2.66, 0]}>
            <boxGeometry args={[0.3, 0.42, 0.3]} />
            <meshStandardMaterial
              color="#FEF08A"
              emissive="#F59E0B"
              emissiveIntensity={1.5}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0.78, 2.9, 0]}>
            <boxGeometry args={[0.36, 0.08, 0.36]} />
            <meshStandardMaterial color="#1E293B" roughness={0.35} metalness={0.8} />
          </mesh>
        </group>
      )}
    </group>
  );
};
