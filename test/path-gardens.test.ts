import assert from 'node:assert/strict';
import test from 'node:test';
import { PROPS } from '../src/content/props.ts';
import { walks } from '../src/core/garden-walk.ts';
import { idx } from '../src/core/grid.ts';
import { firstGarden, gardenPaths, pathGarden, pathMix, pathStyles } from '../src/sim/path-gardens.ts';
import { entranceTile, plantedPaths, viewSpotInfo } from '../src/sim/paths.ts';
import { waterAt } from '../src/sim/world.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { box, field, must, pave, smallZoo } from './fixture-people.ts';

test('a garden follows connected paths, honors walking distance and leaves old plants in place',()=>{
  const s=field(),w=s.state.world,{x,y}=s.state.entrance;
  pave(s,x,y-30,1,31);
  pave(s,x+2,y-12,1,6);
  const blocked=idx(w,x+1,y-9),island=idx(w,x+2,y-9);
  must(s,{type:'prop',items:[{def:'oak',x:x+1.5,y:y-8.5}]});
  assert.equal(plantedPaths(s),1);
  const gate=entranceTile(s),near=gardenPaths(s,gate,8),all=gardenPaths(s);
  assert.ok(near.includes(gate-8*w.w));
  assert.ok(!near.includes(gate-9*w.w));
  assert.ok(!all.includes(island));
  assert.deepEqual(gardenPaths(s,island,9),[]);
  const before=saveSim(s),money=s.state.money;
  for(const style of pathStyles){
    const opts={...firstGarden,style,density:'lush'} as const;
    const plan=pathGarden(s,all,opts),{cmd,beds,canopy,shore,lights}=plan;
    assert.deepEqual(pathGarden(s,[island,...all].reverse(),opts),plan);
    assert(cmd.items.some(q=>q.def===walks[style].tree),style);
    assert(pathMix(opts).ids.every(id=>!!PROPS[id]));
    assert(canopy.length&&beds.length&&lights.length);
    const tiles=new Set([...beds,...canopy,...shore]);
    assert(!tiles.has(blocked));
    assert(cmd.items.every(p=>Math.abs(Math.floor(p.x)-x)<=1&&tiles.has(idx(w,Math.floor(p.x),Math.floor(p.y)))));
    const projected=plantedPaths(s,tiles),preview=s.preview(cmd);
    assert.ok(preview.ok&&!preview.declined?.length,preview.reason);
    assert.equal(saveSim(s),before);
    assert.equal(must(s,cmd).cost,preview.cost);
    assert.equal(s.state.money,money-preview.cost);
    assert.equal(plantedPaths(s),projected);
    assert.equal(pathGarden(s,all,opts).cmd.items.length,0);
    assert.equal(plantedPaths(loadSim(saveSim(s))),projected);
    assert(s.undo().ok);
    assert.equal(saveSim(s),before);
  }
});

test('all path styles preserve keepers’ routes, views, buildings and habitat plants',()=>{
  const s=smallZoo(),w=s.state.world;
  const views=()=>s.state.exhibits.map(e=>viewSpotInfo(s,e.id).map(q=>[q.tile,q.quality]));
  const before=views(),paths=gardenPaths(s);
  for(const style of pathStyles){
    for(const low of [true,false]){
      const draft=pathGarden(s,paths,{...firstGarden,style,low,density:'lush'});
      assert(draft.cmd.items.length>10);
      for(const p of draft.cmd.items){
        const t=idx(w,Math.floor(p.x),Math.floor(p.y));
        assert(!w.path[t]&&!s.d.exhibitAt[t]&&!s.d.buildingAt[t]&&!s.d.propsAt.get(t)?.length);
        if(low)assert(PROPS[p.def].height<=.24,p.def);
      }
      if(low)assert.equal(draft.canopy.length+draft.lights.length,0);
      const q=must(s,draft.cmd);
      assert(!q.declined?.length);
      assert.deepEqual(views(),before);
      assert(s.undo().ok);
    }
  }
});

test('pond plants only grow on fresh water and land planting respects the selected density',()=>{
  const s=field(),w=s.state.world,{x,y}=s.state.entrance;
  pave(s,x,y-40,1,41);
  must(s,{type:'terrain',tiles:box(s,x-2,y-40,2,25),terrain:'jade_stream'});
  must(s,{type:'terrain',tiles:box(s,x+1,y-40,2,25),terrain:'salt'});
  const paths=gardenPaths(s);
  let previous=0;
  for(const density of ['light','natural','lush'] as const){
    const plan=pathGarden(s,paths,{...firstGarden,density,lanterns:false});
    assert.equal(plan.lights.length,0);
    assert(plan.cmd.items.length>previous,density);
    previous=plan.cmd.items.length;
    if(density==='lush')assert.ok(plan.shore.length);
    for(const t of plan.shore)assert.equal(t%w.w,x-1);
    for(const p of plan.cmd.items){
      const water=waterAt(w,idx(w,Math.floor(p.x),Math.floor(p.y)));
      assert.notEqual(water,'salt');
      assert.equal(water==='fresh',p.def==='floating_heart');
    }
    assert(!must(s,plan.cmd).declined?.length);
    assert(s.undo().ok);
  }
});
