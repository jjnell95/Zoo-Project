// The two signs that carry the player's own words, and the trophies. The boards are here, the lettering is laid over them by view-signs.ts.
import { Kit } from './kit.ts';
import type { Metal } from '../content/awards.ts';
import { circle, decal, lathe, pipe, rect, rod, type V2, type V3 } from './models-util.ts';
import { type Build, C, SHINGLE, bunting, bush, egg, flag, gable, log, paste, FOLIAGE } from './models-parts.ts';

/** Where the lettering goes, on both sides of the board: width and height of the field, the middle of it, and how far it stands out. In the proportions the letters are drawn in, 2 to 1 and 4 to 1. */
export const LETTERING = { exhibit_sign: { w: 1.08, h: 0.54, y: 0.62, z: 0.0275 }, welcome_arch: { w: 1.56, h: 0.39, y: 1.6, z: 0.0535 }, award_trophy: { w: 0.66, h: 0.33, y: 0.255, z: 0.298 } } as const;
export const PLAQUE = '#FFF4D6', FRAME = '#9A6A3C', ENAMEL = '#2F7F4A', RIM = '#F0B93A', INK = '#164937';

/** The same flat shapes on the front and on the back, `z` off the middle of the board. */
function mark(b: Kit, z: number, draw: (k: Kit) => void): void { for (const turn of [0, Math.PI]) { const k = new Kit(); draw(k); paste(b, k, { p: [0, 0, turn ? -z : z], r: [0, turn, 0] }); } }
/** A plaque between two posts under a little roof, the kind that stands at the fence of every exhibit. */
const exhibitSign: Build = ({ b }) => {
  for (const x of [-0.51, 0.51]) { log(b, [x, 0, 0], [x, 0.98, 0], 0.032, C.logDark, 8); b.add(lathe([[0.062, 0], [0.05, 0.05], [0, 0.055]], 8), C.stone, { p: [x, 0, 0] }); }
  b.box(1.15, 0.61, 0.03, FRAME, { p: [0, 0.62, 0], top: '#B98A54' }); b.box(1.085, 0.545, 0.046, PLAQUE, { p: [0, 0.62, 0] });
  // Something like a picture and two words, for the catalog and for far away. Close up the real lettering lies over it.
  mark(b, 0.0245, k => { decal(k, circle(0.17, -0.33, 0.62, 16), INK); decal(k, circle(0.15, -0.33, 0.62, 16), '#A9CC72', { p: [0, 0, 0.0008] }); for (const [w, y] of [[0.52, 0.7], [0.38, 0.55]]) decal(k, rect(w, 0.08, 0.17, y), INK); });
  gable(b, { w: 1.3, d: 0.26, y: 0.955, h: 0.11, tones: SHINGLE.green, courses: 2, size: 0.115, board: FRAME, fill: null });
};
/** Two garlanded posts and a board as wide as a bus between them. */
const welcomeArch: Build = ({ b }) => {
  const X = 0.51, W = 0.815, y0 = 1.375, y1 = 1.8, N = 18;
  for (const s of [-1, 1]) {
    b.add(lathe([[0.13, 0], [0.13, 0.1], [0.105, 0.14], [0.105, 0.2], [0, 0.205]], 12), C.stone, { p: [s * X, 0, 0], top: C.stoneLight });
    b.add(rod([s * X, 0.15, 0], [s * X, 2.24, 0], 0.05, 10, 0.036), C.logLight);
    for (const y of [0.32, 1.2]) b.add(lathe([[0.056, -0.022], [0.064, 0], [0.056, 0.022]], 10), RIM, { p: [s * X, y, 0] });
    egg(b, [s * X, 2.27, 0], 0.05, RIM, [0, 0, 0], 10, 6);
    // A spiral of leaves up each post.
    const vine: V3[] = Array.from({ length: 15 }, (_, i) => { const a = i * 0.9 + s, r = 0.062; return [s * X + Math.cos(a) * r, 0.2 + i * 0.066, Math.sin(a) * r]; });
    b.add(pipe(vine, vine.map(() => 0.012), 4), C.greenDark);
    for (let i = 1; i < 14; i++) { const [x, y, z] = vine[i]; egg(b, [x + (x - s * X) * 0.35, y, z * 1.35], [0.04, 0.026, 0.04], i % 2 ? C.green : '#5FA63F', [0, i, 0], 6, 3); if (i % 3 === 0) egg(b, [x + (x - s * X) * 0.7, y + 0.026, z * 1.7], 0.022, i % 2 ? C.white : C.yellow, [0, 0, 0], 6, 4); }
    flag(b, s * X, 2.2, 0, 0.32, 0.19, [ENAMEL, RIM], s > 0 ? 0 : Math.PI, true);
    bush(b, s * (X + 0.04), 0, -0.1, 0.075, FOLIAGE, s + 4);
  }
  // The board: straight below, a wide curve above, enamel inside a gilt rim.
  const outline = (e: number): V2[] => [[-W - e, y0 - e], [W + e, y0 - e], ...Array.from({ length: N + 1 }, (_, i): V2 => { const t = i / N, x = W - 2 * W * t; return [x * (1 + e / W), y1 + e + 0.13 * Math.sin(Math.PI * t) ** 1.2]; })];
  b.slab(outline(0.04), 0.07, RIM); b.slab(outline(0), 0.1, ENAMEL);
  mark(b, 0.051, k => { for (const [w, h, x, y] of [[0.36, 0.05, 0, 1.73], [0.4, 0.14, -0.43, 1.55], [0.26, 0.14, -0.06, 1.55], [0.44, 0.14, 0.33, 1.55]]) decal(k, rect(w, h, x, y), C.cream); });
  bunting(b, [-X + 0.05, 1.32, 0], [X - 0.05, 1.32, 0], 7, [ENAMEL, RIM], 0.06, 0.1);
};
/** Bright, plain and shaded, for each metal a trophy is cast in. */
const CAST: Record<Metal, readonly [string, string, string]> = { gold: ['#FFD75E', '#EDB02B', '#B97C14'], silver: ['#EEF3F6', '#C3CED6', '#8B99A4'], bronze: ['#DDA06A', '#B8733B', '#7E4A22'] };
const star = (r: number): V2[] => Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
/** A two-handled cup on a stone block, with room for a name on the front and on the back. */
const trophy: Build = ({ b, metal = 'bronze' }) => {
  const [light, plain, dark] = CAST[metal];
  b.box(0.92, 0.06, 0.72, C.slabDark, { p: [0, 0.03, 0], top: C.slab }); b.box(0.78, 0.39, 0.56, C.stoneLight, { p: [0, 0.255, 0] }); b.box(0.86, 0.05, 0.64, C.slab, { p: [0, 0.475, 0], top: '#EFE9DC' });
  b.box(0.7, 0.37, 0.576, dark, { p: [0, 0.255, 0] }); b.box(0.665, 0.335, 0.586, PLAQUE, { p: [0, 0.255, 0] });
  mark(b, 0.2945, k => { for (const [w, y] of [[0.46, 0.3], [0.28, 0.2]]) decal(k, rect(w, 0.045, 0, y), INK); });
  b.add(lathe([[0.19, 0.5], [0.19, 0.55], [0.165, 0.57], [0, 0.57]], 24), C.logDark);
  b.add(lathe([[0.135, 0.57], [0.13, 0.595], [0.06, 0.625], [0.034, 0.67], [0.05, 0.695], [0.034, 0.72], [0.045, 0.745]], 20), dark);
  b.add(lathe([[0.045, 0.745], [0.13, 0.78], [0.19, 0.86], [0.215, 0.97], [0.225, 1.12]], 28), plain);
  b.add(lathe([[0.225, 1.12], [0.247, 1.13], [0.25, 1.155], [0.232, 1.165], [0.2, 1.14]], 28), light); b.add(lathe([[0.2, 1.14], [0.18, 0.98], [0, 0.93]], 24), dark);
  b.add(lathe([[0.217, 0.985], [0.226, 0.995], [0.22, 1.01]], 28), light);
  for (const s of [-1, 1]) b.add(pipe([[s * 0.215, 1.1, 0], [s * 0.3, 1.13, 0], [s * 0.36, 1.07, 0], [s * 0.34, 0.96, 0], [s * 0.25, 0.88, 0], [s * 0.185, 0.86, 0]], [0.018, 0.02, 0.021, 0.02, 0.018, 0.016], 8), light);
  mark(b, 0.182, k => k.slab(star(0.075), 0.07, light, { p: [0, 0.93, 0] }));
  // A laurel twig round either side of the foot.
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = s * (0.5 + i * 0.46); egg(b, [Math.sin(a) * 0.225, 0.515 + i * 0.004, Math.cos(a) * 0.225], [0.022, 0.014, 0.046], i % 2 ? '#5FA63F' : C.green, [0, a + s * 1.2, 0], 6, 4); }
  egg(b, [0, 1.2, 0], 0.04, light, [0, 0, 0], 10, 6); b.add(lathe([[0.2, 1.14], [0.16, 1.165], [0.03, 1.185], [0, 1.185]], 24), plain);
};
export const SIGNS = { award_trophy: trophy, exhibit_sign: exhibitSign, welcome_arch: welcomeArch } satisfies Record<string, Build>;
