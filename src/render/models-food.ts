// The giant food on the roofs. You should know what a stand sells from the other end of the zoo.
import { serve } from './models-rations.ts';
import type { Ration } from '../content/rations.ts';
import { Kit, type Place } from './kit.ts';
import { lathe, orb, pill, pipe, rod, facet, many, blade, disc, TAU, type V2, type V3 } from './models-util.ts';
import { C, wedges, egg, pick, stamp } from './models-parts.ts';

/** About one unit long, lying along x. */
export function hotDog(k: Kit) {
  for (const s of [-1, 1]) facet(k, pill(0.135, 0.86, 10), ['#F0BD74', '#E0A055', '#B97A38'], { r: [0, 0, Math.PI / 2], p: [0, 0, s * 0.105], s: [0.95, 1, 1] }, 0.04, 0.5, -0.2);
  facet(k, pill(0.098, 1.04, 10), ['#D9553C', '#C24030', '#8F2A22'], { r: [0, 0, Math.PI / 2], p: [0, 0.085, 0] }, 0.03, 0.55, -0.2);
  k.add(pipe(Array.from({ length: 23 }, (_, i): V3 => { const t = i / 22; return [-0.42 + t * 0.84, 0.186 - Math.abs(t - 0.5) * 0.02, Math.sin(t * TAU * 4) * 0.055]; }), Array.from({ length: 23 }, (_, i) => (i % 22 ? 0.022 : 0.008)), 5), C.yellow);
}
/** Paper cup, lid and straw, one unit tall, standing on y = 0. */
export function sodaCup(k: Kit, stripes: readonly string[] = [C.blue, C.white]) {
  wedges(k, lathe([[0.235, 0], [0.31, 0.72]], 24), 12, stripes); k.add(lathe([[0.312, 0.7], [0.338, 0.715], [0.338, 0.755], [0.3, 0.765], [0.285, 0.8], [0, 0.805]], 24), C.white);
  k.add(lathe([[0.272, 0.27], [0.293, 0.48]].map(([r, y]): V2 => [r + 0.006, y]), 24), C.red); for (const s of [1, -1]) { const o = lathe([[0, 0], [0.075, 0.012], [0, 0.02]], 12); k.add(o, C.white, { p: [0, 0.375, s * 0.283], r: [s * Math.PI / 2, 0, 0] }); }
  k.add(rod([0.04, 0.78, 0], [0.11, 1.12, 0], 0.03, 8), C.red); k.add(rod([0.11, 1.115, 0], [0.27, 1.2, 0], 0.03, 8), C.red); for (let i = 0; i < 3; i++) k.add(lathe([[0.032, 0], [0.034, 0.03]], 8), C.white, { p: [0.055 + i * 0.02, 0.83 + i * 0.09, 0], r: [0, 0, -0.2] });
}
/** Waffle cone with three scoops, one unit tall, point down on y = 0. */
export function iceCream(k: Kit) {
  k.add(lathe([[0.02, 0], [0.2, 0.46], [0.215, 0.48], [0.2, 0.5], [0, 0.5]], 16), '#DFA050');
  many(k, Array.from({ length: 16 }, (_, i) => { const a = (i >> 1) * TAU / 8, b = a + (i % 2 ? 1 : -1) * 1.1; return pipe([[Math.cos(a) * 0.026, 0.01, Math.sin(a) * 0.026], [Math.cos((a + b) / 2) * 0.116, 0.24, Math.sin((a + b) / 2) * 0.116], [Math.cos(b) * 0.203, 0.46, Math.sin(b) * 0.203]], [0.007, 0.008, 0.008], 3); }), '#B87632');
  const scoop = (x: number, y: number, z: number, r: number, t: [string, string, string]) => { facet(k, lathe([[0.7, -0.62], [1.05, -0.42], [1.02, -0.2], [0.98, 0.1], [0.78, 0.6], [0.42, 0.9], [0, 1]], 16), t, { p: [x, y, z], s: r }, 0.02, 0.6, -0.3); };
  scoop(-0.11, 0.6, 0.02, 0.2, ['#FF9CBC', '#F57FA6', '#D9608A']); scoop(0.12, 0.61, -0.01, 0.19, ['#8A5736', '#75462A', '#5A331D']); scoop(0.005, 0.83, 0.01, 0.195, ['#FFF8E2', '#FBEBC4', '#E3CD9A']);
  // Hot fudge, running.
  const rings = [[0, 0.19], [0.11, 0.165], [0.17, 0.09]].map(([r, y], q) => Array.from({ length: 21 }, (_, i): V3 => { const a = (i / 21) * TAU, d = q === 2 ? Math.max(0, Math.sin(a * 5)) * 0.075 : 0; return [0.005 + Math.cos(a) * (r + d * 0.12 + (q === 2 ? 0.02 : 0)), 0.835 + y - d, 0.01 + Math.sin(a) * (r + d * 0.12 + (q === 2 ? 0.02 : 0))]; })), fudge: V3[][] = []; for (let q = 0; q < 2; q++) for (let i = 0; i < 21; i++) { const n = (i + 1) % 21; fudge.push([rings[q][i], rings[q][n], rings[q + 1][n], rings[q + 1][i]]); } k.sheet(fudge, '#6B3A20');
  egg(k, [0.005, 1.055, 0.01], 0.05, '#D8202F', [0, 0, 0], 10, 6); k.add(rod([0.005, 1.09, 0.01], [0.04, 1.16, 0.01], 0.006, 4), C.green);
}
/** Burger with everything, one unit across, standing on y = 0. */
export function burger(k: Kit) {
  facet(k, lathe([[0.4, 0], [0.47, 0.05], [0.46, 0.13], [0.42, 0.16], [0, 0.16]], 24), ['#F0BD74', '#DE9C50', '#B97A38'], {}, 0.02); k.add(lathe([[0.44, 0.16], [0.49, 0.19], [0.49, 0.26], [0.44, 0.29], [0, 0.29]], 24), '#7A4326');
  const sheet: V3[][] = [], c = Math.cos, s = Math.sin; for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.3; sheet.push([[c(a - 0.7) * 0.47, 0.3, s(a - 0.7) * 0.47], [c(a) * 0.52, 0.29, s(a) * 0.52], [c(a) * 0.545, 0.2, s(a) * 0.545], [c(a - 0.35) * 0.51, 0.265, s(a - 0.35) * 0.51]], [[c(a) * 0.52, 0.29, s(a) * 0.52], [c(a + 0.7) * 0.47, 0.3, s(a + 0.7) * 0.47], [c(a + 0.35) * 0.51, 0.265, s(a + 0.35) * 0.51], [c(a) * 0.545, 0.2, s(a) * 0.545]]); } k.sheet(sheet, C.yellow); k.add(lathe([[0.47, 0.285], [0.475, 0.315], [0, 0.315]], 20), C.yellow);
  k.add(lathe([[0.42, 0.31], [0.455, 0.33], [0.42, 0.36], [0, 0.36]], 20), C.red); const leaf: V3[][] = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, b = ((i + 1) / 26) * TAU, u = i % 2 ? 0.035 : -0.03, v = i % 2 ? -0.03 : 0.035; leaf.push([[c(a) * 0.38, 0.38, s(a) * 0.38], [c(b) * 0.38, 0.38, s(b) * 0.38], [c(b) * 0.525, 0.37 + v, s(b) * 0.525], [c(a) * 0.525, 0.37 + u, s(a) * 0.525]]); } k.sheet(leaf, '#6FBF3F');
  facet(k, lathe([[0.42, 0.39], [0.485, 0.42], [0.49, 0.48], [0.43, 0.61], [0.3, 0.71], [0.14, 0.755], [0, 0.765]], 28), ['#EDB76B', '#DE9C50', '#B97A38'], {}, 0, 0.55);
  many(k, Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, q = Math.sqrt((i + 0.6) / 26), r = q * 0.4, y = r < 0.14 ? 0.765 - r * 0.07 : r < 0.3 ? 0.755 - (r - 0.14) * 0.28 : 0.71 - (r - 0.3) * 0.77, o = orb(0.017, 5, 3); o.scale(1, 0.7, 1.5); o.rotateY(i); o.translate(c(a) * r, y - 0.002, s(a) * r); return o; }), '#FFF3D2');
}
/** Striped popcorn tub, one unit tall. */
export function popcorn(k: Kit, tub = 0.6, seed = 1) {
  wedges(k, lathe([[0.25, 0], [0.36, tub]], 24), 12, [C.red, C.white]); k.add(lathe([[0.352, tub - 0.02], [0.372, tub], [0.352, tub + 0.02], [0, tub]], 24), C.white); corn(k, 0, tub, 0, 0.35, 1 - tub, 38, seed);
}
/** A heap of popcorn. */
export function corn(k: Kit, x: number, y: number, z: number, r: number, h: number, n: number, seed = 1) {
  const sets: ReturnType<typeof orb>[][] = [[], [], []]; k.add(lathe([[r * 0.95, 0], [r * 0.72, h * 0.55], [0, h * 0.86]], 12), '#FBE7A8', { p: [x, y, z] });
  for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.4) / n), a = i * 2.4, s = r * 0.2 * (0.85 + pick(i, seed) * 0.4), o = orb(s, 6, 3); o.translate(x + Math.cos(a) * q * r * 0.96, y + h * 0.9 * (1 - q * q * 0.95) - s * 0.9 + pick(i, seed, 2) * 0.03, z + Math.sin(a) * q * r * 0.96); sets[i % 5 === 0 ? 2 : i % 2].push(o); }
  many(k, sets[0], '#FFF9E4'); many(k, sets[1], '#FFF0BE'); many(k, sets[2], '#FFD867');
}
/** Wrapped present with a bow, one unit wide. */
export function present(k: Kit, paper: string = C.purple, ribbon: string = C.yellow) {
  k.box(0.94, 0.62, 0.94, paper, { p: [0, 0.31, 0] }); k.box(1, 0.17, 1, paper, { p: [0, 0.68, 0] }); for (const [w, d] of [[0.2, 1.012], [1.012, 0.2]]) k.box(w, 0.772, d, ribbon, { p: [0, 0.386, 0] });
  for (const s of [-1, 1]) for (const t of [0, Math.PI / 2]) { const g = new Kit(); g.add(pipe([[0, 0, 0], [0.12, 0.17, 0], [0.31, 0.21, 0], [0.36, 0.09, 0], [0.2, 0.02, 0], [0, 0, 0]], [0.035, 0.05, 0.05, 0.05, 0.045, 0.035], 6), ribbon); const m = g.build(); k.add(m, ribbon, { p: [0, 0.78, 0], r: [0, t, 0], s: [s, 1, 1.6] }); }
  egg(k, [0, 0.81, 0], [0.09, 0.07, 0.09], ribbon);
}
/** A bunch of bananas hanging from its stalk, about one unit tall. */
export function bananas(k: Kit, n = 6) {
  k.add(rod([0, 1, 0], [0, 0.76, 0], 0.045, 6, 0.08), '#8A6A2A'); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a); k.add(pipe([[c * 0.04, 0.82, s * 0.04], [c * 0.2, 0.68, s * 0.2], [c * 0.27, 0.42, s * 0.27], [c * 0.2, 0.17, s * 0.2], [c * 0.15, 0.08, s * 0.15]], [0.03, 0.085, 0.1, 0.07, 0.02], 7), i % 2 ? '#FFD23C' : '#F7C12B'); }
}
/** Carrot, point down, one unit long with its leaves. */
export function carrot(k: Kit) { facet(k, lathe([[0.012, 0], [0.09, 0.28], [0.135, 0.62], [0.12, 0.72], [0, 0.74]], 10), ['#FF9A3D', '#F28326', '#C9631A'], {}, 0.05); k.sheet([0, 1, 2, 3, 4].flatMap(i => blade([0, 0.72, 0], i * 1.26, 0.3, 0.12, 1.15, 0.5, 3)), '#5DAE3C'); }
export type Dinner = Ration;
/** One tray per diet at the feeding spot. */
export function dinner(k: Kit, what: Dinner) {
  k.add(lathe([[0.24, 0], [0.275, 0.05], [0.245, 0.052], [0.225, 0.028], [0, 0.028]], 14), '#9A6B41'); k.add(lathe([[0.226, 0.029], [0, 0.03]], 14), '#C28E57');
  if (what === 'meat') {
    const cut: V2[] = [[-0.12, -0.02], [-0.095, -0.075], [-0.02, -0.09], [0.06, -0.07], [0.12, -0.02], [0.125, 0.035], [0.08, 0.075], [0.01, 0.06], [-0.05, 0.08], [-0.105, 0.05]], less = (q: number): V2[] => cut.map(([x, y]) => [x * q, y * q]);
    ([[-0.075, 0.055, -0.04, 0.3, -1.42], [0.085, 0.07, 0.05, 2.2, -1.3], [0.015, 0.115, -0.03, 4.1, -1.5]] as const).forEach(([x, y, z, a, lean]) => {
      const o = (d: number): Place => ({ p: [x, y + d, z], r: [lean, 0, a] }); k.slab(cut, 0.045, '#F6DFCF', o(0)); k.slab(less(0.86), 0.052, '#D2453B', o(0)); k.slab(less(0.4).map(([u, v]): V2 => [u + 0.03, v]), 0.058, '#E8796B', o(0)); k.add(orb(0.017, 7, 4), '#FFF9EC', { p: [x, y + 0.018, z] });
    });
    k.add(pipe([[-0.02, 0.09, 0.12], [0.06, 0.12, 0.15], [0.12, 0.13, 0.17]], [0.045, 0.035, 0.012], 8), '#B5533A'); k.add(rod([0.1, 0.125, 0.165], [0.19, 0.145, 0.2], 0.011, 6), '#FFF9EC'); for (const d of [-0.012, 0.012]) k.add(orb(0.016, 6, 4), '#FFF9EC', { p: [0.195 - d, 0.13, 0.2 + d] });
  } else if (what === 'fish') {
    ([[-0.09, 0.05, 0.06, 0.4], [0.05, 0.05, 0.1, -0.3], [-0.02, 0.055, -0.08, 0.15], [0.08, 0.1, -0.01, 2.9], [-0.06, 0.105, 0, 3.6], [0.01, 0.145, 0.03, 0.9]] as const).forEach(([x, y, z, a], i) => {
      const f = lathe([[0, -0.12], [0.026, -0.085], [0.04, -0.02], [0.036, 0.04], [0.014, 0.095], [0, 0.1]], 8); facet(k, f, i % 2 ? ['#E4F1F6', '#8FB7CB', '#5D87A3'] : ['#EEF5F2', '#9FC0C6', '#5F8C96'], { p: [x, y, z], r: [Math.PI / 2, 0, -a], s: [1, 1, 0.85] }, 0.05);
      const c = Math.cos(a), n = Math.sin(a), at = (u: number, v: number, h: number): V3 => [x + n * u + c * v, y + h, z + c * u - n * v]; k.sheet([[at(0.085, 0, 0), at(0.15, 0.045, 0.012), at(0.13, 0, 0.004)], [at(0.085, 0, 0), at(0.13, 0, 0.004), at(0.15, -0.045, 0.012)]], '#6E9AB0');
    });
  } else if(what!=='greens')serve(k,what);
  else {
    const r = (i: number) => pick(i, 7, 3); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.05 + (i % 3) * 0.05; k.sheet([0, 1, 2, 3].flatMap(j => blade([Math.cos(a) * q, 0.03, Math.sin(a) * q], a + j * 1.5 + r(i), 0.13, 0.06, 0.9, 0.9, 3)), ['#6DBB45', '#4F9E3A', '#8CCB55'][i % 3]); }
    for (const [x, y, z, R, c] of [[0.09, 0.075, 0.08, 0.036, '#E23B34'], [0.14, 0.06, 0.02, 0.034, '#F0533F'], [-0.13, 0.065, 0.07, 0.036, '#E23B34'], [-0.02, 0.1, -0.06, 0.034, '#F6B72C']] as const) { k.add(orb(R, 9, 6), c, { p: [x, y - R, z] }); k.add(rod([x, y + R * 0.8, z], [x + 0.01, y + R * 1.5, z], 0.004, 4), '#6B4A2A'); }
    // A slice of melon, some carrots and a bunch of bananas.
    k.add(orb(0.075, 12, 6), '#3F9A46', { p: [-0.075, 0.03, -0.09], s: [1.15, 0.75, 0.95] }); k.slab(Array.from({ length: 12 }, (_, i): V2 => { const a = Math.PI * i / 11; return [Math.cos(a) * 0.1, Math.sin(a) * 0.1]; }), 0.03, '#F4F0C8', { p: [0.03, 0.035, 0.13], r: [-0.45, 0.3, 0] }); k.slab(Array.from({ length: 12 }, (_, i): V2 => { const a = Math.PI * i / 11; return [Math.cos(a) * 0.086, 0.004 + Math.sin(a) * 0.082]; }), 0.034, '#F0524A', { p: [0.03, 0.035, 0.13], r: [-0.45, 0.3, 0] });
    for (const [x, z, a] of [[0.02, 0.02, 0.5], [0.1, -0.09, 2.3]] as const) { const q = new Kit(); carrot(q); stamp(k, q.build(), { p: [x, 0.1, z], s: 0.17, r: [1.35, a, 0] }); } { const q = new Kit(); bananas(q, 5); stamp(k, q.build(), { p: [0.13, 0.03, -0.05], s: 0.17, r: [0.5, 0.4, 0.4] }); }
  }
}
export { disc };
