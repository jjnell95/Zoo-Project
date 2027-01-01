import test from 'node:test';
import assert from 'node:assert/strict';
import { idx } from '../src/core/grid.ts';
import { saveSim } from '../src/sim/sim.ts';
import { viewingBand } from '../src/sim/viewing-band.ts';
import { link } from '../src/sim/path-link.ts';
import { viewingPath, bestSide, type ViewingOptions } from '../src/sim/viewing-path.ts';
import { guestWalk } from '../src/sim/guest-walk.ts';
import { onwardRail } from '../src/sim/guest-trails.ts';
import { connected, stepOpen, pathDistance } from '../src/sim/paths.ts';
import { trailStop, traceTrail } from '../src/sim/trail-planner.ts';
import { newEnclosure, habitatPrint, habitatSize } from '../src/sim/habitat-print.ts';
import { roomTiles, soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { box, field, herd, pave, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

const options:ViewingOptions={sides:['South'],width:1,surface:'paw_stones',edging:'flowers',gate:true,clear:false,avoid:new Set()};
function contiguous(w:number,tiles:Set<number>){
  const first=tiles.values().next().value!;
  const seen=new Set([first]);
  for(const t of seen)for(const i of [t-1,t+1,t-w,t+w])if(tiles.has(i)&&
    (Math.abs(i-t)===w||Math.floor(i/w)===Math.floor(t/w)))seen.add(i);
  assert.deepEqual(seen,tiles);
}

test('follow the stepped edge of a hand-drawn habitat without entering it or requiring diagonal steps',()=>{
  const s=field(),w=s.state.world;
  const home=new Set([...box(s,8,8,9,3),...box(s,8,11,4,3),...box(s,15,11,2,2)]);
  for(const width of [1,2] as const){
    const band=viewingBand(w,home,['South','East'],width);
    assert.ok(![...band].some(t=>home.has(t)));
    for(const t of box(s,12,11,3,1))assert.ok(band.has(t));
    contiguous(w.w,band);
  }
});

test('rotated contour walks, signs, benches and custom borders build and undo together',()=>{
  const s=field({freeBuild:true});
  for(const shape of ['soft','oval','bend'] as const)for(const walk of ['front','corner'] as const){
    const p={...newEnclosure(s,'zebra'),...habitatSize('zebra',shape),shape,walk,
      followFence:true,wide:walk==='corner',sign:true,lamps:true,benches:true,edging:'flowers' as const};
    const print=turnPrint(habitatPrint(s,p)!.print,1,true);
    assert.ok(soundPrint(print));
    const path=new Set(print.path.flatMap((p,i)=>p?[i]:[]));
    contiguous(print.w,path);
    assert.ok(roomTiles(print,print.rooms[0]).every(t=>!path.has(t)));
    assert.ok(print.stands.some(b=>b.def==='exhibit_sign'));
    for(const t of path)assert.equal(print.edging?.[t],'flowers');
    const before=saveSim(s);
    ok(s,{type:'stamp',print,x:8,y:8,rot:0});
    assert.ok(s.undo().ok);
    assert.equal(saveSim(s),before);
  }
});

test('a three-stop walk quotes only new paving, gives actual guest views and leaves the park untouched in rehearsal',()=>{
  const s=field(),w=s.state.world;
  const places=[[10,19],[25,11],[37,26]].map(([x,y])=>{
    const e=yard(s,x,y,7,7,'glass_wall');
    herd(s,'zebra',x+3,y+3,2);
    return e;
  });
  const keep=box(s,12,26,3,1);
  ok(s,{type:'path',path:'brick',edging:'flags',tiles:keep});
  const before=saveSim(s);
  const plan=viewingPath(s,places,{...options,width:2});
  assert.equal(plan.issue,'');
  assert.deepEqual(plan.cut,[]);
  assert.equal(plan.rails.length,3);
  assert.ok(plan.cmd.tiles.every(t=>!w.path[t]&&!s.d.exhibitAt[t]));
  assert.equal(plan.cost,plan.cmd.tiles.length*9);
  const rehearsal=guestWalk(s,plan.rails,plan.cmd)!;
  assert.ok(rehearsal);
  assert.ok(rehearsal.stops[2].at>rehearsal.stops[0].at);
  for(let t=0;t<rehearsal.length;t++){
    const a=rehearsal.point(t),b=rehearsal.point(t+1);
    assert.equal(Math.abs(a.x-b.x)+Math.abs(a.y-b.y),1);
    assert.ok(stepOpen(rehearsal.sim,idx(w,a.x|0,a.y|0),idx(w,b.x|0,b.y|0)));
  }
  rehearsal.step();
  assert.equal(saveSim(s),before);
  const built=ok(s,plan.cmd);
  assert.equal(built.cost,plan.cost);
  assert.ok([...plan.planned].every(t=>connected(s,t)));
  const stops=places.map(e=>trailStop(s,e.id));
  assert.ok(traceTrail(s,stops).ready);
  assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
});

test('a protected tree splits the band and the planner routes around a marked tile',()=>{
  const s=field(),w=s.state.world,e=yard(s,20,21,9,7,'glass_wall');
  ok(s,{type:'prop',items:[{def:'oak',x:24.5,y:28.5}]});
  const tree=idx(w,24,28),mark=idx(w,24,29);
  const safe=viewingPath(s,[e],{...options,avoid:new Set([mark])});
  assert.equal(safe.issue,'');
  assert.ok(safe.skipped.has(tree));
  assert.ok(!safe.planned.has(tree)&&!safe.planned.has(mark));
  assert.equal(safe.cleared,0);
  assert.deepEqual(safe.cut,[]);
  const clear=viewingPath(s,[e],{...options,clear:true});
  assert.ok(clear.planned.has(tree));
  assert.equal(clear.cleared,1);
  const before=saveSim(s);
  ok(s,clear.cmd);
  assert.ok(!s.d.propsAt.get(tree)?.length);
  assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
});

test('an isolated band can be planned locally, or linked over water using a boardwalk',()=>{
  const s=field(),e=yard(s,21,16,6,6,'glass_wall');
  const middle=new Set(box(s,20,15,8,8));
  ok(s,{type:'terrain',terrain:'fresh',tiles:box(s,19,14,10,10).filter(t=>!middle.has(t))});
  assert.match(viewingPath(s,[e],options).issue,/entrance/);
  const local=viewingPath(s,[e],{...options,gate:false});
  assert.equal(local.issue,'');assert.equal(local.cut.length,6);
  const bridge=viewingPath(s,[e],{...options,surface:'boardwalk'});
  assert.equal(bridge.issue,'');
  ok(s,bridge.cmd);assert.ok(connected(s,bridge.rails[0].tile));
});

test('a short link saves a detour between two already connected exhibits',()=>{
  const s=field(),{x,y}=s.state.entrance;
  const a=yard(s,x-12,y-28,6,6,'glass_wall'),b=yard(s,x+6,y-28,6,6,'glass_wall');
  pave(s,x-12,y-22,6,1);pave(s,x+6,y-22,6,1);
  pave(s,x-12,y-21,1,20);pave(s,x+11,y-21,1,20);pave(s,x-12,y-1,24,1);
  const plan=viewingPath(s,[a,b],options);
  assert.equal(plan.issue,'');
  const [from,to]=[plan.rails[0].tile,idx(s.state.world,x+6,y-22)];
  const long=pathDistance(s,from,to);
  assert.ok(long>35&&Number.isFinite(long));
  ok(s,plan.cmd);assert.ok(pathDistance(s,from,to)<18);
});

test('a shared rail serves both stops and has no duplicate costs or imaginary steps',()=>{
  const s=field(),a=yard(s,20,14,7,6,'glass_wall'),b=yard(s,20,21,7,6,'glass_wall');
  pave(s,20,20,7,1);
  assert.equal(bestSide(s,a,options),'South');
  const plan=viewingPath(s,[a,b],options);
  assert.equal(plan.issue,'');
  assert.equal(plan.rails[0].tile,plan.rails[1].tile);
  const walk=guestWalk(s,plan.rails,plan.cmd)!;
  assert.equal(walk.stops[1].at,walk.stops[0].at);
  assert.equal(new Set(plan.cmd.tiles).size,plan.cmd.tiles.length);
  ok(s,plan.cmd);
  assert.equal(viewingPath(s,[a,b],options).cmd.tiles.length,0);
});

test('the return loop uses distinct tiles and the walkthrough follows it all the way back',()=>{
  const s=field(),a=yard(s,10,13,7,7,'glass_wall'),b=yard(s,34,28,7,7,'glass_wall');
  const plan=viewingPath(s,[a,b],{...options,loop:true});
  assert.equal(plan.issue,'');
  assert.ok(plan.back);
  const out=new Set(plan.legs[0]);
  assert.ok(!plan.back.slice(1,-1).some(t=>out.has(t)));
  const model=guestWalk(s,plan.walk,plan.cmd)!;
  assert.ok(model);
  assert.equal(model.stops.length,3);
  assert.deepEqual(model.point(model.stops[0].at),model.point(model.length));
  assert.equal(model.length-model.stops[1].at,plan.back.length-1);
  assert.equal(guestWalk(s,[plan.walk[0],{...plan.walk[1],via:[plan.walk[0].tile,plan.walk[1].tile]}],plan.cmd),undefined);
});

test('a fully opaque exhibit never promises a view or offers a guest trail',()=>{
  const s=field(),a=yard(s,12,14,7,6,'glass_wall'),b=yard(s,25,21,7,6,'concrete_wall');
  const plan=viewingPath(s,[a,b],options);
  assert.match(plan.issue,/No open view/);
});

test('a party on a trail can avoid backtracking while respecting the advertised viewing side',()=>{
  const s=field(),w=s.state.world,{x,y}=s.state.entrance;
  const a=yard(s,x-10,y-20,10,7,'glass_wall');
  const b=yard(s,x+4,y-20,7,7,'glass_wall');
  herd(s,'zebra',x-5,y-16,2);herd(s,'giraffe',x+7,y-16,2);
  pave(s,x,y-13,1,14);pave(s,x-10,y-13,21,1);
  const from=idx(w,x,y-13),marked=idx(w,x-8,y-13);
  const closer=onwardRail(s,a,marked,from,b.id);
  assert.ok(pathDistance(s,from,closer)<pathDistance(s,from,marked));
  assert.equal(onwardRail(s,a,marked,from),marked);
  a.viewPlan={pace:'regular',side:2};
  assert.equal(onwardRail(s,a,marked,from,b.id),marked);
});

test('a return walk can go around the shared edge of adjacent viewing spots',()=>{
  const s=field(),w=s.state.world;
  const a=yard(s,20,14,7,6,'glass_wall'),b=yard(s,20,22,7,6,'glass_wall');
  const p=viewingPath(s,[a,b],{...options,loop:true});
  assert.equal(p.legs[0]?.length,2);
  assert.equal(p.issue,'');
  assert.equal(p.back?.length,4);
  assert.equal(new Set(p.back).size,4);
  assert.equal(p.back![0],p.rails[1].tile);
  assert.equal(p.back!.at(-1),p.rails[0].tile);
  ok(s,p.cmd);
  for(const t of p.back!)assert.ok(w.path[t]);
});

test('equally close viewpoints favor open ground even if clearing trees is allowed',()=>{
  const s=field(),w=s.state.world;
  ok(s,{type:'prop',items:[{def:'oak',x:24.5,y:28.5}]});
  const tree=idx(w,24,28),bare=idx(w,26,28),start=idx(w,25,28);
  const way=link(s,[tree,bare],'brick',true,{ends:[start],direct:true});
  assert.deepEqual(way?.route,[start,bare]);
  assert.equal(way?.clearing,0);
  assert.equal(link(s,[tree],'brick',true,{ends:[start]})?.clearing,1);
});
