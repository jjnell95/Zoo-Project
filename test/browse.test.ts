// Eating leaves: where the leaves are, where the mouth is, and where an animal stands to bring the two together.
import test from 'node:test'; import assert from 'node:assert/strict';
import { PROPS, SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import type { Animal, PropId, SpeciesId } from '../src/core/types.ts';
import { aheadAt, biteAt, cowOf, crownOf, eatsLeaves, spreadAt, topOf } from '../src/core/browse.ts';
import { drawnSize } from '../src/core/bodies.ts';
import { rigOf } from '../src/render/animals.ts';
import { propShape } from '../src/render/view-objects.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { zookeeperTips } from '../src/sim/advice.ts';
import { browseWish, leavesFor, shareOf } from '../src/sim/animal-browse.ts';
import { region, tileAt, TRUNK } from '../src/sim/animal-nav.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { loadSim } from '../src/sim/sim.ts';
import { writeState } from '../src/sim/save.ts';
import { field, must, yard } from './fixture-people.ts';
import { Bench } from './fixture-animals.ts';

const calm = (b: Bench) => { for (const e of b.state.exhibits) { e.food = 20; e.dirt = 0; } for (const a of b.state.animals) { a.composure = 90; a.hunger = 90; a.energy = 90; a.sick = null; } };
/** One exhibit, and the leaves that were eaten in it once the animal had shuffled up to them. */
function dine(id: SpeciesId, plants: [PropId, number, number][], o: { n?: number; ticks?: number; size?: number; seed?: number } = {}) {
  const b = new Bench(40, 40, o.seed ?? 5), size = o.size ?? 14, ex = b.yard(6, 6, size, size, 'rampart', 'savanna'); for (const [d, x, y] of plants) b.prop(d, x, y); b.rebuild();
  const herd = Array.from({ length: o.n ?? 1 }, (_, i) => spawnAnimal(b, id, i % 2 ? 'f' : 'm', 9 + i * 2.2, 9, { ageYears: SPECIES[id].maturity + 1 }));
  const meals: { a: Animal; def: PropId; x: number; y: number; z: number; ax: number; ay: number; h: number; tick: number }[] = []; let eating = 0, plain = 0; const since = new Map<Animal, number>();
  b.run(o.ticks ?? 6000, () => {
    calm(b); for (const a of herd) {
      if (a.act !== 'eat' || a.plan !== 'browse') { since.delete(a); continue; }
      since.set(a, (since.get(a) ?? 0) + 1); eating++; const m = leavesFor(b, a); if (!m) { plain++; continue; }
      if (since.get(a) === 50) { const p = b.state.props.find(q => q.x === m.x && q.y === m.y)!; meals.push({ a, def: p.def, x: p.x, y: p.y, z: m.z, ax: a.x, ay: a.y, h: a.heading, tick: b.state.tick }); }
    }
  });
  return { b, ex, herd, meals, eating, plain };
}

test('the leaves and the mouths the sim goes by are those of the drawings', () => {
  for (const d of Object.values(PROPS)) {
    const c = crownOf(d); if (!c) continue; assert.ok(d.kind !== 'rock' && d.kind !== 'garden' && d.needs !== 'tank', d.id);
    if (d.kind !== 'tree') continue;
    const pts: number[][] = []; for (const v of [0, 1, 2]) { const g = propShape(d.id, v, 'summer'), p = g.attributes.position, l = g.attributes.aLeaf; for (let i = 0; i < p.count; i++) if ((l && (l.getX(i) || l.getY(i) || l.getZ(i) || l.getW(i))) || d.id === 'fan_palm') pts.push([p.getY(i), Math.hypot(p.getX(i), p.getZ(i))]); }
    for (const q of [0.2, 0.5, 0.8]) { const y = c.low + (c.high - c.low) * q, r = spreadAt(c, y, 1) * 0.65, near = Math.min(...pts.map(p => Math.hypot(p[0] - y, p[1] - r))); assert.ok(near < 0.18, `${d.id}: nothing to eat at ${y.toFixed(2)}, ${near.toFixed(2)} away. Check the drawing and update core/browse.ts`); }
  }
  for (const id of ['dead_snag', 'driftwood', 'barrel_cactus', 'fossil', 'elephant_topiary', 'flower_bed', 'boulder', 'kelp', 'staghorn_coral'] as const) assert.equal(crownOf(PROPS[id]), null, id);
  for (const id of SPECIES_IDS) {
    const sp = SPECIES[id]; assert.equal(eatsLeaves(id), sp.diet === 'browser' && sp.water !== 'aquatic', `${id} and the table in core/browse.ts`); if (!eatsLeaves(id)) continue;
    const r = rigOf(id, true, false), k = drawnSize(sp.size) / r.spec.len; assert.ok(Math.abs((r.spec.female ?? 1) - cowOf(id)) < 0.07, `${id}: a cow is ${r.spec.female}`); if (r.plan.eat === 'hold' && r.plan.hand) continue;
    for (const q of [0.4, 0.6, 0.9]) { const y = topOf(id) * q, m = r.aim(y / k); assert.ok(Math.abs(m.y * k - y) < 0.05 && Math.abs(m.x * k - aheadAt(id, y, 1)) < 0.06 * drawnSize(sp.size), `${id}: at ${y.toFixed(2)} the mouth is ${(m.x * k).toFixed(2)} ahead at ${(m.y * k).toFixed(2)}`); }
  }
});

test('everybody reaches for what suits the neck', () => {
  const at = (id: SpeciesId, d: PropId) => biteAt(id, 1, crownOf(PROPS[d])!, 1);
  assert.ok(at('southern_pudu','calafate') > 0, 'a pudu can browse the low shrubs');
  assert.ok(at('southern_pudu','lenga') > 0, 'lenga leaves hang within reach');
  assert.equal(at('southern_pudu','acacia'), 0);
  for (const d of ['acacia', 'baobab', 'oak'] as const) assert.ok(at('giraffe', d) > 1.1, d);
  for (const d of ['thorn_scrub', 'berry_bush', 'poppy', 'elephant_grass'] as const) assert.equal(at('giraffe', d), 0, d);
  assert.ok(at('elephant', 'acacia') > 0.9 && at('elephant', 'berry_bush') > 0.2, 'an elephant takes either');
  assert.ok(biteAt('elephant', cowOf('elephant'), crownOf(PROPS.acacia)!, 1) > 0.9, 'and a cow gets the lowest sprays');
  assert.ok(at('markhor', 'berry_bush') > 0.2 && at('markhor', 'olive') > 0.4); assert.equal(at('markhor', 'acacia'), 0);
  assert.equal(biteAt('giraffe', 0.45, crownOf(PROPS.acacia)!, 1), 0, 'too small for a treetop yet');
});

test('a giraffe eats where the acacia is, and moves when the acacia does', () => {
  for (const [x, y] of [[15.5, 15.5], [12.5, 13.5]]) {
    const { b, meals, plain, eating } = dine('giraffe', [['acacia', x, y], ['poppy', 10.3, 17.3], ['boulder', 15.3, 10.3]]); assert.ok(meals.length > 4, `${meals.length} meals`); assert.ok(plain < eating * 0.1, `${plain} of ${eating} ticks with nothing at its mouth`);
    for (const m of meals) {
      assert.equal(m.def, 'acacia'); assert.deepEqual([m.x, m.y], [x, y]);
      const d = Math.hypot(m.ax - x, m.ay - y), toward = Math.cos(m.h) * (x - m.ax) + Math.sin(m.h) * (y - m.ay); assert.ok(d > 1 && d < 2.2, `${d.toFixed(2)} from the trunk`); assert.ok(toward > d * 0.96, 'faces the trunk');
      const ahead = aheadAt('giraffe', m.z, shareOf(b, m.a)), hx = m.ax + Math.cos(m.h) * ahead, hy = m.ay + Math.sin(m.h) * ahead, c = crownOf(PROPS.acacia)!;
      assert.ok(Math.hypot(hx - x, hy - y) < spreadAt(c, m.z, 1) + 0.05 && m.z > c.low && m.z < c.high, `head ${Math.hypot(hx - x, hy - y).toFixed(2)} from the trunk at ${m.z.toFixed(2)}`);
    }
  }
});

test('the drawn mouth comes to the leaves the sim says', () => {
  for (const [id, tree] of [['moose','buckbean'],['moose','balsam_fir'],['bairds_tapir','birds_nest_fern'],['giraffe', 'acacia'], ['elephant', 'acacia'], ['elephant', 'berry_bush'], ['okapi', 'olive'], ['markhor', 'berry_bush'], ['kudu', 'wattle'], ['brachiosaurus', 'redwood'], ['megatherium', 'maple']] as [SpeciesId, PropId][]) {
    const r = rigOf(id, true, false), k = drawnSize(SPECIES[id].size) / r.spec.len, z = biteAt(id, 1, crownOf(PROPS[tree])!, 1); assert.ok(z > 0, `${id} ${tree}`); let near = 9;
    for (let t = 0; t < 20; t += 0.5) {
      const c = { act: 'eat', t, dt: 1e6, seed: 0.3, style: 0.3, phase: 0, speed: 0, mv: 0, run: 0, reach: 1, turn: 0, climb: 0, air: 0, dry: 0, over: 0, leaps: 0, spin: 0, look: 0, grown: 1, male: true, slope: 0, bank: 0, droop: 0, bite: z / k, p: newPose() } as Cue; settle(r, c); const J = animate(r, c), trunk = r.trunk.length > 0, i = trunk ? r.trunk[r.trunk.length - 1] : r.head, at = r.parts[i].at, box = r.geo[i].boundingBox!;
      const x = trunk ? (box.min.x + box.max.x) / 2 : r.muzzle[0] - at[0], y = trunk ? box.min.y : r.muzzle[1] - at[1], m = J.m, o = i * 12, off = Math.hypot(((m[o + 4] * x + m[o + 5] * y + m[o + 7]) * k - z), (m[o] * x + m[o + 1] * y + m[o + 3]) * k - aheadAt(id, z, 1)); near = Math.min(near, off);
      if (!trunk) assert.ok(off < 0.05 + 0.07 * drawnSize(SPECIES[id].size), `${id} at the ${tree}: ${off.toFixed(2)} from the leaves at ${t} s`);
    }
    assert.ok(near < 0.1, `${id} at the ${tree}: never nearer than ${near.toFixed(2)}`);
  }
});

test('rocks beside a tree send the animal to another one', () => {
  const slabs = [-1, 0, 1].flatMap(i => [-1, 0, 1].filter(j => i || j).map((j): [PropId, number, number] => ['sandstone_slab', 10.5 + i, 14.5 + j])), stones = Array.from({ length: 16 }, (_, i): [PropId, number, number] => ['boulder', 10.5 + 1.4 * Math.cos(i * Math.PI / 8), 14.5 + 1.4 * Math.sin(i * Math.PI / 8)]);
  const free = dine('giraffe', [['acacia', 10.5, 14.5], ['acacia', 16.5, 14.5]]); assert.ok(free.meals.some(m => m.x === 10.5) && free.meals.some(m => m.x === 16.5), 'both, when both can be had');
  for (const rocks of [slabs, stones]) { const { meals } = dine('giraffe', [['acacia', 10.5, 14.5], ['acacia', 16.5, 14.5], ...rocks]); assert.ok(meals.length > 3); assert.ok(meals.every(m => m.x === 16.5), rocks[0][0]); }
});

test('two at one tree take two places, and nobody stands in a trunk', () => {
  const { b, herd } = dine('giraffe', [['acacia', 13.5, 13.5]], { n: 3, ticks: 100 }); let both = 0, close = 0, inside = 0;
  b.run(12000, () => { calm(b); const at = herd.filter(a => leavesFor(b, a)); for (const a of at) if (Math.hypot(a.x - 13.5, a.y - 13.5) < TRUNK.acacia + 0.3) inside++; for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) { both++; if (Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y) < 0.55) close++; } });
  assert.ok(both > 50, `${both} ticks together`); assert.equal(inside, 0); assert.ok(close < both * 0.05, `${close} of ${both} on one spot`);
});

test('a small browser eats from bushes, an elephant from both, and with nothing in reach they carry on as before', () => {
  const plants: [PropId, number, number][] = [['acacia', 10.5, 10.5], ['berry_bush', 15.3, 15.3], ['acacia', 16.5, 10.5], ['berry_bush', 9.3, 16.3], ['fossil', 13.5, 13.5]];
  const goat = dine('markhor', plants, { n: 2 }); assert.ok(goat.meals.length > 4 && goat.meals.every(m => m.def === 'berry_bush'));
  const big = new Set(dine('elephant', plants, { n: 2, ticks: 12000 }).meals.map(m => m.def)); assert.ok(big.has('acacia') && big.has('berry_bush'), [...big].join());
  const none = dine('giraffe', [['poppy', 10.3, 10.3], ['boulder', 12.3, 12.3], ['flower_bed', 14.3, 14.3]]); assert.equal(none.meals.length, 0); assert.ok(none.eating > 300, 'it still eats');
});

test('a grazer goes about it as it always did', () => {
  const { b, herd, meals } = dine('zebra', [['acacia', 12.5, 12.5], ['berry_bush', 15.3, 15.3]], { n: 3 }); assert.equal(meals.length, 0); let on = 0; b.run(9000, () => { calm(b); for (const a of herd) if (a.act === 'eat' && a.plan === 'browse' && region(b, a.exhibit)!.plants.includes(tileAt(b, a.x, a.y))) on++; }); assert.ok(on > 0, 'on the tile with the plant');
});

test('a save in the middle of a meal goes on the same, and an older one with another target does not fall over', () => {
  const s = field({ seed: 12 }); yard(s, 8, 8, 14, 12, 'moat', 'savanna'); must(s, { type: 'prop', items: [{ def: 'acacia', x: 14.5, y: 13.5 }, { def: 'acacia', x: 18.5, y: 15.5 }] }); const a = spawnAnimal(s, 'giraffe', 'm', 11, 11, { ageYears: 10 });
  for (let i = 0; i < 6000 && !leavesFor(s, a); i++) { a.hunger = a.composure = 90; s.step(); } assert.ok(leavesFor(s, a), 'it got to a tree');
  const back = loadSim(writeState(s.state)), q = back.d.byId.animal(a.id)!; assert.deepEqual(leavesFor(back, q), leavesFor(s, a)); for (let i = 0; i < 400; i++) { s.step(); back.step(); assert.deepEqual([q.x, q.y, q.heading, q.act, q.tx], [a.x, a.y, a.heading, a.act, a.tx]); }
  const old = loadSim(writeState(s.state)), o = old.d.byId.animal(a.id)!; Object.assign(o, { x: 14.6, y: 13.8, px: 14.6, py: 13.8, act: 'eat', plan: 'browse', tx: 14.5, ty: 13.5, actUntil: old.state.tick + 80 }); assert.equal(leavesFor(old, o), null, 'under the tree, as it used to be'); for (let i = 0; i < 600; i++) old.step(); assert.ok(old.d.byId.animal(a.id));
});

test('the zookeeper has a tip for a leaf eater with nothing in reach, last of all', () => {
  const s = field({ seed: 4 }), ex = yard(s, 8, 8, 14, 14, 'moat', 'savanna'); const a = spawnAnimal(s, 'giraffe', 'f', 13, 13, { ageYears: 10 }), wish = browseWish(s, a)!;
  assert.equal(PROPS[wish].kind, 'tree'); assert.ok(biteAt('giraffe', 1, crownOf(PROPS[wish])!, 1) > 0, wish);
  // Greenery it cannot reach, so that not every line goes to what costs it happiness.
  spawnAnimal(s, 'giraffe', 'm', 15, 15, { ageYears: 10 }); must(s, { type: 'terrain', tiles: ex.tiles.slice(0, 50), terrain: 'redearth' }); must(s, { type: 'prop', items: Array.from({ length: 30 }, (_, i) => ({ def: 'thorn_scrub' as const, x: 9.3 + (i % 6) * 2, y: 14.3 + Math.floor(i / 6) * 1.5 })) }); must(s, { type: 'prop', items: [{ def: 'sandstone_slab', x: 20.5, y: 9.5 }] }); for (const q of s.state.animals) Object.assign(q, { composure: 95, health: 95, hunger: 90, happiness: 90 });
  const tips = zookeeperTips(s, { type: 'exhibit', id: ex.id }), mine = tips.filter(t => / like to eat from /.test(t.text)); assert.ok(tips.length <= 4, tips.map(t => t.text).join('\n'));
  assert.deepEqual(mine.map(t => [t.gain, tips.indexOf(t)]), [[0, tips.length - 1]], tips.map(t => t.text).join('\n')); assert.match(mine[0].text, /^Giraffes like to eat from treetops\. Plant an? [\w ]+ with room to stand beside it\.$/);
  must(s, { type: 'prop', items: [{ def: wish, x: 17.5, y: 12.5 }] }); assert.equal(browseWish(s, a), null); assert.ok(!zookeeperTips(s, { type: 'exhibit', id: ex.id }).some(t => / like to eat from /.test(t.text)));
  assert.equal(browseWish(s, spawnAnimal(s, 'zebra', 'f', 12, 12, { ageYears: 9 })), null);
});
