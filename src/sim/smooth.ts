// Easing rough ground. Land comes in whole levels, so plain averaging gets nowhere: half a level rounds back to where it was, and two
// neighbors that swap heights go on swapping forever, with the player paying each time.
import type { World } from '../core/types.ts';
import { MAX_STEP } from './world.ts';

/** How far a corner is pulled towards the eight around it: the sum of the differences, and how many there are. All eight, because along
 *  a straight bank the two beside a corner are level with it, and of only four they would hold it where it is. */
function pull(w: World, at: (v: number) => number, v: number): [sum: number, n: number] {
  const W = w.w + 1, x = v % W, y = (v / W) | 0, here = at(v);
  let sum = 0, n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if ((!dx && !dy) || x + dx < 0 || y + dy < 0 || x + dx > w.w || y + dy > w.h) continue;
    sum += at(v + dy * W + dx) - here; n++;
  }
  return [sum, n];
}

/** One stroke over these corners: each moves a level at the most, towards the average of its neighbors. `rough` are corners that are
 *  held in place and would have moved.
 *
 *  A corner moves only when its neighbors are more than half a level away on average. Every such move makes the sum of the squared
 *  steps between neighbors smaller, by a whole number, so strokes over the same ground always come to an end. For that no two
 *  neighbors may move at once, hence the four rounds. A move that would leave a step too steep to keep is not made, so nothing
 *  outside the stroke is ever dragged along. */
export function easeEarth(w: World, corners: Iterable<number>, held: (v: number) => boolean): { want: Map<number, number>; rough: number[] } {
  const W = w.w + 1, want = new Map<number, number>(), rounds: number[][] = [[], [], [], []], rough: number[] = [], at = (v: number) => want.get(v) ?? w.heights[v];
  for (const v of [...new Set(corners)].sort((a, b) => a - b)) rounds[(v % W) % 2 + ((v / W) | 0) % 2 * 2].push(v);
  for (const round of rounds) for (const v of round) {
    const [sum, n] = pull(w, at, v);
    if (Math.abs(sum) * 2 <= n) continue;
    if (held(v)) { rough.push(v); continue; }
    const x = v % W, y = (v / W) | 0, l = at(v) + Math.sign(sum);
    if ([x > 0 ? v - 1 : v, x < w.w ? v + 1 : v, y > 0 ? v - W : v, y < w.h ? v + W : v].every(j => j === v || Math.abs(at(j) - l) <= MAX_STEP)) want.set(v, l);
  }
  return { want, rough };
}
