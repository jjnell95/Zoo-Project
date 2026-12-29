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
