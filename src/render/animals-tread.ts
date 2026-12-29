// The steps of a booby's dance: one foot, the other foot, then the bill to the sky. Read from the time the pair has been together,
// so both birds keep one clock through a save, and nothing has to be stored.
import { clamp } from '../core/grid.ts';
import type { Cue } from './animals-motion.ts';

/** Seconds from one showing of the first foot to the next, and how far the partner's answer is behind. */
export const TREAD = 4.7, ANSWER = 0.55;
const STEP = 1.1;                        // seconds a foot takes to come up, be seen and go down
export interface Tread { side: 1 | -1; lift: number; sky: number }
const ramp = (q: number, a: number, b: number) => { const t = clamp((q - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const now: Tread = { side: 1, lift: 0, sky: 0 };
/** One shared answer, to be read at once. */
export function treadAt(c: Pick<Cue, 'displayTime' | 't' | 'seed' | 'male'>): Readonly<Tread> {
  const q = c.displayTime === undefined ? c.t + c.seed * 9 : c.displayTime - 0.25 - (c.male ? 0 : ANSWER);
  now.side = 1; now.lift = now.sky = 0; if (q < 0) return now;
  const u = q % TREAD, n = Math.floor(u / STEP), v = u - n * STEP;
  if (n < 2) { now.side = n ? -1 : 1; now.lift = ramp(v, 0, 0.36) * (1 - ramp(v, 0.72, STEP)); }
  now.sky = ramp(u, 2.15, 2.85) * (1 - ramp(u, 3.95, 4.55)); return now;
}
