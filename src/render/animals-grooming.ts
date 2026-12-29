// Two sitting together: one parts the other's fur with both hands, picks, and now and then puts what it found in its mouth.
import type { Tending } from '../core/grooming.ts';
import type { Cue, Pose } from './animals-motion.ts';
import type { V3 } from './animals-rig.ts';

const hands: V3 = [0, 0, 0];
/** Where a hand of the groomer is, in drawing units from the ground under its middle. One shared answer, to be read at once. */
export function tendingHand({ t, near, high, side }: NonNullable<Cue['tend']>, right: number): Readonly<V3> {
  // Both hands work over the fur together. One holds it open while the other combs and picks.
  const comb = Math.max(0, Math.sin(t * 5.3 + (right > 0 ? 0 : Math.PI)));
  hands[0] = near - .035 * comb; hands[1] = high + .055 * Math.sin(t * .61) + .035 * comb - .012 * right; hands[2] = side + .05 * Math.sin(t * .43 + 1) + right * (.034 + .014 * comb);
  return hands;
}
/** The posture on top of sitting down. */
export function tend(g: Pose, c: Tending, seed: number): void {
  const { on, t, taste } = c, slow = Math.sin(t * .7 + seed * 9);
  g.still = .5;
  if (c.grooming) {
    // Bent close over its work, with its eyes on its own fingers.
    g.rear -= .13 * on; g.reach = on; g.head -= on * (.26 - .16 * taste + .03 * Math.sin(t * 5.3)); g.hyaw = .1 * slow * on;
    g.jaw = .09 * taste * Math.abs(Math.sin(t * 13)); g.ears = 0;
  } else {
    // It lets its head sink and leans a little into the hands.
    g.head -= .2 * on + .05 * slow * on; g.tilt = .1 * on * slow; g.nyaw = .12 * slow; g.roll = .035 * Math.sin(t * 2.65) * on;
  }
}
