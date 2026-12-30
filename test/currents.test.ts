import assert from 'node:assert/strict';
import test from 'node:test';
import { swimAt, throughCurrent, type Current } from '../src/core/currents.ts';
import { TANK_DEPTH, type Building, type SpeciesId } from '../src/core/types.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { region, tileAt } from '../src/sim/animal-nav.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { inviteCurrent, swimLine, swimPoint } from '../src/sim/currents.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import * as THREE from 'three';
import { Currents } from '../src/render/view-currents.ts';
import { land } from './core-util.ts';
import { build, field, herd, must, yard } from './fixture-people.ts';

function lagoon(id:SpeciesId='manta_ray',feature:Current='plankton_spring',variation=0){
  const park=field({freeBuild:true});
  const p={...newEnclosure(park,id),toys:[feature],variation};
  const trial=tryExhibit(park,habitatPrint(park,p)!.print);
  if(typeof trial==='string')throw Error(trial);
  const s=trial.sim,[a,other]=s.state.animals;
  const site=s.state.buildings.find(b=>b.def===feature)!;
  const invite={type:'invite',id:a.id,building:site.id} as const;
  return {s,a,other,site,trial,invite};
}

test('a spring holds one turn, previews the actual swim and remembers the preferred direction',()=>{
  const {s,a,other,site,invite}=lagoon();
  const first=site.rot,rot=first===2?0:2;
  const change={type:'turnCurrent',building:site.id,rot} as const;
  must(s,change);
  assert.equal(site.rot,rot);
  assert.ok(s.undo().ok);
  assert.equal(site.rot,first);
  assert.ok(s.redo().ok);
  assert.equal(site.rot,rot);
  const before=saveSim(s);
  const line=swimLine(s,a,site)!;
  assert.ok(line);
  assert.equal(s.preview(invite).ok,true);
  assert.ok(!s.preview({...invite,building:-1}).ok);
  assert.equal(before,saveSim(s));
  must(s,invite);
  assert.deepEqual(line.run,a.current);
  assert.equal(line.z,a.tz);
  assert.ok(!s.apply({...change,rot:first}).ok);
  assert.ok(!s.apply({...invite,id:other.id}).ok);
  const copy=loadSim(saveSim(s));
  assert.equal(copy.d.byId.building(site.id)!.rot,rot);
  assert.deepEqual(copy.d.byId.animal(a.id)!.current,a.current);
});

test('a full feeding pass lives in the tank, moves continuously and resumes at the same depth after loading',()=>{
  const examples=[
    ['manta_ray','plankton_spring','loop'],['whale_shark','plankton_spring','filter'],
    ['humpback','plankton_spring','filter'],['pajama_cardinal','plankton_spring','skim'],
    ['firefish','plankton_spring','skim'],['banggai_cardinal','plankton_spring','skim'],
    ['dugong','kelp_thicket','weave'],['dugong','bubble_rock','rise'],['dugong','current_jet','rise'],
  ] as const;
  for(const [id,feature,method] of examples)for(const variation of [0,6,19]){
    const {s,a,site,trial}=lagoon(id,feature,variation);
    assert.equal(trial.perform(a.id,feature),'',id);
    const run=a.current!;
    assert.equal(run.method,method);
    for(let t=0;t<810&&a.act!=='enrich';t++)trial.step();
    assert.equal(a.act,'enrich',id);
    const z=a.tz;
    let copy:typeof s|undefined;
    let angle=0,bite=0,rise=0;
    for(let k=0;k<run.ticks;k++){
      if(k===Math.floor(run.ticks*.44))copy=loadSim(saveSim(s));
      const u=k/run.ticks,p=swimPoint(site.x+.5,site.y+.5,run,u);
      const pose=swimAt(a,s.state.tick)!;
      assert.equal(pose.feed,throughCurrent(run,1-(a.actUntil-s.state.tick)/run.ticks).feed);
      assert.ok(Math.hypot(a.x-p.x,a.y-p.y,a.z-z-p.rise)<(k?.001:.049));
      assert.ok(a.z>.2&&a.z<TANK_DEPTH-.12);
      assert.equal(s.d.exhibitAt[tileAt(s,a.x,a.y)],a.exhibit);
      angle=Math.max(angle,pose.pitch);bite=Math.max(bite,pose.feed);rise=Math.max(rise,a.z-z);
      trial.step();
      assert.ok(Math.hypot(a.x-a.px,a.y-a.py,a.z-a.pz)<.129);
      if(copy){
        copy.state.tick++;moveAnimals(copy);
        const b=copy.d.byId.animal(a.id)!;
        assert.deepEqual([b.x,b.y,b.z,b.heading,b.act,b.current],[a.x,a.y,a.z,a.heading,a.act,a.current]);
      }
    }
    if(feature==='plankton_spring')assert.ok(bite>.93);
    if(method==='loop')assert.ok(angle>6.28&&rise>.85);
    if(method==='rise')assert.ok(rise>.54);
    assert.equal(a.plan,'swim');
    assert.equal(a.current,undefined);
  }
});

test('removing a thicket or closing a spring ends a pass, including in a loaded tank',()=>{
  for(const feature of ['kelp_thicket','bubble_rock'] as const){
    const {s,a,site,trial,invite}=lagoon('dugong',feature);
    must(s,invite);
    for(let t=0;t<620&&a.act!=='enrich';t++)trial.step();
    assert.equal(a.act,'enrich');
    if(feature==='kelp_thicket')must(s,{type:'removeBuilding',id:site.id});
    else site.open=false;
    const copy=loadSim(saveSim(s));
    copy.state.tick++;moveAnimals(copy);
    const b=copy.d.byId.animal(a.id)!;
    assert.equal(b.current,undefined);
    assert.notEqual(b.plan,'current');
    assert.equal(copy.preview(invite).ok,false);
  }
});

test('a hungry firefish can reach food across a jet while a neighbour swims to its start',()=>{
  const s=field(),e=yard(s,8,8,14,10,'tank_glass');
  const [fish]=herd(s,'firefish',18.5,12.5,1),[rider]=herd(s,'banggai_cardinal',10.5,15.5,1);
  const jet=build(s,'current_jet',16,13);
  e.foodAt=12*s.state.world.w+14;e.food=8;
  const invite=inviteCurrent(s,rider,region(s,e.id)!,'current_jet',jet.id);
  assert.ok(invite);
  invite();
  fish.composure=rider.composure=95;fish.energy=rider.energy=96;rider.hunger=95;
  fish.actUntil=0;fish.hunger=26;fish.heading=Math.PI;
  for(let t=0;t<100&&fish.hunger<60;t++){
    s.state.tick++;moveAnimals(s);
    assert.equal(s.d.exhibitAt[tileAt(s,fish.x,fish.y)],e.id);
  }
  assert.equal(fish.hunger,76);
  assert.equal(e.food,7);
  assert.equal(rider.plan,'current');
});

test('starving whales reach food beside a spring between a neighbour\u2019s feeding passes',()=>{
  // From a played park: a humpback lined up at its spring, fed, swam
  // back and lined up again. The whales bound for the meal beside that
  // lane gave way through the whole round and went hungry next to food.
  const s=field(),e=yard(s,7,7,16,15,'tank_glass');
  const [feeder]=herd(s,'humpback',12.5,15.12,1);
  const hungry=[herd(s,'humpback',11.5,15.6,1)[0],herd(s,'blue_whale',10.8,14,1)[0]];
  const spring=build(s,'plankton_spring',12,17);
  e.foodAt=14*s.state.world.w+14;e.food=8;
  feeder.heading=Math.PI/2;
  const invite=inviteCurrent(s,feeder,region(s,e.id)!,'plankton_spring',spring.id);
  assert.ok(invite);
  invite();
  assert.equal(feeder.current!.method,'filter');
  feeder.composure=95;feeder.energy=96;
  for(const a of hungry){a.composure=95;a.energy=96;a.actUntil=0;a.hunger=40;a.heading=Math.PI/2;}
  const ate=hungry.map(()=>-1);
  let passes=0;
  for(let t=0;t<600;t++){
    const was=feeder.act;
    s.state.tick++;moveAnimals(s);
    feeder.hunger=95;
    if(feeder.act==='enrich'&&was!=='enrich')passes++;
    hungry.forEach((a,i)=>{if(ate[i]<0&&a.act==='eat')ate[i]=t;});
    for(const a of [feeder,...hungry])assert.equal(s.d.exhibitAt[tileAt(s,a.x,a.y)],e.id);
  }
  for(const t of ate)assert.ok(t>=0&&t<300,'ate after '+ate.join(' and ')+' ticks');
  assert.ok(passes>0,'the feeder still had its turn');
});

test('a whale shark can turn back to food before a manta starts its loop',()=>{
  const s=field(),e=yard(s,8,8,20,12,'tank_glass');
  const [shark]=herd(s,'whale_shark',13.9,14.3,1),[ray]=herd(s,'manta_ray',21.8,11,1);
  const spring=build(s,'plankton_spring',14,16);
  e.foodAt=13*s.state.world.w+17;e.food=8;
  const invite=inviteCurrent(s,ray,region(s,e.id)!,'plankton_spring',spring.id);
  assert.ok(invite);
  invite();
  shark.composure=ray.composure=95;shark.energy=ray.energy=96;ray.hunger=95;
  shark.actUntil=0;shark.hunger=23;shark.heading=-2.5;
  for(let t=0;t<100&&shark.hunger<60;t++){
    s.state.tick++;moveAnimals(s);
    assert.equal(s.d.exhibitAt[tileAt(s,shark.x,shark.y)],e.id);
  }
  assert.equal(shark.hunger,73);
  assert.equal(e.food,7);
  assert.equal(ray.plan,'current');
  assert.equal(ray.act,'swim');
});

test('large neighbours yield across the width and depth of an occupied line',()=>{
  for(const id of ['humpback','manta_ray','leedsichthys','blue_whale','whale_shark'] as const){
    for(const v of [0,3,10,19,26]){
      const {trial,a,s,other,invite}=lagoon(id,'plankton_spring',v);
      must(s,invite);
      const left=bodyFor(s,a),right=bodyFor(s,other);
      let ticks=0;
      for(let i=0;i<662&&a.current;i++){
        trial.step();
        if(a.act!=='enrich')continue;
        ticks++;
        // Sample both animals from their shoulders to the base of
        // their tails. Crossing overhead is safe if depths differ.
        for(const x of [-.47,-.17,.17,.47,.68])for(const y of [-.47,-.17,.17,.47,.68]){
          const dx=a.x+Math.cos(a.heading)*left.fore*x-other.x-Math.cos(other.heading)*right.fore*y;
          const dy=a.y+Math.sin(a.heading)*left.fore*x-other.y-Math.sin(other.heading)*right.fore*y;
          assert.ok(Math.hypot(dx,dy,a.z-other.z)>.9*(left.half+right.half),id+' '+v+' tick '+i);
        }
      }
      assert.ok(ticks>=120,id);
    }
  }
});

test('a bloom has a place for every fleck in the frames before the first tick',()=>{
  const scene=new THREE.Scene(),bloom=new Currents(scene),s=land();
  const at={id:3,def:'plankton_spring',x:9,y:9,rot:0,open:true,condition:100} as Building;
  for(const tick of [-1,-.4,0,.6]){
    bloom.flush(s.state.world,[at],tick,160,null);
    const points=scene.children[0] as THREE.Points,p=points.geometry.getAttribute('position');
    assert.ok(points.geometry.drawRange.count>30);
    for(let i=0;i<points.geometry.drawRange.count;i++)assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)),`${tick} ${i}`);
  }
});
