import type { Animal, SpeciesId } from './types.ts';

export const octopod=(s:SpeciesId)=>s==='blue_ring'||s==='octopus';

/** The mantle fills, then it contracts as the funnel ejects water.
 * Both the jet and the arm fan run on the same clock. Neither the frame
 * rate nor the choice of camera controls how far the animal travels. */
export function jetPhase(a:Pick<Animal,'species'|'id'>,tick:number){
  const period=a.species==='blue_ring'?9:13;
  return ((tick+a.id*3)%period)*(Math.PI*2/period);
}
export function jetPower(phase:number){
  // One cycle averages the ordinary swim speed. The short power
  // stroke is followed by a longer deceleration as the mantle refills.
  return 1+.426*Math.cos(phase)-.102*Math.sin(phase*2);
}
