// The architect's stock drawer: awnings, folded plates, breeze block, globes, starbursts, pictograms.
import * as THREE from 'three';
import { Kit, PAL, type Place } from './kit.ts';
import { lathe, orb, pipe, rod, needle, disc, many, upper, decal, rect, circle, TAU, type V2, type V3 } from './models-util.ts';

/** One building under construction: solid, lit, transparent and turning parts. */
export interface Site { b: Kit; g: Kit; t: Kit; s: Kit }
export type Build = (q: Site) => void;

export const DARK = '#38293F', OPAL = '#FFF6DC', WARM = '#FFDF9E', STEEL = '#A7B4B8', TIMBER = PAL.timber;

/** Colour a round form in wedges: beach-ball canopies, striped counters. */
export function wedges(k: Kit, g: THREE.BufferGeometry, n: number, colors: string[], phase = 0) {
  const p = g.attributes.position.array, sets: V3[][][] = colors.map(() => []);
  for (let i = 0; i < p.length; i += 9) {
    const a = Math.atan2(p[i + 2] + p[i + 5] + p[i + 8], p[i] + p[i + 3] + p[i + 6]) - phase, w = Math.floor((((a / TAU) % 1 + 1) % 1) * n + 1e-6);
    sets[w % colors.length].push([[p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]]);
  }
  sets.forEach((s, i) => upper(k, s, colors[i]));
}

/** Striped awning on all four sides of a rectangle, scalloped at the hem. Its top is left open for a roof. */
export function awning(k: Kit, w: number, d: number, y0: number, y1: number, inset: number, nx: number, nz: number, colors: [string, string], o: { x?: number; z?: number; scallop?: number } = {}) {
  const sets: [V3[][], V3[][]] = [[], []], drop = o.scallop ?? 0.045;
  for (let side = 0; side < 4; side++) {
    const long = side % 2 ? d : w, deep = (side % 2 ? w : d) / 2, n = side % 2 ? nz : nx;
    const at = (x: number, y: number, z: number): V3 => { let [a, b] = [x, z]; for (let i = 0; i < side; i++) [a, b] = [b, -a]; return [a + (o.x ?? 0), y, b + (o.z ?? 0)]; };
    for (let i = 0; i < n; i++) {
      const u0 = i / n - 0.5, u1 = (i + 1) / n - 0.5, a = at(u0 * long, y0, deep), b = at(u1 * long, y0, deep), c = at(u1 * (long - 2 * inset), y1, deep - inset), e = at(u0 * (long - 2 * inset), y1, deep - inset);
      sets[i % 2].push([a, b, c, e], [a, at(((u0 + u1) / 2) * long, y0 - drop, deep), b]);
    }
  }
  k.sheet(sets[0], colors[0]); k.sheet(sets[1], colors[1]);
}

/** Pierced block screen in the x/y plane, facing both ways: pale lattice over shadow. */
export function breeze(k: Kit, w: number, h: number, cols: number, rows: number, color: string, o: Place = {}, dark: string = DARK, t = 0.04) {
  const at = (x: number, y: number, z: number): V3 => [x, y, z], pos: V3[][] = [], hole: V3[][] = [], cw = w / cols, ch = h / rows;
  for (const s of [1, -1]) {
    const z = (t / 2 + 0.002) * s, flip = (q: V3[]) => (s > 0 ? q : [...q].reverse());
    hole.push(flip([at(-w / 2, 0, z), at(w / 2, 0, z), at(w / 2, h, z), at(-w / 2, h, z)]));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = -w / 2 + i * cw, y = j * ch, e = z + 0.003 * s, a = 0.46;
      pos.push(flip([at(x, y, e), at(x + cw * a, y, e), at(x, y + ch * a, e)]), flip([at(x + cw, y, e), at(x + cw, y + ch * a, e), at(x + cw * (1 - a), y, e)]), flip([at(x + cw, y + ch, e), at(x + cw * (1 - a), y + ch, e), at(x + cw, y + ch * (1 - a), e)]), flip([at(x, y + ch, e), at(x, y + ch * (1 - a), e), at(x + cw * a, y + ch, e)]));
    }
  }
  const g = new Kit(); g.box(w, h, t, color, { p: [0, h / 2, 0] }); upper(g, hole, dark); upper(g, pos, color);
  paste(k, g, o);
}
/** Set a finished sub-model into a Kit, keeping its colours. */
export function paste(k: Kit, sub: Kit, o: Place = {}) {
  if (sub.empty) return;
  const g = sub.build(), p = g.attributes.position, c = g.attributes.color, by = new Map<string, number[]>(), col = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const key = '#' + col.setRGB(c.getX(i), c.getY(i), c.getZ(i)).getHexString(); let a = by.get(key); if (!a) by.set(key, a = []);
    for (let j = 0; j < 3; j++) a.push(p.getX(i + j), p.getY(i + j), p.getZ(i + j));
  }
  for (const [key, pos] of by) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); k.add(geo, key, o); }
}

export const post = (k: Kit, x: number, z: number, y0: number, y1: number, r = 0.016, color = STEEL, seg = 5) => k.add(rod([x, y0, z], [x, y1, z], r, seg), color);
export const globe = (g: Kit, x: number, y: number, z: number, r = 0.05, color = OPAL, seg = 7, rings = 4) => g.add(orb(r, seg, rings), color, { p: [x, y - r, z] });
/** Atomic-age burst: long and short needles about a hub, optionally tipped with small globes. */
export function starburst(k: Kit, x: number, y: number, z: number, R: number, color: string, tips?: { kit: Kit; color: string; r: number }, n = 14, flat = false) {
  const g = [], ends = [];
  for (let i = 0; i < n; i++) {
    const t = i * 2.39996, py = flat ? 0 : 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - py * py), l = R * (i % 2 ? 0.66 : 1), d: V3 = flat ? [Math.cos((i / n) * TAU), Math.sin((i / n) * TAU), 0] : [Math.cos(t) * q, py, Math.sin(t) * q];
    g.push(needle([x, y, z], [x + d[0] * l, y + d[1] * l, z + d[2] * l], R * 0.075));
    if (tips && i % 2 === 0) { const o = orb(tips.r, 5, 2); o.translate(x + d[0] * l, y + d[1] * l - tips.r, z + d[2] * l); ends.push(o); }
  }
  many(k, g, color); if (tips) many(tips.kit, ends, tips.color);
}
/** Free-standing board with the same pictogram on both faces. Shapes are polygons in a unit square, y up, centred. */
export function board(k: Kit, w: number, h: number, bg: string, shapes: { pts: V2[]; color: string }[], o: Place = {}, t = 0.03, scale = 1) {
  const g = new Kit(); g.box(w, h, t, bg, {});
  for (const s of shapes) { const pts = s.pts.map(([x, y]): V2 => [x * w * scale, y * h * scale]); decal(g, pts, s.color, { p: [0, 0, t / 2 + 0.003] }); decal(g, pts, s.color, { p: [0, 0, -t / 2 - 0.003], r: [0, Math.PI, 0] }); }
  paste(k, g, o);
}
export const lit = (g: Kit, w: number, h: number, o: Place, color = WARM) => decal(g, rect(w, h), color, o);
/** Glazed bay in the x/y plane: warm light behind slim mullions. */
export function glazing(q: Site, w: number, h: number, bays: number, o: { p: V3; r?: V3 }, frame: string = PAL.chalk, light = WARM) {
  lit(q.g, w, h, { p: o.p, r: o.r }, light);
  const m = new Kit(); for (let i = 0; i <= bays; i++) decal(m, rect(0.016, h, -w / 2 + (i / bays) * w, 0), frame); decal(m, rect(w, 0.016, 0, h * 0.22), frame);
  const turn = new THREE.Vector3(0, 0, 0.005).applyEuler(new THREE.Euler(...(o.r ?? [0, 0, 0])));
  paste(q.b, m, { p: [o.p[0] + turn.x, o.p[1] + turn.y, o.p[2] + turn.z], r: o.r });
}
/** Counter-height wheel, spokes and all, standing in the x/y plane. */
export function wheel(k: Kit, x: number, y: number, z: number, r: number, rim: string, spoke: string, n = 10) {
  const g = new Kit(), pts = Array.from({ length: n + 1 }, (_, i): V3 => [Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r, 0]);
  g.add(pipe(pts, pts.map(() => r * 0.12), 4), rim); many(g, [0, 1, 2, 3].map(i => rod([Math.cos(i * 0.785) * r * 0.92, Math.sin(i * 0.785) * r * 0.92, 0], [-Math.cos(i * 0.785) * r * 0.92, -Math.sin(i * 0.785) * r * 0.92, 0], r * 0.05, 3)), spoke);
  g.add(orb(r * 0.18, 5, 2), rim, { p: [0, -r * 0.18, 0] }); paste(k, g, { p: [x, y, z] });
}
export const plinth = (k: Kit, w: number, d: number, h = 0.035, color: string = PAL.bone) => k.box(w, h, d, color, { p: [0, h / 2, 0] });
/** Tulip table, with an optional parasol. */
export function table(k: Kit, x: number, z: number, parasol?: [string, string]) {
  k.add(lathe([[0.05, 0], [0.012, 0.03], [0.012, 0.16]], 6), PAL.chalk, { p: [x, 0.03, z] }); k.add(disc(0.11, 0.018, 9), PAL.chalk, { p: [x, 0.185, z] });
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + x; k.add(disc(0.042, 0.095, 6), parasol?.[0] ?? PAL.lagoon, { p: [x + Math.cos(a) * 0.17, 0.03, z + Math.sin(a) * 0.17] }); }
  if (!parasol) return;
  post(k, x, z, 0.2, 0.56, 0.009, STEEL, 4);
  const g = new Kit(); wedges(g, lathe([[0.235, 0], [0.13, 0.07], [0, 0.12]], 8), 8, parasol); paste(k, g, { p: [x, 0.47, z] });
}
/** Boomerang: the period's favourite shape. Centred, about one unit wide. */
export const BOOMERANG: V2[] = [[-0.5, -0.26], [-0.42, -0.36], [-0.26, -0.3], [0, 0.04], [0.26, -0.3], [0.42, -0.36], [0.5, -0.26], [0.2, 0.26], [0, 0.38], [-0.2, 0.26]];
export const DIAMOND: V2[] = [[0, -0.5], [0.34, 0], [0, 0.5], [-0.34, 0]];
export const CROSS: V2[] = [[-0.13, -0.4], [0.13, -0.4], [0.13, -0.13], [0.4, -0.13], [0.4, 0.13], [0.13, 0.13], [0.13, 0.4], [-0.13, 0.4], [-0.13, 0.13], [-0.4, 0.13], [-0.4, -0.13], [-0.13, -0.13]];
export const DROP: V2[] = [[0, 0.45], [0.2, 0.08], [0.27, -0.13], [0.19, -0.33], [0, -0.42], [-0.19, -0.33], [-0.27, -0.13], [-0.2, 0.08]];
export const PAW = (c: string) => [{ pts: [[-0.2, -0.2], [-0.12, -0.32], [0.12, -0.32], [0.2, -0.2], [0.12, 0], [0, 0.07], [-0.12, 0]] as V2[], color: c }, ...[[-0.27, 0.06], [-0.1, 0.24], [0.1, 0.24], [0.27, 0.06]].map(([x, y]) => ({ pts: circle(0.085, x, y, 6), color: c }))];
/** Two figures for the comfort station: the skirt flares, the jacket tapers. */
export const FIGURE = (skirt: boolean, c: string) => [{ pts: circle(0.1, 0, 0.32, 8), color: c }, { pts: (skirt ? [[-0.26, -0.16], [0.26, -0.16], [0.07, 0.2], [-0.07, 0.2]] : [[-0.1, -0.16], [0.1, -0.16], [0.2, 0.2], [-0.2, 0.2]]) as V2[], color: c }, { pts: rect(0.055, 0.26, -0.055, -0.28), color: c }, { pts: rect(0.055, 0.26, 0.055, -0.28), color: c }];
/** House silhouette for the gate and the pylons: a long-necked browser in five folds. */
export const GIRAFFE: V2[] = [[0, 0], [0.05, 0], [0.09, 0.3], [0.28, 0.33], [0.31, 0], [0.36, 0], [0.38, 0.42], [0.52, 0.84], [0.66, 0.8], [0.66, 0.86], [0.52, 0.95], [0.5, 1], [0.46, 0.95], [0.27, 0.53], [0.03, 0.46], [-0.03, 0.22], [0, 0.3]];
export const CRANE: V2[] = [[0.17, 0], [0.2, 0], [0.21, 0.36], [0.36, 0.44], [0.44, 0.58], [0.4, 0.74], [0.43, 0.86], [0.62, 0.84], [0.45, 0.94], [0.36, 0.9], [0.34, 0.74], [0.36, 0.6], [0.2, 0.62], [-0.1, 0.44], [0.17, 0.37]];
