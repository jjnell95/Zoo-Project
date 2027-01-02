// Dinosaurs, drawn the way they are understood now: backs level, tails carried clear of the ground, hands that face each other.
// Colours are guesses, as anybody's are: countershaded for the most part, with display colour where the bone shows a display. In metres.
import type { SpeciesId } from '../core/types.ts';
import type { Plan, RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Shape, type Slice, type V2, type V3 } from './animals-rig.ts';
import { pawLeg, toeLeg } from './animals-limbs.ts';

const INK = '#1F1A20', TAU = Math.PI * 2;
/** Bars across the back, pointed below. Each is x, top, how far down it comes, width, and how far the point is swept back. */
const bars = (s: Shape, c: string, list: [number, number, number, number, number][]) => { for (const [x, y, d, w, k] of list) { s.stamp(stripe([[x, y + 0.1], [x - k * 0.45, y - d * 0.5], [x - k, y - d]], [w, w * 0.9, 0]), c); s.stamp([[x - w / 2, -d * 0.3], [x + w / 2, -d * 0.3], [x + w / 2, d * 0.3], [x - w / 2, d * 0.3]], c, { from: 'top', min: 0.72 }); } };
export const DINO: Partial<Plan> = { skin: 'hide', tail: 'sway', tailRun: 0.08, tailRest: 0.04, tailUp: 0.15, walkNeck: 0, runNeck: 0, heave: 0.02, look: 0.8, shy: 0.35, oneLeg: 0 };

/* ------------------------------------------------------------------ Tyrannosaurus */
const RUST_D = '#6B3227', RUST = '#A35638', BUFF = '#E8D1A4', BAR = '#43222A', AMBER = '#E3A83A';
/** Recurved upper crowns alternate with a slightly narrower lower row.
 * Both are inside the lips at rest and move with their own jaw. */
function rexTeeth(s: Shape, upper: boolean): void {
  const enamel = '#F5E3BD';
  for (let i = 0; i < (upper ? 9 : 8); i++) {
    const u = (i + (upper ? 0 : .5)) / 8;
    const x = 3.74 + 1.06 * u, y = upper ? 4.185 + .059 * u : 4.1 + .034 * u;
    const length = (upper ? -.216 : .171) * (.77 + .23 * Math.sin(Math.PI * u));
    const w = (upper ? .22 : .185) - .114 * u;
    for (const side of [-1, 1]) {
      const z = side * w;
      if (s.fine) {
        s.jointed([[x,y,z], [x-.004,y+length*.49,z], [x-.036,y+length,z*.92]],
          [upper ? .056 : .043, upper ? .041 : .031, .003], enamel, 3);
      } else {
        s.sheet([[[x-.05,y,z],[x-.032,y+length,z],[x+.05,y,z]]], enamel);
      }
    }
  }
}
const tyrannosaurus: RigSpec = {
  size: 2.9, len: 11.5, young: 0.24, female: 1.05,
  plan: { ...DINO, walk: 'biped', run: 'biped', eat: 'gnaw', sleep: ['sternal'], sit: 'perch', neckMax: 1.5, headDown: -0.75, stoop: [0.25, 0.25], walkNeck: -0.12, runNeck: -0.22, stride: 1.05, lift: 0.8, tail: 'sway', shy: 0.3, look: 0.75, waterline: 0.8, bite: .96,
    pose: (j, c) => {
      for (const a of j.rig.arms) {
        const s = j.rig.parts[a].side;
        j.rz[a] = 0.1 * Math.sin(c.t * 1.1 + s) - 0.25 * c.p.df + 0.12 * c.mv * Math.sin(c.phase * TAU);
        j.rx[a] = -s * 0.08;
      }
      // Keep the gape under 56 degrees, with some lift at the skull
      // and the greater share of the motion at the lower jaw.
      j.rz[j.rig.head] += .36 * j.rz[j.rig.jaw];
    },
  },
  build(b) {
    const skin = shade(RUST_D, RUST, BUFF, 40, 100);
    b.part('torso', null, [0, 3.45, 0], s => {
      s.hull([[-1.0, 4.1, 2.78, 0.56], [-0.45, 4.3, 2.45, 0.76], [0.4, 4.4, 2.15, 0.88], [1.3, 4.38, 2.02, 0.9], [2.0, 4.3, 2.3, 0.76], [2.5, 4.18, 2.75, 0.52]], skin);
      bars(s, BAR, [[-0.55, 4.28, 1.05, 0.24, 0.25], [0.1, 4.37, 1.35, 0.28, 0.2], [0.8, 4.4, 1.45, 0.3, 0.15], [1.5, 4.37, 1.3, 0.28, 0.1]]);
    });
    b.part('neck', 'torso', [2.1, 3.45, 0], s => { s.limb([[1.95, 3.4, 0.92, 0.7], [2.5, 3.72, 0.82, 0.6], [2.95, 4.15, .7, .52, .60], [3.3, 4.5, .56, .46, .234]], skin, { seg: 8, caps: 'none' }); s.stamp(stripe([[2.0, 4.55], [2.5, 3.9], [2.6, 3.4]], [0.26, 0.24, 0]), BAR); });
    b.part('head', 'neck', [3.1, 4.4, 0], s => {
      s.hull([[2.88, 4.92, 4.16, 0.44], [3.22, 5.13, 4.04, 0.66], [3.6, 5.15, 4.06, 0.62], [4.1, 5.03, 4.1, 0.43], [4.6, 4.92, 4.12, 0.36], [4.88, 4.76, 4.15, 0.3], [4.99, 4.5, 4.18, 0.19]], (a, i) => (a > 150 ? '#8E463E' : a > 100 ? '#C07A50' : a < 40 ? RUST_D : i > 2 ? '#8F4833' : RUST), { flat: true, square: 0.75 });
      // A lit brow over the eye, rough ridge down the nose. The teeth stay behind the lips where they belong.
      for (const z of [1, -1]) s.limb([[3.34, 5.03, 0.08, 0.07], [3.66, 5.13, 0.1, 0.09], [3.98, 5.04, 0.02, 0.03]], AMBER, { seg: 5, z: [0.46 * z, 0.47 * z, 0.35 * z] });
      s.stamp(stripe([[3.95, 5.1], [4.4, 4.96], [4.84, 4.8]], [0.16, 0.12, 0.06]), AMBER, { min: 0.25 }).stamp(stripe([[3.26, 4.62], [3.62, 4.76], [3.98, 4.64]], [0.1, 0.26, 0.06]), BAR);
      s.stamp(blot(4.76, 4.56, .061, 9, .19, 1.34, .76), '#392126');
      s.gaze(3.68, 4.76, .082, INK, {iris:'#EDB343',lid:'#311E1A',fold:'#AE6031',tilt:-.09});
      rexTeeth(s, true);
    });
    b.part('jaw', 'head', [3.15, 4.1, 0], s => {
      s.hull([[3.0, 4.24, 3.62, 0.44], [3.5, 4.19, 3.48, 0.48], [4.1, 4.19, 3.6, 0.34], [4.6, 4.21, 3.76, 0.27], [4.9, 4.22, 3.94, 0.17]], (a, i) => (a < 40 ? '#B4574F' : BUFF), { seg: 8, flat: true });
      // The rear of the tongue rises to cover the throat behind the
      // tooth rows. As the jaws close it fits inside the skull.
      if (s.fine) s.hull([
        [3.24,4.31,4.04,.16],[3.42,4.52,4.03,.274],[3.58,4.395,4.09,.24],
        [3.77,4.25,4.11,.17],[4.21,4.24,4.13,.102],[4.56,4.21,4.17,.052],
      ], '#88373C', {seg:5});
      rexTeeth(s, false);
    });
    b.pair('arm', 'torso', [2.15, 2.85, 0.56], s => { s.limb([[2.15, 2.98, 0.17], [2.0, 2.62, 0.12], [2.2, 2.42, 0.075], [2.32, 2.4, 0.06]], bands(RUST, RUST, RUST_D), { seg: 5, z: [0.56, 0.64, 0.62, 0.6] }); for (const q of [0.57, 0.64]) s.limb([[2.3, 2.42, 0.05], [2.42, 2.34, 0.035], [2.44, 2.22, 0.003]], INK, { seg: 4, z: q }); }, { chiral: true });
    b.part('tail', 'torso', [-0.85, 3.5, 0], s => { s.hull([[-2.8, 3.98, 3.02, 0.38], [-1.8, 4.06, 2.86, 0.5], [-1.0, 4.098, 2.782, 0.558], [-0.75, 4.0, 2.88, 0.5]], skin); bars(s, BAR, [[-1.2, 4.1, 0.85, 0.24, 0.25], [-1.85, 4.06, 0.8, 0.24, 0.25], [-2.45, 4.01, 0.68, 0.22, 0.2]]); });
    b.part('tail2', 'tail', [-2.75, 3.52, 0], s => { s.hull([[-4.7, 3.85, 3.4, 0.17], [-3.7, 3.92, 3.2, 0.28], [-2.8, 3.979, 3.021, 0.379], [-2.55, 3.93, 3.07, 0.34]], skin); bars(s, BAR, [[-3.05, 3.96, 0.58, 0.2, 0.2], [-3.6, 3.92, 0.48, 0.2, 0.15], [-4.15, 3.88, 0.38, 0.18, 0.1]]); });
    b.part('tail3', 'tail2', [-4.65, 3.64, 0], s => s.hull([[-6.55, 3.66, 3.6, 0.015], [-5.6, 3.78, 3.52, 0.09], [-4.7, 3.849, 3.401, 0.169], [-4.5, 3.82, 3.43, 0.15]], (a, i) => (i === 0 ? BAR : a < 40 ? RUST_D : RUST)));
    // The shank ends open where the foot bone goes in, and from behind that shows as a hole. A knuckle of an ankle closes it.
    const leg = b.leg.bind(b); b.leg = (which, o, parent) => leg(which, { ...o, lower: s => { o.lower(s); s.limb([[-0.15, 1.33, 0.14, 0.13], [-0.15, 1.12, 0.26, 0.24], [-0.15, 0.92, 0.14, 0.13]], RUST_D, { z: 0.5, seg: 6 }); } }, parent);
    toeLeg(b, { hip: [0.05, 3.3, 0.5], knee: [0.85, 2.15], ankle: [-0.15, 1.12], ball: [0.22, 0.2], thigh: 0.98, wide: 0.5, calf: 0.5, shin: 0.24, bone: 0.18, toe: 0.88, tw: 0.115, kneePad: RUST, up: RUST, low: bands(RUST, RUST, RUST_D), foot: RUST_D, claw: INK, seg: 7, mark: s => bars(s, BAR, [[0.05, 3.4, 0.9, 0.2, 0.1], [0.6, 2.95, 0.7, 0.18, 0]]) });
    b.leg = leg;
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
function horned(kind: 'triceratops' | 'protoceratops' | 'styracosaurus' | 'centrosaurus'): RigSpec {
  const hooks = kind === 'centrosaurus', spikes = kind === 'styracosaurus', beaked = kind === 'protoceratops';
  const [skinTone, shadow, crest] = hooks ? ['#9D7752','#533632','#DE8036'] : beaked ? ['#DDA45B', '#975339', '#A8392C'] : spikes ? ['#C88235', '#8C4031', '#279D9B'] : [SLATY, SLATY_D, FLAME];
  return {
    size: hooks ? 1.51 : beaked ? 0.52 : spikes ? 1.36 : 2, len: 8, young: 0.26, female: 0.95,
    plan: { ...DINO, walk: 'lateral', run: 'gallop', eat: 'graze', sleep: ['sternal'], sit: 'sternal', headDown: -0.55, neckMax: 1.4, stoop: [0.15, 0], tail: 'sway', stride: 1.15, lift: 0.8, shy: 0.18, look: 0.6, heave: 0.03, chin: 0.8 },
    build(b) {
      const calf = b.v.young, skin = shade(shadow, skinTone, SHELLY, 40, 118), fs = (calf ? 0.66 : 1) * (hooks ? .96 : beaked ? 0.81 : 1);
      b.part('torso', null, [-0.1, 1.85, 0], s => {
        s.hull([[-1.8, 2.35, 1.5, 0.36], [-1.4, 2.75, 1.12, 0.78], [-0.6, 2.98, 0.88, 1.1], [0.35, 2.82, 0.82, 1.15], [1.1, 2.5, 0.85, 0.96], [1.7, 2.25, 1.05, 0.66], [1.95, 2.05, 1.2, 0.42]], skin, { seg: 8 });
        if (hooks) {
          for (let i=0;i<16;i++){
            const x=-1.34+.18*i, y=1.81+.142*Math.cos(5.8*i)-.083*x;
            s.stamp(blot(x,y,.097,7,.34,1.24,.87),'#C99A62');
            s.stamp(blot(x-.056,y+.172,.046,6,.26),'#D5AE78');
          }
          bars(s,shadow,[[-1.06,2.87,.743,.192,.17],[-.63,2.963,.725,.247,.139],[-.19,2.966,.76,.226,.11],[.37,2.851,.625,.209,.01],[.867,2.659,.621,.223,.091]]);
        } else for (const [x, y, r] of [[-1.1, 2.15, 0.17], [-0.65, 2.45, 0.19], [-0.25, 2.0, 0.18], [0.2, 2.35, 0.19], [0.62, 1.9, 0.16], [0.95, 2.2, 0.15], [-0.75, 1.7, 0.14], [0.2, 1.62, 0.13]]) s.stamp(blot(x, y, r, 6, 0.15), beaked ? '#F3D193' : '#A6CCD6', { min: 0.35 }).stamp(blot(x, y, r * 0.42, 5, 0.1), shadow, { min: 0.35, lift: 1.8 });
      });
      b.part('neck', 'torso', [1.5, 1.7, 0], s => s.limb([[1.4, 1.68, 0.58, 0.6], [2.1, 1.7, 0.46, 0.44]], skin, { seg: 7, caps: 'none' }));
      b.part('head', 'neck', [2.0, 1.72, 0], s => {
        s.limb([[1.95, 1.78, 0.42, 0.44], [2.4, 1.72, 0.5, 0.45], [2.85, 1.5, 0.4, 0.33], [3.3, 1.27, 0.3, 0.2, 0.26]], (a, i) => (a > 115 ? SHELLY : a < 50 && i > 0 ? shadow : skinTone), { seg: 8, caps: 'none' });
        s.limb([[3.22, 1.3, 0.3, 0.2, 0.26], [3.55, 1.13, 0.24, 0.11, 0.2], [3.78, 0.92, 0.1, 0.045], [3.84, 0.78, 0.02, 0.015]], '#8E7F6A', { seg: 6, caps: 'none' });            // beak
        // The frill: one solid shield, bowed over the neck. It carries the display.
        const o: V3 = [2.12, 2.0, 0], cs = -0.62, sn = 0.785, bow = 0.16, m = 1.37 * fs, on = (u: number, v: number, lift: number): V3 => { const k = 0.05 + lift - bow * (u * u + v * v) * fs * fs / m; return [o[0] + cs * v * fs + sn * k, o[1] + sn * v * fs - cs * k, u * fs]; };
        s.plate(FRILL.map(([u, v]): V2 => [u * fs, v * fs]), o, [0, 0, 1], [cs, sn, 0], hooks ? '#9B6C48' : skinTone, { back: hooks ? '#AC8561' : SHELLY, thick: 0.1, bow });
        if (!calf && !hooks) for (const z of [1, -1]) for (const [u, v, r, c, l] of [[0.6, 0.62, 0.36, crest, 0.03], [0.6, 0.62, 0.19, INK, 0.055], [0.62, 0.64, 0.085, '#F4D06A', 0.075]] as [number, number, number, string, number][]) { const p = Array.from({ length: 7 }, (_, i): V3 => { const a = (-z * i * TAU) / 7; return on((u + Math.cos(a) * r * 0.85) * z, v + Math.sin(a) * r, l); }); s.face([p], c); }
        if (beaked) {
          // Protoceratops had a high beak and a low nasal boss, no brow horns.
          s.hull([[2.89, 1.788, 1.319, 0.232], [3.174, 1.754, 1.167, 0.297], [3.471, 1.582, 1.026, 0.213], [3.712, 1.338, 0.87, 0.11], [3.815, 1.022, 0.73, 0.037]], (_, i) => i > 1 ? '#65513F' : skinTone);
          s.gaze(2.718, 1.723, 0.106, '#3A241E').gaze(2.732, 1.76, 0.03, SHELLY);
          s.stamp(stripe([[2.475, 2.064], [2.63, 1.905], [2.84, 1.891]], [0.124, 0.081, 0]), shadow);
          return;
        }
        if (hooks) {
          const g = calf ? .3 : 1;
          // Paired hooks grow over the display surface and the single
          // nasal horn projects forward of the eyes.
          for(const d of [-1,1]){
            if(!calf)for(let i=0;i<9;i++){
              const a=i*.208-.68,u=d*(.562+.382*Math.cos(a)),v=.425+.532*Math.sin(a);
              s.tube([on(u,v,.027),on(u*.68,v*.71,.043)],[.051,.016],i%2?'#D69255':'#C07446',5);
            }
            const [x,y,z] = on(.254*d,1.227,-.045);
            s.tube([[x,y,z],[x-.04*g,y+.26*g,z],[x+.14*g,y+.34*g,z],[x+.414*g,y+.142*g,z*.9],[x+.458*g,y-.05*g,z*.91]], [.126*fs,.09*g,.072*g,.042*g,.004],HORN,6);
            for(const [u,v] of [[.723,1.12],[.957,.81],[1.097,.482],[1.058,.016],[.911,-.19]])
              s.stud(on(u*d,v,-.083),[-.32,.47,d*.82],.112*fs,.207*fs,HORN,{sides:6});
            s.stud([2.529,2.01,.242*d],[.18,.91,.45*d],.132,.189*g,HORN);
            s.stud([2.473,1.426,.386*d],[-.12,-.45,.787*d],.145,.261*g,shadow);
          }
          s.limb([[2.919,1.635,.218,.193],[3.048,1.761,.181,.161],[3.043+.094*g,1.76+.324*g,.18*g,.168*g],[3.04+.226*g,1.758+.681*g,.098*g],[3.041+.56*g,1.761+1.14*g,.006]],bands(shadow,'#B49067',HORN,HORN),{seg:8});
          s.stamp(stripe([[2.307,1.8],[2.757,1.661],[3.117,1.462]],[.063,.121,.014]),shadow);
          s.gaze(2.711,1.737,.082,'#E1AD5D').gaze(2.716,1.736,.047).gaze(3.149,1.469,.03);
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
function armored(spiny:boolean):RigSpec {
  const [LOAM,LOAM_D,STRAW,PLATE]=spiny?['#75634C','#51463E','#D0B58C','#947452']:['#8A5A40','#5C3A2F','#E6CF9F','#D3B27A'];
  return {
    size: spiny?1.65:1.7, len: 6.9, young: 0.24,
    plan: { ...DINO, walk: 'lateral', run: 'trot', eat: 'graze', sleep: ['sternal'], sit: 'sternal', headDown: -0.3, neckMax: 0.9, tail: 'still', stride: 0.95, lift: 0.75, shy: 0.92, look: 0.6, heave: 0.025, chin: 0.9,
      // Down flat, with the club swinging level behind.
      pose: (j, c) => { const k = spiny ? .28 : c.act === 'hide' ? 1 : c.act === 'pace' || c.act === 'court' ? 0.6 : 0.12, a = j.at('tail'), b = j.at('tail2'), w = Math.sin(c.t * (k > 0.5 ? 2 : 0.8) + c.seed * 9); j.ry[a] += 0.4 * k * w; j.ry[b] += 0.3 * k * w; } },
    build(b) {
      const calf = b.v.young, tag = calf ? 'calf' : '', skin = shade(LOAM_D, LOAM, STRAW, 65, 118), g = calf ? 0.6 : 1;
      b.part('torso', null, [-0.1, 1.1, 0], s => {
        s.hull([[-1.6, 1.42, 0.78, 0.45, 0.45], [-1.2, 1.66, 0.58, 0.95, 0.42], [-0.3, 1.78, 0.46, 1.26, 0.42], [0.6, 1.72, 0.46, 1.18, 0.42], [1.25, 1.55, 0.56, 0.84, 0.45], [1.6, 1.4, 0.7, 0.5, 0.5]], skin, { flat: true });
        if(spiny){
          // Keels run fore and aft. The largest shoulder spines point
          // forward, followed by shorter, lateral pairs over the ribs.
          for(const d of [-1,1]){
            for(const [x,y,z,v,w,h,r] of [[1.27,1.278,.741,.712,.785,.193,.199],[1.006,1.29,.94,.649,.84,.107,.173],[.658,1.27,1.006,.29,.753,.143,.186],[.34,1.212,1.066,-.056,.539,.157,.127]]){
              s.tube([[x,y,z*d],[x+v*g*.396,y+.089,d*(z+w*g*.46)],[x+v*g,y+h*g,d*(z+w*g)]],[r*g,.106*g,.007],STRAW,6);
            }
            for(let i=0;i<7;i++){
              const x=-1.188+.38*i, y=1.765-.15*x*x;
              s.stud([x,y-.017,.351*d],[0,.95,.36*d],.16*g,.163*g,PLATE,{sides:8,long:1.11,lean:[-.137,0,0]});
              s.stud([x-.07,y-.08,.668*d],[0,.83,.44*d],.16*g,.183*g,'#82654D',{sides:8,long:1.3,lean:[-.12,0,0]});
            }
          }
        }
        if(spiny)for(const d of [-1,1])for(let i=0;i<11;i++){
          const x=-1.338+.235*i, y=1.427-.109*x*x;
          s.stud([x,y,d*(1.08-.264*x*x)],[-.138,.635,.614*d],.136*g,.185*g,'#806148',{sides:6,lean:[-.092,0,0]});
        }
        for (const [x, w] of [[-1.15, 0.85], [-0.7, 1.05], [-0.22, 1.14], [0.26, 1.12], [0.72, 1.0], [1.12, 0.84]]) {
          const top = 1.8 - 0.12 * Math.abs(x + 0.1) ** 1.6; s.stud([x, top - 0.02, 0.2], [0, 1, 0.1], 0.17 * g, 0.09 * g, PLATE, { sides:spiny?8:4, long: 1.15, lean: [-0.08, 0, 0] }).stud([x, top - 0.02, -0.2], [0, 1, -0.1], 0.17 * g, 0.09 * g, PLATE, { sides:spiny?8:4, long: 1.15, lean: [-0.08, 0, 0] });
          for (const z of [1, -1]) { s.stud([x + 0.2, top - 0.1, w * 0.6 * z], [0, 0.95, 0.4 * z], 0.2 * g, 0.1 * g, PLATE, { sides:spiny?8:4, long: 1.15, lean: [-0.09, 0, 0] }); s.stud([x, 1.16, w * 1.06 * z], [-0.25, 0.15, z], 0.16 * g, 0.3 * g, STRAW, { long: 1.4, lean: [-0.12, 0.0, 0] }); }
        }
      }, { tag });
      b.part('neck', 'torso', [1.45, 1.08, 0], s => { s.limb([[1.35, 1.06, 0.4, 0.55], [1.95, 1.08, 0.31, 0.4]], skin, { seg: 8, flat: true, caps: 'none' }); for (const x of [1.58, 1.86]) for (const [y, z, n] of [[1.42, 0.16, 0.15], [1.28, 0.42, 0.8]]) for (const q of [1, -1]) s.stud([x, y - (x - 1.58) * 0.12, z * q * (x > 1.7 ? 0.86 : 1)], [0, 1, n * q], 0.15 * g, 0.08 * g, PLATE, { long: 0.95 }); }, { tag });
      b.part('head', 'neck', [1.9, 1.1, 0], s => {
        if(spiny){
          s.hull([[1.753,1.367,.861,.369],[2.083,1.418,.842,.352],[2.34,1.329,.768,.289],[2.557,1.248,.741,.201],[2.75,1.079,.728,.159],[2.791,.983,.785,.119]],(a,i)=>i>3?'#403631':a<75?LOAM_D:a>129?STRAW:LOAM,{seg:10});
          s.stamp(stripe([[2.216,.895],[2.556,.852],[2.819,.837]],[.003,.024,.014]),INK);
          s.gaze(2.329,1.139,.061,'#EAA749').gaze(2.332,1.14,.038).gaze(2.645,1.079,.026);
          for(const d of [-1,1]) for(let i=0;i<3;i++)s.stud([1.899+.154*i,1.36,.172*d],[0,.94,.3*d],.105,.054,PLATE);
          return;
        }
        s.hull([[1.82, 1.34, 0.86, 0.38], [2.05, 1.42, 0.8, 0.46], [2.35, 1.35, 0.78, 0.38], [2.62, 1.18, 0.78, 0.26], [2.74, 1.02, 0.8, 0.16]], (a, i) => (i > 2 ? '#75614A' : a > 118 ? STRAW : a < 65 ? LOAM_D : LOAM), { flat: true, square: 0.88 });
        for (const z of [1, -1]) s.stud([1.98, 1.34, 0.38 * z], [-0.5, 0.45, z], 0.14, 0.26 * g, STRAW, { sides: 4 }).stud([2.05, 0.96, 0.4 * z], [-0.3, -0.35, z], 0.13, 0.24 * g, STRAW, { sides: 4 }).stud([2.26, 1.36, 0.17 * z], [0, 1, 0.2 * z], 0.11, 0.06, PLATE);
        s.gaze(2.38, 1.14, 0.036);
      }, { tag });
      b.part('tail', 'torso', [-1.5, 1.12, 0], s => { s.hull([[-2.75, 1.2, 0.92, 0.18, 0.5], [-2.1, 1.32, 0.84, 0.32, 0.48], [-1.6, 1.419, 0.781, 0.449, 0.45], [-1.38, 1.37, 0.83, 0.4, 0.45]], skin, { flat: true }); for (const [x, w, y] of [[-1.72, 0.44, 1.36], [-2.1, 0.33, 1.29], [-2.46, 0.25, 1.23]]) for (const z of [1, -1]) s.stud([x, 1.1, w * z], [-0.4, 0.1, z], 0.13 * g, 0.24 * g, STRAW, { long: 1.2 }).stud([x + 0.12, y, 0.13 * z], [0, 1, 0.2 * z], 0.1 * g, 0.1 * g, PLATE); }, { tag });
      b.part('tail2', 'tail', [-2.7, 1.06, 0], s => {
        if(spiny){
          s.hull([[-4.142,.89,.842,.022],[-3.543,1.026,.864,.093],[-3.036,1.152,.896,.144],[-2.745,1.199,.921,.178],[-2.55,1.17,.95,.15]],skin);
          for(let i=0;i<6;i++)for(const d of [-1,1]) s.stud([-2.81-.183*i,1.142-.038*i,d*(.128-.014*i)],[-.61,.38,d],.096*g,(.148-.011*i)*g,PLATE);
          return;
        }
        s.hull([[-3.6, 1.16, 0.98, 0.1], [-2.75, 1.199, 0.921, 0.179], [-2.55, 1.17, 0.95, 0.15]], skin, { flat: true });
        const k = calf ? 0.45 : 1; s.hull([[-4.18, 1.12, 0.98, 0.1 * k], [-4.06, 1.07 + 0.15 * k, 1.07 - 0.13 * k, 0.32 * k], [-3.8, 1.07 + 0.2 * k, 1.07 - 0.17 * k, 0.42 * k], [-3.54, 1.07 + 0.15 * k, 1.07 - 0.12 * k, 0.3 * k], [-3.42, 1.12, 1.0, 0.1]], a => (a < 60 ? PLATE : a > 120 ? LOAM_D : '#B08E5E'), { flat: true });
      }, { tag });
      pawLeg(b, 'front', { x: 0.98, y: 0.98, k: 0.5, z: 0.66, top: 0.34, wide: 0.24, arm: 0.18, bone: 0.13, paw: 0.17, toe: 1.2, back: 0.1, foot: 0.04, up: LOAM, low: bands(LOAM, LOAM_D, '#75614A') });
      pawLeg(b, 'hind', { x: -0.92, y: 1.12, k: 0.58, z: 0.66, top: 0.46, wide: 0.3, arm: 0.2, bone: 0.14, paw: 0.175, toe: 1.2, flat: true, back: -0.12, foot: -0.05, up: LOAM, low: bands(LOAM, LOAM_D, '#75614A') });
      b.muzzle = [2.73, 0.8];
    },
  };
}
const ankylosaurus=armored(false), edmontonia=armored(true);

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
function ornithopod(kind: 'iguanodon' | 'parasaurolophus' | 'corythosaurus'): RigSpec {
  const thumb = kind === 'iguanodon', helmet = kind === 'corythosaurus';
  const [MAIZE, MAIZE_D, UMBER] = helmet ? ['#70806A','#3C5246','#243C36'] : thumb ? ['#7F9062', '#435839', '#304A3B'] : ['#CE9C46', '#8A5F33', '#5B3530'];
  const IVORY = '#F6E8C6', CORAL = '#E2526A';
  return {
    size: helmet ? 1.94 : thumb ? 2.28 : 2.2, len: 8.8, young: 0.26, female: 0.94,
    plan: { ...DINO, walk: 'lateral', run: 'sprint', eat: 'browse', browse: 0.12, sleep: ['sternal'], sit: 'sternal', neckMax: 1.7, headDown: -0.35, stride: 1.05, lift: 0.85, upright: 0.3, hand: [1.75, 1.35, 0.28], shy: 0.3, look: 1, heave: 0.02, tail: 'counter', waterline: 0.75, runNeck: 0.05 },
    build(b) {
      const calf = b.v.young, k = calf ? 0.28 : b.v.male ? 1 : 0.7, skin = shade(MAIZE_D, MAIZE, IVORY, 40, 112);
      b.part('torso', null, [-0.1, 2.3, 0], s => {
        s.hull([[-1.15, 2.72, 1.95, 0.34], [-0.6, 3.0, 1.66, 0.62], [0.2, thumb ? 3.149 : 3.05, thumb ? 1.2 : 1.44, 0.76], [1.0, 2.78, thumb ? 1.118 : 1.3, 0.7], [1.7, 2.35, 1.3, 0.5], [2.05, 2.08, 1.42, 0.3]], skin);
        if (helmet) {
          s.stamp(stripe([[-1.126,2.364],[-.53,2.575],[.248,2.626],[.972,2.42],[1.914,1.81]],[.099,.162,.224,.178,.042]),'#D2BF70');
          for(let i=0;i<12;i++) {
            const x=-.97+.237*i, y=2.545-.241*x*x-.037*x;
            s.stamp(blot(x,y-.377,.094,7,.188,1.16),UMBER);
            s.stamp(blot(x+.078,y-.216,.047,6,.32),'#EAD99D');
          }
        } else if (thumb) {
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
        if (helmet) {
          // The laterally compressed helmet extends directly above the skull.
          const base=2.58,h=.29+.652*k;
          s.hull([[2.281,base+.283*h,base+.077*h,.047],[2.426,base+.694*h,base+.011*h,.106],[2.768,base+.958*h,base-.094,.138],[3.034,base+.884*h,base-.125,.128],[3.191,base+.615*h,base-.119,.122],[3.279,base+.148*h,base-.137,.067]],shade('#F0AE53','#B95830',MAIZE_D,62,125),{seg:9});
          for(let i=0;i<6;i++){
            const x=2.541+i*.1;
            s.stamp(stripe([[2.862+(x-2.79)*.41,base+.144*h],[x,base+.484*h],[x+(x-2.791)*.49,base+.918*h]],[.011,.031,.007]),'#783C32');
          }
          s.stamp(stripe([[2.748,2.47],[3.072,2.48],[3.54,2.204]],[.041,.126,.005]),UMBER);
          s.gaze(3.053,2.476,.071,'#FFBB56').gaze(3.055,2.472,.043).gaze(3.541,2.287,.024);
          s.stamp(stripe([[3.112,2.285],[3.51,2.137],[3.814,2.083]],[.003,.028,.015]),UMBER);
          return;
        }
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

// Stockier than the smaller raptor, with a deep snout, a raised claw and
// long trailing quills. The short down of the young is a different coat.
const utahraptor:RigSpec = {
  size:1.4,len:5.34,young:.236,female:.96,
  plan:{...DINO,skin:'hair',walk:'biped',run:'sprint',eat:'gnaw',drink:'peck',sleep:['tuck','sternal'],sit:'perch',tail:'counter',neckMax:2.04,headDown:-.67,stoop:[.32,.161],stride:1.19,tailUp:.169,oneLeg:0,
    pose(j,c){
      const w=.15+.38*c.p.wing+.25*c.mv*c.run;
      j.sz[j.at('tail3')]=.92+.48*w;
      j.rx[j.at('tail3')]=-.27*c.turn;
      for(const i of j.rig.wings){
        j.rx[i]-=w*j.rig.parts[i].side;
        j.rz[i]=-.22*w+.086*Math.sin(c.t*7.1);
      }
    }},
  build(b){
    const chick=b.v.young, dark=chick?'#745337':'#252331', feather=chick?'#CB9957':'#6E5846', cap=chick?'#956442':'#315554', tip='#DFB572', foot='#AA895A';
    const tag=feather,coat=shade(dark,feather,'#D5B883',42,114);
    b.part('torso',null,[0,1.48,0],s=>{
      s.hull([[-.571,1.72,1.318,.187],[-.271,1.896,1.102,.326],[.228,1.902,1.018,.412],[.584,1.827,1.054,.355],[.806,1.725,1.238,.236]],coat,{seg:10});
      for(let i=0;i<12;i++){
        const x=-.42+.097*i,y=1.851-.5*(x-.175)**2;
        s.lock([x,y-.016,0],[x-.296,y+.081,0],.047,[0,0,1],dark,cap);
      }
    },{tag});
    b.pair('wing','torso',[.534,1.537,.276],s=>{
      s.limb([[.589,1.535,.103],[.299,1.49,.135],[.18,1.416,.097],[.365,1.216,.118],[.649,1.14,.084],[.901,1.17,.044]],coat,{z:[.259,.361,.417,.459,.475,.505],seg:6});
      for(let i=0;i<15;i++){
        const x=.243+.038*i,y=1.49-.331*Math.sin(i*.102),z=.478+.049*Math.sin(i*.196),l=(.826-i*.021)*(chick?.49:1);
        s.lock([x,y,z-.067],[x-l,y-.227-.254*Math.sin(i*.112),z],.076,[0,.55,1],i<6?cap:dark,i%4===0?tip:feather);
        s.lock([x+.043,y+.063,z-.048],[x-.233,y-.173,z+.029],.061,[0,.7,1],i%3?dark:cap,i%4===0?'#D9B876':'#807863');
      }
      for(let i=0;i<3;i++)s.limb([[.78,1.17-i*.038,.037],[.903+.043*i,1.125-i*.053,.03],[.919+.049*i,1.033-i*.038,.009],[.88+.041*i,.977-i*.041,.002]],INK,{z:.496+i*.017,seg:4});
    },{chiral:true,tag});
    b.part('neck','torso',[.603,1.527,0],s=>{
      s.limb([[.48,1.485,.327],[.802,1.634,.287],[.973,1.918,.219],[1.046,2.159,.188],[1.181,2.227,.155]],coat,{seg:8});
      for(let i=0;i<9;i++){
        const x=.695+.029*i,y=1.783+.052*i;
        for(const d of [-1,1])s.lock([x,y,.112*d],[x-.179,y-.156,.174*d],.078,[0,.21,d],dark,cap);
      }
    },{tag});
    b.part('head','neck',[1.128,2.205,0],s=>{
      s.hull([[1.022,2.353,2.102,.142],[1.25,2.469,2.019,.201],[1.44,2.439,2.052,.195],[1.696,2.337,2.065,.135],[1.931,2.274,2.072,.119],[2.031,2.199,2.068,.085]],shade(cap,feather,dark,47,106),{seg:9});
      s.stamp(stripe([[1.055,2.297],[1.351,2.314],[1.697,2.185]],[.017,.133,.009]),dark);
      s.stamp(stripe([[1.11,2.342],[1.381,2.392],[1.616,2.296]],[.005,.037,.004]),tip);
      s.gaze(1.395,2.299,.059,'#F3A82E').gaze(1.399,2.301,.031).gaze(1.891,2.215,.023);
      for(const d of [-1,1])for(let i=0;i<6;i++){
        const z=.134-.017*i;
        s.lock([1.234+.035*i,2.396+.008*i,z*d],[.971+.021*i,2.438+.028*i,z*d],.044,[0,.8,d],dark,cap);
      }
    },{tag});
    b.part('jaw','head',[1.27,2.099,0],s=>s.hull([[1.188,2.183,1.984,.128],[1.381,2.131,1.935,.171],[1.709,2.072,1.969,.122],[1.969,2.072,2.018,.083]],shade('#77483B',feather,'#D8BC88')),{tag});
    b.part('tail','torso',[-.466,1.482,0],s=>s.hull([[-1.276,1.647,1.418,.106],[-.813,1.682,1.344,.157],[-.57,1.719,1.319,.188],[-.37,1.661,1.4,.152]],coat),{tag});
    b.part('tail2','tail',[-1.19,1.516,0],s=>s.hull([[-2.19,1.592,1.469,.067],[-1.752,1.609,1.451,.084],[-1.273,1.646,1.418,.105],[-1.126,1.626,1.437,.095]],bands(dark,feather,dark)),{tag});
    b.part('tail3','tail2',[-2.131,1.531,0],s=>{
      s.limb([[-2.081,1.53,.069],[-2.621,1.516,.045],[-3.161,1.442,.009]],dark);
      for(const d of [-1,1])for(let i=0;i<11;i++){
        const x=-2.12-.071*i, y=1.55-.007*i;
        s.lock([x,y,0],[x-.446,y-.071,d*(.108+.136*Math.sin(i*.297))],.078,[0,1,0],i<6?feather:dark,i%3===0?tip:cap);
      }
    },{tag});
    toeLeg(b,{hip:[.046,1.489,.205],knee:[.394,1.006],ankle:[-.173,.604],ball:[.023,.098],thigh:.397,wide:.224,calf:.192,shin:.084,bone:.081,toe:.368,tw:.042,sickle:.223,up:coat,low:bands(feather,dark,foot),foot,claw:INK,seg:7,tag});
    b.muzzle=[2.018,2.059];
  }
};

// A narrow-jawed spinosaurid and a deep-bodied carcharodontosaurid.
// Three fingers on each hand. The fish hunter has a long, hooked first claw.
function predator(fisher:boolean):RigSpec {
  const [back,hide,belly,brow]=fisher?['#253C3A','#527976','#D3BF8C','#CE7134']:['#453333','#8E6240','#E6CFA1','#CA5239'];
  const skin=shade(back,hide,belly,49,115);
  return {
    size:fisher?2.05:2.97,len:fisher?7.46:7.26,young:.25,female:1.04,
    plan:{...DINO,walk:'biped',run:'sprint',eat:'gnaw',drink:'peck',sleep:['sternal'],sit:'perch',neckMax:1.82,headDown:-.62,stoop:[.34,.24],walkNeck:fisher?-.159:-.089,runNeck:-.21,stride:1.124,lift:.88,tail:'counter',tailUp:.09,waterline:.79,
      pose(j,c){
        const m=Math.sin(c.phase*TAU);
        for(const a of j.rig.arms){
          const d=j.rig.parts[a].side;
          j.rz[a]=-.22*c.p.df-.14*c.p.wing+.183*c.mv*m*d;
          j.rx[a]=-d*(.118+.27*c.p.wing);
        }
      }},
    build(b){
      const young=b.v.young, tag=young?'chick':'';
      b.part('torso',null,[.09,1.806,0],s=>{
        s.hull([[-.682,2.118,1.649,.226],[-.399,2.341,1.422,.366],[.152,2.444,fisher?1.284:1.114,.479],[.688,2.327,1.139,.467],[1.162,2.205,1.223,.41],[1.461,2.114,1.53,.302]],skin,{seg:10});
        for(let i=0;i<8;i++){
          const x=-.451+.236*i,y=2.392-.154*(x-.207)**2;
          if(fisher)s.stud([x,y-.023,0],[0,.9,0],.101,.133,back,{long:1.36,lean:[-.1,0,0]});
          s.stamp(stripe([[x,y+.09],[x-.08,y-.37],[x+.123,y-.64-.19*Math.sin(i)]],[.175,.102,.002]),back);
          s.stamp(blot(x+.037,y-.58,.053,6,.33),fisher?'#C1C189':'#AC8356');
        }
      });
      b.part('neck','torso',[1.174,1.828,0],s=>{
        s.limb([[1.044,1.797,.394,.328],[1.426,1.897,.361,.301],[1.627,2.121,.321,.247],[1.761,2.373,.251,.213],[1.969,2.45,.245,.209]],skin,{seg:9});
        s.stamp(stripe([[1.141,1.891],[1.518,2.043],[1.71,2.357],[1.858,2.442]],[.014,.118,.074,.01]),fisher?'#D5B75F':'#744431');
      });
      b.part('head','neck',[1.879,2.388,0],s=>{
        if(fisher){
          s.hull([[1.761,2.598,2.257,.186],[1.967,2.727,2.185,.236],[2.22,2.684,2.194,.201],[2.421,2.546,2.204,.144],[2.801,2.449,2.229,.109],[3.193,2.391,2.147,.158],[3.262,2.275,2.134,.101]],skin,{seg:10});
          s.limb([[2.209,2.607,.081],[2.323,2.696,.073],[2.445,2.561,.039]],brow,{seg:6});
          s.gaze(2.765,2.373,.024);
          s.stamp(stripe([[1.896,2.38],[2.181,2.547],[2.373,2.475]],[.033,.145,.011]),back);
        }else{
          s.hull([[1.712,2.583,2.189,.185],[1.888,2.793,2.042,.235],[2.131,2.852,2.109,.267],[2.377,2.819,2.132,.236],[2.753,2.684,2.104,.196],[2.977,2.568,2.11,.161],[3.066,2.397,2.119,.133]],skin,{seg:9,square:.91});
          s.stamp(stripe([[1.838,2.536],[2.181,2.584],[2.393,2.521]],[.049,.181,.014]),back);
          for(const d of [-1,1])s.limb([[1.91,2.719,.064],[2.123,2.819,.101],[2.355,2.78,.073],[2.536,2.71,.029]],young?back:brow,{z:[d*.161,d*.151,d*.099,d*.08],seg:5});
          s.stamp(blot(2.542,2.414,.128,9,.216,1.604,.72),'#765037');
          s.gaze(2.896,2.428,.031);
        }
        const y=fisher?2.537:2.604;
        s.gaze(2.143,y,.076,'#E7993F').gaze(2.151,y,.045);
        for(const d of [-1,1])for(let i=0;i<14;i++){
          const x=2.232+(fisher?.071:.059)*i,h=fisher?2.265-.101*(i/13)**3:2.154,w=fisher?.11+.043*Math.cos(i*.51):.188-i*.005;
          const r=fisher?.019:.027;
          s.sheet([[[x-r,h,w*d],[x+r,h,w*d],[x+.017,h-(i%4===0?.124:.087),w*d]]],'#F0E0BD');
        }
      },{tag});
      b.part('jaw','head',[1.935,2.187,0],s=>{
        if(fisher)s.hull([[1.823,2.19,2.043,.166],[2.134,2.161,2.011,.174],[2.51,2.17,2.029,.115],[2.901,2.116,2.022,.092],[3.221,2.116,2.001,.123]],shade('#793D37',hide,belly),{seg:8});
        else s.hull([[1.755,2.17,1.984,.199],[2.038,2.128,1.857,.239],[2.39,2.043,1.843,.19],[2.761,2.038,1.866,.156],[3.012,2.074,1.929,.106]],shade('#683B39',hide,belly),{seg:8});
      });
      b.pair('arm','torso',[1.091,1.678,.298],s=>{
        const x=fisher?1.438:1.299,y=fisher?1.037:1.132;
        s.limb([[1.156,1.629,.159],[1.027,1.463,.136],[.918,1.212,.104],[1.042,1.133,.109],[x,y,.079],[x+.107,y-.055,.047]],shade(hide,hide,back,45,149),{z:[.291,.371,.384,.429,.44,.425]});
        for(let i=0;i<3;i++){
          const k=fisher&&i===0?1.96:1-.123*i, z=.44-.012*i;
          s.limb([[x+.066,y-.067*i,.034*k],[x+.159*k,y-.058*i-.049*k,.022*k],[x+.192*k,y-.043*i-.132*k,.016*k],[x+.151*k,y-.042*i-.207*k,.002]],INK,{seg:4,z});
        }
      },{chiral:true});
      b.part('tail','torso',[-.611,1.88,0],s=>{
        s.hull([[-1.97,1.882,1.509,.144],[-1.277,1.992,1.55,.182],[-.679,2.118,1.65,.226],[-.528,2.051,1.693,.194]],skin);
        bars(s,back,[[-.797,2.144,.37,.189,.069],[-1.116,2.094,.387,.176,.069],[-1.451,2.039,.288,.159,.061],[-1.79,1.906,.246,.164,.081]]);
      });
      b.part('tail2','tail',[-1.902,1.703,0],s=>s.hull([[-3.133,1.621,1.491,.063],[-2.553,1.751,1.486,.117],[-1.969,1.881,1.509,.143],[-1.797,1.839,1.54,.119]],shade(back,hide,belly,58,131)));
      b.part('tail3','tail2',[-3.065,1.554,0],s=>s.hull([[-4.184,1.473,1.447,.014],[-3.657,1.55,1.457,.037],[-3.133,1.62,1.49,.064],[-3.04,1.597,1.501,.051]],bands(back,hide,back)));
      toeLeg(b,{hip:[.016,1.862,.289],knee:[.469,1.132],ankle:[-.222,.646],ball:[.028,.137],thigh:fisher?.457:.511,wide:.239,calf:.212,shin:.118,bone:.104,toe:.466,tw:.069,up:hide,low:bands(hide,hide,back),foot:back,claw:INK});
      b.muzzle=fisher?[3.218,2.139]:[3.031,2.074];
    },
  };
}

// A bipedal early sauropodomorph and a broad-gauge titanosaur.
const plateosaurus:RigSpec={
  size:1.78,len:7.38,young:.227,female:.946,
  plan:{...DINO,walk:'biped',run:'biped',eat:'browse',browse:.158,drink:'peck',sit:'perch',sleep:['sternal'],neckW:[.61,.39],neckMax:2.73,headDown:-.56,stoop:[.412,.182],tail:'counter',tailUp:.128,walkNeck:-.131,runNeck:-.326,stride:1.054,
    pose(j,c){
      for(const i of j.rig.arms)j.rz[i]=.212*c.mv*j.rig.parts[i].side*Math.cos(TAU*c.phase)-.186*c.p.df+.32*c.p.wing;
    }},
  build(b){
    const back='#874335', flank='#B57945', sand='#F2C982', skin=shade(back,flank,'#E2BE8D',52,117);
    b.part('torso',null,[0,1.77,0],s=>{
      s.hull([[-.627,2.029,1.546,.221],[-.237,2.283,1.119,.469],[.288,2.387,.954,.588],[.878,2.32,1.037,.534],[1.412,2.24,1.402,.419],[1.695,2.149,1.673,.217]],skin,{seg:9});
      s.stamp(stripe([[-.555,1.693],[-.139,1.808],[.466,1.922],[1.124,1.952],[1.557,2.065]],[.042,.105,.151,.106,.024]),sand);
      for(let i=0;i<12;i++)s.stamp(blot(-.32+i*.152,1.52+i*.019+.066*Math.sin(i*3.76),.045+.021*Math.cos(i),7,.133,1.141),back);
      bars(s,'#643528',[[-.231,2.347,.462,.129,.117],[.119,2.39,.418,.152,.091],[.632,2.387,.4,.128,.012],[1.063,2.375,.403,.119,-.084]]);
    });
    b.part('neck','torso',[1.293,1.974,0],s=>{
      s.limb([[1.104,1.851,.364,.317],[1.519,2.004,.323,.23],[1.816,2.314,.232,.176],[2.023,2.639,.186,.144]],skin,{seg:9});
      s.stamp(stripe([[1.502,1.951],[1.748,2.253],[1.991,2.586]],[.11,.082,.023]),sand);
    });
    b.part('neck2','neck',[1.957,2.551,0],s=>s.limb([[1.927,2.507,.17,.128],[2.04,2.671,.185,.146],[2.178,2.962,.15,.122],[2.326,3.136,.129,.109],[2.537,3.172,.114,.079]],skin,{seg:8}));
    b.part('head','neck2',[2.413,3.172,0],s=>{
      s.hull([[2.318,3.27,3.083,.09],[2.501,3.373,2.984,.145],[2.682,3.341,2.969,.141],[2.844,3.245,2.99,.121],[3.043,3.146,3.005,.082]],shade(back,flank,sand),{seg:9});
      s.stamp(stripe([[2.543,3.058],[2.718,3.045],[3.022,3.053]],[.007,.018,.005]),INK);
      s.gaze(2.655,3.218,.058,'#B38941').gaze(2.667,3.221,.034).gaze(2.938,3.136,.018);
      s.stamp(stripe([[2.477,3.271],[2.689,3.282],[2.809,3.213]],[.004,.024,.011]),sand);
    });
    b.pair('arm','torso',[1.076,1.81,.299],s=>{
      s.limb([[1.126,1.898,.203],[.998,1.67,.207],[.879,1.309,.137],[1.206,1.05,.117],[1.47,.945,.103],[1.63,.839,.077]],bands(flank,flank,back,flank),{z:[.314,.378,.465,.512,.526,.49],seg:7});
      for(let i=0;i<4;i++){
        const x=1.58-.071*i,y=.898-.049*i;
        s.limb([[x,y,.061],[x+.113,y-.116,.041],[x+.129,y-.211,.01]],bands(back,INK),{z:.505-.014*i,seg:4});
      }
    },{chiral:true});
    b.part('tail','torso',[-.563,1.79,0],s=>{
      s.hull([[-1.963,1.831,1.4,.147],[-1.226,1.948,1.413,.213],[-.623,2.029,1.546,.222],[-.47,1.984,1.57,.18]],skin);
      bars(s,back,[[-.751,2.077,.311,.176,.103],[-1.136,1.988,.302,.157,.094],[-1.485,1.903,.263,.117,.119]]);
    });
    b.part('tail2','tail',[-1.881,1.617,0],s=>s.hull([[-3.198,1.514,1.382,.083],[-2.692,1.619,1.357,.126],[-1.946,1.834,1.398,.148],[-1.838,1.761,1.414,.12]],skin));
    b.part('tail3','tail2',[-3.154,1.447,0],s=>s.hull([[-4.376,1.348,1.31,.013],[-3.746,1.416,1.324,.056],[-3.19,1.513,1.383,.08],[-3.049,1.498,1.4,.067]],skin));
    toeLeg(b,{hip:[.021,1.718,.316],knee:[.457,1.016],ankle:[-.158,.557],ball:[.119,.128],thigh:.494,wide:.244,calf:.237,shin:.129,bone:.112,toe:.497,tw:.067,up:flank,low:bands(flank,back),foot:back,claw:INK});
    b.muzzle=[3.054,3.058];
  },
};

const argentinosaurus:RigSpec={
  size:3.5,len:16.86,young:.17,female:1.042,
  plan:{...DINO,walk:'pacing',run:'pacing',eat:'browse',browse:.161,drink:'splay',sleep:['stand','sternal'],sit:'sternal',neckW:[.47,.31,.22],neckMax:2.96,headDown:-.46,stride:.84,lift:.69,look:.42,tailUp:.091,tailRun:.031,
    pose(j,c){
      for(let i=0;i<j.rig.neck.length;i++)j.rz[j.rig.neck[i]]+=.026*(1-c.p.still)*Math.sin(.68*c.t-.74*i+7*c.seed);
    }},
  build(b){
    const gray='#827C72', back='#474544',belly='#BCAD8C',slate='#625C53',skin=shade(back,gray,belly,42,109);
    b.part('torso',null,[0,3.152,0],s=>{
      s.hull([[-2.437,3.86,2.365,.707],[-2.084,4.337,1.984,.989],[-1.338,4.947,1.359,1.49],[-.213,5.134,1.24,1.668],[1.036,4.863,1.362,1.491],[1.928,4.461,1.611,1.189],[2.675,4.072,2.096,.899],[2.885,3.958,2.639,.681]],skin,{seg:11});
      for(let i=0;i<19;i++){
        const x=-1.969+.224*i;
        s.stamp(blot(x,3.449+.51*Math.cos(i*5.92),.132+.088*Math.cos(i*3.125),6,.316,1.217,.87),i%3===0?'#9A9079':slate);
        s.stamp(blot(x-.041,2.738+.217*Math.cos(i*5),.082,6,.446),slate);
      }
      // Rows of low, irregular osteoderms above the pelvic girdle.
      for(let i=0;i<9;i++){
        const x=-1.977+.351*i;
        for(const d of [-1,1]){
          const z=d*(.37+.083*Math.cos(i));
          s.stud([x,5.009-.221*(x+.186)**2,z],[0,.85,z*.71],.134,.195,slate,{sides:7,long:1.36});
        }
      }
    });
    b.part('neck','torso',[2.498,3.38,0],s=>{
      s.limb([[2.101,3.154,1,.845],[2.809,3.343,.779,.702],[3.46,3.87,.668,.564],[4.124,4.459,.533,.462]],skin,{seg:10});
      for(const [x,y] of [[2.696,3.255],[2.941,3.468],[3.313,3.794],[3.713,4.134]])s.stamp(blot(x,y,.133,7,.37,1.43),slate);
    });
    b.part('neck2','neck',[4.03,4.376,0],s=>s.limb([[3.936,4.271,.503,.407],[4.15,4.474,.543,.466],[4.981,5.14,.417,.375],[5.829,5.741,.337,.302]],skin,{seg:9}));
    b.part('neck3','neck2',[5.675,5.628,0],s=>s.limb([[5.558,5.551,.322,.29],[5.853,5.755,.346,.304],[6.554,6.193,.284,.238],[7.118,6.33,.23,.213]],skin,{seg:9}));
    b.part('head','neck3',[6.978,6.281,0],s=>{
      s.limb([[6.853,6.294,.215,.179],[7.171,6.36,.331,.287],[7.459,6.282,.321,.284],[7.818,6.146,.247,.216],[8.126,6.003,.219,.213],[8.222,5.912,.121,.176]],shade(back,gray,belly),{seg:9});
      s.stamp(stripe([[7.401,6.142],[7.862,5.987],[8.229,5.903]],[.006,.034,.009]),INK);
      s.gaze(7.438,6.36,.074,'#E9AD4A').gaze(7.448,6.365,.042).gaze(8.061,6.103,.033);
    });
    b.part('tail','torso',[-2.33,3.058,0],s=>{
      s.hull([[-4.374,2.989,2.171,.388],[-3.603,3.355,2.144,.499],[-2.461,3.86,2.365,.708],[-2.224,3.729,2.433,.655]],skin);
      for(let i=0;i<6;i++)s.stud([-2.68-.28*i,3.733-.135*i,0],[0,1,0],.116,.164,slate,{sides:7,long:1.48});
    });
    b.part('tail2','tail',[-4.289,2.544,0],s=>s.hull([[-6.654,1.983,1.667,.165],[-5.581,2.444,1.853,.277],[-4.371,2.979,2.172,.386],[-4.221,2.936,2.224,.314]],skin));
    b.part('tail3','tail2',[-6.571,1.863,0],s=>s.hull([[-8.643,1.53,1.454,.031],[-7.602,1.73,1.529,.122],[-6.641,1.984,1.667,.164],[-6.52,1.967,1.711,.14]],skin));
    const low=bands(gray,slate,back);
    pawLeg(b,'front',{x:1.486,y:3.549,k:1.931,z:.979,top:.826,wide:.473,arm:.414,bone:.326,paw:.371,toe:1.128,back:.139,foot:.017,up:gray,low,seg:8});
    pawLeg(b,'hind',{x:-1.245,y:3.594,k:1.887,z:.976,top:.979,wide:.544,arm:.513,bone:.37,paw:.416,toe:1.21,flat:true,back:-.188,foot:-.094,up:gray,low,seg:8});
    b.muzzle=[8.194,5.855];
  },
};

export const DINOS: Partial<Record<SpeciesId, RigSpec>> = { tyrannosaurus, plateosaurus, argentinosaurus, baryonyx: predator(true), giganotosaurus: predator(false), utahraptor, velociraptor, triceratops, styracosaurus, kentrosaurus, stegosaurus, ankylosaurus, edmontonia, diplodocus, parasaurolophus: ornithopod('parasaurolophus'), iguanodon: ornithopod('iguanodon'), corythosaurus: ornithopod('corythosaurus'), centrosaurus: horned('centrosaurus'), protoceratops, spinosaurus, brachiosaurus };
