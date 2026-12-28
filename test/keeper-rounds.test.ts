import { test } from 'node:test';
import assert from 'node:assert/strict';
import { helpFor, jobsFor } from '../src/sim/staff-jobs.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { wasteIn } from '../src/sim/waste.ts';
import { field, herd, hire, must, yard } from './fixture-people.ts';

test('one dropping gets its own cleanup, including after a save during the walk', () => {
  const s = field(), e = yard(s, 8, 8, 12, 12);
  herd(s, 'zebra', 14, 12, 1);
  const k = hire(s, 'keeper', 12, 22);
  e.dirt = 14; e.food = 8;
  s.state.waste = [{ x: 12.5, y: 13.5, size: 1 }];
  assert.equal(helpFor(s, 'clean', e.id).state, 'soon');
  for (let i = 0; i < 16 && k.state !== 'walk'; i++) s.step();
  assert.equal(k.task.type, 'clean');
  const copy = loadSim(saveSim(s));
  for (let i = 0; i < 160 && !copy.state.staff[0].done; i++) copy.step();
  assert.equal(wasteIn(copy, e.id).length, 0);
  assert.equal(copy.state.staff[0].done, 1);
  assert.equal(helpFor(copy, 'clean', e.id).state, 'done');
});

for (const tank of [false, true]) test(`a resting ${tank ? 'marine biologist' : 'keeper'} notices an empty feeding spot within a day`, () => {
  const s = field(), e = yard(s, 8, 8, 10, 8, tank ? 'tank_glass' : 'moat');
  herd(s, tank ? 'clownfish' : 'zebra', 12, 12, 2);
  const k = hire(s, tank ? 'aquarist' : 'keeper', 12, 7);
  must(s, {type:'assign', staff:k.id, exhibits:[e.id]});
  k.until = s.state.tick + 70;
  e.food = 0;
  for (let i = 0; i < 20; i++) s.step();
  assert.equal(k.task.type, 'feed');
  assert.equal(k.task.id, e.id);
  for (let i = 0; i < 220 && !e.food; i++) s.step();
  assert.ok(e.food > 0);
  assert.equal(helpFor(s, 'feed', e.id).state, 'done');
});

test('distance cannot leave a hungry herd behind routine top-ups, even with a well-fed herd mate', () => {
  const s = field({size:[112,112]}), near = yard(s, 8, 8, 10, 8), far = yard(s, 88, 80, 10, 8);
  herd(s, 'zebra', 12, 12, 2);
  const group = herd(s, 'zebra', 92, 84, 4);
  for (const a of s.state.animals) a.hunger = 95;
  group[0].hunger = 12;
  const k = hire(s, 'keeper', 12, 7);
  near.food = 2; far.food = 0;
  assert.equal(jobsFor(s,k)[0].id, far.id);
  for (let i = 0; i < 12; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(k.task.id, far.id);
  assert.equal(k.task.type, 'feed');
});

test('a free keeper near the exhibit gets the delivery when another keeper checks first', () => {
  const s = field(), e = yard(s, 8, 8, 10, 8);
  herd(s, 'zebra', 12, 12, 2);
  const far = hire(s, 'keeper', 42, 37), local = hire(s, 'keeper', 12, 7);
  e.food = 0; far.until = 0; local.until = 70;
  s.state.tick = (3 - far.id % 4 + 4) % 4;
  s.step();
  assert.equal(local.task.type, 'feed');
  assert.equal(local.task.id, e.id);
  assert.equal(far.task.type, 'none');
  for (let i = 0; i < 180 && e.food === 0; i++) s.step();
  assert.ok(e.food > 0);
  assert.equal(local.done, 1);
});

test('a biologist cleans an overdue tank from its rim without delaying the next job for a long dive', () => {
  const s = field(), e = yard(s, 8, 8, 12, 10, 'tank_glass');
  herd(s, 'clownfish', 12, 12, 3);
  const k = hire(s, 'aquarist', 12, 7);
  e.dirt = 65; e.food = 20; e.waterQuality = 100;
  for (let i = 0; i < 180 && !k.done; i++) {
    s.state.tick++; tickStaff(s);
    assert.equal(!!k.dive, false);
  }
  assert.equal(k.done, 1);
  assert.equal(e.dirt, 0);
  assert.equal(helpFor(s, 'clean', e.id).state, 'done');
});
