// How long a day out is in this zoo. A day was planned by the number of exhibits alone, which suits a zoo a few minutes' walk across.
// In a big one most exhibits lie farther from the gate than a party could walk to, look at and walk back from, so everybody saw the
// two or three nearest and went home, and the far half of the zoo stood empty. People give a bigger zoo a longer day.
import type { Sim } from '../core/types.ts';
import { entranceTile, FAR, field, pathRevision, viewSpotInfo, viewStamp } from './paths.ts';
import { LAST_CALL } from './trail-planner.ts';

/** Steps from the gate that a day already has time for. Most of a compact zoo lies within them, and its day is as long as it was. */
export const NEARBY = 45;
/** Ticks a day gains for each step the far side lies beyond that: the walk out and back at a guest's pace, and as much again for
 *  the meals, seats and stops a longer walk brings with it. Measured on a 90-exhibit zoo: at half this, parties still saw under
 *  four exhibits and the far half of the zoo a twentieth of the visitors of the near half. */
export const PER_STEP = 16;         // four steps' worth of walking at a quarter tile a tick
/** The most a long walk can add: ticks. Past this a zoo needs a train, not a longer day. */
export const LONGEST = 1400;

interface Reach { tick: number; edits: number; key: string; far: number }
const reach = new WeakMap<Sim, Reach>();
/** Steps from the gate to the exhibit that three quarters of the occupied ones are nearer than, by the paths and rides guests use. */
export function farSide(s: Sim): number {
  const { tick } = s.state, { edits } = s, had = reach.get(s), built = `${pathRevision(s)} ${viewStamp(s)}`;
  // Every party asks. Animals come and go without anything being built, so who lives where is looked at once a tick.
  if (had && had.tick === tick && had.edits === edits && had.key.startsWith(built + ' ')) return had.far;
  const lived = new Set<number>(); for (const a of s.state.animals) lived.add(a.exhibit);
  const homes = s.state.exhibits.filter(e => lived.has(e.id)), key = `${built} ${homes.map(e => e.id).join()}`;
  if (had?.key === key) { had.tick = tick; had.edits = edits; return had.far; }
  const steps = field(s, entranceTile(s)), all: number[] = [];
  for (const e of homes) {
    let near = FAR;
    for (const p of viewSpotInfo(s, e.id)) if (steps[p.tile] < near) near = steps[p.tile];
    if (near < FAR) all.push(near);
  }
  all.sort((a, b) => a - b);
  const far = all.length ? all[Math.min(all.length - 1, Math.floor(all.length * 0.75))] : 0;
  reach.set(s, { tick, edits, key, far }); return far;
}
/** When everybody starts for home, however the day has gone: ticks after arriving. */
export const closingTime = (s: Sim): number => LAST_CALL + longWalk(s);
export const longWalk = (s: Sim): number => Math.min(LONGEST, Math.round(PER_STEP * Math.max(0, farSide(s) - NEARBY)));
