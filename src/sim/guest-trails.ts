import type { Exhibit, GuestGroup, Sim } from '../core/types.ts';
import { blankTrail, sameOrder, type Trail, type TrailCard, type TrailExit } from '../core/trails.ts';
import { hash2 } from '../core/rng.ts';
import { people } from './admissions.ts';
import { feel, type Visit } from './guest-memory.ts';
import { closingTime } from './park-reach.ts';
import { field, FAR } from './paths.ts';
import { guestViews } from './visiting.ts';
import { WALK, trailStop, trailTime, tripLength, type TrailStop } from './trail-planner.ts';

export const OFFER={quiet:.12,regular:.38,featured:.78,pause:0};
const crowded=(q:TrailStop,n:number)=>n>0&&(q.e?.viewPlan?.pace==='quiet'||n>=q.rooms*3);
const ledger=(t:Trail)=>t.current??=blankTrail(t.stops);
function report(s:Sim,card:TrailCard){
  const t=s.state.trails?.find(t=>t.id===card.id&&sameOrder(t.stops,card.stops));
  return t&&ledger(t);
}

/** Parties pick one card on admission. Exclude routes with broken
 * connections or empty stops. Let slower walkers take a shorter route.
 * No drawing from the zoo's random stream to read the board. */
export function offerTrail(s:Sim,g:GuestGroup,v:Visit,bound:ReadonlyMap<number,number>,pace:number){
  if(g.trail||!s.state.trails?.length)return;
  const places=new Map<number,TrailStop>();
  let pick:Trail|undefined,until=0,best=-Infinity;
  const close=closingTime(s);
  for(const t of s.state.trails){
    const draw=hash2(g.id,t.id,s.state.seed);
    if(draw>=OFFER[t.offer])continue;
    const stops:TrailStop[]=[];
    let loved=0,busy=0;
    for(const id of t.stops){
      let q=places.get(id);
      if(!q){q=trailStop(s,id);places.set(id,q);}
      const n=bound.get(id)??0;
      if(q.issue||!stops.length&&crowded(q,n))break;
      if(s.d.animalsIn(id).some(a=>g.loves.includes(a.species)))loved++;
      busy+=n/q.rooms;
      stops.push(q);
    }
    if(stops.length!==t.stops.length)continue;
    const cost=tripLength(s,stops);
    if(trailTime(cost,stops.length)>close)continue;
    const duration=trailTime(cost,stops.length,WALK*pace);
    if(duration>close)continue;
    const weight=draw/OFFER[t.offer]+.55*loved-.2*busy;
    // Reserve slack for a late train or a drink and a meal. Families
    // still respect closing time, budgets and unmet needs.
    const slack=Math.min(350,55+stops.length*44);
    if(weight>best){pick=t;best=weight;until=g.arrived+Math.min(close,duration+slack);}
  }
  if(!pick)return;
  const {id,name,color,stops}=pick;
  g.trail={id,name,color,stops:stops.slice(),state:'active',next:0,marks:0};
  v.plan=Math.max(v.plan,until);
  ledger(pick).joined+=people(g);
}

export function endTrail(s:Sim,g:GuestGroup,why:TrailExit){
  const c=g.trail;
  if(c?.state!=='active')return;
  c.state=why==='busy'||why==='closed'||why==='cut'?why:'left';
  const r=report(s,c);
  if(r){
    r[c.state]+=people(g);
    const reasons:Partial<Record<TrailExit,number>>=r.stops[c.next].loss??={};
    reasons[why]=(reasons[why]??0)+people(g);
  }
}

/** At a junction consider the next exhibit too. Only move the party's
 * preferred spot if the view is comparable and it saves a real detour.
 * A keeper's explicit viewing side takes priority. The regular reservation
 * code still checks crowding and the position of the animals. */
export function onwardRail(s:Sim,e:Exhibit,marked:number,from:number,next?:number){
  if(!next||e.viewPlan?.side!==undefined||e.viewPlan?.inside)return marked;
  const destination=trailStop(s,next);
  if(destination.issue)return marked;
  const views=guestViews(s,e);
  const original=views.find(p=>p.tile===marked);
  if(!original)return marked;
  const approach=field(s,from),onward=field(s,destination.tile);
  if(approach[marked]===FAR||onward[marked]===FAR)return marked;
  let best=marked,score=approach[marked]+onward[marked]-3;
  for(const p of views){
    if(p.quality<original.quality*.85||approach[p.tile]===FAR||onward[p.tile]===FAR)continue;
    const cost=approach[p.tile]+onward[p.tile]+Math.max(0,original.quality-p.quality)*24;
    if(cost<score){best=p.tile;score=cost;}
  }
  return best;
}

export function followTrail(s:Sim,g:GuestGroup,bound:ReadonlyMap<number,number>,aim:(e:Exhibit,rail:number)=>boolean){
  const c=g.trail;
  if(c?.state!=='active')return false;
  const q=trailStop(s,c.stops[c.next]);
  if(!q.e||q.issue)endTrail(s,g,q.issue==='No viewing path'?'cut':'closed');
  else if(!crowded(q,bound.get(q.id)??0)&&aim(q.e,onwardRail(s,q.e,q.tile,g.visit?.at??q.tile,c.stops[c.next+1])))return true;
  else endTrail(s,g,'busy');
  return false;
}

function onCard(g:GuestGroup,id:number){
  const c=g.trail;
  return c?.state==='active'&&c.stops[c.next]===id?c:undefined;
}

export function atTrailStop(s:Sim,g:GuestGroup,id:number){
  const c=onCard(g,id);
  if(!c)return;
  const row=report(s,c)?.stops[c.next];
  if(row)row.arrived+=people(g);
}

/** A walk to the rail does not earn a stamp. Only a completed viewing
 * with an actual sighting does, even when the next stop shares the rail. */
export function markTrail(s:Sim,g:GuestGroup,id:number,saw:boolean){
  const c=onCard(g,id);
  if(!c)return;
  const r=report(s,c),n=people(g),i=c.next++;
  if(saw)c.marks|=1<<i;
  if(r){
    r.stops[i].watched+=n;
    if(saw)r.stops[i].seen+=n;
  }
  if(c.next<c.stops.length)return;
  c.state='done';
  const full=c.marks===(1<<c.next)-1;
  if(r){r.finished+=n;if(full)r.allSeen+=n;}
  if(full){
    const counters=s.state.counters;
    counters.trailPassports=(counters.trailPassports??0)+n;
    feel(g,4);g.learning=Math.min(100,g.learning+5);
  }
}
