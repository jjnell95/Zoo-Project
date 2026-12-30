import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge, idx } from '../src/core/grid.ts';
import type { Sim, Staff } from '../src/core/types.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { groundRoute } from '../src/sim/staff-nav.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { build, field, herd, hire, must, pave, rim, yard } from './fixture-people.ts';

function check(s: Sim, p: Staff) {
  p.until = s.state.tick;
  do { s.state.tick++; tickStaff(s); } while ((s.state.tick + p.id) % 4);
}

for (const job of ['sweep', 'empty', 'repair'] as const) test('a newly available maintenance worker takes a shorter ' + job + ' call', () => {
  const s = field({ size: [112,112] }), w = s.state.world;
  pave(s, 7, 12, 91, 1);
  const far = hire(s, 'groundskeeper', 96, 12);
  const tile = idx(w, 10, 12), edge = hEdge(w, 10, 13);
  must(s, { type: 'barrier', barrier: 'stone_wall', edges: [edge] });
  const bin = build(s, 'bin', 10, 12);
  if (job === 'empty') bin.litterLoad = 100;
  if (job === 'sweep') w.litter[tile] = 122;
  if (job === 'repair') w.barrierCond[edge] = 50;
  check(s, far);
  assert.equal(far.task.type, job);
  const old = far.path.length;
  const near = hire(s, 'groundskeeper', 34, 12);
  check(s, near);
  assert.equal(near.task.type, job);
  assert.ok(near.path.length <= old / 2);
  assert.equal(far.task.type, 'none');
  const after = loadSim(saveSim(s));
  for (let i = 0; i < 125 && !near.done; i++) {
    s.state.tick++; tickStaff(s);
    after.state.tick++; tickStaff(after);
  }
  assert.equal(near.done, 1);
  assert.equal(w.litter[tile], 0);
  assert.equal(bin.litterLoad, 0);
  assert.equal(w.barrierCond[edge], 100);
  assert.deepEqual(after.d.byId.staff(near.id), near);
});

test('a shortcut respects closed walls and a direct cleanup order', () => {
  const s = field({ size: [112,112] }), w = s.state.world;
  pave(s, 7, 12, 91, 1);
  const far = hire(s, 'groundskeeper', 96, 12), tile = idx(w, 10, 12);
  w.litter[tile] = 80;
  must(s, { type: 'cleanPath', tile, job: 'sweep' });
  const near = hire(s, 'groundskeeper', 11, 12);
  check(s, near);
  assert.equal(far.task.type, 'sweep');
  assert.notEqual(near.task.type, 'sweep');
  const from = idx(w, 15, 17);
  assert.ok(groundRoute(s, from, tile, true, false, 10));
  assert.equal(groundRoute(s, from, tile, true, false, 4), null);
  must(s, { type: 'barrier', barrier: 'stone_wall', edges: rim(s, 13, 15, 5, 5) });
  assert.equal(groundRoute(s, from, tile, true, false, 10), null);
});

for (const role of ['keeper','aquarist','vet'] as const) test('a new ' + role + ' can relieve a distant colleague only within their assignment', () => {
  const s = field({size:[112,112]}), w = s.state.world, tank = role === 'aquarist';
  const e = yard(s, 10, 14, 9, 7, tank ? 'tank_glass' : 'moat');
  const other = yard(s, 10, 25, 9, 7, tank ? 'tank_glass' : 'moat');
  must(s, { type:'moveGate', exhibit: e.id, edge: hEdge(w, 14, 14) });
  const [a] = herd(s, tank ? 'clownfish' : 'zebra', 14, 17, 2);
  const job = role === 'vet' ? 'heal' : tank ? 'feed' : 'clean';
  e.food = tank ? 0 : 10;
  if (job === 'heal') a.sick = 'a cough';
  if (job === 'clean') e.dirt = 92;
  const far = hire(s, role, 95, 13);
  check(s, far);
  assert.equal(far.task.type, job);
  const assigned = hire(s, role, 14, 13);
  must(s, { type: 'assign', staff: assigned.id, exhibits: [other.id] });
  check(s, assigned);
  assert.equal(far.task.type, job);
  const near = hire(s, role, 19, 13);
  check(s, near);
  assert.equal(near.task.type, job);
  assert.ok(near.path.length < 22);
  assert.notEqual(far.task.type, job);
  for (let i = 0; i < 260 && !near.done; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(near.done, 1);
  assert.equal(a.sick, null);
  assert.ok(e.food > 0);
  assert.ok(e.dirt < 26);
});

test('a passing maintenance worker can reach a scrap across a path, never through a fence', () => {
  const s = field(), w = s.state.world;
  pave(s, 8, 10, 34, 3);
  const p = hire(s, 'groundskeeper', 9, 11);
  const tile = idx(w, 40, 11), near = idx(w, 14, 10), blocked = idx(w, 14, 12);
  must(s, { type: 'barrier', barrier: 'stone_wall', edges: [13,14,15].map(x => hEdge(w, x, 12)) });
  w.litter[tile] = 140;
  must(s, {type: 'cleanPath', tile, job: 'sweep'});
  w.litter[near] = w.litter[blocked] = 57;
  for (let i = 0; i < 60 && p.x < 20; i++) { s.state.tick++; tickStaff(s); }
  assert.ok(p.x >= 20);
  assert.equal(w.litter[near], 0);
  assert.equal(w.litter[blocked], 57);
  assert.equal(p.task.tile, tile);
});

test('an idle marine biologist at the rim takes a dirty tank before the incoming worker crosses the park',()=>{
  const s=field(),w=s.state.world;
  const e=yard(s,10,14,9,7,'tank_glass');
  must(s,{type:'moveGate',exhibit:e.id,edge:hEdge(w,14,14)});
  herd(s,'clownfish',14,17,2);
  e.food=12;e.waterQuality=100;e.dirt=80;
  const far=hire(s,'aquarist',31,13);
  check(s,far);
  assert.equal(far.task.type,'clean');
  assert.ok(far.path.length>=10&&far.path.length<24, 'a medium length approach remains');
  const near=hire(s,'aquarist',15,13);
  must(s,{type:'assign',staff:near.id,exhibits:[e.id]});
  check(s,near);
  assert.equal(near.task.type,'clean');
  assert.equal(near.task.id,e.id);
  assert.equal(far.task.type,'none');
  const copy=loadSim(saveSim(s));
  for(let i=0;i<80&&near.done===0;i++){
    s.state.tick++;tickStaff(s);copy.state.tick++;tickStaff(copy);
  }
  assert.equal(near.done,1);
  assert.equal(far.done,0);
  assert.ok(e.dirt<15);
  assert.equal(saveSim(s),saveSim(copy));
});
