import test from 'node:test';
import assert from 'node:assert/strict';
import { GRASSLAND_IDS } from '../src/content/ids.ts';
import { BUILDINGS, SPECIES, TERRAIN } from '../src/content/index.ts';
import { activeToy, type Foraging } from '../src/core/enrichment.ts';
import type { SpeciesId } from '../src/core/types.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { newEnclosure, habitatPrint, habitatSize } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { plannedArrival, starterGroup } from '../src/sim/community.ts';
import { forecast, likedToys } from '../src/sim/suitability.ts';
import { soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { field, yard } from './fixture-people.ts';
import { Bench } from './fixture-animals.ts';
import { box, ok } from './core-util.ts';

test('new arrivals can be adopted, housed and saved with the forecast from their model',()=>{
  for(const id of GRASSLAND_IDS){
    const sim=field({freeBuild:true}),p=newEnclosure(sim,id);
    const plan=habitatPrint(sim,p)!;
    assert.ok(plan && soundPrint(plan.print),id);
    const model=plannedCare(sim,plan.print).get(id)!;
    assert.ok(model.score>=85,id+' '+model.score);
    ok(sim,{type:'stamp',print:plan.print,x:6,y:7,rot:0});
    assert.equal(sim.state.animals.length,0);
    const e=sim.state.exhibits[0];
    ok(sim,plannedArrival(sim,e,id).cmd!);
    const s=loadSim(saveSim(sim));
    assert.equal(s.state.animals.length,starterGroup(SPECIES[id]),id);
    assert.deepEqual(forecast(s,e.id,id,0),model,id);
    const adults=s.state.animals;
    assert.ok(adults.every(a=>a.exhibit===e.id&&a.species===id),id);
    if(adults.length>1)assert.deepEqual(new Set(adults.map(a=>a.sex)),new Set(['m','f']),id);
    const dam=adults.find(a=>a.sex==='f')!;
    const baby=spawnAnimal(s,id,'m',dam.x,dam.y,{dam:dam.id,ageYears:0});
    assert.ok(bodyFor(s,baby).fore<bodyFor(s,dam).fore,id);
    assert.equal(baby.dam,dam.id);
  }
});

test('custom water, shelter and enrichment are ordinary parts of a portable habitat',()=>{
  const sim=field({freeBuild:true}),p=newEnclosure(sim,'amur_tiger');
  Object.assign(p,habitatSize('amur_tiger','soft',true));
  p.shelter='rock_den';p.toys=['scent_log','scent_log','termite_feeder'];p.pool='center';p.water=.236;
  const {area,print}=habitatPrint(sim,p)!;
  const restored=readPrintCode(printCode(turnPrint(print,1,true)));
  assert.ok(restored&&typeof restored!=='string');
  assert.equal(restored.soil.filter(t=>t&&TERRAIN[t].water).length,Math.round(area*p.water));
  assert.ok(restored.stands.some(b=>b.def==='rock_den'));
  assert.deepEqual(restored.stands.filter(b=>BUILDINGS[b.def].enrich).map(b=>b.def),['scent_log']);
  const designed=plannedCare(sim,print).get(p.species)!;
  p.shelter=null;p.toys=[];p.water=0;
  const bare=habitatPrint(sim,p)!.print;
  assert.ok(!bare.soil.some(t=>t&&TERRAIN[t].water));
  assert.ok(!bare.stands.some(b=>BUILDINGS[b.def].enrich||BUILDINGS[b.def].shelter));
  assert.ok(plannedCare(sim,bare).get(p.species)!.score<designed.score);
  assert.ok(soundPrint(restored));
  ok(sim,{type:'stamp',print:restored,x:6,y:7,rot:0});
});

test('insect foragers, big cats and browsers seek out, face and use the right enrichment',()=>{
  const watch: [SpeciesId,Foraging, RegExp][]=[
    ['aardwolf','termite_feeder',/termites/],['honey_badger','termite_feeder',/insects/],
    ['guineafowl','termite_feeder',/Pecking/],['giant_anteater','termite_feeder',/termites/],
    ['amur_tiger','scent_log',/scent/],['eland','browse_rack',/leaves/],
    ['giraffe','browse_rack',/leaves/],['elephant','browse_rack',/branches/]
  ];
  for(const [id,toy,caption] of watch){
    const b=new Bench(40,40,417),e=b.yard(6,6,11,10,'rampart','savanna');
    b.building(toy,11,10);b.rebuild();
    assert.ok(likedToys(id).includes(toy));
    const a=spawnAnimal(b,id,'f',9,10);
    let used=0,facing=0;
    b.run(2000,()=>{
      a.composure=92;a.happiness=95;
      a.stimulation=2;a.energy=96;e.food=30;
      if(activeToy(b,a)!==toy)return;
      assert.match(habitWord(b,a)??'',caption);
      used++;
      const angle=Math.atan2(a.ty-a.y,a.tx-a.x);
      if(Math.cos(a.heading-angle)>.88)facing++;
    });
    assert.ok(used>=60&&facing>used*.65,id+' using '+toy+' for '+used+' ticks, facing it for '+facing);
    a.act='enrich';a.plan='toy';a.tx=11.5;a.ty=10.5;
    b.state.buildings=[];b.rebuild();
    assert.equal(activeToy(b,a),undefined);
    assert.equal(habitWord(b,a),undefined);
  }
});

test('a herd shares a freshwater bank, leaves when it dries and cannot drink through a fence or from a salt pool',()=>{
  const b=new Bench(40,40,127),e=b.yard(7,7,14,12,'rampart','savanna');
  const pool=Array.from({length:16},(_,i)=>40*(10+Math.floor(i/4))+14+i%4);
  b.paint(pool,'fresh');
  for(let i=0;i<6;i++)spawnAnimal(b,'eland',i?'f':'m',9+i%2,10+Math.floor(i/2)*2);
  const herd=b.state.animals;
  const look=()=>{
    for(const a of herd){a.composure=95;a.happiness=80;a.energy=92;a.pregnant=0;}
    e.food=30;e.waterQuality=99;
  };
  let active=0;
  for(let i=0;i<6000;i++){
    look();b.step();
    const together=herd.filter(q=>q.act==='drink');
    if(together.length>=2&&together.some(q=>habitWord(b,q)==='Drinking together')){
      for(const a of together){
        assert.ok(pool.includes(Math.floor(a.ty)*40+Math.floor(a.tx)));
        assert.ok(Math.hypot(a.x-a.tx,a.y-a.ty)<1.68);
      }
      active++;if(active>=15)break;
    }
  }
  assert.equal(active,15);
  b.paint(pool,'savanna');b.step();
  assert.ok(herd.every(a=>a.act!=='drink'));
  b.paint(pool,'salt');
  b.run(1200,()=>{look();assert.ok(herd.every(a=>a.act!=='drink'));});
  b.paint(pool,'fresh');
  for(const side of ['s','e','w','n'] as const)b.side(14,10,4,4,side,'rampart');
  b.run(1200,()=>{look();assert.ok(herd.every(a=>a.act!=='drink'));});
});


test('a tiger can start swimming before opening day, and its family prefers a dry arrival when aimed at land',()=>{
  const sim=field({freeBuild:true});
  yard(sim,10,10,12,12,'glass_wall','taiga');
  ok(sim,{type:'terrain',terrain:'fresh',tiles:box(sim,11,11,5,9)});
  const w=sim.state.world.w, point={x:13.5,y:14.5};
  ok(sim,{type:'buyAnimal',species:'amur_tiger',sex:'f',...point});
  const a=sim.state.animals[0];
  assert.equal(a.act,'swim');
  assert.equal(loadSim(saveSim(sim)).state.animals[0].act,'swim');
  ok(sim,{type:'moveAnimal',id:a.id,x:16.5,y:15.5});
  assert.equal(a.act,'idle');
  ok(sim,{type:'moveAnimal',id:a.id,...point});
  assert.equal(a.act,'swim');
  const offer=sim.preview({type:'buyAnimal',species:'waterbuck',sex:'m',x:16.5,y:15.5,group:true});
  assert.ok(offer.ok && offer.spots?.length===3);
  const pool=new Set(box(sim,11,11,5,9));
  assert.ok(offer.spots.every(p=>!pool.has(Math.floor(p.x)+Math.floor(p.y)*w)));
});
