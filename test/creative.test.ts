import test from 'node:test';
import assert from 'node:assert/strict';
import { FREE_MAPS, freeMap, SPECIES, SPECIES_IDS, TERRAIN_IDS } from '../src/content/index.ts';
import { LANDLIFE_IDS, WILLOW_CLIMBERS, WATERLIFE_IDS } from '../src/content/ids.ts';
import { blankPlot, creativeZoo } from '../src/content/creative.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { createSim, saveSim, loadSim } from '../src/sim/sim.ts';
import { openStore, readZooFile, zooFilename } from '../src/saves.ts';
import { MAX_SAVE_CHARS } from '../src/core/game.ts';
import { stamp, stampCount, STAMPS } from '../src/sim/guest-memory.ts';
import { visitOf } from '../src/sim/guests.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { MAX_SIDE } from '../src/sim/world.ts';
import { suitability } from '../src/sim/suitability.ts';
import { sheets, columns, side } from '../src/ui/art/index.ts';
import { KNOWN } from '../src/render/view-portrait.ts';
import { layout } from '../src/sim/layout.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { allItems, departments, matches, itemOf } from '../src/ui/catalogue.ts';

test('Every map can be cleared for a flat, empty zoo in its own climate', () => {
  for (const m of FREE_MAPS) {
    const scenario = blankPlot(freeMap(m, true)), s = createSim({ scenario, zooName: 'Blank', freeBuild: true });
    assert.deepEqual(setupIssues(s), [], m.id);
    const { world, climate, buildings, animals, exhibits, props } = s.state;
    assert.equal(climate, m.climate);
    assert.deepEqual(buildings.map(b => b.def), ['entrance']);
    assert.equal(animals.length + exhibits.length, 0);
    assert.equal(world.path.filter(n => n !== 0).length, 1);
    assert.ok(props.every(p => !world.owned[Math.floor(p.y) * world.w + Math.floor(p.x)]), m.id);
    assert.ok(world.terrain.every((t, i) => !world.owned[i] || TERRAIN_IDS[t] === 'lawn'), m.id);
  }
});

test('Vast maps can start empty, with a plaza or with animals, and keep their size after loading', () => {
  for (const m of FREE_MAPS) {
    const map = { ...m, size: [MAX_SIDE, MAX_SIDE] as [number, number] };
    for (const scenario of [blankPlot(freeMap(map)), freeMap(map), freeMap(map, true)]) {
      const s = createSim({ scenario, zooName: m.name, allResearch: true, freeBuild: true });
      assert.deepEqual(setupIssues(s), [], m.id);
      const { world, animals } = loadSim(saveSim(s)).state;
      assert.deepEqual([world.w, world.h], map.size);
      assert.equal(animals.length, s.state.animals.length);
    }
  }
});

test('Suncrest opens with all three collections, working services, and unlimited creative play', () => {
  const s = createSim(creativeZoo()), st = s.state;
  assert.deepEqual(setupIssues(s), []);
  assert.equal(st.freeBuild, true);
  assert.ok(SPECIES_IDS.every(id => s.canBuy(id).ok));
  assert.ok(st.buildings.every(b => frontOpen(s, b)));
  assert.equal(st.exhibits.length, 6);
  assert.deepEqual(new Set(st.animals.map(a => SPECIES[a.species].group)), new Set(['land', 'marine', 'prehistoric']));
  for (const a of st.animals) assert.ok(suitability(s, a).score >= 90, a.species);
  for (let tick = 0; tick < TICKS_PER_MONTH; tick++) s.step();
  assert.equal(st.counters.deaths + st.counters.escapes, 0);
  for (const e of st.exhibits) {
    assert.ok(st.staff.some(p => p.role === (e.tank ? 'aquarist' : 'keeper') && p.assigned.includes(e.id)), e.name);
    assert.ok(e.fedAt && e.food > 0, e.name + ' has received food');
    assert.ok(e.dirt < 45, e.name + ' is clean');
  }
  assert.ok(st.counters.guestsTotal > 100);
  assert.ok(st.shows && st.shows > 0);
  assert.ok((st.history[0].explorerBadges ?? 0) > 0);
  const services = ['wildlife_express', 'show_stadium', 'petting_farm', 'fossil_store', 'cotton_candy', 'reef_tunnel', 'ferris_wheel', 'pizza_stand', 'lemonade', 'rainforest_cafe', 'butterfly_dome', 'photo_booth', 'face_paint'].map(def => st.buildings.find(b => b.def === def)!);
  // Give both paid and free facilities the same second month to receive a visitor.
  const facilities = ['family_room', 'touch_pool', 'fossil_pit'];
  const visited = (def: string) => st.buildings.some(b => b.def === def && b.used);
  for (let tick = 0; tick < TICKS_PER_MONTH && (services.some(b => !b.used) || !facilities.every(visited)); tick++) s.step();
  for (const b of services) assert.ok(b.used > 0 && b.income + b.incomeLast > 0, b.def);
  for (const def of facilities) assert.ok(visited(def), def);
  const back = loadSim(saveSim(s));
  assert.ok(back.state.freeBuild && back.state.sandbox);
  assert.equal(back.state.animals.length, st.animals.length);
  assert.equal(back.state.guests.length, st.guests.length);
  const visits = st.guests.map(g => g.visit?.stamps);
  assert.deepEqual(back.state.guests.map(g => g.visit?.stamps), visits);
  const collected = new Set(visits.flatMap(list => list?.map(e => e.mark) ?? []));
  assert.deepEqual(collected, new Set(STAMPS));
  assert.ok(SPECIES_IDS.every(id => back.canBuy(id).ok));
});

test('The catalog understands habitats, scientific names and the services guests use', () => {
  assert.ok(allItems().filter(i => i.species).every(i => departments(i).length > 0));
  assert.ok(matches(itemOf('a:whale_shark')!, 'Rhincodon'));
  assert.ok(matches(itemOf('u:ferris_wheel')!, 'rides'));
  assert.ok(matches(itemOf('r:anemone')!, 'reef'));
  assert.ok(matches(itemOf('a:mosasaurus')!, 'ancient seas'));
  assert.ok(matches(itemOf('u:face_paint')!, 'souvenir'));
});

test('A party earns one explorer badge, keeps the first sighting and celebrates a full passport', () => {
  const s = createSim(creativeZoo()), g = s.state.guests[0];
  const v = visitOf(s, g);
  g.mood = 40;
  delete v.stamps; // A visit from an older save.
  delete s.state.counters.explorerBadges;
  v.parties = 2;
  assert.equal(stampCount(g), 0);
  stamp(s, g, v, 'land', 'zebra');
  stamp(s, g, v, 'land', 'giraffe');
  stamp(s, g, v, 'meal', 'pizza_stand');
  assert.equal(stampCount(g), 2);
  assert.equal(g.mood, 40);
  assert.equal(s.state.counters.explorerBadges, undefined);
  stamp(s, g, v, 'ride', 'wildlife_express');
  stamp(s, g, v, 'ride', 'carousel');
  assert.equal(g.mood, 46);
  assert.equal(s.state.counters.explorerBadges, 2);
  stamp(s, g, v, 'marine', 'whale_shark');
  stamp(s, g, v, 'discovery', 'touch_pool');
  stamp(s, g, v, 'gift', 'fossil_store');
  stamp(s, g, v, 'prehistoric', 'brachiosaurus');
  stamp(s, g, v, 'gift', 'photo_booth');
  assert.equal(stampCount(g), STAMPS.length);
  assert.equal(s.state.counters.explorerBadges, 2);
  assert.equal(g.mood, 58);
  assert.equal(visitOf(s, g).stamps?.[0].source, 'zebra');
});

test('The catalog has a portrait for every species, building, landscape tool and staff role', () => {
  for (const [kind, ids] of Object.entries(KNOWN)) {
    const sheet = sheets[kind as keyof typeof sheets];
    assert.deepEqual(sheet.ids, ids, kind);
    assert.match(sheet.src.slice(0, 23), /^data:image\/webp;base64,/);
    const data = Buffer.from(sheet.src.split(',')[1], 'base64');
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    // The transparent WebP sheets use the VP8X header. Its dimensions are stored minus one.
    assert.equal(data.toString('ascii', 12, 16), 'VP8X');
    assert.equal(data.readUIntLE(24, 3) + 1, columns * side);
    assert.equal(data.readUIntLE(27, 3) + 1, Math.ceil(ids.length / columns) * side);
  }
});

test('A portable park opens as a file or a pasted code and keeps the original zoo', async () => {
  const store = openStore(), start = createSim(creativeZoo());
  start.state.zooName = 'Café del Río';
  const code = await store.pack(saveSim(start));
  assert.equal(zooFilename(start.state.zooName), 'café-del-río.zoo.txt');
  assert.equal(zooFilename('../../../'), 'zoo.zoo.txt');
  const file = new Blob(['\ufeff', code, '\r\n'], { type: 'text/plain' });
  assert.equal(await readZooFile(file), code);
  const back = loadSim(await store.unpack(await readZooFile(file)));
  assert.equal(back.state.zooName, start.state.zooName);
  assert.deepEqual(back.state.animals.map(a => a.species), start.state.animals.map(a => a.species));
  assert.deepEqual(back.state.buildings.map(b => b.def), start.state.buildings.map(b => b.def));
  assert.ok(back.state.freeBuild);
});

test('Opening the wrong file, an oversized save or a broken code gives a readable error', async () => {
  const store = openStore();
  await assert.rejects(readZooFile(new Blob(['<html>Game</html>'])), /Download zoo/);
  await assert.rejects(readZooFile({size: MAX_SAVE_CHARS + 1, text: () => { throw new Error('Must decline before reading'); }}), /too large/);
  await assert.rejects(store.unpack('MM1.***'), /damaged/);
  const packed = await store.pack(' '.repeat(MAX_SAVE_CHARS + 1));
  await assert.rejects(store.unpack(packed), /too large/);
});

test('All zoo tours cover the collection with staff, clear doors and working marine shows', async () => {
  const { default: giants } = await import('../src/content/whale-coast.zoo.txt');
  const { default: mythic } = await import('../src/content/mythic-isles.zoo.txt');
  const { default: thunder } = await import('../src/content/thunder-basin.zoo.txt');
  const { default: river } = await import('../src/content/giant-river.zoo.txt');
  const { default: blossom } = await import('../src/content/blossom-valley.zoo.txt');
  const { default: aurora } = await import('../src/content/aurora-sound.zoo.txt');
  const { default: canyon } = await import('../src/content/canyon-creek.zoo.txt');
  const { default: islands } = await import('../src/content/emerald-isles.zoo.txt');
  const { default: lodge } = await import('../src/content/coast-redwood.zoo.txt');
  const { default: wild } = await import('../src/content/wild-encounters.zoo.txt');
  const { default: andes } = await import('../src/content/andean-gardens.zoo.txt');
  const { default: skies } = await import('../src/content/southern-skies.zoo.txt');
  const { default: coast } = await import('../src/content/coast.zoo.txt');
  const { default: shores } = await import('../src/content/shores.zoo.txt');
  const { default: canopy } = await import('../src/content/canopy.zoo.txt');
  const { default: atlas } = await import('../src/content/atlas-gardens.zoo.txt');
  const { default: lakeside } = await import('../src/content/lakeside.zoo.txt');
  const { default: willow } = await import('../src/content/willow.zoo.txt');
  const { default: bay } = await import('../src/content/redwood-bay.zoo.txt');
  const { default: bayTour } = await import('../src/content/lantern-bay.zoo.txt');
  const { default: tide } = await import('../src/content/tidewater.zoo.txt');
  const { default: pond } = await import('../src/content/millpond.zoo.txt');
  const { default: glen } = await import('../src/content/glen.zoo.txt');
  const { default: wildwood } = await import('../src/content/wildwood.zoo.txt');
  const { inRange } = await import('../src/sim/exhibits.ts');
  const { stadiums, inBusiness } = await import('../src/sim/shows.ts');
  const collection = new Set<string>();
  for (const [code, name, animals, exhibits, species = exhibits] of [
    [giants, 'Whale Coast', 21, 9], [islands, 'Emerald Isles', 52, 12],
    [mythic, 'Mythic Isles', 22, 8], [thunder, 'Thunder Basin', 14, 6], [river, 'Giant River', 20, 6],
    [blossom, 'Blossom Valley', 47, 8],
    [aurora, 'Aurora Sound', 10, 3],
    [canyon, 'Canyon Creek', 15, 4],
    [lodge, 'Coast Redwood Lodge', 9, 2],
    [wild, 'Wild Encounters', 25, 8],
    [andes, 'Andean Gardens', 31, 6],
    [skies, 'Southern Skies', 29, 8],
    [bayTour, 'Lantern Bay Zoo', 22, 5, 9],
    [tide, 'Tidewater Gardens', 80, 20, 27], [pond, 'Millpond Gardens', 70, 16],
    [bay, 'Redwood Bay', 68, 30], [glen, 'The Hidden Glen', 8, 4],
    [wildwood, 'Wildwood Reserve', 49, 15],
    [coast, 'Fossil Coast', 83, 32], [shores, 'Wild Shores', 79, 36], [canopy, 'Canopy Bird Park', 31, 14], [atlas, 'Atlas Gardens', 383, 152], [lakeside, 'Lakeside Wildlife Park', 142, 57],
    [willow, 'Willow Bend Zoo', 130, 19, 24],     // giraffes with gerenuks and ostriches, pelicans with flamingos, and two shared treetops
  ] as [string, string, number, number, number?][]) {
    const park = loadSim(await openStore().unpack(code));
    const { state: st } = park;
    assert.equal(st.zooName, name);
    assert.equal(st.animals.length, animals);
    assert.ok(st.sandbox && st.freeBuild);
    assert.equal(st.exhibits.length, exhibits);
    assert.equal(new Set(st.animals.map(a => a.species)).size, species);
    for (const a of st.animals) collection.add(a.species);
    assert.ok(st.buildings.every(b => frontOpen(park, b)));
    if (code === coast || code === shores || code === atlas || code === lakeside || code === tide) assert.ok(stadiums(park).some(b => inBusiness(park, b)));
    const filters = st.buildings.filter(b => b.def === 'filtration_plant' && b.open);
    for (const e of st.exhibits) {
      const obstructions = layout(park, e.id).filter(f => f.key === 'door' || f.key === 'spring');
      assert.deepEqual(obstructions, [], name + ' · ' + e.name);
      const family = park.d.animalsIn(e.id), owner = SPECIES[family[0].species];
      assert.ok(e.tiles.length >= owner.space + (family.length - 1) * owner.spaceEach, owner.name + ' has room for all its adults');
      if (e.tank) assert.ok(filters.some(b => inRange(st.world, b, e)), e.name);
      assert.ok(st.staff.some(p => p.role === (e.tank ? 'aquarist' : 'keeper') && p.assigned.includes(e.id)), e.name);
    }
    for (const a of st.animals) assert.ok(suitability(park, a).score >= 90, a.species);
  }
  assert.deepEqual(collection, new Set(SPECIES_IDS));
});

test('Millpond pairs planted boardwalks with local guides at four different ponds',async()=>{
  const {default:pond}=await import('../src/content/millpond.zoo.txt');
  const {stations,nearestExhibit}=await import('../src/sim/feedings.ts');
  const {connected,viewSpots}=await import('../src/sim/paths.ts');
  const {edgeTiles}=await import('../src/core/grid.ts');
  const park=loadSim(await openStore().unpack(pond)),s=park.state;
  const dates=new Set<number>(),ponds=new Set<number>();
  for(const b of stations(park)){
    const place=nearestExhibit(park,b);
    assert.ok(place&&b.feeding);
    ponds.add(place);dates.add(b.feeding.next);
    assert.ok(s.staff.some(q=>q.role==='educator'&&q.assigned.includes(place)));
  }
  assert.equal(dates.size,4);assert.equal(ponds.size,4);
  for(const e of s.exhibits){
    assert.ok(viewSpots(park,e.id).some(t=>connected(park,t)),e.name);
    assert.ok(edgeTiles(s.world,e.gate).some(t=>!park.d.exhibitAt[t]),e.name);
    assert.ok(park.d.animalsIn(e.id).some(q=>q.dam),e.name);
  }
  assert.ok(s.guestLimit&&s.guestLimit>0);
  for(let i=0;i<600;i++)park.step();
  for(const b of stations(park))assert.ok(b.feeding?.sessions,b.id+' held a talk');
  assert.equal(s.counters.deaths+s.counters.escapes,0);
});

test('Lakeside has connected viewing walks, guided feedings and shows inside the rounded seal tank', async () => {
  const { default: lakeside } = await import('../src/content/lakeside.zoo.txt');
  const { connected, viewSpots } = await import('../src/sim/paths.ts');
  const { stations, nearestExhibit } = await import('../src/sim/feedings.ts');
  const { stadiums } = await import('../src/sim/shows.ts');
  const s = loadSim(await openStore().unpack(lakeside)), st = s.state, w = st.world;
  w.path.forEach((p, t) => { if (p) assert.ok(connected(s, t)); });
  for (const e of st.exhibits) assert.ok(viewSpots(s, e.id).length >= 3, e.name);
  // The original Lakeside tour demonstrates the first 32 materials.
  for (const [i, id] of TERRAIN_IDS.slice(0,32).entries()) assert.ok(w.terrain.includes(i), id);
  const subjects = stations(s).map(b => s.d.animalsIn(nearestExhibit(s, b))[0].species);
  assert.deepEqual(subjects.sort(), ['alligator', 'black_rhino', 'corythosaurus', 'river_otter']);
  const seals = st.animals.filter(a => a.species === 'harbor_seal'), tank = seals[0].exhibit;
  for (let i = 0; i < TICKS_PER_MONTH; i++) {
    s.step();
    for (const a of seals) assert.equal(s.d.exhibitAt[Math.floor(a.y) * w.w + Math.floor(a.x)], tank);
  }
  assert.equal(st.counters.escapes, 0);
  assert.equal(st.counters.deaths, 0);
  assert.ok(st.shows! >= 2 && stadiums(s)[0].used > 0);
  for (const b of stations(s)) assert.ok(b.feeding!.sessions && b.used, 'Guide and guests at ' + b.x + ',' + b.y);
});

test('Willow Bend is ready for its guests, keeps itself for a month, and the tour list describes the parks it opens', async () => {
  const { parks } = await import('../src/ui/parks.ts');
  const { connected, viewSpots } = await import('../src/sim/paths.ts');
  const { stations, nearestExhibit } = await import('../src/sim/feedings.ts');
  const { bestView } = await import('../src/sim/views.ts');
  const { readiness } = await import('../src/sim/readiness.ts');
  const { exhibitBeside } = await import('../src/sim/signs.ts');
  const { groves } = await import('../src/sim/treetops.ts');
  assert.equal(parks.length, 24);
  for (const p of parks) {
    const { state: st } = loadSim(await openStore().unpack(p.code));
    assert.deepEqual([p.name, p.animals, p.species, p.size], [st.zooName, st.animals.length, new Set(st.animals.map(a => a.species)).size, st.world.w]);
    assert.ok(p.highlights.every(id => st.animals.some(a => a.species === id)), p.name);
    assert.match(p.photo.slice(0, 23), /^data:image\/webp;base64,/);
  }
  const s = loadSim(await openStore().unpack(parks.find(p => p.name === 'Willow Bend Zoo')!.code)), st = s.state, w = st.world;
  const ready = (when: string) => { for (const e of st.exhibits) assert.deepEqual(readiness(s, e.id)!.rows.filter(r => !r.done).map(r => r.text), [], `${when}: ${e.name}`); };
  for (const id of [...LANDLIFE_IDS, ...WILLOW_CLIMBERS, ...WATERLIFE_IDS]) assert.ok(st.animals.some(a => a.species === id), id);
  w.path.forEach((p, t) => { if (p) assert.ok(connected(s, t), `${t % w.w},${Math.floor(t / w.w)}`); });
  for (const e of st.exhibits) assert.ok(viewSpots(s, e.id).length >= 8 && bestView(s, e.id)!.q > 0.75, e.name);
  for (const id of WILLOW_CLIMBERS) assert.ok(groves(s, st.animals.find(a => a.species === id)!.exhibit)[0].length >= 4, id);
  assert.equal(new Set(stations(s).map(b => nearestExhibit(s, b))).size, 7);
  assert.equal(new Set(st.buildings.filter(b => b.def === 'exhibit_sign').map(b => exhibitBeside(s, b)?.id)).size, st.exhibits.length);
  ready('Opening');
  for (let i = 0; i < TICKS_PER_MONTH; i++) s.step();
  ready('A month later');
  for (const a of st.animals) assert.ok(suitability(s, a).score >= 85, a.species);
  for (const b of stations(s)) assert.ok(b.feeding!.sessions >= 2, `A talk at ${b.x},${b.y}`);
  assert.equal(st.counters.deaths + st.counters.escapes, 0);
  assert.ok(st.history.at(-1)!.guestHappiness > 70 && st.guests.length > 100);
});

test('Lantern Bay opens both reef tunnels and serves guests at all four new attractions', async () => {
  const { default: lantern } = await import('../src/content/lantern-bay.zoo.txt');
  const { connected, viewSpots } = await import('../src/sim/paths.ts');
  const { doorways } = await import('../src/sim/gallery.ts');
  const { stations } = await import('../src/sim/feedings.ts');
  const { editOpening } = await import('../src/sim/opening.ts');
  const park = loadSim(await openStore().unpack(lantern)), s = park.state;
  assert.ok(editOpening(park).state.planning);
  s.world.path.forEach((p,t) => { if (p) assert.ok(connected(park,t)); });
  for (const e of s.exhibits) assert.ok(viewSpots(park,e.id).some(t => connected(park,t)), e.name);
  const tanks = s.exhibits.filter(e => e.tank);
  assert.equal(tanks.length, 2);
  for (const e of tanks) {
    assert.ok(e.gallery && e.viewPlan?.inside && doorways(park,e.gallery).every(q => q.open && q.linked));
    assert.equal(new Set(park.d.animalsIn(e.id).map(a => a.species)).size, 3);
  }
  assert.deepEqual(s.trails?.map(t => t.stops.length), [2,3]);
  for (let t = 0; t < TICKS_PER_MONTH; t++) park.step();
  assert.equal(s.counters.deaths + s.counters.escapes, 0);
  assert.equal(stations(park).length, 2);
  for (const talk of stations(park)) assert.ok(talk.feeding?.sessions);
  for (const def of ['balloon_safari', 'panda_buns', 'track_lab', 'firefly_glade'])
    assert.ok(s.buildings.some(b => b.def === def && b.used > 0), def);
  for (const a of s.animals) assert.ok(suitability(park,a).score >= 90, a.species);
});
