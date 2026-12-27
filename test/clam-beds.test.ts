import assert from 'node:assert/strict';
import test from 'node:test';
import { CLAM_FEED, CLAM_TICKS, clamAt } from '../src/core/clams.ts';
import { activitiesFor } from '../src/sim/animal-activities.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { tileAt } from '../src/sim/animal-nav.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { arrange } from '../src/sim/arrange-exhibit.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { reefFood, reefMenu, reefVisit } from '../src/sim/reef-life.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { ok } from './core-util.ts';
import { field } from './fixture-people.ts';

function dive(shore:boolean,variation=0){
  const sim=field({freeBuild:true});
  const p={...newEnclosure(sim,'walrus'),shore,filter:true,variation};
  const {print}=habitatPrint(sim,p)!;
  assert.ok(print.plants.some(q=>q.def==='clam_bed'));
  const demo=tryExhibit(sim,turnPrint(print,1,true));
  assert.ok(typeof demo!=='string');
  const s=demo.sim,a=s.state.animals[0];
  assert.equal(reefMenu(s,a),'Dig for clams');
  assert.ok(activitiesFor(s,a).some(q=>q.key==='forage'));
  const saved=saveSim(s);
  assert.ok(reefVisit(s,a,s.state.animals));
  assert.deepEqual(saveSim(s),saved);
  assert.equal(demo.perform(a.id,'forage'),'');
  const bed=reefFood(s,a);
  assert.equal(bed?.def,'clam_bed');
  for(let i=0;i<484&&a.act!=='enrich';i++){
    assert.equal(a.plan,'forage');
    assert.equal(reefFood(s,a),bed);
    assert.equal(s.d.exhibitAt[tileAt(s,a.x,a.y)],a.exhibit);
    demo.step();
  }
  assert.equal(clamAt(a,s.state.tick)?.t,0);
  return {s,a,demo,bed};
}

test('walruses feel for shellfish, clear sand, take one mouthful and release the bed on either coast',()=>{
  for(const shore of [true,false])for(const variation of [0,1,4,11]){
    const {s,a,demo,bed}=dive(shore,variation),captions=new Set<string>();
    let jets=0,food=0,previous=a.hunger;
    a.hunger=76;
    for(let i=0;i<CLAM_TICKS;i++){
      const pose=clamAt(a,s.state.tick)!;
      assert.equal(pose.t,i);
      assert.equal(reefFood(s,a),bed);
      captions.add(habitWord(s,a)!);
      if(pose.sift===1)jets++;
      if(a.hunger>previous+.5){
        assert.equal(i,CLAM_FEED);
        food++;
      }
      previous=a.hunger;
      demo.step();
    }
    assert.equal(jets,3);
    assert.equal(food,1);
    assert.equal(captions.size,4);
    assert.notEqual(a.plan,'forage');
    assert.equal(a.biteHeading,undefined);
    assert.ok(s.state.props.some(q=>q===bed));
  }
});

test('a hand-placed bed survives a rotated portable design and serves one diver at a time',()=>{
  for(const shore of [true,false]){
    const sim=field({freeBuild:true});
    const p={...newEnclosure(sim,'walrus'),shore,filter:true};
    const base=habitatPrint(sim,p)!,bed=base.print.plants.find(q=>q.def==='clam_bed')!;
    const t=Math.floor(bed.x)+base.print.w*Math.floor(bed.y);
    p.foliage=0;
    const bare=habitatPrint(sim,p)!;
    assert.ok(!bare.print.plants.some(q=>q.def==='clam_bed'));
    const fixed=arrange(sim,p,bare,{plant:'clam_bed',rot:1},t);
    assert.ok(typeof fixed!=='string',String(fixed));
    p.arrangement=fixed.arrangement;
    const saved=readPrintCode(printCode(turnPrint(habitatPrint(sim,p)!.print,3,true)));
    assert.ok(typeof saved!=='string');
    const beds=saved.plants.filter(q=>q.def==='clam_bed');
    assert.equal(beds.length,1);
    const demo=tryExhibit(sim,saved);
    assert.ok(typeof demo!=='string');
    const s=demo.sim,[a,b]=s.state.animals;
    assert.equal(demo.perform(a.id,'forage'),'');
    assert.equal(reefFood(s,a)?.def,'clam_bed');
    assert.equal(reefVisit(s,b,s.state.animals),undefined);
    for(let i=0;i<420&&a.act!=='enrich';i++)demo.step();
    assert.equal(clamAt(a,s.state.tick)?.t,0);
  }
});

test('the same dive resumes after saving and ends when the planted bed is removed',()=>{
  for(const shore of [true,false]){
    const {s,a,demo}=dive(shore);
    for(let i=0;i<26;i++)demo.step();
    const loaded=loadSim(saveSim(s)),b=loaded.d.byId.animal(a.id)!;
    assert.equal(b.biteHeading,a.biteHeading);
    for(let i=0;i<25;i++){
      demo.step();loaded.state.tick++;moveAnimals(loaded);
      assert.deepEqual(clamAt(b,loaded.state.tick),clamAt(a,s.state.tick));
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-6);
    }
    const t=tileAt(loaded,b.tx,b.ty);
    ok(loaded,{type:'bulldoze',what:'props',tiles:[t]});
    loaded.state.tick++;moveAnimals(loaded);
    assert.notEqual(b.plan,'forage');
    assert.equal(b.biteHeading,undefined);
    assert.equal(clamAt(b,loaded.state.tick),undefined);
  }
});
