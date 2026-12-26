// Animals of the treetops, drawn in metres: the siamang, the spider monkey, the golden lion tamarin and the two-toed sloth.
// Arms are drawn hanging and hands half closed, with the place where a rope goes through them at `grip` below the wrist.
import { hash2 } from '../core/rng.ts';
import type { SpeciesId } from '../core/types.ts';
import type { Cue, Joints, RigSpec } from './animals-motion.ts';
import { limbsOf, reach } from './animals-climbing.ts';
import { pelt, type Pelt } from './animals-pelt.ts';
import { bands, blot, shade, type Paint, type RigBuilder, type Shape, type V3 } from './animals-rig.ts';

const mix = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (t: number) => { const u = t < 0 ? 0 : t > 1 ? 1 : t; return u * u * (3 - 2 * u); };

/** A long hand that hangs from the wrist at (x, y) and closes round whatever lies `g` below it: palm behind, four fingers in front, thumb aside. */
function hook(s: Shape, x: number, y: number, z: number, g: number, r: number, skin: string, dark: string, thumb: number): void {
  s.limb([[x, y + r * 0.9, r * 0.92, r * 1.05], [x - r * 0.35, y - g * 0.42, r * 0.72, r * 1.3], [x - r * 0.5, y - g * 0.86, r * 0.5, r * 1.25]], (a, i) => (i < 1 ? dark : skin), { seg: 7, z });
  const n = s.fine ? 4 : 2; for (let k = 0; k < n; k++) { const q = z + (s.fine ? k - 1.5 : (k - 0.5) * 2) * r * 0.66, w = r * (s.fine ? 0.36 : 0.62); s.jointed([[x - r * 0.45, y - g * 1.22, q], [x + r * 0.35, y - g * 1.42, q], [x + r * 1.05, y - g * 1.2, q], [x + r * 1.12, y - g * 0.82, q]], [w * 1.1, w * 1.15, w * 1.05, w, w * 0.7], skin, s.detail > 1 ? 6 : 4); }
  if (thumb) s.jointed([[x - r * 0.2, y - g * 0.18, z - r * 0.9 * Math.sign(z)], [x + r * 0.5, y - g * 0.5, z - r * 1.35 * Math.sign(z)], [x + r * 0.7, y - g * 0.5 - thumb, z - r * 1.1 * Math.sign(z)]], [r * 0.42, r * 0.36, r * 0.22], skin, 5);
}

/* ---- siamang: the largest gibbon, all arms, with a balloon under its chin ---- */
const JET = '#302E31', JET_D = '#222126', JET_L = '#444047', SKIN = '#564744', SKIN_D = '#372E2D', SKIN_L = '#74625A', SAC = '#7F6A65', SAC_L = '#AB918A';
/** How far through a phrase of its song it is: 0 quiet, 1 with the throat full. The same clock as the sound of any other call. */
const song = (c: Cue) => { const u = (c.t * 0.42 + c.seed) % 1; return c.act !== 'roar' ? 0 : u < 0.3 ? smooth(u / 0.3) : u < 0.74 ? 1 : 1 - smooth((u - 0.74) / 0.26); };
/** The throat fills and empties, and the mouth opens for the bark between two booms. */
function sing(j: Joints, c: Cue): void {
  const k = song(c), n = j.at('sac'), full = c.act === 'roar' ? 0.35 + 0.65 * k : 0, throb = c.act === 'roar' ? 0.03 * Math.sin(c.t * 31) * k : 0; if (n < 0) return;
  // Empty, it is a flat bag that swings a little. Air rounds it out.
  const small = c.grown < 0.5 ? 0.6 : 1, loose = 0.03 * Math.sin(c.t * 1.9 + c.seed * 9) + 0.05 * c.mv * Math.sin(c.phase * Math.PI * 4);
  j.sx[n] = small * mix(0.42, 1, full) * (1 + throb); j.sy[n] = small * mix(0.66, 1, full) * (1 + throb + loose * (1 - full)); j.sz[n] = small * mix(0.56, 1, full) * (1 + throb); j.oy[n] = -0.022 * full; const jaw = j.at('jaw'); if (jaw >= 0 && c.act === 'roar') { const bark = Math.max(0, Math.sin(c.t * 7.4)) * (1 - 0.5 * k); j.rz[jaw] = -0.1 - 0.42 * bark; }
}
/** On its feet, arms held up out of the way. Sitting, elbows on its knees, or busy with one hand. */
function siamangArms(j: Joints, c: Cue): void {
  const r = j.rig, L = limbsOf(r), t = c.t, s = c.seed, H = c.phase * Math.PI * 2, sat = Math.min(1, Math.max(0, c.p.dh)), walk = c.mv * (1 - sat), b = r.belly, act = c.act;
  if (act === 'sleep') { j.rz[0] -= 0.34; j.rz[r.head] = -0.95; j.ry[r.head] = 0.2 * (s - 0.5); }
  if (act === 'groom') { j.rz[r.head] = -0.42 + 0.03 * Math.sin(t * 5); j.ry[r.head] = -0.4 * (s > 0.5 ? 1 : -1); }
  if (act === 'roar') j.rz[r.head] = 0.16 + 0.3 * song(c);
  for (const l of [L[0], L[1]]) {
    const w = l.side, sh = r.parts[l.upper].at, A = l.a + l.b + l.tip, mine = w > 0 === s > 0.5, sway = Math.sin(t * 0.7 + w);
    const down: V3 = [sh[0] + 0.09 + 0.02 * sway, sh[1] - 0.9 * A, sh[2] + 0.1 * w], up: V3 = [sh[0] + 0.02 + 0.05 * Math.sin(H + (w > 0 ? 0 : Math.PI)), sh[1] + mix(0.3, 0.42, c.run) * A, sh[2] + w * (0.34 + 0.06 * Math.sin(H * 2)) * A], lap: V3 = [0.29 + 0.01 * sway, b + 0.08, 0.075 * w], face: V3 = [r.muzzle[0] + 0.04, r.muzzle[1] - 0.035, 0.015 * w];
    let p = mixV(mixV(down, up, walk), lap, sat), pole = mixV(mixV([-1, -0.4, w * 0.35], [-0.3, -0.4, w * 1.1], walk), [0.1, -0.6, w], sat);
    if (act === 'eat' && mine) p = mixV(lap, face, smooth(0.5 + 0.75 * Math.sin(t * 1.7 + s * 9)));
    else if (act === 'groom' && sat > 0.4) p = mine ? [0.2, b + 0.22 + 0.04 * Math.sin(t * 6), 0.09 * w] : [0.24, b + 0.14 + 0.02 * Math.sin(t * 6), 0.02 * w];
    else if (act === 'enrich') p = [0.34, b + 0.16 + 0.08 * Math.sin(t * 3 + w), 0.08 * w];
    else if (act === 'social' && mine) p = [0.46, sh[1] - 0.12 + 0.05 * Math.sin(t * 2), 0.05 * w];
    else if (act === 'sleep') p = [0.24, b + 0.14, -0.03 * w];
    else if (act === 'hide') { p = [0.13, r.parts[r.head].at[1] + 0.05, 0.075 * w]; pole = [0.3, -1, w * 0.6]; }
    reach(j, l, p[0], p[1], p[2], pole);
    j.rz[l.foot] = 0.5 * walk + 0.15; j.rx[l.foot] = j.ry[l.foot] = 0;
  }
  sing(j, c);
}
const mixV = (p: V3, q: V3, k: number): V3 => [mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)];
const siamang: RigSpec = {
  size: 0.21, len: 0.92, young: 0.36, female: 0.93,
  plan: {
    walk: 'biped', run: 'biped', stride: 1.1, lift: 1.25, eat: 'hold', hand: [0.18, 0.92, 0.02], squat: ['idle', 'eat', 'groom', 'social', 'roar', 'enrich'], drink: 'reach', sit: 'perch', sleep: ['sternal'], voice: 'howl', walkNeck: 0, runNeck: 0, tail: 'still', heave: 0.1, shy: 0.8, look: 1.2, oneLeg: 0, sentry: 0,
    headDown: -0.1, neckMax: 0.4, tilt: 0, waterline: 0.8, grip: [0.062, 0.05], carry: { at: [0.115, 0.7, 0], how: 'chest', mine: [0.09, 0.66, 0] }, dress: sing, pose: siamangArms,
  },
  build(b: RigBuilder) {
    const kid = b.v.young, coat = shade(JET_L, JET, JET_D, 44, 128), limb = (s: Shape): Paint => (s.detail > 1 ? coat : JET), F = kid ? '#66544F' : SKIN, FD = kid ? '#453734' : SKIN_D, FL = kid ? '#8C736A' : SKIN_L, palm = kid ? '#6E5E57' : '#544948', tag = kid ? 'kid' : '';
    // How long the coat is, and which way it runs: down and back over the body, out and down on the arms.
    const k = kid ? 0.72 : 1, hair = (n: number, long: number, o: Partial<Pelt> = {}): Pelt => ({ n, long: long * k, wide: 0.034, flow: () => [-0.35, -1, 0], lift: 0.086, tint: 0.32, hang: 0.11, color: JET, ...o });
    // A deep barrel of a chest on a narrow waist, stooped at the shoulders, under a long loose coat.
    b.part('torso', null, [-0.02, 0.6, 0], s => {
      s.limb([[-0.082, 0.362, 0.045, 0.06], [-0.072, 0.42, 0.108, 0.122], [-0.04, 0.53, 0.118, 0.13], [-0.008, 0.67, 0.142, 0.158], [0.01, 0.79, 0.142, 0.174], [0.024, 0.87, 0.112, 0.146], [0.036, 0.935, 0.084, 0.098], [0.04, 0.972, 0.06, 0.068]], coat, { seg: s.detail > 1 ? 9 : 7 });
      pelt(s, hair(70, 0.125, { far: 26, both: true, keep: (x, y, z, n) => n[1] < 0.5 && !(x > 0.04 && y > 0.74 && z < 0.1), flow: (x, y) => [x < 0 ? -0.22 : 0.12, -1, 0], long: (x, y) => (y > .85 ? .047 : x < 0 ? .079 : .072) * k, wide: .036 }));
    }, { tag });
    b.part('head', 'torso', [0.035, 0.945, 0], s => {
      // The skull is broad and low, and fur makes it broader still: it stands out behind the cheeks and runs into the shoulders without a neck.
      s.hull([[-0.075, 1.03, 0.925, 0.05], [-0.045, 1.08, 0.89, 0.096], [0.008, 1.103, 0.875, 0.112], [0.056, 1.09, 0.885, 0.106], [0.088, 1.062, 0.905, 0.088]], s.detail > 1 ? coat : JET, { seg: s.detail > 1 ? 9 : 7 });
      // A flat, bare face, wide across the cheekbones, with a short broad muzzle low down.
      s.hull([[0.06, 1.062, 0.9, 0.08], [0.09, 1.064, 0.9, 0.0885], [0.112, 1.05, 0.901, 0.0815], [0.124, 1.012, 0.902, 0.066], [0.14, 0.984, 0.904, 0.057], [0.155, 0.968, 0.911, 0.047], [0.163, 0.956, 0.921, 0.03]], (a, i) => (a > 52 ? (i > 2 ? FL : F) : i > 2 ? F : FD), { seg: 8, soft: 17 });
      // One heavy bar of bone, lowest between the eyes, and the hair of the brow over it.
      for (const w of [1, -1]) (s.detail > 1 ? s.tube.bind(s) : s.jointed.bind(s))([[0.1185, 1.043, -0.004 * w], [0.1178, 1.047, 0.024 * w], [0.1, 1.05, 0.056 * w], [0.066, 1.036, 0.083 * w]] as V3[], [0.0115, 0.0145, 0.0125, 0.005].map(v => v * (kid ? 0.72 : 1)), FD, s.detail > 1 ? 5 : 7);
      s.orb(0.108, 1.024, 0.032, 0.0128, [0.94, 0.04, 0.3], '#643C22', FD, 0.6, 0.4);
      // Broad and flat, the nostrils far apart and turned to the sides.
      s.hull([[0.112, 1.03, 1.0, 0.009], [0.13, 1.012, 0.975, 0.024], [0.147, 0.994, 0.9655, 0.0325], [0.155, 0.985, 0.968, 0.026]], shade(F, FD, FD, 46, 120), { seg: 7 });
      for (const w of [1, -1]) s.stamp(blot(w * 0.0185, 0.98, 0.0072, 9, 0.05, 1.2, 0.8), '#120D0D', { from: 'front', last: true, eps: 0.0014, min: 0.02 });
      for (const w of [1, -1]) s.limb([[-0.004, 1.02, 0.014, 0.005], [0.006, 1.003, 0.018, 0.007], [0.012, 0.985, 0.011, 0.004]], FD, { seg: 6, z: 0.115 * w });
      // Hair parts at the brow and goes back over the crown. The cheek hair sweeps out and down.
      const rim = (x: number, y: number) => x > 0.048 && Math.hypot(y - 0.985, 0) < 0.09;
      pelt(s, hair(40, 0.07, { far: 12, both: true, wide: 0.027, keep: (x, y, z, n) => x < 0.09 && n[0] < 0.75 && !(x > 0.03 && y > 1 && z > 0.1 && y < 1.03 && x < 0.05), flow: (x, y, z) => (y > 1.05 ? [-1, 0.1, z * 5] : [-0.75, -0.75, z * 4]), long: (x, y) => (rim(x,y) ? .039 : y > 1.05 ? .028 : .05) * k, lift: .081 }));
      s.thin = true;
      const m = s.fine ? 9 : 5;
      for (const w of [1,-1]) for (let i=0;i<m;i++) {
        const t = (i+.32*hash2(i,12+w))/m, y = 1.051-.148*t, z=.078+.013*Math.sin(t*3)-.019*t*t;
        const reach = k*(.032+.009*hash2(i,29+w)+.015*Math.sin(t*3));
        s.lock([.074,y,z*w],[.036,y-.024-.042*t,(z+reach*(1-.38*t))*w],
          .219/m+.007,[1,.1,.5*w],JET,JET_L);
      }
      for (let i=0;i<m;i++) {
        const z = ((i+.36*hash2(i,37))/m-.48)*.154, q=.008*hash2(i,91);
        s.lock([.095-Math.abs(z)*.2,1.054,z],[.026-q,1.095+q-Math.abs(z)*.32,z*1.32-.007],
          .20/m+.005,[.5,1,z*4],JET,JET_L);
      }
      s.thin = false;
    }, { tag });
    b.part('jaw', 'head', [0.062, 0.928, 0], s => {
      s.hull([[0.052, 0.934, 0.884, 0.054], [0.1, 0.926, 0.876, 0.048], [0.142, 0.922, 0.884, 0.036], [0.156, 0.916, 0.896, 0.022]], shade(s.fine ? '#6A3436' : FD, FL, F, 50, 122), { seg: 8 });
      // Short grizzled hair on the chin and along the jaw.
      const m = s.detail > 1 ? 9 : s.fine ? 6 : 2; s.thin = true; if (!kid) for (const w of [1, -1]) for (let i = 0; i < m; i++) { const t = (i + 0.3) / m, z = (0.004 + 0.05 * t) * w, x = 0.151 - 0.062 * t * t; s.lock([x, 0.898, z], [x - 0.004, 0.858 + 0.014 * t + 0.006 * (i % 2), z * 1.16], 0.05 / m + 0.007, [1, -0.2, z * 14], '#857C75', '#B9B0A5'); }
      s.thin = false;
    }, { tag });
    // The throat sac. It hangs in a loose fold of bare skin, and is as large as the head when it sings.
    b.part('sac', 'head', [0.098, 0.905, 0], s => {
      s.hull([[-0.012, 0.87, 0.81, 0.045], [0.004, 0.9, 0.76, 0.086], [0.044, 0.918, 0.716, 0.115], [0.092, 0.92, 0.704, 0.123], [0.142, 0.902, 0.722, 0.108], [0.18, 0.868, 0.766, 0.071], [0.193, 0.834, 0.8, 0.028]], shade(SAC, SAC_L, '#97807A', 40, 132), { seg: 7, soft: 16 });
    });
    const arm = { chiral: true, tag };
    b.pair('arm', 'torso', [0.012, 0.86, 0.13], s => {
      s.limb([[0.012, 0.935, 0.034, 0.03], [0.01, 0.9, 0.068, 0.06], [0.01, 0.85, 0.077, 0.068], [0.004, 0.76, 0.061, 0.057], [0.0, 0.66, 0.05, 0.047], [0, 0.565, 0.045, 0.041], [0.001, 0.522, 0.026, 0.024]], limb(s), { seg: s.detail > 1 ? 7 : 6, z: [0.09, 0.105, 0.124, 0.138, 0.138, 0.138, 0.138] });
      pelt(s, hair(19, 0.061, { far: 5, keep: (x, y, z, n) => n[2] > -0.35 && n[1] < 0.5 && y > 0.61, flow: (x, y) => [-.19, -1, y > .85 ? .09 : 0], wide: .033 }));
    }, arm);
    // The hair of the forearm is longest, and hangs from it like a sleeve.
    b.pair('fore', 'arm', [0, 0.565, 0.138], s => {
      s.limb([[-0.002, 0.606, 0.026, 0.024], [0, 0.566, 0.045, 0.041], [0.002, 0.49, 0.049, 0.046], [0.002, 0.38, 0.04, 0.038], [0, 0.285, 0.029, 0.029], [0, 0.238, 0.0225, 0.025]], limb(s), { seg: s.detail > 1 ? 7 : 6, z: 0.138 });
      // Fur on the forearm grows back towards the elbow. Carry short
      // wisps along the wrist so the fingers read against the rope.
      pelt(s, hair(20, .058, { far: 5, keep: (_,y) => y>.266&&y<.536,
        flow: () => [-.1,1,.05], long: (_,y) => (y<.334?.034:y>.486?.039:.067)*k,
        lift: .105, hang: .04, loose: s.detail>1, wide: .03 }));
    }, arm);
    b.pair('hand', 'fore', [0, 0.238, 0.138], s => hook(s, 0, 0.238, 0.138, 0.062, 0.0235, palm, JET_D, 0.03), arm);
    b.leg('hind', {
      hip: [-0.06, 0.46, 0.074], knee: [0.018, 0.255, 0.092], ankle: [-0.035, 0.05, 0.092], sole: [-0.01, 0, 0.092], bend: -1, chiral: true, tag,
      upper: s => { s.limb([[-0.07, 0.52, 0.054, 0.048], [-0.06, 0.455, 0.09, 0.073], [-0.02, 0.36, 0.075, 0.066], [0.014, 0.265, 0.051, 0.048], [0.022, 0.218, 0.028, 0.027]], limb(s), { seg: s.detail > 1 ? 7 : 6, z: [0.045, 0.066, 0.086, 0.092, 0.092] }); pelt(s, hair(13, 0.058, { far: 3, keep: (x, y, z, n) => n[2] > -0.3 && y < 0.49, wide: 0.04 })); },
      lower: s => { s.limb([[0.02, 0.296, 0.026, 0.026], [0.018, 0.254, 0.05, 0.047], [0.0, 0.18, 0.046, 0.044], [-0.024, 0.1, 0.033, 0.033], [-0.035, 0.045, 0.024, 0.026]], limb(s), { seg: s.detail > 1 ? 7 : 6, z: 0.092 }); pelt(s, hair(12, 0.047, { far: 3, keep: (x, y) => y > 0.09, flow: () => [-0.6, -1, 0], wide: 0.034 })); },
      foot: s => {
        const u = s.detail > 1 ? 6 : 4; s.limb([[-0.066, 0.03, 0.02, 0.021], [-0.032, 0.034, 0.034, 0.027], [0.03, 0.023, 0.022, 0.03], [0.075, 0.015, 0.0145, 0.03]], (a, i) => (i < 1 ? JET_D : palm), { seg: s.detail > 1 ? 7 : 5, z: 0.092 });
        for (let q = 0; q < 4; q++) { const z = 0.069 + q * 0.0158; s.jointed([[0.06, 0.018, z], [0.1, 0.02, z + 0.001], [0.13 - 0.006 * Math.abs(q - 1), 0.0085, z + 0.002]], [0.0108, 0.0108, 0.0068], palm, u); }
        s.jointed([[-0.008, 0.022, 0.07], [0.034, 0.022, 0.042], [0.068, 0.0095, 0.036]], [0.014, 0.0132, 0.0078], palm, u);
      },
    });
    b.muzzle = [0.168, 0.925];
  },
};

/* ---- black-handed spider monkey: a pot belly on five long limbs, the fifth of them a tail ---- */
const TAN = '#A1703F', TAN_D = '#70482C', TAN_L = '#CDA56F', BUFF = '#E0C594', COAL = '#2A2424', MASK = '#C39C86', MASK_L = '#DDBBA5', MASK_D = '#7E594A';
/** A long narrow palm with four curved fingers and no thumb to speak of, lying on the ground from the wrist at x. A foot has its great toe, set far back and to the inside. */
function hooks(s: Shape, x: number, z: number, r: number, long: number, skin: string, toe = false): void {
  s.limb([[x - r * 0.75, r * 1.5, r * 0.9, r * 0.92], [x + r * 0.2, r * 1.25, r * 1.05, r * 1.1], [x + long * 0.42, r * 0.7, r * 0.62, r * 1.12], [x + long * 0.56, r * 0.55, r * 0.46, r]], skin, { seg: 6, z });
  const n = s.fine ? 4 : 2, u = s.detail > 1 ? 7 : 4, w = r * (s.fine ? 0.36 : 0.66);
  for (let k = 0; k < n; k++) { const q = (k - (n - 1) / 2) * (s.fine ? 0.62 : 1.1) * r, l = long * (1 - 0.05 * Math.abs(k - 1.4)); s.jointed([[x + long * 0.42, r * 0.72, z + q], [x + l * 0.74, r * 0.8, z + q * 1.12], [x + l, w * 0.62, z + q * 1.16]], [w * 1.08, w, w * 0.62], skin, u); }
  if (toe) s.jointed([[x - r * 0.1, r * 0.9, z - r * 0.7], [x + r * 1.1, r * 0.75, z - r * 1.75], [x + r * 2.1, w * 0.7, z - r * 1.95]], [w * 1.2, w * 1.1, w * 0.7], skin, u);
}
const spider: RigSpec = {
  size: 0.17, len: 0.66, young: 0.4, female: 0.95,
  plan: {
    walk: 'diagonal', run: 'bound', eat: 'hold', hand: [0.335, 0.425, 0.022], sit: 'squat', rear: 0.86, tuck: 0.3, sleep: ['huddle'], headDown: -0.4, stoop: [0.3, 0.36], squat: ['groom'], neckMax: 1.4, tail: 'sway', tailRest: 0.12, tailRun: -0.2, tailUp: 0.5,
    heave: 0.05, shy: 0.45, look: 1.3, stride: 1.05, oneLeg: 0, grip: [0.026, 0.004], erect: 1.05, slung: 0.42, carry: { at: [-0.05, 0.522, 0], how: 'back', mine: [0, 0.318, 0] },
  },
  build(b) {
    const kid = b.v.young, tag = kid ? 'kid' : '', F = kid ? MASK_L : MASK, FD = kid ? '#A07A69' : MASK_D, fur = shade(TAN_D, TAN, BUFF, 46, 116), k = kid ? 0.7 : 1;
    b.part('torso', null, [0, 0.42, 0], s => {
      s.hull([[-0.215, 0.475, 0.39, 0.03], [-0.18, 0.515, 0.345, 0.075], [-0.09, 0.527, 0.308, 0.098], [0.03, 0.518, 0.312, 0.101], [0.13, 0.513, 0.335, 0.09], [0.195, 0.5, 0.37, 0.064], [0.225, 0.475, 0.405, 0.03]], fur, { seg: 9 });
      pelt(s, { n: 74, far: 14, both: true, long: (x, y) => (y < 0.38 ? 0.05 : 0.062) * k, wide: 0.03, lift: 0.14, hang: 0.08, tint: 0.3, color: TAN, keep: x => x < 0.17, flow: (x, y) => [-1, y > 0.47 ? -0.3 : -1, 0] });
      // There is not much of a neck.
      s.limb([[0.145, 0.43, 0.056, 0.055], [0.18, 0.452, 0.072, 0.068], [0.225, 0.492, 0.064, 0.06], [0.262, 0.522, 0.054, 0.053]], shade(TAN_D, TAN, BUFF, 60, 120), { seg: 7 });
    }, { tag });
    b.part('head', 'torso', [0.25, 0.512, 0], s => {
      s.hull([[0.185, 0.565, 0.5, 0.035], [0.215, 0.604, 0.478, 0.06], [0.262, 0.62, 0.472, 0.069], [0.3, 0.604, 0.476, 0.059], [0.314, 0.585, 0.49, 0.045]], a => (a > 108 ? TAN_L : COAL), { seg: 8 });
      // The black hair of the crown grows forward and stands up over the brow.
      pelt(s, { n: 40, close: 130, far: 8, both: true, last: true, long: (x, y) => (y > 0.575 ? 0.04 : 0.03) * k, wide: 0.02, lift: 0.34, tint: 0.5, color: COAL, keep: (x, y, z, n) => x > 0.2 && x < 0.312 && y > 0.53 && n[0] < 0.75 && !(z > 0.05 && y < 0.572), flow: (x, y, z) => (y > 0.585 ? [1, 0.25, z * 4] : [0.1, -1, z]) });
      // Bare skin, pale round the eyes and the mouth, on a muzzle that stands well out from the eyes.
      s.hull([[0.288, 0.59, 0.486, 0.053], [0.31, 0.591, 0.482, 0.052], [0.326, 0.566, 0.479, 0.043], [0.343, 0.538, 0.479, 0.0365], [0.362, 0.521, 0.482, 0.029], [0.371, 0.509, 0.489, 0.016]], (a, i) => (i > 2 && a < 62 ? FD : F), { seg: 9, soft: 20 });
      s.hull([[0.29, 0.492, 0.464, 0.034], [0.335, 0.4855, 0.466, 0.0265], [0.3555, 0.484, 0.4715, 0.016]], kid ? '#B98F7E' : '#8E6858', { seg: 7 });
      for (const w of [1, -1]) s.jointed([[0.3275, 0.573, -0.002 * w], [0.3235, 0.5775, 0.02 * w], [0.314, 0.578, 0.037 * w], [0.297, 0.57, 0.051 * w]], [0.0052, 0.0066, 0.006, 0.0025], FD, 7);
      s.orb(0.318, 0.557, 0.0215, 0.0102, [0.94, 0.02, 0.34], '#6E4322', kid ? '#8A6455' : '#4A332C', 0.6, 0.42);
      for (const w of [1, -1]) {
        s.stud([0.369, 0.507, 0.009 * w], [1, 0.1, 0.9 * w], 0.0046, 0.0012, '#241613', { sides: 7, long: 0.8 });
        s.limb([[0.243, 0.567, 0.014, 0.004], [0.253, 0.549, 0.0145, 0.005], [0.258, 0.533, 0.008, 0.003]], F, { seg: 6, z: 0.07 * w });
      }
      // On the cheeks the hair is long and pale.
      s.thin = true; const m = s.detail > 1 ? 9 : 5; for (const w of [1, -1]) for (let i = 0; i < m; i++) { const t = i / (m - 1); s.lock([0.3 - 0.028 * t, 0.542 - 0.056 * t, (0.055 + 0.006 * Math.sin(t * 3)) * w], [0.272 - 0.03 * t, 0.512 - 0.062 * t, (0.078 - 0.01 * t) * w], 0.06 / m + 0.008, [0.4, 0, w], t < 0.3 ? TAN_D : TAN_L, BUFF); }
      s.thin = false;
    }, { tag });
    // Four links, so that it can take hold of a rope and still hang in a curve. The last is bare underneath, like the palm of a hand.
    const T: [number, number, number][] = [[-0.2, 0.44, 0.034], [-0.385, 0.505, 0.0285], [-0.495, 0.662, 0.0245], [-0.47, 0.852, 0.0205], [-0.36, 0.93, 0.0115]], shades = [TAN_D, '#64402A', '#43302A', COAL];
    for (let i = 0; i < 4; i++) {
      const [x, y, r] = T[i], [x1, y1, r1] = T[i + 1], a = Math.atan2(y1 - y, x1 - x), bend = i ? 0.016 : 0.004, c = shades[i];
      b.part(i ? `tail${i + 1}` : 'tail', i > 1 ? `tail${i}` : i ? 'tail' : 'torso', [x, y, 0], s => {
        s.limb([[x - Math.cos(a) * r * 0.6, y - Math.sin(a) * r * 0.6, r * 0.8], [x, y, r], [(x + x1) / 2 - Math.sin(a) * bend, (y + y1) / 2 + Math.cos(a) * bend, (r + r1) / 2], [x1, y1, r1], [x1 + Math.cos(a) * r1 * 0.8, y1 + Math.sin(a) * r1 * 0.8, r1 * (i < 3 ? 0.7 : 0.3)]], c, { seg: 7 });
        if (i === 3) s.limb([[x + 0.022, y + 0.005, 0.0125, 0.0115], [x1 - 0.004, y1 - 0.008, 0.009, 0.0085]], F, { seg: 6 }); else pelt(s, { n: i ? 8 : 12, close: 30, long: 0.045 * k, wide: 0.02, lift: 0.2, tint: 0.3, color: c, flow: () => [Math.cos(a), Math.sin(a), 0] });
      }, { tag });
    }
    const sleeve = (n: number, keep: (x: number, y: number) => boolean) => (s: Shape) => pelt(s, { n, close: 26, long: 0.046 * k, wide: 0.02, lift: 0.18, hang: 0.08, tint: 0.3, color: TAN, keep, flow: () => [-0.6, -1, 0] });
    b.leg('front', {
      hip: [0.15, 0.435, 0.07], knee: [0.105, 0.23, 0.078], ankle: [0.148, 0.03, 0.078], sole: [0.16, 0, 0.078], bend: 1, chiral: true, tag,
      upper: s => { s.limb([[0.158, 0.485, 0.02, 0.018], [0.155, 0.462, 0.043, 0.034], [0.145, 0.41, 0.043, 0.036], [0.122, 0.31, 0.029, 0.027], [0.106, 0.23, 0.0255, 0.024], [0.1, 0.206, 0.016, 0.015]], TAN, { seg: 6, z: [0.045, 0.054, 0.066, 0.076, 0.078, 0.078] }); sleeve(7, (x, y) => y < 0.45 && y > 0.25)(s); },
      lower: s => { s.limb([[0.106, 0.254, 0.015, 0.015], [0.105, 0.23, 0.0255, 0.024], [0.118, 0.15, 0.0235, 0.022], [0.139, 0.065, 0.0165, 0.0165], [0.149, 0.024, 0.013, 0.014]], bands(TAN_D, '#4A342A', COAL), { seg: 6, z: 0.078, caps: 'both' }); sleeve(6, (x, y) => y < 0.24 && y > 0.09)(s); },
      foot: s => hooks(s, 0.15, 0.078, 0.0175, 0.092, COAL),
    });
    b.leg('hind', {
      hip: [-0.155, 0.43, 0.062], knee: [-0.09, 0.24, 0.078], sole: [-0.155, 0, 0.078], bend: -1, chiral: true, tag,
      upper: s => { s.limb([[-0.16, 0.482, 0.022, 0.02], [-0.158, 0.455, 0.055, 0.04], [-0.142, 0.39, 0.056, 0.045], [-0.112, 0.3, 0.039, 0.035], [-0.091, 0.24, 0.029, 0.0275], [-0.084, 0.214, 0.017, 0.016]], TAN, { seg: 6, z: [0.04, 0.05, 0.066, 0.076, 0.078, 0.078] }); sleeve(8, (x, y) => y < 0.45 && y > 0.26)(s); },
      lower: s => { s.limb([[-0.093, 0.264, 0.016, 0.016], [-0.09, 0.24, 0.029, 0.027], [-0.115, 0.155, 0.0255, 0.024], [-0.15, 0.065, 0.0165, 0.017], [-0.159, 0.026, 0.0135, 0.0145]], bands(TAN_D, '#4A342A', COAL), { seg: 6, z: 0.078, caps: 'both' }); sleeve(6, (x, y) => y < 0.24 && y > 0.09)(s); hooks(s, -0.156, 0.078, 0.018, 0.1, COAL, true); },
    });
    b.muzzle = [0.37, 0.49];
  },
};

/* ---- golden lion tamarin: a squirrel's body in a lion's mane ---- */
const GOLD = '#CC701C', GOLD_D = '#A85716', GOLD_L = '#E9A03C', MANE = '#DE8724', MANE_L = '#F6BC58', ASH = '#54434A', ASH_L = '#7B6468', MITT = '#8C5423';
const tamarin: RigSpec = {
  size: 0.15, len: 0.42, young: 0.42,
  plan: {
    walk: 'lateral', run: 'bound', eat: 'hold', hand: [0.163, 0.106, 0.016], sit: 'squat', rear: 0.8, tuck: 0.1, sleep: ['huddle'], headDown: -0.35, walkNeck: 0, runNeck: -0.12, neckMax: 1.2, tail: 'sway', tailRest: 0, tailRun: 0.35, heave: 0.02, shy: 0.4, look: 1.5, stride: 1.05, oneLeg: 0, grip: [0.012, 0.004], erect: 1.2, carry: { at: [0.02, 0.17, 0.012], how: 'back', mine: [0, 0.094, 0] },
  },
  build(b) {
    const kid = b.v.young, tag = kid ? 'kid' : '', A = kid ? MANE : GOLD, fur = shade(A, A, GOLD_L, 40, 116), k = kid ? 0.7 : 1, silk = (n: number, long: number, o: Partial<Pelt>): Pelt => ({ n, long: long * k, wide: 0.0105, flow: () => [-1, -0.7, 0], lift: 0.13, hang: 0.08, tint: 0.45, color: A, ...o });
    b.part('torso', null, [0, 0.13, 0], s => {
      s.hull([[-0.108, 0.148, 0.112, 0.013], [-0.088, 0.17, 0.1, 0.034], [-0.03, 0.172, 0.093, 0.0405], [0.035, 0.168, 0.089, 0.04], [0.075, 0.163, 0.093, 0.034], [0.1, 0.152, 0.106, 0.018]], fur, { seg: 8 });
      pelt(s, silk(76, 0.027, { far: 12, both: true, keep: x => x < 0.07, flow: (x, y) => [-1, y > 0.15 ? -0.25 : -0.9, 0] }));
    }, { tag });
    b.part('neck', 'torso', [0.08, 0.142, 0], s => s.limb([[0.06, 0.136, 0.034, 0.032], [0.095, 0.158, 0.035, 0.034], [0.115, 0.175, 0.03, 0.03]], fur, { seg: 7 }), { tag });
    b.part('head', 'neck', [0.112, 0.176, 0], s => {
      s.grain = 1e-6;
      // The mane is a hood of fur with long silk laid over it: from the brow and the cheeks it sweeps back and falls over the shoulders.
      const m = kid ? 0.86 : 1, hood = [[0.1465, 0.2068, 0.1545, 0.0262], [0.139, 0.2115, 0.1515, 0.0305], [0.124, 0.2235, 0.141, 0.039], [0.1, 0.2235, 0.127, 0.0435], [0.074, 0.207, 0.117, 0.0395], [0.052, 0.182, 0.121, 0.026]].reverse().map(([x, u, d, z]) => [x, 0.182 + (u - 0.182) * m, 0.182 + (d - 0.182) * m, z * m] as [number, number, number, number]);
      s.hull(hood, s.fine ? shade(GOLD_D, GOLD, GOLD, 50, 140) : MANE, { seg: 9, caps: 'start' });
      pelt(s, silk(104, 0.05, { close: 330, far: 22, last: true, both: true, tip: MANE_L, color: GOLD, own: true, wide: 0.011, hang: 0.275, lift: 0.104, long: (x, y) => (y > 0.21 ? 0.035 : 0.047) * m, flow: (x, y, z) => [-1, y > 0.205 ? 0.07 : -0.73, z * 4] }));
      // A small, flat, naked face the color of slate, with the hair coming down to a peak between the eyes.
      s.hull([[0.128, 0.2085, 0.157, 0.0275], [0.143, 0.206, 0.155, 0.0262], [0.153, 0.194, 0.1545, 0.0205], [0.161, 0.184, 0.156, 0.0145], [0.167, 0.177, 0.1595, 0.0085]], (a, i) => (a < 46 ? ASH : i > 1 ? ASH_L : '#66535A'), { seg: 9, soft: 16 });
      s.stamp([[-0.013, 0.2095], [0.013, 0.2095], [0.0035, 0.199], [0, 0.1935], [-0.0035, 0.199]], GOLD, { from: 'front', last: true, eps: 0.0012, crumb: 2e-7 });
      s.orb(0.146, 0.1885, 0.0125, 0.0063, [0.94, 0.03, 0.34], '#8A5222', '#2A2024', 0.58, 0.45);
      for (const w of [1, -1]) s.stud([0.1655, 0.1725, 0.0046 * w], [1, 0, 1.1 * w], 0.0025, 0.0007, '#1D1416', { sides: 6 });
      s.hull([[0.136, 0.1615, 0.1475, 0.0175], [0.154, 0.1595, 0.1475, 0.013], [0.1625, 0.1585, 0.1505, 0.007]], '#5E4B52', { seg: 7 });
      // Shorter hair stands round the face.
      s.thin = true;
      const q = s.detail>1?15:8;
      if (s.fine) for (const w of [1,-1]) for (let i=0;i<q;i++) {
        const a = .055+(i+.4*hash2(i,w+2))/q*2.85, up=Math.cos(a), side=Math.sin(a);
        const y=.1815+up*.0275, z=side*.0275, sweep=.012+.004*hash2(i,w+5);
        s.lock([.1455,y,z*w],[.123-.005*hash2(i,w+9),y+up*sweep-.009,(z+side*sweep)*w],
          .085/q+.004,[1,up*.7,side*.7*w],GOLD,GOLD_L);
      }
      s.thin = false;
    }, { tag });
    const T: [number, number, number][] = [[-0.098, 0.138, 0.0125], [-0.162, 0.098, 0.0125], [-0.23, 0.062, 0.0135], [-0.312, 0.05, 0.0075]];
    for (let i = 0; i < 3; i++) {
      const [x, y, r] = T[i], [x1, y1, r1] = T[i + 1], a = Math.atan2(y1 - y, x1 - x); b.part(i ? `tail${i + 1}` : 'tail', i > 1 ? 'tail2' : i ? 'tail' : 'torso', [x, y, 0], s => {
        s.limb([[x - Math.cos(a) * 0.012, y - Math.sin(a) * 0.012, r * 0.8], [x, y, r], [(x + x1) / 2, (y + y1) / 2 - 0.002, r * 1.12], [x1, y1, r1], [x1 + Math.cos(a) * 0.01, y1 + Math.sin(a) * 0.01, r1 * 0.5]], i > 1 ? shade(GOLD_D, GOLD, GOLD_L) : fur, { seg: 6 });
        pelt(s, silk(12, i > 1 ? 0.02 : 0.03, { close: 40, lift: 0.2, keep: x => x > -0.297, flow: () => [Math.cos(a), Math.sin(a), 0] }));
      }, { tag });
    }
    const claws = (s: Shape, x: number, z: number, long: number) => { const n = s.fine ? 4 : 2, w = s.fine ? 0.0026 : 0.005; s.limb([[x - 0.008, 0.0095, 0.0068, 0.0066], [x + 0.002, 0.0075, 0.0072, 0.008], [x + 0.016, 0.0045, 0.0042, 0.0082]], MITT, { seg: 6, z }); for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * (s.fine ? 0.0046 : 0.008), l = long - 0.002 * Math.abs(i - 1.4); s.jointed([[x + 0.012, 0.0052, z + q], [x + l * 0.62, 0.0056, z + q * 1.15], [x + l, 0.0022, z + q * 1.2]], [w * 1.1, w, w * 0.6], MITT, s.detail > 1 ? 7 : 4); if (s.detail > 1) s.stud([x + l - 0.001, 0.0025, z + q * 1.2], [1, -0.25, 0], 0.0015, 0.0062, '#3A2A22', { sides: 5 }); } s.jointed([[x - 0.002, 0.006, z - 0.006], [x + 0.008, 0.0045, z - 0.0115], [x + 0.0155, 0.0024, z - 0.0125]], [w * 1.15, w, w * 0.6], MITT, s.detail > 1 ? 7 : 4); };
    const sleeve = (n: number, keep: (x: number, y: number) => boolean) => (s: Shape) => pelt(s, silk(n, 0.021, { close: n * 4, keep, flow: () => [-0.6, -1, 0] }));
    b.leg('front', {
      hip: [0.065, 0.128, 0.03], knee: [0.045, 0.07, 0.034], ankle: [0.063, 0.0125, 0.034], sole: [0.068, 0, 0.034], bend: 1, chiral: true, tag,
      upper: s => { s.limb([[0.068, 0.152, 0.009, 0.008], [0.067, 0.142, 0.021, 0.016], [0.062, 0.118, 0.0195, 0.016], [0.05, 0.087, 0.0125, 0.0115], [0.044, 0.064, 0.0095, 0.009]], fur, { seg: 6, z: [0.02, 0.024, 0.029, 0.034, 0.034] }); sleeve(6, (x, y) => y < 0.135)(s); },
      lower: s => { s.limb([[0.045, 0.077, 0.0065, 0.0065], [0.045, 0.069, 0.0114, 0.0107], [0.052, 0.042, 0.0094, 0.009], [0.061, 0.018, 0.0066, 0.007], [0.064, 0.009, 0.0052, 0.0058]], bands(GOLD, GOLD, MITT), { seg: 6, z: 0.034 }); sleeve(6, (x, y) => y < 0.074 && y > 0.024)(s); },
      foot: s => claws(s, 0.066, 0.034, 0.034),
    });
    b.leg('hind', {
      hip: [-0.07, 0.132, 0.028], knee: [-0.036, 0.077, 0.036], sole: [-0.072, 0, 0.036], bend: -1, chiral: true, tag,
      upper: s => { s.limb([[-0.075, 0.158, 0.009, 0.008], [-0.074, 0.147, 0.0265, 0.018], [-0.066, 0.118, 0.026, 0.0195], [-0.046, 0.09, 0.0165, 0.0145], [-0.034, 0.072, 0.0112, 0.0105]], fur, { seg: 6, z: [0.018, 0.022, 0.03, 0.035, 0.036] }); sleeve(7, (x, y) => y < 0.14)(s); },
      lower: s => { s.limb([[-0.037, 0.085, 0.0068, 0.0068], [-0.036, 0.076, 0.0124, 0.0115], [-0.05, 0.047, 0.0104, 0.0098], [-0.068, 0.018, 0.007, 0.0072], [-0.071, 0.009, 0.0056, 0.0062]], bands(GOLD, GOLD, MITT), { seg: 6, z: 0.036 }); sleeve(6, (x, y) => y < 0.08 && y > 0.026)(s); claws(s, -0.067, 0.036, 0.042); },
    });
    b.muzzle = [0.167, 0.158];
  },
};

/* ---- two-toed sloth: a shaggy hammock with a pink nose and a smile ---- */
const HUSK = '#9C815F', HUSK_D = '#775F45', HUSK_L = '#C2A981', MOSSY = '#8D8A62', FACE = '#CDB189', FACE_D = '#94775A', SNOUT = '#B08072', SNOUT_D = '#8E6055', CLAW = '#5D5145';
const sloth: RigSpec = {
  size: 0.17, len: 0.7, young: 0.36,
  plan: {
    walk: 'sprawl', run: 'sprawl', stride: 0.8, lift: 0.8, eat: 'gnaw', sit: 'sternal', sleep: ['sternal'], headDown: -0.2, neckMax: 1, walkNeck: 0.1, runNeck: 0.1, tail: 'still', heave: 0.05, shy: 0.6, look: 1.4, chin: 0.9, grip: [0.004, 0.004], erect: 1.15, carry: { at: [0.02, 0.035, 0], how: 'belly', mine: [0, 0.035, 0] }, sentry: 0,
  },
  build(b) {
    const kid = b.v.young, tag = kid ? 'kid' : '', fur = shade(HUSK_D, HUSK, HUSK_L, 44, 122), k = kid ? 0.62 : 1;
    // It lives belly up, so its hair is parted along the belly and falls toward the back, on the body and on the limbs. Algae grow in it.
    const shag = (n: number, long: number, o: Partial<Pelt>): Pelt => ({ n, long: long * k, wide: 0.032, flow: (x, y, z) => [-0.45, y > 0.235 ? 0.2 : 1, z * 0.4], lift: 0.15, tint: 0.32, color: HUSK, ...o });
    b.part('torso', null, [0, 0.165, 0], s => {
      s.hull([[-0.245, 0.19, 0.1, 0.045], [-0.215, 0.24, 0.05, 0.095], [-0.12, 0.27, 0.028, 0.125], [0.02, 0.268, 0.028, 0.126], [0.13, 0.25, 0.045, 0.11], [0.195, 0.225, 0.08, 0.075], [0.22, 0.2, 0.11, 0.04]], fur, { seg: 8 });
      pelt(s, shag(96, 0.115, { far: 18, both: true, keep: x => x < 0.17, wide: 0.036, long: x => (x < -0.12 ? 0.05 : 0.115) * k, flow: (x, y, z) => [x < -0.12 ? 0.1 : -0.45, y > 0.235 ? 0.2 : 1, z * 0.4] })); pelt(s, shag(10, 0.12, { close: 26, both: true, seed: 5, keep: (x, y) => y > 0.21 && x < 0.15 && x > -0.1, tip: MOSSY, lift: 0.22 }));
    }, { tag });
    b.part('neck', 'torso', [0.195, 0.17, 0], s => { s.limb([[0.15, 0.165, 0.085, 0.078], [0.225, 0.185, 0.075, 0.07], [0.275, 0.2, 0.064, 0.062]], fur, { seg: 7 }); pelt(s, shag(22, 0.085, { far: 4, both: true, keep: (x, y, z, n) => n[0] < 0.6 && n[0] > -0.6 })); }, { tag });
    b.part('head', 'neck', [0.27, 0.198, 0], s => {
      // A round head with hardly any ears, longer hair swept back from the face, and big wet eyes that look straight ahead.
      s.hull([[0.2, 0.232, 0.168, 0.035], [0.232, 0.274, 0.143, 0.07], [0.285, 0.287, 0.137, 0.0785], [0.32, 0.274, 0.142, 0.071]], shade(HUSK, HUSK, HUSK_L, 40, 116), { seg: 8 });
      pelt(s, shag(44, 0.062, { close: 130, far: 10, both: true, last: true, wide: 0.024, lift: 0.22, flow: (x, y, z) => [-1, (y - 0.2) * 3 - 0.15, z * 3] }));
      s.hull([[0.303, 0.268, 0.146, 0.07], [0.33, 0.261, 0.147, 0.0625], [0.353, 0.239, 0.149, 0.048], [0.374, 0.2185, 0.155, 0.035], [0.386, 0.208, 0.165, 0.026]], (a, i) => (a < 38 ? FACE_D : i > 1 && a > 120 ? '#DCC49E' : FACE), { seg: 9, soft: 18 });
      for (const w of [1, -1]) s.stamp(blot(w * 0.037, 0.2275, 0.0185, 12, 0.04, 1.05, 0.95), FACE_D, { from: 'front', last: true, eps: 0.0012 });
      s.orb(0.335, 0.2275, 0.0335, 0.0125, [0.92, 0.06, 0.42], '#4A2C1A', '#3B2A20', 0.72, 0.42);
      // The snout is bare, damp and pink, with the nostrils well apart.
      s.hull([[0.362, 0.217, 0.172, 0.027], [0.386, 0.217, 0.172, 0.0295], [0.401, 0.21, 0.176, 0.025], [0.41, 0.201, 0.182, 0.0135]], shade(SNOUT, SNOUT, SNOUT_D, 40, 118), { seg: 8 });
      for (const w of [1, -1]) s.stamp(blot(w * 0.0125, 0.1955, 0.0056, 9, 0.05, 0.9, 1.15), '#3A201F', { from: 'front', last: true, eps: 0.0014, min: 0.02 });
      if (s.detail > 1) s.stamp(blot(0, 0.21, 0.0075, 12, 0.03, 1.5, 0.45), '#D9B3A6', { from: 'front', last: true, eps: 0.0008, min: 0.02 });
      s.hull([[0.318, 0.168, 0.138, 0.047], [0.36, 0.165, 0.139, 0.034], [0.385, 0.163, 0.1435, 0.02], [0.391, 0.1605, 0.148, 0.01]], '#B99C76', { seg: 7 });
      for (const w of [1, -1]) {
        // The corner of the mouth turns up. It cannot help it.
        s.tube([[0.397, 0.1655, 0.009 * w], [0.381, 0.1655, 0.0275 * w], [0.358, 0.1725, 0.0425 * w], [0.345, 0.183, 0.0515 * w]], [0.0017, 0.0021, 0.0021, 0.0011], '#5E3B30', 4);
      }
      s.thin = true; const m = s.detail > 1 ? 13 : 7; if (s.fine) for (const w of [1, -1]) for (let i = 0; i < m; i++) { const a = 0.14 + (i / (m - 1)) * 2.5, y = 0.207 + Math.cos(a) * 0.058, z = Math.sin(a) * 0.066; s.lock([0.316, y, z * w], [0.268, y + Math.cos(a) * 0.022, (z + Math.sin(a) * 0.026) * w], 0.11 / m + 0.008, [0.8, Math.cos(a), Math.sin(a) * w], FACE_D, HUSK_L); }
      s.thin = false;
    }, { tag });
    const sleeve = (n: number, keep: (x: number, y: number, z: number) => boolean, back: V3) => (s: Shape) => pelt(s, shag(n, 0.075, { close: n * 3, far: Math.round(n / 5), keep, flow: () => back, wide: 0.026, lift: 0.2 }));
    b.leg('front', {
      hip: [0.155, 0.15, 0.08], knee: [0.18, 0.17, 0.33], sole: [0.36, 0, 0.42], bend: 1, sprawl: true, chiral: true, tag,
      upper: s => { s.tube([[0.15, 0.152, 0.045], [0.155, 0.151, 0.09], [0.166, 0.158, 0.2], [0.18, 0.17, 0.33], [0.183, 0.17, 0.355]], [0.045, 0.056, 0.042, 0.0355, 0.02], HUSK, 6); sleeve(16, (_x, _y, z) => z > 0.1, [-0.4, 0.6, -0.8])(s); },
      lower: s => { s.tube([[0.156, 0.186, 0.321], [0.18, 0.17, 0.33], [0.246, 0.108, 0.363], [0.316, 0.044, 0.398], [0.343, 0.02, 0.411]], [0.02, 0.0355, 0.0335, 0.0255, 0.0185], HUSK, 6); sleeve(14, (x, y) => y > 0.045, [-0.8, 0.7, -0.2])(s);
        for (const q of [-1, 1]) s.jointed([[0.334, 0.026, 0.408 + q * 0.0105], [0.366, 0.01, 0.422 + q * 0.0115], [0.397, 0.011, 0.436 + q * 0.0115], [0.42, 0.031, 0.447 + q * 0.0115]], [0.0115, 0.0105, 0.008, 0.0022], CLAW, s.detail > 1 ? 8 : 5); },
    });
    b.leg('hind', {
      hip: [-0.17, 0.14, 0.08], knee: [-0.12, 0.155, 0.285], sole: [-0.23, 0, 0.37], bend: 1, sprawl: true, chiral: true, tag,
      upper: s => { s.tube([[-0.175, 0.142, 0.045], [-0.17, 0.141, 0.09], [-0.148, 0.146, 0.185], [-0.12, 0.155, 0.285], [-0.115, 0.155, 0.31]], [0.05, 0.06, 0.045, 0.0375, 0.021], HUSK, 6); sleeve(15, (_x, _y, z) => z > 0.1, [0.2, 0.6, -0.8])(s); },
      lower: s => { s.tube([[-0.098, 0.17, 0.274], [-0.12, 0.155, 0.285], [-0.16, 0.097, 0.318], [-0.203, 0.04, 0.35], [-0.219, 0.02, 0.361]], [0.022, 0.0375, 0.0345, 0.0265, 0.02], HUSK, 6); sleeve(13, (x, y) => y > 0.045, [0.5, 0.8, -0.3])(s);
        for (const q of [-1, 0, 1]) s.jointed([[-0.219, 0.026, 0.357 + q * 0.0125], [-0.194, 0.01, 0.376 + q * 0.0135], [-0.167, 0.011, 0.392 + q * 0.0135], [-0.146, 0.03, 0.403 + q * 0.0135]], [0.0115, 0.0105, 0.008, 0.0022], CLAW, s.detail > 1 ? 8 : 5); },
    });
    b.muzzle = [0.412, 0.168];
  },
};

export const TREETOP_RIGS: Partial<Record<SpeciesId, RigSpec>> = { siamang, spider_monkey: spider, golden_lion_tamarin: tamarin, two_toed_sloth: sloth };
