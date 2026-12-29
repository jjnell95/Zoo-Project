import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canUndoCare, carePlan, careSnapshot, postCare, undoCare, vacantPosts } from '../src/sim/care-plan.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, herd, hire, must, yard } from './fixture-people.ts';

test('a care alert follows the sick animal and its vet even with food already on the ground', () => {
  const s = field(), tank = yard(s,8,8,8,7,'tank_glass'), pen = yard(s,25,8,8,7);
  herd(s,'clownfish',10,11,4);
  const [a,b] = herd(s,'warthog',26,10,2), vet = hire(s,'vet');
  vet.task = { type:'heal', id:a.id, tile:pen.tiles[0] };
  a.sick = 'Fever'; b.hunger = 20;
  pen.food = 7; pen.foodAt = pen.tiles[0];
  tank.waterQuality = 19; tank.food = 0; tank.dirt = 90;
  const before = saveSim(s), [first,second] = careSnapshot(s);
  assert.equal(first.e,pen);
  assert.equal(first.sick[0],a);
  assert.equal(first.active[0],vet);
  assert.equal(first.low,b);
  assert.ok(first.hungry && !first.empty);
  assert.ok(second.foul && second.dirty && second.empty);
  assert.deepEqual(carePlan(s),[]);
  assert.equal(saveSim(s),before);
});

test('suggestions keep a reserve per role, skip vacant exhibits, manual assignments and booked dives', () => {
  const s = field(), home = yard(s,8,8,7,7), busy = yard(s,20,8,7,7), tank = yard(s,30,8,8,8,'tank_glass');
  yard(s,8,22,7,7);
  herd(s,'warthog',10,10,2); herd(s,'warthog',22,10,3); herd(s,'clownfish',31,10,2);
  const local = hire(s,'keeper',19,7), far = hire(s,'keeper',45,35), fixed = hire(s,'keeper',20,7);
  must(s,{type:'assign', staff:fixed.id, exhibits:[home.id]});
  const diver = hire(s,'aquarist',30,7);
  diver.diveFor = tank.id;
  hire(s,'aquarist',43,35);
  assert.deepEqual(carePlan(s),[{staff:local.id,exhibit:busy.id}]);
  const near = hire(s,'aquarist',32,7), plan = carePlan(s);
  assert.deepEqual(plan,[{staff:local.id,exhibit:busy.id},{staff:near.id,exhibit:tank.id}]);
  assert.ok(postCare(s,plan));
  assert.deepEqual(carePlan(s),[]);
  assert.deepEqual(far.assigned,[]);
  assert.deepEqual(fixed.assigned,[home.id]);
  assert.equal(diver.diveFor,tank.id);
  const loaded = loadSim(saveSim(s));
  assert.deepEqual(loaded.d.byId.staff(near.id)?.assigned,[tank.id]);
  assert.ok(!canUndoCare(loaded));
  assert.ok(undoCare(s));
  assert.deepEqual(near.assigned,[]);
  assert.deepEqual(fixed.assigned,[home.id]);
  assert.ok(!undoCare(s));
});

test('review empty-only assignments without changing a route or overriding a booked dive', () => {
  const s = field(), idle = yard(s,8,8,7,7), busy = yard(s,20,8,7,7);
  const tank = yard(s,30,8,8,8,'tank_glass'), fish = yard(s,8,22,7,7,'tank_glass');
  const fixed = hire(s,'keeper'), mixed = hire(s,'keeper'), vet = hire(s,'vet'), marine = hire(s,'aquarist');
  hire(s,'keeper');
  must(s,{type:'assign',staff:fixed.id,exhibits:[idle.id]});
  must(s,{type:'assign',staff:mixed.id,exhibits:[idle.id,busy.id]});
  must(s,{type:'assign',staff:vet.id,exhibits:[idle.id,tank.id]});
  must(s,{type:'assign',staff:marine.id,exhibits:[tank.id]});
  assert.deepEqual(vacantPosts(s),[]);
  herd(s,'warthog',22,10,2);
  assert.deepEqual(vacantPosts(s),[fixed,vet]);
  herd(s,'clownfish',10,23,2);
  const before = saveSim(s);
  assert.deepEqual(vacantPosts(s),[fixed,vet,marine]);
  assert.ok(!carePlan(s).some(o => o.staff === fixed.id || o.staff === marine.id));
  assert.equal(saveSim(s),before);
  marine.diveFor = fish.id;
  assert.deepEqual(vacantPosts(s),[fixed,vet]);
  herd(s,'warthog',10,10,2);
  assert.deepEqual(vacantPosts(s),[]);
});

test('partial plans and undo never overwrite intervening changes', () => {
  const s = field();
  for (const x of [6,17,28,39]) {
    yard(s,x,9,7,7);
    herd(s,'warthog',x+2,11,2);
    hire(s,'keeper',x+2,8);
  }
  const plan = carePlan(s);
  assert.equal(plan.length,3);
  assert.equal(postCare(s,[]),false);
  assert.ok(!postCare(s,[plan[0],plan[0]]));
  assert.ok(postCare(s,plan.slice(1)));
  assert.ok(!postCare(s,plan));
  assert.deepEqual(s.d.byId.staff(plan[0].staff)?.assigned,[]);
  must(s,{type:'assign',staff:plan[2].staff,exhibits:[plan[0].exhibit]});
  assert.ok(!undoCare(s));
  assert.deepEqual(s.d.byId.staff(plan[1].staff)?.assigned,[plan[1].exhibit]);
  assert.deepEqual(s.d.byId.staff(plan[2].staff)?.assigned,[plan[0].exhibit]);
});
