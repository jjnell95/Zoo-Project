import type { Animal, SpeciesId } from './types.ts';
import { clamp } from './grid.ts';

export const penguin=(id:SpeciesId)=>id==='penguin'||id==='emperor_penguin'||id==='humboldt_penguin';
export const DIVE_TICKS=51, TAKE_OFF=21, SPLASH=29;
const step=(x:number)=>{const u=clamp(x,0,1);return u*u*(3-2*u);};
const windowAt=(t:number,a:number,b:number,c:number,d:number)=>step((t-a)/(b-a))*(1-step((t-c)/(d-c)));

/** One swim across an open stretch of pool. The first and last strokes
 * take place on the surface. Two shallow dives flank an airborne arc.
 * The simulation clock and the end of the crossing fix the same phase
 * for motion, captions and splashes, including immediately after load. */
export function diveAt(a:Pick<Animal,'plan'|'actUntil'|'species'|'act'>,tick:number){
  if(a.plan!=='dive'||a.act!=='swim'||!penguin(a.species))return;
  const t=tick+DIVE_TICKS-a.actUntil;
  const u=clamp((t-TAKE_OFF)/(SPLASH-TAKE_OFF),0,1);
  const air=4*u*(1-u);
  const under=windowAt(t,5,13,16,TAKE_OFF)+windowAt(t,SPLASH,35,38,45);
  const pitch=.412*windowAt(t,15,21,21,25)-.491*windowAt(t,25,29,29,35)
    -.166*windowAt(t,4,8,8,12)+.174*windowAt(t,39,42,42,47);
  return {t,air,pitch,under,glide:windowAt(t,16,20,30,34),push:windowAt(t,6,13,17,21)};
}
export type Dive=NonNullable<ReturnType<typeof diveAt>>;
