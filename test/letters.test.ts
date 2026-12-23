// The post: that every letter reads well, comes when it makes sense, does what it says, and can be left alone.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createSim, loadSim, saveSim, type SimOptions } from '../src/sim/sim.ts';
import { arrivalRate } from '../src/sim/economy.ts';
import { openingPost, sensible, tickLetters, write } from '../src/sim/letters.ts';
import { LETTERS, LETTER_KINDS, type LetterKind } from '../src/content/letters.ts';
import { BARRIER_IDS, BARRIERS, BUILDINGS, PROPS, SANDBOX, SCENARIOS, SPECIES } from '../src/content/index.ts';
import { TICKS_PER_DAY as DAY, TICKS_PER_MONTH as MONTH, type Letter, type ScenarioDef, type Sim } from '../src/core/types.ts';
import type { SimCore } from '../src/sim/sim-core.ts';
import { WAGES } from '../src/sim/staff.ts';
import { Careful } from './bots.ts'; import { answerPost } from './bots-letters.ts'; import { STYLES } from './bots-styles.ts';
import { body, box, dice, fence, land, ok } from './core-util.ts'; import { smallZoo } from './core-zoo.ts';
import { audit, unexplained } from './robust-util.ts';

const run = (s: Sim, n: number) => { for (let i = 0; i < n; i++) s.step(); };
const kinds = (s: Sim) => sensible(s as SimCore).map(x => x.kind);
/** Have a letter of this kind arrive now. */
function send(s: Sim, kind: LetterKind, about?: (d: Record<string, unknown>) => boolean): Letter {
  const found = sensible(s as SimCore).find(x => x.kind === kind)?.found.filter(f => !about || about(f.data)); assert.ok(found?.length, `${kind} makes no sense here`);
  const l = write(s as SimCore, kind, found[0]); s.state.letters!.push(l); return l;
}
const say = (s: Sim, l: Letter, accept = true) => s.apply({ type: 'answerLetter', id: l.id, accept });
const quiet = (s: Sim) => { s.state.post!.next = 1e9; };
/** One yard of zebras on a walk from the gate, four plain sides and nothing in it. */
function oneYard(o: Partial<SimOptions> = {}): Sim {
  const s = land({ allResearch: false, money: 20000, ...o }), { x, y } = s.state.entrance; s.apply({ type: 'bulldoze', tiles: box(s, x - 14, y - 22, 28, 22), what: 'props' });
  ok(s, { type: 'path', tiles: box(s, x, y - 12, 1, 12), path: 'gravel' }); fence(s, x + 1, y - 12, 8, 6); ok(s, { type: 'terrain', tiles: box(s, x + 1, y - 12, 8, 6), terrain: 'savanna' });
  for (const k of [0, 1, 2]) ok(s, { type: 'buyAnimal', species: 'zebra', sex: k ? 'f' : 'm', x: x + 3.5 + k, y: y - 9 });
  ok(s, { type: 'hire', role: 'keeper', x, y: y - 2 }); return s;
}
const yard = (s: Sim) => s.state.exhibits[0];

test('every letter is a few plain sentences from somebody in particular', () => {
  assert.ok(LETTER_KINDS.length >= 24, `${LETTER_KINDS.length} kinds`);
  for (const kind of LETTER_KINDS) {
    const t = LETTERS[kind], all = [t.from, t.title, t.body, t.yes, t.no, t.gain ?? '', t.done, t.missed ?? '', t.task?.label ?? ''], n = t.body.split(/[.?!](?:\s|$)/).filter(Boolean).length;
    assert.ok(n >= 2 && n <= 3, `${kind}: ${n} sentences`); assert.match(t.from, /^(Dr\. )?[A-Z][\w.]*( [A-Z]\.)? [A-Z]\w+, .{8,}|^C\. R\./, t.from);
    for (const x of all) { assert.doesNotMatch(x, /[\u2014\u2013;\u{1F300}-\u{1FAFF}]/u, x); assert.doesNotMatch(x, /\b[A-Z]{3,}\b|\b(colour|neighbour|grey|favour|programme)\b|\bnot just\b/, x); }
    assert.ok(t.yes.length <= 26 && t.no.length <= 26, `${kind}: ${t.yes}, ${t.no}`); assert.equal(!!t.gain, !t.task, `${kind} says what it costs`); assert.equal(!!t.missed, !!t.task, kind);
  }
});
/** Zoos of several sorts, so that between them every kind has its day. */
const zoos = (): Sim[] => {
  const nature = oneYard({ allResearch: true }), old = smallZoo({ money: 60000 }), park = oneYard({ climate: 'arid' }); run(old, 4 * MONTH);
  old.state.opinions = { ...old.state.opinions, litter: { text: 'Litter on the paths', tone: -1, n: [[Math.floor(old.state.tick / 100), 9]] } }; old.state.counters.guestsLastMonth = 300; old.state.animals[0].composure = 20; for (const a of old.state.animals) a.composure = Math.min(a.composure, 50);
  ok(old, { type: 'setAdmission', price: 3 }); return [land({ allResearch: false, money: 5000 }), nature, old, park];
};
test('every kind of letter has its day, with no gap in its words', () => {
  const seen = new Set<LetterKind>();
  for (const s of zoos()) for (const { kind, found } of sensible(s as SimCore)) {
    seen.add(kind);
    for (const f of found) {
      const l = write(s as SimCore, kind, f), t = [l.title, l.body, l.yes, l.no, l.gain, l.task?.label ?? ''].join(' ');
      assert.doesNotMatch(t, /[{}]|undefined|NaN|\bnull\b|\$0\b|  /, `${kind}: ${t}`); assert.ok(l.body.length < 420 && l.gain.length < 330, `${kind} runs on`); assert.equal(l.expires - l.sent, (f.data.until === undefined ? 60 : 30) * DAY);
      // Whoever says yes on the last day can still do it.
      if (l.task) assert.ok(l.task.due - l.expires >= Math.max(20, (LETTERS[kind].task!.hold ?? 0) + 14) * DAY, `${kind} is due too soon after it lapses`);
    }
  }
  assert.deepEqual(LETTER_KINDS.filter(k => !seen.has(k)), []);
});
test('a zoo with one yard has plenty to be written to about, and so has a hayfield', () => {
  const one = oneYard(); run(one, 11 * DAY); assert.ok(kinds(one).length >= 10, kinds(one).join(', '));
  const field = kinds(land({ allResearch: false, money: 12000 })); for (const k of ['first_picture', 'school_bird', 'game_warden'] as const) assert.ok(field.includes(k), field.join(', '));
});

test('the first letter comes on the twelfth day, then every few weeks, then less often', () => {
  const s = oneYard(), came: { day: number; kind: string }[] = [], told: string[] = [];
  s.on('letter', e => { if (e.state === 'open') came.push({ day: s.state.tick / DAY, kind: s.state.letters!.find(l => l.id === e.id)!.kind }); assert.ok(s.state.letters!.filter(l => l.state === 'open').length <= 3); }); s.on('message', m => { if (/^A letter from/.test(m.text)) told.push(m.text); });
  s.state.money = 1e5; run(s, 36 * MONTH);
  assert.equal(came[0].day, 12); assert.equal(told.length, came.length);
  const gaps = came.slice(1).map((c, i) => c.day - came[i].day), first = came.filter(c => c.day <= 360).length, third = came.filter(c => c.day > 720).length;
  assert.ok(gaps.every(g => g >= 14), gaps.join()); assert.ok(first >= 12 && first <= 23, `${first} in the first year`); assert.ok(third >= 3 && third <= first - 3, `${third} in the third`);
  for (const [i, c] of came.entries()) for (const d of came.slice(i + 1)) assert.ok(c.kind !== d.kind || d.day - c.day >= 360, `${c.kind} came twice in ${d.day - c.day} days`);
  assert.ok(s.state.letters!.every(l => l.state !== 'taken'));
});
test('a letter left on the desk lapses and costs nothing', () => {
  const a = oneYard(), b = oneYard(); quiet(a); quiet(b); const l = send(a, 'calm_yard'); send(b, 'calm_yard'); assert.equal(say(b, b.state.letters![0], false).ok, true); assert.equal(b.state.letters![0].state, 'declined');
  run(a, 60 * DAY); run(b, 60 * DAY); assert.equal(l.state, 'lapsed'); assert.equal(a.state.rating, b.state.rating); assert.equal(a.state.money, b.state.money);
  assert.equal(say(a, l).ok, false); assert.match(say(a, l).reason!, /answered/); assert.equal(a.apply({ type: 'answerLetter', id: 987654, accept: true }).ok, false);
});
test('a promise that is not kept costs a little reputation and no money', () => {
  const a = oneYard(), b = oneYard(); for (const s of [a, b]) { quiet(s); send(s, 'two_benches'); say(s, s.state.letters![0], s === a); }
  const due = a.state.letters![0].task!.due; run(a, due - a.state.tick); run(b, due - b.state.tick); assert.equal(a.state.letters![0].state, 'failed'); assert.equal(a.state.money, b.state.money);
  run(a, DAY); run(b, DAY); const lost = b.state.rating - a.state.rating; assert.ok(lost > 0.5 && lost < 2, `${lost}`); run(a, 5 * MONTH); run(b, 5 * MONTH); assert.ok(b.state.rating - a.state.rating < 0.5, 'and is forgotten in time');
});

test('an animal that is offered needs a yard, moves in when there is one, and is what the letter said', () => {
  const s = oneYard(), { x, y } = s.state.entrance; quiet(s); const l = send(s, 'old_camel'), no = say(s, l); assert.equal(no.ok, false); assert.match(no.reason!, /Close an empty yard of about 22 tiles/); assert.equal(l.state, 'open');
  fence(s, x - 9, y - 12, 8, 6, 'chain_link'); const money = s.state.money; assert.deepEqual(s.preview({ type: 'answerLetter', id: l.id, accept: true }), { ok: true, cost: 0 }); assert.equal(s.state.animals.length, 3);
  assert.ok(say(s, l).ok); const major = s.state.animals.at(-1)!; assert.equal(major.name, 'Major'); assert.equal(major.species, 'camel'); assert.equal(s.d.byId.exhibit(major.exhibit)!.name, 'Camel yard'); assert.equal(s.state.money, money); assert.equal(l.state, 'done'); assert.match(s.state.messages.at(-1)!.text, /Major.*Camel yard/); assert.deepEqual(audit(s), []);
  assert.equal(s.d.animalsIn(major.exhibit).length, 1, 'and nobody is put in with the zebras');
  const w = send(s, 'game_warden', d => d.species === 'gray_wolf'); fence(s, x - 9, y - 20, 8, 6, 'split_rail'); assert.match(say(s, w).reason!, /can push through|can jump/); ok(s, { type: 'barrier', edges: s.state.world.barrier.reduce<number[]>((o, v, e) => (v && e > 0 ? [...o, e] : o), []), barrier: 'steel_mesh' });
  const had = s.state.money; assert.ok(say(s, w).ok); assert.equal(s.state.money, had + 150); assert.equal(s.state.conservation, 10); assert.ok(s.state.animals.at(-1)!.health < 50); assert.equal(unexplained(s), 20000);
});
test('a swap takes one animal and brings another', () => {
  const s = oneYard({ money: 60000 }), { x, y } = s.state.entrance; quiet(s); ok(s, { type: 'buyAnimal', species: 'zebra', sex: 'f', x: x + 4, y: y - 9 }); fence(s, x - 9, y - 12, 8, 6, 'chain_link');
  const l = send(s, 'rival_swap'), gone = s.d.byId.animal(Number(l.data!.leaving))!; assert.match(l.body, new RegExp(`four plains zebras.*Send me ${gone.name}`)); assert.ok(say(s, l).ok, say(s, l).reason);
  assert.equal(s.d.byId.animal(gone.id), undefined); assert.equal(s.state.animals.filter(a => a.species === l.data!.species).length, Number(l.data!.heads)); assert.deepEqual(audit(s), []);
});
test('cheap papers are sometimes dear', () => {
  let caught = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = oneYard({ seed, money: 60000 }), { x, y } = s.state.entrance; quiet(s); fence(s, x - 9, y - 12, 8, 6); ok(s, { type: 'hire', role: 'vet', x, y: y - 2 });
    const l = send(s, 'no_papers', d => d.species === 'kangaroo' || d.species === 'zebra' || SPECIES[d.species as 'bison'].force < 60), sp = SPECIES[l.data!.species as 'bison'], was = s.state.money; ok(s, { type: 'barrier', edges: s.state.world.barrier.reduce<number[]>((o, v, e) => (v ? [...o, e] : o), []), barrier: 'steel_mesh' }); const paid = s.state.money;
    assert.ok(was > paid && Number(l.data!.cost) < sp.cost / 2); assert.ok(say(s, l).ok); assert.equal(s.state.money, paid - Number(l.data!.cost)); assert.equal(s.state.ledger.animals! < 0, true);
    let fine = 0; s.on('money', m => { if (m.key === 'upkeep' && m.delta === -Number(l.data!.fine)) fine++; }); run(s, 60 * DAY); assert.ok(fine <= 1); caught += fine; assert.equal(s.state.post!.risk.length, 0);
  }
  assert.ok(caught >= 2 && caught <= 10, `${caught} of 12`);
});
test('plants and fence bought by the crate cost nothing until they run out, and undo puts them back', () => {
  const s = oneYard({ allResearch: true }), e = yard(s), w = s.state.world.w; quiet(s); const l = send(s, 'garden_crate'), def = l.data!.plant as 'elephant_grass', n = Number(l.data!.n); assert.ok(say(s, l).ok); assert.equal(s.state.post!.shed[def], n);
  const items = e.tiles.slice(0, n + 3).map(t => ({ def, x: t % w + 0.3, y: Math.floor(t / w) + 0.3 })), cmd = { type: 'prop', items } as const; assert.equal(s.preview(cmd).cost, 3 * PROPS[def].cost); assert.equal(s.state.post!.shed[def], n, 'looking takes nothing');
  assert.equal(ok(s, cmd).cost, 3 * PROPS[def].cost); assert.equal(s.state.post!.shed[def], undefined); assert.ok(s.undo().ok); assert.equal(s.state.post!.shed[def], n);
  const f = send(s, 'fort_panels'); assert.ok(say(s, f).ok); const { x, y } = s.state.entrance, was = s.state.money; ok(s, { type: 'barrier', edges: Array.from({ length: 34 }, (_, i) => (y - 14 - (i >> 3)) * w + x - 12 + (i & 7)), barrier: 'stockade' }); assert.equal(was - s.state.money, 4 * BARRIERS.stockade.cost); assert.deepEqual(s.state.post!.shed, { [def]: n }); assert.deepEqual(audit(s), []);
});
test('feed bought ahead is used first, and what is left turns', () => {
  const s = smallZoo({ money: 9000 }); quiet(s); run(s, MONTH); const l = send(s, 'feed_surplus'), was = s.state.money, fed = s.state.ledger.feed ?? 0, cost = Number(l.data!.cost); assert.ok(say(s, l).ok); assert.ok(Math.abs(was - cost - s.state.money) < 0.01); assert.ok(Math.abs(fed - cost - s.state.ledger.feed!) < 0.01, 'the delivery itself is paid for');
  run(s, MONTH); const f = s.state.post!.feed; assert.ok(f.left < Number(l.data!.worth), 'some of it is eaten'); assert.equal(s.state.ledger.feed ?? 0, 0, 'and nothing more is paid'); f.until = s.state.tick + 5 * DAY; f.left = 100; run(s, 6 * DAY); assert.equal(f.left, 0); assert.match(s.state.messages.map(m => m.text).join(' '), /has turned/);
});
test('visitors, wages, shells and frights are as promised', () => {
  const s = oneYard(); quiet(s); run(s, 6 * DAY); s.state.counters.guestsLastMonth = 200;
  const rate = arrivalRate(s), bus = send(s, 'bus_stop'); assert.ok(say(s, bus).ok); assert.ok(Math.abs(arrivalRate(s) / rate - 1.15) < 1e-9); assert.ok(say(s, send(s, 'picnics')).ok); assert.ok(Math.abs(arrivalRate(s) / rate - 1.15 * 1.35) < 1e-9); run(s, 30 * DAY); assert.equal(s.state.post!.buzz.length, 1);
  assert.ok(say(s, send(s, 'retired_foreman')).ok); const emil = s.state.staff.at(-1)!; assert.equal(emil.role, 'groundskeeper'); assert.equal(emil.wage, 70); assert.equal(emil.name, 'Emil Haugen');
  s.state.staff.pop(); s.state.world.litter.fill(0); const had = s.state.money, nuts = send(s, 'peanut_vendor'); assert.ok(say(s, nuts).ok); assert.equal(s.state.money, had + Number(nuts.data!.pay)); s.state.guests.length = 0; const dirt = yard(s).dirt; run(s, 2 * DAY); assert.ok(s.state.world.litter.reduce((a, b) => a + b, 0) >= 240); assert.ok(yard(s).dirt > dirt + 2);
  const shop = send(s, 'department_store'), a = s.d.byId.animal(Number(shop.data!.animal))!, before = { ...a }; assert.ok(say(s, shop).ok); assert.ok(a.composure < 10 && a.bold < before.bold && a.happiness < before.happiness); assert.equal(s.d.byId.exhibit(a.exhibit), yard(s));
});

test('a request that has to last counts good days, and pays when there have been enough', () => {
  const s = oneYard(); quiet(s); const l = send(s, 'calm_yard'), pay = Number(l.data!.pay), heard: string[] = []; s.on('letter', e => heard.push(e.state)); assert.ok(say(s, l).ok); assert.equal(l.state, 'taken'); assert.match(l.gain, new RegExp(`^\\$${pay}\\b`));
  const day = (v: number, n: number) => { for (let i = 0; i < n * DAY; i++) { for (const a of s.state.animals) a.composure = v; s.step(); } };
  day(90, 10); assert.ok(Math.abs(l.task!.progress - 10 / 21) < 1e-9); day(50, 5); assert.ok(Math.abs(l.task!.progress - 10 / 21) < 1e-9, 'a bad day only waits'); const was = s.state.money; day(90, 11); assert.equal(l.state, 'done'); assert.deepEqual(heard, ['taken', 'done']);
  assert.ok(Math.abs(s.state.ledger.grants! - pay) < 0.01 && s.state.money > was); assert.match(s.state.messages.at(-1)!.text, new RegExp(`That brings \\$${pay}\\.$`)); assert.ok(unexplained(s) === 20000);
});
test('requests are met by the building they ask for', () => {
  const met = (kind: LetterKind, build: (s: Sim, l: Letter) => void, o: Partial<SimOptions> = {}) => { const s = oneYard({ money: 60000, ...o }); quiet(s); const l = send(s, kind); assert.ok(say(s, l).ok); run(s, DAY); assert.equal(l.state, 'taken', `${kind} was met before anybody lifted a hand`); build(s, l); for (let i = 0; i < 25 * DAY && l.state === 'taken'; i++) { for (const a of s.state.animals) a.composure = 90; s.step(); } assert.equal(l.state, 'done', `${kind} stands at ${l.task!.progress}`); return s; };
  met('two_benches', s => { const { x, y } = s.state.entrance; for (const k of [3, 5]) { ok(s, { type: 'building', def: 'bench', x, y: y - k, rot: 0 }); ok(s, { type: 'prop', items: [{ def: 'birch', x: x - 0.5, y: y - k + 0.5 }] }); } });
  met('hiding_place', s => { const w = s.state.world.w; ok(s, { type: 'prop', items: yard(s).tiles.slice(0, 4).flatMap(t => [0.2, 0.7].map(d => ({ def: 'elephant_grass' as const, x: t % w + d, y: Math.floor(t / w) + d }))) }); });
  met('frightened_child', s => { const { x, y } = s.state.entrance; ok(s, { type: 'path', tiles: box(s, x, y - 12, 1, 6), path: null }); ok(s, { type: 'path', tiles: box(s, x - 2, y - 12, 1, 7), path: 'gravel' }); ok(s, { type: 'path', tiles: box(s, x - 1, y - 6, 1, 1), path: 'gravel' }); });
  met('school_bird', s => { const { x, y } = s.state.entrance; fence(s, x - 9, y - 12, 7, 6); ok(s, { type: 'buyAnimal', species: 'peafowl', sex: 'm', x: x - 6, y: y - 9 }); });
  met('viewing_blind', s => { const { x, y } = s.state.entrance; ok(s, { type: 'building', def: 'viewing_blind', x: x + 1, y: y - 6, rot: 1 }); }, { allResearch: true });
  // A walk down two sides, and then one of them taken up.
  const s = oneYard(), { x, y } = s.state.entrance; quiet(s); ok(s, { type: 'path', tiles: box(s, x + 1, y - 6, 8, 1), path: 'gravel' }); const l = send(s, 'one_side'); say(s, l); const calm = (n: number) => { for (let i = 0; i < n * DAY; i++) { for (const a of s.state.animals) a.composure = 90; s.step(); } };
  calm(10); assert.equal(l.task!.progress, 0); ok(s, { type: 'path', tiles: box(s, x + 1, y - 6, 8, 1), path: null }); calm(7); assert.equal(l.state, 'done');
});
test('young sent where they are wanted count for more, and a cheap month is only a matter of the price', () => {
  const s = oneYard(), { x, y } = s.state.entrance; quiet(s); assert.ok(!kinds(s).includes('new_blood'), 'a foal takes five months, and nobody is expecting one'); s.state.animals[1].pregnant = 2 * MONTH; const l = send(s, 'new_blood'); s.state.animals[1].pregnant = 0; say(s, l); const a = body(s, 'zebra', x + 4.5, y - 9, { dam: s.state.animals[1].id }), old = s.state.animals[0]; ok(s, { type: 'transferAnimal', id: old.id }); run(s, DAY); assert.equal(l.state, 'taken', 'one from a dealer is no new blood'); const points = s.state.conservation; ok(s, { type: 'transferAnimal', id: a.id }); run(s, DAY); assert.equal(l.state, 'done'); assert.ok(s.state.conservation >= points + Number(l.data!.points));
  const t = oneYard(); quiet(t); t.state.counters.guestsLastMonth = 200; const c = send(t, 'cheap_month'); say(t, c); run(t, 3 * DAY); assert.equal(c.task!.progress, 0); ok(t, { type: 'setAdmission', price: Number(c.data!.price) }); run(t, 30 * DAY); assert.equal(c.state, 'done');
});
test('what a letter was about can go, and then nobody is to blame', () => {
  const s = oneYard(); quiet(s); const a = send(s, 'calm_yard'), b = send(s, 'film_club'); say(s, a); for (const z of [...s.state.animals]) ok(s, { type: 'transferAnimal', id: z.id }); assert.equal(say(s, b).ok, false); const rating = s.state.ratingParts.guests; run(s, 2 * DAY); assert.equal(a.state, 'lapsed'); assert.equal(b.state, 'lapsed'); assert.ok(s.state.ratingParts.guests >= rating - 1);
});

test('nobody asks for what cannot be had, or offers what the weather would kill without saying so', () => {
  const only: ScenarioDef = { ...SANDBOX, setup: undefined, only: ['zebra', 'kangaroo'], noBarriers: ['stockade'] }, s = oneYard({ scenario: only }), all = sensible(s as SimCore);
  assert.deepEqual(all.filter(x => ['old_camel', 'game_warden', 'school_bird', 'fort_panels'].includes(x.kind)), []); for (const x of all) for (const f of x.found) if (f.data.species) assert.ok(only.only!.includes(f.data.species as 'zebra'), `${x.kind}: ${f.data.species}`);
  for (const climate of ['temperate', 'continental', 'arid', 'tropical', 'coastal'] as const) for (const o of [{}, { allResearch: true }]) {
    const z = oneYard({ climate, money: 90000, ...o }); ok(z, { type: 'buyAnimal', species: 'zebra', sex: 'f', x: z.state.entrance.x + 4, y: z.state.entrance.y - 9 });
    for (const { kind, found } of sensible(z as SimCore)) for (const f of found) {
      const sp = SPECIES[f.data.species as 'zebra']; if (!sp || f.data.exhibit) continue; const l = write(z as SimCore, kind, f);
      if (!LETTERS[kind].task) { if (!sp.coldHardy && climate !== 'tropical') assert.match(l.gain, /winters here are hard/, `${kind} ${sp.id} ${climate}`); else if (!sp.heatHardy && (climate === 'arid' || climate === 'tropical')) assert.match(l.gain, /summers here are hard/); }
      if (kind === 'reading_list' || kind === 'rival_swap' || kind === 'no_papers') assert.ok(z.canBuy(sp.id).ok, `${kind} ${sp.id}`);
    }
  }
  const moats = createSim({ scenario: SCENARIOS.find(x => x.id === 'no_fences')!, zooName: 'T' }); for (const x of sensible(moats as SimCore)) for (const f of x.found) if (f.data.species === 'flamingo') assert.ok(!BARRIERS.moat.research || moats.unlocked(BARRIERS.moat));
});
test('in every posting, in every month of a good start, what the post asks for can be had and paid for', () => {
  let asked = 0;
  for (const sc of SCENARIOS) {
    const s = createSim({ scenario: sc, zooName: 'T' }), p = new Careful(s, STYLES[sc.id]);
    for (let m = 0; m < 5; m++) {
      for (const { kind, found } of sensible(s as SimCore)) for (const { data: d } of found) {
        const what = `${sc.id} month ${m} ${kind} ${JSON.stringify(d)}`, sp = SPECIES[d.species as 'zebra']; asked++;
        if (sp && ['reading_list', 'rival_swap', 'no_papers', 'old_camel', 'game_warden'].includes(kind)) assert.ok(BARRIER_IDS.some(b => s.unlocked(BARRIERS[b]) && !sc.noBarriers?.includes(b) && !!BARRIERS[b].tank === (sp.water === 'aquatic') && BARRIERS[b].height >= sp.jump && BARRIERS[b].strength >= sp.force), `nothing would hold it, ${what}`);
        if (kind === 'reading_list') assert.ok(s.canBuy(sp.id).ok && sp.groupMin * sp.cost < s.state.money - 700, what);
        if (d.plant) assert.ok(s.unlocked(PROPS[d.plant as 'oak']) && !PROPS[d.plant as 'oak'].relic, what); if (d.fence) assert.ok(s.unlocked(BARRIERS[d.fence as 'moat']) && !sc.noBarriers?.includes(d.fence as 'moat'), what);
        if (kind === 'viewing_blind') assert.ok(s.unlocked(BUILDINGS.viewing_blind) && s.state.money >= BUILDINGS.viewing_blind.cost, what); if (kind === 'worth_the_gas') assert.ok(Number(d.target) <= 80, what);
        if (kind === 'new_blood') assert.ok(s.state.animals.some(a => a.species === d.species && (a.dam || a.pregnant)), what); if (kind === 'school_bird') assert.ok(s.canBuy('peafowl').ok || s.canBuy('ostrich').ok, what);
      }
      p.month(); run(s, MONTH);
    }
  }
  assert.ok(asked > 1000, `${asked}`);
});
test('nobody can live on the post', () => {
  // Every letter answered with yes and every promise paid, however it was kept: still less than two pairs of hands cost.
  const s = oneYard({ money: 1e5 }), got = [0, 0, 0, 0], points = [0, 0, 0, 0]; s.on('letter', e => { const l = s.state.letters!.find(q => q.id === e.id)!, year = Math.floor((s.state.tick - 1) / (12 * MONTH)); if (e.state !== 'open') return; got[year] += Number(l.data!.pay ?? 0); points[year] += Number(l.data!.points ?? 0); s.apply({ type: 'answerLetter', id: l.id, accept: true }); if (l.task) l.state = 'done'; });
  run(s, 48 * MONTH); const wages = 12 * (WAGES.keeper + WAGES.groundskeeper); assert.ok(got[0] < wages && got.slice(1).every(v => v < wages * 0.75), `${got} against ${wages}`); assert.ok(points.every(v => v < 60), points.join());
});
test('a zoo that never runs out of money is offered something else', () => {
  const s = oneYard({ freeBuild: true }); run(s, 8 * DAY); s.state.counters.guestsLastMonth = 300;
  for (const { kind, found } of sensible(s as SimCore)) { for (const f of found) { const l = write(s as SimCore, kind, f); if (l.task) { assert.equal(l.data!.pay, undefined, kind); assert.doesNotMatch(l.gain, /^\$/, kind); } } }
  for (const k of ['no_papers', 'feed_surplus', 'garden_crate', 'fort_panels', 'department_store', 'peanut_vendor', 'cheap_month'] as const) assert.ok(!kinds(s).includes(k), k);
});
test('no post is delivered to a zoo that has lost its lease', () => {
  const s = oneYard({ scenario: { ...SANDBOX, setup: undefined, goals: [{ kind: 'rating', target: 99, label: 'R' }] } }); const l = send(s, 'two_benches'); say(s, l); s.state.outcome = 'lost'; run(s, 5 * MONTH); assert.equal(s.state.letters!.length, 1); assert.equal(l.state, 'taken'); ok(s, { type: 'continue' }); run(s, 2 * MONTH); assert.ok(s.state.letters!.length > 1);
});

test('letters are saved, and a loaded zoo gets the same post as one that was never put away', () => {
  const s = smallZoo({ money: 30000 }), p = new Careful(s, { most: 5 }); for (let m = 0; m < 5; m++) { p.month(); run(s, MONTH); } assert.ok(s.state.letters!.length >= 4); assert.ok(s.state.letters!.some(l => l.state !== 'lapsed' && l.state !== 'open'));
  const text = saveSim(s), t = loadSim(text); assert.equal(saveSim(t), text); for (const z of [s, t]) for (let m = 0; m < 3; m++) { answerPost(new Careful(z).b, true); run(z, MONTH); } assert.equal(saveSim(t), saveSim(s));
});
test('a save from before there was any mail loads, and the post starts', () => {
  const s = oneYard(); run(s, 3 * MONTH); const o = JSON.parse(saveSim(s)); delete o.rest.letters; delete o.rest.post; delete o.rest.books.pull.sum.press; delete o.rest.books.demand.press;
  const t = loadSim(JSON.stringify(o)); assert.deepEqual(t.state.letters, []); assert.equal(t.state.post, undefined); run(t, 2 * DAY); assert.equal(t.state.letters!.length, 0); run(t, 10 * DAY); assert.equal(t.state.letters!.length, 1); run(t, 20 * DAY); assert.doesNotMatch(t.state.messages.at(-1)!.text, /talking about the zoo/);
});
test('a letter that is no letter does not load', () => {
  const s = smallZoo({ money: 30000 }); quiet(s); const good = [send(s, 'two_benches'), send(s, 'retired_foreman')]; say(s, good[0]); const text = saveSim(s), r = dice(9), junk = [null, 'x', -1, 1e308, {}, [], '~n', '<b>', 'z'.repeat(9000), true, { length: 1e9 }];
  const load = (f: (l: Record<string, any>[]) => void) => { const o = JSON.parse(text); f(o.rest.letters); const t = loadSim(JSON.stringify(o)); run(t, 25); assert.deepEqual(audit(t), []); return t.state.letters!; };
  assert.equal(load(() => {}).length, 2); assert.equal(load(l => { l[0].kind = 'constructor'; }).length, 1); assert.equal(load(l => { l[1].id = l[0].id; }).length, 1); assert.equal(load(l => { delete l[0].task; }).length, 1); assert.equal(load(l => { l[1].task = l[0].task; }).length, 1);
  assert.equal(load(l => { l[0].body = 'One\u0000\u202e line\nof text'; })[0].body, 'One line of text'); for (const bad of [5, 'x', { a: 1 }, Array(5000).fill(7)]) { const o = JSON.parse(text); o.rest.letters = bad; assert.equal(loadSim(JSON.stringify(o)).state.letters!.length, 0); }
  for (let i = 0; i < 150; i++) load(l => { const one = r.of(l), at = r.next() < 0.6 ? one : r.of([one.data, one.task ?? one]), keys = Object.keys(at); if (keys.length) at[r.of(keys)] = r.of(junk); });
  for (let i = 0; i < 80; i++) { const o = JSON.parse(text), at = r.next() < 0.5 ? o.rest.post : r.of([o.rest.post.sent, o.rest.post.shed, o.rest.post.feed]); at[r.of([...Object.keys(at), 'x'])] = r.of(junk); const t = loadSim(JSON.stringify(o)); run(t, 25); assert.deepEqual(audit(t), []); }
});
test('answers of every sort leave a sound zoo', () => {
  const s = smallZoo({ money: 60000, allResearch: true }), r = dice(31), { x, y } = s.state.entrance; fence(s, x + 2, y - 27, 9, 7, 'chain_link'); let given = 0;
  for (let i = 0; i < 60; i++) {
    const all = sensible(s as SimCore), k = r.of(all); if (s.state.letters!.length < 200) s.state.letters!.push(write(s as SimCore, k.kind, r.of(k.found)));
    const l = r.of(s.state.letters!), o = s.apply({ type: 'answerLetter', id: r.next() < 0.1 ? r.of([NaN, -1, 0, 1e9]) : l.id, accept: r.next() < 0.85 }); if (o.ok) given++; else assert.ok(o.reason);
    run(s, 20 + r.int(60)); assert.deepEqual(audit(s).slice(0, 2), []); assert.ok(Math.abs(unexplained(s) - 60000) < 0.05);
  }
  assert.ok(given > 12, `${given}`); assert.equal(saveSim(loadSim(saveSim(s))), saveSim(s));
});
test('the post is no work for the machine', () => {
  const s = smallZoo({ money: 60000 }); run(s, MONTH); s.state.post = openingPost(); const t0 = performance.now(); for (let i = 0; i < 200; i++) { s.state.tick = Math.ceil(s.state.tick / DAY) * DAY; sensible(s as SimCore); tickLetters(s as SimCore); } const each = (performance.now() - t0) / 200; assert.ok(each < 5, `${each.toFixed(2)} ms`);
});
