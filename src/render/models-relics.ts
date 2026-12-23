// What was on the land when the player arrived: an older zoo's cages, stands and signs, a pier, a dig, the end of a street. Weathered things,
// so timber is silver, iron is rust and paint has faded. Pieces that run on (walls, cages, town houses) lie along x and reach the edges of their tile.
import * as THREE from 'three';
import { bow, circle, decal, disc, facet, lathe, many, needle, orb, pipe, rect, ring, rod, TAU, type Tones, type V2, type V3 } from './models-util.ts';
import { by, crown, twigs, type Grow } from './models-trees.ts';
import { PAL, type Kit, type Place } from './kit.ts';
import { board, canopy, door, fieldstone, pane, PAW, planks } from './models-parts.ts';

const SILVER = '#B9AD9C', SILVER_DARK = '#8F8375', RUST = '#A75A36', RUST_DARK = '#74432F', IRON = '#5B5456', BONE = '#EFE4CC';
/** Something flat on both long faces of a form that lies along x, `half` from its middle. */
const both = (k: Kit, pts: V2[], color: string, half: number) => { for (const s of [1, -1]) decal(k, s > 0 ? pts : pts.map(([x, y]): V2 => [-x, y]), color, { p: [0, 0, s * half], r: [0, s > 0 ? 0 : Math.PI, 0] }); };
/** Many small boxes of one colour as a single part. */
const boxes = (k: Kit, list: [size: V3, at: V3, turn?: V3][], color: string, o: Place = {}) => many(k, list.map(([s, p, r]) => { const g = new THREE.BoxGeometry(...s); if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r))); return g.translate(...p); }), color, o);

/* ------------------------------------------------------------------ what an older zoo leaves behind */
/** Shipping crates with a paw stencilled on: something with teeth came in these. */
const hayBale: Grow = (k, v) => {
  const crate = (x: number, y: number, z: number, w: number, h: number, turn: number, tone: string, top: string) => {
    const c = Math.cos(turn), q = Math.sin(turn), at = (a: number, b: number, d: number): V3 => [x + a * c + d * q, y + b, z - a * q + d * c];
    k.box(w, h, w, tone, { p: [x, y + h / 2, z], r: [0, turn, 0], top });
    for (const s of [0, 1, 2, 3]) {
      const t = turn + s * Math.PI / 2, e = w / 2 + 0.004, put = (pts: V2[], col: string, out: number) => { const p = at(Math.sin(s * Math.PI / 2) * (e + out), 0, Math.cos(s * Math.PI / 2) * (e + out)); decal(k, pts, col, { p, r: [0, t, 0] }); };
      for (const yy of [0.02, h - 0.02]) put(rect(w, 0.036, 0, yy), SILVER, 0.004); for (const xx of [-w / 2 + 0.018, w / 2 - 0.018]) put(rect(0.036, h, xx, h / 2), SILVER, 0.005);
      for (let i = 1; i < 4; i++) put(rect(0.006, h - 0.07, -w / 2 + (i / 4) * w, h / 2), '#5E452E', 0);
      if (s === 0 || s === 3) for (const m of PAW('#7B2E22')) put(m.pts.map(([a, b]): V2 => [a * w * 0.72, h / 2 + b * h * 0.72]), m.color, 0.007);
    }
  };
  if (v === 0) { crate(-0.02, 0, 0, 0.4, 0.27, 0.12, '#A57C50', '#C09A6C'); crate(0.03, 0.27, 0.01, 0.26, 0.19, -0.35, '#94693F', '#B78D5C'); }
  else if (v === 1) { crate(-0.13, 0, -0.08, 0.29, 0.26, 0.05, '#94693F', '#B78D5C'); crate(0.17, 0, 0.1, 0.27, 0.22, 0.5, '#A57C50', '#C09A6C'); crate(-0.12, 0.26, -0.08, 0.22, 0.19, 0.32, '#A57C50', '#C09A6C'); }
  else { crate(0, 0, 0, 0.44, 0.34, -0.2, '#A57C50', '#C09A6C'); k.box(0.44, 0.03, 0.2, SILVER, { p: [0.05, 0.4, 0.02], r: [0, 0.3, 0.12] }); }
};
/** A road barrier: this way is closed. */
const fieldGate: Grow = (k, v) => {
  for (const x of [-0.4, 0.4]) for (const z of [-1, 1]) k.add(rod([x, 0, z * 0.17], [x, 0.5, z * 0.02], 0.018, 4), SILVER_DARK);
  const n = 7; for (const [y, h] of [[0.4, 0.13], [0.21, 0.09]] as const) {
    k.box(0.94, h, 0.03, '#F1EADB', { p: [0, y, 0.03] });
    const slant: V2[][] = [], L = 0.94; for (let i = 0; i < n; i++) { const a = -L / 2 + (i + 0.1) * (L / n), b = Math.min(L / 2, a + L / n * 0.5), d = Math.min(0.05, L / 2 - b); slant.push([[a, y - h / 2], [b, y - h / 2], [b + d, y + h / 2], [a + d, y + h / 2]]); }
    for (const q of slant) { decal(k, q, '#D9572E', { p: [0, 0, 0.047] }); decal(k, q.map(([a, c]): V2 => [-a, c]), '#D9572E', { p: [0, 0, 0.013], r: [0, Math.PI, 0] }); }
  }
  if (v !== 1) { k.add(orb(0.035, 8, 4), '#F0A52A', { p: [v ? 0.36 : -0.36, 0.45, 0.03] }); } else many(k, Array.from({ length: 6 }, (_, i) => needle([-0.42 + i * 0.17, 0, 0.06], [-0.44 + i * 0.18, 0.15, 0.1], 0.013)), '#8FA453');
};

const orchardTree: Grow = (k, v, s, r) => {
  const bark = '#7C6C62', lean = [0.08, -0.1, 0.03][v], lumps = [
    [[0.02, 0.92, 0, 0.3, 0.23], [0.3, 0.8, 0.1, 0.26, 0.2], [-0.29, 0.8, 0.06, 0.27, 0.2], [0.05, 0.74, 0.3, 0.25, 0.18], [-0.08, 0.76, -0.3, 0.26, 0.19]],
    [[-0.06, 0.93, 0.02, 0.28, 0.22], [0.28, 0.76, -0.1, 0.27, 0.19], [-0.32, 0.77, -0.04, 0.25, 0.19], [-0.02, 0.75, 0.31, 0.26, 0.18], [0.12, 0.84, -0.28, 0.23, 0.18]],
    [[0.05, 0.94, -0.03, 0.31, 0.22], [-0.24, 0.8, 0.2, 0.27, 0.2], [0.31, 0.74, 0.16, 0.24, 0.17], [-0.2, 0.76, -0.24, 0.26, 0.19]],
  ][v];
  k.add(pipe([[0, 0, 0], [lean * 0.4, 0.12, 0.01], [lean, 0.3, 0], [lean * 0.5, 0.48, 0.02]], [0.13, 0.085, 0.08, 0.06], 6), bark);
  many(k, lumps.map(([x, y, z], i) => pipe([[lean * 0.6, 0.42, 0.01], [x * 0.5 + lean * 0.4, 0.5 + (i % 2) * 0.1, z * 0.6], [x * 0.9, y - 0.03, z * 0.9]], [0.05, 0.036, 0.014], 4)), bark);
  if (s === 'winter') { twigs(k, '#8D7B70', lumps, r, 11, 0.012); return; }
  crown(k, by<Tones>(s, ['#FFE9F1', '#FBB4CF', '#D67FA3'], ['#A9D565', '#74AE47', '#467F38'], ['#F6A44C', '#DB6A3A', '#A8432F'], ['', '', '']), lumps, v + 81, 6);
  // Petals or leaves on the grass below.
  if (s === 'spring' || s === 'autumn') many(k, Array.from({ length: 12 }, (_, i) => { const a = i * 2.4 + v, R = 0.18 + (i % 4) * 0.09, o = orb(0.02, 4, 2); o.scale(1, 0.3, 1); o.translate(Math.cos(a) * R, 0, Math.sin(a) * R); return o; }), s === 'spring' ? '#FBC6DA' : '#DB6A3A');
};

const fallenWall: Grow = (k, v, _s, r) => {
  const tones = ['#B4ADA0', '#9A938A', '#837D76'], tops = ['#CFC8BA', '#A9B07C', '#B8B0A2'], sets: [V3, V3, V3?][][] = [[], [], []];
  // Courses of rough blocks, two stones thick at the foot, with what has come down lying in front.
  const high = (x: number) => (v === 0 ? (x > 0.12 ? 1 : 3) : v === 1 ? (Math.abs(x) < 0.2 ? 1 : 2) : 3);
  let n = 0;
  for (let row = 0; row < 3; row++) for (let x = -0.5 + (row % 2) * 0.03; x < 0.47;) {
    const w = Math.min(0.5 - x, 0.15 + r() * 0.12), mid = x + w / 2; x += w;
    if (row >= high(mid) || w < 0.05) continue;
    sets[n++ % 3].push([[w * 0.97, 0.1 + r() * 0.015, 0.2 - row * 0.03], [mid, 0.055 + row * 0.105, (r() - 0.5) * 0.025], [0, (r() - 0.5) * 0.12, (r() - 0.5) * 0.05]]);
  }
  for (let i = 0; i < [6, 7, 2][v]; i++) { const x = (v === 0 ? 0.28 : 0) + (r() - 0.5) * (v === 0 ? 0.4 : 0.66), z = 0.17 + r() * 0.13; sets[i % 3].push([[0.11 + r() * 0.07, 0.08, 0.1 + r() * 0.04], [x, 0.04, i % 3 ? z : -z], [r() * 0.4, r() * 3, 0.1]]); }
  sets.forEach((list, i) => boxes(k, list, tones[i], { top: tops[i], jitter: 0.012 }));
};

const deadSnag: Grow = (k, v, _s, r) => {
  const bend = [0.05, -0.04, 0.1][v], wood = '#B8AEA2', dark = '#93897E', trunk: V3[] = [[0, 0, 0], [0.004, 0.1, 0], [bend * 0.5, 0.7, 0.01], [bend, 1.24, 0], [bend * 1.1, 1.5, 0.01]];
  k.add(pipe(trunk, [0.105, 0.07, 0.055, 0.036, 0.003], 6), wood);
  many(k, [0, 1, 2, 3].map(i => { const a = i * 1.57 + v; return rod([Math.cos(a) * 0.03, 0.06, Math.sin(a) * 0.03], [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], 0.03, 4, 0.008); }), dark);
  const arms = [], y0 = [0.55, 0.62, 0.48][v];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.3 + v * 1.1, y = y0 + i * 0.13, l = 0.36 - i * 0.035 + r() * 0.05, c = Math.cos(a), q = Math.sin(a), x = bend * (y / 1.24), tip: V3 = [x + c * l, y + 0.1 + r() * 0.1, q * l];
    arms.push(bow([x, y, 0], tip, 0.024, 0.007, [0, -0.04, 0], 4)); if (i % 2 === 0) arms.push(rod([x + c * l * 0.6, y + 0.02, q * l * 0.6], [x + c * l * 0.75 - q * 0.12, y + 0.16, q * l * 0.75 + c * 0.12], 0.011, 3, 0.004));
  }
  many(k, arms, dark);
  if (v === 1) { // an untidy nest wedged in the fork, long empty
    const nx = bend * 0.8 + 0.07, sticks = Array.from({ length: 14 }, (_, i) => { const a = i * 0.45; return rod([nx + Math.cos(a) * 0.08, 0.98 + (i % 3) * 0.02, Math.sin(a) * 0.08], [nx + Math.cos(a + 0.8) * 0.19, 1.03 + (i % 4) * 0.025, Math.sin(a + 0.8) * 0.19], 0.009, 3, 0.004); });
    facet(k, lathe([[0.03, 0], [0.1, 0.05], [0.12, 0.09], [0.07, 0.07], [0, 0.06]], 7, { wob: 0.14, seed: 4 }), ['#A08A6E', '#7E6A55', '#5F4F42'], { p: [nx, 0.95, 0] }); many(k, sticks, '#8E7A62');
  }
};

/** Old paving, broken and coming up at the corners, with weeds in the cracks. */
const railTrack: Grow = (k, v, _s, r) => {
  const cuts = [[-0.5, -0.12, 0.2, 0.5], [-0.5, -0.2, 0.08, 0.5], [-0.5, 0.05, 0.5]][v], tones = ['#C9C4BA', '#B9B3A8', '#D3CEC4'];
  for (let i = 0; i + 1 < cuts.length; i++) for (const [a, b] of [[-0.5, (r() - 0.5) * 0.24], [0, 0.5]] as [number, number][]) {
    const lo = a === 0 ? (r() - 0.5) * 0.2 : a, w = cuts[i + 1] - cuts[i] - 0.02, d = Math.max(0.15, b - lo - 0.02);
    k.box(w, 0.05, d, '#918B81', { p: [(cuts[i] + cuts[i + 1]) / 2, 0.025 + r() * 0.012, (lo + b) / 2], r: [(r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.06], top: tones[(i * 2 + (a ? 1 : 0)) % 3] });
  }
  many(k, Array.from({ length: 14 }, (_, i) => { const a = i * 2.1 + v, x = ((i * 0.37 + v * 0.2) % 0.9) - 0.45, z = (i % 5 - 2) * 0.17; return needle([x, 0.02, z], [x + Math.cos(a) * 0.05, 0.09, z + Math.sin(a) * 0.05], 0.014); }), '#7F9A45');
};
/** A cage from the days when that was all an animal got: bars on a slab, a flat roof, and nobody home. Several in a row make a long one. */
const boxcar: Grow = (k, v) => {
  const bars: THREE.BufferGeometry[] = [], wall = '#C9BCA2', gone = [4, 11, -1][v];
  k.box(1, 0.12, 0.96, '#9A9082', { p: [0, 0.06, 0], top: '#C2B9A9' }); k.box(1, 0.7, 0.06, wall, { p: [0, 0.47, -0.42] }); k.box(1.01, 0.06, 1.02, '#8B4A34', { p: [0, 0.87, 0], top: '#B0654A' }); k.box(1, 0.04, 0.04, RUST, { p: [0, 0.82, 0.44] });
  for (let i = 0; i < 13; i++) { if (i === gone) continue; const x = -0.5 + (i + 0.5) / 13; bars.push(rod([x, 0.12, 0.44], [i === gone + 1 ? x + 0.05 : x, 0.82, 0.44], 0.0125, 4)); }
  many(k, bars, RUST_DARK); k.add(rod([-0.5, 0.45, 0.44], [0.5, 0.45, 0.44], 0.013, 4), RUST);
  for (const x of [-0.485, 0.485]) k.box(0.05, 0.72, 0.9, '#B5A88E', { p: [x, 0.48, 0] });
  decal(k, rect(0.24, 0.3, v ? 0.2 : -0.2, 0.29), '#4A4038', { p: [0, 0, -0.386] }); decal(k, [[-0.4, 0.62], [-0.1, 0.66], [0.02, 0.6], [-0.2, 0.55]], '#A89B82', { p: [0, 0, -0.387] });
  k.box(0.3, 0.13, 0.02, '#8FA9A0', { p: [0, 0.7, 0.465], r: [0, 0, v === 1 ? 0.14 : 0] }); for (const m of PAW('#DCE4DA')) decal(k, m.pts.map(([a, c]): V2 => [a * 0.11, c * 0.11]), m.color, { p: [0, 0.7, 0.478], r: [0, 0, v === 1 ? 0.14 : 0] });
  k.add(orb(0.05, 7, 3), '#7C6A52', { p: [0.24, 0.12, 0.12], s: [1.4, 0.4, 1] }); many(k, Array.from({ length: 9 }, (_, i) => needle([-0.45 + i * 0.11, 0, 0.5], [-0.46 + i * 0.112, 0.1 + (i % 3) * 0.04, 0.53], 0.014)), '#8FA453');
};
/** A snack stand with its shutters nailed up. The awning still has some of its red. */
const waterTank: Grow = (k, v) => {
  const old = ['#A79C8B', '#978C7C', '#B5AA98'];
  k.box(0.98, 0.05, 0.98, '#A69E90', { p: [0, 0.025, 0], top: '#BDB5A7' }); planks(k, 0.8, 0.82, 0.76, [0, 0.05, -0.04], old, { size: 0.11 });
  for (const t of [0, -Math.PI / 2]) {
    const q = t ? 0.402 : 0.342, on = (pts: V2[], c: string, out: number, turn = 0, y = 0.5) => decal(k, pts, c, { p: t ? [-(q + out), y, -0.04] : [0, y, q + out], r: [0, t, turn] });
    on(rect(0.52, 0.3), '#3E352D', 0.008); const nail = [[0.1, -0.06], [-0.13, 0.05], [0.42, 0.0]]; for (const [i, [a, y]] of nail.entries()) on(rect(0.66, 0.075, 0, y * 0.9), ['#C3A67C', '#B0936A', '#CDB48C'][i], 0.012 + i * 0.003, a + v * 0.05);
    on(rect(0.6, 0.05), '#8F8374', 0.02, 0, 0.29);
  }
  canopy(k, 0.84, 0.2, 0.74, 0.94, 7, ['#C9705E', '#EADFCB'], { p: [0, 0, 0.33] }, 0.04); canopy(k, 0.8, 0.12, 0.76, 0.94, 7, ['#C9705E', '#EADFCB'], { p: [-0.39, 0, -0.04], r: [0, -Math.PI / 2, 0] }, 0.04);
  k.box(0.94, 0.05, 0.9, '#7F766A', { p: [0, 0.94, -0.04], top: '#A09687' });
  // Whatever stood on the roof has been taken away. Its sign hangs by one nail.
  board(k, 0.5, 0.22, '#8FA9A0', [{ pts: [[-0.3, -0.16], [0.3, -0.16], [0.3, 0.02], [-0.3, 0.02]], color: '#DCE4DA' }, { pts: [[-0.34, 0.08], [0.34, 0.08], [0.34, 0.2], [-0.34, 0.2]], color: '#C9705E' }], { p: [0.02, 1.13, 0.1], r: [0, 0, [0.16, -0.13, 0.05][v]] }, 0.03, 1, SILVER_DARK);
  for (const x of [-0.18, 0.18]) k.add(rod([x, 0.96, 0.08], [x, 1.1, 0.08], 0.014, 4), SILVER_DARK);
};
/** The old zoo's sign: a lion that has seen a lot of sun. */
const saltPump: Grow = (k, v) => {
  for (const x of [-0.38, 0.38]) { k.box(0.07, 1.26, 0.07, SILVER_DARK, { p: [x, 0.63, 0], top: SILVER }); k.add(rod([x, 0.5, 0], [x * 0.95, 0, -0.3], 0.02, 4), SILVER_DARK); }
  k.box(1.06, 0.66, 0.05, '#8FA39A', { p: [0, 0.9, 0.03], top: '#BFCDC5' }); for (const y of [0.565, 1.235]) k.box(1.1, 0.05, 0.08, SILVER, { p: [0, y, 0.03] });
  const at = (pts: V2[], c: string, z: number) => decal(k, pts, c, { p: [0, 0, 0.056 + z] }), M = -0.24, Y = 0.9, mane = Array.from({ length: 22 }, (_, i): V2 => { const a = (i / 22) * TAU, R = i % 2 ? 0.2 : 0.25; return [M + Math.cos(a) * R, Y + Math.sin(a) * R]; });
  at(mane, '#B98C5C', 0); at(circle(0.15, M, Y - 0.01, 14), '#DDBf8C'.toUpperCase(), 0.002); for (const s of [-1, 1]) { at(circle(0.02, M + s * 0.055, Y + 0.035, 8), '#5D4A38', 0.004); at(circle(0.045, M + s * 0.13, Y + 0.13, 8), '#DDBF8C', 0.003); } at([[M - 0.035, Y - 0.02], [M + 0.035, Y - 0.02], [M, Y - 0.06]], '#5D4A38', 0.004); at(rect(0.012, 0.05, M, Y - 0.075), '#5D4A38', 0.004);
  // ZOO in letters that were yellow once.
  const Zed: V2[][] = [[[-0.07, 0.13], [0.07, 0.13], [0.07, 0.085], [-0.07, 0.085]], [[0.018, 0.09], [0.07, 0.09], [-0.018, -0.09], [-0.07, -0.09]], [[-0.07, -0.085], [0.07, -0.085], [0.07, -0.13], [-0.07, -0.13]]], ox = [0.1, 0.27, 0.43];
  for (const q of Zed) at(q.map(([a, b]): V2 => [a + ox[0], b + 0.93]), '#E3D28E', 0.002); for (const o of ox.slice(1)) { at(circle(0.076, o, 0.93, 14).map(([a, b]): V2 => [a, 0.93 + (b - 0.93) * 1.7]), '#E3D28E', 0.002); at(circle(0.036, o, 0.93, 10).map(([a, b]): V2 => [a, 0.93 + (b - 0.93) * 1.9]), '#8FA39A', 0.004); }
  at([[0.04, 0.7], [0.5, 0.7], [0.5, 0.735], [0.04, 0.735]], '#C7D3CC', 0.002); const peel: V2[][] = [[[0.32, 1.23], [0.53, 1.23], [0.53, 1.02], [0.45, 1.1]], [[-0.53, 0.57], [-0.38, 0.57], [-0.46, 0.66], [-0.53, 0.76]], [[-0.02, 0.57], [0.16, 0.57], [0.08, 0.66]]]; at(peel[v], '#B7A78E', 0.006);
  many(k, Array.from({ length: 8 }, (_, i) => needle([-0.46 + i * 0.13, 0, 0.05], [-0.48 + i * 0.135, 0.16 + (i % 3) * 0.05, 0.09], 0.015)), '#8FA453');
};
/** What is left when a building comes down. */
const saltHeap: Grow = (k, v, _s, r) => {
  facet(k, lathe([[0.52, 0], [0.4, 0.09], [0.2, 0.2], [0, 0.22]], 9, { wob: 0.2, seed: v + 3 }), ['#BDB5A8', '#A29A8D', '#7F776C'], {}, 0.2);
  const sets: [V3, V3, V3?][][] = [[], [], []]; for (let i = 0; i < 26; i++) { const a = i * 2.4 + v, R = 0.05 + (i % 7) * 0.068, y = Math.max(0.085, 0.25 - R * 0.5); sets[i % 3].push([[0.12 + r() * 0.16, 0.06 + r() * 0.07, 0.09 + r() * 0.1], [Math.cos(a) * R, y, Math.sin(a) * R], [r() * 0.5, r() * 3, r() * 0.5]]); }
  boxes(k, sets[0], '#C7C1B6', { top: '#DAD5CB' }); boxes(k, sets[1], '#A85E48', { top: '#C47C63' }); boxes(k, sets[2], '#9D958A', { top: '#B9B2A6' });
  many(k, [0, 1, 2].map(i => rod([-0.1 + i * 0.14, 0.2, 0.05], [-0.16 + i * 0.2, 0.44 + (i % 2) * 0.08, 0.14 - i * 0.12], 0.012, 4)), RUST);
};

/* ------------------------------------------------------------------ the pier */
const dikePost: Grow = (k, v) => {
  const pile = (x: number, z: number, h: number, r: number, lean = 0) => { k.add(lathe([[r, 0], [r * 0.95, h], [0, h + 0.01]], 6), '#8B7A6B', { p: [x, 0, z], r: [0, x * 9, lean], top: '#C5B6A2' }); k.add(lathe([[r * 1.08, 0], [r * 1.04, 0.09], [r * 0.9, 0.1]], 6), '#F1EADD', { p: [x, 0, z], r: [0, x * 9, lean] }); };
  if (v === 0) { pile(-0.09, -0.04, 0.42, 0.06, 0.06); pile(0.07, -0.05, 0.5, 0.065, -0.05); pile(0, 0.09, 0.36, 0.06); k.add(ring(0.17, 0.15, 0.03, 8), '#C9A877', { p: [0, 0.27, 0] }); k.add(ring(0.165, 0.145, 0.03, 8), '#B08F62', { p: [0, 0.305, 0] }); }
  else if (v === 1) { // a gull has the best view on the coast
    pile(0, 0, 0.34, 0.07); facet(k, lathe([[0, -0.13], [0.6, -0.08], [1, 0.02], [0.7, 0.1], [0, 0.15]], 7), ['#FFFFFF', '#F4F1EC', '#C9C4C2'], { p: [0, 0.405, 0], r: [0, 0, -1.35], s: [0.05, 0.8, 0.045] }, 0.05); k.add(orb(0.032, 6, 3), '#FFFFFF', { p: [0.1, 0.435, 0] }); k.add(rod([0.125, 0.465, 0], [0.18, 0.455, 0], 0.011, 3, 0.002), '#E7A83A');
    k.sheet([[[0.03, 0.445, 0.047], [-0.16, 0.41, 0.02], [-0.03, 0.4, 0.052]], [[0.03, 0.445, -0.047], [-0.16, 0.41, -0.02], [-0.03, 0.4, -0.052]]], '#8E98A0'); k.add(rod([0.01, 0.34, 0.012], [0.01, 0.38, 0.012], 0.006, 3), '#E7A83A');
  } else { pile(-0.2, 0, 0.5, 0.055); pile(0.2, 0, 0.44, 0.055, -0.06); k.box(0.5, 0.07, 0.03, SILVER, { p: [0, 0.3, 0.06], r: [0, 0, -0.05] }); k.box(0.48, 0.07, 0.03, SILVER_DARK, { p: [0, 0.17, 0.06] }); }
};

/* ------------------------------------------------------------------ old walls */
const BRICK = '#B4634A', BRICKS = ['#C77A5E', '#9C5040', '#D29478'], STONE = '#DCD2C0';
/** A scatter of single bricks a shade off their neighbours: enough to say brick without drawing every one. */
const coursed = (k: Kit, len: number, y0: number, y1: number, half: number, n: number, r: () => number, ok: (x: number, y: number) => boolean = () => true) => { for (let i = 0; i < n; i++) { const row = Math.floor(r() * ((y1 - y0) / 0.05)), y = y0 + row * 0.05 + 0.025, x = (Math.floor((r() - 0.5) * len / 0.11) + (row % 2) * 0.5) * 0.11; if (Math.abs(x) < len / 2 - 0.06 && ok(x, y)) both(k, rect(0.1, 0.038, x, y), BRICKS[i % 3], half + 0.003); } };
const gardenWall: Grow = (k, v, s, r) => {
  const T = 0.075, top = 0.7;
  if (v === 2) { // the end has come down
    k.slab([[-0.5, 0], [0.5, 0], [0.5, 0.24], [0.4, 0.24], [0.4, 0.34], [0.27, 0.34], [0.27, 0.49], [0.14, 0.49], [0.14, 0.6], [0.02, 0.6], [0.02, top], [-0.5, top]], T * 2, BRICK, { top: '#C98A72' }); k.box(0.48, 0.06, 0.22, STONE, { p: [-0.26, top + 0.03, 0], top: '#EFE8DA' });
    coursed(k, 1, 0.1, top, T, 12, r, (x, y) => y < top - (x + 0.06) * 1.05); boxes(k, Array.from({ length: 7 }, (_, i): [V3, V3, V3] => [[0.1, 0.05, 0.06], [0.3 + (r() - 0.5) * 0.36, 0.025, (i % 2 ? 1 : -1) * (0.14 + r() * 0.12)], [0, r() * 3, 0]]), '#BD7058');
  } else {
    k.box(1, top, T * 2, BRICK, { p: [0, top / 2, 0] }); k.box(1.01, 0.06, 0.22, STONE, { p: [0, top + 0.03, 0], top: '#EFE8DA' }); k.box(1.005, 0.07, 0.19, '#A05A45', { p: [0, 0.035, 0], top: '#C98A72' }); coursed(k, 1, 0.1, top, T, 16, r);
    if (v === 1) { const leaf = by<Tones>(s, ['#8FBC5C', '#669C4E', '#477845'], ['#6F9C50', '#507F45', '#385F3C'], ['#C96B3F', '#A44A36', '#71352F'], ['#8A7C66', '#6C6153', '#544B43']); for (const [x, y, z, R] of [[-0.22, 0.5, 0.09, 0.17], [-0.3, 0.26, 0.09, 0.15], [-0.12, 0.71, 0.02, 0.16], [-0.34, 0.68, -0.05, 0.13]]) facet(k, lathe([[0, -0.6], [0.9, -0.3], [1, 0.3], [0, 0.7]], 6, { wob: 0.16, seed: 60 + R * 100 }), leaf, { p: [x, y, z], s: [R, R * 0.75, 0.07] }); }
  }
};
const brickGatepost: Grow = (k, v, _s, r) => {
  k.box(0.36, 0.1, 0.36, '#A05A45', { p: [0, 0.05, 0], top: STONE }); k.box(0.3, 0.76, 0.3, BRICK, { p: [0, 0.46, 0] }); k.box(0.4, 0.055, 0.4, STONE, { p: [0, 0.86, 0], top: '#EFE8DA' }); k.box(0.32, 0.035, 0.32, STONE, { p: [0, 0.905, 0], top: '#EFE8DA' });
  for (const t of [0, Math.PI / 2]) { const sub = (x: number, y: number, c: string) => { for (const s of [0, Math.PI]) decal(k, rect(0.1, 0.038, x, y), c, { p: [Math.sin(t + s) * 0.153, 0, Math.cos(t + s) * 0.153], r: [0, t + s, 0] }); }; for (let i = 0; i < 7; i++) sub((Math.floor(r() * 3) - 1) * 0.09, 0.14 + Math.floor(r() * 13) * 0.05, BRICKS[i % 3]); }
  // One keeps its stone ball, one a pineapple, one has lost whichever it had.
  if (v === 0) { k.add(disc(0.06, 0.03, 8), STONE, { p: [0, 0.92, 0] }); k.add(orb(0.105, 10, 6), '#E8DFCF', { p: [0, 0.94, 0] }); }
  else if (v === 1) { k.add(disc(0.07, 0.03, 8), STONE, { p: [0, 0.92, 0] }); facet(k, lathe([[0.05, 0], [0.095, 0.05], [0.085, 0.12], [0.03, 0.17]], 8, { stagger: true }), ['#EFE8DA', '#D3C8B4', '#AEA28E'], { p: [0, 0.94, 0] }, 0.3); many(k, [0, 1, 2, 3, 4].map(i => needle([0, 1.09, 0], [Math.cos(i * 1.26) * 0.05, 1.15, Math.sin(i * 1.26) * 0.05], 0.018)), '#D3C8B4'); }
  else { k.add(rod([0, 0.91, 0], [0.01, 1.15, 0], 0.012, 4), RUST_DARK); k.box(0.12, 0.05, 0.1, '#D3C8B4', { p: [0.05, 0.94, -0.04], r: [0, 0.5, 0.1] }); }
};

/* ------------------------------------------------------------------ the city */
const streetTree: Grow = (k, v, s, r) => {
  // Planted square in the paving, with an iron grate to let the rain in.
  k.box(1, 0.05, 1, '#B5B1AC', { p: [0, 0.012, 0] }); k.box(0.74, 0.02, 0.74, '#5B5456', { p: [0, 0.035, 0] });
  boxes(k, Array.from({ length: 9 }, (_, i): [V3, V3] => [[0.7, 0.014, 0.034], [0, 0.046, -0.32 + i * 0.08]]), '#8C8483');
  const bark = '#B9B092', lean = [0.02, -0.03, 0.04][v], lumps = [
    [[0, 1.78, 0, 0.36, 0.3], [0.28, 1.5, 0.12, 0.31, 0.26], [-0.29, 1.52, 0.06, 0.31, 0.26], [0.04, 1.42, -0.29, 0.3, 0.24], [-0.04, 1.36, 0.3, 0.28, 0.22]],
    [[0.03, 1.8, -0.02, 0.34, 0.28], [-0.27, 1.56, -0.12, 0.32, 0.27], [0.3, 1.46, -0.06, 0.3, 0.25], [0.02, 1.5, 0.3, 0.31, 0.25]],
    [[-0.04, 1.77, 0.03, 0.37, 0.31], [0.27, 1.56, -0.14, 0.3, 0.26], [-0.24, 1.44, 0.2, 0.31, 0.25], [0.16, 1.38, 0.28, 0.27, 0.21], [-0.2, 1.48, -0.27, 0.29, 0.24]],
  ][v];
  k.add(pipe([[0, 0.04, 0], [0, 0.16, 0], [lean, 0.7, 0], [lean * 0.5, 1.1, 0]], [0.12, 0.085, 0.075, 0.055], 7), bark);
  k.sheet([[-0.4, 0.3, 0.086], [1.1, 0.5, 0.083], [2.7, 0.36, 0.086], [4.1, 0.62, 0.081], [5.2, 0.44, 0.085]].map(([a, y, R]): V3[] => { const q = (d: number, h: number): V3 => [lean * (y / 0.7) + Math.cos(a + d) * R, y + h, Math.sin(a + d) * R]; return [q(-0.35, 0), q(0.3, -0.04), q(0.4, 0.09), q(-0.2, 0.12)]; }), '#8C8B6E');
  many(k, lumps.map(([x, y, z]) => bow([lean * 0.6, 0.92, 0], [x * 0.9, y - 0.04, z * 0.9], 0.045, 0.014, [x * 0.12, 0.02, z * 0.12], 4)), bark);
  if (s === 'winter') { twigs(k, '#9B9078', lumps, r, 10, 0.012); many(k, lumps.slice(0, 4).map(([x, y, z], i) => { const o = orb(0.026, 5, 2); o.translate(x * 1.1, y - 0.22 - i * 0.02, z * 1.1); return o; }), '#7C6A52'); return; }
  crown(k, by<Tones>(s, ['#C8D67A', '#A5BF5F', '#7D9F4E'], ['#A2BE62', '#7BA051', '#547A45'], ['#E3C35C', '#C49A45', '#94713A'], ['', '', '']), lumps, v + 91, 7);
};

/* ------------------------------------------------------------------ the dig, the seeps and the badlands */
const tarSeep: Grow = (k, v) => {
  const pool = (g: number, y: number, seed: number) => lathe([[g, 0], [g * 0.97, y], [0, y]], 13, { wob: 0.13, seed, flat: true });
  k.add(pool(0.56, 0.018, v + 7), '#8E6A50'); k.add(pool(0.47, 0.03, v + 7), '#33292C'); k.add(pool(0.19, 0.034, v + 9), '#4B3F45', { p: [-0.16, 0, -0.1] }); k.add(pool(0.09, 0.037, v + 3), '#75676C', { p: [-0.2, 0, -0.13] });
  for (const [x, z, R] of [[[0.1, 0.12, 0.1], [0.25, -0.05, 0.065], [-0.05, 0.27, 0.05]], [[-0.12, 0.17, 0.105], [0.05, -0.2, 0.07]], [[0.18, 0.1, 0.1], [-0.02, 0.24, 0.07], [0.12, -0.22, 0.055]]][v]) { facet(k, lathe([[R, 0], [R * 0.86, R * 0.6], [R * 0.45, R * 0.95], [0, R * 1.05]], 8), ['#6E6067', '#43383D', '#2A2124'], { p: [x, 0.028, z] }, 0.05, 0.8, 0.3); k.add(ring(R * 1.35, R * 1.2, 0.034, 9), '#5C5056', { p: [x, 0, z] }); }
  // Something that came to drink.
  if (v === 1) many(k, [0, 1, 2].map(i => pipe([[0.12 + i * 0.09, 0.02, 0.1], [0.13 + i * 0.09, 0.1, 0.06], [0.12 + i * 0.09, 0.13, -0.02], [0.1 + i * 0.09, 0.1, -0.09]], [0.013, 0.013, 0.012, 0.003], 4)), BONE);
};
const digScaffold: Grow = (k, v) => {
  const flip = v === 1 ? -1 : 1, posts: V3[] = [[-0.45, 0, -0.38], [0.45, 0, -0.38], [0.45, 0, 0.38], [-0.45, 0, 0.38]];
  // Below, the thing itself: ribs coming out of the ground in a trench squared off with a trowel.
  k.box(1.02, 0.03, 0.9, '#A8724F', { p: [0, 0.015, 0], top: '#C08A62' }); k.box(0.8, 0.012, 0.6, '#8E5C40', { p: [0, 0.031, 0] });
  many(k, Array.from({ length: 5 }, (_, i) => { const x = flip * (-0.26 + i * 0.12), h = 0.2 - Math.abs(i - 2) * 0.03; return pipe([[x, 0.03, 0.17], [x + 0.02, h * 0.8, 0.14], [x + 0.03, h, 0.03], [x + 0.02, h * 0.9, -0.06]], [0.017, 0.017, 0.014, 0.004], 4); }), BONE); k.add(rod([-0.34 * flip, 0.055, -0.05], [0.33 * flip, 0.055, -0.02], 0.028, 5), '#DCCDB0');
  many(k, posts.map(([x, , z]) => rod([x, 0, z], [x * 0.98, z < 0 ? 1.08 : 0.82, z], 0.022, 4)), PAL.timber);
  boxes(k, [[[0.96, 0.03, 0.12], [0, 0.55, -0.34]], [[0.96, 0.03, 0.12], [0, 0.55, -0.2]], [[0.03, 0.03, 0.82], [-0.45, 0.52, 0]], [[0.03, 0.03, 0.82], [0.45, 0.52, 0]], [[0.94, 0.03, 0.03], [0, 0.8, 0.38]], [[0.94, 0.03, 0.03], [0, 1.05, -0.38]]], '#C39A6C');
  many(k, [rod([-0.45, 0.05, -0.38], [0.45, 0.5, -0.38], 0.012, 3), rod([0.45, 0.05, -0.38], [-0.45, 0.5, -0.38], 0.012, 3)], PAL.timberDark);
  // Canvas against the sun, striped because that was what the store had.
  const strips = 6, sail: V3[][][] = [[], []]; for (let i = 0; i < strips; i++) { const a = -0.54 + (i / strips) * 1.08, b = a + 1.08 / strips; sail[i % 2].push([[a, 1.1, -0.45], [a, 0.92, 0], [b, 0.92, 0], [b, 1.1, -0.45]], [[a, 0.92, 0], [a, 0.8, 0.5], [b, 0.8, 0.5], [b, 0.92, 0]]); } k.sheet(sail[0], PAL.bone); k.sheet(sail[1], v === 2 ? '#7FA8A6' : '#D9A24A');
  const lx = flip * 0.32; many(k, [rod([lx - 0.06, 0, 0.02], [lx - 0.06, 0.62, -0.27], 0.012, 3), rod([lx + 0.06, 0, 0.02], [lx + 0.06, 0.62, -0.27], 0.012, 3), ...[0.18, 0.36, 0.54, 0.72].map(t => rod([lx - 0.06, 0.62 * t, 0.02 - 0.29 * t], [lx + 0.06, 0.62 * t, 0.02 - 0.29 * t], 0.009, 3))], '#D9B98C');
  k.box(0.16, 0.11, 0.12, '#C39A6C', { p: [-0.25 * flip, 0.62, -0.28], top: BONE });
};
const surveyStake: Grow = (k, v) => {
  const dir = v ? -1 : 1; k.add(rod([0, 0, 0], [0.01 * dir, 0.55, 0], 0.017, 4, 0.013), '#D9B98C'); k.add(rod([0, 0.46, 0], [0, 0.553, 0], 0.02, 4), PAL.chalk);
  const flag = (y: number, w: number, c: string) => k.sheet([[[0.01 * dir, y, 0], [w * 0.5 * dir, y - 0.015, 0.03], [w * 0.5 * dir, y - 0.125, 0.035], [0.01 * dir, y - 0.13, 0]], [[w * 0.5 * dir, y - 0.015, 0.03], [w * dir, y - 0.005, -0.01], [w * 0.82 * dir, y - 0.065, 0], [w * dir, y - 0.13, -0.01], [w * 0.5 * dir, y - 0.125, 0.035]]], c);
  flag(0.52, 0.24, v === 2 ? PAL.citron : PAL.flamingo);
  k.add(rod([0.07, 0, 0.09], [0.075, 0.17, 0.09], 0.013, 4), '#C39A6C'); if (v) k.add(rod([-0.1, 0, -0.06], [-0.095, 0.14, -0.06], 0.013, 4), '#C39A6C');
  k.add(rod([0, 0.13, 0], [0.074, 0.13, 0.09], 0.005, 3), PAL.bone); k.add(lathe([[0.05, 0], [0.03, 0.03], [0, 0.035]], 6, { wob: 0.15, seed: 2 }), '#A98A66', {});
};
const hoodoo: Grow = (k, v) => {
  const beds: Tones[] = [['#E3CDA8', '#CDB28A', '#A58C6B'], ['#C3B9B2', '#A39893', '#807672'], ['#D59468', '#B87350', '#8D543D'], ['#B9A5AC', '#998590', '#76656F'], ['#EFDDBB', '#D9C19A', '#AE9773']];
  /** A stem of soft beds, each worn to its own waist, under a lid of rock too hard to follow them. */
  const stem = (x: number, z: number, R: number, h: number, first: number, lid: number, seed: number) => {
    let y = 0; const n = 6; for (let i = 0; i < n; i++) { const dh = (h / n) * (0.8 + ((i * 7 + seed) % 4) * 0.13), a = R * (1.35 - (i / n) * 0.62) * (i % 2 ? 0.93 : 1.03), b = R * (1.35 - ((i + 1) / n) * 0.62) * (i % 2 ? 1.02 : 0.95); facet(k, lathe([[a, 0], [b, dh], [0, dh]], 8, { wob: 0.07, seed: seed * 10 + i, flat: true, phase: seed }), beds[(first + i) % beds.length], { p: [x, y, z] }, 0.12, 0.6, 0.02); y += dh; }
    if (lid) facet(k, lathe([[lid * 0.75, 0], [lid, 0.05], [lid * 0.94, 0.13], [lid * 0.5, 0.17], [0, 0.17]], 8, { wob: 0.12, seed: seed + 3 }), ['#B28C6A', '#8E6A50', '#664A3B'], { p: [x, y - 0.01, z], r: [0.05, 0, seed % 2 ? 0.07 : -0.05] }, 0.1);
  };
  if (v === 0) { stem(0, 0, 0.23, 1.2, 0, 0.33, 1); stem(0.36, 0.18, 0.13, 0.5, 1, 0.17, 2); }
  else if (v === 1) { stem(-0.17, -0.05, 0.19, 1.24, 2, 0.26, 3); stem(0.24, 0.06, 0.18, 0.86, 3, 0.25, 4); stem(-0.04, 0.36, 0.13, 0.32, 1, 0, 5); }
  else { stem(0.05, -0.03, 0.3, 1.18, 1, 0.24, 6); stem(-0.36, 0.14, 0.15, 0.64, 2, 0.2, 7); }
};

/* ------------------------------------------------------------------ and the rest */
/** An empty pool nobody filled again: a round basin, painted blue once, with a crack across it and leaves in the bottom. */
const crackedPool: Grow = (k, v) => {
  k.add(lathe([[0.56, 0], [0.56, 0.16], [0.45, 0.16], [0.43, 0.035], [0, 0.03]], 18, { flat: true }), '#D9D3C6'); k.add(lathe([[0.452, 0.15], [0.436, 0.045], [0, 0.04]], 18, { flat: true }), '#93BFC6'); k.add(lathe([[0.3, 0.043], [0, 0.047]], 12, { wob: 0.2, seed: v + 2, flat: true }), '#7FA49F');
  const crack: V2[] = [[-0.42, -0.06], [-0.2, 0.05], [-0.04, -0.03], [0.16, 0.09], [0.41, 0.02]]; for (let i = 0; i + 1 < crack.length; i++) { const [a, b] = [crack[i], crack[i + 1]]; k.sheet([[[a[0], 0.052, a[1] + 0.012], [b[0], 0.052, b[1] + 0.012], [b[0], 0.052, b[1] - 0.012], [a[0], 0.052, a[1] - 0.012]]], '#5E6A66'); }
  many(k, Array.from({ length: 16 }, (_, i) => { const a = i * 2.4 + v, R = 0.05 + (i % 6) * 0.055, o = orb(0.026, 4, 2); o.scale(1, 0.35, 1); o.translate(Math.cos(a) * R - 0.06, 0.05, Math.sin(a) * R + 0.05); return o; }), '#B9773B');
  k.box(0.13, 0.03, 0.2, '#C9C2B4', { p: [v === 1 ? -0.5 : 0.5, 0.15, 0.1], r: [0, 0.2, v === 1 ? 0.35 : -0.35] }); many(k, Array.from({ length: 6 }, (_, i) => needle([Math.cos(i + v) * 0.55, 0, Math.sin(i + v) * 0.55], [Math.cos(i + v) * 0.6, 0.2, Math.sin(i + v) * 0.6], 0.014)), '#8FA453');
};
/** One house of a row in town, three floors, with a shop or a stoop below. They stand shoulder to shoulder along x and face +z. */
const townHouse: Grow = (k, v) => {
  const [wallc, trim, shop] = [['#B4553F', '#F0DDBD', '#2F7D63'], ['#E2C892', '#FFF6DC', '#B8402F'], ['#6E9BB5', '#F7EFDC', '#7A4F2C']][v], top = [2.66, 2.5, 2.8][v], D = 0.94;
  k.box(1, top, D, wallc, { p: [0, top / 2, -0.03], top: '#8B8378' }); k.box(1, 0.09, D + 0.09, trim, { p: [0, top + 0.02, -0.03] }); k.box(0.99, 0.05, D + 0.05, trim, { p: [0, 0.9, -0.03] }); k.box(1, 0.07, 1, '#CFC8BA', { p: [0, 0.03, 0] });
  for (let f = 1; f < 3; f++) for (const t of [0, -1, 1, 2]) for (const x of t % 2 ? [-0.2, 0.2] : [-0.29, 0, 0.29]) {
    const y = 0.9 + (f - 0.52) * ((top - 0.95) / 2), o: Place = t === 0 ? { p: [x, y, D / 2 - 0.026] } : t === 2 ? { p: [x, y, -D / 2 - 0.034], r: [0, Math.PI, 0] } : { p: [t * 0.503, y, x - 0.03], r: [0, t * Math.PI / 2, 0] };
    if (t % 2) { decal(k, rect(0.17, 0.36), '#5F8394', o); continue; }
    decal(k, rect(0.2, 0.42), trim, o); const up: Place = { ...o, p: [o.p![0], o.p![1], o.p![2] + (t ? -0.004 : 0.004)] }; decal(k, rect(0.15, 0.36), '#5F8394', up); decal(k, [[-0.06, -0.18], [0, -0.18], [0.06, 0.18], [0, 0.18]], '#A9CBD6', { ...up, p: [up.p![0], up.p![1], up.p![2] + (t ? -0.003 : 0.003)] });
    k.box(0.23, 0.03, 0.04, trim, { p: [o.p![0], y - 0.225, o.p![2] + (t ? -0.01 : 0.01)] });
  }
  if (v === 2) { door(k, 0.24, 0.6, { p: [-0.24, 0.1, D / 2 - 0.02] }, shop, trim, { window: true }); k.box(0.34, 0.1, 0.16, '#BDB5A7', { p: [-0.24, 0.05, D / 2 + 0.03] }); pane(k, 0.36, 0.38, { p: [0.2, 0.48, D / 2 - 0.02] }, trim, { box: '#E0382B' }); }
  else { decal(k, rect(0.9, 0.7, 0, 0.42), shop, { p: [0, 0, D / 2 - 0.026] }); decal(k, rect(0.5, 0.46, -0.16, 0.42), '#A9CBD6', { p: [0, 0, D / 2 - 0.022] }); decal(k, rect(0.2, 0.58, 0.28, 0.36), '#F7EFDC', { p: [0, 0, D / 2 - 0.022] }); decal(k, rect(0.14, 0.3, 0.28, 0.46), '#5F8394', { p: [0, 0, D / 2 - 0.02] }); canopy(k, 0.94, 0.14, 0.7, 0.84, 7, v ? ['#D8432B', '#FFF6DC'] : ['#3F8424', '#FFF6DC'], { p: [0, 0, D / 2 - 0.02] }, 0.04); }
  if (v !== 1) { k.box(0.2, 0.2, 0.16, '#9C4A38', { p: [0.24, top + 0.12, -0.2] }); }
  else { k.add(lathe([[0.13, 0], [0.13, 0.17], [0, 0.26]], 9), '#A77B4F', { p: [-0.16, top + 0.05, -0.14] }); }
};
/** Bones somebody dug up and was proud of: a great skull on a block of stone. */
const fossil: Grow = (k, v) => {
  fieldstone(k, 0.92, 0.26, 0.74, [0, 0, 0], { size: 0.13, cap: 0.05 });
  const flip = v === 1 ? -1 : 1, tone: Tones = ['#F7EDD4', '#E2D2AE', '#B79F78'], part = (p: V3, s: V3, turn = 0) => facet(k, lathe([[0, -1], [0.7, -0.74], [1, 0], [0.74, 0.7], [0, 1]], 8), tone, { p: [p[0] * flip, p[1], p[2]], s, r: [0, 0, turn * flip] }, 0.08);
  // Skull and upper jaw, then the lower jaw hanging open.
  part([0.2, 0.63, 0], [0.22, 0.17, 0.17]); part([-0.09, 0.61, 0], [0.27, 0.11, 0.13], 0.06); part([-0.06, 0.4, 0], [0.31, 0.055, 0.11], 0.16); part([0.24, 0.5, 0], [0.1, 0.14, 0.12]);
  for (const s of [-1, 1]) { k.add(orb(0.05, 8, 4), '#4A3B2C', { p: [0.2 * flip, 0.62, s * 0.135] }); k.add(orb(0.035, 7, 4), '#4A3B2C', { p: [0.02 * flip, 0.61, s * 0.115] }); }
  many(k, Array.from({ length: 14 }, (_, i) => { const s = i % 2 ? 1 : -1, x = (-0.32 + Math.floor(i / 2) * 0.062) * flip; return needle([x, 0.54, s * 0.075], [x, 0.44 + (i % 3) * 0.012, s * 0.08], 0.021); }), '#FFFBEF');
  if (v === 2) many(k, [0, 1, 2].map(i => rod([0.34, 0.7, -0.1 + i * 0.1], [0.42, 0.88, -0.16 + i * 0.16], 0.03, 5, 0.006)), '#E2D2AE'); else k.box(0.05, 0.3, 0.05, '#6D7A82', { p: [0.18 * flip, 0.4, 0] });
  decal(k, rect(0.34, 0.1, 0, 0.14), '#D9A441', { p: [0, 0, 0.392] });
};

export const RELICS = { hay_bale: hayBale, field_gate: fieldGate, orchard_tree: orchardTree, fallen_wall: fallenWall, dead_snag: deadSnag, rail_track: railTrack, boxcar, water_tank: waterTank, salt_pump: saltPump, salt_heap: saltHeap, dike_post: dikePost, garden_wall: gardenWall, brick_gatepost: brickGatepost, street_tree: streetTree, tar_seep: tarSeep, dig_scaffold: digScaffold, survey_stake: surveyStake, hoodoo, cracked_pool: crackedPool, town_house: townHouse, fossil } satisfies Record<string, Grow>;
