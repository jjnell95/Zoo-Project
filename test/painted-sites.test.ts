import test from 'node:test';
import assert from 'node:assert/strict';
import type { SpeciesId } from '../src/core/types.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { terrainPace } from '../src/sim/animal-ground.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { wallowAt, WALLOW_TICKS } from '../src/core/wallow.ts';
import { SANDBOX, TERRAIN_IDS } from '../src/content/index.ts';
import { createSim } from '../src/sim/sim.ts';
import { newEnclosure, habitatPrint, type Enclosure } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { tileAt, region } from '../src/sim/animal-nav.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
const park=createSim({scenario:{...SANDBOX,setup:undefined},zooName:'Wetlands',allResearch:true,freeBuild:true,size:[56,56]});
function trialFor(species:SpeciesId){
 const p:Enclosure={...newEnclosure(park,species),width:15,depth:13,hills:false,foliage:0,rocks:0};
 const w=p.width,h=p.depth,tiles=new Uint8Array(w*h);
 for(let i=0;i<tiles.length;i++) {
   const x=i%w,y=Math.floor(i/w),id=y>=7 && x>=8?(x===8?'fresh_ford':x===9?'fresh':'fresh_pool'):
   y>=5&&y<7&&x>=6&&x<10?'wind_sand':
   y>=8&&x>=3&&x<6?'wallow':y>=5&&y<8&&x<6?'pasture':
   (y===3&&x>=2&&x<=11||x===11&&y>=3&&y<=6)?'game_trail':'lawn';
   tiles[i]=TERRAIN_IDS.indexOf(id)+1;
 }
 p.paint={w,h,tiles};
 const z=tryExhibit(park,habitatPrint(park,p)!.print);
 if(typeof z==='string')throw Error(z);
 return z
}

test('painted destinations influence the real habitat test and invitations without touching the park',()=>{
  const saved=saveSim(park);
  for(const [species,key,target] of [
    ['tiger','ford','fresh_ford'],['flamingo','dip','fresh_ford'],['capybara','dip','fresh_pool'],
    ['hippo','wallow','wallow'],['white_rhino','wallow','wallow'],['elephant','wallow','wallow'],
    ['zebra','graze','pasture'],['zebra','dust','wind_sand'],['elephant','dust','wind_sand'],
  ] as const){
    const trial=trialFor(species),s=trial.sim,a=s.state.animals[0],w=s.state.world;
    const cmd={type:'animalActivity',id:a.id,key} as const,before=saveSim(s);
    assert.ok(trial.activities(a.id).some(p=>p.key===key),species);
    const check=s.preview(cmd);
    assert.ok(check.ok,species+' '+check.reason);
    assert.equal(saveSim(s),before);
    assert.equal(trial.perform(a.id,key),'');
    const spot=tileAt(s,a.tx,a.ty);
    assert.equal(TERRAIN_IDS[w.terrain[spot]],target);
    const expected=key==='graze'?'eat':key==='wallow'||key==='dust'?'roll':'swim';
    let met=false;
    for(let i=0;i<360;i++){
      trial.step();
      if(a.act===expected&&tileAt(s,a.x,a.y)===spot&&(expected!=='swim'||!a.plan)) {
        assert.ok(habitWord(s,a));
        met=true;break;
      }
    }
    assert.ok(met,species+' '+key);
  }
  assert.equal(saveSim(park),saved);
});

test('a walking tiger takes both legs of a bent trail and continues identically across a save',()=>{
  const trial=trialFor('tiger'),s=trial.sim,a=s.state.animals[0];
  const tiles=region(s,a.exhibit)!.sites.trails;
  assert.equal(tiles.length,13,'no auto furnishings or rocks over the route');
  assert.ok(s.apply({type:'animalActivity',id:a.id,key:'trail'}).ok);
  const seen=new Set<number>();
  let replay:typeof s|undefined;
  for(let i=0;i<390&&a.plan==='trail';i++){
    trial.step();
    const t=tileAt(s,a.x,a.y);
    if(tiles.includes(t))seen.add(t);
    if(replay){
      replay.state.tick++;moveAnimals(replay);
      const b=replay.d.byId.animal(a.id)!;
      assert.deepEqual([a.x,a.y,a.plan,a.trail],[b.x,b.y,b.plan,b.trail]);
    } else if(seen.size===3)replay=loadSim(saveSim(s));
  }
  assert.ok(replay);
  assert.equal(seen.size,tiles.length);
  assert.ok(!a.trail);
});

test('terrain changes ease of travel, while a mud bath bends the forelegs before the hindlegs',()=>{
  const trial=trialFor('elephant'), s=trial.sim, a=s.state.animals[0],w=s.state.world;
  const body=bodyFor(s,a),at=()=>terrainPace(w,a,body,1,0);
  a.x=12.5;a.y=12.5;
  w.heights.fill(1);
  w.terrain.fill(TERRAIN_IDS.indexOf('lawn'));
  assert.equal(at(),1);
  for(let t=0;t<w.heights.length;t++) if(t%(w.w+1)>12)w.heights[t]=2;
  const uphill=at();
  assert.ok(uphill<.86&&terrainPace(w,a,body,-1,0)>uphill);
  w.heights.fill(1);
  w.terrain.fill(TERRAIN_IDS.indexOf('game_trail'));
  assert.ok(at()>1);
  w.terrain.fill(TERRAIN_IDS.indexOf('wallow'));
  assert.ok(at()<.85);
  const start=wallowAt(WALLOW_TICKS-11);
  assert.ok(start.front>start.back && start.lean===0);
  assert.ok(wallowAt(45).lean>.5);
  assert.equal(wallowAt(0).back,0);
});

test('herd mates leave one another space on the sand and abandon a bath when the patch is repainted',()=>{
  const trial=trialFor('zebra'),s=trial.sim,[a,b]=s.state.animals;
  assert.equal(trial.perform(a.id,'dust'),'');
  assert.equal(trial.perform(b.id,'dust'),'');
  assert.ok(Math.hypot(a.tx-b.tx,a.ty-b.ty)>1);
  for(let i=0;i<220&&a.act!=='roll';i++)trial.step();
  assert.equal(a.act,'roll');
  const reloaded=loadSim(saveSim(s)),z=reloaded.d.byId.animal(a.id)!;
  assert.equal(z.plan,'dust');
  assert.equal(z.actUntil,a.actUntil);
  const tiles=region(reloaded,z.exhibit)!.sites.dust;
  const result=reloaded.apply({type:'terrain',tiles:[...tiles],terrain:'lawn'});
  assert.ok(result.ok,result.reason);
  reloaded.state.tick++;moveAnimals(reloaded);
  assert.notEqual(z.plan,'dust');
  assert.notEqual(z.act,'roll');
});
