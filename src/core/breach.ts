import type { Animal, SpeciesId } from './types.ts';
import { clamp } from './grid.ts';

/** How often it plays, and how high it leaps out of the water when it does, in tiles. */
export const GAMES: Partial<Record<SpeciesId, [often: number, leap: number]>> = { spinner_dolphin:[.46,1.27], risso:[.175,.69], fur_seal:[.26,.8], elephant_seal:[.06,0], arowana:[.13,.373], commerson: [.18, .51], mahi: [.06, .27], thresher: [0.13, 0.53], leopard_seal: [0.13, 0.47], vaquita: [0.14, 0.33], sperm_whale: [0.08, 0.56], pacific_dolphin: [0.4, 1.2], harbor_seal: [0.24, 0.73], ichthyosaurus: [0.28, 0.99], bluefin: [0.11, 0.48], humpback: [0.16, 0.8], marlin: [0.23, 1.1], ribbon_seal: [0.27, 0.7], eagle_ray: [0.15, 0.74], dolphin: [0.32, 1.05], orca: [0.24, 1.25], sea_lion: [0.3, 0.7], south_american_sea_lion:[.25,.64], sea_otter: [0.18, 0], beluga: [0.14, 0], walrus: [0.1, 0], manta_ray: [0.07, 0.75], great_white: [0.06, 0.9] };
export const BOUND = 46, ALOFT = 0.34;         // ticks from one leap to the next, and the share of it spent in the air

// An invited breach has its own run-up, independent of the free swimming
// cycle. The simulation and the renderer both use the same fraction.
export function boundAt(a:Pick<Animal,'id'|'plan'|'actUntil'>,tick:number){
  return a.plan==='breach'?clamp(1+(tick-a.actUntil+4)/BOUND,0,1):((tick+a.id*17)%BOUND)/BOUND;
}
/** Two complete turns between leaving the water and touching down.
 * Sample the simulation clock so a paused or replayed leap looks the same. */
export function spinnerRoll(a:Pick<Animal,'id'|'plan'|'actUntil'>,tick:number){
  const over=(boundAt(a,tick)-(1-ALOFT))/ALOFT;
  const t=clamp((over-.136)/.752,0,1);
  return 4*Math.PI*t*t*(3-2*t);
}
