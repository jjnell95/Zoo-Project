// Two sitting together: one parts the other's fur with both hands, picks, and now and then puts what it found in its mouth.
import type { Tending } from '../core/grooming.ts';
import type { Cue, Pose } from './animals-motion.ts';
import type { V3 } from './animals-rig.ts';

/** The coat of the one being groomed as its companion finds it, in the companion's drawing units: how far ahead, how high and how far to the right
 *  the middle of the sitting body is, and half its breadth and half its depth. */
export interface Coat { near: number; high: number; side: number; wide: number; deep: number }
/** `far` is the distance between the two, `way` the direction to the partner and `turned` its heading, both from the heading of the groomer.
 *  `size` is how large the partner is drawn beside the groomer. A lord's cape makes him broader.
 *  `rise` is how much higher it sits. */
export function coat(far: number, way: number, turned: number, size: number, cape: boolean, rise = 0): Coat {
  // Sitting, the trunk is well behind the middle it stands on.
  const back = (cape ? .17 : .135) * size;
  return { near: far * Math.cos(way) - back * Math.cos(turned), side: far * Math.sin(way) - back * Math.sin(turned), high: .41 * size + rise, wide: (cape ? .17 : .135) * size, deep: (cape ? .19 : .16) * size };
}
/** From the wrist to the tips of the bent fingers, less what sinks into the fur. */
const FINGERS = .05;
const hands: V3 = [0, 0, 0];
/** Where a wrist of the groomer is, in drawing units from the ground under its middle. One shared answer, to be read at once. */
export function tendingHand({ t, near, high, side, wide, deep }: NonNullable<Cue['tend']>, right: number): Readonly<V3> {
  // Both hands work over the fur together. One holds it open while the other combs and picks. They follow the round of the flank and never slip past it.
  const comb = Math.max(0, Math.sin(t * 5.3 + (right > 0 ? 0 : Math.PI))), across = Math.max(-.7 * deep, Math.min(.7 * deep, .035 * Math.sin(t * .43 + 1) + right * (.034 + .014 * comb)));
  hands[0] = near - wide * Math.sqrt(1 - (across / deep) ** 2) - FINGERS - .018 * comb; hands[1] = high + .055 * Math.sin(t * .61) + .035 * comb - .012 * right; hands[2] = side + across;
  return hands;
}
/** The posture on top of sitting down. */
export function tend(g: Pose, c: Tending & Coat, seed: number): void {
  const { on, t, taste } = c, slow = Math.sin(t * .7 + seed * 9);
  g.still = .5;
  if (c.grooming) {
    // Bent close over its work, with its eyes on its own fingers, and lower over somebody small.
    g.rear -= (.13 + .9 * Math.max(0, .42 - c.high)) * on; g.reach = on; g.head -= on * (.26 - .16 * taste + .03 * Math.sin(t * 5.3)); g.hyaw = .1 * slow * on;
    g.jaw = .09 * taste * Math.abs(Math.sin(t * 13)); g.ears = 0;
  } else {
    // It lets its head sink and leans a little into the hands.
    g.head -= .2 * on + .05 * slow * on; g.tilt = .1 * on * slow; g.nyaw = .12 * slow; g.roll = .035 * Math.sin(t * 2.65) * on;
  }
}
