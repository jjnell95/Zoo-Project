import test from 'node:test'; import assert from 'node:assert/strict';
import { land, ok, fence, body, hash, box, dice } from './core-util.ts';
import { smallZoo } from './core-zoo.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { arrivalRate, byChance, calendar, fairPrice, goalProgress, monthlyBills, priceFactor, season } from '../src/sim/economy.ts';
import { SANDBOX, SCENARIOS } from '../src/content/index.ts';
import { TICKS_PER_MONTH, type Goal, type ScenarioDef, type Sim } from '../src/core/types.ts';

const run = (s: Sim, n: number) => { for (let i = 0; i < n; i++) s.step(); };
const months = (s: Sim, n: number) => run(s, n * TICKS_PER_MONTH);
/** Every number anywhere in the state is a real one. */
function sound(v: unknown, path = 'state'): void {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), `${path} is ${v}`);
  else if (Array.isArray(v)) v.forEach((x, i) => sound(x, `${path}[${i}]`));
  else if (v && typeof v === 'object' && !(v instanceof Uint8Array)) for (const [k, x] of Object.entries(v)) sound(x, `${path}.${k}`);
}

test('every scenario lays out what it asks for, on land that joins the gate', () => {
  for (const sc of [...SCENARIOS, SANDBOX]) {
    const s = createSim({ scenario: sc, zooName: 'T' }); assert.deepEqual(setupIssues(s), [], sc.id); sound(s.state);
    assert.equal(s.state.money, sc.money, `${sc.id} is charged nothing for its opening zoo`); assert.deepEqual(s.state.ledger, {}); assert.equal(s.canUndo(), false);
    const w = s.state.world, { x, y } = s.state.entrance; assert.ok(w.path[y * w.w + x]);
    for (let j = 0; j <= w.h; j++) for (let i = 0; i <= w.w; i++) { const h = w.heights[j * (w.w + 1) + i]; if (i) assert.ok(Math.abs(h - w.heights[j * (w.w + 1) + i - 1]) <= 2); if (j) assert.ok(Math.abs(h - w.heights[(j - 1) * (w.w + 1) + i]) <= 2); }
    run(s, 60); sound(s.state);
  }
});
test('the same seed gives the same zoo', () => { const a = smallZoo(), b = smallZoo(); run(a, 900); run(b, 900); assert.equal(hash(a), hash(b)); assert.notEqual(hash(a), hash(smallZoo({ seed: 5 }))); });
test('a save loads to the same game and plays on identically', () => {
  for (const at of [1, 137, 2400, 7013]) {
    const s = smallZoo(); run(s, at); const text = saveSim(s), t = loadSim(text); assert.equal(saveSim(t), text, `round trip at ${at}`);
    for (let k = 0; k < 4; k++) { run(s, 500); run(t, 500); assert.equal(saveSim(t), saveSim(s), `${at} plus ${(k + 1) * 500}`); }
  }
});
test('a save of every scenario replays, building included', () => {
  for (const sc of SCENARIOS) { const s = createSim({ scenario: sc, zooName: 'T' }); run(s, 300); const t = loadSim(saveSim(s)); for (const z of [s, t]) { z.apply({ type: 'building', def: 'snack_kiosk', x: 20, y: 22, rot: 0 }); run(z, 700); } assert.equal(saveSim(t), saveSim(s), sc.id); }
});
test('loading refuses nonsense in plain words and forgives what is only out of date', () => {
  for (const [bad, why] of [['', /cannot be|can be opened/], ['{}', /This is not a .* save/], ['[1,2]', /This is not a .* save/], ['null', /This is not a .* save/]] as const) assert.throws(() => loadSim(bad), why);
  const s = smallZoo(); run(s, 200); const text = saveSim(s);
  assert.throws(() => loadSim(text.slice(0, -40)), /cut short/);
  const alter = (f: (o: any) => void) => { const o = JSON.parse(text); f(o); return JSON.stringify(o); };
  assert.throws(() => loadSim(alter(o => { o.v = 9; })), /newer version/); assert.throws(() => loadSim(alter(o => { o.world.terrain = 'rAAAA'; })), /damaged/); assert.throws(() => loadSim(alter(o => { delete o.lists.animals; })), /damaged/);
  assert.throws(() => loadSim(alter(o => { o.world.w = 1e6; })), /damaged/);
  const old = loadSim(alter(o => {
    const cell = (l: any, key: string) => l.keys[0].indexOf(key) + 1;
    o.lists.props.rows[0][cell(o.lists.props, 'def')] = 'triffid'; o.lists.buildings.rows[2][cell(o.lists.buildings, 'def')] = 'ghost_train'; o.lists.animals.rows[0][cell(o.lists.animals, 'species')] = 'missing_species_for_test';
    o.rest.research.done.push('alchemy'); o.rest.research.queue.push('alchemy'); delete o.rest.books; o.rest.scenario = 'gone';
  }));
  assert.equal(old.state.animals.length, s.state.animals.length - 1); assert.equal(old.state.buildings.length, s.state.buildings.length - 1); assert.ok(!old.state.research.done.includes('alchemy')); assert.equal(old.scenario.id, 'sandbox'); run(old, 1300); sound(old.state);
});
test('three years in a small zoo: no bad numbers, books that balance, nothing alive with a dead id', () => {
  const s = smallZoo(); let flow = 0; const start = s.state.money; s.on('money', e => { flow += e.delta; }); let closing = start;
  s.on('month', m => {
    const sum = Object.values(m.ledger).reduce((a, b) => a + b, 0), spent = m.month === 0 ? 0 : closing; closing = m.money;
    assert.ok(Math.abs(m.income - m.expense - sum) < 0.02); if (m.month) assert.ok(Math.abs(m.money - spent - sum) < 0.02, `month ${m.month}: ledger ${sum}, money moved ${m.money - spent}`);
  });
  for (let m = 0; m < 36; m++) { months(s, 1); sound(s.state); for (const a of s.state.animals) assert.ok(a.exhibit === 0 ? true : s.d.byId.exhibit(a.exhibit), a.name); }
  assert.ok(Math.abs(start + flow - s.state.money) < 0.01); assert.equal(s.state.history.length, 36); assert.ok(s.state.messages.length <= 160);
  const last = s.state.history.at(-1)!; assert.ok(last.guests > 200 && last.guests < 1400, `${last.guests} guests`); assert.ok(last.rating > 30 && last.rating < 75, `rating ${last.rating}`);
  assert.ok(s.state.research.done.includes('souvenirs'));
});
test('an empty zoo runs for a year without complaint', () => { const s = land({ allResearch: false }); months(s, 12); sound(s.state); assert.ok(s.state.rating < 25); assert.ok(s.state.history.every(m => m.guests < 200)); });
test('demand falls as the price climbs, without cliffs', () => {
  const s = smallZoo(); run(s, 40); const fair = fairPrice(s); let last = Infinity;
  for (let p = 0; p <= 4 * fair; p += fair / 40) { s.state.admission = p; const r = arrivalRate(s); assert.ok(r <= last + 1e-9 && r >= 0); assert.ok(last === Infinity || last - r < 0.4); last = r; }
  assert.ok(priceFactor(fair, fair) === 1 && priceFactor(2 * fair, fair) < 0.4);
  s.state.admission = fair; const open = arrivalRate(s); s.apply({ type: 'setMarketing', level: 3 }); assert.ok(Math.abs(arrivalRate(s) / open - 1.4) < 1e-9); s.apply({ type: 'setOpen', building: s.state.buildings[0].id, open: false }); assert.equal(arrivalRate(s), 0);
});
test('the calendar turns over in January', () => {
  const s = land(); assert.deepEqual(calendar(s), { year: 1, month: 3, day: 1, monthsElapsed: 0 }); assert.equal(season(s), 'spring');
  s.state.tick = 9 * TICKS_PER_MONTH; assert.deepEqual(calendar(s), { year: 2, month: 0, day: 1, monthsElapsed: 9 }); assert.equal(season(s), 'winter'); s.state.tick--; assert.deepEqual(calendar(s), { year: 1, month: 11, day: 30, monthsElapsed: 8 });
  s.state.startYear = 1964; assert.equal(calendar(s).year, 3, 'a save that counted real years is shown from Year 1');
});
test('bills: wages, upkeep, marketing, research and interest are what the panel says', () => {
  const s = land({ allResearch: false, money: 50000 }); ok(s, { type: 'building', def: 'research_lab', x: 20, y: 20, rot: 0 }); ok(s, { type: 'hire', role: 'vet', x: 20, y: 25 }); ok(s, { type: 'loan', amount: 5000 }); ok(s, { type: 'setMarketing', level: 2 }); ok(s, { type: 'setResearchBudget', level: 2 }); ok(s, { type: 'research', node: 'open_ocean' });
  let bill: Sim['state']['ledger'] = {}; s.on('month', m => { bill = m.ledger; }); months(s, 1);
  assert.deepEqual([bill.wages, bill.upkeep, bill.marketing, bill.research, bill.interest], [-220, -120, -300, -600, -50]);
  assert.deepEqual(s.state.research.done, ['saltwater']); assert.ok(Math.abs(s.state.research.progress - (22 * 1.25 - 15)) < 1e-6); assert.equal(s.state.research.active, 'kelp_forest');
});
test('expeditions bring back something close to the average, and stop at whole', () => {
  const s = land(); s.state.fossils = {}; ok(s, { type: 'building', def: 'paleo_lab', x: 20, y: 20, rot: 0 }); let found = 0, trips = 0; s.on('expedition', e => { found += e.found.mammoth ?? 0; trips++; });
  assert.match(s.canBuy('mammoth').reason!, /Send a dig team/); ok(s, { type: 'expedition', site: 'berezovka' }); assert.match(s.apply({ type: 'expedition', site: 'berezovka' }).reason!, /already at/); assert.match(s.apply({ type: 'expedition', site: 'lujan' }).reason!, /dig team is busy/);
  months(s, 3); assert.equal(trips, 1); assert.ok(found >= 31 && found <= 65); assert.match(s.canBuy('mammoth').reason!, /% complete/);
  for (let i = 0; i < 3; i++) { ok(s, { type: 'expedition', site: 'berezovka' }); months(s, 3); } assert.equal(s.state.fossils.mammoth, 100); assert.ok(s.canBuy('mammoth').ok);
});
const contest = (goals: Goal[], x: Partial<ScenarioDef> = {}): ScenarioDef => ({ ...SANDBOX, id: 'contest', money: 25000, setup: undefined, goals, ...x });
test('winning, losing and playing on', () => {
  const rich = createSim({ scenario: contest([{ kind: 'money', target: 100, label: 'Have $100' }, { kind: 'no_loan', target: 1, label: 'No loan' }]), zooName: 'T' }), seen: string[] = []; rich.on('goal', e => seen.push(`goal ${e.index}`)); rich.on('outcome', e => seen.push(e.outcome));
  months(rich, 1); assert.deepEqual(seen, ['goal 0', 'goal 1', 'won']); assert.equal(rich.state.outcome, 'won'); ok(rich, { type: 'continue' }); assert.equal(rich.state.outcome, 'continued'); months(rich, 1); assert.equal(seen.length, 3);
  const late = createSim({ scenario: contest([{ kind: 'rating', target: 99, label: 'Rating' }], { deadlineMonths: 2 }), zooName: 'T' }); months(late, 1); assert.equal(late.state.outcome, 'playing'); months(late, 1); assert.equal(late.state.outcome, 'lost');
  const broke = createSim({ scenario: contest([{ kind: 'rating', target: 99, label: 'Rating' }]), zooName: 'T' }); ok(broke, { type: 'loan', amount: 1e9 }); broke.state.money = -5000; months(broke, 1); assert.equal(broke.state.outcome, 'playing'); assert.ok(broke.state.messages.some(m => /One more month like this/.test(m.text))); months(broke, 1); assert.equal(broke.state.outcome, 'lost');
  const lent = createSim({ scenario: contest([{ kind: 'rating', target: 99, label: 'Rating' }]), zooName: 'T' }); lent.state.money = -5000; months(lent, 3); assert.equal(lent.state.outcome, 'playing', 'with credit left the bank waits');
  const sunk = createSim({ scenario: contest([{ kind: 'rating', target: 99, label: 'Rating' }]), zooName: 'T' }); sunk.state.money = -15000; months(sunk, 2); assert.equal(sunk.state.outcome, 'lost', 'but not when the credit would not cover it');
});
test('the debt warning never tells anyone to close a building, which saves no upkeep', () => {
  const s = smallZoo(), before = monthlyBills(s).upkeep;
  for (const b of s.state.buildings) s.apply({ type: 'setOpen', building: b.id, open: false });
  assert.ok(s.state.buildings.some(b => !b.open)); assert.equal(monthlyBills(s).upkeep, before);
  s.state.sandbox = true; s.state.freeBuild = false; s.state.money = -50000; months(s, 1);
  const told = s.state.messages.find(m => /is more than .* in debt/.test(m.text)); assert.ok(told); assert.doesNotMatch(told.text, /close/i);
});
test('goals measure what they say', () => {
  const s = land(); fence(s, 10, 10, 6, 6); fence(s, 20, 10, 6, 6); for (const [x, sp] of [[12, 'zebra'], [13, 'zebra'], [22, 'lion']] as const) body(s, sp, x + 0.5, 12.5); s.state.exhibits[0].quality = 80; s.state.exhibits[1].quality = 60;
  const at = (g: Partial<Goal>) => goalProgress(s, { target: 1, label: '', kind: 'rating', ...g });
  assert.equal(at({ kind: 'species_count' }).value, 2); assert.deepEqual(at({ kind: 'have_species', species: 'zebra', target: 2, count: 2 }), { value: 2, done: true }); assert.deepEqual(at({ kind: 'have_species', species: 'lion', target: 2, count: 2 }), { value: 1, done: false });
  assert.equal(at({ kind: 'exhibit_quality', target: 75 }).value, 60); assert.equal(at({ kind: 'exhibit_quality', target: 75, count: 1 }).value, 80); assert.equal(at({ kind: 'animal_happiness' }).value, 80); assert.equal(land().state.animals.length, 0); assert.equal(goalProgress(land(), { kind: 'exhibit_quality', target: 75, label: '' }).value, 0);
});
test('a month of random building in a running zoo keeps every invariant', () => {
  const s = smallZoo({ allResearch: true, money: 200000 }), r = dice(42), w = s.state.world;
  for (let i = 0; i < 260; i++) {
    const x = 3 + r.int(44), y = 3 + r.int(44), tiles = box(s, x, y, 1 + r.int(5), 1 + r.int(5));
    switch (r.int(6)) {
      case 0: s.apply({ type: 'bulldoze', tiles }); break;
      case 1: s.apply({ type: 'barrier', edges: [r.int(w.barrier.length), r.int(w.barrier.length)], barrier: null }); break;
      case 2: s.apply({ type: 'path', tiles, path: r.next() < 0.4 ? null : 'gravel' }); break;
      case 3: try { fence(s, x, y, 4, 4, r.of(['split_rail', 'tank_glass', 'moat'] as const)); } catch { /* refused */ } break;
      case 4: s.undo(); break;
      default: s.apply({ type: 'buyAnimal', species: r.of(['zebra', 'sea_lion', 'lion'] as const), sex: r.of(['m', 'f'] as const), x: x + 0.5, y: y + 0.5 });
    }
    run(s, 12); sound(s.state); for (const e of s.state.exhibits) { assert.ok(e.tiles.every(t => s.d.exhibitAt[t] === e.id)); assert.ok(e.gate >= 0 && w.barrier[e.gate] > 0, `${e.name} has a gate in a real fence`); assert.ok(e.tiles.includes(e.foodAt)); }
  }
  const t = loadSim(saveSim(s)); run(s, 600); run(t, 600); assert.equal(saveSim(t), saveSim(s));
});
test('the month line names a cause only when one was measured, and never the weather, which keeps nobody away from the gate', () => {
  const s = smallZoo({ seed: 37 }), lines: string[] = []; s.on('message', m => { if (/than last month\./.test(m.text)) lines.push(m.text); }); months(s, 12);
  assert.ok(lines.length >= 2, `${lines.length} lines about attendance in a year`); for (const l of lines) assert.match(l, /^[A-Z][a-z]+: [\d,]+ guests? came, [\d,]+ (more|fewer) than last month\. [A-Z][^.]*\.( About \$[\d,.]+ would be fair\.)?$/);
  for (const l of lines) assert.doesNotMatch(l, /weather/i);
  assert.equal(byChance(true), 'Some months are just busier.'); assert.equal(byChance(false), 'Some months are just quieter.');
});
