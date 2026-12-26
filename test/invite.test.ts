import test from 'node:test';
import assert from 'node:assert/strict';
import type { BuildingId, SpeciesId } from '../src/core/types.ts';
import { activeToy } from '../src/core/enrichment.ts';
import { build, field, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { spawnAnimal } from '../src/sim/animals.ts';

function setup(species:SpeciesId='amur_tiger',def:BuildingId='scent_log'){
  const s=field();
  yard(s,10,10,12,10,'rampart','savanna');
  const toy=build(s,def,18,14), a=spawnAnimal(s,species,'f',12.4,14.3);
  const cmd={type:'invite',id:a.id,building:toy.id} as const;
  return {s,toy,a,cmd};
}

test('an invitation starts an actual walk, survives a save, and gives fun only on arrival',()=>{
  const pairs:[SpeciesId,BuildingId][]=[
    ['amur_tiger','scent_log'],['honey_badger','termite_feeder'],['eland','browse_rack'],['aardwolf','termite_feeder'],
    ['zebra','salt_lick'],['giraffe','browse_rack'],['lion','toy_ball'],['elephant','browse_rack']
  ];
  for(const [animal,def] of pairs){
    const {s,a,cmd}=setup(animal,def),before=saveSim(s),funds=s.state.money,fun=a.stimulation;
    const o=s.preview(cmd);
    assert.ok(o.ok,animal+' '+o.reason);
    assert.equal(o.cost,0);
    assert.equal(before,saveSim(s));
    ok(s,cmd);
    assert.equal(a.act,'walk');
    assert.equal(a.stimulation,fun);
    assert.equal(a.x,12.4);
    assert.equal(s.state.money,funds);
    for(let i=0;i<10;i++)s.step();
    const other=loadSim(saveSim(s)),q=other.d.byId.animal(a.id)!;
    assert.equal(q.invitedTo,cmd.building);
    for(let i=0;i<340 && !activeToy(s,a);i++){s.step();other.step();}
    assert.equal(activeToy(s,a),def,animal+' '+a.act+' '+a.plan);
    assert.equal(activeToy(other,q),def,animal);
    assert.deepEqual(q,a);
    const start=q.stimulation;
    for(let i=0;i<25;i++)other.step();
    assert.ok(q.stimulation>start,animal);
  }
});

test('an invitation reserves the correct item and responds to a changed exhibit',()=>{
  const {s,a,toy,cmd}=setup();
  const other=build(s,'scent_log',15,14);
  const mate=spawnAnimal(s,a.species,'m',11.5,17.5);
  ok(s,cmd);
  assert.match(s.preview({...cmd,id:mate.id}).reason!,/turn/);
  assert.ok(s.preview({...cmd,id:mate.id,building:other.id}).ok);
  for(let i=0;i<220&&a.act!=='enrich';i++)s.step();
  assert.equal(activeToy(s,a),'scent_log');
  assert.equal(a.tx,toy.x+.5);
  assert.equal(a.ty,toy.y+.5);
  ok(s,{type:'removeBuilding',id:toy.id});
  s.step();
  assert.equal(a.invitedTo,undefined);
  assert.notEqual(a.act,'enrich');
});

test('a sick, hungry, anxious or sleeping animal is left alone and only suitable items work',()=>{
  const {s,a,cmd}=setup();
  for(const patch of [{sick:'Fever'},{sedated:45},{hunger:34},{energy:15},{composure:24},{act:'sleep' as const},{act:'eat' as const},{act:'drink' as const}]){
    const was={...a};
    Object.assign(a,patch);
    const before=saveSim(s);
    assert.ok(!s.apply(cmd).ok);
    assert.equal(saveSim(s),before);
    Object.assign(a,was);
  }
  const wrong=build(s,'termite_feeder',16,17);
  assert.match(s.apply({...cmd,building:wrong.id}).reason!,/other kinds/);
  yard(s,25,10,8,8,'rampart','savanna');
  const distant=build(s,'scent_log',29,14);
  assert.match(s.apply({...cmd,building:distant.id}).reason!,/same exhibit/);
  ok(s,cmd);
  a.sick='Fever';
  s.step();
  assert.equal(a.invitedTo,undefined);
});
