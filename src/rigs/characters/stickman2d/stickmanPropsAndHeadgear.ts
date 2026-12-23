import type { MinecraftEquipmentType, RobloxAccessory } from '../../../types/studio';

export interface StickmanKitPalette {
  inkColor: string;
  cardstockColor: string;
}

/**
 * Renders textured 2D ink-outlined props (diamond sword, netherite pickaxe, oak shield,
 * golden apple, redstone torch, enchanted bow) snapped to the character's right hand.
 * Consistently honors the active animation kit's inkColor & cardstockColor.
 */
export function draw2DProp(
  ctx: CanvasRenderingContext2D,
  heldItem: MinecraftEquipmentType,
  hx: number,
  hy: number,
  angle: number,
  strokeWidth: number,
  paperPass: boolean,
  palette: StickmanKitPalette
) {
  if (heldItem === 'none') return;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const ink = palette.inkColor;
  const paper = palette.cardstockColor;
  const outlineColor = paperPass ? paper : ink;
  const outlineW = paperPass ? strokeWidth + 20 : strokeWidth * 0.85;

  if (heldItem === 'diamond_sword') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -112);
    ctx.moveTo(-24, -16);
    ctx.lineTo(24, -16);
    ctx.stroke();

    if (!paperPass) {
      const bladeGrad = ctx.createLinearGradient(-11, -118, 12, -20);
      bladeGrad.addColorStop(0, '#E0F2FE');
      bladeGrad.addColorStop(0.35, '#38BDF8');
      bladeGrad.addColorStop(0.75, '#0284C7');
      bladeGrad.addColorStop(1, '#0369A1');
      ctx.fillStyle = bladeGrad;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-11, -20);
      ctx.lineTo(-11, -96);
      ctx.lineTo(0, -120);
      ctx.lineTo(11, -96);
      ctx.lineTo(11, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(-5, -24);
      ctx.lineTo(-5, -94);
      ctx.lineTo(0, -110);
      ctx.lineTo(1, -24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(-9, -74);
      ctx.lineTo(9, -86);
      ctx.lineTo(9, -76);
      ctx.lineTo(-9, -64);
      ctx.closePath();
      ctx.fill();

      const guardGrad = ctx.createLinearGradient(-24, -22, 24, -10);
      guardGrad.addColorStop(0, '#FDE68A');
      guardGrad.addColorStop(0.5, '#F59E0B');
      guardGrad.addColorStop(1, '#B45309');
      ctx.fillStyle = guardGrad;
      ctx.beginPath();
      ctx.roundRect(-24, -23, 48, 13, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -16.5, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#78350F';
      ctx.fillRect(-6, -10, 12, 24);
      ctx.strokeRect(-6, -10, 12, 24);
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 2.5;
      for (let hy2 = -6; hy2 <= 10; hy2 += 6) {
        ctx.beginPath();
        ctx.moveTo(-5, hy2);
        ctx.lineTo(5, hy2 + 3);
        ctx.stroke();
      }
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 16, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (heldItem === 'netherite_pickaxe') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(0, -86);
    ctx.moveTo(-48, -68);
    ctx.quadraticCurveTo(0, -104, 48, -68);
    ctx.stroke();

    if (!paperPass) {
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, -82);
      ctx.stroke();
      ctx.strokeStyle = '#A16207';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-2, 14);
      ctx.lineTo(-2, -78);
      ctx.stroke();

      ctx.strokeStyle = ink;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(-48, -66);
      ctx.quadraticCurveTo(0, -104, 48, -66);
      ctx.stroke();

      ctx.strokeStyle = '#3F3944';
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(-46, -68);
      ctx.quadraticCurveTo(0, -102, 46, -68);
      ctx.stroke();

      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-40, -72);
      ctx.quadraticCurveTo(0, -98, 40, -72);
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.fillRect(-10, -88, 20, 14);
      ctx.strokeRect(-10, -88, 20, 14);
    }
  } else if (heldItem === 'oak_shield') {
    ctx.beginPath();
    ctx.roundRect(-29, -55, 58, 76, 12);
    if (paperPass) {
      ctx.fillStyle = paper;
      ctx.strokeStyle = paper;
      ctx.lineWidth = 22;
      ctx.fill();
      ctx.stroke();
    } else {
      const woodGrad = ctx.createLinearGradient(-29, -55, 29, 21);
      woodGrad.addColorStop(0, '#C27834');
      woodGrad.addColorStop(0.5, '#A15E24');
      woodGrad.addColorStop(1, '#783F14');
      ctx.fillStyle = woodGrad;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(40, 18, 5, 0.45)';
      ctx.lineWidth = 2.5;
      for (const px of [-10, 10]) {
        ctx.beginPath();
        ctx.moveTo(px, -49);
        ctx.lineTo(px, 15);
        ctx.stroke();
      }

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 6;
      ctx.strokeRect(-22, -48, 44, 62);
      ctx.fillStyle = '#475569';
      for (const [rx, ry] of [
        [-19, -45],
        [19, -45],
        [-19, 11],
        [19, 11],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      const bossGrad = ctx.createRadialGradient(-3, -20, 2, 0, -17, 12);
      bossGrad.addColorStop(0, '#FEF08A');
      bossGrad.addColorStop(0.6, '#F59E0B');
      bossGrad.addColorStop(1, '#92400E');
      ctx.fillStyle = bossGrad;
      ctx.beginPath();
      ctx.arc(0, -17, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  } else if (heldItem === 'golden_apple') {
    ctx.beginPath();
    ctx.arc(0, -18, 22, 0, Math.PI * 2);
    if (paperPass) {
      ctx.fillStyle = paper;
      ctx.strokeStyle = paper;
      ctx.lineWidth = 22;
      ctx.fill();
      ctx.stroke();
    } else {
      const appleGrad = ctx.createRadialGradient(-7, -26, 3, 0, -18, 24);
      appleGrad.addColorStop(0, '#FEF9C3');
      appleGrad.addColorStop(0.45, '#FBBF24');
      appleGrad.addColorStop(1, '#B45309');
      ctx.fillStyle = appleGrad;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-8, -25, 6, 3.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(5, -50);
      ctx.stroke();
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(12, -45, 9, 5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (heldItem === 'redstone_torch') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, -68);
    ctx.stroke();
    if (!paperPass) {
      const glow = ctx.createRadialGradient(0, -66, 6, 0, -66, 36);
      glow.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
      glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -66, 36, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.fillRect(-7, -56, 14, 68);
      ctx.strokeRect(-7, -56, 14, 68);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -66, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-2, -68, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (heldItem === 'enchanted_bow') {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.arc(-10, -24, 48, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    if (!paperPass) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-4, -70);
      ctx.lineTo(-4, 22);
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.arc(-10, -24, 48, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(-10, -24, 48, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.strokeStyle = '#E9D5FF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-10, -24, 46, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Renders synced 2D character hair tuft / beanie and Roblox head accessories
 * (crown, cap, helmet, headphones) honoring kitSpec inkColor & cardstockColor.
 */
export function draw2DHeadgear(
  ctx: CanvasRenderingContext2D,
  accessory: RobloxAccessory,
  headRadius: number,
  paperPass: boolean,
  isSidekick: boolean,
  palette: StickmanKitPalette
) {
  const ink = palette.inkColor;
  const paper = palette.cardstockColor;

  if (isSidekick) {
    ctx.beginPath();
    ctx.arc(0, -14, headRadius + 2, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    if (paperPass) {
      ctx.fillStyle = paper;
      ctx.strokeStyle = paper;
      ctx.lineWidth = 22;
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#0284C7';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.roundRect(-headRadius - 4, -36, (headRadius + 4) * 2, 18, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, -headRadius - 18, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    return;
  }

  ctx.beginPath();
  ctx.moveTo(-44, -46);
  ctx.quadraticCurveTo(-24, -84, -4, -66);
  ctx.quadraticCurveTo(10, -90, 26, -64);
  ctx.quadraticCurveTo(46, -78, 48, -42);
  ctx.quadraticCurveTo(18, -54, -44, -46);
  ctx.closePath();
  if (paperPass) {
    ctx.fillStyle = paper;
    ctx.strokeStyle = paper;
    ctx.lineWidth = 20;
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#29211E';
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-16, -64);
    ctx.quadraticCurveTo(4, -72, 20, -60);
    ctx.stroke();
  }

  if (accessory === 'crown') {
    ctx.beginPath();
    ctx.moveTo(-36, -54);
    ctx.lineTo(-42, -92);
    ctx.lineTo(-16, -74);
    ctx.lineTo(0, -100);
    ctx.lineTo(16, -74);
    ctx.lineTo(42, -92);
    ctx.lineTo(36, -54);
    ctx.closePath();
    if (paperPass) {
      ctx.fillStyle = paper;
      ctx.strokeStyle = paper;
      ctx.lineWidth = 20;
      ctx.fill();
      ctx.stroke();
    } else {
      const crownGrad = ctx.createLinearGradient(-36, -98, 36, -54);
      crownGrad.addColorStop(0, '#FEF08A');
      crownGrad.addColorStop(0.5, '#F59E0B');
      crownGrad.addColorStop(1, '#B45309');
      ctx.fillStyle = crownGrad;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5.5;
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -68, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (accessory === 'cap') {
    ctx.beginPath();
    ctx.arc(0, -24, headRadius - 4, Math.PI, Math.PI * 2);
    ctx.lineTo(headRadius + 24, -24);
    ctx.lineTo(-headRadius + 4, -24);
    ctx.closePath();
    if (paperPass) {
      ctx.fillStyle = paper;
      ctx.strokeStyle = paper;
      ctx.lineWidth = 20;
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#DC2626';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.roundRect(-8, -32, headRadius + 30, 12, 6);
      ctx.fill();
      ctx.stroke();
    }
  } else if (accessory === 'helmet') {
    ctx.beginPath();
    ctx.arc(0, -14, headRadius + 5, Math.PI * 0.96, Math.PI * 2.04);
    ctx.closePath();
    if (paperPass) {
      ctx.fillStyle = paper;
      ctx.strokeStyle = paper;
      ctx.lineWidth = 20;
      ctx.fill();
      ctx.stroke();
    } else {
      const metalGrad = ctx.createLinearGradient(-headRadius, -80, headRadius, -12);
      metalGrad.addColorStop(0, '#94A3B8');
      metalGrad.addColorStop(0.5, '#475569');
      metalGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = metalGrad;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-38, -28, 76, 12);
      ctx.strokeRect(-38, -28, 76, 12);
    }
  } else if (accessory === 'headphones') {
    if (paperPass) {
      ctx.strokeStyle = paper;
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.arc(0, -4, headRadius + 6, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    } else {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(0, -4, headRadius + 6, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 6;
      ctx.stroke();
      for (const sx of [-headRadius - 4, headRadius + 4]) {
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(sx - 10, -20, 20, 38, 8);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
}
