import test from 'node:test';
import assert from 'node:assert/strict';
import { Bench } from './fixture-animals.ts';
import type { Animal, SpeciesId } from '../src/core/types.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { SPECIES } from '../src/content/index.ts';
import { ageYears, animalMonth, holds, isAdult, pairInbreeding, removeAnimal, spawnAnimal, transferValue, waysOut } from '../src/sim/animals.ts';

const YEAR = TICKS_PER_MONTH * 12;
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/* ------------------------------------------------------------------ pedigrees */
test('inbreeding coefficients for known pedigrees', () => {
  const b = new Bench();
  b.yard(5, 5, 12, 12, 'moat', 'savanna');
  const make = (sex: 'm' | 'f', sire?: Animal, dam?: Animal) => spawnAnimal(b, 'zebra', sex, 10, 10, { sire: sire?.id, dam: dam?.id });
  const A = make('m'), B = make('f'), C = make('f'), son = make('m', A, B), daughter = make('f', A, B), half = make('f', A, C);
  assert.equal(pairInbreeding(b, A, B), 0);
  assert.ok(near(pairInbreeding(b, son, daughter), 0.25), 'full siblings');
  assert.ok(near(pairInbreeding(b, A, daughter), 0.25), 'parent and child');
  assert.ok(near(pairInbreeding(b, son, half), 0.125), 'half siblings');
  const mateA = make('f'), mateB = make('m'), c1 = make('m', son, mateA), c2 = make('f', mateB, daughter);
  assert.ok(near(pairInbreeding(b, c1, c2), 0.0625), 'first cousins');
  const inbred = make('f', son, daughter);
  assert.ok(near(inbred.inbreeding, 0.25));
  assert.ok(near(pairInbreeding(b, son, inbred), 0.375), 'back to the father');
  assert.ok(near(pairInbreeding(b, daughter, son), pairInbreeding(b, son, daughter)));
});
test('the pedigree survives grandparents leaving, and forgets lines that died out', () => {
  const b = new Bench();
  b.yard(5, 5, 12, 12, 'moat', 'savanna');
  const make = (sex: 'm' | 'f', sire?: Animal, dam?: Animal) => spawnAnimal(b, 'zebra', sex, 10, 10, { sire: sire?.id, dam: dam?.id });
  const A = make('m'), B = make('f'), s = make('m', A, B), d = make('f', A, B), c1 = make('m', s, make('f')), c2 = make('f', make('m'), d), stray = make('m', A, B);
  for (const a of [A, B, s, d, stray]) removeAnimal(b, a.id);
  animalMonth(b);
  assert.ok(near(pairInbreeding(b, c1, c2), 0.0625));
  assert.ok(!b.state.pedigree![stray.id]);
});

/* ------------------------------------------------------------------ births and deaths */
/** A herd that wants for nothing. */
function herd(species: SpeciesId, males: number, females: number, side = 14, seed = 7) {
  const b = new Bench(40, 40, seed), ex = b.yard(5, 5, side, side, 'moat', 'savanna');
  for (let i = 0; i < males + females; i++) spawnAnimal(b, species, i < males ? 'm' : 'f', 8 + (i % 5), 8 + Math.floor(i / 5), { ageYears: SPECIES[species].maturity * 1.5 });
  return { b, ex };
}
const content = (b: Bench) => { for (const a of b.state.animals) { a.happiness = 90; a.hunger = 90; a.health = Math.max(a.health, 60); a.sick = null; } };
test('a content herd breeds, the young inherit, grow up and carry their parents', () => {
  const { b } = herd('zebra', 1, 5);
  b.run(YEAR * 2, () => { if (b.state.tick % 20 === 0) content(b); });
  const young = b.state.animals.filter(a => a.dam);
  assert.ok(young.length >= 2, `${young.length} born`);
  assert.equal(b.state.counters.births, b.events.filter(e => e.k === 'birth').length);
  const names = b.state.animals.map(a => a.name);
  assert.equal(new Set(names).size, names.length, 'names are not shared');
  for (const a of young) assert.ok(a.sire && b.state.pedigree![a.id] && a.exhibit > 0);
  const kid = young[0];
  kid.born = b.state.tick; assert.ok(!isAdult(b, kid) && ageYears(b, kid) === 0);
  b.state.tick += SPECIES.zebra.maturity * YEAR; assert.ok(isAdult(b, kid));
  assert.ok(b.log.some(l => /A baby zebra was born|baby zebras/.test(l)), b.log.join('\n'));
});
test('unhappy animals do not breed, and a yard at twice its group size stops', () => {
  const { b } = herd('zebra', 1, 5);
  for (let m = 0; m < 60; m++) { for (const a of b.state.animals) a.happiness = 50; animalMonth(b); }
  assert.ok(b.state.animals.every(a => !a.pregnant));
  const full = herd('zebra', 3, 22);
  for (let m = 0; m < 40; m++) { content(full.b); animalMonth(full.b); }
  assert.ok(full.b.state.animals.every(a => !a.pregnant));
});
test('old age comes for everyone, with a kind word', () => {
  const { b } = herd('zebra', 2, 2);
  for (const a of b.state.animals) a.born = b.state.tick - 24 * YEAR;
  for (let m = 0; m < 36 && b.state.animals.length; m++) { b.state.tick += 600; animalMonth(b); }
  assert.equal(b.state.animals.length, 0);
  assert.equal(b.state.counters.deaths, 4);
  assert.ok(b.log.every(l => /died of old age at \d+/.test(l)), b.log.join('\n'));
  assert.ok(b.events.filter(e => e.k === 'death').every(e => (e.e as { cause: string }).cause === 'old age'));
});
test('starvation takes months, is announced first, and is traceable', () => {
  const { b, ex } = herd('zebra', 1, 2);
  ex.food = 0;
  let first = 0;
  b.on('death', () => { first ||= b.state.tick; });
  b.run(YEAR, () => { ex.food = 0; });
  assert.ok(first > TICKS_PER_MONTH * 1.5, `first death at ${first}`);
  const warned = b.log.findIndex(l => /is very hungry/.test(l)), died = b.log.findIndex(l => /because nobody fed/.test(l));
  assert.ok(warned >= 0 && died > warned, b.log.join('\n'));
});
test('predators kill prey housed with them, off stage', () => {
  const { b } = herd('lion', 1, 2);
  for (let i = 0; i < 4; i++) spawnAnimal(b, 'zebra', 'f', 12 + i, 12);
  b.run(TICKS_PER_MONTH * 8, () => { if (b.state.tick % 20 === 0) content(b); });
  assert.ok(b.state.animals.filter(a => a.species === 'zebra').length < 4);
  assert.ok(b.log.some(l => /is gone, and .* looks very full/.test(l)));
  assert.ok(!b.log.some(l => /blood|kill|eaten|torn/i.test(l)));
});
test('illness is named, reported once, and rarer with preventive medicine', () => {
  const falls = (done: string[], seed: number) => {
    const { b, ex } = herd('zebra', 2, 6, 14, seed);
    b.state.research.done.push(...done);
    let n = 0;
    b.run(YEAR * 2, () => { ex.dirt = 90; for (const a of b.state.animals) { if (a.sick) { n++; assert.match(a.sick, /^[a-z ]+$/); a.sick = null; } a.happiness = 45; a.health = 90; a.pregnant = 0; } });
    return n;
  };
  // A dozen falls are few enough for luck to matter, so four herds are added up.
  const all = (done: string[]) => [11, 12, 13, 14].reduce((n, seed) => n + falls(done, seed), 0), plain = all([]), better = all(['preventive_medicine']);
  assert.ok(plain > 24 && better < plain * 0.8, `${plain} against ${better}`);
});
test('without a vet an illness drags on for weeks, and a well-kept animal usually pulls through', () => {
  let through = 0, soonest = Infinity;
  for (let k = 0; k < 20; k++) {
    const { b } = herd('zebra', 1, 2, 14, 50 + k), a = b.state.animals[0];
    a.sick = 'colic'; a.health = 100;
    let t = 0; while (a.sick && b.state.animals.includes(a) && t++ < TICKS_PER_MONTH * 6) { b.step(); a.happiness = 80; }
    if (b.state.animals.includes(a)) { through++; soonest = Math.min(soonest, t); }
  }
  assert.ok(soonest > TICKS_PER_MONTH, `first over it after ${soonest} ticks`);
  assert.ok(through >= 11 && through < 20, `${through} of 20 pulled through`);
});
test('nobody hears about the same animal and topic twice in two months', () => {
  const { b, ex } = herd('zebra', 1, 4);
  b.group(4, 10); ex.dirt = 100;
  b.run(YEAR * 1.5, () => { ex.food = 0; ex.dirt = 100; for (const a of b.state.animals) a.health = Math.max(a.health, 50); });
  const seen = new Map<string, number>();
  for (const l of b.log) {
    const m = /^(\d+) \w+: (.*)$/.exec(l)!, key = m[2].replace(/ has .*/, ''), last = seen.get(key);
    if (last !== undefined && /very hungry|unhappy/.test(l)) assert.ok(+m[1] - last >= TICKS_PER_MONTH * 2, l);
    seen.set(key, +m[1]);
  }
  assert.ok(b.log.length < 60, `${b.log.length} messages`);
});

/* ------------------------------------------------------------------ worth */
test('transfer value follows health, inbreeding, birthplace and the studbooks', () => {
  const { b } = herd('okapi', 1, 1), [m, f] = b.state.animals, kid = spawnAnimal(b, 'okapi', 'f', 10, 10, { ageYears: 2, sire: m.id, dam: f.id });
  const v = () => transferValue(b, kid), base = v();
  assert.ok(base.fee > 0 && base.points > 20 && transferValue(b, f).points < base.points * 0.3);
  kid.health = 50; assert.ok(v().fee < base.fee); kid.health = 100;
  kid.inbreeding = 0.25; assert.ok(v().points < base.points * 0.6); kid.inbreeding = 0;
  b.state.research.done.push('studbooks'); assert.ok(v().points > base.points * 1.4);
  for (const id of Object.keys(SPECIES) as SpeciesId[]) assert.ok(transferValue(b, { ...kid, species: id, sire: 0, dam: 0 }).fee < SPECIES[id].cost * 0.8, `${id} cannot be bought and sold at a profit`);
});

/* ------------------------------------------------------------------ getting out */
test('which fences hold which animals', () => {
  const b = new Bench(), ex = b.yard(5, 5, 10, 10, 'split_rail');
  assert.equal(holds(b, ex.id, 'penguin').ok, true);
  assert.match(holds(b, ex.id, 'lion').reason, /jump over the post and rope fence/);
  assert.match(holds(b, ex.id, 'elephant').reason, /^An elephant can push through/);
  assert.match(holds(b, ex.id, 'orangutan').reason, /climb/);
  b.state.world.barrierCond.fill(40);
  assert.equal(holds(b, ex.id, 'zebra').ok, false);
  const strong = new Bench(), pit = strong.yard(5, 5, 10, 10, 'moat');
  for (const id of ['zebra', 'lion', 'gorilla', 'polar_bear'] as SpeciesId[]) assert.equal(waysOut(strong, pit.id, SPECIES[id]).length, 0, id);
});
test('a miserable elephant goes through a wooden rail, breaks it, and everyone is told once', () => {
  const b = new Bench();
  b.yard(5, 5, 10, 10, 'split_rail');
  const a = spawnAnimal(b, 'elephant', 'f', 10, 10);
  b.run(TICKS_PER_MONTH * 6, () => { if (!a.escaped) a.happiness = 5; a.health = 90; a.hunger = 80; });
  assert.ok(a.escaped && a.exhibit === 0 && b.state.counters.escapes === 1);
  assert.ok([...b.state.world.barrierCond.keys()].some(e => b.state.world.barrier[e] && !b.state.world.barrierCond[e]), 'a section is down');
  assert.equal(b.log.filter(l => /The elephant has escaped! .* broke through the post and rope fence on the (north|south|east|west) side/.test(l)).length, 1, b.log.join('\n'));
  assert.equal(b.events.filter(e => e.k === 'escape').length, 1);
});
test('staff can put a caught animal back by setting its position', () => {
  const b = new Bench(), ex = b.yard(5, 5, 10, 10, 'moat'), a = spawnAnimal(b, 'zebra', 'f', 25, 25);
  assert.equal(a.exhibit, 0);
  b.run(200); assert.ok(a.escaped);
  a.sedated = b.state.tick + 50; b.run(10); const at = [a.x, a.y]; b.run(10); assert.deepEqual([a.x, a.y], at);
  a.x = a.px = 10.5; a.y = a.py = 10.5; a.exhibit = ex.id; a.escaped = false; a.sedated = 0;
  b.run(400);
  assert.ok(a.exhibit === ex.id && !a.escaped && a.x > 5 && a.x < 15 && a.y > 5 && a.y < 15);
});
