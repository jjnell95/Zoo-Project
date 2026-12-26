import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { canAdoptFamily, bornHere } from '../src/sim/adoption.ts';
import { ageYears, isAdult, spawnAnimal, transferValue } from '../src/sim/animals.ts';
import { kinship } from '../src/sim/animal-memory.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { plannedArrival, starterGroup } from '../src/sim/community.ts';
import { habitatPrint, habitatSize, newEnclosure } from '../src/sim/habitat-print.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { previewResidents } from '../src/render/view-residents.ts';
import { goalProgress } from '../src/sim/goals.ts';
import { forecast } from '../src/sim/suitability.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { field, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('each family option can be tried, shows one dependent and charges for the same number of animals',()=>{
  const s=field({freeBuild:true}),before=saveSim(s);
  for(const id of SPECIES_IDS){
    const p=newEnclosure(s,id);p.family=true;
    const print=habitatPrint(s,p)!.print;
    if(!canAdoptFamily(id)){
      assert.equal(print.rooms[0].family,undefined,id);
      continue;
    }
    assert.equal(print.rooms[0].family,true,id);
    const trial=tryExhibit(s,print);
    if(typeof trial==='string')assert.fail(id+' · '+trial);
    const sim=trial.sim,herd=sim.state.animals,young=herd.filter(a=>!isAdult(sim,a));
    assert.equal(herd.length,starterGroup(SPECIES[id]),id);
    assert.equal(young.length,1,id);
    const child=young[0];
    assert.ok(child.adoptedYoung&&!bornHere(child),id);
    assert.equal(child.dam,herd[0].id,id);
    assert.equal(herd[0].sex,'f',id);
    if(herd.length>2){
      assert.equal(child.sire,herd[1].id,id);
      assert.equal(herd[1].sex,'m',id);
    }else assert.equal(child.sire,0,id);
    assert.ok(ageYears(sim,herd[0])-ageYears(sim,child)>=SPECIES[id].maturity,id);
    assert.equal(kinship(sim,child.id,herd[0].id),.25,id);
    for(let i=0;i<10;i++)trial.step();
    assert.ok(herd.every(a=>a.exhibit>0&&Number.isFinite(a.x+a.y+a.z)),id);
  }
  assert.equal(saveSim(s),before);
});

test('two related groups survive turning, sharing, adoption and a saved game',()=>{
  const s=field({freeBuild:true}),plan=newEnclosure(s,'zebra');
  plan.neighbors=['giraffe'];plan.family=true;
  Object.assign(plan,habitatSize(plan.species,plan.shape,false,plan.neighbors));
  const print=readPrintCode(printCode(turnPrint(habitatPrint(s,plan)!.print,1,true)));
  assert.ok(typeof print!=='string');
  const room=print.rooms[0];
  assert.ok(room.family);
  const models=previewResidents(print,room);
  assert.deepEqual(models.filter(q=>q.young).map(q=>q.id),room.community);
  ok(s,{type:'stamp',x:5,y:5,rot:0,print});
  const home=loadSim(saveSim(s)),ex=home.state.exhibits[0];
  assert.ok(ex.family);
  for(const id of room.community!){
    const {cmd,number}=plannedArrival(home,ex,id);
    assert.ok(cmd&&cmd.family);
    const expected=forecast(home,ex.id,id,number,true);
    ok(home,cmd);
    assert.equal(forecast(home,ex.id,id,0).score,expected.score);
  }
  const saved=loadSim(saveSim(home)),babies=saved.state.animals.filter(a=>a.adoptedYoung);
  assert.equal(babies.length,2);assert.equal(saved.state.counters.births,0);
  for(const child of babies){
    assert.equal(transferValue(saved,child).points,0);
    assert.equal(saved.d.byId.animal(child.dam)?.species,child.species);
    assert.equal(goalProgress(saved,{kind:'births',species:child.species,target:1,label:'One birth'}).value,0);
  }
  const foal=babies[0];
  const local=spawnAnimal(saved,'zebra','m',foal.x,foal.y,{ageYears:0,dam:foal.dam,sire:foal.sire});
  assert.ok(bornHere(local));
  assert.equal(goalProgress(saved,{kind:'births',species:'zebra',target:1,label:'One birth'}).value,1);
});

test('family adoption costs the quoted price and uses adult colors for inheritance',()=>{
  const s=field({money:100000}),e=yard(s,8,8,14,12,'moat','savanna');
  const {cmd,number}=plannedArrival(s,e,'eland',true);
  assert.ok(cmd&&cmd.family);
  const cost=number*SPECIES.eland.cost;
  const before=s.state.money,raw=saveSim(s);
  assert.equal(s.preview(cmd).cost,cost);
  assert.equal(saveSim(s),raw);
  ok(s,{...cmd,color:1});
  assert.equal(before-s.state.money,cost);
  const child=s.state.animals.at(-1)!;
  assert.ok(child.adoptedYoung);
  assert.deepEqual(child.colors,[1,1]);
  const sibling=loadSim(raw);
  ok(sibling,{...cmd,family:false});
  assert.ok(sibling.state.animals.every(a=>isAdult(sibling,a)&&!a.sire&&!a.dam));
});

test('an unsupported family cannot be bought or hidden inside a print',()=>{
  const s=field({freeBuild:true}),e=yard(s,8,8,14,12);
  const {cmd}=plannedArrival(s,e,'giant_tortoise',false);
  assert.ok(cmd);
  const before=saveSim(s);
  for(const species of ['giant_tortoise','komodo_dragon','great_white'] as const){
    assert.equal(canAdoptFamily(species),false);
    assert.equal(s.apply({...cmd,species,family:true}).ok,false);
    const plan=structuredClone(habitatPrint(s,newEnclosure(s,species))!.print);
    plan.rooms[0].family=true;
    assert.equal(soundPrint(plan),false);
    assert.equal(typeof readPrintCode(printCode(plan)),'string');
  }
  assert.equal(s.apply({...cmd,species:'zebra',group:false,family:true}).ok,false);
  assert.equal(saveSim(s),before);
});
