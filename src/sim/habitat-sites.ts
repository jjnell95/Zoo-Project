// Fit the player's own drawing beside a stop. A geometric match is only
// a candidate. Check the placed fences, slopes and sight lines on a copy.
import type { Blueprint } from '../core/blueprint.ts';
import { idx, tx, ty } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { WALK_TO_STOP } from '../content/zoo-design.ts';
import { coverOf, turnPrint } from './blueprint.ts';
import { nextDoor, walkingRange, walkToView } from './paths.ts';
import { buildingTrial } from './sim.ts';
import { waterAt } from './world.ts';

interface Site { x:number; y:number; print:Blueprint; clearing:number; }
export interface HabitatSite extends Site { steps:number; viewpoint:number; }
export const atSite=({x,y,print}:Site)=>({type:'stamp' as const,x,y,print,rot:0 as const});

/** Edges of the existing path reachable on foot, including a station
 * platform without a plaza. No existing paths will need repaving. */
function approaches(sim:Sim,station:number) {
  const w=sim.state.world;
  const {distance,queue}=walkingRange(sim,[station],WALK_TO_STOP-1);
  const edges=new Map<number,number>();
  for(const t of queue){
    for(let d=0;d<4;d++){
      const n=nextDoor(sim,tx(w,t),ty(w,t),d);
      if(n>=0 && !w.path[n] && !edges.has(n))edges.set(n,distance[t]+1);
    }
  }
  return edges;
}

function positions(sim:Sim,station:number,draft:Blueprint,clear:boolean){
  const w=sim.state.world, edges=approaches(sim,station);
  const spots:(Site&{score:number;cx:number;cy:number})[]=[];
  if(!edges.size)return spots;
  // Negative means occupied. Otherwise count the plants and rocks
  // that would be removed, so the least disruptive sites come first.
  const land=new Int32Array(w.path.length);
  for(let i=0;i<land.length;i++){
    const count=sim.d.propsAt.get(i)?.length??0;
    land[i]=!w.owned[i]||w.path[i]||sim.d.exhibitAt[i]||sim.d.buildingAt[i]||
      waterAt(w,i)||(!clear && count)?-1:count;
  }
  for(const rot of [0,1,2,3] as const){
    const print=turnPrint(draft,rot), covered:number[]=[], paths:number[]=[];
    coverOf(print).forEach((v,i)=>{
      if(v)covered.push(idx(w,tx(print,i),ty(print,i)));
      if(v===2)paths.push(i);
    });
    const tried=new Set<number>();
    for(const [tile,steps] of edges)for(const i of paths){
      const x=tx(w,tile)-tx(print,i),y=ty(w,tile)-ty(print,i);
      if(x<0||y<0||x+print.w>w.w||y+print.h>w.h)continue;
      const start=idx(w,x,y);
      if(tried.has(start))continue;
      tried.add(start);
      let clearing=0;
      for(const offset of covered){
        const count=land[start+offset];
        if(count<0){clearing=-1;break;}
        clearing+=count;
      }
      if(clearing<0)continue;
      const cx=x+(print.w-1)/2,cy=y+(print.h-1)/2;
      const score=steps+clearing*2+Math.hypot(cx-tx(w,station),cy-ty(w,station))*.18+rot*.03;
      spots.push({x,y,print,clearing,cx,cy,score});
    }
  }
  return spots.sort((a,b)=>a.score-b.score);
}

/** Spread suggestions around the platform. Bound the expensive checks
 * even on a big plaza with hundreds of possible alignments. */
export function habitatSites(sim:Sim,station:number,draft:Blueprint,clear=false) {
  const sites:HabitatSite[]=[];
  if(!draft.rooms[0]?.species||!draft.path.some(Boolean))return sites;
  const spots=positions(sim,station,draft,clear);
  if(!spots.length)return sites;
  let trial=buildingTrial(sim), checks=0;
  const w=sim.state.world, apart=Math.max(3,Math.min(draft.w,draft.h)*.6);
  for(const {print,x,y,clearing,cx,cy} of spots){
    if(sites.length>=8||checks>=32)break;
    if(sites.some(s=>Math.hypot(cx-s.x-(s.print.w-1)/2,cy-s.y-(s.print.h-1)/2)<apart))continue;
    const site={print,x,y,clearing};
    checks++;
    if(!trial.apply(atSite(site)).ok)continue;
    const t=print.rooms[0].at, id=trial.d.exhibitAt[idx(w,x+tx(print,t),y+ty(print,t))];
    const view=id && walkToView(trial,id,walkingRange(trial,[station],WALK_TO_STOP).distance);
    if(view)sites.push({...site,steps:view.steps,viewpoint:view.tile});
    if(!trial.undo().ok)trial=buildingTrial(sim);
  }
  return sites;
}
