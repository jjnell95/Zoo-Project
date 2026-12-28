import { homeSpecies } from './coastal.ts';
import type { Exhibit, Sim } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { tileOf } from './derive.ts';
import { tileEdges } from '../core/grid.ts';
import { groundOf, maskFor, standable } from './animal-nav.ts';
import { gateTiles, groundRoute } from './staff-nav.ts';
import { MAX_DIVE_LEG } from './diving.ts';
import { waterAt } from './world.ts';

/** Keep the dinner pile clear of everything, including plants a keeper
 * could walk through. A tank is fed from its rim, with food tossed in. */
export function openForMeals(s:Sim,e:Exhibit,t:number){
  return Number.isInteger(t)&&t>=0&&s.d.exhibitAt[t]===e.id&&
    !s.d.buildingAt[t]&&!s.d.propsAt.get(t)?.length&&!s.state.world.path[t]&&
    (e.tank||!waterAt(s.state.world,t));
}

/** Leave room for a swimmer to turn at dinner. Prefer open water near
 * the middle of the tank, within a biologist's swim from the ladder. */
export function tankMealSite(s:Sim,e:Exhibit,center:{x:number;y:number}){
  const width=s.state.world.w, entry=gateTiles(s,e).in;
  let best=-1, score=Infinity;
  for(const t of e.tiles){
    if(!openForMeals(s,e,t))continue;
    const x=t%width,y=Math.floor(t/width);
    let cost=(x+.5-center.x)**2+(y+.5-center.y)**2;
    if(entry>=0){
      const steps=Math.abs(x-entry%width)+Math.abs(y-Math.floor(entry/width));
      // A shorter round trip frees the biologist for the next visit.
      cost+=steps*steps*.2+Math.max(0,steps-MAX_DIVE_LEG)*width*2;
    }
    if(cost>=score)continue;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(x+dx<0||x+dx>=width||!openForMeals(s,e,t+dx+dy*width))cost+=2;
    }
    if(cost<score){score=cost;best=t;}
  }
  return best;
}

export function feedingSite(s:Sim,e:Exhibit,t:number){
  const failure=(reason:string)=>({reason,path:[] as number[]});
  if(!openForMeals(s,e,t))
    return failure(e.tank?'Choose open water in this tank.':'Choose clear, dry ground inside this exhibit.');
  const door=gateTiles(s,e);
  if(door.in<0)return failure('Staff need a gate into this exhibit.');
  if(e.tank)return {reason:'',path:[door.in]};
  const route=groundRoute(s,door.in,t,false);
  if(!route)return failure('Choose a spot the zookeeper can reach from the gate.');
  // Normal emergency navigation can let a stranded animal wade or
  // scramble over an obstacle. Player-chosen meal sites need a regular
  // route. Flood once per walking/swimming group, not once per animal.
  const fields=new Map<number,Set<number>>();
  const reachable=(mask:number)=>{
    const found=fields.get(mask);
    if(found)return found;
    const {walled,solid}=groundOf(s),w=s.state.world;
    const seen=new Set<number>([t]);fields.set(mask,seen);
    for(const k of seen){
      const edges=tileEdges(w,k%w.w,Math.floor(k/w.w));
      const next=[k-w.w,k+1,k+w.w,k-1];
      for(let i=0;i<4;i++){
        const j=next[i],edge=edges[i];
        if(Math.abs(j%w.w-k%w.w)>1||seen.has(j)||w.barrier[edge]||walled[edge]||
          s.d.exhibitAt[j]!==e.id||(solid[j]&mask))continue;
        seen.add(j);
      }
    }
    return seen;
  };
  for(const a of s.d.animalsIn(e.id)){
    const sp=homeSpecies(a.species,e.tank),from=tileOf(s.state.world,a),mask=maskFor(sp,false);
    if(a.escaped||sp.water==='aquatic'||!standable(s,from,mask))continue;
    if(!standable(s,t,mask)||!reachable(mask).has(from))
      return failure(a.name+' cannot reach this spot without crossing obstacles. Leave a clear route.');
  }
  return {reason:'',path:[door.in,...route]};
}

/** Distance to the closest visitor path. Useful for placing food for
 * shy animals without actually having to wait for the first visitors. */
export function privacyAt(s:Sim,t:number){
  const {w,h,path}=s.state.world,x=t%w,y=Math.floor(t/w);
  let distance=Infinity;
  for(let v=Math.max(0,y-6);v<=Math.min(y+6,h-1);v++)for(let u=Math.max(0,x-6);u<=Math.min(x+6,w-1);u++)
    if(path[u+v*w])distance=Math.min(distance,Math.hypot(u-x,v-y));
  return distance;
}
