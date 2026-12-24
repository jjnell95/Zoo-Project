// Optional source-art build. The game itself ships the exported files.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const tmp = resolve(root, '.tmp/blender');
mkdirSync(tmp, { recursive: true });
const source = await build({
  stdin: { loader: 'ts', resolveDir: root, contents: `
    import { rigOf } from './src/render/animals.ts';
    import { SEATS } from './src/render/models-seats.ts';
    import { BUILDINGS } from './src/content/buildings.ts';
    const { w, d, height } = BUILDINGS.rainforest_cafe;
    const rig = rigOf('giraffe',true,false);
    export default {
      rainforest_cafe: { w,d,height,seats: SEATS.rainforest_cafe },
      giraffe: {
        bones: rig.parts.map(p => ({name:p.name, at:p.at, parent:rig.parts[p.parent]?.name})),
        feet: rig.legs.map(p => p.sole),
      },
    };
  ` },
  platform: 'node', format: 'esm', bundle: true, loader: { '.webp':'dataurl' }, write: false,
});
const { default: anchors } = await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'));
writeFileSync(resolve(tmp,'anchors.json'), JSON.stringify(anchors,null,2));
const args = process.argv.slice(2);
if (!args.includes('--anchors-only')) {
  const run = spawnSync(process.env.BLENDER || 'blender', ['--background','--factory-startup','-t','3',
    '--python-exit-code','1','--python',resolve(root,'tools/blender/export_zoo.py'),'--',...args],
    { cwd:root, stdio:'inherit' });
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
}
