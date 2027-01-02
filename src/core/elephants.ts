import type { Animal, SpeciesId } from './types.ts';
import { clamp } from './grid.ts';

export const isElephant=(id:SpeciesId)=>id==='elephant'||id==='asian_elephant'||id==='forest_elephant';

/** The last part of a drink, in simulation ticks. The final scoop is
 * sometimes for cooling off. Derive the timing from the activity clock so
 * a reloaded game, close view and distant view all agree on the gesture. */
export function bathAt(a:Animal,tick:number){
  if(a.act!=='drink'||a.plan!=='drink'||!isElephant(a.species))return;
  const remaining=a.actUntil-tick;
  if(remaining<0||remaining>50||(a.actUntil+a.id)%4===0)return;
  const rise=clamp((42-remaining)/12,0,1),fall=clamp(remaining/12,0,1);
  const load=rise*fall;
  return {lift:load*load*(3-2*load),spray:clamp((28-remaining)/3,0,1)*clamp((remaining-12)/3,0,1)};
}
