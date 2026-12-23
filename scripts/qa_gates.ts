import path from 'path';
import { fileURLToPath } from 'url';
import { runCliLayeredQaGates } from '../src/server/cliGatesService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

async function main() {
  const args = process.argv.slice(2);
  const strict = !args.includes('--non-strict');
  const jsonMode = args.includes('--json');
  const skipTests = args.includes('--skip-tests');
  const mp4FlagIdx = args.indexOf('--mp4');
  const mp4FilePath =
    mp4FlagIdx >= 0 && args[mp4FlagIdx + 1]
      ? path.resolve(ROOT_DIR, args[mp4FlagIdx + 1])
      : undefined;

  const report = await runCliLayeredQaGates({
    rootDir: ROOT_DIR,
    strict,
    mp4FilePath,
    skipUnitTests: skipTests,
  });

  if (jsonMode) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\n=== VOXEL DRAMA STUDIO · 5-LAYER CLI QA GATES (${report.runId}) ===`);
    console.log(`Mode: ${strict ? 'STRICT' : 'ADVISORY'} | Overall: ${report.passed ? 'PASS' : 'FAIL'} | Total: ${report.totalDurationMs}ms\n`);
    for (const layer of report.layers) {
      const icon = layer.status === 'PASS' ? '[PASS]' : layer.status === 'SKIP' ? '[SKIP]' : '[FAIL]';
      console.log(`${icon} ${layer.name} (${layer.durationMs}ms)`);
      console.log(`       ${layer.summary}`);
      for (const detail of layer.details) {
        console.log(`       - ${detail}`);
      }
    }
    console.log('');
  }

  process.exit(report.passed ? 0 : 1);
}

main().catch((err) => {
  console.error('CLI Layered QA Gate runner error:', err);
  process.exit(1);
});
