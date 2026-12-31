import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { AnimalRenderer } from '../src/render/animals.ts';
import { waterSamples } from '../src/audio/water.ts';
import { build, field, herd, pave, yard } from './fixture-people.ts';
import { ISLAND_ANIMALS, ISLAND_TREES, ISLAND_BEDS, ISLAND_CORALS, ISLAND_LAND, ISLAND_SEA, OCEAN_WHALES, WILD_HUNTERS } from '../src/content/ids.ts';
import { SPECIES } from '../src/content/species.ts';
import { naturePlan, planRegion, plansForRegion } from '../src/sim/nature-plans.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { groupSize } from '../src/sim/adoption.ts';
import { HUNTERS, WHALES, FIELD_ACTIONS } from '../src/core/wildlife.ts';
import { watchPosition, WATCH_RAILS } from '../src/core/watch.ts';
import { GLIDER_RAILS, seatFamily } from '../src/core/gliders.ts';
import { watchViews, watchVisit } from '../src/sim/watch.ts';
import { familyAt } from '../src/sim/exposure.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { buildingModel } from '../src/render/models.ts';
import { SEATS } from '../src/render/models-seats.ts';
import { GARDENS } from '../src/ui/planting.ts';
import { openStore } from '../src/saves.ts';
import { TANK_LIGHTS } from '../src/core/tank-light.ts';
import { exhibitScene, soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { cameraRoutes, SHOWCASE } from '../src/ui/camera-routes.ts';
import { connected } from '../src/sim/paths.ts';
import { editOpening } from '../src/sim/opening.ts';
import { birdStatus } from '../src/sim/aviary.ts';
import { islandPark, whalePark } from '../src/ui/parks.ts';
import { tourChallenge } from '../src/sim/tour-challenge.ts';
import { goalProgress } from '../src/sim/goals.ts';
import { TANK_DEPTH, TICKS_PER_MONTH } from '../src/core/types.ts';
import { momentOf, observed } from '../src/core/field-moments.ts';
import { FieldStars } from '../src/ui/field-stars.ts';
import { breachPose, breachWake } from '../src/core/breach.ts';

test('island plans can be shared, trialled and occupied by their intended family',()=>{
  const s=field();
  for(const id of ISLAND_ANIMALS){
    const region=planRegion(id);
    assert.ok(region&&plansForRegion(region).includes(id),id);
    const p=naturePlan(s,id),out=habitatPrint(s,p);
    assert.ok(out&&out.area>=out.need,id);
    const print=readPrintCode(printCode(out.print));
    if(typeof print==='string')assert.fail(print);
    const trial=tryExhibit(s,print);
    if(typeof trial==='string')assert.fail(trial);
    const animals=trial.sim.state.animals,first=animals[0];
    assert.equal(animals.length,groupSize(p.groups![id]!));
    assert.ok(animals.every(a=>a.species===id&&a.suitability>=98),id);
    const move=FIELD_ACTIONS[id]?'observe':id==='mako'||id==='right_whale'||id==='gray_whale'||id==='pilot_whale'?'breach':
      id==='spiny_lobster'?'walkBed':id==='bowmouth'||id==='cowfish'||id==='porcupinefish'?'forage':undefined;
    if(move){
      assert.ok(trial.activities(first.id).some(a=>a.key===move),id);
      assert.equal(trial.perform(first.id,move),'',id);
    }
    if(SPECIES[id].water==='aquatic'){
      assert.ok(print.stands.some(b=>b.def==='filtration_plant'));
      assert.ok(p.tankLight);
      assert.equal(trial.sim.state.exhibits[0].tankLight,p.tankLight);
    }
  }
  assert.equal(s.state.animals.length,0);
});

test('all new planting is available from a mix and watch lists cover every featured species',()=>{
  for(const id of [...ISLAND_TREES,...ISLAND_BEDS,...ISLAND_CORALS])assert.ok(GARDENS.some(m=>m.ids.includes(id)),id);
  for(const id of OCEAN_WHALES)assert.ok(WHALES.has(id));
  for(const id of WILD_HUNTERS)assert.ok(HUNTERS.has(id));
  assert.ok(!WHALES.has('whale_shark'));
  assert.ok(WHALES.has('livyatan')&&WHALES.has('basilosaurus'));
  for(const id of ['alligator','black_panther','sand_tiger','megalodon','tyrannosaurus','kodkod','darwins_fox'] as const)assert.ok(HUNTERS.has(id),id);
  assert.ok(!HUNTERS.has('huemul'));
  assert.ok(buildingModel('manta_gliders').spin);
  assert.equal(SEATS.manta_gliders?.length,12);
});

test('observations require the right species in front of the rail and respect closures on all four bearings',()=>{
  for(const rot of [0,1,2,3] as const){
    const s=field(),b=build(s,'predator_hide',25,25,rot);
    const [x,y,w,h]=[[24,18,6,7],[27,24,7,6],[24,27,6,7],[18,24,7,6]][rot];
    const e=yard(s,x,y,w,h,'glass_wall','jungle');
    const mid=watchPosition(b,1);
    herd(s,'quokka',mid.x+1.45*mid.dx,mid.y+1.45*mid.dy,1);
    assert.equal(watchViews(s,b).length,0);
    const [a]=herd(s,'sumatran_tiger',mid.x+2.5*mid.dx,mid.y+2.5*mid.dy,1);
    const site={x:b.x,y:b.y,def:b.def,rot};
    assert.deepEqual(watchViews(s,b).map(o=>o.id),[a.id]);
    assert.deepEqual(watchViews(s,site).map(o=>o.id),[a.id]);
    const back={...site,rot:([2,3,0,1] as const)[rot]};
    assert.equal(watchViews(s,back).length,0);
    assert.equal(b.watch,undefined);
    assert.equal(s.state.counters.predatorSightings,undefined);
    e.viewPlan={pace:'pause'};
    assert.equal(watchViews(s,b).length,0);
    assert.equal(watchViews(s,site).length,0);
  }
});

test('the reeds at every hide rail shield the animal from the crowd without blocking the view',()=>{
  for(const rot of [0,1,2,3] as const){
    const s=field(),hide=build(s,'predator_hide',25,25,rot);
    const [x,y,w,h]=[[24,18,6,7],[27,24,7,6],[24,27,6,7],[18,24,7,6]][rot];
    yard(s,x,y,w,h,'glass_wall','jungle');
    const mid=watchPosition(hide,1);
    const [a]=herd(s,'sumatran_tiger',mid.x+1.5*mid.dx,mid.y+1.5*mid.dy,1);
    const pressure=()=>WATCH_RAILS.map((_,i)=>familyAt(s,watchPosition(hide,i),a.x,a.y,SPECIES[a.species].flight));
    const sheltered=pressure();
    assert.deepEqual(watchViews(s,hide).map(o=>o.id),[a.id]);
    assert.ok(s.apply({type:'setOpen',building:hide.id,open:false}).ok);
    const openAir=pressure();
    for(let i=0;i<openAir.length;i++){
      assert.ok(openAir[i]>0);
      assert.ok(sheltered[i]<openAir[i]*.25,'rail '+i+' at rotation '+rot);
    }
    assert.ok(s.apply({type:'setOpen',building:hide.id,open:true}).ok);
    assert.deepEqual(pressure(),sheltered);
  }
});

test('whale watchers get one real sighting per service, with the record preserved on reload',()=>{
  const s=field({seed:3224}),z=s.state;
  pave(s,27,45,3,9);
  yard(s,18,32,20,11,'tank_glass','sand');
  const b=build(s,'whale_watch',26,43);
  const [a]=herd(s,'gray_whale',27.5,40.5,1);
  const g=spawnGroup(s)!;
  assert.ok(g?.visit);
  const v=g.visit;
  v.slot=1;v.seen=[];v.looked=-100;
  const {x,y}=watchPosition(b,v.slot);
  g.x=x;g.y=y;g.state='use';g.learning=0;
  g.goal={type:'building',id:b.id,tile:27+45*z.world.w};
  a.act='play';
  assert.equal(WATCH_RAILS.length,3);
  assert.equal(watchViews(s,b)[0]?.id,a.id);
  b.open=false;
  watchVisit(s,b,g,v);
  assert.ok(!g.seen.includes(a.species));
  b.open=true;
  watchVisit(s,b,g,v);
  assert.deepEqual(v.seen,['gray_whale']);
  assert.ok(g.seen.includes(a.species));
  assert.equal(g.learning,16);
  assert.equal(b.watch?.visitors,g.members.length*v.parties);
  v.looked=-100;watchVisit(s,b,g,v);
  assert.equal(g.learning,16);
  const saved=loadSim(saveSim(s));
  assert.deepEqual(saved.d.byId.building(b.id)?.watch,b.watch);
  assert.equal(saved.state.counters.whaleSightings,b.watch?.visitors);
  assert.equal(saved.state.counters.predatorSightings,undefined);
  assert.equal(z.animals.length,1);
});

test('a group sharing one paid telescope records one sighting per party after saving mid-visit',()=>{
  const s=field({seed:3224}),z=s.state;
  pave(s,27,45,3,9);
  yard(s,18,32,20,11,'tank_glass','sand');
  const b=build(s,'whale_watch',26,43);
  herd(s,'gray_whale',27.5,40.5,1);
  const g=spawnGroup(s)!,v=g.visit!;
  g.members=[{kind:'adult',look:1},{kind:'adult',look:2},{kind:'child',look:3}];
  v.parties=2;
  g.state='walk';g.path=[];
  g.money=b.price;
  g.x=27.5;g.y=45.5;
  v.at=27+45*z.world.w;v.sx=-1;
  g.goal={type:'building',id:b.id,tile:v.at};
  s.step();
  assert.equal(g.state,'use');
  assert.equal(b.used,v.parties);
  assert.equal(b.watch,undefined);
  const resumed=loadSim(saveSim(s));
  const deck=resumed.d.byId.building(b.id)!;
  for(let i=0;i<75&&!deck.watch;i++)resumed.step();
  assert.equal(deck.used,v.parties);
  assert.equal(deck.watch?.species,'gray_whale');
  assert.equal(deck.watch.visitors,deck.used);
  assert.equal(resumed.state.counters.whaleSightings,v.parties);
});

test('companions can watch their family from four platforms clear of the rotating wing tips',()=>{
  const places=new Set<number>();
  for(let slot=0;slot<4;slot++){
    const family=seatFamily(5,slot,[slot*2],[3],1);
    assert.equal(family[3],slot*2);
    for(const id of family)if(id<0){
      const marker=GLIDER_RAILS[-1-id];
      assert.ok(!marker.sit);
      assert.ok(Math.hypot(marker.x,marker.z)>2.15);
      assert.ok(Math.max(Math.abs(marker.x),Math.abs(marker.z))<1.9);
      places.add(id);
    }
  }
  assert.equal(places.size,16);
});

test('manta gliders board twelve people, hold the queue and keep every seat after a reload',()=>{
  const s=field({seed:913}),z=s.state;
  pave(s,26,45,4,9);
  const b=build(s,'manta_gliders',26,41);
  b.price=0;
  for(let i=0;i<4;i++){
    const g=spawnGroup(s)!,v=g.visit!;
    g.members=Array.from({length:5},(_,look)=>({kind:'adult' as const,look}));
    g.state='walk';g.path=[];
    g.x=27.5;g.y=45.5;
    v.parties=1;v.at=27+45*z.world.w;v.sx=-1;
    g.goal={type:'building',id:b.id,tile:v.at};
  }
  s.step();
  assert.equal(b.used,12);
  assert.equal(z.counters.gliderRides,12);
  const arrivals=z.guests.slice(0,4);
  const assignment=arrivals.map(g=>g.visit!.gliders);
  assert.equal(assignment.filter(Boolean).length,3);
  assert.ok(arrivals[3].visit!.line);
  const places=assignment.flatMap(a=>a??[]);
  assert.equal(places.length,15);
  assert.equal(new Set(places).size,15);
  assert.deepEqual(places.filter(i=>i>=0).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i));
  const saved=loadSim(saveSim(s));
  assert.deepEqual(saved.state.guests.slice(0,4).map(g=>g.visit!.gliders),assignment);
  const waiting=saved.state.guests[3];
  for(let i=0;i<110&&waiting.visit!.line;i++)saved.step();
  assert.ok(waiting.visit!.gliders?.some(i=>i>=0));
  const riding=saved.state.guests.flatMap(g=>g.visit?.gliders?.filter(i=>i>=0)??[]);
  assert.equal(riding.length,new Set(riding).size);
  assert.ok(riding.length<=12);
});

test('aquarium lighting survives copying, sharing, rotating and reopening without changing the water',()=>{
  const zoo=field();
  const room=yard(zoo,10,15,11,9,'tank_glass','sand');
  const land=yard(zoo,30,11,8,8,'glass_wall','jungle');
  const apply=(exhibit:number,light:typeof TANK_LIGHTS[number]|null)=>zoo.apply({type:'tankLight',exhibit,light});
  assert.ok(!apply(land.id,'mangrove').ok);
  const initial=[room.salinity,room.waterQuality];
  for(const key of TANK_LIGHTS){
    assert.ok(apply(room.id,key).ok);
    assert.deepEqual([room.salinity,room.waterQuality],initial);
    const copy=exhibitScene(zoo,room);
    if(typeof copy==='string')assert.fail(copy);
    const print=readPrintCode(printCode(turnPrint(copy.print,3,true)));
    if(typeof print==='string')assert.fail(print);
    assert.equal(print.rooms[0].tankLight,key);
    const invalid=structuredClone(print);
    delete invalid.rooms[0].salinity;
    assert.ok(!soundPrint(invalid));
    assert.equal(loadSim(saveSim(zoo)).d.byId.exhibit(room.id)?.tankLight,key);
  }
  assert.ok(apply(room.id,null).ok);
  assert.equal(loadSim(saveSim(zoo)).d.byId.exhibit(room.id)?.tankLight,undefined);
  assert.ok(zoo.undo().ok);
  assert.equal(zoo.d.byId.exhibit(room.id)?.tankLight,TANK_LIGHTS.at(-1));
  assert.ok(zoo.redo().ok);
  assert.equal(zoo.d.byId.exhibit(room.id)?.tankLight,undefined);
});

test('both tours retain their trails, lighting, guest facilities and routes back to the front gate',async()=>{
  for(const park of [whalePark,islandPark]){
    const s=loadSim(await openStore().unpack(park.code)),z=s.state;
    const expected=park===whalePark?[...OCEAN_WHALES,...WILD_HUNTERS]:[...ISLAND_LAND,...ISLAND_SEA];
    const replay=editOpening(s);
    assert.deepEqual(replay.state.exhibits.map(e=>e.tankLight),z.exhibits.map(e=>e.tankLight));
    assert.ok(z.exhibits.every(e=>e.tank===!!e.tankLight));
    assert.equal(z.trails?.length,3);
    assert.ok(z.world.path.every((p,i)=>!p||connected(s,i)));
    const current=z.animals[0],routes=cameraRoutes(s,current);
    const featured=routes.get(SHOWCASE)!;
    assert.deepEqual(new Set(featured.map(a=>a.species)),new Set(expected));
    assert.equal(featured.length,expected.length);
    for(const id of ['coconut_cafe','manta_gliders'])assert.ok(z.buildings.some(b=>b.def===id&&b.open));
    if(park===whalePark){
      const whales=routes.get('Whales')!;
      assert.equal(whales.length,4);
      assert.ok(WILD_HUNTERS.every(id=>routes.get('Predators')?.some(a=>a.species===id)));
      assert.equal(z.exhibits.filter(e=>e.gallery).length,2);
      const watches=z.buildings.filter(b=>b.def==='predator_hide'||b.def==='whale_watch');
      assert.equal(watches.length,4);
      for(const b of watches)assert.ok(watchViews(s,b).length,b.def+' '+b.x+','+b.y);
      const calf=z.animals.find(a=>a.species===current.species&&a!==current)!;
      assert.ok(cameraRoutes(s,calf).get('Whales')!.includes(calf));
      current.escaped=true;
      const stops=cameraRoutes(s,current).get('Whales')!;
      assert.ok(stops.includes(calf)&&!stops.includes(current));
    }else{
      assert.equal(z.exhibits.filter(e=>e.gallery).length,3);
      const walks=z.exhibits.filter(e=>e.aviary);
      assert.equal(walks.length,2);
      for(const e of walks)assert.equal(birdStatus(s,e),'');
      assert.equal(routes.get('Emerald Isles')?.length,12);
      assert.ok(!routes.has('Whales'));
    }
  }
});

test('Coast Patrol and Quokka Quest can be won after reloading, without changing either free visit',async()=>{
  const store=openStore();
  for(const park of [whalePark,islandPark]){
    assert.ok(park.challenge);
    let s=loadSim(await store.unpack(await tourChallenge(park.code,park.challenge)));
    assert.ok(s.state.freeBuild&&!s.state.sandbox&&s.state.design?.staged);
    if(park===whalePark){
      assert.ok(s.apply({type:'growth',target:650}).ok);
    }else{
      const {x,y}=s.state.animals.find(a=>a.species==='quokka')!;
      assert.ok(s.apply({type:'buyAnimal',species:'quokka',sex:'f',group:true,x,y}).ok);
    }
    for(let i=1;i<=TICKS_PER_MONTH*7&&s.state.outcome==='playing';i++){
      s.step();
      if(i===3*TICKS_PER_MONTH){
        const saved=loadSim(saveSim(s));
        assert.deepEqual(saved.state.counters,s.state.counters);
        assert.deepEqual(saved.state.goalsDone,s.state.goalsDone);
        s=saved;
      }
    }
    const z=s.state;
    assert.equal(z.outcome,'won',park.name);
    assert.ok(s.scenario.goals.every(g=>goalProgress(s,g).done));
    assert.equal(z.counters.deaths,0);
    assert.equal(z.counters.escapes,0);
    assert.ok(z.buildings.some(b=>b.def==='coconut_cafe'&&b.used>0));
    assert.equal(z.buildings.find(b=>b.def==='manta_gliders')!.used,z.counters.gliderRides);
    if(park===whalePark){
      for(const [id,key] of [['whale_watch','whaleSightings'],['predator_hide','predatorSightings']] as const){
        const venues=z.buildings.filter(b=>b.def===id);
        assert.ok(venues.every(b=>(b.watch?.visitors??0)<=b.used));
        const count=venues.reduce((n,b)=>n+(b.watch?.visitors??0),0);
        assert.equal(z.counters[key],count);
        assert.ok(count>0);
      }
    }
    const replay=editOpening(s);
    assert.equal(replay.state.counters.gliderRides,undefined);
    assert.equal(replay.state.counters.whaleSightings,undefined);
    assert.equal(replay.state.counters.predatorSightings,undefined);
    const tour=loadSim(await store.unpack(park.code));
    assert.ok(tour.state.sandbox&&!tour.scenario.goals.length);
  }
});

test('a whale rises head first, clears the water and rolls into a continuous, replayable landing',async()=>{
  const start=loadSim(await openStore().unpack(whalePark.code));
  const a=start.state.animals.find(a=>a.species==='right_whale')!;
  assert.ok(start.apply({type:'animalActivity',id:a.id,key:'breach'}).ok);
  let best=0,entered=false;
  for(let i=1;i<=52;i++){
    start.step();
    assert.equal(start.d.exhibitAt[Math.floor(a.x)+Math.floor(a.y)*start.state.world.w],a.exhibit);
    assert.ok(Math.abs(a.pz-a.z)<.241,'vertical speed on tick '+i);
    const over=a.z-TANK_DEPTH,pose=breachPose(a,i,over),wave=breachWake(a,i,over);
    if(i<30||i>=50)assert.equal(wave,undefined);
    if(over>0)entered=true;
    best=Math.max(best,over);
    if(i===32)assert.ok(pose&&pose.pitch>1&&Math.abs(pose.roll)<.1);
    if(i===38){
      assert.ok(pose&&pose.pitch>.45&&Math.abs(pose.roll)>.25);
      const restored=loadSim(saveSim(start)),other=restored.d.byId.animal(a.id)!;
      assert.deepEqual(breachPose(other,restored.state.tick,other.z-TANK_DEPTH),pose);
      assert.ok(wave&&wave.phase>.45&&wave.phase<.51&&wave.strength===1);
      assert.deepEqual(breachWake(other,restored.state.tick,other.z-TANK_DEPTH),wave);
      assert.equal(breachWake({...a,plan:'swim'},i,-.31),undefined);
      assert.equal(other.z,a.z);
    }
    if(i===44)assert.ok(pose&&Math.abs(pose.pitch)<.3&&Math.abs(pose.roll)>1);
    if(i===48)assert.ok(wave&&wave.phase>1&&wave.strength>0&&wave.strength<1);
    if(entered&&i>=50)assert.ok(over<0);
  }
  assert.ok(entered&&best>1);
});

test('the notebook can check every invitation without influencing an animal and lets a tiger finish roaring',async()=>{
  for(const park of [whalePark,islandPark]){
    const s=loadSim(await openStore().unpack(park.code));
    const stops=cameraRoutes(s,s.state.animals[0]).get(SHOWCASE)!;
    const before=saveSim(s);
    for(const a of stops){
      const cmd={type:'animalActivity',id:a.id,key:momentOf(a.species)![0]} as const;
      for(let n=0;n<3;n++)assert.ok(s.preview(cmd).ok,a.species);
    }
    assert.ok(saveSim(s)===before,'Opening Field notes should leave the park unchanged.');
    if(park===islandPark)continue;
    const tiger=stops.find(a=>a.species==='sumatran_tiger')!;
    const cue={type:'animalActivity',id:tiger.id,key:'observe'} as const;
    assert.ok(s.apply({...cue,key:'call'}).ok);
    assert.equal(tiger.act,'roar');
    const until=tiger.actUntil;
    const offered=s.preview(cue);
    assert.equal(offered.ok,false);
    assert.match(offered.reason!,/finish roaring/);
    assert.equal(s.apply(cue).reason,offered.reason);
    assert.equal(tiger.actUntil,until);
    // She may go directly to her lookout after calling. Check readiness
    // instead of interrupting the second activity when the call ends.
    while(s.state.tick<until+480&&!s.preview(cue).ok)s.step();
    assert.ok(s.state.tick>=until);
    const next=s.apply(cue);
    assert.ok(next.ok,next.reason);
    for(let t=0;t<10;t++)s.step();
    assert.ok(observed(tiger,s.state.tick));
  }
});

test('every island star can be earned by watching its live activity, and counts only once across parks',async()=>{
  let stored='["fake","unknown",22]';
  const shelf={getItem:()=>stored,setItem:(_key:string,value:string)=>{stored=value;}};
  const book=new FieldStars(shelf);
  assert.equal(book.count,0);
  for(const park of [whalePark,islandPark]){
    const s=loadSim(await openStore().unpack(park.code));
    const stops=cameraRoutes(s,s.state.animals[0]).get(SHOWCASE)!;
    for(const a of stops){
      const goal=momentOf(a.species)!;
      assert.ok(goal);
      const invite=s.apply({type:'animalActivity',id:a.id,key:goal[0]});
      assert.ok(invite.ok,a.species+' '+invite.reason);
      assert.ok(!observed(a,s.state.tick),'inviting alone is not a sighting');
    }
    for(let i=1;i<=480&&stops.some(a=>!book.has(a.species));i++){
      s.step();
      for(const a of stops){
        if(!observed(a,s.state.tick)||book.has(a.species))continue;
        assert.equal(book.watch({...a,escaped:true},s.state.tick),undefined);
        assert.equal(book.watch(a,s.state.tick),momentOf(a.species)![1]);
        assert.equal(book.watch(a,s.state.tick),undefined);
      }
    }
    assert.deepEqual(stops.filter(a=>!book.has(a.species)).map(a=>a.species),[]);
    const copy=new FieldStars(shelf);
    assert.ok(stops.every(a=>copy.has(a.species)));
  }
  assert.equal(book.count,ISLAND_ANIMALS.length);
  assert.deepEqual(new Set(JSON.parse(stored)),new Set(ISLAND_ANIMALS));
});

test('field notes stay usable when storage is unavailable or damaged',async()=>{
  const s=loadSim(await openStore().unpack(whalePark.code));
  const a=s.state.animals.find(x=>x.species==='sumatran_tiger')!;
  const book=new FieldStars({getItem:()=>'{',setItem(){throw new Error('private');}});
  assert.ok(s.apply({type:'animalActivity',id:a.id,key:'observe'}).ok);
  for(let i=0;i<17;i++)s.step();
  assert.equal(book.watch(a,s.state.tick),momentOf(a.species)?.[1]);
  assert.equal(book.count,1);
  assert.ok(book.has(a.species));
});

test('water sounds follow the visible spray exactly once, even when the player stops for a photo',()=>{
  const s=field(),r=new AnimalRenderer(new Scene());
  yard(s,8,12,22,14,'tank_glass','sand');
  const [a]=herd(s,'right_whale',18,18,1);
  a.act='play';a.plan='breach';a.actUntil=50;
  const events:string[]=[];
  r.onWater=(cue,x,up,z,length)=>{
    assert.ok([x,up,z,length].every(Number.isFinite)&&length>0);
    events.push(cue);
  };
  let t=0;
  const frame=()=>r.sync(s,1,t+=.05,.05);
  const move=(z:number)=>{
    a.pz=a.z;
    a.z=z;s.state.tick++;
    frame();frame();frame();
  };
  move(TANK_DEPTH-.52);
  move(TANK_DEPTH-.1);
  assert.deepEqual(events,['spout']);
  move(TANK_DEPTH+.26);
  move(TANK_DEPTH+.48);
  assert.deepEqual(events,['spout','launch']);
  move(TANK_DEPTH+.19);
  move(TANK_DEPTH-.05);
  move(TANK_DEPTH-.24);
  assert.deepEqual(events,['spout','launch','splash']);

  // Smooth playback samples the few centimeters on either side of the
  // surface several times. A single crossing still makes a single splash.
  for(const frames of [3,6,12,24]){
    events.length=0;
    for(const z of [-.42,-.21,-.06,.14,.32,.15,-.05,-.24]){
      a.pz=a.z;
      a.z=TANK_DEPTH+z;s.state.tick++;
      for(let n=1;n<=frames;n++)r.sync(s,n/frames,t+=.1/frames,.1/frames);
    }
    assert.deepEqual(events,['spout','launch','splash'],frames+' frames per tick');
  }
  r.dispose();
});

test('the water mixer has a distinct, bounded sample for each part of the breach',()=>{
  const sr=22050;
  const lengths=new Set<number>();
  for(const cue of ['spout','launch','splash'] as const){
    const d=waterSamples(cue,sr);
    assert.ok(d.length>sr*.4&&d.length<sr*1.5);
    assert.equal(Math.abs(d[0]),0);
    assert.equal(Math.abs(d[d.length-1]),0);
    assert.deepEqual(waterSamples(cue,sr),d);
    let sum=0,peak=0;
    for(const sample of d){sum+=sample*sample;peak=Math.max(peak,Math.abs(sample));}
    assert.ok(peak<.83&&peak>.1,cue+' peak '+peak);
    const rms=Math.sqrt(sum/d.length);
    assert.ok(rms>.015&&rms<.145,cue+' rms '+rms);
    lengths.add(d.length);
  }
  assert.equal(lengths.size,3);
});
