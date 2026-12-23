import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Companion2DConfig } from '../../types/studio';
import { createSeededRandom } from '../../engine/remotionCore';
import { ContactShadow } from '../shared/ContactShadow';

interface Companion2DRigProps {
  config: Companion2DConfig;
  frame: number;
  fps: number;
}

function createCompanionSpriteTexture(
  name: string,
  accentColor: string,
  ghost: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.save();
    ctx.scale(2, 2); // crisp 2x virtual 256x384 layout
    ctx.clearRect(0, 0, 256, 384);

    // Soft ethereal aura when ghost: true
    if (ghost) {
      const grad = ctx.createRadialGradient(128, 195, 22, 128, 195, 122);
      grad.addColorStop(0, `${accentColor}99`);
      grad.addColorStop(0.6, `${accentColor}33`);
      grad.addColorStop(1, `${accentColor}00`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 384);
    }

    const drawSilhouette = (paperPass: boolean) => {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Boots with chunky soles
      ctx.beginPath();
      ctx.roundRect(76, 302, 42, 58, 11);
      ctx.roundRect(138, 302, 42, 58, 11);
      if (paperPass) {
        ctx.fillStyle = '#FAF8F2';
        ctx.strokeStyle = '#FAF8F2';
        ctx.lineWidth = 18;
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1E293B';
        ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.fillRect(78, 344, 38, 12);
        ctx.fillRect(140, 344, 38, 12);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 7;
        ctx.stroke();
      }

      // Cel-shaded tunic torso with stitched pocket & highlight
      ctx.beginPath();
      ctx.roundRect(64, 176, 128, 136, 26);
      if (paperPass) {
        ctx.fillStyle = '#FAF8F2';
        ctx.strokeStyle = '#FAF8F2';
        ctx.lineWidth = 18;
        ctx.fill();
        ctx.stroke();
      } else {
        const tunicGrad = ctx.createLinearGradient(64, 176, 192, 312);
        tunicGrad.addColorStop(0, accentColor);
        tunicGrad.addColorStop(1, '#0F172A');
        ctx.fillStyle = accentColor;
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(64, 176, 32, 136);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(156, 176, 38, 136);
        // Belt & buckle
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(64, 272, 128, 18);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(114, 274, 28, 14);
        ctx.restore();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 7;
        ctx.stroke();
      }

      // Woven ribbed scarf collar
      ctx.beginPath();
      ctx.roundRect(70, 164, 116, 28, 11);
      if (paperPass) {
        ctx.fillStyle = '#FAF8F2';
        ctx.strokeStyle = '#FAF8F2';
        ctx.lineWidth = 16;
        ctx.fill();
        ctx.stroke();
      } else {
        const scarfGrad = ctx.createLinearGradient(70, 164, 186, 192);
        scarfGrad.addColorStop(0, '#FDE047');
        scarfGrad.addColorStop(0.5, '#F59E0B');
        scarfGrad.addColorStop(1, '#D97706');
        ctx.fillStyle = scarfGrad;
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 6;
        ctx.stroke();
        // Scarf knit stripes
        ctx.strokeStyle = 'rgba(120,53,15,0.35)';
        ctx.lineWidth = 3;
        for (let sx = 86; sx <= 170; sx += 16) {
          ctx.beginPath();
          ctx.moveTo(sx, 167);
          ctx.lineTo(sx, 189);
          ctx.stroke();
        }
      }

      // Cel-shaded head with rim sheen + glossy visor
      ctx.beginPath();
      ctx.roundRect(66, 50, 124, 118, 32);
      if (paperPass) {
        ctx.fillStyle = '#FAF8F2';
        ctx.strokeStyle = '#FAF8F2';
        ctx.lineWidth = 18;
        ctx.fill();
        ctx.stroke();
      } else {
        const headGrad = ctx.createRadialGradient(104, 82, 8, 128, 108, 76);
        headGrad.addColorStop(0, '#FFFBEB');
        headGrad.addColorStop(0.75, '#FDE68A');
        headGrad.addColorStop(1, '#EAB308');
        ctx.fillStyle = headGrad;
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 7;
        ctx.stroke();

        // Recessed glossy cyber visor
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(84, 84, 88, 36, 15);
        ctx.fill();
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Glowing eyes with specular catchlight
        const eyeCol = ghost ? '#38BDF8' : '#34D399';
        for (const ex of [108, 148]) {
          ctx.fillStyle = eyeCol;
          ctx.beginPath();
          ctx.arc(ex, 102, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ex + 3, 98, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Diagonal visor reflection slash
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.moveTo(96, 86);
        ctx.lineTo(112, 86);
        ctx.lineTo(100, 118);
        ctx.lineTo(88, 118);
        ctx.closePath();
        ctx.fill();

        // Cheek warmth + warm smile
        ctx.fillStyle = 'rgba(244,63,94,0.24)';
        ctx.beginPath();
        ctx.ellipse(84, 130, 8, 5, 0, 0, Math.PI * 2);
        ctx.ellipse(172, 130, 8, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.arc(128, 131, 14, 0.16 * Math.PI, 0.84 * Math.PI);
        ctx.stroke();
      }
    };

    // Pass 1: Paper cutout border (solid mode)
    if (!ghost) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.34)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      drawSilhouette(true);
      ctx.restore();
    }

    // Pass 2: Cel-shaded illustrated character
    drawSilhouette(false);

    // Compact badge on tunic
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(84, 222, 88, 28, 6);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ghost ? '2D GHOST' : '2D SOLID', 128, 241);

    // Subtle paper grain overlay strictly onto opaque cutout pixels
    const rng = createSeededRandom(3109);
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)';
      ctx.fillRect(rng() * 256, rng() * 384, 2, 2);
    }
    ctx.restore();

    // Subtle top nameplate
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.beginPath();
    ctx.roundRect(44, 10, 168, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(name.slice(0, 16), 128, 27);

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Stylized 2D Character Rig rendered inside the 3D world with depth testing.
 * Grounded cleanly at y = 0 with a contact shadow when solid (ghost: false),
 * or translucent ethereal aura when explicitly configured ghost: true.
 */
export const Companion2DRig: React.FC<Companion2DRigProps> = ({ config, frame, fps }) => {
  const texture = useMemo(
    () =>
      createCompanionSpriteTexture(
        config.name || 'Pixel Guide 2D',
        config.accentColor || '#10B981',
        config.ghost
      ),
    [config.name, config.accentColor, config.ghost]
  );

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  if (!config.enabled) return null;

  const t = frame / Math.max(1, fps);
  const bobY = config.ghost ? 0.18 + Math.sin(t * 3.4) * 0.09 : Math.abs(Math.sin(t * 3.0)) * 0.04;
  const tiltZ = Math.sin(t * 2.2) * 0.04;

  return (
    <group position={[config.position[0], config.position[1], config.position[2]]}>
      <ContactShadow
        radius={0.44}
        opacity={config.ghost ? 0.3 : 0.48}
        yOffset={0.025}
        tintColor={config.ghost ? config.accentColor : '#FFFFFF'}
      />

      {config.ghost && (
        <mesh
          rotation={[-Math.PI / 2, 0, t * 1.4]}
          position={[0, 0.14 + bobY * 0.4, 0]}
          renderOrder={2}
        >
          <ringGeometry args={[0.46, 0.62, 28]} />
          <meshBasicMaterial
            color={config.accentColor || '#38BDF8'}
            transparent
            opacity={0.48 + Math.sin(t * 4.2) * 0.14}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      <mesh
        position={[0, 0.72 + bobY, 0]}
        rotation={[0, 0.28, tiltZ]}
        renderOrder={config.ghost ? 2 : 0}
      >
        <planeGeometry args={[0.96, 1.44]} />
        <meshStandardMaterial
          map={texture}
          color="#FFFFFF"
          transparent
          alphaTest={config.ghost ? 0.02 : 0.35}
          opacity={config.ghost ? 0.72 : 1.0}
          depthWrite={!config.ghost}
          roughness={0.55}
          metalness={0.05}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};
