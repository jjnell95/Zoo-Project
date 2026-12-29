import type { Animal, SpeciesId } from './types.ts';
import { clamp } from './grid.ts';

export const FISHING_TICKS=121;
export const bankHunter=(id:SpeciesId)=>id==='raccoon'||id==='crab_raccoon'||id==='fishing_cat'||id==='brown_bear'||id==='black_bear'||id==='painted_stork'||id==='shoebill';
export const longBill=(id:SpeciesId)=>id==='painted_stork'||id==='shoebill';
/** The share of its growth at which a booby loses its down. */
export const FLEDGED=.6;
/** Birds that drop on a shoal from the air, each in its own time. */
export const plunger=(id:SpeciesId)=>id==='brown_pelican'||id==='blue_footed_booby';
export const atBank=(a:Animal)=>a.plan==='bank'||a.plan==='drink';

/** Timed to the same clock as the animal, even across a save or a pause.
 * A stork sweeps its open bill through the shallows. A shoebill waits,
 * then lunges. Bears and cats reach with a paw before taking the fish. */
export function fishingAt(a:Animal,tick:number){
  if(a.act!=='fish'||a.plan!=='bank'||!bankHunter(a.species))return;
  const t=clamp(FISHING_TICKS+tick-a.actUntil,0,FISHING_TICKS);
  const ramp=(start:number,end:number)=>{
    const f=clamp((t-start)/(end-start),0,1);
    return f*f*(3-2*f);
  };
  const bird=longBill(a.species),sweep=a.species==='painted_stork';
  const feel=a.species==='raccoon'||a.species==='crab_raccoon';
  const side=(a.id+a.actUntil)%2?1:-1,wait=ramp(7,29);
  const lunge=ramp(sweep?28:51,sweep?44:59),raise=ramp(65,80),gulp=ramp(88,95)*(1-ramp(97,108));
  const down=(1-raise)*(wait*(bird?.26:.47)+lunge*(bird?.786:.592));
  return {t,bird,side,down,gulp,
    strike:ramp(58,62)*(1-ramp(64,71)),
    scan:side*(sweep?.239:.089)*Math.sin(.154*t)*wait*(1-ramp(49,59)),
    open:ramp(sweep?32:51,56)*(1-ramp(59,63))+.41*gulp,
    reach:bird?0:feel?ramp(14,31)*(.83+.17*Math.sin(t*.79))*(1-ramp(58,69)):ramp(34,53)*(1-ramp(58,69)),
    paw:bird?0:feel?ramp(17,29)*(.65+.32*Math.sin(t*.57))*(1-ramp(53,59)):ramp(33,46)*(1-ramp(52,59)),
    held:ramp(59,64)*(1-ramp(89,97)),
    shoal:ramp(19,35)*(1-ramp(55,69))};
}
export type Fishing=NonNullable<ReturnType<typeof fishingAt>>;
