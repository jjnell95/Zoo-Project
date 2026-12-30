import test from 'node:test';
import assert from 'node:assert/strict';
import { build, field, yard } from './fixture-people.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { idx } from '../src/core/grid.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';

test('a hungry long-bodied animal takes one of two equal ways around a house and eats',()=>{
  const s=field(), e=yard(s,10,10,17,11,'rampart','jungle');
  for(const x of [11,15,18])build(s,'heated_house',x,11);
  const a=spawnAnimal(s,'plateosaurus','m',10.758,10.9655);
  a.px=10.7988;a.py=11.0022;a.heading=-2.161;
  e.food=15;e.foodAt=idx(s.state.world,18,13);
  a.act='run';a.plan='feed';a.actUntil=s.state.tick+350;
  a.tx=17.81384;a.ty=14.18616;a.hunger=10;
  const reloaded=loadSim(saveSim(s));
  for(let t=0;t<140 && a.hunger<=40;t++){
    s.step();reloaded.step();
    assert.equal(s.d.exhibitAt[idx(s.state.world,Math.floor(a.x),Math.floor(a.y))],e.id);
  }
  assert.ok(a.hunger>40 && e.food<14.5);
  assert.ok(Math.hypot(a.x-18.5,a.y-13.5)<1.5);
  assert.equal(saveSim(s),saveSim(reloaded));
});

test('a Diplodocus turning beside its meal shortens its stride and takes exactly one serving',()=>{
  const s=field(),e=yard(s,10,10,17,13,'rampart','jungle');
  e.food=15;e.foodAt=idx(s.state.world,18,15);
  // Approaching tangentially, only a quarter tile from the chosen seat.
  // At its usual minimum speed its turning circle misses that seat.
  const a=spawnAnimal(s,'diplodocus','m',17.9658,17.11436);
  a.px=17.949;a.py=17.116;a.heading=-.055;
  a.tx=17.94058;a.ty=16.85057;a.hunger=21.5;
  a.act='walk';a.plan='feed';a.actUntil=s.state.tick+420;
  const copy=loadSim(saveSim(s));
  let portions=0;
  for(let elapsed=0;elapsed<80;elapsed++){
    const food=e.food;
    const x=a.x,y=a.y;
    s.step();copy.step();
    // Ordinary daily spoilage is at most .225 for the starting stock.
    if(food-e.food>.5){
      assert.ok(food-e.food>=1&&food-e.food<=1.225);
      assert.equal(a.act,'eat');
      portions++;
    }
    assert.ok(Math.hypot(a.x-x,a.y-y)<.1,'arrive under the animal’s own power');
  }
  assert.equal(a.act,'eat');
  assert.equal(a.plan,'feed');
  assert.equal(portions,1);
  assert.ok(a.hunger>60);
  assert.ok(Math.hypot(a.x-17.94058,a.y-16.85057)<.14);
  assert.equal(saveSim(copy),saveSim(s));
});
