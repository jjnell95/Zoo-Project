import type { Building, BuildingId, SpeciesId } from './types.ts';
import { WHALES, HUNTERS } from './wildlife.ts';

export const isWatch = (id:BuildingId)=>id==='whale_watch'||id==='predator_hide';
export const watchSubject = (id:BuildingId,species:SpeciesId)=>
  id==='whale_watch'?WHALES.has(species):id==='predator_hide'&&HUNTERS.has(species);

// Three independent rails. Visitors enter on local +Z and look out along
// −Z. Use the same places for simulation, seated parties and the artwork.
export const WATCH_RAILS=[-.928,0,.928];
export const WATCH_DECK=.237, WATCH_PLACES=5;
export const WATCH_SPOTS=WATCH_RAILS.flatMap(x=>[
  [-.176,-.547],[.176,-.547],[-.317,-.189],[.317,-.189],[0,-.13],
].map(([u,z])=>({x:x+u,z,y:WATCH_DECK,heading:-Math.PI/2,sit:false})));
export function watchPosition(b:Pick<Building,'rot'|'x'|'y'>,slot:number){
  const x=WATCH_RAILS[slot]??0,z=-.56,r=b.rot;
  const c=[1,0,-1,0][r],s=[0,1,0,-1][r];
  return {x:b.x+(r%2?1:1.5)+x*c-z*s,y:b.y+(r%2?1.5:1)+x*s+z*c,dx:s,dy:-c};
}
