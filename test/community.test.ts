import assert from 'node:assert/strict';
import test from 'node:test';
import type { SpeciesId } from '../src/core/types.ts';
import { PROPS, SPECIES, SPECIES_IDS, TERRAIN, soilType } from '../src/content/index.ts';
import { habitatPrint,habitatSize,newEnclosure } from '../src/sim/habitat-print.ts';
import { compatible,isCommunity,plannedArrival,starterArea,starterGroup } from '../src/sim/community.ts';
import { sharedFences,suitableFences } from '../src/sim/habitats.ts';
import { isPost } from '../src/core/treetops.ts';
import { forecast, suits } from '../src/sim/suitability.ts';
import { saveSim,loadSim } from '../src/sim/sim.ts';
import { printCode,readPrintCode } from '../src/sim/blueprint-code.ts';
import { soundPrint,turnPrint } from '../src/sim/blueprint.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('shared exhibits meet the group, swimming and fence needs of every compatible pair',()=>{
  const sim=field({freeBuild:true}),before=saveSim(sim);
  let n=0;
  for(const id of SPECIES_IDS)for(const other of SPECIES[id].mixes){
    if(other<=id||!compatible(id,other))continue;
    if(!sharedFences(sim,SPECIES[id],[SPECIES[other]]).length)continue;
    const msg=id+' + '+other;
    const p=newEnclosure(sim,id);
    p.neighbors=[other];
    Object.assign(p,habitatSize(id,p.shape,false,p.neighbors));
    const plan=habitatPrint(sim,p);
    assert.ok(plan,msg);
    assert.ok(plan.area>=plan.need,msg);
    assert.ok(soundPrint(plan.print),msg);
    assert.deepEqual(plan.print.rooms[0].community,[id,other],msg);
    for(const species of [id,other]){
      const sp=SPECIES[species],safe=suitableFences(sim,sp).map(b=>b.id);
      assert.ok(plan.print.fence.every(([,k])=>safe.includes(k)),msg);
      if(sp.water==='swim'||sp.water==='drink'){
        const pool=plan.print.soil.filter(t=>t&&TERRAIN[t].water&&soilType(t)===(sp.salinity??'fresh')).length;
        assert.ok(pool>=(sp.water==='swim'?3:1),msg+' water '+pool);
      }
    }
    n++;
  }
  assert.ok(n>15);
  assert.equal(saveSim(sim),before);
});

test('three compatible groups remain plans through editing, saving and building until individually adopted',()=>{
  const sim=field({freeBuild:true}),before=saveSim(sim);
  const ids:SpeciesId[]=['zebra','giraffe','gazelle'];
  const p=newEnclosure(sim,ids[0]);p.neighbors=ids.slice(1);
  Object.assign(p,habitatSize(p.species,p.shape,false,p.neighbors));
  const plan=habitatPrint(sim,p)!;
  const draft=readPrintCode(printCode(turnPrint(plan.print,3,true)));
  assert.ok(draft&&typeof draft!=='string');
  assert.deepEqual(draft.rooms[0].community,ids);
  ok(sim,{type:'stamp',print:draft,x:5,y:5,rot:0});
  assert.equal(sim.state.animals.length,0);
  const zoo=loadSim(saveSim(sim)),e=zoo.state.exhibits[0];
  assert.deepEqual(e.community,ids);
  assert.ok(e.tiles.length>=starterArea(ids));
  for(const id of ids){
    const a=plannedArrival(zoo,e,id);
    assert.ok(a.cmd,a.reason);
    ok(zoo,a.cmd);
    assert.equal(zoo.d.animalsIn(e.id).filter(q=>q.species===id).length,starterGroup(SPECIES[id]));
    assert.equal(plannedArrival(zoo,e,id).cmd,undefined);
  }
  const all=zoo.d.animalsIn(e.id);
  assert.equal(new Set(all.map(a=>Math.floor(a.x)+Math.floor(a.y)*zoo.state.world.w)).size,all.length);
  for(const id of ids)assert.ok(forecast(zoo,e.id,id).score>=70,id);
  assert.ok(sim.undo().ok);assert.equal(saveSim(sim),before);
});

test('incompatible, duplicate and invalid plans are refused even in blueprint codes',()=>{
  const sim=field({freeBuild:true}),p=newEnclosure(sim,'zebra');
  const b=habitatPrint(sim,p)!.print;
  for(const list of [['zebra','lion'],['zebra','zebra'],['zebra','gazelle','giraffe','ostrich'],['zebra','orca'],['giraffe'],['zebra','toString']]){
    assert.equal(isCommunity(list),false);
    const copy=structuredClone(b);
    copy.rooms[0].community=list as SpeciesId[];
    assert.equal(soundPrint(copy),false);
    assert.equal(typeof readPrintCode(printCode(copy)),'string');
  }
  p.neighbors=['lion'];assert.equal(habitatPrint(sim,p),null);
});

import { plannedCare } from '../src/sim/planned-care.ts';
test('every habitat can preview care with no side effects or temporary residents',()=>{
  const sim=field({freeBuild:true}),before=saveSim(sim);
  for(const id of SPECIES_IDS){
    const plan=habitatPrint(sim,newEnclosure(sim,id))!;
    const fit=plannedCare(sim,plan.print).get(id)!;
    assert.ok(fit.parts.length&&fit.score>0&&fit.score<=100,id+' '+fit.score);
  }
  const p=newEnclosure(sim,'zebra');
  p.neighbors=['giraffe','gazelle'];
  Object.assign(p,habitatSize(p.species,p.shape,false,p.neighbors));
  const b=habitatPrint(sim,p)!.print;
  const model=plannedCare(sim,b);
  assert.equal(saveSim(sim),before);
  ok(sim,{type:'stamp',print:b,x:6,y:6,rot:0});
  const ex=sim.state.exhibits[0];
  for(const id of ex.community!)ok(sim,plannedArrival(sim,ex,id).cmd!);
  for(const [id,guess] of model)assert.deepEqual(guess,forecast(sim,ex.id,id,0),id);
});

test('automatic planting looks for shared foliage and climbing equipment for the second herd',()=>{
  const sim=field({freeBuild:true});
  for(const [a,b] of [['sulcata','guineafowl'],['crowned_crane','waterbuck']] as const){
    const plan=newEnclosure(sim,a);
    plan.neighbors=[b];
    Object.assign(plan,habitatSize(a,plan.shape,false,plan.neighbors));
    const plants=habitatPrint(sim,plan)!.print.plants.map(t=>PROPS[t.def]).filter(p=>p.kind!=='rock');
    assert.ok(plants.length>0);
    for(const p of plants)assert.ok(suits(p,SPECIES[a])&&suits(p,SPECIES[b]),p.name);
    if(a==='sulcata'){
      plan.canopy='acacia';
      plan.undergrowth=null;
      assert.ok(habitatPrint(sim,plan)!.print.plants.some(p=>p.def==='acacia'));
    }
  }
  const plan=newEnclosure(sim,'capybara');
  plan.neighbors=['spider_monkey'];
  Object.assign(plan,habitatSize(plan.species,plan.shape,false,plan.neighbors));
  assert.ok(habitatPrint(sim,plan)!.print.stands.filter(s=>isPost(s.def)).length>=2);
});
