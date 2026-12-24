// Small anatomical details shared by the Fossil Coast drawings.
import { blot, type Shape, type V3, type Slice, type Paint, type LoftOpts } from './animals-rig.ts';

export const bone = '#E7D6AF',
  keratin = '#342932',
  pupil = '#19171A';
export const up: V3 = [0, 1, 0],
  side: V3 = [0, 0, 1];

/** Draw each piece of a swimmer from a common profile. The split rings
 * sit on the animation pivots and have identical shape, colour and normals. */
export function profile(slices: Slice[], paint: Paint, options: Omit<LoftOpts, 'span'> = {}) {
  return (s: Shape, first: number, end: number) => s.hull(slices, paint, { ...options, span: [first, end] });
}

/** Recessed orbital mask, iris and the light on the cornea. */
export function orbit(s: Shape, x: number, y: number, size: number, iris = '#CE8933', rim = '#392930'): void {
  if (s.fine) s.stamp(blot(x - 0.14 * size, y, size * 1.56, 8, 0.045, 1.24, 1), rim, { eps: 0.004 });
  s.gaze(x, y, size, iris).gaze(x + 0.08 * size, y + 0.02 * size, size * 0.69, pupil);
}

/** A tooth row follows the actual jaw margin. Shorten the teeth at either end. */
export function teeth(s: Shape, from: V3, to: V3, count: number, length: number, lower = false): void {
  const step = (to[0] - from[0]) / count;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count,
      x = from[0] + t * (to[0] - from[0]),
      y = from[1] + t * (to[1] - from[1]);
    const z = from[2] + t * (to[2] - from[2]),
      h = length * (0.63 + 0.37 * Math.sin(Math.PI * t) + 0.08 * Math.cos(i * 2.9));
    for (const d of [-1, 1])
      s.stud([x, y, z * d], [0, lower ? 1 : -1, 0], step * 0.27, h, bone, { long: 1.24, sides: 5, lean: [-h * 0.19, 0, 0] });
  }
}

/** Shingles with their roots buried in the underlying muscle. */
export function plume(
  s: Shape,
  start: V3,
  end: V3,
  n: number,
  back: number,
  drop: number,
  colors: string[],
  width: number,
  crest = false,
): void {
  for (let i = 0; i < n; i++) {
    if (!s.fine && i % 2) continue;
    const f = i / (n - 1),
      x = start[0] * (1 - f) + end[0] * f,
      y = start[1] * (1 - f) + end[1] * f;
    const z = start[2] * (1 - f) + end[2] * f,
      u = 0.88 + 0.14 * Math.cos(i * 4.87);
    for (const d of [-1, 1])
      s.lock(
        [x, y, d * z],
        [x - back * u, y - drop * u, d * (z + width * 0.39)],
        width,
        [0, crest ? 1 : 0.29, d * (crest ? 0.37 : 1)],
        colors[i % colors.length],
        colors[(i + 1) % colors.length],
      );
  }
}
