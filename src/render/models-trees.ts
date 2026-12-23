// Trees, one builder per species. Each starts from what tells the tree apart at forty pixels: the acacia's plates,
// the spruce's club top, the monkey puzzle's tiers. Heights are normalised by the caller.
import { Kit } from './kit.ts';
import { lathe, pipe, bow, rod, facet, many, blade, frond, needle, orb, upper, TAU, type Season, type Tones, type V3 } from './models-util.ts';

export type Grow = (k: Kit, v: number, s: Season, r: () => number) => void;
const by = <T>(s: Season, spring: T, summer: T, autumn: T, winter: T): T => (s === 'spring' ? spring : s === 'summer' ? summer : s === 'autumn' ? autumn : winter);
export const SNOW = '#F4F8F9';

/** Cut-paper leaf mass: flat-bottomed, crown-heavy. */
const lump = (seed: number, seg = 6, wob = 0.12) => lathe([[0, -0.5], [0.72, -0.42], [1, 0], [0.7, 0.55], [0, 0.82]], seg, { wob, seed, stagger: true });
/** Leaf masses given as [x, y, z, radius, height]. */
function crown(k: Kit, tones: Tones, lumps: number[][], seed: number, seg = 6) {
  lumps.forEach(([x, y, z, rad, h], i) => facet(k, lump(seed * 31 + i, seg), tones, { p: [x, y, z], s: [rad, h ?? rad * 0.8, rad], r: [0, i * 1.7, 0] }));
}
/** What is left of a leaf mass in winter: a fan of twigs filling the same space. */
function twigs(k: Kit, color: string, lumps: number[][], r: () => number, each = 9, thick = 0.012) {
  const g = [];
  for (const [x, y, z, rad, h] of lumps) for (let i = 0; i < each; i++) {
    const a = (i / each) * TAU + r() * 0.6, e = 0.25 + r() * 1.15, l = rad * (0.85 + r() * 0.25);
    g.push(needle([x, y - (h ?? rad) * 0.45, z], [x + Math.cos(a) * Math.cos(e) * l, y + Math.sin(e) * (h ?? rad) * 0.8, z + Math.sin(a) * Math.cos(e) * l], thick));
  }
  many(k, g, color);
}
const limbs = (k: Kit, color: string, from: V3, lumps: number[][], r0: number, seg = 4, sag = 0.04) =>
  many(k, lumps.map(([x, y, z]) => bow(from, [x, y, z], r0, r0 * 0.35, [x * 0.18, -sag, z * 0.18], seg)), color);

const acacia: Grow = (k, v, s, r) => {
  const tones: Tones = by<Tones>(s, ['#B9C45F', '#8FA44C', '#66783C'], ['#9BB056', '#789247', '#566E3A'], ['#C2B157', '#A19246', '#776B38'], ['#BDB26F', '#9C935A', '#756F47']);
  const plates = [
    [[-0.2, 1.24, 0.1, 0.34], [0.2, 1.42, -0.1, 0.38], [0.24, 1.16, 0.26, 0.2], [-0.3, 1.38, -0.22, 0.22]],
    [[-0.24, 1.42, -0.04, 0.36], [0.26, 1.28, 0.12, 0.3], [0.02, 1.14, 0.32, 0.2], [0.1, 1.44, -0.3, 0.24]],
    [[0, 1.42, 0, 0.44], [-0.32, 1.2, 0.18, 0.2], [0.34, 1.22, -0.08, 0.22]],
  ][v];
  const bark = '#7F6350', fork: V3 = [(v - 1) * 0.05, 0.42, 0];
  k.add(pipe([[0, 0, 0], [0.01, 0.2, 0.01], fork], [0.075, 0.05, 0.046], 6), bark);
  const g = [];
  for (const [x, y, z, rad] of plates) {
    g.push(bow(fork, [x * 0.8, y - 0.16, z * 0.8], 0.036, 0.02, [x * 0.12, -0.05, z * 0.12], 4));
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); g.push(rod([x * 0.8, y - 0.17, z * 0.8], [x + Math.cos(a) * rad * 0.6, y - 0.02, z + Math.sin(a) * rad * 0.6], 0.013, 3, 0.006)); }
  }
  many(k, g, bark);
  plates.forEach(([x, y, z, rad], i) => facet(k, lathe([[0, -0.035], [0.62, -0.03], [1, 0.005], [0.86, 0.04], [0, 0.062]], 9, { wob: 0.09, seed: v * 9 + i, stagger: true }), tones, { p: [x, y, z], s: [rad * 1.16, 0.95, rad * 1.05] }, 0.08));
};

const baobab: Grow = (k, v, s, r) => {
  const skin: Tones = ['#CDB6A0', '#B0967F', '#8B7262'], fat = [1, 1.12, 0.9][v];
  facet(k, lathe([[0.36 * fat, 0], [0.3 * fat, 0.14], [0.325 * fat, 0.5], [0.29 * fat, 0.86], [0.19, 1.1], [0, 1.2]], 10, { wob: 0.05, seed: v + 3, rib: 0.1 }), skin, {}, 0.1, 0.4);
  if (v === 1) facet(k, lathe([[0.2, 0], [0.17, 0.3], [0.17, 0.6], [0.08, 0.85], [0, 0.9]], 7, { wob: 0.06, seed: 8, rib: 0.1 }), skin, { p: [0.3, 0, 0.12], r: [0, 0, -0.16] }, 0.1, 0.4);
  const n = 6, arms = [], tips: number[][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.5, R = 0.34 + r() * 0.14, y = 1.42 + r() * 0.34, x = Math.cos(a), z = Math.sin(a), e: V3 = [x * R, y, z * R];
    arms.push(pipe([[x * 0.1, 0.98, z * 0.1], [x * R * 0.72, 1.18 + r() * 0.08, z * R * 0.72], e], [0.085, 0.045, 0.014], 5));
    arms.push(rod([x * R * 0.72, 1.2, z * R * 0.72], [x * R * 1.2 - z * 0.1, y - 0.12, z * R * 1.2 + x * 0.1], 0.03, 3, 0.008));
    tips.push([e[0], e[1] + 0.02, e[2], 0.13 + r() * 0.05, 0.1], [x * R * 1.18 - z * 0.1, y - 0.1, z * R * 1.18 + x * 0.1, 0.1, 0.08]);
  }
  arms.push(pipe([[0, 1.05, 0], [0.03, 1.4, 0.02], [0.08, 1.75, -0.03]], [0.08, 0.05, 0.015], 5)); tips.push([0.07, 1.76, -0.03, 0.16, 0.12]);
  many(k, arms, skin[1]);
  if (s === 'winter') twigs(k, '#9A826F', tips, r, 5, 0.011);
  else tips.forEach(([x, y, z, rad, h], i) => facet(k, lathe([[0, -0.4], [1, 0], [0, 0.7]], 6, { wob: 0.16, seed: i + v * 20 }), by<Tones>(s, ['#A3BE62', '#82A14F', '#5F7C40'], ['#87A855', '#688C48', '#4A6B3B'], ['#C9B45A', '#A89349', '#7E6E3B'], ['', '', '']), { p: [x, y, z], s: [rad, h, rad] }));
  if (s === 'spring') tips.filter((_, i) => i % 3 === 0).forEach(([x, y, z]) => k.add(orb(0.026, 5, 2), '#FFFDF4', { p: [x, y - 0.13, z] }));
};

const euphorbia: Grow = (k, v, s, r) => {
  const n = [8, 9, 7][v], g: ReturnType<typeof pipe>[][] = [[], []], tips: V3[] = [];
  k.add(pipe([[0, 0, 0], [0.01, 0.34, 0]], [0.05, 0.042], 6), '#7C6A55');
  for (let i = 0; i < n + 4; i++) {
    const inner = i >= n, a = (inner ? (i - n) / 4 : i / n) * TAU + (inner ? 0.5 : 0) + r() * 0.2, R = inner ? 0.075 : 0.19 + r() * 0.05, top = inner ? 1.02 + r() * 0.08 : 0.78 + r() * 0.2, c = Math.cos(a), q = Math.sin(a), y0 = 0.3 + r() * 0.12;
    g[i % 2].push(pipe([[c * 0.015, y0, q * 0.015], [c * R * 0.85, y0 + 0.1, q * R * 0.85], [c * R, y0 + 0.26, q * R], [c * R * 1.04, top, q * R * 1.04], [c * R * 1.04, top + 0.03, q * R * 1.04]], [0.026, 0.036, 0.037, 0.033, 0.001], 4));
    tips.push([c * R * 1.04, top + 0.01, q * R * 1.04]);
  }
  many(k, g[0], by(s, '#6FA182', '#639579', '#6C9276', '#5C8672')); many(k, g[1], by(s, '#548A70', '#4C7E68', '#547C66', '#466F62'));
  if (s === 'spring' || s === 'summer') many(k, tips.filter((_, i) => i % 2 === 0).map(p => { const o = orb(0.026, 4, 2); o.translate(p[0], p[1] - 0.02, p[2]); return o; }), s === 'spring' ? '#E9D43A' : '#D4573E');
};

const kapok: Grow = (k, v, s, r) => {
  const bark = '#BDB4A2', lean = (v - 1) * 0.06, top: V3 = [lean, 1.98, 0];
  k.add(pipe([[0, 0, 0], [0, 0.55, 0], [lean * 0.6, 1.3, 0], top], [0.13, 0.1, 0.085, 0.07], 7), bark);
  for (let i = 0; i < 5; i++) k.slab([[0, 0], [0.38, 0], [0.24, 0.07], [0.12, 0.3], [0.06, 0.62], [0, 0.66]], 0.028, i % 2 ? '#AEA592' : '#C6BDAB', { r: [0, i * 1.257 + v * 0.4, 0] });
  const lumps = [
    [[0, 2.32, 0, 0.42, 0.24], [0.32, 2.12, 0.14, 0.27, 0.17], [-0.32, 2.16, 0.12, 0.27, 0.17], [0.04, 2.08, -0.36, 0.26, 0.17], [0.02, 1.84, 0.34, 0.2, 0.13], [-0.26, 1.72, -0.2, 0.17, 0.11]],
    [[0.02, 2.36, 0.04, 0.38, 0.22], [0.36, 2.2, -0.08, 0.26, 0.16], [-0.3, 2.24, -0.16, 0.28, 0.18], [-0.12, 2.04, 0.36, 0.26, 0.16], [0.3, 1.86, 0.24, 0.2, 0.13], [-0.34, 1.8, 0.04, 0.18, 0.11]],
    [[0.06, 2.34, -0.04, 0.44, 0.23], [-0.28, 2.18, 0.2, 0.28, 0.17], [0.34, 2.14, 0.2, 0.25, 0.16], [-0.16, 2.1, -0.34, 0.25, 0.16], [0.28, 1.8, -0.22, 0.2, 0.12]],
  ][v].map(l => [l[0] + lean, ...l.slice(1)]);
  limbs(k, bark, [lean * 0.7, 1.56, 0], lumps.map(l => [l[0] * 0.8, l[1] - 0.05, l[2] * 0.8]), 0.045, 4, 0.06);
  crown(k, by<Tones>(s, ['#7FB05A', '#5B9150', '#3C6E45'], ['#6A9F54', '#487F49', '#2F603F'], ['#7B9F55', '#568049', '#3A6140'], ['#6F9455', '#4F7748', '#365B3E']), lumps, v + 11, 7);
  if (s === 'spring') many(k, lumps.slice(0, 4).flatMap(([x, y, z, R, h]) => [0, 1].map(i => { const a = i * 2.1 + r(), o = orb(0.035, 4, 2); o.translate(x + Math.cos(a) * R * 0.55, y + h * 0.5, z + Math.sin(a) * R * 0.55); return o; })), '#F3C3B8');
};

const banana: Grow = (k, v, s, r) => {
  const stems = [[[0, 0, 0.74, 6], [0.13, 0.1, 0.5, 4], [-0.12, 0.09, 0.34, 3]], [[0.03, -0.02, 0.74, 7], [-0.14, 0.08, 0.44, 4]], [[-0.06, 0, 0.72, 5], [0.12, -0.04, 0.6, 5], [0.02, 0.15, 0.26, 3]]][v];
  const leaves: [V3[][], V3[][]] = [[], []];
  for (const [x, z, h, n] of stems) {
    k.add(pipe([[x, 0, z], [x * 1.05, h * 0.5, z], [x * 1.2, h, z]], [0.05, 0.04, 0.026], 6), '#A9AE63');
    for (let i = 0; i < n; i++) leaves[i % 2].push(...blade([x * 1.2, h - 0.03, z], (i / n) * TAU + r() * 0.5 + x * 9, 0.42 * (0.6 + h * 0.55), 0.15 * (0.7 + h * 0.4), 1.2 - (i % 2) * 0.35, 1.75, 3, t => Math.min(1, 0.4 + t * 3) * (1 - t * t * 0.35), 0.5));
  }
  k.sheet(leaves[0], by(s, '#96BF55', '#7FB04D', '#8FAE4F', '#83A24F')); k.sheet(leaves[1], by(s, '#7AAA4D', '#639A47', '#789945', '#6C8E47'));
  const [x, z, h] = stems[0];
  k.add(pipe([[x * 1.2, h, z], [x + 0.1, h + 0.06, z + 0.08], [x + 0.14, h - 0.12, z + 0.12]], [0.012, 0.012, 0.01], 3), '#8E9A4F');
  k.add(lathe([[0, 0], [0.055, 0.03], [0.06, 0.1], [0.03, 0.15]], 6, { rib: 0.2 }), s === 'winter' ? '#9FB24F' : '#E9D43A', { p: [x + 0.12, h - 0.14, z + 0.1] });
  k.add(lathe([[0, -0.07], [0.026, -0.02], [0, 0.03]], 5), '#7B2F4E', { p: [x + 0.14, h - 0.17, z + 0.12] });
};

const treeFern: Grow = (k, v, s, r) => {
  const h = [0.72, 0.62, 0.7][v], lean = [0.03, -0.05, 0.07][v], n = [11, 12, 10][v], top: V3 = [lean, h, 0];
  k.add(lathe([[0.075, 0], [0.05, 0.12], [0.056, 0.2], [0.043, 0.32], [0.05, 0.42], [0.038, 0.55], [0.05, 0.72]], 6, { stagger: true }), '#5A4334', { s: [1, h / 0.72, 1], r: [0, v, -lean / h] });
  const f: [V3[][], V3[][]] = [[], []];
  for (let i = 0; i < n; i++) f[i % 2].push(...frond([top[0], h - 0.02, top[2]], (i / n) * TAU + r() * 0.25, 0.4 + r() * 0.06, 0.95 - (i % 3) * 0.18, 1.55, 5, 0.105, -0.12));
  k.sheet(f[0], by(s, '#8DBB57', '#6FA54F', '#7FA252', '#6A9150')); k.sheet(f[1], by(s, '#6D9F4B', '#548A45', '#658944', '#507744'));
  many(k, [0, 1, 2].map(i => pipe([[top[0], h - 0.02, 0], [top[0] + Math.cos(i * 2.1) * 0.04, h + 0.17, Math.sin(i * 2.1) * 0.04], [top[0] + Math.cos(i * 2.1) * 0.08, h + 0.2, Math.sin(i * 2.1) * 0.08], [top[0] + Math.cos(i * 2.1) * 0.065, h + 0.15, Math.sin(i * 2.1) * 0.065]], [0.012, 0.012, 0.011, 0.008], 3)), '#A8864A');
};

const bamboo: Grow = (k, v, s, r) => {
  const n = [8, 7, 9][v], culms: ReturnType<typeof pipe>[][] = [[], [], []], leaves: V3[][][] = [[], [], []], nodes = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU * 1.62, R = 0.04 + 0.12 * Math.sqrt(i / n), x = Math.cos(a) * R, z = Math.sin(a) * R, h = 1.02 + r() * 0.46, out = 0.35 + r() * 0.5;
    const at = (t: number): V3 => [x * (1 + out * t * t * 1.4), h * t, z * (1 + out * t * t * 1.4)];
    culms[i % 3].push(pipe([at(0), at(0.5), at(1)], [0.019, 0.017, 0.004], 4));
    if (i % 2 === 0) for (const t of [0.2, 0.42]) { const p = at(t), o = lathe([[0.023, 0], [0.023, 0.014]], 4); o.translate(...p); nodes.push(o); }
    // Leaves come in sprays of three, all drooping the same way, like brush marks.
    for (let j = 0; j < 4; j++) { const p = at(0.52 + j * 0.15), d = i * 1.9 + j * 2.2; for (const f of [-0.55, 0, 0.55]) leaves[(i + j) % 3].push(...blade(p, d + f, 0.19 + r() * 0.05, 0.062, 0.25, 1.3, 2, t => (t < 0.1 ? 0.25 : 1))); }
  }
  ['#B3C25E', '#8FAA4E', '#CBC768'].forEach((c, i) => many(k, culms[i], c)); many(k, nodes, '#5F7A3C');
  by<[string, string, string]>(s, ['#A3CB63', '#86B457', '#6A9C4B'], ['#8DBB58', '#6EA150', '#548744'], ['#A5B85A', '#87A04E', '#6D8745'], ['#A2B26A', '#849A58', '#6B824C']).forEach((c, i) => upper(k, leaves[i], c));
};

const oak: Grow = (k, v, s, r) => {
  const bark = '#7B6A5B', lumps = [
    [[0, 1.42, 0, 0.4, 0.36], [0.3, 1.17, 0.12, 0.33, 0.29], [-0.3, 1.21, 0.08, 0.34, 0.3], [0.05, 1.1, 0.29, 0.32, 0.26], [-0.04, 1.18, -0.29, 0.33, 0.29], [0.3, 0.98, -0.2, 0.25, 0.19]],
    [[0.05, 1.44, 0.02, 0.38, 0.35], [0.31, 1.2, -0.08, 0.34, 0.29], [-0.28, 1.12, 0.16, 0.35, 0.29], [0.13, 1.06, 0.29, 0.31, 0.25], [-0.17, 1.28, -0.22, 0.34, 0.3], [-0.34, 0.94, -0.08, 0.24, 0.17]],
    [[-0.04, 1.4, -0.04, 0.41, 0.38], [0.27, 1.24, 0.17, 0.33, 0.29], [-0.29, 1.1, -0.13, 0.33, 0.28], [-0.14, 1.12, 0.27, 0.33, 0.28], [0.25, 1.05, -0.24, 0.32, 0.27]],
  ][v];
  k.add(pipe([[0, 0, 0], [0, 0.1, 0], [0.01, 0.5, 0.01], [0, 0.78, 0]], [0.16, 0.1, 0.082, 0.06], 7), bark);
  limbs(k, bark, [0, 0.56, 0], lumps, 0.052, 5, 0.07);
  if (s === 'winter') twigs(k, '#8C7A69', lumps, r, 11, 0.012);
  else crown(k, by<Tones>(s, ['#BDD070', '#9ABC5B', '#74994B'], ['#92B45C', '#6C964F', '#476F40'], ['#D79A4E', '#B86E3B', '#874F37'], ['', '', '']), lumps, v + 21, 7);
};

const maple: Grow = (k, v, s, r) => {
  const bark = '#85756A', w = [1, 0.92, 1.06][v], lumps = [
    [0, 1.42, 0, 0.23, 0.33], [0.2, 1.14, 0.12, 0.26, 0.29], [-0.21, 1.18, 0.06, 0.26, 0.29], [0.02, 1.1, -0.24, 0.26, 0.28], [-0.08, 0.86, 0.25, 0.26, 0.24], [0.25, 0.8, -0.1, 0.25, 0.22], [-0.27, 0.8, -0.12, 0.24, 0.22],
  ].map(([x, y, z, R, h], i) => { const c = Math.cos(v * 1.9), q = Math.sin(v * 1.9); return [(x * c - z * q) * w, y + ((i * 7 + v * 5) % 3 - 1) * 0.03, (x * q + z * c) * w, R * w, h]; });
  k.add(pipe([[0, 0, 0], [0, 0.08, 0], [0, 0.62, 0], [0, 1.3, 0]], [0.12, 0.076, 0.062, 0.025], 6), bark);
  limbs(k, bark, [0, 0.52, 0], lumps.slice(1), 0.036, 4, 0.02);
  if (s === 'winter') twigs(k, '#938277', lumps, r, 9, 0.011);
  else crown(k, by<Tones>(s, ['#D2D672', '#B0C25D', '#86A04C'], ['#79A654', '#558748', '#38663C'], [['#F6A04A', '#E5703A', '#BC4A38'], ['#F0843F', '#D9503B', '#A93A3C'], ['#F5B84C', '#E88B3C', '#C45D38']][v] as Tones, ['', '', '']), lumps, v + 31, 6);
};

const birch: Grow = (k, v, s, r) => {
  const stems = [[[0, 0, 1.5, 0.05], [0.11, 0.05, 1.22, -0.1]], [[0, 0, 1.52, -0.06]], [[-0.05, 0.02, 1.46, -0.08], [0.06, 0.04, 1.3, 0.12], [0.02, -0.07, 1.08, 0.02]]][v];
  const lumps: number[][] = [], marks = [], weep: [V3[][], V3[][]] = [[], []];
  for (const [x, z, h, lean] of stems) {
    const at = (t: number): V3 => [x + lean * t * t * 1.5, h * t, z + z * t * 1.4];
    k.add(pipe([at(0), at(0.35), at(0.7), at(1)], [0.042, 0.034, 0.022, 0.006], 5), '#F3EFE6');
    for (let i = 0; i < 5; i++) { const p = at(0.08 + i * 0.1), o = lathe([[0.043 - i * 0.0025, 0], [0.0425 - i * 0.0025, 0.012 + (i % 2) * 0.012]], 5); o.translate(...p); marks.push(o); }
    // Slim masses overlapping up the stem, widest a third of the way up, so the crown is one ragged flame.
    const n = stems.length === 1 ? 5 : stems.length === 2 ? 4 : 3;
    for (let i = 0; i < n; i++) { const u = i / (n - 1), p = at(0.5 + u * 0.44), a = i * 2.4 + v + x * 20, R = 0.2 * (1 - u * 0.55); lumps.push([p[0] + Math.cos(a) * R * 0.45, p[1], p[2] + Math.sin(a) * R * 0.45, R, 0.24 - u * 0.05]); }
  }
  many(k, marks, '#3F3640');
  if (s === 'winter') { twigs(k, '#9C8580', lumps, r, 10, 0.009); return; }
  const tones = by<Tones>(s, ['#D2E28C', '#B0CD6C', '#86A955'], ['#A9C96C', '#82AC58', '#5A8548'], ['#FAE16A', '#EDC348', '#C9973C'], ['', '', '']);
  crown(k, tones, lumps, v + 41, 6);
  for (const [x, y, z, R] of lumps) for (let i = 0; i < 4; i++) { const a = i * 1.57 + r() * 1.2, c = Math.cos(a), q = Math.sin(a), l = 0.13 + r() * 0.07; weep[i % 2].push([[x + c * R * 0.85 + q * 0.03, y, z + q * R * 0.85 - c * 0.03], [x + c * R * 0.85 - q * 0.03, y, z + q * R * 0.85 + c * 0.03], [x + c * R * 1.02, y - l, z + q * R * 1.02]]); }
  upper(k, weep[0], tones[0]); upper(k, weep[1], tones[1]);
};

const spruce: Grow = (k, v, s) => {
  const tiers = [8, 9, 7][v], wide = [0.2, 0.17, 0.215][v], base = 0.17, top = 1.42;
  k.add(rod([0, 0, 0], [0, 1.6, 0], 0.035, 5, 0.01), '#5C4A40');
  const body: Tones = by<Tones>(s, ['#6FA273', '#4C8264', '#305E54'], ['#5F9069', '#41755D', '#2A554C'], ['#5B8562', '#3E6E58', '#285048'], [SNOW, '#3A6A58', '#264E47']);
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = base + (top - base) * t, R = wide * (1 - t * 0.74) * (i % 2 ? 1.06 : 0.92);
    facet(k, lathe([[R * 0.25, 0.05], [R, -0.02], [R * 0.62, 0.075], [R * 0.16, 0.22]], 7, { rib: 0, wob: 0.13, seed: v * 13 + i, phase: i * 0.9 }), body, { p: [0, y, 0] }, 0.12, s === 'winter' ? 0.42 : 0.55);
  }
  // The dense club at the tip is how you tell a black spruce from across a bog.
  facet(k, lathe([[0.02, 0], [0.075, 0.07], [0.06, 0.15], [0, 0.26]], 6, { wob: 0.1, seed: v + 5, stagger: true }), body, { p: [0, 1.46, 0] }, 0.1, s === 'winter' ? 0.35 : 0.55);
};

const larch: Grow = (k, v, s, r) => {
  const tiers = [9, 8, 9][v], bark = '#7A5F50', flat: [V3[][], V3[][]] = [[], []], arms = [], snow: V3[][] = [];
  k.add(rod([0, 0, 0], [0, 1.66, 0], 0.045, 5, 0.008), bark);
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = 0.34 + 1.22 * t, len = (0.33 - 0.27 * t) * (i % 2 ? 0.9 : 1.08), n = t > 0.8 ? 4 : 6;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + i * 0.8 + r() * 0.3, c = Math.cos(a), q = Math.sin(a), sag = -0.05 - 0.04 * (1 - t);
      if (s === 'winter') { arms.push(needle([0, y, 0], [c * len, y + sag + 0.03, q * len], 0.011), needle([c * len * 0.5, y + sag * 0.5, q * len * 0.5], [c * len * 0.8 - q * 0.06, y + sag, q * len * 0.8 + c * 0.06], 0.007)); if (j % 2) snow.push(...blade([c * len * 0.25, y + sag * 0.2 + 0.012, q * len * 0.25], a, len * 0.55, 0.035, -0.12, 0, 1, () => 1)); }
      else flat[(i + j) % 2].push(...blade([0, y, 0], a, len * 1.06, 0.18 - 0.08 * t, -0.1, -0.35, 2, u => (u < 0.1 ? 0.25 : 1)));
    }
  }
  if (s === 'winter') { many(k, arms, '#8D7263'); k.sheet(snow, SNOW); return; }
  k.sheet(flat[0], by(s, '#BCD87A', '#95BF68', '#F6D056', '')); k.sheet(flat[1], by(s, '#97C062', '#73A458', '#E0A840', ''));
  k.add(lathe([[0, 0], [0.045, 0.04], [0, 0.2]], 5), by(s, '#A2C767', '#7CAA5A', '#E8B844', ''), { p: [0, 1.52, 0] });
};

const saguaro: Grow = (k, v, s) => {
  const skin = by(s, '#6E9A62', '#5F8C5B', '#64895A', '#5C8258'), flesh: ReturnType<typeof pipe>[] = [], tips: V3[] = [];
  const h = [1.4, 1.4, 1.18][v];
  flesh.push(lathe([[0.075, 0], [0.095, 0.3], [0.1, h * 0.65], [0.085, h - 0.12], [0.05, h - 0.03], [0, h]], 14, { rib: 0.2 })); tips.push([0, h, 0]);
  const arms = [[[0.2, 0.52, 1.02, 0.2], [2.9, 0.68, 1.18, 0.19]], [[0.5, 0.5, 0.86, 0.19], [2.5, 0.66, 1.08, 0.2], [4.4, 0.4, 0.98, 0.21]], [[3.4, 0.5, 0.8, 0.2]]][v];
  for (const [a, y, top, R] of arms) {
    const c = Math.cos(a) * R, q = Math.sin(a) * R;
    flesh.push(pipe([[c * 0.3, y, q * 0.3], [c * 0.8, y + 0.01, q * 0.8], [c * 1.08, y + 0.1, q * 1.08], [c * 1.1, top - 0.08, q * 1.1], [c * 1.1, top - 0.02, q * 1.1], [c * 1.1, top, q * 1.1]], [0.05, 0.06, 0.063, 0.058, 0.035, 0.0005], 8, 0.2)); tips.push([c * 1.1, top, q * 1.1]);
  }
  many(k, flesh, skin);
  if (s === 'spring') for (const [x, y, z] of tips) { k.add(lathe([[0, 0], [0.055, 0.03], [0.03, 0.035], [0, 0.02]], 7, { rib: 0.3 }), '#FFFBEF', { p: [x, y - 0.015, z] }); }
  if (s === 'summer') for (const [x, y, z] of tips) k.add(lathe([[0.045, 0], [0.03, 0.04], [0, 0.035]], 5, { rib: 0.3 }), '#D2413F', { p: [x, y - 0.025, z] });
};

const datePalm: Grow = (k, v, s, r) => {
  const lean = [0.05, -0.08, 0.02][v], h = 1.46, n = [14, 13, 15][v], prof: [number, number][] = [];
  for (let i = 0; i <= 9; i++) prof.push([(i % 2 ? 0.056 : 0.046) + (i === 0 ? 0.03 : 0), (i / 9) * h]);
  k.add(lathe(prof, 6, { stagger: true }), '#B08E6A', { r: [0, v, -lean / h] });
  const f: [V3[][], V3[][]] = [[], []];
  for (let i = 0; i < n; i++) f[i % 2].push(...frond([lean, h - 0.02, 0], (i / n) * TAU + r() * 0.2, 0.46 + r() * 0.05, 1.15 - (i % 3) * 0.45, 1.75, 5, 0.12, 0.05));
  k.sheet(f[0], by(s, '#ABC772', '#9ABB69', '#A5B867', '#98AE6C')); k.sheet(f[1], by(s, '#8AAC5E', '#789E59', '#869B55', '#7A9358'));
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5, x = lean + Math.cos(a) * 0.1, z = Math.sin(a) * 0.1; k.add(lathe([[0, -0.12], [0.045, -0.07], [0.02, 0.03], [0, 0.04]], 5, { wob: 0.1 }), by(s, '#C6B256', '#E0A13B', '#C4622F', '#A87A4A'), { p: [x, h - 0.06, z] }); }
};

const eucalyptus: Grow = (k, v, s, r) => {
  const bark = '#E4D8C7', lumps = [
    [[-0.34, 1.5, 0.08, 0.23, 0.18], [0.02, 1.8, -0.04, 0.27, 0.2], [0.35, 1.58, 0.06, 0.25, 0.19], [0.24, 1.28, 0.28, 0.19, 0.16], [-0.18, 1.34, -0.3, 0.2, 0.16], [-0.4, 1.16, 0.14, 0.15, 0.13]],
    [[0.32, 1.76, 0.02, 0.27, 0.2], [-0.12, 1.82, 0.1, 0.24, 0.18], [-0.36, 1.46, -0.08, 0.24, 0.18], [0.16, 1.44, -0.32, 0.2, 0.16], [0.38, 1.3, 0.2, 0.18, 0.15], [-0.2, 1.2, 0.32, 0.17, 0.14]],
    [[-0.06, 1.84, 0, 0.28, 0.2], [0.34, 1.52, -0.12, 0.25, 0.18], [-0.38, 1.56, 0.06, 0.23, 0.17], [0.1, 1.36, 0.34, 0.21, 0.16], [-0.2, 1.24, -0.3, 0.18, 0.15]],
  ][v], bend = [0.1, -0.1, 0.06][v];
  k.add(pipe([[0, 0, 0], [0.01, 0.1, 0], [bend, 0.5, 0.02], [bend * 0.4, 0.92, 0]], [0.13, 0.085, 0.07, 0.055], 6), bark);
  k.add(pipe([[0, 0.0, 0], [0.01, 0.1, 0], [0.013, 0.2, 0.002]], [0.138, 0.093, 0.083], 6), '#A98469');
  const f1: V3 = [bend * 0.7, 0.72, 0.01];
  many(k, lumps.map(([x, y, z], i) => pipe([f1, [f1[0] + (x - f1[0]) * 0.55, f1[1] + (y - f1[1]) * (i % 2 ? 0.35 : 0.6), z * 0.7], [x, y, z]], [0.048, 0.03, 0.012], 4)), bark);
  k.add(lathe([[0.0735, 0], [0.071, 0.13]], 6), '#CBA58A', { p: [bend * 0.86, 0.4, 0.016], r: [0, 0, -bend * 1.6] });
  const tones = by<Tones>(s, ['#BECB96', '#97AC77', '#6E865C'], ['#ADBE88', '#87A070', '#607C58'], ['#B3BC86', '#8E9F6D', '#677A54'], ['#A9B88C', '#839A72', '#5E775A']);
  crown(k, tones, lumps, v + 51, 6);
  // Leaves hang edge-on to the sun, so the masses trail at the bottom.
  const hang: V3[][] = [];
  for (const [x, y, z, R] of lumps) for (let i = 0; i < 5; i++) { const a = i * 1.257 + r(), px = x + Math.cos(a) * R * 0.75, pz = z + Math.sin(a) * R * 0.75; hang.push([[px - 0.03, y - 0.06, pz], [px + 0.03, y - 0.06, pz + 0.02], [px + Math.cos(a) * 0.03, y - 0.2 - r() * 0.05, pz + Math.sin(a) * 0.03]]); }
  k.sheet(hang, tones[1]);
};

const willow: Grow = (k, v, s, r) => {
  const bark = '#7A6A56', cx = [0.03, -0.04, 0][v], n = [7, 6, 7][v], bare = s === 'winter', boughs: number[][] = [], hang: V3[][][] = [[], [], []];
  k.add(pipe([[0, 0, 0], [0.01, 0.09, 0], [cx, 0.56, 0]], [0.15, 0.09, 0.075], 6), bark);
  for (let i = 0; i < n; i++) {
    const inner = i === n - 1, a = (i / (n - 1)) * TAU + v * 0.8 + r() * 0.3, R = inner ? 0.04 : 0.27 + r() * 0.07, y = inner ? 1.43 : 1.12 + ((i * 3) % 4) * 0.06, c = Math.cos(a), q = Math.sin(a), x = cx + c * R, z = q * R, size = inner ? 0.25 : 0.2;
    boughs.push([x, y, z, size, size * 0.72]);
    // Each bough lets down its own fall of leaves, at its own length: many cascades, not one lampshade.
    const m = inner ? 8 : 7;
    for (let j = 0; j < m; j++) {
      const t = a + (inner ? (j / m) * TAU : (j - (m - 1) / 2) * 0.4), tc = Math.cos(t), ts = Math.sin(t), end = inner ? 0.62 + r() * 0.24 : 0.1 + r() * 0.42, w = bare ? 0.012 : 0.034 + r() * 0.012, y0 = y + 0.02, mid = y0 + (end - y0) * 0.45;
      const at = (d: number, yy: number, half: number): V3 => [x + tc * d + ts * half, yy, z + ts * d - tc * half], d1 = size * (1.06 + r() * 0.12);
      hang[(i + j) % 3].push([at(size * 0.8, y0, -w), at(d1, mid, -w), at(d1, mid, w), at(size * 0.8, y0, w)], [at(d1, mid, -w), at(d1 + 0.012, end, 0), at(d1, mid, w)]);
    }
  }
  many(k, boughs.map(([x, y, z]) => bow([cx, 0.5, 0], [x, y + 0.03, z], 0.05, 0.016, [(x - cx) * 0.1, 0.12, z * 0.1], 4)), bark);
  const tones = by<Tones>(s, ['#D6E07A', '#BACF66', '#97B455'], ['#B1CB69', '#92B45A', '#71984C'], ['#ECD765', '#D6BB4F', '#B39742'], ['#D8BC6C', '#C7A85F', '#AD904F']);
  hang.forEach((q, i) => (bare ? k.sheet(q, tones[i]) : upper(k, q, tones[i])));
  if (bare) twigs(k, tones[1], boughs, r, 7, 0.009);
  else crown(k, tones, boughs, v + 61, 6);
};

const monkeyPuzzle: Grow = (k, v, s, r) => {
  const tiers = [7, 6, 5][v], y0 = [0.55, 0.9, 1.2][v], g: ReturnType<typeof pipe>[][] = [[], []];
  k.add(rod([0, 0, 0], [0, 2.24, 0], 0.075, 6, 0.028), '#7E6F66');
  many(k, Array.from({ length: 5 }, (_, i) => { const o = lathe([[0.08 - i * 0.009, 0], [0.078 - i * 0.009, 0.018]], 6); o.translate(0, 0.14 + i * 0.24, 0); return o; }), '#5E514C');
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = y0 + (2.12 - y0) * t, len = (v === 2 ? 0.5 - 0.3 * t : 0.48 - 0.36 * t), n = i % 2 ? 6 : 7;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + i * 0.45 + r() * 0.12, c = Math.cos(a), q = Math.sin(a), up = 0.05 + t * 0.1;
      g[(i + j) % 2].push(pipe([[c * 0.03, y, q * 0.03], [c * len * 0.68, y - 0.035 + up * 0.45, q * len * 0.68], [c * len * 1.02, y + up + 0.03, q * len * 1.02]], [0.03, 0.042, 0.002], 3));
    }
  }
  many(k, g[0], by(s, '#5E8E55', '#4F7F50', '#4F7A4C', '#477049')); many(k, g[1], by(s, '#457445', '#3A6743', '#3B623F', '#35593E'));
  facet(k, lathe([[0.03, 0], [0.075, 0.08], [0.05, 0.18], [0, 0.26]], 6, { rib: 0.25 }), by<Tones>(s, ['#76A65F', '#5E8E55', '#457445'], ['#659552', '#4F7F50', '#3A6743'], ['#658C50', '#4F7A4C', '#3B623F'], ['#5C824F', '#477049', '#35593E']), { p: [0, 2.14, 0] });
};

const ginkgo: Grow = (k, v, s, r) => {
  const bark = '#8C7D70', n = [6, 5, 7][v], lumps: number[][] = [];
  k.add(pipe([[0, 0, 0], [0.01, 0.6, 0], [0, 1.45, 0]], [0.06, 0.045, 0.012], 6), bark);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU * 1.0 + v * 0.7, t = i / (n - 1), y = 0.72 + ((i * 3) % n) / n * 0.55; lumps.push([Math.cos(a) * (0.2 - 0.05 * t), y, Math.sin(a) * (0.2 - 0.05 * t), 0.155, 0.25]); }
  lumps.push([0, 1.36, 0, 0.14, 0.3]);
  many(k, lumps.map(([x, y, z]) => rod([0, y - 0.36, 0], [x, y - 0.02, z], 0.02, 4, 0.01)), bark);
  if (s === 'winter') {
    many(k, lumps.flatMap(([x, y, z, R, h]) => [0, 1, 2, 3, 4].map(i => { const a = i * 1.26 + r(); return needle([x, y - h * 0.4, z], [x + Math.cos(a) * R * 0.9, y + h * (0.3 + r() * 0.7), z + Math.sin(a) * R * 0.9], 0.012); })), '#9B8B7C');
    return;
  }
  const tones = by<Tones>(s, ['#C6DC80', '#A2C562', '#7CA450'], ['#9FC466', '#79A955', '#558447'], ['#FBE068', '#F0C23D', '#D19A2E'], ['', '', '']);
  crown(k, tones, lumps, v + 71, 5);
  // Fan leaves stand off the short shoots, so the edge of the crown is scalloped.
  const fans: [V3[][], V3[][]] = [[], []];
  for (const [li, [x, y, z, R, h]] of lumps.entries()) for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + li, c = Math.cos(a), q = Math.sin(a), y1 = y + (r() - 0.35) * h * 0.9, b: V3 = [x + c * R * 0.72, y1, z + q * R * 0.72], f = 0.095, P = (t: number): V3 => [b[0] + c * Math.cos(t) * f - q * Math.sin(t) * f * 0.75, b[1] + Math.cos(t) * f * 0.5, b[2] + q * Math.cos(t) * f + c * Math.sin(t) * f * 0.75];
    fans[i % 2].push([b, P(-0.95), P(-0.15)], [b, P(0.15), P(0.95)]);
  }
  k.sheet(fans[0], tones[0]); k.sheet(fans[1], tones[1]);
  if (s === 'autumn') k.add(lathe([[0.26, 0.006], [0, 0.012]], 9, { wob: 0.16, seed: v }), '#EFC544');
};

export const TREES = { acacia, baobab, euphorbia, kapok, banana, tree_fern: treeFern, bamboo, oak, maple, birch, spruce, larch, saguaro, date_palm: datePalm, eucalyptus, willow, monkey_puzzle: monkeyPuzzle, ginkgo } satisfies Record<string, Grow>;
export { by, crown, twigs, lump };
