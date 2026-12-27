import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENT_LEAD, MAX_DELAY } from '../src/core/events.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH, type Building } from '../src/core/types.ts';
import { debut, runTime } from '../src/core/marine.ts';
import pond from '../src/content/millpond.zoo.txt';
import { openStore } from '../src/saves.ts';
import { takeArea } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { nearestExhibit, stations } from '../src/sim/feedings.ts';
import { doorTile, viewSpotInfo } from '../src/sim/paths.ts';
import { makePlan } from '../src/sim/remix.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { earliest, events, spreadTalks, calendar, sessions } from '../src/sim/visitor-events.ts';
import { nextShow } from '../src/sim/shows.ts';
import { field, must } from './fixture-people.ts';
import { cove } from './show-ground.ts';

const millpond=async()=>loadSim(await openStore().unpack(pond));
const dates=(building:number,next:number)=>({type:'eventDates' as const,dates:[{building,next}]});
const schedule=(b:Building)=>b.eventDelay;

test('a month of talks is spaced around the guest calendar, applied atomically and carried into a scenario',async()=>{
  const s=await millpond();
  const talks=stations(s);
  const all={type:'eventDates' as const,dates:talks.map(b=>({building:b.id,next:160}))};
  must(s,all);
  const before=saveSim(s);
  const list=events(s);
  const proposal=spreadTalks(list,0);
  assert.equal(calendar(list,0).conflicts,12);
  assert.equal(calendar(list,0,proposal).conflicts,0);
  const change={type:'eventDates' as const,dates:proposal};
  assert.ok(s.preview(change).ok);
  const last=proposal.at(-1)!;
  for(const q of [last,{...last,building:-1},{...last,next:100.5},{...last,next:EVENT_LEAD-1},{...last,next:MAX_DELAY+1}]){
    const edits=q===last?[...proposal,last]:[...proposal.slice(0,-1),q];
    assert.equal(s.apply({...change,dates:edits}).ok,false);
  }
  assert.equal(saveSim(s),before);
  must(s,change);
  const offsets=talks.map(schedule);
  assert.equal(new Set(offsets).size,4);
  assert.equal(spreadTalks(events(s),0).length,0);
  for(let i=0;i<426;i++)s.step();
  for(const b of talks)assert.ok(b.feeding!.sessions);
  const copy=makePlan(s,{name:'Waterside',staff:true,animals:true});
  assert.deepEqual(stations(copy).map(b=>b.feeding!.next),offsets);
  for(const b of stations(copy))assert.equal(b.feeding!.sessions,0);
});

test('a booking and its audience survive saving and cannot be moved during assembly or the show',()=>{
  const {s,b,e}=cove();
  const p={...debut(),days:8 as const,tank:e.id};
  must(s,{type:'marineProgram',building:b.id,program:p});
  const start=236;
  must(s,dates(b.id,start));
  const event=events(s)[0],slots=sessions(event,0);
  assert.equal(event.next,start);
  assert.equal(slots[0].end,start+runTime(p));
  assert.equal(slots[1].start,slots[0].end+8*TICKS_PER_DAY);
  while(s.state.tick<start-EVENT_LEAD)s.step();
  assert.ok(b.show?.tank);
  assert.ok(!s.preview(dates(b.id,start+20)).ok);
  while(s.state.tick<start+10)s.step();
  const copy=loadSim(saveSim(s)),theatre=copy.d.byId.building(b.id)!;
  assert.equal(nextShow(copy,theatre),start);
  assert.deepEqual(theatre.show,b.show);
  assert.equal(copy.apply(dates(b.id,start+250)).ok,false);
  while(copy.state.tick<slots[0].end)copy.step();
  assert.equal(theatre.show!.sessions,1);
  assert.equal(nextShow(copy,theatre),slots[1].start);
  assert.equal(earliest(copy,theatre),slots[1].start);
  assert.ok(!copy.preview(dates(b.id,slots[1].start-1)).ok);
  must(copy,dates(b.id,slots[1].start+20));
  const reset=makePlan(copy,{name:'Afternoon',staff:true,animals:true});
  const fresh=reset.d.byId.building(b.id)!;
  assert.equal(nextShow(reset,fresh),8*TICKS_PER_DAY+20);
  assert.ok(!fresh.show?.tank&&!fresh.show?.sessions);
});

test('staffing a talk uses the real viewing route and keeps earlier assignments',async()=>{
  const s=await millpond(),[a,b]=stations(s),id=nearestExhibit(s,a),other=nearestExhibit(s,b);
  const guide=s.state.staff.find(p=>p.role==='educator'&&p.assigned.includes(id))!;
  const count=s.state.staff.length;
  const cmd={type:'staffTalk' as const,building:b.id,staff:guide.id};
  assert.ok(!s.preview({...cmd,staff:s.state.staff.find(p=>p.role==='keeper')!.id}).ok);
  must(s,cmd);
  assert.deepEqual(guide.assigned,[id,other]);
  assert.ok(!s.apply(cmd).ok);
  const hire={...cmd,staff:0};
  assert.ok(s.preview(hire).ok);assert.equal(s.state.staff.length,count);
  must(s,hire);assert.equal(s.state.staff.length,count+1);
  assert.deepEqual(s.state.staff.at(-1)!.assigned,[other]);
  assert.equal(s.state.staff.at(-1)!.role,'educator');
  const old=a.feeding!.next;
  for(let i=0;i<old-5;i++)s.step();
  assert.ok(a.feeding!.guide);
  assert.ok(!s.apply(dates(a.id,old+250)).ok);
  assert.equal(a.feeding!.next,old);
});

test('portable drawings retain the chosen start and talk interval but leave session data behind',async()=>{
  const zoo=await millpond(),{s,b}=cove();
  for(const [sim,venue] of [[zoo,stations(zoo)[0]],[s,b]] as const){
    if(venue===b)must(s,{type:'marineProgram',building:b.id,program:{...debut(),days:'monthly'}});
    must(sim,dates(venue.id,181));
    must(sim,{type:'featureEvent',building:venue.id,on:true});
    if(venue.def==='encounter')must(sim,{type:'talkInterval',building:venue.id,days:30});
    const area=takeArea(sim,{x:venue.x,y:venue.y,w:venue===b?5:2,h:venue===b?3:2});
    if(typeof area==='string')throw Error(area);
    const print=readPrintCode(printCode(area.print));
    if(typeof print==='string')throw Error(print);
    const target=field({freeBuild:true});
    for(let t=0;t<25;t++)target.step();
    must(target,{type:'stamp',x:10,y:10,rot:2,print});
    const fresh=target.state.buildings.find(q=>q.def===venue.def)!;
    assert.equal(fresh.eventDelay,181);
    assert.equal(fresh.inGuide,true);
    if(venue.def==='encounter')assert.deepEqual([fresh.feeding!.next,fresh.feeding!.days],[206,30]);
    else {
      assert.equal(nextShow(target,fresh),206);
      assert.equal(fresh.program!.days,'monthly');
    }
  }
});

test('a roaming guide walks from the rail to the advertised talk and stays with that audience',async()=>{
  const s=await millpond(),[b]=stations(s),id=nearestExhibit(s,b),door=doorTile(s,b);
  const guide=s.state.staff.find(p=>p.role==='educator'&&p.assigned.includes(id))!;
  const tile=viewSpotInfo(s,id).find(v=>v.tile!==door)!.tile,w=s.state.world.w;
  const start=EVENT_LEAD;
  must(s,dates(b.id,start));
  guide.assigned=[];
  const x=guide.x=tile%w+.5,y=guide.y=Math.floor(tile/w)+.5;
  guide.path=[];guide.state='work';guide.until=start+20;
  guide.task={type:'talk',id,tile};
  s.step();
  assert.deepEqual(guide.task,{type:'talk',id,tile:door});
  assert.equal(guide.state,'walk');
  assert.ok(Math.hypot(x-guide.x,y-guide.y)<.25);
  for(;s.state.tick<start;)s.step();
  for(let t=0;t<70;t++){
    assert.equal(b.feeding!.guide,guide.id);
    s.step();
  }
  assert.equal(b.feeding!.sessions,1);
});

test('a monthly show holds its date through a closure, changing acts and a scenario restart',()=>{
  const {s,b,e}=cove(),start=225,month=TICKS_PER_MONTH;
  const p={...debut(),days:'monthly' as const,tank:e.id};
  must(s,{type:'marineProgram',building:b.id,program:p});
  must(s,dates(b.id,start));
  const datesOf=(n:number)=>sessions(events(s)[0],s.state.tick,undefined,n*month);
  assert.deepEqual(datesOf(3).map(q=>q.start),[start,start+month,start+month*2]);
  b.open=false;
  while(s.state.tick<start)s.step();
  b.open=true;
  assert.equal(nextShow(s,b),start+month);
  while(s.state.tick<start+month-EVENT_LEAD)s.step();
  assert.equal(b.show?.tank,e.id);
  must(s,{type:'marineProgram',building:b.id,program:{...p,acts:['roll']}});
  const [first,second]=datesOf(2);
  assert.equal(first.end,first.start+runTime(p));
  assert.equal(second.end,second.start+runTime(b.program!));
  while(s.state.tick<first.end)s.step();
  assert.equal(b.show?.sessions,1);
  assert.equal(nextShow(s,b),second.start);
  assert.ok(!s.preview(dates(b.id,first.end+8*TICKS_PER_DAY-1)).ok);
  const reset=makePlan(s,{name:'Monthly specials',staff:true,animals:true});
  assert.equal(events(reset)[0].interval,month);
  assert.equal(events(reset)[0].next,start);
});

test('calling an extra performance preserves the regular monthly booking after reload',()=>{
  for(const regular of [225,520]){
    const {s,b}=cove();
    const p={...debut(),days:'monthly' as const};
    must(s,{type:'marineProgram',building:b.id,program:p});
    must(s,dates(b.id,regular));
    must(s,{type:'callShow',building:b.id});
    const copy=loadSim(saveSim(s)),theatre=copy.d.byId.building(b.id)!;
    const [one,another]=sessions(events(copy)[0],0,undefined,2*TICKS_PER_MONTH);
    assert.equal(one.start,EVENT_LEAD);
    assert.equal(another.start,regular===225?regular+TICKS_PER_MONTH:regular);
    while(copy.state.tick<one.end)copy.step();
    assert.equal(theatre.show!.sessions,1);
    assert.equal(nextShow(copy,theatre),another.start);
    assert.equal(theatre.show!.reserved,undefined);
  }
});
