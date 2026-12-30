import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge, idx } from '../src/core/grid.ts';
import type { Sim, Staff } from '../src/core/types.ts';
import { saveSim } from '../src/sim/sim.ts';
import { helpFor, jobsFor } from '../src/sim/staff-jobs.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { field, herd, hire, must, pave, rim, yard } from './fixture-people.ts';

function checkFirst(s: Sim, worker: Staff) {
  for (const p of s.state.staff) p.until = 100;
  worker.until = 0;
  s.state.tick = 4 - worker.id % 4;
  tickStaff(s);
}

for (const role of ['keeper', 'aquarist'] as const) test(`a free ${role} gets a local call even when more than sixteen tiles from the gate`, () => {
  const s = field({ size: [112, 112] }), w = s.state.world, tank = role === 'aquarist';
  const e = yard(s, 10, 14, 9, 7, tank ? 'tank_glass' : 'moat');
  const other = yard(s, 10, 24, 9, 7, tank ? 'tank_glass' : 'moat');
  must(s, { type: 'moveGate', exhibit: e.id, edge: hEdge(w, 14, 14) });
  herd(s, tank ? 'clownfish' : 'zebra', 14, 17, 2);
  e.food = tank ? 0 : 15;
  e.dirt = tank ? 0 : 90;
  const far = hire(s, role, 98, 13), assigned = hire(s, role, 15, 13), local = hire(s, role, 36, 13);
  must(s, { type: 'assign', staff: assigned.id, exhibits: [other.id] });
  checkFirst(s, far);
  assert.equal(local.task.type, tank ? 'feed' : 'clean');
  assert.equal(local.task.id, e.id);
  assert.ok(local.path.length < 36);
  assert.equal(assigned.task.type, 'none');
  assert.equal(far.task.type, 'none');
  assert.deepEqual(jobsFor(s, far), []);
  for (let i = 0; i < 300 && !local.done; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(local.done, 1);
  assert.ok(tank ? e.food > 0 : e.dirt < 26);
});

test('a local keeper with a more urgent meal leaves the distant worker on cleaning duty', () => {
  const s = field({ size: [112, 112] });
  const soiled = yard(s, 10, 14, 9, 7), hungry = yard(s, 34, 14, 9, 7);
  herd(s, 'zebra', 14, 17, 2);
  herd(s, 'zebra', 38, 17, 2);
  soiled.food = 15; soiled.dirt = 90; hungry.food = 0;
  const far = hire(s, 'keeper', 98, 13), local = hire(s, 'keeper', 36, 13);
  must(s, { type: 'assign', staff: far.id, exhibits: [soiled.id] });
  checkFirst(s, far);
  assert.equal(far.task.type, 'clean');
  assert.equal(far.task.id, soiled.id);
  for (let i = 0; i < 12 && local.task.type === 'none'; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(local.task.type, 'feed');
  assert.equal(local.task.id, hungry.id);
});

function cleanupShift() {
  const s = field({ size: [112, 112] }), w = s.state.world;
  pave(s, 8, 10, 90, 1);
  pave(s, 15, 18, 2, 1);
  must(s, { type: 'barrier', barrier: 'stone_wall', edges: rim(s, 13, 16, 6, 6) });
  const far = hire(s, 'groundskeeper', 96, 10), blocked = hire(s, 'groundskeeper', 15, 18);
  const tile = idx(w, 10, 10);
  w.litter[tile] = 30;
  return { s, w, tile, far, blocked };
}

test('a nearby sweeper blocked by a fence leaves the job to the next reachable worker', () => {
  const { s, w, tile, far, blocked } = cleanupShift();
  const local = hire(s, 'groundskeeper', 30, 10);
  checkFirst(s, far);
  assert.equal(blocked.task.type, 'none');
  assert.equal(far.task.type, 'none');
  assert.equal(local.task.type, 'sweep');
  assert.equal(local.task.tile, tile);
  assert.deepEqual(jobsFor(s, far), []);
  for (let i = 0; i < 120 && w.litter[tile]; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(w.litter[tile], 0);
  assert.equal(local.done, 1);
});

test('a remote worker still sets out when both nearby sweepers are cut off', () => {
  const { s, tile, far } = cleanupShift();
  hire(s, 'groundskeeper', 16, 18);
  checkFirst(s, far);
  assert.equal(far.task.type, 'sweep');
  assert.equal(far.task.tile, tile);
  assert.equal(s.state.staff.filter(p => p.task.type === 'sweep').length, 1);
});

test('keepers pick up the pace when a trough empties during an existing trip', () => {
  function approach(food: number) {
    const s = field(), pen = yard(s,8,12,8,8), p = hire(s,'keeper',39,11);
    herd(s,'zebra',10,15,3);
    pen.food = 2;
    checkFirst(s,p);
    assert.equal(p.task.type,'feed');
    pen.food = food;
    const x = p.x, y = p.y;
    s.state.tick++; tickStaff(s);
    return Math.hypot(p.x-x,p.y-y);
  }
  assert.ok(approach(0) > approach(2));
});

test('a vet sees same-tick illness and recovery after the first check', () => {
  const s = field();
  yard(s,8,8,10,8);
  const [a] = herd(s,'zebra',10,10,1), vet = hire(s,'vet');
  assert.deepEqual(jobsFor(s,vet),[]);
  a.sick = 'a cough';
  assert.equal(jobsFor(s,vet)[0]?.id,a.id);
  assert.equal(helpFor(s,'heal',a.id).state,'soon');
  a.sick = null;
  assert.deepEqual(jobsFor(s,vet),[]);
});

test('asking about assistance does not postpone a loose animal’s next home search', () => {
  const s = field(), e = yard(s,8,8,8,7,'tank_glass');
  hire(s,'aquarist');
  const [fish] = herd(s,'clownfish',30,30,1);
  fish.exhibit=0;fish.escaped=true;delete fish.home;
  e.waterQuality = 16;
  e.salinity = 'fresh';
  const before = saveSim(s);
  helpFor(s,'filter',e.id);
  assert.equal(fish.homeless,undefined);
  assert.ok(before===saveSim(s));
});

test('finding a home for a loose fish does not ask for water advice recursively', () => {
  const s = field(), e = yard(s,8,8,8,7,'tank_glass');
  const p = hire(s,'aquarist');
  const [fish] = herd(s,'clownfish',30,30,1);
  fish.exhibit=0;fish.escaped=true;delete fish.home;
  e.waterQuality=50;e.salinity='salt';
  assert.ok(jobsFor(s,p).some(j => j.type==='filter'));
});

test('the vet named for a new illness is the one who sets out, in a large team', () => {
  // From a played park with 28 vets: every notice promised the first vet hired, and somebody else came.
  for (const [sx, sy] of [[14, 17], [70, 60], [96, 20]] as const) {
    const s = field({ size: [112, 112] });
    const e = yard(s, sx - 4, sy - 3, 9, 7);
    const [a] = herd(s, 'zebra', sx, sy, 1);
    const vets = [[98, 100], [15, 13], [60, 58], [36, 13], [100, 14], [8, 100], [56, 30], [80, 90]].map(([x, y]) => hire(s, 'vet', x, y));
    for (let t = 0; t < 40; t++) s.step();
    for (const v of vets) assert.ok(v.task.type === 'none' || v.task.type === 'patrol');
    a.sick = 'a cough';
    // Animals fall ill before the staff move in the same tick. Stand at that moment.
    const promised = helpFor(s, 'heal', a.id);
    assert.equal(promised.state, 'soon');
    assert.equal(s.d.exhibitAt[Math.floor(a.y) * s.state.world.w + Math.floor(a.x)], e.id);
    let came: Staff | undefined;
    for (let t = 0; t < 30 && !came; t++) { s.state.tick++; tickStaff(s); came = vets.find(v => v.task.type === 'heal' && v.task.id === a.id); }
    assert.ok(came, 'a vet set out');
    assert.equal(promised.who!.name, came.name, `yard at ${sx},${sy}`);
  }
});
