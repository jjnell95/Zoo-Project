import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { Bench } from './fixture-animals.ts';
import type { Animal, AnimalAct, SpeciesId } from '../src/core/types.ts';
import { TANK_DEPTH } from '../src/core/types.ts';
import { SPECIES } from '../src/content/index.ts';
import { angDiff } from '../src/core/grid.ts';
import { isShy } from '../src/sim/exposure.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { bodyFor, STRIDE } from '../src/sim/animal-mind.ts';
import { sightings } from '../src/sim/exposure.ts';

const inBox = (a: Animal, x: number, y: number, w: number, h: number) => a.x > x && a.x < x + w && a.y > y && a.y < y + h;
const sound = (a: Animal) => [a.x, a.y, a.z, a.px, a.py, a.pz, a.heading, a.hunger, a.energy, a.composure, a.social, a.stimulation, a.health, a.happiness, a.suitability, a.exposure, a.habit].every(Number.isFinite);
const ring = (b: Bench, x: number, y: number, w: number, h: number) => {
  for (let i = 0; i < w; i += 2) { b.group(x + i + 0.5, y - 0.6, 4); b.group(x + i + 0.5, y + h + 0.6, 4); }
  for (let j = 1; j < h; j += 2) { b.group(x - 0.6, y + j + 0.5, 4); b.group(x + w + 0.6, y + j + 0.5, 4); }
};
const share = (tally: Map<AnimalAct, number>, act: AnimalAct) => (tally.get(act) ?? 0) / [...tally.values()].reduce((p, q) => p + q, 0);

test('the same shy animal: ringed in a bare paddock it paces, with one-sided views and planted cover it stays calm', () => {
  const live = (kind: 'bare' | 'planted') => {
    const b = new Bench(40, 40, 5), a0 = b.yard(12, 12, 6, 6, kind === 'bare' ? 'chain_link' : 'moat', 'jungle');
    if (kind === 'bare') ring(b, 12, 12, 6, 6);
    else {
      for (const s of ['n', 'e', 'w'] as const) b.side(12, 12, 6, 6, s, 'stone_wall');
      for (let i = 0; i < 6; i++) { b.prop('bamboo', 12.5 + i, 12.5); b.prop('philodendron', 12.5 + i, 13.5); if (i % 2) b.prop('bamboo', 12.5 + i, 15.4); }
      b.rebuild();
      for (let i = 0; i < 6; i += 2) b.group(12.5 + i, 19.6, 4);
    }
    const a = spawnAnimal(b, 'okapi', 'f', 15, 15), tally = new Map<AnimalAct, number>();
    a.bold = 0.4; let calm = 0;
    b.run(4000, () => { if (b.state.tick > 1000 && !a.escaped) { tally.set(a.act, (tally.get(a.act) ?? 0) + 1); calm += a.composure / 3000; } });
    return { a, pace: share(tally, 'pace'), hide: share(tally, 'hide'), calm, id: a0.id };
  };
  const bare = live('bare'), planted = live('planted');
  console.log(`bare: composure ${bare.calm.toFixed(0)}, pacing ${(bare.pace * 100).toFixed(0)}%, happiness ${bare.a.happiness.toFixed(0)}. planted: composure ${planted.calm.toFixed(0)}, pacing ${(planted.pace * 100).toFixed(0)}%, hiding ${(planted.hide * 100).toFixed(0)}%, happiness ${planted.a.happiness.toFixed(0)}`);
  assert.ok(bare.calm < 35 && bare.pace > 0.4, `composure ${bare.calm} pacing ${bare.pace}`);
  assert.ok(planted.calm > 65 && planted.pace === 0, `composure ${planted.calm} pacing ${planted.pace}`);
  assert.ok(bare.a.happiness < 55 && planted.a.happiness > bare.a.happiness + 20, `${bare.a.happiness} ${planted.a.happiness}`);
});
test('a frightened animal with cover goes and hides in it', () => {
  const b = new Bench(40, 40, 9);
  b.yard(12, 12, 8, 8, 'chain_link', 'jungle');
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) b.prop('bamboo', 14.5 + i, 14.4 + k * 0.3);
  b.rebuild();
  const a = spawnAnimal(b, 'okapi', 'f', 16, 18);
  a.composure = 45; for (let i = 0; i < 4; i++) b.group(13 + i * 2, 20.6, 4);
  let hid = 0; const at: number[] = [];
  b.run(600, () => { if (a.act === 'hide') { hid++; at.push(b.d.cover[Math.floor(a.y) * 40 + Math.floor(a.x)]); } });
  assert.ok(hid > 60, `${hid}`);
  assert.ok(at.every(c => c > 0.4), 'it hides where the cover is');
  assert.ok(a.composure > 70 && !a.escaped, 'and is the better for it');
});

test('fear never starves an animal: ringed, bare and pacing, it still comes out to eat', () => {
  for (const id of ['brown_bear', 'okapi', 'snow_leopard', 'octopus', 'hammerhead'] as SpeciesId[]) {
    const wet = SPECIES[id].water === 'aquatic', b = new Bench(40, 40, 5), ex = b.yard(12, 12, 6, 6, wet ? 'tank_glass' : 'steel_mesh', wet ? 'sand' : 'scree');
    ring(b, 12, 12, 6, 6); ring(b, 12, 12, 6, 6);
    const a = spawnAnimal(b, id, 'f', 15, 15); a.bold = 0.1;
    let low = 100, upset = 0;
    b.run(6000, () => { low = Math.min(low, a.hunger); upset += a.composure < 55 ? 1 : 0; b.state.world.barrierCond.fill(100); ex.dirt = 0; a.sick = null; });
    assert.ok(low > 12 && b.state.animals.includes(a), `${id} went down to ${low.toFixed(0)}`);
    if (isShy(id)) assert.ok(upset > 4000, `${id} was upset for ${upset} ticks`);
    if (id === 'brown_bear') assert.ok(upset < 4800, `an ordinary animal mostly takes it in its stride, but was upset for ${upset} ticks`);
  }
});
test('long rests end when there is food and an empty stomach', () => {
  const b = new Bench(40, 40, 5); b.yard(8, 8, 12, 12, 'moat', 'savanna');
  for (let i = 0; i < 3; i++) spawnAnimal(b, 'lion', i ? 'f' : 'm', 11 + i * 2, 12);
  let low = 100; b.run(9000, () => { for (const a of b.state.animals) low = Math.min(low, a.hunger); });
  assert.ok(low > 20, `down to ${low.toFixed(0)}`);
  assert.ok(!b.log.some(l => /fed|food/.test(l)), b.log.join('\n'));
});

/** A bit of everything: hoofed stock, cats, birds and swimmers, with rocks, trees, a barn and a pool to get round. */
function menagerie(seed: number) {
  const b = new Bench(72, 72, seed), boxes: { ids: number[]; box: [number, number, number, number] }[] = [];
  const put = (list: [SpeciesId, number][], x: number, y: number, w: number, h: number, dress?: () => void) => {
    const tank = SPECIES[list[0][0]].water === 'aquatic', ex = b.yard(x, y, w, h, tank ? 'tank_glass' : SPECIES[list[0][0]].force >= 80 ? 'rampart' : 'moat', tank ? 'sand' : 'savanna'), ids: number[] = [];
    dress?.(); b.rebuild();
    for (const [id, n] of list) for (let i = 0; i < n; i++) ids.push(spawnAnimal(b, id, i % 3 ? 'f' : 'm', x + 1.5 + (i * 2) % (w - 2), y + 1.5 + Math.floor((i * 2) / (w - 2)) % (h - 2)).id);
    boxes.push({ ids, box: [x, y, w, h] });
    return ex;
  };
  put([['zebra', 8], ['giraffe', 3], ['ostrich', 4]], 3, 3, 16, 12, () => {
    for (let i = 0; i < 9; i++) b.prop(i % 3 ? 'acacia' : 'baobab', 5.5 + (i * 5) % 13, 5.5 + (i * 3) % 9);
    b.building('great_barn', 4, 4); b.building('salt_lick', 15, 11); b.prop('sandstone_slab', 12.5, 8.5); b.prop('sandstone_slab', 13.5, 8.5);
  });
  put([['lion', 4]], 22, 3, 10, 9, () => { b.building('rock_den', 23, 4, 0); b.building('scent_post', 29, 9); for (let i = 0; i < 6; i++) b.prop('elephant_grass', 24.5 + i, 9.5); });
  put([['penguin', 12]], 35, 3, 9, 7, () => b.paint([...Array(3).keys()].flatMap(j => [...Array(5).keys()].map(i => (5 + j) * 72 + 37 + i)), 'salt'));
  put([['gorilla', 5]], 47, 3, 10, 9, () => { b.building('climbing_frame', 50, 6); b.building('heated_house', 48, 4, 3); });
  put([['elephant', 4]], 3, 20, 14, 12, () => b.paint([...Array(3).keys()].flatMap(j => [...Array(4).keys()].map(i => (24 + j) * 72 + 8 + i)), 'fresh'));
  put([['kangaroo', 7]], 20, 20, 10, 9); put([['red_panda', 3]], 33, 20, 5, 5, () => { b.building('nest_platform', 34, 21); b.prop('hollow_log', 36.5, 23.5); });
  put([['crocodile', 3]], 41, 20, 7, 7, () => b.paint([...Array(4).keys()].flatMap(j => [...Array(4).keys()].map(i => (21 + j) * 72 + 42 + i)), 'fresh'));
  put([['dolphin', 5]], 3, 36, 14, 10, () => b.building('float_toy', 9, 40)); put([['sea_otter', 3]], 20, 36, 7, 6, () => { b.prop('kelp', 22.5, 38.5); b.prop('kelp', 24.5, 39.5); });
  put([['reef_shark', 5], ['sea_turtle', 2], ['manta_ray', 2]], 30, 36, 14, 10, () => { for (let i = 0; i < 6; i++) b.prop('staghorn_coral', 32.5 + i * 2, 41.5); });
  put([['octopus', 1]], 47, 36, 4, 4, () => { b.prop('basalt_columns', 49.5, 38.5); b.prop('sea_fan', 48.5, 37.5); });
  put([['triceratops', 2]], 3, 50, 14, 12); put([['velociraptor', 4]], 20, 50, 9, 8); put([['giant_tortoise', 5]], 32, 50, 8, 6); put([['tyrannosaurus', 1]], 44, 50, 14, 14);
  return { b, boxes };
}
const crowdAll = (b: Bench, n: number) => { for (let i = 0; i < n; i++) b.group(2 + (i * 7.3) % 66, 16 + ((i * 3) % 4) * 11.5 + (i % 5) * 0.4, 1 + (i % 5)); };

const LEAPERS = new Set<SpeciesId>(['dolphin', 'orca', 'sea_lion', 'manta_ray', 'great_white']);
test('nobody leaves an exhibit in 20,000 ticks, nothing turns to NaN, nobody jumps or spins', () => {
  const { b, boxes } = menagerie(3), byId = new Map(b.state.animals.map(a => [a.id, a])), before = b.state.animals.length;
  crowdAll(b, 40);
  // Lives go on, but births, deaths and moods are held still so that the same animals walk the whole time.
  const turned = new Map<number, number>();
  b.run(20000, () => {
    for (const a of b.state.animals) {
      if (!sound(a)) assert.fail(`${a.species} broke at ${b.state.tick}: ${JSON.stringify(a)}`);
      const step = Math.hypot(a.x - a.px, a.y - a.py), top = SPECIES[a.species].speed / 10 * 3.4 * STRIDE + 0.13;
      if (step > top) assert.fail(`${a.species} jumped ${step} in ${a.act}`);
      const h = turned.get(a.id); if (h !== undefined && Math.abs(angDiff(h, a.heading)) > 0.8) assert.fail(`${a.species} spun by ${angDiff(h, a.heading)}`);
      turned.set(a.id, a.heading);
      if (SPECIES[a.species].water === 'aquatic' && (a.z < 0 || a.z > TANK_DEPTH + (LEAPERS.has(a.species) ? 1.4 : 0))) assert.fail(`${a.species} at depth ${a.z}`);
    }
    if (b.state.tick % 20 === 0) b.state.world.barrierCond.fill(100);
    if (b.state.tick % 20 === 0) for (const a of b.state.animals) { a.health = 95; a.sick = null; a.pregnant = 0; a.happiness = 70; if (a.born < b.state.tick - 7200 * SPECIES[a.species].lifespan * 0.6) a.born += 7200; }
  });
  assert.equal(b.state.counters.escapes, 0);
  assert.equal(b.state.animals.length, before);
  for (const { ids, box } of boxes) for (const id of ids) { const a = byId.get(id)!; assert.ok(inBox(a, ...box), `${a.species} at ${a.x},${a.y}`); }
});
test('land animals keep out of walls and rocks, dry ones out of water, and nobody is stuck', () => {
  const { b } = menagerie(4), first = [...b.state.animals], w = 72, seen = new Map<number, Set<number>>(), bad = new Map<string, number>();
  b.run(6000, () => {
    if (b.state.tick % 5) return;
    for (const a of b.state.animals) {
      const t = Math.floor(a.y) * w + Math.floor(a.x), sp = SPECIES[a.species];
      (seen.get(a.id) ?? seen.set(a.id, new Set()).get(a.id)!).add(t);
      if (sp.water === 'aquatic') continue;
      if (a.plan !== 'perch' && a.z === 0 && b.d.propsAt.get(t)?.some(p => p.def === 'sandstone_slab')) bad.set('rock ' + sp.id, (bad.get('rock ' + sp.id) ?? 0) + 1);
      const B = b.d.buildingAt[t] ? b.d.byId.building(b.d.buildingAt[t])!.def : null;
      if (B === 'salt_lick' || B === 'scent_post') bad.set(`${B} ${sp.id}`, (bad.get(`${B} ${sp.id}`) ?? 0) + 1);
      if (sp.water !== 'swim' && (b.state.world.terrain[t] === 12 || b.state.world.terrain[t] === 13)) bad.set('wet ' + sp.id, 1);
    }
  });
  assert.deepEqual([...bad], []);
  for (const a of first) assert.ok(seen.get(a.id)!.size >= (SPECIES[a.species].speed < 0.35 ? 3 : 6), `${a.species} saw ${seen.get(a.id)!.size} tiles`);
});
test('every land species can reach food left in a corner, whatever its size', () => {
  for (const id of Object.keys(SPECIES) as SpeciesId[]) {
    const sp = SPECIES[id]; if (sp.water === 'aquatic') continue;
    for (const corner of [0, 1]) {
      const b = new Bench(40, 40, 3), side = Math.max(5, Math.ceil(Math.sqrt(sp.space))), ex = b.yard(8, 8, side, side, 'rampart', 'lawn');
      ex.foodAt = corner ? ex.tiles[0] : ex.tiles[side >> 1];
      const a = spawnAnimal(b, id, 'f', 8 + side / 2, 8 + side / 2); a.hunger = 50;
      let meals = 0, was = 50; b.run(1500, () => { if (a.hunger > was + 20) meals++; was = a.hunger; });
      assert.ok(meals >= 2 && !a.escaped, `${id} hunger ${a.hunger.toFixed(0)} ${a.plan} ${a.act} at ${a.x.toFixed(2)},${a.y.toFixed(2)} for ${a.tx.toFixed(2)},${a.ty.toFixed(2)}`);
    }
  }
});
test('every aquatic species feeds in its tank', () => {
  for (const id of Object.keys(SPECIES) as SpeciesId[]) {
    const sp = SPECIES[id]; if (sp.water !== 'aquatic') continue;
    const b = new Bench(40, 40, 3), side = Math.max(4, Math.ceil(Math.sqrt(sp.space))), ex = b.yard(8, 8, side, side, 'tank_glass', 'sand');
    ex.foodAt = ex.tiles[0];
    const a = spawnAnimal(b, id, 'f', 8 + side / 2, 8 + side / 2); a.hunger = 50;
    b.run(1500);
    assert.ok(a.hunger > 25, `${id} hunger ${a.hunger.toFixed(0)} ${a.plan} ${a.act} at ${a.x.toFixed(2)},${a.y.toFixed(2)}`);
  }
});
test('grazers mostly graze and walk, cats mostly rest, swimmers breathe', () => {
  const { b } = menagerie(6), tally = new Map<SpeciesId, Map<AnimalAct, number>>(), high = new Map<number, number>(), gap = new Map<number, number>();
  b.run(6000, () => {
    for (const a of b.state.animals) {
      const m = tally.get(a.species) ?? tally.set(a.species, new Map()).get(a.species)!; m.set(a.act, (m.get(a.act) ?? 0) + 1);
      if (a.z > TANK_DEPTH - 0.35) high.set(a.id, b.state.tick);
      gap.set(a.id, Math.max(gap.get(a.id) ?? 0, b.state.tick - (high.get(a.id) ?? high.set(a.id, b.state.tick).get(a.id)!)));
    }
  });
  for (const [id, m] of tally) console.log(id.padEnd(15), [...m].sort((p, q) => q[1] - p[1]).map(([act]) => `${act} ${(share(m, act) * 100).toFixed(0)}%`).join(', '));
  const z = tally.get('zebra')!, l = tally.get('lion')!;
  assert.ok(share(z, 'eat') + share(z, 'walk') > 0.45 && share(z, 'run') < 0.06, 'zebra');
  assert.ok(share(l, 'sit') + share(l, 'sleep') + share(l, 'idle') + share(l, 'groom') > 0.35, 'lion'); assert.ok(share(l, 'roar') > 0.005 && share(l, 'roar') < 0.15, 'and roars now and then');
  for (const a of b.state.animals) if (['dolphin', 'sea_otter', 'sea_turtle'].includes(a.species)) assert.ok(gap.get(a.id)! < 900, `${a.species} went ${gap.get(a.id)} ticks without air`);
  for (const id of ['reef_shark', 'manta_ray'] as const) assert.ok(share(tally.get(id)!, 'swim') + share(tally.get(id)!, 'eat') + share(tally.get(id)!, 'sleep') > 0.8, id);
});
test('the same seed lives the same life', () => {
  const run = () => { const { b } = menagerie(8); crowdAll(b, 30); b.run(1500); return JSON.stringify(b.state.animals); };
  assert.equal(run(), run());
});
test('a herd keeps loosely together', () => {
  const b = new Bench(48, 48, 2);
  b.yard(4, 4, 30, 30, 'moat', 'savanna');
  for (let i = 0; i < 8; i++) spawnAnimal(b, 'zebra', i ? 'f' : 'm', 8 + i * 3, 8 + (i * 5) % 22);
  let sum = 0, n = 0;
  b.run(6000, () => { if (b.state.tick < 1500 || b.state.tick % 50) return; const l = b.state.animals, cx = l.reduce((p, a) => p + a.x, 0) / l.length, cy = l.reduce((p, a) => p + a.y, 0) / l.length; for (const a of l) { sum += Math.hypot(a.x - cx, a.y - cy); n++; } });
  console.log(`mean distance from the middle of the herd: ${(sum / n).toFixed(1)} tiles in a 30 tile yard`);
  assert.ok(sum / n < 6, `${sum / n}`);
});
test('over a year a herd uses most of its exhibit, not just the ground round the food', () => {
  const b = new Bench(48, 48, 2), ex = b.yard(4, 4, 14, 12, 'moat', 'savanna'), used = new Set<number>();
  for (let i = 0; i < 6; i++) spawnAnimal(b, 'zebra', i ? 'f' : 'm', 7 + i, 9);
  b.run(7200, () => { for (const a of b.state.animals) { const o = bodyFor(b, a); for (const t of [0, o.fore, -o.aft]) used.add(Math.floor(a.y + Math.sin(a.heading) * t) * 48 + Math.floor(a.x + Math.cos(a.heading) * t)); } });
  console.log(`a herd of six stood on ${(used.size / ex.tiles.length * 100).toFixed(0)}% of its yard in a year`);
  assert.ok(used.size > ex.tiles.length * 0.6, `${used.size} of ${ex.tiles.length}`);
});
test('a tick with 80 animals and 170 groups is under 4 ms', () => {
  const { b } = menagerie(5);
  crowdAll(b, 170);
  while (b.state.animals.length < 80) spawnAnimal(b, 'kangaroo', 'f', 22 + (b.state.animals.length % 6), 24);
  b.run(300);
  const t0 = performance.now(); b.run(2000); const mean = (performance.now() - t0) / 2000;
  let worst = 0; b.run(500, (() => { let last = performance.now(); return () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; }; })());
  const t1 = performance.now(); for (let k = 0; k < 20; k++) { b.state.tick++; for (const g of b.state.guests) sightings(b, g.x, g.y); } const look = (performance.now() - t1) / 20;
  console.log(`${b.state.animals.length} animals, 170 groups: ${mean.toFixed(2)} ms a tick, worst ${worst.toFixed(1)} ms, all 170 groups looking at once ${look.toFixed(2)} ms`);
  assert.ok(mean < 4, `${mean} ms`);
});
