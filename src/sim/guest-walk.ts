import { galleryTiles } from '../core/gallery.ts';
import { birdDoors, birdStatus } from './aviary.ts';
import type { Command, Sim } from '../core/types.ts';
import { clamp, lerp, tx, ty } from '../core/grid.ts';
import { buildingTrial } from './sim.ts';
import { entranceTile, judge, route, stepOpen, walkable } from './paths.ts';
import { moveAnimals } from './animals.ts';

export type WalkOrder=Extract<Command,{type:'path'}>;
export interface WalkStop {id:number;tile:number;via?:number[]}

/** A rehearsal in a private copy of the park. No time, construction or
 * animal movement is written back. The camera stays on actual footpaths,
 * never interpolating over a transport leg or through an exhibit. */
export function guestWalk(park:Sim,rails:WalkStop[],order?:WalkOrder){
  if(!rails.length)return;
  const sim=buildingTrial(park),st=sim.state;
  if(order?.tiles.length){
    const trial=sim.apply(order);
    if(!trial.ok||trial.bad?.length)return;
  }
  st.guests=[];delete st.emergency;
  const layout=walkLayout(sim,rails);
  if(!layout)return;
  st.staff=[];
  function step(){
    st.tick++;moveAnimals(sim);
  }
  return {sim,...layout,step};
}
export type GuestWalk=NonNullable<ReturnType<typeof guestWalk>>;

/** Share the route between the paper map and first-person view. Browsing
 * a route does not need a private copy of all the animals and visitors. */
export function walkLayout(sim:Sim,rails:readonly WalkStop[]){
  if(!rails.length)return;
  const w=sim.state.world;
  const gate=entranceTile(sim);
  const path=[gate];
  const marked=rails.some(q=>q.via);
  const stops=[];
  for(const {id,tile,via} of rails){
    const e=sim.d.byId.exhibit(id);
    if(!e||!walkable(sim,tile))return;
    // A trail can take the lift and leave at the opposite door. A route
    // supplied by the construction planner follows its exact marked tiles.
    if(!marked&&e.aviary?.raised&&!birdStatus(sim,e)){
      const doors=birdDoors(sim,e);
      const options=doors.map(t=>route(sim,path.at(-1)!,t,true));
      const reverse=(options[1]?.length??Infinity)<(options[0]?.length??Infinity);
      const approach=options[+reverse];
      if(approach){
        const span=galleryTiles(w.w,e.aviary);
        if(reverse)span.reverse();
        const mid=Math.floor(span.length/2),t=span[mid],x=tx(w,t)+.5,y=ty(w,t)+.5;
        path.push(...approach,...span,doors[+!reverse]);
        const a=sim.d.animalsIn(e.id)[0];
        stops.push({e,at:path.length-1-span.length+mid,x,y,yaw:a?Math.atan2(a.y-y,a.x-x):0});
        continue;
      }
    }
    if(!stops.length){
      const entry=route(sim,gate,tile,true);
      if(entry)path.push(...entry);else path[0]=tile;
    }
    if(via&&(via[0]!==path.at(-1)||via.at(-1)!==tile||
        via.some((t,i)=>i>0&&!stepOpen(sim,via[i-1],t))))return;
    const leg=via?via.slice(1):route(sim,path.at(-1)!,tile,true);
    if(!leg)return;
    for(const t of leg)path.push(t);
    const x=tx(w,tile)+.5,y=ty(w,tile)+.5;
    const look=judge(sim,x,y,e.tiles,false);
    stops.push({e,at:path.length-1,x,y,yaw:Math.atan2(look.y-y,look.x-x)});
  }
  const length=stops[stops.length-1].at;
  function point(distance:number){
    const d=clamp(distance,0,length),a=path[Math.floor(d)],b=path[Math.ceil(d)],f=d%1;
    return {x:lerp(tx(w,a),tx(w,b),f)+.5,y:lerp(ty(w,a),ty(w,b),f)+.5};
  }
  return {stops,point,length,path};
}
export type WalkLayout=NonNullable<ReturnType<typeof walkLayout>>;
