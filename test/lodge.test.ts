import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { doorway, ROOF_STICKS, twigTrees } from '../src/core/lodge.ts';
import { lodgeMotion, onRoof, plinth, twigAt } from '../src/render/animals-lodge.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { tileAt, wetAt } from '../src/sim/animal-nav.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { branchTree } from '../src/sim/lodge.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, must } from './fixture-people.ts';

const park=field({freeBuild:true});
function creek(variation=0,rot:0|1|2|3=0,flip=false){
  const p={...newEnclosure(park,'beaver'),variation};
  const trial=tryExhibit(park,turnPrint(habitatPrint(park,p)!.print,rot,flip));
  if(typeof trial==='string')throw Error(trial);
  const s=trial.sim,[a,other]=s.state.animals;
  const lodge=s.state.buildings.find(q=>q.def==='beaver_lodge')!;
  const invite={type:'invite',id:a.id,building:lodge.id,activity:'sticks'} as const;
  return {trial,s,a,other,lodge,invite};
}

test('a real tree supplies a branch, even after rotation and on a one-tile bank',()=>{
  let swims=0;
  for(const n of [0,1,7,98,129,197])for(const rot of [0,1,2,3] as const){
    const {trial,s,a,lodge}=creek(n,rot,n===7);
    assert.ok(lodge&&trial.activities(a.id).some(k=>k.key==='sticks'));
    assert.equal(trial.perform(a.id,'sticks'),'');
    const p=branchTree(s,a)!;
    assert.ok(twigTrees.has(p.def)&&!wetAt(s,tileAt(s,p.x,p.y)));
    const stages=new Set<string>();
    let wet=false;
    for(let t=0;t<575&&a.gather;t++){
      const g=a.gather;
      stages.add(g.stage);
      assert.equal(g.lodge,lodge.id);
      assert.ok(habitWord(s,a));
      if(g.stage==='gnaw')assert.ok(Math.hypot(a.x-p.x,a.y-p.y)<.813);
      if(g.stage==='carry'&&wetAt(s,tileAt(s,a.x,a.y)))wet=true;
      if(g.stage==='weave'){
        const front=doorway(lodge);
        assert.ok(Math.hypot(a.x-front.x,a.y-front.y)<.99);
      }
      trial.step();
      assert.ok(Math.hypot(a.x-a.px,a.y-a.py)<.193);
    }
    if(wet)swims++;
    assert.deepEqual([...stages],['seek','gnaw','carry','weave']);
    assert.equal(lodge.sticks,1);
    assert.equal(a.gather,undefined);
  }
  assert.ok(swims>12);
});

test('an invitation reserves a lodge, survives a save mid-swim and lays the stick at the same point as the roof',()=>{
  const {trial,s,a,other,lodge,invite}=creek();
  const before=saveSim(s);
  assert.ok(s.preview(invite).ok);
  assert.ok(!s.preview({...invite,building:s.state.buildings[0].id}).ok);
  assert.equal(saveSim(s),before);
  must(s,invite);
  assert.ok(!s.apply({...invite,id:other.id}).ok);
  while(s.state.tick<390&&!(a.gather?.stage==='carry'&&a.act==='swim'))trial.step();
  assert.equal(String(a.gather?.stage),'carry');
  const copy=loadSim(saveSim(s)),twin=copy.d.byId.animal(a.id)!;
  for(let t=0;t<390&&a.gather;t++){
    if(a.gather.stage==='weave'&&a.actUntil-s.state.tick===1){
      const o=new THREE.Object3D(),w=s.state.world;
      twigAt(o,new THREE.Vector3(a.x,0,a.y),a.heading,.84,s.state.tick,lodgeMotion(a,1)!,lodge,w);
      const last=onRoof(lodge,plinth(w,lodge),0);
      assert.ok(o.position.distanceTo(new THREE.Vector3(last.x,last.y,last.z))<.001);
      assert.deepEqual(last,onRoof(lodge,plinth(w,lodge),ROOF_STICKS));
    }
    trial.step();copy.state.tick++;moveAnimals(copy);
    assert.deepEqual(twin.gather,a.gather);assert.equal(twin.x,a.x);assert.equal(twin.y,a.y);
  }
  assert.equal(copy.d.byId.building(lodge.id)!.sticks,1);
  assert.equal(lodge.sticks,1);
  assert.equal(loadSim(saveSim(s)).d.byId.building(lodge.id)!.sticks,1);
});

test('landscaping interrupts only the part of the trip which still depends on that object',()=>{
  for(const edit of ['tree','cut','lodge','move']){
    const {trial,s,a,lodge,invite}=creek();
    must(s,invite);
    const tree=branchTree(s,a)!;
    for(let i=0;i<350&&a.gather?.stage!==(edit==='tree'?'gnaw':'carry');i++)trial.step();
    if(edit==='move')must(s,{type:'moveAnimal',id:a.id,x:tree.x,y:tree.y});
    else if(edit==='lodge')must(s,{type:'removeBuilding',id:lodge.id});
    else must(s,{type:'bulldoze',tiles:[tileAt(s,tree.x,tree.y)],what:'props'});
    if(edit==='cut')for(let t=0;t<480&&a.gather;t++)trial.step();
    else if(edit!=='move')trial.step();
    assert.equal(a.gather,undefined,edit);
    assert.equal(lodge.sticks,edit==='cut'?1:undefined,edit);
  }
});
