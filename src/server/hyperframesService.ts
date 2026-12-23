import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawnSync } from 'child_process';

export interface HyperframesCliStatus {
  installed: boolean;
  version: string | null;
  binaryPath: string | null;
  localizeFontsAvailable: boolean;
  nodeVersion: string;
}

export interface HyperframesCommandResult {
  ok: boolean;
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  elapsedMs: number;
}

function resolveBin(rootDir: string, name: 'hyperframes' | 'hyperframes-localize-fonts'): string | null {
  const candidate = path.resolve(rootDir, 'node_modules', '.bin', name);
  return fs.existsSync(candidate) ? candidate : null;
}

export function getHyperframesCliStatus(rootDir: string): HyperframesCliStatus {
  const binaryPath = resolveBin(rootDir, 'hyperframes');
  const localizeFontsAvailable = Boolean(resolveBin(rootDir, 'hyperframes-localize-fonts'));
  let version: string | null = null;

  if (binaryPath) {
    try {
      const res = spawnSync(binaryPath, ['--version'], {
        cwd: rootDir,
        shell: false,
        encoding: 'utf-8',
        timeout: 6000,
      });
      if (res.status === 0) {
        const cleaned = `${res.stdout || ''}`.trim().split('\n')[0]?.trim();
        version = cleaned || null;
      }
    } catch {
      version = null;
    }
  }

  return {
    installed: Boolean(binaryPath),
    version,
    binaryPath: binaryPath ? path.relative(rootDir, binaryPath) : null,
    localizeFontsAvailable,
    nodeVersion: process.version,
  };
}

export function runHyperframesDoctor(rootDir: string): HyperframesCommandResult {
  const t0 = Date.now();
  const binaryPath = resolveBin(rootDir, 'hyperframes');
  if (!binaryPath) {
    return {
      ok: false,
      command: 'hyperframes doctor',
      exitCode: null,
      stdout: '',
      stderr: 'hyperframes binary not found in node_modules/.bin/hyperframes.',
      elapsedMs: Date.now() - t0,
    };
  }
  const res = spawnSync(binaryPath, ['doctor'], {
    cwd: rootDir,
    shell: false,
    encoding: 'utf-8',
    timeout: 20000,
  });
  return {
    ok: res.status === 0,
    command: 'hyperframes doctor',
    exitCode: res.status,
    stdout: `${res.stdout || ''}`.slice(0, 6000),
    stderr: `${res.stderr || ''}`.slice(0, 3000),
    elapsedMs: Date.now() - t0,
  };
}

export function lintHyperframesHtml(rootDir: string, html: string): HyperframesCommandResult {
  const t0 = Date.now();
  const binaryPath = resolveBin(rootDir, 'hyperframes');
  if (!binaryPath) {
    return {
      ok: false,
      command: 'hyperframes lint',
      exitCode: null,
      stdout: '',
      stderr: 'hyperframes binary not found in node_modules/.bin/hyperframes.',
      elapsedMs: Date.now() - t0,
    };
  }

  const tmpRoot = path.resolve(rootDir, '.models', 'tmp');
  fs.mkdirSync(tmpRoot, { recursive: true });
  const compDir = path.resolve(tmpRoot, `hf-lint-${crypto.randomBytes(5).toString('hex')}`);
  if (!compDir.startsWith(tmpRoot + path.sep)) {
    return {
      ok: false,
      command: 'hyperframes lint',
      exitCode: null,
      stdout: '',
      stderr: 'Invalid temp directory path.',
      elapsedMs: Date.now() - t0,
    };
  }

  try {
    fs.mkdirSync(compDir, { recursive: true });
    fs.writeFileSync(path.join(compDir, 'index.html'), html, 'utf-8');
    const res = spawnSync(binaryPath, ['lint', compDir], {
      cwd: rootDir,
      shell: false,
      encoding: 'utf-8',
      timeout: 20000,
    });
    return {
      ok: res.status === 0,
      command: 'hyperframes lint',
      exitCode: res.status,
      stdout: `${res.stdout || ''}`.slice(0, 6000),
      stderr: `${res.stderr || ''}`.slice(0, 3000),
      elapsedMs: Date.now() - t0,
    };
  } finally {
    try {
      fs.rmSync(compDir, { recursive: true, force: true });
    } catch {
      // best effort cleanup
    }
  }
}
