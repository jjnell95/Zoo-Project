// dist/index.html + game.js + game.css (for hosting) and dist/modern-menagerie.html (one file, opens offline).
// node tools/build.mjs [folder] builds somewhere else.
import { build } from 'esbuild'; import { writeFileSync, mkdirSync, statSync } from 'node:fs';
const out = process.argv[2] ?? 'dist'; mkdirSync(out, { recursive: true });
const common = { entryPoints: { game: 'src/main.ts' }, bundle: true, format: 'iife', target: 'es2022', loader: { '.woff2': 'dataurl' }, logLevel: 'warning', legalComments: 'eof' };
const min = await build({ ...common, outdir: out, minify: true, write: false }), get = e => min.outputFiles.find(f => f.path.endsWith(e))?.text ?? '';
{ const js = get('.js'), at = js.search(/\bprocess\.(env|argv)\b/); if (at >= 0) throw new Error('A browser has no "process": ' + js.slice(Math.max(0, at - 60), at + 40)); }
await build({ ...common, outdir: out });
const page = (css, js) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Modern Menagerie</title>
<meta name="claude:search" content="Modern Menagerie is a zoo-building and management simulation game set in 1962. You fence yards, plant habitat, buy animals, hire keepers and balance the books, with land, marine and prehistoric species. Isometric 3D paper-model look with mid-century modern buildings. Tycoon game, zoo sim, park builder.">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0B6E72;overscroll-behavior:none}#c{position:fixed;inset:0;width:100%;height:100%;touch-action:none;display:block}#ui{position:fixed;inset:0;pointer-events:none}#wait{position:fixed;inset:0;display:grid;place-content:center;padding:0 max(24px,50% - 280px);color:#fff;font:600 20px/1.4 system-ui,sans-serif;text-align:center}[data-ready] #wait{display:none}</style>
${css}
</head>
<body>
<canvas id="c" aria-label="The zoo"></canvas>
<div id="ui"></div>
<div id="wait">Opening the gates</div>
<script>addEventListener('error',function(e){var w=document.getElementById('wait');if(!e.message||document.documentElement.dataset.ready)return;w.textContent='The gates are stuck. The zoo could not be opened in this browser. Reload the page to try again.'})</script>
<noscript>This game needs JavaScript and WebGL.</noscript>
${js}
</body>
</html>
`;
writeFileSync(out + '/index.html', page('<link rel="stylesheet" href="game.css">', '<script src="game.js"></script>'));
{ const html = page(`<style>${get('.css').replace(/<\/style/gi, '')}</style>`, '%%JS%%'); writeFileSync(out + '/modern-menagerie.html', html.split('%%JS%%').join('<script>' + get('.js').replace(/<\/script/gi, '<\\/script') + '</script>')); }
for (const f of ['index.html', 'game.js', 'game.css', 'modern-menagerie.html']) try { console.log(f, (statSync(out + '/' + f).size / 1024).toFixed(0) + ' KB'); } catch { console.log(f, 'missing'); }
