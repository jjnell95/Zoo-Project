// What was on the land before the zoo: farm, railroad, salt works, dig. Weathered things, so timber is silver, iron is rust and
// brick has lost its corners. Pieces that run on (walls, track, boxcars) lie along x and reach the edges of their tile.
import * as THREE from 'three';
import { bow, circle, decal, disc, facet, lathe, many, needle, orb, pipe, rect, ring, rod, TAU, type Tones, type V2, type V3 } from './models-util.ts';
import { by, crown, twigs, type Grow } from './models-trees.ts';
import { PAL, type Kit, type Place } from './kit.ts';

const SILVER = '#B9AD9C', SILVER_DARK = '#8F8375', RUST = '#A75A36', RUST_DARK = '#74432F', IRON = '#5B5456', BONE = '#EFE4CC';
/** Something flat on both long faces of a form that lies along x, `half` from its middle. */
const both = (k: Kit, pts: V2[], color: string, half: number) => { for (const s of [1, -1]) decal(k, s > 0 ? pts : pts.map(([x, y]): V2 => [-x, y]), color, { p: [0, 0, s * half], r: [0, s > 0 ? 0 : Math.PI, 0] }); };
/** Many small boxes of one colour as a single part. */
const boxes = (k: Kit, list: [size: V3, at: V3, turn?: V3][], color: string, o: Place = {}) => many(k, list.map(([s, p, r]) => { const g = new THREE.BoxGeometry(...s); if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r))); return g.translate(...p); }), color, o);

/* ------------------------------------------------------------------ the farm */
const hayBale: Grow = (k, v) => {
  const bale = (x: number, y: number, z: number, turn: number, tilt = 0) => {
    const o: Place = { p: [x, y + 0.085, z], r: [0, turn, tilt] }, c = Math.cos(turn), q = Math.sin(turn);
    k.box(0.35, 0.17, 0.19, '#D8B65F', { ...o, top: '#EBD084', jitter: 0.008 });
    for (const s of [-0.09, 0.09]) k.box(0.014, 0.176, 0.197, '#A8823F', { p: [x + c * s, y + 0.085 + s * Math.sin(tilt), z - q * s], r: [0, turn, tilt] });
  };
  if (v === 0) { bale(0, 0, -0.1, 0); bale(0.01, 0, 0.1, 0.05); bale(0, 0.17, 0, Math.PI / 2 + 0.06); }
  else if (v === 1) { bale(-0.02, 0, -0.09, 0.08); bale(0.02, 0.17, -0.09, -0.04); bale(0.02, 0, 0.12, 0.35); }
  else { bale(0.1, 0, 0, Math.PI / 2); bale(-0.1, 0, 0.01, Math.PI / 2 - 0.08); bale(0, 0.17, 0.02, 0.12); }
  many(k, Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + v, R = 0.2 + (i % 3) * 0.04; return needle([Math.cos(a) * R, 0, Math.sin(a) * R], [Math.cos(a) * (R + 0.08), 0.03, Math.sin(a) * (R + 0.07)], 0.008); }), '#EBD084');
};

const fieldGate: Grow = (k, v) => {
  const open = [0.95, 0, 0.4][v], L = 0.84, x0 = -0.44, c = Math.cos(open), q = Math.sin(open), at = (d: number, y: number): V3 => [x0 + c * d, y, q * d];
  for (const x of [x0 - 0.04, 0.47]) { k.box(0.075, 0.52, 0.075, SILVER_DARK, { p: [x, 0.26, 0], top: SILVER, jitter: 0.006 }); k.box(0.1, 0.05, 0.1, PAL.moss, { p: [x, 0.02, 0] }); }
  const bars = [0.09, 0.17, 0.25, 0.33, 0.41].map(y => rod(at(0, y), at(L, y - 0.012), 0.013, 4));
  many(k, bars, SILVER); many(k, [rod(at(0.01, 0.05), at(0.01, 0.46), 0.017, 4), rod(at(L, 0.05), at(L, 0.43), 0.015, 4), rod(at(0.02, 0.09), at(L * 0.55, 0.41), 0.011, 4)], SILVER_DARK);
  many(k, Array.from({ length: 7 }, (_, i) => needle([-0.5 + (i % 2) * 0.96 + i * 0.008, 0, (i % 3 - 1) * 0.06], [-0.5 + (i % 2) * 0.96 + (i - 3) * 0.02, 0.15, (i % 3 - 1) * 0.1], 0.012)), '#8FA453');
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
  crown(k, by<Tones>(s, ['#FFF6F2', '#F5D9DA', '#C6B08E'], ['#9CBB62', '#759B50', '#507745'], ['#C9B957', '#A39B49', '#77763E'], ['', '', '']), lumps, v + 81, 6);
  const dots = (n: number, low: boolean) => Array.from({ length: n }, (_, i) => { const [x, y, z, R, h] = lumps[i % lumps.length], a = i * 2.4 + v, o = orb(low ? 0.024 : 0.03, 4, 2); o.translate(x + Math.cos(a) * R * 0.86, low ? 0 : y - h * 0.1 - (i % 3) * 0.05, z + Math.sin(a) * R * 0.86); return o; });
  if (s === 'spring') many(k, dots(14, false), '#A9C36A'); else many(k, dots(s === 'summer' ? 9 : 14, false), s === 'summer' ? '#C6CF6A' : '#C8402F');
  if (s === 'autumn') many(k, dots(8, true), '#B94A30');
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

/* ------------------------------------------------------------------ the railroad */
const bed = (k: Kit, ties: number[], skew: number) => {
  k.slab([[-0.42, 0], [0.42, 0], [0.33, 0.03], [-0.33, 0.03]], 1, '#A39A8F', { r: [0, Math.PI / 2, 0] });
  boxes(k, ties.map((x, i): [V3, V3, V3] => [[0.085, 0.03, 0.6], [x, 0.042, 0], [0, i % 3 === 1 ? skew : 0, 0]]), '#6A5345');
  for (const z of [-0.185, 0.185]) k.box(1, 0.03, 0.026, '#8B6A5B', { p: [0, 0.072, z], top: '#C2B8B0' });
};
const railTrack: Grow = (k, v) => {
  bed(k, v === 1 ? [-0.4, -0.2, 0.2, 0.4] : [-0.4, -0.2, 0, 0.2, 0.4], v ? 0.09 : 0);
  many(k, Array.from({ length: 5 + v * 5 }, (_, i) => { const a = i * 2.1 + v, x = ((i * 0.37 + v * 0.2) % 0.9) - 0.45, z = (i % 4 - 1.5) * 0.15; return needle([x, 0.02, z], [x + Math.cos(a) * 0.05, 0.087, z + Math.sin(a) * 0.05], 0.014); }), '#8C9A52');
};
/** Half a car: the door is at the end where x is negative, so two of them back to back make a whole one. */
const boxcar: Grow = (k, v) => {
  const H = 0.29, X = 0.47, red = '#A34F3A', dark = '#813C2D'; bed(k, [-0.4, -0.2, 0, 0.2, 0.4], 0);
  k.box(0.98, 0.05, 0.42, IRON, { p: [0, 0.23, 0] }); k.slab([[-H, 0.25], [H, 0.25], [H, 0.83], [0, 0.92], [-H, 0.83]], X + 0.5, red, { r: [0, Math.PI / 2, 0], p: [(X - 0.5) / 2, 0, 0] });
  // Boards, the bracing outside them, and half a door on its rail.
  for (const x of [-0.16, 0.05, 0.26, 0.445]) both(k, rect(0.03, 0.56, x, 0.54), dark, H + 0.004);
  for (const [a, b] of [[-0.14, 0.05], [0.24, 0.05], [0.28, 0.43]]) both(k, [[a, 0.27], [a + 0.035, 0.27], [b + 0.012, 0.81], [b - 0.022, 0.81]], dark, H + 0.003);
  both(k, rect(0.31, 0.55, -0.345, 0.535), '#93604A', H + 0.006); both(k, rect(0.32, 0.022, -0.34, 0.82), IRON, H + 0.008); both(k, rect(0.31, 0.02, -0.345, 0.54), dark, H + 0.008); both(k, rect(0.15, 0.09, 0.15, 0.62), v ? '#D9C6B2' : '#C9A58E', H + 0.007);
  k.sheet([[[-0.5, 0.835, -H - 0.03], [-0.5, 0.94, 0], [X + 0.02, 0.94, 0], [X + 0.02, 0.835, -H - 0.03]], [[-0.5, 0.94, 0], [-0.5, 0.835, H + 0.03], [X + 0.02, 0.835, H + 0.03], [X + 0.02, 0.94, 0]]], '#7C716B');
  k.box(0.97, 0.018, 0.1, '#A79A8C', { p: [-0.015, 0.95, 0] });
  for (const y of [0.36, 0.46, 0.56, 0.66, 0.76]) k.box(0.012, 0.014, 0.12, '#C2B8B0', { p: [X + 0.008, y, 0.17] });
  for (const x of [0.12, 0.34]) for (const s of [1, -1]) { k.add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 9).rotateX(Math.PI / 2), RUST_DARK, { p: [x, 0.175, s * 0.19] }); decal(k, circle(0.035, 0, 0, 6), '#B08A78', { p: [x, 0.175, s * 0.217], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
  k.box(0.34, 0.05, 0.05, IRON, { p: [0.23, 0.19, 0.24] }); k.box(0.34, 0.05, 0.05, IRON, { p: [0.23, 0.19, -0.24] }); k.box(0.1, 0.05, 0.05, IRON, { p: [0.54, 0.22, 0] });
};
const waterTank: Grow = (k, v) => {
  const wood: Tones = ['#C79A74', '#A67854', '#7E573E'], legs: V3[][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]): V3[] => [[a * 0.36, 0, b * 0.36], [a * 0.25, 0.92, b * 0.25]]);
  many(k, legs.map(([a, b]) => rod(a, b, 0.036, 4)), '#7C6250');
  many(k, legs.flatMap(([a, b], i) => { const [c, d] = legs[(i + 1) % 4], at = (p: V3, q: V3, t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; return [rod(at(a, b, 0.12), at(c, d, 0.85), 0.014, 3), rod(at(c, d, 0.12), at(a, b, 0.85), 0.014, 3)]; }), '#94785F');
  k.box(0.68, 0.045, 0.68, '#7C6250', { p: [0, 0.94, 0] });
  facet(k, lathe([[0.4, 0.96], [0.375, 1.56], [0, 1.56]], 12, { flat: true }), wood, {}, 0.3); for (const y of [1.05, 1.24, 1.44]) k.add(lathe([[0.407 - (y - 0.96) * 0.04, y], [0.405 - (y - 0.96) * 0.04, y + 0.022]], 12), IRON);
  facet(k, lathe([[0.45, 1.53], [0.44, 1.56], [0, 1.82]], 12), ['#C9705A', '#A85343', '#7D3B32'], {}, 0.05, 0.3); k.add(orb(0.035, 6, 3), PAL.bone, { p: [0, 1.81, 0] });
  // The spout that swings down to an engine, chained up for good.
  const up = [0.34, 0.12, 0.24][v]; k.add(rod([0, 1.04, 0.38], [0, 1.04 + up, 0.59], 0.036, 6, 0.045), RUST_DARK); k.add(rod([0, 1.42, 0.37], [0, 1.04 + up, 0.58], 0.006, 3), IRON); k.add(rod([0.05, 0, 0], [0.02, 0.95, 0], 0.05, 6), RUST);
};

/* ------------------------------------------------------------------ the salt works */
const saltPump: Grow = (k, v) => {
  const hub: V3 = [0, 1.26, 0.13], legs: V3[] = [[-0.27, 0, -0.27], [0.27, 0, -0.27], [0.27, 0, 0.27], [-0.27, 0, 0.27]], top = (p: V3): V3 => [p[0] * 0.2, 1.2, p[2] * 0.2], on = (p: V3, t: number): V3 => { const q = top(p); return [p[0] + (q[0] - p[0]) * t, 1.2 * t, p[2] + (q[2] - p[2]) * t]; };
  many(k, legs.map(p => rod(p, top(p), 0.028, 4, 0.02)), SILVER);
  many(k, legs.flatMap((p, i) => { const q = legs[(i + 1) % 4]; return [rod(on(p, 0.32), on(q, 0.32), 0.014, 3), rod(on(p, 0.64), on(q, 0.64), 0.012, 3), rod(on(p, 0.02), on(q, 0.31), 0.01, 3), rod(on(q, 0.33), on(p, 0.63), 0.009, 3)]; }), SILVER_DARK);
  // Eight iron vanes, and not all of them left.
  const vanes: V3[][] = [], lost = [3, 6, 1][v];
  for (let i = 0; i < 8; i++) { if (i === lost) continue; const a = (i / 8) * TAU + 0.2, c = Math.cos(a), q = Math.sin(a), p = (R: number, w: number, z: number): V3 => [hub[0] + c * R - q * w, hub[1] + q * R + c * w, hub[2] + z]; vanes.push([p(0.12, -0.03, 0.02), p(0.43, -0.075, 0.035), p(0.43, 0.075, -0.02), p(0.12, 0.03, 0)]); }
  k.sheet(vanes.filter((_, i) => i % 2 === 0), '#C98A5E'); k.sheet(vanes.filter((_, i) => i % 2 === 1), RUST);
  k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 7).rotateX(Math.PI / 2), RUST_DARK, { p: [hub[0], hub[1], hub[2] - 0.02] }); k.add(rod([0, 1.26, 0.1], [0, 1.28, -0.34], 0.014, 4), IRON); k.sheet([[[0, 1.2, -0.3], [0, 1.42, -0.52], [0, 1.16, -0.52]]], '#D9C9A8');
  k.add(rod([0, 0.1, 0], [0, 1.24, 0.06], 0.012, 4), IRON);
  // The pump box and its pipe, crusted white where the brine ran.
  k.box(0.26, 0.22, 0.24, RUST, { p: [0, 0.11, 0], top: '#C98A5E' }); k.box(0.3, 0.05, 0.28, '#F3EDE2', { p: [0, 0.02, 0] }); k.add(rod([0.1, 0.13, 0.02], [0.56, 0.06, 0.02], 0.05, 6), RUST_DARK); k.add(lathe([[0.13, 0], [0.06, 0.035], [0, 0.04]], 7, { wob: 0.15, seed: v + 2 }), '#FBF7EE', { p: [0.46, 0, 0.03] });
};
const saltHeap: Grow = (k, v) => {
  const white: Tones = ['#FFFFFF', '#F2EFEA', '#CFCBD0'], heap = (x: number, z: number, R: number, h: number, seed: number) => facet(k, lathe([[1, 0], [0.8, 0.2], [0.42, 0.66], [0.1, 0.96], [0, 1]], 9, { wob: 0.07, seed }), white, { p: [x, 0, z], s: [R, h, R] }, 0.12, 0.6, -0.2);
  k.add(lathe([[0.56, 0], [0.5, 0.015], [0, 0.02]], 11, { wob: 0.1, seed: v + 1, flat: true }), '#EDE6DA'); heap(v === 1 ? -0.12 : 0, 0, 0.42, 0.62, v + 3); if (v) heap(0.28, v === 1 ? 0.08 : 0.2, 0.24, 0.32, v + 9);
  // Whoever was shoveling put it down for lunch.
  if (v !== 1) { k.add(rod([0.3, 0.1, 0.16], [0.4, 0.5, 0.26], 0.012, 4), SILVER_DARK); k.sheet([[[0.25, 0.12, 0.1], [0.34, 0.12, 0.2], [0.27, 0, 0.21], [0.2, 0, 0.13]]], RUST_DARK); }
};
const dikePost: Grow = (k, v) => {
  const pile = (x: number, z: number, h: number, r: number, lean = 0) => { k.add(lathe([[r, 0], [r * 0.95, h], [0, h + 0.01]], 6), '#8B7A6B', { p: [x, 0, z], r: [0, x * 9, lean], top: '#C5B6A2' }); k.add(lathe([[r * 1.08, 0], [r * 1.04, 0.09], [r * 0.9, 0.1]], 6), '#F1EADD', { p: [x, 0, z], r: [0, x * 9, lean] }); };
  if (v === 0) { pile(-0.09, -0.04, 0.42, 0.06, 0.06); pile(0.07, -0.05, 0.5, 0.065, -0.05); pile(0, 0.09, 0.36, 0.06); k.add(ring(0.17, 0.15, 0.03, 8), '#C9A877', { p: [0, 0.27, 0] }); k.add(ring(0.165, 0.145, 0.03, 8), '#B08F62', { p: [0, 0.305, 0] }); }
  else if (v === 1) { // a gull has the best view on the coast
    pile(0, 0, 0.34, 0.07); facet(k, lathe([[0, -0.13], [0.6, -0.08], [1, 0.02], [0.7, 0.1], [0, 0.15]], 7), ['#FFFFFF', '#F4F1EC', '#C9C4C2'], { p: [0, 0.405, 0], r: [0, 0, -1.35], s: [0.05, 0.8, 0.045] }, 0.05); k.add(orb(0.032, 6, 3), '#FFFFFF', { p: [0.1, 0.435, 0] }); k.add(rod([0.125, 0.465, 0], [0.18, 0.455, 0], 0.011, 3, 0.002), '#E7A83A');
    k.sheet([[[0.03, 0.445, 0.047], [-0.16, 0.41, 0.02], [-0.03, 0.4, 0.052]], [[0.03, 0.445, -0.047], [-0.16, 0.41, -0.02], [-0.03, 0.4, -0.052]]], '#8E98A0'); k.add(rod([0.01, 0.34, 0.012], [0.01, 0.38, 0.012], 0.006, 3), '#E7A83A');
  } else { pile(-0.2, 0, 0.5, 0.055); pile(0.2, 0, 0.44, 0.055, -0.06); k.box(0.5, 0.07, 0.03, SILVER, { p: [0, 0.3, 0.06], r: [0, 0, -0.05] }); k.box(0.48, 0.07, 0.03, SILVER_DARK, { p: [0, 0.17, 0.06] }); }
};

/* ------------------------------------------------------------------ the estate */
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

export const RELICS = { hay_bale: hayBale, field_gate: fieldGate, orchard_tree: orchardTree, fallen_wall: fallenWall, dead_snag: deadSnag, rail_track: railTrack, boxcar, water_tank: waterTank, salt_pump: saltPump, salt_heap: saltHeap, dike_post: dikePost, garden_wall: gardenWall, brick_gatepost: brickGatepost, street_tree: streetTree, tar_seep: tarSeep, dig_scaffold: digScaffold, survey_stake: surveyStake, hoodoo } satisfies Record<string, Grow>;
