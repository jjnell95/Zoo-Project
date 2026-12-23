import test from 'node:test';
import assert from 'node:assert/strict';
import { FORMER, PROP_IDS, SCENARIOS } from '../src/content/index.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import type { MonthStat, Sim } from '../src/core/types.ts';
import { box, dice } from './core-util.ts';
import { smallZoo } from './fixture-people.ts';
import { bigZoo } from './robust-bigzoo.ts';
import { audit } from './robust-util.ts';

const run = (s: Sim, n: number) => { for (let i = 0; i < n; i++) s.step(); };
const READABLE = /^(This save|This file|This is not)[^\n]{10,160}\.$/, readable = (e: unknown) => READABLE.test((e as Error).message);
type Json = Record<string, any>;
/** Every place in a parsed save, by path. */
function places(v: unknown, at: (string | number)[] = [], out: (string | number)[][] = []): (string | number)[][] {
  if (v && typeof v === 'object') for (const k of Object.keys(v)) { const p = [...at, k]; out.push(p); places((v as Json)[k], p, out); }
  return out;
}
const JUNK: (() => unknown)[] = [() => null, () => 'x', () => '<script>alert(1)</script>', () => -1, () => 0, () => 1e308, () => 2 ** 53, () => 0.5, () => '~n', () => '~i', () => '~u', () => [], () => ({}), () => true, () => [[[[1]]]], () => ({ length: 1e9 }), () => Array(3000).fill(7), () => '\u0000'.repeat(50)];

test('any one thing wrong in a save is refused in plain words or does no harm', () => {
  const s = smallZoo(); run(s, 700); s.apply({ type: 'barrier', edges: [s.state.exhibits[0].gate], barrier: null }); run(s, 25);
  const text = saveSim(s), all = places(JSON.parse(text)).filter(p => p.length < 9), r = dice(77);
  // Take as many from each corner of the file as there are, so the long lists do not crowd out the rest.
  const kinds = new Map<string, (string | number)[][]>();
  for (const p of all) { const k = p.slice(0, 2).join('.') + p.length; (kinds.get(k) ?? kinds.set(k, []).get(k)!).push(p); }
  let refused = 0, harmless = 0;
  for (let i = 0; i < 180; i++) {
    const o = JSON.parse(text) as Json, path = r.of(r.of([...kinds.values()])), last = path[path.length - 1], junk = r.of(JUNK)();
    let at = o; for (const k of path.slice(0, -1)) at = at[k];
    if (r.next() < 0.12) { if (Array.isArray(at)) at.splice(Number(last), 1); else delete at[last]; } else at[last] = junk;
    const what = `${path.join('.')} = ${JSON.stringify(junk)?.slice(0, 40)}`;
    let t: Sim;
    try { t = loadSim(JSON.stringify(o)); } catch (e) { assert.match((e as Error).message, READABLE, what); refused++; continue; }
    try { run(t, 22); } catch (e) { assert.fail(`${what} was let in and then: ${(e as Error).stack!.split('\n').slice(0, 3).join(' ')}`); }
    const bad = audit(t); assert.deepEqual(bad.slice(0, 2), [], what); harmless++;
  }
  assert.ok(refused > 40 && harmless > 15, `${refused} refused, ${harmless} harmless`);
});
test('giant lists, bottomless nesting and enormous files are turned away quickly', () => {
  const s = smallZoo(); run(s, 60); const text = saveSim(s), alter = (f: (o: Json) => void) => { const o = JSON.parse(text) as Json; f(o); return JSON.stringify(o); }, t0 = performance.now();
  const many = (k: string, n: number) => alter(o => { const row = o.lists[k].rows[0]; o.lists[k].rows = Array.from({ length: n }, () => row); });
  assert.throws(() => loadSim(many('animals', 12000)), /animals/); assert.throws(() => loadSim(many('guests', 5000)), /guests/); assert.throws(() => loadSim(many('exhibits', 9000)), /exhibits/);
  assert.throws(() => loadSim(alter(o => { o.lists.exhibits.rows[0] = o.lists.exhibits.rows[0].map((v: unknown) => (Array.isArray(v) && v.length ? Array.from({ length: 4e5 }, (_, i) => (i % 2 ? 4000 : 0)) : v)); })), readable);
  assert.throws(() => loadSim(text.replace('"rest":{', `"rest":{"deep":${'['.repeat(50000)}${']'.repeat(50000)},`)), readable);
  assert.throws(() => loadSim(' '.repeat(3e7) + text), readable);
  assert.ok(performance.now() - t0 < 4000);
});
test('names are only ever text, short and on one line', () => {
  const s = smallZoo(); run(s, 60); const evil = '<img src=x onerror=alert(1)>\u0000\u202e\n' + 'z'.repeat(900);
  s.state.animals[0].name = evil; s.state.exhibits[0].name = evil; s.state.staff[0].name = evil; s.state.zooName = evil; s.state.guests[0].name = evil;
  const t = loadSim(saveSim(s)); for (const n of [t.state.animals[0].name, t.state.exhibits[0].name, t.state.staff[0].name, t.state.zooName, t.state.guests[0].name]) { assert.ok(n.length > 0 && n.length <= 40, n); assert.doesNotMatch(n, /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/); }
  for (const name of [evil, ' ab '.repeat(20)]) { assert.ok(s.apply({ type: 'rename', ref: 'zoo', name }).ok); const u = loadSim(saveSim(s)); assert.equal(u.state.zooName, s.state.zooName, 'what rename allows, loading keeps'); }
});
test('ten years of a great zoo with thousands of plants is a small file', () => {
  const s = bigZoo(), w = s.state.world, r = dice(5); run(s, 900);
  const free = box(s, 2, 2, 60, 58).filter(t => !w.path[t] && !s.d.buildingAt[t]);
  s.apply({ type: 'prop', items: Array.from({ length: 24000 }, () => { const t = r.of(free); return { def: r.of(PROP_IDS), x: (t % w.w) + r.next(), y: Math.floor(t / w.w) + r.next() }; }) });
  assert.ok(s.state.props.length > 5000, `${s.state.props.length} plants`);
  const month = s.state.history[s.state.history.length - 1] as MonthStat; s.state.history = Array.from({ length: 120 }, (_, i) => ({ ...month, month: i, money: 12345.67 + i, rating: 71.23456789 + i / 1000, ledger: { ...month.ledger } }));
  for (const a of s.state.animals) a.welfareLog = Array.from({ length: 24 }, (_, i) => 71.3 + i / 10);
  s.state.tick += 118 * TICKS_PER_MONTH; const t0 = performance.now(), text = saveSim(s), t1 = performance.now(), t = loadSim(text), t2 = performance.now();
  assert.ok(text.length < 1.5e6, `${(text.length / 1024).toFixed(0)} KB`); assert.equal(saveSim(t), text); assert.deepEqual(audit(t), []);
  assert.ok(t1 - t0 < 600 && t2 - t1 < 2500, `${(t1 - t0).toFixed(0)} ms to save, ${(t2 - t1).toFixed(0)} to load`);
});
test('a game under way keeps the terms it was started on, whatever a later edition asks for', () => {
  const at = (id: string) => SCENARIOS.find(x => x.id === id)!, s = createSim({ scenario: at('tar_and_ice'), zooName: 'T' }), fresh = saveSim(s); assert.equal(loadSim(fresh).scenario, at('tar_and_ice'));
  // As the first edition left it: no mail, and not a word about terms. It gave four years, and the calendar here stands at the fortieth month.
  const old = (id: string, months: number) => { const o = JSON.parse(saveSim(createSim({ scenario: at(id), zooName: 'T' }))) as Json; delete o.rest.letters; delete o.rest.post; delete o.rest.terms; o.rest.startYear = 1962; o.rest.tick = months * TICKS_PER_MONTH - 10; return JSON.stringify(o); };
  const t = loadSim(old('tar_and_ice', 40)); assert.equal(t.scenario.deadlineMonths, 48); assert.equal(t.scenario.goals[3].label, 'Reach a zoo rating of 74'); assert.equal(t.scenario.goals[3].target, 74); run(t, 40); assert.equal(t.state.outcome, 'playing');
  const again = loadSim(saveSim(t)); assert.equal(again.scenario.deadlineMonths, 48); assert.equal(again.scenario.goals[3].target, 74); assert.equal(saveSim(again), saveSim(t));
  assert.equal(loadSim(old('no_fences', 3)).scenario.goals[2].label, 'Welcome 1,200 guests in a month'); assert.deepEqual(loadSim(old('pedigree', 3)).scenario.goals, FORMER.pedigree.goals);
  // Loading and saving again moves the calendar to Year 1, and must not move the goals with it.
  const third = loadSim(saveSim(loadSim(saveSim(loadSim(old('red_ink', 3)))))); assert.equal(third.state.startYear < 100, true); assert.deepEqual(third.scenario.goals.map(g => g.kind), FORMER.red_ink.goals.map(g => g.kind));
  for (const terms of [null, 5, { months: 'x', targets: [] }, { months: 3, targets: [1] }, { months: null, targets: [1, 2, 3, NaN] }]) { const o = JSON.parse(fresh) as Json; o.rest.terms = terms; assert.equal(loadSim(JSON.stringify(o)).scenario, at('tar_and_ice'), JSON.stringify(terms)); }
});
test('a zoo from before the rebuild keeps its animals and money, not its old news and mail', () => {
  const s = smallZoo(); run(s, 300); const o = JSON.parse(saveSim(s)) as Json, letter = (id: number, kind: string, state: string, more: Json = {}) => ({ id, kind, from: 'Somebody, county fair', title: 'A yard', body: 'Visitors pay $1.25 at the gate.', sent: 100, expires: 5000, yes: 'Yes', no: 'No', gain: '$40', state, ...more });
  o.rest.startYear = 1962; o.rest.letters = [letter(90001, 'reading_list', 'taken', { task: { label: 'Bring yard to 75', due: 9000, progress: 0.1 }, data: { species: 'zebra' } }), letter(90002, 'rival_swap', 'taken', { task: { label: 'Close an empty yard', due: 9000, progress: 0.1 }, data: { leaving: s.state.animals[0].id, species: 'lion', heads: 2, worth: 130 } }), letter(90003, 'no_papers', 'open')]; o.rest.nextId = 90010;
  o.lists.messages = { keys: [['id', 'tick', 'tone', 'text']], rows: [[0, 90004, 90, 'info', 'Visitors pay $1.25 at the gate.']] };
  const t = loadSim(JSON.stringify(o)), read = [...t.state.messages.map(m => m.text), ...t.state.letters!.flatMap(l => [l.from, l.title, l.body, l.gain, l.yes, l.no, l.task?.label ?? ''])].join(' | ');
  assert.equal(t.state.messages.length, 1); assert.match(t.state.messages[0].text, /^Welcome back!/); assert.deepEqual(t.state.letters!.map(l => l.id), [90002], 'the lions that were promised'); assert.match(t.state.letters![0].task!.label, /^Build an exhibit of about \d+ tiles for a pair of lions$/);
  assert.doesNotMatch(read, /yard|visitor|county|[{}]/i); assert.equal(t.state.money, s.state.money); assert.equal(t.state.animals.length, s.state.animals.length); assert.deepEqual(audit(t), []);
  // Once only: news from after that is kept.
  t.say('info', 'Hello.'); const again = loadSim(saveSim(t)); assert.equal(again.state.messages.length, 2); assert.equal(saveSim(again), saveSim(t)); run(again, 400);
});
test('a refused save leaves the running game alone', () => {
  const s = smallZoo(); run(s, 40); const before = saveSim(s); assert.throws(() => loadSim(before.replace('"rows":', '"rows":5,"r":'))); assert.equal(saveSim(s), before);
});
