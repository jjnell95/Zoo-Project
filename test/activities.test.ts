import test from 'node:test';
import assert from 'node:assert/strict';
import type {Animal,Sim,SpeciesId} from '../src/core/types.ts';
import {field,yard} from './fixture-people.ts';
import {box,ok} from './core-util.ts';
import {spawnAnimal} from '../src/sim/animals.ts';
import {saveSim,loadSim} from '../src/sim/sim.ts';
import {activitiesFor} from '../src/sim/animal-activities.ts';

function home(species:SpeciesId){
  const s=field({freeBuild:true});
  yard(s,8,10,17,12,'rampart','savanna');
  ok(s,{type:'terrain',tiles:box(s,16,12,7,6),terrain:'fresh'});
  const a=spawnAnimal(s,species,'m',13.5,14.5);
  return {s,a};
}
function request(s:Sim,a:Animal,key:string){
  const cmd={type:'animalActivity',id:a.id,key} as const,before=saveSim(s);
  const o=s.preview(cmd);
  assert.ok(o.ok,a.species+' '+key+' '+o.reason);
  assert.equal(o.cost,0);
  assert.ok(saveSim(s)===before,'preview must not consume randomness or change any resident');
  const money=s.state.money,food=a.hunger,x=a.x,y=a.y,energy=a.energy,health=a.health;
  ok(s,cmd);
  assert.deepEqual([s.state.money,a.hunger,a.x,a.y,a.energy,a.health],[money,food,x,y,energy,health]);
}
test('a live invitation respects the animal, the pool and the clock',()=>{
  for(const [id,key,act] of [
    ['fishing_cat','fish','fish'],['elephant','drink','drink'],['brown_bear','scent','rear'],
    ['wild_turkey','fan','court'],['wombat','dig','enrich'],['amur_tiger','call','roar'],
    ['penguin','dive','swim'],['hippo','dip','swim'],
    ['crested_porcupine','call','roar'],['cape_porcupine','call','roar'],['brush_tailed_porcupine','call','roar'],
    ['crested_porcupine','dig','enrich'],['scottish_wildcat','call','roar']
  ] as const){
    const {s,a}=home(id);
    request(s,a,key);
    const copy=loadSim(saveSim(s)),q=copy.d.byId.animal(a.id)!;
    for(let k=0;k<270&&(a.act!==act||key==='dive'&&a.plan!=='dive');k++){s.step();copy.step();}
    assert.equal(a.act,act,id+' '+a.plan);
    assert.deepEqual(q,a);
    if(key==='dive')assert.equal(a.plan,'dive');
    if(key!=='dip')assert.ok(!s.preview({type:'animalActivity',id:a.id,key}).ok);
  }
});

test('a live greeting commits both halves, while a refused dance moves neither bird',()=>{
  const {s,a}=home('sandhill_crane'),partner=spawnAnimal(s,a.species,'f',11.5,14.5);
  partner.happiness=a.happiness=86;
  partner.energy=15;
  const before=saveSim(s);
  assert.ok(!s.apply({type:'animalActivity',id:a.id,key:'dance'}).ok);
  assert.ok(saveSim(s)===before);
  partner.energy=88;
  request(s,a,'dance');
  assert.deepEqual([a.displayWith,partner.displayWith],[partner.id,a.id]);
  const mom=spawnAnimal(s,'zebra','f',10.5,18.5),foal=spawnAnimal(s,'zebra','m',13.5,18.5,{ageYears:.1,dam:mom.id});
  assert.equal(activitiesFor(s,foal)[0].label,'Greet mother');
  request(s,mom,'family');
  assert.deepEqual([mom.familyWith,foal.familyWith],[foal.id,mom.id]);
  for(let k=0;k<140&&foal.greetedAt===undefined;k++)s.step();
  assert.ok(foal.greetedAt);
});

test('only free pack members answer and a howl cannot be repeated mid-call',()=>{
  const {s,a}=home('gray_wolf');
  const b=spawnAnimal(s,a.species,'f',11.5,15.5),c=spawnAnimal(s,a.species,'f',11.5,17.5);
  c.sedated=50;
  const before=structuredClone(c);
  request(s,a,'call');
  assert.deepEqual([a.plan,b.plan],['chorus','chorus']);
  assert.deepEqual(c,before);
  for(const id of [a.id,b.id,c.id])assert.ok(!s.apply({type:'animalActivity',id,key:'call'}).ok);
});

test('a live invitation cannot override feeding, rest or care, or force an unsuitable behavior',()=>{
  const {s,a}=home('lion');
  const cmd={type:'animalActivity',id:a.id,key:'call'} as const;
  assert.ok(s.preview(cmd).ok);
  for(const change of [{hunger:45},{health:28},{sick:'Fever'},{act:'sleep'},{energy:17},{sedated:21},
    {plan:'drink'},{plan:'feed'},{plan:'toy'},{composure:28},{escaped:true}]){
    const original={...a};
    Object.assign(a,change);
    const before=saveSim(s);
    assert.ok(!s.apply(cmd).ok,JSON.stringify(change));
    assert.ok(saveSim(s)===before);
    Object.assign(a,original);
    a.plan=original.plan;
  }
  for(const key of ['dive','dig','fish','fan','scent','dance','family','unknown'])
    assert.ok(!s.preview({...cmd,key}).ok,key);
});
