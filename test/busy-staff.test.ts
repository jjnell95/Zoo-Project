import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge, idx } from '../src/core/grid.ts';
import { jobsFor } from '../src/sim/staff-jobs.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { box, field, herd, hire, must, pave, yard } from './fixture-people.ts';

test('a worker near a worn fence gets the repair even when the far worker checks first', () => {
  const s = field({ size: [112, 112] }), w = s.state.world;
  const pen = yard(s, 12, 12, 9, 9), other = yard(s, 30, 30, 8, 8);
  const edge = hEdge(w, 16, 12);
  w.barrierCond[edge] = 20;
  const far = hire(s, 'groundskeeper', 93, 88), assigned = hire(s, 'groundskeeper', 16, 11);
  const local = hire(s, 'groundskeeper', 20, 10);
  assigned.assigned = [other.id];
  local.assigned = [pen.id];
  far.until = 0;
  s.state.tick = 4 - far.id % 4;
  tickStaff(s);
  assert.equal(local.task.type, 'repair');
  assert.equal(local.task.id, edge);
  assert.equal(far.task.type, 'none');
  assert.equal(assigned.task.type, 'none');
  assert.equal(jobsFor(s, far).length, 0);
  for (let i = 0; i < 100 && !local.done; i++) s.step();
  assert.equal(w.barrierCond[edge], 100);
  assert.equal(local.done, 1);
});

test('maintenance notices changed residents, new paths, fresh wear and demolition after the first patrol', () => {
  const s = field(), w = s.state.world, p = hire(s, 'groundskeeper', 14, 11);
  yard(s, 12, 12, 6, 6, 'hedge');
  const edge = hEdge(w, 14, 12);
  w.barrierCond[edge] = 99;
  assert.deepEqual(jobsFor(s, p), []);
  herd(s, 'warthog', 14, 14, 2);
  s.state.tick++;
  assert.equal(jobsFor(s, p)[0].id, edge);
  w.barrierCond[edge] = 100;
  assert.deepEqual(jobsFor(s, p), []);
  pave(s, 8, 8, 9, 1);
  const tile = idx(w, 9, 8), next = hEdge(w, 28, 25);
  w.litter[tile] = 2;
  assert.equal(jobsFor(s, p)[0].id, tile);
  must(s, { type: 'barrier', edges: [next], barrier: 'stockade' });
  w.barrierCond[next] = 40;
  assert.ok(jobsFor(s, p).some(j => j.type === 'repair' && j.id === next));
  must(s, { type: 'barrier', edges: [next], barrier: null });
  must(s, { type: 'path', tiles: [tile], path: null });
  assert.deepEqual(jobsFor(s, p), []);
});

test('a crowded cleanup shift takes the same first and fallback jobs as the full list, with no duplicate reservations', () => {
  const s = field(), w = s.state.world;
  pave(s, 8, 8, 32, 32);
  for (const t of box(s, 8, 8, 32, 32)) w.litter[t] = 50;
  const team = Array.from({length: 24}, (_, i) => hire(s, 'groundskeeper', 10 + i, 14));
  for (const p of team) {
    const list = jobsFor(s, p);
    assert.ok(list.length > 900);
    assert.deepEqual(jobsFor(s, p, 1), list.slice(0, 1));
    assert.deepEqual(jobsFor(s, p, 2), list.slice(0, 2));
    const {type, id, tile} = list[0];
    assert.equal(type, 'sweep');
    for (const q of team) if (q.task.type === 'sweep') {
      const away = Math.abs(q.task.tile - tile);
      assert.ok(away !== 0 && away !== 1 && away !== w.w);
    }
    p.task = {type, id, tile};
  }
});

test('an assigned groundskeeper covers litter within seven tiles of the actual exhibit outline', () => {
  const s = field(), w = s.state.world, p = hire(s, 'groundskeeper', 17, 17);
  const e = yard(s, 18, 18, 21, 21);
  p.assigned = [e.id];
  pave(s, 5, 9, 42, 8);
  pave(s, 5, 41, 42, 8);
  const spills = [...box(s, 5, 9, 42, 8), ...box(s, 5, 41, 42, 8)];
  for (const t of spills) w.litter[t] = 30;
  const expected = spills.filter(t => e.tiles.some(u =>
    Math.abs(t % w.w + 0.5 - u % w.w) < 7 && Math.abs(Math.floor(t / w.w) + 0.5 - Math.floor(u / w.w)) < 7));
  assert.deepEqual(new Set(jobsFor(s, p).map(j => j.id)), new Set(expected));
});
