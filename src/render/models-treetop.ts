// Posts for the animals of the treetops: a peeled log with a small deck and a straw hat, and a tower with room for a family.
// The deck, the place where the ropes are tied and the skin that is climbed lie where core/treetops.ts says they do.
import type * as THREE from 'three';
import { Kit } from './kit.ts';
import { bow, circle, decal, hoop, lathe, many, orb, pipe, rod, TAU, type V3 } from './models-util.ts';
import { type Build, C, LOGS, PLANK, log, roof } from './models-parts.ts';
import { DROP, POSTS, TIE, TREE_DECK } from '../core/treetops.ts';

const HEMP = '#C9A96A', HEMP_D = '#A98A50', DECK = TIE - DROP, LEAF = ['#5FA63F', '#8CC653', '#3E7F33'];
const on = (r: number, a: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
/** Rope wound round a post. */
const wound = (k: Kit, r: number, y: number, turns: number, color = HEMP) => { for (let i = 0; i < turns; i++) k.add(hoop(r, r, 0.014, 12, 4), i % 3 === 2 ? HEMP_D : color, { p: [0, y + i * 0.024, 0], r: [Math.PI / 2 + 0.05, 0, 0] }); };
/** A round deck of boards with a dark gap between them, its corners sawn off. */
function boards(k: Kit, rim: number, n: number, y: number, turn = 0) {
  const w = (rim * 2) / n;
  for (let i = 0; i < n; i++) { const x = -rim + (i + 0.5) * w, half = Math.sqrt(Math.max(0.02, rim * rim - (Math.abs(x) - w * 0.3) ** 2)); k.box(half * 2, 0.034, w - 0.008, PLANK[(i * 2 + 1) % 3], { p: [Math.sin(turn) * x, y - 0.017, Math.cos(turn) * x], r: [0, turn, 0] }); }
  for (const s of [-1, 1]) { const x = s * rim * 0.5, half = Math.sqrt(rim * rim - x * x) * 0.94, c = Math.cos(turn), q = Math.sin(turn); log(k, [x * c - half * q, y - 0.062, -x * q - half * c], [x * c + half * q, y - 0.062, -x * q + half * c], 0.028, C.logDark, 6); }
}
/** One broad leaf, folded along its rib. */
function leaf(k: Kit, root: V3, tip: V3, wide: number, color: string) {
  const dx = tip[0] - root[0], dz = tip[2] - root[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * wide / 2, nz = dx / l * wide / 2, m: V3 = [root[0] + dx * 0.45, root[1] + (tip[1] - root[1]) * 0.3 + wide * 0.18, root[2] + dz * 0.45], side = (s: number): V3 => [m[0] + nx * s, m[1] - wide * 0.22, m[2] + nz * s];
  k.sheet([[root, side(1), tip, m], [root, m, tip, side(-1)]], color);
}
/** A handful of fresh branches, tied on with their leaves hanging. */
function browse(k: Kit, x: number, y: number, z: number, a0: number, n: number, long: number) {
  for (let i = 0; i < n; i++) { const a = a0 + (i / (n - 1) - 0.5) * 1.9, tip: V3 = [x + Math.cos(a) * long * (0.7 + 0.3 * (i % 2)), y - long * (0.55 + 0.25 * ((i * 7) % 3)), z + Math.sin(a) * long * (0.7 + 0.3 * (i % 2))]; leaf(k, [x, y, z], tip, long * 0.42, LEAF[i % 3]); }
}

/** A rope with knots in it that hangs from a bracket at the edge of a deck. `foot` is where it ends. */
function line(k: Kit, a: number, out: number, top: number, foot = 0.02) {
  k.add(pipe([on(out - 0.1, a, top - 0.03), on(out, a, top - 0.022), on(out, a, top - 0.06), on(out + 0.004, a, (top + foot) / 2), on(out, a, foot)], [0.013, 0.013, 0.0145, 0.0145, 0.0145], 5), HEMP);
  for (let y = top - 0.2; y > foot + 0.05; y -= 0.19) k.add(orb(0.026, 6, 4), HEMP_D, { p: on(out, a, y - 0.026), s: [1, 0.85, 1] });
  k.add(orb(0.034, 7, 4), HEMP, { p: on(out, a, foot - 0.005), s: [1, 1.2, 1] });
}
const climbingPole: Build = ({ b }) => {
  const { rim } = POSTS.climbing_pole!, r = 0.062;
  b.add(pipe([[0, 0, 0], [0.012, 0.35, 0.008], [-0.008, 0.8, -0.006], [0.006, 1.3, 0.004], [0, 1.92, 0]], [0.098, 0.074, 0.068, r, 0.052], 9, 0.04), LOGS[1]);
  // Stones round the foot, trodden into the ground.
  many(b, Array.from({ length: 6 }, (_, i) => { const a = i * TAU / 6 + 0.3, g = orb(0.055 + 0.016 * (i % 3), 7, 4); g.scale(1, 0.62, 1); g.translate(Math.cos(a) * 0.125, -0.012, Math.sin(a) * 0.125); return g; }), C.stone);
  // A knotted rope to climb on each side, clear of the deck.
  for (let i = 0; i < 4; i++) line(b, i * TAU / 4, POSTS.climbing_pole!.skin, DECK);
  wound(b, 0.079, 0.86, 4); wound(b, 0.071, TIE - 0.05, 5);
  boards(b, rim, 5, DECK, 0.5);
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.5; b.add(rod(on(0.05, a, DECK - 0.3), on(rim * 0.8, a, DECK - 0.05), 0.021, 6), LOGS[2]); }
  browse(b, 0.045, DECK - 0.2, 0.02, 0.4, 5, 0.2);      // below the boards, out of the face of whoever sits on them
  roof(b, { w: 0.5, d: 0.5, y: 1.82, h: 0.23, round: 20, n: 20, courses: 3, jag: 0.02, lip: 0.022 });
};

/** A net of knotted rope from the edge of the deck down to the ground, on the side that `turn` faces. */
function net(k: Kit, half: number, out: number, top: number, turn: number) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (u: number, y: number, d = 0): V3 => { const z = out + d + (1 - y / top) * 0.05; return [u * c + z * s, y, -u * s + z * c]; };
  const cols = 5, rows = 6;
  for (let i = 0; i < cols; i++) { const u = -half + (i / (cols - 1)) * half * 2; k.add(bow(at(u, top), at(u * 1.12, 0.01), 0.0125, 0.0125, [0, 0, 0], 4), HEMP); }
  for (let j = 1; j <= rows; j++) { const y = top * j / (rows + 0.6); k.add(pipe(Array.from({ length: 5 }, (_, i) => at(-half * 1.08 + (i / 4) * half * 2.16, y - 0.012 * (i % 2))), [0.0115, 0.0115, 0.0115, 0.0115, 0.0115], 4), j % 2 ? HEMP : HEMP_D); }
}
const FRUIT = ['#F2A81D', '#E0482F', '#F6CF3B', '#94CB4B', '#F2822B'];
const treetopTower: Build = ({ b }) => {
  const { rim } = POSTS.treetop_tower!, H = 2.28;
  // Four legs that lean in, a mast up the middle, and braces between.
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + TAU / 8, foot = on(1.05, a, 0), head = on(0.6, a, H); log(b, foot, head, 0.056, LOGS[i % 3], 9);
    b.add(orb(0.125, 8, 4), C.stone, { p: [foot[0], -0.05, foot[2]], s: [1, 0.7, 1] });
    const next = i * TAU / 4 + TAU / 8 + TAU / 4, lo = on(0.959, a, 0.46), hi = on(0.959, next, 0.46); log(b, lo, hi, 0.026, LOGS[2], 6);
    log(b, on(0.612, a, H - 0.07), on(0.612, next, H - 0.07), 0.036, LOGS[1], 7);
    b.add(hoop(0.066, 0.066, 0.014, 10, 4), HEMP, { p: on(0.849, a, DECK - 0.02), r: [Math.PI / 2, 0, 0] });
  }
  b.add(pipe([[0, 0, 0], [0.01, 0.6, 0], [0, 1.3, 0], [0, 2.3, 0]], [0.105, 0.085, 0.075, 0.06], 9, 0.04), LOGS[0]); wound(b, 0.082, TIE - 0.06, 6);
  boards(b, rim, 11, DECK, 0);
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2; b.add(rod(on(0.06, a, DECK - 0.36), on(rim * 0.78, a, DECK - 0.05), 0.022, 6), LOGS[2]); }
  for (let i = 0; i < 4; i++) net(b, 0.25, 0.75, DECK - 0.01, i * TAU / 4);
  // Dinner in a basket, on the line it came up by.
  { const a = 0.76, p = on(0.31, a, DECK); b.add(lathe([[0.085, 0], [0.118, 0.045], [0.13, 0.1], [0.137, 0.108], [0.124, 0.1], [0.1, 0.07], [0, 0.066]], 14), '#A9783F', { p }); b.add(hoop(0.133, 0.133, 0.012, 14, 4), '#C89A58', { p: [p[0], p[1] + 0.105, p[2]], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 9; i++) { const t = i * 2.4, q = Math.sqrt((i + 0.5) / 9) * 0.088; b.add(orb(0.034, 7, 5), FRUIT[i % 5], { p: [p[0] + Math.cos(t) * q, p[1] + 0.078 + 0.022 * (i % 2), p[2] + Math.sin(t) * q] }); }
    b.add(bow([p[0] - 0.12, p[1] + 0.1, p[2]], [p[0], p[1] + 0.34, p[2]], 0.008, 0.008, [-0.02, 0.03, 0], 4), HEMP_D); b.add(bow([p[0] + 0.12, p[1] + 0.1, p[2]], [p[0], p[1] + 0.34, p[2]], 0.008, 0.008, [0.02, 0.03, 0], 4), HEMP_D); b.add(rod([p[0], p[1] + 0.33, p[2]], [p[0], H, p[2]], 0.009, 4), HEMP_D); }
  // A box to sleep in, stuffed with straw.
  { const a = 0.76 + Math.PI, p = on(0.32, a, DECK), t = -a + Math.PI / 2; b.box(0.26, 0.2, 0.2, LOGS[2], { p: [p[0], p[1] + 0.1, p[2]], r: [0, t, 0] }); b.box(0.3, 0.024, 0.25, PLANK[2], { p: [p[0], p[1] + 0.212, p[2]], r: [0.09, t, 0] });
    decal(b, circle(0.062, 0, 0, 16), C.dark, { p: [p[0] + Math.cos(a) * 0.1035, p[1] + 0.1, p[2] + Math.sin(a) * 0.1035], r: [0, t, 0] }); }
  browse(b, 0.06, TIE - 0.12, -0.04, -0.7, 7, 0.27); browse(b, -0.05, TIE - 0.14, 0.05, 2.4, 6, 0.25);
  roof(b, { w: 1.2, d: 1.2, y: H - 0.04, h: 0.51, round: 6, n: 40, courses: 5, jag: 0.032, lip: 0.035 });
};
export const TREETOPS = { climbing_pole: climbingPole, treetop_tower: treetopTower };

/** What the zookeepers fix to a tree to hold a rope: a little deck, and rope round the trunk above it. Drawn from the height of the rope down. */
let deck: THREE.BufferGeometry | null = null;
export function treeDeck(): THREE.BufferGeometry {
  if (deck) return deck;
  const k = new Kit(), { rim, mast } = TREE_DECK; boards(k, rim, 5, -DROP, 0.3); wound(k, mast + 0.016, -0.06, 5); wound(k, mast + 0.02, -DROP - 0.1, 3);
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.3; k.add(rod(on(mast * 0.8, a, -DROP - 0.24), on(rim * 0.8, a, -DROP - 0.05), 0.02, 6), LOGS[2]); }
  for (let i = 0; i < 4; i++) line(k, i * TAU / 4, TREE_DECK.skin, -DROP, -DROP - 0.62);
  return deck = k.build();
}
