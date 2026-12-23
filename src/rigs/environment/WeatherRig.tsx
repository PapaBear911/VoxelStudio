import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { WeatherConfig } from '../../types/studio';
import { createSeededRandom } from '../../engine/remotionCore';
import { computeLightningFlash } from '../../engine/deterministicKinematics';

interface WeatherRigProps {
  config: WeatherConfig;
  frame: number;
  fps: number;
  seed: number;
}

const PARTICLE_COUNT = 220;
const _weatherDummy = new THREE.Object3D();

/**
 * Deterministic Weather Rig driven strictly by (frame, fps, seed).
 * Every raindrop, snowflake, firefly, dust mote, and cloud repeats bit-for-bit on seek.
 */
export const WeatherRig: React.FC<WeatherRigProps> = ({ config, frame, fps, seed }) => {
  const particleRef = useRef<THREE.InstancedMesh>(null);
  const t = frame / fps;

  // Deterministic initial particle anchors
  const particles = useMemo(() => {
    const rng = createSeededRandom(seed ^ 0x7f4a7c15);
    return Array.from({ length: PARTICLE_COUNT }, () => ({
      x: (rng() - 0.5) * 26,
      y: rng() * 14,
      z: (rng() - 0.5) * 26,
      speed: 0.7 + rng() * 0.65,
      phase: rng() * Math.PI * 2,
      scale: 0.65 + rng() * 0.7,
    }));
  }, [seed]);

  // Deterministic voxel cloud clusters
  const clouds = useMemo(() => {
    const rng = createSeededRandom(seed ^ 0x3c6ef372);
    return Array.from({ length: 10 }, (_, idx) => ({
      baseX: -24 + idx * 5.2 + (rng() - 0.5) * 2.4,
      y: 11.5 + rng() * 2.8,
      z: -16 + rng() * 18,
      sx: 3.4 + rng() * 3.8,
      sz: 2.2 + rng() * 2.6,
    }));
  }, [seed]);

  const lightningIntensity = computeLightningFlash(config, frame, fps, seed);

  useEffect(() => {
    if (!particleRef.current) return;
    const activeCount = Math.floor(PARTICLE_COUNT * Math.max(0.15, config.intensity));
    const wind = config.windSpeed * 4.5;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (i >= activeCount) {
        _weatherDummy.position.set(0, -50, 0);
        _weatherDummy.scale.set(0, 0, 0);
        _weatherDummy.updateMatrix();
        particleRef.current.setMatrixAt(i, _weatherDummy.matrix);
        continue;
      }

      const p = particles[i];
      if (config.type === 'rain_storm') {
        const y = ((p.y - t * 14.5 * p.speed) % 14 + 14) % 14;
        const x = ((p.x + t * wind + 13) % 26 + 26) % 26 - 13;
        _weatherDummy.position.set(x, y, p.z);
        _weatherDummy.rotation.set(0, 0, -config.windSpeed * 0.22);
        _weatherDummy.scale.set(0.032, 0.58 * p.scale, 0.032);
      } else if (config.type === 'snow_blizzard') {
        const y = ((p.y - t * 2.6 * p.speed) % 14 + 14) % 14;
        const x = ((p.x + t * wind * 0.8 + Math.sin(t * 2 + p.phase) * 0.7 + 13) % 26 + 26) % 26 - 13;
        const z = p.z + Math.cos(t * 1.7 + p.phase) * 0.5;
        _weatherDummy.position.set(x, y, z);
        _weatherDummy.rotation.set(t + p.phase, t * 0.7, 0);
        const s = 0.095 * p.scale;
        _weatherDummy.scale.set(s, s, s);
      } else if (config.type === 'sandstorm') {
        const x = ((p.x + t * (6.5 + wind) * p.speed + 13) % 26 + 26) % 26 - 13;
        const y = 0.4 + ((p.y * 0.55 + Math.sin(t * 3 + p.phase) * 0.6) % 8);
        _weatherDummy.position.set(x, y, p.z);
        _weatherDummy.rotation.set(0, 0, 0);
        _weatherDummy.scale.set(0.28 * p.scale, 0.055, 0.055);
      } else if (config.type === 'neon_dusk') {
        // Rising glowing fireflies
        const y = 0.45 + ((p.y * 0.4 + t * 0.55 * p.speed) % 5.5);
        const x = p.x * 0.65 + Math.sin(t * 1.6 + p.phase) * 0.6;
        const z = p.z * 0.65 + Math.cos(t * 1.4 + p.phase) * 0.6;
        const pulse = 0.065 * (0.65 + 0.35 * Math.sin(t * 5 + p.phase));
        _weatherDummy.position.set(x, y, z);
        _weatherDummy.rotation.set(0, 0, 0);
        _weatherDummy.scale.set(pulse, pulse, pulse);
      } else {
        // Golden hour floating sunlit pollen motes
        const y = 0.6 + ((p.y * 0.5 + Math.sin(t * 0.8 + p.phase) * 0.5) % 6.5);
        const x = p.x * 0.7 + Math.cos(t * 0.5 + p.phase) * 0.45;
        _weatherDummy.position.set(x, y, p.z * 0.7);
        _weatherDummy.rotation.set(0, 0, 0);
        const s = 0.045 * p.scale;
        _weatherDummy.scale.set(s, s, s);
      }
      _weatherDummy.updateMatrix();
      particleRef.current.setMatrixAt(i, _weatherDummy.matrix);
    }

    particleRef.current.instanceMatrix.needsUpdate = true;
    particleRef.current.computeBoundingSphere();
  }, [config, particles, t]);

  const particleAppearance = useMemo(() => {
    switch (config.type) {
      case 'rain_storm':
        return { color: '#93C5FD', emissive: '#38BDF8', emissiveIntensity: 0.25, opacity: 0.68 };
      case 'snow_blizzard':
        return { color: '#F8FAFC', emissive: '#E2E8F0', emissiveIntensity: 0.15, opacity: 0.9 };
      case 'sandstorm':
        return { color: '#D97706', emissive: '#92400E', emissiveIntensity: 0.1, opacity: 0.62 };
      case 'neon_dusk':
        return { color: '#FDE047', emissive: '#F59E0B', emissiveIntensity: 1.5, opacity: 0.95 };
      default:
        return { color: '#FEF3C7', emissive: '#FBBF24', emissiveIntensity: 0.65, opacity: 0.65 };
    }
  }, [config.type]);

  const visibleCloudCount = Math.round(clouds.length * config.cloudCoverage);
  const cloudColor =
    config.type === 'rain_storm'
      ? '#475569'
      : config.type === 'neon_dusk'
        ? '#FDBA74'
        : config.type === 'sandstorm'
          ? '#D6A77A'
          : '#F8FAFC';

  return (
    <group>
      {/* Deterministic Instanced Weather Particles */}
      <instancedMesh
        ref={particleRef}
        args={[undefined, undefined, PARTICLE_COUNT]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={particleAppearance.color}
          emissive={particleAppearance.emissive}
          emissiveIntensity={particleAppearance.emissiveIntensity}
          transparent
          opacity={particleAppearance.opacity}
          roughness={0.5}
        />
      </instancedMesh>

      {/* Deterministic Drifting Voxel Clouds */}
      {clouds.slice(0, visibleCloudCount).map((cl, idx) => {
        const driftX = ((cl.baseX + t * (0.45 + config.windSpeed * 1.4) + 28) % 56) - 28;
        return (
          <mesh key={idx} position={[driftX, cl.y, cl.z]}>
            <boxGeometry args={[cl.sx, 0.72, cl.sz]} />
            <meshStandardMaterial color={cloudColor} roughness={0.95} transparent opacity={0.86} />
          </mesh>
        );
      })}

      {/* Deterministic Lightning Flash Light Spike */}
      {lightningIntensity > 0 && (
        <directionalLight
          position={[-8, 22, -6]}
          intensity={lightningIntensity * 5.2}
          color="#BAE6FD"
        />
      )}
    </group>
  );
};
