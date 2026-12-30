import type { Exhibit, Sim } from '../core/types.ts';
import { MAX_TRAIL_STOPS } from '../core/trails.ts';
import { entranceTile, field, FAR, pathDistance, route, transfer } from './paths.ts';
import { guestViews } from './visiting.ts';
import { closingTime } from './park-reach.ts';

// Nominal walking pace. A child, a tired guest or a busy platform can
// stretch a visit. A stop includes some time for a rest or snack.
export const WALK=.25, LAST_CALL=1300, STOP=90;
export type StopIssue='Missing exhibit'|'No viewing path'|'No residents'|'Visits paused';
export interface TrailStop {
  id:number;e?:Exhibit;tile:number;rooms:number;issue?:StopIssue;
}

/** One good reference rail per stop. Prefer the advertised side and
 * break near ties in favour of a shorter trip from the entrance. */
export function trailStop(s:Sim,id:number):TrailStop{
  const e=s.d.byId.exhibit(id);
  if(!e)return {id,tile:-1,rooms:0,issue:'Missing exhibit'};
  const home=field(s,entranceTile(s)),views=guestViews(s,e);
  let tile=-1,best=-Infinity;
  for(const v of views){
    const score=v.quality+((v.inside?e.viewPlan?.inside:e.viewPlan?.side===v.side) ? .34:0)-Math.min(.135,.004*home[v.tile]);
    if(score>best){tile=v.tile;best=score;}
  }
  const issue=tile<0?'No viewing path':e.viewPlan?.pace==='pause'?'Visits paused':!s.d.animalsIn(id).length?'No residents':undefined;
  return {id,e,tile,rooms:views.length,issue};
}
export function tripLength(s:Sim,stops:readonly TrailStop[]){
  const gate=entranceTile(s);
  let from=gate,cost=0;
  for(const q of stops){
    if(q.tile<0)return Infinity;
    cost+=pathDistance(s,from,q.tile);from=q.tile;
  }
  return cost+pathDistance(s,from,gate);
}
export const trailTime=(cost:number,n:number,speed=WALK)=>Math.ceil(cost/speed+n*STOP);

/** All legs, including the way back to the gate. No straight line across
 * a missing path. Transfers have their timetable cost, not map length. */
export function traceTrail(s:Sim,stops:readonly TrailStop[]){
  const gate=entranceTile(s);
  let from=gate,walk=0,rides=0,cost=0;
  const legs=[...stops.map(q=>q.tile),gate].map(tile=>{
    const path=from>=0&&tile>=0?route(s,from,tile):null;
    const steps=path?pathDistance(s,from,tile):Infinity;
    const start=from,points=path?[start,...path]:[];
    for(const p of path??[]){
      if(transfer(s,from,p))rides++;else walk++;
      from=p;
    }
    from=tile;cost+=steps;
    return {points,steps};
  });
  const ticks=trailTime(cost,stops.length);
  return {legs,walk,rides,cost,ticks,ready:stops.length>=2&&stops.every(q=>!q.issue)&&ticks<=closingTime(s)};
}

/** Shortest closed tour through these rails, starting and ending at
 * the gate. At ten stops there are only 5,120 non-empty states. */
export function shortestTrail(s:Sim,stops:readonly TrailStop[]){
  const n=stops.length;
  if(n>MAX_TRAIL_STOPS||n<2||stops.some(q=>q.tile<0))return;
  const rails=stops.map(q=>q.tile), gate=entranceTile(s);
  const dist=rails.map(from=>rails.map(to=>pathDistance(s,from,to)));
  const count=1<<n,cost=new Float64Array(count*n).fill(Infinity),prev=new Int8Array(count*n).fill(-1);
  for(let i=0;i<n;i++)cost[(1<<i)*n+i]=pathDistance(s,gate,rails[i]);
  for(let mask=1;mask<count;mask++)for(let i=0;i<n;i++){
    const total=cost[mask*n+i];
    if(!Number.isFinite(total))continue;
    for(let j=0;j<n;j++)if(!(mask&(1<<j))){
      const k=(mask|(1<<j))*n+j,value=total+dist[i][j];
      if(value<cost[k]){cost[k]=value;prev[k]=i;}
    }
  }
  let mask=count-1,last=-1,min=tripLength(s,stops);
  for(let i=n-1;i>=0;i--){
    const value=cost[mask*n+i]+pathDistance(s,rails[i],gate);
    if(value<min){min=value;last=i;}
  }
  if(last<0)return;
  const ids:number[]=[];
  while(last>=0){
    ids.push(stops[last].id);
    const before=prev[mask*n+last];mask^=1<<last;last=before;
  }
  return {stops:ids.reverse(),cost:min};
}

/** Build a short introduction, preferring the less congested exhibits.
 * A selected first stop anchors the walk in a particular part of town. */
export function suggestTrail(s:Sim,available:TrailStop[],count:number,first?:number){
  const start=first&&available.find(q=>q.id===first&&!q.issue);
  const chosen:TrailStop[]=start?[start]:[], gate=entranceTile(s);
  const pressure=new Map<number,number>();
  for(const g of s.state.guests)if(g.goal.type==='exhibit')pressure.set(g.goal.id,(pressure.get(g.goal.id)??0)+1);
  const home=field(s,gate),close=closingTime(s);
  let cost=start?home[start.tile]:0;
  while(chosen.length<Math.min(count,MAX_TRAIL_STOPS)){
    const walk=field(s,chosen.at(-1)?.tile??gate);
    let pick:TrailStop|undefined,score=Infinity;
    for(const q of available){
      if(q.issue||chosen.includes(q)||walk[q.tile]===FAR||q.e?.viewPlan?.pace==='quiet'&&pressure.get(q.id))continue;
      const trip=cost+walk[q.tile]+home[q.tile];
      if(trailTime(trip,chosen.length+1)>close)continue;
      const value=walk[q.tile]+home[q.tile]*.08+10*(pressure.get(q.id)??0)/Math.max(1,q.rooms);
      if(value<score){pick=q;score=value;}
    }
    if(!pick)break;
    chosen.push(pick);cost+=walk[pick.tile];
  }
  return !start&&shortestTrail(s,chosen)?.stops||chosen.map(x=>x.id);
}
