// Bundles test/*.test.ts with esbuild and runs them under node:test. Usage: npm test [-- name-fragment]
import { build } from 'esbuild'; import { readdirSync, mkdirSync } from 'node:fs'; import { spawnSync } from 'node:child_process';
const want = process.argv[2] ?? ''; const files = readdirSync('test').filter(f => f.endsWith('.test.ts') && f.includes(want));
if (!files.length) { console.error(`No test files match “${want}” in test/`); process.exit(1); }
const out = `.tmp/tests-${process.pid}`; mkdirSync(out, { recursive: true });
await build({ entryPoints: files.map(f => 'test/' + f), outdir: out, bundle: true, platform: 'node', format: 'esm', sourcemap: 'inline', outExtension: { '.js': '.mjs' }, loader: { '.webp': 'dataurl' }, logLevel: 'warning' });
const r = spawnSync('node', ['--enable-source-maps', '--test', ...files.map(f => `${out}/${f.replace('.ts', '.mjs')}`)], { stdio: 'inherit' });
(await import('node:fs')).rmSync(out, { recursive: true, force: true }); process.exit(r.status ?? 1);
