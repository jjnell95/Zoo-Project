import test from 'node:test';
import assert from 'node:assert/strict';
import type { Animal, Sim, SpeciesId } from '../src/core/types.ts';
import { CAVE_TOP, LEAPERS, PREPARE, flightTime, ledgeAt, offAt, onTopAt } from '../src/core/ledge.ts';
import { field, yard, build } from './fixture-people.ts';
import { ok } from './core-util.ts';
import { groundY, vEdge } from '../src/core/grid.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { tileAt } from '../src/sim/animal-nav.ts';
import { activitiesFor } from '../src/sim/animal-activities.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { readPrintCode, printCode } from '../src/sim/blueprint-code.ts';
import { turnPrint } from '../src/sim/blueprint.ts';

const request=(a:Animal,key='slab')=>({type:'animalActivity',id:a.id,key} as const);
function pen(id:SpeciesId='tiger',cave=false,rot:0|1|2|3=0){
  const s=field({freeBuild:true});
  yard(s,8,10,15,14,'rampart','savanna');
  if(cave)build(s,'rock_den',14,14,rot);
  else ok(s,{type:'prop',items:[{def:'sun_ledge',x:14.5,y:14.5}]});
  const a=spawnAnimal(s,id,'m',12.5,19.5);
  return {s,a};
}
function approach(s:Sim,a:Animal){
  for(let i=0;i<250&&a.ledge&&!a.ledge.start;i++)s.step();
  const l=a.ledge;
  assert.ok(l?.start,a.species+' reaches a takeoff point');
  return l;
}

test('default layouts offer real, reachable perches for all climbing cats and mountain herds',()=>{
  const park=field({freeBuild:true}),previous=saveSim(park);
  for(const id of LEAPERS){
    const design=newEnclosure(park,id);
    const trial=tryExhibit(park,habitatPrint(park,design)!.print);
    if(typeof trial==='string')assert.fail(trial);
    const {sim}=trial,a=sim.state.animals[0];
    const option=trial.activities(a.id).find(q=>q.key==='slab'||q.key==='cave');
    assert.ok(option,id);
    assert.equal(trial.perform(a.id,option.key),'',id);
    let rest=0,air=0;
    for(let i=0;i<520&&a.ledge;i++){
      trial.step();
      const l=a.ledge;
      if(!l?.start)continue;
      const f=ledgeAt(l,sim.state.tick);
      if(f.rest>.9){
        rest++;
        assert.ok(Math.abs(a.z-l.top)<1e-6,id);
      }
      if(f.arc>.001)air++;
    }
    assert.ok(rest>=50&&air>=12,id+' leaps both ways and settles in between');
    assert.ok(!a.ledge&&a.z===0&&!a.escaped,id);
  }
  assert.equal(saveSim(park),previous);
});

test('the arc, reserved rock and return trip persist through a midair save',()=>{
  for(const rot of [0,1,2,3] as const){
    const cave=rot!==0;
    const {s,a}=pen('snow_leopard',cave,rot),cmd=request(a,cave?'cave':'slab');
    const before=saveSim(s);
    assert.ok(s.preview(cmd).ok);
    assert.equal(saveSim(s),before);
    ok(s,cmd);
    const l=approach(s,a);
    const takeoff=groundY(s.state.world,l.fromX,l.fromY);
    const top=groundY(s.state.world,l.x,l.y)+l.top;
    if(cave)assert.ok(Math.abs(l.top-CAVE_TOP)<1e-5);
    while(s.state.tick<l.start+PREPARE+4)s.step();
    const mid=ledgeAt(l,s.state.tick);
    assert.ok(mid.u>0&&mid.u<1&&a.z>0);
    const copy=loadSim(saveSim(s)),b=copy.d.byId.animal(a.id)!;
    let shots=0;
    for(let i=0;i<340&&a.ledge;i++){
      s.step();copy.step();
      assert.deepEqual(b,a);
      const f=ledgeAt(l,s.state.tick);
      if(f.u>0&&f.u<1){
        const y=groundY(s.state.world,a.x,a.y)+a.z;
        assert.ok(Math.abs(y-(takeoff+(top-takeoff)*f.across+f.arc))<1e-5);
        shots++;
      }
      if(onTopAt(l)+8===s.state.tick)assert.equal(a.act,'sit');
    }
    assert.ok(shots>=flightTime(l)-1);
    assert.equal(s.state.tick,offAt(l));
    assert.equal(a.z,0);assert.equal(a.x,l.fromX);assert.equal(a.y,l.fromY);
  }
});

test('two cats do not double book, cubs start low and a missing rock clears its reservation',()=>{
  const {s,a}=pen();
  const b=spawnAnimal(s,a.species,'f',11.5,12.5);
  build(s,'rock_den',18,13);
  const cub=spawnAnimal(s,'tiger','f',13.5,12.5);
  cub.born=s.state.tick;
  const choices=activitiesFor(s,cub);
  assert.ok(!choices.some(q=>q.key==='cave'));
  assert.ok(choices.some(q=>q.key==='slab'));
  ok(s,request(a));
  assert.equal(s.preview(request(b)).ok,false);
  const l=approach(s,a);
  while(s.state.tick<onTopAt(l)+10)s.step();
  ok(s,{type:'bulldoze',what:'props',tiles:[tileAt(s,l.x,l.y)]});
  s.step();
  assert.equal(a.ledge,undefined);
  assert.equal(a.z,0);
  assert.ok(!a.escaped);
  assert.ok(!activitiesFor(s,b).some(q=>q.key==='slab'));
});

test('a fence through a planned crossing cancels the jump without passing through it',()=>{
  const {s,a}=pen('ibex');
  a.x=a.px=10.5;a.y=a.py=14.5;
  ok(s,request(a));
  const l=approach(s,a);
  assert.ok(l.fromX<14);
  const w=s.state.world;
  ok(s,{type:'barrier',barrier:'rampart',edges:Array.from({length:14},(_,i)=>vEdge(w,14,i+10))});
  s.step();
  assert.ok(!a.ledge&&a.x<14&&a.z===0);
  assert.ok(!s.preview(request(a)).ok);
});

test('the builder carries the chosen rock bearing through rotation, mirroring and export',()=>{
  const park=field({freeBuild:true});
  const p=newEnclosure(park,'ibex');
  p.stone='sun_ledge';
  p.arrangement={furnishings:[],plants:[{x:.5,y:.5,id:'sun_ledge',rot:Math.PI/4}]};
  const plan=habitatPrint(park,p)!;
  const chosen=plan.print.plants.find(q=>q.def==='sun_ledge'&&q.rot===Math.PI/4);
  assert.ok(chosen);
  for(const flip of [true,false]){
    const view=turnPrint(plan.print,1,flip);
    const copy=readPrintCode(printCode(view));
    if(typeof copy==='string')assert.fail(copy);
    const target=(flip?5:7)*Math.PI/4;
    assert.ok(copy.plants.some(q=>q.def==='sun_ledge'&&Math.abs(q.rot-target)<.01));
    const t=tryExhibit(park,copy);
    if(typeof t==='string')assert.fail(t);
    assert.ok(t.activities(t.sim.state.animals[0].id).some(q=>q.key==='slab'));
  }
});
