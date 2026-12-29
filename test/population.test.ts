// Herd sizes: breeding that stops in time, extras who leave only when asked to, and a zoo without any that never notices.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES } from '../src/content/index.ts';
import { TICKS_PER_MONTH, type Animal, type Exhibit, type Sim, type SpeciesId, type StandingPlan } from '../src/core/types.ts';
import { TICKS_PER_YEAR } from '../src/sim/animal-memory.ts';
import { animalMonth, spawnAnimal, transferValue } from '../src/sim/animals.ts';
import { takeArea, type Taken } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { extras, gapsOf, herdFull, herds, relatedness, suggestSizes } from '../src/sim/population.ts';
import { makePlan } from '../src/sim/remix.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { vEdge } from '../src/core/grid.ts';
import { fence, ok, rect } from './core-util.ts';
import { field, herd, hire, yard } from './fixture-people.ts';
import { park } from './robust-stroll.ts';

const size = (s: Sim, e: Exhibit, species: SpeciesId, keep: number, extra: StandingPlan['extra'] = 'ask') => ok(s, { type: 'standingPlan', herds: [{ exhibit: e.id, species, plan: { keep, extra } }] });
const living = (s: Sim, e: Exhibit, id: SpeciesId) => s.d.animalsIn(e.id).filter(a => a.species === id);
/** A pair from elsewhere and their grown young, all of them well. */
function family(young = 6, o = {}) {
  const s = field({ freeBuild: true, ...o }), e = yard(s, 6, 6, 18, 18, 'glass_wall', 'savanna'), [dad, mum] = herd(s, 'zebra', 9, 9, 2), sp = SPECIES.zebra;
  const kids = Array.from({ length: young }, (_, i) => spawnAnimal(s, 'zebra', i % 2 ? 'm' : 'f', 10 + i, 14, { ageYears: sp.maturity + 0.5, sire: dad.id, dam: mum.id }));
  for (const a of [dad, mum]) a.born = -Math.round((sp.maturity + 6) * TICKS_PER_YEAR);
  for (const a of s.state.animals) { a.happiness = 93; a.health = 95; a.inbreeding = 0; }
  return { s, e, dad, mum, kids };
}

test('a size stops breeding in time, with every litter counted at its largest', () => {
  const s = field({ freeBuild: true }), e = yard(s, 6, 6, 22, 22, 'glass_wall', 'savanna'), l = herd(s, 'warthog', 12, 12, 4), most = SPECIES.warthog.litter[1];
  for (const a of l) { a.born = -Math.round((SPECIES.warthog.maturity + 1) * TICKS_PER_YEAR); a.happiness = 93; }
  assert.equal(herdFull(s, e.id, 'warthog'), false, 'no size, no end');
  size(s, e, 'warthog', 4 + most); assert.equal(herdFull(s, e.id, 'warthog'), false);
  for (let i = 0; i < 200; i++) animalMonth(s);
  assert.equal(l.filter(a => a.pregnant).length, 1, 'one family fits and a second would not');
  l.find(a => a.pregnant)!.pregnant = 0; size(s, e, 'warthog', 3 + most); const { rng } = s.state;
  for (let i = 0; i < 60; i++) animalMonth(s);
  assert.ok(l.every(a => !a.pregnant)); assert.equal(s.state.rng, rng, 'nobody even throws the dice');
  // One that got out is still one of the herd.
  size(s, e, 'warthog', 4 + most); const out = l[3]; out.home = e.id; out.exhibit = 0; out.escaped = true; assert.equal(herdFull(s, e.id, 'warthog'), false);
  size(s, e, 'warthog', 3 + most); assert.equal(herdFull(s, e.id, 'warthog'), true);
});

test('a size too small for any litter does not end the herd: late in life there is one more family', () => {
  const s = field({ freeBuild: true }), e = yard(s, 6, 6, 22, 22, 'glass_wall', 'savanna'), l = herd(s, 'warthog', 12, 12, 2), life = SPECIES.warthog.lifespan * TICKS_PER_YEAR;
  size(s, e, 'warthog', 3); assert.ok(gapsOf(s, e, 'warthog').includes('litter'));
  for (const a of l) a.born = -Math.round(life * 0.4); assert.equal(herdFull(s, e.id, 'warthog'), true);
  for (const a of l) a.born = -Math.round(life * 0.7); assert.equal(herdFull(s, e.id, 'warthog'), false);
  size(s, e, 'warthog', 2); assert.equal(herdFull(s, e.id, 'warthog'), true, 'at its size it never breeds');
});

test('asking makes a list and moves nobody', () => {
  const { s, e } = family(); size(s, e, 'zebra', 5);
  const before = saveSim(s), l = extras(s); assert.equal(saveSim(s), before);
  assert.deepEqual(l.map(x => [x.exhibit.id, x.species, x.extra, x.animals.length]), [[e.id, 'zebra', 'ask', 3]]);
  animalMonth(s); assert.equal(living(s, e, 'zebra').length, 8); assert.equal(s.state.counters.transfers, 0);
  const said = s.state.messages.filter(m => m.desk === 'herds'); assert.equal(said.length, 1); assert.match(said[0].text, /^3 animals are over the sizes you set/);
  for (let i = 0; i < 5; i++) { s.state.tick += TICKS_PER_MONTH; animalMonth(s); }
  assert.equal(s.state.messages.filter(m => m.desk === 'herds').length, 1, 'the same news is not brought up every month');
  s.state.tick += TICKS_PER_MONTH; animalMonth(s); assert.equal(s.state.messages.filter(m => m.desk === 'herds').length, 2);
  assert.equal(loadSim(saveSim(s)).state.messages.find(m => m.desk)?.desk, 'herds');
});

test('sending goes by the rules for sending one, says so once, and is worth less with every one more', () => {
  const { s, e, dad, mum } = family(8, { freeBuild: false }), alike = loadSim(saveSim(s)); size(s, e, 'zebra', 4, 'send');
  const going = extras(s, 'send')[0].animals.map(a => a.id), { money, conservation } = s.state, n = s.state.messages.length; assert.equal(going.length, 6);
  let worth = 0; const fee = going.map(id => { const a = alike.d.byId.animal(id)!, v = transferValue(alike, a).fee; worth += v; ok(alike, { type: 'transferAnimal', id }); return v; });
  animalMonth(s);
  assert.deepEqual(living(s, e, 'zebra').map(a => a.id), living(alike, alike.d.byId.exhibit(e.id)!, 'zebra').map(a => a.id));
  assert.equal(living(s, e, 'zebra').length, 4); assert.ok(living(s, e, 'zebra').includes(dad) && living(s, e, 'zebra').includes(mum));
  assert.ok(Math.abs(s.state.money - money - worth) < 0.01); assert.ok(Math.abs(s.state.conservation - conservation - (alike.state.conservation - conservation)) < 1e-6); assert.ok(fee[5] < fee[0]);
  assert.equal(s.state.counters.transfers, 6); assert.equal(s.state.sent?.zebra?.length, 6);
  const news = s.state.messages.slice(n).filter(m => /zoo/.test(m.text)); assert.equal(news.length, 1); assert.match(news[0].text, /^6 animals born here found homes at other zoos/);
  assert.equal(new Set(living(s, e, 'zebra').map(a => a.sex)).size, 2);
});

test('nobody named, adopted, paired, expecting, sick, young or needed elsewhere is ever sent', () => {
  const cases: [string, (a: Animal, q: ReturnType<typeof family>) => void][] = [
    ['named', a => { a.named = true; }], ['adopted', a => { a.sire = a.dam = 0; }], ['came with its mother', a => { a.adoptedYoung = true; }], ['paired', (a, { dad }) => { a.breedWith = dad.id; }],
    ['expecting', a => { a.pregnant = 9e6; }], ['sick', a => { a.sick = 'Flu'; }], ['weak', a => { a.health = 30; }], ['loose', a => { a.escaped = true; a.exhibit = 0; }], ['young', (a, { s }) => { a.born = s.state.tick; }],
    ['a mother', (a, { s }) => { spawnAnimal(s, 'zebra', 'f', 12, 12, { ageYears: 0, dam: a.id }); }],
    ['in a letter', (a, { s }) => { s.state.letters = [{ id: s.state.nextId++, kind: 'x', from: '', title: '', body: '', sent: 0, expires: 9e9, yes: '', no: '', gain: '', state: 'taken', data: { animal: a.id } }]; }],
  ];
  for (const [why, mark] of cases) {
    const q = family(6), { s, e, kids } = q; for (const a of kids) if (a !== kids[0]) a.named = true;
    size(s, e, 'zebra', 2, 'send'); assert.deepEqual(extras(s)[0].animals, [kids[0]]);
    mark(kids[0], q); assert.deepEqual(extras(s), [], why); animalMonth(s); assert.equal(s.d.byId.animal(kids[0].id), kids[0], why); assert.equal(s.state.counters.transfers, 0);
  }
});

test('the closest relatives go first, and the last of either sex stays', () => {
  const { s, e, kids } = family(3), [other] = herd(s, 'zebra', 18, 18, 1); other.sire = 99999; other.born = kids[0].born; other.health = 95;
  assert.ok(relatedness(s, e.id, 'zebra') > 0); size(s, e, 'zebra', 5);
  assert.deepEqual(extras(s)[0].animals, [kids[2]], 'one of the full sisters, the youngest'); size(s, e, 'zebra', 3);
  assert.ok(!extras(s)[0].animals.includes(other));
  const lone = field({ freeBuild: true }), y = yard(lone, 6, 6, 12, 12, 'glass_wall', 'savanna'), l = herd(lone, 'zebra', 9, 9, 4);
  for (const a of l) { a.sire = 99999; a.health = 95; a.born = -Math.round((SPECIES.zebra.maturity + 1) * TICKS_PER_YEAR); }
  size(lone, y, 'zebra', 2); assert.equal(extras(lone)[0].animals.length, 2); assert.ok(!extras(lone)[0].animals.includes(l[0]), 'the only male');
});

test('sizes are one step of undo, are refused in words, and can be cleared', () => {
  const { s, e } = family(2), b = yard(s, 28, 6, 14, 14, 'glass_wall', 'savanna'); herd(s, 'giraffe', 32, 10, 2);
  const before = saveSim(s), cmd = { type: 'standingPlan', herds: [{ exhibit: e.id, species: 'zebra', plan: { keep: 6, extra: 'send' } }, { exhibit: b.id, species: 'giraffe', plan: { keep: 3, extra: 'ask' } }] } as const;
  const give = { ...cmd, herds: cmd.herds.map(q => ({ ...q })) };
  assert.ok(s.preview(give).ok); assert.equal(saveSim(s), before); ok(s, give); const after = saveSim(s);
  assert.deepEqual([e.standing, b.standing], [{ zebra: { keep: 6, extra: 'send' } }, { giraffe: { keep: 3, extra: 'ask' } }]);
  assert.match(s.apply(give).reason!, /already/); give.herds.length = 0;      // the list is the caller's, who goes on using it
  assert.ok(s.undo().ok); assert.equal(saveSim(s), before); assert.ok(s.redo().ok); assert.equal(saveSim(s), after);
  assert.ok(s.undo().ok); for (let i = 0; i < 5; i++) s.step(); assert.ok(s.redo().ok); assert.equal(e.standing?.zebra?.keep, 6);
  for (let i = 0; i < 5; i++) s.step(); assert.ok(s.undo().ok); assert.deepEqual([e.standing, b.standing], [undefined, undefined]);
  size(s, e, 'zebra', 6); ok(s, { type: 'standingPlan', herds: [{ exhibit: e.id, species: 'zebra', plan: null }] }); assert.equal(e.standing, undefined);
  const bad = [[], [{ exhibit: 9999, species: 'zebra', plan: null }], [{ exhibit: e.id, species: 'lion', plan: { keep: 2, extra: 'ask' } }], [null], ...[0, 100, 1.5, NaN].map(keep => [{ exhibit: e.id, species: 'zebra', plan: { keep, extra: 'ask' } }]),
    [{ exhibit: e.id, species: 'zebra', plan: { keep: 3, extra: 'sell' } }], [{ exhibit: e.id, species: 'zebra', plan: { keep: 3, extra: 'ask' } }, { exhibit: e.id, species: 'zebra', plan: null }]];
  for (const l of bad) { const o = s.apply({ type: 'standingPlan', herds: l as never }); assert.ok(!o.ok); assert.match(o.reason!, /\.$/); }
});

test('sizes are saved and checked, and come back with an exhibit that is fenced in again', () => {
  const { s, e } = family(2); size(s, e, 'zebra', 6, 'send');
  const text = saveSim(s), open = (v: unknown) => { const q = JSON.parse(text), { keys, rows } = q.lists.exhibits, i = keys[rows[0][0]].indexOf('standing'); assert.ok(i >= 0); rows[0][i + 1] = v; return loadSim(JSON.stringify(q)).d.byId.exhibit(e.id)!.standing; };
  assert.equal(saveSim(loadSim(text)), text); assert.deepEqual(open({ zebra: { keep: 6, extra: 'send' } }), e.standing);
  for (const v of [3, [], {}, { zebra: 4 }, { nobody: { keep: 3, extra: 'ask' } }, { zebra: { keep: 0, extra: 'ask' } }, { zebra: { keep: 3, extra: 'eat' } }, { zebra: { keep: 3, extra: 'ask', more: 1 } }, { constructor: { keep: 3, extra: 'ask' } }]) assert.equal(open(v), undefined, JSON.stringify(v));
  const f = yard(s, 30, 6, 8, 8), g = herd(s, 'giraffe', 33, 9, 1); size(s, f, 'giraffe', 4); s.state.animals = s.state.animals.filter(a => a !== g[0]); g.length = 0;
  const t = loadSim(saveSim(s)); ok(t, { type: 'barrier', edges: rect(t, 30, 6, 8, 8), barrier: null }); assert.equal(t.d.byId.exhibit(f.id), undefined); t.step();
  fence(t, 30, 6, 8, 8); assert.deepEqual(t.d.byId.exhibit(f.id)?.standing, { giraffe: { keep: 4, extra: 'ask' } });
});

/** A herd that sends its extras, and next to it or further off one the player never said that about. */
function neighbors(x: number) {
  const s = field({ freeBuild: true }), a = yard(s, 6, 6, 16, 14, 'glass_wall', 'savanna'), b = yard(s, x, 6, 12, 14, 'glass_wall', 'savanna'), grownUp = SPECIES.zebra.maturity;
  for (const [px, n] of [[9, 1], [x + 3, 6]]) { const [dad, mum] = herd(s, 'zebra', px, 9, 2); for (let i = 0; i < n; i++) spawnAnimal(s, 'zebra', i % 2 ? 'm' : 'f', px + i % 4, 12, { ageYears: grownUp + 0.5, sire: dad.id, dam: mum.id }); for (const q of [dad, mum]) q.born = -Math.round((grownUp + 4) * TICKS_PER_YEAR); }
  for (const q of s.state.animals) q.health = 95; size(s, a, 'zebra', 3, 'send'); return { s, a, b };
}
const asks = { zebra: { keep: 3, extra: 'ask' } }, sends = { zebra: { keep: 3, extra: 'send' } };

test('when the fence to the next herd falls or is taken away, nobody from there is sent', () => {
  let { s, a } = neighbors(22), w = s.state.world; const line = Array.from({ length: 3 }, (_, i) => vEdge(w, 22, 10 + i)), before = s.state.exhibits.map(e => e.standing); assert.deepEqual(before, [sends, undefined]);
  // By hand: one step back brings the sending back as well, and one forward takes it away again.
  ok(s, { type: 'barrier', edges: line, barrier: null }); assert.deepEqual(s.state.exhibits.map(e => e.standing), [asks]); assert.match(s.state.messages.at(-1)!.text, /no longer sent away/);
  assert.ok(s.undo().ok); assert.deepEqual(s.state.exhibits.map(e => e.standing), before); assert.ok(s.redo().ok); assert.deepEqual(s.state.exhibits.map(e => e.standing), [asks]);
  animalMonth(s); assert.equal(s.state.counters.transfers, 0); assert.equal(s.state.animals.length, 11);
  // By itself.
  ({ s, a } = neighbors(22)); w = s.state.world; for (const e of line) w.barrierCond[e] = 0; s.step(); assert.equal(s.state.exhibits.length, 1); assert.deepEqual(s.d.byId.exhibit(a.id)?.standing, asks);
  animalMonth(s); assert.equal(s.state.counters.transfers, 0);
});

test('animals the staff find a new home for are not sent on from there, and a herd that comes back to its own exhibit changes nothing', () => {
  const { s, a } = neighbors(30); ok(s, { type: 'barrier', edges: rect(s, 30, 6, 12, 14), barrier: null }); for (const r of ['vet', 'vet', 'keeper', 'keeper'] as const) hire(s, r);
  for (let i = 0; i < 4000 && living(s, a, 'zebra').length < 4; i++) { for (const q of s.state.animals) q.health = 95; s.step(); }
  assert.ok(living(s, a, 'zebra').length > 3); assert.deepEqual(a.standing, asks); animalMonth(s); assert.equal(s.state.counters.transfers, 0);
  const t = neighbors(30), w = t.s.state.world, edge = vEdge(w, 6, 10); for (let i = 0; i < 25; i++) t.s.step(); w.barrierCond[edge] = 0; t.s.step(); assert.equal(t.s.d.byId.exhibit(t.a.id), undefined);
  t.s.state.world.barrier[edge] = w.barrier[vEdge(w, 6, 11)]; w.barrierCond[edge] = 100; const back = loadSim(saveSim(t.s)); assert.deepEqual(back.d.byId.exhibit(t.a.id)?.standing, sends, 'the fence was only mended');
});

test('an exhibit the player took down comes back with its sizes and asks', () => {
  const s = field({ freeBuild: true }), e = yard(s, 6, 6, 10, 10, 'glass_wall', 'savanna'), l = herd(s, 'zebra', 8, 8, 2); size(s, e, 'zebra', 3, 'send'); s.state.animals = s.state.animals.filter(a => !l.includes(a)); const t = loadSim(saveSim(s));
  ok(t, { type: 'barrier', edges: rect(t, 6, 6, 10, 10), barrier: null }); assert.ok(t.undo().ok); assert.deepEqual(t.d.byId.exhibit(e.id)?.standing, sends); assert.ok(t.redo().ok);
  t.step(); fence(t, 6, 6, 12, 12); assert.deepEqual(t.d.byId.exhibit(e.id)?.standing, asks); assert.match(t.state.messages.at(-1)!.text, /has the herd sizes you set there before/);
});

test('a herd with some places free but none for a full litter says so, and has young late in life', () => {
  const s = field({ freeBuild: true }), e = yard(s, 6, 6, 22, 22, 'glass_wall', 'savanna'), l = herd(s, 'warthog', 12, 12, 4), life = SPECIES.warthog.lifespan * TICKS_PER_YEAR, age = (n: number) => { for (const a of l) { a.born = s.state.tick - Math.round(life * n); a.happiness = 93; } };
  size(s, e, 'warthog', 7); age(0.4); assert.deepEqual(gapsOf(s, e, 'warthog'), ['litter']); assert.equal(herdFull(s, e.id, 'warthog'), true);
  age(0.65); assert.equal(herdFull(s, e.id, 'warthog'), false); for (let i = 0; i < 60; i++) { age(0.65); animalMonth(s); } assert.equal(l.filter(a => a.pregnant).length, 1);
  // At its size it says that instead, and says it louder while there is still time to do something.
  l.find(a => a.pregnant)!.pregnant = 0; size(s, e, 'warthog', 4); age(0.4); assert.deepEqual(gapsOf(s, e, 'warthog'), ['full']); age(0.65); assert.deepEqual(gapsOf(s, e, 'warthog'), ['late']); assert.equal(herdFull(s, e.id, 'warthog'), true);
  animalMonth(s); assert.match(s.state.messages.filter(m => m.desk === 'herds').at(-1)!.text, /1 herd is getting old and has no room for young/);
  assert.equal(suggestSizes(s).length, 0); size(s, e, 'warthog', 7); ok(s, { type: 'standingPlan', herds: [{ exhibit: e.id, species: 'warthog', plan: null }] });
  for (const a of herd(s, 'warthog', 16, 16, 4)) a.happiness = 90; assert.ok(suggestSizes(s)[0].plan!.keep > 8, 'adopted ones never leave, so there is a place more than they take');
});

test('a copy of an exhibit or of the whole zoo keeps the sizes and never the sending', () => {
  const { s, e } = family(2); size(s, e, 'zebra', 6, 'send');
  const plan = makePlan(s, { name: 'Again', staff: false, animals: true }); assert.deepEqual(plan.state.exhibits[0].standing, { zebra: { keep: 6, extra: 'ask' } });
  const { print } = takeArea(s, { x: 6, y: 6, w: 18, h: 18 }, 'exhibit') as Taken; assert.deepEqual(print.rooms[0].sizes, { zebra: 6 });
  const back = readPrintCode(printCode(print)); if (typeof back === 'string') throw new Error(back); assert.deepEqual(back.rooms[0].sizes, { zebra: 6 });
  ok(s, { type: 'stamp', print: back, x: 30, y: 6, rot: 0 }); const copy = s.state.exhibits.find(q => q.id !== e.id)!; assert.deepEqual(copy.standing, { zebra: { keep: 6, extra: 'ask' } });
  // Moving the exhibit itself is not a copy.
  const m = field({ freeBuild: true }), y = yard(m, 6, 6, 8, 8), [z] = herd(m, 'zebra', 9, 9, 1); size(m, y, 'zebra', 6, 'send'); m.state.animals = m.state.animals.filter(a => a !== z); const t = loadSim(saveSim(m));
  ok(t, { type: 'shift', from: { x: 6, y: 6, w: 8, h: 8 }, part: 'exhibit', x: 26, y: 6, rot: 0 }); assert.deepEqual(t.state.exhibits.map(q => q.standing), [{ zebra: { keep: 6, extra: 'send' } }]);
  ok(s, { type: 'standingPlan', herds: [{ exhibit: e.id, species: 'zebra', plan: null }] });
  assert.equal((takeArea(s, { x: 6, y: 6, w: 18, h: 18 }, 'exhibit') as Taken).print.rooms[0].sizes, undefined);
});

test('suggested sizes ask unless told to send, leave the player’s own alone and count those who stay for good', () => {
  const { s, e } = family(4), b = yard(s, 28, 6, 6, 6, 'glass_wall', 'savanna'); herd(s, 'giraffe', 30, 8, 5); yard(s, 40, 6, 6, 6);
  const before = saveSim(s), l = suggestSizes(s); assert.equal(saveSim(s), before); assert.ok(l.every(q => q.plan?.extra === 'ask')); assert.ok(suggestSizes(s, 'send').every(q => q.plan?.extra === 'send'));
  assert.deepEqual(l.map(q => q.species), ['zebra', 'giraffe']); assert.ok(l[0].plan!.keep >= SPECIES.zebra.groupMin && l[0].plan!.keep <= SPECIES.zebra.groupMax);
  assert.equal(l[1].plan!.keep, 5, 'all five were adopted, however little room there is'); assert.ok(b);
  size(s, e, 'zebra', 9, 'send'); assert.deepEqual(suggestSizes(s).map(q => q.species), ['giraffe']);
});

test('gaps are only reported', () => {
  const { s, e, dad, kids } = family(2); size(s, e, 'zebra', 6); assert.deepEqual(gapsOf(s, e, 'zebra'), []);
  for (const a of [dad, kids[1]]) a.sex = 'f'; assert.deepEqual(gapsOf(s, e, 'zebra'), ['male']);
  for (const a of s.state.animals) a.born = -Math.round(SPECIES.zebra.lifespan * 0.86 * TICKS_PER_YEAR); assert.deepEqual(gapsOf(s, e, 'zebra'), ['male', 'old']);
  assert.deepEqual(herds(s).map(h => [h.species, h.young, h.adults, h.old, h.expecting]), [['zebra', 0, 0, 4, 0]]);
  const { money } = s.state; animalMonth(s); assert.equal(s.state.money, money); assert.match(s.state.messages.at(-1)!.text, /1 herd has no male\. 1 herd is too old to breed\./);
  s.state.animals.length = 0; assert.deepEqual(gapsOf(s, e, 'zebra'), ['empty']); assert.equal(herds(s).length, 1);
});

test('a year in the largest tour with every size suggested ends with every herd at its size or under', () => {
  const s = park('atlas-gardens'); delete s.state.planning;
  const pair = s.d.animalsIn(s.state.exhibits[0].id), pet = s.state.animals.at(-1)!; ok(s, { type: 'breeding', id: pair[0].id, partner: pair.find(a => a.sex !== pair[0].sex)!.id }); ok(s, { type: 'rename', ref: { type: 'animal', id: pet.id }, name: 'Pet' });
  ok(s, { type: 'standingPlan', herds: suggestSizes(s, 'send') }); ok(s, { type: 'guestLimit', limit: 20 });   // a quiet year goes by faster
  for (let i = 0; i < 12 * TICKS_PER_MONTH; i++) s.step();
  for (const h of herds(s)) assert.ok(h.young + h.adults + h.old <= h.plan!.keep, `${h.species}: ${h.young + h.adults + h.old} of ${h.plan!.keep}`);
  assert.ok(s.state.counters.births > 0); assert.ok(s.d.byId.animal(pet.id)); assert.ok(pair.slice(0, 2).every(a => s.d.byId.animal(a.id)));
});
