import test from 'node:test';
import assert from 'node:assert/strict';
import { build, field, herd, hire, must, pave, yard } from './fixture-people.ts';
import { decide, spawnGroup } from '../src/sim/guests.ts';
import { FEEDING_LENGTH, nearestExhibit, program } from '../src/sim/feedings.ts';
import { doorTile } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';

function advance(sim: ReturnType<typeof field>, ticks: number) { for (let i = 0; i < ticks; i++) sim.step(); }

function park() {
  const sim = field(), { x, y } = sim.state.entrance;
  pave(sim, x - 1, y - 22, 3, 23);
  const e = yard(sim, x - 11, y - 11, 9, 8, 'moat', 'savanna');
  const residents = herd(sim, 'zebra', x - 6, y - 7, 3);
  const talk = build(sim, 'encounter', x + 2, y - 6, 1);
  const f = program(sim, talk);
  e.food = 9; e.foodAt = (y - 7) * sim.state.world.w + x - 6;
  return { sim, x, y, talk, f, e, residents };
}

test('talk requires a connected view, animals and a guide in position', () => {
  const { sim, x, y, talk, f, e } = park();
  assert.equal(nearestExhibit(sim, talk), e.id);
  const far = build(sim, 'encounter', x + 2, y - 22, 1);
  assert.equal(nearestExhibit(sim, far), 0);
  assert.equal(sim.apply({ type: 'talkInterval', building: sim.state.buildings[0].id, days: 7 }).ok, false);
  must(sim, { type: 'talkInterval', building: talk.id, days: 7 });
  const first = f.next;
  advance(sim, first + 1);
  assert.equal(f.next, first + 7 * TICKS_PER_DAY);
  assert.equal(f.sessions, 0);
  assert.equal(f.until, 0);
  must(sim, { type: 'bulldoze', tiles: [-1, 0, 1].map(i => (y - 2) * sim.state.world.w + x + i), what: 'paths' });
  assert.equal(nearestExhibit(sim, talk), 0);
});

function audience() {
  const p = park(), { sim, x, y, f, talk } = p;
  const guide = hire(sim, 'educator', x, y - 3);
  advance(sim, f.next - 34);
  assert.equal(f.guide, guide.id);
  const g = spawnGroup(sim)!;
  Object.assign(g, { state: 'walk', energy: 100, learning: 0, thirst: 90, hunger: 90, bladder: 90 });
  g.visit!.plan = f.next + 300;
  decide(sim, g, g.visit!);
  assert.equal(g.goal.id, talk.id);
  advance(sim, 33);
  assert.equal(g.visit!.feeding, f.next);
  assert.equal(g.state, 'use');
  return { ...p, guide, g };
}

test('a guide walks to the station, a guest stays for the lesson and a scheduled feeding survives saving', () => {
  const { sim, f, talk, residents, g, e } = audience();
  const first = f.next;
  for (const a of residents) { a.hunger = 94; a.act = 'idle'; a.plan = null; a.composure = 90; }
  const star = residents[0]; star.hunger = 61;
  must(sim, { type: 'talkInterval', building: talk.id, days: 7 });
  const before = e.food;
  advance(sim, 4);
  assert.equal(f.animal, star.id);
  assert.equal(f.until, first + FEEDING_LENGTH);
  const reload = loadSim(saveSim(sim));
  assert.equal(reload.d.byId.group(g.id)!.visit?.feeding, first);
  for (const s of [sim, reload]) {
    advance(s, first + FEEDING_LENGTH - s.state.tick);
    const b = s.d.byId.building(talk.id)!, a = s.d.byId.animal(star.id)!, guest = s.d.byId.group(g.id)!;
    assert.equal(b.feeding!.sessions, 1);
    assert.equal(b.feeding!.next, first + 7 * TICKS_PER_DAY);
    assert.ok(b.used >= g.members.length);
    assert.ok(guest.learning >= 28);
    assert.ok(guest.comments?.some(c => c.animal === a.id && c.exhibit === e.id));
    assert.ok((a.ateAt ?? 0) >= first);
    assert.ok(s.d.byId.exhibit(e.id)!.food < before);
    assert.equal(a.offeredUntil, undefined);
    must(s, { type: 'talkInterval', building: b.id, days: 30 });
    assert.equal(b.feeding!.next, first + 30 * TICKS_PER_DAY);
  }
});

test('sleeping animals can skip a feeding and a closed station gives no credit', () => {
  const { sim, f, talk, residents, g } = audience();
  for (const a of residents) { a.act = 'sleep'; a.plan = null; a.hunger = 77; a.actUntil = f.next + 90; }
  advance(sim, 4);
  assert.equal(f.animal, 0);
  assert.ok(residents.every(a => !a.offeredUntil && a.act === 'sleep'));
  must(sim, { type: 'setOpen', building: talk.id, open: false });
  sim.step();
  assert.equal(f.until, 0);
  assert.equal(f.sessions, 0);
  assert.equal(talk.used, 0);
  assert.equal(g.learning, 0);
  assert.equal(g.visit?.feeding, undefined);
});

test('sponsorship credits one exhibit and one ledger line only after a real visit', () => {
  const { sim, x, y, e, residents } = park(), st = sim.state;
  const booth = build(sim, 'sponsor', x + 2, y - 3, 1);
  const tile = doorTile(sim, booth);
  let receipt = false;
  for (let i = 0; i < 30 && !receipt; i++) {
    const g = spawnGroup(sim)!;
    Object.assign(g, { state: 'walk', x: x + 1.5, y: y - 2.5, goal: { type: 'building', id: booth.id, tile }, path: [],
      hunger: 90, thirst: 90, energy: 90, bladder: 90, money: 14, spent: 0, mood: 90 });
    g.visit!.at = tile;
    g.visit!.parties = 3;
    if (i) { g.seen = ['zebra']; g.visited = [e.id]; g.loves = ['zebra']; }
    sim.step();
    if (!i) assert.equal(booth.income, 0);
    if (g.spent === 0) continue;
    assert.equal(st.ledger.donations, g.spent * 3);
    assert.equal(st.ledger.shops ?? 0, 0);
    assert.equal(e.donations, g.spent * 3);
    assert.equal(booth.income, e.donations);
    assert.equal(st.counters.donations, e.donations);
    assert.equal(g.comments?.at(-1)?.exhibit, e.id);
    assert.equal(g.comments?.at(-1)?.animal, residents[0].id);
    receipt = true;
  }
  assert.ok(receipt);
});
