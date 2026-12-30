// Bundle test/*.test.ts for node:test. Usage: npm test [-- name-fragment]
// TEST_SHARD=1/4 runs a quarter of the files.
import { raster } from './raster.mjs';
import { build, stop } from 'esbuild';
import { readdirSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const want = process.argv[2] ?? '';
const files = readdirSync('test').filter(f => f.endsWith('.test.ts') && f.includes(want));
if (!files.length) {
  console.error(`No test files match “${want}” in test/`);
  process.exit(1);
}
const out = `.tmp/tests-${process.pid}`;
mkdirSync(out, { recursive: true });
try {
  // Avoid embedding identical models, textures, maps and source maps in
  // hundreds of entry points. Node still isolates each file in a process.
  try {
    await build({
      define: files.some(f => f.startsWith('raster')) ? await raster() : {},
      entryPoints: files.map(f => 'test/' + f), outdir: out,
      bundle: true, splitting: true, platform: 'node', format: 'esm', sourcemap: 'linked',
      outExtension: { '.js': '.mjs' }, loader: { '.webp': 'dataurl' }, logLevel: 'warning',
    });
  } finally {
    await stop();
  }
  const shard = process.env.TEST_SHARD;
  const result = spawnSync('node', [
    '--enable-source-maps', '--test', ...(shard ? [`--test-shard=${shard}`] : []),
    ...files.map(f => `${out}/${f.replace(/\.ts$/, '.mjs')}`),
  ], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(out, { recursive: true, force: true });
}
