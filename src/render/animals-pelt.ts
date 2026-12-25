// Long hair. Locks grow out of whatever has been drawn so far, evenly spread, in the color of the skin under them, and lie the
// way the coat runs. They break the outline, so that a shaggy animal is soft at the edge and not turned on a lathe. In front of the
// wildlife camera there are a few times as many, and from further off a handful stand for all of them.
import type { RGB, Root, Shape, V3 } from './animals-rig.ts';

export interface Pelt {
  n: number;                                     // locks in the everyday drawing, both sides together
  close?: number;                                // and in the close one, 2.6 times as many when not given
  far?: number;                                  // and from further off, where each costs three facets. None when not given
  long: number | ((x: number, y: number, z: number) => number);
  wide: number;
  /** The way the hair runs at a point. It is laid along the skin, so any rough direction will do. */
  flow: (x: number, y: number, z: number) => V3;
  hang?: number;                                 // how far the tips are drawn down by their own weight, against the length
  lift?: number;                                 // how far the tips stand off, against the length
  keep?: (x: number, y: number, z: number, out: V3) => boolean;
  tint?: number;                                 // how much lighter the tips are than the skin under them, 0.25 is a quarter
  tip?: string | RGB;                            // or a color of their own
  color?: string;                                // of the few that stand for all of them, and of the rest too when `own`
  own?: boolean;
  both?: boolean;                                // a body in the middle: grown on the right and mirrored to the left
  last?: boolean;                                // only on the form that was drawn last
  seed?: number;
  loose?: boolean;                               // hair that hangs free, and can be seen from behind
}
export function pelt(s: Shape, o: Pelt): void {
  const all = s.fine ? (s.detail > 1 ? o.close ?? Math.round(o.n * 2.6) : o.n) : o.far ?? 0; if (!all) return;
  // Many short locks lie closer than a few that have to cover the same ground.
  const n = o.both ? Math.ceil(all / 2) : all, k = s.fine ? (s.detail > 1 ? 0.8 : 1) : 1.7, wide = o.wide * k, long = typeof o.long === 'number' ? () => o.long as number : o.long;
  const keep = (r: Root) => (!o.both || r.at[2] > 0.001) && (o.keep?.(r.at[0], r.at[1], r.at[2], r.out) ?? true);
  s.measure(); s.thin = !o.loose;
  for (const r of s.roots(n, o.seed ?? 1, keep, o.last)) {
    const [x, y, z] = r.at, N = r.out, f = o.flow(x, y, z), d = f[0] * N[0] + f[1] * N[1] + f[2] * N[2], t: V3 = [f[0] - N[0] * d, f[1] - N[1] * d, f[2] - N[2] * d], m = Math.hypot(...t) || 1;
    const L = long(x, y, z) * (0.74 + 0.52 * r.odd), fall = (o.hang ?? 0) * L, up = (o.lift ?? 0.16) * (0.6 + 0.8 * ((r.odd * 7.3) % 1)), h = 1 / Math.hypot(1, up), sink = 0.05 * wide;
    const root: V3 = [x - N[0] * sink, y - N[1] * sink, z - N[2] * sink], tip: V3 = [x + (t[0] / m + N[0] * up) * L * h, y + (t[1] / m + N[1] * up) * L * h - fall, z + (t[2] / m + N[2] * up) * L * h];
    const hue = o.own || !s.fine ? o.color! : r.hue, light = 1 + (o.tint ?? 0.25) * (0.4 + 1.2 * ((r.odd * 3.7) % 1)), end = o.tip ?? (typeof hue === 'string' ? hue : hue.map(v => Math.min(1, v * light)) as RGB);
    s.lock(root, tip, wide * (0.8 + 0.4 * ((r.odd * 5.1) % 1)), N, hue, end);
    if (o.both) s.lock([root[0], root[1], -root[2]], [tip[0], tip[1], -tip[2]], wide * (0.8 + 0.4 * ((r.odd * 5.1) % 1)), [N[0], N[1], -N[2]], hue, end);
  }
  s.thin = false;
}
