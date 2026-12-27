import { roomInStands } from './show-seats.ts';
// A program at the entrance gives families time to plan for a distant
// performance. The invitation is provisional. People still have to get
// there, find the guide and see the performance before it counts.
import { runTime } from '../core/marine.ts';
import { hash2 } from '../core/rng.ts';
import type { GuestGroup, Sim } from '../core/types.ts';
import { FEEDING_LENGTH, nearestExhibit, stations } from './feedings.ts';
import { shuns, type Visit } from './guest-memory.ts';
import { services, type Service } from './guest-services.ts';
import { entranceTile, pathDistance } from './paths.ts';
import { LENGTH, nextShow, stadiums, stageFor } from './shows.ts';

interface Listing { c:Service; next:number; end:number; home:number; talk:boolean; exhibit:number }

/** Read this once per tick, only when someone needs a plan. */
export function listings(s:Sim) {
  const list:Listing[]=[];
  for(const b of [...stations(s),...stadiums(s)]) {
    if(!b.inGuide||!b.open)continue;
    const talk=b.def==='encounter',next=talk?b.feeding?.next:nextShow(s,b);
    if(!next||next<s.state.tick||next>s.state.tick+560)continue;
    const c=services(s).byId.get(b.id);
    if(!c||c.door<0)continue;
    const home=pathDistance(s,c.door,entranceTile(s));
    if(!Number.isFinite(home))continue;
    const exhibit=talk?nearestExhibit(s,b,c.door):stageFor(s,b)?.id;
    if(!exhibit||s.d.byId.exhibit(exhibit)?.viewPlan?.pace==='pause')continue;
    if(talk&&!s.state.staff.some(p=>p.role==='educator'&&(!p.assigned.length||p.assigned.includes(exhibit))))continue;
    const p=b.show?.tank?b.show.bill:b.program;
    const end=next+(talk?FEEDING_LENGTH:p?runTime(p):LENGTH);
    list.push({c,next,end,home,talk,exhibit});
  }
  return list;
}

/** A day out can stretch for a particular event, but a long walk still
 * needs enough daylight, energy, money and time for everyone to get back. */
export function guidePick(s:Sim,g:GuestGroup,v:Visit,guide:Listing[],bound:Map<number,number>,speed:number,lastCall:number){
  let pick:{c:Service;next:number;plan:number;score:number}|undefined;
  const now=s.state.tick;
  for(const {c,next,end,home,talk,exhibit} of guide){
    const {b,def}=c;
    if(shuns(s,v,b.id)||b.price*g.members.length>g.money)continue;
    if(c.serving.length+c.waiting.length+(bound.get(b.id)??0)>=(def.capacity??1))continue;
    const fan=s.d.animalsIn(exhibit).some(a=>g.loves.includes(a.species));
    const interest=hash2(g.id,b.id,next);
    if(interest>(fan?.85:talk?.26:.2))continue;
    const steps=pathDistance(s,v.at,c.door);
    const trip=Math.ceil(steps/speed),early=next-now-trip;
    if(early<0||early>(talk?60:86))continue;
    const time=end-now;
    if(g.energy<14+.1*trip+.04*(time-trip)||g.hunger<13+.06*time||
       g.bladder<13+.05*time||g.thirst+(v.bottle??0)<14+.075*time)continue;
    const plan=Math.ceil(end+home/speed+65);
    if(plan>Math.min(v.plan+(fan?425:310),g.arrived+lastCall))continue;
    if(!talk&&!roomInStands(s,b.id,g.members.length))continue;
    const score=(fan?150:0)-early-steps*.3-interest*80;
    if(!pick||score>pick.score)pick={c,next,plan:Math.max(v.plan,plan),score};
  }
  return pick;
}

/** Don't spend a long walk on a cancelled or rescheduled event. The
 * ordinary service check still controls seating and ticket collection. */
export function stillGoing(s:Sim,g:GuestGroup,start:number){
  const b=s.d.byId.building(g.goal.id);
  return b?.open&&(b.def==='encounter'?b.feeding?.next===start:nextShow(s,b)===start);
}

