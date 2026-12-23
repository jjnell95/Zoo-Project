// Bundle one TS file and run it in node: node tools/run.mjs path/to/file.ts [args]
import { build } from 'esbuild'; import { spawnSync } from 'node:child_process'; import { rmSync } from 'node:fs';
(await import("node:fs")).mkdirSync(".tmp",{recursive:true});
const out = `.tmp/run-${process.pid}.mjs`;
await build({ entryPoints: [process.argv[2]], outfile: out, bundle: true, platform: 'node', format: 'esm', sourcemap: 'inline', loader: { '.webp': 'dataurl' }, logLevel: 'warning' });
const r = spawnSync('node', ['--enable-source-maps', out, ...process.argv.slice(3)], { stdio: 'inherit' }); rmSync(out, { force: true }); process.exit(r.status ?? 1);
