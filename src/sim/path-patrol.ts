import { binRange } from './bin-reach.ts';
import type { Sim, Staff } from '../core/types.ts';
import { connected, pathRevision, stepOpen, walkable } from './paths.ts';

export const PATROL_LIMIT=8;
export const PATROL_REACH=[3,6,12];

type Patrol=NonNullable<Staff['patrol']>;

/** Maintenance walks the public paths between stops. A transfer at
 * a station cannot join otherwise separate rounds. The returned walk
 * omits the starting tile, just like the staff navigation system. */
export function pathWalk(s:Sim,start:number,end:number){
  if(!walkable(s,start)||!walkable(s,end))return;
  if(start===end)return [];
  const w=s.state.world.w,from=new Map([[start,-1]]);
  for(const t of from.keys()){
    for(const q of [t-w,t+1,t+w,t-1]){
      if(from.has(q)||!stepOpen(s,t,q))continue;
      from.set(q,t);
      if(q===end){
        const walk:number[]=[];
        for(let i=end;i!==start;i=from.get(i)!)walk.push(i);
        return walk.reverse();
      }
    }
  }
}

export function patrolLayout(s:Sim,stops:number[],reach:number){
  if(!Array.isArray(stops)||!stops.length||stops.length>PATROL_LIMIT||new Set(stops).size!==stops.length)
    return 'Pick up to '+PATROL_LIMIT+' different path tiles to patrol.';
  if(!PATROL_REACH.includes(reach))return 'Choose how far to clean on each side.';
  for(const [i,t] of stops.entries())if(!Number.isInteger(t)||!walkable(s,t)||!connected(s,t))
    return 'Connect stop '+(i+1)+' to the entrance or pick another path.';
  const w=s.state.world.w,legs:number[][]=[],zone=new Map<number,number>([[stops[0],0]]);
  let length=0;
  for(const [i,t] of stops.entries()){
    const j=(i+1)%stops.length,leg=pathWalk(s,t,stops[j]);
    if(!leg)return 'Connect stops '+(i+1)+' and '+(j+1)+' with a continuous walking path.';
    legs[j]=leg;length+=leg.length;
    for(const q of leg)zone.set(q,0);
  }
  for(const [t,d] of zone){
    if(d>=reach)continue;
    for(const q of [t-w,t+1,t+w,t-1])if(!zone.has(q)&&stepOpen(s,t,q))zone.set(q,d+1);
  }
  return {legs,zone,length};
}
export type PatrolRoute=Exclude<ReturnType<typeof patrolLayout>,string>;

const plans=new WeakMap<Patrol,{sim:Sim;rev:number;layout:ReturnType<typeof patrolLayout>}>();

/** An interrupted route returns to normal duties until the paths
 * reconnect. Retain the player's stops even through path demolition. */
export function patrolFor(s:Sim,p:Staff){
  const route=p.patrol;
  if(!route||p.role!=='groundskeeper')return;
  const rev=pathRevision(s);
  let cached=plans.get(route);
  if(!cached||cached.rev!==rev||cached.sim!==s){
    cached={sim:s,rev,layout:patrolLayout(s,route.stops,route.reach)};
    plans.set(route,cached);
  }
  if(typeof cached.layout!=='string')return cached.layout;
}

/** Connect busy paths and bins near the chosen stop in one short
 * circuit. Apply a discount where another worker already patrols. */
export function suggestPatrol(s:Sim,worker:Staff,origin:number,reach:number,load:Uint32Array){
  const stops=[origin],w=s.state.world;
  if(!walkable(s,origin)||!connected(s,origin))return [];
  const others=s.state.staff.flatMap(p=>p!==worker&&p.patrol?[patrolFor(s,p)?.zone]:[]);
  const radius=binRange(s,origin,24);
  const demand=new Map<number,number>();
  for(const t of radius.keys()){
    const b=s.d.byId.building(s.d.buildingAt[t]);
    const weight=1+Math.min(20,load[t])*.65+w.litter[t]*.21+(b?.def==='bin'?7+b.litterLoad*.18:0);
    demand.set(t,others.some(area=>area?.has(t))?weight*.23:weight);
  }
  for(let i=0;i<4;i++){
    const round=patrolLayout(s,stops,reach);
    if(typeof round==='string')break;
    const from=binRange(s,stops.at(-1)!,30);
    let best=-1,score=0;
    for(const [t,d] of from){
      if(!radius.has(t)||round.zone.has(t))continue;
      const length=round.length-round.legs[0].length+d+radius.get(t)!;
      if(length>68)continue;
      let value=0;
      for(const tile of binRange(s,t,Math.min(4,reach)).keys())
        if(!round.zone.has(tile))value+=demand.get(tile)??0;
      value/=1+(length-round.length)*.035;
      if(value>score){score=value;best=t;}
    }
    if(best<0)break;
    stops.push(best);
  }
  return stops;
}
