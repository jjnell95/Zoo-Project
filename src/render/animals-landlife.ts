// Gerenuk, Pallas's cat, crested porcupine and Japanese macaque. Drawn in metres from side elevations of adults.
import type { LandlifeId } from '../content/ids.ts';
import type { Cue, Joints, RigSpec } from './animals-motion.ts';
import { bands, blot, DOE, shade, stripe, type Paint, type Ring, type Shape, type Slice, type V2, type V3 } from './animals-rig.ts';
import { hoofLeg, pawLeg } from './animals-limbs.ts';
import { CAT } from './animals-hunters.ts';
import { pelt } from './animals-pelt.ts';
import { hand } from './animals-primate.ts';

const INK = '#241E20', MILK = '#F7F0E2', TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), smooth = (t: number) => t * t * (3 - 2 * t);
/** Even noise for scattering hair, the same on every machine. */
const jit = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
/** A color part of the way from one to another, for hair that has to melt into the coat under it. */
const tone = (a: string, b: string, t: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
/** The same drawing on both flanks. */
const both = (f: (z: 1 | -1) => void): void => { f(1); f(-1); };

/** How far forward the skin of a face drawn as a hull stands at (y, z). */
function faceAt(h: Slice[], y: number, z: number): number {
  for (let i = h.length - 1; i > 0; i--) for (let t = 1; t >= 0; t -= 0.05) {
    const a = h[i - 1], b = h[i], m = (k: number, d = 0) => (a[k] ?? d) + ((b[k] ?? d) - (a[k] ?? d)) * t, top = m(1), low = m(2), c = low + (top - low) * m(4, 0.5), r = y > c ? top - c : c - low; if (((y - c) / r) ** 2 + (z / m(3)) ** 2 <= 1) return m(0);
  }
  return h[0][0];
}
/** Real lids for eyes that look straight ahead, drawn shut in the color of the face, with the lashes along the edge. The part hangs from the brow, and `droop` lets it down. */
function lids(s: Shape, o: { face: Slice[]; z: number; y: number; high: number; wide: number; bulge: number; color: string; lash: string }): void {
  const n = s.fine ? 6 : 2, at = (u: number, v: number, q: number): V3 => { const e = Math.sqrt(Math.max(0, 1 - u * u)), z = o.z + u * o.wide, y = o.y - o.high * v * (0.35 + 0.65 * e); return [faceAt(o.face, y, z) + o.bulge * (0.25 + 0.75 * e), y, z * q]; };
  both(q => { const band = (v0: number, v1: number, c: string) => s.face(Array.from({ length: n }, (_, i): V3[] => { const a = (i / n) * 2 - 1, b = ((i + 1) / n) * 2 - 1, p = [at(a, v0, q), at(a, v1, q), at(b, v1, q), at(b, v0, q)]; return q > 0 ? p.reverse() : p; }), c); band(0, 0.45, o.color); band(0.45, 0.88, o.color); band(0.88, 1, o.lash); });
}
/** How far the lids are down: asleep, blinking, or half shut in warm water. */
function droop(j: Joints, c: Cue): void {
  const i = j.at('lids'), gap = 3.1 + c.seed * 4.7, blink = Math.max(0, 1 - Math.abs(c.t % gap - gap / 2) / 0.12);
  const shut = c.act === 'sleep' ? 1 : Math.max(blink, c.bath && c.act === 'enrich' ? (Math.sin(c.t * 0.31 + c.seed * 9) > -0.72 ? 0.56 : 1) : 0);
  j.sx[i] = j.sx[j.rig.head]; j.sy[i] = Math.max(0.02, shut); if (shut < 0.02) j.ox[i] = -0.02;
}

/* ---- gerenuk: a neck and four stilts, and it stands on two of them to eat ---- */
const FOX = '#A5623A', FAWN = '#CB9361', PALE = '#E9CFA6';
const gerenuk: RigSpec = {
  size: 0.37, len: 1.45, young: 0.4, female: 0.93,
  plan: {
    eat: 'rear', rear: 1.24, sleep: ['sternal'], chin: 0.3, walkNeck: -0.04, runNeck: -0.42, headDown: -0.5, browse: 0.25, neckMax: 2.3, tail: 'swish', tailRun: 0.9, stride: 1.12, run: 'trot',
    neckW: [0.55, 0.45], shy: 0.4, oneLeg: 0.2, look: 1.2, sentry: 0,
  },
  build(b) {
    const kid = b.v.young, buck = b.v.male && !kid, tag = kid ? 'fawn' : '';
    const coat: Paint = a => (a < 47 ? FOX : a < 112 ? FAWN : MILK);      // the dark saddle ends in a line along the flank
    b.part('torso', null, [-0.05, 0.86, 0], s => {
      s.hull([[-0.45, 0.93, 0.8, 0.035], [-0.39, 1.0, 0.75, 0.1], [-0.24, 1.015, 0.72, 0.128], [-0.03, 0.995, 0.69, 0.132], [0.14, 1.005, 0.655, 0.124], [0.26, 0.97, 0.69, 0.092], [0.32, 0.87, 0.75, 0.035]], coat, { soft: 5, seg: 9 });
      s.stamp([[-0.475, 0.92], [-0.42, 0.93], [-0.385, 0.85], [-0.4, 0.75], [-0.475, 0.74]], MILK, { min: 0.02 });
    });
    const throat: Paint = a => (a < 38 ? FOX : a > 146 ? PALE : FAWN);
    // One long outline cut in two, so that the bend is shared and nothing shows where they meet.
    const NECK: Ring[] = [[0.17, 0.845, 0.128, 0.085], [0.285, 0.965, 0.092, 0.063], [0.375, 1.12, 0.066, 0.046], [0.445, 1.285, 0.054, 0.04], [0.5, 1.43, 0.052, 0.041]];
    b.part('neck', 'torso', [0.23, 0.89, 0], s => s.limb(NECK, throat, { span: [0, 2], seg: 7, bends: 3, caps: 'start' }));
    b.part('neck2', 'neck', [0.375, 1.12, 0], s => s.limb(NECK, throat, { span: [2, 4], seg: 7, bends: 3, caps: 'end' }));
    b.part('head', 'neck2', [0.495, 1.435, 0], s => {
      // A small wedge of a head, flat on top, tapering to lips fine enough to pick between thorns.
      s.limb([[0.447, 1.458, 0.036, 0.038], [0.503, 1.452, 0.058, 0.048], [0.585, 1.42, 0.049, 0.039], [0.672, 1.376, 0.031, 0.025], [0.735, 1.345, 0.0245, 0.0225], [0.757, 1.332, 0.017, 0.019]], (a, i) => (a > 128 ? MILK : i > 3 ? (a < 80 ? '#8A5636' : PALE) : a < 40 ? '#8F5231' : FAWN), { seg: 8, caps: 'end' });
      s.grain = 1e-6;
      s.stamp(blot(0.548, 1.449, 0.031, 9, 0.06, 1.3, 0.92), MILK).stamp(stripe([[0.578, 1.428], [0.64, 1.396], [0.7, 1.368]], [0.024, 0.017, 0.002]), MILK);
      s.gaze(0.547, 1.45, 0.0172, undefined, { ...DOE, tilt: -0.3 });
      s.stamp(stripe([[0.578, 1.4315], [0.596, 1.4185], [0.612, 1.4085]], [0.002, 0.0075, 0.001]), INK, { lift: 1.3 });        // the gland it marks twigs with
      s.stud([0.758, 1.341, 0], [1, 0.35, 0], 0.0125, 0.009, '#2B2022', { sides: 8, long: 0.8 });
      for (const z of [0.55, -0.55]) s.stamp(blot(z * 0.0165, 1.342, 0.0036, 6, 0.1, 0.8, 1.3), INK, { from: 'front', eps: 0.004 });
      s.stamp(stripe([[0.752, 1.323], [0.715, 1.328], [0.68, 1.338]], [0.002, 0.0045, 0.001]), '#4B3226');
      if (buck) both(z => {        // thick at the foot and ringed, back over the neck and hooked forward at the tip
        const h: V3[] = [[0.505, 1.49, 0.021], [0.487, 1.545, 0.03], [0.432, 1.635, 0.046], [0.385, 1.715, 0.058], [0.378, 1.79, 0.06], [0.418, 1.84, 0.052]];
        s.tube(h.map(([x, y, w]): V3 => [x, y, w * z]), [0.0215, 0.0208, 0.018, 0.0135, 0.0085, 0.0015], '#3A2F2E', 6);
        if (s.fine) for (let i = 0; i < 7; i++) { const u = 0.25 + i * 0.42, k = Math.floor(u), f = u - k, p = h[k], q = h[k + 1], c: V3 = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, (p[2] + (q[2] - p[2]) * f) * z], d = [(q[0] - p[0]) * 0.1, (q[1] - p[1]) * 0.1]; const r = 0.0245 - 0.0023 * i; s.jointed([[c[0] - d[0], c[1] - d[1], c[2]], [c[0], c[1], c[2]], [c[0] + d[0], c[1] + d[1], c[2]]], [r * 0.82, r, r * 0.82], '#574743', 6); }
      }); else if (!kid) s.stamp(blot(0.497, 0, 0.021, 8, 0.1, 1.5, 1.1), '#5B3524', { from: 'top' });      // a doe wears a dark patch there
    }, { tag: kid ? 'fawn' : buck ? 'buck' : 'doe' });
    b.pair('ear', 'head', [0.475, 1.487, 0.037], s => {
      s.leaf([0.477, 1.482, 0.034], [0.415, 1.588, 0.128], 0.078, [0.82, 0.05, 0.55], FAWN, MILK, { broad: 0.48, foot: 0.5 });
      if (s.fine) for (const [u, w] of [[-0.012, 0.75], [0.004, 0.9], [0.02, 0.7]]) s.lock([0.472 + u * 0.3, 1.492, 0.0385 + u * 0.8], [0.468 - 0.052 * w + u * 0.3, 1.492 + 0.082 * w, 0.0385 + 0.074 * w + u * 0.8], 0.0075, [0.82, 0.05, 0.55], '#6B4B38');
    }, { chiral: true });
    b.part('tail', 'torso', [-0.43, 0.9, 0], s => { s.limb([[-0.415, 0.915, 0.021], [-0.462, 0.835, 0.015], [-0.482, 0.74, 0.0125]], shade(FOX, FAWN, MILK), { seg: 6 }); for (let i = 0; i < 5; i++) s.lock([-0.478, 0.765 - i * 0.008, 0.008 * (i - 2)], [-0.5 - 0.01 * (i % 2), 0.655, 0.014 * (i - 2)], 0.022, [-1, 0, (i - 2) * 0.4], INK); });
    const low = bands('#D9B184', '#DDB98D', '#E6C9A0', '#2C2427');
    hoofLeg(b, 'front', { x: 0.2, y: 0.76, k: 0.43, z: 0.058, top: 0.095, wide: 0.05, arm: 0.032, bone: 0.0152, hoof: 0.0235, up: bands(FAWN, FAWN, '#D9B184'), low, mark: s => { if (s.fine) both(q => s.lock([0.212, 0.442, 0.058 + 0.012 * q], [0.216, 0.392, 0.058 + 0.014 * q], 0.021, [1, 0, q * 0.5], INK)); }, tag });
    hoofLeg(b, 'hind', { x: -0.24, y: 0.82, k: 0.47, z: 0.062, top: 0.128, wide: 0.06, arm: 0.037, bone: 0.0172, hoof: 0.0235, back: 0.1, foot: -0.06, up: bands(FAWN, FAWN, FAWN, '#D9B184'), low, tag });
    b.muzzle = [0.763, 1.322];
  },
};

/* ---- Pallas's cat: a round grey cushion with a flat, disapproving face ---- */
const FROST = '#BDB19C', FROST_D = '#94897A', FROST_L = '#E9DFCB', OCHRE = '#C6AE8C', SOOT = '#2B2523';
const CAT_FACE: Slice[] = [[0.155, 0.27, 0.2, 0.06], [0.195, 0.31, 0.168, 0.1], [0.245, 0.317, 0.155, 0.115], [0.287, 0.306, 0.156, 0.104], [0.317, 0.286, 0.166, 0.08], [0.333, 0.262, 0.18, 0.046]];
const pallas_cat: RigSpec = {
  size: 0.165, len: 0.62, young: 0.42, female: 0.94,
  plan: { ...CAT, run: 'gallop', sleep: ['curl', 'sternal'], shy: 0.72, stride: 0.86, stoop: [0.34, 0.1], walkNeck: -0.12, runNeck: -0.06, headDown: -0.3, tail: 'sway', tailRest: 0.05, tailRun: 0.25, tailUp: 0.35, heave: 0.05, look: 1, pose: creep },
  build(b) {
    const kid = b.v.young, tag = kid ? 'kitten' : '', A = kid ? '#B9A68A' : FROST, D = kid ? '#8D7A62' : FROST_D, fur = shade(D, A, OCHRE, 38, 122);
    b.part('torso', null, [-0.01, 0.17, 0], s => {
      s.hull([[-0.262, 0.21, 0.115, 0.05], [-0.235, 0.26, 0.078, 0.1], [-0.14, 0.297, 0.056, 0.131], [-0.01, 0.292, 0.052, 0.137], [0.1, 0.284, 0.054, 0.126], [0.18, 0.272, 0.076, 0.1], [0.22, 0.235, 0.115, 0.05]], fur, { seg: 9, soft: 18 });
      // Winter fur hangs in a ragged skirt that half hides the legs, so the cat seems to roll along.
      s.thin = true;
      for (let i = 0; i < 20; i++) { const x = 0.175 - (i / 19) * 0.4 + 0.016 * jit(i, 1), w = 0.114 - 0.75 * (x + 0.02) ** 2 + 0.008 * jit(i, 5), c = tone(A, OCHRE, 0.05 + 0.25 * jit(i, 6)); both(z => s.lock([x, 0.1 + 0.026 * jit(i, 2), w * z], [x - 0.012 - 0.034 * jit(i, 3), 0.058 - 0.034 * jit(i, 4), (w - 0.012) * z], 0.034 + 0.012 * jit(i, 7), [0, -0.25, z], c, tone(c, FROST_L, 0.5))); }
      s.thin = false;
      pelt(s, { n: 56, close: 300, far: 10, both: true, long: s.detail > 1 ? 0.05 : 0.044, wide: s.detail > 1 ? 0.0125 : 0.022, lift: 0.15, tint: 0.4, color: A, keep: (x, y) => y > 0.12 && x < 0.19, flow: (x, y) => [-0.8, y > 0.25 ? -0.25 : -1, 0] });
      if (!kid) for (const [x, l] of [[-0.08, 0.104], [-0.13, 0.116], [-0.18, 0.108]]) { const pts: V2[] = []; for (let k = -3; k <= 3; k++) pts.push([x - 0.02 * Math.abs(k / 3), k / 3 * 0.105]); s.stamp(stripe(pts, [0.001, 0.007, 0.009, 0.0095, 0.009, 0.007, 0.001]), '#675B50', { from: 'top', min: 0.35, eps: 0.0025 }); s.stamp(stripe([[x - 0.012, 0.262], [x - 0.024, 0.262 - l * 0.45], [x - 0.036, 0.262 - l]], [0.0085, 0.009, 0.001]), '#675B50', { eps: 0.0025, min: 0.62 }); }
    }, { tag });
    b.part('neck', 'torso', [0.13, 0.195, 0], s => {
      s.limb([[0.06, 0.18, 0.09, 0.1], [0.14, 0.192, 0.104, 0.114], [0.215, 0.216, 0.092, 0.104], [0.25, 0.228, 0.07, 0.08]], shade(D, A, FROST_L, 40, 112), { seg: 10, soft: 16 });
      s.thin = true;
      for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.5; s.lock([0.215, 0.205 - 0.072 * Math.cos(a), 0.094 * Math.sin(a)], [0.196 - 0.012 * jit(i, 5), 0.14 - 0.03 * Math.cos(a), 0.112 * Math.sin(a)], 0.036, [0.7, -0.5, Math.sin(a)], tone(FROST_L, A, 0.4 * jit(i, 8)), tone(FROST_L, OCHRE, 0.35)); }
      s.thin = false; pelt(s, { n: 24, close: 150, far: 4, both: true, long: 0.05, wide: s.detail > 1 ? 0.0135 : 0.024, lift: 0.2, hang: 0.1, tint: 0.35, color: A, keep: (x, y, z, n) => n[0] < 0.7, flow: () => [-0.5, -1, 0] });
    }, { tag });
    b.part('head', 'neck', [0.225, 0.24, 0], s => {
      s.grain = 1e-6;
      // Broader than it is high. The brow is flat and low, and the cheeks stand out past the ears.
      s.hull(CAT_FACE, (a, i) => (a < 66 ? (i < 2 ? D : A) : i > 1 || a > 100 ? FROST_L : A), { seg: 10, soft: 14 });
      const F = (z: number, y: number, r: number, c: string, sx = 1, sy = 1, eps = 0.0022) => s.stamp(blot(z, y, r, 10, 0.05, sx, sy), c, { from: 'front', last: true, eps, min: 0.05 });
      both(z => {
        F(0.044 * z, 0.2435, 0.0265, '#FFF8E8', 1.12, 0.9); F(0.0432 * z, 0.247, 0.0205, SOOT, 1.12, 0.86, 0.003);
        s.frontEye(0.0425 * z, 0.2455, 0.0162, kid ? '#9FB3B8' : '#CDBB4E', 0.007);
        // The heavy brow that makes it look so cross: straight, low, and lowest over the nose.
        const lid: V2[] = [[0.017 * z, 0.2525], [0.042 * z, 0.2605], [0.066 * z, 0.257], [0.07 * z, 0.272], [0.042 * z, 0.277], [0.014 * z, 0.27]]; s.stamp(lid, tone(A, FROST_L, 0.35), { from: 'front', last: true, eps: 0.0064, min: 0.05 });
        s.stamp(stripe([[0.016 * z, 0.2515], [0.042 * z, 0.2597], [0.067 * z, 0.2562]], [0.002, 0.0036, 0.001]), SOOT, { from: 'front', last: true, eps: 0.0072, min: 0.05 });
      });
      // Small dark spots on the forehead, thinning out toward the crown.
      if (s.fine) for (const [z, y] of [[-0.046, 0.284], [-0.029, 0.2875], [-0.0105, 0.2835], [0.008, 0.2865], [0.03, 0.2835], [0.047, 0.2875], [-0.037, 0.296], [-0.018, 0.2965], [0.0005, 0.295], [0.02, 0.2965], [0.039, 0.2955], [-0.01, 0.305], [0.012, 0.3045]]) s.stamp(blot(z, y, 0.0036, 6, 0.12, 0.8, 1.15), SOOT, { from: 'front', last: true, eps: 0.0024, min: 0.05 });
      // The mask: black from the corner of the eye across a white cheek, and a second bar under it.
      s.stamp(stripe([[0.304, 0.24], [0.276, 0.229], [0.246, 0.207], [0.222, 0.178]], [0.002, 0.0085, 0.0095, 0.001]), SOOT, { eps: 0.002 });
      s.stamp(stripe([[0.306, 0.219], [0.279, 0.204], [0.255, 0.182]], [0.002, 0.0075, 0.001]), SOOT, { eps: 0.002 });
      // Muzzle: two short whisker pads, a brick-red nose and a small, straight mouth.
      both(z => s.limb([[0.306, 0.207, 0.02, 0.019], [0.336, 0.204, 0.0225, 0.022], [0.35, 0.2, 0.013, 0.0135]], '#FBF3E2', { seg: 7, z: 0.0155 * z }));
      s.limb([[0.306, 0.192, 0.021, 0.029], [0.333, 0.187, 0.0135, 0.018], [0.34, 0.185, 0.006, 0.01]], '#F4EAD6', { seg: 7 });
      s.hull([[0.313, 0.243, 0.213, 0.0135], [0.344, 0.229, 0.211, 0.0155], [0.355, 0.2235, 0.21, 0.0095]], a => (a < 60 ? '#B9A184' : '#A8655A'), { seg: 8 });
      s.stamp([[0.0142, 0.2245], [-0.0142, 0.2245], [-0.0044, 0.211], [0.0044, 0.211]], '#9B5348', { from: 'front', last: true, eps: 0.002, min: 0.02 });
      if (s.fine) both(z => {
        s.jointed([[0.3565, 0.21, 0.0006 * z], [0.3545, 0.2, 0.001 * z], [0.348, 0.192, 0.014 * z], [0.336, 0.19, 0.026 * z]], [0.0011, 0.0014, 0.0013, 0.0004], '#3A2723', 4);
        for (let i = 0; i < 6; i++) { const y = 0.207 - 0.0035 * (i % 3), p: V3 = [0.34 - 0.004 * (i >> 1), y, 0.032 * z], t: V3 = [0.318 - 0.012 * i, 0.222 - 0.015 * i, (0.12 + 0.008 * (i % 3)) * z]; s.sheet([[p, [p[0] - 0.0015, p[1] + 0.0012, p[2]], t]], '#FFFDF2'); }
      });
      // Cheek fur stands straight out to the side and makes the face as wide as the shoulders.
      s.thin = true;
      for (let i = 0; i < 15; i++) { const t = i / 14, x = 0.27 - 0.045 * (i % 2) - 0.012 * jit(i, 2), y = 0.258 - 0.092 * t, w = 0.1 - 0.036 * t * t, c = i % 2 ? tone(A, FROST_L, 0.5) : FROST_L; both(z => s.lock([x, y, w * z], [x - 0.034 - 0.012 * jit(i, 3), y - 0.012 - 0.028 * t, (w + 0.026 - 0.012 * t + 0.008 * jit(i, 9)) * z], 0.0165, [0.75, 0, 0.6 * z], c, tone(c, '#FFFDF6', 0.4))); }
      s.thin = false; pelt(s, { n: 0, close: 80, both: true, long: 0.022, wide: 0.013, lift: 0.2, tint: 0.3, color: A, keep: (x, y, z) => x < 0.235 && z > 0.02, flow: (x, y, z) => [-1, (y - 0.24) * 3, z * 4] });
    }, { tag });
    b.part('lids', 'head', [0.225, 0.2635, 0], s => lids(s, { face: CAT_FACE, z: 0.0425, y: 0.2635, high: 0.0345, wide: 0.024, bulge: 0.0085, color: tone(A, FROST_L, 0.45), lash: SOOT }), { tag });
    b.pair('ear', 'head', [0.208, 0.28, 0.084], s => { s.leaf([0.21, 0.27, 0.082], [0.2, 0.309, 0.127], 0.054, [0.85, 0.1, 0.35], D, '#D9C7AC', { broad: 0.62, foot: 0.95 }); if (s.fine) for (const u of [-0.008, 0.003, 0.014]) s.lock([0.2155, 0.276, 0.092 + u * 0.8], [0.212, 0.298, 0.109 + u], 0.013, [0.9, 0.1, 0.3], '#F3E9D6'); }, { chiral: true, tag });
    const T: Ring[] = [[-0.21, 0.205, 0.04], [-0.268, 0.14, 0.042], [-0.318, 0.088, 0.043], [-0.375, 0.062, 0.042], [-0.43, 0.066, 0.041], [-0.478, 0.092, 0.037], [-0.5, 0.118, 0.018]];
    // Rings on the outer half and a black tip.
    const ringed: Paint = (_, i) => (i > 4 ? SOOT : i === 1 || i === 3 ? '#4D443E' : A);
    b.part('tail', 'torso', [-0.205, 0.195, 0], s => s.limb(T, ringed, { span: [0, 3], seg: 7, bends: 2, caps: 'none' }), { tag });
    b.part('tail2', 'tail', [-0.375, 0.062, 0], s => s.limb(T, ringed, { span: [3, 6], seg: 7, bends: 2, caps: 'end' }), { tag });
    pawLeg(b, 'front', { x: 0.135, y: 0.165, k: 0.09, z: 0.066, top: 0.06, wide: 0.04, arm: 0.034, bone: 0.027, paw: 0.028, toe: 1.35, up: A, low: bands(A, A, FROST_L), toes: '#CDBFA6', tag });
    pawLeg(b, 'hind', { x: -0.15, y: 0.17, k: 0.075, z: 0.07, top: 0.082, wide: 0.045, arm: 0.04, bone: 0.025, paw: 0.028, toe: 1.45, back: 0.035, foot: -0.01, up: A, low: bands(A, A, FROST_L), tag });
    b.muzzle = [0.35, 0.19];
  },
};
/** It goes with its belly to the ground, stops dead in the middle of a step, and when it keeps watch only the eyes come up over the edge. */
function creep(j: Joints, c: Cue): void {
  droop(j, c); const stalk = c.mv * (1 - c.run), low = 0.024 * stalk * (0.55 + 0.45 * Math.sin(c.t * 0.9 + c.seed * 9)), n = j.rig.neck[0], h = j.rig.head;
  j.oy[0] -= low; j.rz[n] -= 1.6 * low; j.rz[h] += 1.6 * low;
  if (!c.peek) return;
  // Down behind the stone, then up for a long look: first one side, then the other.
  const u = (c.t * 0.13 + c.seed) % 1, up = u < 0.12 ? smooth(u / 0.12) : u < 0.7 ? 1 : u < 0.8 ? 1 - smooth((u - 0.7) / 0.1) : 0, side = Math.sin(c.t * 0.55 + c.seed * 9);
  j.rz[n] += (0.55 * up - 0.12) * c.peek; j.rz[h] -= (0.5 * up - 0.1) * c.peek; j.rx[h] += 0.24 * side * up * c.peek; j.ry[h] += 0.3 * side * up * c.peek;
}

/* ---- crested porcupine: a brush of black and white that opens like an umbrella ---- */
const BARK = '#3A2C27', BARK_D = '#231B1A', BONE = '#F3EAD6', JET = '#241C1C';
/** One quill, banded all the way along. Three-sided and hollow, for there are a great many of them. */
function quill(s: Shape, p: V3, d: V3, long: number, r: number, cuts: number[], ink: string[]): void {
  const l = Math.hypot(...d) || 1, D: V3 = [d[0] / l, d[1] / l, d[2] / l], u0: V3 = Math.abs(D[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const m = Math.hypot(...a) || 1; return [a[0] / m, a[1] / m, a[2] / m]; };
  const U = unit(cross(D, u0)), V = cross(D, U), sag = long * 0.09, n = s.fine ? 3 : 2;
  const at = (t: number, k: number): V3 => { const w = r * (t < 0.55 ? 1 : 1 - ((t - 0.55) / 0.45) ** 1.5), a = (k / n) * TAU + 0.5, c = Math.cos(a) * w, q = Math.sin(a) * w; return [p[0] + D[0] * long * t + U[0] * c + V[0] * q, p[1] + D[1] * long * t + U[1] * c + V[1] * q - sag * t * t, p[2] + D[2] * long * t + U[2] * c + V[2] * q]; };
  for (let i = 0; i < ink.length; i++) {
    const a = cuts[i], b = cuts[i + 1], f: V3[][] = [];
    for (let k = 0; k < n; k++) f.push(b > 0.999 ? [at(a, k), at(a, k + 1), at(1, 0)] : [at(a, k), at(a, k + 1), at(b, k + 1), at(b, k)]);
    s.face(f, ink[i]);
  }
}
/** A tuft of quills on the back between two stations, rooted in the skin and lying back over the rump. */
function brush(s: Shape, o: { x0: number; x1: number; y0: number; y1: number; w: number; n: number; long: number; r: number; lift: number; seed: number; dark?: number }): void {
  const n = s.fine ? o.n : Math.round(o.n * 0.42);
  for (let i = 0; i < n; i++) {
    const u = jit(i, o.seed), a = ((i + 0.5) / n) * 2 - 1, side = a * 1.62, x = o.x0 + (o.x1 - o.x0) * u, y = o.y0 + (o.y1 - o.y0) * u;
    const root: V3 = [x, y - o.w * (1 - Math.cos(side)) * 0.95, Math.sin(side) * o.w * 0.8], long = o.long * (0.72 + 0.36 * jit(i, o.seed + 1)) * (1 - 0.2 * Math.abs(a) ** 3);
    const lift = o.lift * (0.75 + 0.5 * jit(i, o.seed + 2)) * (1 - 0.55 * Math.abs(a)), dir: V3 = [-1, lift, Math.sin(side) * (0.34 + 0.2 * jit(i, o.seed + 3))];
    const k = jit(i, o.seed + 4) * 0.08;
    // Shoulder quills are mostly dark with a pale tip, the great ones of the rump are banded from root to point.
    if (o.dark && jit(i, o.seed + 5) < o.dark) quill(s, root, dir, long, o.r * (s.fine ? 0.8 : 2.4), [0, 0.7 + k, 1], [JET, BONE]);
    else quill(s, root, dir, long, o.r * (s.fine ? 1 : 2.8), s.fine ? [0, 0.34 + k, 0.55 + k, 0.8 + k * 0.6, 1] : [0, 0.42 + k, 0.78, 1], s.fine ? [JET, BONE, JET, BONE] : [BONE, JET, BONE]);
  }
}
const crested_porcupine: RigSpec = {
  size: 0.19, len: 0.8, young: 0.4, female: 0.98,
  plan: { walk: 'lateral', run: 'trot', eat: 'gnaw', sleep: ['sternal'], sit: 'sternal', headDown: -0.5, walkNeck: -0.12, runNeck: -0.05, neckMax: 1.1, tail: 'still', tailRun: 0, tailUp: 0, heave: 0.075, stride: 1.25, shy: 0.25, look: 0.9, voice: 'stamp', chin: 0.9, pose: bristle },
  build(b) {
    const kid = b.v.young, k = kid ? 0.52 : 1, tag = kid ? 'pup' : '';
    b.part('torso', null, [-0.02, 0.19, 0], s => {
      s.hull([[-0.27, 0.215, 0.13, 0.04], [-0.23, 0.262, 0.09, 0.095], [-0.12, 0.295, 0.066, 0.125], [0.02, 0.285, 0.062, 0.12], [0.14, 0.25, 0.074, 0.1], [0.21, 0.215, 0.1, 0.05]], shade(BARK_D, BARK, BARK_D, 40, 120), { seg: 9 });
      // Coarse, flat bristles on the shoulders and along the sides.
      s.thin = true; for (let i = 0; i < 14; i++) { const row = i % 3, x = 0.185 - (i / 14) * 0.36 + 0.02 * jit(i, 1), y = 0.215 - row * 0.043 + 0.012 * jit(i, 2), w = 0.098 + 0.022 * Math.cos((x + 0.05) * 7) - (row === 2 ? 0.012 : 0); both(z => s.lock([x, y, w * z], [x - 0.07 - 0.015 * jit(i, 3), y - 0.036, (w + 0.008) * z], 0.026, [0, 0.12, z], i % 4 ? BARK : '#4C3B33', i % 5 === 0 ? '#7A6353' : BARK_D)); }
    }, { tag });
    b.part('neck', 'torso', [0.15, 0.185, 0], s => {
      s.limb([[0.12, 0.18, 0.092, 0.09], [0.2, 0.19, 0.082, 0.078], [0.275, 0.187, 0.066, 0.062]], shade(BARK_D, BARK, BARK_D, 40, 130), { seg: 8 });
      // The white half collar under the throat.
      s.stamp(stripe([[0.235, 0.2], [0.226, 0.165], [0.236, 0.128], [0.252, 0.106]], [0.002, 0.015, 0.021, 0.016]), BONE, { eps: 0.004, min: 0.02 });
      s.thin = true; for (let i = 0; i < 8; i++) both(z => s.lock([0.238 - 0.002 * i, 0.197 - 0.0105 * i, (0.066 - 0.004 * Math.max(0, i - 4)) * z], [0.198 - 0.002 * i, 0.176 - 0.011 * i, (0.073 - 0.005 * Math.max(0, i - 4)) * z], 0.011, [0.1, -0.2, z], BONE, '#DCCFB6'));
    }, { tag });
    b.part('head', 'neck', [0.265, 0.19, 0], s => {
      s.grain = 1e-6;
      const short = (n: number, close: number, keep: (x: number, y: number) => boolean) => pelt(s, { n, close, both: true, long: 0.028, wide: 0.012, lift: 0.18, tint: 0.7, color: BARK, last: true, keep, flow: () => [-1, -0.35, 0] });
      // Blunt and deep-nosed, like a big guinea pig.
      s.hull([[0.215, 0.228, 0.135, 0.045], [0.258, 0.248, 0.117, 0.067], [0.308, 0.246, 0.106, 0.064], [0.352, 0.227, 0.1, 0.053], [0.386, 0.208, 0.099, 0.046], [0.409, 0.194, 0.104, 0.0375], [0.422, 0.178, 0.116, 0.022]], (a, i) => (i > 3 ? '#574439' : i > 2 ? '#47362F' : a < 40 ? BARK_D : a > 130 ? '#4F3D35' : BARK), { seg: 8 }); short(0, 110, (x, y) => x < 0.345 && Math.hypot(x - 0.326, y - 0.205) > 0.018);
      s.gaze(0.326, 0.205, 0.0088, '#120D0D', { iris: '#3A241A', lid: '#1C1412', fold: '#5B463C' });
      both(z => {
        s.leaf([0.262, 0.212, 0.058 * z], [0.24, 0.239, 0.074 * z], 0.034, [0.5, 0.1, z], '#4A3830', '#7D6355', { broad: 0.6, foot: 0.9 });       // small round ears, half lost in the bristles
        s.stamp(blot(0.0135 * z, 0.172, 0.0062, 9, 0.05, 1.15, 0.9), '#140E0E', { from: 'front', eps: 0.0022 });
        if (s.fine) for (let i = 0; i < 6; i++) { const p: V3 = [0.392 - 0.006 * (i % 3), 0.15 - 0.007 * (i >> 1), 0.0425 * z], t: V3 = [0.365 - 0.03 * i, 0.155 - 0.03 * (i % 3), (0.132 - 0.01 * (i >> 1)) * z]; s.sheet([[p, [p[0] - 0.002, p[1] + 0.0014, p[2]], t]], '#171111'); }
      });
      s.limb([[0.338, 0.112, 0.018, 0.037], [0.382, 0.107, 0.013, 0.029], [0.4, 0.106, 0.007, 0.016]], '#574439', { seg: 7 });
      s.stamp(stripe([[0, 0.166], [0, 0.152], [0, 0.124]], [0.001, 0.0034, 0.001]), '#1B1212', { from: 'front', eps: 0.002, min: 0.02 });
      s.box(0.006, 0.013, 0.011, '#E9B45C', [0.4085, 0.1155, 0]);        // orange gnawing teeth
    }, { tag });
    // The crest runs from the brow to the shoulders: long, thin and pale, and it stands up first.
    b.part('crest', 'neck', [0.235, 0.215, 0], s => { const n = s.fine ? (kid ? 24 : 54) : 16; for (let i = 0; i < n; i++) { const u = (i + jit(i, 21)) / n, z = (jit(i, 22) - 0.5) * 2, x = 0.315 - 0.2 * u, y = 0.235 + 0.014 * Math.sin(u * 3); quill(s, [x, y - 0.03 * z * z, z * 0.04], [-1, 0.78 + 0.34 * jit(i, 23) - 0.3 * Math.abs(z), z * 0.5], (0.12 + 0.13 * Math.sin(0.35 + u * 2.4) * (0.7 + 0.5 * jit(i, 24))) * k, s.fine ? 0.0022 : 0.007, [0, 0.45, 1], i % 5 === 0 ? [JET, '#8D7867'] : ['#7A6554', BONE]); } }, { tag });
    b.part('quillA', 'torso', [0.045, 0.25, 0], s => brush(s, { x0: 0.13, x1: -0.03, y0: 0.262, y1: 0.292, w: 0.122, n: kid ? 24 : 36, long: 0.2 * k, r: 0.0036, lift: 0.5, seed: 31, dark: 0.3 }), { tag });
    b.part('quillB', 'torso', [-0.09, 0.262, 0], s => brush(s, { x0: -0.02, x1: -0.16, y0: 0.29, y1: 0.28, w: 0.13, n: kid ? 24 : 41, long: 0.29 * k, r: 0.0045, lift: 0.46, seed: 41, dark: 0.08 }), { tag });
    b.part('quillC', 'torso', [-0.2, 0.225, 0], s => brush(s, { x0: -0.15, x1: -0.25, y0: 0.268, y1: 0.215, w: 0.108, n: kid ? 18 : 32, long: 0.26 * k, r: 0.0046, lift: 0.24, seed: 51 }), { tag });
    // A short tail with a bunch of hollow, open-ended quills: the rattle.
    b.part('tail', 'torso', [-0.25, 0.165, 0], s => { s.limb([[-0.24, 0.17, 0.03], [-0.3, 0.158, 0.018]], BARK_D, { seg: 6 }); for (let i = 0; i < (s.fine ? 9 : 6); i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 9); quill(s, [-0.285, 0.16, 0], [-1, 0.42 * q * Math.sin(a) - 0.05, 0.42 * q * Math.cos(a)], 0.085 * k, s.fine ? 0.0042 : 0.009, [0, 0.35, 0.98], ['#C9B79C', BONE]); } }, { tag });
    pawLeg(b, 'front', { x: 0.14, y: 0.15, k: 0.085, z: 0.066, top: 0.058, wide: 0.04, arm: 0.032, bone: 0.023, paw: 0.025, toe: 1.5, up: BARK, low: bands(BARK_D, BARK_D, '#2A2020'), toes: '#3B2C28', claw: '#8E7A66' });
    pawLeg(b, 'hind', { x: -0.15, y: 0.16, k: 0.09, z: 0.074, top: 0.082, wide: 0.05, arm: 0.042, bone: 0.027, paw: 0.027, toe: 1.9, flat: true, back: -0.02, foot: -0.02, up: BARK, low: bands(BARK_D, BARK_D, '#2A2020'), toes: '#3B2C28', claw: '#8E7A66' });
    b.muzzle = [0.42, 0.11];
  },
};
/** Fright, a warning or a chase brings the quills up. In a warning they shake, and the tail buzzes. */
function bristle(j: Joints, c: Cue): void {
  const p = c.p, warn = c.act === 'roar' ? 1 : 0, up = clamp(Math.max(p.ears * 1.15, warn * 0.75 + 0.25 * p.stamp, p.fan), 0, 1), lazy = 0.05 * Math.sin(c.t * 1.3 + c.seed * 9) * (1 - p.still) + 0.05 * c.mv * Math.sin(c.phase * TAU * 2), buzz = warn * up * Math.sin(c.t * 46);
  const set = (n: string, a: number, wide: number, shake: number) => { const i = j.at(n); if (i < 0) return; j.rz[i] -= a * up + lazy * 0.6 + 0.03 * shake * buzz; j.sz[i] = 1 + wide * up; j.ry[i] += 0.035 * shake * buzz; };
  set('crest', 0.62, 0.55, 0.6); set('quillA', 0.72, 0.42, 0.8); set('quillB', 0.8, 0.4, 1); set('quillC', 0.62, 0.55, 1.2);
  const t = j.rig.tail[0]; j.rz[t] += -0.35 * up + 0.1 * buzz; j.ry[t] += 0.16 * buzz;
}

/* ---- Japanese macaque: a red face in a grey fur hood ---- */
const MOSS = '#A8967E', MOSS_D = '#84735E', MOSS_L = '#D2C4AA', ROSE = '#DC8271', ROSE_D = '#BC6154', ROSE_L = '#EBA793';
const RED_FACE: Slice[] = [[0.268, 0.588, 0.438, 0.08], [0.31, 0.584, 0.434, 0.074, 0.56], [0.333, 0.572, 0.431, 0.064, 0.55], [0.344, 0.554, 0.431, 0.053, 0.5], [0.353, 0.531, 0.433, 0.044], [0.364, 0.51, 0.437, 0.039], [0.375, 0.494, 0.443, 0.032], [0.3815, 0.478, 0.452, 0.019]];
const japanese_macaque: RigSpec = {
  size: 0.16, len: 0.62, young: 0.36, female: 0.88,
  plan: { walk: 'lateral', run: 'gallop', eat: 'hold', hand: [0.35, 0.262, 0.03], sit: 'squat', rear: 0.86, sleep: ['huddle', 'huddle', 'side'], headDown: -0.4, stoop: [0.1, 0.1], walkNeck: 0, runNeck: 0.05, neckMax: 1.5, tail: 'still', tailRun: 0.1, heave: 0.035, shy: 0.4, look: 1.2, voice: 'roar', gape: 0.5, pose: hood },
  build(b) {
    const kid = b.v.young, tag = kid ? 'baby' : b.v.male ? 'male' : '', A = kid ? '#7C6551' : MOSS, D = kid ? '#574536' : MOSS_D, L = kid ? '#A48C74' : MOSS_L, R = kid ? '#EBAF99' : ROSE, RD = kid ? '#C98473' : ROSE_D, RL = kid ? '#F4C9B6' : ROSE_L;
    const fur = shade(D, A, L, 42, 122), body = kid ? 'baby' : '';
    b.part('torso', null, [-0.02, 0.33, 0], s => {
      s.hull([[-0.185, 0.35, 0.25, 0.06], [-0.162, 0.412, 0.208, 0.112], [-0.08, 0.455, 0.19, 0.144], [0.025, 0.471, 0.194, 0.146], [0.112, 0.47, 0.226, 0.13], [0.172, 0.442, 0.268, 0.095], [0.205, 0.395, 0.32, 0.045]], fur, { seg: 10, soft: 18 });
      s.stamp([[-0.21, 0.345], [-0.178, 0.35], [-0.16, 0.31], [-0.17, 0.262], [-0.21, 0.256]], R, { min: 0.02, eps: 0.003 }).stamp([[-0.21, 0.33], [-0.182, 0.33], [-0.176, 0.305], [-0.182, 0.278], [-0.21, 0.278]], RD, { min: 0.02, eps: 0.005 });
      // Long winter hair, laid down the back and the sides, and hanging loose under the belly.
      pelt(s, { n: kid ? 54 : 58, far: 12, both: true, long: (x, y) => (y < 0.27 ? 0.075 : 0.062) * (kid ? 0.7 : 1), wide: 0.03, lift: 0.13, hang: 0.1, tint: 0.32, color: A, keep: (x, y) => x < 0.15 && !(x < -0.165 && y < 0.35), flow: (x, y) => [-1, y > 0.4 ? -0.35 : -1.1, 0] });
    }, { tag: body });
    b.part('neck', 'torso', [0.13, 0.4, 0], s => {
      s.limb([[0.06, 0.35, 0.05, 0.07], [0.13, 0.392, 0.092, 0.11], [0.2, 0.446, 0.094, 0.108], [0.25, 0.49, 0.075, 0.084]], shade(D, A, L, 44, 116), { seg: 10, soft: 16 });
pelt(s, { n: 20, far: 6, both: true, long: 0.066, wide: 0.032, lift: 0.14, hang: 0.12, tint: 0.35, color: A, keep: (x, y) => x > 0.1, flow: () => [-0.8, -0.8, 0] });
    }, { tag: body });
    // The bare face, in skin. The fur stands round it as a piece of its own.
    b.part('head', 'neck', [0.245, 0.495, 0], s => {
      s.grain = 1e-6;
      // A flat mask, broad across the eyes and narrow at the chin, and out of its lower half a short, round muzzle.
      s.hull(RED_FACE, (a, i) => (i < 1 ? RD : i > 4 ? tone(R, RL, 0.55) : i > 3 ? tone(R, RL, 0.25) : a > 118 ? tone(R, RL, 0.4) : R), { seg: 10, soft: 12 });
      const F = (z: number, y: number, r: number, c: string, sx = 1, sy = 1, eps = 0.0015) => s.stamp(blot(z, y, r, 12, 0.03, sx, sy), c, { from: 'front', last: true, eps, min: 0.04 });
      both(z => {
        F(0.0255 * z, 0.5365, 0.0185, tone(R, RD, 0.8), 1.1, 0.86); F(0.0255 * z, 0.536, 0.0128, '#2A1613', 1.22, 0.86, 0.0025); s.frontEye(0.0255 * z, 0.536, 0.0106, kid ? '#7A5130' : '#B4732F', 0.0058);
        s.stamp(stripe([[0.01 * z, 0.5425], [0.0255 * z, 0.5488], [0.042 * z, 0.5415]], [0.0015, 0.0055, 0.0012]), tone(R, RD, 0.6), { from: 'front', last: true, eps: 0.0066, min: 0.04 });
        s.stamp(stripe([[0.012 * z, 0.524], [0.028 * z, 0.5205], [0.042 * z, 0.526]], [0.001, 0.0036, 0.001]), tone(R, RL, 0.9), { from: 'front', last: true, eps: 0.0022, min: 0.04 });
        s.stamp(blot(0.0062 * z, 0.4885, 0.0036, 8, 0.05, 0.7, 1.25), '#5A2621', { from: 'front', last: true, eps: 0.0012, min: 0.02 });
        s.stamp(stripe([[0.0115 * z, 0.5], [0.027 * z, 0.472]], [0.0022, 0.0006]), tone(R, RD, 0.45), { from: 'front', last: true, eps: 0.0012, min: 0.02 });
      });
      s.stamp(stripe([[-0.026, 0.456], [-0.013, 0.4605], [0, 0.4585], [0.013, 0.4605], [0.026, 0.456]], [0.0005, 0.002, 0.0026, 0.002, 0.0005]), '#6B2C26', { from: 'front', last: true, eps: 0.0014, min: 0.01 });
      both(z => s.stamp(stripe([[0.008 * z, 0.5555], [0.024 * z, 0.561], [0.044 * z, 0.5545]], [0.001, 0.0065, 0.001]), tone(R, RL, 0.5), { from: 'front', eps: 0.0018, min: 0.04 }));      // the light on the brow
      s.limb([[0.318, 0.445, 0.017, 0.036], [0.35, 0.4405, 0.0135, 0.029], [0.367, 0.442, 0.006, 0.015]], tone(R, RL, 0.5), { seg: 9 });
      both(z => { s.limb([[0.27, 0.537, 0.012, 0.006], [0.256, 0.543, 0.0185, 0.0075], [0.244, 0.541, 0.011, 0.005]], R, { seg: 6, z: 0.109 * z }); });
    }, { tag });
    b.part('lids', 'head', [0.245, 0.5475, 0], s => lids(s, { face: RED_FACE, z: 0.0255, y: 0.5475, high: 0.0245, wide: 0.0172, bulge: 0.0072, color: tone(R, RL, 0.25), lash: '#6B2C26' }), { tag });
    b.part('hood', 'head', [0.245, 0.495, 0], s => {
      s.hull([[0.155, 0.545, 0.455, 0.06], [0.19, 0.6, 0.425, 0.098], [0.24, 0.623, 0.413, 0.108], [0.285, 0.617, 0.415, 0.1], [0.309, 0.603, 0.424, 0.083]], shade(tone(D, A, 0.4), A, L, 58, 120), { seg: 10, soft: 16 });
      // Hair stands round the face like a hood, longest on the cheeks, and lies back over the crown.
      pelt(s, { n: 34, far: 10, both: true, long: (x, y) => (y > 0.56 ? 0.034 : y < 0.48 ? 0.062 : 0.048), hang: 0.1, wide: 0.022, lift: 0.16, tint: 0.3, color: A, keep: (x, y, z) => x < 0.3 && !(z > 0.094 && y > 0.515 && y < 0.56 && x > 0.235 && x < 0.275), flow: (x, y, z) => (y > 0.58 ? [-1, 0, z * 3] : [-0.7, -0.75, z]) });
      const m = s.detail > 1 ? 17 : s.fine ? 11 : 6; s.thin = !(s.detail > 1);
      for (let i = 0; i < m; i++) { const t = i / (m - 1), a = 0.08 + t * 2.66, out = Math.sin(a) ** 2; both(z => { const long = (0.024 + 0.03 * out) * (0.85 + 0.35 * jit(i, 31)), y = 0.511 + Math.cos(a) * 0.082, w = Math.sin(a) * 0.081, c = tone(L, A, 0.25 + 0.4 * jit(i, 32)); s.lock([0.31, y, w * z], [0.29 - 0.012 * jit(i, 33), y + (Math.cos(a) * 0.7 - 0.55 * t) * long, (w + (0.25 + 0.75 * Math.sin(a)) * long) * z], 0.19 / m + 0.004, [1, Math.cos(a) * 0.4, Math.sin(a) * 0.4 * z], c, tone(c, '#EFE6D2', 0.5)); }); }
      for (let i = 0; i < 5; i++) s.lock([0.335 - 0.004 * Math.abs(i - 2), 0.434, 0.0095 * (i - 2)], [0.314, 0.405 + 0.003 * Math.abs(i - 2), 0.016 * (i - 2)], 0.017, [0.8, -0.4, (i - 2) * 0.2], L);
      s.thin = false;
    }, { tag });
    b.part('tail', 'torso', [-0.175, 0.375, 0], s => { s.thin = true; s.limb([[-0.165, 0.37, 0.028], [-0.205, 0.378, 0.026], [-0.242, 0.366, 0.012]], A, { seg: 7 }); for (let i = 0; i < 5; i++) s.lock([-0.202, 0.385 - 0.003 * i, 0.008 * (i - 2)], [-0.262, 0.358 - 0.004 * (i % 2), 0.013 * (i - 2)], 0.026, [-0.3, 1, (i - 2) * 0.4], i % 2 ? A : L); }, { tag: body });
    const paw = kid ? '#C08B79' : '#6A4A42', nail = kid ? '#8A5D50' : '#33211D', sleeve = (keep: (x: number, y: number) => boolean) => (s: Shape) => { s.detail > 1 && pelt(s, { n: 12, close: 26, long: 0.05, wide: 0.026, lift: 0.14, hang: 0.1, tint: 0.3, keep, flow: () => [-0.5, -1, 0] }); };
    // Round at the elbow and the knee, where a squatting monkey folds up small. The hand turns on the wrist, so that it can lie on a knee or close round a fruit.
    b.leg('front', {
      hip: [0.125, 0.36, 0.112], knee: [0.1, 0.195, 0.122], ankle: [0.137, 0.036, 0.113], sole: [0.15, 0, 0.112], bend: 1, chiral: true, tag: body,
      upper: s => { s.limb([[0.12, 0.43, 0.05, 0.036], [0.126, 0.375, 0.07, 0.05], [0.112, 0.275, 0.052, 0.045], [0.1, 0.2, 0.041, 0.037], [0.099, 0.168, 0.024, 0.024]], fur, { seg: 6, z: [0.07, 0.102, 0.118, 0.122, 0.122] }); sleeve((x, y) => y < 0.38 && y > 0.22)(s); },
      lower: s => { s.limb([[0.098, 0.226, 0.024, 0.024], [0.1, 0.196, 0.04, 0.036], [0.112, 0.125, 0.036, 0.032], [0.13, 0.055, 0.0245, 0.0235], [0.137, 0.03, 0.017, 0.019]], (_, i) => (i > 2 ? tone(paw, A, 0.35) : A), { seg: 6, z: [0.122, 0.122, 0.12, 0.115, 0.113] }); sleeve((x, y) => y < 0.2 && y > 0.075)(s); },
      foot: s => { s.limb([[0.124, 0.03, 0.017, 0.018], [0.14, 0.027, 0.0205, 0.0215], [0.163, 0.018, 0.015, 0.0235], [0.18, 0.0135, 0.0105, 0.0215]], paw, { seg: 6, z: 0.112 }); hand(s, { x: 0.172, z: 0.112, palm: 0.0235, reach: 0.05, skin: paw, nail, thumb: 0.6, small: true }); },
    });
    b.leg('hind', {
      hip: [-0.1, 0.305, 0.088], knee: [-0.055, 0.172, 0.104], sole: [-0.115, 0, 0.1], bend: -1, chiral: true, tag: body,
      upper: s => { s.limb([[-0.1, 0.385, 0.06, 0.05], [-0.098, 0.31, 0.094, 0.066], [-0.075, 0.225, 0.064, 0.052], [-0.056, 0.172, 0.046, 0.042], [-0.052, 0.138, 0.026, 0.026]], fur, { seg: 6, z: [0.06, 0.086, 0.1, 0.104, 0.104] }); sleeve((x, y) => y < 0.34 && y > 0.19)(s); },
      lower: s => { s.limb([[-0.054, 0.205, 0.026, 0.026], [-0.058, 0.172, 0.044, 0.04], [-0.085, 0.105, 0.038, 0.034], [-0.115, 0.045, 0.0245, 0.0235], [-0.108, 0.02, 0.0275, 0.024], [-0.092, 0, 0.043, 0.0245, 0.032]], (_, i) => (i > 2 ? paw : A), { seg: 6, z: [0.104, 0.104, 0.103, 0.101, 0.1, 0.1], sole: true }); hand(s, { x: -0.066, z: 0.1, palm: 0.0235, reach: 0.056, skin: paw, nail, thumb: 0.8, small: true }); sleeve((x, y) => y < 0.17 && y > 0.075)(s); },
    });
    b.muzzle = [0.381, 0.438];
  },
};

/** The fur of the head goes with the face, also while a baby's is small and flat. */
function hood(j: Joints, c: Cue): void { const h = j.at('hood'); j.sx[h] = j.sx[j.rig.head]; droop(j, c); }

export const LANDLIFE_RIGS: Record<LandlifeId, RigSpec> = { gerenuk, pallas_cat, crested_porcupine, japanese_macaque };

