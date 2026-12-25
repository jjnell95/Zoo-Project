// Takes the pictures the menus use (src/ui/pictures/*.webp) with the game's own engine. Run it again when scenarios, maps, animals or the title stage have changed.
// node tools/pictures.mjs [scenario:id | map:id | front:wide | front:tall ...]   Without arguments: all of them.
import { embeddedModels } from './embedded-models.mjs';
import { build } from 'esbuild'; import { createRequire } from 'node:module'; import { writeFileSync, readdirSync, mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), OUT = process.env.PICTURES_DIR || 'src/ui/pictures'; mkdirSync(OUT, { recursive: true });
const js = (await build({ entryPoints: ['tools/pictures.ts'], plugins:[embeddedModels], bundle: true, write: false, format: 'iife', loader: { '.webp': 'dataurl' }, logLevel: 'warning' })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const open = async () => { const p = await b.newPage({ viewport: { width: 1920, height: 1400 } }); p.setDefaultTimeout(180000); p.on('pageerror', e => console.log('[pageerror]', e.stack)); p.on('console', m => { if (m.type() === 'log') console.log('  ' + m.text()); }); await p.setContent('<!DOCTYPE html><style>body{margin:0}</style><canvas id="c"></canvas>'); await p.addScriptTag({ content: js }); await p.waitForFunction('window.__ready===true'); return p; };
let p = await open(); const ids = await p.evaluate('window.ids'); let want = process.argv.slice(2); if (!want.length) want = ['front:wide', 'front:tall', ...ids.scenarios.map(i => 'scenario:' + i), ...ids.maps.map(i => 'map:' + i)];
const SIZE = { scenario: [560, 350, 0.72], map: [560, 350, 0.72] };
for (const w of want) {
  const [kind, id] = w.split(':'), url = kind === 'front' ? await (await open()).evaluate(([k]) => (k === 'wide' ? window.front(1440, 900, 1440, 900, 0.8) : window.front(780, 1688, 390 * 1.5, 844 * 1.5, 0.78)), [id]) : await p.evaluate(([k, i, W, H, q]) => window[k](i, W, H, q), [kind, id, ...SIZE[kind]]);
  const name = kind === 'scenario' ? id : `${kind}-${id}`, bytes = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`${OUT}/${name}.webp`, bytes); console.log(name, (bytes.length / 1024).toFixed(0) + ' KB');
}
await b.close();
// Menu choices use a picture by id. The front stage draws live over
// the painted cover. Keep its two reference frames out of the game bundle.
const all = readdirSync(OUT).filter(f => f.endsWith('.webp')).sort();
const pictures = (name, stage) => {
  const entries = all.flatMap((f, i) => f.startsWith('front-') === stage ? [`'${f.slice(0, -5)}': p${i}`] : []);
  return `export const ${name}: Record<string, string> = { ${entries.join(', ')} };`;
};
writeFileSync(`${OUT}/index.ts`, [
  '// Written by tools/pictures.mjs. Pictures taken with the game\'s own engine.',
  ...all.map((f, i) => `import p${i} from './${f}';`),
  pictures('PICTURES', false),
  pictures('FRONT_STILLS', true),
  '',
].join('\n'));
