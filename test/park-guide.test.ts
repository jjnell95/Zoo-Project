import test from 'node:test';
import assert from 'node:assert/strict';
import { STAIRS, debut, runTime } from '../src/core/marine.ts';
import { EVENT_LEAD } from '../src/core/events.ts';
import { hash2 } from '../src/core/rng.ts';
import { decide, spawnGroup } from '../src/sim/guests.ts';
import { guidePick, listings } from '../src/sim/park-guide.ts';
import { makePlan } from '../src/sim/remix.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import tide from '../src/content/tidewater.zoo.txt';
import { openStore } from '../src/saves.ts';
import { entranceTile, route, doorTile } from '../src/sim/paths.ts';
import { groundRoute } from '../src/sim/staff-nav.ts';
import { stations, nearestExhibit } from '../src/sim/feedings.ts';
import { cove } from './show-ground.ts';
import { must } from './fixture-people.ts';

function outing(){
  const {s,b}=cove(),next=152;
  const program={...debut(),days:'monthly' as const};
  must(s,{type:'marineProgram',building:b.id,program});
  must(s,{type:'eventDates',dates:[{building:b.id,next}]});
  const promote={type:'featureEvent' as const,building:b.id,on:true};
  return {s,b,next,program,promote};
}

function fans() {
  const park=outing(),{s,b,next,promote}=park;
  must(s,promote);
  let g=spawnGroup(s)!;
  while(hash2(g.id,b.id,next)>.8)g=spawnGroup(s)!;
  g.loves=['dolphin'];g.money=100;
  g.hunger=g.thirst=g.bladder=g.energy=100;
  g.members=[{kind:'adult',look:1}];
  const v=g.visit!;
  v.plan=350;
  return {...park,g,v};
}

test('a park guide listing is optional, reversible, and survives a scenario restart',()=>{
  const {s,b,promote}=outing();
  assert.equal(listings(s).length,0);
  assert.equal(s.preview({...promote,building:s.state.buildings.find(o=>o.def==='filtration_plant')!.id}).ok,false);
  must(s,promote);
  assert.equal(listings(s)[0].c.b.id,b.id);
  assert.ok(s.undo().ok);
  assert.equal(listings(s).length,0);
  assert.ok(s.redo().ok);
  assert.equal(listings(s).length,1);
  const reset=makePlan(s,{name:'On the program',staff:true,animals:true});
  assert.equal(listings(reset).length,1);
  must(s,{...promote,on:false});
  assert.equal(listings(s).length,0);
});

test('families check capacity, walking time, comfort, closing time and affordability before setting out',()=>{
  const {s,b,g,v}=fans();
  const entries=listings(s),bound=new Map<number,number>();
  const choose=(speed=.25)=>guidePick(s,g,v,entries,bound,speed,1300);
  assert.equal(choose()?.c.b,b);
  assert.equal(choose(.04),undefined);
  bound.set(b.id,entries[0].c.def.capacity!);
  assert.equal(choose(),undefined);
  bound.clear();g.thirst=15;
  assert.equal(choose(),undefined);
  g.thirst=80;
  assert.equal(guidePick(s,g,v,entries,bound,.25,370),undefined);
  v.plan=350;g.money=0;
  assert.equal(choose(),undefined);
  assert.equal(b.used,0);
});

test('a published show attracts a real walk before doors open and a saved party turns back if the time changes',()=>{
  const {s,g,b,v,next,program}=fans();
  decide(s,g,v);
  assert.equal(g.state,'walk');
  assert.equal(g.goal.id,b.id);
  assert.equal(v.appointment,next);
  assert.ok(g.path.length>10&&v.plan>350);
  assert.equal(b.show!.tank,0);
  const start=g.path.length;
  while(g.path.length>start/2&&s.state.tick<next-EVENT_LEAD-1)s.step();
  assert.ok(g.path.length>0&&g.path.length<=Math.ceil(start/2)+1);
  assert.ok(!b.show!.tank);
  const copy=loadSim(saveSim(s)),guest=copy.state.guests.find(q=>q.id===g.id)!;
  assert.equal(guest.visit!.appointment,next);
  must(copy,{type:'eventDates',dates:[{building:b.id,next:470}]});
  copy.step();
  assert.equal(guest.visit!.appointment,undefined);
  assert.notEqual(guest.goal.id,b.id);
  assert.equal(copy.d.byId.building(b.id)!.used,0);
  for(;s.state.tick<next;)s.step();
  assert.equal(g.state,'use');
  assert.equal(v.appointment,undefined);
  assert.equal(v.ticket?.start,next);
  assert.equal(v.aisle?.venue,b.id);
  const called=loadSim(saveSim(s)),closed=called.d.byId.building(b.id)!;
  closed.open=false;
  called.step();
  const group=called.state.guests.find(q=>q.id===g.id)!;
  assert.equal(group.visit?.ticket,undefined);
  assert.ok(group.visit?.aisle?.leaving);
  assert.equal(closed.used,0);
  for(let i=0;i<=STAIRS;i++)called.step();
  assert.equal(group.visit?.aisle,undefined);
  assert.equal(b.used,0);
  while(s.state.tick<next+runTime(program)+6)s.step();
  assert.ok(b.used>0);
  assert.equal(v.ticket,undefined);
  assert.ok(v.aisle?.leaving);
  const onSteps=loadSim(saveSim(s)),party=onSteps.state.guests.find(q=>q.id===g.id)!;
  assert.deepEqual(party.visit!.aisle,v.aisle);
  for(let i=0;i<=STAIRS;i++)onSteps.step();
  assert.equal(party.visit!.aisle,undefined);
  assert.ok(next>EVENT_LEAD);
});

test('a listed talk brings its guide around an aquarium before the public invitation starts',async()=>{
  const s=loadSim(await openStore().unpack(tide));
  const [b]=stations(s),door=doorTile(s,b),id=nearestExhibit(s,b);
  const guide=s.state.staff.find(p=>p.role==='educator'&&p.assigned.includes(id))!;
  const w=s.state.world.w;
  const way=route(s,door,entranceTile(s))!;
  const from=way.find(t=>{
    const n=groundRoute(s,t,door,true)?.length??0;
    return n>=32&&n<=36;
  })!;
  assert.ok(from&&b.inGuide);
  for(const p of s.state.staff)if(p.role==='educator'&&p!==guide&&!p.assigned.length)
    p.assigned=[nearestExhibit(s,stations(s)[1])];
  const start=220;
  must(s,{type:'eventDates',dates:[{building:b.id,next:start}]});
  guide.x=from%w+.5;guide.y=Math.floor(from/w)+.5;
  guide.state='idle';guide.until=start;guide.path=[];
  for(;s.state.tick<start-EVENT_LEAD-1;)s.step();
  assert.deepEqual(guide.task,{type:'talk',id,tile:door});
  assert.equal(b.feeding!.guide,0);
  assert.equal(guide.state,'walk');
  for(;s.state.tick<start;)s.step();
  assert.equal(b.feeding!.guide,guide.id);
  assert.ok(b.feeding!.until>start);
});
