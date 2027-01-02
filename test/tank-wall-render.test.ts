import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { vEdge } from '../src/core/grid.ts';
import { BARRIERS, BARRIER_IDS, SPECIES } from '../src/content/index.ts';
import { barrierHeight } from '../src/content/barriers.ts';
import { barrierModel } from '../src/render/models.ts';
import { Ground } from '../src/render/view-ground.ts';
import { FrameDemand } from '../src/render/view-pace.ts';
import { Shade } from '../src/render/view-shade.ts';
import { Barriers, Houses, Stuff } from '../src/render/view-objects.ts';
import { Stage } from '../src/render/view.ts';
import { tryFence } from '../src/sim/animal-escape.ts';
import { build, field, herd, must, yard } from './fixture-people.ts';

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

test('Crowds defers hidden wear, shows real damage and refreshes before a paused condition check',()=>{
  const sim=field(),w=sim.state.world,edge=vEdge(w,17,14);
  yard(sim,9,10,8,7,'stockade');
  const b=build(sim,'spring_washrooms',21,21);
  const scene=new THREE.Scene(),shade=new Shade(),stuff=new Stuff(shade),ground=new Ground(scene,shade,sim);
  const walls=new Barriers(scene,stuff,ground),houses=new Houses(scene,stuff,ground);
  const panel=()=>walls['all'].get(edge)!;
  const eye=new THREE.Vector3(1,1,1);
  const paint=(crowd:boolean)=>houses.tick(sim,1/60,false,[],eye,false,undefined,crowd);
  try {
    ground.readTiles(sim);walls.sync(sim);houses.sync(sim);
    const house=houses['all'].get(b.id)!;
    const original=panel();
    assert.equal(original.cond,100);
    w.barrierCond[edge]=81;b.condition=81;
    walls.weather(sim,.85,false,false);paint(true);
    assert.equal(panel().cond,100);assert.equal(house.cond,10);
    // The clock and camera stay still when the layer is switched on.
    walls.weather(sim,0,false,true);paint(false);
    assert.equal(panel().cond,81);assert.equal(house.cond,8);
    b.open=false;w.barrierCond[edge]=19;
    walls.weather(sim,.85,false,false);paint(true);
    assert.equal(house.open,false);assert.equal(panel().ruin,2);
    w.barrierCond[edge]=100;
    walls.weather(sim,.85,false,false);
    assert.equal(panel().ruin,0);assert.equal(panel().cond,100);
  } finally {
    walls.dispose();houses.dispose();ground.dispose();stuff.dispose();shade.dispose();
  }
});

test('a knock tests the damaged panel without rebuilding every tank and house',()=>{
  const s=field(),w=s.state.world;
  yard(s,9,10,8,7,'concrete_wall');
  const [animal]=herd(s,'giraffe',12,13,1);
  animal.happiness=0;
  const view=new Stage(s,true);
  const frame=()=>view.frame(.016,1,null,null);
  try {
    frame();
    let reseated=0,tanks=0,edge=-1;
    const place=view.houses.reseat.bind(view.houses),fill=view.water.buildTanks.bind(view.water);
    view.houses.reseat=(...args)=>{reseated++;place(...args);};
    view.water.buildTanks=(...args)=>{tanks++;fill(...args);};
    const off=s.on('barriers',e=>{if (e.wearOnly)edge=e.edges[0];});
    for(let i=0;i<500&&edge<0;i++)tryFence(s,animal,SPECIES.giraffe);
    off();
    assert.ok(edge>=0 && w.barrierCond[edge]<100);
    // The same frame shows a shove crossing the visible damage threshold.
    w.barrierCond[edge]=19;
    frame();
    assert.equal(view.barriers['all'].get(edge)?.ruin,2);
    assert.equal(reseated,0);assert.equal(tanks,0);
    yard(s,23,19,7,7,'tank_glass');
    frame();
    assert.ok(reseated>0&&tanks>0);
  } finally {view.dispose();}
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

test('a tank changed between salt and fresh water has its floor built again, and so has one changed back', () => {
  const sim = field(); yard(sim, 9, 10, 8, 7, 'reef_wall');
  const e = sim.state.exhibits.find(e => e.tank)!, was = e.salinity, stage = new Stage(sim, true), frame = () => stage.frame(.016, 1, null, null);
  try {
    frame();
    const touched = new Set<number>(), touch = stage.ground.touch.bind(stage.ground);
    stage.ground.touch = (tiles, ...rest) => { for (const i of tiles ?? []) touched.add(i); return touch(tiles, ...rest); };
    const all = () => { frame(); const got = e.tiles.every(i => touched.has(i)); touched.clear(); return got; };
    assert.ok(!all());
    must(sim, { type: 'setSalinity', exhibit: e.id, salinity: was === 'salt' ? 'fresh' : 'salt' });
    assert.ok(all()); assert.ok(!all());
    assert.ok(sim.undo().ok);
    assert.ok(all());
  } finally { stage.dispose(); }
});
