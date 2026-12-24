import { clamp } from '../core/grid.ts';
import type { Cue, Joints } from './animals-motion.ts';

/** The blade sweeps forward, rotates nose-down into the power stroke, then
 * feathers on recovery. An animal turning right shortens its right stroke.
 * The hind pair follows the fore pair through its wake. */
function blade(j: Joints, name: string, beat: number, power: number, turn: number, pitch: number, dry: number): void {
  const pair = j.rig.duos.get(name);
  if (!pair) return;
  const cycle = beat + 0.19 * Math.cos(beat);
  const sweep = Math.sin(cycle),
    rise = Math.cos(cycle);
  for (const n of pair) {
    const side = j.rig.parts[n].side,
      inside = turn * side;
    const k = power * (1 - 0.32 * inside);
    j.rx[n] = side * (0.086 - k * 0.61 * rise + 0.19 * inside - 0.18 * dry);
    j.ry[n] = side * (k * (0.36 * rise - 0.21 * sweep) - 0.14 * inside - 0.27 * dry);
    j.rz[n] = -0.54 * k * sweep + pitch * 0.23 - 0.05 * inside;
  }
}

export function flippers(rear: string, lag: number, fore: number, hind: number) {
  return (j: Joints, c: Cue): void => {
    const B = c.phase * 2 * Math.PI,
      N = j.rig.neck;
    const k = (0.28 + 0.72 * c.mv + 0.14 * c.run) * (c.power ?? 1) * (1 - 0.62 * c.p.still) * (1 - 0.92 * c.dry);
    const bank = clamp(c.turn * 0.46, -1, 1) * (1 - c.dry),
      pitch = clamp(c.climb, -0.6, 0.6);
    blade(j, 'fin', B, fore * k, bank, pitch, c.dry);
    blade(j, rear, B - lag, hind * k, bank, -pitch, c.dry);
    j.oy[0] -= 0.009 * j.rig.spec.len * k * (fore * Math.cos(B) + hind * Math.cos(B - lag));
    j.rz[0] -= 0.021 * k * (fore * Math.cos(B) - hind * Math.cos(B - lag));
    // Long-necked swimmers trim the head through a dive and lift their
    // nostrils on reaching the surface without bending into a swan pose.
    for (let i = 0; i < N.length; i++) {
      const n = N[i],
        follow = i / N.length;
      j.rz[n] += ((0.17 * c.air - j.rz[0] * 0.46) * (1.4 - follow) + 0.038 * Math.sin(c.t * 0.76 - i * 0.84)) / N.length;
      j.ry[n] -= (bank * (0.23 + follow * 0.14)) / N.length;
    }
  };
}
