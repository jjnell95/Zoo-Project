// Flower beds in every colour, and hedges clipped into animals: the pretty things along the paths.
import * as THREE from 'three';
import type { SpeciesId } from '../core/types.ts';
import { lathe, facet, orb, pipe, rod, upper, TAU, type Tones, type V2, type V3 } from './models-util.ts';
import { by, type Grow } from './models-trees.ts';
import { rgb, blend, shade, ramp, crown } from './models-foliage.ts';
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

/* ------------------------------------------------------------------ borders: the plants a gardener sets beside a path for their flowers */
const out = (a: number, d: number, y: number, o: V3 = [0, 0, 0]): V3 => [o[0] + Math.cos(a) * d, o[1] + y, o[2] + Math.sin(a) * d];
const BRONZE: Tones = ['#D9A25A', '#A85F33', '#6B3424'];
/** A low mound that carries a few very large double flowers: full in spring, half of them left by summer, bronze leaves in autumn. */
const peony: Grow = (k, v, s, r) => {
  const height = 0.34, n = 7 + v, lumps: number[][] = [], ends: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r() * 0.5, t = i / n, d = 0.05 + t * 0.16, end = out(a, d, height * (1 - 0.34 * t));
    k.add(pipe([out(a, d * 0.25, 0), out(a, d * 0.6, end[1] * 0.55), end], [0.013, 0.009, 0.005], 4), s === 'winter' ? '#7A5A3C' : '#6E7F3A');
    lumps.push([...end, 0.105 + r() * 0.025, height * 0.26]); ends.push(end);
  }
  if (s === 'winter') return;
  crown(k, s === 'autumn' ? BRONZE : SHRUB(s), lumps, 431 + v, 4, { leaf: 'broad', size: 0.115, dense: 0.7, flat: 0.9 });
  if (s === 'autumn') return;
  const hue = rgb(['#F28FB4', '#FFF4EC', '#C2274E'][v]), heart = rgb(['#FFD9E6', '#FFE9A8', '#F06A86'][v]);
  ends.forEach((p, i) => {
    const a = Math.atan2(p[2], p[0]), R = 0.088 + r() * 0.02, top: V3 = out(a, 0.045, 0.125, p);
    if (s === 'summer' && i % 2) return;
    k.bunch('bloom', top, R, shade(hue, 0.9 + r() * 0.2), out(a, 0.35, 0.94), i % 8, 0.92, a);
    for (let j = 0; j < 4; j++) { const q = a + j * 1.57 + 0.4; k.bunch('petal', out(q, R * 0.5, -R * 0.1, top), R * 0.62, shade(hue, 0.82 + r() * 0.3), out(q, 0.8, 0.55), j, 0.9, q); }
    k.bunch('petal', [top[0], top[1] + R * 0.25, top[2]], R * 0.5, heart, [0, 1, 0], i % 4);
  });
};
/** Two stems wound round each other to head height, and an umbrella of shoots that hangs with flowers in spring. */
const wisteria: Grow = (k, v, s, r) => {
  const H = 0.8 + v * 0.05, bark = '#6B5642', lumps: number[][] = [[0, H + 0.07, 0, 0.16, 0.08]], hang: V3[] = [];
  for (const turn of [0, Math.PI]) k.add(pipe(Array.from({ length: 6 }, (_, i): V3 => out(turn + i * 1.04, 0.036 * (1 - i / 10), H * i / 5)), [0.034, 0.03, 0.026, 0.022, 0.019, 0.016], 4), bark);
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7 + v * 0.4 + r() * 0.3, d = 0.2 + r() * 0.05, tip = out(a, d, H - 0.03 - r() * 0.05), mid = out(a, d * 0.55, H + 0.07);
    k.add(pipe([[0, H, 0], mid, tip], [0.016, 0.011, 0.005], 3), bark);
    lumps.push([...mid, 0.13, 0.07], [...tip, 0.11, 0.06]); hang.push(tip, out(a + 0.45, d * 0.98, H - 0.03), out(a - 0.3, d * 0.74, H - 0.01));
  }
  if (s === 'winter') { for (const p of hang) k.add(rod(p, [p[0], p[1] - 0.1, p[2]], 0.004, 3, 0.002), bark); return; }
  // The flowers come before most of the leaves, so spring is a thin green cap over the falls of blossom.
  const thin = s === 'spring';
  crown(k, by<Tones>(s, ['#C5E07A', '#8DBE52', '#4E8A3A'], ['#A8D060', '#62A244', '#2F6E33'], ['#F2D45C', '#D0A23A', '#8F6B2A'], BRONZE), thin ? lumps.map(([x, y, z, R, h]) => [x, y + 0.03, z, R * 0.72, h * 0.7]) : lumps, 977 + v, 4, { leaf: 'compound', size: thin ? 0.1 : 0.125, dense: thin ? 0.42 : 0.6, flat: 0.72 });
  if (s === 'autumn') return;
  const hue = rgb(['#9B7FE0', '#C9A9F2', '#F3EEFF'][v]), pale = blend(hue, rgb('#FFFFFF'), 0.4);
  hang.forEach((p, i) => {
    if (s === 'summer' && i % 3) return;
    const L = 0.3 + r() * 0.14, a = Math.atan2(p[2], p[0]), from = out(a, 0.035, -0.02, p), end: V3 = [from[0] + (r() - 0.5) * 0.03, from[1] - L, from[2] + (r() - 0.5) * 0.03], N = out(a, 0.85, 0.35);
    k.frond('spire', [end, [(from[0] + end[0]) / 2, from[1] - L * 0.5, (from[2] + end[2]) / 2], from], [0.02, 0.06, 0.052], pale, { tip: shade(hue, 0.85), n: N });
    for (let j = 0; j < 4; j++) { const t = (j + 0.25) / 4; k.bunch('bloom', [from[0] + (end[0] - from[0]) * t, from[1] - L * t, from[2] + (end[2] - from[2]) * t], 0.076 * (1 - t * 0.5), blend(hue, pale, t), N, (i + j) % 8, 1, j * 1.3); }
  });
};
/** Tulips in a round of turned soil: cups on straight stalks in spring and early summer, leaves alone in autumn, bare earth in winter. */
const tulips: Grow = (k, v, s, r) => {
  k.add(lathe([[0.215, 0], [0.2, 0.022], [0, 0.032]], 12), '#5E3F27');
  // Every season is fitted to the same height, so something has to stand when the bulbs are underground: the gardener's label.
  k.add(rod([0.15, 0, -0.1], [0.15, 0.3, -0.1], 0.007, 4), '#B08A57'); k.slab([[-0.035, 0], [0.035, 0], [0.035, 0.05], [-0.035, 0.05]], 0.008, '#F3EAD2', { p: [0.15, 0.265, -0.1], r: [0, 0.6, 0] });
  if (s === 'winter') { for (let i = 0; i < 9; i++) { const a = i * 2.39996 + v, q = Math.sqrt((i + 0.5) / 9), base: V3 = [Math.cos(a) * q * 0.15, 0.024, Math.sin(a) * q * 0.15]; k.add(rod(base, [base[0], 0.05 + r() * 0.02, base[2]], 0.006, 4, 0.002), '#A9C46A'); } return; }
  const cols = [['#E3262E', '#FFC928'], ['#F78FB6', '#FFFFFF'], ['#8A3FC0', '#FF9A2E']][v], T = SHRUB(s), n = 17;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + v, q = Math.sqrt((i + 0.5) / n), base: V3 = [Math.cos(a) * q * 0.17, 0.022, Math.sin(a) * q * 0.17], h = 0.2 + r() * 0.07, top: V3 = [base[0] + (r() - 0.5) * 0.03, h, base[2] + (r() - 0.5) * 0.03];
    for (const side of [0, 2.7]) k.frond('ribbon', [base, out(a + side, 0.03, h * 0.42, base), out(a + side, 0.065, h * 0.6, base)], [0.016, 0.021, 0.004], ramp(T, 0.3 + r() * 0.4));
    if (s === 'autumn' || (s === 'summer' && i % 3 === 0)) continue;
    k.add(rod(base, top, 0.005, 3, 0.004), '#7FA04A');
    k.add(lathe([[0.004, 0], [0.025, 0.03], [0.018, 0.06], [0, 0.05]], 5, { phase: i }), cols[q > 0.62 ? 1 : 0], { p: top });
  }
};
/** A stone urn on a plinth, planted full and trailing over the rim. The ivy stays green when the flowers are over. */
const urn: Grow = (k, v, s, r) => {
  const stone = ([['#E4DCCB', '#BFB5A2', '#8E8576'], ['#D9CDB6', '#B3A489', '#84775F'], ['#C9CED0', '#9FA6A9', '#70777A']] as Tones[])[v], T = SHRUB(s);
  facet(k, lathe([[0.165, 0], [0.165, 0.045], [0.125, 0.06], [0, 0.06]], 8), stone, {}, 0.08);
  facet(k, lathe([[0.075, 0.06], [0.047, 0.1], [0.04, 0.15], [0.06, 0.172]], 10), stone, {}, 0.08);
  facet(k, lathe([[0.06, 0.17], [0.13, 0.22], [0.17, 0.3], [0.18, 0.36], [0.192, 0.382], [0.172, 0.386], [0.15, 0.362], [0, 0.35]], 12), stone, {}, 0.08);
  crown(k, T, [[0, 0.4, 0, 0.14, 0.075], [0.06, 0.39, 0.05, 0.09, 0.06], [-0.06, 0.39, -0.04, 0.09, 0.06]], 613 + v, 4, { leaf: 'small', size: 0.085, dense: 0.75, flat: 0.8 });
  for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + v, L = 0.1 + r() * 0.09; k.frond('ribbon', [out(a, 0.13, 0.385), out(a, 0.2, 0.37), out(a, 0.215, 0.37 - L)], [0.02, 0.026, 0.008], ramp(T, 0.25 + r() * 0.3), { tip: ramp(T, 0.7) }); }
  if (s === 'winter') return;
  const cols = [['#F2433F', '#FFFFFF'], ['#FFC928', '#8A4FCB'], ['#F78FB6', '#FFF1B0']][v];
  for (let i = 0; i < 12; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 12), p = out(a, q * 0.15, 0.535 - q * q * 0.1 + r() * 0.012), R = 0.05 + r() * 0.014; k.bunch('bloom', p, R, shade(rgb(cols[i % 2]), 0.9 + r() * 0.2), out(a, 0.3 + q * 0.4, 0.9), i % 8, 0.95, a); k.add(orb(0.008, 5, 2), '#FFD246', { p }); }
};

export const GARDEN = { peony, wisteria, tulips, planted_urn: urn, flower_bed: bed(MIXED), flower_bed_red: bed(RED), flower_bed_yellow: bed(YELLOW), flower_bed_purple: bed(PURPLE), clipped_hedge: hedgeRow, topiary: clipped('flamingo', 0.56, 0.025, 0.042, 150, 0.15), elephant_topiary: clipped('elephant', 1.06, 0.035, 0.06, 269, 0), giraffe_topiary: clipped('giraffe', 0.86, 0.028, 0.053, 236, 0) } satisfies Record<string, Grow>;
