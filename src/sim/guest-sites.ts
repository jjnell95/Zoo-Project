// Work back from a guest doorway to the corner and orientation used by
// the ordinary building tool. Never place a stand across an unconnected
// path just because it is close on the map.
import { BUILDINGS, PROPS } from '../content/index.ts';
import { footprint, frontTile } from '../core/grid.ts';
import type { BuildingId, Command, GuestNeed, Sim } from '../core/types.ts';
import { buildingTiles } from './derive.ts';
import { FAR, doorTile, serviceField } from './paths.ts';
import { serves } from './guest-services.ts';
import type { VisitorReport } from './guest-report.ts';

export const MAX_FACILITIES=16;
export type Shop=Extract<Command,{type:'building'}>;
export interface GuestSite {
  cmd:Shop;
  door:number;
  cost:number;
  props:number;
  trees:number;
  grading:number;
  steps:number;
}

export function guestSites(s:Sim,r:VisitorReport,need:GuestNeed,id:BuildingId,target:number){
  const def=BUILDINGS[id],w=s.state.world,out:GuestSite[]=[];
  if(!serves(def,need)||r.gate[target]===FAR||target<0||target>=w.w*w.h)return out;
  const walk=serviceField(s,[target]);
  const doors=r.paths.filter(i=>walk[i]<=5&&Math.hypot(i%w.w-target%w.w,Math.floor(i/w.w)-Math.floor(target/w.w))<=5)
    .sort((a,b)=>walk[a]-walk[b]);
  // On-path stands fill one tile. For a larger building retain each
  // distinct footprint and offer it with its closest workable entrance.
  const seen=new Set<string>();
  for(const door of doors)out.push(...byDoor(s,id,door,walk[door],seen));
  // A short step along the same path is cheaper than losing a mature tree.
  const score=(q:GuestSite)=>q.steps*2+q.props*4+q.trees*13+q.grading*.5;
  return out.sort((a,b)=>score(a)-score(b)||a.cost-b.cost||a.cmd.rot-b.cmd.rot||a.door-b.door);
}

/** Candidate orientations at the same connected door. A display about
 * one target keeps the nearest orientation of each footprint. */
export function byDoor(s:Sim,id:BuildingId,door:number,steps=0,seen=new Set<string>()){
  const def=BUILDINGS[id],w=s.state.world,out:GuestSite[]=[];
  for(const rot of [0,1,2,3] as const){
    const f=def.onPath?{x:0,y:0}:frontTile(def,0,0,rot);
    const x=door%w.w-f.x,y=Math.floor(door/w.w)-f.y;
    const [width,depth]=footprint(def,rot),key=[x,y,width,depth].join();
    if(x<0||y<0||x+width>w.w||y+depth>w.h||seen.has(key))continue;
    const cmd:Shop={type:'building',def:id,x,y,rot};
    const result=s.preview(cmd);
    if(!result.ok||doorTile(s,cmd)!==door)continue;
    seen.add(key);
    const props=def.onPath?[]:buildingTiles(w,cmd).flatMap(t=>s.d.propsAt.get(t)??[]);
    const trees=props.filter(p=>PROPS[p.def].kind==='tree').length;
    out.push({cmd,door,cost:result.cost,steps,props:props.length,trees,grading:result.earth?.length??0});
  }
  return out;
}
