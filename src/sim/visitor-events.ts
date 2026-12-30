// Running shows and talks that have called an audience keep their seats.
// The calendar only moves future sessions. Opening a calendar is read-only.
import { EVENT_LEAD, validDelay, type Booking } from '../core/events.ts';
import { runTime } from '../core/marine.ts';
import { tx, ty } from '../core/grid.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH, type Building, type Sim } from '../core/types.ts';
import { deckSite } from './browse-deck.ts';
import { feedingLength, nearestExhibit, program, stations } from './feedings.ts';
import { connected, doorTile } from './paths.ts';
import { EVERY, LENGTH, monthlySlot, moveShow, nextShow, stageFor, stadiums } from './shows.ts';
import { hireStaff } from './staff.ts';

export function locked(b:Building){
  if(b.def==='encounter'){
    if(b.feeding?.until)return 'A talk is in progress.';
    if(b.feeding?.guide)return 'Your guide has already invited guests.';
  }else{
    if(b.show?.until)return 'A show is in progress.';
    if(b.show?.tank||b.show?.called)return 'The audience is gathering.';
    if(b.program?.days===0)return 'This show runs on demand. Change the show schedule to set a date.';
  }
  if(!b.open)return 'Open the building to set a date.';
  return '';
}

/** Preserve the rest promised after a show. Familiar automatic shows have
 * their own ten-day cycle. A custom program specifies a post-show break. */
export function earliest(s:Sim,b:Building){
  const first=s.state.tick+EVENT_LEAD;
  if(b.def!=='show_stadium'||!b.show?.ended)return first;
  if(b.program?.days==='monthly')return Math.max(first,b.show.ended+8*TICKS_PER_DAY);
  return Math.max(first,b.program?b.show.ended+b.program.days*TICKS_PER_DAY:(b.show.last??0)+EVERY);
}

export function bookEvents(s:Sim,dates:Booking[]){
  const now=s.state.tick;
  if(!Array.isArray(dates)||!dates.length||dates.length>s.state.buildings.length)return 'Choose some dates.';
  const edits=new Map<Building,number>();
  for(const q of dates){
    const b=q&&s.d.byId.building(q.building);
    if(!b||b.def!=='encounter'&&b.def!=='show_stadium'||edits.has(b))return 'Choose each feeding talk or show once.';
    const reason=locked(b);
    if(reason)return reason;
    if(!Number.isSafeInteger(q.next)||!validDelay(q.next-now))return 'Allow time to gather guests and choose a date within 60 days.';
    if(q.next<earliest(s,b))return 'Give the performers their rest between shows.';
    edits.set(b,q.next);
  }
  return ()=>{
    for(const [b,next] of edits){
      b.eventDelay=next-now;
      if(b.def==='encounter'){
        const f=program(s,b);
        f.next=next;f.exhibit=0;f.tile=-1;
      }else moveShow(b,next);
    }
  };
}

export function staffTalk(s:Sim,building:number,staff:number){
  const b=s.d.byId.building(building);
  if(!b||b.def!=='encounter')return 'Choose a feeding talk.';
  const tile=doorTile(s,b),id=nearestExhibit(s,b,tile);
  if(!id)return 'Connect this talk to a viewing spot within five path tiles.';
  const p=s.d.byId.staff(staff);
  if(staff!==0&&(!p||p.role!=='educator'))return 'Select a tour guide.';
  if(p?.assigned.includes(id))return 'This guide already covers the exhibit.';
  return ()=>{
    const w=s.state.world;
    const who=p??hireStaff(s,'educator',tx(w,tile),ty(w,tile));
    who.assigned.push(id);
    if(who.state==='idle')who.until=s.state.tick;
    return [who.id];
  };
}

export function events(s:Sim){
  const now=s.state.tick,staff=s.state.staff.filter(p=>p.role==='educator');
  return [...stations(s),...stadiums(s)].map(b=>{
    const talk=b.def==='encounter',f=b.feeding,w=b.show,venue=talk?f:w;
    const door=doorTile(s,b),away=door<0||!connected(s,door);
    const home=talk?s.d.byId.exhibit(nearestExhibit(s,b,door)):stageFor(s,b);
    const guides=talk&&home?staff.filter(p=>!p.assigned.length||p.assigned.includes(home.id)):[];
    const local=guides.filter(p=>p.assigned.length);
    const guide=f?.guide?s.d.byId.staff(f.guide):undefined;
    const days=talk?f?.days??14:b.program?.days;
    const until=venue?.until??0;
    const next=talk?f?.next??now+(b.eventDelay??EVENT_LEAD):nextShow(s,b);
    const length=talk?feedingLength(b):b.program?runTime(b.program):LENGTH;
    const interval=days==='monthly'?TICKS_PER_MONTH:talk?(days??14)*TICKS_PER_DAY:days===undefined?EVERY:days?length+days*TICKS_PER_DAY:0;
    const issue=!b.open?'Closed':away?'No path to entrance':!home?talk?f?.deck?deckSite(s,b).issue:'Needs a viewing spot':'Needs a cast and tank':
      talk&&!guides.length?'Needs a guide':'';
    return {b,talk,door,home,guides,local,guide,days,until,next,length,interval,issue,
      locked:locked(b),earliest:earliest(s,b),sessions:venue?.sessions??0,
      announced:!!(guide||w?.tank),last:venue?.last??0};
  }).sort((a,b)=>Number(!a.next)-Number(!b.next)||a.next-b.next||a.b.id-b.b.id);
}
export type ParkEvent=ReturnType<typeof events>[number];
export interface Session {start:number;end:number;event:ParkEvent}

export function sessions(q:ParkEvent,now:number,start=q.next,horizon=TICKS_PER_MONTH){
  const out:Session[]=[];
  if(!start||!q.b.open)return out;
  const missed=q.interval>0?Math.max(0,Math.floor((now-start)/q.interval)):0;
  const first=start+missed*q.interval;
  for(let t=first;t<now+horizon;){
    const current=t===q.next,show=current?q.b.show:undefined;
    const length=show?.tank?(show.bill?runTime(show.bill):LENGTH):q.length;
    const end=current&&q.until?q.until:t+length;
    if(end>now)out.push({start:t,end,event:q});
    if(!q.interval)break;
    // An edit during a live show changes its next interval, never its finale.
    if(q.days==='monthly')t=monthlySlot(t,end,show?.reserved);
    else t+=!q.talk&&q.days&&show?.tank?end-t+q.days*TICKS_PER_DAY:q.interval;
  }
  return out;
}

/** Count the number of pairs in progress at once. Keep the same timeline
 * for the preview and the explanation in the event list. */
export function calendar(list:ParkEvent[],now:number,dates:Booking[]=[]){
  const edited=new Map(dates.map(({building,next})=>[building,next]));
  const month=list.flatMap(q=>sessions(q,now,edited.get(q.b.id))).sort((a,b)=>a.start-b.start);
  const active:Session[]=[],overlaps=new Map<Session,ParkEvent>();
  let conflicts=0;
  for(const slot of month){
    for(let i=active.length-1;i>=0;i--)if(active[i].end<=slot.start)active.splice(i,1);
    if(active.length){
      conflicts+=active.length;
      overlaps.set(slot,active[0].event);
      if(active.length===1)overlaps.set(active[0],slot.event);
    }
    active.push(slot);
  }
  return {month,conflicts,overlaps};
}

/** Spread unannounced talks around the shows for the coming month. A
 * half-day grid makes even spacing possible for four 3½-day talks in a
 * fortnight. Score the entire recurring series, using a small preference
 * for its original date when two arrangements cost the same. */
export function spreadTalks(list:ParkEvent[],now:number):Booking[]{
  const movable=list.filter(q=>q.talk&&!q.locked&&!q.issue&&q.next<now+TICKS_PER_MONTH);
  if(!movable.length)return [];
  const unit=TICKS_PER_DAY/2,span=2*TICKS_PER_MONTH;
  const load=new Float64Array(Math.ceil(span/unit));
  const heat=(q:ParkEvent,start:number,change=0)=>{
    let score=0,samples=0;
    for(const s of sessions(q,now,start,span)){
      const a=Math.max(0,Math.floor((s.start-now)/unit));
      const b=Math.min(load.length,Math.ceil((s.end-now)/unit));
      for(let i=a;i<b;i++){
        score+=load[i];samples++;
        load[i]+=change;
      }
    }
    return score/(samples||1);
  };
  const fixed=new Set(movable);
  for(const q of list)if(!fixed.has(q))heat(q,q.next,1);
  const dates=new Map<ParkEvent,number>();
  for(let pass=0;pass<3;pass++)for(const [i,q] of movable.entries()){
    const old=dates.get(q);
    if(old)heat(q,old,-1);
    const period=q.interval;
    const target=q.earliest+period*i/movable.length;
    let best=q.next,min=Infinity;
    for(let t=q.earliest;t<q.earliest+period&&t<now+TICKS_PER_MONTH;t+=unit){
      const cost=heat(q,t)+(.003*Math.abs(t-target)+.0003*Math.abs(t-q.next))/period;
      if(cost<min){min=cost;best=t;}
    }
    heat(q,best,1);dates.set(q,best);
  }
  const moves=[...dates].flatMap(([q,next])=>next===q.next?[]:[{building:q.b.id,next}]);
  // In an already busy zoo, leave things alone if the proposal cannot
  // reduce the clashes guests will see on this month's program.
  if(calendar(list,now,moves).conflicts>=calendar(list,now).conflicts)return [];
  return moves;
}
