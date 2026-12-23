// The front gate, and everything a guest buys from, rides on or sits down in for a moment.
import { Kit } from './kit.ts';
import { lathe, orb, pipe, rod, disc, many, upper, decal, circle, rect, TAU, type V2, type V3 } from './models-util.ts';
import { type Build, C, PLANK, WALNUT, SHINGLE, FOLIAGE, CROSS, FIGURE, awning, canopy, wedges, paste, post, log, corners, planks, cabin, fieldstone, plinth, roof, gable, pane, door, board, flagpole, flag, bunting, egg, bush, planter, letter, wheel, table, whole } from './models-parts.ts';
import { hotDog, sodaCup, iceCream, burger, popcorn, corn, present } from './models-food.ts';
import { putBeast } from './models-beasts.ts';
import { stadium, theater, viewingHut, platform } from './models-shows.ts';
export { DECK_Y } from './models-shows.ts';

const CREAM = ['#FCEBC6', '#F5E0B4', '#FFF3D6'], RED = ['#D9402F', '#CB3627', '#E44E3C'], PASTEL = ['#FFD3E1', '#FFFFFF'];
/* ------------------------------------------------------------------ the front gate */
/** A lion's face, flat behind, for the towers. */
const lionMask = (k: Kit, o: { p: V3; r: V3 }) => { const m = new Kit(); m.add(lathe([[0.17, 0], [0.155, 0.035], [0.1, 0.05]], 14, { rib: 0.16 }), '#C9782B', { r: [Math.PI / 2, 0, 0] }); egg(m, [0, 0, 0.035], [0.105, 0.115, 0.05], '#F0B84C', [0, 0, 0], 9, 5); egg(m, [0, -0.045, 0.075], [0.05, 0.038, 0.03], '#FBE3B0', [0, 0, 0], 7, 4); egg(m, [0, -0.02, 0.1], [0.02, 0.014, 0.012], C.ink, [0, 0, 0], 5, 3); for (const e of [-1, 1]) { egg(m, [e * 0.042, 0.03, 0.078], 0.014, C.ink, [0, 0, 0], 5, 3); egg(m, [e * 0.085, 0.095, 0.03], [0.035, 0.035, 0.02], '#E0A23C', [0, 0, 0], 6, 4); } paste(k, m, o); };
const entrance: Build = (q) => {
  const { b } = q;
  // Two towers of fieldstone, one each side of the path, with a lion on every face you walk toward.
  for (const s of [-1, 1]) { const x = s * 0.76; fieldstone(b, 0.48, 0.22, 0.6, [x, 0, 0], { size: 0.14, cap: 0.05 }); fieldstone(b, 0.38, 1.24, 0.48, [x, 0.18, 0], { size: 0.13, cap: 0.055 }); for (const f of [1, -1]) lionMask(b, { p: [x, 1.0, f * 0.25], r: [0, f > 0 ? 0 : Math.PI, 0] }); }
  // Heavy logs across the top, and on them the sign everybody came for.
  for (const z of [-0.15, 0.15]) log(b, [-1.14, 1.47, z], [1.14, 1.47, z], 0.07, C.log, 9); for (const s of [-1, 1]) log(b, [s * 0.76, 1.58, -0.36], [s * 0.76, 1.58, 0.36], 0.06, C.logLight, 9);
  const N = 20, W = 0.98, base = 1.62, arc = (q: number): V2[] => Array.from({ length: N + 1 }, (_, i): V2 => { const a = Math.PI * (1 - i / N); return [Math.cos(a) * W * q, base + 0.05 + Math.sin(a) ** 0.8 * 0.76 * q]; }), rimOf = arc(1);
  b.slab([[-W, base - 0.06], ...rimOf, [W, base - 0.06]], 0.13, C.green); for (const f of [1, -1]) decal(b, [[-W * 0.94, base - 0.02], ...arc(0.94), [W * 0.94, base - 0.02]], '#57B34E', { p: [0, 0, f * 0.067], r: [0, f > 0 ? 0 : Math.PI, 0] });
  // The rim is bundled straw, bound with rope.
  b.add(pipe(rimOf.map(([x, y]): V3 => [x, y, 0]), rimOf.map((_, i) => 0.085 + (i % 2) * 0.012), 9), '#DDB95F'); for (let i = 1; i < N; i += 2) { const [x, y] = rimOf[i], [u, v] = rimOf[i + 1]; b.add(pipe([[x, y, 0], [x + (u - x) * 0.22, y + (v - y) * 0.22, 0]], [0.104, 0.104], 9), '#8F6B2C'); } for (const s of [-1, 1]) egg(b, [s * W, base + 0.03, 0], [0.12, 0.12, 0.12], '#C39A45', [0, 0, 0], 9, 6);
  for (const f of [1, -1]) { const w = new Kit(); ([['Z', -0.54, 1.87, 0.46, 0.16], ['O', 0, 1.97, 0.62, 0], ['O', 0.54, 1.87, 0.46, -0.16]] as const).forEach(([c, x, y, h, r]) => { letter(w, c, h, 0.06, '#7A2A16', { p: [x + 0.014, y - 0.016, 0], r: [0, 0, r] }, 0.055); letter(w, c, h, 0.08, C.yellow, { p: [x, y, 0.045], r: [0, 0, r] }); }); whole(q, () => paste(b, w, { p: [0, 0, f * 0.09], r: [0, f > 0 ? 0 : Math.PI, 0] })); }
  bunting(b, [-0.55, 1.36, 0.2], [0.55, 1.36, 0.2], 8, [C.red, C.yellow, C.blue, C.white], 0.08, 0.12); for (const s of [-1, 1]) flagpole(b, s * 1.06, 0, 1.5, 2.55, s < 0 ? [C.red, C.yellow] : [C.blue, C.yellow], 0.42, s > 0 ? 0 : 0);
  // Ticket booths with striped awnings, outside the towers.
  for (const s of [-1, 1]) {
    const x = s * 1.36, stripe = s < 0 ? [C.red, C.white] : [C.blue, C.white]; planks(b, 0.52, 0.36, 0.56, [x, 0.02, 0], s < 0 ? RED : ['#2F86CC', '#2878BB', '#3B94DA']); b.box(0.6, 0.03, 0.66, C.cream, { p: [x, 0.395, 0] }); corners(b, 0.46, 0.5, 0.4, 0.86, 0.024, C.log, x, 0); b.box(0.36, 0.44, 0.4, '#5A3D26', { p: [x, 0.62, 0] }); for (const f of [0, 1, 2, 3]) decal(b, rect(0.28, 0.32), '#FFE9B0', { p: [x + (f % 2 ? (f === 1 ? 0.183 : -0.183) : 0), 0.62, f % 2 ? 0 : f ? -0.203 : 0.203], r: [0, f * Math.PI / 2, 0] });
    awning(b, 0.76, 0.84, 0.8, 0.98, 0.17, 6, 6, stripe, { x }); b.box(0.44, 0.03, 0.52, C.cream, { p: [x, 0.98, 0] });
    // A ticket as big as a door.
    const t = new Kit(); t.box(0.46, 0.22, 0.03, C.yellow, {}); for (const f of [1, -1]) { for (const e of [-1, 1]) decal(t, circle(0.04, 0, 0, 10), stripe[0], { p: [e * 0.23, 0, f * 0.0165], r: [0, f > 0 ? 0 : Math.PI, 0] }); decal(t, rect(0.008, 0.18), stripe[0], { p: [0.12, 0, f * 0.0165], r: [0, f > 0 ? 0 : Math.PI, 0] }); const star: V2[] = Array.from({ length: 10 }, (_, i): V2 => { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.032 : 0.075; return [Math.cos(a) * r, Math.sin(a) * r]; }); decal(t, star, stripe[0], { p: [-0.04, 0, f * 0.0165], r: [0, f > 0 ? 0 : Math.PI, 0] }); } paste(b, t, { p: [x, 1.13, 0], r: [0, -Math.PI / 4, 0.12] });
  }
  for (const s of [-1, 1]) { for (const z of [-0.38, 0.38]) planter(b, s * 0.78, z, 0.44, 0.17, s * z > 0 ? [C.red, C.yellow, C.white] : [C.pink, C.white, C.purple], { stone: true, y: 0 }); bush(b, s * 1.05, 0, 0.36, 0.13, FOLIAGE, s + 3); bush(b, s * 1.06, 0, -0.36, 0.12, FOLIAGE, s + 5); }
};

/* ------------------------------------------------------------------ food and drink */
const hotDogStand: Build = (q) => {
  const { b } = q;
  plinth(b, 0.96, 0.96); planks(b, 0.72, 0.34, 0.6, [0, 0.03, -0.04], RED); b.box(0.84, 0.03, 0.74, C.cream, { p: [0, 0.385, -0.02] }); corners(b, 0.68, 0.56, 0.4, 0.92, 0.026, C.log, 0, -0.04);
  planks(b, 0.6, 0.46, 0.04, [0, 0.4, -0.3], CREAM); for (const x of [-0.16, 0.16]) b.box(0.24, 0.18, 0.01, C.red, { p: [x, 0.66, -0.326] }); decal(b, rect(0.5, 0.24), C.yellow, { p: [0, 0.63, -0.332], r: [0, Math.PI, 0] }); const small = new Kit(); hotDog(small); paste(b, small, { p: [0, 0.63, -0.335], r: [0, 0, 0.1], s: [0.36, 0.42, 0.12] });
  b.box(0.3, 0.07, 0.17, C.steel, { p: [-0.18, 0.435, 0.16], top: '#4A4643' }); for (let i = 0; i < 4; i++) b.add(rod([-0.3 + i * 0.08, 0.485, 0.1], [-0.3 + i * 0.08, 0.485, 0.22], 0.018, 6), '#C24030'); for (const [x, c] of [[0.08, C.red], [0.14, C.yellow]] as const) b.add(lathe([[0.024, 0], [0.024, 0.06], [0.008, 0.075], [0.004, 0.1]], 7), c, { p: [x, 0.4, 0.25] });
 
  awning(b, 1.02, 0.98, 0.84, 1.02, 0.21, 8, 8); b.box(0.62, 0.03, 0.58, C.cream, { p: [0, 1.02, 0] }); for (const x of [-0.2, 0.2]) b.add(rod([x, 1.02, 0], [x, 1.13, 0], 0.028, 6), C.log); const g = new Kit(); hotDog(g); whole(q, () => paste(b, g, { p: [0, 1.22, 0], r: [0.12, 0.35, 0.1], s: 0.95 }));
};
const drinkStand: Build = (q) => {
  const { b } = q;
  b.add(disc(0.48, 0.03, 24), C.slab, { top: '#E8E2D5' }); const c = new Kit(); wedges(c, lathe([[0.33, 0], [0.34, 0.33]], 24), 24, ['#3C97DB', '#F7FBFD']); paste(b, c, { p: [0, 0.03, 0] }); b.add(lathe([[0.34, 0], [0.415, 0.008], [0.415, 0.035], [0, 0.035]], 24), C.logLight, { p: [0, 0.36, 0] });
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.6; log(b, [Math.cos(a) * 0.32, 0.39, Math.sin(a) * 0.32], [Math.cos(a) * 0.32, 0.93, Math.sin(a) * 0.32], 0.026); }
  [[C.red, 1.1], [C.orange, 1.45], [C.green, 1.8]].forEach(([col, a]) => { const x = Math.cos(a as number) * 0.34, z = Math.sin(a as number) * 0.34; b.add(lathe([[0.03, 0], [0.042, 0.1], [0, 0.1]], 8), col as string, { p: [x, 0.395, z] }); b.add(rod([x, 0.48, z], [x + 0.02, 0.55, z], 0.006, 4), C.white); });
  for (const [x, z, col] of [[-0.12, -0.16, C.yellow], [0.05, -0.2, C.red]] as const) { b.add(lathe([[0.075, 0], [0.075, 0.2], [0.04, 0.24], [0, 0.245]], 12), col, { p: [x, 0.39, z] }); }
  roof(b, { w: 1.02, d: 1.02, y: 0.86, h: 0.36, round: 2, n: 34, courses: 3, jag: 0.03, lip: 0.04, top: 0.62 }); const g = new Kit(); sodaCup(g); whole(q, () => paste(b, g, { p: [0, 1.07, 0], r: [0.05, 0.5, 0.06], s: 0.6 }));
};
const iceCreamStand: Build = (q) => {
  const { b } = q;
  plinth(b, 0.96, 0.96); planks(b, 0.72, 0.34, 0.62, [0, 0.03, -0.03], PASTEL, { size: 0.09, back: '#F2A9C0' }); b.box(0.84, 0.03, 0.76, C.white, { p: [0, 0.385, -0.01] }); corners(b, 0.68, 0.58, 0.4, 0.92, 0.022, C.white, 0, -0.03);
  planks(b, 0.6, 0.46, 0.04, [0, 0.4, -0.31], ['#BFE8F5', '#D6F1FA', '#AFE0F0']); for (const [x, c, y] of [[-0.18, '#FF9CBC', 0.6], [0, '#FBEBC4', 0.66], [0.18, '#8A5736', 0.6]] as const) { decal(b, [[-0.05, 0], [0.05, 0], [0, -0.13]], '#DFA050', { p: [x, y, -0.332], r: [0, Math.PI, 0] }); decal(b, circle(0.062, 0, 0, 12), c, { p: [x, y + 0.035, -0.333], r: [0, Math.PI, 0] }); }
  b.box(0.42, 0.1, 0.18, C.white, { p: [-0.1, 0.45, 0.2] }); ['#FF9CBC', '#8A5736', '#FBEBC4', '#A5DEB2', '#FFD84F'].forEach((c, i) => b.add(orb(0.036, 8, 4), c, { p: [-0.26 + i * 0.08, 0.485, 0.2] }));
  awning(b, 1.02, 1, 0.84, 1.02, 0.21, 8, 8, ['#F77FAE', C.white]); b.box(0.62, 0.03, 0.6, C.white, { p: [0, 1.02, 0] }); b.add(lathe([[0.15, 0], [0.09, 0.05], [0.06, 0.05]], 14), C.sky, { p: [0, 1.03, 0] }); const g = new Kit(); iceCream(g); whole(q, () => paste(b, g, { p: [0, 1.03, 0], r: [0.05, 0.6, -0.07], s: 0.8 }));
};
const popcornCart: Build = ({ b, t }) => {
  b.box(0.62, 0.26, 0.4, C.red, { p: [0, 0.31, 0] }); b.box(0.66, 0.03, 0.44, C.yellow, { p: [0, 0.45, 0] }); b.box(0.64, 0.03, 0.42, C.yellow, { p: [0, 0.195, 0] }); for (const s of [1, -1]) { const f = new Kit(); decal(f, rect(0.44, 0.15), C.yellow, {}); decal(f, rect(0.4, 0.11), C.redDark, { p: [0, 0, 0.002] }); for (let i = 0; i < 3; i++) decal(f, circle(0.034, -0.11 + i * 0.11, 0, 7), '#FFF3C8', { p: [0, 0, 0.004] }); paste(b, f, { p: [0, 0.32, s * 0.203], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
  for (const z of [-0.225, 0.225]) { wheel(b, -0.17, 0.165, z, 0.165, C.yellow, C.red); wheel(b, 0.22, 0.1, z, 0.1, C.yellow, C.red, 10); } for (const z of [-0.13, 0.13]) b.add(pipe([[-0.3, 0.4, z], [-0.42, 0.46, z], [-0.46, 0.46, z]], [0.013, 0.013, 0.013], 5), C.logDark); b.add(rod([-0.46, 0.46, -0.15], [-0.46, 0.46, 0.15], 0.017, 6), C.log);
  corn(b, 0, 0.465, 0, 0.19, 0.2, 26); b.add(lathe([[0.05, 0], [0.065, 0.07], [0, 0.07]], 10), C.steel, { p: [0, 0.74, 0] }); t.box(0.54, 0.34, 0.34, '#E6F6FB', { p: [0, 0.635, 0] }); corners(b, 0.54, 0.34, 0.46, 0.82, 0.014, C.gold); awning(b, 0.86, 0.66, 0.76, 0.93, 0.18, 8, 6, [C.red, C.yellow]); b.box(0.52, 0.02, 0.32, C.yellow, { p: [0, 0.93, 0] });
  const g = new Kit(); popcorn(g); paste(b, g, { p: [0, 0.935, 0], s: 0.42, r: [0, 0.4, 0] });
};
const restaurant: Build = (q) => {
  const { b } = q;
  plinth(b, 2.98, 1.98); fieldstone(b, 2.66, 0.3, 1.1, [0, 0.03, -0.36], { size: 0.11, cap: 0.04 }); planks(b, 2.58, 0.66, 1.02, [0, 0.33, -0.36], CREAM); corners(b, 2.58, 1.02, 0.3, 1.02, 0.045, C.log, 0, -0.36);
  for (const x of [-0.98, -0.5]) pane(b, 0.36, 0.36, { p: [x, 0.66, 0.162] }, C.red, { box: C.yellow }); pane(b, 0.42, 0.36, { p: [0.98, 0.66, 0.162] }, C.red, { box: C.yellow }); for (const s of [-1, 1]) for (const z of [-0.6, -0.12]) pane(b, 0.3, 0.34, { p: [s * 1.302, 0.66, z], r: [0, s * Math.PI / 2, 0] }, C.red); for (const x of [-0.9, -0.3, 0.3]) pane(b, 0.36, 0.3, { p: [x, 0.7, -0.882], r: [0, Math.PI, 0] }, C.red); door(b, 0.3, 0.68, { p: [0.92, 0.03, -0.93], r: [0, Math.PI, 0] }, C.red);
  for (const x of [0.24, 0.52]) door(b, 0.27, 0.72, { p: [x, 0.03, 0.2] }, C.red, C.cream, { window: true }); canopy(b, 1.0, 0.42, 0.82, 1, 10, [C.red, C.white], { p: [0.38, 0, 0.16] }); for (const x of [-0.08, 0.84]) log(b, [x, 0.03, 0.55], [x, 0.84, 0.55], 0.024);
  roof(b, { w: 2.98, d: 1.46, y: 0.98, h: 0.52, z: -0.33, ridge: 1.5, round: 60, n: 60, courses: 5, tones: SHINGLE.red, edge: '#7D2A1E', jag: 0.008, lip: 0.028 }); log(b, [-0.8, 1.51, -0.33], [0.8, 1.51, -0.33], 0.035, C.cream, 7, C.white);
  for (const s of [-1, 1]) b.add(lathe([[0.07, 0], [0.05, 0.1], [0.05, 0.16]], 8), C.log, { p: [s * 0.2, 1.38, -0.33] }); const g = new Kit(); burger(g); whole(q, () => paste(b, g, { p: [0, 1.46, -0.33], r: [0.09, 0.3, 0.08], s: 0.95 }));
  b.box(0.2, 0.42, 0.2, C.stone, { p: [-1.05, 1.3, -0.56] }); b.box(0.25, 0.05, 0.25, C.stoneLight, { p: [-1.05, 1.52, -0.56] });
  for (const [x, c] of [[-1.05, C.red], [-0.32, C.gold], [1.08, C.green]] as const) table(b, x, 0.66, [c, C.white]); planter(b, -0.68, 0.24, 0.5, 0.12, [C.red, C.yellow, C.white]);
};
/** Stools of the restaurant, for the people who draw the diners: x of each table, and the ring they stand on. */
export const TABLES = { x: [-1.05, -0.32, 1.08], z: 0.66, r: 0.23, seat: 0.17 };
const picnicTable: Build = ({ b }) => {
  for (let i = 0; i < 4; i++) b.box(0.74, 0.022, 0.078, i % 2 ? PLANK[0] : PLANK[2], { p: [0, 0.31, -0.126 + i * 0.084] }); for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) b.box(0.74, 0.022, 0.066, i ? PLANK[0] : PLANK[2], { p: [0, 0.19, s * (0.262 + i * 0.07)] }); for (const x of [-0.27, 0.27]) b.add(rod([x, 0, s * 0.27], [x, 0.3, s * 0.1], 0.02, 5), WALNUT[1]); } for (const x of [-0.27, 0.27]) b.box(0.03, 0.03, 0.62, WALNUT[1], { p: [x, 0.165, 0] });
  b.add(rod([0, 0, 0], [0, 0.98, 0], 0.014, 6), C.cream); const g = new Kit(); wedges(g, lathe([[0.48, 0], [0.475, 0.016], [0.3, 0.13], [0, 0.23]], 24), 8, [C.red, C.yellow]); g.add(lathe([[0, -0.004], [0.47, 0]], 24), C.redDark); egg(g, [0, 0.24, 0], 0.026, C.white, [0, 0, 0], 7, 4); paste(b, g, { p: [0, 0.8, 0] });
  b.add(lathe([[0.07, 0], [0.08, 0.012], [0, 0.012]], 12), C.white, { p: [0.17, 0.322, 0.05] }); egg(b, [0.17, 0.345, 0.05], [0.045, 0.018, 0.03], '#E3A95C'); b.add(lathe([[0.02, 0], [0.027, 0.06], [0, 0.06]], 8), C.red, { p: [0.2, 0.322, -0.07] }); b.add(lathe([[0.02, 0], [0.027, 0.06], [0, 0.06]], 8), C.blue, { p: [-0.19, 0.322, 0.06] }); b.box(0.15, 0.09, 0.1, '#D9A55A', { p: [-0.18, 0.367, -0.06] }); b.box(0.155, 0.02, 0.105, C.red, { p: [-0.18, 0.42, -0.06] });
};

/* ------------------------------------------------------------------ comfort and shops */
const restroom: Build = ({ b }) => {
  plinth(b, 1.98, 0.98); fieldstone(b, 1.66, 0.26, 0.68, [0, 0.03, -0.1], { size: 0.1, cap: 0.035 }); planks(b, 1.6, 0.62, 0.62, [0, 0.28, -0.1], CREAM); corners(b, 1.6, 0.62, 0.26, 0.92, 0.04, C.log, 0, -0.1);
  gable(b, { w: 1.92, d: 1.0, y: 0.87, h: 0.4, z: -0.08, tones: SHINGLE.green, fill: CREAM, wall: 1.62 });
  for (const s of [-1, 1]) { const c = s < 0 ? C.blue : '#E0447E'; door(b, 0.32, 0.72, { p: [s * 0.52, 0.03, 0.245] }, c); board(b, 0.17, 0.26, C.white, FIGURE(s > 0, c), { p: [s * 0.52, 0.48, 0.272] }, 0.012); }
  pane(b, 0.24, 0.17, { p: [0, 0.68, 0.212] }, C.cream); b.add(lathe([[0.03, 0], [0.026, 0.2], [0.075, 0.27], [0.08, 0.3], [0.05, 0.29], [0, 0.285]], 10), C.white, { p: [0, 0.03, 0.33] }); for (const x of [-0.5, 0, 0.5]) pane(b, 0.24, 0.17, { p: [x, 0.68, -0.412], r: [0, Math.PI, 0] }, C.cream); for (const s of [-1, 1]) pane(b, 0.22, 0.17, { p: [s * 0.802, 0.68, -0.1], r: [0, s * Math.PI / 2, 0] }, C.cream);
  // The board on the ridge is for people in a hurry.
  for (const x of [-0.3, 0.3]) b.add(rod([x, 1.2, -0.08], [x, 1.36, -0.08], 0.022, 6), C.log); const sign = [...FIGURE(false, C.white).map(f => ({ ...f, pts: f.pts.map(([x, y]): V2 => [x * 0.62 - 0.24, y]) })), ...FIGURE(true, C.white).map(f => ({ ...f, pts: f.pts.map(([x, y]): V2 => [x * 0.62 + 0.24, y]) })), { pts: rect(0.018, 0.8), color: C.white }]; board(b, 0.76, 0.5, C.blue, sign, { p: [0, 1.58, -0.08] }, 0.05, 0.94, C.white);
  for (const s of [-1, 1]) planter(b, s * 0.17, 0.4, 0.2, 0.12, [C.yellow, C.white, C.red]); for (const s of [-1, 1]) bush(b, s * 0.88, 0.03, 0.33, 0.1, FOLIAGE, s + 2);
};
const firstAid: Build = ({ b }) => {
  plinth(b, 0.96, 0.96); planks(b, 0.72, 0.8, 0.64, [0, 0.03, -0.08], ['#FFFFFF', '#F3F6F7', '#E8EEF0'], { back: '#C7D2D6' }); b.box(0.75, 0.1, 0.67, C.red, { p: [0, 0.08, -0.08] }); door(b, 0.25, 0.68, { p: [0.17, 0.03, 0.245] }, C.red, C.white, { window: true }); pane(b, 0.22, 0.24, { p: [-0.17, 0.56, 0.25] }, C.red); for (const s of [-1, 1]) pane(b, 0.26, 0.24, { p: [s * 0.368, 0.56, -0.08], r: [0, s * Math.PI / 2, 0] }, C.red); pane(b, 0.3, 0.24, { p: [0, 0.56, -0.408], r: [0, Math.PI, 0] }, C.red);
  roof(b, { w: 1, d: 0.96, y: 0.82, h: 0.34, z: -0.03, round: 60, n: 32, courses: 3, tones: SHINGLE.red, edge: '#7D2A1E', jag: 0.006, lip: 0.026, top: 0.74 }); b.box(0.4, 0.4, 0.4, C.red, { p: [0, 1.28, -0.03] }); b.box(0.43, 0.035, 0.43, C.white, { p: [0, 1.07, -0.03] }); b.box(0.43, 0.035, 0.43, C.white, { p: [0, 1.485, -0.03] });
  for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2; decal(b, CROSS.map(([x, y]): V2 => [x * 0.38, y * 0.38]), C.white, { p: [Math.sin(a) * 0.203, 1.28, -0.03 + Math.cos(a) * 0.203], r: [0, a, 0] }); }
  b.box(0.3, 0.02, 0.11, PLANK[0], { p: [-0.22, 0.2, 0.35] }); for (const x of [-0.33, -0.11]) b.box(0.025, 0.17, 0.1, WALNUT[0], { p: [x, 0.11, 0.35] });
};
const giftShop: Build = ({ b }) => {
  plinth(b, 1.98, 1.98); cabin(b, 1.62, 0.88, 1.14, [0, 0.03, -0.3], { r: 0.055 }); gable(b, { w: 1.96, d: 1.56, y: 0.9, h: 0.62, z: -0.28, tones: SHINGLE.purple, courses: 6, fill: PLANK, wall: 1.66, board: C.yellow, edge: '#4B2F73' });
  // The window is the whole shop: shelves of plush, all looking out.
  b.box(0.86, 0.52, 0.07, C.yellow, { p: [-0.3, 0.52, 0.28] }); decal(b, rect(0.78, 0.44), '#5B3F6E', { p: [-0.3, 0.52, 0.317] }); b.box(0.8, 0.02, 0.12, C.logLight, { p: [-0.3, 0.52, 0.35] }); b.box(0.86, 0.03, 0.16, C.logLight, { p: [-0.3, 0.275, 0.36] });
  (['lion', 'giraffe', 'elephant', 'penguin'] as const).forEach((id, i) => putBeast(b, id, { p: [-0.58 + i * 0.185, 0.53, 0.355], s: id === 'giraffe' ? 0.11 : id === 'penguin' ? 0.085 : 0.16, r: [0, -0.6, 0] }, { plain: 0.09 })); (['giant_panda', 'tiger', 'zebra'] as const).forEach((id, i) => putBeast(b, id, { p: [-0.54 + i * 0.24, 0.29, 0.36], s: 0.19, r: [0, -0.6, 0] }, { plain: 0.09 }));
  door(b, 0.32, 0.74, { p: [0.45, 0.03, 0.305] }, C.purple, C.yellow, { window: true }); canopy(b, 1.7, 0.46, 0.8, 0.99, 12, [C.yellow, C.white], { p: [0, 0, 0.27] }); for (const s of [-1, 1]) { log(b, [s * 0.82, 0.03, 0.69], [s * 0.82, 0.82, 0.69], 0.028); pane(b, 0.32, 0.32, { p: [s * 0.86, 0.52, -0.3], r: [0, s * Math.PI / 2, 0] }, C.yellow, { box: C.pink }); } for (const x of [-0.42, 0.42]) pane(b, 0.32, 0.32, { p: [x, 0.52, -0.928], r: [0, Math.PI, 0] }, C.yellow);
  const p = new Kit(); present(p, C.red, C.yellow); paste(b, p, { p: [0, 1.36, -0.28], r: [0, 0.4, 0.05], s: 0.56 }); const q = new Kit(); present(q, C.blue, C.white); paste(b, q, { p: [-0.68, 0.03, 0.78], r: [0, 0.3, 0], s: 0.26 }); const e = new Kit(); present(e, C.green, C.yellow); paste(b, e, { p: [-0.42, 0.03, 0.86], r: [0, -0.2, 0], s: 0.17 });
  // Postcards on a spinner, and a plush giraffe too big to carry home.
  post(b, 0.8, 0.86, 0.03, 0.62, 0.014, C.log); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const a = i * TAU / 4 + 0.4; b.box(0.1, 0.1, 0.012, [C.red, C.yellow, C.sky, C.green, C.pink, C.white][(i * 2 + j) % 6], { p: [0.8 + Math.sin(a) * 0.065, 0.27 + j * 0.125, 0.86 + Math.cos(a) * 0.065], r: [0, a, 0] }); } putBeast(b, 'giraffe', { p: [0.14, 0.03, 0.72], s: 0.36, r: [0, -0.9, 0] }, { plain: 0.045 });
};
export const balloonShape = (r: number) => lathe([[0, -1.2], [0.13, -1.14], [0.05, -1.05], [0.42, -0.8], [0.8, -0.38], [1, 0.12], [0.9, 0.58], [0.55, 0.92], [0, 1.05]].map(([x, y]): V2 => [x * r, y * r]), 12);
const balloonCart: Build = ({ b }) => {
  planks(b, 0.5, 0.22, 0.32, [0, 0.15, 0], ['#2F86CC', '#3B94DA'], { size: 0.08 }); b.box(0.56, 0.025, 0.38, C.yellow, { p: [0, 0.38, 0] }); for (const z of [-0.19, 0.19]) wheel(b, -0.12, 0.15, z, 0.15, C.red, C.yellow); b.add(rod([0.2, 0.17, 0], [0.2, 0, 0], 0.022, 6), C.logDark); for (const z of [-0.12, 0.12]) b.add(rod([0.24, 0.34, z], [0.43, 0.42, z], 0.013, 5), C.log); b.add(rod([0.43, 0.42, -0.14], [0.43, 0.42, 0.14], 0.017, 6), C.red); b.add(lathe([[0.055, 0], [0.065, 0.13], [0.05, 0.14], [0, 0.14]], 12), C.red, { p: [-0.04, 0.39, 0] });
  const cols = [C.red, C.yellow, C.blue, C.green, C.pink, C.orange, C.purple, C.sky, C.red, C.lime, C.yellow, C.blue, C.white], tie: V3 = [-0.04, 0.52, 0], strings = [];
  for (let i = 0; i < 13; i++) { const q = i / 12, a = i * 2.4, rr = 0.33 * Math.sin(0.35 + q * 1.35), x = Math.cos(a) * rr - 0.04, z = Math.sin(a) * rr, y = 1.24 - q * 0.42, r = 0.115 - q * 0.012, tip: V3 = [x, y - r * 1.15, z]; b.add(balloonShape(r), cols[i], { p: [x, y, z], r: [z * 0.8, 0, -(x + 0.04) * 0.8] }); egg(b, [x - r * 0.42, y + r * 0.5, z + r * 0.42], [r * 0.16, r * 0.22, r * 0.16], '#FFFFFF', [0, 0, 0], 5, 3); strings.push(rod(tie, tip, 0.0035, 3)); } many(b, strings, C.white);
};
const infoBooth: Build = ({ b }) => {
  b.add(disc(0.48, 0.03, 24), C.slab, { top: '#E8E2D5' }); const s = new Kit(); fieldstone(s, 0.62, 0.36, 0.56, [0, 0.03, 0], { size: 0.1 }); paste(b, s); b.box(0.74, 0.035, 0.7, C.logLight, { p: [0, 0.4, 0] }); corners(b, 0.58, 0.52, 0.4, 0.94, 0.028); planks(b, 0.5, 0.48, 0.04, [0, 0.41, -0.24], CREAM);
  const map = [{ pts: [[-0.42, -0.32], [-0.05, -0.38], [0.05, 0.12], [-0.32, 0.34]] as V2[], color: C.green }, { pts: [[0.1, -0.32], [0.42, -0.22], [0.38, 0.32], [0.16, 0.22]] as V2[], color: C.yellow }, { pts: circle(0.09, 0.02, 0.2, 8), color: C.red }]; board(b, 0.34, 0.26, '#CDEBF5', map, { p: [0, 0.66, -0.262] }, 0.012, 1, C.log); board(b, 0.26, 0.2, '#CDEBF5', map, { p: [-0.2, 0.5, 0.26], r: [-0.45, 0, 0] }, 0.012, 1, C.log); for (let i = 0; i < 4; i++) b.box(0.05, 0.075, 0.012, [C.red, C.yellow, C.sky, C.green][i], { p: [0.06 + i * 0.065, 0.45, 0.28], r: [-0.25, 0, 0] });
  roof(b, { w: 1.02, d: 1.0, y: 0.88, h: 0.4, round: 60, n: 34, courses: 4, tones: SHINGLE.blue, edge: '#1F4F78', jag: 0.006, lip: 0.026, top: 0.7 }); b.add(lathe([[0.2, 0], [0.16, 0.05], [0, 0.05]], 14), C.white, { p: [0, 1.15, 0] });
  // An i you can read from any side: two of them, crossed.
  const stem: V2[] = [[-0.13, 0], [0.13, 0], [0.13, 0.07], [0.065, 0.07], [0.065, 0.31], [-0.12, 0.31], [-0.12, 0.245], [-0.065, 0.245], [-0.065, 0.07], [-0.13, 0.07]]; for (const a of [Math.PI / 4, -Math.PI / 4]) { b.slab(stem.map(([x, y]): V2 => [x * 1.15, y * 1.1]), 0.1, C.yellow, { p: [0, 1.2, 0], r: [0, a, 0] }); } egg(b, [0, 1.625, 0], 0.085, C.yellow, [0, 0, 0], 12, 8);
};

/* ------------------------------------------------------------------ the carousel */
const RIDERS = ['lion', 'zebra', 'giraffe', 'elephant', 'tiger', 'ostrich', 'giant_panda', 'white_rhino'] as const;
/** The ring the mounts stand on, how high, and the eight of them. Riders sit where these say. */
export const MOUNT = { r: 1.02, y: 0.2, back: [0.35, 0.4, 0.43, 0.45, 0.32, 0.41, 0.37, 0.34] };
const carousel: Build = ({ b, g, s }) => {
  b.add(lathe([[1.49, 0], [1.49, 0.05], [1.36, 0.05], [1.36, 0.09], [0, 0.09]], 32), C.slab, { top: '#EFE8DA' }); const step = new Kit(); wedges(step, lathe([[1.372, 0.05], [1.372, 0.09]], 32), 32, [C.red, C.yellow]); paste(b, step);
  wedges(s, lathe([[1.32, 0.09], [1.32, 0.115], [0, 0.115]], 32), 32, ['#D9A869', '#C99555']); wedges(s, lathe([[0.34, 0.11], [0.31, 0.6], [0.34, 1.44]], 16), 16, [C.blue, C.cream]); for (const y of [0.13, 0.72, 1.2]) s.add(lathe([[0.36, y], [0.375, y + 0.025], [0.36, y + 0.05]], 16), C.gold); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; decal(s, circle(0.075, 0, 0, 12), C.gold, { p: [Math.cos(a) * 0.345, 0.98, Math.sin(a) * 0.345], r: [0, Math.PI / 2 - a, 0] }); decal(s, circle(0.055, 0, 0, 12), C.shine, { p: [Math.cos(a) * 0.35, 0.98, Math.sin(a) * 0.35], r: [0, Math.PI / 2 - a, 0] }); }
  const n = 16, P = (r: number, y: number, a: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r], sets: V3[][][] = [[], []], lip: V3[][][] = [[], []];
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = ((i + j / 2) / n) * TAU, c = ((i + (j + 1) / 2) / n) * TAU; for (const [r0, y0, r1, y1] of [[1.2, 1.44, 0.72, 1.72], [0.72, 1.72, 0.2, 2.0]]) sets[i % 2].push([P(r0, y0, a), P(r1, y1, a), P(r1, y1, c), P(r0, y0, c)]); lip[i % 2].push([P(1.205, 1.27, a), P(1.205, 1.44, a), P(1.205, 1.44, c), P(1.205, 1.27, c)]); }
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, c = ((i + 1) / (n * 2)) * TAU, m = (a + c) / 2, l: V3[] = [P(1.205, 1.27, a), P(1.205, 1.27, c), P(1.205, 1.21, m)]; lip[i % 2].push([l[2], l[0], l[1]]); }
  upper(s, sets[0], C.red); upper(s, sets[1], C.white); s.sheet(lip[0], C.yellow); s.sheet(lip[1], C.blue); s.add(lathe([[0, 1.42], [1.19, 1.43]], 24), '#8A5C35'); s.add(lathe([[1.2, 1.43], [1.23, 1.45], [1.2, 1.47]], 32), C.gold);
  s.add(lathe([[0.27, 0], [0.25, 0.06], [0.13, 0.14], [0.05, 0.17], [0, 0.17]], 16), C.gold, { p: [0, 1.97, 0], s: [0.85, 0.85, 0.85] }); s.add(rod([0, 2.1, 0], [0, 2.44, 0], 0.014, 6), C.cream); flag(s, 0, 2.43, 0, 0.34, 0.19, [C.red, C.yellow], 0, true);
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU; g.add(orb(0.026, 7, 4), '#FFF6DC', { p: [Math.cos(a) * 1.22, 1.35, Math.sin(a) * 1.22] }); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, R = MOUNT.r, x = Math.cos(a) * R, z = Math.sin(a) * R, id = RIDERS[i], y = MOUNT.y + (i % 3) * 0.05, size = id === 'giraffe' ? 0.5 : id === 'ostrich' ? 0.48 : 0.74; putBeast(s, id, { p: [x, y, z], r: [0, -a - Math.PI / 2, 0], s: size }, { plain: 0.03 }); s.add(rod([x, 0.11, z], [x, 1.44, z], 0.014, 6), C.gold); const back = MOUNT.back[i]; const sd = new Kit(); sd.add(lathe([[0.085, -0.05], [0.09, 0], [0.06, 0.03], [0, 0.032]], 10), [C.red, C.blue, C.purple, C.yellow][i % 4], { s: [1.1, 1, 0.95] }); paste(s, sd, { p: [x, y + back - 0.02, z], r: [0, -a, 0] }); }
};

export const VENUES = { entrance, snack_kiosk: hotDogStand, soda_fountain: drinkStand, popcorn_cart: popcornCart, ice_cream_cart: iceCreamStand, cafeteria: restaurant, picnic_table: picnicTable, restroom, first_aid: firstAid, gift_shop: giftShop, balloon_cart: balloonCart, carousel, info_booth: infoBooth, amphitheater: theater, show_stadium: stadium, viewing_blind: viewingHut, overlook_deck: platform } satisfies Record<string, Build>;
