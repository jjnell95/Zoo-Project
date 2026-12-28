import test from 'node:test';
import assert from 'node:assert/strict';
import { idx } from '../src/core/grid.ts';
import { expandZoo, expansionSizes } from '../src/sim/expand.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { lies, wasteIn } from '../src/sim/waste.ts';
import { barrierModel } from '../src/render/models.ts';
import { itemModel } from '../src/render/models.ts';
import { eaten, helping, neglected, pieces, ruinOf } from '../src/render/models-worn.ts';
import { BARRIER_IDS } from '../src/content/index.ts';
import { field, herd, hire, yard } from './fixture-people.ts';
import { box, ok } from './core-util.ts';

test('heaps fall where the animals are, and a keeper goes from one to the next until the exhibit is clean',()=>{
  const s=field(),e=yard(s,8,8,14,12);herd(s,'zebra',12,13,4);e.food=20;
  for(let i=0;i<1500&&wasteIn(s,e.id).length<4;i++){s.step();e.food=20;}
  const n=wasteIn(s,e.id).length,before=e.dirt;
  assert.ok(n>=4);
  for(const p of s.state.waste!)assert.equal(lies(s,p),e.id);
  const text=saveSim(s),copy=loadSim(text);assert.equal(saveSim(copy),text);
  const k=hire(s,'keeper',15,24),stops=new Set<string>();let least=n,mid=0;
  for(let i=0;i<900&&wasteIn(s,e.id).length;i++){
    s.step();e.food=20;
    if(k.task.type==='clean'&&k.state==='work')stops.add(`${Math.floor(k.x)},${Math.floor(k.y)}`);
    const now=wasteIn(s,e.id).length;if(now<least){if(now)mid=e.dirt;least=now;}
  }
  assert.equal(wasteIn(s,e.id).length,0);
  assert.ok(stops.size>=2,'worked in several places');
  assert.ok(mid>0&&mid<before,'each heap taken away is some of the dirt');
  assert.ok(e.dirt<8,`${e.dirt}`);
});

test('building over a heap, closing an exhibit and growing the zoo leave no heap where it cannot be',()=>{
  const s=field(),e=yard(s,8,8,10,8),w=s.state.world;herd(s,'zebra',12,12,3);
  s.state.waste=[{x:10.5,y:10.5,size:1},{x:14.5,y:12.5,size:1}];const before=saveSim(s);
  ok(s,{type:'terrain',tiles:box(s,10,10,1,1),terrain:'fresh'});
  assert.equal(wasteIn(s,e.id).length,1);
  assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
  const wide=expandZoo(s,Math.max(...expansionSizes(s.state)));
  assert.equal(wide.state.waste!.length,2);for(const p of wide.state.waste!)assert.ok(lies(wide,p),`${p.x},${p.y}`);
  assert.equal(idx(w,1,0),1);
});

test('every fence shows neglect without losing its posts, and a dinner gets smaller by the helping',()=>{
  assert.deepEqual([100,45,44,22,21,1].map(ruinOf),[0,0,1,1,2,2]);
  let changed=0;
  for(const id of BARRIER_IDS){
    const g=barrierModel(id,false).body;if(!g?.attributes.position)continue;
    for(const bad of [1,2] as const)for(const seed of [0,1,2]){
      const r=neglected(g,bad,seed),p=r.attributes.position.array;
      assert.ok(p.length>0&&p.length<=(g.index?g.index.count*3:g.attributes.position.count*3),id);
      for(const v of p)assert.ok(Number.isFinite(v)&&Math.abs(v)<4,id);
      r.computeBoundingBox();g.computeBoundingBox();
      assert.ok(r.boundingBox!.max.y>g.boundingBox!.max.y*.6,`${id} still stands`);
      if(p.length<(g.index?g.index.count*3:g.attributes.position.count*3)||bad===2)changed++;
    }
  }
  assert.ok(changed>20);
  assert.deepEqual([20,10,3,0.1].map(f=>helping(f,20)),[3,2,1,1]);
  for(const what of ['meat','fish','greens','grass','seeds','browse','roots'] as const){
    const full=itemModel(what),size=(g:typeof full)=>pieces(g.index?g.toNonIndexed():g).length;
    const half=eaten(full,2),last=eaten(full,1);
    half.computeBoundingBox();last.computeBoundingBox();full.computeBoundingBox();
    assert.ok(size(last)<=size(half)&&size(half)<=size(full),what);
    assert.ok(last.boundingBox!.max.y<=half.boundingBox!.max.y+1e-6&&last.boundingBox!.max.y<full.boundingBox!.max.y,what);
  }
});
