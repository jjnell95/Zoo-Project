// What a pond swimmer is doing under and over the surface: diving, dipping its bill, standing up out of the water for a look round.
// It is all read from the clock, so nothing is saved, the simulation never hears of it, and a party that fishes together keeps time.
import type { Animal, PropId, Sim, SpeciesId } from '../core/types.ts';
import { clamp } from '../core/grid.ts';
import { FLEDGED } from '../core/fishing.ts';

export interface Dip {
  under: number;                         // how far it would go down, 0 afloat .. 1 along the bottom
  up: number;                            // how far it stands up out of the water, 0..1
  beat: number;                          // where it is in a scoop of the bill, 0..1, and -1 when it is not fishing
}
const smooth = (t: number) => t * t * (3 - 2 * t);
/** 1 between a and b on a clock that runs from 0 to 1, with soft ends `e` wide. */
const between = (q: number, a: number, b: number, e = 0.05) => smooth(clamp((q - a) / e, 0, 1)) * smooth(clamp((b - q) / e, 0, 1));
const clock = (tick: number, period: number, lead = 0) => { const q = tick / period + lead; return q - Math.floor(q); };

/** Ticks from one scoop of a pelican's bill to the next. */
const SCOOP = 52;
function drive(a: Pick<Animal,'plan'>,tick:number,out:Dip) {
  if (a.plan === 'fish' || Math.floor(tick / SCOOP) % 2 === 0) out.beat = clock(tick, SCOOP);
}
const DIVERS: Partial<Record<SpeciesId, (a: Pick<Animal, 'id' | 'plan'>, tick: number, out: Dip) => void>> = {
  mata_mata:(_a,tick,out)=>{out.under=.62*between(clock(tick,113),.062,.68,.157);},
  saltwater_crocodile:(_a,tick,out)=>{out.under=.88*between(clock(tick,139),.15,.57,.09);},
  spectacled_caiman:(a,tick,out)=>{out.under=.8*between(clock(tick,110,a.id*.49),.23,.71,.089);},
  // Down for the better part of ten seconds, then up to chew what is in its cheeks. No two of them together.
  platypus: (a, tick, out) => { out.under = between(clock(tick, 128, (a.id % 7) * 0.37), 0.1, 0.8); },
  // The line dives by turns, so there is always a head up. Idling, the whole family stands up at once to see who is coming.
  river_otter: (a, tick, out) => {
    if (a.plan === 'fish') out.under = 0.85 * between(clock(tick, 46, (a.id % 3) / 3), 0.12, 0.62, 0.09);
    else { const q = clock(tick - (a.id % 4) * 3, 120); if (!a.plan) out.up = between(q, 0.05, 0.56); out.under = 0.9 * between(q, 0.66, 0.9); }
  },
  // Every bill goes in at the same moment. Between two drives they only sit on the water every other time.
  pelican:drive, australian_pelican:drive,
  // Each brown pelican breaks off on its own plunge and comes up to drain the pouch.
  brown_pelican:(a,tick,out)=>{
    if(a.plan!=='fish')return;
    out.beat=clock(tick,70,a.id*.382);
    out.up=between((out.beat+.24)%1,.02,.36,.124);
    out.under=between(out.beat,.089,.35,.097)*.77;
  },
  // A booby goes up quicker, folds its wings and drops in nearly upright. It is down for less than two seconds.
  blue_footed_booby:(a,tick,out)=>{
    if(a.plan!=='fish')return;
    out.beat=clock(tick,56,a.id*.382);
    out.up=between((out.beat+.27)%1,.02,.35,.075);
    out.under=.96*between(out.beat,.088,.34,.058);
  },
};
const calm: Dip = { under: 0, up: 0, beat: -1 }, now: Dip = { ...calm };
/** One shared answer, to be read at once. Children keep their heads up. */
export function dipOf(a: Animal, tick: number, grown: number): Readonly<Dip> {
  now.under = now.up = 0; now.beat = -1; const go = a.act === 'swim' && !a.sick && !(a.species === 'blue_footed_booby' && grown < FLEDGED) ? DIVERS[a.species] : undefined;
  if (go) go(a, tick, now); if (grown < 0.35) now.under *= 0.4; return now;
}
export const dives = (s: SpeciesId): boolean => !!DIVERS[s];

/** The bill of a fishing pelican through one scoop: down and open, forward through the fish, up with a full pouch while the water runs out, and a toss to swallow. */
export function scoop(beat: number): { down: number; open: number; full: number; toss: number } {
  if (beat < 0) return { down: 0, open: 0, full: 0, toss: 0 };
  return { down: between(beat, 0.04, 0.36, 0.09), open: between(beat, 0.08, 0.34, 0.07), full: between(beat, 0.16, 0.74, 0.12), toss: between(beat, 0.56, 0.84, 0.1) };
}
/** The moment in a scoop when the bills break the surface. */
export const PLUNGE = 0.1;

type Hue = readonly [number, number, number];
const BROWN: Hue = [1.04, .88, .62], GREEN: Hue = [.72, 1.02, .74], RED: Hue = [1.16, .74, .72], BARE: Hue = [1.1, 1.06, .96];
const WEEDS: Partial<Record<PropId, Hue>> = {
  kelp: BROWN, ribbon_kelp: BROWN, feather_boa_kelp: BROWN, bladderwrack: BROWN, sea_palm: BROWN, seagrass: GREEN, surfgrass: GREEN, sea_lettuce: GREEN, dulse: RED, irish_moss: RED, coralline: RED, sea_fan: RED,
};
/** The colours of the nearest weed, for whoever hides among it. Paler over bare sand. */
export function disguise(sim: Sim, a: Animal): Hue {
  const w = sim.state.world.w, x = Math.floor(a.x), y = Math.floor(a.y); let best = 1.6, hue = BARE;
  for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) for (const p of sim.d.propsAt?.get(j * w + i) ?? []) { const c = WEEDS[p.def], d = c ? Math.hypot(p.x - a.x, p.y - a.y) : 9; if (d < best) { best = d; hue = c!; } }
  return hue;
}
