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
    export { FIELD_TOTAL } from './src/core/field-moments.ts';
    export { NAME } from './src/core/brand.ts';
    export { logo } from './src/ui/logo.ts';
    export { columns, sheets } from './src/ui/art/index.ts';
    export { parks } from './src/ui/parks.ts';
    export { SPECIES, BUILDINGS, PROPS, TERRAIN, DIGS, PROP_IDS, TERRAIN_IDS, soilType } from './src/content/index.ts';
    export { SANDBOX } from './src/content/index.ts';
    export { createSim, loadSim } from './src/sim/sim.ts';
    export { blankPlot } from './src/content/creative.ts';
    export { habitatFor } from './src/sim/habitats.ts';
    export { money } from './src/core/money.ts';
  ` },
  bundle: true, format: 'esm', platform: 'node', loader: { '.webp': 'dataurl', '.txt': 'text' }, write: false,
});
const { FIELD_TOTAL, NAME, logo, columns, sheets, parks, PROP_IDS, TERRAIN_IDS, soilType, SPECIES, BUILDINGS, PROPS, TERRAIN, DIGS, SANDBOX, blankPlot, createSim, loadSim, habitatFor, money } =
  await import('data:text/javascript;base64,' + Buffer.from(data.outputFiles[0].text).toString('base64'));
const embed = (file, type) => 'data:' + type + ';base64,' + readFileSync(file).toString('base64');
const font = file => embed('node_modules/' + file, 'font/woff2');
const pages = [];
const count = group => Object.values(SPECIES).filter(a => a.group === group).length;
const marine = 5 + Math.ceil(count('land') / 7);
const prehistoric = marine + Math.ceil(count('marine') / 7);
const legends = prehistoric + Math.ceil(count('prehistoric') / 6);
const fossil = legends + Math.ceil(count('cryptid') / 6);
const perPage = 18, parkMap = fossil + Math.ceil(DIGS.length / perPage);
const wildlife = parkMap + parks.length, office = wildlife + 1, giants = office + 1, islands = giants + 1, encounters = islands + 1, lodge = encounters + 1, spot = lodge + 1, staff = spot + 1, mood = staff + 1, walks = mood + 1, terrain = walks + 1;
const scenery = terrain + Math.ceil(TERRAIN_IDS.length / 16);
const facilities = scenery + Math.ceil(PROP_IDS.length / 20);
const tours = parks.map(park => {
  const sim = loadSim(inflateRawSync(Buffer.from(park.code.trim().slice(4), 'base64')).toString());
  return { ...park, sim, residents: new Set(sim.state.animals.map(a => a.species)) };
});
const home = id => {
  const park = tours.findIndex(p => p.residents.has(id));
  if (park < 0) throw new Error('No tour for ' + id);
  return parkMap + park;
};
const sprite = (type, id, size) => {
  const i = sheets[type].ids.indexOf(id);
  if (i === -1) throw new Error('Missing illustration ' + id);
  return `<img class="pic" data-atlas="${type}" data-cell="${i}" alt="" style="--s:${size}px">`;
};
const two = n => String(n).padStart(2, '0');
const sheet = (theme, label, title, intro, body) => {
  const n = pages.length + 1;
  pages.push(`<section id="p${n}" class="${theme}">
    <header><b>${NAME}</b> <span>Field guide</span> <strong>${label}</strong></header>
    <h1>${title}</h1><p class="intro">${intro}</p>${body}
    <footer><a href="#p1">Contents</a><a href="#p5">Land</a><a href="#p${marine}">Ocean</a><a href="#p${prehistoric}">Dinosaurs</a><a href="#p${fossil}">Fossil sites</a><a href="#p${parkMap}">Maps</a><a href="#p${terrain}">Terrain</a><a href="#p${scenery}">Planting</a><a href="#p${facilities}">Buildings</a><b>${two(n)}</b></footer>
  </section>`);
};
const contents = [[2,'First steps'],[3,'Guest experiences'],[4,'Planting ideas'],[5,'Land animals'],[marine,'Marine life'],[prehistoric,'Prehistoric life'],[legends,'Folklore'],[fossil,'Fossil sites'],[parkMap,'Tour maps'],[wildlife,'Names and photos'],[office,'Growing a zoo'],[giants,'Whale Coast'],[islands,'Emerald Isles'],[encounters,'Wild Encounters'],[lodge,'Redwood Lodge'],[spot,'Six to spot'],[staff,'Care and cleanup'],[mood,'Guest mood'],[walks,'Guest routes'],[terrain,'Terrain'],[scenery,'Planting index'],[facilities,'Buildings']];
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
  ['Rainforest', 'jungle', 'moss', 'kapok', 'caladium', 'hibiscus'],
  ['Temperate forest', 'leaves', 'meadow', 'oak', 'maple', 'coneflower'],
  ['Dry valley', 'sand', 'dunes', 'date_palm', 'barrel_cactus', 'sandstone_slab'],
  ['High mountains', 'scree', 'shale', 'bristlecone', 'cushion_plant', 'slate'],
  ['Marsh and pond', 'peat', 'fresh', 'reeds', 'papyrus', 'lotus'],
  ['Ancient forest', 'jungle', 'shale', 'cycad', 'ginkgo', 'giant_fern'],
  ['Tropical tank', 'reef', 'lagoon', 'staghorn_coral', 'anemone', 'table_coral'],
];
sheet('land', 'Planting ideas', 'Ground, trees and water',
  'In Trees, choose a plant and select <b>Custom</b>. Mix up to six plants. Open <b>Balance</b> to favor a species. Raise drift breadth to make wider groups where a layout allows.',
  palettes.map(([label, ...ids]) => `<article class="palette"><h2>${label}</h2>${ids.map((id,i) => {
    const item = i < 2 ? TERRAIN[id] : PROPS[id];
    return `<div>${sprite(i < 2 ? 'terrain' : 'prop', id, 61)}${item.name}</div>`;
  }).join('')}</article>`).join('') +
  '<aside>Weights apply where each plant can grow. Save mixes in this browser. One Undo takes back the whole stroke.</aside>');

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
for (const [group,label,per,first] of [['land','Land animals',7,5],['marine','Marine life',7,marine],['prehistoric','Prehistoric life',6,prehistoric],['cryptid','Folklore',6,legends]]) {
  const animals = Object.values(SPECIES).filter(a => a.group === group).sort((a,b) => a.name.localeCompare(b.name, 'en'));
  if (pages.length + 1 !== first) throw new Error('Update the collection page numbers');
  for (let j = 0; j < animals.length; j += per) {
    const part = animals.slice(j, j + per);
    const profiles = part.map(a => {
      const groupSize = a.groupMin === a.groupMax ? a.groupMin : a.groupMin + ' to ' + a.groupMax;
      return `<article class="profile" id="bio-${a.id}">
        ${sprite('species', a.id, 105)}
        <div><h2>${a.name}</h2><div class="spec">${money(a.cost)} each &nbsp; · &nbsp; Group of ${groupSize} &nbsp; · &nbsp; ${a.space} tiles + ${a.spaceEach} per extra animal</div>
          <p>${a.designNote}</p></div><a href="#p${home(a.id)}" title="Visit ${a.name} on a park map">${plan(a)}</a>
      </article>`;
    }).join('');
    sheet(group, label + ' &nbsp; / &nbsp; ' + (j / per + 1) + ' of ' + Math.ceil(animals.length / per), label,
      group==='cryptid' ? 'These residents come from folklore. Meet them on a tour of The Hidden Glen. Their care and breeding are imagined. They earn no conservation credit.' :
      'Each plan shows a Natural habitat on flat tropical ground, measured in tiles. Select a plan to find the animal on a tour map. Prices exclude construction.',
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


// Plan views come from the tour saves. Destinations stay tied to exhibits
// even as the animals wander. Adjacent tiles of the same color share a run.
const archways = {
  'Whale Coast': [[15,3.1,'Silver Passage'],[53,3.1,'Sandbar Bay'],[43.5,25,'Shark Passage'],[11,47.1,'Tiger Lagoon']],
  'Mythic Isles': [[34,29,'Starfall Keep'],[36,5,'Ember Peak'],[58,24,'Serpent Marsh'],[56,61,'The Maelstrom']],
  'Thunder Basin': [[21,5,'Titan Grove'],[52,4,'Scarlet Ravine'],[35,40,'Fossil court'],[55,26,'Crown Point']],
  'Giant River': [[18,4,'Forest Cathedral'],[46,5,'Crescent Bay'],[17,41,'Shark gallery'],[47,58,'Ribbon Trench']],
  'Blossom Valley': [[33,28,'Garden island'],[14,22,'Cherry Meadow'],[49,39,'Crane Marsh'],[30,49,'Koi gallery']],
  'Emerald Isles': [[13,2.9,'Tree trail'],[45,2.9,'Aviaries'],[10,21.4,'Sunlit Hollow'],[44,37,'Reef Windows']],
  'Wild Encounters': [[51,43,'Orchid Walk'],[29,43,'Feeding talk'],[15,23,'Cretaceous Rise']],
  'Coast Redwood Lodge': [[16,30.5,'Dining terrace'],[38,31,'Bear hide'],[25,38,'Fern Creek']],
  'Southern Skies': [[28,24,'Three bridges'],[13,44.5,'Steppe Safari'],[33,15,'River to Ridge']],
  'Wildwood Reserve': [[23,12,'Rainforest'],[51,23,'Desert'],[16,49,'Deciduous woodland'],[46,54,'Taiga'],[26,39,'Island café']],
  'Willow Bend Zoo': [[52.5,86,'Fountain Court'], [14,60,'Treetop Hollow'], [43,24,'Savanna Walk'], [84,18,'Tarn Hill'], [58,60,'Willow Lake'], [82,79,'Kelp Cove']],
  'Fossil Coast': [[60,5,'Glacier Ridge'], [26,36,'Cypress Swamp'], [91,36,'Ancient Seas'], [60,80,'Tide Pools']],
  'Wild Shores': [[26,3.5,'Headwaters'], [84,3.5,'Sun Terraces'], [56,44.8,'Canopy Walk'], [56,74.5,'Lighthouse Lagoon'], [85,92,'Dolphin Theater']],
  'Canopy Bird Park': [[31,3.4,'Owl Ridge'], [32,25,'Lagoon'], [23,37,'Red Gum Walk']],
  'Lakeside Wildlife Park': [[64,47,'Kingfisher Island'], [39,4,'Fossil Basin'], [65,88,'Lakeside Gardens']],
  'Atlas Gardens': [[29,64.5,'Fossil trail / Savanna'], [99,64.5,'Ocean walk / Forest']],
};
for (const [i, park] of tours.entries()) {
  const { sim, name, residents } = park;
  const { world, exhibits, buildings, animals } = sim.state;
  const svg = [], marks = [];
  const islandsMap = name === 'Whale Coast' || name === 'Emerald Isles';
  const swatch = n => {
    if (world.path[n]) return '#fff6d9';
    const ground = TERRAIN[TERRAIN_IDS[world.terrain[n]]];
    if (ground.water) return ground.color;
    if (soilType(ground.id) === 'lawn') return '#a9c779';
    return ground.color + '79';
  };
  for (let y = 0; y < world.h; y++) {
    for (let x = 0; x < world.w;) {
      const color = swatch(y * world.w + x);
      let end = x + 1;
      while (end < world.w && swatch(y * world.w + end) === color) end++;
      svg.push(`<rect x="${x}" y="${y}" width="${end-x+.01}" height="1.02" fill="${color}"/>`);
      x = end;
    }
  }
  // The two island parks have intentionally planted corridors. Draw the
  // larger crowns at the actual tree sites and let the paths show through.
  if (islandsMap) {
    const tones = ['#5c984f','#619e61','#458154','#639654','#7fa444','#459667'];
    const blossoms = {frangipani:'#ffdec8',golden_shower:'#f8cc49',orchid_tree:'#ec98ba',silk_tree:'#f6948f'};
    for (const p of sim.state.props) {
      const tile = Math.floor(p.x) + world.w*Math.floor(p.y);
      if (PROPS[p.def].kind !== 'tree'||world.path[tile]||sim.d.exhibitAt[tile]) continue;
      const r = Math.min(.87,.2+PROPS[p.def].height*p.scale*.165);
      svg.push(`<g transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${r.toFixed(2)})">
        <circle cy=".22" r="1" fill="#366442"/>
        <circle r="1" fill="${tones[p.id%tones.length]}"/>
        <circle cx="-.22" cy="-.27" r=".5" fill="${blossoms[p.def]||'#a1c75b'}"/></g>`);
    }
  }
  const location = (x,y) => `left:${100*x/world.w}%;top:${100*y/world.h}%`;
  const tints = { mesozoic:'#ffd6a0', boreal:'#dce9da', wetland:'#bce4cf', savanna:'#ffebad', prairie:'#e0edaf', polar:'#e4f8fa', alpine:'#deedeb', desert:'#ffdfaf', rainforest:'#baebbe' };
  for (const ex of exhibits) {
    const animal = sim.d.animalsIn(ex.id)[0];
    if (!animal) continue;
    const species = SPECIES[animal.species];
    const xs = ex.tiles.map(t => t % world.w), ys = ex.tiles.map(t => Math.floor(t / world.w));
    const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs)+1-x, h = Math.max(...ys)+1-y;
    const lagoon = {atoll:'#a5f2ea',mangrove:'#b0e6d8',twilight:'#cbd3f4',pelagic:'#a6e0f5'};
    const color = ex.tank ? lagoon[ex.tankLight]||'#aff0f3' : tints[species.biome] || '#e6efb5';
    const size = Math.round(islandsMap ? Math.min(82,w*546/world.w,h*548/world.h) : Math.min(79,w*5.34*128/world.w,h*6.3*128/world.h));
    svg.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${islandsMap?2.2:1}" fill="${color}" stroke="${ex.tank?'#36838a':'#597447'}" stroke-width=".22"/>`);
    const path = ex.gallery || ex.aviary;
    if (path && islandsMap) {
      const at = t => (t%world.w+.5)+' '+(Math.floor(t/world.w)+.5);
      const d = `M${at(path.from)} L${at(path.to)}`;
      svg.push(`<path d="${d}" fill="none" stroke="#fff9dc" stroke-linecap="round" stroke-width=".88"/>
        <path d="${d}" fill="none" stroke="#5b6446" stroke-linecap="round" stroke-dasharray=".34 .85" stroke-width=".34"/>`);
    }
    marks.push(`<a style="${location(x+w/2,y+h/2)}" href="#bio-${species.id}" aria-label="${species.name}">${sprite('species',species.id,size)}</a>`);
  }
  for (const b of buildings) {
    const d = BUILDINGS[b.def];
    if (!['manta_gliders','whale_watch','coconut_cafe','predator_hide','valley_market','spring_washrooms','orchid_court','cloud_glasshouse','tide_lab','wildlife_studio','ranger_club','steppe_kitchen','show_stadium','wildlife_express','ferris_wheel','fossil_pit','fossil_arch','aviary','splash_pad','butterfly_dome','tree_house','reef_tunnel','touch_pool','whale_fountain','fountain','reptile_house','rock_falls','gazebo','primate_house','insect_house','lighthouse','carousel'].includes(d.id)) continue;
    const [w,h] = b.rot%2 ? [d.d,d.w] : [d.w,d.d];
    marks.push(`<span style="${location(b.x+w/2,b.y+h/2)}">${sprite('building',d.id,Math.min(31,Math.max(19,w*6.1)))}</span>`);
  }
  const links = tours.map((p,j) => i !== j ? `<a href="#p${parkMap + j}">${p.name} · ${parkMap+j}</a>` : '').join('');
  sheet('land','Zoo tours &nbsp; / &nbsp; ' + (i+1) + ' of ' + tours.length,name,
    name === 'Whale Coast' ? `Follow <b>Song of the Giants</b>. Dotted paths cross the shark tanks underwater. Pick a portrait for a plan. See <a href="#p${giants}"><b>Coast Patrol · ${giants}</b></a> for the sighting challenge.` :
    name === 'Emerald Isles' ? `Dotted paths mark aviary walks and reef tunnels. Pick a portrait for a plan. See <a href="#p${islands}"><b>Quokka&nbsp;Quest&nbsp;·&nbsp;${islands}</b></a> for the challenge.` :
    name === 'Coast Redwood Lodge' ? `Select <b>Zoo tours</b> to open this editable park with ${animals.length} elk and black bears in two separate habitats. Follow the paths to the creek. See <a href="#p${lodge}"><b>Lunch at the lodge · ${lodge}</b></a> to find a view from a table.` :
    name === 'Wild Encounters' ? `In <b>Zoo tours</b>, meet ${animals.length} residents from ${residents.size} species. Select a portrait to see its habitat plan. Read <a href="#p${encounters}"><b>Walk among the birds · ${encounters}</b></a> for the aviary and the feeding talk.` :
    park.challenge ? `Meet ${animals.length} animals from ${residents.size} species. Select a portrait to see a habitat plan. For a challenge with unlimited funds, try <b>Play ${park.challenge.title}</b>. See <a href="#p${office}"><b>Growing a zoo · ${office}</b></a> for tips.` :
    `Choose <b>Zoo tours</b> and open this park to meet ${animals.length} animals from ${residents.size} species. Select a portrait on this map to see a habitat plan. Open the <b>Park guide</b> in the game to find individual animals.`,
    `<div class="atlas"><svg viewBox="0 0 ${world.w} ${world.h}" xmlns="http://www.w3.org/2000/svg">
        <rect width="${world.w}" height="${world.h}" fill="#98b671"/>${svg.join('')}</svg>${marks.join('')}
        ${(archways[name] ?? []).map(([x,y,text]) => `<b class="arch" style="${location(x,y)}">${text}</b>`).join('')}
        <b class="arch gate" style="${location(world.w/2, world.h-4)}">Entrance</b>
     </div>
     <div class="mapnote"><a href="#p${wildlife}">Wildlife camera · ${wildlife}</a>${links}</div>`);
}

sheet('ocean','Wildlife camera','Meet the residents',
  'Open <b>Zoo tours → Must-see animals</b>. Pick a tiger to visit its lagoon. In <b>Field notes</b>, invite a stalk and watch for a gold star. Find all '+FIELD_TOTAL+' across eight parks.',
  `<img class="park camera" src="${embed('docs/field-notes.webp','image/webp')}" alt="A Sumatran tiger with field notes and portraits of the other animals on Whale Coast">
  <div class="how">
    <div><h2>Pick a name</h2><p>Choose the pencil, type a name or try Suggest, then save it. Open the Park guide with Shift + M. The Named tab takes you back to that animal.</p></div>
    <div><h2>Choose a route</h2><p>Use the arrows to change animals. Press T for an automatic tour. Press F for field notes. Pick a portrait to go straight to that animal.</p></div>
    <div><h2>Frame your picture</h2><p>Drag to turn and tilt. Pinch or scroll to zoom. Press R to reset. Pause with Space and press P for a postcard. Each star unlocks a Field stamp.</p></div>
    <div><h2>Bring the zoo home</h2><p>Choose Back to zoo, then Options → Save → Download zoo. Keep the file with your photos. To resume, choose Load game → Open zoo file.</p></div>
  </div><aside>Press <b>Shift + V</b> or tap <b>Watch</b> in a park to open the camera. Stars stay in this browser across zoos. Collect all ${FIELD_TOTAL} for a special postcard seal.</aside>`);

sheet('land', 'Park office', 'Growing a zoo',
  'In <b>Load game</b>, check <b>Start on live map</b> or press <b>Shift + U</b> in 3D. Watch staff, save and pause for emergencies. In <b>Park office</b> (<b>Shift + P</b> in 3D), set a guest target and choose <b>Grow gradually</b>.',
  `<img class="park" src="${embed('docs/southern-skies.webp','image/webp')}" alt="Guests beside the three bridges in Southern Skies">
  <div class="how">
    <div><h2>Watch the gate</h2><p>At least 85% full? After five steady days, the limit rises. If growth pauses, the office tells you why. Stop growth to restore manual settings.</p></div>
    <div><h2>Help the crew</h2><p>Use Care rounds for food, cleaning and vet visits. Choose <b>Local assignments</b> to find staff who cover only empty exhibits. Preview trash cans in the Park office.</p></div>
    <div><h2>Play Ranger Days</h2><p>Open Southern Skies under Zoo tours. Raise the target to 1,000. Guests who spot three species can earn a pin at the Junior ranger club. Try the quiz yourself.</p></div>
    <div><h2>Make it a day out</h2><p>Pick up a print of an animal a guest saw. Select the Wildlife studio, then Open gallery. Stop at the Steppe kitchen for a meal with no wrappers to drop.</p></div>
  </div><aside>Turn on <b>Quiet news</b> for warnings and replies. Read routine updates in Messages.</aside>`);

const tourWindow = (name, caption) => {
  const park = tours.find(p => p.name === name);
  return `<img class="park" src="${park.photo}" alt="${caption}">`;
};
const tourLink = name => {
  const n = parkMap + tours.findIndex(p => p.name === name);
  return `<a href="#p${n}"><b>${name} map · ${n}</b></a>`;
};
sheet('ocean','Whale Coast','Where the whales surface',
  'Choose <b>Whale Coast</b> on the title screen. At Mother’s Sound, watch the calf follow its mother. Find the telescope deck between the front gate and the glass.',
  `${tourWindow('Whale Coast','A southern right whale in the wildlife camera')}
  <div class="how">
    <div><h2>Catch a breach</h2><p>Press <b>Shift + V</b> and choose <b>Whales</b>. Find a southern right whale with open water ahead. Press <b>F</b> and invite a breach. Watch at the surface to earn a field star. Pause with Space at the crest.</p></div>
    <div><h2>Follow a hunter</h2><p>Switch to <b>Predators</b>. Watch a Sumatran tiger stalk through the clearing. Try a view from the front as the great hammerhead banks over the sand.</p></div>
    <div><h2>Give guests a view</h2><p>Point a deck at whales or a hide at predators. Press <b>R</b> to turn it. Turn the door toward a path. A gold ring marks the clearest view. Each viewer can earn one sighting.</p></div>
    <div><h2>Play Coast Patrol</h2><p>Record 60 whale and 70 predator sightings. Raise the guest target to 650 in Park office. Welcome 550 guests at once and hold guest happiness at 78 for a month.</p></div>
  </div><aside>${tourLink('Whale Coast')} &nbsp; A clear sighting earns twice the learning bonus during a display.</aside>`);

sheet('land','Emerald Isles','Under the island canopy',
  'Choose <b>Emerald Isles</b> on the title screen. Follow Island Families from the dolphins to Sunlit Hollow. Look for the smallest quokka, then cross the river to Ginger Heights.',
  `${tourWindow('Emerald Isles','A quokka among the grasses at Sunlit Hollow')}
  <div class="how">
    <div><h2>Plant a grove</h2><p>Press <b>J</b>. Mix figs and fruit trees with <b>Rainforest orchard</b>. Frame a path with <b>Golden walk</b>. Find planted enclosures under <b>Habitats → Nature plans → Islands</b>.</p></div>
    <div><h2>Color the water</h2><p>Place a <b>Coral windows</b> mix along the back of a tank or try the <b>Reef shelves</b> pattern. In <b>Aquarium lighting</b>, try Atoll for a reef or Moonlight for jellyfish.</p></div>
    <div><h2>Stop for a ride</h2><p>Place <b>Manta gliders</b> near an aquarium exit. Six rays seat two riders each. Companions watch from the corners. Add a Coconut café by the path.</p></div>
    <div><h2>Play Quokka Quest</h2><p>Adopt a pair of quokkas to grow the family to seven. Keep their happiness at 84 for a month. Give 30 glider rides and help guests earn 40 junior ranger pins.</p></div>
  </div><aside>${tourLink('Emerald Isles')} &nbsp; A party needs three different species for a pin at the ranger club.</aside>`);

sheet('ocean','Wild Encounters','Walk among the birds',
  'Choose <b>Wild Encounters</b> in Zoo tours. Find Orchid Walk to the east. Watch for groups crossing between the two doors. Then follow the path west to the giraffes.',
  `${tourWindow('Wild Encounters','The giraffe habitat and guest paths in Wild Encounters')}
  <div class="how">
    <div><h2>Make a bird walk</h2><p>Try rainbow lorikeets. Leave a straight strip of 5 to 22 level, dry tiles. Connect paths outside both ends to the entrance. In the exhibit, choose <b>Walk-through aviary</b>.</p></div>
    <div><h2>Look after the flock</h2><p>Give birds space to retreat. Check for a keeper, illness, stress or a missing path if groups stop entering. Closing the walk lets current visitors leave.</p></div>
    <div><h2>Invite a giraffe</h2><p>Set a <b>Feeding talk</b> against two glass panels with its door on a path. Leave two rows clear inside. Turn on <b>Giraffe browse deck</b> and hire a tour guide.</p></div>
    <div><h2>Watch for a bite</h2><p>Two groups can join. One adult offers a branch from keeper stock. Each giraffe can take one every ten days. If the animal declines, the guide talks about diet.</p></div>
  </div><aside>${tourLink('Wild Encounters')} &nbsp; Cross the river to see Quetzalcoatlus take flight.</aside>`);

sheet('land','Coast Redwood Lodge','Lunch at the lodge',
  'Open <b>Coast Redwood Lodge</b> in Zoo tours. Cross the west bridge past the quiet garden. The covered terrace looks out over Elk Meadow. To see black bears, take the east bridge.',
  `${tourWindow('Coast Redwood Lodge','Coast redwoods beside the covered dining terrace facing the meadow')}
  <div class="how">
    <div><h2>Check the view</h2><p>Select the terrace to see which tables are occupied and who spotted wildlife. Use <b>View habitat</b> and <b>Show views</b> to check the windows. Elk may be resting out of sight.</p></div>
    <div><h2>Follow a keeper</h2><p>On the Exhibit tab choose <b>Trace care</b> and <b>Meal delivery</b>. Keep the gate approach clear. Watch the food supply and the route when adding trees near the fence.</p></div>
    <div><h2>Build a terrace</h2><p>In Plazas (Shift + J), choose <b>Waterside terrace</b>. Leave an 11 × 7 site. Link the path to the entrance. Four groups can dine at a time and six more can wait.</p></div>
    <div><h2>Change the finish</h2><p>Use <b>District palettes</b> in Workshop (Shift + H) to refinish Fern Creek. Choose <b>Keep my design</b> on a building you want to leave as it is. Undo to compare.</p></div>
  </div><aside>${tourLink('Coast Redwood Lodge')} &nbsp; Save your changes to keep a personal copy.</aside>`);

const watchList = [
  ['humboldt_penguin','Burrow Beach','Watch a swimmer tuck its feet in a dive and climb back onto the bank. Check a den for eggs during nesting. Keep a quiet retreat behind the shore.'],
  ['atlantic_horseshoe_crab','Moon Tide','Go down to the sandy bottom of the saltwater tank. Look for the legs working below the shield as the crab searches the floor.'],
  ['tufted_capuchin','Nutcracker Grove','Follow a capuchin from the climbing poles to a treat barrel. Watch the hands during a puzzle. The troop still needs its food from a keeper.'],
  ['black_howler','Chorus Hill','Find a relaxed group in the canopy. Watch the throat and listen for a call. Look for the lighter coats of females and young.'],
  ['lowland_tapir','Tapir Backwaters','Wait by the muddy pool for a wallow. Follow the short trunk as the tapir investigates the ground. Young calves have pale stripes and spots.'],
  ['quetzalcoatlus','Cretaceous Rise','Give the animal room to launch, glide and land. Its movement and appearance are a reconstruction of a flying reptile from the Cretaceous.'],
];
sheet('land','Wild Encounters','Six to spot',
  `Find these residents on the ${tourLink('Wild Encounters')}. Select a portrait here to see its plan. In the game, select <b>Close-up</b> to follow an animal at its own pace.`,
  watchList.map(([id,area,copy]) => `<article class="stop sighting"><a href="#bio-${id}">${sprite('species',id,99)}</a><div><h2>${SPECIES[id].name} <small> · ${area}</small></h2><p>${copy}</p></div></article>`).join('') +
  '<aside>In Adopt, open <b>Compare</b> to check up to four species. Read the warning for each pair before you plan a shared enclosure. A moat cannot hold every animal.</aside>');

const remedies = [
  ['entrance','Crowds growing too fast','Pause with Space. In <b>Park office</b> (Shift + P), check the gate limit. <b>Stop growth</b> restores your earlier settings. Families already inside can finish their visit.'],
  ['bin','Litter by the food stands','Select <b>Plan trash cans</b> to preview sites before you spend. Check <b>View crew</b> for workers covering bins, litter and repairs. Leave some staff free to roam.'],
  ['exhibit_sign','A weakening fence','Check <b>Problems</b> to see who is coming. Inspect the barrier and follow the maintenance worker. A decorative rail or a line of trees cannot close a gap.'],
  ['keeper_station','An empty tray or dirty exhibit','Open <b>Care rounds</b> (Shift + E). Check <b>Local assignments</b> for missing cover. Select <b>Trace care</b> in an exhibit. A solid line shows an assigned route. A dashed line shows a possible one.'],
  ['vet_hospital','A sick animal','Look for a vet and check which habitats they cover. Follow the worker to the patient. If a route fails, check for solid obstacles. Workers can use open ground.'],
  ['filtration_plant','Cloudy water','Check tank quality and the marine biologist’s workload. Keep space clear along the rim. Look at the ladder route if a diver cannot reach the job.'],
  ['bench','Long walks and hungry guests','Use <b>Guest management</b> to find people who need help. Follow their paths to the nearest open facilities. A shop across the fence may be a long detour.'],
];
sheet('land','Park office','Care and cleanup',
  'Select the alert count beside the map to see current problems. Focus first on animals at risk and broken barriers. A job can already be on its way to being fixed.',
  remedies.map(([id,title,copy]) => `<article class="stop">${sprite('building',id,99)}<div><h2>${title}</h2><p>${copy}</p></div></article>`).join('') +
  '<aside>Open the <b>Live map</b> (Shift + U) to run a busy park in 2D and follow staff on duty.</aside>');

const helpPage=(title,intro,entries,end)=>sheet('land','Park office',title,intro,
  entries.map(([id,title,copy])=>`<article class="stop sighting">${sprite('building',id,99)}<div><h2>${title}</h2><p>${copy}</p></div></article>`).join('')+
  '<aside>'+end+'</aside>');
helpPage('Why are guests angry?',
  'Open <b>Park office</b> (Shift + P) and choose <b>Guest mood</b>. Start with angry visitors. The mood number counts everyone on site, including people walking out.',[
    ['entrance','Check the size of the problem','Each person counts once. A simulated group can stand for several families. Guests below 40 points are angry. Happy begins at 70. Compare <b>Still visiting</b> with <b>Heading home</b>.'],
    ['bench','Read a guest’s day','Pick a problem and select a group. Red dots mark angry guests. Switch to <b>Mood losses this visit</b> to see what cost them points. A cheerful remark can come from earlier in the day.'],
    ['drinking_fountain','Check the queue before buying anything','Thirsty guests may be stuck on a platform. Choose <b>Check waits</b> when it appears, or select <b>In line</b> at the top. Check how many angry people are in each queue.'],
    ['welcome_arch','Choose how to shorten the wait','Offer a walking route as well as a ride. <b>More departures</b> previews the extra upkeep. Starting frequent service returns riders to their platforms and resets their wait.'],
    ['snack_kiosk','Put the right service along the route','Use the service map to check walking distance to an open door. A guest on the way home can still stop nearby. Check capacity and prices before adding another counter.'],
    ['exhibit_sign','Look back after they leave','Expand <b>How scores work · Exit surveys</b> for this month or last month. Each setback shows how many affected guests left angry. Location links show one recent example.'],
  ],'One person may be both thirsty and tired. Counts across issues can overlap. Older saves begin recording point losses and exit surveys when you resume.');
helpPage('Bring visitors to quiet habitats',
  'Choose <b>Guest routes</b> in <b>Park office</b>. Compare successful sightings this month and last month before planning another attraction.',[
    ['exhibit_sign','Find the gap','Look for occupied exhibits with no sightings. Check path access first. A crowd at the fence with few sightings calls for a better view. Leave room for animals to retreat.'],
    ['entrance','Give out explorer maps','Choose <b>Some</b> for a gentle start. <b>Many</b> offers more arriving groups a quieter destination. Guests can still choose food, rest or a favourite animal. The maps respect visit limits.'],
    ['quiet_garden','Plant a garden walk','Pick a destination, then <b>Garden walk</b>. Trace the route from the gate on foot or allow rides. Pick a planting style. Toggle numbered sections to keep a favourite view open.'],
    ['bin','Fill service gaps along the way','Preview benches, water, bins and path borders with the planting. Check the total before you build. Leave <b>Replace old borders</b> off to keep existing edging.'],
    ['picnic_table','Give takeout customers somewhere to sit','Select <b>In line</b>, then <b>Picnic tables</b>. Check for open tables close to the food stands. A guest carrying a hot meal will only walk a short way for a seat.'],
    ['keeper_station','Keep staff within reach','Open <b>Staff coverage</b> to compare travel and work. Turn on <b>Standby posts</b> to spread roaming workers between calls. Your existing assignments and patrols stay in place.'],
  ],'Use <b>Live map</b> (Shift + U) to watch the result. Check sightings and waiting times after a full month. Make one change at a time so you can see what helped.');

// The reference pages use catalog prices so a plan can be costed offline.
const AZ = (a,b) => a.name.localeCompare(b.name,'en');
const catalog = (start, type, title, text, items, details) => {
  const soil = type === 'terrain', per = soil ? 16 : 20;
  if (pages.length + 1 !== start) throw new Error('Check the page number for ' + title);
  for (let i = 0; i < items.length; i += per) {
    const cards = items.slice(i,i+per).map(item => {
      const [a,b] = details(item);
      return `<article>${sprite(type,item.id,soil ? 103 : 84)}<h2>${item.name}</h2><b>${a}</b><span>${b}</span></article>`;
    });
    sheet(soil ? 'ocean' : type === 'building' ? 'prehistoric' : 'land',
      'Reference &nbsp; / &nbsp; ' + (i / per + 1) + ' of ' + Math.ceil(items.length/per), title, text,
      `<div class="cards ${soil?'soil':''}">${cards.join('')}</div>`);
  }
};
catalog(terrain, 'terrain', 'Terrain and water',
  'Prices are per tile. The last line shows the ground type an animal will recognize. Mix textures of the same type for a varied landscape that still meets its needs.',
  TERRAIN_IDS.map(id => TERRAIN[id]).sort((a,b) =>
    AZ(TERRAIN[soilType(a.id)],TERRAIN[soilType(b.id)]) || AZ(a,b)),
  t => [money(t.cost), TERRAIN[soilType(t.id)].name]);
const kinds = {tree:'Tree',shrub:'Shrub',grass:'Low plant',aquatic:'Aquatic',rock:'Rock',garden:'Garden'};
const place = {land:'Land',bank:'Bank',water:'Water',tank:'Tank',any:'Land or water',tidal:'Salt pond or tank'};
const rank = p => Object.keys(kinds).indexOf(p.kind);
catalog(scenery, 'prop', 'Planting index',
  'Trees come first, then shrubs, low plants, aquatic scenery, rocks and garden decorations. Check the price, placement and one suggested setting below each picture.',
  PROP_IDS.map(id=>PROPS[id]).sort((a,b) => rank(a)-rank(b) || AZ(a,b)),
  p => [money(p.cost) + ' · ' + place[p.needs || 'land'], kinds[p.kind] + ' · ' + p.biomes[0]]);
catalog(facilities, 'building', 'Buildings and amenities',
  'Allow enough room for the footprint in tiles and a path to the door. Compare the purchase price with monthly upkeep before expanding. The entrance comes with the zoo.',
  Object.values(BUILDINGS).sort(AZ), b => [
    b.role === 'entrance' ? 'Included' : money(b.cost) + ' · ' + b.w + ' × ' + b.d,
    b.role === 'entrance' ? 'Fixed location' : b.id === 'award_trophy' ? 'Zoo status → Awards' : money(b.upkeep) + ' monthly'
  ]);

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
.cryptid {--main:#613d7c; --tint:#efe5f5}
.prehistoric {--main:#99471f; --tint:#f8e9d3}
a {text-decoration:none; color:inherit}
header,footer,.key {display:flex; align-items:center; gap:16px; color:var(--main)}
header,footer {font-weight:600; border-bottom:2px solid var(--main); padding-bottom:10px}
header strong,footer b {margin-left:auto}
header b,footer b {font:400 21px Lilita}
header span {padding-left:14px; border-left:2px solid #af9563}
footer {border-top:2px solid var(--main); padding:11px 0 0; border-bottom:0; gap:20px; margin-top:auto; font-size:15px}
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
nav {padding:11px 19px; margin-top:17px; width:484px; background:#fff8e4f7; border:3px solid #715330; color:#24563f; border-radius:15px; font-size:19px; font-weight:600; display:grid; gap:10px 18px; grid-template-columns:1fr 1fr; text-align:left; box-shadow:0 3px 0 #402904}
nav b {margin-right:10px; color:#93461f}
.atlas {position:relative; width:618px; height:618px; flex:none; align-self:center; border:3px solid var(--main); border-radius:13px; overflow:hidden}
.atlas svg {width:100%; height:100%}
.atlas a,.atlas span,.arch {position:absolute; transform:translate(-50%,-50%); display:block}
.arch {font-size:13px; line-height:18px; white-space:nowrap; background:#285d42; color:#fff7df; border-radius:8px; padding:0 9px}
.arch.gate {background:#8c471d}
.mapnote {display:flex; flex-wrap:wrap; gap:6px; justify-content:center; align-items:center; font-weight:600; font-size:14px; color:var(--main); margin:10px 14px 5px}
.mapnote a {background:var(--tint); padding:5px 6px; font-size:13px; border-radius:5px; white-space:nowrap}
.park {width:100%; height:404px; object-fit:cover; border:3px solid #6b4c26; border-radius:12px}
.park.camera {height:auto; object-fit:contain}
.how {display:grid; grid-template-columns:1fr 1fr; gap:16px 26px; margin-top:22px}
.how p,.stop p {font-size:17px;line-height:1.28}
.pic {height:var(--s); width:var(--s); display:block; flex:none}
article {border-bottom:1px solid #d7c9a8; display:flex; align-items:center; gap:14px}
.cards {display:grid; grid-template-columns:repeat(4,1fr); grid-auto-rows:148px; column-gap:10px}
.cards.soil {grid-auto-rows:184px}
.cards article {text-align:center; flex-direction:column; justify-content:center; gap:1px; font-size:14.5px}
.cards h2 {font:600 17px/1.05 Signika,sans-serif; margin:0}
.cards b {font-weight:600}
.cards span {color:#634d36}
.stop {height:99px; gap:18px}
.stop .pic {width:99px}
.sighting {height:111px}
.sighting small {font-size:16px;color:#635737}
.palette {display:grid; grid-template-columns:154px repeat(5,1fr); gap:7px; height:87px}
.palette div {font-size:14px; text-align:center; line-height:1.01; font-weight:500}
.palette h2 {font-size:21px; max-width:136px}
.palette i {margin:auto; height:56px}
.profiles {height:714px; display:grid; grid-auto-rows:1fr}
.profile {gap:12px}
.profile .pic {margin-block:-3px}
.profile a {margin-left:auto}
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
  page.setDefaultTimeout(180000);
  await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><title>${NAME} field guide</title>
    <style>${css}</style><body>${pages.join('')}</body></html>`);
  // A print engine can embed the full atlas for every cropped background.
  // Give each unique tile a single image shared by the profiles and maps.
  await page.evaluate(async ({atlases, columns}) => {
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    for (const [type, src] of Object.entries(atlases)) {
      const sheet = new Image(), tiles = new Map();
      sheet.src = src;
      await sheet.decode();
      const side = sheet.naturalWidth / columns;
      canvas.width = canvas.height = side;
      for (const img of document.querySelectorAll(`img[data-atlas="${type}"]`)) {
        const cell = Number(img.dataset.cell);
        if (!tiles.has(cell)) {
          ctx.clearRect(0,0,side,side);
          ctx.drawImage(sheet, (cell % columns) * side, Math.floor(cell / columns) * side, side, side, 0, 0, side, side);
          tiles.set(cell,canvas.toDataURL());
        }
        img.src = tiles.get(cell);
      }
    }
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, img => img.decode()));
  }, {atlases:Object.fromEntries(['species','building','prop','terrain'].map(k=>[k,sheets[k].src])), columns});
  const issues = await page.evaluate(() => [...document.querySelectorAll('section')].flatMap(s => {
    if (/\b(?:undefined|NaN)\b/.test(s.innerText)) return [s.id+' missing reference data'];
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
