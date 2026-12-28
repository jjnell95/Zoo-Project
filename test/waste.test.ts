import test from 'node:test';
import assert from 'node:assert/strict';
import { idx } from '../src/core/grid.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';
import { expandZoo, expansionSizes } from '../src/sim/expand.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { lies, wasteIn } from '../src/sim/waste.ts';
import { barrierModel } from '../src/render/models.ts';
import { itemModel } from '../src/render/models.ts';
import { eaten, helping, neglected, pieces, ruinOf } from '../src/render/models-worn.ts';
import { BARRIER_IDS } from '../src/content/index.ts';
import { Stage } from '../src/render/view.ts';
import { RATIONS, rationFor } from '../src/content/rations.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { field, herd, hire, smallZoo, yard } from './fixture-people.ts';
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

test('the last heap washes away when an empty exhibit becomes clean without a keeper', () => {
  const s = field(), e = yard(s, 8, 8, 12, 12);
  e.dirt = 14;
  s.state.waste = [{ x: 12.5, y: 12.5, size: 1 }];
  for (let i = 0; i < TICKS_PER_DAY; i++) s.step();
  assert.equal(wasteIn(s, e.id).length, 1);
  for (let i = 0; i < 10 * TICKS_PER_DAY; i++) s.step();
  assert.equal(e.dirt, 0);
  assert.equal(wasteIn(s, e.id).length, 0);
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

test('two people for six exhibits still keep up, now that they walk from heap to heap',()=>{
  let dirt=0,n=0;
  for(const turn of [1,2,3,4]){
    const s=smallZoo({services:false}),keepers=s.state.staff.filter(p=>p.role==='keeper');s.state.rng=(s.state.rng+turn*977)>>>0;
    while(keepers.length>2)ok(s,{type:'fire',id:keepers.pop()!.id});
    while(keepers.length<2)keepers.push(hire(s,'keeper'));
    for(let i=0;i<4000;i++){s.step();if(i>600&&i%20===0)for(const e of s.state.exhibits)if(!e.tank){dirt+=e.dirt;n++;}}
  }
  // About 33, as it was when a keeper did it all from the gate. One run differs from the next by a few points, so this catches only a round that has become much slower.
  assert.ok(dirt/n<42,`mean dirt ${(dirt/n).toFixed(1)}`);
});

test('the first heap in a filthy old zoo takes as long to clear as all that dirt',()=>{
  const s=field(),e=yard(s,8,8,12,10);herd(s,'zebra',12,12,2);const k=hire(s,'keeper',12.2,12.5);
  const time=(dirt:number)=>{
    e.food=20;e.dirt=dirt;s.state.waste=[{x:13.5,y:13.5,size:1}];
    let work=0;for(let i=0;i<900&&s.state.waste!.some(p=>p.x===13.5);i++){e.food=20;s.step();if(k.task.type==='clean'&&k.state==='work')work++;}
    return work;
  };
  const little=time(28),lots=time(98);
  assert.ok(little>=4&&lots>little*2,`${little} and ${lots} ticks`);
});

test('building elsewhere leaves every heap on show, and a tank shows only food for those who live there',()=>{
  const s=field(),e=yard(s,8,8,10,8);s.state.waste=[{x:10.5,y:10.5,size:1},{x:14.5,y:12.5,size:1,meat:true}];
  assert.equal(wasteIn(s,e.id).length,2);
  const stage=new Stage(s,true),houses=(stage as unknown as {houses:{heaps:Map<unknown,number>;piles:Map<string,{left:number}>}}).houses;
  stage.rig.resize(800,600);stage.rig.place(12,12,20);
  const go=(n:number)=>{for(let i=0;i<n;i++)stage.frame(1/30,1,null,null);};
  go(40);assert.equal(houses.heaps.size,2);
  for(let i=0;i<12;i++){ok(s,{type:'terrain',tiles:box(s,30+i,8,1,1),terrain:'sand'});go(1);assert.equal(houses.heaps.size,2,`edit ${i}`);}
  const pool=yard(s,24,14,8,8,'tank_glass','salt');assert.ok(pool.tank);
  const fish=spawnAnimal(s,'penguin','m',27,18),other=spawnAnimal(s,'marine_iguana','f',28,18);
  pool.food=9;go(40);
  const ids=Object.keys(RATIONS),shown=()=>new Set([...houses.piles].filter(([k])=>k.startsWith(pool.id+':')).map(([,p])=>ids[p.left]));
  assert.deepEqual([...shown()].sort(),[rationFor('penguin'),rationFor('marine_iguana')].sort());
  s.state.animals=s.state.animals.filter(a=>a!==other);assert.ok(fish);
  go(40);assert.deepEqual([...shown()],[rationFor('penguin')]);
  stage.dispose();
});
