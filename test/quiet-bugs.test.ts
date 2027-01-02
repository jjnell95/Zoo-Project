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
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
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

test('putting a building down where it already stands is refused and costs nothing', () => {
  const s = field(); pave(s, 20, 20, 5, 1); const b = build(s, 'bench', 22, 20, 0), before = saveSim(s);
  const same = { type: 'building', from: b.id, def: 'bench', x: 22, y: 20, rot: 0 } as const;
  assert.equal(s.preview(same).reason, 'Already here and facing that way.');
  assert.ok(!s.apply(same).ok); assert.equal(saveSim(s), before);
  assert.ok(s.preview({ ...same, rot: 1 }).ok);
});

test('a moved building keeps its pins, gallery, sightings and lines, with either tool', () => {
  for (const tool of ['building', 'shift'] as const) {
    const s = field(); pave(s, 10, 20, 30, 1);
    const line = { wait: 40, count: 5, left: 1, full: 2, price: 3 }, { tick } = s.state;
    const given = {
      ranger_club: { pins: 12 }, predator_hide: { watch: { visitors: 31, species: 'lion', tick, display: true } },
      wildlife_studio: { gallery: [{ species: 'lion', name: 'Leo', tick, favorite: true }] },
      snack_kiosk: { lines: line, linesLast: { ...line, count: 9 }, toldShow: tick },
    } as const;
    for (const [def, had] of Object.entries(given)) {
      const b = Object.assign(build(s, def as keyof typeof given, 20, 16), structuredClone(had)), before = saveSim(s), [w, h] = footprint(BUILDINGS[b.def], b.rot);
      must(s, tool === 'building' ? { type: tool, from: b.id, def: b.def, x: 30, y: 16, rot: 0 } : { type: tool, from: { x: 20, y: 16, w, h }, part: 'built', x: 30, y: 16, rot: 0 });
      const now = s.state.buildings.find(q => q.def === def)!;
      assert.equal(now.x, 30); assert.notEqual(now.id, b.id);
      for (const [k, v] of Object.entries(had)) {
        assert.deepEqual(now[k as keyof typeof now], v, `${tool} ${def} ${k}`);
        if (typeof v === 'object') assert.notEqual(now[k as keyof typeof now], b[k as keyof typeof b]);
      }
      assert.ok(s.undo().ok); assert.ok(saveSim(s) === before);
      must(s, { type: 'removeBuilding', id: b.id });
    }
  }
});

test('undoing a move keeps the price, the takings and the closed sign from since then', () => {
  for (const tool of ['building', 'shift'] as const) {
    const s = field(); pave(s, 10, 20, 30, 1);
    const b = build(s, 'snack_kiosk', 20, 18), [w, h] = footprint(BUILDINGS[b.def], b.rot);
    Object.assign(b, { income: 90, incomeLast: 10 }); const before = saveSim(s);
    const go = () => must(s, tool === 'building' ? { type: tool, from: b.id, def: b.def, x: 30, y: 18, rot: 0 } : { type: tool, from: { x: 20, y: 18, w, h }, part: 'built', x: 30, y: 18, rot: 0 });
    go(); assert.ok(s.undo().ok); assert.ok(saveSim(s) === before); go();
    const kiosk = () => s.state.buildings.find(q => q.def === b.def)!, now = kiosk();
    must(s, { type: 'setPrice', building: now.id, price: 1.35 }); must(s, { type: 'setOpen', building: now.id, open: false });
    Object.assign(now, { income: 5, incomeLast: 95, used: 7 });
    assert.ok(s.undo().ok);
    const old = kiosk();
    assert.deepEqual([old.id, old.x, old.price, old.open, old.income, old.incomeLast, old.used], [b.id, 20, 1.35, false, 5, 95, 7], tool);
    assert.ok(s.redo().ok);
    assert.deepEqual([kiosk().x, kiosk().price, kiosk().open], [30, 1.35, false]);
  }
});

test('undoing the move of an exhibit keeps what was decided there since', () => {
  for (const flip of [false, true]) {
    const s = field(), e = yard(s, 10, 10, 6, 5), { id } = e, { spent } = e, before = saveSim(s);
    const go = () => must(s, { type: 'shift', from: { x: 10, y: 10, w: 6, h: 5 }, part: 'exhibit', x: 30, y: 12, rot: 1, flip });
    go(); assert.ok(s.undo().ok); assert.ok(saveSim(s) === before); go();
    const now = s.state.exhibits[0]; assert.notEqual(now.id, id);
    must(s, { type: 'rename', ref: { type: 'exhibit', id: now.id }, name: 'Lion Hill' });
    must(s, { type: 'viewPlan', exhibit: now.id, plan: { pace: 'quiet', side: 1 } });
    must(s, { type: 'planFor', exhibit: now.id, species: 'lion' });
    Object.assign(now, { food: 3, dirt: 20, donations: 8 });
    assert.ok(s.undo().ok);
    assert.equal(s.state.exhibits.length, 1);
    const old = s.state.exhibits[0];
    assert.deepEqual([old.id, old.name, old.food, old.dirt, old.donations, old.intended], [id, 'Lion Hill', 3, 20, 8, 'lion']);
    assert.equal(old.spent, spent);
    // East of the turned yard was its north side before. The mirrored yard had it there as well.
    assert.deepEqual(old.viewPlan, { pace: 'quiet', side: 0 });
    assert.ok(!s.state.ruins?.some(r => r.exhibit.id === now.id));
    const text = saveSim(s); assert.equal(saveSim(loadSim(text)), text);
    // The next exhibit over there is a new one, not a second Lion Hill.
    assert.notEqual(yard(s, 30, 12, 5, 6).name, 'Lion Hill');
  }
});

test('undoing the move of two neighbors, each partly onto the other, gives every one its own things back', () => {
  const s = field(); yard(s, 10, 10, 6, 5); yard(s, 16, 10, 6, 5);
  const ids = s.state.exhibits.map(e => e.id), at = (x: number) => s.d.byId.exhibit(s.d.exhibitAt[12 * s.state.world.w + x])!;
  must(s, { type: 'shift', from: { x: 10, y: 10, w: 12, h: 5 }, part: 'exhibit', x: 16, y: 10, rot: 0 });
  for (const [x, name] of [[18, 'West'], [24, 'East']] as const) must(s, { type: 'rename', ref: { type: 'exhibit', id: at(x).id }, name });
  at(18).donations = 1; at(24).donations = 2;
  assert.ok(s.undo().ok);
  assert.deepEqual([12, 18].map(x => [at(x).id, at(x).name, at(x).donations]), [[ids[0], 'West', 1], [ids[1], 'East', 2]]);
});

test('keepers stay with their own exhibit when two neighbors move, and a late undo keeps who was put there since', () => {
  const s = field({ freeBuild: true }); yard(s, 10, 10, 6, 5); yard(s, 16, 10, 6, 5);
  const [west, east] = s.state.exhibits.map(e => e.id), at = (x: number) => s.d.exhibitAt[12 * s.state.world.w + x];
  const [a, b, late, off] = [1, 2, 3, 4].map(() => hire(s, 'keeper')), given = (p: Staff) => s.d.byId.staff(p.id)!.assigned;
  const assign = (p: Staff, ...exhibits: number[]) => must(s, { type: 'assign', staff: p.id, exhibits });
  assign(a, west); assign(b, east); assign(off, west); const before = saveSim(s);
  const go = () => must(s, { type: 'shift', from: { x: 10, y: 10, w: 12, h: 5 }, part: 'exhibit', x: 16, y: 10, rot: 0 });
  go(); assert.deepEqual([given(a), given(b)], [[at(18)], [at(24)]]);
  assert.ok(s.undo().ok); assert.ok(saveSim(s) === before); go();
  assign(late, at(24)); assign(off);
  assert.ok(s.undo().ok);
  assert.deepEqual([a, b, late, off].map(given), [[west], [east], [east], []]);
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
