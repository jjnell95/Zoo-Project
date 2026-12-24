// Optional source-art build. The game itself ships the exported files.
// node tools/blender/bake.mjs [--out dir] [--blend] [--preview[=angles]] [--anchors-only] [ids]
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const tmp = resolve(root, '.tmp/blender');
const args = process.argv.slice(2);
// Name the runner, or stop, before doing any work.
const blender = args.includes('--anchors-only') ? null : runner();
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

// Two ways to run the same Python. A Blender executable takes a script as an
// argument. Without one, any Python that can import the PyPI bpy module is
// Blender. BLENDER or ZOO_BPY_PYTHON names one. Otherwise look for both.
function runner() {
  const flags = ['--background','--factory-startup','-t','3','--python-exit-code','1','--python'];
  const lines = (cmd, list) => {
    const run = spawnSync(cmd, list, { encoding:'utf8' });
    return run.status === 0 ? run.stdout.trim().split(/\r?\n/) : null;
  };
  const program = cmd => {
    const version = lines(cmd, ['--version'])?.[0];
    return version ? { cmd, flags, label: `${version} (${cmd})` } : null;
  };
  const module = cmd => {
    const version = lines(cmd, ['-c','import bpy, numpy; print(bpy.app.version_string)'])?.pop();
    return version ? { cmd, flags: [], label: `bpy module ${version} (${cmd})` } : null;
  };
  const { BLENDER, ZOO_BPY_PYTHON } = process.env;
  if (BLENDER && ZOO_BPY_PYTHON) fail('Set BLENDER or ZOO_BPY_PYTHON, not both');
  if (BLENDER) return program(BLENDER) ?? fail('BLENDER is not a Blender executable: ' + BLENDER);
  if (ZOO_BPY_PYTHON) return module(ZOO_BPY_PYTHON) ?? fail('ZOO_BPY_PYTHON cannot import bpy and numpy: ' + ZOO_BPY_PYTHON);
  const venv = ['.tmp/bpy/bin/python','.tmp/bpy/Scripts/python.exe'].map(p => resolve(root,p)).filter(p => existsSync(p));
  return program('blender') ?? [...venv,'python3','python'].reduce((found,cmd) => found ?? module(cmd), null) ??
    fail('No Blender found. Set BLENDER to an executable, or install the module:\n' +
      '  python3 -m venv .tmp/bpy && .tmp/bpy/bin/pip install -r tools/blender/requirements.txt');
}
function fail(message) {
  console.error(message);
  process.exit(1);
}

if (blender) {
  const { cmd, flags, label } = blender;
  console.log('Using', label);
  const script = (name, list) => {
    const run = spawnSync(cmd, [...flags, resolve(root,'tools/blender',name), '--', ...list], { cwd:root, stdio:'inherit' });
    if (run.error) throw run.error;
    return run.status ?? 1;
  };
  const views = args.find(a => /^--preview(=|$)/.test(a));
  const rest = args.filter(a => a !== views);
  process.exitCode = script('export_zoo.py', rest);
  if (views && !process.exitCode) {
    // Stills go beside a scratch export and never into the shipping folder.
    const out = rest.indexOf('--out');
    const ids = rest.filter((a,i) => !a.startsWith('--') && (out < 0 || i !== out+1));
    process.exitCode = script('preview.py', ['--out', out < 0 ? '.tmp/gallery' : rest[out+1],
      ...(views.includes('=') ? ['--angles', views.split('=')[1]] : []), ...ids]);
  }
}
