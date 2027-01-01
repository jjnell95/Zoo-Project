import type { Animal, SpeciesId } from './types.ts';
import { clamp } from './grid.ts';

/** How often it plays, and how high it leaps out of the water when it does, in tiles. */
export const GAMES: Partial<Record<SpeciesId, [often: number, leap: number]>> = {
  bowhead_whale:[.115,1.51], mako:[.23,1.35], right_whale:[.12,1.44], gray_whale:[.11,1.22], pilot_whale:[.14,.96],
  spinner_dolphin:[.46,1.27], risso:[.175,.69], fur_seal:[.26,.8], elephant_seal:[.06,0], arowana:[.13,.373], commerson: [.18, .51], mahi: [.06, .27], thresher: [0.13, 0.53], leopard_seal: [0.13, 0.47], vaquita: [0.14, 0.33], sperm_whale: [0.08, 1.21], pacific_dolphin: [0.4, 1.2], harbor_seal: [0.24, 0.73], ichthyosaurus: [0.28, 0.99], bluefin: [0.11, 0.48], humpback: [0.16, 1.48], marlin: [0.23, 1.1], ribbon_seal: [0.27, 0.7], eagle_ray: [0.15, 0.74], dolphin: [0.32, 1.05], orca: [0.24, 1.25], sea_lion: [0.3, 0.7], south_american_sea_lion:[.25,.64], sea_otter: [0.18, 0], beluga: [0.14, 0], walrus: [0.1, 0], manta_ray: [0.07, 0.75], great_white: [0.06, 0.9] };
export const BOUND = 46, ALOFT = 0.34;         // ticks from one leap to the next, and the share of it spent in the air

// An invited breach has its own run-up, independent of the free swimming
// cycle. The simulation and the renderer both use the same fraction.
export function boundAt(a:Pick<Animal,'id'|'plan'|'actUntil'>,tick:number){
  return a.plan==='breach'?clamp(1+(tick-a.actUntil+4)/BOUND,0,1):((tick+a.id*17)%BOUND)/BOUND;
}
/** The expanding wake stays on the water while the swimmer is in the
 * air. Derive the wavefront from the same clock as the leap so a paused
 * postcard and a reloaded zoo show the same rings. */
export function breachWake(a:Pick<Animal,'id'|'species'|'act'|'actUntil'|'plan'>,tick:number,above:number){
  if(a.act!=='play'||!GAMES[a.species]?.[1])return;
  const phase=(boundAt(a,tick)-(1-ALOFT))/ALOFT;
  if(phase<=0)return;
  // Allow a short wash after impact. A spontaneous leap can be called
  // off by a wall, so only show spray if it reaches the surface.
  const invited=a.plan==='breach';
  const strength=invited?ease(phase/.14)*ease((a.actUntil-tick)/4):ease((above+.08)/.17)*ease((1-phase)/.1);
  if(!strength)return;
  const wash=invited?Math.max(0,tick-a.actUntil+4)/(BOUND*ALOFT):0;
  return {phase:phase+wash,strength};
}
/** Two complete turns between leaving the water and touching down.
 * Sample the simulation clock so a paused or replayed leap looks the same. */
export function spinnerRoll(a:Pick<Animal,'id'|'plan'|'actUntil'>,tick:number){
  const over=(boundAt(a,tick)-(1-ALOFT))/ALOFT;
  const t=clamp((over-.136)/.752,0,1);
  return 4*Math.PI*t*t*(3-2*t);
}

/** A big whale comes out head first and falls onto one flank. The
 * smaller dolphins and sharks keep their own spins and diving arcs. */
export const sideBreach=(id:SpeciesId)=>id==='bowhead_whale'||id==='right_whale'||id==='gray_whale'||id==='pilot_whale'||id==='humpback'||id==='sperm_whale';
export interface BreachPose { pitch:number; roll:number; weight:number }
function ease(t:number){const u=clamp(t,0,1);return u*u*(3-2*u);}
export function breachPose(a:Pick<Animal,'species'|'id'|'plan'|'actUntil'>,tick:number,above:number):BreachPose|undefined{
  if(!sideBreach(a.species))return;
  const t=(boundAt(a,tick)-(1-ALOFT))/ALOFT;
  const invited=a.plan==='breach';
  // A free swimmer can abandon takeoff if there is a wall ahead.
  const weight=invited?ease((t+.39)/.49)*ease((a.actUntil-tick)/4.2):
    ease((above+.17)/.36)*ease((1-t)/.18);
  if(!weight)return;
  const turn=ease((t-.16)/.84),side=a.id%2?1:-1;
  const pitch=(a.species==='pilot_whale'?.97:1.18)-1.31*ease((t-.05)/.946);
  const roll=side*turn*(a.species==='pilot_whale'?.82:1.24);
  return {weight,pitch,roll};
}
