import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { vEdge } from '../src/core/grid.ts';
import { BARRIERS, BARRIER_IDS } from '../src/content/index.ts';
import { barrierHeight } from '../src/content/barriers.ts';
import { barrierModel } from '../src/render/models.ts';
import { Ground } from '../src/render/view-ground.ts';
import { FrameDemand } from '../src/render/view-pace.ts';
import { Shade } from '../src/render/view-shade.ts';
import { Barriers, Houses, Stuff } from '../src/render/view-objects.ts';
import { field, yard } from './fixture-people.ts';

test('the planted side changes when the next tank comes and goes without replacing the existing panel',()=>{
  const s=field(),edge=vEdge(s.state.world,17,14);
  yard(s,9,10,8,7,'reef_wall');
  const scene=new THREE.Scene(),shade=new Shade(),stuff=new Stuff(shade),ground=new Ground(scene,shade,s);
  const walls=new Barriers(scene,stuff,ground);
  function batch(wet:number){
    ground.readTiles(s);
    walls.sync(s);
    const wall=walls['all'].get(edge)!;
    assert.equal(wall.wet,wet);
    return wall.body.pool;
  }
  try{
    const old=batch(1);
    yard(s,17,10,8,7,'reef_wall');
    const twice=batch(2);
    assert.notEqual(old,twice);
    assert.ok(s.undo().ok);assert.equal(batch(1),old);
    assert.ok(s.redo().ok);assert.equal(batch(2),twice);
  }finally{
    walls.dispose();ground.dispose();stuff.dispose();shade.dispose();
  }
});

test('all wet and dry rock variants meet the coping, hold the water line and stay in budget',()=>{
  for(const id of BARRIER_IDS.filter(id=>BARRIERS[id].tank&&!BARRIERS[id].view)){
    for(let variant=0;variant<8;variant++)for(const wet of [0,1,2]){
      const {body,glass}=barrierModel(id,false,variant,wet),box=body.boundingBox!;
      assert.equal(glass,undefined);
      assert.ok(box.min.x>-.72&&box.max.x<.72&&box.min.z>-.52&&box.max.z<.52);
      assert.ok(Math.abs(box.max.y-barrierHeight(id))<.05);
      assert.ok(body.attributes.position.count/3<=820);
      assert.ok(body.attributes.normal.array.every(Number.isFinite));
      assert.ok(barrierModel(id,true,variant,wet).body.attributes.position.count/3<=1200);
    }
  }
});

test('a paused park shows fence repairs and undo before the view goes to sleep', () => {
  const sim = field(), w = sim.state.world, edge = vEdge(w, 17, 14);
  yard(sim, 9, 10, 8, 7, 'stockade');
  w.barrierCond[edge] = 15;
  const scene = new THREE.Scene(), shade = new Shade(), stuff = new Stuff(shade), ground = new Ground(scene, shade, sim);
  const walls = new Barriers(scene, stuff, ground), demand = new FrameDemand();
  const draw = () => {
    walls.sync(sim);
    while (demand.take(1 / 60, true, sim.edits, false)) walls.weather(sim, 1 / 60, false);
    return walls['all'].get(edge)!.ruin;
  };
  try {
    ground.readTiles(sim);
    assert.equal(draw(), 2);
    // The last wear check ran just before the player chose the repair tool.
    walls.weather(sim, 0.8);
    assert.ok(sim.apply({ type: 'barrier', edges: [edge], barrier: 'stockade' }).ok);
    assert.equal(w.barrierCond[edge], 100);
    assert.equal(draw(), 0);
    walls.weather(sim, 0.8);
    assert.ok(sim.undo().ok);
    assert.equal(draw(), 2);
  } finally {
    walls.dispose(); ground.dispose(); stuff.dispose(); shade.dispose();
  }
});

test('pausing after staff finish a job shows the last repair and cleanup', () => {
  const sim = field(), w = sim.state.world, edge = vEdge(w, 17, 14);
  yard(sim, 9, 10, 8, 7, 'stockade');
  w.barrierCond[edge] = 15;
  sim.state.waste = [{ x: 12.5, y: 12.5, size: 1 }];
  const scene = new THREE.Scene(), shade = new Shade(), stuff = new Stuff(shade), ground = new Ground(scene, shade, sim);
  const walls = new Barriers(scene, stuff, ground), houses = new Houses(scene, stuff, ground);
  const eye = new THREE.Vector3(1, 1, 1);
  const frame = (running: boolean) => {
    walls.weather(sim, 1 / 60, running);
    houses.tick(sim, 1 / 60, running, [], eye);
  };
  try {
    ground.readTiles(sim);
    walls.sync(sim);
    frame(true);
    assert.equal(houses['heaps'].size, 1);
    assert.equal(walls['all'].get(edge)!.ruin, 2);
    sim.state.tick++;
    w.barrierCond[edge] = 100;
    sim.state.waste = [];
    for (let i = 0; i < 24; i++) frame(i < 21);
    assert.equal(walls['all'].get(edge)!.ruin, 0);
    assert.equal(houses['heaps'].size, 0);
  } finally {
    walls.dispose(); houses.dispose(); ground.dispose(); stuff.dispose(); shade.dispose();
  }
});
