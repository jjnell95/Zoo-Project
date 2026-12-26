// Flower beds in every colour, and hedges clipped into animals: the pretty things along the paths.
import * as THREE from 'three';
import type { SpeciesId } from '../core/types.ts';
import { lathe, facet, orb, upper, TAU, type Tones, type V2, type V3 } from './models-util.ts';
import { by, type Grow } from './models-trees.ts';
import { rgb, blend, shade, ramp } from './models-foliage.ts';
import { C, pick } from './models-parts.ts';
import { beast } from './models-beasts.ts';

const SHRUB = (s: Parameters<typeof by>[0]) => by<Tones>(s, ['#A5D862', '#6DB445', '#3F8534'], ['#8FCB55', '#5CA43C', '#357A2E'], ['#A3BF55', '#76963F', '#4E6B2E'], ['#7DA65E', '#527F48', '#34593A']);
/** A round bed inside a ring of stones, planted in rings of colour. Winter leaves it green, with a few brave ones. */
const bed = (sets: [string[], string[], string[]]): Grow => (k, v, s, r) => {
  const long = v === 1 ? 0.78 : 1, R = 0.3; k.add(lathe([[1, 0], [0.97, 0.05], [0.6, 0.085], [0, 0.1]], 16), '#5E3F27', { s: [R, 1, R * long] });
  const n = 13; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + v, q = 0.9 + r() * 0.25; facet(k, lathe([[0.86, 0], [1, 0.4], [0.6, 0.9], [0, 1]], 7, { wob: 0.1, seed: i + v * 9 }), [['#DDD4C4', '#BDB2A0', '#93887A'], ['#CFC5B4', '#AFA391', '#867B6C']][i % 2] as Tones, { p: [Math.cos(a) * R * 1.06, 0, Math.sin(a) * R * long * 1.06], s: [0.07 * q, 0.075 * q, 0.056 * q], r: [0, -a + 1.57, 0] }, 0.1); }
  const cols = s === 'winter' ? ['#5F8F4A', '#7BA35B', '#FFFFFF'] : sets[v], m = s === 'winter' ? 22 : 40, heads: V3[][][] = [[], [], []], eyes: V3[][] = [], T = SHRUB(s);
  for (let i = 0; i < m; i++) {
    const a = i * 2.39996 + v, q = Math.sqrt((i + 0.5) / m), x = Math.cos(a) * q * R * 0.9, z = Math.sin(a) * q * R * long * 0.9, h = 0.225 - q * q * 0.08 + r() * 0.02, w = 0.034 + r() * 0.008, ring = q > 0.72 ? 0 : q > 0.38 ? 1 : 2, lx = Math.cos(a) * 0.35 * q, lz = Math.sin(a) * 0.35 * q;
    heads[ring].push(Array.from({ length: 10 }, (_, j): V3 => { const t = -(j / 10) * TAU, c = Math.cos(t) * w * (j % 2 ? 0.62 : 1.12), d = Math.sin(t) * w * (j % 2 ? 0.62 : 1.12); return [x + c, h - (c * lx + d * lz) + (j % 2 ? 0 : 0.005), z + d]; })); if (i % 2 || ring === 2) eyes.push(Array.from({ length: 5 }, (_, j): V3 => { const t = -(j / 5) * TAU, c = Math.cos(t) * w * 0.34, d = Math.sin(t) * w * 0.34; return [x + c, h + 0.007 - (c * lx + d * lz), z + d]; }));
  }
  for (let i = 0; i < 24; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 24); k.bunch('broad', [Math.cos(a) * q * R * 0.88, 0.125 + (1 - q) * 0.03, Math.sin(a) * q * R * long * 0.88], 0.075, shade(ramp(T, 0.35 + r() * 0.5), 1), [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], Math.floor(r() * 8)); }
  k.mark('heads', () => heads.forEach((h, i) => upper(k, h, cols[i]))); if (s !== 'winter') upper(k, eyes, '#F6B72C');
};
const RED: [string[], string[], string[]] = [['#E0282F', '#FF5A52', '#FFFFFF'], ['#FF6B5E', '#D81F2A', '#FFD84F'], ['#C9182B', '#F2433F', '#FFB3A8']], YELLOW: typeof RED = [['#FFC928', '#FFE36B', '#FF9A2E'], ['#FFE36B', '#FFB81F', '#FFFFFF'], ['#FF9F2B', '#FFD03A', '#FFF1B0']], PURPLE: typeof RED = [['#8A4FCB', '#B98AE8', '#FFFFFF'], ['#6C5BD8', '#9A6BE0', '#FFB6E0'], ['#B98AE8', '#7A3FC0', '#F2E3FF']], MIXED: typeof RED = [['#F2433F', '#FFC928', '#FFFFFF'], ['#F78FB6', '#FFFFFF', '#8A4FCB'], ['#FF9A2E', '#F2433F', '#FFE36B']];

/** Any animal, clipped out of a hedge: leaves all over the shape of the real one. */
const clipped = (id: SpeciesId, len: number, plain: number, leaf: number, count: number, tub: number): Grow => (k, v, s, r) => {
  const T = SHRUB(s), g = beast(id, plain, 'm', true), P = g.attributes.position.array as Float32Array, turn = [0, 0.5, -0.5][v], c = Math.cos(turn), n = Math.sin(turn), y0 = tub ? 0.13 : 0.03, at = (x: number, y: number, z: number): V3 => [(x * c + z * n) * len, y0 + y * len, (-x * n + z * c) * len];
  if (tub) { k.add(lathe([[tub * 0.8, 0], [tub, 0.13], [tub * 1.08, 0.135], [tub * 1.08, 0.165], [tub * 0.94, 0.165], [0, 0.15]], 14), '#C9704A'); k.add(lathe([[tub * 0.86 + 0.004, 0.045], [tub * 0.92 + 0.004, 0.085]], 14), [C.yellow, C.white, C.sky][v]); }
  else { const oval = (q: number): V2[] => Array.from({ length: 20 }, (_, i): V2 => { const a = (i / 20) * TAU; return [Math.cos(a) * len * 0.6 * q, Math.sin(a) * len * 0.36 * q]; }); k.slab(oval(1), 0.05, C.stoneLight, { r: [-Math.PI / 2, 0, turn], p: [0, 0.025, 0] }); k.slab(oval(0.9), 0.02, '#5E3F27', { r: [-Math.PI / 2, 0, turn], p: [0, 0.046, 0] }); }
  // The shape itself, dark inside, with leaves scattered evenly over its skin.
  const area: number[] = []; let sum = 0; for (let i = 0; i < P.length; i += 9) { const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], w = P[i + 6] - P[i], h = P[i + 7] - P[i + 1], d = P[i + 8] - P[i + 2]; sum += Math.hypot(uy * d - uz * h, uz * w - ux * d, ux * h - uy * w) / 2; area.push(sum); }
  const body = new THREE.BufferGeometry(), q = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const p = at(P[i], P[i + 1], P[i + 2]); q[i] = p[0]; q[i + 1] = p[1]; q[i + 2] = p[2]; } body.setAttribute('position', new THREE.BufferAttribute(q, 3));
  k.dress(body, (x, y, z, up) => blend(rgb(T[2]), rgb(T[1]), Math.max(0, Math.min(1.25, 0.6 + up * 0.5 + (pick(Math.round(x * 40), Math.round(y * 40), Math.round(z * 40)) - 0.5) * 0.4))));
  for (let i = 0; i < count; i++) {
    const want = ((i + r()) / count) * sum; let lo = 0, hi = area.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (area[m] < want) lo = m + 1; else hi = m; } const o = lo * 9; let a = r(), b = r(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
    const pt = [0, 1, 2].map(j => P[o + j] + (P[o + 3 + j] - P[o + j]) * a + (P[o + 6 + j] - P[o + j]) * b), ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], w = P[o + 6] - P[o], h = P[o + 7] - P[o + 1], d = P[o + 8] - P[o + 2], N = [uy * d - uz * h, uz * w - ux * d, ux * h - uy * w], l = Math.hypot(...N) || 1, up = N[1] / l; if (up < -0.5) continue;
    k.bunch('small', at(pt[0], pt[1], pt[2]), leaf * (0.8 + r() * 0.4), ramp(T, 0.42 + up * 0.36 + (r() - 0.5) * 0.4), [(N[0] / l) * c + (N[2] / l) * n, up + 0.15, -(N[0] / l) * n + (N[2] / l) * c], Math.floor(r() * 8));
  }
  if (s === 'spring') for (let i = 0; i < 12; i++) { const j = Math.floor(r() * (P.length / 9)) * 9, p = at(P[j], P[j + 1], P[j + 2]), o = orb(0.018, 5, 3); o.translate(p[0], p[1], p[2]); k.add(o, C.white); }
};
/** Rows of hedge meet edge to edge, so they stay square: a leafy block exactly half a tile wide. */
const hedgeRow: Grow = (k, _v, s, r) => {
  const T = SHRUB(s), a = 0.25, b = 0.222, h = 0.47, sq = (q: number, y: number): V3[] => [[-q, y, -q], [q, y, -q], [q, y, q], [-q, y, q]], lo = sq(a, 0), mid = sq(a, h * 0.88), top = sq(b, h), side: V3[][] = [], bevel: V3[][] = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; side.push([lo[i], mid[i], mid[j], lo[j]]); bevel.push([mid[i], top[i], top[j], mid[j]]); }
  upper(k, side, T[2]); upper(k, bevel, T[1]); upper(k, [[top[3], top[2], top[1], top[0]]], T[1]);
  for (let f = 0; f < 5; f++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const u = (i + 0.5 + (r() - 0.5) * 0.5) / 3 - 0.5, w = (j + 0.5 + (r() - 0.5) * 0.5) / 3, q = a - 0.012, p: V3 = f === 4 ? [u * 0.46, h, (w - 0.5) * 0.46] : f === 0 ? [u * 0.46, w * h * 0.95, q] : f === 1 ? [q, w * h * 0.95, -u * 0.46] : f === 2 ? [-u * 0.46, w * h * 0.95, -q] : [-q, w * h * 0.95, u * 0.46], N: V3 = f === 4 ? [0, 1, 0] : f === 0 ? [0, 0.35, 1] : f === 1 ? [1, 0.35, 0] : f === 2 ? [0, 0.35, -1] : [-1, 0.35, 0]; k.bunch('small', p, 0.09, ramp(T, (f === 4 ? 0.62 : 0.24 + w * 0.36) + (r() - 0.5) * 0.3), N, Math.floor(r() * 8)); }
  if (s === 'spring') for (let i = 0; i < 6; i++) { const o = orb(0.016, 5, 2); o.translate(((i * 0.618) % 1 - 0.5) * 0.4, h + 0.02, ((i * 0.38 + 0.2) % 1 - 0.5) * 0.4); k.add(o, C.white); }
};

export const GARDEN = { flower_bed: bed(MIXED), flower_bed_red: bed(RED), flower_bed_yellow: bed(YELLOW), flower_bed_purple: bed(PURPLE), clipped_hedge: hedgeRow, topiary: clipped('flamingo', 0.56, 0.025, 0.042, 150, 0.15), elephant_topiary: clipped('elephant', 1.06, 0.035, 0.06, 269, 0), giraffe_topiary: clipped('giraffe', 0.86, 0.028, 0.053, 236, 0) } satisfies Record<string, Grow>;
