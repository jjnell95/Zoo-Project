import test from 'node:test';
import assert from 'node:assert/strict';
import { FREE_MAPS, freeMap, SPECIES, SPECIES_IDS, TERRAIN_IDS } from '../src/content/index.ts';
import { WATERLIFE_IDS } from '../src/content/ids.ts';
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
  assert.ok(st.counters.guestsTotal > 100);
  assert.ok(st.shows && st.shows > 0);
  assert.ok((st.history[0].explorerBadges ?? 0) > 0);
  const services = ['wildlife_express', 'show_stadium', 'petting_farm', 'fossil_store', 'cotton_candy', 'reef_tunnel', 'ferris_wheel', 'pizza_stand', 'lemonade', 'rainforest_cafe', 'butterfly_dome', 'photo_booth', 'face_paint'].map(def => st.buildings.find(b => b.def === def)!);
  // Which stand waits longest for its first customer is luck. In a second month everybody has had one.
  for (let tick = 0; tick < TICKS_PER_MONTH && services.some(b => !b.used); tick++) s.step();
  for (const b of services) assert.ok(b.used > 0 && b.income + b.incomeLast > 0, b.def);
  for (const def of ['family_room', 'touch_pool', 'fossil_pit']) assert.ok(st.buildings.some(b => b.def === def && b.used), def);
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

test('All five tours cover the collection with staff, clear doors and shows at all four marine parks', async () => {
  const { default: coast } = await import('../src/content/coast.zoo.txt');
  const { default: shores } = await import('../src/content/shores.zoo.txt');
  const { default: canopy } = await import('../src/content/canopy.zoo.txt');
  const { default: atlas } = await import('../src/content/atlas-gardens.zoo.txt');
  const { default: lakeside } = await import('../src/content/lakeside.zoo.txt');
  const { inRange } = await import('../src/sim/exhibits.ts');
  const { stadiums, inBusiness } = await import('../src/sim/shows.ts');
  const collection = new Set<string>();
  for (const [code, name, animals, exhibits] of [
    [coast, 'Fossil Coast', 68, 29], [shores, 'Wild Shores', 79, 36], [canopy, 'Canopy Bird Park', 29, 13], [atlas, 'Atlas Gardens', 321, 128], [lakeside, 'Lakeside Wildlife Park', 133, 53],
  ] as const) {
    const park = loadSim(await openStore().unpack(code));
    const { state: st } = park;
    assert.equal(st.zooName, name);
    assert.equal(st.animals.length, animals);
    assert.ok(st.sandbox && st.freeBuild);
    assert.equal(st.exhibits.length, exhibits);
    assert.equal(new Set(st.animals.map(a => a.species)).size, exhibits);
    for (const a of st.animals) collection.add(a.species);
    assert.ok(st.buildings.every(b => frontOpen(park, b)));
    if (code !== canopy) assert.ok(stadiums(park).some(b => inBusiness(park, b)));
    const filters = st.buildings.filter(b => b.def === 'filtration_plant' && b.open);
    for (const e of st.exhibits) {
      const family = park.d.animalsIn(e.id), owner = SPECIES[family[0].species];
      assert.ok(e.tiles.length >= owner.space + (family.length - 1) * owner.spaceEach, owner.name + ' has room for all its adults');
      if (e.tank) assert.ok(filters.some(b => inRange(st.world, b, e)), e.name);
      assert.ok(st.staff.some(p => p.role === (e.tank ? 'aquarist' : 'keeper') && p.assigned.includes(e.id)), e.name);
    }
    for (const a of st.animals) assert.ok(suitability(park, a).score >= 90, a.species);
  }
  // The tours are saved parks. Species added to the catalog since they were built are in none of them.
  const since = new Set<string>(WATERLIFE_IDS);
  assert.deepEqual(collection, new Set(SPECIES_IDS.filter(id => !since.has(id))));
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
