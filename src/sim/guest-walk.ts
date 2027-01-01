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
  const sim=buildingTrial(park),st=sim.state,w=st.world;
  if(order?.tiles.length){
    const trial=sim.apply(order);
    if(!trial.ok||trial.bad?.length)return;
  }
  st.guests=[];st.staff=[];delete st.emergency;
  const gate=entranceTile(sim),first=rails[0].tile;
  const entry=route(sim,gate,first,true);
  const path=entry?[gate,...entry]:[first];
  const stops=[];
  for(const {id,tile,via} of rails){
    const e=sim.d.byId.exhibit(id);
    if(!e||!walkable(sim,tile))return;
    if(via&&(via[0]!==path.at(-1)||via.at(-1)!==tile||
        via.some((t,i)=>i>0&&!stepOpen(sim,via[i-1],t))))return;
    const leg=via?via.slice(1):route(sim,path.at(-1)!,tile,true);
    if(!leg)return;
    for(const t of leg)path.push(t);
    const x=tx(w,tile)+.5,y=ty(w,tile)+.5;
    const look=judge(sim,x,y,e.tiles,false);
    stops.push({e,at:path.length-1,x,y,yaw:Math.atan2(look.y-y,look.x-x)});
  }
  const length=path.length-1;
  function point(distance:number){
    const d=clamp(distance,0,length),a=path[Math.floor(d)],b=path[Math.ceil(d)],f=d%1;
    return {x:lerp(tx(w,a),tx(w,b),f)+.5,y:lerp(ty(w,a),ty(w,b),f)+.5};
  }
  function step(){
    st.tick++;moveAnimals(sim);
  }
  return {sim,stops,point,length,step};
}
export type GuestWalk=NonNullable<ReturnType<typeof guestWalk>>;
