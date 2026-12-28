import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge, idx } from '../src/core/grid.ts';
import type { Sim } from '../src/core/types.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { wasteIn } from '../src/sim/waste.ts';
import { build, field, herd, hire, must, yard } from './fixture-people.ts';

// Isolate a single visit. No daily dirt, other consumption or decay.
function until(s: Sim, ready: () => boolean, limit = 240) {
  for (let i = 0; i < limit && !ready(); i++) { s.state.tick++; tickStaff(s); }
  assert.ok(ready(), 'expected keeper to reach the next stage of the visit');
}

test('a feeding spot moved while a keeper unloads receives exactly one delivery at the new spot', () => {
  const s = field(), w = s.state.world, e = yard(s, 8, 8, 20, 12);
  const [a] = herd(s, 'zebra', 21, 15, 1);
  a.hunger = 20;
  const worker = hire(s, 'keeper', 11, 11);
  const pin = (tile: number) => must(s, { type: 'feedingSpot', exhibit: e.id, tile });
  pin(idx(w, 11, 11));
  e.food = 0;
  until(s, () => worker.task.type === 'feed' && worker.state === 'work');
  pin(idx(w, 24, 16));
  until(s, () => e.food > 0);
  assert.equal(idx(w, Math.floor(worker.x), Math.floor(worker.y)), e.foodAt);
  assert.equal(worker.done, 1);
  for (let i = 0; i < 700 && a.hunger < 60; i++) s.step();
  assert.ok(a.hunger >= 60, 'the hungry resident found and ate the meal');
});

function cleaning() {
  const s = field(), e = yard(s, 8, 8, 20, 12);
  const [a] = herd(s, 'capybara', 12, 12, 1);
  const worker = hire(s, 'keeper', 11, 11);
  e.food = 15; e.dirt = 28;
  s.state.waste = [{ x: 11.5, y: 11.5, size: 1 }, { x: 24.5, y: 16.5, size: 1 }];
  until(s, () => worker.task.type === 'clean' && worker.state === 'work');
  return { s, e, a, worker };
}

test('a keeper switches directly to an emergency meal and returns for the last heap', () => {
  const { s, e, a, worker } = cleaning();
  e.food = 0; a.hunger = 10;
  until(s, () => wasteIn(s, e.id).length === 1);
  assert.equal(worker.task.type, 'feed');
  assert.equal(worker.task.id, e.id);
  until(s, () => e.food > 0);
  assert.equal(e.dirt, 14);
  until(s, () => wasteIn(s, e.id).length === 0);
  assert.equal(e.dirt, 0);
  assert.equal(worker.done, 2);
});

test('an unreachable rescue does not interrupt a keeper halfway through a cleanup', () => {
  const { s, e, worker } = cleaning();
  // A loose animal is surrounded by kiosks and cannot yet be picked up.
  for (const [x, y] of [[30, 29], [30, 31], [29, 30], [31, 30]]) build(s, 'snack_kiosk', x, y);
  const [loose] = herd(s, 'capybara', 30.5, 30.5, 1);
  loose.escaped = true; loose.home = e.id;
  until(s, () => wasteIn(s, e.id).length === 1);
  assert.equal(worker.task.type, 'clean');
  until(s, () => wasteIn(s, e.id).length === 0);
  assert.equal(e.dirt, 0);
});

test('a keeper skips a vanished heap and walks to the one still on dry ground', () => {
  const s = field(), w = s.state.world, e = yard(s, 8, 8, 20, 12);
  herd(s, 'zebra', 15, 10, 2);
  const worker = hire(s, 'keeper', 10, 11);
  e.food = 15; e.dirt = 28;
  s.state.waste = [{ x: 14.5, y: 11.5, size: 1 }, { x: 24.5, y: 16.5, size: 1 }];
  until(s, () => worker.task.type === 'clean' && worker.state === 'walk');
  must(s, { type: 'terrain', tiles: [idx(w, 14, 11)], terrain: 'fresh' });
  until(s, () => worker.task.type === 'clean' && worker.state === 'work');
  assert.equal(worker.task.tile, idx(w, 24, 16));
  until(s, () => e.dirt === 0);
});

test('a keeper can deliver and do a full cleanup from outside when a kiosk blocks the gate', () => {
  const s = field(), w = s.state.world, e = yard(s, 8, 8, 12, 12);
  herd(s, 'zebra', 13, 12, 2);
  must(s, { type: 'moveGate', exhibit: e.id, edge: hEdge(w, 11, 8) });
  build(s, 'snack_kiosk', 11, 7);
  const worker = hire(s, 'keeper', 10, 7);
  e.food = 0; e.dirt = 28;
  s.state.waste = [{ x: 10.5, y: 8.1, size: 1 }, { x: 17.5, y: 16.5, size: 1 }];
  until(s, () => worker.task.type === 'clean' && worker.state === 'work');
  assert.ok(worker.y < 8);
  assert.ok(worker.until - s.state.tick >= 25, 'a full cleanup takes longer than a single shovel');
  until(s, () => e.food > 0 && e.dirt === 0);
  assert.equal(wasteIn(s, e.id).length, 0);
  assert.equal(worker.done, 2);
});
