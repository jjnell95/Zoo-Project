// Shared stems, leaves and blossoms. Leaves on the outside of a rosette
// arch away from the younger upright leaves in its centre.
import { by, type Grow } from './models-trees.ts';
import { ramp, rgb, shade, type Plant } from './models-foliage.ts';
import { blade, orb, pipe, TAU, type Season, type Tones, type V3 } from './models-util.ts';
import type { LeafId } from './view-texture.ts';

export const jade: Tones = ['#ABCE66', '#519447', '#164D3C'];
export const lime: Tones = ['#C7DC54', '#72A635', '#36551D'];
export const sage: Tones = ['#C5D59C', '#72976A', '#354E46'];
export const fall: Tones = ['#FFBB50', '#B64420', '#571725'];
export const straw: Tones = ['#EDDBA9', '#B88949', '#693D29'];
export const frost: Tones = ['#F0F3E9', '#94A897', '#46545B'];

export const root: V3 = [0, 0, 0];
export const ray = (a: number, d: number, y: number, p: V3 = root): V3 => [p[0] + Math.cos(a) * d, p[1] + y, p[2] + Math.sin(a) * d];
export function foliage(s: Season, summer: Tones = jade) {
  return by(s, lime, summer, straw, frost);
}

export function rosette(
  k: Plant,
  r: () => number,
  n: number,
  radius: number,
  height: number,
  w: number,
  tone: Tones,
  leaf: LeafId,
  p = root,
) {
  for (let i = 0; i < n; i++) {
    const f = (i + 0.3) / n,
      a = 2.4 * i + r() * 0.45,
      length = radius * (0.22 + f * 0.78) * (0.86 + r() * 0.21);
    const path = (t: number) => ray(a, length * t ** 1.36, height * t * (1.39 - 0.28 * f - t * (0.41 + 0.54 * f)), p);
    k.frond(leaf, [p, path(0.37), path(0.75), path(1)], [w * 0.56, w * 0.89, w, w * 0.83], ramp(tone, 0.045 + 0.21 * r()), {
      tip: ramp(tone, 0.65 + 0.34 * r() - 0.23 * f),
      n: ray(a, 0.84, 0.91),
    });
  }
}

/** A real cup stays readable from above and from a low wildlife camera. */
export function bloom(k: Plant, p: V3, a: number, color: string, radius: number, petals: number, lift: number) {
  for (let i = 0; i < petals; i++) {
    const dir = a + (TAU * i) / petals;
    k.sheet(
      blade(
        p,
        dir,
        radius,
        (radius * 4.69) / petals,
        lift + 0.13 * Math.cos(dir * 3),
        0.31,
        3,
        (t) => 0.22 + 0.78 * Math.sin(t * 2.4),
        0.28,
      ),
      color,
    );
  }
  k.add(orb(radius * 0.28, 6, 2), '#FFB316', { p: ray(0, 0, 0.14 * radius, p), s: [1, 0.73, 1] });
}

/** Long flower spikes, opening from the foot of each raceme upwards. */
export function spires(id: 'cardinal' | 'lupine' | 'fireweed'): Grow {
  return (k, v, s, r) => {
    const red = id === 'cardinal',
      pea = id === 'lupine';
    const colors = red ? ['#D61623', '#FF4232', '#F03127'] : pea ? ['#5041BC', '#7254EF', '#526BE2'] : ['#F143AC', '#DE2995', '#FC80BE'];
    const h = pea ? 0.35 : 0.54;
    const tone = foliage(s, pea ? sage : jade);
    rosette(k, r, 23, 0.227, h * 0.48, 0.045, tone, pea ? 'compound' : 'willow');
    for (let j = 0; j < 7; j++) {
      const turn = j * 2.4 + v,
        l = (0.73 + r() * 0.27) * h;
      const point = (t: number) => ray(turn, 0.077 * t + 0.03 * Math.sin(t * 3), l * t, ray(turn, (0.107 * j) / 7, 0));
      k.add(pipe([point(0), point(0.49), point(1)], [0.007, 0.005, 0.0025], 4), pea ? '#779266' : '#7D452D');
      for (let i = 0; i < 5; i++) {
        const a = turn + i * 2.4,
          p = point(0.109 + 0.095 * i);
        k.frond(pea ? 'compound' : 'willow', [p, ray(a, 0.055, 0.04, p), ray(a, 0.092, 0.053, p)], pea ? 0.043 : 0.031, ramp(tone, 0.37), {
          tip: ramp(tone, 0.85),
        });
      }
      if (s === 'winter') continue;
      const base = s === 'autumn' ? '#A86B49' : colors[v];
      for (let i = 0; i < 12; i++) {
        const t = i / 12,
          a = turn + i * 2.4,
          p = point(0.53 + t * 0.46),
          d = (1 - 0.67 * t) * (red ? 0.032 : pea ? 0.014 : 0.023);
        const col = shade(rgb(base), 0.72 + 0.42 * t + 0.23 * r());
        if (red) k.frond('petal', [p, ray(a, d, 0.018, p)], 0.019, col);
        k.bunch(pea ? 'umbels' : 'petal', ray(a, d, 0.006, p), d * (pea ? 1.62 : 1.01), col, ray(a, 0.75, 0.6), i % 4, pea ? 1.43 : 0.94);
      }
    }
  };
}
