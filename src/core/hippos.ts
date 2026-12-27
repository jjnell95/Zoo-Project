import { clamp } from './grid.ts';
import type { Animal, SpeciesId } from './types.ts';

export const hippoKind=(id:SpeciesId)=>id==='hippo'||id==='pygmy_hippo';
export const CROSSING_TICKS=124;
const smooth=(t:number)=>{const x=clamp(t,0,1);return x*x*(3-2*x);};
const shape=(t:number,a:number,b:number,c:number,d:number)=>smooth((t-a)/(b-a))*smooth((d-t)/(d-c));

/** Negatively buoyant: sink, walk on the bottom, bound, then drive up
 * for a breath. Both motion and swimming speed read the same clock. */
export function crossing(t:number){
  const down=shape(t,10,27,79,98);
  const bound=shape(t,40,53,54,67);
  const push=shape(t,34,41,44,50)+shape(t,75,82,86,93);
  const inhale=shape(t,84,98,103,116);
  const settle=shape(t,12,21,24,33)+shape(t,56,64,68,74);
  const bed=down*(1-.58*bound);
  const under=down*(1-.368*bound);
  const reveal=shape(t,2,19,97,118);
  return {t,bed,bound,under,push,inhale,settle,reveal,
    tilt:.087*push+.022*inhale-.078*settle,
    speed:.44+.39*down+.4*bound+.71*push-.16*settle};
}
export function riverAt(a:Pick<Animal,'plan'|'actUntil'|'species'|'act'>,tick:number){
  if(a.plan!=='riverbed'||a.act!=='swim'||!hippoKind(a.species))return;
  return crossing(clamp(tick+CROSSING_TICKS-a.actUntil,0,CROSSING_TICKS));
}
export type Crossing=ReturnType<typeof crossing>;

const work=new Float32Array(CROSSING_TICKS+1);
for(let i=CROSSING_TICKS-1;i>=0;i--)work[i]=work[i+1]+crossing(i).speed;
/** Fraction of the remaining distance to travel on this step. */
export function riverStep(t:number){
  const i=clamp(Math.floor(t),0,CROSSING_TICKS-1);
  return 1-work[i+1]/work[i];
}

export function riverText(a:Animal,tick:number){
  const m=riverAt(a,tick);
  if(!m)return 'Heading for deep water';
  return m.inhale>.32?'Taking a breath':m.push>.4||m.t>85&&m.t<98?'Pushing off the bottom':
    m.bound>.29?'Bounding under water':m.bed>.49?'Walking on the riverbed':
    m.t<10?'Catching a breath':m.t<27?'Sinking towards the bottom':'Resting at the surface';
}
