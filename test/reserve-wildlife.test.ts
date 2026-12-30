import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, SPECIES_IDS, DIGS } from '../src/content/index.ts';
import { RESERVE_ANIMALS } from '../src/content/ids.ts';
import { idx, vEdge } from '../src/core/grid.ts';
import { showWaypoint, region, tileAt } from '../src/sim/animal-nav.ts';
import { swim } from '../src/sim/animal-swim.ts';
import { field, herd, yard } from './fixture-people.ts';

test('new arrivals are distinct from every legacy species, including the established aliases',()=>{
  assert.equal(SPECIES.penguin.latin,'Spheniscus demersus');
  assert.equal(SPECIES.tapir.latin,'Tapirus indicus');
  assert.equal(SPECIES.sea_lion.latin,'Zalophus californianus');
  assert.equal(SPECIES.river_otter.name,'Giant otter');
  assert.equal(SPECIES.flamingo.name,'American flamingo');
  for(const id of RESERVE_ANIMALS){
    const a=SPECIES[id];
    assert.equal(SPECIES_IDS.filter(q=>SPECIES[q].latin===a.latin).length,1);
    assert(!a.mixes.some(q=>a.prey.includes(q)));
  }
  const site=DIGS.find(d=>d.yields.quetzalcoatlus);
  assert.equal(site?.research,'mesozoic');
});

for(const species of ['atlantic_horseshoe_crab','spider_crab'] as const){
  test(species+' cannot eat through a barrier or after a companion took the last ration',()=>{
    // Simulate the interval between the physical edit and task reassignment.
    // Keep the original exhibit reference so the navigator has to reject the route.
    const s=field(),w=s.state.world,e=yard(s,9,9,11,9,'tank_glass','sand');
    const [a]=herd(s,species,11.5,13.5,1),r=region(s,e.id)!;
    const x=17.5,y=13.5;
    e.foodAt=idx(w,17,13);e.food=4;
    const walk=()=>{
      a.act='walk';a.plan='feed';a.actUntil=s.state.tick+200;a.tx=x;a.ty=y;a.hunger=22;
      swim(s,a,SPECIES[species],r,[a],tileAt(s,a.x,a.y));
    };
    for(let j=9;j<18;j++)w.barrier[vEdge(w,15,j)]=w.barrier[vEdge(w,9,j)];
    assert.equal(showWaypoint(s,a,x,y),null);
    walk();
    assert.equal(e.food,4);assert.notEqual(a.act,'eat');assert(a.hunger<=22);assert.equal(a.plan,null);
    // Right at the target when the previous eater finishes.
    a.x=a.px=x;a.y=a.py=y;e.food=0;
    walk();
    assert.equal(e.food,0);assert.notEqual(a.act,'eat');assert(a.hunger<=22);
    e.food=1;walk();
    assert.equal(a.act,'eat');assert(a.hunger>69);assert.equal(e.food,0);
  });
}

import { spawnAnimal } from '../src/sim/animals.ts';
import { saveSim,loadSim } from '../src/sim/sim.ts';
import { continueCrossing } from '../src/sim/pterosaur.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { flightWord } from '../src/core/pterosaur.ts';
import { must } from './fixture-people.ts';

function flightHome(width=18,height=15){
  const s=field({freeBuild:true}),e=yard(s,8,8,width,height,'rampart','lawn');
  const a=spawnAnimal(s,'quetzalcoatlus','m',8+width*.5,8+height*.5,{ageYears:6});
  a.energy=98;a.hunger=90;a.composure=95;a.act='idle';
  const flight={type:'animalActivity',id:a.id,key:'flight'} as const;
  return {s,a,e,flight};
}

test('Quetzalcoatlus launches from flat ground, glides, brakes and lands on the far side on both sides of a save',()=>{
  const {s,a,e,flight}=flightHome(),before=saveSim(s);
  const q=s.preview(flight);assert(q.ok,q.reason);assert.equal(before,saveSim(s));
  must(s,flight);
  assert.equal(a.act,'fly');assert.equal(a.flight?.tree,0);
  const origin=[a.x,a.y],dest=[a.tx,a.ty],start=s.state.tick,end=a.actUntil,seen=new Set();
  let copy:typeof s|undefined,max=0;
  while(s.state.tick<end){
    s.step();copy?.step();
    if(s.state.tick===Math.floor((start+end)/2))copy=loadSim(saveSim(s));
    if(copy){
      const other=copy.d.byId.animal(a.id)!;
      assert.deepEqual([a.act,a.x,a.y,a.z,a.heading,a.flight],[other.act,other.x,other.y,other.z,other.heading,other.flight]);
    }
    assert.equal(s.d.exhibitAt[tileAt(s,a.x,a.y)],e.id);
    if(a.flight)seen.add(flightWord((s.state.tick-start)/(end-start)));
    assert(Math.hypot(a.x-a.px,a.y-a.py)<.42);
    assert(Math.abs(a.z-a.pz)<.32);
    max=Math.max(max,a.z);
  }
  assert.equal(seen.size,3);assert(max>1.5);assert.equal(a.z,0);
  assert.equal(a.flight,undefined);assert.equal(a.act,'idle');
  assert(Math.hypot(origin[0]-a.x,origin[1]-a.y)>4);
  assert(Math.hypot(dest[0]-a.x,dest[1]-a.y)<1e-5);
  assert.equal(saveSim(s),saveSim(copy!));
});

test('a narrow lane, an unavailable animal or a tree across an active corridor prevents an unsafe crossing',()=>{
  const small=flightHome(3,12);
  assert(!small.s.preview(small.flight).ok);
  const {s,a,e,flight}=flightHome();
  a.energy=21;assert(!s.preview(flight).ok);a.energy=94;
  a.composure=16;assert(!s.preview(flight).ok);a.composure=93;
  must(s,flight);
  for(let i=0;i<12;++i)s.step();
  assert(a.flight&&a.z>.5);
  const x=a.tx,y=a.ty;
  must(s,{type:'prop',items:[{def:'monkey_puzzle',x,y}]});
  assert(!continueCrossing(s,a,a.flight,.31,[a],bodyFor(s,a)));
  let landed=false;
  for(let i=0;i<107;i++){
    s.step();
    assert.equal(s.d.exhibitAt[tileAt(s,a.x,a.y)],e.id);
    if(a.act!=='fly'){landed=true;break;}
  }
  assert(landed&&a.z===0);
  assert(Math.hypot(a.x-x,a.y-y)>.52);
});

import { activeToy, PUZZLE_TICKS } from '../src/core/enrichment.ts';
import { diveAt } from '../src/core/dive.ts';
import { TICKS_PER_DAY,TICKS_PER_MONTH } from '../src/core/types.ts';
import { layEggs, nestHolds, sitter } from '../src/sim/nests.ts';
import { activitiesFor } from '../src/sim/animal-activities.ts';
import { box, build } from './fixture-people.ts';

test('a capuchin approaches a specific barrel, searches twice and lets it go without charging for another meal',()=>{
  const s=field(),e=yard(s,10,10,12,10,'rampart','jungle');
  const toy=build(s,'puzzle_feeder',18,14),a=spawnAnimal(s,'tufted_capuchin','f',12.4,14.3,{ageYears:8});
  const mate=spawnAnimal(s,a.species,'m',11.5,17.5);
  a.stimulation=27;a.hunger=97;a.energy=99;
  const cmd={type:'invite',id:a.id,building:toy.id} as const;
  const origin=a.x;
  e.food=4;
  must(s,cmd);
  assert.equal(a.x,origin);assert.equal(a.act,'walk');
  for(let t=0;t<320&&!activeToy(s,a);t++)s.step();
  assert.equal(activeToy(s,a),'puzzle_feeder');
  assert(Math.hypot(a.x-toy.x-.5,a.y-toy.y-.5)<.951);
  assert.equal(a.actUntil-s.state.tick,PUZZLE_TICKS);
  const {hunger,stimulation}=a;
  let stored=e.food;
  for(let t=0;t<2*TICKS_PER_DAY;t++)s.step();
  const copy=loadSim(saveSim(s));
  assert(!s.preview({...cmd,id:mate.id}).ok);
  for(let t=0;t<4*TICKS_PER_DAY;t++){s.step();copy.step();}
  // Only the usual six days of food aging. A real meal would take a ration.
  for(let day=0;day<6;day++)stored*=.985;
  assert.equal(e.food,stored);
  for(let t=0;t<8;t++){s.step();copy.step();}
  assert.equal(saveSim(s),saveSim(copy));
  assert(a.hunger<=hunger&&a.stimulation>stimulation);assert.equal(a.invitedTo,undefined);
  assert.equal(activeToy(s,a),undefined);
});

test('Humboldt families use the den above the beach and rear their own hatchling',()=>{
  const s=field({freeBuild:true}),e=yard(s,10,10,14,14,'glass_wall','sand');
  must(s,{type:'terrain',terrain:'salt',tiles:box(s,11,11,10,5)});
  const [dad,mum]=(['m','f'] as const).map((sex,i)=>spawnAnimal(s,'humboldt_penguin',sex,17+i,18,{ageYears:6}));
  mum.pregnant=s.state.tick+SPECIES.humboldt_penguin.gestation*TICKS_PER_MONTH;mum.sireOfYoung=dad.id;
  s.state.tick=mum.pregnant-280;
  layEggs(s,mum);assert(!s.state.animals.some(a=>a.nest));
  const den=build(s,'rock_den',20,20);
  layEggs(s,mum);assert(nestHolds(s,mum));
  assert.equal(s.d.buildingAt[mum.nest!.tile],den.id);
  assert([dad,mum].includes(sitter(s,mum)!));
  const c=loadSim(saveSim(s));assert(nestHolds(c,c.d.byId.animal(mum.id)!));
  for(let t=0;t<414;t++){e.food=8;s.step();}
  const chicks=s.state.animals.filter(a=>a.dam===mum.id&&a.sire===dad.id);
  assert(chicks.length>0&&chicks.every(a=>a.exhibit===e.id));assert(!mum.nest);
});

test('live requests use the saltwater, freshwater, mud, forest and aquarium routes on both sides of a save',()=>{
  for(const [species,key,act] of [
    ['humboldt_penguin','dive','swim'],['lowland_tapir','dip','swim'],['lowland_tapir','wallow','roll'],
    ['black_howler','call','roar'],['atlantic_horseshoe_crab','walkBed','walk'],
  ] as const){
    const s=field({freeBuild:true}),tank=key==='walkBed';
    const e=yard(s,8,10,17,12,tank?'tank_glass':'rampart',tank||key==='dive'?'sand':'jungle');
    if(!tank)must(s,{type:'terrain',tiles:box(s,16,12,7,6),terrain:key==='dive'?'salt':key==='wallow'?'wallow':'fresh'});
    const a=spawnAnimal(s,species,'m',13.5,14.5,{ageYears:8});
    a.composure=93;a.energy=95;a.hunger=95;
    const cmd={type:'animalActivity',id:a.id,key} as const;
    const choices=activitiesFor(s,a,true);
    assert(choices.some(q=>q.key===key),species+' '+key);
    const before=saveSim(s);assert(s.preview(cmd).ok,s.preview(cmd).reason);assert.equal(saveSim(s),before);
    must(s,cmd);
    for(let t=0;t<296&&(a.act!==act||key==='dive'&&a.plan!=='dive');t++)s.step();
    assert.equal(a.act,act,species+' '+key);
    const other=loadSim(saveSim(s));
    let deep=0,lift=0,walk=0;
    for(let t=0;t<67;t++){
      const dive=diveAt(a,s.state.tick);
      if(dive){deep+=+(dive.under>.5);lift+=+(dive.air>.5);}
      s.step();other.step();
      if(tank){assert(a.z<.08&&a.act!=='swim');walk+=Math.hypot(a.x-a.px,a.y-a.py);}
      assert.equal(s.d.exhibitAt[tileAt(s,a.x,a.y)],e.id);
    }
    assert.equal(saveSim(s),saveSim(other),species);
    if(key==='dive')assert(deep>=8&&lift>=4);
    if(tank)assert(walk>.85);
  }
});

import { rigOf } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';

test('the morsel rolls from the barrel, rises to the mouth and is small again between bouts',()=>{
  const r=rigOf('tufted_capuchin',true,false);
  function pose(u:number){
    const c:Cue={act:'enrich',t:2,dt:Infinity,seed:.4,style:.2,phase:0,speed:0,mv:0,run:0,reach:1,turn:0,climb:0,
      air:0,dry:0,over:0,leaps:0,spin:0,look:0,grown:1,male:true,slope:0,bank:0,droop:0,p:newPose(),puzzle:u,barrel:[1.68,0,.12]};
    settle(r,c);
    const j=animate(r,c),i=j.at('kernel'),m=j.m,k=i*12,h=r.head*12;
    const u0=r.muzzle[0]-r.parts[r.head].at[0],u1=r.muzzle[1]-r.parts[r.head].at[1];
    const gap=Math.hypot(...[0,4,8].map(d=>m[k+d+3]-m[h+d+3]-u0*m[h+d]-u1*m[h+d+1]));
    return {x:m[k+3],y:m[k+7],size:j.sx[i],gap};
  }
  const start=pose(.053),pick=pose(.26),show=pose(.475),bite=pose(.824);
  assert(start.x>pick.x+.377&&start.size>.9);
  assert(show.y>pick.y+.056);
  assert(bite.gap<.102&&bite.gap<show.gap);
  assert(pose(1).size<.01);
});
