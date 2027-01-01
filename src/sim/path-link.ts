// Join two places or link one to the existing guest network.
// Search the same four directions and use the same fence and slope rules as walkers.
import type { PathId, Sim } from '../core/types.ts';
import { edgeTiles,frontTile,idx,inside } from '../core/grid.ts';
import { BUILDINGS, BARRIERS, BARRIER_IDS } from '../content/index.ts';
import { corners, MAX_STEP, waterAt } from './world.ts';
import { doorTile, entranceTile, FAR, field, nearbyViews, nextDoor, perimeter, walkable, worth } from './paths.ts';

export interface StationPath {
  route:number[];   // all the way from the network or start point to the destination
  tiles:number[];   // only bare tiles need paving
  clearing:number;
}

export function pathToGate(s:Sim,stops:number[],surface:PathId,clear=false):StationPath|null {
  return link(s,stops.filter(t=>walkable(s,t)),surface,clear);
}

/** A tap inside an exhibit selects its existing viewpoints first, or a
 * new position outside a viewing fence. A building means its front door. */
function destinations(s:Sim,t:number){
  const w=s.state.world;
  if(t<0 || t>=w.path.length)return [];
  if(w.path[t])return [t];
  const e=s.d.byId.exhibit(s.d.exhibitAt[t]);
  if(e){
    const current=nearbyViews(s,e.id).filter(p=>worth(s,p)>.04).map(p=>p.tile);
    if(current.length)return current;
    const edge=new Set<number>();
    for(const f of perimeter(s,e.tiles)){
      if(BARRIERS[BARRIER_IDS[w.barrier[f]-1]].view<=.04)continue;
      for(const i of edgeTiles(w,f))if(i>=0 && !s.d.exhibitAt[i])edge.add(i);
    }
    return [...edge];
  }
  const b=s.d.byId.building(s.d.buildingAt[t]);
  if(b){
    const old=doorTile(s,b);
    if(old!==-1)return [old];
    const p=frontTile(BUILDINGS[b.def],b.x,b.y,b.rot);
    return inside(w,p.x,p.y)?[idx(w,p.x,p.y)]:[];
  }
  return [t];
}

/** Click once to join the entrance network, or drag to choose both ends. */
export function connectPath(s:Sim,to:number,surface:PathId,from?:number){
  return link(s,destinations(s,to),surface,false,{ends:from===undefined||from===to?undefined:destinations(s,from)});
}

/** Shared by Connect and the viewing path planner. A negative weight
 * means this tile cannot be used without changing the player's choices. */
export function pavingWeight(s:Sim,t:number,surface:PathId,clear:boolean) {
  const w=s.state.world;
  if(w.path[t])return walkable(s,t)?1:-1;
  if(!w.owned[t] || s.d.buildingAt[t] || s.d.exhibitAt[t])return -1;
  const plants=!!s.d.propsAt.get(t)?.length;
  if(plants && !clear)return -1;
  const water=waterAt(w,t);
  if(water && surface!=='boardwalk')return -1;
  const levels=corners(w,t).map(v=>w.heights[v]);
  if(Math.max(...levels)-Math.min(...levels)>MAX_STEP)return -1;
  return 5+(water?2:0)+(plants?14:0);
}

/** Without explicit ends, join the gate network or a connected part of
 * the proposed path. Tiles set aside by the player stay unpaved. */
interface LinkOptions {
  ends?:number[]; joined?:ReadonlySet<number>; avoid?:ReadonlySet<number>;
  planned?:ReadonlySet<number>; direct?:boolean;
  skipEdge?:readonly [number,number];
}
export function link(s:Sim,targets:number[],surface:PathId,clear:boolean,{ends,joined,avoid,planned,direct,skipEdge}:LinkOptions={}):StationPath|null {
  const w=s.state.world, gate=entranceTile(s), n=w.path.length;
  const home=ends?null:field(s,gate);
  const goal=new Set(ends);
  const previous=new Int32Array(n).fill(-1), distance=new Int32Array(n).fill(0x7fffffff);
  // Small integer edge weights. Prefer existing paths and straight runs,
  // and take a detour to save trees even when clearing is allowed.
  const weight=new Int8Array(n);
  function step(t:number){
    if(avoid?.has(t))return -1;
    const cost=planned?.has(t)?1:pavingWeight(s,t,surface,clear);
    // Between stops, save a long walk even when there is a paved detour.
    return direct&&cost>0?(cost===1?2:cost-2):cost;
  }
  // The destination also needs paving. Starting every candidate at zero
  // can sacrifice a tree when a bare viewpoint is just as close.
  const rows:number[][]=[];
  for(const t of targets){
    const cost=step(t);
    if(cost<=0||distance[t]<=cost)continue;
    distance[t]=cost;
    (rows[cost]??=[]).push(t);
  }
  if(!rows.length || (ends && !goal.size))return null;
  for(let cost=0;cost<rows.length;cost++){
    for(const t of rows[cost]??[]){
      if(distance[t]!==cost)continue;
      if(home?(t===gate || home[t]!==FAR || joined?.has(t)):goal.has(t)) {
        const route:number[]=[], tiles:number[]=[];
        let clearing=0;
        for(let a=t;a>=0;a=previous[a]){
          route.push(a);
          if(!w.path[a]) {tiles.push(a);clearing+=s.d.propsAt.get(a)?.length??0;}
        }
        return {route,tiles,clearing};
      }
      for(let d=0;d<4;d++){
        const j=nextDoor(s,t%w.w,Math.floor(t/w.w),d);
        if(j<0 || distance[j]<=cost+1)continue;
        if(skipEdge&&((t===skipEdge[0]&&j===skipEdge[1])||(t===skipEdge[1]&&j===skipEdge[0])))continue;
        const move=weight[j] ||= step(j);
        if(move<0)continue;
        const turn=previous[t]>=0 && j-t!==t-previous[t];
        const score=cost+move+(turn?2:0);
        if(score>=distance[j])continue;
        previous[j]=t;distance[j]=score;
        (rows[score]??=[]).push(j);
      }
    }
  }
  return null;
}
