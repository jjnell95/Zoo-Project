import test from 'node:test';
import assert from 'node:assert/strict';
import { field, must } from './fixture-people.ts';
import { naturePlan, planRegion, plansForRegion } from '../src/sim/nature-plans.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { printCost, printResearch } from '../src/sim/blueprint.ts';
import { plannedArrival } from '../src/sim/community.ts';

test('The new Nature plans can be found by species, shared and tested with the activity in their hint',()=>{
  const s=field();
  for(const [id,region,name,count,plant,building,activity] of [
    ['river_otter','floodplain','Otter Creek',4,'water_lily','otter_holt','drive'],
    ['beaver','floodplain','Willow Island',4,'willow','beaver_lodge','sticks'],
    ['red_panda','deciduous','Bamboo Ridge',3,'bamboo','climbing_frame','fruit'],
  ] as const){
    assert.equal(planRegion(id),region);
    assert.ok(plansForRegion(region).includes(id));
    const draft=naturePlan(s,id),layout=habitatPrint(s,draft);
    assert.ok(layout&&layout.area>=layout.need,id);
    const print=readPrintCode(printCode(layout.print));
    if(typeof print==='string')assert.fail(print);
    assert.equal(print.name,name);
    assert.ok(printCost(print)<5000,name);
    assert.ok(print.plants.some(p=>p.def===plant),name);
    assert.ok(print.stands.some(b=>b.def===building),name);
    const t=tryExhibit(s,print);
    if(typeof t==='string')assert.fail(t);
    const animals=t.sim.state.animals;
    assert.equal(animals.length,count);
    assert.ok(animals.some(a=>a.adoptedYoung));
    assert.ok(animals.every(a=>a.species===id&&a.suitability>=98),name);
    assert.ok(t.activities(animals[0].id).some(q=>q.key===activity),name);
    assert.equal(t.perform(animals[0].id,activity),'',name);
  }
  assert.equal(s.state.exhibits.length,0);
});

test('A starting zoo can place Willow Island and adopt its family without research',()=>{
  const s=field({money:5500,allResearch:false});
  const drawing=naturePlan(s,'beaver'),layout=habitatPrint(s,drawing);
  assert.ok(layout);
  assert.deepEqual(printResearch(layout.print),[]);
  must(s,{type:'stamp',x:9,y:9,rot:1,print:layout.print});
  const {cmd,reason}=plannedArrival(s,s.state.exhibits[0],'beaver');
  assert.ok(cmd,reason);
  must(s,cmd);
  assert.equal(s.state.animals.length,4);
  assert.ok(s.state.money>=0);
});
