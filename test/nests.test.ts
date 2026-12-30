// Nests: who makes one and where, who stays by it, and that every litter arrives on its day whatever becomes of the nest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES } from '../src/content/index.ts';
import { nestingOf } from '../src/core/nests.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH, type Animal, type Command, type Sim, type SpeciesId } from '../src/core/types.ts';
import { holds } from '../src/sim/animal-escape.ts';
import { hEdge } from '../src/core/grid.ts';
import { hatches } from '../src/sim/animal-names.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { expandZoo } from '../src/sim/expand.ts';
import { LAID, layEggs, motherOf, nestFor, nestHolds, sitter } from '../src/sim/nests.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { ok } from './core-util.ts';
import { build, field, pave, yard } from './fixture-people.ts';

const span = (id: SpeciesId) => Math.round(SPECIES[id].gestation * TICKS_PER_MONTH), W = 56;
const at = (t: number) => ({ x: t % W + 0.5, y: Math.floor(t / W) + 0.5 }), gap = (a: { x: number; y: number }, t: number) => Math.hypot(a.x - at(t).x, a.y - at(t).y);
const eggs = (a: Animal) => a.nest?.tile ?? -1;
const well = (s: Sim) => { for (const e of s.state.exhibits) { e.food = 20; e.dirt = 0; } for (const a of s.state.animals) { a.happiness = 90; a.composure = 90; a.health = 95; a.sick = null; a.hunger = Math.max(a.hunger, 70); } };
/** A pair on sand with a pond for those that swim, and the mother expecting since this very tick. */
function pair(id: SpeciesId, o = {}) {
  const s = field({ freeBuild: true, ...o }), e = yard(s, 10, 10, 14, 14, id==='triceratops'?'rampart':'glass_wall', 'sand'), sp = SPECIES[id];
  if (sp.water === 'swim') ok(s, { type: 'terrain', terrain: 'fresh', tiles: Array.from({ length: 20 }, (_, i) => (11 + Math.floor(i / 5)) * W + 11 + i % 5) });
  const [dad, mum] = (['m', 'f'] as const).map((sex, i) => spawnAnimal(s, id, sex, 17 + i, 18, { ageYears: sp.maturity * 1.5 }));
  mum.pregnant = s.state.tick + span(id); mum.sireOfYoung = dad.id;
  return { s, e, dad, mum };
}
const run = (s: Sim, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { well(s); s.step(); each?.(); } };
/** On to the day after the eggs are laid. */
function laid(id: SpeciesId, o = {}) { const p = pair(id, o); run(p.s, Math.ceil(span(id) * LAID) + TICKS_PER_DAY); return p; }
/** Until the young are there. They come on the first of the mother's days after they are due, and not a tick sooner or later. */
function birth(s: Sim, mum: Animal): Animal[] {
  const due = mum.pregnant, [lo, hi] = SPECIES[mum.species].litter, before = new Set(s.state.animals.map(a => a.id)), fresh = () => s.state.animals.filter(a => !before.has(a.id));
  let day = due; while ((day + mum.id * 7) % TICKS_PER_DAY) day++;
  run(s, day - s.state.tick - 1); assert.equal(fresh().length, 0, 'none too soon');
  run(s, 1); const young = fresh(); assert.ok(young.length >= lo && young.length <= hi, `${young.length} young`);
  for (const a of young) { assert.equal(a.dam, mum.id); assert.equal(a.exhibit, mum.exhibit); assert.equal(a.escaped, mum.escaped); }
  assert.equal(mum.pregnant, 0); assert.equal(mum.nest, undefined); return young;
}

test('every egg layer on land has a way of nesting, or a reason to have none', () => {
  const none = new Set<SpeciesId>(['kiwi', 'platypus', 'echidna', 'emperor_penguin']);     // three that keep their eggs in a burrow or a pouch, and one on its father's feet
  for (const sp of Object.values(SPECIES)) assert.equal(!!nestingOf(sp.id), hatches(sp.id) && sp.water !== 'aquatic' && !none.has(sp.id), sp.id);
  assert.equal(nestingOf('lesser_rhea')!.keeper, 'father'); assert.equal(nestingOf('emu')!.keeper, 'father'); assert.equal(nestingOf('cassowary')!.keeper, 'father'); assert.equal(nestingOf('penguin')!.keeper, 'pair'); assert.equal(nestingOf('giant_tortoise')!.keeper, 'nobody');
});

for (const id of ['penguin', 'crocodile', 'triceratops', 'lesser_rhea'] as const) test(`a ${id} pair lays, comes back to the nest, and the young hatch there`, () => {
  const { s, mum } = pair(id); let near = 0, all = 0, soon = 0;
  while (s.state.tick < mum.pregnant - 1) run(s, 1, () => {
    if (!mum.nest) { soon = s.state.tick; assert.equal(all, 0, 'the nest stays'); return; }
    all++; assert.ok(nestHolds(s, mum)); const who = sitter(s, mum)!; if (gap(who, mum.nest.tile) < 1 + SPECIES[id].size * 0.4) near++;
  });
  assert.ok(soon >= span(id) * LAID - 1 && soon < span(id) * LAID + TICKS_PER_DAY, `laid after ${soon}`);
  assert.ok(near / all > 0.3, `by the nest for ${(near / all).toFixed(2)} of the time`);
  const { tile } = mum.nest!; for (const a of birth(s, mum)) assert.ok(gap(a, tile) < 0.75, 'hatched in the nest');
  if (id === 'penguin') assert.ok(!s.state.animals.some(a => nestFor(s, a)), 'and nobody goes on sitting');
});

test('one glass panel compromises a secure nesting enclosure for a grown Triceratops',()=>{
  const {s,e}=pair('triceratops');
  const check=()=>holds(s,e.id,'triceratops');
  assert.ok(check().ok);
  ok(s,{type:'barrier',edges:[hEdge(s.state.world,13,10)],barrier:'glass_wall'});
  assert.equal(check().ok,false);
  assert.match(check().reason,/push through the glass/i);
  assert.ok(s.undo().ok);
  assert.ok(check().ok);
});

test('making a nest draws nothing from the random stream', () => {
  const { s, mum } = pair('ostrich'); s.state.tick = span('ostrich') / 2; const { rng } = s.state;
  layEggs(s, mum); assert.ok(mum.nest); assert.equal(s.state.rng, rng); assert.ok(nestHolds(s, mum));
});

test('where the parents leave their eggs alone, the park goes on to the tick as it would without a nest', () => {
  const go = (nests: boolean) => { const { s, mum } = pair('giant_tortoise'); run(s, span('giant_tortoise') - 1, () => { if (!nests) mum.nest = undefined; }); if (!nests) mum.nest = undefined; return { s, mum }; };
  const a = go(true), b = go(false); assert.ok(a.mum.nest); assert.equal(a.s.state.rng, b.s.state.rng); a.mum.nest = undefined; assert.equal(saveSim(a.s), saveSim(b.s));
});

test('the nest is made on soft ground in cover, away from the path and the food', () => {
  const { s, e, mum } = pair('triceratops'); pave(s, 10, 24, 14, 1);
  ok(s, { type: 'prop', items: [{ def: 'acacia', x: 21.5, y: 12.5 }] }); s.state.tick = mum.pregnant - 600; layEggs(s, mum);
  const { x, y } = at(mum.nest!.tile); assert.ok(Math.hypot(x - 21.5, y - 12.5) < 1.5, `${x}, ${y}`); assert.notEqual(mum.nest!.tile, e.foodAt); assert.ok(gap(mum, mum.nest!.tile) > 1);
});

test('a nest the player put there comes first, and hole nesters need one', () => {
  const lays = (id: SpeciesId, def?: 'reed_rookery' | 'nest_platform') => { const { s, mum } = pair(id), b = def && build(s, def, 20, 20); s.state.tick = mum.pregnant - 100; layEggs(s, mum); return { s, mum, on: mum.nest ? s.d.buildingAt[mum.nest.tile] : -1, b: b?.id }; };
  let q = lays('flamingo', 'reed_rookery'); assert.equal(q.on, q.b); assert.ok(nestHolds(q.s, q.mum)); birth(q.s, q.mum);
  q = lays('macaw', 'nest_platform'); assert.equal(q.on, q.b); birth(q.s, q.mum);
  q = lays('macaw', 'nest_platform'); ok(q.s, { type: 'removeBuilding', id: q.b! }); assert.equal(nestHolds(q.s, q.mum), false, 'not on the lawn where the platform was'); q.s.undo(); assert.ok(nestHolds(q.s, q.mum)); q.s.redo(); run(q.s, 1); assert.equal(q.mum.nest, undefined); birth(q.s, q.mum);
  q = lays('macaw'); assert.equal(q.on, -1, 'no hole, no nest'); assert.equal(q.mum.nest, undefined); birth(q.s, q.mum);
  q = lays('sandhill_crane', 'nest_platform'); assert.equal(q.on, 0, 'a crane nests on the ground');
});

test('in a reed rookery the parent settles on the side where the eggs are, and a father is told whose they are', () => {
  for (const x of [16, 20]) {
    const { s, mum, dad } = pair('flamingo'); mum.x = mum.px = x + 1; build(s, 'reed_rookery', 18, 16); s.state.tick = mum.pregnant - 300; layEggs(s, mum); assert.equal(motherOf(s, dad), mum); let sat = 0;
    run(s, 280, () => { const who = sitter(s, mum)!; if (who.plan === 'nest' && who.act === 'sit') { sat++; assert.ok(gap(who, mum.nest!.tile) < 0.75, `${gap(who, mum.nest!.tile)}`); } }); assert.ok(sat > 20, `${sat}`);
  }
  const { s, mum, dad } = pair('mallard'); s.state.tick = mum.pregnant - 100; layEggs(s, mum); assert.equal(motherOf(s, dad), undefined, 'a drake has no part in it');
});

test('no nest is made behind the wall of a shelter while there is another place', () => {
  const { s, mum } = pair('crocodile'), den = build(s, 'rock_den', 17, 15); s.state.tick = mum.pregnant - 600; mum.x = mum.px = 20.5; mum.y = mum.py = 14.5; layEggs(s, mum);
  const { x, y } = at(mum.nest!.tile); for (const [dx, dy] of [[-1, 0], [0, 1], [-1, 1]]) assert.notEqual(s.d.buildingAt[Math.floor(y + dy) * W + Math.floor(x + dx)], den.id, `${x}, ${y}`);
});

test('two mothers do not share a nest', () => {
  const { s, mum, dad } = pair('ostrich'), aunt = spawnAnimal(s, 'ostrich', 'f', 18, 18, { ageYears: 5 }); aunt.pregnant = mum.pregnant; aunt.sireOfYoung = dad.id; s.state.tick = 600;
  layEggs(s, mum); layEggs(s, aunt); assert.ok(Math.hypot(at(mum.nest!.tile).x - at(aunt.nest!.tile).x, at(mum.nest!.tile).y - at(aunt.nest!.tile).y) > 1.9);
});

test('a pair takes turns, an emu father sits alone, and a mother left by herself does it all', () => {
  const { s, dad, mum } = laid('ostrich'), from = mum.nest!.laid;
  s.state.tick = from + 10; assert.equal(sitter(s, mum), mum); assert.equal(nestFor(s, dad), undefined); assert.equal(nestFor(s, mum), mum.nest);
  s.state.tick = from + 510; assert.equal(sitter(s, mum), dad); assert.equal(nestFor(s, dad), mum.nest); assert.equal(nestFor(s, mum), undefined);
  ok(s, { type: 'transferAnimal', id: dad.id }); assert.equal(sitter(s, mum), mum);
  const e = laid('emu'); assert.equal(sitter(e.s, e.mum), e.dad); assert.equal(nestFor(e.s, e.mum), undefined); assert.equal(nestFor(e.s, e.dad), e.mum.nest);
});

test('a nest that is flooded or built over is gone, and undo in the same moment brings it back', () => {
  const { s, mum } = laid('crocodile'), { tile } = mum.nest!, x = tile % W, y = Math.floor(tile / W);
  const ways: Command[] = [{ type: 'terrain', terrain: 'fresh', tiles: [tile] }, { type: 'prop', items: [{ def: 'boulder', x: x + 0.5, y: y + 0.5 }] }, { type: 'building', def: 'toy_ball', x, y, rot: 0 }];
  for (const w of ways) { ok(s, w); assert.equal(nestHolds(s, mum), false, w.type); s.undo(); assert.equal(nestHolds(s, mum), true, w.type); s.redo(); assert.equal(nestHolds(s, mum), false, w.type); s.undo(); }
  ok(s, ways[0]); run(s, 1); assert.equal(eggs(mum), -1); run(s, TICKS_PER_DAY); assert.ok(eggs(mum) >= 0 && eggs(mum) !== tile, 'in time there is another');
  // On the last day there is no time for that.
  run(s, mum.pregnant - s.state.tick - 1); const last = eggs(mum); ok(s, { type: 'terrain', terrain: 'fresh', tiles: [last] });
  assert.equal(nestHolds(s, mum), false); for (const a of birth(s, mum)) assert.ok(Math.hypot(a.x - mum.x, a.y - mum.y) < 3, 'beside the mother');
});

test('moved, loose or gone: the nest goes, and a mother still has her young on the day', () => {
  let { s, mum } = laid('penguin'); yard(s, 30, 10, 12, 12, 'glass_wall', 'sand'); const first = mum.nest!.tile;
  ok(s, { type: 'moveAnimal', id: mum.id, x: 35, y: 15 }); assert.equal(nestHolds(s, mum), false); run(s, 1); assert.equal(eggs(mum), -1);
  run(s, TICKS_PER_DAY); assert.ok(eggs(mum) >= 0 && eggs(mum) !== first && s.d.exhibitAt[eggs(mum)] === mum.exhibit, 'another in the new home'); birth(s, mum);
  ({ s, mum } = laid('penguin')); mum.x = mum.px = 40; mum.y = mum.py = 40; run(s, 1); assert.ok(mum.escaped); assert.equal(mum.nest, undefined); run(s, 60); assert.equal(mum.nest, undefined, 'none on the lawn'); birth(s, mum);
  ({ s, mum } = laid('penguin')); ok(s, { type: 'transferAnimal', id: mum.id }); run(s, 40); assert.ok(!s.state.animals.some(a => a.nest || nestFor(s, a)));
});

test('a nest is saved, a damaged one is left out, and an older save gets one', () => {
  const { s, mum } = laid('triceratops'), text = saveSim(s), t = loadSim(text), again = t.d.byId.animal(mum.id)!;
  assert.deepEqual(again.nest, mum.nest); assert.equal(saveSim(t), text); run(s, 200); run(t, 200); assert.equal(saveSim(t), saveSim(s));
  for (const bad of [null, 7, {}, { tile: -1, laid: 0 }, { tile: 1.5, laid: 0 }, { tile: 9 }, { tile: 9, laid: 'x' }, []]) {
    (mum as { nest: unknown }).nest = bad; const u = loadSim(saveSim(s)), a = u.d.byId.animal(mum.id)!; assert.equal(a.nest, undefined, JSON.stringify(bad)); assert.equal(a.pregnant, mum.pregnant);
  }
  mum.nest = { tile: 999999, laid: 0 }; run(loadSim(saveSim(s)), 1);        // off the map
  // A sound nest on an animal that makes none.
  for (const id of ['zebra', 'kiwi', 'emperor_penguin'] as const) {
    const p = pair(id); p.mum.nest = { tile: 15 * W + 15, laid: 0 }; const u = loadSim(saveSim(p.s)), a = u.d.byId.animal(p.mum.id)!; assert.ok(a.nest, id); assert.equal(nestHolds(u, a), false, id); run(u, 1); assert.equal(a.nest, undefined, id); assert.equal(a.pregnant, p.mum.pregnant);
  }
  mum.nest = undefined; const old = loadSim(saveSim(s)), m = old.d.byId.animal(mum.id)!; run(old, TICKS_PER_DAY); assert.ok(m.nest); birth(old, m);
  mum.nest = undefined; s.state.tick = mum.pregnant - 5; const late = loadSim(saveSim(s)), l = late.d.byId.animal(mum.id)!; birth(late, l);
});

test('the nest stays under the eggs when the park grows', () => {
  const { s, mum } = laid('crocodile'), was = at(mum.nest!.tile), dx = mum.x - was.x, dy = mum.y - was.y, g = expandZoo(s, 72);
  const w = g.state.world.w, a = g.d.byId.animal(mum.id)!, t = a.nest!.tile; assert.ok(nestHolds(g, a)); assert.ok(Math.abs(a.x - (t % w + 0.5) - dx) < 1e-9 && Math.abs(a.y - (Math.floor(t / w) + 0.5) - dy) < 1e-9);
});
