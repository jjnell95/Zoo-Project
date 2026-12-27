import test from 'node:test';
import assert from 'node:assert/strict';
import { CROSSING_TICKS, crossing, riverAt, riverText } from '../src/core/hippos.ts';
import { TERRAIN_IDS } from '../src/content/index.ts';
import { field, yard } from './fixture-people.ts';
import { box, ok } from './core-util.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { tryActivity } from '../src/sim/animal-activities.ts';
import { region, tileAt } from '../src/sim/animal-nav.ts';
import { stillUnder, seekRiver } from '../src/sim/hippos.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';

test('hippos sink, walk and push up for air in left, right and central designer pools',()=>{
  const park=field({freeBuild:true}),before=saveSim(park);
  for(const id of ['hippo','pygmy_hippo'] as const){
    for(const pool of ['left','right','center'] as const){
      for(const variation of [0,2,30,67]){
        const plan={...newEnclosure(park,id),pool,variation};
        const trial=tryExhibit(park,habitatPrint(park,plan)!.print);
        if(typeof trial==='string')assert.fail(trial);
        const {sim:s}=trial,a=s.state.animals[0];
        assert.equal(trial.perform(a.id,'riverbed'),'');
        const stages=new Set<string>();
        let n=0,distance=0;
        for(let i=0;i<510&&(a.plan==='submerge'||a.plan==='riverbed');i++){
          const m=riverAt(a,s.state.tick);
          if(m){
            assert.ok(stillUnder(s,a));
            assert.equal(m.t,n++);
            stages.add(riverText(a,s.state.tick));
            assert.equal(TERRAIN_IDS[s.state.world.terrain[tileAt(s,a.x,a.y)]],'fresh_pool');
            distance+=Math.hypot(a.x-a.px,a.y-a.py);
          }
          trial.step();
        }
        assert.equal(n,CROSSING_TICKS,id+' '+pool+' '+variation);
        assert.ok(distance>1.2);
        for(const key of ['Walking on the riverbed','Bounding under water','Pushing off the bottom','Taking a breath']){
          assert.ok(stages.has(key),key);
        }
        assert.equal(a.act,'swim');
        assert.notEqual(a.plan,'riverbed');
      }
    }
  }
  assert.equal(saveSim(park),before);
});

function pool(){
  const s=field({freeBuild:true}),e=yard(s,9,10,13,11,'rampart','sand');
  const tiles=box(s,11,13,9,5);
  ok(s,{type:'terrain',tiles,terrain:'fresh_pool'});
  const a=spawnAnimal(s,'hippo','m',12.5,14.5);
  return {s,a,e,tiles};
}
test('a riverbed lane has to be deep, clear and continuous, including after a landscape edit',()=>{
  const {s,a,e,tiles}=pool();
  assert.ok(seekRiver(s,a,region(s,e.id)!));
  assert.equal(a.plan,'riverbed');
  for(let i=0;i<30;i++)s.step();
  assert.equal(riverAt(a,s.state.tick)?.bed,1);
  assert.match(tryActivity(s,a,'drink'),/air/);
  const x=Math.floor((a.x+a.tx)*.5);
  ok(s,{type:'terrain',tiles:box(s,x,13,1,5),terrain:'fresh_ford'});
  assert.ok(!stillUnder(s,a));
  s.step();
  assert.equal(riverAt(a,s.state.tick),undefined);
  for(const terrain of ['fresh','fresh_ford','salt_pool'] as const){
    ok(s,{type:'terrain',tiles,terrain});
    assert.ok(!seekRiver(s,a,region(s,e.id)!));
    assert.match(tryActivity(s,a,'riverbed'),/Deep freshwater/);
  }
});

test('save and reload follows the same stroke, push and breath',()=>{
  const {s,a,e}=pool();
  assert.ok(seekRiver(s,a,region(s,e.id)!));
  for(let i=0;i<41;i++)s.step();
  const other=loadSim(saveSim(s)),b=other.d.byId.animal(a.id)!;
  for(let i=41;i<CROSSING_TICKS;i++){
    assert.deepEqual(a,b);
    assert.deepEqual(riverAt(a,s.state.tick),crossing(i));
    s.step();other.step();
  }
  assert.equal(a.plan,null);
  assert.deepEqual(a,b);
});
