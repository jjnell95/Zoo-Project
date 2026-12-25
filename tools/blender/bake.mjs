// Optional source-art build. The game itself ships the exported files.
// node tools/blender/bake.mjs [--out dir] [--blend] [--preview[=angles]] [--anchors-only] [ids]
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const tmp = resolve(root, '.tmp/blender');
const args = process.argv.slice(2);
// Name the runner, or stop, before doing any work.
const blender = args.includes('--anchors-only') ? null : runner();
mkdirSync(tmp, { recursive: true });
// A model is a file zoo_<content ID>.py. Its anchors are the game's own
// measurements of that species or building, so nothing here names one.
const ids = readdirSync(resolve(root,'tools/blender')).map(f => /^zoo_(\w+)\.py$/.exec(f)?.[1]).filter(Boolean).sort();
const source = await build({
  stdin: { loader: 'ts', resolveDir: root, contents: `
    import { rigOf } from './src/render/animals.ts';
    import { PATTERNS, PATTERN_COLS, PATTERN_SIDE } from './src/render/patterns.ts';
    import { SEATS } from './src/render/models-seats.ts';
    import { BUILDINGS } from './src/content/buildings.ts';
    import { SPECIES } from './src/content/species.ts';
    const species = id => {
      const rig = rigOf(id,true,false);
      return { kind:'species',
        bones: rig.parts.map(p => ({name:p.name, at:p.at, parent:rig.parts[p.parent]?.name})),
        feet: rig.legs.map(p => p.sole),
        // The standing adult male, which the game checks the mesh against.
        box: { min:[rig.box.min.x,rig.box.min.y], max:[rig.box.max.x,rig.box.max.y] }, len: rig.spec.len,
        // Side elevation of the shared coat painting, where the species has one.
        plate: id in PATTERNS ? { frame: PATTERNS[id], side: PATTERN_SIDE,
          cell: [Object.keys(PATTERNS).indexOf(id) % PATTERN_COLS, Math.floor(Object.keys(PATTERNS).indexOf(id) / PATTERN_COLS)] } : null };
    };
    const building = id => {
      const { w, d, height } = BUILDINGS[id];
      return { kind:'building', w,d,height, seats: SEATS[id] ?? [] };
    };
    export default Object.fromEntries(${JSON.stringify(ids)}.flatMap(id =>
      id in SPECIES ? [[id,species(id)]] : id in BUILDINGS ? [[id,building(id)]] : []));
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
