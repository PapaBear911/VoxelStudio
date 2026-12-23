import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { RobloxCharacterConfig, VoiceEmotion, WordTiming } from '../../types/studio';
import {
  computeHandObjectPhysics,
  computeRobloxPose,
  computeSpeechExpression,
} from '../../engine/deterministicKinematics';
import { healRobloxPose } from '../../engine/rigAutoEngine';
import {
  getRobloxArmorMetalTextureSet,
  getRobloxBackpackTextureSet,
  getRobloxBootTextureSet,
  getRobloxFaceTexture,
  getRobloxHeadHairTextures,
  getRobloxPantsTextureSet,
  getRobloxShirtTextureSet,
  getRobloxSkinTextureSet,
  getRobloxSleeveTextureSet,
  type PbrTextureSet,
} from '../shared/proceduralTextures';
import { ContactShadow } from '../shared/ContactShadow';
import { MinecraftEquipmentRig } from '../environment/MinecraftEquipmentRig';

interface RobloxRigProps {
  config: RobloxCharacterConfig;
  wordTimings: WordTiming[];
  emotion: VoiceEmotion;
  exaggeration: number;
  frame: number;
  fps: number;
  position?: [number, number, number];
}

interface ArticulatedLegProps {
  hipX: number;
  hipRotX: number;
  kneeRotX: number;
  pantsSet: PbrTextureSet;
  bootSet: PbrTextureSet;
}

const ArticulatedLeg: React.FC<ArticulatedLegProps> = ({
  hipX,
  hipRotX,
  kneeRotX,
  pantsSet,
  bootSet,
}) => (
  <group position={[hipX, 1.05, 0]} rotation={[hipRotX, 0, 0]}>
    <mesh position={[0, -0.24, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.46, 0.48, 0.48]} />
      <meshStandardMaterial
        map={pantsSet.map}
        bumpMap={pantsSet.bumpMap}
        bumpScale={0.022}
        color="#FFFFFF"
        roughness={0.82}
        metalness={0.04}
      />
    </mesh>
    <group position={[0, -0.48, 0]} rotation={[kneeRotX, 0, 0]}>
      <mesh position={[0, -0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.43, 0.44, 0.45]} />
        <meshStandardMaterial
          map={pantsSet.map}
          bumpMap={pantsSet.bumpMap}
          bumpScale={0.022}
          color="#FFFFFF"
          roughness={0.8}
          metalness={0.05}
        />
      </mesh>
      <mesh position={[0, -0.45, 0.05]} castShadow receiveShadow>
        <boxGeometry args={[0.49, 0.24, 0.56]} />
        <meshStandardMaterial
          map={bootSet.map}
          bumpMap={bootSet.bumpMap}
          bumpScale={0.028}
          roughnessMap={bootSet.roughnessMap}
          color="#FFFFFF"
          roughness={0.85}
          metalness={0.18}
        />
      </mesh>
    </group>
  </group>
);

/**
 * Multi-Joint Articulated Roblox R15 Character Rig grounded at y = 0.
 * Full PBR material library across every body part: 512x512 studio facial textures,
 * sculpted voxel hair & skin maps, woven tactical jacket with bump+roughness,
 * reinforced sleeves, diagonal-twill cargo pants, pebbled leather boots,
 * brushed metallic armor pauldrons, ripstop backpack, and mass-compensated equipment physics.
 */
export const RobloxRig: React.FC<RobloxRigProps> = ({
  config,
  wordTimings,
  emotion,
  exaggeration,
  frame,
  fps,
  position = [0, 0, 0],
}) => {
  const rawPose = computeRobloxPose(config.animation, frame, fps);
  const { pose } = healRobloxPose(rawPose);
  const speech = computeSpeechExpression(wordTimings, frame, fps, emotion, exaggeration);
  const handPhysics = computeHandObjectPhysics(config.heldItem, config.animation, frame, fps, emotion);

  const faceTex = useMemo(
    () =>
      getRobloxFaceTexture(config.face, config.skinColor, emotion, speech.viseme, speech.blink, {
        eyebrowLift: speech.eyebrowLift,
        eyeSquint: speech.eyeSquint,
        gazeX: speech.gazeX + handPhysics.lookAtYawY * 0.6,
        gazeY: speech.gazeY - handPhysics.lookAtPitchX * 0.5,
        blushIntensity: speech.blushIntensity,
        sweatDrop: speech.sweatDrop,
      }),
    [
      config.face,
      config.skinColor,
      emotion,
      speech.viseme,
      speech.blink,
      speech.eyebrowLift,
      speech.eyeSquint,
      speech.gazeX,
      speech.gazeY,
      speech.blushIntensity,
      speech.sweatDrop,
      handPhysics.lookAtPitchX,
      handPhysics.lookAtYawY,
    ]
  );

  const shirtSet = useMemo(() => getRobloxShirtTextureSet(config.shirtColor), [config.shirtColor]);
  const sleeveSet = useMemo(() => getRobloxSleeveTextureSet(config.shirtColor), [config.shirtColor]);
  const pantsSet = useMemo(() => getRobloxPantsTextureSet(config.pantsColor), [config.pantsColor]);
  const skinSet = useMemo(() => getRobloxSkinTextureSet(config.skinColor), [config.skinColor]);
  const hairSet = useMemo(() => getRobloxHeadHairTextures(config.skinColor), [config.skinColor]);
  const bootSet = useMemo(() => getRobloxBootTextureSet(), []);
  const armorSet = useMemo(() => getRobloxArmorMetalTextureSet('#334155', '#F59E0B'), []);
  const goldArmorSet = useMemo(() => getRobloxArmorMetalTextureSet('#D97706', '#FEF08A'), []);
  const capClothSet = useMemo(() => getRobloxSleeveTextureSet('#DC2626'), []);
  const backpackSet = useMemo(() => getRobloxBackpackTextureSet(), []);

  // Showcase pedestal item rotation (purely deterministic from frame)
  const showcaseRotY = (frame / Math.max(1, fps)) * 1.4;
  const showcaseBobY = 1.18 + Math.sin((frame / Math.max(1, fps)) * 3.1) * 0.14;
  const squashXZ = 1 / Math.sqrt(Math.max(0.85, pose.squashY));

  return (
    <group position={position}>
      {/* Contact Shadow grounded flush above terrain */}
      <ContactShadow
        radius={1.08}
        opacity={Math.max(0.18, 0.58 - pose.rootY * 0.25 + pose.footPlantImpulse * 0.12)}
        yOffset={0.025}
      />

      {/* Character Articulated Root with squash-and-stretch anticipation */}
      <group
        position={[0, Math.max(0, pose.rootY), 0]}
        rotation={[0, pose.rootRotY, 0]}
        scale={[squashXZ, pose.squashY, squashXZ]}
      >
        <ArticulatedLeg
          hipX={-0.27}
          hipRotX={pose.leftLegX}
          kneeRotX={pose.leftKneeX}
          pantsSet={pantsSet}
          bootSet={bootSet}
        />
        <ArticulatedLeg
          hipX={0.27}
          hipRotX={pose.rightLegX}
          kneeRotX={pose.rightKneeX}
          pantsSet={pantsSet}
          bootSet={bootSet}
        />

        {/* Upper Body (pivoted at waist y = 1.08 with Object-to-Character recoil coupling) */}
        <group
          position={[0, 1.08, 0]}
          rotation={[
            pose.torsoRotX + handPhysics.bodyRecoilX,
            pose.torsoRotY,
            pose.torsoRotZ + handPhysics.bodyRecoilZ,
          ]}
        >
          {/* Woven Tactical Jacket Torso with Albedo + Bump + Roughness */}
          <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.04, 1.08, 0.54]} />
            <meshStandardMaterial
              map={shirtSet.map}
              bumpMap={shirtSet.bumpMap}
              bumpScale={0.026}
              roughnessMap={shirtSet.roughnessMap}
              color="#FFFFFF"
              roughness={0.95}
              metalness={0.16}
            />
          </mesh>

          {/* Brushed Metallic Shoulder Pauldrons with Rivets & Hazard Trim */}
          <mesh position={[-0.64, 0.94 + pose.shoulderLeftY, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.3, 0.26, 0.58]} />
            <meshStandardMaterial
              map={armorSet.map}
              bumpMap={armorSet.bumpMap}
              bumpScale={0.028}
              roughnessMap={armorSet.roughnessMap}
              color="#FFFFFF"
              roughness={0.7}
              metalness={0.76}
            />
          </mesh>
          <mesh position={[0.64, 0.94 + pose.shoulderRightY, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.3, 0.26, 0.58]} />
            <meshStandardMaterial
              map={armorSet.map}
              bumpMap={armorSet.bumpMap}
              bumpScale={0.028}
              roughnessMap={armorSet.roughnessMap}
              color="#FFFFFF"
              roughness={0.7}
              metalness={0.76}
            />
          </mesh>

          {/* Ripstop Canvas Backpack + Brushed Brass Clasp */}
          <mesh position={[0, 0.58, -0.38]} castShadow receiveShadow>
            <boxGeometry args={[0.66, 0.72, 0.26]} />
            <meshStandardMaterial
              map={backpackSet.map}
              bumpMap={backpackSet.bumpMap}
              bumpScale={0.024}
              color="#FFFFFF"
              roughness={0.82}
              metalness={0.08}
            />
          </mesh>
          <mesh position={[0, 0.76, -0.52]} castShadow>
            <boxGeometry args={[0.44, 0.16, 0.06]} />
            <meshStandardMaterial
              map={goldArmorSet.map}
              bumpMap={goldArmorSet.bumpMap}
              bumpScale={0.02}
              color="#FFFFFF"
              roughness={0.28}
              metalness={0.86}
            />
          </mesh>

          {/* Head Assembly (pivoted at neck y = 1.12, speech nod + object tracking) */}
          <group
            position={[0, 1.12, 0]}
            rotation={[
              pose.headRotX + speech.headNodX + handPhysics.lookAtPitchX,
              pose.headRotY + handPhysics.lookAtYawY,
              speech.headTiltZ,
            ]}
          >
            {/* Neck Peg */}
            <mesh position={[0, 0.04, 0]}>
              <cylinderGeometry args={[0.2, 0.22, 0.12, 12]} />
              <meshStandardMaterial
                map={skinSet.map}
                color="#FFFFFF"
                roughness={0.62}
                metalness={0.02}
              />
            </mesh>
            {/* Multi-Face Textured Roblox Head (Sideburns/Ears + Hair Top/Back + Sculpted Skin Front) */}
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.76, 0.76, 0.76]} />
              <meshStandardMaterial
                attach="material-0"
                map={hairSet.side}
                bumpMap={hairSet.bump}
                bumpScale={0.014}
                color="#FFFFFF"
                roughness={0.62}
                metalness={0.04}
              />
              <meshStandardMaterial
                attach="material-1"
                map={hairSet.side}
                bumpMap={hairSet.bump}
                bumpScale={0.014}
                color="#FFFFFF"
                roughness={0.62}
                metalness={0.04}
              />
              <meshStandardMaterial
                attach="material-2"
                map={hairSet.top}
                bumpMap={hairSet.bump}
                bumpScale={0.02}
                color="#FFFFFF"
                roughness={0.58}
                metalness={0.06}
              />
              <meshStandardMaterial
                attach="material-3"
                map={skinSet.map}
                color="#FFFFFF"
                roughness={0.64}
                metalness={0.02}
              />
              <meshStandardMaterial
                attach="material-4"
                map={skinSet.map}
                bumpMap={skinSet.bumpMap}
                bumpScale={0.008}
                color="#FFFFFF"
                roughness={0.56}
                metalness={0.02}
              />
              <meshStandardMaterial
                attach="material-5"
                map={hairSet.back}
                bumpMap={hairSet.bump}
                bumpScale={0.02}
                color="#FFFFFF"
                roughness={0.58}
                metalness={0.06}
              />
            </mesh>

            {/* 512x512 Studio Face Plate offset by 0.008 with depthWrite=false + renderOrder=1 */}
            <mesh position={[0, 0.42, 0.388]} renderOrder={1}>
              <planeGeometry args={[0.72, 0.72]} />
              <meshStandardMaterial
                map={faceTex}
                color="#FFFFFF"
                roughness={0.44}
                metalness={0.02}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-1}
              />
            </mesh>

            {/* Head Accessories with Brushed Metal / Woven Fabric PBR Maps */}
            {config.accessory === 'crown' && (
              <group position={[0, 0.84, 0]}>
                <mesh castShadow>
                  <boxGeometry args={[0.8, 0.16, 0.8]} />
                  <meshStandardMaterial
                    map={goldArmorSet.map}
                    bumpMap={goldArmorSet.bumpMap}
                    bumpScale={0.025}
                    roughnessMap={goldArmorSet.roughnessMap}
                    color="#FFFFFF"
                    roughness={0.52}
                    metalness={0.92}
                  />
                </mesh>
                <mesh position={[-0.28, 0.16, 0.32]} castShadow>
                  <boxGeometry args={[0.16, 0.2, 0.14]} />
                  <meshStandardMaterial
                    map={goldArmorSet.map}
                    color="#FFFFFF"
                    roughness={0.22}
                    metalness={0.92}
                  />
                </mesh>
                <mesh position={[0, 0.2, 0.32]} castShadow>
                  <boxGeometry args={[0.18, 0.28, 0.14]} />
                  <meshStandardMaterial
                    map={goldArmorSet.map}
                    color="#FFFFFF"
                    roughness={0.2}
                    metalness={0.92}
                  />
                </mesh>
                <mesh position={[0.28, 0.16, 0.32]} castShadow>
                  <boxGeometry args={[0.16, 0.2, 0.14]} />
                  <meshStandardMaterial
                    map={goldArmorSet.map}
                    color="#FFFFFF"
                    roughness={0.22}
                    metalness={0.92}
                  />
                </mesh>
                <mesh position={[0, 0.12, 0.41]}>
                  <boxGeometry args={[0.12, 0.12, 0.06]} />
                  <meshStandardMaterial
                    color="#38BDF8"
                    emissive="#0284C7"
                    emissiveIntensity={0.55}
                    roughness={0.08}
                    metalness={0.75}
                  />
                </mesh>
              </group>
            )}

            {config.accessory === 'helmet' && (
              <group position={[0, 0.56, 0]}>
                <mesh position={[0, 0.24, 0]} castShadow>
                  <boxGeometry args={[0.88, 0.36, 0.88]} />
                  <meshStandardMaterial
                    map={armorSet.map}
                    bumpMap={armorSet.bumpMap}
                    bumpScale={0.03}
                    roughnessMap={armorSet.roughnessMap}
                    color="#FFFFFF"
                    roughness={0.62}
                    metalness={0.84}
                  />
                </mesh>
                <mesh position={[0, 0.44, 0]} castShadow>
                  <boxGeometry args={[0.2, 0.14, 0.94]} />
                  <meshStandardMaterial
                    map={goldArmorSet.map}
                    color="#FFFFFF"
                    roughness={0.25}
                    metalness={0.88}
                  />
                </mesh>
                <mesh position={[0, 0.14, 0.44]}>
                  <boxGeometry args={[0.72, 0.12, 0.06]} />
                  <meshStandardMaterial
                    color="#38BDF8"
                    emissive="#38BDF8"
                    emissiveIntensity={0.6}
                    roughness={0.12}
                    metalness={0.4}
                  />
                </mesh>
              </group>
            )}

            {config.accessory === 'cap' && (
              <group position={[0, 0.78, 0]}>
                <mesh castShadow>
                  <boxGeometry args={[0.82, 0.22, 0.82]} />
                  <meshStandardMaterial
                    map={capClothSet.map}
                    bumpMap={capClothSet.bumpMap}
                    bumpScale={0.02}
                    color="#FFFFFF"
                    roughness={0.86}
                    metalness={0.04}
                  />
                </mesh>
                <mesh position={[0, -0.06, 0.52]} castShadow>
                  <boxGeometry args={[0.78, 0.08, 0.36]} />
                  <meshStandardMaterial color="#991B1B" roughness={0.82} />
                </mesh>
              </group>
            )}

            {config.accessory === 'headphones' && (
              <group position={[0, 0.46, 0]}>
                <mesh position={[0, 0.4, 0]} castShadow>
                  <boxGeometry args={[0.88, 0.1, 0.16]} />
                  <meshStandardMaterial
                    map={armorSet.map}
                    color="#FFFFFF"
                    roughness={0.35}
                    metalness={0.65}
                  />
                </mesh>
                <mesh position={[-0.45, 0.02, 0]} castShadow>
                  <boxGeometry args={[0.16, 0.34, 0.32]} />
                  <meshStandardMaterial
                    map={goldArmorSet.map}
                    bumpMap={goldArmorSet.bumpMap}
                    bumpScale={0.02}
                    color="#FFFFFF"
                    roughness={0.28}
                    metalness={0.78}
                  />
                </mesh>
                <mesh position={[0.45, 0.02, 0]} castShadow>
                  <boxGeometry args={[0.16, 0.34, 0.32]} />
                  <meshStandardMaterial
                    map={goldArmorSet.map}
                    bumpMap={goldArmorSet.bumpMap}
                    bumpScale={0.02}
                    color="#FFFFFF"
                    roughness={0.28}
                    metalness={0.78}
                  />
                </mesh>
              </group>
            )}
          </group>

          {/* Left Arm: Shoulder -> Woven Upper Sleeve -> Elbow Pivot -> Reinforced Forearm -> Textured Hand */}
          <group
            position={[-0.75, 0.9 + pose.shoulderLeftY, 0]}
            rotation={[
              pose.leftArmX - speech.armGestureBoost,
              0,
              pose.leftArmZ - speech.armGestureBoost * 0.45,
            ]}
          >
            <mesh position={[0, -0.22, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.42, 0.44, 0.44]} />
              <meshStandardMaterial
                map={sleeveSet.map}
                bumpMap={sleeveSet.bumpMap}
                bumpScale={0.02}
                color="#FFFFFF"
                roughness={0.78}
                metalness={0.04}
              />
            </mesh>
            <group position={[0, -0.44, 0]} rotation={[pose.leftForearmX, 0, 0]}>
              <mesh position={[0, -0.18, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.38, 0.36, 0.4]} />
                <meshStandardMaterial
                  map={sleeveSet.map}
                  bumpMap={sleeveSet.bumpMap}
                  bumpScale={0.02}
                  color="#FFFFFF"
                  roughness={0.76}
                  metalness={0.05}
                />
              </mesh>
              <group position={[0, -0.36, 0]} rotation={[pose.leftWristX, 0, 0]}>
                <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
                  <boxGeometry args={[0.36, 0.22, 0.36]} />
                  <meshStandardMaterial
                    map={skinSet.map}
                    bumpMap={skinSet.bumpMap}
                    bumpScale={0.01}
                    color="#FFFFFF"
                    roughness={0.58}
                    metalness={0.02}
                  />
                </mesh>
              </group>
            </group>
          </group>

          {/* Right Arm: Shoulder -> Woven Upper Sleeve -> Elbow Pivot -> Forearm -> Physics Hand Socket */}
          <group
            position={[0.75, 0.9 + pose.shoulderRightY, 0]}
            rotation={[pose.rightArmX - speech.armGestureBoost * 0.35, 0, pose.rightArmZ]}
          >
            <mesh position={[0, -0.22, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.42, 0.44, 0.44]} />
              <meshStandardMaterial
                map={sleeveSet.map}
                bumpMap={sleeveSet.bumpMap}
                bumpScale={0.02}
                color="#FFFFFF"
                roughness={0.78}
                metalness={0.04}
              />
            </mesh>
            <group position={[0, -0.44, 0]} rotation={[pose.rightForearmX, 0, 0]}>
              <mesh position={[0, -0.18, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.38, 0.36, 0.4]} />
                <meshStandardMaterial
                  map={sleeveSet.map}
                  bumpMap={sleeveSet.bumpMap}
                  bumpScale={0.02}
                  color="#FFFFFF"
                  roughness={0.76}
                  metalness={0.05}
                />
              </mesh>
              <group
                position={[0, -0.36, 0]}
                rotation={[
                  pose.rightWristX + handPhysics.wristTiltX,
                  0,
                  pose.rightWristZ + handPhysics.wristTiltZ,
                ]}
              >
                <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
                  <boxGeometry args={[0.36, 0.22, 0.36]} />
                  <meshStandardMaterial
                    map={skinSet.map}
                    bumpMap={skinSet.bumpMap}
                    bumpScale={0.01}
                    color="#FFFFFF"
                    roughness={0.58}
                    metalness={0.02}
                  />
                </mesh>
                {handPhysics.hasItem && (
                  <mesh
                    position={[-0.14, -0.12, 0.14]}
                    rotation={[0.25 * handPhysics.gripStrength, 0, 0]}
                  >
                    <boxGeometry args={[0.12, 0.12, 0.18]} />
                    <meshStandardMaterial
                      map={skinSet.map}
                      color="#FFFFFF"
                      roughness={0.55}
                    />
                  </mesh>
                )}

                {/* Hand-to-Object Socket with Mass Inertia Lag & Impact Impulse */}
                <group
                  position={[
                    handPhysics.socketOffset[0],
                    handPhysics.socketOffset[1] + 0.24,
                    handPhysics.socketOffset[2],
                  ]}
                  rotation={[Math.PI * 0.46 + handPhysics.massInertiaLagRad, 0, 0]}
                >
                  <MinecraftEquipmentRig type={config.heldItem} scale={1.15} />
                  {handPhysics.impactImpulse > 0.5 && (
                    <mesh position={[0, 0.65, 0]} rotation={[0, 0, Math.PI * 0.25]} renderOrder={2}>
                      <ringGeometry args={[0.42, 0.68, 16, 1, 0, Math.PI * 1.15]} />
                      <meshBasicMaterial
                        color={config.heldItem === 'oak_shield' ? '#38BDF8' : '#FDE047'}
                        transparent
                        opacity={Math.min(0.85, handPhysics.impactImpulse * 0.8)}
                        depthWrite={false}
                        side={THREE.DoubleSide}
                      />
                    </mesh>
                  )}
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>

      {/* Floating Deterministic Showcase Equipment Pedestal beside Hero */}
      {config.showcaseItem !== 'none' && (
        <group position={[-2.15, 0, 0.65]}>
          <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.56, 0.92]} />
            <meshStandardMaterial
              map={armorSet.map}
              bumpMap={armorSet.bumpMap}
              bumpScale={0.025}
              color="#FFFFFF"
              roughness={0.78}
              metalness={0.22}
            />
          </mesh>
          <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.76, 0.1, 0.76]} />
            <meshStandardMaterial
              map={goldArmorSet.map}
              color="#FFFFFF"
              roughness={0.26}
              metalness={0.86}
            />
          </mesh>
          <group position={[0, showcaseBobY, 0]} rotation={[0, showcaseRotY, 0.18]}>
            <MinecraftEquipmentRig type={config.showcaseItem} scale={0.92} />
          </group>
        </group>
      )}
    </group>
  );
};
