// Bundle a browser entry (TS) into a blank page with a full-window <canvas id="c"> and <div id="ui">, wait for window.__ready, screenshot.
// Usage: node tools/shot.mjs entry.ts out.png [width height] . The entry may set window.__steps = async (page index) => void for several shots.
import { embeddedModels } from './embedded-models.mjs';
import { build } from 'esbuild'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , entry, out, w = '1280', h = '800'] = process.argv;
const r = await build({ entryPoints: [entry], plugins:[embeddedModels], bundle: true, write: false, format: 'iife', loader: { '.woff2': 'dataurl', '.webp': 'dataurl', '.css': 'css' }, outdir: 'x', logLevel: 'warning' });
const js = r.outputFiles.find(f => f.path.endsWith('.js')).text, css = r.outputFiles.find(f => f.path.endsWith('.css'))?.text ?? '';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } }); const errs = [];
p.on('console', m => { if (m.type() === 'error' || m.type() === 'log') console.log(`[${m.type()}]`, m.text()); }); p.on('pageerror', e => { errs.push(e); console.log('[pageerror]', e.stack); });
await p.setContent(`<!DOCTYPE html><style>html,body{margin:0;height:100%;overflow:hidden}#c{position:fixed;inset:0;width:100%;height:100%}#ui{position:fixed;inset:0}</style><style>${css.replace(/<\/style/g, '')}</style><canvas id="c"></canvas><div id="ui"></div>`);
await p.addScriptTag({ content: js }); await p.waitForFunction('window.__ready===true', null, { timeout: 90000 }).catch(() => console.log('[timeout] window.__ready never set'));
const n = await p.evaluate('window.__steps?window.__count||1:0');
if (n) for (let i = 0; i < n; i++) { await p.evaluate(`window.__steps(${i})`); await p.screenshot({ path: out.replace('.png', `-${i}.png`) }); } else await p.screenshot({ path: out });
await b.close(); process.exit(errs.length ? 1 : 0);
