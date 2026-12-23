// Everything a visitor buys from, rides on, or sits down in.
import { Kit, PAL } from './kit.ts';
import { lathe, orb, pill, pipe, rod, hoop, disc, ring, shell, many, upper, decal, facet, rect, circle, seeded, TAU, type V2, type V3 } from './models-util.ts';
import { type Build, awning, breeze, wedges, paste, post, globe, starburst, board, lit, glazing, wheel, plinth, table, BOOMERANG, DIAMOND, CROSS, FIGURE, GIRAFFE, CRANE, DARK, OPAL, WARM, STEEL } from './models-parts.ts';

const entrance: Build = ({ b, g }) => {
  plinth(b, 3, 1, 0.03);
  // Two ticket booths, left and right of a clear middle tile.
  for (const s of [-1, 1]) {
    const x = s * 1.04, c = s < 0 ? PAL.lagoon : PAL.clay;
    b.box(0.6, 0.24, 0.52, c, { p: [x, 0.15, 0] }); b.box(0.52, 0.3, 0.44, PAL.chalk, { p: [x, 0.42, 0] }); b.box(0.7, 0.025, 0.62, PAL.chalk, { p: [x, 0.275, 0] });
    lit(g, 0.42, 0.18, { p: [x, 0.42, 0.223] }); lit(g, 0.34, 0.18, { p: [x + s * 0.263, 0.42, 0], r: [0, s * Math.PI / 2, 0] }); lit(g, 0.42, 0.18, { p: [x, 0.42, -0.223], r: [0, Math.PI, 0] });
    for (let i = -2; i <= 2; i++) decal(b, [[-0.05, -0.1], [0.05, -0.1], [0, 0.1]], i % 2 ? PAL.citron : PAL.bone, { p: [x + i * 0.115, 0.15, 0.263], r: [0, 0, i % 2 ? Math.PI : 0] });
    b.add(rod([x - s * 0.34, 0.03, 0.3], [x - s * 0.62, 0.98, 0.1], 0.02, 5), PAL.plum); b.add(rod([x - s * 0.34, 0.03, -0.3], [x - s * 0.62, 0.98, -0.1], 0.02, 5), PAL.plum); b.add(rod([x + s * 0.34, 0.03, 0], [x + s * 0.2, 1.15, 0], 0.02, 5), PAL.plum);
  }
  // One folded wing, rising from the walk and levelling at the tips like something about to leave.
  const wing = (u: number, v: number): V3 => { const s = Math.abs(2 * u - 1), y = 0.8 + 0.4 * Math.sin(Math.min(1, s * 1.1) * 1.9); return [(u - 0.5) * 2.98, y + (v - 0.5) * 0.1 * (1 - s), -0.48 + 0.2 * s + v * (0.97 - 0.42 * s)]; };
  shell(b, wing, 12, 2, 0.05, PAL.chalk, PAL.citron, PAL.flamingo);
  for (let i = 0; i < 7; i++) { const u = 0.05 + i * 0.15, p = wing(u, 1); globe(g, p[0], p[1] - 0.09, p[2] - 0.05, 0.036, OPAL, 6, 3); }
  // Pylon through the wing.
  b.slab([[-0.09, 0], [0.09, 0], [0.06, 1.56], [-0.13, 1.5]], 0.34, PAL.lagoon, { p: [-0.6, 0.02, -0.12] });
  [[DIAMOND, PAL.citron], [circle(0.42), PAL.flamingo], [BOOMERANG, PAL.chalk]].forEach(([pts, c], i) => { const P = (pts as V2[]).map(([x, y]): V2 => [x * 0.2, y * 0.2]); decal(b, P, c as string, { p: [-0.735 + i * 0.006, 1.42 - i * 0.2, -0.12], r: [0, -Math.PI / 2, 0.02] }); decal(b, P, c as string, { p: [-0.53 - i * 0.004, 1.42 - i * 0.2, -0.12], r: [0, Math.PI / 2, 0] }); });
  [PAL.citron, PAL.flamingo, PAL.sky].forEach((c, i) => decal(b, rect(0.11, 0.09), c, { p: [-0.62, 1.42 - i * 0.13, 0.053] })); [PAL.flamingo, PAL.sky, PAL.citron].forEach((c, i) => decal(b, rect(0.11, 0.09), c, { p: [-0.62, 1.42 - i * 0.13, -0.293], r: [0, Math.PI, 0] }));
  starburst(b, -0.62, 1.62, -0.12, 0.2, PAL.citron, { kit: g, color: OPAL, r: 0.02 }, 14);
  globe(g, -0.62, 1.62, -0.12, 0.055);
  // Residents, cut from steel plate.
  b.slab(GIRAFFE.map(([x, y]): V2 => [x * 0.5, y * 0.52]), 0.03, PAL.plum, { p: [0.5, 1.07, -0.02], r: [0, 0, 0.1] }); b.slab(CRANE.map(([x, y]): V2 => [x * 0.36, y * 0.36]), 0.03, PAL.flamingo, { p: [1.02, 1.17, 0] });
};

const snackKiosk: Build = ({ b, g }) => {
  plinth(b, 0.96, 0.96, 0.03);
  const n = 12, w = 0.68, sets: V3[][][] = [[], []];
  for (let side = 0; side < 4; side++) for (let i = 0; i < n / 2; i++) { const at = (u: number, y: number): V3 => { let x = (u / (n / 2) - 0.5) * w, z = w / 2; for (let k = 0; k < side; k++) [x, z] = [z, -x]; return [x, y, z]; }; sets[i % 2].push([at(i, 0.03), at(i + 1, 0.03), at(i + 1, 0.25), at(i, 0.25)]); }
  upper(b, sets[0], PAL.citron); upper(b, sets[1], PAL.chalk);
  b.box(0.8, 0.025, 0.8, PAL.chalk, { p: [0, 0.262, 0], top: PAL.bone });
  b.box(0.5, 0.27, 0.5, PAL.lagoon, { p: [0, 0.4, -0.02] }); lit(g, 0.42, 0.2, { p: [0, 0.4, 0.232] }); lit(g, 0.4, 0.2, { p: [-0.252, 0.4, -0.02], r: [0, -Math.PI / 2, 0] }); lit(g, 0.4, 0.2, { p: [0.252, 0.4, -0.02], r: [0, Math.PI / 2, 0] });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) post(b, x * 0.36, z * 0.36, 0.27, 0.58, 0.013);
  awning(b, 0.96, 0.96, 0.54, 0.67, 0.17, 8, 8, [PAL.flamingo, PAL.chalk], { scallop: 0.05 });
  b.box(0.64, 0.02, 0.64, PAL.chalk, { p: [0, 0.67, 0] });
  for (const x of [-0.17, 0.17]) b.add(rod([x, 0.67, 0], [x, 0.75 + x * 0.3, 0], 0.022, 4), PAL.plum);
  // The thing itself, at a scale that settles all argument about what is for sale.
  const dog = new Kit();
  for (const z of [-0.075, 0.075]) facet(dog, pill(0.1, 0.62, 7), ['#EDBE7E', '#D99E5B', '#AE7540'], { r: [0, 0, Math.PI / 2], p: [0, 0, z], s: [0.85, 1, 1] }, 0.05);
  facet(dog, pill(0.072, 0.76, 7), ['#D9604A', '#BE4438', '#93302E'], { r: [0, 0, Math.PI / 2], p: [0, 0.075, 0] }, 0.05);
  dog.add(pipe(Array.from({ length: 9 }, (_, i): V3 => [-0.28 + i * 0.07, 0.146, i % 2 ? 0.032 : -0.032]), Array(9).fill(0.015), 4), PAL.citron);
  paste(b, dog, { p: [0, 0.84, 0], r: [0, 0.35, 0.12] });
  // Condiments, plain and yellow.
  b.add(lathe([[0.02, 0], [0.02, 0.05], [0, 0.085]], 5), PAL.flamingo, { p: [0.27, 0.275, 0.32] }); b.add(lathe([[0.02, 0], [0.02, 0.05], [0, 0.085]], 5), PAL.citron, { p: [0.2, 0.275, 0.33] });
};

const sodaFountain: Build = ({ b, g, t }) => {
  b.add(disc(0.48, 0.03, 16), PAL.bone);
  const c = new Kit(); wedges(c, lathe([[0.27, 0], [0.31, 0.2]], 16), 16, [PAL.lagoon, PAL.sky]); paste(b, c, { p: [0, 0.03, 0] });
  b.add(lathe([[0.31, 0], [0.36, 0.005], [0.36, 0.028], [0, 0.028]], 16), PAL.chalk, { p: [0, 0.23, 0] });
  b.add(lathe([[0.11, 0], [0.1, 0.2]], 8), PAL.chalk, { p: [0, 0.25, 0] }); for (let i = 0; i < 3; i++) b.add(rod([0.13 * Math.cos(i * 2.1 + 0.9), 0.26, 0.13 * Math.sin(i * 2.1 + 0.9)], [0.13 * Math.cos(i * 2.1 + 0.9), 0.36, 0.13 * Math.sin(i * 2.1 + 0.9)], 0.016, 4), STEEL);
  b.add(lathe([[0.1, 0], [0.35, 0.03], [0.36, 0.055], [0.33, 0.068], [0, 0.075]], 16), PAL.chalk, { p: [0, 0.42, 0] }); b.add(lathe([[0.362, 0.03], [0.372, 0.053]], 16), PAL.flamingo, { p: [0, 0.42, 0] });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; globe(g, Math.cos(a) * 0.31, 0.428, Math.sin(a) * 0.31, 0.02, OPAL, 5, 2); }
  // One cherry phosphate, tall.
  const G = new Kit(), S = new Kit(), tilt: V3 = [0.06, 0, -0.24], p: V3 = [-0.075, 0.485, 0];
  G.add(lathe([[0.095, 0], [0.1, 0.02], [0.03, 0.035], [0.03, 0.06], [0.085, 0.09]], 10), '#DDF1F1');
  G.add(lathe([[0.07, 0.08], [0.1, 0.13], [0.135, 0.33], [0, 0.335]], 10), '#EE4C63'); G.add(lathe([[0.137, 0.33], [0.142, 0.36], [0.09, 0.4], [0, 0.41]], 10), '#FFE3E3');
  G.add(orb(0.04, 7, 4), '#C41F3E', { p: [0.03, 0.385, 0.03] }); G.add(rod([-0.02, 0.2, 0], [-0.1, 0.52, -0.02], 0.016, 5), PAL.citron); G.add(rod([-0.1, 0.52, -0.02], [-0.17, 0.545, -0.03], 0.016, 5), PAL.citron);
  S.add(lathe([[0.08, 0.075], [0.112, 0.13], [0.16, 0.385]], 10), '#DFF6F6');
  paste(b, G, { p, r: tilt, s: 1.12 }); paste(t, S, { p, r: tilt, s: 1.12 });
  for (let i = 0; i < 5; i++) { const a = 0.35 + i * 0.6, x = Math.cos(a) * 0.43, z = Math.sin(a) * 0.43; b.add(rod([x, 0.03, z], [x, 0.14, z], 0.01, 4), STEEL); b.add(disc(0.048, 0.022, 8), PAL.flamingo, { p: [x, 0.135, z] }); }
};

const iceCreamCart: Build = ({ b }) => {
  b.box(0.6, 0.17, 0.34, PAL.chalk, { p: [0, 0.235, 0] }); b.box(0.61, 0.05, 0.35, PAL.flamingo, { p: [0, 0.185, 0] }); b.box(0.64, 0.02, 0.38, PAL.lagoon, { p: [0, 0.33, 0] });
  for (const z of [-0.19, 0.19]) { wheel(b, -0.17, 0.145, z, 0.145, PAL.lagoon, PAL.bone); }
  b.add(rod([0.24, 0.16, 0], [0.24, 0, 0], 0.022, 4), PAL.lagoon);
  for (const z of [-0.12, 0.12]) b.add(rod([0.28, 0.3, z], [0.44, 0.37, z], 0.012, 4), STEEL); b.add(rod([0.44, 0.37, -0.14], [0.44, 0.37, 0.14], 0.017, 5), PAL.flamingo);
  for (const x of [0.06, 0.2]) b.add(disc(0.055, 0.02, 8), STEEL, { p: [x, 0.34, 0.05] });
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) decal(b, circle(0.027, 0, 0, 6), [PAL.citron, PAL.flamingo, PAL.sky, PAL.citron][i], { p: [-0.2 + i * 0.14, 0.27, s * 0.173], r: [0, s > 0 ? 0 : Math.PI, 0] });
  // Three scoops, taller than the customers it is meant for.
  const c: V3 = [-0.12, 0.33, 0]; b.add(lathe([[0.015, 0], [0.12, 0.23]], 9), '#D49A56', { p: c });
  many(b, Array.from({ length: 5 }, (_, i) => { const a = i * 1.257, a2 = a + 1.7; return rod([c[0] + Math.cos(a) * 0.022, c[1] + 0.01, Math.sin(a) * 0.022], [c[0] + Math.cos(a2) * 0.122, c[1] + 0.225, Math.sin(a2) * 0.122], 0.006, 3); }), '#A86C34');
  b.add(lathe([[0.118, 0.215], [0.13, 0.225], [0.13, 0.245], [0, 0.25]], 9), '#E3B06C', { p: c });
  facet(b, orb(0.115, 9, 5), ['#FF8CA8', '#F2688C', '#C94A70'], { p: [c[0], 0.545, 0] }, 0.04); facet(b, orb(0.098, 9, 5), ['#FFF9EA', '#F3E6CB', '#D8C6A3'], { p: [c[0] + 0.02, 0.65, 0.01] }, 0.04); facet(b, orb(0.075, 8, 4), ['#BFE6CF', '#98CDB2', '#71A98F'], { p: [c[0], 0.65, 0] , s: [1, 1, 1] }, 0.04);
};

const cafeteria: Build = (q) => {
  const { b, g } = q;
  plinth(b, 3, 2, 0.035);
  // Hall at the back, terrace in front, one roof over both.
  b.box(2.7, 0.2, 1.1, PAL.lagoon, { p: [0, 0.135, -0.38] }); b.box(2.62, 0.62, 1.02, PAL.bone, { p: [0, 0.545, -0.38] });
  glazing(q, 2.4, 0.56, 8, { p: [0, 0.53, 0.134] }); glazing(q, 0.86, 0.5, 3, { p: [-1.314, 0.52, -0.38], r: [0, -Math.PI / 2, 0] }); glazing(q, 0.86, 0.5, 3, { p: [1.314, 0.52, -0.38], r: [0, Math.PI / 2, 0] });
  glazing(q, 1.5, 0.3, 5, { p: [0.4, 0.6, -0.894], r: [0, Math.PI, 0] }); b.box(0.36, 0.5, 0.03, PAL.lagoon, { p: [-0.9, 0.285, -0.9] }); for (const x of [-1.2, -1.36]) b.add(lathe([[0.06, 0], [0.07, 0.16], [0, 0.18]], 8), STEEL, { p: [x, 0.035, -0.94] });
  b.box(0.34, 0.5, 0.03, PAL.flamingo, { p: [0.35, 0.285, 0.15] }); b.box(0.34, 0.5, 0.03, PAL.flamingo, { p: [0.72, 0.285, 0.15] });
  const folds = 7, plate = (u: number, v: number): V3 => { const i = Math.round(u * folds * 2), up = i % 2; return [(u - 0.5) * 2.98, 0.89 + (up ? 0.145 : 0) + (v - 0.45) * 0.1, -0.98 + v * 1.56]; };
  shell(b, plate, folds * 2, 1, 0.045, i => (i % 2 ? '#F2EDE2' : '#E2A07C'), PAL.sky, PAL.flamingo);
  // Glazed triangles where the plates meet the front wall.
  for (let i = 0; i < folds; i++) { const x = (i + 0.5) / folds * 2.98 - 1.49; decal(g, [[-0.17, 0], [0.17, 0], [0, 0.1]], WARM, { p: [x, 0.862, 0.133] }); }
  for (let i = 0; i <= 3; i++) post(b, -1.32 + i * 0.88, 0.5, 0.03, 0.9, 0.017, PAL.plum);
  [[-1.05, PAL.flamingo], [-0.32, PAL.citron], [1.08, PAL.lagoon]].forEach(([x, c]) => table(b, x as number, 0.76, [c as string, PAL.chalk]));
  // Cup and saucer on a mast: open for lunch.
  post(b, 0.36, 0.8, 0.03, 1.0, 0.022, PAL.plum); b.add(lathe([[0.03, 0], [0.16, 0.025], [0.16, 0.04], [0, 0.03]], 10), PAL.citron, { p: [0.36, 1.0, 0.8] }); b.add(lathe([[0.05, 0], [0.105, 0.06], [0.12, 0.17], [0.1, 0.17], [0, 0.15]], 10), PAL.chalk, { p: [0.36, 1.03, 0.8] }); b.add(hoop(0.045, 0.045, 0.012, 8, 4), PAL.chalk, { p: [0.49, 1.12, 0.8] }); decal(b, circle(0.098, 0, 0, 10), '#7A4A32', { p: [0.36, 1.193, 0.8], r: [-Math.PI / 2, 0, 0] });
  // Kitchen flue and the steam it is proud of.
  b.box(0.22, 0.3, 0.22, PAL.lagoon, { p: [-1.1, 1.13, -0.72] }); b.box(0.26, 0.03, 0.26, PAL.chalk, { p: [-1.1, 1.285, -0.72] });
};

const restroom: Build = ({ b, g }) => {
  plinth(b, 2, 0.98, 0.03);
  b.box(1.56, 0.62, 0.6, PAL.bone, { p: [0, 0.34, -0.14] }); b.box(0.5, 0.62, 0.02, PAL.lagoon, { p: [0, 0.34, 0.168] });
  for (const s of [-1, 1]) decal(b, rect(0.24, 0.48), DARK, { p: [s * 0.52, 0.27, 0.164] });
  // Pierced screens stand off each door, so the entrance needs no door at all.
  for (const s of [-1, 1]) { breeze(b, 0.62, 0.52, 6, 5, s < 0 ? '#F6DCE0' : '#D8EEF0', { p: [s * 0.62, 0.03, 0.4] }, s < 0 ? '#B9576C' : PAL.lagoon); breeze(b, 0.52, 0.52, 5, 5, s < 0 ? '#F6DCE0' : '#D8EEF0', { p: [s * 0.93, 0.03, 0.14], r: [0, Math.PI / 2, 0] }, s < 0 ? '#B9576C' : PAL.lagoon); }
  for (const s of [-1, 1]) board(b, 0.21, 0.4, s < 0 ? PAL.flamingo : PAL.citron, FIGURE(s < 0, s < 0 ? PAL.chalk : PAL.plum), { p: [s * 0.125, 0.38, 0.2] }, 0.03, 0.92);
  // Colour blocks round the back, because the back faces somebody too.
  [PAL.lagoon, '#F6DCE0', PAL.citron, PAL.chalk, PAL.flamingo, PAL.sky].forEach((c, i) => decal(b, rect(0.25, i % 2 ? 0.3 : 0.44), c, { p: [0.65 - i * 0.26, i % 2 ? 0.42 : 0.3, -0.443], r: [0, Math.PI, 0] }));
  // Clerestory slot, then a slab that floats on it.
  b.box(1.3, 0.1, 0.42, PAL.lagoonDark, { p: [0, 0.69, -0.14] }); for (const [w, z, r] of [[1.28, 0.073, 0], [1.28, -0.353, Math.PI]] as const) lit(g, w, 0.075, { p: [0, 0.695, z], r: [0, r, 0] }); for (const s of [-1, 1]) lit(g, 0.4, 0.075, { p: [s * 0.653, 0.695, -0.14], r: [0, s * Math.PI / 2, 0] });
  shell(b, (u, v) => [(u - 0.5) * 1.98, 0.8 + 0.17 * Math.abs(2 * u - 1) ** 1.4, -0.48 + v * 0.98], 8, 1, 0.05, '#BFDDE2', PAL.chalk, PAL.lagoon);
  post(b, -0.86, 0.4, 0.55, 0.87, 0.014, PAL.plum); post(b, 0.86, 0.4, 0.55, 0.87, 0.014, PAL.plum);
};

const firstAid: Build = ({ b, g }) => {
  plinth(b, 0.94, 0.94, 0.03);
  b.box(0.66, 0.46, 0.56, PAL.chalk, { p: [0, 0.26, -0.1] }); b.box(0.67, 0.1, 0.57, PAL.lagoon, { p: [0, 0.08, -0.1] });
  b.box(0.2, 0.38, 0.02, PAL.lagoon, { p: [0.14, 0.23, 0.185] }); decal(g, circle(0.045), WARM, { p: [0.14, 0.33, 0.2] }); lit(g, 0.2, 0.16, { p: [-0.16, 0.33, 0.183] }); lit(g, 0.32, 0.16, { p: [-0.333, 0.33, -0.1], r: [0, -Math.PI / 2, 0] }); lit(g, 0.32, 0.16, { p: [0.333, 0.33, -0.1], r: [0, Math.PI / 2, 0] });
  lit(g, 0.36, 0.14, { p: [0, 0.35, -0.383], r: [0, Math.PI, 0] });
  shell(b, (u, v) => [(u - 0.5) * 0.92, 0.5 + 0.12 * Math.abs(2 * u - 1), -0.44 + v * 0.88], 2, 1, 0.04, PAL.chalk, PAL.sky, PAL.lagoon);
  for (const s of [-1, 1]) post(b, s * 0.38, 0.36, 0.03, 0.56, 0.013, PAL.plum);
  // The cross stands on the ridge where it can be seen over a crowd.
  b.add(rod([0, 0.49, -0.05], [0, 0.62, -0.05], 0.03, 5), PAL.plum);
  b.slab(CROSS.map(([x, y]): V2 => [x * 0.52, y * 0.52]), 0.13, PAL.chalk, { p: [0, 0.79, -0.05] }); b.slab(CROSS.map(([x, y]): V2 => [x * 0.41, y * 0.41]), 0.15, PAL.lagoon, { p: [0, 0.79, -0.05] });
  // A bench to be brave on.
  b.box(0.26, 0.02, 0.1, PAL.timber, { p: [-0.18, 0.14, 0.32] }); for (const x of [-0.28, -0.08]) b.box(0.02, 0.11, 0.08, PAL.plum, { p: [x, 0.08, 0.32] });
};

const giftShop: Build = (q) => {
  const { b, g } = q;
  plinth(b, 1.98, 1.98, 0.035);
  b.box(1.6, 0.78, 1.2, PAL.lagoon, { p: [0, 0.42, -0.26] });
  // Shop window: shelves of bright things, which is all a gift shop is.
  lit(g, 1.36, 0.5, { p: [0, 0.4, 0.343] }, '#FFEBC4');
  const goods = [PAL.flamingo, PAL.citron, PAL.lagoon, PAL.clay, PAL.sky, PAL.moss];
  for (let r = 0; r < 2; r++) { b.box(1.36, 0.014, 0.08, PAL.chalk, { p: [0, 0.17 + r * 0.2, 0.37] }); for (let i = 0; i < 9; i++) { if (i > 5 && i < 8) continue; const h = 0.07 + ((i * 7 + r * 3) % 4) * 0.017, x = -0.6 + i * 0.15; if ((i + r) % 3 === 0) b.add(orb(0.045, 6, 3), goods[(i + r * 2) % 6], { p: [x, 0.177 + r * 0.2, 0.375] }); else b.box(0.075, h, 0.05, goods[(i * 5 + r) % 6], { p: [x, 0.177 + r * 0.2 + h / 2, 0.375] }); } }
  b.box(0.27, 0.56, 0.03, PAL.flamingo, { p: [0.42, 0.315, 0.36] }); decal(g, rect(0.17, 0.32), WARM, { p: [0.42, 0.37, 0.378] });
  for (const s of [-1, 1]) { breeze(b, 0.9, 0.42, 7, 3, PAL.chalk, { p: [s * 0.81, 0.24, -0.26], r: [0, Math.PI / 2, 0] }, PAL.lagoonDark); }
  // Mural on the back wall: the period's three favourite shapes, large.
  [[BOOMERANG, PAL.flamingo, 0.5, 0.42, 0.5], [DIAMOND, PAL.citron, 0, 0.42, 0.6], [circle(0.42, 0, 0, 12), PAL.sky, -0.48, 0.42, 0.5]].forEach(([pts, c, x, y, z]) => decal(b, (pts as V2[]).map(([u, v]): V2 => [u * (z as number), v * (z as number)]), c as string, { p: [x as number, y as number, -0.864], r: [0, Math.PI, 0] }));
  shell(b, (u, v) => [(u - 0.5) * 1.96, 0.87 + 0.3 * Math.abs(2 * u - 0.86) / 1.14, -0.96 + v * 1.62], 7, 1, 0.05, i => (i % 2 ? '#EFD964' : '#F6E48C'), PAL.chalk, PAL.flamingo);
  for (const s of [-1, 1]) { b.add(rod([s * 0.86, 0.03, 0.6], [s * 0.86, 1.06, 0.55], 0.02, 5), PAL.plum); }
  // Pennants along the terrace.
  const line = [-0.86, -0.43, 0, 0.43, 0.86]; line.slice(0, 4).forEach((x, i) => { for (let j = 0; j < 3; j++) { const u = (j + 0.5) / 3, px = x + u * 0.43, sag = 0.72 - 0.06 * Math.sin(u * Math.PI); b.sheet([[[px - 0.055, sag, 0.59], [px + 0.055, sag, 0.59], [px, sag - 0.12, 0.59]]], goods[(i * 3 + j) % 5]); } });
  // A parcel nobody can lift.
  b.box(0.3, 0.26, 0.3, PAL.flamingo, { p: [-0.56, 0.165, 0.76], r: [0, 0.3, 0] }); b.box(0.31, 0.27, 0.06, PAL.citron, { p: [-0.56, 0.165, 0.76], r: [0, 0.3, 0] }); b.box(0.06, 0.27, 0.31, PAL.citron, { p: [-0.56, 0.166, 0.76], r: [0, 0.3, 0] });
  for (const s of [-1, 1]) b.sheet([[[-0.56, 0.3, 0.76], [-0.56 + s * 0.13, 0.4, 0.72], [-0.56 + s * 0.15, 0.3, 0.78]]], PAL.citron);
  // Postcard spinner.
  post(b, 0.7, 0.78, 0.03, 0.46, 0.012, PAL.plum); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const a = i * 1.57 + 0.4; b.box(0.1, 0.11, 0.012, goods[(i * 2 + j) % 6], { p: [0.7 + Math.sin(a) * 0.06, 0.2 + j * 0.15, 0.78 + Math.cos(a) * 0.06], r: [0, a, 0] }); }
};

export const balloonShape = (r: number) => lathe([[0, -1.18], [0.12, -1.05], [0.62, -0.7], [1, 0.02], [0.72, 0.68], [0, 1]].map(([x, y]): V2 => [x * r, y * r]), 7);
const balloonCart: Build = ({ b }) => {
  b.box(0.44, 0.16, 0.28, PAL.citron, { p: [0, 0.2, 0] }); b.box(0.48, 0.02, 0.32, PAL.chalk, { p: [0, 0.29, 0] });
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) decal(b, DIAMOND.map(([x, y]): V2 => [x * 0.11, y * 0.11]), PAL.lagoon, { p: [-0.14 + i * 0.14, 0.2, s * 0.143], r: [0, s > 0 ? 0 : Math.PI, 0] });
  for (const z of [-0.16, 0.16]) wheel(b, -0.1, 0.11, z, 0.11, PAL.flamingo, PAL.bone, 8);
  b.add(rod([0.17, 0.13, 0], [0.17, 0, 0], 0.02, 4), PAL.plum); for (const z of [-0.1, 0.1]) b.add(rod([0.2, 0.27, z], [0.36, 0.33, z], 0.011, 4), STEEL); b.add(rod([0.36, 0.33, -0.12], [0.36, 0.33, 0.12], 0.015, 4), PAL.flamingo);
  b.add(lathe([[0.03, 0], [0.026, 0.16]], 6), PAL.flamingo, { p: [-0.06, 0.3, 0] });
  // The bunch does the selling.
  const at = [[0, 0.88, 0, 0.105], [0.17, 0.8, 0.07, 0.1], [-0.16, 0.81, 0.06, 0.1], [0.02, 0.78, 0.19, 0.1], [-0.02, 0.8, -0.18, 0.1], [0.19, 0.68, -0.1, 0.095], [-0.2, 0.67, -0.08, 0.095], [0.13, 0.64, 0.2, 0.09], [-0.12, 0.63, 0.2, 0.09], [0.06, 0.65, -0.02, 0.09]], cols = [PAL.flamingo, PAL.citron, PAL.lagoon, PAL.chalk, PAL.clay, '#F58BAA', PAL.sky, PAL.lagoon, PAL.flamingo, PAL.citron];
  at.forEach(([x, y, z, r], i) => { b.add(balloonShape(r), cols[i], { p: [x - 0.06, y, z], r: [z * 0.9, 0, -x * 0.9] }); });
  many(b, at.map(([x, y, z, r]) => rod([-0.06, 0.44, 0], [x * 0.86 - 0.06, y - r * 1.1, z * 0.86], 0.0035, 3)), PAL.plum);
};

/** Carousel mounts: our own menagerie, folded from about fifty triangles each. All face +x with the pole through the saddle. */
type Mount = (k: Kit) => void;
const legs = (k: Kit, c: string, h: number, spread: number, y: number, r = 0.012) => many(k, [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, s], i) => pipe([[a * spread, y, s * 0.03], [a * (spread + (i % 2 ? 0.045 : 0.02)), y - h * 0.5, s * 0.032], [a * spread + (i % 2 ? 0.02 : 0.045), y - h, s * 0.032]], [r * 1.5, r, r * 0.8], 3)), c);
const saddle = (k: Kit, y: number, c: string, r = 0.062) => k.add(lathe([[r, -0.03], [r * 1.08, 0.022]], 7), c, { p: [0, y, 0], r: [0, 0, 0], s: [0.85, 1, 0.95] });
const barrel = (l: number, r: number) => { const g = lathe([[0, -l / 2], [r * 0.8, -l * 0.36], [r, 0], [r * 0.85, l * 0.34], [0, l / 2]], 6); g.rotateZ(-Math.PI / 2); return g; };
const MOUNTS: Mount[] = [
  k => { k.add(barrel(0.3, 0.056), PAL.chalk); legs(k, PAL.chalk, 0.15, 0.09, -0.02); k.add(pipe([[0.11, 0.02, 0], [0.17, 0.13, 0], [0.23, 0.12, 0], [0.265, 0.09, 0]], [0.045, 0.032, 0.03, 0.015], 5), PAL.chalk); k.add(rod([0.19, 0.15, 0], [0.24, 0.27, 0], 0.012, 4, 0.001), PAL.citron); k.sheet([[[0.17, 0.17, 0], [0.1, 0.15, 0], [0.07, 0.03, 0], [0.12, 0.03, 0]], [[-0.14, 0.03, 0], [-0.22, 0.02, 0], [-0.2, -0.09, 0]]], PAL.flamingo); saddle(k, 0.02, PAL.lagoon); },
  k => { k.add(barrel(0.27, 0.052), PAL.citron); legs(k, PAL.citron, 0.17, 0.08, -0.02); k.add(pipe([[0.1, 0.02, 0], [0.16, 0.2, 0], [0.18, 0.28, 0], [0.24, 0.26, 0]], [0.04, 0.022, 0.022, 0.012], 5), PAL.citron); k.sheet([[[0.17, 0.3, 0.012], [0.165, 0.34, 0.012], [0.18, 0.3, 0.012]]], PAL.plum); for (const [x, y] of [[0.05, 0.03], [-0.07, 0.02], [0.13, 0.12]]) decal(k, circle(0.018, 0, 0, 5), PAL.clayDark, { p: [x, y, 0.046], r: [-0.4, 0, 0] }); saddle(k, 0.02, PAL.flamingo); },
  k => { k.add(barrel(0.29, 0.06), PAL.clay); legs(k, PAL.clay, 0.13, 0.09, -0.02, 0.015); k.add(lathe([[0.03, -0.03], [0.095, -0.01], [0.09, 0.03], [0.03, 0.05]], 8, { rib: 0.2 }), PAL.clayDark, { p: [0.14, 0.07, 0], r: [0, 0, -1.3] }); k.add(orb(0.05, 6, 4), PAL.clay, { p: [0.175, 0.03, 0] }); k.add(pipe([[-0.13, 0.02, 0], [-0.21, 0.06, 0], [-0.23, 0.14, 0]], [0.014, 0.01, 0.022], 4), PAL.clayDark); saddle(k, 0.02, PAL.sky); },
  k => { k.add(barrel(0.2, 0.075), '#E9A9B8', { p: [0, 0.02, 0] }); many(k, [rod([0.01, -0.04, 0.025], [0.02, -0.2, 0.03], 0.011, 3), rod([-0.01, -0.04, -0.025], [-0.04, -0.2, -0.03], 0.011, 3)], PAL.plum); k.add(pipe([[0.07, 0.05, 0], [0.13, 0.13, 0], [0.1, 0.21, 0], [0.13, 0.27, 0], [0.17, 0.25, 0]], [0.03, 0.02, 0.017, 0.022, 0.015], 5), '#E9A9B8'); k.add(rod([0.165, 0.25, 0], [0.22, 0.2, 0], 0.014, 4, 0.002), PAL.plum); k.sheet([[[-0.08, 0.05, 0], [-0.2, 0.1, 0.03], [-0.19, 0, -0.02]]], PAL.flamingo); saddle(k, 0.035, PAL.citron, 0.074); },
  k => { k.add(barrel(0.28, 0.054), PAL.chalk); legs(k, PAL.plum, 0.15, 0.09, -0.02); k.add(pipe([[0.1, 0.02, 0], [0.165, 0.13, 0], [0.22, 0.11, 0], [0.255, 0.075, 0]], [0.043, 0.034, 0.03, 0.02], 5), PAL.chalk); for (const x of [-0.1, -0.055, 0.075, 0.11]) k.add(lathe([[0.053, -0.008], [0.055, 0.008]], 6), PAL.plum, { p: [x, 0, 0], r: [0, 0, Math.PI / 2] }); k.sheet([[[0.1, 0.09, 0], [0.12, 0.2, 0], [0.19, 0.18, 0], [0.16, 0.13, 0]]], PAL.plum); saddle(k, 0.02, PAL.citron); },
  k => { k.add(lathe([[0.135, -0.05], [0.13, 0], [0.085, 0.065], [0, 0.085]], 8), PAL.moss); k.add(lathe([[0.14, -0.055], [0.14, -0.035]], 8), PAL.citron); many(k, [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, s]) => rod([a * 0.08, -0.04, s * 0.07], [a * 0.11, -0.13, s * 0.09], 0.028, 4, 0.024)), '#A8B878'); k.add(pipe([[0.11, -0.03, 0], [0.18, 0.02, 0], [0.24, 0.03, 0]], [0.03, 0.03, 0.02], 5), '#A8B878'); saddle(k, 0.07, PAL.flamingo, 0.06); },
  k => { k.add(barrel(0.26, 0.062), '#B7A27E'); legs(k, '#B7A27E', 0.12, 0.07, -0.02, 0.014); k.add(orb(0.05, 6, 4), '#B7A27E', { p: [0.14, 0.03, 0] }); for (const s of [-1, 1]) k.add(pipe([[0.13, 0.11, s * 0.02], [0.11, 0.2, s * 0.035], [0.06, 0.26, s * 0.04]], [0.012, 0.02, 0.002], 4), '#CDBB98'); k.add(orb(0.03, 5, 3), PAL.chalk, { p: [-0.14, 0, 0] }); saddle(k, 0.02, PAL.lagoon); },
  k => { k.add(pipe([[0.1, 0.17, 0], [0.03, 0.22, 0], [-0.03, 0.14, 0], [0.01, 0.02, 0], [0.02, -0.09, 0], [-0.05, -0.15, 0], [-0.09, -0.1, 0]], [0.012, 0.035, 0.04, 0.066, 0.045, 0.024, 0.008], 6), PAL.lagoon); k.sheet([[[-0.05, 0.1, 0], [-0.13, 0.05, 0], [-0.05, 0, 0]], [[0, 0.24, 0], [0.03, 0.31, 0], [0.05, 0.23, 0]]], PAL.citron); saddle(k, 0.0, PAL.flamingo, 0.066); },
];

const carousel: Build = ({ b, g, s }) => {
  b.add(lathe([[1.49, 0], [1.49, 0.045], [1.36, 0.045], [1.36, 0.09], [0, 0.09]], 20), PAL.bone); b.add(ring(1.372, 1.35, 0.1, 20), PAL.citron);
  const deck = lathe([[1.32, 0.09], [1.32, 0.115], [0, 0.115]], 16); wedges(s, deck, 16, ['#E4CFA8', '#D3B988']);
  wedges(s, lathe([[0.36, 0.11], [0.32, 0.5], [0.36, 1.12]], 12), 12, [PAL.lagoon, PAL.chalk, PAL.flamingo, PAL.chalk]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26; decal(g, DIAMOND.map(([x, y]): V2 => [x * 0.22, y * 0.28]), WARM, { p: [Math.cos(a) * 0.365, 0.62, Math.sin(a) * 0.365], r: [0, Math.PI / 2 - a, 0] }); }
  // Canopy: a pleated disc, creased like a paper fan.
  const n = 16, cone = (y: number, rad: number, up: number) => (i: number): V3 => { const a = (i / (n * 2)) * TAU; return [Math.cos(a) * rad, y + (i % 2 ? up : 0), Math.sin(a) * rad]; }, rim = cone(1.1, 1.46, 0.055), mid = cone(1.27, 0.8, 0.045), top = cone(1.42, 0.26, 0.01), lip = cone(0.99, 1.47, 0.075);
  const sets: V3[][][] = [[], []]; for (let i = 0; i < n * 2; i++) { const c = (i >> 1) % 2; sets[c].push([rim(i), mid(i), mid(i + 1), rim(i + 1)], [mid(i), top(i), top(i + 1), mid(i + 1)]); sets[1 - c].push([lip(i), rim(i), rim(i + 1), lip(i + 1)]); }
  upper(s, sets[0], PAL.flamingo); upper(s, sets[1], PAL.chalk);
  s.add(lathe([[0.27, 0], [0.24, 0.05], [0.16, 0.13], [0, 0.17]], 12), PAL.lagoon, { p: [0, 1.4, 0] }); s.add(rod([0, 1.54, 0], [0, 1.62, 0], 0.014, 4), PAL.citron); starburst(s, 0, 1.62, 0, 0.1, PAL.citron, undefined, 10);
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU; globe(g, Math.cos(a) * 1.475, 1.12, Math.sin(a) * 1.475, 0.024, OPAL, 5, 2); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, R = i % 2 ? 0.98 : 0.86, x = Math.cos(a) * R, z = Math.sin(a) * R, y = 0.34 + (i % 3) * 0.055, m = new Kit(); MOUNTS[i](m); paste(s, m, { p: [x, y, z], r: [0, -a - Math.PI / 2, 0], s: 1.12 }); s.add(rod([x, 0.11, z], [x, 1.2, z], 0.011, 4), PAL.citron); }
};

const infoBooth: Build = ({ b, g }) => {
  b.add(disc(0.48, 0.03, 14), PAL.bone);
  wedges(b, lathe([[0.27, 0.03], [0.3, 0.24]], 12), 12, [PAL.lagoon, PAL.lagoon, PAL.citron]); b.add(lathe([[0.3, 0], [0.35, 0.004], [0.35, 0.026], [0, 0.026]], 14), PAL.chalk, { p: [0, 0.24, 0] });
  b.add(lathe([[0.1, 0.25], [0.075, 0.66]], 8), PAL.chalk);
  b.add(lathe([[0.07, 0], [0.46, 0.055], [0.47, 0.08], [0.2, 0.115], [0, 0.12]], 16), PAL.lagoon, { p: [0, 0.6, 0], top: '#EFD964' });
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; post(b, Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0.26, 0.65, 0.01, STEEL, 4); }
  // The oldest pictogram in the trade: a dot over a stroke. Reads the same from every side.
  b.add(lathe([[0.075, 0], [0.05, 0.1], [0.06, 0.27], [0, 0.275]], 9), PAL.lagoon, { p: [0, 0.71, 0] }); globe(g, 0, 1.08, 0, 0.078, OPAL, 9, 6);
  // Map stand and a rack of leaflets.
  board(b, 0.3, 0.22, PAL.sky, [{ pts: [[-0.4, -0.3], [0, -0.38], [0.1, 0.1], [-0.3, 0.3]], color: PAL.moss }, { pts: [[0.12, -0.3], [0.4, -0.2], [0.36, 0.3], [0.18, 0.2]], color: PAL.citron }, { pts: circle(0.07, 0.02, 0.18, 6), color: PAL.flamingo }], { p: [-0.35, 0.26, 0.34], r: [-0.5, -0.6, 0] }); post(b, -0.35, 0.33, 0.03, 0.22, 0.014, PAL.plum);
  for (let i = 0; i < 4; i++) b.box(0.045, 0.06, 0.012, [PAL.flamingo, PAL.citron, PAL.sky, PAL.clay][i], { p: [0.09 + i * 0.055, 0.3, 0.29 - i * 0.03], r: [-0.3, 0.4, 0] });
};

const educationPavilion: Build = (q) => {
  const { b, g, t } = q, E = 1.47;
  plinth(b, 2.98, 2.98, 0.035, '#EFE6DC');
  for (const [x, z, c, r] of [[-1.18, -1.1, PAL.sky, 0.26], [1.18, 1.18, PAL.citron, 0.24], [0.72, 1.24, PAL.flamingo, 0.13], [1.24, 0.72, PAL.lagoon, 0.16]] as const) b.add(disc(r, 0.004, 12), c, { p: [x, 0.036, z] });
  // Hyperbolic paraboloid: two corners down, two corners up, every line in it straight.
  const y = (x: number, z: number) => 0.86 + 0.7 * (x / E) * (z / E), skin = (u: number, v: number): V3 => { const x = (u - 0.5) * 2 * E, z = (v - 0.5) * 2 * E; return [x, y(x, z), z]; };
  shell(b, skin, 8, 8, 0.055, i => (i % 2 ? '#F4EFE5' : '#A9D3D6'), PAL.flamingo, PAL.lagoon);
  for (const s of [1, -1]) { b.add(lathe([[0.17, 0], [0.07, 0.16]], 6), PAL.concrete, { p: [s * 1.36, 0, -s * 1.36] }); b.add(rod([s * 1.15, 0.02, -s * 1.42], [s * 1.38, 0.2, -s * 1.38], 0.035, 4), PAL.concreteDark); b.add(rod([s * 1.42, 0.02, -s * 1.15], [s * 1.38, 0.2, -s * 1.38], 0.035, 4), PAL.concreteDark); }
  // Glass follows the roof all the way round.
  const R = 0.98, steps = 5, pane: V3[][] = [], bars = [];
  for (let side = 0; side < 4; side++) for (let i = 0; i < steps; i++) {
    const at = (j: number): [number, number] => { let a = -R + (j / steps) * 2 * R, c = R; for (let k = 0; k < side; k++) [a, c] = [c, -a]; return [a, c]; }, [x0, z0] = at(i), [x1, z1] = at(i + 1);
    if (!(side === 0 && i === 3)) pane.push([[x0, 0.03, z0], [x1, 0.03, z1], [x1, y(x1, z1) - 0.05, z1], [x0, y(x0, z0) - 0.05, z0]]);
    bars.push(rod([x0, 0.03, z0], [x0, y(x0, z0) - 0.04, z0], 0.013, 4)); if (i % 2 === 0) bars.push(rod([x0, 0.32, z0], [x1, 0.32, z1], 0.008, 3));
  }
  t.sheet(pane, '#CFEAEA'); many(b, bars, PAL.plum);
  // Something worth coming in for: a skull on a plinth, a spiral shell, a globe.
  b.add(lathe([[0.2, 0], [0.16, 0.2], [0, 0.2]], 8), PAL.lagoon, { p: [-0.38, 0.03, 0.34] }); facet(b, lathe([[0, -0.1], [0.12, -0.02], [0.13, 0.08], [0.07, 0.17], [0, 0.18]], 8), ['#FFFFFF', '#F1EADB', '#CFC4AE'], { p: [-0.4, 0.36, 0.34], r: [0, 0, -0.5], s: [1.2, 1, 0.9] }); b.box(0.2, 0.035, 0.1, '#F1EADB', { p: [-0.28, 0.27, 0.34], r: [0, 0, -0.2] }); for (const s of [-1, 1]) { b.add(orb(0.03, 5, 3), DARK, { p: [-0.31, 0.38, 0.34 + s * 0.08] }); b.add(pipe([[-0.42, 0.5, 0.34 + s * 0.05], [-0.4, 0.62, 0.34 + s * 0.16], [-0.3, 0.72, 0.34 + s * 0.16]], [0.03, 0.022, 0.002], 5), '#D9CDB4'); }
  b.add(lathe([[0.14, 0], [0.1, 0.16], [0, 0.16]], 8), PAL.citron, { p: [0.45, 0.03, -0.3] }); b.add(orb(0.15, 9, 5), PAL.sky, { p: [0.45, 0.22, -0.3] }); b.add(hoop(0.18, 0.18, 0.01, 14, 3), PAL.citron, { p: [0.45, 0.37, -0.3], r: [0, 0.4, 0.4] });
  for (const [x, z, h] of [[0.45, 0.3, 0.2], [-0.4, -0.45, 0.16]]) { b.box(0.44, h, 0.18, PAL.flamingo, { p: [x, 0.03 + h / 2, z], r: [0, 0.5, 0] }); lit(g, 0.36, 0.1, { p: [x, 0.036 + h, z], r: [-Math.PI / 2, 0, 0.5] }); }
  globe(g, 0, 0.6, 0, 0.09, OPAL, 8, 5); post(b, 0, 0, 0.66, 0.82, 0.006, PAL.plum, 3);
};

/** Tier layout, shared with the crowd so people sit on the seats that are drawn. */
export const TIERS = { cx: 0, cz: 0.92, r0: 0.98, step: 0.29, rise: 0.115, n: 5, span: [1.2, 1.15, 1.08, 1.0, 0.92] };
const amphitheater: Build = ({ b, g }) => {
  plinth(b, 3.98, 2.98, 0.03, '#E4DDCF');
  const T = TIERS, seg = 9, seats: V3[][][] = [[], []], risers: V3[][] = [], ends: V3[][] = [];
  for (let i = 0; i < T.n; i++) {
    const r0 = T.r0 + i * T.step, r1 = r0 + T.step, y0 = 0.03 + i * T.rise, y1 = y0 + T.rise, span = T.span[i], P = (r: number, y: number, a: number): V3 => [Math.max(-1.97, Math.min(1.97, T.cx + Math.sin(a) * r)), y, Math.max(-1.47, T.cz - Math.cos(a) * r)];
    for (let j = 0; j < seg; j++) {
      const a = -span + (j / seg) * 2 * span, c = -span + ((j + 1) / seg) * 2 * span, aisle = j === 4;
      if (aisle) { risers.push([P(r0, 0.03, a), P(r0, 0.03, c), P(r0, y1 - T.rise * 0.5, c), P(r0, y1 - T.rise * 0.5, a)], [P(r0, y1 - T.rise * 0.5, a), P(r0, y1 - T.rise * 0.5, c), P(r1, y1 - T.rise * 0.5, c), P(r1, y1 - T.rise * 0.5, a)], [P(r0 + T.step * 0.5, y1 - T.rise * 0.5, a), P(r0 + T.step * 0.5, y1 - T.rise * 0.5, c), P(r0 + T.step * 0.5, y1, c), P(r0 + T.step * 0.5, y1, a)], [P(r0 + T.step * 0.5, y1, a), P(r0 + T.step * 0.5, y1, c), P(r1, y1, c), P(r1, y1, a)]); continue; }
      risers.push([P(r0, 0.03, a), P(r0, 0.03, c), P(r0, y1, c), P(r0, y1, a)]);
      seats[(i + (j > 4 ? 1 : 0)) % 2].push([P(r0, y1 + 0.004, a), P(r0, y1 + 0.004, c), P(r0 + T.step * 0.62, y1 + 0.004, c), P(r0 + T.step * 0.62, y1 + 0.004, a)]);
      risers.push([P(r0 + T.step * 0.62, y1, a), P(r0 + T.step * 0.62, y1, c), P(r1, y1, c), P(r1, y1, a)]);
      if (i === T.n - 1) risers.push([P(r1, y1 + 0.1, a), P(r1, y1 + 0.1, c), P(r1, 0, c), P(r1, 0, a)].reverse() as V3[], [P(r1 - 0.03, y1, a), P(r1 - 0.03, y1, c), P(r1 - 0.03, y1 + 0.1, c), P(r1 - 0.03, y1 + 0.1, a)]);
    }
    ends.push([P(r0, 0.03, -span), P(r0, y1, -span), P(r1, y1, -span), P(r1, 0.03, -span)], [P(r0, 0.03, span), P(r1, 0.03, span), P(r1, y1, span), P(r0, y1, span)]);
  }
  b.sheet(risers, PAL.concrete); b.sheet(ends, PAL.lagoon); b.sheet(seats[0], PAL.lagoon); b.sheet(seats[1], PAL.citron);
  // Stage: a disc, a lectern, a perch for the speaker's colleague.
  b.add(lathe([[0.6, 0], [0.6, 0.07], [0.56, 0.085], [0, 0.085]], 16), PAL.flamingo, { p: [0, 0.03, 0.86], top: PAL.chalk });
  b.slab([[-0.07, 0], [0.07, 0], [0.1, 0.2], [-0.1, 0.24]], 0.09, PAL.lagoon, { p: [-0.24, 0.11, 0.98], r: [0, 0.2, 0] }); b.add(rod([-0.24, 0.32, 0.95], [-0.24, 0.39, 0.9], 0.006, 3), PAL.plum); b.add(orb(0.018, 5, 3), PAL.plum, { p: [-0.24, 0.38, 0.9] });
  post(b, 0.2, 0.86, 0.11, 0.42, 0.014, PAL.timberDark); b.add(rod([0.06, 0.42, 0.86], [0.34, 0.42, 0.86], 0.014, 5), PAL.timberDark);
  // Two raking masts carry the lights.
  for (const s of [-1, 1]) { b.add(rod([s * 1.72, 0.02, 1.2], [s * 1.52, 0.84, 1.02], 0.026, 5, 0.014), PAL.plum); b.add(rod([s * 1.52, 0.83, 1.02], [s * 1.2, 0.78, 0.98], 0.012, 4), PAL.plum); [0, 0.5, 1].forEach(u => globe(g, s * (1.52 - 0.32 * u), 0.84 - 0.05 * u - (u ? 0.05 : -0.02), 1.02 - 0.04 * u, 0.045, OPAL, 6, 4)); b.sheet([[[s * 1.68, 0.18, 1.17], [s * 1.55, 0.72, 1.05], [s * 1.28, 0.3, 1.1]]], s < 0 ? PAL.flamingo : PAL.citron); }
};

const viewingBlind: Build = ({ b }) => {
  const wood = ['#6F5140', '#5E4436'], x0 = 0.94, D = 0.4;
  // Boards on edge, a slot at eye height, and nothing else to look at from outside.
  for (const [z, h] of [[D, 0.56], [-D, 0.72]] as const) for (let i = 0; i < 14; i++) { const x = -x0 + (i + 0.5) * (2 * x0 / 14), c = wood[i % 2], w = 2 * x0 / 14; if (z > 0 && (i === 10 || i === 11)) continue; b.box(w, 0.28, 0.045, c, { p: [x, 0.14, z] }); b.box(w, h - 0.4, 0.045, c, { p: [x, 0.4 + (h - 0.4) / 2, z] }); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -D + (i + 0.5) * (2 * D / 6), h = 0.72 - (i + 0.5) / 6 * 0.16; b.box(0.045, 0.28, 2 * D / 6, wood[i % 2], { p: [s * x0, 0.14, z] }); b.box(0.045, h - 0.4, 2 * D / 6, wood[i % 2], { p: [s * x0, 0.4 + (h - 0.4) / 2, z] }); }
  b.box(2 * x0 - 0.06, 0.16, 2 * D - 0.06, '#241A28', { p: [0, 0.34, 0] }); b.box(0.27, 0.5, 0.02, '#241A28', { p: [0.537, 0.25, D - 0.03] });
  b.box(2.0, 0.02, 0.09, PAL.timber, { p: [0, 0.285, D + 0.03] }); b.box(2.0, 0.02, 0.09, PAL.timber, { p: [0, 0.285, -D - 0.03] });
  // A baffle wall keeps the light, and the shuffling, out of the doorway.
  for (let i = 0; i < 4; i++) b.box(0.1, 0.5, 0.035, wood[(i + 1) % 2], { p: [0.4 + i * 0.1, 0.25, D + 0.1] });
  shell(b, (u, v) => [(u - 0.5) * 2, 0.83 - v * 0.2, -0.5 + v * 1.0], 1, 1, 0.07, PAL.moss, '#4A382E', PAL.timber);
  const r = seeded(4), tufts: V3[][] = [], pale: V3[][] = [];
  for (let i = 0; i < 54; i++) { const x = (r() - 0.5) * 1.86, z = (r() - 0.5) * 0.88, y = 0.83 - (z + 0.5) * 0.2, a = r() * TAU, h = 0.08 + r() * 0.09, w = 0.04; (i % 4 ? tufts : pale).push([[x - Math.cos(a) * w, y - 0.01, z - Math.sin(a) * w], [x + Math.cos(a) * w, y - 0.01, z + Math.sin(a) * w], [x + Math.sin(a) * 0.05, y + h, z]]); }
  for (const [x, z, q] of [[-0.55, 0.12, 0.2], [0.3, -0.2, 0.26], [0.7, 0.24, 0.15]]) b.add(lathe([[1, 0], [0.7, 0.05], [0, 0.07]], 8, { wob: 0.12, seed: 3 }), PAL.leaf, { p: [x, 0.83 - (z + 0.5) * 0.2 - 0.02, z], s: [q, 0.8, q * 0.7], r: [0.2, 0, 0] });
  b.sheet(tufts, PAL.leaf); b.sheet(pale, '#D8C777');
};

/** Deck height, shared with the crowd renderer. */
export const DECK_Y = 0.8;
const overlookDeck: Build = ({ b, g }) => {
  const Y = DECK_Y;
  for (const [x, z] of [[-0.6, -0.55], [0.6, -0.55], [-0.6, 0.25], [0.6, 0.25]]) { b.add(lathe([[0.12, 0], [0.1, 0.05]], 6), PAL.concrete, { p: [x, 0, z] }); for (const s of [-1, 1]) b.add(rod([x, 0.03, z], [x + s * 0.26, Y - 0.05, z], 0.03, 5, 0.022), PAL.lagoon); }
  for (let i = 0; i < 10; i++) b.box(0.185, 0.05, 1.5, i % 2 ? '#C39366' : '#B28356', { p: [-0.86 + i * 0.191, Y - 0.025, -0.22] }); b.box(1.94, 0.05, 1.54, PAL.plum, { p: [0, Y - 0.075, -0.22] });
  // Rail: slim posts and three panels of colour, open at the stair head.
  const rail = (a: V3, c: V3, n: number, colors: string[]) => { b.add(rod([a[0], Y + 0.27, a[2]], [c[0], Y + 0.27, c[2]], 0.016, 4), PAL.timber); for (let i = 0; i <= n; i++) { const u = i / n; post(b, a[0] + (c[0] - a[0]) * u, a[2] + (c[2] - a[2]) * u, Y, Y + 0.27, 0.01, PAL.plum, 4); if (i < n) { const x = a[0] + (c[0] - a[0]) * (u + 0.5 / n), z = a[2] + (c[2] - a[2]) * (u + 0.5 / n), l = Math.hypot(c[0] - a[0], c[2] - a[2]) / n * 0.8, along = Math.abs(c[0] - a[0]) > 0.1; b.box(along ? l : 0.016, 0.15, along ? 0.016 : l, colors[i % colors.length], { p: [x, Y + 0.12, z] }); } } };
  const C = [PAL.citron, PAL.chalk, PAL.flamingo, PAL.chalk];
  rail([-0.95, 0, -0.95], [0.95, 0, -0.95], 4, C); rail([-0.95, 0, -0.95], [-0.95, 0, 0.5], 3, C.slice(1)); rail([0.95, 0, -0.95], [0.95, 0, 0.5], 3, C); rail([-0.38, 0, 0.5], [0.95, 0, 0.5], 3, C.slice(2));
  // Stair along the front.
  const steps = 9; for (let i = 0; i < steps; i++) { const u = (i + 1) / (steps + 0.4); b.box(0.13, 0.03, 0.34, '#C39366', { p: [0.8 - u * 1.42, Y * u, 0.74] }); }
  for (const z of [0.565, 0.915]) { b.add(rod([0.86, 0.02, z], [-0.62, Y - 0.02, z], 0.022, 4), PAL.plum); b.add(rod([0.8, 0.28, z], [-0.62, Y + 0.25, z], 0.014, 4), PAL.timber); post(b, 0.8, z, 0, 0.3, 0.012, PAL.plum, 4); post(b, -0.62, z, Y - 0.04, Y + 0.26, 0.012, PAL.plum, 4); }
  b.box(0.42, 0.05, 0.5, '#B28356', { p: [-0.74, Y - 0.025, 0.7] }); post(b, -0.92, 0.9, 0, Y, 0.022, PAL.lagoon);
  // Half the deck gets a hat: a tilted disc on one mast.
  post(b, 0.32, -0.42, Y, 1.4, 0.026, PAL.plum, 6); b.add(lathe([[0.06, 0], [0.56, 0.05], [0.57, 0.075], [0, 0.1]], 14), PAL.citron, { p: [0.32, 1.33, -0.42], r: [0.09, 0, -0.1], top: PAL.chalk }); globe(g, 0.32, 1.33, -0.42, 0.045, OPAL, 6, 4);
  // Coin telescope.
  b.add(rod([-0.55, Y, -0.8], [-0.55, Y + 0.24, -0.8], 0.02, 5), PAL.lagoon); b.add(lathe([[0.03, -0.07], [0.035, 0], [0.05, 0.08], [0, 0.08]], 7), PAL.flamingo, { p: [-0.55, Y + 0.28, -0.8], r: [-1.45, 0, 0] });
};

export const VENUES = { entrance, snack_kiosk: snackKiosk, soda_fountain: sodaFountain, ice_cream_cart: iceCreamCart, cafeteria, restroom, first_aid: firstAid, gift_shop: giftShop, balloon_cart: balloonCart, carousel, info_booth: infoBooth, education_pavilion: educationPavilion, amphitheater, viewing_blind: viewingBlind, overlook_deck: overlookDeck } satisfies Record<string, Build>;
