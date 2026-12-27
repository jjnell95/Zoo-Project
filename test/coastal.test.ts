import {strict as assert} from 'node:assert';
import test from 'node:test';
import {field} from './fixture-people.ts';
import {ok} from './core-util.ts';
import {PINNIPEDS,beachAccess,homeSpecies} from '../src/sim/coastal.ts';
import {habitatPrint,newEnclosure,SHAPES} from '../src/sim/habitat-print.ts';
import {tryExhibit} from '../src/sim/exhibit-trial.ts';
import {plannedArrival} from '../src/sim/community.ts';
import {plannedCare} from '../src/sim/planned-care.ts';
import {waterAt} from '../src/sim/world.ts';
import {readiness} from '../src/sim/readiness.ts';
import {terrainIndex} from '../src/sim/world.ts';
import {forecast,suitability} from '../src/sim/suitability.ts';
import {printCode,readPrintCode} from '../src/sim/blueprint-code.ts';
import {turnPrint} from '../src/sim/blueprint.ts';
import {saveSim,loadSim} from '../src/sim/sim.ts';
import {moveAnimals} from '../src/sim/animals.ts';
import {tileAt} from '../src/sim/animal-nav.ts';
import {rigOf} from '../src/render/animals.ts';
import {animate,settle,newPose,type Cue} from '../src/render/animals-motion.ts';

test('pinnipeds can swim, come ashore and rest on a real bank with all four outlines',()=>{
  const s=field({freeBuild:true});
  for(const species of PINNIPEDS)for(const [i,shape] of (Object.keys(SHAPES) as (keyof typeof SHAPES)[]).entries()){
    const plan={...newEnclosure(s,species),shore:true,shape,variation:i};
    const p=turnPrint(habitatPrint(s,plan)!.print,1,true);
    const trial=tryExhibit(s,p);
    if(typeof trial==='string')assert.fail(species+' '+shape+' '+trial);
    const {sim}=trial,e=sim.state.exhibits[0],a=sim.state.animals[0];
    const {salt,dry,banks}=beachAccess(sim,e);
    assert.ok(!e.tank&&banks.length>=2&&dry>0&&salt>dry);
    assert.equal(trial.perform(a.id,'dip'),'');
    const where=()=>waterAt(sim.state.world,tileAt(sim,a.x,a.y));
    for(let t=0;t<195&&(!where()||a.plan==='dip');t++)trial.step();
    assert.equal(where(),'salt',species);
    assert.equal(trial.perform(a.id,'haul'),'');
    for(let t=0;t<230&&a.act!=='sit';t++)trial.step();
    assert.equal(where(),null,species+' '+shape);
    assert.equal(a.plan,'haul');
    assert.equal(a.act,'sit');
    assert.equal(trial.feed(),'');
    for(let t=0;t<650&&a.ateAt===undefined;t++)trial.step();
    assert.ok(a.ateAt!==undefined,species+' eats on the beach');
  }
});

test('a saltwater beach remains a beach across portable plans, save, adoption and reload mid-swim',()=>{
  const s=field({freeBuild:true}),plan=newEnclosure(s,'walrus');
  assert.equal(plan.shore,true);
  plan.neighbors=['ribbon_seal'];plan.width=14;plan.depth=11;
  const p=habitatPrint(s,plan)!.print;
  const b=readPrintCode(printCode(p));
  if(typeof b==='string')assert.fail(b);
  assert.ok(!b.rooms[0].salinity);
  assert.ok(!b.stands.some(t=>t.def==='filtration_plant'||t.def==='current_jet'));
  ok(s,{type:'stamp',print:b,rot:3,flip:true,x:6,y:6});
  const sim=loadSim(saveSim(s)),e=sim.state.exhibits[0];
  for(const id of ['walrus','ribbon_seal'] as const){
    const before=plannedCare(s,p).get(id)!;
    assert.ok(before.score>90);
    assert.equal(before.parts.find(t=>t.key==='water')?.score,100);
    assert.ok(!before.parts.some(t=>/tank|water jet/.test(t.advice)));
    assert.ok(readiness(sim,e.id)?.rows.find(t=>t.key==='water')?.done);
    const {cmd,reason}=plannedArrival(sim,e,id);
    assert.ok(cmd,reason);ok(sim,cmd);
  }
  assert.ok(sim.state.animals.every(a=>suitability(sim,a).score>90));
  for(let t=0;t<130;t++){moveAnimals(sim);sim.state.tick++;}
  const copy=loadSim(saveSim(sim));
  for(let t=0;t<280;t++)for(const game of [sim,copy]){moveAnimals(game);game.state.tick++;}
  const stance=(a:typeof sim.state.animals[number])=>[a.x,a.y,a.z,a.act,a.plan];
  assert.deepEqual(copy.state.animals.map(stance),sim.state.animals.map(stance));
  assert.equal(copy.state.exhibits[0].tank,false);
});

test('freshwater, a missing beach and a dry enclosure give useful advice before adoption',()=>{
  for(const t of ['salt','fresh','sand'] as const){
    const s=field({freeBuild:true}),plan=newEnclosure(s,'walrus');
    const tiles=new Uint8Array(plan.width*plan.depth).fill(terrainIndex(t)+1);
    plan.paint={w:plan.width,h:plan.depth,tiles};
    const p=habitatPrint(s,plan)!.print;
    const problem=plannedCare(s,p).get('walrus')!.parts.find(t=>t.key==='water')!;
    assert.equal(problem.score,0);assert.match(problem.advice,/dry ground|saltwater/);
    ok(s,{type:'stamp',print:p,x:5,y:6,rot:0});
    const e=s.state.exhibits[0];
    assert.equal(forecast(s,e.id,'walrus').parts.find(t=>t.key==='water')!.advice,problem.advice);
    assert.match(plannedArrival(s,e,'walrus').reason!,/dry ground|saltwater/);
  }
});

test('deep tank walruses still surface, dive and use tank equipment',()=>{
  const s=field({freeBuild:true});
  for(const id of PINNIPEDS){
    const plan={...newEnclosure(s,id),shore:false,filter:true};
    const p=habitatPrint(s,plan)!.print;
    assert.ok(p.stands.some(t=>t.def==='filtration_plant'));
    const trial=tryExhibit(s,p);
    if(typeof trial==='string')assert.fail(trial);
    const e=trial.sim.state.exhibits[0],a=trial.sim.state.animals[0];
    assert.ok(e.tank);assert.equal(e.salinity,'salt');
    assert.equal(homeSpecies(id,true).water,'aquatic');
    assert.ok(!trial.activities(a.id).some(t=>t.key==='haul'));
    const depths=[];
    for(let i=0;i<800;i++){trial.step();depths.push(a.z);}
    assert.ok(Math.max(...depths)-Math.min(...depths)>.3);
  }
});

test('the hauled-out walrus rests its weight on its flippers, with its tusks above the beach',()=>{
  const r=rigOf('walrus',true,false);
  for(const act of ['sit','sleep'] as const){
    const cue:Cue={act,t:5,dt:1e6,seed:.4,style:.2,phase:0,speed:0,mv:0,run:0,reach:1,turn:0,climb:0,
      air:0,dry:1,over:0,leaps:0,spin:0,look:0,grown:1,male:true,slope:0,bank:0,droop:0,p:newPose()};
    settle(r,cue);animate(r,cue);
    const lowest=(part:string)=>{
      const i=r.byName.get(part)!,m=r.joints.m,o=i*12,v=r.geo[i].userData.close(Infinity).attributes.position;
      let lo=Infinity;
      for(let j=0;j<v.count;j++)lo=Math.min(lo,m[o+4]*v.getX(j)+m[o+5]*v.getY(j)+m[o+6]*v.getZ(j)+m[o+7]-r.belly);
      return lo;
    };
    for(const part of ['footR','footL','finR','finL'])assert.ok(Math.abs(lowest(part))<.04,part);
    assert.ok(lowest('head')>-.01);
  }
});

test('a fur seal alternates the supporting foreflipper on sand with both hind flippers facing forward',()=>{
  const r=rigOf('fur_seal',true,false);
  let right=0,left=0;
  for(let k=0;k<16;k++){
    const cue:Cue={act:'walk',t:5,dt:1e6,seed:.4,style:.2,phase:k/16,speed:1,mv:1,run:0,reach:1,turn:0,climb:0,
      air:0,dry:1,over:0,leaps:0,spin:0,look:0,grown:1,male:true,slope:0,bank:0,droop:0,p:newPose()};
    settle(r,cue);animate(r,cue);
    const lowest=(part:string)=>{
      const i=r.byName.get(part)!,m=r.joints.m,o=i*12,v=r.geo[i].userData.close(Infinity).attributes.position;
      let lo=Infinity;
      for(let j=0;j<v.count;j++)lo=Math.min(lo,m[o+4]*v.getX(j)+m[o+5]*v.getY(j)+m[o+6]*v.getZ(j)+m[o+7]-r.belly);
      return lo;
    };
    const a=lowest('finR'),b=lowest('finL');
    assert.ok(Math.abs(Math.min(a,b))<.039,k+' '+a+' '+b);
    for(const part of ['footR','footL'])assert.ok(Math.abs(lowest(part))<.039,part);
    if(a>b+.066)right++;
    if(b>a+.066)left++;
  }
  assert.equal(right,left);
  assert.ok(right>1);
});

test('a turn or a passing swimmer cannot end the crossing on the wrong side of the beach',()=>{
  const s=field({freeBuild:true});
  for(const [species,shape,variation] of [
    ['walrus','bend',27],['sea_lion','soft',8],['fur_seal','oval',14]
  ] as const){
    const p={...newEnclosure(s,species),shore:true,shape,variation};
    const trial=tryExhibit(s,turnPrint(habitatPrint(s,p)!.print,1,true));
    if(typeof trial==='string')assert.fail(trial);
    const {sim}=trial,a=sim.state.animals[0];
    const wet=()=>waterAt(sim.state.world,tileAt(sim,a.x,a.y));
    assert.equal(trial.perform(a.id,'dip'),'');
    for(let t=0;t<195&&a.plan==='dip';t++)trial.step();
    assert.equal(wet(),'salt',species);
    assert.equal(trial.perform(a.id,'haul'),'');
    for(let t=0;t<230&&a.act!=='sit';t++)trial.step();
    assert.equal(a.plan,'haul');
    assert.equal(a.act,'sit');
    assert.equal(wet(),null,species);
  }
});
