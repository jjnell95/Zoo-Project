import { pathInlays } from '../src/render/view-trails.ts';
import { alongTrail, coveragePercent, visitorReport } from '../src/sim/guest-report.ts';
import { reviewServices, servicePlan } from '../src/sim/service-plan.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Sim } from '../src/core/types.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { type TrailPlan, blankTrail, validCard, validTrails } from '../src/core/trails.ts';
import { hash2 } from '../src/core/rng.ts';
import { atTrailStop, endTrail, followTrail, markTrail, offerTrail, OFFER } from '../src/sim/guest-trails.ts';
import { people } from '../src/sim/admissions.ts';
import { shortestTrail, traceTrail, trailStop, suggestTrail, tripLength } from '../src/sim/trail-planner.ts';
import { entranceTile, stepOpen } from '../src/sim/paths.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { makePlan } from '../src/sim/remix.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, herd, must, pave, smallZoo, yard } from './fixture-people.ts';

function plan(s:Sim,n=2):TrailPlan{
  return {name:'Riverside walk',color:'lagoon',offer:'featured',stops:s.state.exhibits.map(e=>e.id).slice(0,n)};
}
function issue(s:Sim,p=plan(s)){
  const id=must(s,{type:'trail',plan:p}).created![0];
  return s.state.trails!.find(t=>t.id===id)!;
}
function willing(s:Sim,id:number){
  let g=spawnGroup(s)!;
  while(hash2(g.id,id,s.state.seed)>=OFFER.featured)g=spawnGroup(s)!;
  g.visit!.parties=3;
  return g;
}

test('a trail plan is copied, bounded and previewed without printing cards. Paused edits undo and redo exactly',()=>{
  const s=smallZoo(),p=plan(s,4),before=saveSim(s);
  for(const bad of [{name:''},{name:'Too\nmany lines'},{offer:'fast'},{color:'__proto__'},{stops:[5]},{stops:[...p.stops,3]},{stops:p.stops.flatMap(id=>[id,id])},{current:blankTrail(p.stops)}])
    assert.ok(!s.apply({type:'trail',plan:{...p,...bad} as TrailPlan}).ok);
  assert.ok(!s.apply({type:'trail',id:555,plan:null}).ok);
  assert.ok(s.preview({type:'trail',plan:p}).ok);
  assert.equal(saveSim(s),before);
  const t=issue(s,p),id=t.id,after=saveSim(s);
  p.stops.reverse();
  assert.notDeepEqual(p.stops,t.stops);
  assert.ok(!s.apply({type:'trail',plan:{...p,name:p.name.toUpperCase()}}).ok);
  assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);assert.equal(saveSim(s),after);
  must(s,{type:'trail',id,plan:null});assert.equal(s.state.trails,undefined);
  assert.ok(s.undo().ok);assert.equal(saveSim(s),after);
  assert.ok(s.redo().ok);assert.equal(s.state.trails,undefined);
});

test('every leg including the return follows real paths. Rearrangement finds a shortest tour',()=>{
  const s=smallZoo(),before=saveSim(s),all=s.state.exhibits.map(e=>trailStop(s,e.id));
  const stops=[0,5,1,4,2,3].map(i=>all[i]),solution=shortestTrail(s,stops)!;
  const ordered=solution.stops.map(id=>trailStop(s,id));
  assert.equal(shortestTrail(s,ordered),undefined);
  const visit=traceTrail(s,ordered),gate=entranceTile(s);
  assert.ok(visit.ready&&visit.cost<tripLength(s,stops));
  assert.equal(visit.cost,solution.cost);
  let min=Infinity;
  function check(left:typeof stops,done:typeof stops){
    if(!left.length)min=Math.min(min,tripLength(s,done));
    for(const q of left)check(left.filter(p=>p!==q),[...done,q]);
  }
  check(stops,[]);
  assert.equal(min,visit.cost);
  assert.equal(visit.legs[0].points[0],gate);
  assert.equal(visit.legs.at(-1)!.points.at(-1),gate);
  for(const [i,{points}] of visit.legs.entries()){
    assert.equal(points[0],i?ordered[i-1].tile:gate);
    for(let k=1;k<points.length;k++)assert.ok(stepOpen(s,points[k-1],points[k]));
  }
  assert.equal(suggestTrail(s,all,4,all[4].id)[0],all[4].id);
  assert.equal(saveSim(s),before);
});

test('reach, view and sighting are separate. A saved card remembers real missed stops and counts every person once',()=>{
  const s=smallZoo(),t=issue(s),g=willing(s,t.id),n=people(g);
  offerTrail(s,g,g.visit!,new Map(),1);
  const r=t.current!,[a,b]=t.stops;
  assert.equal(r.joined,n);
  atTrailStop(s,g,b);markTrail(s,g,b,true);
  assert.equal(r.stops[1].arrived,0);
  atTrailStop(s,g,a);
  assert.deepEqual(r.stops[0],{arrived:n,watched:0,seen:0});
  markTrail(s,g,a,false);markTrail(s,g,a,true);
  assert.deepEqual(r.stops[0],{arrived:n,watched:n,seen:0});
  const loaded=loadSim(saveSim(s)),q=loaded.state.guests.find(x=>x.id===g.id)!;
  assert.deepEqual(q.trail,g.trail);
  assert.deepEqual(loaded.state.trails,s.state.trails);
  atTrailStop(loaded,q,b);markTrail(loaded,q,b,true);
  markTrail(loaded,q,b,true);endTrail(loaded,q,'left');
  const done=loaded.state.trails![0].current!;
  assert.deepEqual(done.stops[1],{arrived:n,watched:n,seen:n});
  assert.equal(done.left,0);assert.equal(done.finished,n);assert.equal(done.allSeen,0);
  assert.equal(loaded.state.counters.trailPassports,undefined);
  assert.equal(q.trail!.marks,2);
  assert.equal(q.trail!.state,'done');
  assert.ok(!validCard({...q.trail,marks:4}));
  assert.ok(!validTrails([{...t,current:{...r,stops:[]}}]));
  assert.ok(!validTrails([{...t,current:{...r,allSeen:n}}]));
  assert.ok(!validTrails([t,t]));
});

test('a new edition gets its own ledger. Old cards still work. A custom scenario inherits only the printed plan',()=>{
  const s=smallZoo(),p=plan(s),t=issue(s,p),g=willing(s,t.id);
  offerTrail(s,g,g.visit!,new Map(),1);
  const changes={...p,name:'Shady banks',offer:'pause' as const};
  must(s,{type:'trail',id:t.id,plan:changes});
  const copy=makePlan(s,{name:'Trail park',staff:true,animals:true});
  assert.deepEqual(copy.state.trails,[{id:t.id,...changes,resume:'featured'}]);assert.equal(copy.state.guests.length,0);
  markTrail(s,g,t.stops[0],true);
  assert.equal(s.state.trails![0].current!.stops[0].seen,people(g));
  const other=willing(s,t.id);
  offerTrail(s,other,other.visit!,new Map(),1);
  assert.ok(!other.trail);
  const mood=g.mood,learning=g.learning;
  must(s,{type:'trail',id:t.id,plan:{...p,stops:p.stops.slice().reverse()}});
  assert.notEqual(s.state.trails![0].id,t.id);
  markTrail(s,g,t.stops[1],true);
  assert.equal(g.trail!.state,'done');assert.equal(g.trail!.marks,3);
  markTrail(s,g,t.stops[1],true);
  assert.equal(s.state.counters.trailPassports,people(g));
  assert.equal(loadSim(saveSim(s)).state.counters.trailPassports,people(g));
  assert.ok(g.mood>mood&&g.learning>learning);
  assert.equal(s.state.trails![0].current,undefined);
});

test('a missing route, an empty yard, quiet visits, a closed stop and a full rail change invitations and interruptions',()=>{
  const s=field(),{x,y}=s.state.entrance;
  const a=yard(s,x-7,y-19,7,7),b=yard(s,x+1,y-19,7,7);
  const t=issue(s),[id]=t.stops,g=willing(s,t.id);
  const join=()=>offerTrail(s,g,g.visit!,new Map(),1);
  assert.equal(trailStop(s,b.id).issue,'No viewing path');
  assert.ok(!traceTrail(s,[a,b].map(e=>trailStop(s,e.id))).ready);
  pave(s,x,y-20,1,21);
  assert.equal(trailStop(s,b.id).issue,'No residents');
  join();assert.ok(!g.trail);
  herd(s,'zebra',x-3,y-15,3);herd(s,'bison',x+4,y-15,3);
  assert.ok(traceTrail(s,[a,b].map(e=>trailStop(s,e.id))).ready);
  must(s,{type:'viewPlan',exhibit:id,plan:{pace:'pause'}});
  join();assert.ok(!g.trail);
  must(s,{type:'viewPlan',exhibit:id,plan:{pace:'quiet'}});
  offerTrail(s,g,g.visit!,new Map([[id,1]]),1);assert.ok(!g.trail);
  join();assert.ok(g.trail);
  const follow=()=>followTrail(s,g,new Map(),()=>true);
  assert.equal(follow(),true);
  assert.equal(followTrail(s,g,new Map([[id,1]]),()=>true),false);
  assert.equal(t.current?.busy,people(g));
  const other=willing(s,t.id);
  offerTrail(s,other,other.visit!,new Map(),1);
  must(s,{type:'viewPlan',exhibit:id,plan:{pace:'pause'}});
  assert.ok(!followTrail(s,other,new Map(),()=>true));
  assert.equal(t.current?.closed,people(other));
});

test('moving an empty yard keeps the published and printed stops through undo and redo',()=>{
  const s=smallZoo({animals:false,services:false,staff:false}),{x,y}=s.state.entrance;
  const t=issue(s),old=t.stops.slice(),g=willing(s,t.id);
  g.trail={id:t.id,name:t.name,color:t.color,stops:old.slice(),next:0,marks:0,state:'active'};
  const before=saveSim(s);
  must(s,{type:'shift',from:{x:x-13,y:y-10,w:10,h:8},part:'exhibit',x:x-25,y:y-10,rot:0});
  const ids=s.state.trails![0].stops,after=saveSim(s);
  assert.equal(ids[0],s.d.exhibitAt[(y-9)*s.state.world.w+x-24]);
  assert.deepEqual(ids,g.trail.stops);
  assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);assert.equal(saveSim(s),after);
});

test('in live play: decisions, breaks, sights in order, returning home and a month change. No double-counted people',()=>{
  const s=smallZoo(),st=s.state;
  st.rating=97;st.admission=0;
  const avail=st.exhibits.map(e=>trailStop(s,e.id));
  const stops=suggestTrail(s,avail,3),t=issue(s,{...plan(s),stops});
  const actions=new Map<number,number[]>(),counts=new Map<number,number>(),finished=new Set<number>(),breaks=new Set<number>();
  let joined=0,done=0,full=0,first=0;
  for(let i=0;i<TICKS_PER_MONTH*2;i++){
    s.step();
    for(const g of st.guests)if(g.trail){
      const c=g.trail;
      if(!actions.has(g.id)){actions.set(g.id,[]);counts.set(g.id,0);}
      const log=actions.get(g.id)!;
      if(g.state==='view'&&log.at(-1)!==g.goal.id)log.push(g.goal.id);
      if(c.state==='active'&&c.next>0&&['use','rest'].includes(g.state))breaks.add(g.id);
      if(c.next!==counts.get(g.id)){
        assert.equal(c.next,counts.get(g.id)!+1);
        assert.ok(g.visited.includes(c.stops[c.next-1]));
        assert.equal(log.at(-1),c.stops[c.next-1]);
        counts.set(g.id,c.next);
      }
      if(c.state==='done')finished.add(g.id);
    }
    if(st.tick%TICKS_PER_MONTH===0){
      const r=t.previous!;
      assert.equal(r.stops.reduce((n,q)=>n+Object.values(q.loss??{}).reduce((sum,v)=>sum+v,0),0),r.left+r.busy+r.closed+r.cut);
      joined+=r.joined;done+=r.finished;full+=r.allSeen;first+=r.left+r.busy+r.closed+r.cut;
    }
    // The accounts close before guests move. Even on the rollover tick,
    // a family can join, finish or leave in the new month's report.
    const current=t.current;
    const exited=current?current.finished+current.left+current.busy+current.closed+current.cut:0;
    const active=st.guests.filter(g=>g.trail?.state==='active').reduce((n,g)=>n+people(g),0);
    assert.equal(joined+(current?.joined??0),first+done+exited+active,`trail attendance at tick ${st.tick}`);
  }
  assert.ok(full>20&&done>=full&&done<joined&&[...breaks].some(id=>finished.has(id)));
  assert.ok(validTrails(st.trails));
});

test('a path used on the way home is counted once and a service on a nearby branch really closes its gap',()=>{
  const s=smallZoo({services:false,staff:false}),before=saveSim(s);
  const all=s.state.exhibits.map(e=>trailStop(s,e.id)),ids=suggestTrail(s,all,4);
  const points=traceTrail(s,ids.map(id=>trailStop(s,id))).legs.flatMap(l=>l.points);
  const r=visitorReport(s),along=alongTrail(r,points);
  assert.equal(along.paths.length,new Set(points).size);
  assert.ok(along.paths.length<r.paths.length&&along.paths.length<points.length);
  assert.equal(coveragePercent(199,200),99);
  const need='bladder',id='restroom';
  assert.equal(along.service[need].covered,0);
  const sites=servicePlan(s,along,need,id,{count:8,omit:new Set(points)});
  assert.ok(sites.length>0);
  assert.ok(sites.every(q=>!points.includes(q.door)));
  const order=reviewServices(s,along,need,id,sites);
  assert.equal(saveSim(s),before);
  assert.ok(order.gain>0);
  must(s,order.cmd);
  assert.equal(alongTrail(visitorReport(s),points).service[need].covered,order.covered);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
});

test('undoing a name change keeps the attendance recorded while the new name was in use',()=>{
  const s=smallZoo(),p=plan(s),t=issue(s,p);
  must(s,{type:'trail',id:t.id,plan:{...p,name:'Safari'}});
  const g=willing(s,t.id);
  offerTrail(s,g,g.visit!,new Map(),1);
  markTrail(s,g,p.stops[0],true);
  assert.ok(s.undo().ok);
  assert.equal(s.state.trails![0].name,p.name);
  assert.equal(s.state.trails![0].current!.joined,people(g));
  assert.equal(s.state.trails![0].current!.stops[0].seen,people(g));
});

test('numbered inlays share rails, respect the chosen print and never cross unpaved ground',()=>{
  const s=smallZoo(),p={...plan(s,3),markers:'leaf' as const};
  issue(s,p);
  const route=issue(s,{...p,name:'Lagoon',markers:'fin',color:'rose',stops:p.stops.slice().reverse()});
  const before=saveSim(s),map=pathInlays(s);
  assert.equal(saveSim(s),before);
  const first=trailStop(s,p.stops[0]);
  assert.deepEqual(map.get(first.tile)?.map(m=>[m.number,m.color]),[[1,'lagoon'],[3,'rose']]);
  assert.ok([...map.values()].flat().some(m=>m.style==='fin'));
  assert.ok([...map.values()].flat().some(m=>m.style==='leaf'));
  assert.ok([...map.keys()].every(t=>s.state.world.path[t]));
  assert.deepEqual(pathInlays(loadSim(before)),map);
  must(s,{type:'trail',id:route.id,plan:{...p,name:'Lagoon',markers:'none'}});
  assert.ok(![...pathInlays(s).values()].flat().some(m=>m.color==='rose'));
  assert.ok(s.undo().ok);assert.deepEqual(pathInlays(s),map);
  assert.ok(!s.apply({type:'trail',plan:{...p,markers:'fake' as 'fin'}}).ok);
});
