import test from 'node:test';
import assert from 'node:assert/strict';
import { idx, hEdge, edgeMid } from '../src/core/grid.ts';
import { saveSim } from '../src/sim/sim.ts';
import { mapWork, watchEmergencies } from '../src/sim/live-park.ts';
import { build, field, herd, hire, pave, yard } from './fixture-people.ts';

test('live map follows each sick animal separately and acknowledges the calls already on screen', () => {
  const s = field();
  yard(s,15,15,8,8);
  const [a,b] = herd(s,'zebra',17,17,2);
  a.hunger = 2;
  const sample = watchEmergencies(s);
  assert.deepEqual(sample().active[0].ref,{type:'animal',id:a.id});
  assert.equal(sample().fresh,undefined);
  a.hunger = 65;
  b.hunger = 3;
  assert.deepEqual(sample().fresh?.ref,{type:'animal',id:b.id});
  assert.equal(sample().fresh,undefined);
  b.hunger = 90;
  b.sick = 'a cough';
  b.health = 55;
  assert.equal(sample().active.length,0);
  b.health = 29;
  assert.match(sample().fresh!.text,/very ill/);
  b.sick = null;
  assert.equal(sample().active.length,0);
  b.hunger = 0;
  assert.match(sample().fresh!.text,/extremely hungry/);
  b.exhibit = 0; b.escaped = true;
  assert.match(sample().fresh!.text,/loose/);
});

test('live map tracks a fallen fence by edge, including a second break in the same place', () => {
  const s = field(), w = s.state.world;
  yard(s,15,15,8,8,'stone_wall');
  const edge = hEdge(w,17,15), barrier = w.barrier[edge], sample = watchEmergencies(s);
  s.state.fallen = [{edge,barrier,tick:0}];
  w.barrier[edge] = 0;
  assert.match(sample().fresh!.text,/fence/);
  assert.deepEqual(mapWork(s).gaps,[edgeMid(w,edge)]);
  assert.equal(sample().fresh,undefined);
  w.barrier[edge] = barrier;
  assert.equal(sample().active.length,0);
  w.barrier[edge] = 0;
  assert.match(sample().fresh!.text,/fence/);
});

test('live layers agree with the office, include only relevant workers and leave the save unchanged', () => {
  const s = field(), w = s.state.world;
  const exhibit = yard(s,15,15,8,8,'stone_wall'), [a] = herd(s,'zebra',17,17,2);
  exhibit.dirt = 46; a.sick = 'a cough';
  const edge = hEdge(w,17,15);
  w.barrierCond[edge] = 6;
  pave(s,10,10,10,1);
  build(s,'bin',11,10).litterLoad = 100;
  const litter = idx(w,10,10);
  w.litter[litter] = 80;
  w.litter[idx(w,10,11)] = 10; // A non-path tile has no grounds job.
  hire(s,'keeper'); hire(s,'aquarist'); hire(s,'groundskeeper'); hire(s,'educator');
  hire(s,'vet').task = {type:'heal',id:a.id,tile:idx(w,17,17)};
  s.state.tick++;
  const before = saveSim(s);
  const work = mapWork(s), report = work.check;
  assert.deepEqual(work.crew.map(p=>p.role),['keeper','aquarist','vet']);
  assert.equal(work.maintenance.length,1);
  assert.equal(report.treating,1);
  assert.deepEqual(work.spills,[litter]);
  assert.deepEqual(work.full,[idx(w,11,10)]);
  assert.deepEqual(work.repairs.map(p=>p.edge),[edge]);
  assert.deepEqual(work.sick.map(q=>q.id),[a.id]);
  assert.deepEqual(work.dirty.map(q=>q.id),[exhibit.id]);
  assert.deepEqual([report.litter,report.full,report.repairs,report.sick,report.dirty],[1,1,1,1,1]);
  assert.ok(before === saveSim(s));
});
