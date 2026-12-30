// Waiting places for unassigned crews, never a limit on their work area.
import type { Sim,Staff,StaffRole } from '../core/types.ts';
import { BUILDINGS } from '../content/index.ts';
import { gateTiles, standable } from './staff-nav.ts';
import { entranceTile, FAR, field, pathRevision, walkable } from './paths.ts';
import { tx,ty } from '../core/grid.ts';

import { workRoles as postRoles } from '../core/work-log.ts';
export { postRoles };
export type PostRole=typeof postRoles[number];
const eligible=(role:StaffRole):role is PostRole=>postRoles.some(q=>q===role);
export const roaming=(p:Staff)=>eligible(p.role)&&!p.assigned.length&&!p.patrol;
type Site={tile:number;x:number;y:number;weight:number;gap:number};
export type PostPlan={role:PostRole;team:Staff[];free:Staff[];posts:Site[]};

function spread(s:Sim,role:PostRole):PostPlan{
  const st=s.state,w=st.world,team=st.staff.filter(p=>p.role===role),free=team.filter(roaming);
  const anchors=new Set<number>(),sites:Site[]=[],posts:Site[]=[];
  if(!free.length)return {role,team,free,posts};
  const add=(t:number,weight:number)=>sites.push({tile:t,x:tx(w,t)+.5,y:ty(w,t)+.5,weight,gap:Infinity});
  if(role==='groundskeeper'){
    // One candidate per small block. Reward long stretches of paving,
    // bins and places to eat, without making a second entrance queue.
    const buckets=new Map<number,{tile:number;mass:number;rank:number}>();
    const gate=field(s,entranceTile(s));
    for(let t=0;t<w.path.length;t++){
      if(!w.path[t]||s.d.exhibitAt[t]||gate[t]===FAR||!walkable(s,t))continue;
      const x=tx(w,t),y=ty(w,t),key=(x>>3)+(y>>3)*Math.ceil(w.w/8);
      const b=s.d.byId.building(s.d.buildingAt[t]);
      const rank=((x&7)-3.5)**2+((y&7)-3.5)**2+(b?32:0);
      const q=buckets.get(key)??{tile:t,mass:0,rank};
      if(rank<q.rank){q.tile=t;q.rank=rank;}
      q.mass+=b&&BUILDINGS[b.def].role==='bin'?6:1;
      buckets.set(key,q);
    }
    for(const b of st.buildings){
      if(!b.open||!['food','drink'].includes(BUILDINGS[b.def].role))continue;
      const q=buckets.get((b.x>>3)+(b.y>>3)*Math.ceil(w.w/8));
      if(q)q.mass+=16;
    }
    for(const q of buckets.values())add(q.tile,1+Math.min(3.5,q.mass/12));
    for(const p of team)for(const t of p.patrol?.stops??[])anchors.add(t);
  }
  // Gate and service paths are preferable to the inside of a habitat.
  // Viewers and roaming staff can use separate sides of a fence.
  const local=new Set(team.flatMap(p=>p.assigned));
  for(const e of st.exhibits){
    if(role==='keeper'&&e.tank||role==='aquarist'&&!e.tank)continue;
    const gate=gateTiles(s,e).out;
    if(gate<0||s.d.exhibitAt[gate])continue;
    const safe=standable(s,gate,2);
    if(safe<0)continue;
    if(local.has(e.id)){anchors.add(safe);continue;}
    if(role==='groundskeeper'||!s.d.animalsIn(e.id).length)continue;
    add(safe,1+Math.min(2,s.d.animalsIn(e.id).length/8));
  }
  // Weighted farthest-first cover. Treat existing personal beats as
  // already covered. Tie breaks depend on the map, never on frame rate.
  function cover(x:number,y:number){
    for(const site of sites)site.gap=Math.min(site.gap,(x-site.x)**2+(y-site.y)**2);
  }
  for(const t of anchors)cover(tx(w,t)+.5,ty(w,t)+.5);
  while(posts.length<free.length){
    let best:Site|undefined,value=0;
    for(const q of sites){
      const score=Number.isFinite(q.gap)?q.weight*q.gap:q.weight;
      if(score>value){best=q;value=score;}
    }
    if(!best)break;
    posts.push(best);cover(best.x,best.y);
  }
  return {role,team,free,posts};
}

const plans=new WeakMap<Sim,{edits:number;rev:number;tick:number;herds:number[];staff:number;places:Map<PostRole,PostPlan>}>();
export function reliefPlan(s:Sim,role:PostRole){
  let c=plans.get(s);
  const rev=pathRevision(s),staff=s.state.staff.length,tick=s.state.tick;
  if(!c||c.edits!==s.edits||c.rev!==rev||c.staff!==staff){
    c={edits:s.edits,rev,tick:-1,herds:[],staff,places:new Map()};
    plans.set(s,c);
  }
  // Escape, capture and birth can change a herd between edits. Compare
  // counts before the first call of the tick so a reload gets the same posts.
  if(c.tick!==tick){
    for(let i=0;i<s.state.exhibits.length;i++){
      const n=s.d.animalsIn(s.state.exhibits[i].id).length;
      if(c.herds[i]!==n){
        c.herds[i]=n;
        c.places.delete('vet');
        c.places.delete(s.state.exhibits[i].tank?'aquarist':'keeper');
      }
    }
    c.tick=tick;
  }
  let plan=c.places.get(role);
  if(!plan)c.places.set(role,plan=spread(s,role));
  return plan;
}

/** A nearby open place first. Treat a worker already heading to a post
 * as present. Existing paid tasks and player patrols are never changed. */
export function nextPost(s:Sim,p:Staff){
  if(!roaming(p)||!eligible(p.role))return;
  const plan=reliefPlan(s,p.role);
  let best:Site|undefined,near=Infinity;
  const taken=new Set<number>();
  for(const q of plan.free)if(q!==p){
    if(q.task.type==='patrol')taken.add(q.task.tile);
    else if(q.task.type==='none')taken.add(Math.floor(q.y)*s.state.world.w+Math.floor(q.x));
  }
  for(const a of plan.posts){
    const dist=(a.x-p.x)**2+(a.y-p.y)**2;
    if(dist>=near||taken.has(a.tile))continue;
    best=a;near=dist;
  }
  return best;
}
