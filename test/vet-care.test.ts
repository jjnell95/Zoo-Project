import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge } from '../src/core/grid.ts';
import { TICKS_PER_DAY, type Sim } from '../src/core/types.ts';
import { jobsFor } from '../src/sim/staff-jobs.ts';
import { gateTiles } from '../src/sim/staff-nav.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { build, field, herd, hire, must, yard } from './fixture-people.ts';

// Keep patient health and positions fixed while measuring response and travel times.
function advance(s: Sim, ticks: number, done = () => false) {
  for (let i = 0; i < ticks && !done(); i++) { s.state.tick++; tickStaff(s); }
}

test('a resting vet notices new illness within a day', () => {
  const s = field();
  yard(s, 8, 8, 10, 10);
  const [a] = herd(s, 'zebra', 12, 12, 1), vet = hire(s, 'vet', 12, 7);
  vet.until = s.state.tick + 70;
  a.sick = 'a cold';
  advance(s, TICKS_PER_DAY);
  assert.equal(vet.task.type, 'heal');
  assert.equal(vet.task.id, a.id);
});

test('a critical case survives the trip across a busy zoo despite a queue of local patients', () => {
  const s = field({ size: [112, 112], seed: 2 });
  const near = yard(s, 8, 8, 10, 8), far = yard(s, 94, 94, 10, 8);
  near.food = far.food = 20;
  const local = herd(s, 'zebra', 12, 12, 6);
  for (const a of local) { a.health = 75; a.sick = 'a cough'; }
  const [critical] = herd(s, 'zebra', 99, 98, 2), vet = hire(s, 'vet', 12, 7);
  critical.sick = 'a cold'; critical.health = 24;
  assert.equal(jobsFor(s, vet)[0]?.id, critical.id);
  // Run the full simulation here, including movement, disease and mortality.
  for (let i = 0; i < 21 * TICKS_PER_DAY && !vet.done; i++) s.step();
  assert.equal(s.d.byId.animal(critical.id), critical);
  assert.ok(critical.treated && critical.health > 24);
  assert.equal(critical.sick, null);
  assert.equal(vet.done, 1);
  assert.ok(local.every(a => !a.treated));
});

test('a patient inside a solid den gets a local vet who stays beside the den to finish treatment', () => {
  const s = field({size:[112,112]}), w = s.state.world;
  const e = yard(s, 80, 80, 12, 12);
  must(s, {type:'moveGate',exhibit:e.id,edge:hEdge(w, 83, 80)});
  build(s, 'rock_den', 84, 83);
  const [a] = herd(s, 'canada_lynx', 87, 87, 1);
  a.x = 84.8; a.y = 83.8; a.sick = 'a cold';
  const far = hire(s, 'vet', 10, 10), near = hire(s, 'vet', 85, 73);
  near.until = 70; far.until = 0;
  s.state.tick = (3 - far.id % 4 + 4) % 4;
  advance(s, 1);
  assert.equal(near.task.type, 'heal');
  assert.equal(near.task.id, a.id);
  assert.equal(s.d.exhibitAt[near.task.tile], e.id);
  assert.equal(s.d.buildingAt[near.task.tile], 0);
  assert.equal(far.task.type, 'none');
  advance(s, 125, () => !!near.done);
  assert.equal(near.done, 1);
  assert.equal(a.sick, null);
  assert.ok(Math.hypot(a.x - near.x, a.y - near.y) < 2);
});

test('on a maximum-size map the vet near a large tank’s service gate gets the call', () => {
  const s = field({ size: [256, 256] });
  const e = yard(s, 208, 208, 30, 30, 'tank_glass');
  must(s, { type: 'moveGate', exhibit: e.id, edge: hEdge(s.state.world, 212, 208) });
  const [fish] = herd(s, 'clownfish', 232, 232, 1);
  const distant = hire(s, 'vet', 12, 7), local = hire(s, 'vet', 211, 207);
  fish.sick = 'an infection';
  distant.until = 0; local.until = 70;
  s.state.tick = (3 - distant.id % 4 + 4) % 4;
  advance(s, 1);
  assert.equal(local.task.id, fish.id);
  assert.equal(local.task.type, 'heal');
  assert.equal(distant.task.type, 'none');
  advance(s, 80);
  assert.equal(local.done, 1);
  assert.equal(fish.sick, null);
});

test('the vet starts fish treatment on reaching the service gate without chasing the fish', () => {
  const s = field(), e = yard(s, 8, 8, 12, 12, 'tank_glass');
  must(s, { type: 'moveGate', exhibit: e.id, edge: hEdge(s.state.world, 11, 8) });
  const [fish] = herd(s, 'clownfish', 16, 16, 1), vet = hire(s, 'vet', 11, 7);
  fish.sick = 'an infection';
  advance(s, 20, () => vet.task.type === 'heal');
  assert.equal(vet.task.tile, gateTiles(s, e).out);
  advance(s, 2);
  assert.equal(vet.state, 'work');
  assert.equal(fish.sedated, 0);
  advance(s, 70, () => !!vet.done);
  assert.equal(fish.sick, null);
});

test('a vet can reach an inner habitat whose only gate faces another exhibit', () => {
  const s = field();
  yard(s, 8, 8, 24, 24);
  const e = yard(s, 15, 15, 9, 9);
  assert.ok(s.d.exhibitAt[gateTiles(s, e).out]);
  const [a] = herd(s, 'zebra', 18, 18, 1), vet = hire(s, 'vet', 17, 7);
  a.sick = 'a cold';
  advance(s, 400, () => !!vet.done);
  assert.equal(a.sick, null);
  assert.equal(vet.done, 1);
});

test('a patient who recovers during the walk frees the vet for the next illness', () => {
  const s = field();
  yard(s, 8, 8, 12, 12);
  const [well, next] = herd(s, 'zebra', 14, 14, 2), vet = hire(s, 'vet', 40, 38);
  well.sick = 'a cold';
  advance(s, 20, () => vet.task.type === 'heal');
  assert.equal(vet.task.id, well.id);
  well.sick = null; next.sick = 'a cough';
  advance(s, TICKS_PER_DAY);
  assert.equal(vet.task.id, next.id);
  assert.equal(well.treated, undefined);
});

test('a vet sees a patient moved near them instead of walking to the far side of the same yard', () => {
  const s = field();
  yard(s, 8, 8, 28, 12);
  const [a] = herd(s, 'zebra', 32, 13, 1), vet = hire(s, 'vet', 11, 13);
  a.sick = 'a cold';
  advance(s, 20, () => vet.task.type === 'heal');
  assert.equal(vet.task.id, a.id);
  must(s, { type: 'moveAnimal', id: a.id, x: 12.5, y: 13.5 });
  advance(s, TICKS_PER_DAY);
  assert.equal(vet.state, 'work');
  assert.ok(Math.hypot(a.x - vet.x, a.y - vet.y) < 1.5);
});

test('moving a sedated patient across the exhibit requires the vet to follow', () => {
  const s = field();
  yard(s, 8, 8, 28, 12);
  const [a] = herd(s, 'zebra', 11.5, 13.5, 1), vet = hire(s, 'vet', 11, 13);
  a.sick = 'a cold';
  advance(s, 20, () => vet.state === 'work');
  assert.equal(vet.state, 'work');
  must(s, { type: 'moveAnimal', id: a.id, x: 31.5, y: 13.5 });
  advance(s, 180, () => !!vet.done);
  assert.equal(a.sick, null);
  assert.ok(Math.hypot(a.x - vet.x, a.y - vet.y) < 1.5);
});

test('an escaped dangerous animal still comes before a critical case', () => {
  const s = field();
  yard(s, 8, 8, 12, 12);
  const [patient] = herd(s, 'zebra', 11.5, 13.5, 1), vet = hire(s, 'vet', 11, 13);
  patient.sick = 'a cold'; patient.health = 2;
  const [bear] = herd(s, 'brown_bear', 42, 40, 1);
  bear.escaped = true;
  const [first] = jobsFor(s, vet);
  assert.equal(first.type, 'capture');
  assert.equal(first.id, bear.id);
});
