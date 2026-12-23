// Dinosaurs, drawn the way they are understood now: backs level, tails carried clear of the ground, hands that face each other.
// Colours are guesses, as anybody's are: countershaded for the most part, with display colour where the bone shows a display. In metres.
import type { SpeciesId } from '../core/types.ts';
import type { Plan, RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Shape, type Slice, type V2, type V3 } from './animals-rig.ts';
import { pawLeg, toeLeg } from './animals-limbs.ts';

const INK = '#1F1A20', TAU = Math.PI * 2;
/** Bars across the back, pointed below. Each is x, top, how far down it comes, width, and how far the point is swept back. */
const bars = (s: Shape, c: string, list: [number, number, number, number, number][]) => { for (const [x, y, d, w, k] of list) { s.stamp(stripe([[x, y + 0.1], [x - k * 0.45, y - d * 0.5], [x - k, y - d]], [w, w * 0.9, 0]), c); s.stamp([[x - w / 2, -d * 0.3], [x + w / 2, -d * 0.3], [x + w / 2, d * 0.3], [x - w / 2, d * 0.3]], c, { from: 'top', min: 0.72 }); } };
const DINO: Partial<Plan> = { skin: 'hide', tail: 'sway', tailRun: 0.08, tailRest: 0.04, tailUp: 0.15, walkNeck: 0, runNeck: 0, heave: 0.02, look: 0.8, shy: 0.35, oneLeg: 0 };

/* ------------------------------------------------------------------ Tyrannosaurus */
const RUST_D = '#6B3227', RUST = '#A35638', BUFF = '#E8D1A4', BAR = '#43222A', AMBER = '#E3A83A';
const tyrannosaurus: RigSpec = {
  size: 2.9, len: 11.5, young: 0.24, female: 1.05,
  plan: { ...DINO, walk: 'biped', run: 'biped', eat: 'gnaw', sleep: ['sternal'], sit: 'perch', neckMax: 1.5, headDown: -0.75, stoop: [0.25, 0.25], walkNeck: -0.12, runNeck: -0.22, stride: 1.05, lift: 0.8, tail: 'sway', shy: 0.3, look: 0.75, waterline: 0.8,
    pose: (j, c) => { for (const a of j.rig.arms) { const s = j.rig.parts[a].side; j.rz[a] = 0.1 * Math.sin(c.t * 1.1 + s) - 0.25 * c.p.df + 0.12 * c.mv * Math.sin(c.phase * TAU); j.rx[a] = -s * 0.08; } } },
  build(b) {
    const skin = shade(RUST_D, RUST, BUFF, 40, 100);
    b.part('torso', null, [0, 3.45, 0], s => {
      s.hull([[-1.0, 4.04, 2.92, 0.5], [-0.45, 4.22, 2.6, 0.7], [0.4, 4.3, 2.3, 0.82], [1.3, 4.28, 2.2, 0.86], [2.0, 4.2, 2.45, 0.7], [2.5, 4.1, 2.85, 0.45]], skin);
      bars(s, BAR, [[-0.55, 4.2, 0.95, 0.24, 0.25], [0.1, 4.28, 1.25, 0.28, 0.2], [0.8, 4.3, 1.35, 0.3, 0.15], [1.5, 4.28, 1.2, 0.28, 0.1]]);
    });
    b.part('neck', 'torso', [2.1, 3.45, 0], s => { s.limb([[1.95, 3.42, 0.82, 0.62], [2.5, 3.72, 0.7, 0.5], [2.95, 4.15, 0.58, 0.42], [3.3, 4.5, 0.44, 0.36]], skin, { seg: 8, caps: 'none' }); s.stamp(stripe([[2.05, 4.45], [2.5, 3.85], [2.6, 3.4]], [0.26, 0.24, 0]), BAR); });
    b.part('head', 'neck', [3.1, 4.4, 0], s => {
      s.hull([[2.95, 4.86, 4.2, 0.34], [3.25, 5.02, 4.06, 0.5], [3.6, 5.03, 4.08, 0.46], [4.1, 4.9, 4.1, 0.31], [4.6, 4.76, 4.12, 0.26], [4.88, 4.56, 4.15, 0.19], [4.95, 4.34, 4.18, 0.1]], (a, i) => (a > 150 ? '#8E463E' : a > 100 ? '#C07A50' : a < 40 ? RUST_D : i > 2 ? '#8F4833' : RUST), { flat: true, square: 0.75 });
      // A lit brow over the eye, rough ridge down the nose. The teeth stay behind the lips where they belong.
      for (const z of [1, -1]) s.limb([[3.36, 4.93, 0.07, 0.06], [3.66, 5.02, 0.09, 0.08], [3.98, 4.92, 0.02, 0.03]], AMBER, { seg: 5, z: [0.33 * z, 0.34 * z, 0.25 * z] });
      s.stamp(stripe([[3.95, 4.98], [4.4, 4.8], [4.8, 4.62]], [0.16, 0.12, 0.06]), AMBER, { min: 0.25 }).stamp(stripe([[3.3, 4.6], [3.62, 4.72], [3.95, 4.62]], [0.1, 0.24, 0.06]), BAR);
      s.gaze(3.68, 4.72, 0.075, '#F0C04A').gaze(3.69, 4.72, 0.035, INK);
    });
    b.part('jaw', 'head', [3.15, 4.1, 0], s => {
      s.hull([[3.05, 4.24, 3.72, 0.3], [3.5, 4.19, 3.62, 0.32], [4.1, 4.19, 3.72, 0.23], [4.6, 4.21, 3.84, 0.17], [4.84, 4.22, 3.98, 0.09]], (a, i) => (a < 40 ? '#B4574F' : BUFF), { seg: 8, flat: true });
      const t: V3[][] = []; for (let i = 0; i < 6; i++) for (const z of [1, -1]) { const x = 3.75 + i * 0.17, w = (0.17 - i * 0.017) * z; t.push([[x - 0.045, 4.1, w], [x, 4.29, w * 0.95], [x + 0.045, 4.1, w]]); } s.sheet(t, '#F4EBD6');
    });
    b.pair('arm', 'torso', [2.15, 2.85, 0.5], s => { s.limb([[2.15, 2.98, 0.17], [2.0, 2.62, 0.12], [2.2, 2.42, 0.075], [2.32, 2.4, 0.06]], bands(RUST, RUST, RUST_D), { seg: 5, z: [0.5, 0.58, 0.56, 0.54] }); for (const q of [0.51, 0.58]) s.limb([[2.3, 2.42, 0.05], [2.42, 2.34, 0.035], [2.44, 2.22, 0.003]], INK, { seg: 4, z: q }); }, { chiral: true });
    b.part('tail', 'torso', [-0.85, 3.5, 0], s => { s.hull([[-2.8, 3.92, 3.12, 0.33], [-1.8, 4.0, 2.98, 0.44], [-1.0, 4.038, 2.922, 0.498], [-0.75, 3.95, 3.0, 0.45]], skin); bars(s, BAR, [[-1.2, 4.05, 0.75, 0.24, 0.25], [-1.85, 4.0, 0.7, 0.24, 0.25], [-2.45, 3.95, 0.6, 0.22, 0.2]]); });
    b.part('tail2', 'tail', [-2.75, 3.52, 0], s => { s.hull([[-4.7, 3.83, 3.44, 0.15], [-3.7, 3.88, 3.28, 0.24], [-2.8, 3.919, 3.121, 0.329], [-2.55, 3.87, 3.17, 0.29]], skin); bars(s, BAR, [[-3.05, 3.9, 0.5, 0.2, 0.2], [-3.6, 3.88, 0.42, 0.2, 0.15], [-4.15, 3.85, 0.35, 0.18, 0.1]]); });
    b.part('tail3', 'tail2', [-4.65, 3.64, 0], s => s.hull([[-6.55, 3.66, 3.6, 0.015], [-5.6, 3.76, 3.54, 0.08], [-4.7, 3.829, 3.441, 0.149], [-4.5, 3.8, 3.47, 0.13]], (a, i) => (i === 0 ? BAR : a < 40 ? RUST_D : RUST)));
    toeLeg(b, { hip: [0.05, 3.3, 0.5], knee: [0.85, 2.15], ankle: [-0.15, 1.12], ball: [0.22, 0.2], thigh: 0.78, wide: 0.42, calf: 0.4, shin: 0.19, bone: 0.17, toe: 0.85, tw: 0.11, up: RUST, low: bands(RUST, RUST, RUST_D), foot: RUST_D, claw: INK, seg: 7, mark: s => bars(s, BAR, [[0.05, 3.4, 0.9, 0.2, 0.1], [0.6, 2.95, 0.7, 0.18, 0]]) });
    b.muzzle = [4.9, 3.95];
  },
};

/* ------------------------------------------------------------------ Velociraptor: a hawk that never took off */
const CINNA = '#D98536', CINNA_D = '#54301F', OATY = '#F3E3C6', JADE = '#2C7F7B';
const velociraptor: RigSpec = {
  size: 0.45, len: 1.8, young: 0.3, female: 0.94,
  plan: { ...DINO, skin: 'hair', walk: 'biped', run: 'sprint', eat: 'peck', drink: 'peck', sleep: ['tuck', 'sternal'], sit: 'perch', neckW: [1], neckMax: 2, headDown: -0.8, walkNeck: -0.12, runNeck: -0.35, bob: 0.1, tail: 'counter', tailRun: 0.12, tailRest: 0.1, tailUp: 0.3, stride: 1.15, shy: 0.5, look: 1.4, oneLeg: 0.15,
    // The tail fan opens a little when it runs or shows off, and steers like a rudder.
    pose: (j, c) => { const f = j.at('tail2'); j.sz[f] = 0.75 + 0.3 * c.run * c.mv + 0.5 * c.p.wing; j.rx[f] = -c.turn * 0.25; for (const w of j.rig.wings) j.rx[w] -= j.rig.parts[w].side * (0.03 * Math.sin(c.t * 1.4 + c.seed * 9) + 0.3 * c.run * c.mv); } },
  build(b) {
    const chick = b.v.young, A = chick ? '#A98D6C' : CINNA, D = chick ? '#7C6650' : CINNA_D, tag = chick ? 'down' : '', coat = shade(D, A, OATY, 40, 110);
    b.part('torso', null, [0, 0.52, 0], s => { s.hull([[-0.24, 0.6, 0.45, 0.06], [-0.12, 0.665, 0.37, 0.115], [0.08, 0.675, 0.335, 0.135], [0.22, 0.665, 0.37, 0.115], [0.31, 0.62, 0.45, 0.06]], coat); }, { tag });
    b.pair('wing', 'torso', [0.22, 0.6, 0.1], s => {
      // Folded, the long feathers of the arm lie back along the thigh.
      s.hull([[-0.12, 0.555, 0.47, 0.02], [0.06, 0.61, 0.43, 0.034], [0.2, 0.635, 0.46, 0.04], [0.29, 0.6, 0.5, 0.022]], (a, i) => (i > 1 ? A : a > 90 ? D : A), { seg: 6, z: [0.13, 0.135, 0.125, 0.11] });
      for (let i = 0; i < 5; i++) { const y = 0.55 - i * 0.027, l = (chick ? 0.22 : 0.42) - i * (chick ? 0.03 : 0.05), x = 0.1 + i * 0.014, z = 0.148 + i * 0.004; s.sheet([[[x, y + 0.022, z], [x - l * 0.78, y + 0.004 - i * 0.012, z + 0.01], [x - l, y - 0.022 - i * 0.014, z + 0.004], [x - l * 0.74, y - 0.036 - i * 0.012, z + 0.01], [x, y - 0.02, z]]], chick ? D : i === 0 ? JADE : i % 2 ? D : OATY); }
      s.limb([[0.24, 0.53, 0.026], [0.31, 0.47, 0.014], [0.3, 0.44, 0.002]], D, { seg: 4, z: 0.12 });
    }, { chiral: true, tag });
    b.part('neck', 'torso', [0.2, 0.55, 0], s => s.limb([[0.15, 0.51, 0.085, 0.085], [0.26, 0.595, 0.094, 0.082], [0.325, 0.69, 0.07, 0.062], [0.355, 0.77, 0.056, 0.052]], coat, { seg: 7, caps: 'none' }), { tag });
    b.part('head', 'neck', [0.35, 0.775, 0], s => {
      s.limb([[0.285, 0.785, 0.045, 0.043], [0.375, 0.803, 0.066, 0.058], [0.46, 0.785, 0.047, 0.041], [0.56, 0.766, 0.034, 0.029], [0.655, 0.768, 0.03, 0.022], [0.685, 0.764, 0.01, 0.012]], (a, i) => (a > 112 ? OATY : i > 2 ? D : i === 0 || a < 45 ? D : A), { seg: 8 });
      s.stamp(stripe([[0.3, 0.8], [0.42, 0.808], [0.53, 0.782]], [0.024, 0.042, 0.004]), chick ? D : JADE).gaze(0.425, 0.808, 0.0165, '#F0C04A').gaze(0.426, 0.808, 0.0085, INK).stamp(stripe([[0.42, 0.757], [0.675, 0.75]], [0.005, 0.008]), CINNA_D, { lift: 1.6 });
      if (!chick) for (const [x, y, l] of [[0.345, 0.85, 0.07], [0.31, 0.83, 0.085], [0.28, 0.79, 0.08]]) s.sheet([[[x + 0.02, y, 0], [x - l * 0.6, y + l * 0.35, 0.004], [x - l * 1.05, y + l * 0.12, 0], [x - 0.02, y - 0.035, 0]]], JADE);
    }, { tag });
    b.part('tail', 'torso', [-0.2, 0.54, 0], s => s.limb([[-0.18, 0.535, 0.085, 0.075], [-0.36, 0.555, 0.05, 0.05], [-0.62, 0.565, 0.026, 0.028]], a => (a > 120 ? D : a < 60 ? OATY : A), { caps: 'none' }), { tag });     // drawn front to back, so the angles run from below
    b.part('tail2', 'tail', [-0.6, 0.565, 0], s => {
      s.limb([[-0.58, 0.565, 0.026, 0.028], [-1.1, 0.585, 0.008]], A, { seg: 4 });
      if (chick) { s.foil([[[-0.6, 0.57, 0], [-1.0, 0.58, 0], 0.01], [[-0.7, 0.57, 0.05], [-0.95, 0.578, 0.045], 0.003]], [0, 1, 0], D).foil([[[-0.6, 0.57, 0], [-1.0, 0.58, 0], 0.01], [[-0.7, 0.57, -0.05], [-0.95, 0.578, -0.045], 0.003]], [0, 1, 0], D); return; }
      const rows: [number, number, string][] = [[-0.62, -0.78, A], [-0.76, -0.9, D], [-0.88, -1.0, OATY], [-0.98, -1.16, D]];      // barred, widest near the tip
      rows.forEach(([x0, x1, c], i) => { const w0 = 0.045 + i * 0.033, w1 = i === 3 ? 0.06 : w0 + 0.033, y = 0.572 + i * 0.006; for (const z of [1, -1]) s.sheet([[[x0, y, 0], [x0 - 0.035, y - 0.004, w0 * z], [x1 - 0.035, y, w1 * z], [x1, y + 0.006, 0]]], c); });
    }, { tag });
    toeLeg(b, { hip: [0.0, 0.5, 0.075], knee: [0.13, 0.345], ankle: [-0.055, 0.2], ball: [0.005, 0.03], thigh: 0.125, wide: 0.062, calf: 0.058, shin: 0.024, bone: 0.019, toe: 0.115, tw: 0.012, sickle: 0.05, up: bands(A, A, D), low: bands(D, '#B99A6C', '#B99A6C'), foot: '#B99A6C', claw: INK, seg: 6, tag });
    b.muzzle = [0.68, 0.742];
  },
};

/* ------------------------------------------------------------------ Triceratops */
const SLATY = '#7CA8BC', SLATY_D = '#4C7A92', SHELLY = '#E9DDC2', FLAME = '#E0684A', HORN = '#E9DCC0';
const FRILL: V2[] = [[0.42, -0.42], [0.86, -0.18], [1.12, 0.22], [1.14, 0.66], [0.92, 1.05], [0.5, 1.28], [0, 1.36], [-0.5, 1.28], [-0.92, 1.05], [-1.14, 0.66], [-1.12, 0.22], [-0.86, -0.18], [-0.42, -0.42]];
function horned(kind: 'triceratops' | 'protoceratops' | 'styracosaurus'): RigSpec {
  const spikes = kind === 'styracosaurus', beaked = kind === 'protoceratops';
  const [skinTone, shadow, crest] = beaked ? ['#DDA45B', '#975339', '#A8392C'] : spikes ? ['#C88235', '#8C4031', '#279D9B'] : [SLATY, SLATY_D, FLAME];
  return {
    size: beaked ? 0.52 : spikes ? 1.36 : 2, len: 8, young: 0.26, female: 0.95,
    plan: { ...DINO, walk: 'lateral', run: 'gallop', eat: 'graze', sleep: ['sternal'], sit: 'sternal', headDown: -0.55, neckMax: 1.4, stoop: [0.15, 0], tail: 'sway', stride: 1.15, lift: 0.8, shy: 0.18, look: 0.6, heave: 0.03, chin: 0.8 },
    build(b) {
      const calf = b.v.young, skin = shade(shadow, skinTone, SHELLY, 40, 118), fs = (calf ? 0.66 : 1) * (beaked ? 0.81 : 1);
      b.part('torso', null, [-0.1, 1.85, 0], s => {
        s.hull([[-1.8, 2.35, 1.5, 0.36], [-1.4, 2.75, 1.12, 0.78], [-0.6, 2.98, 0.88, 1.1], [0.35, 2.82, 0.82, 1.15], [1.1, 2.5, 0.85, 0.96], [1.7, 2.25, 1.05, 0.66], [1.95, 2.05, 1.2, 0.42]], skin, { seg: 8 });
        for (const [x, y, r] of [[-1.1, 2.15, 0.17], [-0.65, 2.45, 0.19], [-0.25, 2.0, 0.18], [0.2, 2.35, 0.19], [0.62, 1.9, 0.16], [0.95, 2.2, 0.15], [-0.75, 1.7, 0.14], [0.2, 1.62, 0.13]]) s.stamp(blot(x, y, r, 6, 0.15), beaked ? '#F3D193' : '#A6CCD6', { min: 0.35 }).stamp(blot(x, y, r * 0.42, 5, 0.1), shadow, { min: 0.35, lift: 1.8 });
      });
      b.part('neck', 'torso', [1.5, 1.7, 0], s => s.limb([[1.4, 1.68, 0.58, 0.6], [2.1, 1.7, 0.46, 0.44]], skin, { seg: 7, caps: 'none' }));
      b.part('head', 'neck', [2.0, 1.72, 0], s => {
        s.limb([[1.95, 1.78, 0.42, 0.44], [2.4, 1.72, 0.5, 0.45], [2.85, 1.5, 0.4, 0.33], [3.3, 1.27, 0.3, 0.2, 0.26]], (a, i) => (a > 115 ? SHELLY : a < 50 && i > 0 ? shadow : skinTone), { seg: 8, caps: 'none' });
        s.limb([[3.22, 1.3, 0.3, 0.2, 0.26], [3.55, 1.13, 0.24, 0.11, 0.2], [3.78, 0.92, 0.1, 0.045], [3.84, 0.78, 0.02, 0.015]], '#8E7F6A', { seg: 6, caps: 'none' });            // beak
        // The frill: one solid shield, bowed over the neck. It carries the display.
        const o: V3 = [2.12, 2.0, 0], cs = -0.62, sn = 0.785, bow = 0.16, m = 1.37 * fs, on = (u: number, v: number, lift: number): V3 => { const k = 0.05 + lift - bow * (u * u + v * v) * fs * fs / m; return [o[0] + cs * v * fs + sn * k, o[1] + sn * v * fs - cs * k, u * fs]; };
        s.plate(FRILL.map(([u, v]): V2 => [u * fs, v * fs]), o, [0, 0, 1], [cs, sn, 0], skinTone, { back: SHELLY, thick: 0.1, bow });
        if (!calf) for (const z of [1, -1]) for (const [u, v, r, c, l] of [[0.6, 0.62, 0.36, crest, 0.03], [0.6, 0.62, 0.19, INK, 0.055], [0.62, 0.64, 0.085, '#F4D06A', 0.075]] as [number, number, number, string, number][]) { const p = Array.from({ length: 7 }, (_, i): V3 => { const a = (-z * i * TAU) / 7; return on((u + Math.cos(a) * r * 0.85) * z, v + Math.sin(a) * r, l); }); s.face([p], c); }
        if (beaked) {
          // Protoceratops had a high beak and a low nasal boss, no brow horns.
          s.hull([[2.89, 1.788, 1.319, 0.232], [3.174, 1.754, 1.167, 0.297], [3.471, 1.582, 1.026, 0.213], [3.712, 1.338, 0.87, 0.11], [3.815, 1.022, 0.73, 0.037]], (_, i) => i > 1 ? '#65513F' : skinTone);
          s.gaze(2.718, 1.723, 0.106, '#3A241E').gaze(2.732, 1.76, 0.03, SHELLY);
          s.stamp(stripe([[2.475, 2.064], [2.63, 1.905], [2.84, 1.891]], [0.124, 0.081, 0]), shadow);
          return;
        }
        if (spikes) {
          // Three pairs sweeping back from the edge of the frill and a single nasal horn.
          for (const sign of [-1, 1]) for (const [u, v, len] of [[0.216, 1.265, 1.15], [0.646, 1.092, 1.01], [0.947, 0.76, 0.84]]) {
            const [x, y, z] = on(sign * u * fs, v * fs, 0), k = (calf ? 0.25 : 1) * len;
            s.tube([[x, y, z], [x - 0.27 * k, y + 0.327 * k, z + u * sign * k * 0.27], [x - 0.816 * k, y + 0.624 * v * k, z + u * sign * k * 0.65]], [0.163 * fs, 0.1 * fs, 0.009], HORN, 6);
          }
        } else if (!calf) for (let i = 0; i < 9; i++) { const a = -0.28 + (i / 8) * (Math.PI + 0.56), u = Math.cos(a) * 1.13, v = 0.36 + Math.sin(a) * 1.0; s.stud(on(u, v, -0.05), [cs * Math.sin(a), sn * Math.sin(a), Math.cos(a)], 0.13, 0.17, HORN, { sides: 4 }); }
        const k = calf ? 0.3 : 1; for (const z of [1, -1]) {
          if (!spikes) s.tube([[2.5, 2.05, 0.27 * z], [2.5 + 0.42 * k, 2.05 + 0.42 * k, (0.27 + 0.13 * k) * z], [2.5 + 0.92 * k, 2.05 + 0.66 * k, (0.27 + 0.17 * k) * z], [2.5 + 1.35 * k, 2.05 + 0.7 * k, (0.27 + 0.08 * k) * z]], [0.15, 0.12, 0.075, 0.008], HORN, 6);
          s.limb([[2.42, 1.45, 0.12], [2.36, 1.24, 0.02]], SHELLY, { seg: 4, z: [0.4 * z, 0.58 * z], caps: 'none' });        // cheek horn
        }
        if (spikes) s.tube([[3.12, 1.48, 0], [3.22, 1.48 + 0.52 * k, 0], [3.15, 1.48 + 1.17 * k, 0]], [0.198, 0.138, 0.007], HORN, 7);
        s.limb([[3.2, 1.5, 0.12, 0.09], [3.28, 1.5 + 0.18 * k, 0.07, 0.055], [3.36, 1.5 + 0.42 * k, 0.006, 0.006]], HORN, { seg: 5, caps: 'none' }).gaze(2.72, 1.72, 0.055);
      }, { tag: calf ? 'calf' : '' });
      b.part('jaw', 'head', [2.45, 1.32, 0], s => s.hull([[2.35, 1.4, 1.08, 0.26], [2.9, 1.25, 0.9, 0.22], [3.45, 1.0, 0.78, 0.09], [3.62, 0.92, 0.78, 0.03]], (a, i) => (i > 1 ? '#8E7F6A' : a > 60 ? SHELLY : skinTone), { seg: 6 }));
      b.part('tail', 'torso', [-1.7, 1.95, 0], s => s.hull([[-2.95, 1.98, 1.4, 0.23], [-2.3, 2.2, 1.42, 0.32], [-1.8, 2.349, 1.501, 0.359], [-1.55, 2.3, 1.55, 0.33]], skin));
      b.part('tail2', 'tail', [-2.9, 1.7, 0], s => s.hull([[-4.15, 1.5, 1.4, 0.02], [-3.5, beaked ? 2.109 : 1.78, 1.38, 0.13], [-2.95, 1.979, 1.401, 0.229], [-2.75, 1.93, 1.44, 0.2]], skin));
      const low = bands(skinTone, shadow, '#93897A');
      pawLeg(b, 'front', { x: 1.12, y: 1.5, k: 0.82, z: 0.55, top: 0.44, wide: 0.27, arm: 0.24, bone: 0.17, paw: 0.22, toe: 1.25, back: 0.12, foot: 0.05, up: skinTone, low, seg: 7 });
      pawLeg(b, 'hind', { x: -0.95, y: 2.0, k: 1.02, z: 0.52, top: 0.68, wide: 0.36, arm: 0.28, bone: 0.2, paw: 0.24, toe: 1.25, flat: true, back: -0.18, foot: -0.12, up: skinTone, low, seg: 7 });
      b.muzzle = [3.8, 0.85];
    },
  };
}
const triceratops = horned('triceratops'), styracosaurus = horned('styracosaurus'), protoceratops = horned('protoceratops');

/* ------------------------------------------------------------------ Stegosaurus */
const FERN = '#5D7A46', FERN_D = '#40552F', PRIMROSE = '#E9DFB4', ROSE = '#E27A62', ROSE_L = '#F5C08A';
const ridge = (sl: Slice[], x: number) => { for (let i = 0; i + 1 < sl.length; i++) if (x <= sl[i + 1][0]) { const t = Math.max(0, (x - sl[i][0]) / (sl[i + 1][0] - sl[i][0])); return sl[i][1] + (sl[i + 1][1] - sl[i][1]) * t; } return sl[sl.length - 1][1]; };
function plated(spiked: boolean): RigSpec {
  const [skinTone, shadow, plate, inner] = spiked ? ['#478E8F', '#2A4E5B', '#DEA24C', '#FFE4A6'] : [FERN, FERN_D, ROSE, ROSE_L];
  return {
    size: spiked ? 1.18 : 1.7, len: 6.9, young: 0.24, female: 0.95,
    plan: { ...DINO, walk: 'lateral', run: 'trot', eat: 'graze', sleep: ['sternal'], sit: 'sternal', headDown: -0.4, neckMax: 0.9, tail: 'sway', stride: 0.95, lift: 0.8, shy: 0.2, look: 0.9, heave: 0.03, chin: 0.9,
      // Frightened, it turns the business end from side to side.
      pose: (j, c) => { const k = c.act === 'hide' || c.act === 'pace' ? 1 : c.p.fan * 0.6, a = j.at('tail'), b = j.at('tail2'); j.ry[a] += 0.3 * k * Math.sin(c.t * 2.2); j.ry[b] += 0.45 * k * Math.sin(c.t * 2.2 - 0.8); } },
    build(b) {
      const calf = b.v.young, tag = calf ? 'calf' : '', skin = shade(shadow, skinTone, PRIMROSE, 40, 118), trunk: Slice[] = [[-1.2, 2.2, 1.4, 0.32], [-0.8, 2.52, 1.08, 0.62], [-0.05, 2.62, 0.82, 0.8], [0.7, 2.28, 0.74, 0.74], [1.3, 1.78, 0.76, 0.5], [1.68, 1.48, 0.86, 0.28]], t1: Slice[] = [[-2.5, 2.08, 1.56, 0.23], [-1.8, 2.12, 1.48, 0.29], [-1.2, 2.199, 1.401, 0.319], [-1.0, 2.14, 1.46, 0.28]], t2: Slice[] = [[-4.1, 2.0, 1.88, 0.03], [-3.3, 2.04, 1.72, 0.12], [-2.5, 2.079, 1.561, 0.229], [-2.32, 2.03, 1.6, 0.2]];
      // Seventeen plates in two rows that take turns, none opposite another. Biggest over the hips.
      const plates = (s: Shape, sl: Slice[], from: number, list: [number, number][]) => list.forEach(([x, h0], i) => {
        const h = h0 * (calf ? 0.45 : 1) * (spiked ? 0.58 : 1), w = h * 0.86, z = (from + i) % 2 ? 1 : -1, y = ridge(sl, x) - 0.06, o: V3 = [x, y, 0.09 * z], V: V3 = [0, 0.97, 0.24 * z], out: V2[] = [[-0.24 * w, 0], [-0.52 * w, 0.42 * h], [-0.08 * w, h], [0.46 * w, 0.46 * h], [0.3 * w, 0]];
        if (spiked && x < 0.54) {
          if (i % 2 && x > -1.2) return;
          const k = (calf ? 0.46 : 1) * (x < -2 ? 0.9 : 1);
          for (const sign of [-1, 1]) s.tube([[x, y, 0.09 * sign], [x - 0.169 * k, y + 0.389 * k, (0.09 + k * 0.158) * sign], [x - 0.466 * k, y + 0.86 * k, (0.09 + k * 0.5) * sign]], [0.108 * k, 0.076 * k, 0.005], inner, 6);
          return;
        }
        s.plate(out, o, [1, 0, 0], V, plate, { thick: 0.05 });
        const at = ([u, v]: V2, d: number): V3 => { const p: V2 = [u * 0.62 - 0.01 * w, v * 0.62 + 0.13 * h]; return [o[0] + p[0], o[1] + V[1] * p[1] - 0.24 * z * d, o[2] + V[2] * p[1] + 0.97 * d]; };
        s.face([out.map(q => at(q, 0.032)).reverse(), out.map(q => at(q, -0.032))], inner);
      });
      b.part('torso', null, [-0.05, 1.7, 0], s => { s.hull(trunk, skin);
        if (spiked && !calf) for (const sign of [-1, 1]) s.tube([[1.04, 1.46, 0.364 * sign], [0.922, 1.551, 0.66 * sign], [0.588, 1.728, 1.196 * sign]], [0.143, 0.113, 0.005], inner, 6);
        for (const [x, y] of [[-0.85, 2.0], [-0.4, 2.15], [0.08, 2.1], [0.55, 1.9], [0.98, 1.6], [-0.15, 1.65], [0.4, 1.45]]) s.stamp(blot(x, y, 0.13, 5, 0.25), shadow, { min: 0.4 }); plates(s, trunk, 0, [[1.45, 0.4], [1.08, 0.52], [0.66, 0.68], [0.22, 0.82], [-0.24, 0.9], [-0.7, 0.86], [-1.1, 0.74]]); }, { tag });
      b.part('neck', 'torso', [1.45, 1.15, 0], s => { const n: Slice[] = [[1.4, 1.6, 0.86, 0.3], [2.2, 1.42, 1.02, 0.15]]; s.limb([[1.35, 1.18, 0.38, 0.3], [1.8, 1.2, 0.25, 0.19], [2.2, 1.24, 0.17, 0.13]], skin, { seg: 7, caps: 'none' }); plates(s, n, 1, [[1.72, 0.27], [1.98, 0.21], [2.18, 0.15]]); }, { tag });
      b.part('head', 'neck', [2.18, 1.24, 0], s => { s.limb([[2.1, 1.27, 0.13, 0.12], [2.32, 1.25, 0.16, 0.13], [2.56, 1.17, 0.11, 0.09], [2.74, 1.1, 0.08, 0.06], [2.8, 1.06, 0.03, 0.03]], (a, i) => (i > 2 ? '#7E735A' : a > 115 ? PRIMROSE : a < 50 ? shadow : skinTone), { seg: 7 }); s.gaze(2.42, 1.27, 0.03).stamp(stripe([[2.36, 1.14], [2.72, 1.05]], [0.014, 0.018]), shadow); });
      b.part('tail', 'torso', [-1.12, 1.84, 0], s => { s.hull(t1, skin); plates(s, t1, 1, [[-1.48, 0.62], [-1.84, 0.5], [-2.2, 0.4]]); }, { tag });
      b.part('tail2', 'tail', [-2.45, 1.82, 0], s => {
        s.hull(t2, skin); plates(s, t2, 0, [[-2.6, 0.31], [-2.9, 0.24], [-3.16, 0.18]]);
        const k = calf ? 0.4 : 1; for (const z of [1, -1]) for (const [x, l] of [[-3.45, 0.95], [-3.82, 0.8]]) s.tube([[x, 1.93, 0.06 * z], [x - 0.12 * k, 2.0, (0.06 + l * 0.55 * k) * z], [x - 0.36 * k, 2.06, (0.06 + l * k) * z]], [0.085, 0.06, 0.004], '#EDE2C6', 5);      // held out sideways, where they do most good
      }, { tag });
      pawLeg(b, 'front', { x: 0.98, y: 1.14, k: 0.6, z: 0.4, top: 0.34, wide: 0.2, arm: 0.17, bone: 0.115, paw: 0.145, toe: 1.25, back: 0.12, foot: 0.02, up: skinTone, low: bands(skinTone, shadow, '#7E735A') });
      pawLeg(b, 'hind', { x: -0.48, y: 1.95, k: 1.02, z: 0.38, top: 0.6, wide: 0.27, arm: 0.21, bone: 0.135, paw: 0.165, toe: 1.25, flat: true, back: -0.12, foot: -0.06, up: skinTone, low: bands(skinTone, shadow, '#7E735A') });
      b.muzzle = [2.79, 1.02];
    },
  };
}
const stegosaurus = plated(false), kentrosaurus = plated(true);

/* ------------------------------------------------------------------ Ankylosaurus: a table with a hammer behind it */
const LOAM = '#8A5A40', LOAM_D = '#5C3A2F', STRAW = '#E6CF9F', PLATE = '#D3B27A';
const ankylosaurus: RigSpec = {
  size: 1.7, len: 6.9, young: 0.24,
  plan: { ...DINO, walk: 'lateral', run: 'trot', eat: 'graze', sleep: ['sternal'], sit: 'sternal', headDown: -0.3, neckMax: 0.9, tail: 'still', stride: 0.95, lift: 0.75, shy: 0.92, look: 0.6, heave: 0.025, chin: 0.9,
    // Down flat, with the club swinging level behind.
    pose: (j, c) => { const k = c.act === 'hide' ? 1 : c.act === 'pace' || c.act === 'court' ? 0.6 : 0.12, a = j.at('tail'), b = j.at('tail2'), w = Math.sin(c.t * (k > 0.5 ? 2 : 0.8) + c.seed * 9); j.ry[a] += 0.4 * k * w; j.ry[b] += 0.3 * k * w; } },
  build(b) {
    const calf = b.v.young, tag = calf ? 'calf' : '', skin = shade(LOAM_D, LOAM, STRAW, 65, 118), g = calf ? 0.6 : 1;
    b.part('torso', null, [-0.1, 1.1, 0], s => {
      s.hull([[-1.6, 1.42, 0.78, 0.45, 0.45], [-1.2, 1.66, 0.58, 0.95, 0.42], [-0.3, 1.78, 0.46, 1.26, 0.42], [0.6, 1.72, 0.46, 1.18, 0.42], [1.25, 1.55, 0.56, 0.84, 0.45], [1.6, 1.4, 0.7, 0.5, 0.5]], skin, { flat: true });
      for (const [x, w] of [[-1.15, 0.85], [-0.7, 1.05], [-0.22, 1.14], [0.26, 1.12], [0.72, 1.0], [1.12, 0.84]]) {
        const top = 1.8 - 0.12 * Math.abs(x + 0.1) ** 1.6; s.stud([x, top - 0.02, 0.2], [0, 1, 0.1], 0.17 * g, 0.09 * g, PLATE, { long: 1.15, lean: [-0.08, 0, 0] }).stud([x, top - 0.02, -0.2], [0, 1, -0.1], 0.17 * g, 0.09 * g, PLATE, { long: 1.15, lean: [-0.08, 0, 0] });
        for (const z of [1, -1]) { s.stud([x + 0.2, top - 0.1, w * 0.6 * z], [0, 0.95, 0.4 * z], 0.2 * g, 0.1 * g, PLATE, { long: 1.15, lean: [-0.09, 0, 0] }); s.stud([x, 1.16, w * 1.06 * z], [-0.25, 0.15, z], 0.16 * g, 0.3 * g, STRAW, { long: 1.4, lean: [-0.12, 0.0, 0] }); }
      }
    }, { tag });
    b.part('neck', 'torso', [1.45, 1.08, 0], s => { s.limb([[1.35, 1.06, 0.4, 0.55], [1.95, 1.08, 0.31, 0.4]], skin, { seg: 8, flat: true, caps: 'none' }); for (const x of [1.58, 1.86]) for (const [y, z, n] of [[1.42, 0.16, 0.15], [1.28, 0.42, 0.8]]) for (const q of [1, -1]) s.stud([x, y - (x - 1.58) * 0.12, z * q * (x > 1.7 ? 0.86 : 1)], [0, 1, n * q], 0.15 * g, 0.08 * g, PLATE, { long: 0.95 }); }, { tag });
    b.part('head', 'neck', [1.9, 1.1, 0], s => {
      s.hull([[1.82, 1.34, 0.86, 0.38], [2.05, 1.42, 0.8, 0.46], [2.35, 1.35, 0.78, 0.38], [2.62, 1.18, 0.78, 0.26], [2.74, 1.02, 0.8, 0.16]], (a, i) => (i > 2 ? '#75614A' : a > 118 ? STRAW : a < 65 ? LOAM_D : LOAM), { flat: true, square: 0.88 });
      for (const z of [1, -1]) s.stud([1.98, 1.34, 0.38 * z], [-0.5, 0.45, z], 0.14, 0.26 * g, STRAW, { sides: 4 }).stud([2.05, 0.96, 0.4 * z], [-0.3, -0.35, z], 0.13, 0.24 * g, STRAW, { sides: 4 }).stud([2.26, 1.36, 0.17 * z], [0, 1, 0.2 * z], 0.11, 0.06, PLATE);
      s.gaze(2.38, 1.14, 0.036);
    }, { tag });
    b.part('tail', 'torso', [-1.5, 1.12, 0], s => { s.hull([[-2.75, 1.2, 0.92, 0.18, 0.5], [-2.1, 1.32, 0.84, 0.32, 0.48], [-1.6, 1.419, 0.781, 0.449, 0.45], [-1.38, 1.37, 0.83, 0.4, 0.45]], skin, { flat: true }); for (const [x, w, y] of [[-1.72, 0.44, 1.36], [-2.1, 0.33, 1.29], [-2.46, 0.25, 1.23]]) for (const z of [1, -1]) s.stud([x, 1.1, w * z], [-0.4, 0.1, z], 0.13 * g, 0.24 * g, STRAW, { long: 1.2 }).stud([x + 0.12, y, 0.13 * z], [0, 1, 0.2 * z], 0.1 * g, 0.1 * g, PLATE); }, { tag });
    b.part('tail2', 'tail', [-2.7, 1.06, 0], s => {
      s.hull([[-3.6, 1.16, 0.98, 0.1], [-2.75, 1.199, 0.921, 0.179], [-2.55, 1.17, 0.95, 0.15]], skin, { flat: true });
      const k = calf ? 0.45 : 1; s.hull([[-4.18, 1.12, 0.98, 0.1 * k], [-4.06, 1.07 + 0.15 * k, 1.07 - 0.13 * k, 0.32 * k], [-3.8, 1.07 + 0.2 * k, 1.07 - 0.17 * k, 0.42 * k], [-3.54, 1.07 + 0.15 * k, 1.07 - 0.12 * k, 0.3 * k], [-3.42, 1.12, 1.0, 0.1]], a => (a < 60 ? PLATE : a > 120 ? LOAM_D : '#B08E5E'), { flat: true });
    }, { tag });
    pawLeg(b, 'front', { x: 0.98, y: 0.98, k: 0.5, z: 0.66, top: 0.34, wide: 0.24, arm: 0.18, bone: 0.13, paw: 0.17, toe: 1.2, back: 0.1, foot: 0.04, up: LOAM, low: bands(LOAM, LOAM_D, '#75614A') });
    pawLeg(b, 'hind', { x: -0.92, y: 1.12, k: 0.58, z: 0.66, top: 0.46, wide: 0.3, arm: 0.2, bone: 0.14, paw: 0.175, toe: 1.2, flat: true, back: -0.12, foot: -0.05, up: LOAM, low: bands(LOAM, LOAM_D, '#75614A') });
    b.muzzle = [2.73, 0.8];
  },
};

/* ------------------------------------------------------------------ Diplodocus: a bridge that walks */
const STORM = '#7E97A0', STORM_D = '#4C626F', CLOUD = '#EFE6D0', PLUMMY = '#5B4458';
const spines = (s: Shape, pts: V2[], h: number) => { for (const [x, y] of pts) s.sheet([[[x + h * 0.5, y - 0.03, 0], [x - h * 0.55, y + h, 0], [x - h * 0.5, y - 0.03, 0]]], PLUMMY); };
const diplodocus: RigSpec = {
  size: 3.5, len: 14.2, young: 0.2, female: 0.95,
  plan: { ...DINO, walk: 'pacing', run: 'pacing', eat: 'graze', sleep: ['stand', 'sternal'], sit: 'sternal', neckW: [0.5, 0.3, 0.2], neckMax: 1.9, headDown: -0.45, stride: 1, lift: 0.7, shy: 0.08, look: 0.7, heave: 0.018, browse: 0.3, tail: 'sway',
    // The whip runs a slow wave of its own, a little late at every joint.
    pose: (j, c) => { const T = j.rig.tail, k = c.act === 'pace' || c.act === 'hide' ? 2.2 : 1; for (let i = 1; i < T.length; i++) j.ry[T[i]] += (1 - c.p.still * 0.7) * k * (0.06 + 0.07 * i) * Math.sin(c.t * 0.9 * k - i * 0.95 + c.seed * 9); } },
  build(b) {
    const skin = shade(STORM_D, STORM, CLOUD, 40, 112), saddle = (s: Shape, l: [number, number, number, number, number][]) => bars(s, PLUMMY, l);
    b.part('torso', null, [-0.05, 2.5, 0], s => {
      s.hull([[-1.4, 3.05, 2.0, 0.42], [-0.9, 3.38, 1.62, 0.8], [0, 3.42, 1.42, 0.98], [0.85, 3.25, 1.45, 0.9], [1.5, 3.05, 1.7, 0.58], [1.8, 2.92, 1.95, 0.38]], skin);
      saddle(s, [[-0.95, 3.3, 0.95, 0.34, 0.1], [-0.35, 3.4, 1.15, 0.38, 0.05], [0.28, 3.38, 1.1, 0.38, 0], [0.88, 3.24, 0.95, 0.34, -0.05]]); spines(s, [[-0.9, 3.36], [-0.45, 3.42], [0, 3.42], [0.45, 3.35], [0.9, 3.24], [1.35, 3.1]], 0.24);
    });
    b.part('neck', 'torso', [1.6, 2.5, 0], s => { s.limb([[1.45, 2.45, 0.52, 0.42], [2.2, 2.6, 0.35, 0.28], [3.2, 2.78, 0.26, 0.21]], skin, { seg: 8, caps: 'none' }); saddle(s, [[1.75, 2.95, 0.55, 0.3, -0.05], [2.35, 2.95, 0.42, 0.26, -0.05], [2.9, 3.0, 0.36, 0.22, -0.05]]); spines(s, [[1.9, 2.88], [2.35, 2.94], [2.8, 2.98]], 0.2); });
    b.part('neck2', 'neck', [3.12, 2.77, 0], s => { s.limb([[3.06, 2.76, 0.265, 0.215], [3.9, 2.88, 0.215, 0.175], [4.65, 2.97, 0.18, 0.145]], skin, { seg: 8, caps: 'none' }); saddle(s, [[3.45, 3.05, 0.32, 0.2, -0.04], [3.95, 3.1, 0.28, 0.18, -0.04], [4.4, 3.13, 0.24, 0.16, -0.04]]); spines(s, [[3.3, 3.04], [3.75, 3.07], [4.2, 3.12]], 0.16); });
    b.part('neck3', 'neck2', [4.58, 2.96, 0], s => { s.limb([[4.53, 2.96, 0.183, 0.147], [5.2, 3.03, 0.155, 0.125], [5.72, 3.05, 0.135, 0.115]], skin, { seg: 7, caps: 'none' }); spines(s, [[4.7, 3.15], [5.15, 3.18]], 0.13); });
    b.part('head', 'neck3', [5.66, 3.05, 0], s => { s.limb([[5.56, 3.08, 0.12, 0.115], [5.78, 3.07, 0.17, 0.135], [6.05, 2.97, 0.135, 0.11], [6.28, 2.87, 0.115, 0.125], [6.36, 2.83, 0.06, 0.1]], (a, i) => (i > 2 ? '#8D7A72' : a > 112 ? CLOUD : a < 45 ? STORM_D : STORM), { seg: 8 }); s.gaze(5.95, 3.03, 0.03).stamp(stripe([[5.9, 2.93], [6.32, 2.79]], [0.014, 0.02]), STORM_D); });
    b.part('tail', 'torso', [-1.3, 2.62, 0], s => { s.hull([[-3.3, 2.78, 2.28, 0.23], [-2.3, 2.93, 2.16, 0.33], [-1.4, 3.049, 2.001, 0.419], [-1.15, 2.98, 2.07, 0.38]], skin); saddle(s, [[-1.55, 3.05, 0.65, 0.3, 0.1], [-2.1, 2.98, 0.52, 0.28, 0.1], [-2.65, 2.9, 0.42, 0.26, 0.08]]); spines(s, [[-1.4, 3.1], [-1.9, 3.02], [-2.4, 2.94], [-2.9, 2.86]], 0.2); });
    b.part('tail2', 'tail', [-3.25, 2.55, 0], s => { s.hull([[-5.3, 2.52, 2.32, 0.1], [-4.25, 2.66, 2.29, 0.165], [-3.3, 2.779, 2.281, 0.229], [-3.05, 2.74, 2.32, 0.2]], skin); saddle(s, [[-3.5, 2.78, 0.34, 0.24, 0.06], [-4.1, 2.72, 0.28, 0.22, 0.05], [-4.7, 2.65, 0.22, 0.2, 0.04]]); });
    b.part('tail3', 'tail2', [-5.22, 2.43, 0], s => s.limb([[-5.18, 2.43, 0.105, 0.105], [-6.0, 2.36, 0.07, 0.07], [-6.9, 2.27, 0.045, 0.045], [-7.85, 2.22, 0.008, 0.008]], bands(STORM, PLUMMY, PLUMMY), { seg: 5 }));
    const low = bands(STORM, STORM, STORM_D);
    pawLeg(b, 'front', { x: 1.0, y: 2.25, k: 1.2, z: 0.48, top: 0.48, wide: 0.28, arm: 0.26, bone: 0.18, paw: 0.215, toe: 1.05, back: 0.1, foot: 0, up: STORM, low, seg: 7 });
    pawLeg(b, 'hind', { x: -0.72, y: 2.6, k: 1.36, z: 0.46, top: 0.68, wide: 0.34, arm: 0.3, bone: 0.2, paw: 0.235, toe: 1.2, flat: true, back: -0.14, foot: -0.08, up: STORM, low, seg: 7 });
    b.muzzle = [6.35, 2.75];
  },
};

/* ------------------------------------------------------------------ Parasaurolophus: four feet for walking, two for leaving */
function ornithopod(thumb: boolean): RigSpec {
  const [MAIZE, MAIZE_D, UMBER] = thumb ? ['#7F9062', '#435839', '#304A3B'] : ['#CE9C46', '#8A5F33', '#5B3530'];
  const IVORY = '#F6E8C6', CORAL = '#E2526A';
  return {
    size: thumb ? 2.28 : 2.2, len: 8.8, young: 0.26, female: 0.94,
    plan: { ...DINO, walk: 'lateral', run: 'sprint', eat: 'browse', browse: 0.12, sleep: ['sternal'], sit: 'sternal', neckMax: 1.7, headDown: -0.35, stride: 1.05, lift: 0.85, upright: 0.3, hand: [1.75, 1.35, 0.28], shy: 0.3, look: 1, heave: 0.02, tail: 'counter', waterline: 0.75, runNeck: 0.05 },
    build(b) {
      const calf = b.v.young, k = calf ? 0.28 : b.v.male ? 1 : 0.7, skin = shade(MAIZE_D, MAIZE, IVORY, 40, 112);
      b.part('torso', null, [-0.1, 2.3, 0], s => {
        s.hull([[-1.15, 2.72, 1.95, 0.34], [-0.6, 3.0, 1.66, 0.62], [0.2, thumb ? 3.149 : 3.05, thumb ? 1.2 : 1.44, 0.76], [1.0, 2.78, thumb ? 1.118 : 1.3, 0.7], [1.7, 2.35, 1.3, 0.5], [2.05, 2.08, 1.42, 0.3]], skin);
        if (thumb) {
          s.stamp(stripe([[-1.175, 2.416], [-0.36, 2.495], [0.58, 2.419], [1.107, 2.281], [1.932, 1.93]], [0.08, 0.196, 0.203, 0.14, 0.038]), '#D6CC83');
          for (let i = 0; i < 9; i++) s.stamp(blot(-0.753 + i * 0.281, 2.057 - i * 0.026, 0.1, 6, 0.112), UMBER);
        } else bars(s, UMBER, [[-0.75, 2.9, 0.75, 0.2, 0.1], [-0.3, 3.0, 0.95, 0.22, 0.08], [0.18, 3.05, 1.05, 0.23, 0.05], [0.66, 2.92, 0.95, 0.22, 0], [1.1, 2.72, 0.8, 0.2, -0.05], [1.5, 2.46, 0.6, 0.17, -0.08]]);
      });
      b.part('neck', 'torso', [1.75, 1.82, 0], s => { s.limb([[1.62, 1.78, 0.46, 0.36], [2.2, 1.86, 0.32, 0.23], [2.62, 2.12, 0.25, 0.18], [2.88, 2.42, 0.2, 0.16]], skin, { seg: 8, caps: 'none' }); s.stamp(stripe([[1.9, 2.25], [2.1, 1.9]], [0.15, 0]), UMBER).stamp(stripe([[2.3, 2.3], [2.42, 1.98]], [0.12, 0]), UMBER); });
      b.part('head', 'neck', [2.84, 2.42, 0], s => {
        if (thumb) {
          s.hull([[2.638, 2.674, 2.282, 0.163], [2.931, 2.79, 2.109, 0.251], [3.178, 2.694, 2.018, 0.229], [3.542, 2.51, 1.98, 0.185], [3.803, 2.341, 1.96, 0.143], [3.951, 2.08, 1.917, 0.078]], (a, i) => i > 3 ? '#7C6B54' : a < 52 ? MAIZE_D : a > 117 ? IVORY : MAIZE);
          s.stamp(stripe([[3.036, 2.247], [3.524, 2.146], [3.969, 1.986]], [0.003, 0.045, 0.02]), UMBER);
          s.gaze(3.055, 2.523, 0.067, '#D4A44E').gaze(3.065, 2.523, 0.041).gaze(3.719, 2.269, 0.029);
          return;
        }
        s.limb([[2.68, 2.48, 0.16, 0.15], [2.92, 2.5, 0.25, 0.18], [3.28, 2.36, 0.2, 0.13], [3.56, 2.22, 0.12, 0.13], [3.76, 2.12, 0.085, 0.165], [3.84, 2.07, 0.03, 0.12]], (a, i) => (i > 2 ? '#8C7A62' : a > 112 ? IVORY : a < 50 ? MAIZE_D : MAIZE), { seg: 8 });
        // The horn section: nostril to nape and back again, one long hollow tube.
        const L = 1.35 * k; s.limb([[3.34, 2.5, 0.05, 0.04], [2.98, 2.72, 0.13, 0.075], [2.84 - L * 0.25, 2.8 + L * 0.09, 0.14, 0.075], [2.84 - L * 0.62, 2.8 + L * 0.2, 0.13, 0.07], [2.84 - L, 2.8 + L * 0.24, 0.05, 0.04]], (a, i) => (a > 120 ? IVORY : i === 2 ? CORAL : i === 1 ? '#F0A15A' : CORAL), { seg: 6 });
        s.gaze(3.05, 2.5, 0.045).stamp(stripe([[2.98, 2.3], [3.7, 2.06]], [0.02, 0.026]), MAIZE_D);
      }, { tag: calf ? 'calf' : b.v.male ? 'bull' : '' });
      b.part('tail', 'torso', [-1.05, 2.4, 0], s => { s.hull([[-3.0, 2.68, 2.18, 0.16], [-2.0, 2.74, 2.06, 0.25], [-1.15, 2.719, 1.951, 0.339], [-0.95, 2.65, 2.02, 0.3]], skin); bars(s, UMBER, [[-1.3, 2.75, 0.62, 0.2, 0.1], [-1.8, 2.75, 0.56, 0.19, 0.1], [-2.3, 2.72, 0.48, 0.18, 0.08], [-2.78, 2.68, 0.4, 0.17, 0.06]]); });
      b.part('tail2', 'tail', [-2.95, 2.45, 0], s => { s.hull([[-4.95, 2.48, 2.4, 0.015], [-3.95, 2.6, 2.28, 0.09], [-3.0, 2.679, 2.181, 0.159], [-2.8, 2.65, 2.21, 0.14]], skin); bars(s, UMBER, [[-3.25, 2.64, 0.32, 0.17, 0.05], [-3.75, 2.6, 0.27, 0.16, 0.05], [-4.25, 2.55, 0.2, 0.15, 0.04]]); });
      pawLeg(b, 'front', { x: 1.38, y: 1.62, k: 0.88, z: 0.3, top: 0.32, wide: 0.17, arm: 0.13, bone: 0.085, paw: 0.1, toe: 1.3, back: 0.2, foot: 0.02, up: MAIZE, low: bands(MAIZE, MAIZE_D, '#6E5B48'), markLow: thumb ? s => {
        s.tube([[1.422, 0.23, 0.343], [1.574, 0.26, 0.413], [1.712, 0.382, 0.539]], [0.097, 0.074, 0.003], IVORY, 6);
      } : undefined });
      toeLeg(b, { hip: [-0.2, 2.35, 0.38], knee: [0.36, 1.45], ankle: [-0.28, 0.68], ball: [-0.06, 0.13], thigh: 0.56, wide: 0.29, calf: 0.25, shin: 0.13, bone: 0.12, toe: 0.42, tw: 0.075, up: MAIZE, low: bands(MAIZE, MAIZE, MAIZE_D), foot: MAIZE_D, claw: '#6E5B48', mark: s => bars(s, UMBER, [[-0.2, 2.45, 0.6, 0.15, 0.05], [0.18, 2.2, 0.55, 0.14, 0.02]]) });
      b.muzzle = thumb ? [3.926, 1.941] : [3.84, 2.02];
    },
  };
}

/* ------------------------------------------------------------------ Spinosaurus: a sail in front, a paddle behind, and the face of a crocodile */
const TEAK = '#8B6A3F', TEAK_D = '#4F4630', RIVER = '#E9DBB0', EMBER = '#D9512C', EMBER_L = '#F0A048', MOSSY = '#3E4A3A';
const spinosaurus: RigSpec = {
  size: 3.3, len: 12.4, young: 0.24, female: 0.95,
  plan: { ...DINO, walk: 'biped', run: 'biped', eat: 'gnaw', sleep: ['sternal'], sit: 'perch', neckMax: 1.6, headDown: -0.55, stoop: [0.2, 0.2], walkNeck: -0.1, runNeck: -0.25, stride: 1.1, lift: 0.8, tail: 'sway', shy: 0.25, look: 0.75, waterline: 0.85, swimPitch: 0,
    pose: (j, c) => { for (const a of j.rig.arms) { const s = j.rig.parts[a].side; j.rz[a] = 0.1 * Math.sin(c.t * 1.1 + s) - 0.3 * c.p.df + 0.14 * c.mv * Math.sin(c.phase * TAU) + 0.5 * c.p.stamp * Math.max(0, Math.sin(c.t * 2.8)); j.rx[a] = -s * 0.08; } if (c.act === 'swim') for (const n of j.rig.tail) j.ry[n] += 0.22 * Math.sin(c.t * 2.4 - j.rig.parts[n].at[0] * 0.4); } },
  build(b) {
    const calf = b.v.young, h = calf ? 0.35 : 1, tag = calf ? 'calf' : '', skin = shade(TEAK_D, TEAK, RIVER, 38, 112);
    // The sail: skin stretched over spines, glowing at the edge.
    const sail = (s: Shape, out: V2[], foot: number, bars: [number, number, number][]) => { const up = (p: V2): V2 => [p[0], foot + (p[1] - foot) * h]; s.plate(out.map(up), [0, 0, 0], [1, 0, 0], [0, 1, 0], EMBER, { thick: 0.09, round: true }); s.plate(out.map(up).map(([x, y]): V2 => [x * 0.9 + 0.03, foot + (y - foot) * 0.8]), [0, 0, 0], [1, 0, 0], [0, 1, 0], TEAK, { thick: 0.12, round: true }); for (const [x, y, lean] of bars) for (const z of [0.066, -0.066]) s.face([z > 0 ? [[x - 0.08, foot, z], [x + 0.08, foot, z], [x + lean + 0.035, foot + (y - foot) * h, z], [x + lean - 0.035, foot + (y - foot) * h, z]] : [[x + 0.08, foot, z], [x - 0.08, foot, z], [x + lean - 0.035, foot + (y - foot) * h, z], [x + lean + 0.035, foot + (y - foot) * h, z]]], MOSSY); };
    b.part('torso', null, [0, 3.0, 0], s => {
      s.hull([[-1.0, 3.55, 2.5, 0.46], [-0.4, 3.8, 2.12, 0.7], [0.5, 3.92, 1.9, 0.84], [1.4, 3.88, 1.9, 0.84], [2.1, 3.76, 2.12, 0.65], [2.6, 3.65, 2.5, 0.43]], skin);
      sail(s, [[-1.35, 3.4], [-1.25, 4.5], [-0.7, 5.5], [0.2, 6.05], [1.1, 5.95], [1.85, 5.2], [2.2, 4.2], [2.2, 3.5]], 3.6, [[-0.95, 4.6, -0.12], [-0.45, 5.25, -0.12], [0.08, 5.65, -0.08], [0.6, 5.7, 0], [1.1, 5.5, 0.08], [1.58, 4.95, 0.12]]);
      for (const [x, y, r] of [[-0.6, 2.9, 0.15], [-0.1, 3.2, 0.17], [0.4, 2.75, 0.16], [0.9, 3.15, 0.17], [1.4, 2.75, 0.15], [1.8, 3.1, 0.13]]) s.stamp(blot(x, y, r, 6, 0.2, 1.3, 0.8), TEAK_D, { min: 0.3 });
    }, { tag });
    b.part('neck', 'torso', [2.2, 3.05, 0], s => { s.limb([[2.0, 3.02, 0.68, 0.55], [2.6, 3.3, 0.54, 0.4], [3.1, 3.8, 0.45, 0.33], [3.5, 4.2, 0.36, 0.29]], skin, { seg: 8, caps: 'none' }); s.stamp(stripe([[2.3, 3.95], [2.6, 3.45], [2.75, 3.05]], [0.2, 0.2, 0]), TEAK_D); });
    b.part('head', 'neck', [3.35, 4.2, 0], s => {
      s.hull([[3.18, 4.56, 3.98, 0.28], [3.5, 4.7, 3.92, 0.38], [3.88, 4.6, 3.94, 0.31], [4.35, 4.38, 3.96, 0.21], [4.85, 4.25, 3.95, 0.16], [5.25, 4.24, 3.9, 0.185], [5.44, 4.1, 3.94, 0.11]], (a, i) => (a > 150 ? '#8E463E' : a > 112 ? RIVER : a < 38 ? TEAK_D : TEAK), { square: 0.85 });
      s.plate([[-0.3, 0], [-0.12, 0.2], [0.12, 0.22], [0.34, 0]], [3.9, 4.52, 0], [1, 0, 0], [0, 1, 0], EMBER_L, { thick: 0.09, round: true });
      const t: V3[][] = []; for (let i = 0; i < 9; i++) for (const z of [1, -1]) { const x = 4.05 + i * 0.155, w = (0.255 - Math.min(i, 5) * 0.022 + (i > 6 ? 0.03 : 0)) * z, l = i > 6 || i % 3 === 0 ? 0.22 : 0.15; t.push([[x - 0.04, 3.98, w], [x + 0.01, 3.98 - l, w * 1.03], [x + 0.045, 3.98, w]]); } s.sheet(t, '#F7F0DC');
      s.gaze(3.76, 4.43, 0.062, '#F0C04A').gaze(3.77, 4.43, 0.028, INK); for (const z of [1, -1]) s.box(0.09, 0.035, 0.03, INK, [4.62, 4.22, 0.15 * z]);
    });
    b.part('jaw', 'head', [3.42, 3.92, 0], s => s.hull([[3.32, 4.02, 3.58, 0.25], [3.85, 3.98, 3.55, 0.26], [4.45, 3.95, 3.66, 0.165], [5.1, 3.9, 3.68, 0.15], [5.34, 3.9, 3.78, 0.08]], (a, i) => (a < 38 ? '#B4574F' : RIVER), { seg: 7, flat: true }));
    b.pair('arm', 'torso', [2.15, 2.6, 0.55], s => { s.limb([[2.15, 2.72, 0.24], [1.98, 2.22, 0.17], [2.3, 1.86, 0.115], [2.5, 1.78, 0.1]], bands(TEAK, TEAK, TEAK_D), { seg: 6, z: [0.55, 0.66, 0.64, 0.62] }); for (const [q, l] of [[0.54, 0.24], [0.62, 0.34], [0.7, 0.24]]) s.limb([[2.46, 1.8, 0.06], [2.46 + l * 0.7, 1.72, 0.045], [2.46 + l, 1.52, 0.004]], INK, { seg: 4, z: q }); }, { chiral: true });
    b.part('tail', 'torso', [-0.85, 3.02, 0], s => { s.hull([[-2.9, 3.35, 2.6, 0.29], [-1.8, 3.48, 2.46, 0.4], [-1.0, 3.549, 2.501, 0.459], [-0.75, 3.48, 2.56, 0.41]], skin); sail(s, [[-0.95, 3.35], [-1.3, 3.95], [-1.95, 4.12], [-2.95, 4.05], [-3.05, 3.2]], 3.35, [[-1.5, 3.95, -0.1], [-2.0, 4.0, -0.1], [-2.5, 3.98, -0.1]]); }, { tag });
    b.part('tail2', 'tail', [-2.85, 2.98, 0], s => { s.hull([[-4.9, 3.17, 2.82, 0.11], [-3.8, 3.28, 2.7, 0.19], [-2.9, 3.349, 2.601, 0.289], [-2.65, 3.3, 2.65, 0.25]], skin); sail(s, [[-2.8, 3.2], [-2.85, 4.02], [-3.7, 4.05], [-4.95, 3.75], [-5.0, 3.05]], 3.2, [[-3.2, 3.95, -0.1], [-3.75, 3.95, -0.1], [-4.3, 3.8, -0.1]]); s.plate([[-3.3, 2.75], [-3.8, 2.42], [-4.6, 2.45], [-4.95, 2.85]].map(([x, y]): V2 => [x, 2.8 + (y - 2.8) * h]), [0, 0, 0], [1, 0, 0], [0, 1, 0], EMBER, { thick: 0.08, round: true }); }, { tag });
    b.part('tail3', 'tail2', [-4.85, 2.99, 0], s => { s.hull([[-6.9, 3.03, 2.95, 0.012], [-5.9, 3.09, 2.89, 0.06], [-4.9, 3.169, 2.821, 0.109], [-4.7, 3.15, 2.85, 0.1]], skin); s.plate([[-4.85, 3.05], [-4.95, 3.72], [-5.9, 3.45], [-6.95, 3.02], [-6.0, 2.62], [-4.95, 2.52]].map(([x, y]): V2 => [x, 3 + (y - 3) * h]), [0, 0, 0], [1, 0, 0], [0, 1, 0], EMBER, { thick: 0.07 }); }, { tag });
    toeLeg(b, { hip: [0.05, 2.85, 0.5], knee: [0.78, 1.92], ankle: [-0.12, 1.0], ball: [0.24, 0.18], thigh: 0.72, wide: 0.42, calf: 0.36, shin: 0.18, bone: 0.16, toe: 0.82, tw: 0.11, up: TEAK, low: bands(TEAK, TEAK, TEAK_D), foot: TEAK_D, claw: INK, seg: 7 });
    b.muzzle = [5.42, 3.72];
  },
};

/* ------------------------------------------------------------------ Brachiosaurus: built like a crane, front legs longer than the back ones */
const SAGE = '#8C9B78', SAGE_D = '#5B6B53', BONE = '#EFE7CB', LICHEN = '#6F8064';
const brachiosaurus: RigSpec = {
  size: 3.4, len: 13.9, young: 0.2, female: 0.95,
  plan: { ...DINO, walk: 'pacing', run: 'pacing', eat: 'browse', browse: 0.1, drink: 'splay', sleep: ['stand', 'sternal'], sit: 'sternal', neckW: [0.5, 0.3, 0.2], neckMax: 3, headDown: -0.5, stride: 0.95, lift: 0.65, shy: 0.08, look: 0.6, heave: 0.016, walkNeck: -0.12, runNeck: -0.25, tail: 'sway', chin: 0.4,
    pose: (j, c) => { const N = j.rig.neck; for (let i = 0; i < N.length; i++) j.rz[N[i]] += (1 - c.p.still) * 0.03 * Math.sin(c.t * 0.5 - i * 0.7 + c.seed * 9); } },
  build(b) {
    const skin = shade(SAGE_D, SAGE, BONE, 36, 116), band = (s: Shape, l: [number, number, number, number, number][]) => bars(s, SAGE_D, l);
    b.part('torso', null, [0, 3.7, 0], s => {
      s.hull([[-2.3, 4.1, 2.6, 0.52], [-1.7, 4.72, 2.1, 1.12], [-0.4, 5.25, 1.86, 1.46], [0.9, 5.6, 2.0, 1.42], [1.8, 5.62, 2.5, 1.08], [2.45, 5.35, 3.15, 0.72]], skin, { seg: 9 });
      for (const [x, y, r] of [[-1.4, 3.7, 0.3], [-0.8, 4.4, 0.34], [-0.3, 3.4, 0.32], [0.35, 4.6, 0.36], [0.8, 3.6, 0.32], [1.35, 4.7, 0.3], [1.7, 3.9, 0.26]]) s.stamp(blot(x, y, r, 6, 0.25, 1.25, 0.85), LICHEN, { min: 0.3 });
    });
    b.part('neck', 'torso', [1.95, 4.5, 0], s => { s.limb([[1.75, 4.35, 1.05, 0.84], [2.6, 5.65, 0.68, 0.53], [3.35, 7.0, 0.48, 0.39]], skin, { seg: 9, caps: 'none' }); band(s, [[2.3, 6.35, 0.75, 0.3, -0.2], [2.75, 7.1, 0.65, 0.28, -0.2]]); });
    b.part('neck2', 'neck', [3.28, 6.88, 0], s => { s.limb([[3.23, 6.75, 0.495, 0.402], [3.85, 8.2, 0.385, 0.32], [4.3, 9.45, 0.31, 0.265]], skin, { seg: 8, caps: 'none' }); band(s, [[3.35, 8.0, 0.55, 0.26, -0.2], [3.7, 8.8, 0.5, 0.24, -0.2], [3.98, 9.5, 0.42, 0.22, -0.2]]); });
    b.part('neck3', 'neck2', [4.27, 9.38, 0], s => { s.limb([[4.24, 9.28, 0.318, 0.272], [4.6, 10.35, 0.265, 0.225], [4.92, 11.1, 0.235, 0.215]], skin, { seg: 8, caps: 'none' }); band(s, [[4.3, 10.25, 0.4, 0.2, -0.2], [4.55, 10.85, 0.36, 0.18, -0.2]]); });
    b.part('head', 'neck3', [4.88, 11.08, 0], s => {
      s.limb([[4.72, 11.16, 0.2, 0.2], [5.05, 11.26, 0.34, 0.29], [5.42, 11.08, 0.29, 0.245], [5.86, 10.82, 0.215, 0.225], [6.04, 10.74, 0.12, 0.16]], (a, i) => (i > 2 ? '#9A8A78' : a > 116 ? BONE : a < 40 ? SAGE_D : SAGE), { seg: 9 });
      s.limb([[4.98, 11.45, 0.14, 0.12], [5.2, 11.64, 0.19, 0.15], [5.46, 11.42, 0.12, 0.1]], '#B5805E', { seg: 7 });     // the high crest its nostrils sat in
      s.gaze(5.28, 11.2, 0.06).stamp(stripe([[5.3, 10.95], [5.98, 10.66]], [0.03, 0.04]), SAGE_D);
    });
    b.part('tail', 'torso', [-2.1, 3.4, 0], s => { s.hull([[-4.7, 3.05, 2.35, 0.3], [-3.4, 3.62, 2.36, 0.44], [-2.35, 4.079, 2.601, 0.519], [-2.05, 4.0, 2.7, 0.48]], skin); band(s, [[-2.7, 4.0, 0.7, 0.32, 0.15], [-3.5, 3.7, 0.55, 0.3, 0.15], [-4.2, 3.4, 0.45, 0.26, 0.12]]); });
    b.part('tail2', 'tail', [-4.62, 2.72, 0], s => { s.hull([[-7.6, 1.95, 1.86, 0.02], [-6.2, 2.42, 2.1, 0.14], [-4.7, 3.049, 2.351, 0.299], [-4.4, 3.02, 2.4, 0.28]], skin); });
    const low = bands(SAGE, SAGE_D, SAGE_D);
    pawLeg(b, 'front', { x: 1.35, y: 3.95, k: 2.15, z: 0.86, top: 0.78, wide: 0.46, arm: 0.42, bone: 0.3, paw: 0.36, toe: 1.05, back: 0.12, foot: 0, up: SAGE, low, seg: 8 });
    pawLeg(b, 'hind', { x: -1.3, y: 3.55, k: 1.8, z: 0.8, top: 0.95, wide: 0.52, arm: 0.47, bone: 0.32, paw: 0.39, toe: 1.2, flat: true, back: -0.16, foot: -0.08, up: SAGE, low, seg: 8 });
    b.muzzle = [6.06, 10.62];
  },
};

export const DINOS: Partial<Record<SpeciesId, RigSpec>> = { tyrannosaurus, velociraptor, triceratops, styracosaurus, kentrosaurus, stegosaurus, ankylosaurus, diplodocus, parasaurolophus: ornithopod(false), iguanodon: ornithopod(true), protoceratops, spinosaurus, brachiosaurus };
