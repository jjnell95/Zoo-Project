import { platforms } from './guest-queues.ts';
import { deckLimit } from './browse-deck.ts';
import { BUILDINGS } from '../content/index.ts';
import type { GuestGroup, GuestNeed, Sim } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { people, visitorMood, watching } from './admissions.ts';
import { ACT_ON } from './guest-memory.ts';
import { lineLimit, SERVICE_REACH, serves, services, type Service } from './guest-services.ts';
import { roomInStands } from './show-seats.ts';
import { FAR, entranceTile, nearestPath, serviceField, walkable } from './paths.ts';

export const needs=['hunger','thirst','bladder','energy'] as const;
// A remaining gap must never be advertised as complete coverage.
export const coveragePercent=(covered:number,total:number)=>total?Math.floor(100*covered/total):0;
export const NEARBY=16; // short walk on the guest network
export interface Desk {
  service:Service;
  coming:number;using:number;waiting:number;
  parties:number;queue:number;due:number;
  wait:number; // ticks already spent in line by the longest waiting party
  isolated:boolean;busy:boolean;
}
export interface Issue {
  group:GuestGroup;
  at:number;
  size:number;
  missed:boolean;
  seeking:boolean;
  distance:number;
}
export interface Provision {
  need:GuestNeed;
  accessible:Desk[];
  distance:Uint16Array;
  guests:Issue[];
  needing:number;
  seeking:number;
  missed:number;
  longWalk:number;
  covered:number;
  farthest:number;
}
const amount=(list:readonly GuestGroup[])=>list.reduce((n,g)=>n+people(g),0);
function position(s:Sim,g:GuestGroup){
  const at=g.visit?.at??-1;
  return walkable(s,at)?at:nearestPath(s,g.x,g.y);
}
export const serviceCapacity=(c:Service)=>deckLimit(c.b,c.def.capacity??1);
export const queueLimit=(c:Service)=>c.b.feeding?.deck?0:lineLimit(c);
export function desks(s:Sim,gate=serviceField(s,[entranceTile(s)])){
  const desks=new Map<number,Desk>();
  // Build from saved guest activities, including any that have not yet
  // been ticked on a freshly loaded or paused park.
  for(const service of services(s).list){
    desks.set(service.b.id,{service,coming:0,using:0,waiting:0,wait:0,parties:0,queue:0,due:0,
      isolated:service.door<0||gate[service.door]===FAR,busy:false});
  }
  for(const g of s.state.guests){
    if(g.goal.type!=='building')continue;
    const d=desks.get(g.goal.id);
    if(!d)continue;
    if(g.state==='walk'){d.coming+=people(g);d.due++;}
    if(g.state!=='use'&&g.state!=='rest')continue;
    if(g.visit?.line){
      d.waiting+=people(g);
      d.wait=Math.max(d.wait,s.state.tick-g.visit.line);d.queue++;
    }else {d.using+=people(g);d.parties++;}
  }
  for(const d of desks.values()){
    const c=d.service;
    d.busy=!d.isolated&&c.b.open&&(d.parties+d.queue+d.due>=serviceCapacity(c)+queueLimit(c)||c.def.role==='show'&&!roomInStands(s,c.b.id,1));
  }
  return desks;
}

function provision(s:Sim,doors:Desk[],paths:number[],need:GuestNeed):Provision{
  const accessible=doors.filter(d=>d.service.b.open&&!d.isolated&&serves(d.service.def,need));
  const distance=serviceField(s,accessible.map(d=>d.service.door));
  const guests:Issue[]=[];
  for(const g of s.state.guests){
    if(g[need]>=ACT_ON[need] || !watching(g) && !(g.state==='leave' && !g.visit?.refused && g[need]<14))continue;
    const at=position(s,g),size=people(g),m=g.visit?.missed;
    const to=g.goal.type==='building'&&s.d.byId.building(g.goal.id);
    const seeking=!!to&&to.open&&serves(BUILDINGS[to.def],need);
    const missed=!seeking&&m?.need===need&&s.state.tick-m.tick<=7*TICKS_PER_DAY;
    const steps=distance[at]??FAR;
    guests.push({group:g,at,size,missed,seeking,distance:steps});
  }
  guests.sort((a,b)=>Number(b.missed)-Number(a.missed)||Number(a.seeking)-Number(b.seeking)||
    b.distance-a.distance||a.group[need]-b.group[need]);
  return summarize(paths,need,accessible,distance,guests);
}

function summarize(paths:number[],need:GuestNeed,accessible:Desk[],distance:Uint16Array,guests:Issue[]):Provision{
  const result:Provision={need,accessible,distance,guests,needing:0,seeking:0,missed:0,longWalk:0,covered:0,farthest:-1};
  for(const tile of paths){
    if(distance[tile]<=NEARBY)result.covered++;
    else if(result.farthest<0||distance[tile]>distance[result.farthest])result.farthest=tile;
  }
  for(const q of guests){
    result.needing+=q.size;
    if(q.seeking)result.seeking+=q.size;
    if(q.missed)result.missed+=q.size;
    if(q.distance>NEARBY)result.longWalk+=q.size;
  }
  return result;
}

export function visitorReport(s:Sim){
  const gate=serviceField(s,[entranceTile(s)]),paths:number[]=[];
  for(let i=0;i<gate.length;i++)if(gate[i]!==FAR)paths.push(i);
  const byId=desks(s,gate),doors=[...byId.values()];
  const service=Object.fromEntries(needs.map(need=>[need,provision(s,doors,paths,need)])) as Record<GuestNeed,Provision>;
  const groups=s.state.guests.filter(watching),visiting=amount(groups.filter(g=>!g.visit?.headingOut));
  const transit=platforms(s.state),serviceWaiting=doors.reduce((sum,d)=>sum+d.waiting,0);
  const waiting=serviceWaiting+transit.waiting;
  const arriving=amount(s.state.guests.filter(g=>g.state==='arrive'));
  const leaving=amount(s.state.guests)-arriving-visiting;
  const mood=visitorMood(s.state.guests);
  const load=new Uint32Array(gate.length);
  for(const g of groups){
    const at=position(s,g);
    if(at>=0)load[at]+=people(g);
  }
  return {service,gate,paths,doors,byId,groups,visiting,leaving,arriving,mood,waiting,serviceWaiting,transit,load};
}
export type VisitorReport=ReturnType<typeof visitorReport>&{
  corridor?:{network:number[];tiles:ReadonlySet<number>};
};

/** Assess a trail on its own path tiles. Retain the rest of the
 * network for walking to a facility on a neighbouring path. */
export function alongTrail(r:VisitorReport,points:readonly number[]):VisitorReport{
  const tiles=new Set(points.filter(t=>r.gate[t]<FAR)),paths=[...tiles];
  const service={...r.service};
  for(const need of needs){
    const before=service[need],guests=before.guests.filter(g=>tiles.has(g.at));
    service[need]=summarize(paths,need,before.accessible,before.distance,guests);
  }
  return {...r,paths,service,corridor:{network:r.paths,tiles}};
}

/** Preview a counter with its entrance on this path tile. A thirty-tile
 * detour round an exhibit still counts even when the two paths look close. */
export function impact(s:Sim,r:VisitorReport,need:GuestNeed,door:number){
  if(!walkable(s,door)||r.gate[door]===FAR)return;
  const before=r.service[need],walk=serviceField(s,[door]);
  let newPath=0,closer=0,missed=0,reachable=0;
  for(const i of r.paths)if(before.distance[i]>NEARBY&&walk[i]<=NEARBY)newPath++;
  for(const g of before.guests){
    if(g.at<0||walk[g.at]>NEARBY)continue;
    if(walk[g.at]<g.distance)closer+=g.size;
    if(g.missed)missed+=g.size;
    if(g.distance>SERVICE_REACH)reachable+=g.size;
  }
  return {newPath,closer,missed,reachable,walk};
}

/** Candidate doors are real paths, sampled across gaps and around
 * unserved parties. Score new short walks first, with extra weight for
 * anyone who recently tried and failed to find a service. */
export function suggest(s:Sim,r:VisitorReport,need:GuestNeed){
  const v=r.service[need];
  const places=new Set<number>();
  for(const g of v.guests){
    if(!g.seeking&&(g.missed||g.distance>NEARBY)&&g.at>=0)places.add(g.at);
    if(places.size>=9)break;
  }
  if(v.farthest>=0)places.add(v.farthest);
  const gaps=r.paths.filter(i=>v.distance[i]>NEARBY);
  for(let i=0;i<gaps.length;i+=Math.ceil(gaps.length/14))places.add(gaps[i]);
  let score=0,best=-1;
  for(const t of places){
    const x=impact(s,r,need,t);
    if(!x)continue;
    const value=x.newPath+6*x.closer+12*x.missed+3*x.reachable;
    if(value>score){score=value;best=t;}
  }
  return best;
}
