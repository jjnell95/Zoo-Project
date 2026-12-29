import test from 'node:test';
import assert from 'node:assert/strict';
import { waterness } from '../src/render/view-relief.ts';
import { Scene } from 'three';
import { drawnLength, AnimalRenderer } from '../src/render/animals.ts';
import { DIVE_TICKS, SPLASH, diveAt } from '../src/core/dive.ts';
import { field, yard } from './fixture-people.ts';
import { box, ok } from './core-util.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { tileAt, wetAt } from '../src/sim/animal-nav.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { poolReach, findPool } from '../src/sim/penguins.ts';
import { region } from '../src/sim/animal-nav.ts';

test('even the first frame of a saved swim clears only the sightline above a submerged penguin',()=>{
  const s=field({freeBuild:true});
  yard(s,10,10,14,14,'glass_wall','sand');
  ok(s,{type:'terrain',tiles:box(s,11,11,12,8),terrain:'salt'});
  const a=spawnAnimal(s,'humboldt_penguin','m',15.5,15.5);
  ok(s,{type:'animalActivity',id:a.id,key:'dive'});
  for(let i=0;i<300&&(diveAt(a,s.state.tick)?.under??0)<.99;i++)s.step();
  const copy=loadSim(saveSim(s)),b=copy.d.byId.animal(a.id)!;
  const camera=new AnimalRenderer(new Scene());
  assert((camera.framing(copy,b).dive??0)>.98);
  for(let i=0;i<20&&(diveAt(b,copy.state.tick)?.air??0)<.99;i++)copy.step();
  assert.equal(diveAt(b,copy.state.tick)?.air,1);
  assert.equal(camera.framing(copy,b).dive,0);
  camera.dispose();
});

test('a penguin has room to porpoise in each pool position and comes up for air',()=>{
  const park=field({freeBuild:true});
  for(const species of ['penguin','emperor_penguin','humboldt_penguin'] as const)
    for(const pool of ['left','right','center'] as const)
      for(let variation=0;variation<7;variation++){
        const p=newEnclosure(park,species);
        p.pool=pool;p.variation=variation;
        const trial=tryExhibit(park,habitatPrint(park,p)!.print);
        if(typeof trial==='string')assert.fail(trial);
        const {sim:s}=trial,a=s.state.animals[0];
        const before=saveSim(park);
        assert.equal(trial.perform(a.id,'dive'),'');
        let high=0,under=0,crossed=false,shore=false;
        for(let i=0;i<440&&(a.plan==='launch'||a.plan==='dive');i++){
          const d=diveAt(a,s.state.tick);
          if(d){
            if(!shore){
              shore=true;
              // Check against the actual curved shore. A wet tile alone
              // doesn't guarantee water under a bill aimed at a corner.
              const world=s.state.world;
              const relief={world,exhibitAt:s.d.exhibitAt,built:s.d.buildingAt,tank:new Uint8Array(world.w*world.h)};
              const dx=a.tx-a.x,dy=a.ty-a.y,k=.86*drawnLength(species)/Math.hypot(dx,dy);
              const x=a.tx+dx*k,y=a.ty+dy*k;
              assert.ok(wetAt(s,tileAt(s,x,y)));
              assert.ok(waterness(relief,x,y)>.5,species+' '+pool+' '+variation);
            }
            assert.ok(wetAt(s,tileAt(s,a.x,a.y)));
            high=Math.max(high,d.air);
            under+=Number(d.under>.85);
            if(d.t===SPLASH)crossed=true;
          }
          trial.step();
        }
        const why=species+' '+pool+' '+variation;
        assert.ok(shore,why);
        assert.equal(high,1,why);
        assert.ok(under>=6,why);
        assert.ok(crossed,why);
        assert.notEqual(a.plan,'dive');
        assert.equal(saveSim(park),before);
      }
});

function pond(){
  const s=field({freeBuild:true}),e=yard(s,9,10,13,11,'rampart','sand');
  ok(s,{type:'terrain',tiles:box(s,11,13,9,5),terrain:'salt'});
  const a=spawnAnimal(s,'penguin','m',12.5,14.5);
  return {s,a,e};
}

test('a dive observes a new island and cannot cross it during a leap',()=>{
  const {s,a,e}=pond();
  assert.ok(findPool(s,a,region(s,e.id)!));
  assert.equal(a.plan,'dive');
  for(let i=0;i<8;i++)s.step();
  const x=Math.floor((a.x+a.tx)*.5);
  ok(s,{type:'terrain',tiles:box(s,x,13,1,5),terrain:'sand'});
  assert.ok(!poolReach(s,a,a.x,a.y,a.tx,a.ty));
  s.step();
  assert.notEqual(a.plan,'dive');
  assert.equal(diveAt(a,s.state.tick),undefined);
  assert.ok(wetAt(s,tileAt(s,a.x,a.y)));
});

test('saving between a plunge and splashdown preserves the trajectory',()=>{
  const {s,a,e}=pond();
  assert.ok(findPool(s,a,region(s,e.id)!));
  for(let i=0;i<25;i++)s.step();
  const other=loadSim(saveSim(s)),b=other.d.byId.animal(a.id)!;
  assert.equal(diveAt(a,s.state.tick)?.air,1);
  for(let i=25;i<=DIVE_TICKS;i++){
    assert.deepEqual(a,b);
    assert.deepEqual(diveAt(a,s.state.tick),diveAt(b,other.state.tick));
    s.step();other.step();
  }
});
