import { TANK_DEPTH, type Sim } from './types.ts';

// Append only. The first entry is the original depth and has no save field.
// This minimum keeps headroom over a passage even during a stadium show.
export const TANK_DEPTHS = [TANK_DEPTH,3,4,5] as const;
export type TankDepth = typeof TANK_DEPTHS[number];
export const DEPTH_NAME:Record<TankDepth,string> = {
  2.2:'Lagoon',3:'Reef',4:'Ocean',5:'Abyss',
};
export const isTankDepth=(v:unknown):v is TankDepth=>TANK_DEPTHS.some(x=>x===v);
export const tankDepth=(e?:{tankDepth?:TankDepth})=>e?.tankDepth??TANK_DEPTH;
export const depthOf=(s:Sim,id:number)=>tankDepth(s.d.byId.exhibit(id));
export const depthAt=(s:Sim,tile:number)=>depthOf(s,s.d.exhibitAt[tile]);

// Keep animals on the bed and a breach the same distance above the surface.
// Only the open water between those two bands expands or contracts.
export function resizeSwim(z:number,from:number,to:number){
  const floor=.98, top=from-.35;
  return z+(to-from)*Math.max(0,Math.min(1,(z-floor)/(top-floor)));
}
