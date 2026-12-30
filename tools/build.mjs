// dist/index.html + game.js + game.css (for hosting) and dist/<name>.html (one file, opens offline). The name comes from src/core/brand.ts.
// node tools/build.mjs [folder] builds somewhere else.
import { raster } from './raster.mjs';
import { embeddedModels } from './embedded-models.mjs';
import { build } from 'esbuild'; import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
const out = process.argv[2] ?? 'dist'; mkdirSync(out, { recursive: true });
/** The brand and the sign, as text. */
const face = await build({ stdin: { contents: "export * from './src/core/brand.ts'; export { logo } from './src/ui/logo.ts'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { NAME, TAGLINE, FILE, logo } = await import('data:text/javascript;base64,' + Buffer.from(face.outputFiles[0].text).toString('base64'));
const writer = await build({ entryPoints:['src/save-worker.ts'], minify:true, bundle:true, format:'iife', target:'es2022', write:false, legalComments:'none' });
const common = { define:{ ...await raster(), ZOO_SAVE_WRITER:JSON.stringify(writer.outputFiles[0].text) }, plugins:[embeddedModels], entryPoints: { game: 'src/main.ts' }, bundle: true, format: 'iife', target: 'es2022', loader: { '.woff2': 'dataurl', '.webp': 'dataurl' }, logLevel: 'warning', legalComments: 'eof' };
const min = await build({ ...common, outdir: out, minify: true, write: false }), get = e => min.outputFiles.find(f => f.path.endsWith(e))?.text ?? '';
{ const js = get('.js'), at = js.search(/\bprocess\.(env|argv)\b/); if (at >= 0) throw new Error('A browser has no "process": ' + js.slice(Math.max(0, at - 60), at + 40)); }
// A site that is put on the web gets the small one. Working on the game is easier with the other.
if (process.env.SITE_URL) for (const e of ['.js', '.css']) writeFileSync(`${out}/game${e}`, get(e)); else await build({ ...common, outdir: out });
const about = `${NAME} is a zoo building game for the browser. Build exhibits, adopt lions, elephants, dolphins and dinosaurs, hire zookeepers and make your guests smile. Play the scenarios or build the zoo of your dreams in freeform. Free, nothing to install.`;
const still = f => { const p = `src/ui/art/${f}.webp`; return existsSync(p) ? `url(data:image/webp;base64,${readFileSync(p).toString('base64')})` : 'none'; };
const icon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="2" y="2" width="60" height="60" rx="15" fill="#3F8424" stroke="#1D3F12" stroke-width="4"/><g fill="#FFD02E" stroke="#3E2611" stroke-width="3"><ellipse cx="32" cy="42" rx="13" ry="10.500"/><ellipse cx="15.500" cy="30" rx="5.500" ry="7.500" transform="rotate(-24 15.500 30)"/><ellipse cx="25.500" cy="19" rx="5.500" ry="7.800" transform="rotate(-8 25.500 19)"/><ellipse cx="38.500" cy="19" rx="5.500" ry="7.800" transform="rotate(8 38.500 19)"/><ellipse cx="48.500" cy="30" rx="5.500" ry="7.500" transform="rotate(24 48.500 30)"/></g></svg>');
// Keep the license texts with the embedded library and fonts when the HTML travels alone.
const notices = ['three', '@fontsource/lilita-one', '@fontsource-variable/signika', '@fontsource-variable/roboto-slab']
  .map(pkg => pkg + '\n' + readFileSync(`node_modules/${pkg}/LICENSE`, 'utf8')).join('\n\n') + '\n\n' + readFileSync('src/render/SURFACES.md', 'utf8');
/** The picture that comes with a link to the hosted game. Other sites want it by its full address, so that part needs SITE_URL. */
const site = process.env.SITE_URL?.replace(/\/*$/, '/');
const card = `<link rel="artifact-thumbnail" href="preview.jpg">
` + (site ? `<meta property="og:type" content="website"><meta property="og:title" content="${NAME}"><meta property="og:description" content="${about}"><meta property="og:url" content="${site}">
<meta property="og:image" content="${site}preview.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${NAME}: ${TAGLINE}"><meta name="twitter:card" content="summary_large_image">
` : '');
const page = (css, js, extra = '') => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${NAME}</title>
<meta name="description" content="${about}">
<meta name="claude:search" content="${about} Isometric 3D zoo builder and park management game with land, marine and prehistoric animals, thirteen scenarios and a tutorial.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#5B3A1E">
<link rel="icon" href="${icon}">
${extra}<script type="text/plain" id="third-party-licenses">${notices.replace(/<\/script/gi, '<\\/script')}</script>
<style>:root{--still:${still('cover')}}@media (max-aspect-ratio:1/1){:root{--still:${still('cover-portrait')}}}html,body{margin:0;height:100%;overflow:hidden;background:#7DC4F0;overscroll-behavior:none}#c{position:fixed;inset:0;width:100%;height:100%;touch-action:none;display:block}#ui{position:fixed;inset:0;pointer-events:none}</style>
${css}
</head>
<body>
<canvas id="c" aria-label="Your zoo"></canvas>
<div id="ui"></div>
<div id="wait"><div class="title-sign">${logo(NAME, TAGLINE).replaceAll('lg-', 'lw-')}</div><div class="wait-box"><p>Waking up the animals</p><i></i></div></div>
<script>addEventListener('error',function(e){var w=document.querySelector('#wait p');if(!e.message||document.documentElement.dataset.ready)return;w.textContent='The zoo could not be opened in this browser. Reload the page to try again.';document.documentElement.dataset.failed='1'})</script>
<noscript><style>#wait{display:none}</style><p style="position:fixed;inset:0;display:grid;place-content:center;margin:0;padding:24px;font:600 20px/1.4 system-ui,sans-serif;text-align:center">${NAME} needs JavaScript. Turn it on in your browser settings and reload the page.</p></noscript>
${js}
</body>
</html>
`;
writeFileSync(out + '/index.html', page('<link rel="stylesheet" href="game.css">', '<script src="game.js"></script>', card)); copyFileSync('src/ui/art/preview.jpg', out + '/preview.jpg');
{ const html = page(`<style>${get('.css').replace(/<\/style/gi, '')}</style>`, '%%JS%%'); writeFileSync(`${out}/${FILE}.html`, html.split('%%JS%%').join('<script>' + get('.js').replace(/<\/script/gi, '<\\/script') + '</script>')); }
rmSync(out + '/modern-menagerie.html', { force: true });   // what the one-file game used to be called
for (const f of ['index.html', 'game.js', 'game.css', `${FILE}.html`]) try { console.log(f, (statSync(out + '/' + f).size / 1024).toFixed(0) + ' KiB'); } catch { console.log(f, 'missing'); }
