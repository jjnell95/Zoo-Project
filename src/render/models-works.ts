// Behind the scenes, inside the exhibits, and beside the path: service buildings, shelters, enrichment, furniture.
import { Kit, PAL } from './kit.ts';
import { lathe, orb, pipe, rod, bow, hoop, disc, shell, many, upper, decal, facet, needle, rect, circle, seeded, TAU, type Tones, type V2, type V3 } from './models-util.ts';
import { type Build, paste, post, globe, board, lit, glazing, wheel, plinth, wedges, PAW, DROP, DARK, OPAL, WARM, STEEL } from './models-parts.ts';
import { GRANITE, stone } from './models-rocks.ts';

const BARK = ['#A9784C', '#95663F', '#B88A5C'], LOG = '#86603F', HAY = '#DDBB62', ROPE = '#D8BE8C';
/** Upright boards along a wall in the x/y plane, alternating two tones. */
function boards(k: Kit, w: number, h: number, n: number, o: { p: V3; r?: V3 }, tones = BARK, t = 0.035, lean = 0) {
  const g = new Kit(); for (let i = 0; i < n; i++) { const x = (i + 0.5) / n - 0.5, y = h + lean * x; g.box(w / n - 0.004, y, t, tones[i % 2], { p: [x * w, y / 2, 0] }); } paste(k, g, o);
}
const bale = (k: Kit, x: number, y: number, z: number, turn = 0) => { const g = new Kit(); g.box(0.24, 0.13, 0.14, HAY, { p: [0, 0.065, 0] }); for (const s of [-0.06, 0.06]) g.box(0.012, 0.134, 0.144, '#A8823C', { p: [s, 0.065, 0] }); paste(k, g, { p: [x, y, z], r: [0, turn, 0] }); };
const crate = (k: Kit, x: number, y: number, z: number, s: number, turn = 0) => { const g = new Kit(); g.box(0.94, 0.94, 0.94, BARK[1], { p: [0, 0.5, 0] }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(0.14, 1, 0.14, BARK[2], { p: [a * 0.44, 0.5, b * 0.44] }); g.box(1, 0.12, 1, BARK[2], { p: [0, 0.94, 0] }); g.box(1, 0.12, 1, BARK[2], { p: [0, 0.06, 0] }); paste(k, g, { p: [x, y, z], r: [0, turn, 0], s }); };

/* ------------------------------------------------------------------ service */
const keeperStation: Build = (q) => {
  const b = new Kit(), g = new Kit(); plinth(b, 1.98, 0.96, 0.03);
  b.box(1.05, 0.52, 0.62, PAL.clay, { p: [-0.42, 0.29, -0.12] }); boards(b, 1.05, 0.52, 9, { p: [-0.42, 0.03, 0.2] }, [PAL.clay, '#B96A41'], 0.02);
  lit(g, 0.3, 0.17, { p: [-0.68, 0.38, 0.216] }); boards(b, 1.05, 0.52, 9, { p: [-0.42, 0.03, -0.44] }, [PAL.clay, '#B96A41'], 0.02); lit(g, 0.5, 0.13, { p: [-0.42, 0.42, -0.455], r: [0, Math.PI, 0] }); b.box(0.22, 0.42, 0.02, PAL.lagoon, { p: [-0.2, 0.24, 0.216] }); lit(g, 0.36, 0.17, { p: [-0.948, 0.38, -0.12], r: [0, -Math.PI / 2, 0] });
  // Shed roof runs on past the wall to shelter the barrow and the hay.
  shell(b, (u, v) => [-0.98 + u * 1.5, 0.62 + v * 0.1 + u * 0.05, -0.47 + v * 0.93], 5, 1, 0.045, i => (i % 2 ? '#E9E3D6' : '#DCD5C5'), PAL.chalk, PAL.lagoon);
  post(b, 0.44, 0.36, 0.03, 0.72, 0.017, PAL.plum); post(b, 0.44, -0.4, 0.03, 0.65, 0.017, PAL.plum); post(b, -0.9, 0.38, 0.03, 0.66, 0.017, PAL.plum);
  bale(b, 0.28, 0.03, -0.25); bale(b, 0.28, 0.16, -0.25, 0.1); bale(b, 0.27, 0.03, -0.06, 0.2);
  // Feed hopper: the tallest thing here and the reason the keepers are.
  const hx = 0.74, hz = -0.1; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(rod([hx + x * 0.17, 0.03, hz + z * 0.17], [hx + x * 0.13, 0.52, hz + z * 0.13], 0.018, 4), PAL.plum);
  b.add(lathe([[0.035, 0.24], [0.2, 0.5], [0.2, 0.92], [0.05, 1.05], [0.05, 1.09], [0, 1.1]], 12), PAL.lagoon, { p: [hx, 0, hz] }); b.add(lathe([[0.203, 0.62], [0.203, 0.74]], 12), PAL.citron, { p: [hx, 0, hz] }); for (let i = 0; i < 6; i++) b.add(rod([hx - 0.05, 0.5 + i * 0.08, hz + 0.205], [hx + 0.05, 0.5 + i * 0.08, hz + 0.205], 0.007, 3), PAL.chalk);
  // Barrow and long tools.
  wheel(b, 0.26, 0.09, 0.3, 0.06, PAL.plum, PAL.chalk, 7); b.sheet([[[0.16, 0.12, 0.2], [-0.04, 0.14, 0.2], [-0.08, 0.26, 0.16], [0.22, 0.24, 0.16]], [[0.16, 0.12, 0.4], [-0.04, 0.14, 0.4], [-0.08, 0.26, 0.44], [0.22, 0.24, 0.44]], [[0.16, 0.12, 0.2], [0.16, 0.12, 0.4], [0.22, 0.24, 0.44], [0.22, 0.24, 0.16]], [[-0.04, 0.14, 0.2], [-0.04, 0.14, 0.4], [-0.08, 0.26, 0.44], [-0.08, 0.26, 0.16]], [[0.17, 0.2, 0.18], [-0.06, 0.21, 0.18], [-0.06, 0.21, 0.42], [0.17, 0.2, 0.42]]], PAL.moss);
  for (const z of [0.2, 0.4]) { b.add(rod([0.24, 0.1, 0.3 + (z - 0.3) * 0.3], [-0.24, 0.24, z], 0.01, 3), LOG); b.add(rod([-0.05, 0.14, z], [-0.07, 0.03, z], 0.009, 3), PAL.plum); }
  b.add(rod([-0.02, 0.03, 0.26], [0.0, 0.5, 0.21], 0.008, 3), LOG); b.box(0.07, 0.1, 0.012, STEEL, { p: [-0.02, 0.07, 0.256] });
  // Drawn right-handed, built left-handed: the hopper reads better standing clear of the roof.
  paste(q.b, b, { s: [-1, 1, 1] }); paste(q.g, g, { s: [-1, 1, 1] });
};

const vetHospital: Build = (q) => {
  const { b, g } = q; plinth(b, 1.98, 1.98, 0.035);
  b.box(1.7, 0.56, 1.12, PAL.chalk, { p: [0, 0.31, -0.32] }); b.box(1.71, 0.12, 1.13, PAL.sky, { p: [0, 0.09, -0.32] });
  // Three thin vaults, one bay each: ward, surgery, recovery.
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.6; shell(b, (u, v) => { const a = Math.PI * (1 - u); return [x + Math.cos(a) * 0.305, 0.6 + Math.sin(a) * 0.23, -0.94 + v * 1.3]; }, 7, 1, 0.035, i ? '#F1ECE2' : '#BFDDE2', PAL.chalk, PAL.lagoon);
    const arch: V2[] = Array.from({ length: 8 }, (_, j): V2 => [Math.cos((j / 7) * Math.PI) * 0.25, Math.sin((j / 7) * Math.PI) * 0.18]); decal(g, arch, WARM, { p: [x, 0.595, 0.245] }); decal(b, arch, PAL.chalk, { p: [x, 0.595, -0.885], r: [0, Math.PI, 0] });
  }
  for (const x of [-0.6, 0, 0.6]) glazing(q, 0.38, 0.22, 2, { p: [x, 0.4, -0.888], r: [0, Math.PI, 0] }); glazing(q, 0.42, 0.28, 2, { p: [-0.6, 0.36, 0.246] }); glazing(q, 0.42, 0.28, 2, { p: [0.6, 0.36, 0.246] }); for (const s of [-1, 1]) lit(g, 0.7, 0.2, { p: [s * 0.858, 0.38, -0.32], r: [0, s * Math.PI / 2, 0] });
  // A stable door in two halves, wide enough for a patient who will not fold.
  b.box(0.46, 0.5, 0.02, PAL.plum, { p: [0, 0.28, 0.25] }); b.box(0.42, 0.22, 0.025, PAL.lagoon, { p: [0, 0.15, 0.255] }); b.box(0.42, 0.2, 0.025, PAL.lagoon, { p: [0, 0.39, 0.255] }); decal(b, [[-0.19, -0.09], [-0.15, -0.09], [0.19, 0.09], [0.15, 0.09]], PAL.chalk, { p: [0, 0.15, 0.27] });
  b.sheet([[[-0.26, 0.037, 0.26], [0.26, 0.037, 0.26], [0.3, 0.036, 0.96], [-0.3, 0.036, 0.96]]], PAL.citron);
  // Paw on a pylon.
  b.slab([[-0.03, 0], [0.09, 0], [0.05, 0.86], [-0.05, 0.86]], 0.05, PAL.plum, { p: [-0.72, 0.03, 0.72] }); board(b, 0.46, 0.46, PAL.flamingo, PAW(PAL.chalk), { p: [-0.71, 1.07, 0.72] }, 0.05, 1.05);
  // Recovery yard: low rail, straw, water.
  for (const [x, z] of [[0.4, 0.42], [0.4, 0.9], [0.92, 0.9], [0.92, 0.42]]) post(b, x, z, 0.03, 0.3, 0.016, PAL.chalk); for (const y of [0.16, 0.28]) many(b, [rod([0.4, y, 0.42], [0.4, y, 0.9], 0.01, 3), rod([0.4, y, 0.9], [0.92, y, 0.9], 0.01, 3), rod([0.92, y, 0.9], [0.92, y, 0.42], 0.01, 3)], PAL.chalk);
  b.add(disc(0.17, 0.02, 8), HAY, { p: [0.62, 0.035, 0.62] }); b.add(lathe([[0.06, 0], [0.075, 0.05], [0.06, 0.04], [0, 0.04]], 8), PAL.lagoon, { p: [0.82, 0.035, 0.78] });
};

const researchLab: Build = (q) => {
  const { b, g } = q; plinth(b, 1.98, 1.98, 0.035);
  // A curtain-walled box held off the ground on V legs.
  for (const [x, z] of [[-0.62, 0.62], [0.62, 0.62], [-0.62, -0.62], [0.62, -0.62]]) for (const s of [-1, 1]) b.add(rod([x, 0.03, z], [x + s * 0.15, 0.32, z], 0.024, 4), PAL.chalk);
  b.box(0.7, 0.3, 0.7, PAL.lagoon, { p: [0, 0.18, 0] }); lit(g, 0.28, 0.22, { p: [0, 0.17, 0.353] }); b.box(1.72, 0.06, 1.72, PAL.chalk, { p: [0, 0.34, 0] }); b.box(1.6, 0.46, 1.6, '#DDE9E8', { p: [0, 0.6, 0] }); b.box(1.74, 0.05, 1.74, PAL.chalk, { p: [0, 0.855, 0] });
  const pane = [PAL.lagoon, PAL.citron, PAL.sky, PAL.lagoon, PAL.flamingo, PAL.sky, PAL.lagoon];
  for (let side = 0; side < 4; side++) { const g2 = new Kit(), w2 = new Kit(); for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.225; decal(g2, rect(0.2, 0.13, x, -0.13), pane[(i + side * 3) % 7]); decal(w2, rect(0.2, 0.22, x, 0.07), WARM); g2.box(0.014, 0.46, 0.02, PAL.chalk, { p: [x - 0.1125, 0, 0.005] }); } const o = { p: [Math.sin(side * Math.PI / 2) * 0.803, 0.6, Math.cos(side * Math.PI / 2) * 0.803] as V3, r: [0, side * Math.PI / 2, 0] as V3 }; paste(b, g2, o); paste(g, w2, o); }
  // Observatory slot and a model of something very small.
  { const d = new Kit(); wedges(d, lathe([[0.36, 0], [0.36, 0.06], [0.33, 0.2], [0.2, 0.32], [0, 0.36]], 12), 12, [DARK, ...Array(11).fill(PAL.sky)]); paste(b, d, { p: [-0.36, 0.88, -0.36], r: [0, -1.7, 0] }); } b.add(rod([-0.36, 1.06, -0.36], [-0.44, 1.32, -0.04], 0.04, 6, 0.05), PAL.chalk);
  post(b, 0.42, 0.42, 0.88, 1.03, 0.018, PAL.plum); globe(g, 0.42, 1.14, 0.42, 0.055, WARM, 7, 4); for (let i = 0; i < 3; i++) b.add(hoop(0.26, 0.1, 0.011, 16, 3), [PAL.flamingo, PAL.citron, PAL.lagoon][i], { p: [0.42, 1.14, 0.42], r: [0, -Math.PI / 4, i * TAU / 6 + 0.5] });
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 1; b.add(orb(0.025, 5, 3), PAL.plum, { p: [0.42 + Math.cos(a) * 0.17, 1.12 + Math.sin(a) * 0.19, 0.42 + Math.cos(a) * 0.17] }); }
  b.add(rod([0.5, 0.88, -0.5], [0.5, 1.4, -0.5], 0.012, 4, 0.004), PAL.plum); for (let i = 0; i < 4; i++) b.add(rod([0.5 - 0.13 + i * 0.022, 1.06 + i * 0.09, -0.5], [0.5 + 0.13 - i * 0.022, 1.06 + i * 0.09, -0.5], 0.007, 3), PAL.plum);
};

const paleoLab: Build = (q) => {
  const { b, g } = q; plinth(b, 2.98, 1.98, 0.035, '#DDD3C2');
  // Raked concrete at the back, sunk a little, like something that expects to be dug up.
  const S = PAL.concrete; b.slab([[-1.34, 0], [1.34, 0], [1.2, 0.72], [-1.2, 0.72]], 1.15, S, { p: [0, 0.03, -0.36] }); b.slab([[-1.24, 0], [1.24, 0], [1.2, 0.12], [-1.2, 0.12]], 1.22, PAL.clay, { p: [0, 0.7, -0.36] });
  for (let i = 0; i < 9; i++) for (const z of [0.23, -0.95]) b.box(0.05, 0.66, 0.05, PAL.concreteDark, { p: [-1.1 + i * 0.275, 0.36, z] });
  b.box(0.62, 0.56, 0.05, DARK, { p: [-0.55, 0.31, 0.23] }); lit(g, 0.56, 0.5, { p: [-0.55, 0.29, 0.262] }, '#FFCF80'); for (let i = 0; i < 4; i++) b.box(0.62, 0.05, 0.03, PAL.lagoon, { p: [-0.55, 0.42 + i * 0.06, 0.27] }); lit(g, 0.8, 0.14, { p: [0.55, 0.5, 0.262] });
  // The specimen: a spine over the roof ridge, and ribs that are also the porch.
  const bone = '#F3ECDC', X = (t: number) => -1.38 + t * 2.6, Y = (t: number) => 1.05 + Math.sin(t * Math.PI * 0.94 + 0.12) * 0.34, spine = Array.from({ length: 9 }, (_, i): V3 => [X(i / 8), Y(i / 8), -0.1]);
  b.add(pipe(spine, [0.012, 0.03, 0.045, 0.055, 0.06, 0.06, 0.055, 0.045, 0.04], 5), bone); const parts = [];
  for (let i = 1; i < 16; i++) { const t = i / 16, x = X(t), y = Y(t); parts.push(needle([x, y, -0.1], [x - 0.04, y + 0.12 + 0.07 * Math.sin(t * 3.1), -0.1], 0.032)); }
  for (let i = 0; i < 7; i++) { const t = 0.3 + i * 0.075, x = X(t), y = Y(t), w = 0.55 + 0.32 * Math.sin((i / 6) * Math.PI); for (const s of [-1, 1]) parts.push(pipe([[x, y, -0.1], [x - 0.02, y - 0.12, -0.1 + s * w * 0.72], [x - 0.04, y - 0.52, -0.1 + s * w], [x - 0.02, 0.35 + (s < 0 ? 0.36 : 0), -0.1 + s * w * 0.9]], [0.034, 0.034, 0.028, 0.006], 4)); }
  // Skull, looking off the east end.
  const sx = X(1), sy = Y(1); parts.push(pipe([[sx - 0.04, sy, -0.1], [sx + 0.03, sy + 0.12, -0.1], [sx + 0.05, sy + 0.2, -0.1]], [0.04, 0.034, 0.03], 5));
  many(b, parts, bone); const skull = new Kit(); skull.slab([[-0.14, 0.02], [-0.1, 0.17], [0.03, 0.2], [0.24, 0.1], [0.27, 0.01], [0.05, 0.0]], 0.15, bone); skull.slab([[-0.12, -0.02], [0.02, -0.03], [0.24, -0.06], [0.22, -0.09], [0, -0.09]], 0.11, bone); many(skull, Array.from({ length: 6 }, (_, i) => needle([0.06 + i * 0.034, 0.01, 0.055], [0.06 + i * 0.034, -0.04, 0.055], 0.012)), '#FFFFFF'); for (const s of [1, -1]) decal(skull, circle(0.035, -0.02, 0.11, 7), DARK, { p: [0, 0, s * 0.077], r: [0, s > 0 ? 0 : Math.PI, 0] }); paste(b, skull, { p: [sx - 0.02, sy + 0.16, -0.1], r: [0, -0.35, -0.12] });
  // Crates, still labelled only with which way is up.
  crate(b, 0.62, 0.035, 0.72, 0.3, 0.2); crate(b, 0.95, 0.035, 0.68, 0.24, -0.15); crate(b, 0.68, 0.335, 0.72, 0.2, 0.5); decal(b, [[-0.05, 0], [0.05, 0], [0, 0.09]], PAL.flamingo, { p: [0.65, 0.15, 0.872], r: [0, 0.2, 0] });
  b.add(rod([-1.3, 0.03, 0.8], [-1.3, 0.7, 0.8], 0.022, 5), PAL.plum); b.add(lathe([[0, -0.02], [0.19, -0.02], [0.19, 0.02], [0, 0.02]], 14), PAL.citron, { p: [-1.3, 0.82, 0.8], r: [Math.PI / 2, 0, 0] });
  // Ammonite on the sign: a spiral is as old as signs get.
  for (const s of [1, -1]) { const pts: V3[] = Array.from({ length: 15 }, (_, i) => { const a = i * 0.72, R = 0.022 + i * 0.0088; return [-1.3 + Math.cos(a) * R * s, 0.82 + Math.sin(a) * R, 0.8 + s * 0.024]; }); b.add(pipe(pts, pts.map((_, i) => 0.008 + i * 0.0014), 3), PAL.plum); }
};

const filtrationPlant: Build = ({ b, g }) => {
  plinth(b, 1.98, 0.98, 0.035, PAL.concrete);
  const tank = (x: number, z: number, r: number, h: number, c: string, band: string) => { b.add(lathe([[r * 1.06, 0], [r * 1.06, 0.05], [r, 0.05], [r, h * 0.76], [r * 0.7, h * 0.92], [0, h]], 14), c, { p: [x, 0.035, z] }); b.add(lathe([[r * 1.015, 0], [r * 1.015, h * 0.12]], 14), band, { p: [x, 0.035 + h * 0.42, z] }); };
  tank(-0.64, -0.12, 0.29, 0.8, PAL.lagoon, PAL.chalk); tank(0, -0.12, 0.29, 0.8, PAL.sky, PAL.lagoon); tank(0.62, -0.1, 0.27, 1.04, PAL.citron, PAL.plum);
  for (const x of [-0.64, 0]) decal(b, DROP.map(([u, v]): V2 => [u * 0.22, v * 0.22]), x ? PAL.lagoon : PAL.citron, { p: [x, 0.25, 0.187] });
  // One pipe, going through everything, the way a diagram would draw it.
  const P: V3[] = [[-0.94, 0.05, 0.34], [-0.94, 0.16, 0.34], [-0.86, 0.2, 0.34], [0.5, 0.2, 0.34], [0.58, 0.26, 0.32], [0.6, 0.3, 0.12]]; b.add(pipe(P, P.map(() => 0.045), 7), PAL.chalk); for (const x of [-0.64, 0]) { b.add(rod([x, 0.2, 0.34], [x, 0.2, 0.12], 0.04, 6), PAL.chalk); b.add(lathe([[0.062, -0.015], [0.062, 0.015]], 8), PAL.plum, { p: [x - 0.12, 0.2, 0.34], r: [0, 0, Math.PI / 2] }); }
  for (const x of [-0.32, 0.3]) { b.add(rod([x, 0.2, 0.34], [x, 0.34, 0.34], 0.012, 4), PAL.plum); b.add(hoop(0.075, 0.075, 0.015, 9, 4), PAL.flamingo, { p: [x, 0.35, 0.34], r: [Math.PI / 2, 0, 0] }); many(b, [rod([x - 0.07, 0.35, 0.34], [x + 0.07, 0.35, 0.34], 0.008, 3), rod([x, 0.35, 0.27], [x, 0.35, 0.41], 0.008, 3)], PAL.flamingo); }
  b.add(pipe([[-0.64, 0.8, -0.12], [-0.64, 0.92, -0.12], [-0.56, 0.96, -0.12], [-0.08, 0.96, -0.12], [0, 0.92, -0.12], [0, 0.8, -0.12]], Array(6).fill(0.034), 6), PAL.chalk);
  globe(g, 0.86, 0.46, 0.34, 0.05); post(b, 0.86, 0.34, 0.03, 0.42, 0.012, PAL.plum); b.box(0.16, 0.2, 0.06, PAL.bone, { p: [0.86, 0.24, 0.31] }); decal(b, circle(0.045, 0, 0, 9), PAL.flamingo, { p: [0.86, 0.27, 0.343] });
};

/* ------------------------------------------------------------------ shelter */
const leanTo: Build = ({ b }) => {
  for (const [x, z, h] of [[-0.9, 0.36, 0.84], [0, 0.36, 0.84], [0.9, 0.36, 0.84], [-0.9, -0.4, 0.58], [0.9, -0.4, 0.58]]) b.add(rod([x, 0, z], [x, h, z], 0.035, 6, 0.03), LOG);
  boards(b, 1.84, 0.54, 13, { p: [0, 0, -0.42] }); boards(b, 0.76, 0.66, 6, { p: [-0.91, 0, -0.03], r: [0, Math.PI / 2, 0] }, BARK, 0.03, -0.2); boards(b, 0.76, 0.66, 6, { p: [0.91, 0, -0.03], r: [0, -Math.PI / 2, 0] }, BARK, 0.03, 0.2);
  b.add(rod([-0.98, 0.83, 0.36], [0.98, 0.83, 0.36], 0.028, 5), LOG);
  // Shakes in three courses, each lapped over the last.
  for (let i = 0; i < 3; i++) { const v0 = i / 3, y = (v: number) => 0.6 + v * 0.27 + (2 - i) * 0.006; shell(b, (u, v) => [(u - 0.5) * 1.98, y(v0 + v * 0.36) + (Math.round(u * 11) % 2) * 0.008, -0.49 + (v0 + v * 0.36) * 0.98], 11, 1, 0.03, j => ['#8E7B66', '#7E6C59', '#9A8871'][(j + i) % 3], '#5C4A3C', '#6E5C4B'); }
  // Hay rack and bedding.
  b.sheet([[[-0.6, 0.2, -0.36], [0.6, 0.2, -0.36], [0.6, 0.38, -0.2], [-0.6, 0.38, -0.2]]], HAY); many(b, Array.from({ length: 9 }, (_, i) => rod([-0.6 + i * 0.15, 0.18, -0.35], [-0.6 + i * 0.15, 0.4, -0.18], 0.009, 3)), LOG); b.add(lathe([[1, 0], [0.7, 0.04], [0, 0.05]], 10, { flat: true, wob: 0.1, seed: 5 }), HAY, { p: [0.1, 0, 0.02], s: [0.74, 1, 0.3] });
};

const rockDen: Build = ({ b }) => {
  const T: Tones = GRANITE, rocks: [number, number, number, number, number, number][] = [[-0.68, 0.26, 0.26, 0.5, 0.3, 1], [0.68, 0.28, 0.27, 0.54, 0.34, 2], [-0.6, -0.4, 0.38, 0.74, 0.42, 3], [0.55, -0.44, 0.42, 0.8, 0.42, 4], [0, -0.62, 0.44, 0.66, 0.34, 5], [0.86, -0.06, 0.13, 0.26, 0.16, 6], [-0.84, 0.76, 0.13, 0.2, 0.12, 7], [0.42, 0.8, 0.1, 0.13, 0.09, 8]];
  for (const [x, z, rx, h, rz, s] of rocks) facet(b, stone(s, 7, 0.11), T, { p: [x, 0, z], s: [rx, h, rz], r: [0, s * 1.3, 0] }, 0.14, 0.5, 0.05);
  // Lintel: one long slab, laid by crane and dressed to look like luck.
  facet(b, lathe([[0.9, 0], [1, 0.4], [0.86, 1], [0, 1.1]], 9, { wob: 0.08, seed: 9 }), T, { p: [0.02, 0.5, 0.1], s: [0.82, 0.21, 0.6], r: [0.05, 0.1, 0.03] }, 0.12, 0.5, 0.05); facet(b, stone(12, 7, 0.1), T, { p: [-0.12, 0.62, -0.32], s: [0.55, 0.38, 0.42] }, 0.14, 0.5, 0.05);
  b.sheet([[[-0.5, 0, 0.42], [0.48, 0, 0.42], [0.42, 0.5, 0.4], [-0.44, 0.5, 0.4]]], '#1F1823'); b.box(0.94, 0.5, 0.6, '#1F1823', { p: [0, 0.25, 0.1] });
  b.add(lathe([[1, 0], [0.8, 0.02], [0, 0.03]], 10, { flat: true, wob: 0.14, seed: 2 }), '#CDB78C', { p: [0, 0, 0.62], s: [0.48, 1, 0.3] });
  for (const [x, y, z, s] of [[-0.3, 0.9, -0.3, 0.26], [0.38, 0.7, 0.14, 0.2], [-0.68, 0.49, 0.26, 0.12]]) b.add(lathe([[1, 0], [0.7, 0.16], [0, 0.22]], 7, { flat: true, wob: 0.16, seed: s * 100 }), PAL.moss, { p: [x, y, z], s: [s, 0.3, s * 0.7] });
  many(b, Array.from({ length: 12 }, (_, i) => { const a = i * 2.4, r = i < 6 ? 0.1 : 0.08, [x, y, z] = i < 6 ? [-0.3, 0.93, -0.3] : [0.42, 0.72, 0.12]; return needle([x + Math.cos(a) * r * 0.5, y, z + Math.sin(a) * r * 0.5], [x + Math.cos(a) * r * 1.6, y + 0.13, z + Math.sin(a) * r * 1.6], 0.012); }), PAL.leaf);
};

const heatedHouse: Build = (q) => {
  const { b, g } = q; b.box(1.86, 0.07, 1.6, PAL.rock, { p: [0, 0.035, -0.12] });
  for (const [w, x, z, r] of [[1.7, 0, 0.58, 0], [1.7, 0, -0.82, 0], [1.4, -0.85, -0.12, 1], [1.4, 0.85, -0.12, 1]]) for (let i = 0; i < 4; i++) b.box(w, 0.125, 0.06, BARK[i % 2], { p: [x, 0.13 + i * 0.13, z], r: [0, r * Math.PI / 2, 0] });
  b.box(1.66, 0.5, 1.36, '#5E4436', { p: [0, 0.3, -0.12] });
  // Two monopitch roofs that miss each other, with a strip of light in the gap.
  shell(b, (u, v) => [(u - 0.5) * 1.94, 0.94 - v * 0.3, -0.2 + v * 1.0], 7, 1, 0.055, i => (i % 2 ? '#C28A5C' : '#B47C50'), PAL.timberDark, PAL.timber); shell(b, (u, v) => [(u - 0.5) * 1.94, 0.62 + v * 0.16, -0.99 + v * 0.82], 7, 1, 0.05, i => (i % 2 ? '#C28A5C' : '#B47C50'), PAL.timberDark, PAL.timber);
  lit(g, 1.7, 0.15, { p: [0, 0.83, -0.188], r: [0, Math.PI, 0] }); for (const s of [-1, 1]) { b.sheet([[[s * 0.87, 0.58, -0.8], [s * 0.87, 0.58, 0.56], [s * 0.87, 0.65, 0.56], [s * 0.87, 0.87, -0.19], [s * 0.87, 0.7, -0.2], [s * 0.87, 0.59, -0.8]]], BARK[1]); }
  // Doorway with hide flaps, and the reason to go through it.
  b.box(0.7, 0.54, 0.05, DARK, { p: [0, 0.32, 0.6] }); lit(g, 0.6, 0.46, { p: [0, 0.3, 0.63] }, '#FFB65C'); for (let i = 0; i < 5; i++) if (i !== 2) b.box(0.1, 0.4, 0.02, '#8A5A3C', { p: [-0.24 + i * 0.12, 0.34, 0.645], r: [0.05 * (i - 2), 0, 0.04 * (i - 2)] }); b.box(0.84, 0.07, 0.1, LOG, { p: [0, 0.6, 0.62] }); b.sheet([[[-0.3, 0.072, 0.68], [0.3, 0.072, 0.68], [0.36, 0.005, 0.97], [-0.36, 0.005, 0.97]]], PAL.rock);
  for (const s of [-1, 1]) { lit(g, 0.26, 0.13, { p: [s * 0.6, 0.42, 0.613] }); lit(g, 0.3, 0.11, { p: [s * 0.42, 0.42, -0.853], r: [0, Math.PI, 0] }); }
  // Steam pipe.
  b.add(pipe([[0.62, 0.6, -0.6], [0.62, 1.0, -0.6], [0.62, 1.1, -0.6]], [0.06, 0.06, 0.06], 8), '#B87C52'); b.add(lathe([[0.1, 0], [0.02, 0.07], [0, 0.07]], 8), PAL.plum, { p: [0.62, 1.12, -0.6] }); b.add(pipe([[0.88, 0.1, 0.3], [0.96, 0.14, 0.3], [0.96, 0.44, 0.3], [0.96, 0.5, 0.2], [0.96, 0.5, -0.5], [0.88, 0.5, -0.6]], Array(6).fill(0.03), 5), '#B87C52');
};

const nestPlatform: Build = ({ b }) => {
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(bow([x * 0.36, 0, z * 0.36], [x * 0.24, 1.08, z * 0.24], 0.036, 0.024, [0, 0, 0], 5), LOG);
  many(b, [rod([-0.33, 0.3, 0.33], [0.29, 0.62, 0.29], 0.016, 4), rod([0.33, 0.3, 0.33], [0.29, 0.62, -0.29], 0.016, 4), rod([0.33, 0.3, -0.33], [-0.29, 0.62, -0.29], 0.016, 4), rod([-0.33, 0.3, -0.33], [-0.29, 0.62, 0.29], 0.016, 4)], '#74543A');
  for (let i = 0; i < 6; i++) b.box(0.125, 0.035, 0.8, BARK[i % 2], { p: [-0.33 + i * 0.132, 0.7, 0] });
  // The nest: a coil of sticks with a soft middle.
  b.add(lathe([[0.2, 0], [0.31, 0.05], [0.29, 0.13], [0.2, 0.12], [0.12, 0.05], [0, 0.045]], 11, { wob: 0.06, seed: 3, stagger: true }), '#9B7A4E', { p: [0, 0.715, 0] }); b.add(disc(0.18, 0.004, 9), HAY, { p: [0, 0.77, 0] }); many(b, Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, c = Math.cos(a), s = Math.sin(a); return needle([c * 0.27 - s * 0.1, 0.76 + (i % 3) * 0.03, s * 0.27 + c * 0.1], [c * 0.33 + s * 0.14, 0.79 + (i % 3) * 0.03, s * 0.33 - c * 0.14], 0.012); }), '#7A5C38');
  // Thatch hat in two skirts, and a pole to climb.
  b.add(lathe([[0.45, 0], [0.24, 0.17], [0, 0.17]], 10, { wob: 0.05, seed: 2 }), '#C9A65A', { p: [0, 1.05, 0] }); b.add(lathe([[0.28, 0], [0, 0.23]], 10, { wob: 0.05, seed: 4 }), '#DDBB6C', { p: [0, 1.17, 0] }); b.add(disc(0.42, 0.005, 10), '#6B4E34', { p: [0, 1.05, 0], r: [Math.PI, 0, 0] });
  b.add(rod([0.47, 0, 0.1], [0.36, 0.76, 0.06], 0.03, 5, 0.024), LOG); many(b, Array.from({ length: 6 }, (_, i) => rod([0.46 - i * 0.015, 0.1 + i * 0.11, 0.04], [0.46 - i * 0.015, 0.1 + i * 0.11, 0.15], 0.012, 3)), '#74543A');
};

const greatBarn: Build = (q) => {
  const { b, g } = q; b.box(3.9, 0.06, 2.8, PAL.rock, { p: [0, 0.03, -0.05] });
  // Laminated timber bents, five of them, carry a roof that is mostly slope.
  const H = 2.1, eave = 0.95, half = 1.93, zs = [-1.42, -0.73, -0.04, 0.65, 1.34];
  for (const z of zs) for (const s of [-1, 1]) b.add(pipe([[s * 1.72, 0.03, z], [s * 1.7, 0.7, z], [s * 1.45, 1.16, z], [0, H - 0.1, z]], [0.055, 0.06, 0.06, 0.045], 4), '#C08A55');
  for (const s of [-1, 1]) {
    boards(b, 2.7, 0.92, 15, { p: [s * 1.66, 0.05, -0.04], r: [0, s * Math.PI / 2, 0] }, ['#8C5A3E', '#7D4F37'], 0.04); lit(g, 2.6, 0.12, { p: [s * 1.66, 1.03, -0.04], r: [0, s * Math.PI / 2, 0] });
    shell(b, (u, v) => { const t = s < 0 ? u : 1 - u; return [s * half * (1 - t), eave + (H - eave) * t ** 0.92, -1.49 + v * 2.98]; }, 4, 9, 0.06, (i, j) => ['#6F8F7C', '#64836F', '#7A9A86'][(i + j * 2) % 3], '#5A4435', '#C08A55');
  }
  // Gables: boards either side of a door fit for a neck.
  const roofY = (x: number) => eave + (H - eave) * (1 - Math.abs(x) / half) ** 0.92 - 0.08;
  for (const z of [1.3, -1.38]) for (let i = 0; i < 14; i++) { const x = -1.6 + (i + 0.5) * (3.2 / 14), h = roofY(x), door = z > 0 && Math.abs(x) < 0.68; if (door) { if (h > 1.62) b.box(3.2 / 14, h - 1.62, 0.04, i % 2 ? '#8C5A3E' : '#7D4F37', { p: [x, 1.62 + (h - 1.62) / 2, z] }); } else b.box(3.2 / 14, h - 0.05, 0.04, i % 2 ? '#8C5A3E' : '#7D4F37', { p: [x, 0.05 + (h - 0.05) / 2, z] }); }
  b.box(1.36, 1.56, 0.03, '#2A1E27', { p: [0, 0.83, 1.18] }); lit(g, 1.3, 1.3, { p: [0, 0.72, 1.2] }, '#C98142');
  for (const s of [-1, 1]) { b.box(0.05, 1.6, 0.07, PAL.bone, { p: [s * 0.7, 0.84, 1.33] }); b.slab([[-0.17, 0], [0.17, 0], [0.17, s < 0 ? 1.5 : 1.3], [-0.17, s < 0 ? 1.3 : 1.5]], 0.045, PAL.lagoon, { p: [s * 0.91, 0.07, 1.38] }); b.add(rod([s * 0.77, 0.12, 1.41], [s * 1.05, 1.3, 1.41], 0.018, 3), PAL.bone); b.add(rod([s * 1.05, 0.12, 1.41], [s * 0.77, 1.3, 1.41], 0.018, 3), PAL.bone); }
  // Ridge vents, bedding, and hay by the ton.
  for (const z of [-0.9, 0, 0.9]) { b.box(0.24, 0.13, 0.34, PAL.bone, { p: [0, H - 0.01, z] }); b.slab([[-0.2, 0], [0.2, 0], [0, 0.09]], 0.44, PAL.lagoon, { p: [0, H + 0.02, z] }); }
  b.add(lathe([[1, 0], [0.7, 0.03], [0, 0.04]], 10, { flat: true, wob: 0.12, seed: 5 }), HAY, { p: [0, 0.05, 1.18], s: [0.62, 1, 0.24] }); bale(b, 1.5, 0.06, 1.42, 0.2); bale(b, 1.5, 0.19, 1.42, -0.1); bale(b, -1.45, 0.06, 1.42, 0.1);
};

/* ------------------------------------------------------------------ enrichment */
const climbingFrame: Build = ({ b }) => {
  const P: [number, number, number, number, number][] = [[-0.7, -0.6, 1.56, 0.05, 0.04], [0.62, -0.68, 1.3, -0.04, 0.05], [0.72, 0.6, 1.0, -0.05, -0.04], [-0.66, 0.62, 1.12, 0.06, -0.05], [0.02, 0, 1.44, 0.02, 0]], at = (i: number, y: number): V3 => { const [x, z, h, a, c] = P[i]; return [x + a * (y / h), y, z + c * (y / h)]; };
  P.forEach(([, , h], i) => { b.add(rod(at(i, 0), at(i, h), 0.045, 6, 0.035), LOG); b.add(disc(0.036, 0.006, 6), '#D9B98C', { p: at(i, h) }); });
  const deck = (i: number, y: number, r: number) => { const p = at(i, y); b.add(lathe([[0, -0.05], [r, -0.03], [r, 0.02], [0, 0.02]], 8), BARK[i % 3], { p, top: '#CDA06B' }); };
  deck(0, 1.3, 0.24); deck(1, 0.9, 0.24); deck(2, 0.62, 0.27); deck(3, 0.84, 0.22); deck(4, 1.12, 0.2);
  // Ropes with real slack, and a net.
  const rope = (i: number, y: number, j: number, y2: number, sag: number) => bow(at(i, y), at(j, y2), 0.013, 0.013, [0, -sag, 0], 3);
  many(b, [rope(0, 1.45, 4, 1.38, 0.13), rope(4, 1.3, 1, 1.2, 0.12), rope(3, 1.05, 4, 0.98, 0.12), rope(2, 0.95, 1, 1.1, 0.1), rope(3, 0.7, 2, 0.72, 0.16), rope(0, 0.9, 3, 0.95, 0.12)], ROPE);
  const net = []; for (let i = 0; i <= 5; i++) { const u = i / 5, a = at(0, 0.24 + u * 0.8), c = at(3, 0.2 + u * 0.55); net.push(rod(a, c, 0.009, 3)); const lo = (t: number): V3 => { const p = at(0, 0.24 + t * 0.8), q = at(3, 0.2 + t * 0.55); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u]; }; net.push(rod(lo(0), lo(1), 0.009, 3)); } many(b, net, ROPE);
  b.add(rod([0.98, 0, 0.1], at(2, 0.62), 0.04, 5), LOG); b.add(rod(at(2, 0.66), at(1, 0.92), 0.035, 5), '#9B7452');
  // A tire that has retired.
  const t = at(4, 1.36); b.add(rod([t[0] + 0.3, 1.27, t[2] - 0.12], [t[0] + 0.3, 0.68, t[2] - 0.12], 0.011, 3), ROPE); b.add(hoop(0.11, 0.11, 0.036, 10, 5), '#3B3440', { p: [t[0] + 0.3, 0.56, t[2] - 0.12], r: [0, 0.5, 0] });
};
const puzzleFeeder: Build = ({ b }) => {
  for (const s of [-1, 1]) { b.add(rod([s * 0.27, 0, 0.13], [s * 0.25, 0.42, 0], 0.024, 5), LOG); b.add(rod([s * 0.27, 0, -0.13], [s * 0.25, 0.42, 0], 0.024, 5), LOG); } b.add(rod([-0.3, 0.33, 0], [0.3, 0.33, 0], 0.014, 5), STEEL);
  const d = new Kit(); wedges(d, lathe([[0, -0.2], [0.155, -0.2], [0.165, 0], [0.155, 0.2], [0, 0.2]], 10), 10, [PAL.citron, '#D9C233']); for (let i = 0; i < 5; i++) for (const y of [-0.1, 0.09]) { const a = (i / 5) * TAU + (y > 0 ? 0.95 : 0.314); decal(d, circle(0.036, 0, 0, 7), DARK, { p: [Math.cos(a) * 0.164, y, Math.sin(a) * 0.164], r: [0, Math.PI / 2 - a, 0] }); }
  paste(b, d, { p: [0, 0.33, 0], r: [0, 0, Math.PI / 2] }); [[-0.12, 0.2, '#E2683C'], [0.05, 0.24, PAL.moss], [0.16, 0.17, '#E2683C'], [-0.02, 0.14, PAL.flamingo]].forEach(([x, z, c]) => b.add(orb(0.03, 5, 3), c as string, { p: [x as number, 0, z as number] }));
};
const mudWallow: Build = ({ b }) => {
  b.add(lathe([[1, 0], [0.93, 0.07], [0.82, 0.055], [0.78, 0.025]], 15, { flat: true, wob: 0.07, seed: 6 }), '#8A694A', { s: [0.97, 1, 0.9] }); b.add(lathe([[0.86, 0.032], [0, 0.034]], 15, { wob: 0.03, seed: 7 }), '#5B4232', { s: [0.97, 1, 0.9] });
  // Wet shine in torn shapes, and the dents of the last tenant.
  for (const [x, z, s, q] of [[-0.28, -0.2, 0.34, 1], [0.32, 0.16, 0.27, 2], [-0.1, 0.42, 0.18, 3], [0.36, -0.4, 0.16, 4]]) b.add(lathe([[1, 0], [0, 0.001]], 8, { flat: true, wob: 0.2, seed: q }), '#735B49', { p: [x, 0.042, z], s: [s, 0.02, s * 0.62] });
  const r = seeded(3); for (let i = 0; i < 9; i++) { const a = r() * TAU, d = 0.25 + r() * 0.45; b.add(lathe([[0.05, 0], [0.03, 0.02], [0, 0.022]], 6, { wob: 0.15, seed: i }), i % 2 ? '#6E523D' : '#4A3529', { p: [Math.cos(a) * d, 0.03, Math.sin(a) * d * 0.9] }); }
  many(b, Array.from({ length: 15 }, (_, i) => { const a = [0.7, 2.7, 4.4][i % 3] + (r() - 0.5) * 0.3, R = 0.9 + r() * 0.06; return needle([Math.cos(a) * R, 0.04, Math.sin(a) * R * 0.9], [Math.cos(a) * R + (r() - 0.5) * 0.1, 0.1, Math.sin(a) * R * 0.9 + (r() - 0.5) * 0.1], 0.016); }), PAL.moss);
};
const fish = (k: Kit, p: V3, r: V3, c: string, s = 1) => { const g = new Kit(); g.add(lathe([[0, -0.09], [0.026, -0.03], [0.03, 0.02], [0, 0.08]], 5), c, { r: [0, 0, -Math.PI / 2], s: [1, 1, 0.6] }); g.sheet([[[-0.07, 0, 0], [-0.125, 0.035, 0], [-0.105, 0, 0], [-0.125, -0.035, 0]]], c); paste(k, g, { p, r, s }); };
const iceBlock: Build = ({ b, t }) => {
  b.add(lathe([[1, 0], [0.8, 0.008], [0, 0.012]], 9, { flat: true, wob: 0.14, seed: 4 }), '#A9C9D0', { s: [0.36, 1, 0.3] }); const o = { p: [0, 0.23, 0] as V3, r: [0.03, 0.5, 0.05] as V3 };
  t.box(0.42, 0.4, 0.34, '#D9F3FA', o); b.sheet([[[-0.19, 0.42, -0.02], [0.02, 0.44, -0.17], [0.05, 0.442, -0.15], [-0.17, 0.422, 0.02]], [[0.0, 0.443, 0.14], [0.16, 0.45, 0.02], [0.17, 0.451, 0.04], [0.02, 0.445, 0.16]]], '#FFFFFF'); const rim = [[-0.21, -0.17], [0.21, -0.17], [0.21, 0.17], [-0.21, 0.17]], e = new Kit(); rim.forEach(([x, z], i) => { const [x2, z2] = rim[(i + 1) % 4]; e.add(rod([x, 0.2, z], [x2, 0.2, z2], 0.008, 3), '#FFFFFF'); e.add(rod([x, -0.2, z], [x, 0.2, z], 0.008, 3), '#F2FBFD'); }); paste(b, e, o);
  fish(b, [-0.05, 0.3, 0.02], [0, 0.5, 0.3], '#F0763E', 1.35); fish(b, [0.06, 0.18, -0.03], [0, 0.7, -0.35], '#6F8FA3', 1.3); b.add(orb(0.035, 6, 3), PAL.flamingo, { p: [-0.06, 0.1, 0.04] }); b.add(orb(0.03, 6, 3), PAL.citron, { p: [0.09, 0.3, 0.05] });
};
const hideBox: Build = ({ b }) => {
  const w = 0.62, h = 0.36, d = 0.46; for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { b.box(w, h / 3 - 0.006, 0.025, BARK[i % 2], { p: [0, h / 6 + i * h / 3, s * d / 2] }); b.box(0.025, h / 3 - 0.006, d, BARK[(i + 1) % 2], { p: [s * w / 2, h / 6 + i * h / 3, 0] }); }
  for (let i = 0; i < 4; i++) b.box(w / 4 - 0.004 + 0.02, 0.03, d + 0.08, BARK[(i % 2) + 1], { p: [(i - 1.5) * (w / 4 + 0.015), h + 0.015, 0] }); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(0.05, h, 0.05, LOG, { p: [x * w / 2, h / 2, z * d / 2] });
  decal(b, circle(0.135, 0, 0, 12), '#1F1823', { p: [0.04, 0.17, d / 2 + 0.014] }); b.add(hoop(0.137, 0.137, 0.012, 12, 3), '#D9B98C', { p: [0.04, 0.17, d / 2 + 0.014] }); b.add(lathe([[1, 0], [0.6, 0.03], [0, 0.035]], 8, { flat: true, wob: 0.15, seed: 2 }), HAY, { p: [0.05, 0, d / 2 + 0.08], s: [0.18, 1, 0.1] });
};
const baskingLamp: Build = ({ b, g }) => {
  facet(b, stone(21, 8, 0.1), ['#D9A67A', '#B9835A', '#8E6142'], { p: [0.05, 0, 0.05], s: [0.36, 0.17, 0.3] }, 0.1); facet(b, stone(22, 7, 0.1), GRANITE, { p: [-0.32, 0, -0.18], s: [0.12, 0.14, 0.12] }, 0.1);
  b.add(pipe([[-0.32, 0.08, -0.22], [-0.33, 0.6, -0.22], [-0.27, 0.8, -0.18], [-0.12, 0.88, -0.08], [0.03, 0.82, 0.03]], [0.022, 0.02, 0.018, 0.016, 0.014], 5), PAL.plum); b.add(lathe([[0.135, -0.1], [0.06, 0.02], [0.03, 0.05], [0, 0.05]], 10), PAL.clay, { p: [0.05, 0.8, 0.05], r: [0.12, 0, 0.12] }); b.add(lathe([[0, -0.03], [0.128, -0.1]], 10), '#FFF1CF', { p: [0.05, 0.8, 0.05], r: [0.12, 0, 0.12] }); g.add(orb(0.05, 7, 4), '#FFB45A', { p: [0.045, 0.665, 0.045] });
};
const saltLick: Build = ({ b }) => {
  b.add(lathe([[0.17, 0], [0.13, 0.05], [0.125, 0.15], [0, 0.155]], 8, { wob: 0.05, seed: 2 }), LOG, { top: '#D9B98C' }); b.box(0.2, 0.17, 0.17, '#F2C6BE', { p: [0, 0.235, 0], r: [0, 0.4, 0], top: '#FBE6E0' }); b.add(orb(0.06, 6, 3), '#E3A79E', { p: [0.075, 0.25, 0.03] }); b.add(lathe([[1, 0], [0.6, 0.006], [0, 0.008]], 9, { flat: true, wob: 0.15, seed: 7 }), '#C9A879', { p: [0, 0, 0], s: [0.3, 1, 0.27] }); for (const [x, z] of [[0.22, 0.1], [-0.17, 0.18]]) b.box(0.04, 0.03, 0.03, '#FBE6E0', { p: [x, 0.018, z], r: [0, x * 9, 0] });
};
const scentPost: Build = ({ b }) => {
  b.add(pipe([[0, 0, 0], [0.02, 0.4, 0], [0, 0.69, 0.01]], [0.085, 0.07, 0.066], 7), LOG); b.add(disc(0.066, 0.008, 7), '#D9B98C', { p: [0, 0.69, 0.01] }); for (let i = 0; i < 5; i++) b.add(lathe([[0.082 - i * 0.0015, -0.014], [0.092 - i * 0.0015, 0], [0.082 - i * 0.0015, 0.014]], 8), i % 2 ? ROPE : '#C7A873', { p: [0.018, 0.38 + i * 0.028, 0] });
  many(b, Array.from({ length: 6 }, (_, i) => { const a = -0.6 + (i % 3) * 0.22 + (i > 2 ? 2.4 : 0), c = Math.cos(a), s = Math.sin(a); return needle([0.02 + c * 0.072, 0.34, s * 0.072], [0.01 + c * 0.082, 0.16, s * 0.082], 0.01); }), '#E3C79B');
  b.add(rod([0.02, 0.6, 0], [0.24, 0.66, 0.08], 0.022, 4, 0.016), LOG); [[0.14, 0.03, PAL.lagoon], [0.22, 0.07, PAL.flamingo]].forEach(([x, z, c]) => { b.add(rod([x as number, 0.63, z as number], [x as number, 0.55, z as number], 0.005, 3), ROPE); b.add(lathe([[0, 0], [0.034, 0.02], [0.026, 0.06], [0, 0.065]], 6), c as string, { p: [x as number, 0.49, z as number] }); }); b.add(lathe([[1, 0], [0.7, 0.02], [0, 0.025]], 8, { flat: true, wob: 0.15, seed: 6 }), '#9A7B55', { s: [0.24, 1, 0.22] });
};
const floatToy: Build = ({ b }) => {
  const d = new Kit(); wedges(d, lathe([[0, -0.21], [0.115, -0.21], [0.14, -0.08], [0.14, 0.08], [0.115, 0.21], [0, 0.21]], 10), 10, ['#F08A3C', '#E27A2E']); for (const y of [-0.085, 0.085]) d.add(lathe([[0.142, y - 0.022], [0.146, y], [0.142, y + 0.022]], 10), PAL.chalk); paste(b, d, { p: [0.06, 0.13, 0], r: [0, 0.3, Math.PI / 2] });
  b.add(lathe([[0, 0], [0.09, 0.03], [0.1, 0.08], [0.06, 0.15], [0, 0.17]], 8), PAL.flamingo, { p: [-0.29, 0, 0.12] }); b.add(rod([-0.29, 0.16, 0.12], [-0.29, 0.26, 0.12], 0.008, 3), PAL.plum); b.sheet([[[-0.29, 0.3, 0.12], [-0.19, 0.265, 0.12], [-0.29, 0.23, 0.12]]], PAL.citron); b.add(bow([-0.27, 0.06, 0.08], [-0.14, 0.12, 0.02], 0.01, 0.01, [0, -0.05, 0], 3), ROPE);
};
const currentJet: Build = ({ b, t }) => {
  b.add(lathe([[0.34, 0], [0.3, 0.08], [0, 0.09]], 8), PAL.concrete); b.box(0.12, 0.16, 0.2, PAL.lagoon, { p: [-0.05, 0.15, 0] }); const n = new Kit(); n.add(lathe([[0.17, -0.2], [0.19, -0.12], [0.17, 0.12], [0.21, 0.22], [0.17, 0.22], [0.13, 0.1], [0.13, -0.18]], 12), PAL.citron); n.add(lathe([[0.176, -0.06], [0.182, 0.02]], 12), PAL.plum, { s: 1.06 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, c = Math.cos(a), s = Math.sin(a); n.sheet([[[0, 0.02, 0], [c * 0.13 - s * 0.045, 0.05, s * 0.13 + c * 0.045], [c * 0.13 + s * 0.045, -0.01, s * 0.13 - c * 0.045]]], PAL.chalk); } n.add(orb(0.035, 6, 3), PAL.flamingo, { p: [0, 0, 0] }); paste(b, n, { p: [0, 0.3, 0.03], r: [Math.PI / 2, 0, 0] });
  many(t, Array.from({ length: 7 }, (_, i) => { const a = i * 2.4, r = 0.03 + (i / 7) * 0.09; return rod([Math.cos(a) * r, 0.3 + Math.sin(a) * r, 0.2], [Math.cos(a) * r * 1.6, 0.31 + Math.sin(a) * r * 1.6, 0.34 + (i % 3) * 0.05], 0.012, 4, 0.002); }), '#F4FDFF');
};

/* ------------------------------------------------------------------ furniture */
/** Seat height and depth of the slat bench, shared with whoever sits on it. */
export const SEAT = { y: 0.15, z: 0.0, w: 0.74 };
const bench: Build = ({ b }) => {
  const W = SEAT.w; for (let i = 0; i < 4; i++) b.box(W, 0.016, 0.042, BARK[i % 2 ? 0 : 2], { p: [0, SEAT.y - 0.008, -0.075 + i * 0.052] }); for (let i = 0; i < 3; i++) b.box(W, 0.04, 0.015, BARK[i % 2 ? 0 : 2], { p: [0, 0.2 + i * 0.055, -0.113 - i * 0.013], r: [-0.2, 0, 0] });
  for (const s of [-1, 1]) { const x = s * W * 0.38; b.add(pipe([[x, 0, 0.09], [x, 0.135, 0.075], [x, 0.135, -0.09], [x, 0.34, -0.145]], [0.012, 0.012, 0.012, 0.01], 4), PAL.lagoon); b.add(rod([x, 0, -0.14], [x, 0.135, -0.08], 0.012, 4), PAL.lagoon); }
};
const bin: Build = ({ b }) => {
  wedges(b, lathe([[0.09, 0.03], [0.115, 0.28]], 12), 12, [PAL.lagoon, PAL.lagoonDark]); b.add(lathe([[0.05, 0], [0.06, 0.03], [0, 0.03]], 8), PAL.plum); b.add(lathe([[0.12, 0.27], [0.125, 0.3], [0.1, 0.3]], 12), PAL.chalk); b.add(disc(0.1, 0.004, 10), DARK, { p: [0, 0.285, 0] }); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; b.add(rod([Math.cos(a) * 0.11, 0.29, Math.sin(a) * 0.11], [Math.cos(a) * 0.1, 0.36, Math.sin(a) * 0.1], 0.007, 3), STEEL); } b.add(lathe([[0.03, 0], [0.135, 0.01], [0.09, 0.04], [0, 0.05]], 12), PAL.citron, { p: [0, 0.352, 0] });
};
const lamp: Build = ({ b, g }) => {
  b.add(lathe([[0.075, 0], [0.06, 0.03], [0.018, 0.06], [0.014, 0.9], [0, 0.92]], 7), PAL.plum); const at: [number, number, number, number][] = [[0, 1.02, 0, 0.075], [0.15, 0.86, 0, 0.056], [-0.075, 0.79, 0.13, 0.056], [-0.075, 0.72, -0.13, 0.056]];
  at.forEach(([x, y, z, r], i) => { globe(g, x, y, z, r, OPAL, 9, 5); if (i) b.add(rod([0, y - 0.1, 0], [x, y - r + 0.004, z], 0.008, 4), PAL.plum); b.add(lathe([[0.022, 0], [0.03, 0.02], [0, 0.02]], 6), PAL.citron, { p: [x, y - r - 0.012, z] }); });
};
const drinkingFountain: Build = ({ b, t }) => {
  b.add(lathe([[0.11, 0], [0.05, 0.05], [0.045, 0.24], [0.13, 0.36], [0.14, 0.38], [0.12, 0.38], [0.07, 0.33], [0, 0.325]], 10), PAL.chalk); b.add(lathe([[0.056, 0.1], [0.055, 0.2]], 10), PAL.lagoon); b.add(disc(0.075, 0.003, 9), PAL.sky, { p: [0, 0.333, 0] }); b.add(pipe([[-0.1, 0.36, 0], [-0.1, 0.4, 0], [-0.075, 0.41, 0]], [0.012, 0.011, 0.009], 4), STEEL); b.add(orb(0.016, 5, 3), PAL.flamingo, { p: [0.12, 0.375, 0] }); t.add(pipe([[-0.075, 0.41, 0], [-0.03, 0.45, 0], [0.03, 0.42, 0], [0.05, 0.34, 0]], [0.008, 0.009, 0.009, 0.007], 4), '#E9FBFF'); b.box(0.15, 0.05, 0.12, PAL.concrete, { p: [0, 0.025, 0.14] });
};
const sculpture: Build = ({ b, g }) => {
  b.add(lathe([[0.42, 0], [0.36, 0.1], [0, 0.1]], 6), PAL.bone); b.add(lathe([[0.3, 0.1], [0.26, 0.16], [0, 0.16]], 6), PAL.lagoon); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.add(rod([Math.cos(a) * 0.2, 0.14, Math.sin(a) * 0.2], [0, 0.92, 0], 0.02, 5, 0.014), PAL.plum); }
  const R = 0.52, c: V3 = [0, 1.06, 0], col = [PAL.citron, PAL.flamingo, PAL.citron, PAL.chalk]; for (let i = 0; i < 26; i++) { const py = 1 - (2 * (i + 0.5)) / 26, q = Math.sqrt(1 - py * py), t = i * 2.39996, l = R * [1, 0.62, 0.82][i % 3], d: V3 = [Math.cos(t) * q * l, py * l, Math.sin(t) * q * l]; b.add(needle(c, [d[0] + c[0], d[1] + c[1], d[2] + c[2]], 0.04), col[i % 4]); if (i % 3 === 0) b.add(orb(0.028, 5, 3), PAL.lagoon, { p: [c[0] + d[0], c[1] + d[1] - 0.028, c[2] + d[2]] }); } globe(g, c[0], c[1], c[2], 0.1, WARM, 8, 5);
};
const fountain: Build = ({ b, t }) => {
  b.add(lathe([[0.97, 0], [0.99, 0.12], [0.9, 0.14], [0.86, 0.06], [0, 0.06]], 20), PAL.bone); wedges(b, lathe([[0.993, 0.03], [0.998, 0.08]], 20), 20, [PAL.lagoon, PAL.citron]); b.add(disc(0.87, 0.004, 20), '#4FA9B2', { p: [0, 0.09, 0] }); b.add(lathe([[0.62, 0], [0.6, 0.006], [0, 0.007]], 16, { wob: 0.05 }), '#7CC6CB', { p: [0, 0.093, 0] }); b.add(lathe([[0.2, 0], [0.08, 0.12], [0.03, 0.2], [0.025, 0.55]], 9), PAL.lagoon, { p: [0, 0.08, 0] });
  // Forty jets from one brass knuckle, each ending in a disc of spray.
  const c: V3 = [0, 0.72, 0], R = 0.47, stems = [], spray: V3[][] = [], n = 40; b.add(orb(0.06, 7, 4), PAL.citron, { p: [c[0], c[1] - 0.06, c[2]] });
  for (let i = 0; i < n; i++) { const py = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - py * py), a = i * 2.39996, d: V3 = [Math.cos(a) * q, py, Math.sin(a) * q], e: V3 = [d[0] * R, c[1] + d[1] * R, d[2] * R]; if (i % 2) stems.push(rod(c, e, 0.004, 3)); const u: V3 = [-Math.sin(a), 0, Math.cos(a)], v: V3 = [-py * Math.cos(a), q, -py * Math.sin(a)], w = 0.085; spray.push(Array.from({ length: 6 }, (_, j): V3 => { const h = (j / 6) * TAU, x = Math.cos(h) * w, y = Math.sin(h) * w; return [e[0] + u[0] * x + v[0] * y, e[1] + v[1] * y, e[2] + u[2] * x + v[2] * y]; })); }
  many(b, stems, '#D9EEF0'); b.sheet(spray.filter((_, i) => i % 2).map(s => s.map((p, j): V3 => { const m = s.reduce((a, q) => [a[0] + q[0] / 6, a[1] + q[1] / 6, a[2] + q[2] / 6], [0, 0, 0]); return p.map((x, k) => m[k] + (x - m[k]) * (j % 2 ? 0.3 : 0.72)) as V3; })), '#EAF7F8'); upper(t, spray, '#F4FDFF'); upper(t, spray.map(s => [...s].reverse()), '#F4FDFF');
};

export const WORKS = { keeper_station: keeperStation, vet_hospital: vetHospital, research_lab: researchLab, paleo_lab: paleoLab, filtration_plant: filtrationPlant, lean_to: leanTo, rock_den: rockDen, heated_house: heatedHouse, nest_platform: nestPlatform, great_barn: greatBarn, climbing_frame: climbingFrame, puzzle_feeder: puzzleFeeder, mud_wallow: mudWallow, ice_block: iceBlock, hide_box: hideBox, basking_lamp: baskingLamp, salt_lick: saltLick, scent_post: scentPost, float_toy: floatToy, current_jet: currentJet, bench, bin, lamp, drinking_fountain: drinkingFountain, sculpture, fountain } satisfies Record<string, Build>;
export { crate as crateInto };
