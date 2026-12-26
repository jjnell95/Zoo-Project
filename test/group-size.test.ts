import test from 'node:test';
import assert from 'node:assert/strict';
import type { AnimalGroup, GroupPlans, SpeciesId } from '../src/core/types.ts';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { canAdoptFamily, dependents, familyOrder, groupSize, member, suggestedGroup, validGroup, validGroups } from '../src/sim/adoption.ts';
import { isAdult, ageYears } from '../src/sim/animals.ts';
import { kinship } from '../src/sim/animal-memory.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, habitatSize, newEnclosure } from '../src/sim/habitat-print.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { soundPrint, takeArea, turnPrint } from '../src/sim/blueprint.ts';
import { previewResidents } from '../src/render/view-residents.ts';
import { forecast } from '../src/sim/suitability.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

const group=(females:number,males:number,youngFemales=0,youngMales=0):AnimalGroup=>({females,males,youngFemales,youngMales});

test('every choice of adults and young keeps its sexes and puts the parents first',()=>{
  for(const id of SPECIES_IDS){
    for(const family of [true,false])assert.ok(validGroup(id,suggestedGroup(id,family)),id);
    const max=SPECIES[id].groupMax;
    for(let f=0;f<=max;f++)for(let m=0;m<=max-f;m++)for(let y=0;y<=Math.min(f,max-f-m);y++){
      const g=group(f,m,y>>1,y-(y>>1));
      const n=groupSize(g);
      if(!validGroup(id,g)){
        assert.ok(!n||y&&!canAdoptFamily(id),id);
        continue;
      }
      const order=familyOrder(g);
      assert.equal(order.length,n,id);
      assert.equal(new Set(order.map(q=>q.index)).size,n,id);
      assert.equal(order.filter(q=>q.male).length,g.males+g.youngMales);
      assert.equal(order.filter(q=>q.young).length,y);
      let born=0;
      for(let i=0;i<n;i++){
        const part=member(g,i);
        if(!part.young){assert.equal(born,0);continue;}
        born++;
        assert.ok(part.dam>=0&&part.dam<f);
        assert.ok(m?part.sire>=0&&part.sire<m:part.sire===-1);
      }
    }
  }
});

test('the largest herd, school or flock of every species fits the suggested exhibit and matches its preview',()=>{
  const park=field({freeBuild:true});
  for(const id of SPECIES_IDS){
    const n=SPECIES[id].groupMax,y=canAdoptFamily(id)?n>>1:0,f=n>>1;
    const g=group(f,n-f-y,y>>1,y-(y>>1));
    const p=newEnclosure(park,id);
    p.groups={[id]:g};
    Object.assign(p,habitatSize(id,p.shape,false,[],p.groups));
    const layout=habitatPrint(park,p)!;
    assert.ok(layout.area>=layout.need,id);
    const print=readPrintCode(printCode(layout.print));
    if(typeof print==='string')assert.fail(id+' '+print);
    const room=print.rooms[0];
    assert.deepEqual(room.groups,p.groups,id);
    const residents=previewResidents(print,room);
    assert.equal(residents.length,n,id);
    assert.equal(residents.filter(a=>a.young).length,y,id);
    assert.equal(residents.filter(a=>a.male).length,g.males+g.youngMales,id);
    const fit=plannedCare(park,print).get(id)!;
    const trial=tryExhibit(park,print);
    if(typeof trial==='string')assert.fail(id+' '+trial);
    const sim=trial.sim,herd=sim.state.animals;
    assert.equal(herd.length,n,id);
    assert.equal(herd.filter(a=>a.sex==='m').length,g.males+g.youngMales,id);
    assert.equal(herd.filter(a=>!isAdult(sim,a)).length,y,id);
    const after=forecast(sim,sim.state.exhibits[0].id,id,0);
    assert.ok(Math.abs(after.score-fit.score)<.01,id);
    trial.step();
    assert.ok(herd.every(a=>!a.escaped&&a.exhibit&&Number.isFinite(a.x+a.y+a.z)),id);
  }
});

test('custom mixed exhibits keep their counts, footprints and family relationships through building, copy and reload',()=>{
  const s=field({freeBuild:false}),p=newEnclosure(s,'zebra');
  p.neighbors=['giraffe','gazelle'];
  p.family=true;
  const groups:GroupPlans=p.groups={zebra:group(3,2,1,2),giraffe:group(2,0,0,2),gazelle:group(4,0)};
  Object.assign(p,habitatSize(p.species,p.shape,false,p.neighbors,p.groups));
  const plan=habitatPrint(s,p)!;
  const print=readPrintCode(printCode(turnPrint(plan.print,3,true)));
  assert.ok(typeof print!=='string');
  const stamp={type:'stamp',x:7,y:6,rot:0,print} as const;
  ok(s,stamp);
  assert.ok(s.undo().ok);
  assert.equal(s.state.exhibits.length,0);
  assert.ok(s.redo().ok);
  const ex=s.state.exhibits[0];
  assert.deepEqual(ex.groups,groups);
  const before=saveSim(s);
  const home=loadSim(before),e=home.state.exhibits[0];
  assert.deepEqual(e.groups,groups);
  const ratings=plannedCare(s,print);
  for(const id of e.community!){
    const g:AnimalGroup=groups[id]!,saved=saveSim(home);
    const {cmd,number,cost}=plannedArrival(home,e,id);
    assert.ok(cmd?.composition);
    assert.equal(number,groupSize(g));
    const estimate=forecast(home,e.id,id,number,dependents(g));
    assert.equal(cost,number*SPECIES[id].cost);
    const money=home.state.money;
    const preview=home.preview(cmd);
    assert.equal(saveSim(home),saved);
    const result=ok(home,cmd);
    assert.equal(money-home.state.money,cost);
    const arrivals=result.created!.map(i=>home.d.byId.animal(i)!);
    assert.equal(arrivals.length,number);
    assert.deepEqual(arrivals.map(a=>({x:a.x,y:a.y})),preview.spots);
    assert.equal(forecast(home,e.id,id,0).score,estimate.score);
    const young=arrivals.filter(a=>a.adoptedYoung);
    assert.equal(young.length,dependents(g));
    assert.equal(new Set(young.map(a=>a.dam)).size,young.length);
    for(const child of young){
      const dam=home.d.byId.animal(child.dam!)!;
      assert.equal(dam.sex,'f');
      assert.equal(kinship(home,dam.id,child.id),.25);
      assert.ok(ageYears(home,dam)-ageYears(home,child)>=SPECIES[id].maturity);
      if(g.males)assert.equal(home.d.byId.animal(child.sire!)!.sex,'m');
      else assert.equal(child.sire,0);
    }
  }
  const saved=loadSim(saveSim(home)),habitat=saved.state.exhibits[0];
  assert.equal(saved.state.animals.length,16);
  assert.equal(saved.state.counters.births,0);
  assert.deepEqual(habitat.groups,groups);
  for(const [id,fit] of ratings)assert.ok(Math.abs(fit.score-forecast(saved,habitat.id,id,0).score)<.01,id);
  const copy=takeArea(saved,{x:7,y:6,w:print.w,h:print.h},'exhibit');
  if(typeof copy==='string')assert.fail(copy);
  assert.deepEqual(copy.print.rooms[0].groups,groups);
  assert.ok(soundPrint(copy.print));
});

test('two adults can bring a litter into one exhibit, with both parents in its family tree',()=>{
  const s=field(),p=newEnclosure(s,'lion');
  p.groups={lion:group(1,1,1,2)};
  Object.assign(p,habitatSize(p.species,p.shape,false,[],p.groups));
  ok(s,{type:'stamp',x:8,y:8,rot:0,print:habitatPrint(s,p)!.print});
  const arrival=plannedArrival(s,s.state.exhibits[0],'lion');
  assert.ok(arrival.cmd);
  ok(s,arrival.cmd);
  const [dam,sire,...cubs]=loadSim(saveSim(s)).state.animals;
  assert.deepEqual(cubs.map(a=>a.sex),['f','m','m']);
  assert.ok(cubs.every(a=>a.dam===dam.id&&a.sire===sire.id&&a.adoptedYoung));
  assert.equal(kinship(s,cubs[0].id,cubs[1].id),.25);
});

test('invalid group orders never charge, spawn animals or make a usable blueprint',()=>{
  const s=field(),p=newEnclosure(s,'zebra'),print=habitatPrint(s,p)!.print;
  ok(s,{type:'stamp',x:8,y:8,rot:0,print});
  const saved=saveSim(s);
  const buy=plannedArrival(s,s.state.exhibits[0],'zebra').cmd!;
  const order={...buy,group:false};
  for(const bad of [group(-1,2),group(1,1.5),group(0,0),group(0,2,1),group(1,1,1,1),group(99,2),group(1,NaN),group(1,1,0,-1)]){
    assert.ok(!validGroup('zebra',bad));
    assert.ok(!s.preview({...order,composition:bad}).ok);
    assert.ok(!s.apply({...order,composition:bad}).ok);
    const broken=structuredClone(print);
    broken.rooms[0].groups={zebra:bad};
    assert.ok(!soundPrint(broken));
  }
  assert.ok(!s.apply({...buy,composition:group(1,1)}).ok);
  assert.ok(!validGroup('clownfish',group(1,1,1)));
  assert.ok(!validGroups({}));
  assert.ok(!validGroups({lion:group(1,1)},['zebra']));
  assert.ok(!validGroups({lion:group(1,1),giraffe:group(1,0),zebra:group(1,1),elk:group(1,1)}));
  assert.ok(!validGroup('unknown' as SpeciesId,group(1,1)));
  assert.ok(!validGroup('zebra',{...group(1,1),extra:1}));
  assert.equal(saveSim(s),saved);
});
