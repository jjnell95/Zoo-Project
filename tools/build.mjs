// dist/index.html + game.js + game.css (for hosting) and dist/modern-menagerie.html (one file, opens offline).
import { build } from 'esbuild'; import { writeFileSync, mkdirSync, statSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
const common = { entryPoints: { game: 'src/main.ts' }, bundle: true, format: 'iife', target: 'es2022', loader: { '.woff2': 'dataurl' }, logLevel: 'warning', legalComments: 'eof' };
await build({ ...common, outdir: 'dist' });
const min = await build({ ...common, outdir: 'dist', minify: true, write: false }), get = e => min.outputFiles.find(f => f.path.endsWith(e))?.text ?? '';
const page = (css, js) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Modern Menagerie</title>
<meta name="claude:search" content="Modern Menagerie is a zoo-building and management simulation game set in 1962. You fence yards, plant habitat, buy animals, hire keepers and balance the books, with land, marine and prehistoric species. Isometric 3D paper-model look with mid-century modern buildings. Tycoon game, zoo sim, park builder.">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0B6E72;overscroll-behavior:none}#c{position:fixed;inset:0;width:100%;height:100%;touch-action:none;display:block}#ui{position:fixed;inset:0;pointer-events:none}#wait{position:fixed;inset:0;display:grid;place-content:center;color:#fff;font:600 20px/1.3 system-ui,sans-serif;text-align:center}[data-ready] #wait{display:none}</style>
${css}
</head>
<body>
<canvas id="c" aria-label="The zoo"></canvas>
<div id="ui"></div>
<div id="wait">Opening the gates</div>
<noscript>This game needs JavaScript and WebGL.</noscript>
${js}
</body>
</html>
`;
writeFileSync('dist/index.html', page('<link rel="stylesheet" href="game.css">', '<script src="game.js"></script>'));
{ const html = page(`<style>${get('.css').replace(/<\/style/gi, '')}</style>`, '%%JS%%'); writeFileSync('dist/modern-menagerie.html', html.split('%%JS%%').join('<script>' + get('.js').replace(/<\/script/gi, '<\\/script') + '</script>')); }
for (const f of ['index.html', 'game.js', 'game.css', 'modern-menagerie.html']) try { console.log(f, (statSync('dist/' + f).size / 1024).toFixed(0) + ' KB'); } catch { console.log(f, 'missing'); }
