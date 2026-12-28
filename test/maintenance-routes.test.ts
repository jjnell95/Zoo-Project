import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge, idx } from '../src/core/grid.ts';
import { jobsFor } from '../src/sim/staff-jobs.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { build, field, hire, must, pave, yard } from './fixture-people.ts';

function avenue() {
  const s = field({ size: [96, 96] }), w = s.state.world;
  pave(s, 10, 11, 70, 1);
  yard(s, 12, 12, 7, 7, 'stockade');
  const p = hire(s, 'groundskeeper', 15, 11);
  return { s, w, p, edge: hEdge(w, 15, 12), end: idx(w, 75, 11) };
}

test('a new breach interrupts a long automatic sweep, then the spill gets cleaned', () => {
  const { s, w, p, edge, end } = avenue();
  w.litter[end] = 60;
  for (let i = 0; i < 15 && p.task.type === 'none'; i++) s.step();
  assert.equal(p.task.type, 'sweep');
  w.barrierCond[edge] = 0;
  for (let i = 0; i < 15; i++) s.step();
  assert.equal(p.task.type, 'repair');
  assert.equal(p.task.id, edge);
  assert.ok(w.litter[end]);
  for (let i = 0; i < 90 && !w.barrier[edge]; i++) s.step();
  assert.ok(w.barrier[edge]);
  assert.ok(w.litter[end]);
  for (let i = 0; i < 220 && w.litter[end]; i++) s.step();
  assert.equal(w.litter[end], 0);
});

test('dispatch sends an idle neighbour to a breach instead of swapping two long walks', () => {
  const { s, w, p, end } = avenue();
  yard(s, 70, 12, 7, 7, 'stockade');
  w.litter[end] = 180;
  for (let i = 0; i < 15 && p.task.type === 'none'; i++) s.step();
  assert.equal(p.task.type, 'sweep');
  const near = hire(s, 'groundskeeper', 72, 11), edge = hEdge(w, 72, 12);
  near.until = 200;
  w.barrierCond[edge] = 0;
  for (let i = 0; i < 15; i++) s.step();
  assert.equal(near.task.type, 'repair');
  assert.equal(near.task.id, edge);
  assert.equal(p.task.type, 'sweep');
});

test('a direct order for a partly filled can survives saving and a later breach', () => {
  const { s, edge, end } = avenue();
  const bin = build(s, 'bin', 75, 11);
  bin.litterLoad = 25;
  must(s, { type: 'cleanPath', tile: end, job: 'empty' });
  const back = loadSim(saveSim(s));
  back.state.world.barrierCond[edge] = 0;
  for (let i = 0; i < 18; i++) back.step();
  assert.equal(back.state.staff[0].task.type, 'empty');
  for (let i = 0; i < 190; i++) back.step();
  assert.equal(back.d.byId.building(bin.id)!.litterLoad, 0);
  for (let i = 0; i < 240; i++) back.step();
  assert.ok(back.state.world.barrier[edge]);
});

test('quick pickups only clear small scraps underfoot inside the patrol area', () => {
  const { s, w, p, end } = avenue();
  const t = idx(w, 34, 11);
  pave(s, s.state.entrance.x, 12, 1, s.state.entrance.y - 12);
  must(s, { type: 'pathPatrol', staff: p.id, stops: [t, t + 8], reach: 3 });
  w.litter[t - 10] = 30;
  w.litter[t] = 30;
  w.litter[t + 4] = 180;
  w.litter[end] = 200;
  must(s, { type: 'cleanPath', tile: end, job: 'sweep' });
  for (let i = 0; i < 115 && p.x < 43; i++) s.step();
  assert.ok(p.x >= 43);
  assert.equal(w.litter[t - 10], 30);
  assert.equal(w.litter[t], 0);
  assert.equal(w.litter[t + 4], 180);
  assert.equal(w.litter[end], 200);
  assert.equal(p.task.id, end);
});

test('the next worker balances nearby calls while a failing fence always wins', () => {
  const { s, w, p, edge, end } = avenue();
  const other = hire(s, 'groundskeeper', 75, 11), tile = idx(w, 15, 11);
  w.litter[tile] = 60;
  w.barrierCond[edge] = 40;
  other.task = { type: 'sweep', id: end, tile: end };
  assert.equal(jobsFor(s, p, 1)[0]?.type, 'repair');
  other.task = { type: 'repair', id: edge + 3, tile: tile + 3 };
  assert.equal(jobsFor(s, p, 1)[0]?.type, 'sweep');
  w.litter[tile] = 255;
  w.barrierCond[edge] = 2;
  assert.equal(jobsFor(s, p, 1)[0]?.type, 'repair');
});
