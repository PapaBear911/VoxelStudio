import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ScultaConfig } from '../../types/studio';

interface ScultaRigProps {
  config: ScultaConfig;
  frame: number;
  fps: number;
  position?: [number, number, number];
}

/**
 * Loads and normalizes a compiled Sculta-3D or Blender `.glb` asset onto the stage plinth.
 * Properly disposes cloned geometry/materials when URL changes or unmounts.
 */
const CompiledGlbModel: React.FC<{ url: string; spinY: number; floatY: number }> = ({
  url,
  spinY,
  floatY,
}) => {
  const [loadedGroup, setLoadedGroup] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    let mountedScene: THREE.Group | null = null;

    loader.load(
      url,
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene.clone(true);

        // Normalize bounding box to fit cleanly atop the 1.32m plinth (max extent ~1.65m)
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z);
        if (
          !Number.isFinite(size.x) ||
          !Number.isFinite(size.y) ||
          !Number.isFinite(size.z) ||
          !Number.isFinite(maxDim) ||
          maxDim <= 0.0001
        ) {
          if (!cancelled) setLoadedGroup(null);
          return;
        }
        const scale = 1.65 / maxDim;
        root.scale.setScalar(scale);

        // Recompute centered grounded offset after scaling
        const scaledBox = new THREE.Box3().setFromObject(root);
        const scaledCenter = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        root.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);

        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        mountedScene = root;
        setLoadedGroup(root);
      },
      undefined,
      () => {
        if (!cancelled) setLoadedGroup(null);
      }
    );

    return () => {
      cancelled = true;
      if (mountedScene) {
        mountedScene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.geometry?.dispose();
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) m?.dispose();
          }
        });
      }
    };
  }, [url]);

  if (!loadedGroup) return null;

  return (
    <group position={[0, 0.58 + floatY * 0.35, 0]} rotation={[0, spinY * 0.65, 0]}>
      <primitive object={loadedGroup} />
    </group>
  );
};

/**
 * Sculta Procedural & Compiled GLB Sculpt Rig Engine.
 * Renders live compiled Sculta-3D/Blender `.glb` models via GLTFLoader when bound,
 * or falls back seamlessly to deterministic ExtrudeGeometry & LatheGeometry parametric sculpts.
 */
export const ScultaRig: React.FC<ScultaRigProps> = ({
  config,
  frame,
  fps,
  position = [2.75, 0, -1.35],
}) => {
  const t = Math.max(0, frame) / Math.max(1, fps);

  const crystalGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const sides = 6;
    const outerR = 0.44;
    const innerR = 0.34;
    for (let i = 0; i < sides * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i / (sides * 2)) * Math.PI * 2;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.55,
      bevelEnabled: true,
      bevelThickness: 0.08 + config.bevel * 0.18,
      bevelSize: 0.05 + config.bevel * 0.1,
      bevelSegments: 3,
      steps: 10,
    });
    geo.center();

    const pos = geo.attributes.position;
    const twistAmount = config.twist * 2.2;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const angle = z * twistAmount;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      pos.setXYZ(i, x * cos - y * sin, x * sin + y * cos, z);
    }
    geo.computeVertexNormals();
    return geo;
  }, [config.bevel, config.twist]);

  const latheGeometry = useMemo(() => {
    const b = 0.08 * config.bevel;
    const pts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.56, 0),
      new THREE.Vector2(0.52, 0.22),
      new THREE.Vector2(0.24 + b, 0.48),
      new THREE.Vector2(0.2 + b, 0.92),
      new THREE.Vector2(0.48 + b, 1.32),
      new THREE.Vector2(0.62, 1.72),
      new THREE.Vector2(0.46, 1.82),
      new THREE.Vector2(0.32, 1.38),
      new THREE.Vector2(0.01, 1.2),
    ];
    return new THREE.LatheGeometry(pts, 20);
  }, [config.bevel]);

  useEffect(() => {
    return () => {
      crystalGeometry.dispose();
      latheGeometry.dispose();
    };
  }, [crystalGeometry, latheGeometry]);

  if (!config.enabled) return null;

  const spinY = t * (0.65 + config.twist * 0.8);
  const floatY = Math.sin(t * 2.2) * 0.14;
  const hasCompiledGlb = Boolean(config.customGlbUrl && config.customGlbUrl.startsWith('/api/artifacts/'));

  return (
    <group position={position}>
      {/* Grounded Stone Plinth Base */}
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.44, 1.65]} />
        <meshStandardMaterial color="#334155" roughness={0.84} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.32, 0.14, 1.32]} />
        <meshStandardMaterial color="#475569" roughness={0.68} metalness={0.2} />
      </mesh>

      {hasCompiledGlb ? (
        <CompiledGlbModel url={config.customGlbUrl!} spinY={spinY} floatY={floatY} />
      ) : (
        <>
          {config.style === 'crystal_monolith' && (
            <group position={[0, 1.75 + floatY, 0]}>
              <mesh
                geometry={crystalGeometry}
                rotation={[Math.PI / 2, 0, spinY]}
                castShadow
                receiveShadow
              >
                <meshStandardMaterial
                  color={config.color}
                  emissive={config.color}
                  emissiveIntensity={0.22}
                  roughness={Math.max(0.12, 0.52 - config.metalness * 0.35)}
                  metalness={config.metalness}
                />
              </mesh>
              <mesh rotation={[Math.PI * 0.38, spinY * 1.4, 0]}>
                <torusGeometry args={[0.92, 0.045, 10, 28]} />
                <meshStandardMaterial color="#F59E0B" roughness={0.2} metalness={0.88} />
              </mesh>
            </group>
          )}

          {config.style === 'carved_totem' && (
            <group position={[0, 0.58, 0]} rotation={[0, spinY * 0.35, 0]}>
              <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.78, 1.04, 0.78]} />
                <meshStandardMaterial
                  color={config.color}
                  roughness={0.72}
                  metalness={config.metalness * 0.4}
                />
              </mesh>
              <mesh position={[0, 1.34, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.64, 0.68, 0.64]} />
                <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.5} />
              </mesh>
              <mesh
                position={[-0.74, 1.32, 0]}
                rotation={[0, 0, 0.25 + config.twist * 0.35]}
                castShadow
              >
                <boxGeometry args={[0.88, 0.24, 0.16]} />
                <meshStandardMaterial color={config.color} roughness={0.28} metalness={0.78} />
              </mesh>
              <mesh
                position={[0.74, 1.32, 0]}
                rotation={[0, 0, -0.25 - config.twist * 0.35]}
                castShadow
              >
                <boxGeometry args={[0.88, 0.24, 0.16]} />
                <meshStandardMaterial color={config.color} roughness={0.28} metalness={0.78} />
              </mesh>
              <mesh position={[-0.16, 1.38, 0.34]}>
                <boxGeometry args={[0.14, 0.1, 0.05]} />
                <meshStandardMaterial color="#FDE047" emissive="#F59E0B" emissiveIntensity={1.4} />
              </mesh>
              <mesh position={[0.16, 1.38, 0.34]}>
                <boxGeometry args={[0.14, 0.1, 0.05]} />
                <meshStandardMaterial color="#FDE047" emissive="#F59E0B" emissiveIntensity={1.4} />
              </mesh>
            </group>
          )}

          {config.style === 'voxel_arch' && (
            <group position={[0, 0.56, 0]}>
              <mesh position={[-0.95, 1.15, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.48, 2.3, 0.52]} />
                <meshStandardMaterial
                  color={config.color}
                  roughness={0.62}
                  metalness={config.metalness * 0.5}
                />
              </mesh>
              <mesh position={[0.95, 1.15, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.48, 2.3, 0.52]} />
                <meshStandardMaterial
                  color={config.color}
                  roughness={0.62}
                  metalness={config.metalness * 0.5}
                />
              </mesh>
              <mesh position={[0, 2.46, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.55, 0.44, 0.62]} />
                <meshStandardMaterial
                  color={config.color}
                  roughness={0.42}
                  metalness={config.metalness}
                />
              </mesh>
              <mesh position={[0, 2.46, 0.35]} rotation={[0, 0, spinY]}>
                <octahedronGeometry args={[0.24, 0]} />
                <meshStandardMaterial
                  color="#38BDF8"
                  emissive="#0EA5E9"
                  emissiveIntensity={0.8}
                  roughness={0.15}
                  metalness={0.7}
                />
              </mesh>
            </group>
          )}

          {config.style === 'trophy_pedestal' && (
            <group position={[0, 0.58, 0]} rotation={[0, spinY, 0]}>
              <mesh geometry={latheGeometry} castShadow receiveShadow>
                <meshStandardMaterial
                  color={config.color}
                  roughness={Math.max(0.14, 0.45 - config.metalness * 0.3)}
                  metalness={config.metalness}
                />
              </mesh>
              <mesh position={[0, 2.15 + floatY * 0.6, 0]} rotation={[spinY, spinY * 0.7, 0]}>
                <octahedronGeometry args={[0.26, 0]} />
                <meshStandardMaterial
                  color="#38BDF8"
                  emissive="#38BDF8"
                  emissiveIntensity={0.5}
                  roughness={0.12}
                  metalness={0.8}
                />
              </mesh>
            </group>
          )}
        </>
      )}
    </group>
  );
};
