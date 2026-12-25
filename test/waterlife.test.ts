// Platypus, giant otter, great white pelican and leafy seadragon: what they are, what they do where the land meets the water, and how it is drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SPECIES, SPECIES_IDS, TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import { WATERLIFE_IDS } from '../src/content/ids.ts';
import { TANK_DEPTH, type Animal, type PropId, type Sim, type SpeciesId } from '../src/core/types.ts';
import { habitatFor } from '../src/sim/habitats.ts';
import { spawnAnimal, animalMonth } from '../src/sim/animals.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { actWord } from '../src/ui/text.ts';
import { AnimalRenderer, eyelids, rigOf } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { dipOf, disguise, dives, scoop } from '../src/render/animals-dips.ts';
import { soilY, type Relief } from '../src/render/view-relief.ts';
import { land } from './core-util.ts';
import { Bench } from './fixture-animals.ts';
import { field, herd, yard } from './fixture-people.ts';

/** A pen of 14 by 12 with a pool in it, and a flock on the bank. */
function lake(id: SpeciesId, n: number, pool = [12, 9, 9, 8], seed = 3) {
  const b = new Bench(40, 40, seed), W = 40, ex = b.yard(8, 8, 14, 12, 'moat', 'lawn'), [x0, y0, w, h] = pool;
  b.paint(ex.tiles.filter(t => t % W >= x0 && t % W < x0 + w && Math.floor(t / W) >= y0 && Math.floor(t / W) < y0 + h), 'fresh');
  for (let i = 0; i < n; i++) spawnAnimal(b, id, i % 2 ? 'f' : 'm', 9.5 + (i % 2), 9 + i);
  const wet = (x: number, y: number) => !!TERRAIN[TERRAIN_IDS[b.state.world.terrain[Math.floor(y) * W + Math.floor(x)]]].water;
  const run = (ticks: number, each: () => void) => b.run(ticks, () => { ex.food = 20; ex.dirt = 0; for (const a of b.state.animals) { a.composure = 90; a.happiness = 60; a.sick = null; } each(); });
  return { b, run, wet, fishing: () => b.state.animals.filter(a => a.plan === 'fish') };
}

test('three newcomers stand at the end of the list, and hunters and neighbors know them both ways', () => {
  assert.deepEqual(SPECIES_IDS.filter(id => (WATERLIFE_IDS as readonly string[]).includes(id)), [...WATERLIFE_IDS]);
  assert.ok(SPECIES_IDS.indexOf('platypus') > SPECIES_IDS.indexOf('eurypterus'), 'older ids keep their place, and with it the habitats drawn from it');
  for (const id of SPECIES_IDS) assert.equal(SPECIES[id].prey.includes('leafy_seadragon'), SPECIES[id].prey.includes('seahorse'), `${id} takes the one but not the other`);
  for (const hunter of ['crocodile', 'jaguar'] as const) assert.ok(SPECIES[hunter].prey.includes('platypus') || SPECIES[hunter].prey.includes('pelican'), hunter);
  assert.ok(SPECIES.river_otter.prey.includes('platypus') && !SPECIES.river_otter.mixes.includes('platypus'));
});

test('a planned platypus den opens onto the bank of its creek', () => {
  const s = land({ size: [48, 48] }); s.state.world.heights.fill(2);
  for (let variation = 0; variation < 12; variation++) for (const style of ['box', 'natural', 'reserve'] as const) {
    const h = habitatFor(s, { type: 'habitat', species: 'platypus', x: 20, y: 20, style, variation }), den = h.structures.find(b => b.def === 'rock_den')!;
    assert.ok(den, `${style} ${variation}`);
    const near = Math.min(...h.ground.filter(t => TERRAIN[t.soil].water).map(t => Math.max(den.x - t.x - 1, t.x - den.x - 2, den.y - t.y - 1, t.y - den.y - 2, 0)));
    assert.ok(near <= 1, `${style} ${variation}: ${near} tiles from the water`);
  }
  const weed = habitatFor(s, { type: 'habitat', species: 'leafy_seadragon', x: 20, y: 20, style: 'natural', variation: 3 }).plants;
  assert.ok(weed.some(p => p.def === 'kelp'), 'kelp to hide in');
});

test('pelicans cross the pool in one line, in the water all the way, and come out to dry their wings', () => {
  const { b, run, wet, fishing } = lake('pelican', 7);
  let together = 0, abreast = 0, dry = 0, most = 0;
  run(5000, () => {
    const crew = fishing(); most = Math.max(most, crew.length); if (crew.length >= 4) together++;
    for (const a of crew) assert.ok(wet(a.tx, a.ty), 'nobody is sent onto the bank to fish');
    if (crew.length >= 4 && Math.hypot(crew.reduce((n, a) => n + Math.cos(a.heading), 0), crew.reduce((n, a) => n + Math.sin(a.heading), 0)) > crew.length * .85) abreast++;
    for (const a of b.state.animals) if (a.plan === 'dry' && a.act === 'rear') { dry++; assert.ok(!wet(a.x, a.y)); assert.equal(actWord(a.act, a.species), 'Drying its wings'); }
  });
  assert.ok(together > 500, `fishing together for ${together} ticks`); assert.ok(abreast > 300, `heading one way for ${abreast}`); assert.ok(dry > 60, `drying for ${dry}`); assert.ok(most <= 8);
});

test('a longer reach of water makes room for a longer line, and a puddle for none', () => {
  const longest = (pool: number[]) => { const l = lake('pelican', 8, pool); let most = 0; l.run(3500, () => { most = Math.max(most, l.fishing().length); }); return most; };
  const wide = longest([12, 9, 9, 9]), small = longest([14, 11, 3, 3]), puddle = longest([15, 12, 2, 2]);
  assert.ok(wide >= 6, `${wide} on the lake`); assert.ok(small > 1 && small <= 3, `${small} on the pond`); assert.equal(puddle, 0);
});

test('giant otters hunt as a family and carry the catch ashore, and a platypus never looks for food in the grass', () => {
  const { b, run, wet, fishing } = lake('river_otter', 5); let together = 0, meal = 0;
  run(6000, () => { if (fishing().length >= 3) together++; for (const a of b.state.animals) if (a.plan === 'catch' && a.act === 'eat') { meal++; assert.ok(!wet(a.x, a.y), 'eats on the bank'); } });
  assert.ok(together > 300, `${together} ticks`); assert.ok(meal > 100, `${meal} ticks`);
  const p = lake('platypus', 2); let swim = 0, all = 0;
  p.run(5000, () => { for (const a of p.b.state.animals) { all++; if (a.act === 'swim') swim++; assert.ok(a.plan !== 'graze' && a.plan !== 'browse'); } });
  assert.ok(swim > all * .35, `in the water ${(swim / all * 100).toFixed(0)}% of the time`);
});

test('a fishing party goes on exactly as it was after a save', () => {
  const s = field(); yard(s, 10, 10, 16, 14, 'moat');
  const w = s.state.world; for (let y = 12; y < 22; y++) for (let x = 13; x < 24; x++) w.terrain[y * w.w + x] = TERRAIN_IDS.indexOf('fresh');
  const from = loadSim(saveSim(s)); herd(from, 'pelican', 17, 17, 6);
  for (let i = 0; i < 2500 && from.state.animals.filter(a => a.plan === 'fish').length < 4; i++) { for (const a of from.state.animals) a.hunger = 90; from.step(); }
  assert.ok(from.state.animals.filter(a => a.plan === 'fish').length >= 4);
  const again = loadSim(saveSim(from)); for (let i = 0; i < 200; i++) { from.step(); again.step(); }
  assert.deepEqual(again.state.animals.map(a => [a.x, a.y, a.act, a.plan]), from.state.animals.map(a => [a.x, a.y, a.act, a.plan])); assert.equal(again.state.rng, from.state.rng);
});

test('seadragons hang beside weed without holding on, and the father carries the eggs under his tail', () => {
  const b = new Bench(); b.yard(8, 8, 14, 14, 'tank_glass', 'reef'); for (const [x, y] of [[11, 12], [15, 15], [13, 16], [18, 17]]) b.prop('kelp', x + .5, y + .5); b.rebuild();
  const a = spawnAnimal(b, 'leafy_seadragon', 'm', 15.5, 15.5); let hid = 0, drift = 0;
  b.run(1900, () => { if (a.act === 'sit') { hid++; assert.ok(b.d.propsAt.get(Math.floor(a.x) + 40 * Math.floor(a.y))?.some(p => p.def === 'kelp')); } else if (a.act === 'swim') drift++; assert.ok(a.z < TANK_DEPTH - .5, 'it has gills'); });
  assert.ok(hid > 200 && drift > 50, `${hid} hidden, ${drift} adrift`); assert.equal(actWord('sit', 'leafy_seadragon'), 'Hiding among the plants');
  const s = field(); yard(s, 10, 10, 12, 12, 'tank_glass'); const [father, mother] = herd(s, 'leafy_seadragon', 15, 15, 2); father.happiness = mother.happiness = 100;
  for (let i = 0; i < 250 && !father.pregnant; i++) { father.happiness = mother.happiness = 100; animalMonth(s); }
  assert.equal(father.damOfYoung, mother.id); assert.equal(mother.pregnant, 0); assert.ok(s.state.messages.some(m => m.text.includes('under his tail')));
  assert.equal(loadSim(saveSim(s)).d.byId.animal(father.id)!.damOfYoung, mother.id);
});

const cue = (act: Animal['act'], o: Partial<Cue> = {}): Cue => ({ act, t: 5, dt: 1e6, seed: .4, style: .2, phase: 0, speed: 0, mv: 0, run: 0, reach: 1, turn: 0, climb: 0, air: 0, dry: 0, over: 0, leaps: 0, spin: 0, look: 0, grown: 1, male: true, slope: 0, bank: 0, droop: 0, p: newPose(), ...o });
const height = (id: SpeciesId, part: string, c: Cue) => { const r = rigOf(id, true, false); settle(r, c); const j = animate(r, c); return j.m[j.at(part) * 12 + 7]; };

test('the clock says who is under: a flock scoops at one moment, a platypus chews in between, and nothing of it touches the simulation', () => {
  const swimmer = (id: number, species: SpeciesId, plan: Animal['plan'] = null) => ({ id, species, act: 'swim', plan, sick: null }) as Animal;
  assert.ok(dives('platypus') && dives('river_otter') && dives('pelican') && !dives('beaver'));
  for (let t = 0; t < 300; t += 7) { const beats = [1, 2, 9].map(id => dipOf(swimmer(id, 'pelican', 'fish'), t, 1).beat); assert.ok(beats[0] >= 0 && beats.every(q => q === beats[0])); }
  const share = (id: number, species: SpeciesId, plan: Animal['plan'], what: 'under' | 'up') => { let n = 0; for (let t = 0; t < 1200; t++) if (dipOf(swimmer(id, species, plan), t, 1)[what] > .5) n++; return n / 1200; };
  assert.ok(share(4, 'platypus', null, 'under') > .5 && share(4, 'platypus', null, 'under') < .85);
  assert.ok(share(4, 'river_otter', null, 'up') > .3); assert.equal(share(4, 'river_otter', 'dip', 'up'), 0, 'it stops to look round');
  for (let t = 0; t < 400; t += 3) assert.ok([1, 2, 3].some(id => dipOf(swimmer(id, 'river_otter', 'fish'), t, 1).under < .5), 'there is always a head up');
  const a = swimmer(4, 'platypus'), before = JSON.stringify(a); dipOf(a, 60, 1); assert.equal(JSON.stringify(a), before); assert.equal(dipOf({ ...a, act: 'walk' } as Animal, 60, 1).under, 0);
  assert.deepEqual(scoop(-1), { down: 0, open: 0, full: 0, toss: 0 }); assert.ok(scoop(.2).down > .9 && scoop(.45).full > .9 && scoop(.7).toss > .9 && scoop(.98).full < .01);
});

test('poses: a rising otter shows its throat, forefeet row by turns, bills go in, wings come out, and a fish appears only when there is one', () => {
  assert.ok(height('river_otter', 'head', cue('swim', { peer: 1 })) > height('river_otter', 'head', cue('swim')) + .3);
  const fish = (c: Cue) => { const r = rigOf('river_otter', true, false); settle(r, c); const j = animate(r, c); return j.sx[j.at('fish')]; };
  assert.ok(fish(cue('eat')) > .4 && fish(cue('walk', { carry: true })) === 1 && fish(cue('idle')) < .001);
  const p = rigOf('platypus', true, false), stroke = (t: number) => { const c = cue('swim', { t, mv: 1 }); settle(p, c); const j = animate(p, c), [r, l] = p.legs.filter(q => q.front); return [j.ry[r.upper], -j.ry[l.upper]]; };
  let apart = 0; for (let i = 0; i < 12; i++) { const [r, l] = stroke(5 + i / 10); apart = Math.max(apart, Math.abs(r - l)); } assert.ok(apart > .8, `one forward and one back, ${apart.toFixed(2)} rad`);
  assert.equal(eyelids(cue('swim', { dive: 1 }), p), 16); assert.equal(eyelids(cue('swim', { dive: 1 }), rigOf('river_otter', true, false)) === 16, false);
  const bill = (beat: number) => height('pelican', 'head', cue('swim', { beat })); assert.ok(bill(.2) < bill(.95) - .3);
  const reach = (act: Animal['act']) => { const r = rigOf('pelican', true, false), c = cue(act); settle(r, c); const j = animate(r, c); let z = 0; r.geo.forEach((g, i) => { if (!r.parts[i].name.startsWith('hand')) return; const v = g.attributes.position, o = i * 12; for (let k = 0; k < v.count; k++) z = Math.max(z, j.m[o + 8] * v.getX(k) * j.sx[i] + j.m[o + 9] * v.getY(k) * j.sy[i] + j.m[o + 10] * v.getZ(k) + j.m[o + 11]); }); return z; };
  assert.ok(reach('rear') > reach('idle') * 2.2, `${reach('idle').toFixed(2)} folded, ${reach('rear').toFixed(2)} spread`);
  const eggs = (c: Cue) => { const r = rigOf('leafy_seadragon', true, false); settle(r, c); const j = animate(r, c); return j.sx[j.at('eggs')]; }; assert.ok(eggs(cue('swim', { brooding: true })) === 1 && eggs(cue('swim')) < .01);
  assert.equal(rigOf('leafy_seadragon', false, false).joints.at('eggs'), -1);
});

test('drawn: a platypus goes down to the bed, a wet coat darkens and dries, and a seadragon takes the color of the weed beside it', () => {
  const SIZE = 40, terrain = new Uint8Array(SIZE * SIZE), FRESH = TERRAIN_IDS.indexOf('fresh');
  const zoo = (a: Animal): Sim => ({ state: { tick: 0, animals: [a], guests: [], world: { w: SIZE, h: SIZE, heights: new Uint8Array((SIZE + 1) ** 2), terrain } } }) as unknown as Sim;
  const beast = (species: SpeciesId, act: Animal['act']) => ({ id: 1, species, sex: 'm', x: 12.5, y: 12.5, z: 0, px: 12.5, py: 12.5, pz: 0, heading: 0, act, actUntil: 0, sedated: 0, sick: null, plan: null }) as unknown as Animal;
  const r = new AnimalRenderer(new THREE.Scene()); r.age = () => 99; const a = beast('river_otter', 'idle'), sim = zoo(a), tone = () => (r.scene.children[0] as THREE.InstancedMesh).instanceColor!.array[0];
  let t = 1; const go = (n: number) => { for (let k = 0; k < n; k++) { sim.state.tick += .33; t += 1 / 30; r.sync(sim, 1, t, 1 / 30); } };
  go(60); const dry = tone(); terrain.fill(FRESH); a.act = 'swim'; go(90); const wet = tone(); assert.ok(wet < dry * .87, `${wet} after a swim, ${dry} before`);
  terrain.fill(0); a.act = 'idle'; go(30); assert.ok(tone() < dry * .93, 'still wet on the bank'); go(1200); assert.ok(tone() > dry * .96, 'dry in the end'); r.dispose();
  // Under for part of every round, down to the bed of the pond and not through it.
  terrain.fill(FRESH); const diver = beast('platypus', 'swim'), pond = zoo(diver), world = pond.state.world, bare = () => new Int32Array(SIZE * SIZE), bed: Relief = { world, exhibitAt: bare(), tank: new Uint8Array(SIZE * SIZE), built: bare() };
  const d = new AnimalRenderer(new THREE.Scene(), bed); d.age = () => 99; let top = -9, low = 9; for (let k = 0; k < 900; k++) { pond.state.tick += .33; t += 1 / 30; d.sync(pond, 1, t, 1 / 30); if (k < 60) continue; const y = (d.scene.children[0] as THREE.InstancedMesh).instanceMatrix.array[13]; top = Math.max(top, y); low = Math.min(low, y); }
  const floor = soilY(world, 12.5, 12.5, bed); assert.ok(top > -.16 && low < top - .15, `between ${low.toFixed(2)} and ${top.toFixed(2)}`); assert.ok(low > floor, `the bed is at ${floor.toFixed(2)}`); d.dispose();
  const weed = (def?: PropId) => { const s = zoo(beast('leafy_seadragon', 'sit')); (s as { d: unknown }).d = { propsAt: new Map(def ? [[12 * SIZE + 12, [{ def, x: 12.7, y: 12.5 }]]] : []) }; return disguise(s, s.state.animals[0]); };
  const kelp = weed('kelp'), grass = weed('seagrass'), sand = weed(); assert.ok(kelp[0] > kelp[1] && kelp[1] > kelp[2], 'brown'); assert.ok(grass[1] > grass[0] && grass[1] > grass[2], 'green'); assert.ok(sand[2] > kelp[2] && sand[2] > grass[2], 'pale');
});

test('slow swimmers reach their dinner in time in a big tank, and a seadragon does not hang by one stem for months', { timeout: 60000 }, () => {
  for (const id of ['leafy_seadragon', 'moon_jelly', 'spider_crab'] as const) {
    const s = field({ size: [64, 48] }), { x, y } = s.state.entrance, e = yard(s, x + 1, y - 16, 24, 12, 'tank_glass'); s.apply({ type: 'prop', items: e.tiles.filter((_, i) => i % 3 === 0).map(t => ({ def: 'kelp', x: t % 64 + 0.5, y: Math.floor(t / 64) + 0.5 })) });
    herd(s, id, x + 21, y - 12, 4); let low = 100, stay = 0; const at = new Map<number, { x: number; y: number; n: number }>();
    for (let i = 0; i < 5400; i++) { s.step(); e.food = 20; e.dirt = 0; e.waterQuality = 100; for (const a of s.state.animals) { low = Math.min(low, a.hunger); const q = at.get(a.id); if (q && Math.hypot(q.x - a.x, q.y - a.y) < 0.3) stay = Math.max(stay, ++q.n); else at.set(a.id, { x: a.x, y: a.y, n: 0 }); } }
    assert.ok(low > (id === 'spider_crab' ? 2 : 12), `the hungriest ${id} is at ${low.toFixed(0)}`); if (id === 'leafy_seadragon') assert.ok(stay < 2200, `one stays put for ${stay} ticks`);
  }
});
