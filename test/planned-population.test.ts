import assert from 'node:assert/strict';
import test from 'node:test';
import type { AnimalGroup, Sim, SpeciesId } from '../src/core/types.ts';
import { plannedArrival, starterArea } from '../src/sim/community.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { assess } from '../src/sim/preview-care.ts';
import { forecast, groupForecast, suitability } from '../src/sim/suitability.ts';
import { readiness } from '../src/sim/readiness.ts';
import { zookeeperTips } from '../src/sim/advice.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { catalogClient, planFor, planOf, readyFor } from '../src/ui/parts.ts';
import { arrivals } from '../src/ui/exhibit-plan.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { takeArea, type Taken } from '../src/sim/blueprint.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

const group=(females:number,males:number,youngFemales=0,youngMales=0):AnimalGroup=>({females,males,youngFemales,youngMales});
function adopt(s:Sim,id:SpeciesId){
  const a=plannedArrival(s,s.state.exhibits[0],id);
  assert.ok(a.cmd,a.reason);
  ok(s,a.cmd);
  return a.number;
}
function draw(mixed=false){
  const s=field({freeBuild:true});
  const p=newEnclosure(s,'zebra');
  p.width=9;p.depth=7;
  p.groups={zebra:group(9,3)};
  if(mixed){
    p.neighbors=['giraffe'];
    p.groups={zebra:group(4,2,1,2),giraffe:group(2,1,0,1)};
  }
  const {print}=habitatPrint(s,p)!;
  const expected=plannedCare(s,print);
  ok(s,{type:'stamp',print,x:7,y:6,rot:0});
  return {s,expected};
}

test('room for twelve zebras stays short by 50 tiles from the drawing to the adopted herd',()=>{
  const {s,expected}=draw(),e=s.state.exhibits[0];
  assert.equal(e.tiles.length,51);
  assert.equal(starterArea(['zebra'],e.groups),101);
  const space=expected.get('zebra')!.parts.find(p=>p.key==='space')!;
  assert.match(space.advice,/50 more tiles/);
  function check(sim:Sim,planned:boolean){
    const before=saveSim(sim);
    for(const r of [readiness(sim,e.id),readiness(sim,e.id,e.intended),readyFor(sim,e.id)]){
      assert.equal(r?.planned,planned);
      const row=r!.rows.find(q=>q.key==='room')!;
      assert.equal(row.done,false);
      assert.equal(row.text,space.advice);
      assert.equal(row.tip?.species,'zebra');
    }
    assert.ok(zookeeperTips(sim,{type:'exhibit',id:e.id}).some(t=>t.text===space.advice));
    assert.equal(saveSim(sim),before);
  }
  check(s,true);
  const game=loadSim(saveSim(s));
  check(game,true);
  assert.equal(adopt(game,'zebra'),12);
  check(game,false);
  check(loadSim(saveSim(game)),false);
});

test('the forecast includes both families, even if giraffes move in first',()=>{
  const {s,expected}=draw(true);
  const sim=loadSim(saveSim(s)),e=sim.state.exhibits[0];
  const ids=['zebra','giraffe'] as const;
  for(const zoo of [s,sim]){
    assert.deepEqual(readyFor(zoo,e.id)!.species,ids);
    assert.deepEqual(catalogClient(zoo,e.id),{exhibit:e.id,species:ids});
    assert.deepEqual(assess(zoo,zoo.state.exhibits[0]),expected);
    for(const id of ids)assert.deepEqual(forecast(zoo,e.id,id),expected.get(id));
  }
  assert.deepEqual(forecast(sim,e.id,'zebra',9,3,'arrivals'),expected.get('zebra'));
  assert.deepEqual(forecast(sim,e.id,'giraffe',4,1,'arrivals'),expected.get('giraffe'));
  const changed=groupForecast(sim,{...e,groups:{...e.groups,zebra:group(1,1)}});
  assert.ok(changed.get('giraffe')!.score>expected.get('giraffe')!.score);
  assert.deepEqual(groupForecast(sim,e),expected);
  assert.equal(adopt(sim,'giraffe'),4);
  assert.deepEqual(groupForecast(sim,e),expected);
  assert.deepEqual(catalogClient(sim,e.id)!.species,['giraffe']);
  assert.deepEqual(readyFor(sim,e.id)!.species,['giraffe']);
  assert.equal(planOf(sim,e.id),'zebra');
  assert.deepEqual(forecast(sim,e.id,'zebra',9,3,'arrivals'),expected.get('zebra'));
  assert.equal(adopt(sim,'zebra'),9);
  for(const id of ids){
    const a=sim.d.animalsIn(e.id).find(q=>q.species===id)!;
    assert.deepEqual(suitability(sim,a),expected.get(id));
  }
});

test('replacing a mixed plan cannot bring its old species or counts back on undo or reload',()=>{
  const {s}=draw(true),e=s.state.exhibits[0];
  ok(s,{type:'prop',items:[{def:'oak',x:24.5,y:26.5}]});
  planFor(s,e.id,null);
  assert.deepEqual(readyFor(s,e.id)!.species,[]);
  planFor(s,e.id,'lion');
  for(const action of [()=>s.undo(),()=>s.redo()]){
    assert.ok(action().ok);
    const back=loadSim(saveSim(s)),ex=back.d.byId.exhibit(e.id)!;
    assert.deepEqual(readyFor(back,e.id)!.species,['lion']);
    assert.equal(ex.community,undefined);
    assert.equal(ex.groups,undefined);
  }
});

test('family presets, hand-picked singletons and edits to arrivals use the same care rules',()=>{
  const s=field({freeBuild:true}),p=newEnclosure(s,'zebra');
  p.neighbors=['giraffe'];p.family=true;
  p.groups={zebra:group(1,0)};
  const {print}=habitatPrint(s,p)!;
  const expected=plannedCare(s,print);
  ok(s,{type:'stamp',print,x:7,y:6,rot:0});
  const e=s.state.exhibits[0],r=readyFor(s,e.id)!;
  const gap=r.rows.find(q=>q.key==='group')!;
  assert.equal(gap.done,false);
  assert.equal(gap.tip?.species,'zebra');
  assert.equal(gap.text,expected.get('zebra')!.parts.find(p=>p.key==='social')!.advice);
  const more=groupForecast(s,{...e,groups:{zebra:group(4,2)}});
  assert.equal(more.get('zebra')!.parts.find(p=>p.key==='social')!.score,100);
  const arrivals=groupForecast(s,e);
  assert.equal(adopt(s,'zebra'),1);
  adopt(s,'giraffe');
  assert.equal(s.state.animals.filter(a=>a.adoptedYoung).length,1);
  assert.deepEqual(assess(s,e),arrivals);
  // Blueprint and world tile iteration can sum fractional plant cover
  // in a different order. Compare the population-dependent parts exactly.
  for(const [id,fit] of assess(s,e)){
    const design=expected.get(id)!;
    assert.ok(Math.abs(fit.score-design.score)<1e-10);
    for(const key of ['space','shelter','social','company']){
      assert.deepEqual(fit.parts.find(q=>q.key===key),design.parts.find(q=>q.key===key));
    }
  }
});

test('Done commits the revised group even when the player leaves without adopting',()=>withPage(()=>{
  const {s}=draw(), e=s.state.exhibits[0], {app}=desk(s);
  const room=()=>readyFor(s,e.id)!.rows.find(r=>r.key==='room')!;
  assert.ok(!room().done);
  const sheet=arrivals(app,e.id,()=>{}) as unknown as Fake;
  sheet.all('arr-color').find(b=>b.textContent.includes('Edit group'))!.fire('click');
  sheet.all('btn').find(b=>b.textContent==='Starter group')!.fire('click');
  assert.ok(!room().done,'the counts are provisional until Done');
  sheet.all('btn').find(b=>b.textContent==='Done')!.fire('click');
  assert.ok(room().done,'an earlier reading cannot hide the smaller group');
  assert.equal(s.state.animals.length,0);
  const reloaded=loadSim(saveSim(s));
  const built=reloaded.state.exhibits[0];
  const copy=takeArea(reloaded,{x:7,y:6,w:18,h:15}) as Taken;
  assert.deepEqual(copy.print.rooms[0].groups,built.groups);
  assert.ok(readyFor(reloaded,built.id)!.rows.find(r=>r.key==='room')!.done);
  assert.equal(adopt(reloaded,'zebra'),3);
}));

test('a new plan for one remaining species respects its companions and cannot edit live residents',()=>{
  const {s}=draw(true),e=s.state.exhibits[0];
  const proposed=group(2,1,1);
  const set=(id:'lion'|'zebra'|'giraffe',composition=proposed)=>s.apply({type:'planGroup',exhibit:e.id,species:id,composition});
  const old=e.groups;
  assert.ok(!set('lion').ok);
  assert.ok(!set('zebra',group(0,0)).ok);
  assert.equal(e.groups,old);
  assert.equal(adopt(s,'giraffe'),4);
  assert.ok(!set('giraffe').ok);
  assert.ok(set('zebra').ok);
  proposed.females=12;
  assert.deepEqual(e.groups!.zebra,group(2,1,1),'command input is not game state');
  assert.deepEqual(e.groups!.giraffe,old!.giraffe);
  const forecast=groupForecast(s,e);
  const again=loadSim(saveSim(s));
  assert.equal(adopt(again,'zebra'),4);
  assert.deepEqual(assess(again,again.state.exhibits[0]),forecast);
});
