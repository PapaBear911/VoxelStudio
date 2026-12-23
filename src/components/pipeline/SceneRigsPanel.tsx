import React, { useState } from 'react';
import { Dices, RotateCcw, Sparkles } from 'lucide-react';
import type {
  BiomeType,
  CameraChoreography,
  HouseStyle,
  MinecraftEquipmentType,
  RickClipsPoseClip,
  RobloxAccessory,
  RobloxAnimationClip,
  RobloxFaceStyle,
  ScultaStyle,
  VideoCompositionConfig,
  WeatherType,
} from '../../types/studio';
import { DEFAULT_RICK_CLIPS_KIT, RICK_CLIPS_CLIP_LABELS } from '../../engine/rickClipsKit';

interface SceneRigsPanelProps {
  config: VideoCompositionConfig;
  onChange: (updater: (prev: VideoCompositionConfig) => VideoCompositionConfig) => void;
  onResetPreset: () => void;
  onOpenCustomEnvModal: () => void;
  onClearCustomEnvironment: () => void;
}

type RigSection = 'roblox' | 'environment' | 'sculta' | 'assets' | 'weather';

const SHIRT_SWATCHES = ['#2563EB', '#DC2626', '#059669', '#D97706', '#7C3AED', '#0F172A'];
const SCULTA_SWATCHES = ['#38BDF8', '#F59E0B', '#A855F7', '#10B981', '#E2E8F0', '#F43F5E'];

export const SceneRigsPanel: React.FC<SceneRigsPanelProps> = ({
  config,
  onChange,
  onResetPreset,
  onOpenCustomEnvModal,
  onClearCustomEnvironment,
}) => {
  const [activeSection, setActiveSection] = useState<RigSection>('roblox');

  const sections: Array<{ id: RigSection; label: string }> = [
    { id: 'roblox', label: 'Roblox Rig' },
    { id: 'environment', label: 'Minecraft' },
    { id: 'sculta', label: 'Sculta' },
    { id: 'assets', label: 'Assets' },
    { id: 'weather', label: 'Weather' },
  ];

  return (
    <div className="flex h-full flex-col">
      {/* Sub-navigation for the 5 Rig Engines */}
      <div
        role="tablist"
        aria-label="3D Rig Categories"
        className="grid grid-cols-5 gap-1 border-b border-white/10 bg-[#0F1219] p-2"
      >
        {sections.map((sec) => (
          <button
            key={sec.id}
            type="button"
            role="tab"
            aria-selected={activeSection === sec.id}
            onClick={() => setActiveSection(sec.id)}
            className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap truncate px-1 ${
              activeSection === sec.id
                ? 'bg-amber-500 text-[#0B0D12]'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            {sec.label}
          </button>
        ))}
      </div>

      {/* Active Rig Controls */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {activeSection === 'roblox' && (
          <>
            <div>
              <h2 className="text-sm font-semibold text-white">Roblox Character Rig</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Articulated R15 humanoid driven deterministically by timeline frame.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="roblox-anim"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Action Animation Clip
                </label>
                <select
                  id="roblox-anim"
                  value={config.roblox.animation}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      roblox: { ...prev.roblox, animation: e.target.value as RobloxAnimationClip },
                    }))
                  }
                  className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="sword_swing">Sword Slash</option>
                  <option value="mine_swing">Pickaxe Mining</option>
                  <option value="point_callout">Point & Callout</option>
                  <option value="shield_block">Shield Brace Block</option>
                  <option value="shock_recoil">Shock Recoil Jolt</option>
                  <option value="inspect_item">Inspect Held Item</option>
                  <option value="victory_dance">Victory Dance</option>
                  <option value="run">Sprint Run</option>
                  <option value="walk">Village Walk</option>
                  <option value="jump">Power Jump</option>
                  <option value="wave">Creator Wave</option>
                  <option value="idle">Idle Stance</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="roblox-face"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Face Expression
                  </label>
                  <select
                    id="roblox-face"
                    value={config.roblox.face}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        roblox: { ...prev.roblox, face: e.target.value as RobloxFaceStyle },
                      }))
                    }
                    className="w-full rounded-md border border-white/12 bg-[#181D29] px-2.5 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="determined">Determined</option>
                    <option value="classic_smile">Classic Smile</option>
                    <option value="hero_visor">Hero Visor</option>
                    <option value="surprised">Surprised</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="roblox-accessory"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Head Gear
                  </label>
                  <select
                    id="roblox-accessory"
                    value={config.roblox.accessory}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        roblox: { ...prev.roblox, accessory: e.target.value as RobloxAccessory },
                      }))
                    }
                    className="w-full rounded-md border border-white/12 bg-[#181D29] px-2.5 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="crown">Gold Crown</option>
                    <option value="helmet">Knight Helmet</option>
                    <option value="cap">Creator Cap</option>
                    <option value="headphones">Studio Headphones</option>
                    <option value="none">None</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-white/10 pt-4 space-y-3">
                <h3 className="text-xs font-semibold text-slate-200">
                  Minecraft Equipment & Item Rigs
                </h3>
                <div>
                  <label
                    htmlFor="held-item"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Equipped Right-Hand Item
                  </label>
                  <select
                    id="held-item"
                    value={config.roblox.heldItem}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        roblox: {
                          ...prev.roblox,
                          heldItem: e.target.value as MinecraftEquipmentType,
                        },
                      }))
                    }
                    className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="diamond_sword">Diamond Sword</option>
                    <option value="netherite_pickaxe">Netherite Pickaxe</option>
                    <option value="enchanted_bow">Enchanted Bow</option>
                    <option value="redstone_torch">Redstone Torch</option>
                    <option value="oak_shield">Iron-Rimmed Shield</option>
                    <option value="golden_apple">Golden Apple</option>
                    <option value="none">Empty Hand</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="showcase-item"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Pedestal Showcase Item
                  </label>
                  <select
                    id="showcase-item"
                    value={config.roblox.showcaseItem}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        roblox: {
                          ...prev.roblox,
                          showcaseItem: e.target.value as MinecraftEquipmentType,
                        },
                      }))
                    }
                    className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  >
                    <option value="golden_apple">Golden Apple</option>
                    <option value="diamond_sword">Diamond Sword</option>
                    <option value="netherite_pickaxe">Netherite Pickaxe</option>
                    <option value="enchanted_bow">Enchanted Bow</option>
                    <option value="redstone_torch">Redstone Torch</option>
                    <option value="oak_shield">Iron-Rimmed Shield</option>
                    <option value="none">Hide Pedestal</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-white/10 pt-4">
                <span className="block text-xs font-medium text-slate-300 mb-2">
                  Jacket Color
                </span>
                <div className="flex items-center gap-2">
                  {SHIRT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Set jacket color ${hex}`}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          roblox: { ...prev.roblox, shirtColor: hex },
                        }))
                      }
                      className={`h-7 w-7 rounded-md border transition-transform ${
                        config.roblox.shirtColor === hex
                          ? 'border-amber-400 scale-110'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              {/* 2D Rick Clips v3 Animation Clip Kit Controls */}
              <div className="border-t border-white/10 pt-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-white">2D Rick Clips v3 Kit</h3>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        templateStyle:
                          (prev.templateStyle ?? 'voxel_3d') === 'rick_clips_2d_v3'
                            ? 'voxel_3d'
                            : 'rick_clips_2d_v3',
                        rickClips: prev.rickClips ?? DEFAULT_RICK_CLIPS_KIT,
                      }))
                    }
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                      (config.templateStyle ?? 'voxel_3d') === 'rick_clips_2d_v3'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                    }`}
                  >
                    {(config.templateStyle ?? 'voxel_3d') === 'rick_clips_2d_v3'
                      ? 'Active on Stage'
                      : 'Activate 2D Style'}
                  </button>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label htmlFor="rick-pose-clip" className="block text-xs font-medium text-slate-300 mb-1">
                      2D Cutout Pose Clip
                    </label>
                    <select
                      id="rick-pose-clip"
                      value={config.rickClips?.clip ?? DEFAULT_RICK_CLIPS_KIT.clip}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          templateStyle: 'rick_clips_2d_v3',
                          rickClips: {
                            ...(prev.rickClips ?? DEFAULT_RICK_CLIPS_KIT),
                            clip: e.target.value as RickClipsPoseClip,
                          },
                        }))
                      }
                      className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    >
                      {(Object.entries(RICK_CLIPS_CLIP_LABELS) as Array<[RickClipsPoseClip, string]>).map(
                        ([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="flex items-center gap-2 rounded-md border border-white/10 bg-[#181D29] px-2.5 py-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.rickClips?.paperBorder ?? true}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            rickClips: {
                              ...(prev.rickClips ?? DEFAULT_RICK_CLIPS_KIT),
                              paperBorder: e.target.checked,
                            },
                          }))
                        }
                        className="h-3.5 w-3.5 accent-amber-500"
                      />
                      <span>Paper Cutout</span>
                    </label>
                    <label className="flex items-center gap-2 rounded-md border border-white/10 bg-[#181D29] px-2.5 py-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.rickClips?.comicFxEnabled ?? true}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            rickClips: {
                              ...(prev.rickClips ?? DEFAULT_RICK_CLIPS_KIT),
                              comicFxEnabled: e.target.checked,
                            },
                          }))
                        }
                        className="h-3.5 w-3.5 accent-amber-500"
                      />
                      <span>Comic FX Bursts</span>
                    </label>
                    <label className="col-span-2 flex items-center gap-2 rounded-md border border-white/10 bg-[#181D29] px-2.5 py-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.rickClips?.secondaryCharacterEnabled ?? true}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            rickClips: {
                              ...(prev.rickClips ?? DEFAULT_RICK_CLIPS_KIT),
                              secondaryCharacterEnabled: e.target.checked,
                            },
                          }))
                        }
                        className="h-3.5 w-3.5 accent-amber-500"
                      />
                      <span>Show Reactive 2D Companion Cutout</span>
                    </label>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <label htmlFor="rick-cut-cadence" className="text-slate-300">
                        Snappy Camera Cut Cadence
                      </label>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {config.rickClips?.cutCadenceSec ?? 3}s
                      </span>
                    </div>
                    <input
                      id="rick-cut-cadence"
                      type="range"
                      min={2}
                      max={4}
                      step={0.5}
                      value={config.rickClips?.cutCadenceSec ?? 3}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          rickClips: {
                            ...(prev.rickClips ?? DEFAULT_RICK_CLIPS_KIT),
                            cutCadenceSec: Number(e.target.value),
                          },
                        }))
                      }
                      className="studio-slider w-full"
                    />
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {activeSection === 'environment' && (
          <>
            <div>
              <h2 className="text-sm font-semibold text-white">Minecraft Environment & Camera</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Procedural biome chunks, perimeter cliffs, and deterministic camera paths.
              </p>
            </div>

            <div className="space-y-4">
              {/* Custom Prompted 3D Environment Card */}
              <div className="rounded-md border border-amber-500/25 bg-[#151A25] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    Custom Prompted 3D Environment
                  </span>
                  {config.customEnvironment && (
                    <span className="font-mono text-[10px] text-emerald-400">ACTIVE</span>
                  )}
                </div>
                {config.customEnvironment ? (
                  <>
                    <p className="text-xs font-medium text-amber-300">
                      {config.customEnvironment.name}
                    </p>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      {config.customEnvironment.summary}
                    </p>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      {[
                        config.customEnvironment.palette.sky,
                        config.customEnvironment.palette.groundColors[0],
                        config.customEnvironment.palette.leaves[0],
                        config.customEnvironment.palette.ore,
                        config.customEnvironment.palette.water,
                      ].map((hex, i) => (
                        <span
                          key={`${hex}-${i}`}
                          className="h-4 w-4 rounded border border-white/20"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    Generate a bespoke 3D world palette, terrain, trees, cliffs, and glowing water via prompt.
                  </p>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onOpenCustomEnvModal}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-amber-500/15 border border-amber-500/40 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {config.customEnvironment
                        ? 'Prompt New 3D Environment'
                        : 'Prompt Custom 3D Environment'}
                    </span>
                  </button>
                  {config.customEnvironment && (
                    <button
                      type="button"
                      onClick={onClearCustomEnvironment}
                      className="rounded-md border border-white/12 bg-[#181D29] px-2.5 py-1.5 text-xs text-slate-300 hover:text-white whitespace-nowrap"
                    >
                      Revert
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="biome-select" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Biome Environment Rig
                </label>
                <select
                  id="biome-select"
                  value={config.biome}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      biome: e.target.value as BiomeType,
                      customEnvironment: null,
                    }))
                  }
                  className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="plains_village">Plains Village (Oak & Cobblestone)</option>
                  <option value="taiga_forest">Taiga Pine Forest</option>
                  <option value="sunset_mesa">Sunset Mesa Canyon</option>
                  <option value="snowy_peaks">Snowy Alpine Peaks</option>
                  <option value="nether_bastion">Nether Bastion</option>
                </select>
              </div>

              <div>
                <label htmlFor="camera-select" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Camera Choreography
                </label>
                <select
                  id="camera-select"
                  value={config.camera}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      camera: e.target.value as CameraChoreography,
                    }))
                  }
                  className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="orbit_hero">Hero Orbit Sweep</option>
                  <option value="dolly_push">Dramatic Dolly Push</option>
                  <option value="crane_reveal">Crane Sky Reveal</option>
                  <option value="action_low">Low-Angle Action</option>
                  <option value="isometric_pan">Isometric World Pan</option>
                </select>
              </div>

              <div className="border-t border-white/10 pt-4 space-y-3">
                <div>
                  <label htmlFor="comp-title-input" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Composition Title
                  </label>
                  <input
                    id="comp-title-input"
                    type="text"
                    value={config.title}
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="block text-xs font-medium text-slate-300 mb-1.5">
                      Frame Rate (FPS)
                    </span>
                    <div
                      role="group"
                      aria-label="Composition Frame Rate"
                      className="grid grid-cols-2 gap-1 rounded-md border border-white/10 bg-[#141822] p-0.5"
                    >
                      {([30, 60] as const).map((fpsOption) => (
                        <button
                          key={fpsOption}
                          type="button"
                          aria-pressed={config.fps === fpsOption}
                          onClick={() =>
                            onChange((prev) => {
                              if (prev.fps === fpsOption) return prev;
                              const scale = fpsOption / prev.fps;
                              return {
                                ...prev,
                                fps: fpsOption,
                                durationInFrames: Math.max(60, Math.round(prev.durationInFrames * scale)),
                                wordTimings: prev.wordTimings.map((w) => ({
                                  ...w,
                                  startFrame: Math.round(w.startFrame * scale),
                                  endFrame: Math.max(
                                    Math.round(w.startFrame * scale) + 2,
                                    Math.round(w.endFrame * scale)
                                  ),
                                })),
                              };
                            })
                          }
                          className={`rounded py-1.5 font-mono text-xs font-semibold transition-colors ${
                            config.fps === fpsOption
                              ? 'bg-amber-500 text-[#0B0D12]'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {fpsOption} fps
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col justify-end">
                    <button
                      type="button"
                      onClick={onResetPreset}
                      className="flex h-[34px] items-center justify-center gap-1.5 rounded-md border border-white/12 bg-[#181D29] px-3 text-xs font-medium text-slate-200 hover:border-amber-500/50 hover:text-white transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Preset</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="seed-input" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Deterministic World Seed
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="seed-input"
                      type="number"
                      value={config.seed}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!Number.isNaN(val)) {
                          onChange((prev) => ({ ...prev, seed: Math.abs(val) % 999999 }));
                        }
                      }}
                      className="flex-1 rounded-md border border-white/12 bg-[#181D29] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          seed: ((prev.seed * 1664525 + 1013904223) >>> 0) % 99999,
                        }))
                      }
                      className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <Dices className="h-3.5 w-3.5" />
                      <span>Next Seed</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {activeSection === 'sculta' && (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">Sculta Procedural Sculpt Rig</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Beveled extruded and lathed sculptural geometry synced to frame.
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.sculta.enabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      sculta: { ...prev.sculta, enabled: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-amber-500"
                />
                <span>Active</span>
              </label>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="sculta-style" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Sculpt Archetype
                </label>
                <select
                  id="sculta-style"
                  value={config.sculta.style}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      sculta: { ...prev.sculta, style: e.target.value as ScultaStyle },
                    }))
                  }
                  className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="crystal_monolith">Twisted Crystal Monolith</option>
                  <option value="carved_totem">Carved Winged Totem</option>
                  <option value="voxel_arch">Keystone Voxel Archway</option>
                  <option value="trophy_pedestal">Lathed Trophy Chalice</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="sculta-twist" className="text-slate-300">
                    Helical Twist
                  </label>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {Math.round(config.sculta.twist * 100)}%
                  </span>
                </div>
                <input
                  id="sculta-twist"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={config.sculta.twist}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      sculta: { ...prev.sculta, twist: Number(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="sculta-bevel" className="text-slate-300">
                    Edge Bevel Depth
                  </label>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {Math.round(config.sculta.bevel * 100)}%
                  </span>
                </div>
                <input
                  id="sculta-bevel"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={config.sculta.bevel}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      sculta: { ...prev.sculta, bevel: Number(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="sculta-metal" className="text-slate-300">
                    Surface Metalness
                  </label>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {Math.round(config.sculta.metalness * 100)}%
                  </span>
                </div>
                <input
                  id="sculta-metal"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={config.sculta.metalness}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      sculta: { ...prev.sculta, metalness: Number(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-300 mb-2">
                  Sculpt Material Tint
                </span>
                <div className="flex items-center gap-2">
                  {SCULTA_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Set Sculta color ${hex}`}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          sculta: { ...prev.sculta, color: hex },
                        }))
                      }
                      className={`h-7 w-7 rounded-md border transition-transform ${
                        config.sculta.color === hex
                          ? 'border-amber-400 scale-110'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {activeSection === 'assets' && (
          <>
            <div>
              <h2 className="text-sm font-semibold text-white">Houses, Animals & Props</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Toggle articulated companions, architectural structures, and animated props.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="house-style" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Architectural Structure
                </label>
                <select
                  id="house-style"
                  value={config.worldAssets.houseStyle}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      worldAssets: {
                        ...prev.worldAssets,
                        houseStyle: e.target.value as HouseStyle,
                      },
                    }))
                  }
                  className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="oak_cottage">Oak Timber Cottage (with Chimney Smoke)</option>
                  <option value="modern_villa">Modern Cantilevered Voxel Villa</option>
                  <option value="none">Open Wilderness (No House)</option>
                </select>
              </div>

              <div className="border-t border-white/10 pt-3">
                <h3 className="text-xs font-semibold text-slate-200 mb-2.5">Animated Animals</h3>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['wolf', 'Tamed Wolf'],
                      ['sheep', 'Grazing Sheep'],
                      ['chicken', 'Village Chicken'],
                      ['parrot', 'Circling Parrot'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 rounded-md border border-white/10 bg-[#181D29] px-3 py-2 text-xs text-slate-200 cursor-pointer hover:border-white/20"
                    >
                      <input
                        type="checkbox"
                        checked={config.worldAssets.animals[key]}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            worldAssets: {
                              ...prev.worldAssets,
                              animals: {
                                ...prev.worldAssets.animals,
                                [key]: e.target.checked,
                              },
                            },
                          }))
                        }
                        className="h-3.5 w-3.5 accent-amber-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-white/10 pt-3">
                <h3 className="text-xs font-semibold text-slate-200 mb-2.5">Interactive Scene Props</h3>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['campfire', 'Lit Campfire'],
                      ['chest', 'Treasure Chest'],
                      ['minecart', 'Rail Minecart'],
                      ['lantern', 'Timber Lantern'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 rounded-md border border-white/10 bg-[#181D29] px-3 py-2 text-xs text-slate-200 cursor-pointer hover:border-white/20"
                    >
                      <input
                        type="checkbox"
                        checked={config.worldAssets.props[key]}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            worldAssets: {
                              ...prev.worldAssets,
                              props: {
                                ...prev.worldAssets.props,
                                [key]: e.target.checked,
                              },
                            },
                          }))
                        }
                        className="h-3.5 w-3.5 accent-amber-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-white/10 pt-3">
                <h3 className="text-xs font-semibold text-slate-200 mb-2">
                  2D Companion Character Rig
                </h3>
                <label className="flex items-center justify-between rounded-md border border-white/10 bg-[#181D29] px-3 py-2 text-xs text-slate-200 cursor-pointer hover:border-white/20">
                  <span>Show Depth-Tested 2D Companion ({config.worldAssets.companion2D?.name ?? 'Pixel Guide 2D'})</span>
                  <input
                    type="checkbox"
                    checked={config.worldAssets.companion2D?.enabled ?? true}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        worldAssets: {
                          ...prev.worldAssets,
                          companion2D: {
                            name: prev.worldAssets.companion2D?.name ?? 'Pixel Guide 2D',
                            position: prev.worldAssets.companion2D?.position ?? [-1.65, 0, 0.45],
                            ghost: prev.worldAssets.companion2D?.ghost ?? false,
                            accentColor: prev.worldAssets.companion2D?.accentColor ?? '#10B981',
                            enabled: e.target.checked,
                          },
                        },
                      }))
                    }
                    className="h-3.5 w-3.5 accent-amber-500"
                  />
                </label>
              </div>
            </div>
          </>
        )}

        {activeSection === 'weather' && (
          <>
            <div>
              <h2 className="text-sm font-semibold text-white">Deterministic Weather Rig</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Analytical particle wrap and lightning keyframes repeatable on every frame.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="weather-type" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Weather Preset
                </label>
                <select
                  id="weather-type"
                  value={config.weather.type}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      weather: {
                        ...prev.weather,
                        type: e.target.value as WeatherType,
                        lightningEnabled: e.target.value === 'rain_storm',
                      },
                    }))
                  }
                  className="w-full rounded-md border border-white/12 bg-[#181D29] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="golden_hour">Golden Hour Sunlight</option>
                  <option value="rain_storm">Heavy Rain & Lightning Storm</option>
                  <option value="snow_blizzard">Alpine Snow Blizzard</option>
                  <option value="neon_dusk">Twilight Fireflies Dusk</option>
                  <option value="sandstorm">Desert Sandstorm</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="weather-intensity" className="text-slate-300">
                    Particle Density
                  </label>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {Math.round(config.weather.intensity * 100)}%
                  </span>
                </div>
                <input
                  id="weather-intensity"
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={config.weather.intensity}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      weather: { ...prev.weather, intensity: Number(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="weather-wind" className="text-slate-300">
                    Wind Velocity
                  </label>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {Math.round(config.weather.windSpeed * 100)}%
                  </span>
                </div>
                <input
                  id="weather-wind"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={config.weather.windSpeed}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      weather: { ...prev.weather, windSpeed: Number(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="weather-clouds" className="text-slate-300">
                    Voxel Cloud Coverage
                  </label>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {Math.round(config.weather.cloudCoverage * 100)}%
                  </span>
                </div>
                <input
                  id="weather-clouds"
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={config.weather.cloudCoverage}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      weather: { ...prev.weather, cloudCoverage: Number(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              {config.weather.type === 'rain_storm' && (
                <label className="flex items-center gap-2 rounded-md border border-white/10 bg-[#181D29] px-3 py-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.weather.lightningEnabled}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        weather: { ...prev.weather, lightningEnabled: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-amber-500"
                  />
                  <span>Enable Deterministic Lightning Flashes</span>
                </label>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
