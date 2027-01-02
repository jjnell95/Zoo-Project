import test from 'node:test';
import assert from 'node:assert/strict';
import { box, field, herd, must, pave, yard } from './fixture-people.ts';
import { PROPS, SPECIES, TERRAIN } from '../src/content/index.ts';
import { LANDSCAPES } from '../src/content/wilds.ts';
import type { Biome, Sim, TerrainId } from '../src/core/types.ts';
import { zookeeperSays } from '../src/sim/advice.ts';
import { forecast } from '../src/sim/suitability.ts';
import { waterAt } from '../src/sim/world.ts';
import { composeMix, LAYOUTS, LOW } from '../src/ui/planting-layout.ts';
import { decodeMixes, GARDENS, landscapeMix, scatterMix, type GardenMix, type PlantSite } from '../src/ui/planting.ts';
import { landscapeStroke } from '../src/ui/landscape-brush.ts';

const garden = (name: string) => GARDENS.find(g => g.name === name)!, tree = (p: PlantSite) => PROPS[p.def].kind === 'tree';
const at = (s: Sim, p: { x: number; y: number }) => Math.floor(p.y) * s.state.world.w + Math.floor(p.x);
const key = (p: PlantSite) => `${p.def} ${p.x} ${p.y}`, keys = (l: PlantSite[]) => l.map(key).sort();
const seeds = [608, 3, 17, 42, 90, 211];

/** How unevenly trees are spread: the variance of the count in each block over its mean. One is pure chance, more is clumped. */
function clumping(trees: PlantSite[], x0: number, y0: number, blocks: number, side: number) {
  const n = new Array<number>(blocks * blocks).fill(0); for (const p of trees) n[Math.floor((p.x - x0) / side) + blocks * Math.floor((p.y - y0) / side)]++;
  const mean = trees.length / n.length; return n.reduce((v, c) => v + (c - mean) ** 2, 0) / n.length / mean;
}

test('groves are clumped, clearings are bare and trunks keep their distance', () => {
  for (const [name, least] of [['Oak woodland', 1.5], ['Woodland glade', 1.5], ['Savanna shade', 1.25], ['Savanna', 1.15]] as const) {
    let laid = 0, even = 0;
    for (const seed of seeds) {
      const s = field({ seed }), mix = garden(name), tiles = box(s, 8, 8, 40, 32), a = scatterMix(s, tiles, mix, 1).filter(tree), b = scatterMix(s, tiles, { ...mix, layout: undefined }, 1).filter(tree);
      assert.ok(a.length > 25, `${name} has trees`);
      for (const p of a) for (const q of a) assert.ok(p === q || Math.hypot(Math.floor(p.x) - Math.floor(q.x), Math.floor(p.y) - Math.floor(q.y)) >= 1.4, `${name}: ${key(p)} and ${key(q)}`);
      laid += clumping(a.filter(p => p.x < 40), 8, 8, 8, 4) / seeds.length; even += clumping(b.filter(p => p.x < 40), 8, 8, 8, 4) / seeds.length;
    }
    assert.ok(laid > least && laid > even * 1.2, `${name}: ${laid.toFixed(2)} laid out, ${even.toFixed(2)} even`);
  }
});

test('a layout costs more than an even mix at times, but never three times as much', () => {
  for (const mix of GARDENS.filter(g => g.layout)) {
    let laid = 0, even = 0; const land = LANDSCAPES.find(l => l.name === mix.name), cost = (l: PlantSite[]) => l.reduce((n, p) => n + PROPS[p.def].cost, 0);
    for (const seed of seeds) {
      const s = field({ seed }), tiles = box(s, 8, 8, 32, 32);
      if (mix.name === 'Coral windows') yard(s, 8, 8, 32, 32, 'tank_glass', 'sand');
      if (land) must(s, landscapeStroke(s, land, tiles));
      laid += cost(scatterMix(s, tiles, mix, 1)); even += cost(scatterMix(s, tiles, { ...mix, layout: undefined }, 1));
    }
    assert.ok(laid > 0 && laid < even * 3, `${mix.name}: ${laid} against ${even}`);
  }
});

test('animals like a laid-out mix of their own habitat as much as an even one, and nobody asks to clear it', () => {
  const home: Record<string, [Biome, TerrainId]> = {
    'Oak woodland': ['temperate', 'woodland'], 'Sunlit meadow': ['prairie', 'prairie'], 'Savanna shade': ['savanna', 'savanna'], 'Rainforest trail': ['rainforest', 'jungle'], 'Desert garden': ['desert', 'sand'],
    'Fern canyon': ['mesozoic', 'jungle'], 'Lily pond': ['wetland', 'marsh'], 'Macaw grove': ['rainforest', 'jungle'], 'Cypress swamp': ['wetland', 'marsh'], 'Freshwater marsh': ['wetland', 'marsh'], 'Arctic tundra': ['polar', 'tundra'],
    'Tide pools': ['coast', 'tidal_rock'], 'Glacier margin': ['alpine', 'moraine'], Savanna: ['savanna', 'savanna'], 'Woodland glade': ['temperate', 'woodland'], 'Rainforest floor': ['rainforest', 'jungle'], 'Desert wash': ['desert', 'sand'],
    'Blossom Valley':['temperate','petal_lawn'],'Plum courtyard':['temperate','petal_lawn'],
    'Mountain garden':['temperate','ginkgo_leaves'],'Blue stream':['wetland','fern_bank'],
    'Patagonian steppe':['prairie','steppe'],'Andean foothills':['alpine','lenga_floor'],
    'Taiga lakeshore':['boreal','feather_moss'],'Rainforest ravine':['rainforest','rain_litter'],
    'Deciduous woodland':['temperate','bluebell_wood'],'Desert dunes':['desert','wind_sand'],
    'Oxbow meadow':['wetland','flood_meadow'],'Basalt headland':['coast','coastal_turf'],
    'Coast redwood forest':['temperate','sorrel_bed'],'High Sierra':['alpine','alpine_meadow'],'Orchid backwater':['rainforest','jungle'],
    'Emerald canopy':['rainforest','jungle'],'Island headland':['coast','coastal_turf'],
    'Rainforest orchard':['rainforest','jungle'],'Golden walk':['rainforest','jungle'],
    'Rainbow grove':['temperate','woodland'],'Coral windows':['reef','sand'],
  };
  for (const mix of GARDENS.filter(g => g.layout)) {
    const [biome, soil] = home[mix.name], land = LANDSCAPES.find(l => l.name === mix.name);
    // Taiga lakeshore is a conifer forest for living boreal animals.
    // Mammoths and woolly rhinos share the climate but require open steppe.
    const tank = biome === 'reef';
    const kinds = Object.values(SPECIES).filter(q => q.biome === biome && (q.water === 'aquatic') === tank &&
      (mix.name !== 'Taiga lakeshore' || q.group !== 'prehistoric'));
    /** The mean score for Plants, and how often the zookeeper would have some of them cleared. */
    const paint = (even: boolean, strokes: number) => {
      let score = 0, clear = 0, n = 0;
      for (const [w, h] of [[8, 8], [12, 10]]) for (let k = 0; k < 8; k++) {
        const s = field({ seed: 1000 + k * 37 }), e = yard(s, 10, 10, w, h, tank ? 'tank_glass' : 'moat', soil), tiles = [...e.tiles]; if (land) must(s, landscapeStroke(s, land, tiles)); else if (mix.name === 'Lily pond') must(s, { type: 'terrain', terrain: 'fresh', tiles: box(s, 13, 13, 4, 3) });
        else if(mix.name==='Blue stream')must(s,{type:'terrain',terrain:'jade_stream',tiles:box(s,13,10,2,h)});
        for (let i = 0; i < strokes; i++) { const items = scatterMix(s, tiles, even ? { ...mix, layout: undefined } : mix, i + 1); if (items.length) must(s, { type: 'prop', items }); }
        for (const q of kinds) {
          n++; score += forecast(s, e.id, q.id).parts.find(p => p.key === 'foliage')!.score;
          if (!even && strokes === 1) { herd(s, q.id, 12, 12, Math.max(1, q.groupMin)); if (zookeeperSays(s, { type: 'exhibit', id: e.id }).some(t => /too many (plants|trees)/.test(t))) clear++; s.state.animals.length = 0; }
        }
      }
      return { score: score / n, clear: clear / n };
    };
    const laid = paint(false, 1), even = paint(true, 1), twice = paint(false, 2), said = `${mix.name}: ${laid.score.toFixed(0)} laid out, ${even.score.toFixed(0)} even, ${twice.score.toFixed(0)} painted twice, ${(100 * laid.clear).toFixed(1)}% too many`;
    assert.ok(laid.score > 90 && laid.score > even.score - 2, said); assert.ok(laid.clear < 0.03, said); assert.ok(twice.score > 88, said);
  }
});

test('nothing tall stands beside a path and planting thins along a fence', () => {
  for (const mix of GARDENS.filter(g => g.layout)) {
    const s = field({ seed: 7 }), w = s.state.world; pave(s, 10, 20, 30, 2); pave(s, 24, 8, 1, 12);
    const items = scatterMix(s, box(s, 8, 8, 34, 28), mix, 1), beside = items.filter(p => { const x = Math.floor(p.x), y = Math.floor(p.y); return box(s, x - 1, y - 1, 3, 3).some(t => w.path[t]); });
    assert.ok(items.every(p => !w.path[at(s, p)]));
    for (const p of beside) assert.ok(!tree(p) && PROPS[p.def].height <= LOW, `${mix.name}: ${p.def} beside a path`);
  }
  let rim = 0, inner = 0;
  for (const seed of seeds) {
    const s = field({ seed }), e = yard(s, 10, 10, 16, 16), edge = new Set(e.tiles.filter(t => { const x = t % s.state.world.w, y = Math.floor(t / s.state.world.w); return x === 10 || y === 10 || x === 25 || y === 25; }));
    const n = scatterMix(s, e.tiles, garden('Oak woodland'), 1); assert.ok(n.every(p => !tree(p) || !edge.has(at(s, p))));
    rim += n.filter(p => edge.has(at(s, p))).length / edge.size; inner += n.filter(p => !edge.has(at(s, p))).length / (e.tiles.length - edge.size);
  }
  assert.ok(rim < inner * 0.7, `${rim} against ${inner}`);
});

test('reef shelves frame open sand, step down at the glass and include all the corals', () => {
  const mix = garden('Coral windows'), types = new Set<string>();
  let front = 0, back = 0, clear = 0;
  for (const seed of seeds) {
    const s = field({ seed }), tank = yard(s, 10, 10, 16, 12, 'tank_glass', 'sand');
    pave(s, 10, 22, 16, 1);
    const before = keys(s.state.props);
    const sites = scatterMix(s, tank.tiles, mix, 1);
    assert.deepEqual(keys(sites), keys(scatterMix(s, [...tank.tiles].reverse(), mix, 1)));
    clear += 1 - new Set(sites.map(p => at(s, p))).size / tank.tiles.length;
    for (const p of sites) {
      types.add(p.def);
      if (p.y >= 21) assert.ok(PROPS[p.def].height <= LOW, p.def);
      if (p.y >= 20) front++;
      if (p.y < 12) back++;
    }
    must(s, { type: 'prop', items: sites });
    assert.ok(s.undo().ok);
    assert.deepEqual(keys(s.state.props), before);
  }
  assert.ok(back > 2 * front && front > 0);
  assert.ok(clear / seeds.length > .5 && clear / seeds.length < .9);
  assert.deepEqual(types, new Set(mix.ids));
});

test('reeds gather along the water and lilies leave some of it open', () => {
  let near = 0, far = 0, nearTiles = 0, farTiles = 0;
  for (const seed of seeds) {
    const s = field({ seed }), w = s.state.world, tiles = box(s, 8, 8, 30, 24); must(s, { type: 'terrain', terrain: 'fresh', tiles: box(s, 16, 14, 12, 9) });
    const items = scatterMix(s, tiles, garden('Lily pond'), 1), bank = new Set(tiles.filter(t => !waterAt(w, t) && [-1, 0, 1].some(j => [-1, 0, 1].some(i => waterAt(w, t + j * w.w + i)))));
    const dry = items.filter(p => !waterAt(w, at(s, p)) && !tree(p));
    near += dry.filter(p => bank.has(at(s, p))).length; nearTiles += bank.size; far += dry.filter(p => !bank.has(at(s, p))).length; farTiles += 30 * 24 - 108 - bank.size;
    const wet = new Set(items.filter(p => waterAt(w, at(s, p))).map(p => at(s, p))); assert.ok(wet.size > 5 && wet.size < 80, `${wet.size} of 108 water tiles planted`);
    assert.ok(s.preview({ type: 'prop', items }).planting!.length === items.length, 'every plant fits where it is put');
  }
  assert.ok(near / nearTiles > 5 * (far / farTiles), `${near / nearTiles} against ${far / farTiles}`);
});

test('strokes that overlap carry on one composition, whichever way they are dragged', () => {
  for (const name of ['Oak woodland', 'Savanna', 'Rainforest trail', 'Cypress swamp']) {
    const mix = garden(name), land = LANDSCAPES.find(l => l.name === name), fresh = () => { const s = field({ seed: 31 }); if (land) must(s, landscapeStroke(s, land, box(s, 8, 8, 30, 20))); return s; };
    const whole = fresh(), all = scatterMix(whole, box(whole, 8, 8, 30, 20), mix, 1), strokes = [[8, 13], [17, 13], [26, 12]] as const;
    for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) {
      const s = fresh(), made: PlantSite[] = [];
      order.forEach((i, salt) => { const tiles = box(s, strokes[i][0], 8, strokes[i][1], 20), items = scatterMix(s, salt % 2 ? tiles : tiles.reverse(), mix, salt); must(s, { type: 'prop', items }); made.push(...items); });
      assert.deepEqual(keys(made), keys(all), `${name} ${order}`);
    }
  }
});

test('painting the same ground again fills it in, in one command and one undo, until there is no room', () => {
  const s = field({ seed: 5 }), tiles = box(s, 12, 12, 7, 7), mix = garden('Savanna shade'); let last = 0, reason = '';
  for (let n = 0; n < 60 && !reason; n++) {
    const items = scatterMix(s, tiles, mix, n), before = s.state.props.length, cmd = { type: 'prop' as const, items };
    if (!items.length) { reason = 'nothing left'; break; }
    const seen = s.preview(cmd); if (!seen.ok) { reason = seen.reason!; break; }
    assert.equal(seen.planting!.length, items.length); assert.equal(seen.cost, items.reduce((c, p) => c + PROPS[p.def].cost, 0));
    must(s, cmd); if (n === 1) { assert.ok(s.undo().ok); assert.equal(s.state.props.length, before); must(s, cmd); }
    last = s.state.props.length; if (n) assert.ok(last > before);
  }
  assert.ok(last > 60, `${last} plants on 49 tiles`);
  // Even a small dab in a clearing plants something, and a path says why it cannot.
  const t = field({ seed: 5 }); for (let x = 9; x < 40; x += 3) assert.ok(scatterMix(t, box(t, x, 9, 3, 3), garden('Oak woodland'), 1).length, `a dab at ${x}`);
  pave(t, 10, 30, 3, 3); assert.match(t.preview({ type: 'prop', items: scatterMix(t, box(t, 10, 30, 3, 3), garden('Oak woodland'), 1) }).reason!, /path/);
});

test('mixes without a layout, or with one nobody knows, plant evenly as before', () => {
  const s = field({ seed: 9 }), tiles = box(s, 10, 10, 20, 20), { layout, ...plain } = garden('Oak woodland'), even = scatterMix(s, tiles, plain, 4);
  assert.equal(even.length, 131, 'the count from before there were layouts'); assert.deepEqual(even.slice(0, 3).map(key), ['cinnamon_fern 12.25 10.75', 'cinnamon_fern 13.25 10.75', 'oak 21.5 10.5']);
  for (const bad of [undefined, null, 'even', 'toString', 7, {}]) {
    const raw = { ...plain, layout: bad }; assert.deepEqual(scatterMix(s, tiles, raw as GardenMix, 4), even);
    const [back] = decodeMixes(JSON.stringify([raw])); assert.deepEqual(back, plain); assert.ok(!('layout' in back));
  }
  for (const id of Object.keys(LAYOUTS)) assert.equal(decodeMixes(JSON.stringify([{ ...plain, layout: id }]))[0].layout, id);
  assert.notDeepEqual(keys(scatterMix(s, tiles, garden('Oak woodland'), 4)), keys(even)); assert.equal(layout, 'grove');
  assert.deepEqual(composeMix(s, [], ['oak'], 'grove', 'lush'), []);
});

test('the four new landscapes keep small pools, a dry wash, matching plants and names of their own', () => {
  const [savanna, glade, rain, wash] = ['Savanna', 'Woodland glade', 'Rainforest floor', 'Desert wash'].map(n => LANDSCAPES.find(l => l.name === n)!);
  assert.equal(new Set(GARDENS.map(g => g.name.toLowerCase())).size, GARDENS.length); assert.equal(LANDSCAPES.length, 23);
  for (const land of LANDSCAPES) { const mix = landscapeMix(land); assert.ok(mix.ids.length <= 6 && new Set(mix.ids).size === mix.ids.length); assert.ok(mix.layout! in LAYOUTS); }
  for (const seed of seeds) {
    const s = field({ seed }), tiles = box(s, 8, 8, 30, 24), wet = (l: typeof savanna) => landscapeStroke(s, l, tiles).soils!.filter(id => TERRAIN[id].water).length / tiles.length;
    for (const land of [savanna, glade, rain, wash]) assert.deepEqual(new Set(landscapeStroke(s, land, tiles).soils), new Set([...land.banks, land.pond]), `${land.name} ${seed}`);
    assert.ok(wet(savanna) < 0.12 && wet(glade) < 0.12 && wet(rain) < 0.25); assert.equal(wet(wash), 0);
  }
  // No puddles: a pond has three tiles or more, unless it runs on past the edge of the brush. Nor does one tile of a soil lie on its own in another.
  for (const land of LANDSCAPES) for (const seed of seeds) {
    const s = field({ seed }), tiles = box(s, 6, 6, 40, 40), soils = landscapeStroke(s, land, tiles).soils!, at = (x: number, y: number) => soils[y * 40 + x], beside = (x: number, y: number) => [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const;
    let alone = 0;
    for (let y = 2; y < 38; y++) for (let x = 2; x < 38; x++) {
      const same = beside(x, y).filter(q => at(...q) === at(x, y));
      if (at(x, y) === land.pond) assert.ok(same.length > 1 || same.some(q => beside(...q).filter(r => at(...r) === land.pond).length > 1), `${land.name} ${seed}: a puddle at ${x},${y}`);
      else if (!same.length && !beside(x, y).some(q => at(...q) === land.pond)) alone++;
    }
    assert.ok(alone < 12, `${land.name} ${seed}: ${alone} tiles of soil on their own`);
  }
  // The desert is for desert animals. Camels and fennec foxes like it at least as much as plain sand.
  for (const [id, least] of [['camel', 75], ['dromedary', 75], ['fennec', 80], ['gemsbok', 75], ['rattlesnake', 72], ['meerkat', 85]] as const) {
    let score = 0; for (const seed of seeds) { const s = field({ seed }), e = yard(s, 10, 10, 14, 12); must(s, landscapeStroke(s, wash, [...e.tiles])); score += forecast(s, e.id, id).parts.find(p => p.key === 'terrain')!.score / seeds.length; }
    assert.ok(score > least, `${id}: ${score.toFixed(0)}`);
  }
  // Water needs level ground. Dry sand runs down a slope and across the floor of a tank.
  const s = field({ seed: 608 }), tiles = box(s, 8, 8, 25, 23), sandy = () => landscapeStroke(s, wash, tiles).soils!.map((id, i) => (id === 'sand' ? i : -1)).filter(i => i >= 0), flat = sandy();
  must(s, { type: 'sculpt', op: 'raise', tiles: [tiles[flat[3]]] }); assert.deepEqual(sandy(), flat);
});
