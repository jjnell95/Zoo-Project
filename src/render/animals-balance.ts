import { clamp } from '../core/grid.ts';
import type { Cue, Joints } from './animals-motion.ts';

/** Weight transfer for a dinosaur with its legs underneath it. Inertia runs
 * from a small running biped to the largest sauropods. Work in stride phase,
 * so even a very slow stride agrees with the side supporting the animal. */
export function balance(j: Joints, c: Cue, inertia: number): void {
  const r = j.rig,
    p = c.p,
    plan = r.plan;
  const upright = (1 - p.limp) * (1 - p.still) * (1 - p.sat) * (1 - Math.min(1, p.rear + p.foldH));
  if (upright < 0.001) return;
  const two = r.legs.length === 2,
    H = c.phase * 2 * Math.PI;
  const carried = upright * c.mv,
    walking = carried * (1 - 0.55 * c.run);
  const support = -Math.sin(H - 0.18 + c.run * 0.52);
  const twist = -(two ? 0.064 : 0.03) * carried * Math.cos(H - 0.12);
  const bend = clamp(c.turn * (0.31 + inertia * 0.15), -1, 1) * upright;
  // The hip comes through with the leg. The pelvis travels towards the
  // loaded leg, then compresses a little as the opposite foot takes over.
  j.oz[0] += r.legH * (two ? 0.075 : 0.035) * support * walking;
  j.oy[0] -= r.legH * (two ? 0.016 : 0.008) * (0.5 + 0.5 * Math.cos(H * 2 - 0.29)) * carried;
  j.ry[0] += twist;
  j.rx[0] += (0.029 * support * walking + 0.095 * bend * carried) * (1 - 0.44 * inertia);
  const sight = 1 - Math.min(1, Math.max(p.df, p.dh) + Math.abs(p.n0) * 0.8);
  const N = r.neck.length,
    T = r.tail.length;
  // Counter-rotate the neck to keep the gaze steady. Successive vertebrae
  // follow at different phases, so a long neck doesn't move as one rod.
  for (let i = 0; i < N; i++) {
    const n = r.neck[i],
      lag = i * (0.52 + 0.2 * inertia);
    j.ry[n] -= ((twist * 0.8 + bend * 0.24 + 0.036 * walking * Math.sin(H - lag)) * sight) / N;
    j.rz[n] -= ((0.023 + 0.012 * inertia) * carried * Math.sin(H * 2 + 0.92 - lag) * sight) / N;
    j.rx[n] -= (j.rx[0] * 0.5 * sight) / N;
  }
  if (r.head >= 0) {
    j.ry[r.head] -= (0.32 * bend + twist * (N ? 0.2 : 1)) * sight;
    j.rx[r.head] -= j.rx[0] * (N ? 0.45 : 0.82) * sight;
    j.rz[r.head] += 0.014 * carried * Math.sin(2 * H + 0.79 - N * 0.36) * sight;
  }
  // Stiffer bases and freer ends. A tail follows the old line of travel
  // as its owner steers, with a smaller excursion for a heavy club.
  for (let i = 0; i < T; i++) {
    const n = r.tail[i],
      t = (i + 1) / T,
      club = plan.tail === 'still';
    const swing = walking * (two ? 0.097 : 0.048) * Math.sin(H - t * (1.1 + inertia));
    j.ry[n] *= 0.42 + 0.4 * t;
    j.ry[n] += ((club ? 0.29 : 0.67) * bend * (1.28 - 0.48 * t) + swing - twist) / T;
    j.rx[n] *= 0.38;
  }
}
