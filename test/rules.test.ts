// The promise of the game, measured: the right habitat makes an animal happy, whoever is watching and from however many sides. A few shy ones
// want some privacy as well. Then the rules that carry that from the fence to the gate.
import test from 'node:test'; import assert from 'node:assert/strict';
import { SPECIES } from '../src/content/index.ts';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../src/core/types.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { arrivalRate, demand, fairPrice, lookOf } from '../src/sim/economy.ts';
import { homeFor } from '../src/sim/staff-jobs.ts';
import { idealLeaf } from '../src/sim/suitability.ts';
import { type Plan, type Year, years } from './bots-yard.ts';
import { body, box, fence, land, ok } from './core-util.ts';
import { sightings } from '../src/sim/exposure.ts';
import { field, herd, hire, must, pave, smallZoo, yard } from './fixture-people.ts';

const says = (y: Year) => `happiness ${y.happiness.toFixed(0)}, composure ${y.composure.toFixed(0)}, mood ${y.mood.toFixed(0)}, rating ${y.rating.toFixed(1)}, visitors ${y.visitors.toFixed(0)}, cash ${y.cash.toFixed(0)}`;
const run = (s: Sim, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { s.step(); each?.(); } };

test('an ordinary animal in the right habitat is happy with paths on every side of it, and on a bare lawn it is not', () => {
  for (const [species, n] of [['lion', 2], ['zebra', 3], ['elephant', 3], ['giraffe', 2], ['hippo', 2], ['camel', 2]] as const) {
    const home = years({ species, n, sides: 4 }, 1), lawn = years({ species, n, sides: 4, lawn: true }, 1), all = `${species}\nhabitat: ${says(home)}\nlawn: ${says(lawn)}`;
    assert.ok(home.happiness >= 75, all); assert.ok(home.composure > 80, all);
    assert.ok(home.happiness > lawn.happiness + 12, all); assert.ok(home.mood > lawn.mood - 4 && home.rating > lawn.rating + 2, all);
  }
});
test('only shy animals pay for being watched from all sides, and hedges or a viewing hut put it right', () => {
  const okapi = (o: Partial<Plan>) => years({ species: 'okapi', n: 1, sides: 1, ...o }), ringed = okapi({ sides: 4 }), rail = okapi({ setback: 1 }), hut = okapi({ setback: 1, blind: true }), all = [ringed, rail, hut].map(says).join('\n');
  assert.ok(ringed.composure < 65 && rail.composure > ringed.composure + 12 && rail.happiness > ringed.happiness + 2, all); assert.ok(hut.composure > rail.composure + 3 && hut.look > rail.look, all);
  const wolf = (sides: 1 | 4) => years({ species: 'gray_wolf', n: 4, sides }), one = wolf(1), four = wolf(4); assert.ok(four.happiness > one.happiness - 4 && four.visitors > one.visitors * 0.85, `${says(one)}\n${says(four)}`);
});
// A minute and a half, so only on request: CURVES=1 npm test -- rules
test('the whole table', { skip: !process.env.CURVES }, () => {
  for (const [species, n] of [['okapi', 1], ['gray_wolf', 4], ['zebra', 4], ['lion', 2]] as [SpeciesId, number][]) {
    console.log(`${species} x${n}: happiness/calm/mood/rating/guests a month/cash over the year, on a lawn, then with greenery at 0, half, 1, 2 and 4 times what it likes`);
    for (const [sides, setback] of [[1, 1], [1, 0], [2, 0], [4, 0]] as const) console.log(`  ${sides} side${sides > 1 ? 's' : ''}${setback ? ', set back' : ''}: ${[null, 0, 0.5, 1, 2, 4].map(k => { const y = years({ species, n, sides, setback, lawn: k === null, cover: (k ?? 0) * idealLeaf(SPECIES[species]) }); return [y.happiness, y.composure, y.mood, y.rating, y.visitors, y.cash].map(v => v.toFixed(0)).join('/'); }).join('  ')}`);
  }
});

test('attendance follows what people can walk to and see', () => {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 14, 1, 14); const e = yard(s, x + 2, y - 14, 9, 7, 'split_rail', 'savanna'); herd(s, 'zebra', x + 5, y - 11, 4); run(s, 2 * TICKS_PER_DAY);
  const full = demand(s).show; e.look = 10; const hidden = demand(s).show; assert.ok(hidden < full * 0.95 && hidden > full * 0.7, `${hidden} against ${full}`); e.look = 80; assert.equal(demand(s).show, full);
  // A gap in the walk: the rail is still there, but nobody can get to it.
  must(s, { type: 'path', tiles: box(s, x, y - 4, 1, 2), path: null }); assert.ok(demand(s).show < full / 2); assert.ok(arrivalRate(s) < 1.5);
});
test('frightened animals make a poor show, and people say so', () => {
  const s = smallZoo({ staff: false }), e = s.state.exhibits.find(q => s.d.animalsIn(q.id).some(a => a.species === 'zebra'))!, calm = (v: number) => run(s, 1200, () => { for (const a of s.d.animalsIn(e.id)) a.composure = v; });
  calm(95); const good = lookOf(e); calm(36); assert.ok(lookOf(e) < good * 0.6, `${lookOf(e)} against ${good}`);
  assert.ok(Object.values(s.state.opinions!).some(o => /zebras looked scared/.test(o.text)));
});
test('the player hears about an exhibit nobody can see into, and is told what is really in the way', () => {
  const told = (composure: number, change: (s: Sim, e: Sim['state']['exhibits'][number]) => void = () => {}) => { const s = smallZoo(), e = s.state.exhibits[0]; change(s, e); run(s, 2 * TICKS_PER_MONTH, () => { e.look = 6; for (const a of s.d.animalsIn(e.id)) a.composure = composure; }); return s.state.messages.filter(m => m.ref?.id === e.id && /can hardly see the/.test(m.text)).map(m => m.text); };
  const calm = told(95), scared = told(20); assert.equal(calm.length, 1); assert.equal(scared.length, 1); assert.doesNotMatch(calm[0], /plants/, 'there are none');
  const hedge = told(95, (s, e) => { const w = s.state.world, rim = e.tiles.filter(t => [1, -1, w.w, -w.w].some(d => s.d.exhibitAt[t + d] !== e.id)); for (let k = 0; k < 2; k++) s.apply({ type: 'prop', items: rim.map(t => ({ def: 'spruce', x: t % w.w + 0.3 + 0.4 * k, y: Math.floor(t / w.w) + 0.5 })) }); }); assert.match(hedge.join(), /Clear some plants/);
});
test('a large animal can be made out from farther off than a small one', () => {
  const s = land(), w = s.state.world, x = 10, y = 20, best = (id: SpeciesId, d: number) => { const a = body(s, id, x + d, y); s.state.tick++; const c = sightings(s, x, y).find(o => o.animal === a)?.clarity ?? 0; s.state.animals.splice(s.state.animals.indexOf(a), 1); return c; };
  s.apply({ type: 'bulldoze', tiles: box(s, x - 1, y - 2, 20, 5), what: 'props' }); assert.ok(w.w > 30); assert.equal(best('meerkat', 8), 0); assert.ok(best('meerkat', 5) > 0.3); assert.ok(best('elephant', 8) > 0.2 && best('triceratops', 10) > 0.2); assert.equal(best('tyrannosaurus', 13), 0);
});
test('guests get to the far end of the zoo, not only the first two exhibits', () => {
  const s = field({ size: [48, 64] }), { x, y } = s.state.entrance; pave(s, x, y - 50, 2, 50);
  const kinds = ['zebra', 'kangaroo', 'ostrich', 'capybara', 'camel', 'peafowl', 'lion', 'giraffe'] as const, all = kinds.map((id, i) => { const ex = i % 2 ? x + 3 : x - 11, ey = y - 14 - Math.floor(i / 2) * 11, e = yard(s, ex, ey, 9, 7, 'moat'); herd(s, id, ex + 4, ey + 3, 3); return e; });
  for (let i = 0; i < 3; i++) hire(s, 'keeper'); s.state.rating = 60; run(s, 3 * TICKS_PER_MONTH);
  const seen = all.map(e => e.viewers + e.viewersLast), top = Math.max(...seen); assert.ok(seen.every(n => n > top * 0.08), seen.join());
});
test('keepers leave food where the residents need not face the crowd for it', () => {
  const s = land(), w = s.state.world, { x, y } = s.state.entrance; ok(s, { type: 'path', tiles: box(s, x, y - 10, 1, 10), path: 'gravel' }); ok(s, { type: 'path', tiles: box(s, x - 4, y - 10, 9, 1), path: 'gravel' }); fence(s, x - 4, y - 18, 9, 7);
  const e = s.state.exhibits[0], row = () => Math.floor(e.foodAt / w.w); assert.ok(row() <= y - 14, `row ${row()}, and the walk is on ${y - 10}`);
  // A new walk round the back moves it again, and undo puts it where it was.
  const was = e.foodAt; ok(s, { type: 'path', tiles: box(s, x - 4, y - 19, 9, 1), path: 'gravel' }); assert.ok(row() > y - 18); assert.ok(s.undo().ok); assert.equal(s.state.exhibits[0].foodAt, was);
});
test('a homeless animal is not lodged with strangers it would upset', () => {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 20, 1, 20); const e = yard(s, x + 2, y - 14, 10, 8, 'moat'); herd(s, 'gorilla', x + 6, y - 10, 3);
  const a = spawnAnimal(s, 'crocodile', 'm', x - 5, y - 8); a.escaped = true; assert.equal(homeFor(s, a), null);
  const z = spawnAnimal(s, 'okapi', 'f', x - 5, y - 9); z.escaped = true; assert.equal(homeFor(s, z), null); assert.ok(e.id);
  const own = yard(s, x - 12, y - 18, 10, 8, 'moat', 'jungle'); delete z.homeless; assert.equal(homeFor(s, z)?.id, own.id);
});
test('a cloudy tank is one piece of news until it has been clear again', () => {
  const s = land(); fence(s, 10, 10, 5, 5, 'tank_glass'); const e = s.state.exhibits[0], told = () => s.state.messages.filter(m => /The water in/.test(m.text)).length;
  for (const q of [50, 60, 50, 60, 50]) { e.waterQuality = q; run(s, TICKS_PER_DAY); } assert.equal(told(), 1);
  e.waterQuality = 90; run(s, TICKS_PER_DAY); e.waterQuality = 50; run(s, TICKS_PER_DAY); assert.equal(told(), 2);
});
test('the player hears when the gate price has fallen behind the zoo', () => {
  const tip = (share: number) => { const s = smallZoo({ staff: false }); for (let m = 0; m < 3; m++) { s.state.admission = fairPrice(s) * share; run(s, TICKS_PER_MONTH); } return s.state.messages.some(m => /Guests would happily pay \$\d/.test(m.text)); };
  assert.ok(tip(0.6)); assert.equal(tip(1), false);
});
