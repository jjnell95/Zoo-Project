// Rock, ice, dead wood, and the clipped things guests like.
import * as THREE from 'three';
import { lathe, pipe, facet, many, needle, orb, disc, blade, rod, upper, seeded, TAU, type Tones, type V2, type V3 } from './models-util.ts';
import { by, type Grow } from './models-trees.ts';
import { PAL, type Kit, type Place } from './kit.ts';

export const GRANITE: Tones = ['#BDB6AA', '#968F86', '#6E6966'];
export const SANDSTONE: Tones[] = [['#EBBE8A', '#CF8F5C', '#A0653F'], ['#DDA06B', '#B97145', '#8B5234'], ['#F0CD9C', '#DBA673', '#AC7448']];
const BASALT: Tones[] = [['#9A9DA0', '#5F636B', '#43464F'], ['#878B90', '#525660', '#3B3E48'], ['#A9ABA9', '#6B6E74', '#4B4E57']];

/** One worn stone: low shoulders, one long face. */
export const stone = (seed: number, seg = 7, wob = 0.13) => lathe([[0.86, 0], [1, 0.32], [0.78, 0.72], [0.38, 0.96], [0, 1]], seg, { wob, seed, stagger: true });

const boulder: Grow = (k, v) => {
  const set = [[[0, 0, 0.23, 0.5, 0.2], [0.17, 0.12, 0.1, 0.2, 0.09]], [[-0.05, 0, 0.18, 0.5, 0.2], [0.13, -0.03, 0.14, 0.34, 0.15]], [[0, 0.02, 0.25, 0.44, 0.19], [-0.17, 0.12, 0.09, 0.16, 0.08], [0.17, -0.12, 0.08, 0.14, 0.07]]][v];
  set.forEach(([x, z, rx, h, rz], i) => facet(k, stone(v * 7 + i + 2), GRANITE, { p: [x, 0, z], s: [rx, h, rz], r: [0, i * 2 + v, 0] }, 0.16, 0.5, 0.05));
};

/** A block of bedded rock: a rough polygon risen through bands of colour, each bed worn back to its own depth. */
function strata(k: Kit, plan: V2[], beds: [h: number, inset: number, tone: number][], o: Place) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))), new THREE.Vector3(1, 1, 1));
  const at = (q: number, y: number): V3[] => plan.map(([x, z]) => new THREE.Vector3(x * q, y, z * q).applyMatrix4(m).toArray());
  let y = 0;
  for (const [h, inset, tone] of beds) {
    const lo = at(0.98 - inset, y), hi = at(1 - inset, y + h);
    upper(k, plan.map((_, i): V3[] => { const j = (i + 1) % plan.length; return [lo[i], hi[i], hi[j], lo[j]]; }), SANDSTONE[tone][1]);
    upper(k, [[...hi].reverse()], SANDSTONE[tone][0]);
    y += h;
  }
}
const sandstoneSlab: Grow = (k, v) => {
  const plan = (rx: number, rz: number, seed: number): V2[] => { const r = seeded(seed); return [[1, -0.5], [0.94, 0.55], [0.3, 1], [-0.62, 0.94], [-1, 0.3], [-0.9, -0.66], [-0.2, -1], [0.62, -0.92]].map(([x, z]): V2 => [x * rx * (0.92 + r() * 0.14), z * rz * (0.9 + r() * 0.16)]); };
  // A tabletop on a smaller footing leaves a strip of shade that somebody will be asleep in.
  if (v === 0) {
    strata(k, plan(0.34, 0.27, 3), [[0.1, 0, 2], [0.07, 0.12, 1], [0.13, 0.04, 0]], { p: [-0.12, 0, -0.02] });
    strata(k, plan(0.47, 0.35, 5), [[0.045, 0.05, 1], [0.12, 0, 0]], { p: [0.03, 0.31, 0], r: [0.04, 0.2, -0.13] });
    strata(k, plan(0.13, 0.12, 6), [[0.13, 0, 1]], { p: [0.34, 0, 0.2], r: [0, 1, 0] });
  } else if (v === 1) {
    strata(k, plan(0.48, 0.34, 8), [[0.12, 0, 0], [0.05, 0.08, 1]], {});
    strata(k, plan(0.35, 0.28, 9), [[0.1, 0, 2], [0.05, 0.1, 1]], { p: [-0.09, 0.17, -0.03], r: [0, 0.3, 0] });
    strata(k, plan(0.24, 0.2, 10), [[0.05, 0.08, 1], [0.13, 0, 0]], { p: [-0.17, 0.32, -0.04], r: [0, -0.2, 0.05] });
  } else {
    strata(k, plan(0.2, 0.28, 12), [[0.17, 0, 0], [0.08, 0.1, 1]], { p: [-0.23, 0, 0] });
    strata(k, plan(0.17, 0.25, 13), [[0.13, 0, 2], [0.06, 0.08, 1]], { p: [0.24, 0, 0.02] });
    strata(k, plan(0.48, 0.33, 14), [[0.05, 0.06, 1], [0.13, 0, 2], [0.05, 0.14, 0]], { p: [0, 0.23, 0], r: [0, 0, -0.1] });
  }
};

const basaltColumns: Grow = (k, v) => {
  const s = 0.105, cols: ReturnType<typeof disc>[][] = [[], [], []], caps: ReturnType<typeof disc>[][] = [[], [], []];
  let n = 0;
  for (let q = -3; q <= 3; q++) for (let p = -3; p <= 3; p++) {
    if (Math.abs(p + q) > 3) continue;
    const x = s * 1.74 * (p + q / 2), z = s * 1.5 * q, d = Math.hypot(x - [0.08, -0.12, 0][v], z + [0.12, 0.05, 0.02][v]), j = Math.abs(Math.sin((p * 12.9 + q * 78.2 + v) * 43.7)), h = Math.max(0.08, (v === 2 ? 0.95 - Math.abs(d - 0.2) * 1.9 : 0.96 - d * 1.75) - j * 0.16);
    if (d > 0.47 || (j > 0.82 && d > 0.3)) continue;
    const i = n++ % 3, side = lathe([[s, 0], [s, h]], 6, { phase: Math.PI / 6 }), top = lathe([[s, 0], [0, 0.004]], 6, { phase: Math.PI / 6 });
    side.translate(x, 0, z); top.translate(x, h, z); cols[i].push(side); caps[i].push(top);
  }
  cols.forEach((g, i) => { many(k, g, BASALT[i][1]); many(k, caps[i], BASALT[i][0]); });
};

const iceSlab: Grow = (k, v) => {
  const T: Tones[] = [['#FFFFFF', '#CBE6EE', '#8FC3D2'], ['#F4FBFC', '#B5DAE5', '#7FB6C8']];
  const set = [[[0, 0, 0.42, 0.34, 0.12, 0], [0.12, -0.12, 0.27, 0.6, -0.2, 1]], [[0.04, 0.05, 0.43, 0.26, -0.08, 0], [-0.17, -0.1, 0.24, 0.6, 0.22, 1], [0.24, -0.14, 0.14, 0.38, -0.1, 1]], [[0, 0, 0.45, 0.4, 0.05, 1], [-0.05, -0.03, 0.34, 0.6, 0.1, 0]]][v];
  set.forEach(([x, z, R, h, lean, c], i) => facet(k, lathe([[1.02, 0], [0.92, 0.35], [1, 0.74], [0.8, 1], [0, 1.02]], 7, { wob: 0.09, seed: v * 4 + i + 1 }), T[c], { p: [x, -0.02, z], s: [R, h, R * 0.78], r: [0, i * 1.3 + v, lean * 0.5] }, 0.1, 0.6, 0.02));
  // A few hanging points under the lip.
  many(k, Array.from({ length: 7 }, (_, i) => { const a = i * 0.9, R = set[0][2] * 0.98; return needle([set[0][0] + Math.cos(a) * R, set[0][3] * 0.72, set[0][1] + Math.sin(a) * R * 0.78], [set[0][0] + Math.cos(a) * R * 1.02, set[0][3] * 0.72 - 0.1 - (i % 3) * 0.03, set[0][1] + Math.sin(a) * R * 0.8], 0.016); }), '#E6F5F8');
};

const hollowLog: Grow = (k, v, s) => {
  const L = 0.6, R = 0.165, r = R * 0.72, on = (g: ReturnType<typeof lathe>) => { g.rotateZ(Math.PI / 2); g.translate(0, R * 0.97, 0); return g; };
  const bark = ['#8B6B4F', '#7C6654', '#93754F'][v], ph = 0.3;
  k.add(on(lathe([[R * 1.06, -L / 2], [R, -L * 0.1], [R * 0.95, L * 0.2], [R, L / 2]], 9, { wob: 0.05, seed: v + 1, phase: ph })), bark, { top: by(s, '#7E9A52', '#6F9150', '#9A8A55', '#A79A86') });
  const lip = (x: number, R1: number): V3[][] => Array.from({ length: 9 }, (_, i) => { const p = (t: number, q: number): V3 => [x, R * 0.97 + Math.cos((t / 9) * TAU + ph) * q, Math.sin((t / 9) * TAU + ph) * q]; return [p(i, R1), p(i + 1, R1), p(i + 1, r), p(i, r)]; });
  k.sheet([...lip(-L / 2, R * 1.03), ...lip(L / 2, R * 0.98)], '#D9B98C');
  const inner = lathe([[r, -L / 2], [r * 0.95, 0], [r, L / 2]], 9, { phase: ph }).attributes.position.array, dark: V3[][] = [];
  for (let i = 0; i < inner.length; i += 9) dark.push([0, 3, 6].map((o): V3 => [-inner[i + o + 1], inner[i + o] + R * 0.97, inner[i + o + 2]]));
  k.sheet(dark, '#3B2A25');
  k.add(pipe([[0.08, R * 1.7, 0.03], [0.13, R * 2.05, 0.09]], [0.045, 0.03], 5), bark); k.add(lathe([[0.03, 0], [0, 0.004]], 5), '#D9B98C', { p: [0.13, R * 2.05, 0.09], r: [0.6, 0, -0.5] });
  if (v !== 2) for (const [x, y, z, q] of [[-0.12, 0.22, 0.15, 0.045], [-0.05, 0.17, 0.165, 0.036], [-0.17, 0.15, 0.16, 0.03]]) k.add(lathe([[q, 0], [q * 0.7, 0.014], [0, 0.018]], 6), '#E9A15A', { p: [x, y, z] });
};

const termiteMound: Grow = (k, v) => {
  const T: Tones = ['#D8955F', '#BC7345', '#8E5133'], spires = [[[0, 0, 0.16, 0.7, 0], [0.12, 0.05, 0.09, 0.42, 1], [-0.1, 0.08, 0.1, 0.34, 2], [0.02, -0.12, 0.09, 0.46, 3]], [[0.02, 0, 0.13, 0.7, 4], [-0.09, 0.03, 0.12, 0.52, 5], [0.1, 0.1, 0.09, 0.26, 6]], [[0, 0, 0.19, 0.56, 7], [0.05, 0.02, 0.1, 0.7, 8], [-0.14, 0.1, 0.07, 0.2, 9]]][v];
  spires.forEach(([x, z, R, h, seed]) => facet(k, lathe([[1.25, 0], [0.95, 0.14], [0.8, 0.38], [0.62, 0.62], [0.36, 0.86], [0, 1]], 7, { wob: 0.13, seed, stagger: true }), T, { p: [x, 0, z], s: [R, h, R] }, 0.2, 0.42, 0));
};

const flowerBed: Grow = (k, v, s, r) => {
  // A kidney of cast terrazzo: 1962 did not do rectangles if it could help it.
  const kidney = (g: number): V2[] => Array.from({ length: 14 }, (_, i): V2 => { const a = (i / 14) * TAU, R = 0.235 * g * (1 - 0.3 * Math.exp(-((((a - 1.57 + 9.42) % TAU) - Math.PI) ** 2) / 0.35)); return [Math.cos(a) * R * 1.05, Math.sin(a) * R]; });
  k.slab(kidney(1), 0.07, PAL.bone, { r: [-Math.PI / 2, 0, v * 2.1], p: [0, 0.035, 0] }); k.slab(kidney(0.87), 0.02, '#6B4E3B', { r: [-Math.PI / 2, 0, v * 2.1], p: [0, 0.066, 0] });
  const sets: string[][] = by(s, [['#F2476A', '#E9D43A', '#FFFFFF'], ['#F4A3B8', '#C9447A', '#FFFFFF'], ['#E9D43A', '#F08A3C', '#FFFFFF']], [['#F2476A', '#F08A3C', '#E9D43A'], ['#8E6BC1', '#FFFFFF', '#F2476A'], ['#E9D43A', '#D94A3D', '#FFFFFF']], [['#D9883C', '#A93A4C', '#E9C53A'], ['#B84A3C', '#E9C53A', '#F1E3C9'], ['#8C3B66', '#E08A3C', '#E9C53A']], [['#5E7F56', '#7C9A6A', '#FFFFFF'], ['#5E7F56', '#8AA37A', '#D8566F'], ['#6B8A5C', '#4F7050', '#FFFFFF']]);
  const cols = sets[v], heads: ReturnType<typeof orb>[][] = [[], [], []], leaf: V3[][] = [], rot = v * 2.1;
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, q = 0.185 * Math.sqrt((i + 0.5) / 24), px = Math.cos(a) * q * 1.05, pz = -Math.sin(a) * q, c = Math.cos(rot), n = Math.sin(rot), x = px * c + pz * n, z = -px * n + pz * c, h = 0.14 + r() * 0.035;
    if (Math.abs(((a - 1.57 + 9.42) % TAU) - Math.PI) < 0.6 && q > 0.13) continue;
    const ring = q > 0.13 ? 0 : q > 0.075 ? 1 : 2, o = s === 'spring' ? lathe([[0, 0], [0.026, 0.02], [0, 0.055]], 5) : lathe([[0, 0], [0.036, 0.016], [0, 0.032]], 6, { rib: 0.25 });
    o.translate(x, h - 0.01, z); heads[ring].push(o); leaf.push(...blade([x, 0.07, z], a, 0.1, 0.05, 1.05, 0.6, 1, () => 1));
  }
  k.sheet(leaf, by(s, '#7FA653', '#5E8C4A', '#7E8E48', '#55744E')); heads.forEach((h, i) => many(k, h, cols[i]));
};

const topiary: Grow = (k, v, s) => {
  const T = by<Tones>(s, ['#8CBB5C', '#649A4E', '#457544'], ['#77A753', '#528A49', '#386640'], ['#7D9F52', '#587F47', '#3F623D'], ['#6E9552', '#4C7746', '#35593C']);
  k.add(lathe([[0.13, 0], [0.17, 0.13], [0.15, 0.13], [0, 0.12]], 8), PAL.bone); k.add(lathe([[0.146, 0.04], [0.16, 0.085]], 8, {}), [PAL.lagoon, PAL.flamingo, PAL.citron][v], { s: [1.02, 1, 1.02] });
  if (v === 0) { // three clipped spheres
    k.add(rod([0, 0.1, 0], [0, 0.75, 0], 0.016, 4), '#7A614C');
    for (const [y, q] of [[0.17, 0.165], [0.46, 0.125], [0.69, 0.095]]) facet(k, orb(q, 9, 5), T, { p: [0, y, 0] }, 0.05, 0.45, -0.1);
  } else if (v === 1) { // a wading bird on one leg, privet
    k.add(rod([0, 0.1, 0], [0, 0.4, 0], 0.018, 4), '#7A614C');
    facet(k, lathe([[0, -0.2], [0.75, -0.11], [1, 0.03], [0.62, 0.16], [0, 0.24]], 8), T, { p: [0, 0.47, 0], r: [0, 0, 1.75], s: [0.115, 0.95, 0.105] }, 0.05);
    facet(k, pipe([[0.13, 0.48, 0], [0.22, 0.59, 0], [0.16, 0.71, 0], [0.18, 0.82, 0], [0.24, 0.86, 0]], [0.065, 0.047, 0.036, 0.034, 0.045], 6), T, {}, 0.05);
    facet(k, orb(0.052, 7, 4), T, { p: [0.24, 0.8, 0] }, 0.05); k.add(rod([0.28, 0.85, 0], [0.4, 0.82, 0], 0.018, 4, 0.003), T[2]);
    k.sheet([[[-0.12, 0.45, -0.05], [-0.27, 0.36, 0], [-0.12, 0.45, 0.05], [-0.1, 0.52, 0]]], T[2]);
  } else { // a corkscrew cone
    const turns = 3.4, n = 26, pts: V3[] = [], rad: number[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU, q = 0.125 * (1 - t * 0.92); pts.push([Math.cos(a) * q, 0.18 + t * 0.66, Math.sin(a) * q]); rad.push(0.062 * (1 - t * 0.72)); }
    facet(k, pipe(pts, rad, 5), T, {}, 0.05, 0.4, -0.1); k.add(rod([0, 0.1, 0], [0, 0.86, 0], 0.03, 5, 0.012), T[2]); k.add(lathe([[0.024, 0], [0, 0.07]], 5), T[0], { p: [0, 0.83, 0] });
  }
};

const clippedHedge: Grow = (k, _v, s, r) => {
  const T = by<Tones>(s, ['#93BF60', '#6B9F50', '#4B7D47'], ['#7CAB56', '#578E4B', '#3D6D42'], ['#86A454', '#5F8448', '#44663F'], ['#749A56', '#507A49', '#395E3F']);
  // Square in plan at exactly half a tile, so neighbours meet into one hedge however they are turned.
  const a = 0.25, b = 0.215, h = 0.5, sq = (q: number, y: number): V3[] => [[-q, y, -q], [q, y, -q], [q, y, q], [-q, y, q]], lo = sq(a, 0), mid = sq(a, h * 0.86), top = sq(b, h), side: V3[][] = [], bevel: V3[][] = [];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; side.push([lo[i], mid[i], mid[j], lo[j]]); bevel.push([mid[i], top[i], top[j], mid[j]]); }
  upper(k, side, T[1]); upper(k, bevel, T[0]); upper(k, [[top[3], top[2], top[1], top[0]]], T[0]);
  // Leaf flecks, pressed flat: they break up a long run without breaking the line.
  const fleck: V3[][] = [], dark: V3[][] = [], w = 0.017;
  for (let i = 0; i < 24; i++) { const f = i % 4, u = (r() - 0.5) * 0.42, y = 0.04 + r() * 0.36, q = a + 0.002, at = (x: number, yy: number): V3 => (f === 0 ? [x, yy, q] : f === 1 ? [q, yy, -x] : f === 2 ? [-x, yy, -q] : [-q, yy, x]); (i % 3 ? dark : fleck).push([at(u - w, y - w), at(u + w, y), at(u + w * 0.6, y + w * 1.4)]); }
  k.sheet(fleck, T[0]); k.sheet(dark, T[2]);
  if (s === 'spring') many(k, Array.from({ length: 5 }, (_, i) => { const o = orb(0.014, 4, 2); o.translate(((i * 0.618) % 1 - 0.5) * 0.36, h - 0.006, ((i * 0.38 + 0.2) % 1 - 0.5) * 0.36); return o; }), '#FFFFFF');
};

export const ROCKS = { boulder, sandstone_slab: sandstoneSlab, basalt_columns: basaltColumns, ice_slab: iceSlab, hollow_log: hollowLog, termite_mound: termiteMound, flower_bed: flowerBed, topiary, clipped_hedge: clippedHedge } satisfies Record<string, Grow>;
