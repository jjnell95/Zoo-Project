import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_GUEST_LIMIT,TICKS_PER_MONTH} from '../src/core/types.ts';
import {available, inGrounds, lineOutcome, mostParties, people} from '../src/sim/admissions.ts';
import {spawnGroup} from '../src/sim/guests.ts';
import {makePlan} from '../src/sim/remix.ts';
import {loadSim, saveSim} from '../src/sim/sim.ts';
import {guestSites} from '../src/sim/guest-sites.ts';
import {impact,needs,suggest,visitorReport} from '../src/sim/guest-report.ts';
import {FAR,entranceTile,pathDistance,serviceField} from '../src/sim/paths.ts';
import {build,field,pave,must,smallZoo} from './fixture-people.ts';

test('the gate uses people, keeps families intact, and leaves current visitors alone when lowering its limit',()=>{
  const s=smallZoo(),st=s.state;
  st.rating=97;
  const before=saveSim(s);
  for(const limit of [MAX_GUEST_LIMIT+1,-1,5.5,NaN])assert.ok(!s.apply({type:'guestLimit',limit}).ok);
  assert.ok(s.preview({type:'guestLimit',limit:16}).ok);
  assert.equal(saveSim(s),before);
  must(s,{type:'guestLimit',limit:16});
  let peak=0;
  for(let i=0;i<440;i++){
    s.step();
    peak=Math.max(peak,inGrounds(st));
    assert.ok(inGrounds(st)<=16);
  }
  assert.equal(peak,16);
  const visiting=st.guests.slice();
  must(s,{type:'guestLimit',limit:1});
  assert.equal(available(st),0);
  assert.deepEqual(st.guests,visiting);
  const saved=loadSim(saveSim(s));
  assert.equal(saved.state.guestLimit,1);
  assert.equal(inGrounds(saved.state),inGrounds(st));
  for(let i=0;i<1600;i++)s.step();
  assert.ok(inGrounds(st)<=1);
  must(s,{type:'guestLimit',limit:0});
  assert.equal(available(st),Infinity);
  for(let i=0;i<350;i++)s.step();
  assert.ok(inGrounds(st)>16);
});

test('a full gate never hoards arrivals, and one representative family can account for several parties',()=>{
  const s=smallZoo(),g=spawnGroup(s)!;
  g.visit!.parties=7;
  assert.equal(people(g),7*g.members.length);
  must(s,{type:'guestLimit',limit:people(g)});
  for(let i=0;i<60;i++)s.step();
  assert.deepEqual(s.state.guests,[g]);
  assert.equal(s.state.arrivals,0);
  assert.equal(spawnGroup(s),null);
  const b=s.state.buildings.find(b=>b.def==='snack_kiosk')!;
  g.visit!.line=s.state.tick-20;
  lineOutcome(b,g,s.state.tick,'left');
  g.visit!.line=0;
  lineOutcome(b,g,s.state.tick,'full');
  lineOutcome(b,g,s.state.tick,'price');
  const n=people(g);
  assert.deepEqual(b.lines,{wait:n*20,count:n,left:n,full:n,price:n});
  const copy=loadSim(saveSim(s));
  assert.deepEqual(copy.d.byId.building(b.id)!.lines,b.lines);
  const expected={...b.lines};
  s.state.tick=TICKS_PER_MONTH-1;
  s.step();
  assert.deepEqual(b.linesLast,expected);
  assert.equal(b.lines,undefined);
  const last=loadSim(saveSim(s)).d.byId.building(b.id)!;
  assert.deepEqual(last.linesLast,expected);
  const plan=makePlan(s,{name:'Small families',staff:true,animals:true});
  assert.equal(plan.state.guestLimit,n);
  assert.equal(plan.d.byId.building(b.id)!.lines,undefined);
  assert.equal(plan.d.byId.building(b.id)!.linesLast,undefined);
  assert.equal(plan.state.guests.length,0);
});

test('a limit that is never reached keeps the same crowd as no limit when the paths are full of parties',()=>{
  const full=smallZoo(),st=full.state;
  st.rating=97;
  while(spawnGroup(full));
  assert.equal(st.guests.length,mostParties(st));
  const text=saveSim(full);
  const [open,capped]=[0,MAX_GUEST_LIMIT].map(limit=>{
    const s=loadSim(text);
    if(limit)must(s,{type:'guestLimit',limit});
    let waiting=0;
    for(let i=0;i<900;i++){s.step();waiting=Math.max(waiting,s.state.arrivals??0);}
    return {waiting,total:s.state.counters.guestsTotal,inside:inGrounds(s.state)};
  });
  assert.ok(open.waiting>1);
  assert.deepEqual(capped,open);
});

test('coverage follows real paths around an exhibit, previews a new door and updates as facilities open and close',()=>{
  const s=field(),st=s.state,w=st.world.w,{x,y}=st.entrance;
  pave(s,x,y-32,1,33);
  pave(s,x,y-32,6,1);
  pave(s,x+5,y-31,1,25);
  const end=x+5+(y-7)*w,near=x+(y-7)*w;
  const a=build(s,'drinking_fountain',x,y-7);
  const original=saveSim(s);
  const start=visitorReport(s);
  assert.equal(start.service.thirst.distance[end],55);
  assert.equal(start.service.thirst.distance[near],0);
  assert.equal(start.service.hunger.distance[end],FAR);
  assert.equal(suggest(s,start,'bladder')>=0,true);
  const next=impact(s,start,'thirst',end)!;
  assert.equal(next.newPath,17);
  assert.equal(impact(s,start,'thirst',end+1),undefined);
  assert.equal(saveSim(s),original);
  const b=build(s,'drinking_fountain',x+5,y-7);
  const after=visitorReport(s);
  assert.equal(after.service.thirst.covered,start.service.thirst.covered+next.newPath);
  const walk=serviceField(s,[end,near,-1,near]);
  for(const tile of after.paths)assert.equal(walk[tile],Math.min(pathDistance(s,end,tile),pathDistance(s,near,tile)));
  must(s,{type:'setOpen',building:b.id,open:false});
  assert.equal(visitorReport(s).service.thirst.distance[end],55);
  must(s,{type:'setOpen',building:a.id,open:false});
  assert.equal(visitorReport(s).service.thirst.distance[near],FAR);
  assert.equal(walk[entranceTile(s)],7);
});

test('reports keep live queues, people walking to a stand and visitors still looking for one separate after saving',()=>{
  const s=smallZoo(),st=s.state;
  st.tick=145;
  const b=st.buildings.find(b=>b.def==='snack_kiosk')!;
  const goal={type:'building' as const,id:b.id,tile:visitorReport(s).byId.get(b.id)!.service.door};
  const groups=Array.from({length:4},(_,i)=>{
    const g=spawnGroup(s)!;
    const v=g.visit!;
    g.state=i<2?'use':'walk';
    g.hunger=16;
    if(i<3)g.goal=goal;
    if(i===1)v.line=100;
    if(i===3)v.missed={need:'hunger',tick:115};
    v.parties=i+1;
    return people(g);
  });
  for(const park of [s,loadSim(saveSim(s))]){
    const r=visitorReport(park);
    assert.equal(r.visiting,groups.reduce((x,y)=>x+y));
    assert.equal(r.waiting,groups[1]);
    assert.equal(r.service.hunger.needing,r.visiting);
    assert.equal(r.service.hunger.missed,groups[3]);
    assert.equal(r.service.hunger.seeking,r.visiting-groups[3]);
    const d=r.byId.get(b.id)!;
    assert.deepEqual([d.using,d.waiting,d.coming,d.wait],[...groups.slice(0,3),45]);
    for(const need of needs)assert.ok(r.service[need].accessible.length);
  }
});

test('service sites use their real front doors, price and coverage, with a preference for leaving trees alone',()=>{
  const s=field(),st=s.state,{x,y}=st.entrance,w=st.world.w;
  pave(s,x,y-33,1,34);
  pave(s,x+5,y-27,1,12);
  const target=x+w*(y-21),near=x+5+w*(y-21);
  must(s,{type:'prop',items:[{def:'oak',x:x+1.5,y:y-20.5},{def:'oak',x:x-.5,y:y-20.5}]});
  const r=visitorReport(s),before=saveSim(s);
  for(const [need,id] of [['hunger','snack_kiosk'],['thirst','drinking_fountain'],['energy','bench'],['bladder','family_room']] as const){
    assert.deepEqual(guestSites(s,r,need,id,near),[]);
    const sites=guestSites(s,r,need,id,target);
    assert.ok(sites.length>1);
    assert.ok(sites.every(q=>q.steps<=5&&r.gate[q.door]!==FAR));
    const best=sites[0];
    assert.equal(best.trees,0);
    if(id==='snack_kiosk'){
      assert.ok(sites.some(q=>q.steps===0&&q.trees===1));
      assert.equal(best.steps,1);
    }
    const gain=impact(s,r,need,best.door)!;
    assert.equal(saveSim(s),before);
    const o=must(s,best.cmd);
    assert.equal(o.cost,best.cost);
    const now=visitorReport(s);
    assert.equal(now.byId.get(o.created![0])!.service.door,best.door);
    assert.equal(now.service[need].covered-r.service[need].covered,gain.newPath);
    assert.ok(s.undo().ok);
    assert.equal(saveSim(s),before);
  }
  assert.deepEqual(guestSites(s,r,'thirst','bench',target),[]);
});
