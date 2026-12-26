import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { TANK_DEPTH } from '../src/core/types.ts';
import { tx,ty } from '../src/core/grid.ts';
import { tileOf } from '../src/sim/derive.ts';
import { divePose,workAt } from '../src/sim/diving.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { gateTiles } from '../src/sim/staff-nav.ts';
import { habitatPrint,newEnclosure } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { arrangeReef } from '../src/sim/arrange-exhibit.ts';
import { saveSim,loadSim } from '../src/sim/sim.ts';
import { PeopleRenderer } from '../src/render/people.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

function aquarium(id:SpeciesId='clownfish'){
  const park=field({freeBuild:true});
  const p=newEnclosure(park,id);
  p.shape='bend';p.width=11;p.depth=9;
  const bed=arrangeReef(park,p,habitatPrint(park,p)!,'channel');
  if(typeof bed==='string')assert.fail(bed);
  const trial=tryExhibit(park,bed.layout.print);
  if(typeof trial==='string')assert.fail(trial);
  return trial;
}
const tick=(s:Sim)=>{s.state.tick++;tickStaff(s);};

test('a requested dive follows the ladder through a bent reef, services it once and returns after save/load',()=>{
  const t=aquarium(),s=t.sim,e=s.state.exhibits[0],w=s.state.world;
  const cmd={type:'dive',exhibit:e.id} as const;
  assert.match(s.preview(cmd).reason??'',/Hire a marine biologist/);
  e.dirt=27;e.waterQuality=72;
  assert.equal(t.perform(s.state.animals[0].id,'diver'),'');
  const p=s.state.staff[0];
  for(let i=0;i<65&&!p.dive;i++)t.step();
  const d=p.dive;
  assert.ok(d);
  assert.equal(s.preview(cmd).ok,false);
  assert.equal(d.tiles[0],gateTiles(s,e).in);
  assert.ok(d.tiles.length>2);
  for(const [i,q] of d.tiles.entries()){
    assert.equal(s.d.exhibitAt[q],e.id);
    const prev:number=d.tiles[i-1];
    if(i)assert.equal(Math.abs(tx(w,q)-tx(w,prev))+Math.abs(ty(w,q)-ty(w,prev)),1);
  }
  while(s.state.tick<workAt(d)-1)t.step();
  const at=divePose(w,d,s.state.tick);
  assert.ok(at.swim===1&&at.depth>.2&&at.depth<TANK_DEPTH&&at.still);
  assert.equal(p.x,at.x);assert.equal(p.y,at.y);
  assert.equal(e.waterQuality,72);
  const loaded=loadSim(saveSim(s));
  assert.deepEqual(loaded.state.staff[0].dive,d);
  const scene=new THREE.Scene(),people=new PeopleRenderer(scene);
  const until=p.until;
  while(s.state.tick<until){
    tick(s);tick(loaded);
    if(p.dive){
      assert.ok(e.waterQuality>72&&e.dirt<27);
      const q=divePose(w,p.dive,s.state.tick);
      if(q.swim===1)assert.equal(s.d.exhibitAt[tileOf(w,p)],e.id);
      assert.deepEqual(loaded.state.staff[0],p);
    }
    if(s.state.tick===workAt(d)){
      people.sync(s,1,1);
      for(const [piece,n] of [['suit',1],['arms',2],['legs',2],['fins',2],['bubbles',1]] as const){
        const m=scene.getObjectByName('Diver '+piece) as THREE.InstancedMesh;
        assert.ok(m&&m.count>=n,piece);
        assert.ok(m.instanceMatrix.array.every(Number.isFinite));
      }
    }
  }
  assert.equal(loaded.state.exhibits[0].waterQuality,e.waterQuality);
  assert.ok(p.state==='idle'&&!p.dive&&p.done===1);
  assert.equal(tileOf(w,p),gateTiles(s,e).out);
  people.sync(s,1,2);
  assert.equal((scene.getObjectByName('Diver suit') as THREE.InstancedMesh).count,0);
  people.dispose();
  assert.equal(scene.getObjectByName('Diver suit'),undefined);
});

test('biologists deliver a meal underwater and never duplicate it, even after a reload',()=>{
  const s=aquarium('axolotl').sim,e=s.state.exhibits[0],w=s.state.world;
  const gate=gateTiles(s,e);
  ok(s,{type:'hire',role:'aquarist',x:tx(w,gate.out)+.5,y:ty(w,gate.out)+.5});
  const p=s.state.staff[0];
  e.food=0;e.waterQuality=100;e.dirt=0;
  for(let n=0;n<180&&!p.dive?.served;n++)tick(s);
  assert.ok(p.dive?.served&&p.task.type==='feed');
  assert.ok(e.food>0&&p.done===1);
  const copy=loadSim(saveSim(s)),until=p.until;
  for(const game of [s,copy]){
    while(game.state.tick<until)tick(game);
    assert.equal(game.state.staff[0].done,1);
    assert.equal(game.state.exhibits[0].fedAt,e.fedAt);
  }
});

test('a moved gate, a relocated worker or an unsafe tank do not strand a diver',()=>{
  for(const action of ['gate','move'] as const){
    const t=aquarium(),s=t.sim,e=s.state.exhibits[0];
    assert.equal(t.perform(s.state.animals[0].id,'diver'),'');
    for(let i=0;i<39;i++)t.step();
    const p=s.state.staff[0],d=p.dive;
    assert.ok(d);
    if(action==='gate'){e.gate=-1;t.step();}
    else ok(s,{type:'moveStaff',id:p.id,x:3.5,y:3.5});
    assert.equal(p.dive,undefined);
    assert.equal(p.state,'idle');
    assert.equal(p.done,0);
  }
  const t=aquarium('anglerfish'),s=t.sim;
  assert.ok(!t.activities(s.state.animals[0].id).some(q=>q.key==='diver'));
  assert.match(s.preview({type:'dive',exhibit:s.state.exhibits[0].id}).reason??'',/rim/);
});
