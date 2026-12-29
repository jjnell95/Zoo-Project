// Things that went wrong without a sound: nothing failed, but the zoo did something other than what it told the player.
import test from 'node:test';
import assert from 'node:assert/strict';
import { debut } from '../src/core/marine.ts';
import { EVENT_LEAD } from '../src/core/events.ts';
import { BUILDINGS, SCENARIOS, SPECIES } from '../src/content/index.ts';
import { footprint } from '../src/core/grid.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH, type Staff } from '../src/core/types.ts';
import { newDesign } from '../src/content/zoo-design.ts';
import { tooMany } from '../src/sim/animals.ts';
import { customGame } from '../src/sim/designer.ts';
import { note } from '../src/sim/guest-day.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { monthsPlayed } from '../src/sim/goals.ts';
import { playOpening } from '../src/sim/opening.ts';
import { program } from '../src/sim/feedings.ts';
import { createSim, saveSim } from '../src/sim/sim.ts';
import { jobsFor } from '../src/sim/staff-jobs.ts';
import { gateTiles } from '../src/sim/staff-nav.ts';
import { study } from '../src/sim/paleontology.ts';
import { companions } from '../src/ui/habitat-chart.ts';
import { desk, withPage } from './fixture-dom.ts';
import { build, field, herd, hire, must, pave, smallZoo, yard } from './fixture-people.ts';
import { cove } from './show-ground.ts';

test('the Move button takes a show, its date, its till and its wear along, in one step', () => withPage(() => {
  const { s, b, e, pod } = cove(), custom = { ...debut(), title: 'Foam & fin', tank: e.id, cast: [pod[0].id] };
  must(s, { type: 'marineProgram', building: b.id, program: custom });
  must(s, { type: 'eventDates', dates: [{ building: b.id, next: s.state.tick + 900 }] });
  Object.assign(b, { income: 70, incomeLast: 50, used: 31, condition: 64 });
  const next = b.show!.next, before = saveSim(s), { x, y } = b, d = desk(s), { tools } = d;
  // One tile over, onto part of its own ground.
  tools.set({ kind: 'building', id: b.def, move: b.id }); tools.opts.rot = b.rot; tools.opts.rotSet = true;
  const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => s.preview({ type: 'building', from: b.id, def: b.def, x: x + dx, y: y + dy, rot: b.rot }).ok);
  assert.ok(spot, 'nowhere to go');
  const [fw, fd] = footprint(BUILDINGS[b.def], b.rot);
  d.point(x + spot[0] + fw / 2, y + spot[1] + fd / 2); tools.nudge(); tools.frame(0.1); assert.ok(tools.commit(), tools.readout.bad);
  const now = s.state.buildings.filter(q => q.def === b.def);
  assert.equal(now.length, 1); assert.notEqual(now[0].id, b.id);
  assert.deepEqual(now[0].program, custom); assert.equal(now[0].show!.next, next);
  assert.deepEqual([now[0].income, now[0].incomeLast, now[0].used, now[0].condition], [70, 50, 31, 64]);
  const after = saveSim(s);
  assert.ok(s.undo().ok); assert.ok(saveSim(s) === before);
  assert.ok(s.redo().ok); assert.ok(saveSim(s) === after);
  // And once more when the numbers have changed.
  assert.ok(s.undo().ok); hire(s, 'keeper'); assert.ok(s.redo().ok);
  assert.equal(s.state.buildings.filter(q => q.def === b.def).length, 1);
}));

test('a bench turns where it stands, for half its price', () => {
  const s = field(); pave(s, 20, 20, 5, 1); const b = build(s, 'bench', 22, 20, 0);
  must(s, { type: 'building', from: b.id, def: 'bench', x: 22, y: 20, rot: 1 });
  assert.deepEqual(s.state.buildings.filter(q => q.def === 'bench').map(q => [q.x, q.rot]), [[22, 1]]);
});

test('a show follows its tank when the tank is moved, there and back', () => {
  const { s, b, e, pod } = cove(), xs = e.tiles.map(t => t % s.state.world.w), ys = e.tiles.map(t => Math.floor(t / s.state.world.w));
  must(s, { type: 'marineProgram', building: b.id, program: { ...debut(), tank: e.id } });
  for (const a of [...pod, ...s.d.animalsIn(e.id)]) if (s.d.byId.animal(a.id)) must(s, { type: 'transferAnimal', id: a.id });
  const from = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1, exhibit: e.id }, w = s.state.world;
  let went = false;
  for (let y = 2; y < w.h - from.h - 2 && !went; y++) for (let x = 2; x < w.w - from.w - 2 && !went; x++) {
    if (Math.abs(x - from.x) < from.w && Math.abs(y - from.y) < from.h) continue;
    went = s.apply({ type: 'shift', from, part: 'exhibit', x, y, rot: 0 }).ok;
  }
  assert.ok(went, 'nowhere to put the tank');
  const tank = () => s.d.byId.building(b.id)!.program!.tank, moved = s.state.exhibits.find(q => q.tank)!;
  assert.notEqual(moved.id, e.id); assert.equal(tank(), moved.id);
  assert.ok(s.undo().ok); assert.equal(tank(), e.id);
  assert.ok(s.redo().ok); assert.equal(tank(), moved.id);
});

test('talks more often: the next one comes sooner, with time for a guide, and a booked date stays', () => {
  const s = smallZoo(), talk = build(s, 'encounter', s.state.entrance.x + 2, s.state.entrance.y - 10, 1), f = program(s, talk);
  s.state.tick = 3000;
  const day = TICKS_PER_DAY, set = (last: number, days: 7 | 14 | 30, next: number) => Object.assign(f, { last, days, next });
  set(3000 - 20 * day, 30, 3000 + 10 * day); must(s, { type: 'talkInterval', building: talk.id, days: 7 }); assert.equal(f.next, 3000 + EVENT_LEAD);
  set(3000 - 25 * day, 30, 3000 + 5 * day); must(s, { type: 'talkInterval', building: talk.id, days: 7 }); assert.equal(f.next, 3000 + 5 * day, 'never later than it was');
  set(2900, 14, 3777); must(s, { type: 'talkInterval', building: talk.id, days: 7 }); assert.equal(f.next, 3777, 'the player picked that date');
});

test('a restocked exhibit does not pay for the months it stood empty', () => {
  const s = field(), e = yard(s, 10, 10, 9, 9); hire(s, 'keeper', 9, 9);
  e.fedAt = 0;
  for (let i = 0; i < 2 * TICKS_PER_MONTH; i++) s.step();
  assert.equal(e.fedAt, undefined);
  herd(s, 'zebra', 13, 13, 4);
  while (e.fedAt === undefined && s.state.tick < 3 * TICKS_PER_MONTH) s.step();
  assert.ok(-s.state.ledger.feed! <= 4 * SPECIES.zebra.foodCost / 10 + 0.01, `paid ${-s.state.ledger.feed!}`);
});

test('a paleontologist whose exhibit is prehistoric no more studies the others', () => {
  const s = field(), a = yard(s, 10, 10, 8, 8), b = yard(s, 24, 10, 8, 8); pave(s, 10, 18, 24, 1);
  const old = herd(s, 'dodo', 13, 13, 2); herd(s, 'dodo', 27, 13, 2);
  const p = hire(s, 'paleontologist', 20, 18); must(s, { type: 'assign', staff: p.id, exhibits: [a.id] });
  assert.ok(jobsFor(s, p).every(j => j.id === a.id));
  for (const q of old) must(s, { type: 'transferAnimal', id: q.id }); herd(s, 'zebra', 13, 13, 2);
  const job = jobsFor(s, p).find(j => j.type === 'observe'); assert.equal(job?.id, b.id);
  p.task = { type: 'observe', id: b.id, tile: job!.tile }; assert.ok(study(s, p));
});

test('a dive the player asked for waits for the colleague who was there first', () => {
  const s = field(), e = yard(s, 10, 10, 9, 9, 'tank_glass'); herd(s, 'clownfish', 14, 14, 3);
  const gate = gateTiles(s, e).out, w = s.state.world.w, second = hire(s, 'aquarist', gate % w + 14, Math.floor(gate / w) + 3);
  e.food = 99; e.dirt = 0; must(s, { type: 'dive', exhibit: e.id });
  const asked = () => !!second.dive && second.task.type === 'dive';   // not some routine visit
  let first: Staff | undefined, met = false;
  for (let i = 0; i < 1500 && !(met && asked()); i++) {
    // The other one goes down just before the first gets to the ladder.
    if (!first && second.task.type === 'dive' && second.path.length < 5) {
      first = hire(s, 'aquarist', gate % w, Math.floor(gate / w)); first.task = { type: 'feed', id: e.id, tile: gate }; first.state = 'walk'; first.path = [];
    }
    s.step(); if (first?.dive && second.state !== 'walk') met = true;
  }
  assert.ok(met, 'they never met'); assert.ok(asked(), 'the request was forgotten');
});

test('counts are in people: a lookout counts who stood in it, and a line who waits', () => {
  const s = smallZoo({ staff: false }), { x, y } = s.state.entrance; s.state.rating = 90;
  const deck = (['viewing_blind', 'overlook_deck'] as const).flatMap(def => [y - 16, y - 28].flatMap(v => { const o = s.apply({ type: 'building', def, x: x + 2, y: v, rot: 1 }); return o.ok ? o.created! : []; }));
  let most = 0;
  for (let i = 0; i < 2500; i++) { s.step(); for (const b of s.state.buildings) most = Math.max(most, b.queue); }
  assert.ok(most > 9, `the longest line was ${most}`);
  assert.ok(deck.some(id => s.d.byId.building(id)!.used > 0), 'nobody was counted in a lookout');
});

test('a day out tells a lily pool from a bench', () => {
  const s = field(), g = spawnGroup(s)!, v = g.visit!; v.day = [];
  note(s, g, v, 'bench', 5, 'bench'); note(s, g, v, 'bench', 6, 'bench'); note(s, g, v, 'bench', 7, 'quiet_garden');
  assert.deepEqual(v.day!.map(m => [m[3], m[4]]), [['bench', 2], ['quiet_garden', 1]]);
});

test('no glass of any kind in the safari without fences', () => {
  const s = createSim({ scenario: SCENARIOS.find(q => q.id === 'no_fences')!, zooName: 'T', allResearch: true });
  for (const barrier of ['glass_wall', 'reinforced_glass'] as const) assert.match(s.preview({ type: 'barrier', edges: [400], barrier }).reason!, /does not allow/);
});

test('a month that has begun counts everywhere a win is told', () => {
  const s = field(); assert.equal(monthsPlayed(s), 1); s.state.tick = 4 * TICKS_PER_MONTH + 10; assert.equal(monthsPlayed(s), 5);
});

test('planning leaves nothing on the books of the opened zoo', () => {
  const d = newDesign(); d.size = 56; d.terrain = 'plain'; d.trees = d.hills = d.water = 0;
  const s = createSim(customGame(d, true)), e = yard(s, 10, 10, 9, 9);
  for (let i = 0; i < 3; i++) must(s, { type: 'transferAnimal', id: must(s, { type: 'buyAnimal', species: 'zebra', sex: 'm', x: 14, y: 14 }).created![0] });
  must(s, { type: 'buyAnimal', species: 'zebra', sex: 'm', x: 14, y: 14 });
  const open = playOpening(s).state;
  assert.deepEqual([open.sent, open.counters.transfers, open.conservation], [undefined, 0, 0]);
  assert.equal(open.exhibits.find(q => q.id === e.id)!.spent, 0);
});

test('a pair of octopuses is not too many, and three are', () => {
  assert.equal(SPECIES.octopus.groupMax, 1); assert.ok(2 < tooMany(SPECIES.octopus)); assert.ok(3 >= tooMany(SPECIES.octopus));
  assert.equal(tooMany(SPECIES.zebra), SPECIES.zebra.groupMax * 1.5);
});

test('company is suggested only where it can live', () => {
  const s = field(), land = yard(s, 10, 10, 10, 10), tank = yard(s, 26, 10, 10, 10, 'tank_glass');
  herd(s, 'sea_lion', 14, 14, 1); herd(s, 'sea_lion', 30, 14, 1);
  assert.ok(companions(s, tank.id, 'sea_lion').some(q => q.id === 'dolphin'));
  assert.ok(!companions(s, land.id, 'sea_lion').some(q => q.id === 'dolphin'));
});
