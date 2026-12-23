// The promise of the game, measured: an animal on show from every side is miserable, one nobody can find is no use to anyone, and
// the answer in between beats both. Then the rules that carry that from the rail to the gate.
import test from 'node:test'; import assert from 'node:assert/strict';
import { SPECIES } from '../src/content/index.ts';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../src/core/types.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { arrivalRate, demand, fairPrice, lookOf } from '../src/sim/economy.ts';
import { homeFor } from '../src/sim/staff-jobs.ts';
import { type Plan, type Year, years } from './bots-yard.ts';
import { box, fence, land, ok } from './core-util.ts';
import { field, herd, hire, must, pave, smallZoo, yard } from './fixture-people.ts';

const says = (y: Year) => `happiness ${y.happiness.toFixed(0)}, composure ${y.composure.toFixed(0)}, mood ${y.mood.toFixed(0)}, rating ${y.rating.toFixed(1)}, visitors ${y.visitors.toFixed(0)}, cash ${y.cash.toFixed(0)}`;
const run = (s: Sim, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { s.step(); each?.(); } };

test('with the same animals and money, a yard seen from one side beats a ringed paddock and a thicket in every way', () => {
  for (const [species, n, cover] of [['zebra', 4, 0.2], ['gray_wolf', 5, 0.25], ['giraffe', 3, 0.15]] as const) {
    const third = years({ species, n, sides: 1, cover, setback: 1 }), bare = years({ species, n, sides: 4, cover: 0 }), hidden = years({ species, n, sides: 1, cover: 0.65, setback: 1 }), all = `${species}\nthird answer: ${says(third)}\nringed: ${says(bare)}\nhidden: ${says(hidden)}`;
    assert.ok(third.happiness > bare.happiness + 8 && third.mood > bare.mood + 3 && third.rating > bare.rating + 4 && third.cash > bare.cash + 300, all);
    // A thicket is no hardship for the animal. It is everybody else who loses by it.
    assert.ok(third.happiness > hidden.happiness - 4 && third.mood > hidden.mood + 2 && third.rating > hidden.rating + 0.5 && third.cash > hidden.cash + 600, all);
    // The other two are worse, not hopeless: neither a year's losses nor misery ends the game.
    assert.ok(bare.happiness > 50 && bare.cash > third.cash - 3500 && hidden.cash > third.cash - 4000, all);
  }
});
test('a bold animal does not mind the ring, and a shy one needs a blind before anybody gets a look at it', () => {
  const bold = (sides: 1 | 4) => years({ species: 'capybara', n: 5, sides, cover: 0.15 }), one = bold(1), four = bold(4);
  assert.ok(four.happiness > one.happiness - 4 && four.mood > one.mood - 3, `${says(one)}\n${says(four)}`);
  const shy = (o: Partial<Plan>) => years({ species: 'okapi', n: 1, sides: 1, cover: 0.3, setback: 1, ...o }), rail = shy({}), blind = shy({ blind: true });
  assert.ok(blind.composure > rail.composure + 5 && blind.look > rail.look * 1.3 && blind.visitors > rail.visitors * 1.1, `rail: ${says(rail)}\nblind: ${says(blind)}`);
});
// A minute and a half, so only on request: CURVES=1 npm test -- rules
test('the whole table', { skip: !process.env.CURVES }, () => {
  for (const [species, n] of [['okapi', 1], ['gray_wolf', 5], ['zebra', 4], ['capybara', 5]] as [SpeciesId, number][]) {
    console.log(`${species} x${n}, flight distance ${SPECIES[species].flight}: happiness/composure/mood/rating/visitors a month/cash over the year, at cover 0, 0.15, 0.3, 0.45, 0.6`);
    for (const [sides, setback] of [[1, 1], [1, 0], [2, 0], [3, 0], [4, 0]] as const) console.log(`  ${sides} side${sides > 1 ? 's' : ''}${setback ? ', set back' : ''}: ${[0, 0.15, 0.3, 0.45, 0.6].map(cover => { const y = years({ species, n, sides, cover, setback }); return [y.happiness, y.composure, y.mood, y.rating, y.visitors, y.cash].map(v => v.toFixed(0)).join('/'); }).join('  ')}`);
  }
});

test('attendance follows what people can walk to and see', () => {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 14, 1, 14); const e = yard(s, x + 2, y - 14, 9, 7, 'split_rail', 'savanna'); herd(s, 'zebra', x + 5, y - 11, 4); run(s, 2 * TICKS_PER_DAY);
  const full = demand(s).show; e.look = 10; const hidden = demand(s).show; assert.ok(hidden < full * 0.75, `${hidden} against ${full}`); e.look = 80; assert.equal(demand(s).show, full);
  // A gap in the walk: the rail is still there, but nobody can get to it.
  must(s, { type: 'path', tiles: box(s, x, y - 4, 1, 2), path: null }); assert.ok(demand(s).show < full / 2); assert.ok(arrivalRate(s) < 1.5);
});
test('frightened animals make a poor show, and people say so', () => {
  const s = smallZoo({ staff: false }), e = s.state.exhibits.find(q => s.d.animalsIn(q.id).some(a => a.species === 'zebra'))!, calm = (v: number) => run(s, 1200, () => { for (const a of s.d.animalsIn(e.id)) a.composure = v; });
  calm(95); const good = lookOf(e); calm(36); assert.ok(lookOf(e) < good * 0.6, `${lookOf(e)} against ${good}`);
  assert.ok(Object.values(s.state.opinions!).some(o => /zebras looked frightened/.test(o.text)));
});
test('the player hears about a yard nobody can see into, and why', () => {
  const told = (composure: number) => { const s = smallZoo(), e = s.state.exhibits[0]; run(s, 2 * TICKS_PER_MONTH, () => { e.look = 6; for (const a of s.d.animalsIn(e.id)) a.composure = composure; }); return s.state.messages.filter(m => m.ref?.id === e.id && /saw next to nothing/.test(m.text)).map(m => m.text); };
  const calm = told(95), scared = told(20); assert.equal(calm.length, 1); assert.match(calm[0], /Thin the planting/); assert.equal(scared.length, 1); assert.match(scared[0], /too frightened to be seen\. \S/);
});
test('visitors get to the far end of the zoo, not only the first two yards', () => {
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
  const tip = (share: number) => { const s = smallZoo({ staff: false }); for (let m = 0; m < 3; m++) { s.state.admission = fairPrice(s) * share; run(s, TICKS_PER_MONTH); } return s.state.messages.some(m => /most would think \$\d/.test(m.text)); };
  assert.ok(tip(0.6)); assert.equal(tip(1), false);
});
