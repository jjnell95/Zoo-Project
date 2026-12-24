// Optional printable handbook. Uses the game's data and illustrations. Run from the
// project root with the same Playwright installation as tools/catalogue.mjs.
import { build } from 'esbuild';
import { inflateRawSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const output = process.argv[2] ?? 'dist/field-guide.pdf';
const data = await build({
  stdin: { resolveDir: '.', loader: 'ts', contents: `
    export { NAME } from './src/core/brand.ts';
    export { logo } from './src/ui/logo.ts';
    export { columns, sheets } from './src/ui/art/index.ts';
    export { SPECIES, BUILDINGS, PROPS, TERRAIN, DIGS } from './src/content/index.ts';
    export { SANDBOX } from './src/content/index.ts';
    export { createSim, loadSim } from './src/sim/sim.ts';
    export { blankPlot } from './src/content/creative.ts';
    export { habitatFor } from './src/sim/habitats.ts';
    export { money } from './src/core/money.ts';
  ` },
  bundle: true, format: 'esm', platform: 'node', loader: { '.webp': 'dataurl' }, write: false,
});
const { NAME, logo, columns, sheets, SPECIES, BUILDINGS, PROPS, TERRAIN, DIGS, SANDBOX, blankPlot, createSim, loadSim, habitatFor, money } =
  await import('data:text/javascript;base64,' + Buffer.from(data.outputFiles[0].text).toString('base64'));
const embed = (file, type) => 'data:' + type + ';base64,' + readFileSync(file).toString('base64');
const font = file => embed('node_modules/' + file, 'font/woff2');
const pages = [];
const count = group => Object.values(SPECIES).filter(a => a.group === group).length;
const marine = 5 + Math.ceil(count('land') / 7);
const prehistoric = marine + Math.ceil(count('marine') / 7);
const fossil = prehistoric + Math.ceil(count('prehistoric') / 6);
const perPage = 18, parkMap = fossil + Math.ceil(DIGS.length / perPage);
const sprite = (type, id, size) => {
  const i = sheets[type].ids.indexOf(id);
  if (i === -1) throw new Error('Missing illustration ' + id);
  return `<i class="pic ${type}" style="--s:${size}px;background-position:${-size * (i % columns)}px ${-size * Math.floor(i / columns)}px"></i>`;
};
const two = n => String(n).padStart(2, '0');
const sheet = (theme, label, title, intro, body) => {
  const n = pages.length + 1;
  pages.push(`<section id="p${n}" class="${theme}">
    <header><b>${NAME}</b> <span>Field guide</span> <strong>${label}</strong></header>
    <h1>${title}</h1><p class="intro">${intro}</p>${body}
    <footer><a href="#p1">Contents</a><a href="#p5">Land</a><a href="#p${marine}">Ocean</a><a href="#p${prehistoric}">Dinosaurs</a><a href="#p${fossil}">Fossil sites</a><a href="#p${parkMap}">Park map</a><b>${two(n)}</b></footer>
  </section>`);
};
const contents = [[2,'First steps'],[3,'Guest experiences'],[4,'Planting ideas'],[5,'Land animals'],[marine,'Marine life'],[prehistoric,'Prehistoric life'],[fossil,'Fossil sites'],[parkMap,'Park map']];
pages.push(`<section class="cover" id="p1">
  ${logo(NAME)}
  <div class="guide"><h1>Field guide</h1><p>${Object.keys(SPECIES).length} species and their habitats</p></div>
  <nav>${contents.map(([n, t]) => `<a href="#p${n}"><b>${two(n)}</b>${t}</a>`).join('')}</nav>
</section>`);

sheet('land', 'Getting started', 'Build your first exhibit',
  'Explore Suncrest in <b>Creative zoo</b>, or choose <b>Freeform</b> and <b>Empty plot</b>. For the most space, open <b>More options</b> and select <b>Vast</b> (128 × 128).',
  `<img class="park" src="${embed('docs/suncrest.jpg','image/jpeg')}" alt="Suncrest Zoo">
  <div class="how">
    <div><h2>1 &nbsp; Pick an animal</h2><p>Open Adopt and pick a species. Choose Build habitat. A Box uses less fencing, Natural has room for young animals, and Reserve leaves extra space.</p></div>
    <div><h2>2 &nbsp; Shape the exhibit</h2><p>Turn with R or shuffle with F. Place the outline on open land. On a touch screen, tap to preview and confirm with Build. Undo takes the whole plan back.</p></div>
    <div><h2>3 &nbsp; Move them in</h2><p>Pick a pair or group. Check Name on adoption to give each animal a name. Click inside the fence. Hire a zookeeper or, for a tank, a marine specialist.</p></div>
    <div><h2>4 &nbsp; Open a path</h2><p>Connect the entrance to the fence. Face the doors of shops toward the path. Add a restroom and trash cans, then hire a maintenance worker to make the rounds.</p></div>
  </div><aside><b>Camera</b> &nbsp; Drag to move &nbsp; · &nbsp; Wheel to zoom &nbsp; · &nbsp; Q and E to turn &nbsp; · &nbsp; P for a postcard</aside>`);

const stops = [
  ['wildlife_express', 'Take a ride', 'Leave a large square for the Wildlife Express. The little train comes with a circular track. A carousel or Turtle twirl fits a smaller corner.'],
  ['show_stadium', 'Put on a show', 'Place a show stadium beside a tank with dolphins and a path at the front. Watch the seats fill, then look for the first leap.'],
  ['tree_house', 'Make a lookout', 'Try a viewing hut or a treehouse where a path passes an exhibit. Leave a quiet side with cover so shy animals can retreat.'],
  ['encounter', 'Host a feeding talk', 'Connect the station to a view of the animals within five path tiles. Hire a tour guide. Select the station to set the interval, then check the calendar for the next talk.'],
  ['rainforest_cafe', 'Plan a lunch stop', 'Put a cafe on a busy path. Offer lemonade, pizza or pretzels on the far side of a long walk. Give people a table and a bin nearby.'],
  ['family_room', 'Give families a break', 'Space restrooms, seats and drinking fountains around the park. Look in Guests for hungry, thirsty or tired groups and jump to the right service.'],
  ['sponsor', 'Find animal sponsors', 'Place the sponsorship booth near a popular exhibit. Guests can support an animal they saw. Look up its name in the animal list and check the Guests tab.'],
];
sheet('ocean', 'Guest experiences', 'A day at the zoo',
  'Open a guest’s <b>Passport</b>. Look for three animal sightings, a meal, a ride or show, a discovery and a souvenir. Three different stamps earn an explorer badge.',
  stops.map(([id,title,copy]) => `<article class="stop">${sprite('building',id,99)}<div><h2>${title}</h2><p>${copy}</p></div></article>`).join('') +
  '<aside>Choose <b>Make a postcard</b> from a guest’s passport to save a picture with their stamps.</aside>');


// These combinations use the actual catalog materials, including the plants that require water.
const palettes = [
  ['Savanna', 'savanna', 'clay', 'acacia', 'elephant_grass', 'termite_mound'],
  ['Rainforest', 'jungle', 'moss', 'kapok', 'tree_fern', 'bromeliad'],
  ['Temperate forest', 'woodland', 'meadow', 'oak', 'maple', 'berry_bush'],
  ['Dry valley', 'sand', 'dunes', 'date_palm', 'barrel_cactus', 'sandstone_slab'],
  ['High mountains', 'scree', 'shale', 'spruce', 'cushion_plant', 'slate'],
  ['Marsh and pond', 'peat', 'fresh', 'reeds', 'papyrus', 'lotus'],
  ['Ancient forest', 'jungle', 'shale', 'cycad', 'ginkgo', 'giant_fern'],
  ['Tropical tank', 'reef', 'lagoon', 'staghorn_coral', 'anemone', 'sponge'],
];
sheet('land', 'Planting ideas', 'Ground, trees and water',
  'Use Build to paint a base and a second texture. Place a few tall plants first, then fill the gaps with smaller ones. These combinations are a starting point for your own designs.',
  palettes.map(([label, ...ids]) => `<article class="palette"><h2>${label}</h2>${ids.map((id,i) => {
    const item = i < 2 ? TERRAIN[id] : PROPS[id];
    return `<div>${sprite(i < 2 ? 'terrain' : 'prop', id, 61)}${item.name}</div>`;
  }).join('')}</article>`).join('') +
  '<aside>Lotus grows in water. Reef animals need a glass tank. Check each species’ preferences before planting inside a fence.</aside>');

// Print real planner footprints. Coordinates use the same tile units as the game.
const sim = createSim({ scenario: blankPlot({ ...SANDBOX, climate: 'tropical', size: [48, 48] }), zooName: NAME, freeBuild: true, allResearch: true });
const plan = a => {
  const { width, depth, ground, plants, structures } = habitatFor(sim, { type: 'habitat', species: a.id, style: 'natural', x: 24, y: 24, variation: 0 });
  const x = 24 - (width >> 1), y = 24 - (depth >> 1);
  const rect = (x,y,w,h,color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
  return `<div class="plan"><svg viewBox="${x - .1} ${y - .1} ${width + .2} ${depth + .2}" xmlns="http://www.w3.org/2000/svg">
    ${ground.map(t => rect(t.x,t.y,1.02,1.02,TERRAIN[t.soil].color)).join('')}
    ${plants.map(p => `<circle cx="${p.x}" cy="${p.y}" r=".32" fill="${PROPS[p.def].kind === 'rock' ? '#706350' : '#286238'}"/>`).join('')}
    ${structures.map(b => rect(b.x+.04,b.y+.04,BUILDINGS[b.def].w-.08,BUILDINGS[b.def].d-.08,'#A84C20')).join('')}
  </svg>${a.water === 'aquatic' ? 'Tank' : 'Natural'} · ${width} × ${depth}</div>`;
};
for (const [group,label,per,first] of [['land','Land animals',7,5],['marine','Marine life',7,marine],['prehistoric','Prehistoric life',6,prehistoric]]) {
  const animals = Object.values(SPECIES).filter(a => a.group === group).sort((a,b) => a.name.localeCompare(b.name, 'en'));
  if (pages.length + 1 !== first) throw new Error('Update the collection page numbers');
  for (let j = 0; j < animals.length; j += per) {
    const part = animals.slice(j, j + per);
    const profiles = part.map(a => {
      const groupSize = a.groupMin === a.groupMax ? a.groupMin : a.groupMin + ' to ' + a.groupMax;
      return `<article class="profile" id="bio-${a.id}">
        ${sprite('species', a.id, 105)}
        <div><h2>${a.name}</h2><div class="spec">${money(a.cost)} each &nbsp; · &nbsp; Group of ${groupSize} &nbsp; · &nbsp; ${a.space} tiles + ${a.spaceEach} per extra animal</div>
          <p>${a.designNote}</p></div>${plan(a)}
      </article>`;
    }).join('');
    sheet(group, label + ' &nbsp; / &nbsp; ' + (j / per + 1) + ' of ' + Math.ceil(animals.length / per), label,
      'The maps show a Natural plan on level tropical ground. The numbers below each map give the width and depth in tiles. The price covers one animal. Construction costs extra.',
      `<div class="profiles">${profiles}</div><div class="key"><span>Plant</span><span>Rock</span><span>Shelter or toy</span><em>${part[0].name} to ${part.at(-1).name}</em></div>`);
  }
}
const places = Math.ceil(DIGS.length / (parkMap - fossil));
for (let i = 0; i < DIGS.length; i += places) {
  sheet('prehistoric', 'Research', 'Where to dig',
  'Research Fossil digs, build a Dinosaur lab and start an expedition. Each trip brings back part of a specimen. Complete the research for that animal and reach 100% before adopting it.',
  `<table><thead><tr><th>Expedition</th><th>Cost</th><th>Months</th><th>Species you can find</th></tr></thead>
   <tbody>${DIGS.slice(i, i + places).map(d => `<tr><td><b>${d.name}</b></td><td>${money(d.cost)}</td><td>${d.months}</td>
     <td>${Object.keys(d.yields).map(id => `<a href="#bio-${id}">${SPECIES[id].name}</a>`).join(', ')}</td></tr>`).join('')}</tbody></table>
   <aside>For a zoo where all the species are ready to adopt, start with <b>Creative zoo</b> or choose <b>All unlocked</b> in Freeform.</aside>`);
}


/** Plan view of the actual bonus park. A moving animal never moves its enclosure on paper. */
const atlas = loadSim(inflateRawSync(Buffer.from(readFileSync('src/content/atlas-gardens.zoo.txt','utf8').trim().slice(4), 'base64')).toString());
const { world, exhibits, buildings } = atlas.state;
const svg = [], marks = [];
for (let y = 0; y < world.h; y++) {
  for (let x = 0; x < world.w; x++) {
    if (!world.path[y * world.w + x]) continue;
    let end = x + 1;
    while (end < world.w && world.path[y * world.w + end]) end++;
    svg.push(`<rect x="${x}" y="${y}" width="${end-x}" height="1.02" fill="#fff6d9"/>`);
    x = end - 1;
  }
}
const location = (x,y) => `left:${100*x/world.w}%;top:${100*y/world.h}%`;
const tints = { mesozoic:'#ffd6a0', boreal:'#dce9da', wetland:'#bce4cf', savanna:'#ffebad', prairie:'#e0edaf', polar:'#e4f8fa', alpine:'#deedeb', desert:'#ffdfaf', rainforest:'#baebbe' };
for (const ex of exhibits) {
  const animal = atlas.d.animalsIn(ex.id)[0], species = SPECIES[animal.species];
  const xs = ex.tiles.map(t => t % world.w), ys = ex.tiles.map(t => Math.floor(t / world.w));
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs)+1-x, h = Math.max(...ys)+1-y;
  const color = ex.tank ? '#aff0f3' : tints[species.biome] || '#e6efb5';
  const size = Math.round(Math.min(63, w*5.34, h*6.3));
  svg.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${color}" stroke="${ex.tank?'#36838a':'#597447'}" stroke-width=".22"/>`);
  marks.push(`<a style="${location(x+w/2,y+h/2)}" href="#bio-${species.id}" aria-label="${species.name}">${sprite('species',species.id,size)}</a>`);
}
for (const b of buildings) {
  const d = BUILDINGS[b.def];
  if (!['show_stadium','wildlife_express','ferris_wheel','fossil_pit','fossil_arch','aviary','splash_pad','butterfly_dome','tree_house','reef_tunnel','touch_pool','whale_fountain','fountain','reptile_house','rock_falls','gazebo','primate_house','insect_house','lighthouse','carousel'].includes(d.id)) continue;
  const [w,h] = b.rot%2 ? [d.d,d.w] : [d.w,d.d];
  marks.push(`<span style="${location(b.x+w/2,b.y+h/2)}">${sprite('building',d.id,Math.min(31,Math.max(19,w*6.1)))}</span>`);
}
sheet('land','Bonus park','Atlas Gardens',
  `Choose <b>Load game</b>, then <b>Atlas Gardens</b>. The park opens paused with ${atlas.state.animals.length} animals. Press Space to play. Select a portrait on this map to read about that animal.`,
  `<div class="atlas"><svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg">
      <rect width="128" height="128" fill="#729564"/><rect x="2" y="2" width="124" height="124" rx="3" fill="#a9c779"/>
      ${svg.join('')}</svg>${marks.join('')}
    <b class="arch" style="${location(29,64.5)}">Fossil trail &nbsp; / &nbsp; Savanna</b>
    <b class="arch" style="${location(99,64.5)}">Ocean walk &nbsp; / &nbsp; Forest</b>
    <b class="arch gate" style="${location(64,124)}">Entrance</b>
   </div>
   <div class="mapnote">To keep your changes, use <b>Options → Save → Download zoo</b>. Open your copy with <b>Load game → Open zoo file</b>.</div>`);

const css = `
@page { size: letter; margin: 0 }
@font-face {font-family: Signika; font-weight: 300 700; src: url('${font('@fontsource-variable/signika/files/signika-latin-wght-normal.woff2')}')}
@font-face {font-family: Lilita; src: url('${font('@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2')}')}
* {box-sizing: border-box; margin: 0}
body {font: 400 16px/1.22 Signika,sans-serif; color: #312515; -webkit-print-color-adjust: exact}
section {--main: #266143; --tint: #e7efdd; width:816px; height:1056px; background:#fffaf0; padding:38px 42px 33px; position:relative;
 display:flex; flex-direction:column; break-after:page; border-top:12px solid var(--main)}
section:last-child {break-after:auto}
.marine,.ocean {--main:#126174; --tint:#dff2ef}
.prehistoric {--main:#99471f; --tint:#f8e9d3}
a {text-decoration:none; color:inherit}
header,footer,.key {display:flex; align-items:center; gap:16px; color:var(--main)}
header,footer {font-weight:600; border-bottom:2px solid var(--main); padding-bottom:10px}
header strong,footer b {margin-left:auto}
header b,footer b {font:400 21px Lilita}
header span {padding-left:14px; border-left:2px solid #af9563}
footer {border-top:2px solid var(--main); padding:11px 0 0; border-bottom:0; gap:24px; margin-top:auto; font-size:15px}
h1,h2 {font-family:Lilita; font-weight:400; color:var(--main)}
h1 {font-size:45px; line-height:1.03; margin:20px 0 9px}
h2 {font-size:23px; line-height:1.08; margin-bottom:4px}
.intro {font-size:18px; margin-bottom:15px; line-height:1.29}
aside {background:var(--tint); color:var(--main); padding:12px 16px; font-size:16px; margin-top:15px; border-radius:8px}
.cover {border:0; text-align:center; background:#154c3c; padding-top:212px; align-items:center; isolation:isolate}
.cover:before,.cover:after {content:'';position:absolute; z-index:-1; left:0; right:0; height:46%; background:url('${embed('src/ui/art/cover-portrait.webp','image/webp')}') center 4% /100% auto no-repeat}
.cover:before {top:0}
.cover:after {bottom:0; background-position:center 92%}
.logo {width:525px; font-family:"Lilita One",Lilita; filter:drop-shadow(0px 6px 6px #20170466)}
.guide {margin-top:-15px; width:816px; padding:7px 40px 15px; background:#154c3c; border-block:4px solid #fcd77a; color:#fff7de; box-shadow:0 4px 0 #2d2517}
.guide h1 {color:#ffda72; font-size:53px; margin:0 0 3px}
.guide p {font-weight:600; font-size:21px}
nav {padding:11px 19px; margin-top:17px; width:444px; background:#fff8e4f7; border:3px solid #715330; color:#24563f; border-radius:15px; font-size:19px; font-weight:600; display:grid; gap:10px 18px; grid-template-columns:1fr 1fr; text-align:left; box-shadow:0 3px 0 #402904}
nav b {margin-right:10px; color:#93461f}
.atlas {position:relative; width:704px; height:704px; flex:none; align-self:center; border:3px solid var(--main); border-radius:13px; overflow:hidden}
.atlas svg {width:100%; height:100%}
.atlas a,.atlas span,.arch {position:absolute; transform:translate(-50%,-50%); display:block}
.arch {font-size:13px; line-height:18px; white-space:nowrap; background:#285d42; color:#fff7df; border-radius:8px; padding:0 9px}
.arch.gate {background:#8c471d}
.mapnote {font-size:15px; color:var(--main); margin:11px 14px 5px}
.park {width:100%; height:404px; object-fit:cover; border:3px solid #6b4c26; border-radius:12px}
.how {display:grid; grid-template-columns:1fr 1fr; gap:16px 26px; margin-top:22px}
.how p,.stop p {font-size:17px;line-height:1.28}
.pic {height:var(--s); width:var(--s); background-size:calc(var(--s) * ${columns}) auto; background-repeat:no-repeat; display:block; flex:none}
${['species','building','prop','terrain'].map(k => `.pic.${k}{background-image:url('${sheets[k].src}')}`).join('\n')}
article {border-bottom:1px solid #d7c9a8; display:flex; align-items:center; gap:14px}
.stop {height:99px; gap:18px}
.stop .pic {width:99px}
.palette {display:grid; grid-template-columns:154px repeat(5,1fr); gap:7px; height:87px}
.palette div {font-size:14px; text-align:center; line-height:1.01; font-weight:500}
.palette h2 {font-size:21px; max-width:136px}
.palette i {margin:auto; height:56px}
.profiles {height:714px; display:grid; grid-auto-rows:1fr}
.profile {gap:12px}
.profile .pic {margin-block:-3px}
.profile h2 {font-size:21px; margin:0}
.profile p {line-height:1.14; margin-top:4px; font-size:15.8px}
.spec {color:var(--main); font-size:15px; font-weight:600; margin-top:2px}
.plan {text-align:center; padding:5px 0; background:var(--tint); font-size:14px; color:var(--main); border-radius:8px; font-weight:600; width:136px; flex:none; margin-left:auto}
.plan svg {width:114px; height:61px; margin:0 auto 3px; display:block}
.key {margin-top:15px; font-size:14px; font-weight:500}
.key span:before {content:"";display:inline-block; width:10px; height:10px; background:#286238; border-radius:50%; margin-right:6px}
.key span:nth-child(2):before {background:#706350}
.key span:nth-child(3):before {background:#a84c20;border-radius:0}
.key em {margin-left:auto; font-style:normal}
table {border-collapse:collapse; width:100%; font-size:16px}
th {color:white; background:var(--main); text-align:left}
td,th {padding:7px 10px}
td a {text-decoration: underline; text-decoration-color:#bc945a; text-underline-offset:2px}
td:nth-child(3) {text-align:center}
td:first-child {width:216px}
tr:nth-child(even) {background:var(--tint)}
`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const page = await browser.newPage({viewport:{width:816,height:1056}});
  await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><title>${NAME} field guide</title>
    <style>${css}</style><body>${pages.join('')}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const issues = await page.evaluate(() => [...document.querySelectorAll('section')].flatMap(s => {
    const badLink = [...s.querySelectorAll('a')].find(a => !document.getElementById(a.hash.slice(1)));
    if (badLink) return [s.id + ' broken link ' + badLink.hash];
    const f = s.querySelector('footer');
    if (!f) return [];
    const clearance = s.getBoundingClientRect().bottom - f.getBoundingClientRect().bottom;
    if (clearance < 27 || s.scrollWidth > s.clientWidth) return [s.id + ' bottom margin ' + clearance];
    return [...s.querySelectorAll('article')].filter(a => a.scrollHeight > a.clientHeight+6).map(a => s.id+' '+a.innerText.slice(0,24));
  }));
  if (issues.length) throw new Error('Handbook layout overflow: ' + issues.join(', '));
  mkdirSync(dirname(output), { recursive: true });
  await page.pdf({path:output, printBackground:true, preferCSSPageSize:true, outline:true});
  console.log(output, pages.length, 'pages');
} finally { await browser.close(); }
