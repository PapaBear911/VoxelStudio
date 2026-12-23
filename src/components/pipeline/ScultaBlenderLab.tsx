import React, { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  Box,
  CheckCircle2,
  Code2,
  Cpu,
  Download,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  Compiled3DAsset,
  ModelingCapabilities,
  VideoCompositionConfig,
} from '../../types/studio';

interface ModelingPresetClient {
  id: string;
  name: string;
  category: string;
  description: string;
  scultaCode: string;
  blenderPython: string;
}

interface ScultaBlenderLabProps {
  config: VideoCompositionConfig;
  onBindGlbToStage: (asset: Compiled3DAsset) => void;
  onClearStageGlb: () => void;
}

const GlbTurntableMesh: React.FC<{ glbUrl: string; angle: number }> = ({ glbUrl, angle }) => {
  const [group, setGroup] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loaded: THREE.Group | null = null;
    const loader = new GLTFLoader();
    loader.load(
      glbUrl,
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene.clone(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(0.01, size.x, size.y, size.z);
        root.scale.setScalar(2.1 / maxDim);
        const scaledBox = new THREE.Box3().setFromObject(root);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);
        root.position.set(-center.x, -scaledBox.min.y - 0.85, -center.z);
        loaded = root;
        setGroup(root);
      },
      undefined,
      () => {
        if (!cancelled) setGroup(null);
      }
    );
    return () => {
      cancelled = true;
      if (loaded) {
        loaded.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.geometry?.dispose();
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) m?.dispose();
          }
        });
      }
    };
  }, [glbUrl]);

  if (!group) return null;
  return (
    <group rotation={[0, angle, 0]}>
      <primitive object={group} />
    </group>
  );
};

export const ScultaBlenderLab: React.FC<ScultaBlenderLabProps> = ({
  config,
  onBindGlbToStage,
  onClearStageGlb,
}) => {
  const [capabilities, setCapabilities] = useState<ModelingCapabilities | null>(null);
  const [presets, setPresets] = useState<ModelingPresetClient[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('obsidian_monolith');
  const [engineMode, setEngineMode] = useState<'sculta' | 'blender'>('sculta');
  const [assetName, setAssetName] = useState<string>('Obsidian Crystal Monolith');
  const [scultaCode, setScultaCode] = useState<string>('');
  const [blenderPython, setBlenderPython] = useState<string>('');
  const [isCompiling, setIsCompiling] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [compiledAsset, setCompiledAsset] = useState<Compiled3DAsset | null>(null);
  const [compiledHistory, setCompiledHistory] = useState<Compiled3DAsset[]>([]);
  const [turntableAngle, setTurntableAngle] = useState<number>(0.65);
  const [previewMode, setPreviewMode] = useState<'3d' | 'quad'>('3d');
  const didInitRef = useRef(false);

  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    void (async () => {
      try {
        const res = await fetch('/api/modeling/status');
        if (!res.ok) return;
        const data = (await res.json()) as {
          capabilities?: ModelingCapabilities;
          presets?: ModelingPresetClient[];
        };
        if (data.capabilities) setCapabilities(data.capabilities);
        if (Array.isArray(data.presets) && data.presets.length > 0) {
          setPresets(data.presets);
          const first = data.presets[0];
          setSelectedPresetId(first.id);
          setAssetName(first.name);
          setScultaCode(first.scultaCode);
          setBlenderPython(first.blenderPython);
        }
      } catch {
        // non-blocking
      }
    })();
  }, []);

  const handleSelectPreset = (presetId: string) => {
    const found = presets.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(found.id);
    setAssetName(found.name);
    setScultaCode(found.scultaCode);
    setBlenderPython(found.blenderPython);
    setErrorMsg(null);
  };

  const handleCompile = async () => {
    setIsCompiling(true);
    setErrorMsg(null);
    try {
      const endpoint = engineMode === 'sculta' ? '/api/modeling/sculta' : '/api/modeling/blender';
      const body =
        engineMode === 'sculta'
          ? { name: assetName, code: scultaCode, strict: true }
          : {
              name: assetName,
              blenderPython,
              fallbackScultaCode: scultaCode,
            };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { asset?: Compiled3DAsset; error?: string };
      if (!res.ok || !data.asset) {
        setErrorMsg(data.error || '3D compilation failed.');
        return;
      }
      setCompiledAsset(data.asset);
      setCompiledHistory((prev) => [data.asset!, ...prev.filter((a) => a.id !== data.asset!.id)].slice(0, 8));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error compiling 3D asset.');
    } finally {
      setIsCompiling(false);
    }
  };

  const isBoundToStage =
    Boolean(compiledAsset && config.sculta.customGlbUrl === compiledAsset.glbUrl);

  return (
    <div className="space-y-4" data-testid="sculta-blender-lab">
      {/* Engine Status Strip */}
      <div className="rounded-md border border-white/10 bg-[#141822] p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Box className="h-3.5 w-3.5 text-sky-400" />
            <h3 className="text-xs font-semibold text-white">Live Sculta-3D &amp; Blender Asset Lab</h3>
          </div>
          <span className="font-mono text-[10px] text-emerald-400 whitespace-nowrap">
            {capabilities?.scultaVersion ?? 'Sculta WASM'}
          </span>
        </div>
        <p className="text-[11px] text-slate-400 leading-snug">
          Compile strict watertight <span className="font-mono text-slate-200">.glb</span> assets in-process via Sculta-3D WASM or cloud-safe Blender CLI Python scripts, inspect live 3D turntables, and bind directly to the stage.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] font-mono">
          <span className="text-slate-300">
            Blender CLI:{' '}
            <strong className={capabilities?.blenderInstalled ? 'text-emerald-400' : 'text-amber-300'}>
              {capabilities?.blenderInstalled ? capabilities.blenderVersion : 'Cloud-Safe Sculta Fallback'}
            </strong>
          </span>
          {config.sculta.customGlbUrl && (
            <button
              type="button"
              onClick={onClearStageGlb}
              className="text-rose-300 hover:text-rose-200 underline underline-offset-2"
            >
              Unbind Stage GLB
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher + Preset Selector */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-1 rounded-md border border-white/10 bg-[#0D1017] p-0.5">
          <button
            type="button"
            data-testid="lab-engine-sculta"
            onClick={() => setEngineMode('sculta')}
            className={`flex items-center justify-center gap-1.5 rounded py-1.5 text-[11px] font-semibold transition-colors ${
              engineMode === 'sculta'
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>Sculta-3D Pipe (WASM)</span>
          </button>
          <button
            type="button"
            data-testid="lab-engine-blender"
            onClick={() => setEngineMode('blender')}
            className={`flex items-center justify-center gap-1.5 rounded py-1.5 text-[11px] font-semibold transition-colors ${
              engineMode === 'blender'
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Blender Python CLI</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="3D Asset Preset"
            data-testid="lab-preset-select"
            value={selectedPresetId}
            onChange={(e) => handleSelectPreset(e.target.value)}
            className="rounded-md border border-white/12 bg-[#161B26] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            aria-label="Asset Name"
            value={assetName}
            onChange={(e) => setAssetName(e.target.value)}
            placeholder="Part name"
            className="rounded-md border border-white/12 bg-[#161B26] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        {/* Script Editor */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="lab-script-editor" className="text-slate-400">
              {engineMode === 'sculta' ? 'Sculta-Pipe Solid Expression (--strict)' : 'Sandboxed Blender Python (bpy → .glb)'}
            </label>
            <span className="font-mono text-[10px] text-slate-500">Z-up meters</span>
          </div>
          <textarea
            id="lab-script-editor"
            data-testid="lab-script-editor"
            rows={5}
            value={engineMode === 'sculta' ? scultaCode : blenderPython}
            onChange={(e) =>
              engineMode === 'sculta'
                ? setScultaCode(e.target.value)
                : setBlenderPython(e.target.value)
            }
            className="w-full rounded-md border border-white/12 bg-[#0A0D14] p-2.5 font-mono text-[11px] leading-relaxed text-sky-200 focus:border-sky-400 focus:outline-none"
          />
        </div>

        {errorMsg && (
          <p role="alert" className="rounded border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300">
            {errorMsg}
          </p>
        )}

        <button
          type="button"
          data-testid="lab-compile-btn"
          disabled={isCompiling}
          onClick={handleCompile}
          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-sky-500 px-3 py-2 text-xs font-bold text-[#0B0D12] hover:bg-sky-400 disabled:opacity-50 transition-colors"
        >
          {isCompiling ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          <span>
            {isCompiling
              ? 'Compiling & Verifying Manifold...'
              : engineMode === 'sculta'
                ? 'Compile Sculta GLB & Verify Watertight'
                : 'Run Blender Bridge (Cloud-Safe Fallback)'}
          </span>
        </button>
      </div>

      {/* Live Turntable & Manifold Validation Card */}
      {compiledAsset && (
        <div
          data-testid="lab-compiled-result"
          className="rounded-md border border-sky-500/30 bg-[#121722] p-3 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{compiledAsset.name}</p>
              <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                {compiledAsset.engineUsed} · {compiledAsset.elapsedMs}ms · {compiledAsset.tris} tris ·{' '}
                {compiledAsset.bboxSize.join('×')}m
              </p>
            </div>
            <span
              data-testid="lab-manifold-badge"
              className={`flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-bold shrink-0 ${
                compiledAsset.watertight && compiledAsset.nonManifoldEdges === 0
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-rose-500/15 text-rose-300'
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              <span>{compiledAsset.watertight ? 'WATERTIGHT' : 'OPEN MESH'}</span>
            </span>
          </div>

          {compiledAsset.fallbackReason && (
            <p className="rounded bg-amber-500/10 border border-amber-500/25 px-2.5 py-1.5 text-[11px] text-amber-200">
              {compiledAsset.fallbackReason}
            </p>
          )}

          {/* Turntable / 4-View Quad Toggle */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 rounded bg-[#0B0E16] p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode('3d')}
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                    previewMode === '3d' ? 'bg-[#1D2434] text-sky-300' : 'text-slate-400'
                  }`}
                >
                  3D Turntable
                </button>
                {compiledAsset.previewPngUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewMode('quad')}
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                      previewMode === 'quad' ? 'bg-[#1D2434] text-sky-300' : 'text-slate-400'
                    }`}
                  >
                    4-View Sculta PNG
                  </button>
                )}
              </div>
              {previewMode === '3d' && (
                <label className="flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span>Orbit</span>
                  <input
                    type="range"
                    min={0}
                    max={6.28}
                    step={0.05}
                    value={turntableAngle}
                    onChange={(e) => setTurntableAngle(Number(e.target.value))}
                    className="w-20 accent-sky-400"
                  />
                </label>
              )}
            </div>

            <div className="h-44 w-full overflow-hidden rounded border border-white/10 bg-[#090C12]">
              {previewMode === 'quad' && compiledAsset.previewPngUrl ? (
                <img
                  src={compiledAsset.previewPngUrl}
                  alt={`${compiledAsset.name} 4-view blueprint`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <Canvas
                  dpr={1}
                  camera={{ position: [2.4, 1.8, 2.8], fov: 38 }}
                  gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
                >
                  <color attach="background" args={['#090C12']} />
                  <hemisphereLight args={['#BAE6FD', '#1E293B', 0.9]} />
                  <directionalLight position={[4, 6, 4]} intensity={2.2} color="#FFFBEB" />
                  <directionalLight position={[-4, 3, -4]} intensity={1.1} color="#38BDF8" />
                  <gridHelper args={[6, 12, '#334155', '#1E293B']} position={[0, -0.86, 0]} />
                  <GlbTurntableMesh glbUrl={compiledAsset.glbUrl} angle={turntableAngle} />
                </Canvas>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="lab-bind-stage-btn"
              onClick={() => onBindGlbToStage(compiledAsset)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold transition-colors ${
                isBoundToStage
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500 text-[#0B0D12] hover:bg-amber-400'
              }`}
            >
              {isBoundToStage ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Bound to Live Stage</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Bind Compiled GLB to Stage</span>
                </>
              )}
            </button>
            <a
              href={compiledAsset.glbUrl}
              download={`${compiledAsset.id}.glb`}
              className="flex items-center gap-1 rounded-md border border-white/12 bg-[#181D29] px-2.5 py-2 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.GLB</span>
            </a>
          </div>
        </div>
      )}

      {/* Compiled Session Library */}
      {compiledHistory.length > 1 && (
        <div className="space-y-1.5 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <Layers className="h-3 w-3" /> Compiled Session Parts ({compiledHistory.length})
            </span>
          </div>
          <div className="divide-y divide-white/8 rounded border border-white/10 bg-[#141822]">
            {compiledHistory.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setCompiledAsset(item)}
                  className="truncate text-left font-medium text-slate-200 hover:text-sky-300"
                >
                  {item.name} ({item.tris} tris)
                </button>
                <button
                  type="button"
                  onClick={() => onBindGlbToStage(item)}
                  className="flex items-center gap-1 text-[10px] font-semibold text-amber-300 hover:text-amber-200 shrink-0"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  <span>Use</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
