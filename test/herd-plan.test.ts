// Looking after many animals at once: the same rules as one at a time, and the numbers promised beforehand are the ones that come true.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TICKS_PER_YEAR } from '../src/sim/animal-memory.ts';
import { findAnimals, leftBehind, moveGroup, placesFor, quoteGroup, sendGroup, setBreeding, type Query } from '../src/sim/herd-plan.ts';
import { saveSim } from '../src/sim/sim.ts';
import { field, herd, yard } from './fixture-people.ts';

const ask = (o: Partial<Query> = {}): Query => ({ need: 'all', sort: 'name', species: '', exhibit: 0, text: '', ...o });
const old = <T extends { born: number }>(l: T[]) => { for (const a of l) a.born = -6 * TICKS_PER_YEAR; return l; };

test('animals are found by need, kind, home and words, in the order asked for', () => {
  const s = field(), a = yard(s, 6, 6, 9, 9), b = yard(s, 20, 6, 9, 9), z = old(herd(s, 'zebra', 9, 9, 3)), g = old(herd(s, 'giraffe', 23, 9, 2));
  z[0].sick = 'Flu'; z[1].happiness = 12; g[0].breedWith = 0; g[1].born = s.state.tick;
  const ids = (o: Partial<Query>) => findAnimals(s, ask(o)).map(q => q.id);
  assert.deepEqual(ids({ need: 'sick' }), [z[0].id]);
  assert.deepEqual(ids({ need: 'paused' }), [g[0].id]);
  assert.deepEqual(ids({ need: 'young' }), [g[1].id]);
  assert.deepEqual(new Set(ids({ exhibit: a.id })), new Set(z.map(q => q.id)));
  assert.deepEqual(new Set(ids({ text: b.name })), new Set(ids({ species: 'giraffe' })));
  assert.equal(ids({ sort: 'happiness' })[0], z[1].id);
  assert.equal(ids({ sort: 'youngest' })[0], g[1].id);
});

test('places are ranked by safety, then room and company, and looking changes nothing', () => {
  const s = field(); yard(s, 4, 4, 9, 9);
  const big = yard(s, 16, 4, 12, 12), tiny = yard(s, 31, 4, 2, 2), den = yard(s, 36, 4, 10, 10), tank = yard(s, 4, 20, 8, 8, 'tank_glass');
  const z = old(herd(s, 'zebra', 7, 7, 4)); old(herd(s, 'lion', 40, 8, 2));
  const before = saveSim(s), l = placesFor(s, z), at = (id: number) => l.find(p => p.exhibit.id === id);
  assert.ok(saveSim(s) === before);
  assert.equal(l[0].exhibit.id, big.id); assert.deepEqual([l[0].danger, l[0].warnings], [[], []]);
  assert.match(at(tiny.id)!.warnings.join(), /Too small/);
  assert.match(at(den.id)!.danger.join(), /hunt/); assert.equal(l.at(-1)!.exhibit.id, den.id);
  assert.equal(at(tank.id), undefined); assert.equal(at(z[0].exhibit), undefined, 'they live there already');
  z[0].escaped = true; assert.deepEqual(placesFor(s, z), []);
});

test('a group moves together and spreads out', () => {
  const s = field(), from = yard(s, 4, 4, 9, 9), to = yard(s, 16, 4, 12, 12), z = old(herd(s, 'zebra', 7, 7, 5));
  assert.deepEqual(moveGroup(s, z.map(a => a.id), to.id), { done: 5, refused: [] });
  assert.ok(z.every(a => a.exhibit === to.id)); assert.equal(s.d.animalsIn(from.id).length, 0);
  assert.equal(new Set(z.map(a => `${Math.floor(a.x)},${Math.floor(a.y)}`)).size, 5);
  assert.deepEqual(moveGroup(s, z.map(a => a.id), to.id).done, 0, 'nothing to do twice');
  z[0].escaped = true; const r = moveGroup(s, z.map(a => a.id), from.id); assert.equal(r.done, 4); assert.match(r.refused.join(), /loose/);
});

test('breeding pauses for all, and resuming never splits a chosen pair', () => {
  const s = field(); yard(s, 4, 4, 12, 12); const [m, f, x, y] = old(herd(s, 'zebra', 7, 7, 4));
  m.breedWith = f.id; f.breedWith = m.id;
  setBreeding(s, [m.id, f.id, x.id], 'auto'); assert.equal(m.breedWith, f.id);
  setBreeding(s, [m.id, x.id], 'pause'); assert.deepEqual([m.breedWith, f.breedWith, x.breedWith, y.breedWith], [0, 0, 0, undefined]);
  assert.equal(setBreeding(s, [x.id, y.id], 'auto').done, 1); assert.equal(x.breedWith, undefined);
});

test('the fee for a group is the fee that is paid, and the sick stay', () => {
  const s = field(); yard(s, 4, 4, 14, 14); const z = old(herd(s, 'zebra', 7, 7, 8)); z[3].sick = 'Flu'; for (const a of z) a.dam = 9999;
  const ids = z.map(a => a.id), q = quoteGroup(s, ids), money = s.state.money, points = s.state.conservation;
  assert.equal(q.going.length, 7); assert.match(q.staying[0].why, /sick/); assert.deepEqual(q.last, [], 'the sick one is still here');
  assert.equal(sendGroup(s, q.going.map(a => a.id)).done, 7);
  assert.ok(Math.abs(s.state.money - money - q.fee) < 0.01, `${s.state.money - money}, not ${q.fee}`);
  assert.ok(Math.abs(s.state.conservation - points - q.points) < 0.06);
  assert.deepEqual(s.state.animals.map(a => a.id), [z[3].id]);
  z[3].sick = null; assert.deepEqual(quoteGroup(s, [z[3].id]).last, ['zebra']);
});

test('a baby or a mate left behind is mentioned', () => {
  const s = field(); yard(s, 4, 4, 12, 12); const [m, f, calf] = herd(s, 'zebra', 7, 7, 3); old([m, f]); calf.born = s.state.tick; calf.dam = f.id; m.breedWith = f.id; f.breedWith = m.id;
  assert.match(leftBehind(s, [m]).join(), /are a pair/); assert.match(leftBehind(s, [f]).join(), /leave a baby/); assert.match(leftBehind(s, [calf]).join(), /the mother/);
  assert.deepEqual(leftBehind(s, [m, f, calf]), []);
});

test('a crowd, a loner, a plan for others and the wrong water are judged as the game judges them', () => {
  const s = field(), from = yard(s, 4, 4, 12, 12), to = yard(s, 20, 4, 20, 20), tank = yard(s, 4, 30, 14, 14, 'tank_glass'), pool = yard(s, 22, 30, 14, 14, 'tank_glass');
  const look = (l: Parameters<typeof placesFor>[1], id: number) => placesFor(s, l).find(p => p.exhibit.id === id)!;
  const tigers = old(herd(s, 'tiger', 7, 7, 4)); assert.match(look(tigers, to.id).warnings.join(), /Too many tigers: 4 adults/); assert.deepEqual(look(tigers.slice(0, 1), to.id).warnings, []);
  const z = old(herd(s, 'zebra', 7, 9, 4)); assert.match(look(z.slice(0, 1), to.id).warnings.join(), /lonely/);
  const alone = look(z, to.id).need; to.intended = 'elephant'; assert.equal(look(z, to.id).need, alone); assert.deepEqual(look(z, to.id).warnings, []);
  const sharks = old(herd(s, 'reef_shark', 10, 36, 2)), { salinity } = pool, fit = () => look(sharks, pool.id).score;
  pool.salinity = 'fresh'; const fresh = fit(); assert.equal(pool.salinity, 'fresh'); pool.salinity = 'salt'; assert.equal(fresh, fit()); pool.salinity = salinity;
  assert.ok(from && tank);
});

test('moving an animal to its mate splits nobody', () => {
  const s = field(); yard(s, 4, 4, 9, 9); const b = yard(s, 16, 4, 9, 9), [m] = old(herd(s, 'zebra', 7, 7, 1)), [f] = old(herd(s, 'zebra', 19, 7, 1));
  m.breedWith = f.id; f.breedWith = m.id;
  assert.equal(leftBehind(s, [m]).length, 1); assert.deepEqual(leftBehind(s, [m], b.id), []);
});
