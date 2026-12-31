// The shape of the game, held in place: how many people come, what the goals ask, and which ways of playing pay.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createSim } from '../src/sim/sim.ts';
import { fairPrice, goalProgress } from '../src/sim/economy.ts';
import { FREE_MAPS, freeMap, SANDBOX, SCENARIOS } from '../src/content/index.ts';
import { DAYS_PER_MONTH, TICKS_PER_DAY, TICKS_PER_MONTH, type Goal, type ScenarioDef, type Sim } from '../src/core/types.ts';
import { Careful, type Style } from './bots.ts';
import { Novice } from './bots-novice.ts';
import { STYLES } from './bots-styles.ts';
import { body, fence, land, ok } from './core-util.ts';

const scenario = (id: string) => SCENARIOS.find(x => x.id === id)!;
const heads = (s: Sim) => s.state.guests.reduce((n, g) => n + g.members.length, 0);
interface Player { month(): void }
/** Play on by the month. Returns the most people on the grounds at once in each month. */
function play(s: Sim, p: Player | null, months: number, each?: () => void): number[] {
  const most: number[] = [];
  for (let m = 0; m < months && s.state.outcome === 'playing'; m++) {
    p?.month(); let top = 0;
    for (let i = 0; i < TICKS_PER_MONTH; i++) { s.step(); top = Math.max(top, heads(s)); each?.(); }
    most.push(top);
  }
  return most;
}
const open = (o: { money?: number; style?: Style } = {}) => { const s = createSim({ scenario: SANDBOX, zooName: 'T', money: o.money ?? 16000 }); return { s, p: new Careful(s, o.style) }; };

test('guests come in numbers that suit the zoo, and never as a wall of people', () => {
  // June to August of the first year, for a zoo of one exhibit and a zoo of three.
  for (const [yards, lo, hi, crowd] of [[1, 110, 420, 200], [3, 300, 850, 340]] as const) {
    const { s, p } = open({ style: { most: yards } }), most = play(s, p, 5), summer = s.state.history.slice(2, 5).map(m => m.guests), paths = s.state.world.path.filter(v => v).length;
    for (const n of summer) assert.ok(n >= lo && n <= hi, `${yards} yards: ${summer.join(', ')} a month`);
    // The busiest moment hangs on the dice, by some 18 people either way, so it is taken over six rolls of them in the same zoo.
    const peaks = [Math.max(...most)];
    for (let k = 1; k < 6; k++) { const o = open({ style: { most: yards } }); o.s.state.rng = (o.s.state.rng + k * 7919) >>> 0; peaks.push(Math.max(...play(o.s, o.p, 5))); }
    assert.ok(peaks.reduce((a, b) => a + b, 0) / peaks.length <= crowd, `${yards} yards: at most ${peaks.join(', ')} people at once`);
    assert.ok(heads(s) / paths < 5, `${heads(s)} people on ${paths} tiles of path`);
  }
});
test('the bears on bare concrete are in a bad way until somebody builds', () => {
  const s = createSim({ scenario: scenario('the_pit'), zooName: 'T' }), happy: number[] = [];
  for (const a of s.state.animals) assert.ok(a.happiness < 40, a.name);
  play(s, null, 4, () => { happy.push(s.state.animals.reduce((n, a) => n + a.happiness, 0) / s.state.animals.length); });
  assert.ok(happy.slice(TICKS_PER_MONTH).reduce((a, b) => a + b, 0) / (happy.length - TICKS_PER_MONTH) < 58, 'bare concrete is no home for a bear'); assert.ok(s.state.exhibits.every(e => e.quality < 40));
});
const contest = (goals: Goal[]): ScenarioDef => ({ ...SANDBOX, id: 'contest', setup: undefined, goals });
test('an average has to hold for a month before it counts, and a slip starts it again', () => {
  const s = createSim({ scenario: contest([{ kind: 'composure', target: 75, label: 'Calm' }, { kind: 'rating', target: 99, label: 'Rating' }]), zooName: 'T', money: 1e6 });
  fence(s, 20, 20, 8, 8); const a = body(s, 'capybara', 24, 24), g = s.scenario.goals[0], day = (v: number, n = 1) => { for (let i = 0; i < n * TICKS_PER_DAY; i++) { a.composure = v; s.step(); } };
  day(90, 20); assert.deepEqual(goalProgress(s, g), { value: goalProgress(s, g).value, held: 20, done: false });
  day(74.4); assert.equal(goalProgress(s, g).held, 20, 'a slip of less than a point only stops the count');
  day(60); assert.equal(goalProgress(s, g).held, 0); day(90, DAYS_PER_MONTH - 1); assert.equal(s.state.goalsDone[0], false); day(90, 2); assert.equal(s.state.goalsDone[0], true);
});
test('a loan has a line of its own, and the lines add up to the change in cash', () => {
  const s = land({ allResearch: false, money: 5000 }), was = s.state.money; ok(s, { type: 'loan', amount: 3000 }); ok(s, { type: 'hire', role: 'vet', x: 20, y: 25 });
  play(s, null, 1); const m = s.state.history[0]; assert.equal(m.ledger.loan, 3000); assert.ok(m.income < 1000, 'borrowing is not income');
  assert.ok(Math.abs(Object.values(m.ledger).reduce((a, b) => a + b, 0) - (m.money - was)) < 0.02);
  ok(s, { type: 'loan', amount: -1000 }); play(s, null, 1); assert.equal(s.state.history[1].ledger.loan, -1000); assert.ok(s.state.history[1].expense < 400, 'repaying is not a bill');
});
test('the line at the end of the month names what really changed', () => {
  const said = (act: (s: Sim, p: Careful) => void) => { const { s, p } = open({ style: { most: 3 } }); play(s, p, 8); const n = s.state.messages.at(-1)!.id; act(s, p); for (let i = 0; i < 2 * TICKS_PER_MONTH; i++) s.step(); return s.state.messages.filter(m => m.id > n && /^(December|January): /.test(m.text)).map(m => m.text).join(' '); };
  assert.match(said(s => { ok(s, { type: 'setAdmission', price: fairPrice(s) * 2 }); }), /Guests think the ticket price is too high/);
  assert.match(said(s => { ok(s, { type: 'setOpen', building: s.state.buildings[0].id, open: false }); }), /The gate was closed for part of the month/);
  assert.match(said(s => { for (const a of [...s.state.animals].slice(0, -1)) s.state.animals.splice(s.state.animals.indexOf(a), 1); }), /There is less to see at your zoo/);
});
test('the first zoo is quick for a careful player, and a careless one gets there too', () => {
  const run = (f: (s: Sim) => Player) => { const s = createSim({ scenario: scenario('first_yard'), zooName: 'T' }); play(s, f(s), 36); return { won: s.state.outcome === 'won', months: Math.ceil(s.state.tick / TICKS_PER_MONTH) }; };
  const good = run(s => new Careful(s)), poor = run(s => new Novice(s)); assert.ok(good.won && good.months <= 8, `careful: ${good.months}`); assert.ok(poor.won && poor.months > good.months && poor.months <= 24, `novice: ${poor.months}`);
});
test('$500,000 is enough for six good exhibits and more in freeform, and nobody is rich for doing nothing', () => {
  const s = createSim({ scenario: freeMap(FREE_MAPS[0]), zooName: 'T' }), p = new Careful(s); assert.equal(s.state.money, 50000); let least = s.state.money;
  for (let m = 0; m < 6; m++) { play(s, p, 1); least = Math.min(least, s.state.money); }
  const good = s.state.exhibits.filter(e => s.d.animalsIn(e.id).length && e.quality >= 75); assert.ok(good.length >= 6, `${good.length} good exhibits`); assert.ok(least > 5000, `down to ${least.toFixed(0)}`); assert.ok(s.state.money < 50000, `${s.state.money.toFixed(0)} left after half a year of building`);
});
test('no trick beats running a decent zoo', () => {
  const worth = (style: Style) => { const { s, p } = open({ style }); play(s, p, 12); return s.state.history.reduce((n, m) => n + m.income - m.expense - (m.ledger.construction ?? 0) - (m.ledger.animals ?? 0), 0); };
  const fair = worth({}), dear = worth({ price: 3 }), free = worth({ price: 0 }); assert.ok(dear < fair * 0.6 - 200 && free < fair - 1500, `fair ${fair.toFixed(0)}, three times fair ${dear.toFixed(0)}, free ${free.toFixed(0)}`);
});
// Ten minutes of play, so only on request: BALANCE=1 npm test -- balance, or BALANCE=the_pit for one scenario.
for (const sc of SCENARIOS) test(`${sc.name}, played by three kinds of player`, { skip: !['1', sc.id].includes(process.env.BALANCE ?? '') }, () => {
  for (const kind of ['careful', 'novice', 'exploiter'] as const) {
    const s = createSim({ scenario: sc, zooName: 'T' }); let low = s.state.money, taken = 0, mail = 0;
    s.on('money', m => { if (m.delta > 0 && m.key !== 'loan' && m.key !== 'refunds') taken += m.delta; }); s.on('letter', e => { if (e.state === 'done') mail += Number(s.state.letters!.find(l => l.id === e.id)!.data!.pay ?? 0); });
    play(s, kind === 'careful' ? new Careful(s, STYLES[sc.id]) : new Novice(s, kind), sc.deadlineMonths ?? 48, () => { low = Math.min(low, s.state.money); });
    const won = s.state.outcome === 'won', months = Math.ceil(s.state.tick / TICKS_PER_MONTH), missed = sc.goals.filter((_, i) => !s.state.goalsDone[i]).map(g => g.label);
    console.log(`${sc.name}, ${kind}: ${won ? `won in ${months} of ${sc.deadlineMonths ?? 'any'}` : `not won by ${months}, missing ${missed.join(', ')}`}. Lowest cash ${low.toFixed(0)}, best month ${Math.max(...s.state.history.map(m => m.guests), s.state.counters.guestsThisMonth)}, ${(100 * mail / taken).toFixed(0)}% of the income by post`);
    // One map is one draw: over 42 maps of Bear Rescue a careful player needs anything from 2 to 12 months. So when this one was quick, four more have their say and the middle one counts.
    const quick = (sc.deadlineMonths ?? 0) * (sc.difficulty <= 2 ? 0.2 : 0.3), again = (n: number) => { const o = createSim({ scenario: { ...sc, seed: sc.seed + n }, zooName: 'T' }); play(o, new Careful(o, STYLES[sc.id]), sc.deadlineMonths ?? 48); return Math.ceil(o.state.tick / TICKS_PER_MONTH); };
    const typical = kind !== 'careful' || months >= quick ? months : [months, ...[1, 2, 3, 4].map(again)].sort((x, y) => x - y)[2];
    if (kind === 'careful') { assert.ok(won, `${sc.id}: ${missed.join(', ')}`); assert.ok(!sc.deadlineMonths || (typical >= quick && months <= sc.deadlineMonths * 0.9), `${sc.id}: ${months} of ${sc.deadlineMonths}`); assert.ok(mail < taken * 0.2, `${sc.id}: ${mail} of ${taken.toFixed(0)}`); }
    // Somebody careless still wins the tutorial and the scenarios for beginners. Packing small pens wins nothing.
    else if (kind === 'novice' && sc.difficulty <= 2) assert.ok(won, `${sc.id} is too hard for a beginner: ${missed.join(', ')}`); else if (kind === 'exploiter') assert.ok(!won, `${sc.id} falls to the ${kind}`);
  }
});
