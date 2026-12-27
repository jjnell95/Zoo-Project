import assert from 'node:assert/strict';
import test from 'node:test';
import { shellAt, shellActivity, shellfish, SHELL_TICKS } from '../src/core/otter.ts';
import { TANK_DEPTH, type PropId } from '../src/core/types.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { tileAt } from '../src/sim/animal-nav.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { reefMenu } from '../src/sim/reef-life.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { rigOf } from '../src/render/animals.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

function coast(stone?:PropId|null,variation=0) {
  const s=field({freeBuild:true});
  const print=habitatPrint(s,{...newEnclosure(s,'sea_otter'),stone,variation})!.print;
  const t=tryExhibit(s,print);
  assert.ok(typeof t!=='string',String(t));
  return t;
}

test('a kelp coast gives a forager room to dive, and honours the designer’s stone choice',()=>{
  const s=field({freeBuild:true});
  for(let variation=0;variation<12;variation++){
    const print=habitatPrint(s,{...newEnclosure(s,'sea_otter'),variation})!.print;
    assert.ok(print.plants.some(p=>shellfish(p.def)));
    assert.ok(print.plants.some(p=>p.def.includes('kelp')));
    assert.ok(!print.plants.some(p=>p.def.includes('coral')));
    assert.equal(plannedCare(s,print).get('sea_otter')!.score,100);
  }
  for(const stone of ['boulder',null] as const){
    const {sim}=coast(stone);
    const a=sim.state.animals[0];
    assert.equal(reefMenu(sim,a),null);
    assert.ok(!sim.preview({type:'animalActivity',key:'forage',id:a.id}).ok);
  }
});

test('both shellfish beds support a dive, a roll, four taps and a meal across a save',()=>{
  for(const stone of ['mussel_bed','urchin_pool'] as const){
    const t=coast(stone),s=t.sim,a=s.state.animals[0];
    assert.equal(reefMenu(s,a),'Crack shellfish');
    assert.equal(t.perform(a.id,'forage'),'');
    const tile=tileAt(s,a.tx,a.ty);
    assert.equal(s.d.propsAt.get(tile)!.find(p=>p.x===a.tx&&p.y===a.ty)!.def,stone);
    for(let k=0;k<350&&a.act!=='enrich';k++)t.step();
    assert.equal(a.act,'enrich');
    const saved=loadSim(saveSim(s)),b=saved.d.byId.animal(a.id)!;
    let hits=0;
    for(let i=0;i<SHELL_TICKS;i++){
      const q=shellAt(a,s.state.tick)!;
      assert.equal(q.t,i);
      assert.deepEqual(shellAt(b,saved.state.tick),q);
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-5);
      if(i===21){
        assert.ok(a.z<.55&&Math.hypot(a.x-a.tx,a.y-a.ty)<.47);
        assert.match(shellActivity(a,s.state.tick),/seabed/);
      }
      if(q.impact>.9){
        hits++;
        assert.ok(a.z>TANK_DEPTH-.14&&q.turn===1&&q.stone===1&&q.shell===1);
      }
      if(q.chew>.72)assert.equal(q.open,1);
      const z=a.z;
      t.step();saved.state.tick++;moveAnimals(saved);
      assert.ok(Math.abs(z-a.z)<.065);
    }
    assert.equal(hits,4);
    assert.notEqual(a.plan,'forage');
    assert.equal(shellAt(a,s.state.tick),undefined);
  }
});

test('clearing the feeding ground during the approach withdraws the invitation',()=>{
  const t=coast('mussel_bed'),s=t.sim,a=s.state.animals[0];
  assert.equal(t.perform(a.id,'forage'),'');
  ok(s,{type:'bulldoze',what:'props',tiles:[tileAt(s,a.tx,a.ty)]});
  t.step();
  assert.notEqual(a.plan,'forage');
  assert.equal(a.biteHeading,undefined);
});

test('the forepaws close around the catch and bring it down to the same stone on every stroke',()=>{
  const a=coast().sim.state.animals[0];
  a.act='enrich';a.plan='forage';a.actUntil=SHELL_TICKS;
  for(const urchin of [false,true]){
    const r=rigOf('sea_otter',true,false);
    let contact=0,raised=0;
    for(let t=0;t<=SHELL_TICKS;t++){
      const shell=shellAt(a,t)!;
      const c:Cue={act:'enrich',t:t/10,dt:1e6,seed:.41,style:.2,phase:0,speed:0,mv:0,run:0,
        reach:1,turn:0,climb:0,air:t>=80?1:0,dry:0,over:0,leaps:0,spin:0,look:0,grown:1,male:true,
        slope:0,bank:0,droop:0,p:newPose(),shell,urchin};
      settle(r,c);
      const j=animate(r,c),held=urchin?'urchin':'shell';
      const centre=(name:string)=>[3,7,11].map(k=>j.m[12*j.at(name)+k]);
      const d=(p:string,q:string)=>Math.hypot(...centre(p).map((x,i)=>x-centre(q)[i]));
      assert.ok(j.sx[j.at(urchin?'shell':'urchin')]<.002);
      if(shell.shell===1){
        for(const paw of ['pawR','pawL'])assert.ok(d(paw,held)<.09,`${paw} at tick ${t}`);
      }
      if(shell.impact>.9){
        assert.ok(d(held,'stone')<.093);
        contact++;
      }
      if(shell.tap>.999){
        assert.ok(d(held,'stone')>.147);
        raised++;
      }
    }
    assert.deepEqual([raised,contact],[4,4]);
  }
});
