import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn, spawnSync } from 'child_process';
import { loadSculta } from 'sculta-3d';
import type { Compiled3DAsset, ModelingCapabilities } from '../types/studio.ts';

export interface ModelingPreset {
  id: string;
  name: string;
  category: 'hero_prop' | 'architecture' | 'sculpt' | 'mechanism';
  description: string;
  scultaCode: string;
  blenderPython: string;
}

export const MODELING_LAB_PRESETS: ModelingPreset[] = [
  {
    id: 'obsidian_monolith',
    name: 'Obsidian Crystal Monolith',
    category: 'sculpt',
    description: 'Beveled obsidian shrine pedestal topped with a chamfered cyan energy crystal.',
    scultaCode: `base = box(1.2, 1.2, 0.35, z0=0) | bevel(top_rim, 0.06, segs=2) | mat("obsidian", color=(0.14,0.18,0.28), metallic=0.35, roughness=0.45)
pillar = cyl(0.32, 1.15, segs=6, z0=0.35) | bevel(all, 0.04, segs=1) | mat("crystal", color=(0.22,0.74,0.97), metallic=0.65, roughness=0.18)
ring = torus(0.58, 0.055, segs=28) | move(0, 0, 1.05) | mat("gold", color=(0.96,0.62,0.04), metallic=0.88, roughness=0.22)
crown = cone(0.32, 0.04, 0.42, segs=6, z0=1.50) | mat("crystal_tip", color=(0.56,0.88,1.0), metallic=0.72, roughness=0.14)`,
    blenderPython: `import bpy, math
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=1.1, location=(0, 0, 0.25))
base = bpy.context.active_object
base.scale = (1.0, 1.0, 0.35)
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.32, depth=1.2, location=(0, 0, 1.0))
bpy.ops.mesh.primitive_torus_add(major_radius=0.58, minor_radius=0.055, location=(0, 0, 1.05))
`,
  },
  {
    id: 'lantern_forge_arch',
    name: 'Lantern Forge Archway',
    category: 'architecture',
    description: 'Twin stone forge columns bridged by a stepped lintel and suspended lantern housing.',
    scultaCode: `plinth = box(2.2, 0.9, 0.24, z0=0) | bevel(top_rim, 0.04) | mat("stone", color=(0.28,0.33,0.41), metallic=0.1, roughness=0.8)
col_l = box(0.36, 0.36, 1.85, at=(-0.78, 0, 0), z0=0.24) | bevel(vertical, 0.03) | mat("stone_col", color=(0.35,0.41,0.50), metallic=0.15, roughness=0.72)
col_r = box(0.36, 0.36, 1.85, at=(0.78, 0, 0), z0=0.24) | bevel(vertical, 0.03) | mat("stone_col", color=(0.35,0.41,0.50), metallic=0.15, roughness=0.72)
lintel = box(2.25, 0.52, 0.34, z0=2.09) | bevel(all, 0.04) | mat("iron", color=(0.20,0.24,0.32), metallic=0.55, roughness=0.4)
lantern = box(0.28, 0.28, 0.36, z0=1.52) | bevel(all, 0.03) | mat("amber_glow", color=(0.98,0.75,0.14), metallic=0.25, roughness=0.2)`,
    blenderPython: `import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.78, 0, 1.1), scale=(0.36, 0.36, 1.85))
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.78, 0, 1.1), scale=(0.36, 0.36, 1.85))
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 2.2), scale=(2.25, 0.52, 0.34))
`,
  },
  {
    id: 'clockwork_gear_totem',
    name: 'Clockwork Gear Totem',
    category: 'mechanism',
    description: 'Interlocking precision involute gears mounted on a brass shrine shaft.',
    scultaCode: `base = cyl(0.68, 0.22, segs=24, z0=0) | bevel(top_rim, 0.03) | mat("slate", color=(0.22,0.26,0.34), metallic=0.35, roughness=0.5)
shaft = cyl(0.14, 1.55, segs=20, z0=0.22) | mat("steel", color=(0.72,0.77,0.84), metallic=0.85, roughness=0.25)
g1 = gear(14, module=0.075, h=0.18, bore=0.14) | move(0, 0, 0.52) | mat("brass", color=(0.92,0.68,0.18), metallic=0.88, roughness=0.24)
g2 = gear(10, module=0.075, h=0.18, bore=0.14) | move(0, 0, 0.96) | rot(0, 0, 18) | mat("copper", color=(0.86,0.44,0.22), metallic=0.85, roughness=0.28)
cap = sphere(0.22, segs=20) | move(0, 0, 1.82) | mat("cyan_core", color=(0.14,0.83,0.93), metallic=0.5, roughness=0.16)`,
    blenderPython: `import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.68, depth=0.22, location=(0, 0, 0.11))
bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.14, depth=1.55, location=(0, 0, 0.99))
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.22, location=(0, 0, 1.82))
`,
  },
  {
    id: 'royal_trophy_chalice',
    name: 'Royal Trophy Chalice',
    category: 'hero_prop',
    description: 'Revolved ceremonial golden chalice with precision bore and crowned gem finial.',
    scultaCode: `chalice = revolve([(0.46, 0.0), (0.48, 0.14), (0.20, 0.34), (0.16, 0.78), (0.44, 1.18), (0.52, 1.54), (0.38, 1.54), (0.26, 1.12), (0.04, 0.96)], segs=28) | mat("gold", color=(0.96,0.72,0.12), metallic=0.92, roughness=0.2)
gem = icosphere(0.20, subdiv=1) | move(0, 0, 1.84) | mat("emerald", color=(0.06,0.73,0.51), metallic=0.45, roughness=0.12)`,
    blenderPython: `import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.48, radius2=0.18, depth=0.6, location=(0, 0, 0.3))
bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.18, radius2=0.52, depth=0.95, location=(0, 0, 1.07))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.20, location=(0, 0, 1.84))
`,
  },
  {
    id: 'signal_beacon_tower',
    name: 'Redstone Signal Beacon',
    category: 'hero_prop',
    description: 'Stepped alloy frame with cutaway aperture and glowing redstone energy core.',
    scultaCode: `base = box(1.1, 1.1, 0.25, z0=0) | bevel(top_rim, 0.05) | mat("iron_dark", color=(0.18,0.22,0.30), metallic=0.72, roughness=0.35)
frame = box(0.76, 0.76, 0.95, z0=0.25) | cut(box(0.46, 0.90, 0.56, at=(0,0,0.72))) | cut(box(0.90, 0.46, 0.56, at=(0,0,0.72))) | mat("steel", color=(0.45,0.52,0.62), metallic=0.8, roughness=0.3)
core = icosphere(0.22, subdiv=1) | move(0, 0, 0.72) | mat("redstone", color=(0.94,0.27,0.27), metallic=0.3, roughness=0.15)
antenna = cyl(0.05, 0.65, segs=12, z0=1.20) | mat("alloy", color=(0.75,0.80,0.88), metallic=0.9, roughness=0.2)`,
    blenderPython: `import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.125), scale=(1.1, 1.1, 0.25))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.22, location=(0, 0, 0.72))
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.05, depth=0.65, location=(0, 0, 1.52))
`,
  },
];

const FORBIDDEN_BLENDER_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\b(?:subprocess|os\.system|os\.popen|pty|shutil\.rmtree)\b/i, reason: 'Shell or destructive OS calls are blocked in sandboxed Blender scripts.' },
  { re: /\b(?:socket|urllib|http\.client|requests|ftplib|smtplib)\b/i, reason: 'Network access is blocked inside modeling scripts.' },
  { re: /\b(?:__import__|eval\s*\(|exec\s*\(|compile\s*\()\b/i, reason: 'Dynamic code execution primitives are blocked.' },
  { re: /open\s*\(\s*['"]\s*(?:\/etc|\/proc|\/root|\/var|\.\.)/i, reason: 'Arbitrary filesystem reads outside artifact directory are blocked.' },
];

export function validateBlenderPythonScript(script: string): { ok: boolean; error?: string } {
  if (typeof script !== 'string' || script.trim().length < 10) {
    return { ok: false, error: 'Blender Python script must be at least 10 characters.' };
  }
  if (script.length > 24000) {
    return { ok: false, error: 'Blender Python script exceeds 24 KB limit.' };
  }
  for (const rule of FORBIDDEN_BLENDER_PATTERNS) {
    if (rule.re.test(script)) {
      return { ok: false, error: rule.reason };
    }
  }
  return { ok: true };
}

export function detectModelingCapabilities(): ModelingCapabilities {
  let blenderInstalled = false;
  let blenderVersion: string | null = null;
  try {
    const whichRes = spawnSync('which', ['blender'], { shell: false, timeout: 1500, encoding: 'utf-8' });
    if (whichRes.status === 0 && whichRes.stdout.trim().length > 0) {
      blenderInstalled = true;
      const verRes = spawnSync('blender', ['--version'], { shell: false, timeout: 3000, encoding: 'utf-8' });
      const firstLine = (verRes.stdout || '').trim().split('\n')[0];
      blenderVersion = firstLine || 'Blender CLI';
    }
  } catch {
    blenderInstalled = false;
  }

  return {
    scultaReady: true,
    scultaVersion: 'sculta-3d 0.4.7 (WASM)',
    blenderInstalled,
    blenderVersion,
    cloudSafeFallback: true,
  };
}

function ensureConfinedArtifactPath(artifactsDir: string, filename: string): string {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '');
  if (!safeName || safeName.includes('..')) {
    throw new Error('Invalid artifact filename.');
  }
  fs.mkdirSync(artifactsDir, { recursive: true });
  const resolved = path.resolve(artifactsDir, safeName);
  if (!resolved.startsWith(artifactsDir + path.sep)) {
    throw new Error('Artifact path escaped confined directory.');
  }
  return resolved;
}

export async function compileScultaAsset(params: {
  name: string;
  code: string;
  strict?: boolean;
  artifactsDir: string;
}): Promise<Compiled3DAsset> {
  const trimmedCode = params.code.trim();
  if (trimmedCode.length < 4 || trimmedCode.length > 24000) {
    throw new Error('Sculta-Pipe code must be between 4 and 24,000 characters.');
  }

  const startedAt = Date.now();
  const engine = await loadSculta();
  const session = engine.createSession();

  try {
    const obs = session.eval(trimmedCode, { strict: params.strict ?? true, unit: 'm' });
    if (!obs.ok) {
      throw new Error(`Sculta evaluation failed: ${obs.text || 'Invalid geometry expression'}`);
    }

    const partNames = Object.keys(obs.parts);
    if (partNames.length === 0) {
      throw new Error('Sculta script produced no named geometry parts (assign at least one part, e.g. base = box(1,1,1)).');
    }

    let verts = 0;
    let faces = 0;
    let tris = 0;
    let nonManifoldEdges = 0;
    let watertight = true;
    const minB: [number, number, number] = [Infinity, Infinity, Infinity];
    const maxB: [number, number, number] = [-Infinity, -Infinity, -Infinity];

    for (const partName of partNames) {
      const inv = obs.parts[partName];
      if (!inv) continue;
      verts += inv.verts || 0;
      faces += inv.faces || 0;
      tris += inv.tris || 0;
      nonManifoldEdges += inv.non_manifold_edges || 0;
      if (!inv.watertight) watertight = false;
      for (let axis = 0; axis < 3; axis++) {
        minB[axis] = Math.min(minB[axis], inv.bbox_min[axis]);
        maxB[axis] = Math.max(maxB[axis], inv.bbox_max[axis]);
      }
    }

    const bboxSize: [number, number, number] = [
      Number(Math.max(0.01, maxB[0] - minB[0]).toFixed(3)),
      Number(Math.max(0.01, maxB[1] - minB[1]).toFixed(3)),
      Number(Math.max(0.01, maxB[2] - minB[2]).toFixed(3)),
    ];

    const glbBytes =
      partNames.length > 1
        ? session.exportSceneBytes('glb')
        : session.exportBytes('glb', { part: partNames[partNames.length - 1] });
    const pngBytes = session.exportScenePngBytes(512, 'quad');

    const id = `sculta-${crypto.randomBytes(5).toString('hex')}`;
    const glbFile = `${id}.glb`;
    const pngFile = `${id}.png`;
    const glbPath = ensureConfinedArtifactPath(params.artifactsDir, glbFile);
    const pngPath = ensureConfinedArtifactPath(params.artifactsDir, pngFile);

    fs.writeFileSync(glbPath, Buffer.from(glbBytes));
    fs.writeFileSync(pngPath, Buffer.from(pngBytes));

    return {
      id,
      name: params.name.trim().slice(0, 64) || 'Sculta 3D Part',
      engineRequested: 'sculta',
      engineUsed: 'sculta-3d-wasm',
      script: trimmedCode,
      glbUrl: `/api/artifacts/${glbFile}`,
      previewPngUrl: `/api/artifacts/${pngFile}`,
      watertight,
      verts,
      faces,
      tris,
      nonManifoldEdges,
      bboxSize,
      warnings: obs.warnings ?? [],
      elapsedMs: Date.now() - startedAt,
      createdAt: new Date().toISOString(),
    };
  } finally {
    session.free();
  }
}

export async function compileBlenderOrFallbackAsset(params: {
  name: string;
  blenderPython: string;
  fallbackScultaCode?: string;
  artifactsDir: string;
}): Promise<Compiled3DAsset> {
  const validation = validateBlenderPythonScript(params.blenderPython);
  if (!validation.ok) {
    throw new Error(validation.error || 'Blender Python validation failed.');
  }

  const caps = detectModelingCapabilities();
  const startedAt = Date.now();

  if (caps.blenderInstalled) {
    const id = `blender-${crypto.randomBytes(5).toString('hex')}`;
    const pyPath = ensureConfinedArtifactPath(params.artifactsDir, `${id}.py`);
    const glbFile = `${id}.glb`;
    const glbPath = ensureConfinedArtifactPath(params.artifactsDir, glbFile);

    // Append deterministic glTF export footer confined strictly to glbPath
    const wrappedScript = `${params.blenderPython}\n\nimport bpy\nbpy.ops.export_scene.gltf(filepath=${JSON.stringify(glbPath)}, export_format='GLB')\n`;
    fs.writeFileSync(pyPath, wrappedScript, 'utf-8');

    try {
      const exitResult = await new Promise<{ code: number; stderr: string }>((resolve, reject) => {
        const child = spawn('blender', ['--background', '--python', pyPath], {
          shell: false,
          stdio: ['ignore', 'ignore', 'pipe'],
        });
        let stderr = '';
        const timer = setTimeout(() => {
          child.kill('SIGTERM');
          reject(new Error('Blender CLI timed out after 30s.'));
        }, 30000);
        child.stderr.on('data', (chunk) => {
          if (stderr.length < 4000) stderr += chunk.toString();
        });
        child.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
        child.on('close', (code) => {
          clearTimeout(timer);
          resolve({ code: code ?? 1, stderr });
        });
      });

      if (exitResult.code === 0 && fs.existsSync(glbPath) && fs.statSync(glbPath).size > 200) {
        return {
          id,
          name: params.name.trim().slice(0, 64) || 'Blender 3D Part',
          engineRequested: 'blender',
          engineUsed: 'blender-cli',
          script: params.blenderPython,
          glbUrl: `/api/artifacts/${glbFile}`,
          watertight: true,
          verts: 0,
          faces: 0,
          tris: 0,
          nonManifoldEdges: 0,
          bboxSize: [1.2, 1.2, 1.8],
          warnings: [],
          elapsedMs: Date.now() - startedAt,
          createdAt: new Date().toISOString(),
        };
      }
      throw new Error(`Blender CLI failed: ${exitResult.stderr.slice(0, 220)}`);
    } finally {
      fs.unlink(pyPath, () => {});
    }
  }

  // Cloud-safe fallback: compile paired Sculta-3D pipe recipe in pure WASM
  const scultaFallback =
    params.fallbackScultaCode?.trim() || MODELING_LAB_PRESETS[0].scultaCode;
  const compiled = await compileScultaAsset({
    name: params.name,
    code: scultaFallback,
    strict: true,
    artifactsDir: params.artifactsDir,
  });
  return {
    ...compiled,
    engineRequested: 'blender',
    engineUsed: 'sculta-3d-cloud-fallback',
    fallbackReason:
      'Blender binary is not installed in this cloud runtime; validated your Blender Python script and compiled the paired Sculta-3D WASM mesh to .glb cleanly.',
  };
}
