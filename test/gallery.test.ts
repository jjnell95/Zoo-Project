import test from 'node:test';
import assert from 'node:assert/strict';
import { TICKS_PER_MONTH, type Exhibit, type Sim } from '../src/core/types.ts';
import { tileEdges } from '../src/core/grid.ts';
import { galleryAt, galleryCost, galleryFits, galleryTiles } from '../src/core/gallery.ts';
import { canExtendGallery, doorways, galleryLines, makeRoom } from '../src/sim/gallery.ts';
import { routeThrough, tourPassage } from '../src/sim/gallery-tour.ts';
import { passageScene } from '../src/sim/gallery-model.ts';
import { exhibitScene } from '../src/sim/blueprint.ts';
import { printZoo } from '../src/sim/print-zoo.ts';
import { connected, pathDistance, route, stepOpen, viewSpots, walkable } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { spawnGroup, visitOf } from '../src/sim/guests.ts';
import { putDown } from '../src/sim/trespass.ts';
import { viewingReport } from '../src/sim/visiting.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { glassRoof } from '../src/sim/gallery-height.ts';
import { glassPassages } from '../src/render/view-gallery.ts';
import { takeArea, turnPrint, printCost } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { expandZoo } from '../src/sim/expand.ts';
import { makePlan } from '../src/sim/remix.ts';
import { build, field, pave, yard, must } from './fixture-people.ts';

function pair(open=false){
  const s=field(),w=s.state.world,t=(x:number,y:number)=>y*w.w+x;
  const a=yard(s,9,10,8,7,'tank_glass','sand'),b=yard(s,17,10,8,7,'tank_glass','sand');
  const row=(x:number,y=13)=>({from:t(x,y),to:t(x+7,y),style:'lagoon' as const});
  const tube=(e:Exhibit,x:number,y=13)=>({type:'gallery',exhibit:e.id,gallery:row(x,y)} as const);
  pave(s,8,13,1,36);pave(s,25,13,1,6);
  pave(s,9,48,20,1);pave(s,28,49,1,4);
  if(open){must(s,tube(a,9));must(s,tube(b,17));}
  return {s,w,t,a,b,row,tube,left:t(8,13),right:t(25,13)};
}
function reopen(s:Sim){return loadSim(saveSim(s));}

test('offer to continue only into a clear span that actually reaches this door',()=>{
  const {s,row}=pair();
  assert.ok(canExtendGallery(s,row(9),1));
  assert.ok(canExtendGallery(s,row(17),0));
  assert.ok(!canExtendGallery(s,row(9),0));
  assert.ok(!canExtendGallery(s,row(17),1));
  build(s,'amphora',21,13);
  assert.ok(!canExtendGallery(s,row(9),1));
  assert.ok(canExtendGallery(s,row(9,12),1));
});

test('two tanks can share an entrance without opening a side wall or using a tile of public paving',()=>{
  const {s,w,t,a,b,row,tube,left,right}=pair();
  assert.equal(connected(s,right),false);
  assert.equal(pathDistance(s,left,right),Infinity);
  assert.equal(galleryLines(s,a).length,15);
  must(s,tube(a,9));
  assert.equal(glassPassages(s).portals.size,1);
  assert.deepEqual(galleryLines(s,b)[0].gallery,row(17));
  must(s,tube(b,17));
  const model=glassPassages(s);
  assert.equal(model.bays.length,16);assert.equal(model.portals.size,3);
  assert.ok(!model.portals.has(a.gate)&&!model.portals.has(b.gate));
  assert.ok(connected(s,right));
  assert.equal(pathDistance(s,left,right),17);
  assert.deepEqual(route(s,right,left),Array.from({length:17},(_,i)=>right-1-i));
  assert.equal(w.path[left+1],0);
  for(let x=9;x<25;x++){
    assert.ok(walkable(s,t(x,13)));
    assert.ok(!stepOpen(s,t(x,13),t(x,14)));
    assert.ok(!stepOpen(s,t(x,13),t(x,12)));
  }
  for(const e of [a,b]){
    assert.ok(doorways(s,e.gallery!).every(d=>d.open&&d.linked));
    assert.ok(viewSpots(s,e.id).some(i=>galleryAt(s,i)));
    assert.ok(!viewSpots(s,e.id).includes(e===a?left:right));
  }
  assert.ok(s.undo().ok);assert.ok(!connected(s,right));
  assert.ok(s.redo().ok);assert.ok(connected(s,right));
  // An aligned but severed side path must not advertise its own connection through the old span.
  assert.equal(galleryLines(s,a).find(q=>q.gallery.from===row(9).from)!.doors[1].linked,false);
});

test('only an unbroken wall-to-wall span is legal, with its own door at each open end',()=>{
  const {s,w,t,a,b,row,tube,left,right}=pair();
  const g=row(9);
  for(const bad of [{from:g.from+1},{to:g.to-1},{to:g.to+w.w},{from:-1},{from:g.to},{to:g.to+1},{style:'gold'}]){
    assert.ok(!s.apply({...tube(a,9),gallery:{...g,...bad} as typeof g}).ok);
  }
  must(s,{...tube(b,17),gallery:{from:t(17,10),to:t(17,16),style:'pearl'}});
  must(s,tube(a,9));
  assert.equal(stepOpen(s,g.to,g.to+1),false);
  assert.equal(pathDistance(s,left,right),Infinity);
  assert.equal(glassPassages(s).portals.size,1);
  const edge=tileEdges(w,9,13)[3];
  assert.ok(!s.apply({type:'moveGate',exhibit:a.id,edge}).ok);
  assert.ok(!s.apply({type:'barrier',edges:[edge],barrier:null}).ok);
  assert.ok(!s.apply({type:'building',def:'amphora',x:10,y:13,rot:0}).ok);
  assert.ok(!s.apply({type:'prop',items:[{def:'seagrass',x:13.5,y:13.5}]}).ok);
  must(s,{type:'gallery',exhibit:a.id,gallery:null});
  must(s,{type:'moveGate',exhibit:a.id,edge});
  assert.ok(!s.preview(tube(a,9)).ok);
  build(s,'amphora',12,14);
  assert.ok(!s.apply({...tube(a,9,14),clear:true}).ok);
});

test('replant intact, repaint for free, move at half salvage and undo the same coral and the same residents',()=>{
  const {s,w,a,tube,row}=pair();
  const plants=[{def:'seagrass' as const,x:12.22,y:13.28,rot:.784},{def:'brain_coral' as const,x:12.78,y:13.83,rot:1.34}];
  must(s,{type:'prop',items:[...plants,{def:'plate_coral',x:10.5,y:11.5}]});
  spawnAnimal(s,'octopus','f',12.45,13.52);
  const before=saveSim(s),cmd=tube(a,9),cost=galleryCost(w.w,cmd.gallery);
  assert.equal(s.preview(cmd).cost,cost);assert.equal(saveSim(s),before);
  const {out,moved,lost}=makeRoom(s,a,row(9));
  assert.equal(out.length,2);assert.equal(moved.length,2);assert.equal(lost.length,0);
  assert.equal(must(s,cmd).cost,cost);
  const after=saveSim(s);
  assert.deepEqual(s.state.props.slice(-3,-1),moved);
  assert.ok(saveSim(reopen(s))===after);
  assert.equal(moved[1].rot,out[1].rot);
  assert.ok(Math.abs((moved[1].x-moved[0].x)-(out[1].x-out[0].x))<1e-8);
  assert.ok(s.state.animals[0].z>.95);
  assert.ok(s.undo().ok);assert.ok(saveSim(s)===before);
  assert.ok(s.redo().ok);assert.ok(saveSim(s)===after);
  assert.equal(must(s,{...cmd,gallery:{...cmd.gallery,style:'brass'}}).cost,0);
  assert.equal(must(s,tube(a,9,15)).cost,cost/2);
  assert.equal(must(s,{type:'gallery',gallery:null,exhibit:a.id}).cost,-cost/2);
});

test('a full reef requires consent to lift the last clumps',()=>{
  const {s,tube,a,w}=pair();
  must(s,{type:'prop',items:a.tiles.map(t=>({def:'seagrass' as const,x:t%w.w+.5,y:Math.floor(t/w.w)+.5}))});
  const before=saveSim(s),count=s.state.props.length;
  assert.equal(s.apply(tube(a,9)).ok,false);
  assert.equal(makeRoom(s,a,tube(a,9).gallery).lost.length,8);
  must(s,{...tube(a,9),clear:true});
  assert.equal(s.state.props.length,count-8);
  assert.ok(s.undo().ok);assert.ok(saveSim(s)===before);
});

test('guests carry wrappers through a glass passage to the first reachable can or paved path',()=>{
  for(const withBin of [true,false]){
    const {s,w,a,left}=pair(true);
    const can=withBin?build(s,'bin',8,13):null;
    s.state.tick=100;
    const g=spawnGroup(s)!;
    putDown(s,g,15.5,13.5,a);
    const v=visitOf(s,g);
    g.state='leave';g.path=route(s,v.at,left)!;
    g.carry='food';v.snack=1;
    for(let i=0;i<90&&g.path.length;i++)s.step();
    assert.equal(v.at,left);
    assert.equal(g.carry,'none');
    assert.equal(v.snack,0);
    assert.equal(w.litter[left],can?0:12+9*g.members.length);
    if(can)assert.ok(can.litterLoad>0);
    assert.ok(!a.tiles.some(t=>w.litter[t]));
  }
});

test('closing a series with people inside is safe while paused and reversible in one step',()=>{
  const {s,t,a,b,left}=pair(true);
  const parties=[a,b].map((e,i)=>{
    const g=spawnGroup(s)!;
    const mood=g.mood;
    putDown(s,g,13.5+i*8,13.5,e);
    const v=visitOf(s,g);
    assert.equal(g.mood,mood);
    assert.equal(v.at,t(13+i*8,13));
    v.passage=e.id;
    return g;
  });
  parties[1].state='leave';
  const before=saveSim(s);
  must(s,{type:'gallery',exhibit:a.id,gallery:null});
  const after=saveSim(s);
  for(const g of parties){
    assert.equal(g.visit!.at,left);
    assert.ok(!g.visit!.passage&&!g.visit!.off);
    assert.equal(g.px,g.x);
  }
  assert.ok(s.undo().ok);assert.ok(saveSim(s)===before);
  assert.ok(s.redo().ok);assert.ok(saveSim(s)===after);
  assert.equal(parties[1].state,'leave');
  s.step();
  assert.equal(parties[1].goal.type,'exit');
  assert.ok(s.undo().ok);
  const v=parties[1].visit!;
  assert.ok(!v.passage&&connected(s,v.at));
  assert.ok(s.d.byId.exhibit(a.id)?.gallery);
});

test('a path cut below the glass is safe even for the first half step into the tank',()=>{
  const {s,left,a}=pair(true);
  const g=spawnGroup(s)!;
  putDown(s,g,8.87,13.5,undefined);
  g.x=9.08;g.y=13.5;g.path=[left+1,left+2];g.state='walk';
  assert.ok(!g.visit!.passage);
  must(s,{type:'path',tiles:[left],path:null});
  assert.ok(connected(s,g.visit!.at));
  assert.ok(!s.d.exhibitAt[g.visit!.at]);
  assert.equal(glassPassages(s).portals.size,2);
  assert.ok(!connected(s,a.gallery!.from));
  assert.equal(viewingReport(s).find(row=>row.e===a)!.seats.some(p=>p.inside),false);
});

test('crossings stay with the month of entry, including after a save between doorways',()=>{
  const {s,a,b,left,right}=pair(true);
  s.state.tick=TICKS_PER_MONTH-12;
  const g=spawnGroup(s)!;
  const n=g.members.length;
  s.state.guestLimit=n;
  putDown(s,g,25.5,13.5,undefined);
  g.state='leave';g.path=route(s,right,left)!;
  while(s.state.tick<TICKS_PER_MONTH)s.step();
  assert.equal(g.visit?.passage,-b.id);
  assert.equal(b.watchingLast?.gallery?.entered,n);
  assert.equal(b.watchingLast?.gallery?.crossed,0);
  const copy=reopen(s);
  for(let i=0;i<140;i++)copy.step();
  const first=copy.d.byId.exhibit(b.id)!,second=copy.d.byId.exhibit(a.id)!;
  assert.equal(first.watchingLast?.gallery?.crossed,n);
  assert.equal(first.watching?.gallery?.crossed??0,0);
  assert.equal(second.watching?.gallery?.entered,n);
  assert.equal(second.watching?.gallery?.crossed,n);
});

test('parties walking and stopping are counted separately and swimmers clear the curved glass',()=>{
  const {s,w,a,b}=pair(true);
  must(s,{type:'viewPlan',exhibit:a.id,plan:{pace:'featured',inside:true}});
  const fish=[spawnAnimal(s,'sea_turtle','f',11.5,13.5),spawnAnimal(s,'blue_ring','f',12.5,13.5),
    spawnAnimal(s,'reef_shark','m',14.5,13.5),spawnAnimal(s,'manta_ray','f',21.5,13.5)];
  let over=0;
  for(let i=0;i<670;i++){
    if(i<200&&i%10===0)spawnGroup(s);
    s.step();
    for(const animal of fish){
      const g=s.d.byId.exhibit(animal.exhibit)?.gallery;
      assert.ok(g);
      const z=glassRoof(w.w,g,animal.x,animal.y);
      if(z>0){over++;assert.ok(animal.z>=z-.01,animal.species);}
    }
    for(const party of s.state.guests){
      const here=Math.floor(party.y)*w.w+Math.floor(party.x);
      if(s.d.exhibitAt[here])assert.ok(galleryAt(s,here)&&!party.visit!.off);
    }
  }
  assert.ok(over>100);
  const stats=a.watching!.gallery!;
  assert.ok(stats.entered>0&&stats.entered>=stats.crossed&&stats.crossed>0);
  assert.ok(stats.arrived>0&&stats.reports>0&&stats.saw>0);
  assert.ok(b.watching!.gallery!.entered>0);
  const copy=reopen(s);
  assert.deepEqual(copy.d.byId.exhibit(a.id)!.watching,a.watching);
  assert.deepEqual(copy.state.guests.map(g=>g.visit?.passage),s.state.guests.map(g=>g.visit?.passage));
  must(s,{type:'gallery',exhibit:a.id,gallery:null});
  assert.deepEqual(a.viewPlan,{pace:'featured'});
  assert.ok(s.undo().ok);
  assert.deepEqual(a.viewPlan,{pace:'featured',inside:true});
});

test('carry adjoining passages, their finishes and guest preferences through all zoo and district copies',()=>{
  const {s,a,b,row}=pair(true);
  must(s,{type:'viewPlan',exhibit:a.id,plan:{pace:'regular',inside:true}});
  must(s,{type:'gallery',exhibit:b.id,gallery:{...row(17),style:'pearl'}});
  const check=(c:Sim,connectedToGate:boolean)=>{
    const rooms=c.state.exhibits.filter(e=>e.gallery);
    assert.equal(rooms.length,2);
    assert.ok(rooms.some(e=>e.gallery!.style==='pearl'));
    assert.ok(rooms.some(e=>e.viewPlan?.inside===true));
    const w=c.state.world;
    for(const e of rooms){
      assert.ok(galleryFits(w.w,w.h,e.tiles,e.gallery!));
      assert.equal(galleryTiles(w.w,e.gallery!).length,8);
      if(connectedToGate)assert.ok(connected(c,e.gallery!.from));
    }
    assert.equal(pathDistance(c,rooms[0].gallery!.to,rooms[1].gallery!.from)!==Infinity,true);
  };
  for(const c of [reopen(s),makePlan(s,{name:'Glass Reef',staff:true,animals:true}),expandZoo(s,96)])check(c,true);
  const p=takeArea(s,{x:8,y:10,w:18,h:7});
  if(typeof p==='string')return assert.fail(p);
  for(const rot of [0,1,2,3] as const)for(const flip of [false,true]){
    const print=readPrintCode(printCode(turnPrint(p.print,rot,flip)));
    if(typeof print==='string')return assert.fail(print);
    const c=field();
    assert.equal(printCost(print),printCost(p.print));
    must(c,{type:'stamp',x:27,y:22,print,rot:0,flip:false});
    check(c,false);
  }
});

test('a guest tour of a proposed extension follows both rooms and never advances the owner’s zoo',()=>{
  const {s,a,b,tube}=pair();
  spawnAnimal(s,'sea_turtle','m',12.5,14.5);
  spawnAnimal(s,'reef_shark','f',21.5,12.5);
  spawnGroup(s);
  must(s,tube(a,9));
  const before=saveSim(s);
  const tour=tourPassage(s,b.id,tube(b,17));
  assert.ok(tour);
  const {route,sim}=tour;
  assert.equal(sim.state.guests.length,0);
  assert.equal(sim.state.animals.length,2);
  assert.equal(route.length,16);
  assert.ok(route.reverse);
  assert.equal(route.point(7.96).room.e.id,a.id);
  assert.equal(route.point(8.02).room.e.id,b.id);
  assert.equal(route.point(8).x,17);
  assert.equal(route.point(8).y,13.5);
  const tick=s.state.tick;
  for(let k=0;k<233;k++)tour.step();
  assert.equal(sim.state.tick,tick+233);
  assert.ok(saveSim(s)===before);
  assert.equal(routeThrough(s,a.id)!.stops.length,1);
  assert.equal(routeThrough(s,b.id),undefined);
  assert.equal(tourPassage(s,b.id,tube(a,9)),undefined);
  assert.ok(s.undo().ok);
  assert.ok(!a.gallery&&!b.gallery);
});

test('the preview shows the replanted reef and actual portals. A vertical route starts at the open end',()=>{
  const {s,w,t,a}=pair();
  const gallery={from:t(14,10),to:t(14,16),style:'brass' as const};
  must(s,{type:'prop',items:[{def:'brain_coral',x:14.5,y:13.5}]});
  pave(s,14,17,1,1);
  const plan=exhibitScene(s,a);
  if(typeof plan==='string')return assert.fail(plan);
  const before=saveSim(s);
  const model=passageScene(s,a,plan,gallery),built=glassPassages(printZoo(model));
  assert.equal(built.bays.length,7);assert.equal(built.portals.size,1);
  assert.ok(!a.gallery&&saveSim(s)===before);
  must(s,{type:'gallery',gallery,exhibit:a.id});
  const scene=exhibitScene(s,a);
  if(typeof scene==='string')return assert.fail(scene);
  assert.deepEqual(scene.print.plants,model.plants);
  const tour=routeThrough(s,a.id)!;
  assert.ok(!tour.across&&tour.reverse);
  const p=tour.point(tour.first);
  assert.ok(p.x===14.5&&p.y>16&&p.y<17);
  assert.ok(galleryAt(s,Math.floor(p.y)*w.w+14));
});

import { Stage } from '../src/render/view.ts';
import { Frustum, Matrix4, type InstancedMesh } from 'three';
test('the map redraws gallery shells and glass after moving back into view at every quarter turn',()=>{
  const {s,w}=pair(true),stage=new Stage(s,true);
  try{
    stage.rig.resize(1280,720);
    stage.afford({dots:.75,plain:96,shadows:false,bare:true},1024);
    const frame=()=>stage.frame(.05,1,null,null);
    frame();
    const opaque=stage.scene.getObjectByName('Gallery · lagoon') as InstancedMesh;
    const glass=stage.scene.getObjectByName('Aquarium passage') as InstancedMesh;
    for(const turn of [0,1,2,3] as const){
      stage.rig.place(w.w-4,w.h-4,9,turn);frame();
      assert.equal(opaque.count,0);
      assert.equal(glass.visible,false);
      stage.rig.place(13,13,9,turn);frame();
      assert.ok(opaque.count>0&&glass.count>0);
      assert.ok(opaque.visible&&glass.visible);
    }
    stage.rig.place(17,13,46);frame();
    assert.equal(opaque.count,16);assert.equal(glass.count,16);
    // With shadows the margin is wider, and a passage across the park is still left out.
    stage.afford({dots:1,plain:62,shadows:true},1024);
    stage.rig.place(13,13,9);frame();
    assert.ok(opaque.count>0&&glass.count>0);
    stage.rig.place(w.w-4,w.h-4,9);frame();
    assert.equal(opaque.count,0);
    assert.equal(glass.visible,false);
  }finally{stage.dispose();}
});

test('close-ups keep nearby tunnel bays while a walk inside the tunnel can see the full length',()=>{
  const {s,w}=pair(true);
  const near=spawnAnimal(s,'mako','f',12.5,13.5),far=spawnAnimal(s,'sumatran_tiger','f',w.w-7,w.h-7);
  const stage=new Stage(s,true);
  try{
    stage.closeUp(true);
    const watch=(id:number)=>stage.frame(.05,1,null,{type:'animal',id});
    const {bays}=glassPassages(s);
    const picture=new Frustum(),matrix=new Matrix4();
    // Looking along a tunnel can put all sixteen bays in the margin.
    // Check the identities of the visible sections at each angle.
    const check=(mesh:InstancedMesh)=>{
      assert.ok(mesh.visible&&mesh.count>0);
      const drawn=new Set<number>();
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        drawn.add(matrix.elements[12]);
      }
      for(const {m} of bays){
        if(picture.intersectsSphere(mesh.geometry.boundingSphere!.clone().applyMatrix4(m)))
          assert.ok(drawn.has(m.elements[12]),mesh.name+' at '+m.elements[12]);
      }
    };
    for(const shadows of [false,true]){
      stage.afford({dots:1,plain:96,shadows,bare:!shadows},1024);
      for(const [width,height] of [[1280,720],[390,844]]){
        stage.rig.resize(width,height);
        stage.rig.inset=height>width?.38:.14;
        watch(far.id);
        const shell=stage.scene.getObjectByName('Gallery · lagoon') as InstancedMesh;
        const glass=stage.scene.getObjectByName('Aquarium passage') as InstancedMesh;
        assert.equal(shell.count,0);
        assert.equal(glass.count,0);
        for(let i=0;i<6;i++){
          watch(near.id);
          const cam=stage.rig.camera;
          picture.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
          check(shell);check(glass);
          stage.rig.orbit(153,i%2?61:-61);
        }
      }
    }
    stage.closeUp(false);
    stage.touring=true;
    stage.rig.place(w.w-7,w.h-7,4);
    stage.frame(.05,1,null,null);
    const all=stage.scene.getObjectByName('Aquarium passage') as InstancedMesh;
    assert.equal(all.count,16);
  }finally{stage.dispose();}
});
