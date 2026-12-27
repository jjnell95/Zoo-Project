import test from 'node:test';
import assert from 'node:assert/strict';
import { PROPS, TERRAIN_IDS } from '../src/content/index.ts';
import type { SpeciesId } from '../src/core/types.ts';
import { edgeTiles } from '../src/core/grid.ts';
import { growsOn } from '../src/core/roots.ts';
import { dietFor, foragesOn } from '../src/core/reef-life.ts';
import { tileOf } from '../src/sim/derive.ts';
import { exhibitGarden, KEEP_OPEN, PLANT_HERE } from '../src/sim/exhibit-garden.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { courseFor, reserveCourse } from '../src/sim/lure-lane.ts';
import { assess } from '../src/sim/preview-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { waterAt } from '../src/sim/world.ts';
import { field, must, yard } from './fixture-people.ts';

function bare(id:SpeciesId,foliage=0){
  const s=field({freeBuild:true}),enc={...newEnclosure(s,id),foliage};
  const trial=tryExhibit(s,habitatPrint(s,enc)!.print);
  if(typeof trial==='string')throw Error(trial);
  return trial.sim;
}

test('the exact quoted positions and care scores carry into an existing exhibit and through save, undo and redo',()=>{
  for(const id of ['tiger','walrus','moose','hawksbill','archerfish','dugong','axolotl','zebra'] as const){
    const s=bare(id),e=s.state.exhibits[0],old=saveSim(s),p=exhibitGarden(s,e),q=p.design();
    assert.ok(q.ok,id+' '+q.reason);
    assert.deepEqual(q,p.design());
    assert.notDeepEqual(q.plants,p.design({seed:2}).plants);
    assert.equal(saveSim(s),old);
    const plants=structuredClone(s.state.props);
    const n=plants.length;
    assert.ok(q.changes[0].after>q.changes[0].before,id);
    const w=s.state.world;
    for(const item of q.plants){
      const t=tileOf(w,item);
      assert.equal(s.d.exhibitAt[t],e.id);
      assert.ok(growsOn(PROPS[item.def],e.tank?e.salinity:waterAt(w,t),e.tank));
      assert.ok(!s.d.buildingAt[t]&&t!==e.foodAt&&!edgeTiles(w,e.gate).includes(t));
      assert.ok(!s.state.animals.some(a=>tileOf(w,a)===t));
    }
    must(s,q.cmd);
    assert.deepEqual(s.state.props.slice(0,n),plants);
    assert.deepEqual(s.state.props.slice(n).map(({id,...p})=>p),q.plants);
    assert.ok(Math.abs(assess(s,e).get(id)!.score-q.changes[0].after)<.005);
    const fresh=loadSim(saveSim(s));
    assert.deepEqual(fresh.state.props,s.state.props);
    assert.ok(s.undo().ok);
    assert.deepEqual(s.state.props,plants);
    assert.ok(s.redo().ok);
    assert.deepEqual(s.state.props.slice(n).map(({id,...p})=>p),q.plants);
  }
});

test('an aquarium can grow feeding beds for its own residents, including a freshwater hunt',()=>{
  for(const id of ['hawksbill','manatee','yellow_tang','parrotfish','archerfish','mandarinfish'] as const){
    const s=bare(id),a=s.state.animals[0],p=exhibitGarden(s,s.state.exhibits[0]),q=p.design({style:'forage'});
    assert.ok(q.ok,id+' '+q.reason);
    assert.ok(q.plants.every(b=>foragesOn(dietFor(a)!,b.def)));
    assert.ok(p.design().plants.some(b=>foragesOn(dietFor(a)!,b.def)));
    const specimen=p.food[0].id;
    const specific=p.design({plant:specimen,count:4});
    assert.equal(specific.plants.length,4);
    assert.ok(specific.plants.every(b=>b.def===specimen));
  }
});

test('a map can isolate one planted corner without blocking a lure course or touching the exhibit next door',()=>{
  const s=bare('cheetah'),e=s.state.exhibits[0],b=s.state.buildings.find(q=>q.def==='lure_reel')!;
  const course=courseFor(s,b),lane=new Set<number>();
  reserveCourse(s,b,lane);
  assert.ok(lane.size>=4);
  const garden=exhibitGarden(s,e);
  for(const t of lane)assert.equal(garden.free[garden.index(t)],0);
  garden.drawing.tiles.fill(KEEP_OPEN);
  assert.equal(garden.design().ok,false);
  const spot=garden.free.findIndex(v=>v===4);
  garden.drawing.tiles[spot]=PLANT_HERE;
  const q=garden.design({plant:'acacia',count:1});
  assert.ok(q.ok,q.reason);
  assert.equal(q.plants.length,1);
  assert.equal(garden.index(tileOf(s.state.world,q.plants[0])),spot);
  must(s,q.cmd);
  assert.deepEqual(courseFor(s,b),course);
  const park=field(),w=park.state.world,one=yard(park,10,10,7,9),two=yard(park,17,10,7,9);
  const old=saveSim(park),plan=exhibitGarden(park,one).design({count:8,plant:'oak'});
  assert.equal(saveSim(park),old);
  const funds=park.state.money;
  assert.ok(plan.ok&&plan.cost>0);
  must(park,plan.cmd);
  assert.equal(park.state.money,funds-plan.cost);
  assert.ok(park.state.props.every(b=>!two.tiles.includes(tileOf(w,b))));
  assert.ok(park.undo().ok);
  assert.equal(park.state.money,funds);
  const planting=exhibitGarden(park,one);
  park.state.money=PROPS.oak.cost*3;
  assert.equal(planting.design({count:8,plant:'oak'}).ok,false);
  assert.equal(planting.affordable({plant:'oak'},8),3);
  park.state.money=0;
  assert.equal(planting.affordable({plant:'oak'},8),0);
});

test('a brush respects hand-painted crossings, trails, wallows and water even on a bare exhibit',()=>{
  const s=field(),e=yard(s,14,14,11,11),world=s.state.world;
  const tiles=e.tiles.slice(39,43);
  for(const [k,terrain] of (['fresh_ford','salt_shelf','game_trail','wallow'] as const).entries()){
    must(s,{type:'terrain',terrain,tiles:[tiles[k]]});
    assert.equal(TERRAIN_IDS[world.terrain[tiles[k]]],terrain);
  }
  const p=exhibitGarden(s,e);
  for(const t of tiles)assert.equal(p.free[p.index(t)],0);
  const full=p.design({count:100,style:'shore',plant:'reeds'});
  assert.ok(full.ok,full.reason);
  for(const item of full.plants){
    const t=tileOf(world,item);
    assert.equal(waterAt(world,t),null);
    assert.ok(!tiles.includes(t));
  }
});
