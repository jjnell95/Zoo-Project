import assert from 'node:assert/strict';
import test from 'node:test';
import { foragers, foragesOn, hunt, reefMotion } from '../src/core/reef-life.ts';
import { type SpeciesId, TANK_DEPTH } from '../src/core/types.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { tileAt } from '../src/sim/animal-nav.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { reefMenu } from '../src/sim/reef-life.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

function garden(id:SpeciesId,variation=0,foliage?:number){
  const s=field({freeBuild:true});
  const p=newEnclosure(s,id);
  p.variation=variation;
  if(foliage!==undefined)p.foliage=foliage;
  const trial=tryExhibit(s,habitatPrint(s,p)!.print);
  assert.ok(typeof trial!=='string',String(trial));
  return trial;
}

test('reef browsers find a real food source and lean into it with repeated bites',()=>{
  for(const id of Object.keys(foragers) as SpeciesId[]){
    const demo=garden(id),s=demo.sim,a=s.state.animals[0],v=foragers[id]!;
    const before=saveSim(s),cmd={type:'animalActivity' as const,id:a.id,key:'forage'};
    assert.ok(s.preview(cmd).ok,id);
    assert.equal(saveSim(s),before);
    ok(s,cmd);
    const p=s.d.propsAt.get(tileAt(s,a.tx,a.ty))!.find(b=>b.x===a.tx&&b.y===a.ty)!;
    assert.ok(foragesOn(v,p.def),id);
    for(let i=0;i<400&&a.act!=='enrich';i++)demo.step();
    assert.equal(a.act,'enrich',id);
    let high=0,bites=0;
    const body=bodyFor(s,a);
    for(let i=0;i<v.ticks;i++){
      const pose=reefMotion(a,s.state.tick)!;
      assert.ok(pose,id);
      if(pose.jaw>.75&&high===0){bites++;high=1;}
      if(pose.jaw<.3)high=0;
      if(pose.engage>.91&&pose.reach>.82){
        const reach=body.fore*Math.cos(pose.angle);
        assert.ok(Math.hypot(a.x+Math.cos(a.heading)*reach-p.x,a.y+Math.sin(a.heading)*reach-p.y)<.5,id);
        assert.ok(Math.abs(a.z-body.fore*Math.sin(pose.angle)-a.tz)<.19,id);
      }
      demo.step();
    }
    assert.ok(bites>=v.bites-1,id);
    assert.notEqual(a.plan,'forage');
    assert.equal(a.biteHeading,undefined);
  }
});

test('a sponge visit resumes from the same direction on load, and ends as soon as the bed is cleared',()=>{
  const demo=garden('hawksbill',3),s=demo.sim,a=s.state.animals[0];
  assert.equal(demo.perform(a.id,'forage'),'');
  for(let i=0;i<16;i++)demo.step();
  const saved=loadSim(saveSim(s)),b=saved.d.byId.animal(a.id)!;
  assert.equal(a.biteHeading,b.biteHeading);
  for(let i=0;i<333;i++){
    demo.step();saved.state.tick++;moveAnimals(saved);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-6);
    if(b.act==='enrich')break;
  }
  assert.equal(b.act,'enrich');
  ok(saved,{type:'bulldoze',what:'props',tiles:[tileAt(saved,b.tx,b.ty)]});
  saved.state.tick++;moveAnimals(saved);
  assert.notEqual(b.plan,'forage');
  assert.equal(b.biteHeading,undefined);
  const empty=garden('dugong',0,0).sim;
  assert.equal(reefMenu(empty,empty.state.animals[0]),null);
});

test('a keeper feeding takes priority over an underwater foraging visit',()=>{
  const demo=garden('yellow_tang'),a=demo.sim.state.animals[0];
  assert.equal(demo.perform(a.id,'forage'),'');
  demo.step();
  assert.equal(demo.feed(),'');
  demo.step();
  assert.notEqual(a.plan,'forage');
  for(let i=0;i<430&&a.hunger<68;i++)demo.step();
  assert.ok(a.hunger>=68);
});

test('archerfish rise under a planted margin, aim above the surface, then catch the fallen insect',()=>{
  for(const n of [0,6,13,23]){
    const demo=garden('archerfish',n),s=demo.sim,a=s.state.animals[0];
    const fore=bodyFor(s,a).fore;
    assert.equal(demo.perform(a.id,'spit'),'');
    for(let i=0;i<300&&a.act!=='enrich';i++)demo.step();
    assert.equal(a.act,'enrich');
    for(let i=0;i<62;i++){
      const shot=hunt(a,s.state.tick)!;
      assert.equal(shot.t,i);
      assert.ok(a.z<TANK_DEPTH);
      if(i===25){
        assert.ok(shot.insect>.38);
        assert.ok(shot.angle>.52);
        assert.ok(Math.abs(a.z+fore*Math.sin(shot.angle)-TANK_DEPTH)<.047);
        assert.ok(Math.abs(Math.hypot(a.tx-a.x,a.ty-a.y)-.807)<.03);
      }
      if(i===37){
        assert.ok(shot.insect<.03);
        assert.ok(Math.abs(Math.hypot(a.tx-a.x,a.ty-a.y)-fore)<.021);
        assert.ok(a.z>TANK_DEPTH-.1);
      }
      demo.step();
    }
    assert.equal(hunt(a,s.state.tick),undefined);
  }
});

function station(){
  const s=field({freeBuild:true});
  const p=newEnclosure(s,'cleaner_wrasse');
  p.neighbors=['regal_angelfish','blue_tang'];
  p.width=13;p.depth=9;
  const trial=tryExhibit(s,habitatPrint(s,p)!.print);
  assert.ok(typeof trial!=='string',String(trial));
  return trial;
}

test('a wrasse tends one fish at a time, swimming along its flank and resuming on load',()=>{
  const trial=station(),s=trial.sim,a=s.state.animals[0];
  const before=saveSim(s),cmd={type:'animalActivity' as const,id:a.id,key:'clean'};
  assert.ok(s.preview(cmd).ok);
  assert.equal(saveSim(s),before);
  ok(s,cmd);
  const b=s.d.byId.animal(a.station!.peer)!;
  assert.notEqual(b.species,a.species);
  assert.equal(b.station!.peer,a.id);
  assert.equal(b.act,'sit');
  assert.equal(s.preview(cmd).ok,false);
  for(let i=0;i<300&&a.act!=='groom';i++)trial.step();
  assert.equal(a.act,'groom');assert.equal(b.act,'groom');
  const fork=loadSim(saveSim(s)),q=fork.d.byId.animal(a.id)!;
  let min=Infinity,max=-Infinity;
  for(let i=0;i<112;i++){
    assert.equal(a.plan,'clean');
    const c=Math.cos(b.heading),h=Math.sin(b.heading);
    const side=((a.y-b.y)*c-(a.x-b.x)*h)*a.station!.side;
    assert.ok(side>.23&&side<.44);
    const along=(a.x-b.x)*c+(a.y-b.y)*h;
    min=Math.min(min,along);max=Math.max(max,along);
    trial.step();fork.state.tick++;moveAnimals(fork);
    assert.ok(Math.hypot(a.x-q.x,a.y-q.y,a.z-q.z)<1e-6);
  }
  assert.ok(max-min>.21);
  assert.equal(a.station,undefined);
  assert.equal(b.station,undefined);
});

test('clients can initiate cleaning too, and the wrasse never wakes a sleeper or detains a sick fish',()=>{
  const trial=station(),s=trial.sim,a=s.state.animals[0];
  for(const b of s.state.animals.slice(1)){b.act='sleep';b.actUntil=s.state.tick+300;}
  assert.equal(s.preview({type:'animalActivity',id:a.id,key:'clean'}).ok,false);
  const b=s.state.animals.find(b=>b.species==='blue_tang')!;
  b.act='swim';
  ok(s,{type:'animalActivity',id:b.id,key:'clean'});
  assert.equal(b.station!.peer,a.id);
  b.sick='Reef illness';
  trial.step();
  assert.equal(a.station,undefined);
  assert.equal(b.station,undefined);
  const single=garden('cleaner_wrasse').sim;
  assert.ok(!single.preview({type:'animalActivity',id:single.state.animals[0].id,key:'clean'}).ok);
});
