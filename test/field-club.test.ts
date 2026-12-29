import test from 'node:test';
import assert from 'node:assert/strict';
import { build, field, must, pave, smallZoo } from './fixture-people.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { earnPin, finishPrint, printSubject } from '../src/sim/field-club.ts';
import { rangerRound } from '../src/ui/ranger-club.ts';
import { SPECIES_IDS } from '../src/content/ids.ts';

test('A party can only carry a print of an animal it saw, and earns the three-sighting pin just once',()=>{
  const s=field(),studio=build(s,'wildlife_studio',8,8),club=build(s,'ranger_club',11,8);
  const g=spawnGroup(s)!,v=g.visit!;
  g.loves=['lesser_rhea','guanaco'];
  g.seen=[];
  finishPrint(studio,g,v,0);
  assert.equal(studio.gallery,undefined);
  assert.equal(v.portrait,undefined);
  g.seen=['culpeo','patagonian_mara'];
  assert.equal(printSubject(g),'patagonian_mara');
  earnPin(s,club,g,v);
  assert.equal(club.pins,undefined);
  g.seen.push('guanaco','southern_pudu');
  v.parties=6;
  earnPin(s,club,g,v);
  earnPin(s,club,g,v);
  assert.equal(club.pins,g.members.length*6);
  assert.equal(v.ranger,true);
  finishPrint(studio,g,v,1);
  assert.equal(v.portrait,'guanaco');
  assert.deepEqual(studio.gallery,[{species:'guanaco',name:g.name,tick:1,favorite:true}]);
  for(const species of SPECIES_IDS.slice(0,20)){
    const guest=spawnGroup(s)!;
    guest.seen=[species];
    finishPrint(studio,guest,guest.visit!,2);
  }
  const copy=loadSim(saveSim(s));
  const wall=copy.d.byId.building(studio.id)?.gallery;
  assert.deepEqual(wall?.map(p=>p.species),SPECIES_IDS.slice(14,20).reverse());
  assert.equal(copy.d.byId.group(g.id)?.visit?.portrait,'guanaco');
  assert.equal(copy.d.byId.group(g.id)?.visit?.ranger,true);
  assert.equal(copy.d.byId.building(club.id)?.pins,g.members.length*6);
  assert.equal(copy.state.counters.rangerPins,g.members.length*6);
  must(copy,{type:'removeBuilding',id:club.id});
  assert.equal(copy.state.counters.rangerPins,g.members.length*6);
});

test('Real guest traffic buys prints, plays the quiz and eats meals without takeout litter',()=>{
  const s=smallZoo({services:false,opts:{freeBuild:true}});
  const {x,y}=s.state.entrance;
  const studio=build(s,'wildlife_studio',x+2,y-8,1),club=build(s,'ranger_club',x-3,y-17,3);
  pave(s,x-8,y-34,17,1);
  const kitchen=build(s,'steppe_kitchen',x-3,y-37,0);
  build(s,'restroom',x+2,y-17,1);
  must(s,{type:'crowd',size:'packed'});
  let pin=false,print=false,refill=false;
  for(let i=0;i<1250;i++){
    s.step();
    for(const g of s.state.guests){
      const v=g.visit;
      if(v?.ranger){pin=true;assert.ok(g.seen.length>=3);}
      if(v?.portrait){print=true;assert.ok(g.seen.includes(v.portrait));}
      if(v?.bottle)refill=true;
      assert.equal(v?.snack,0,'no disposable wrappers');
    }
    assert.ok(!s.state.world.litter.some(Boolean));
  }
  assert.ok(pin && print && refill);
  assert.ok(studio.used>0&&club.used>0&&kitchen.used>0);
  assert.ok(studio.incomeLast>0&&kitchen.incomeLast>0);
  assert.ok(studio.gallery?.length&&studio.gallery.length<=6);
  assert.ok(club.pins&&club.pins<=club.used);
});

test('The player quiz uses three different local species with unique choices and works with empty parks',()=>{
  for(const n of [0,1,2,3,40]){
    const local=SPECIES_IDS.slice(0,n);
    const questions=rangerRound([...local,...local],()=>.23);
    assert.equal(new Set(questions.map(q=>q.id)).size,3);
    assert.equal(questions.filter(q=>q.local).length,Math.min(n,3));
    for(const q of questions){
      assert.equal(new Set(q.choices).size,3);
      assert.ok(q.choices.includes(q.id));
      if(n>=3)assert.ok(q.choices.every(id=>local.includes(id)));
    }
  }
});
