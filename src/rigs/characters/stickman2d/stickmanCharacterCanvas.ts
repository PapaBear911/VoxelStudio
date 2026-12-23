import type {
  MinecraftEquipmentType,
  RobloxAccessory,
  Stickman2DKitStyle,
  VoiceEmotion,
} from '../../../types/studio';
import { getAnimationKitSpec } from '../../../engine/animationKits';
import type { RickClips2DPose } from '../../../engine/rickClipsKit';
import { shadeHex } from '../../shared/colorUtils';
import { getHalftoneCanvas, getPaperGrainCanvas } from './stickmanCanvasPatterns';
import { draw2DHeadgear, draw2DProp } from './stickmanPropsAndHeadgear';

export interface DrawStickman2DParams {
  kitStyle: Stickman2DKitStyle;
  pose: RickClips2DPose;
  strokeWidth: number;
  paperBorder: boolean;
  comicFxEnabled: boolean;
  accentColor: string;
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  heldItem: MinecraftEquipmentType;
  accessory: RobloxAccessory;
  emotion: VoiceEmotion;
  isSidekick: boolean;
  paperBoil?: { dx: number; dy: number; rotRad: number };
}

/**
 * Renders a deterministic 768x1024 illustrated 2D stickman character onto a Canvas2D context.
 * Supports all 3 compiled 2D stickman kits:
 * - `rick_clips_2d_v3`: 15fps stepped cutout ink, Ben-Day halftones, cardstock border, comic FX
 * - `paper_stickman`: 12fps stop-motion paper boil, warm craft cardstock border & graphite ink
 * - `modern_stickman`: 30fps smooth spring vector geometry, slate ink, & directional motion trails
 */
export function drawRickClipsCharacterCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  params: DrawStickman2DParams
) {
  const {
    kitStyle,
    pose,
    strokeWidth,
    paperBorder,
    comicFxEnabled,
    accentColor,
    shirtColor,
    pantsColor,
    skinColor,
    heldItem,
    accessory,
    emotion,
    isSidekick,
    paperBoil = { dx: 0, dy: 0, rotRad: 0 },
  } = params;

  const kitSpec = getAnimationKitSpec(kitStyle);
  const ink = kitSpec.inkColor;
  const cardstock = kitSpec.cardstockColor;
  const palette = { inkColor: ink, cardstockColor: cardstock };

  ctx.clearRect(0, 0, width, height);
  ctx.save();

  const cx = width * 0.5 + pose.offsetX * 1.15 + paperBoil.dx;
  const groundY = height - 86;
  const rootY = groundY - pose.offsetY * 1.2 + paperBoil.dy;

  ctx.translate(cx, rootY);
  ctx.rotate(paperBoil.rotRad);
  ctx.scale(pose.popScale * pose.squashX, pose.popScale * pose.squashY);

  // Subtle vector motion trails for Modern Stickman kit on energetic beats
  if (kitSpec.enableMotionTrails && (Math.abs(pose.bodyLeanRad) > 0.08 || pose.comicBurstIntensity > 0.25)) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.max(6, strokeWidth * 0.75);
    ctx.lineCap = 'round';
    const dir = pose.bodyLeanRad >= 0 ? -1 : 1;
    for (let i = 0; i < 4; i++) {
      const yLine = -390 + i * 74;
      const len = 56 + (i % 2) * 34;
      ctx.beginPath();
      ctx.moveTo(dir * 96, yLine);
      ctx.lineTo(dir * (96 + len), yLine);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Comic starburst backdrop behind character during impact / emphasis beats
  if (comicFxEnabled && pose.comicBurstIntensity > 0.2) {
    ctx.save();
    ctx.translate(0, -340);
    const spikes = 14;
    const outerR = 235 + pose.comicBurstIntensity * 55;
    const innerR = 148 + pose.comicBurstIntensity * 25;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const ang = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.28 + pose.comicBurstIntensity * 0.25;
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  // Skeleton anchors (origin = character feet midpoint at ground level)
  const pelvisX = 0;
  const pelvisY = -232;
  const torsoLen = 178;
  const shoulderX = pelvisX + Math.sin(pose.bodyLeanRad) * torsoLen;
  const shoulderY = pelvisY - Math.cos(pose.bodyLeanRad) * torsoLen;
  const headRadius = isSidekick ? 52 : 58;
  const headX = shoulderX + Math.sin(pose.bodyLeanRad * 0.8) * (headRadius + 24);
  const headY = shoulderY - Math.cos(pose.bodyLeanRad * 0.8) * (headRadius + 24);

  const upperLegLen = 114;
  const lowerLegLen = 114;
  const upperArmLen = 96;
  const lowerArmLen = 88;

  const solveLimb = (
    ox: number,
    oy: number,
    a1: number,
    l1: number,
    a2: number,
    l2: number
  ) => {
    const midX = ox + Math.sin(a1) * l1;
    const midY = oy + Math.cos(a1) * l1;
    const endX = midX + Math.sin(a1 + a2) * l2;
    const endY = midY + Math.cos(a1 + a2) * l2;
    return { midX, midY, endX, endY };
  };

  const leftLeg = solveLimb(
    pelvisX - 22,
    pelvisY,
    pose.leftHipRad,
    upperLegLen,
    pose.leftKneeRad,
    lowerLegLen
  );
  const rightLeg = solveLimb(
    pelvisX + 22,
    pelvisY,
    pose.rightHipRad,
    upperLegLen,
    pose.rightKneeRad,
    lowerLegLen
  );
  const leftArm = solveLimb(
    shoulderX - 38,
    shoulderY + 12,
    pose.leftShoulderRad,
    upperArmLen,
    pose.leftElbowRad,
    lowerArmLen
  );
  const rightArm = solveLimb(
    shoulderX + 38,
    shoulderY + 12,
    pose.rightShoulderRad,
    upperArmLen,
    pose.rightElbowRad,
    lowerArmLen
  );

  const limbStroke = Math.max(12, strokeWidth * 1.85);
  const hoodieMain = isSidekick ? accentColor : shirtColor;
  const hoodieLight = shadeHex(hoodieMain, 0.2);
  const hoodieDark = shadeHex(hoodieMain, -0.26);
  const pantsMain = isSidekick ? '#1E293B' : pantsColor;
  const propAngle = pose.rightShoulderRad + pose.rightElbowRad + pose.propRecoilRad + 0.35;

  const drawCharacterPass = (paperPass: boolean) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawLeg = (
      hipX: number,
      hipY: number,
      leg: ReturnType<typeof solveLimb>,
      shoeFlip: number
    ) => {
      if (paperPass) {
        ctx.strokeStyle = cardstock;
        ctx.lineWidth = limbStroke + 26;
        ctx.beginPath();
        ctx.moveTo(hipX, hipY);
        ctx.lineTo(leg.midX, leg.midY);
        ctx.lineTo(leg.endX, leg.endY);
        ctx.stroke();

        ctx.fillStyle = cardstock;
        ctx.beginPath();
        ctx.ellipse(leg.endX + shoeFlip * 12, leg.endY + 4, 34, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      // Outer ink stroke
      ctx.strokeStyle = ink;
      ctx.lineWidth = limbStroke + 8;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(leg.midX, leg.midY);
      ctx.lineTo(leg.endX, leg.endY);
      ctx.stroke();

      // Inner trouser fill
      ctx.strokeStyle = pantsMain;
      ctx.lineWidth = Math.max(7, limbStroke - 5);
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(leg.midX, leg.midY);
      ctx.lineTo(leg.endX, leg.endY);
      ctx.stroke();

      // Stylized sneaker with chunky sole
      ctx.save();
      ctx.translate(leg.endX + shoeFlip * 12, leg.endY + 2);
      ctx.beginPath();
      ctx.roundRect(-24, -13, 48, 26, 12);
      ctx.fillStyle = isSidekick ? '#0F172A' : accentColor;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.stroke();

      // White sole strip
      ctx.fillStyle = cardstock;
      ctx.fillRect(-20, 6, 40, 6);
      ctx.restore();
    };

    const drawArm = (
      shX: number,
      shY: number,
      arm: ReturnType<typeof solveLimb>,
      isRight: boolean
    ) => {
      if (paperPass) {
        ctx.strokeStyle = cardstock;
        ctx.lineWidth = limbStroke + 24;
        ctx.beginPath();
        ctx.moveTo(shX, shY);
        ctx.lineTo(arm.midX, arm.midY);
        ctx.lineTo(arm.endX, arm.endY);
        ctx.stroke();

        ctx.fillStyle = cardstock;
        ctx.beginPath();
        ctx.arc(arm.endX, arm.endY, 27, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      // Outer ink outline
      ctx.strokeStyle = ink;
      ctx.lineWidth = limbStroke + 7;
      ctx.beginPath();
      ctx.moveTo(shX, shY);
      ctx.lineTo(arm.midX, arm.midY);
      ctx.lineTo(arm.endX, arm.endY);
      ctx.stroke();

      // Sleeve fill
      ctx.strokeStyle = hoodieMain;
      ctx.lineWidth = Math.max(6, limbStroke - 5);
      ctx.beginPath();
      ctx.moveTo(shX, shY);
      ctx.lineTo(arm.midX, arm.midY);
      ctx.lineTo(arm.endX, arm.endY);
      ctx.stroke();

      // Cartoon mitten hand
      ctx.fillStyle = skinColor;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(arm.endX, arm.endY, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny specular highlight dot on hand
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(arm.endX - (isRight ? 4 : -4), arm.endY - 5, 4, 0, Math.PI * 2);
      ctx.fill();
    };

    // 1. Legs
    drawLeg(pelvisX - 22, pelvisY, leftLeg, -1);
    drawLeg(pelvisX + 22, pelvisY, rightLeg, 1);

    // 2. Back arm (left)
    drawArm(shoulderX - 38, shoulderY + 12, leftArm, false);

    // 3. Cel-shaded Hoodie Torso
    ctx.save();
    ctx.translate((pelvisX + shoulderX) * 0.5, (pelvisY + shoulderY) * 0.5);
    ctx.rotate(pose.bodyLeanRad);
    ctx.beginPath();
    ctx.roundRect(-56, -92, 112, 184, 34);
    if (paperPass) {
      ctx.fillStyle = cardstock;
      ctx.strokeStyle = cardstock;
      ctx.lineWidth = 26;
      ctx.fill();
      ctx.stroke();
    } else {
      const torsoGrad = ctx.createLinearGradient(-56, -92, 56, 92);
      torsoGrad.addColorStop(0, hoodieLight);
      torsoGrad.addColorStop(0.55, hoodieMain);
      torsoGrad.addColorStop(1, hoodieDark);
      ctx.fillStyle = torsoGrad;
      ctx.fill();

      // Clip interior torso detailing (halftone, kangaroo pocket, collar drawstrings)
      ctx.save();
      ctx.clip();

      if (kitSpec.enableHalftone) {
        const halftonePattern = ctx.createPattern(getHalftoneCanvas(), 'repeat');
        if (halftonePattern) {
          ctx.fillStyle = halftonePattern;
          ctx.fillRect(6, -92, 54, 184);
        }
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.fillRect(16, -92, 42, 184);
      }

      // Highlight rim strip on left edge
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-56, -92, 18, 184);

      // Hoodie front pocket
      ctx.fillStyle = hoodieDark;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.roundRect(-34, 24, 68, 44, 12);
      ctx.fill();
      ctx.stroke();

      // Ribbed waist hem
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.24;
      ctx.fillRect(-56, 74, 112, 18);
      ctx.globalAlpha = 1;

      ctx.restore();

      // Crisp outer torso ink border
      ctx.strokeStyle = ink;
      ctx.lineWidth = 7.5;
      ctx.stroke();

      // Hoodie collar + drawstrings
      ctx.strokeStyle = cardstock;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-14, -76);
      ctx.lineTo(-16, -34);
      ctx.moveTo(14, -76);
      ctx.lineTo(16, -30);
      ctx.stroke();

      ctx.fillStyle = accentColor;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(-16, -32, 5.5, 0, Math.PI * 2);
      ctx.arc(16, -28, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 4. Held 2D Prop (snapped to right hand)
    if (!isSidekick && heldItem !== 'none') {
      draw2DProp(ctx, heldItem, rightArm.endX, rightArm.endY, propAngle, strokeWidth, paperPass, palette);
    }

    // 5. Front arm (right)
    drawArm(shoulderX + 38, shoulderY + 12, rightArm, true);

    // 6. Expressive Head + Speech Viseme + Synced Headgear
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(pose.headTiltRad);

    ctx.beginPath();
    ctx.arc(0, 0, headRadius, 0, Math.PI * 2);
    if (paperPass) {
      ctx.fillStyle = cardstock;
      ctx.strokeStyle = cardstock;
      ctx.lineWidth = 26;
      ctx.fill();
      ctx.stroke();
      draw2DHeadgear(ctx, accessory, headRadius, true, isSidekick, palette);
    } else {
      const headGrad = ctx.createRadialGradient(-16, -18, 6, 0, 0, headRadius + 6);
      headGrad.addColorStop(0, shadeHex(skinColor, 0.25));
      headGrad.addColorStop(0.7, skinColor);
      headGrad.addColorStop(1, shadeHex(skinColor, -0.16));
      ctx.fillStyle = headGrad;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 7.5;
      ctx.stroke();

      const { speech } = pose;

      // Dynamic rosy cheeks
      if (speech.blushIntensity > 0.12) {
        ctx.fillStyle = `rgba(244, 63, 94, ${(0.34 * speech.blushIntensity).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(-30, 12, 11, 6.5, 0, 0, Math.PI * 2);
        ctx.ellipse(30, 12, 11, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expressive eyes
      const eyeY = -6;
      const eyeSpacing = 22;
      const gazeOffX = speech.gazeX * 4;
      const gazeOffY = speech.gazeY * 3;
      for (const ex of [-eyeSpacing, eyeSpacing]) {
        if (speech.blink) {
          ctx.strokeStyle = ink;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(ex - 10, eyeY + 2);
          ctx.quadraticCurveTo(ex, eyeY - 4, ex + 10, eyeY + 2);
          ctx.stroke();
        } else {
          const ry = emotion === 'shocked' ? 14 : 11.5 * (1 - speech.eyeSquint * 0.35);
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.ellipse(ex, eyeY, 10.5, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = ink;
          ctx.beginPath();
          ctx.arc(ex + gazeOffX, eyeY + gazeOffY, emotion === 'shocked' ? 4.2 : 5.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ex + gazeOffX + 2.5, eyeY + gazeOffY - 2.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Expressive eyebrows
      const browLift = -speech.eyebrowLift * 8;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5.5;
      if (emotion === 'dramatic' || emotion === 'epic' || speech.eyebrowLift < -0.25) {
        ctx.beginPath();
        ctx.moveTo(-34, -28 + browLift * 0.4);
        ctx.lineTo(-10, -20 - browLift * 0.3);
        ctx.moveTo(34, -28 + browLift * 0.4);
        ctx.lineTo(10, -20 - browLift * 0.3);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-eyeSpacing, -22 + browLift * 0.6, 11, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(eyeSpacing, -22 + browLift * 0.6, 11, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }

      // 5-viseme articulated cartoon mouth
      const mouthY = 23;
      if (speech.viseme === 'o_round') {
        ctx.fillStyle = '#241016';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.ellipse(0, mouthY, 11, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.ellipse(0, mouthY + 7, 6, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (speech.viseme === 'wide' || speech.viseme === 'smile_open') {
        ctx.fillStyle = '#241016';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(-20, mouthY - 10, 40, speech.viseme === 'wide' ? 22 : 18, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-15, mouthY - 8, 30, 6);
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.ellipse(0, mouthY + 6, 10, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (speech.viseme === 'half') {
        ctx.fillStyle = '#241016';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(-14, mouthY - 7, 28, 13, 6);
        ctx.fill();
        ctx.stroke();
      } else if (emotion === 'dramatic') {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(-16, mouthY + 4);
        ctx.quadraticCurveTo(0, mouthY - 4, 16, mouthY + 4);
        ctx.stroke();
      } else {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.arc(0, mouthY - 10, 18, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.stroke();
      }

      // Glossy sweat drop on shock/tension beats
      if (speech.sweatDrop) {
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(46, -34);
        ctx.quadraticCurveTo(56, -18, 46, -8);
        ctx.quadraticCurveTo(36, -18, 46, -34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      draw2DHeadgear(ctx, accessory, headRadius, false, isSidekick, palette);
    }
    ctx.restore();
  };

  // Pass 1: Tactile paper sticker cutout outline (Rick Clips v3 & Paper Stickman)
  if (paperBorder && kitStyle !== 'modern_stickman') {
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.36)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    drawCharacterPass(true);
    ctx.restore();
  }

  // Pass 2: Full ink & cel-shaded character illustration
  drawCharacterPass(false);

  // Comic callout badge (! / ? / ⚡) floating near head
  if (comicFxEnabled && pose.calloutSymbol && !isSidekick) {
    ctx.save();
    ctx.translate(headX + 82, headY - 74);
    ctx.fillStyle = accentColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-28, -32, 56, 56, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pose.calloutSymbol, 0, -2);
    ctx.restore();
  }

  // Pass 3: Subtle cardstock grain overlay clipped strictly onto opaque sticker pixels
  if (kitSpec.enablePaperGrain) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const grainPattern = ctx.createPattern(getPaperGrainCanvas(), 'repeat');
    if (grainPattern) {
      ctx.fillStyle = grainPattern;
      ctx.fillRect(-width, -height, width * 2, height * 2);
    }
    ctx.restore();
  }

  ctx.restore();
}
