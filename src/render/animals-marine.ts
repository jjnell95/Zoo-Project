// Tank animals, and the elasmosaur that shares their way of life. Drawn stretched out along y=0, nose to +x, in metres.
// The travelling wave, the pitch and the bank come from the animator. Here each one is given its own stroke.
import { profile } from './animals-paleo.ts';
import { flippers } from './animals-propulsion.ts';
import type { SpeciesId } from '../core/types.ts';
import type { Cue, Joints, Plan, RigSpec, Swim } from './animals-motion.ts';
import { bands, blot, nosePad, paving, shade, stripe, type Blade, type Paint, type RigBuilder, type Shape, type Slice, type V2, type V3 } from './animals-rig.ts';

const INK = '#1F1C24', TAU = Math.PI * 2;
const UP: V3 = [0, 1, 0], SIDE: V3 = [0, 0, 1];
const flip = ([x, y, z]: V3): V3 => [x, y, -z];
/** The same blade on the other side of the animal. */
const other = (st: Blade[]): Blade[] => st.map(([a, b, t]) => [flip(a), flip(b), t]);
/** Both halves of anything level: tail flukes, the hammer of a hammerhead. */
const level = (s: Shape, st: Blade[], top: string | string[], under?: string | string[]) => s.foil(st, UP, top, under).foil(other(st), UP, top, under);
const smooth = (t: number) => { const u = t < 0 ? 0 : t > 1 ? 1 : t; return u * u * (3 - 2 * u); };
const afloat = (w: Partial<Swim>, plan: Partial<Plan> = {}): Partial<Plan> => ({ skin: 'wet', tail: 'still', heave: 0, tilt: 0, look: 0.8, ...plan, swimmer: { axis: 'side', amp: 0.25, stride: 0.9, idle: 0.35, limber: 0.7, ride: null, leap: 0, ...w } });
/** Turn a pair of joints: up lifts the tip, fore swings it forward, twist drops the leading edge. */
function wing(j: Joints, name: string, up: number, fore: number, twist: number, up2 = up, fore2 = fore): void {
  const d = j.rig.duos.get(name); if (!d) return; const [r, l] = d;
  j.rx[r] = -up; j.ry[r] = fore; j.rz[r] = -twist; j.rx[l] = up2; j.ry[l] = -fore2; j.rz[l] = -twist;
}

/* ------------------------------------------------------------------ whales */
/* ---- bottlenose dolphin ---- */
const MILK = '#EFEBE2';
function oceanDolphin(pacific: boolean): RigSpec {
  const CAPE = pacific ? '#1E3043' : '#3F5768', FLANK = pacific ? '#A6B5C1' : '#738E9C';
  return {
    continuous: true,
    size: pacific ? 0.58 : 0.7, len: pacific ? 2.694 : 2.85, young: 0.4, female: 0.96,
    plan: afloat({ axis: 'up', amp: pacific ? 0.34 : 0.3, stride: pacific ? 1.18 : 1, idle: 0.35, limber: 0.8, ride: -0.07, leap: 0.07 }, {
      pose: (j, c) => { const s = Math.sin(c.phase * TAU + 0.6), t = c.turn * 0.2; wing(j, 'fin', -0.12 - 0.1 * s * c.mv + 0.35 * c.dry - t, -0.12 - 0.25 * c.mv + 0.3 * c.p.wing, 0.12 * s, -0.12 - 0.1 * s * c.mv + 0.35 * c.dry + t); if (c.p.limp > 0) { j.rz[j.at('tail')] += 0.16 * c.p.limp; j.rz[j.at('tail2')] += 0.2 * c.p.limp; } } }),   // resting at the surface the flukes hang
    sitter: c => { c.p.roll = 0.15; c.climb = 0.3; c.phase = 0.7; c.mv = 1; },
    build(b) {
      // One continuous skin from the notch between the flukes to the tip of
      // the beak. Each split is exactly on a joint. The neighbouring pieces
      // share their normals, colours and the rotation at the matching ring.
      const skin: Paint = (a, i) => i >= 14 ? (a > 112 ? MILK : CAPE) :
        a < 44 ? CAPE : a < 76 ? '#57707F' : a < 112 ? FLANK : MILK;
      const body = profile([
        [-1.318, .011, -.012, .019], [-1.2, .046, -.038, .038], [-1.08, .089, -.074, .053],
        [-.92, .135, -.112, .082], [-.75, .168, -.147, .111], [-.56, .21, -.19, .147],
        [-.24, .274, -.252, .21], [.16, .297, -.279, .239], [.48, .284, -.267, .231],
        [.65, .259, -.242, .214], [.8, .23, -.216, .189], [.89, .223, -.197, .176],
        [.982, .211, -.172, .154], [1.071, .157, -.14, .124],
        [1.135, pacific ? .057 : .041, -.104, .091], [1.17, .014, -.076, .07],
        [pacific ? 1.202 : 1.304, -.002, -.073, pacific ? .059 : .052],
        [pacific ? 1.236 : 1.409, -.012, -.068, .041], [pacific ? 1.244 : 1.43, -.024, -.058, .021],
      ], skin, {seg:10, soft:12});
      b.part('torso', null, [0, 0, 0], s => {
        body(s, 5, 10);
        if (pacific) {
          // A narrow slate crescent separates the grey saddle from the
          // pale blaze. Overlapping paint on the same plane would flicker.
          s.stamp([[-.54,.047],[-.29,.151],[-.035,.221],[.16,.242],[.35,.217],[.56,.153],[.76,.079],
            [.575,.102],[.372,.109],[.161,.091],[-.09,.057],[-.34,.05]], '#B9C8CF', {eps:.005});
          s.stamp(stripe([[-.54,.024],[-.28,-.004],[-.081,-.013],[.172,.0],[.43,.026],[.635,.044],[.795,.05]],
            [0,.028,.055,.092,.108,.068,0]), MILK, {eps:.005});
          s.foil([[[.202,.271,0],[-.263,.247,0],.044],[[-.019,.49,0],[-.236,.433,0],.024],[[-.296,.609,0],[-.344,.591,0],.004]], SIDE, [CAPE,FLANK]);
        } else {
          s.foil([[[.178,.26,0],[-.28,.24,0],.046],[[.034,.365,0],[-.22,.33,0],.032],
            [[-.083,.493,0],[-.218,.453,0],.019],[[-.225,.575,0],[-.272,.549,0],.005]], SIDE, '#35495A');
        }
      });
      b.part('head', 'torso', [.8, 0, 0], s => {
        body(s, 10, 18);
        s.stamp(stripe([[1.14,-.019],[.966,.014],[.82,.0]],[.014,.041,.001]), CAPE);
        s.gaze(.961,.008,.023,'#15161A',{iris:'#593F2E',lid:'#2E404E',fold:'#5D7584',tilt:-.11});
        if (s.fine) s.stamp(blot(.902,0,.024,10,0,.51,1.42),'#202D3A',{from:'top',eps:.002});
      });
      b.part('jaw', 'head', [1.1,-.085,0], s => s.hull([
        [1.054,-.069,-.12,.053],[1.113,-.063,-.124,.067],[1.17,-.06,-.116,.064],
        [pacific ? 1.218 : 1.34,-.061,-.102,.046],[pacific ? 1.244 : 1.422,-.055,-.088,.024],
      ], a => a < 28 ? '#634F52' : a < 90 ? '#88989C' : '#D9D9D0',{seg:8,soft:9}));
      b.part('tail', 'torso', [-.56,0,0], s => body(s,3,5));
      b.part('tail2', 'tail', [-.92,0,0], s => body(s,1,3));
      b.part('tail3', 'tail2', [-1.2,0,0], s => {
        body(s,0,1);
        level(s, [
          [[-1.127,0,0],[-1.327,0,0],.03],[[-1.16,0,.09],[-1.413,0,.09],.024],
          [[-1.215,.004,.18],[-1.414,.004,.18],.018],[[-1.318,.014,.289],[-1.412,.014,.289],.011],
          [[-1.426,.03,.368],[-1.46,.03,.364],.003],
        ], CAPE, FLANK);
      });
      b.pair('fin', 'torso', [.5,-.15,.17], s => s.foil([
        [[.62,-.145,.155],[.373,-.15,.16],.032],[[.545,-.212,.276],[.337,-.221,.282],.022],
        [[.422,-.277,.398],[.309,-.274,.398],.014],[[.296,-.31,.467],[.254,-.307,.455],.004],
      ], [0,1,.5], CAPE, FLANK), {chiral:true});
      b.muzzle = [pacific ? 1.244 : 1.43, -.06];
    },
  };
}

/* ---- orca: drawn to the same measure as the dolphin, and stouter in everything. The bull's fin stands as tall as a man ---- */
const JETTY = '#1B1D24', JETTY_L = '#2C3038', PURE = '#FBFAF5', SADDLE = '#8E97A0';
const orca: RigSpec = {
  size: 1.7, len: 2.95, young: 0.38, female: 0.86,
  plan: afloat({ axis: 'up', amp: 0.27, stride: 0.95, idle: 0.28, limber: 0.75, ride: -0.1, leap: 0.06 }, {
    pose: (j, c) => { const s = Math.sin(c.phase * TAU + 0.6), t = c.turn * 0.2; wing(j, 'fin', -0.05 - 0.12 * s * c.mv + 0.3 * c.dry - t, -0.1 - 0.2 * c.mv + 0.3 * c.p.wing, 0.14 * s, -0.05 - 0.12 * s * c.mv + 0.3 * c.dry + t); if (c.p.limp > 0) { j.rz[j.at('tail')] += 0.14 * c.p.limp; j.rz[j.at('tail2')] += 0.18 * c.p.limp; } } }),
  sitter: c => { c.p.roll = 0.12; c.climb = 0.3; c.phase = 0.7; c.mv = 1; },
  build(b) {
    const bull = b.v.male && !b.v.young, h = bull ? 1 : 0.55, tag = bull ? 'bull' : b.v.young ? 'calf' : 'cow', W = b.v.young ? '#F3DFC0' : PURE, skin = shade(JETTY_L, JETTY, W, 24, 128), o = { soft: 3 };
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.68, 0.235, -0.215, 0.165], [-0.3, 0.335, -0.32, 0.27], [0.18, 0.37, -0.35, 0.315], [0.6, 0.335, -0.315, 0.29], [0.88, 0.28, -0.265, 0.24]], skin, o);
      // White runs up the flank behind, and a gray saddle lies under the fin.
      s.stamp([[-0.68, -0.08], [-0.42, 0.1], [-0.3, 0.13], [-0.26, 0.06], [-0.1, -0.1], [0.08, -0.22], [-0.3, -0.26], [-0.68, -0.2]], W, { min: 0.12 });
      s.stamp([[-0.12, 0.42], [-0.14, 0.24], [-0.26, 0.13], [-0.36, 0.16], [-0.33, 0.24], [-0.36, 0.4]], SADDLE, { min: 0.08 });
      s.foil([[[0.17, 0.35, 0], [-0.2, 0.32, 0], 0.045], [[0.05, 0.35 + 0.3 * h, 0], [-0.17, 0.35 + 0.28 * h, 0], 0.03], [[-0.03 - 0.08 * (1 - h), 0.35 + 0.58 * h, 0], [-0.15 - 0.1 * (1 - h), 0.35 + 0.56 * h, 0], 0.017], [[-0.1 - 0.12 * (1 - h), 0.35 + 0.78 * h, 0], [-0.13 - 0.12 * (1 - h), 0.35 + 0.77 * h, 0], 0.004]], SIDE, JETTY);
    }, { tag });
    b.part('head', 'torso', [0.82, 0, 0], s => {
      s.hull([[0.76, 0.27, -0.25, 0.235], [0.88, 0.281, -0.262, 0.241], [1.04, 0.255, -0.23, 0.21], [1.2, 0.195, -0.19, 0.165], [1.32, 0.11, -0.15, 0.115], [1.39, 0.01, -0.12, 0.05]], (a, i) => (a > (i > 1 ? 104 : 116) ? W : a < 24 ? JETTY_L : JETTY), o);
      s.stamp(blot(0.955, 0.105, 0.085, 9, 0.04, 1.5, 0.62), W, { min: 0.2, lift: 1.4 }).gaze(1.085, 0.018, 0.021, '#5A6068').stamp(stripe([[1.36, -0.045], [1.2, -0.06], [1.06, -0.04]], [0.012, 0.016, 0.004]), '#0E0F13', { lift: 1.6 });
    }, { tag });
    b.part('jaw', 'head', [1.1, -0.13, 0], s => s.hull([[1.02, -0.1, -0.235, 0.165], [1.2, -0.085, -0.2, 0.125], [1.35, -0.075, -0.145, 0.06]], a => (a < 30 ? '#D98E86' : W), { seg: 6, flat: true }), { tag });
    b.part('tail', 'torso', [-0.62, 0, 0], s => s.hull([[-1.02, 0.145, -0.12, 0.085], [-0.82, 0.195, -0.17, 0.125], [-0.68, 0.234, -0.214, 0.164], [-0.55, 0.225, -0.205, 0.155]], skin, o), { tag });
    b.part('tail2', 'tail', [-0.98, 0, 0], s => s.hull([[-1.32, 0.055, -0.045, 0.04], [-1.15, 0.1, -0.085, 0.058], [-1.02, 0.1445, -0.1195, 0.0845], [-0.92, 0.135, -0.11, 0.078]], shade(JETTY_L, JETTY, W, 24, 150), o), { tag });
    b.part('tail3', 'tail2', [-1.28, 0, 0], s => level(s, [[[-1.2, 0, 0], [-1.46, 0, 0], 0.034], [[-1.3, 0, 0.24], [-1.54, 0, 0.22], 0.02], [[-1.48, 0, 0.47], [-1.56, 0, 0.45], 0.004]], JETTY, W), { tag });
    b.pair('fin', 'torso', [0.56, -0.17, 0.22], s => s.foil([[[0.7, -0.17, 0.2], [0.4, -0.2, 0.2], 0.04], [[0.67, -0.27, 0.42], [0.34, -0.28, 0.4], 0.028], [[0.52, -0.32, 0.6], [0.32, -0.32, 0.56], 0.014], [[0.4, -0.34, 0.65], [0.34, -0.34, 0.63], 0.004]], [0, 1, 0.45], JETTY, JETTY_L), { chiral: true, tag });
    b.muzzle = [1.4, -0.06];
  },
};

/* ---- beluga: no fin on its back, a neck that turns, and a smile it cannot help ---- */
const PEARL = '#F4F1E8', PEARL_D = '#CFD3CE';
const beluga: RigSpec = {
  size: 1.05, len: 4.2, young: 0.38, female: 0.86,
  plan: afloat({ axis: 'up', amp: 0.26, stride: 0.75, idle: 0.22, limber: 0.9, ride: -0.12, leap: 0.03 }, { look: 1.1,
    pose: (j, c) => { const s = Math.sin(c.phase * TAU + 0.6), n = Math.sin(c.phase * Math.PI), t = c.turn * 0.25; wing(j, 'fin', 0.05 + 0.16 * n + 0.3 * c.dry - t, -0.1 + 0.18 * s * (1 - c.p.still), 0.25 * s, 0.05 + 0.16 * n + 0.3 * c.dry + t); if (c.p.limp > 0) { j.rz[j.at('tail')] += 0.12 * c.p.limp; j.rz[j.at('tail2')] += 0.16 * c.p.limp; } } }),
  sitter: c => { c.p.roll = 0.15; c.climb = 0.15; c.phase = 0.7; c.mv = 1; c.p.hyaw = 0.5; },
  build(b) {
    const calf = b.v.young, A = calf ? '#8C979B' : PEARL, B = calf ? '#6F7B81' : '#E3E3DB', C = calf ? '#A9B1B1' : PEARL_D, tag = calf ? 'calf' : '', skin = shade(A, A, C, 40, 120);
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.95, 0.32, -0.32, 0.27], [-0.4, 0.46, -0.47, 0.42], [0.25, 0.5, -0.53, 0.5], [0.8, 0.45, -0.46, 0.44], [1.18, 0.33, -0.34, 0.33]], skin);
      s.foil([[[0.05, 0.48, 0], [-0.75, 0.36, 0], 0.03], [[-0.15, 0.55, 0], [-0.62, 0.45, 0], 0.012]], SIDE, B);         // a low ridge, not a fin: ice gets in the way of fins
    }, { tag });
    b.part('head', 'torso', [1.12, 0, 0], s => {
      s.hull([[1.02, 0.3, -0.3, 0.3], [1.18, 0.331, -0.341, 0.331], [1.29, 0.345, -0.31, 0.32], [1.46, 0.41, -0.26, 0.29], [1.68, 0.41, -0.2, 0.245], [1.8, 0.31, -0.17, 0.2], [1.85, 0.1, -0.16, 0.16]], skin);    // the melon
      s.hull([[1.7, 0.06, -0.21, 0.2], [1.92, 0.0, -0.17, 0.14], [1.99, -0.05, -0.13, 0.08]], shade(A, B, C, 60, 120), { seg: 6 });
      s.stamp(stripe([[1.98, -0.085], [1.8, -0.075], [1.62, 0.0]], [0.014, 0.024, 0.01]), calf ? '#4F5A60' : '#8D9492').gaze(1.5, 0.045, 0.034);
    }, { tag });
    b.part('tail', 'torso', [-0.88, 0, 0], s => s.hull([[-1.45, 0.19, -0.18, 0.14], [-1.15, 0.26, -0.26, 0.21], [-0.95, 0.319, -0.319, 0.269], [-0.8, 0.3, -0.3, 0.25]], skin), { tag });
    b.part('tail2', 'tail', [-1.4, 0, 0], s => s.hull([[-1.85, 0.07, -0.06, 0.055], [-1.62, 0.13, -0.12, 0.09], [-1.45, 0.189, -0.179, 0.139], [-1.32, 0.18, -0.17, 0.13]], skin), { tag });
    b.part('tail3', 'tail2', [-1.8, 0, 0], s => level(s, [[[-1.66, 0, 0], [-2.04, 0, 0], 0.045], [[-1.78, 0, 0.28], [-2.2, 0, 0.24], 0.026], [[-2.0, 0, 0.52], [-2.16, 0, 0.5], 0.006]], B, C), { tag });
    b.pair('fin', 'torso', [0.72, -0.28, 0.34], s => s.foil([[[0.9, -0.28, 0.32], [0.56, -0.32, 0.32], 0.05], [[0.86, -0.4, 0.6], [0.48, -0.42, 0.56], 0.035], [[0.7, -0.42, 0.78], [0.5, -0.42, 0.74], 0.008]], [0, 1, 0.45], B, C), { chiral: true, tag });
    b.muzzle = [2.0, -0.1];
  },
};

/* ------------------------------------------------------------------ sea lion and sea otter */
/* ---- California sea lion: rows with its forelegs, steers with its hind ones ---- */
const sea_lion: RigSpec = {
  size: 0.5, len: 2.05, young: 0.4, female: 0.78,
  plan: afloat({ axis: 'up', amp: 0.11, stride: 2, idle: 0.22, limber: 1.3, ride: -0.04, leap: 0.06 }, { look: 1.2,
    pose: (j, c) => {
      // One stroke: reach out, sweep down to the flank, and coast on it.
      const u = c.phase % 1, open = u < 0.3 ? smooth(u / 0.3) : u < 0.56 ? 1 - smooth((u - 0.3) / 0.26) : 0, k = c.mv * (1 - c.p.still) * (1 - c.dry), scull = 0.14 * Math.sin(c.t * 1.7 + c.seed * 9) * (1 - k) * (1 - c.dry), d = c.dry, N = j.at('neck'), H = j.at('head'), T = j.at('tail'), turn = c.turn * 0.25 * (1 - d);
      const up = k * (0.5 * open - 0.62) + (1 - k) * -0.25 + scull, fore = k * (0.55 * open - 0.95) - 0.35 * (1 - k); wing(j, 'fin', up * (1 - d) - 0.98 * d - turn, fore * (1 - d) - 0.1 * d, 0.5 * open * k + 0.25 * d, up * (1 - d) - 0.98 * d + turn);
      wing(j, 'foot', 0.1 * Math.sin(c.t * 2 + c.seed * 9) * (1 - d) - turn, 0.35 * c.p.limp * (1 - d) - 1.25 * d, 0);
      j.rz[N] += 0.12 * k * (1 - open) + 0.12 * (1 - k) + 0.32 * d + 0.4 * c.air * (1 - d); j.rz[H] += -0.34 * c.air * (1 - d) -0.72 * d + 0.12 * c.p.jaw * 6 * d; j.rz[0] += 0.5 * d; j.oy[0] += 0.2 * d; j.rz[T] += -0.1 * d - 0.06 * open * k; } }),
  sitter: c => { c.dry = 1; },            // hauled out, chest up: the pose everyone knows
  build(b) {
    const bull = b.v.male && !b.v.young, A = bull ? '#4B3228' : b.v.male ? '#6B4B38' : '#A67C55', B = bull ? '#5F4132' : b.v.male ? '#7E5B45' : '#BC9067', D = bull ? '#362420' : b.v.male ? '#4E362A' : '#80583B', tag = bull ? 'bull' : b.v.male ? 'pup' : '', skin = shade(A, B, A, 40, 125), k = bull ? 1 : 0;
    b.part('torso', null, [0, 0, 0], s => s.hull([[-0.52, 0.125, -0.115, 0.125], [-0.25, 0.175, -0.17, 0.18], [0.02, 0.205, -0.21, 0.215], [0.24, 0.21 + 0.02 * k, -0.21, 0.205], [0.42, 0.175 + 0.02 * k, -0.15, 0.15]], skin), { tag });
    b.part('neck', 'torso', [0.32, 0.01, 0], s => s.limb([[0.24, 0.005, 0.19 + 0.02 * k, 0.18], [0.48, 0.03, 0.142 + 0.03 * k, 0.13 + 0.015 * k], [0.7, 0.07, 0.098 + 0.01 * k, 0.092]], skin, { seg: 8, caps: 'none' }), { tag });
    b.part('head', 'neck', [0.68, 0.07, 0], s => {
      s.limb([[0.63, 0.085, 0.095, 0.092], [0.74, 0.1 + 0.012 * k, 0.108 + 0.018 * k, 0.095], [0.83, 0.075, 0.072, 0.067], [0.93, 0.055, 0.056, 0.056], [0.975, 0.045, 0.032, 0.038]], (a, i) => (i > 1 ? (a > 50 ? '#C9A27C' : B) : bull && i === 0 && a < 60 ? '#7B5A45' : B), { seg: 8, caps: 'end' });
      s.box(0.022, 0.024, 0.034, INK, [0.975, 0.072, 0]).gaze(0.832, 0.105, 0.019);
      for (const z of [1, -1]) s.limb([[0.72, 0.09, 0.017], [0.67, 0.08, 0.004]], D, { seg: 4, z: [0.098 * z, 0.12 * z] });
    }, { tag });
    b.part('tail', 'torso', [-0.46, 0, 0], s => s.hull([[-0.84, 0.045, -0.045, 0.075], [-0.66, 0.085, -0.08, 0.09], [-0.52, 0.1245, -0.1145, 0.1245], [-0.4, 0.115, -0.105, 0.115]], skin), { tag });
    b.pair('foot', 'tail', [-0.8, 0, 0.045], s => s.foil([[[-0.76, 0, 0.1], [-0.76, 0, 0], 0.028], [[-0.95, 0, 0.145], [-0.96, 0, 0.012], 0.014], [[-1.1, 0, 0.165], [-1.06, 0, 0.05], 0.003]], UP, D), { chiral: true, tag });
    b.pair('fin', 'torso', [0.18, -0.09, 0.14], s => s.foil([[[0.3, -0.08, 0.12], [0.06, -0.11, 0.13], 0.045], [[0.21, -0.12, 0.38], [0.0, -0.13, 0.32], 0.022], [[0.02, -0.16, 0.6], [-0.12, -0.16, 0.5], 0.005]], [0, 1, 0.2], [A, D], D), { chiral: true, tag });
    b.muzzle = [0.98, 0.03];
  },
};

/* ---- walrus: a barrel of wrinkles behind two tusks and a mustache ---- */
const TOFFEE = '#A07860', TOFFEE_D = '#735244', TOFFEE_L = '#C6A088', TUSK = '#F6EEDB';
const walrus: RigSpec = {
  size: 0.8, len: 2.05, young: 0.36, female: 0.84, continuous:true,
  plan: afloat({ axis: 'up', amp: 0.14, stride: 1.12, idle: 0.17, limber: 1.1, ride: -0.09, leap: 0.014 }, { skin: 'hide', look: 1,
    pose: (j, c) => {
      const u = c.phase % 1, open = u < 0.35 ? smooth(u / 0.35) : u < 0.62 ? 1 - smooth((u - 0.35) / 0.27) : 0, k = c.mv * (1 - c.p.still) * (1 - c.dry), d = c.dry, N = j.at('neck'), H = j.at('head'), T = j.at('tail'), turn = c.turn * 0.25 * (1 - d), scull = 0.12 * Math.sin(c.t * 1.4 + c.seed * 9) * (1 - k) * (1 - d);
      const up = k * (0.45 * open - 0.6) + (1 - k) * -0.28 + scull, fore = k * (0.5 * open - 0.85) - 0.3 * (1 - k);
      const stride=d*c.mv,press=stride*Math.sin(u*TAU),lift=stride*Math.max(0,Math.cos(u*TAU));
      const nap=c.act==='sleep'?d:0;
      wing(j,'fin',up*(1-d)-.374*d-turn+.099*lift+.19*nap,fore*(1-d)-.15*d+.43*press,.38*open*k+.12*d+.16*lift,up*(1-d)-.374*d+turn+.099*lift+.19*nap);
      j.rz[N]+=.069*press-.1*nap;
      j.rz[0]+=.067*lift-.095*nap;
      j.oy[0]+=.034*lift-.046*nap;
      const air=c.air*(1-d), sweep=Math.sin(u*TAU-.6)*(1-d);
      wing(j,'foot',.14*sweep-turn-.045*d,.2*c.p.limp*(1-d)+.34*d,.15*sweep);
      j.rz[N]+=.079*(1-k)+.28*d+.32*air;
      j.rz[H]+=-.17*air-.42*d;
      j.rz[0]+=.24*d+.042*air;
      j.oy[0]-=.003*d;
      j.rz[T]+=.047*d+.109*nap-.048*lift;j.ry[T]+=.19*sweep*c.mv;
    } }),
  sitter: c => { c.dry = 1; },
  build(b) {
    const calf=b.v.young,bull=b.v.male&&!calf;
    const A=calf?'#7A5F55':TOFFEE,D=calf?'#5E4842':TOFFEE_D,L=calf?'#907469':TOFFEE_L;
    const tag=calf?'calf':bull?'bull':'cow',k=calf?.05:bull?1:.74,skin=shade(D,A,L,34,126);
    // A thick shoulder tapers to the hips. Soft folds follow the neck
    // instead of painting a sequence of dark bands over the back.
    b.part('torso',null,[0,0,0],s=>{
      s.hull([[-.52,.17,-.16,.17],[-.32,.24,-.23,.24],[-.08,.294,-.287,.294],
        [.12,.31,-.306,.327],[.273,.303,-.29,.31],[.407,.258,-.226,.24]],skin,{seg:10});
      if(s.fine&&bull)for(const {at:p,out:n} of s.roots(13,56,r=>r.at[0]>.04&&r.at[1]>.048)){
        s.stud(p,n,.017,.009,'#96705C',{sides:5});
      }
    },{tag});
    b.part('neck','torso',[.32,0,0],s=>{
      s.limb([[.26,.006,.28,.285],[.365,.023,.27,.277],[.41,.025,.245,.246],
        [.44,.028,.248,.252],[.514,.042,.207,.205],[.54,.047,.212,.208],
        [.611,.072,.175,.17],[.682,.083,.159,.153]],skin,{seg:9,caps:'none'});
    },{tag});
    b.part('head','neck',[.63,.06,0],s=>{
      s.limb([[.575,.067,.156,.155],[.693,.098,.166,.164],[.778,.097,.145,.153],
        [.844,.057,.122,.132],[.932,.033,.09,.115]],skin,{seg:10,caps:'end'});
      s.gaze(.814,.137,.0195,INK,{iris:'#583623',lid:'#583A31',fold:'#916B57',tilt:-.17});
      s.limb([[.844,-.051,.063,.089],[.924,-.066,.045,.084],[.972,-.057,.026,.062]],'#725146',{seg:7});
      for(const side of [-1,1]){
        // Two full vibrissal pads. The bristles fan downwards around
        // both tusks in shorter rows near the mouth.
        s.limb([[.826,.027,.085,.073],[.904,.015,.094,.091],[.982,.002,.082,.079],
          [1.021,-.016,.052,.05]],calf?'#A8836F':'#CDAF93',{z:.059*side,seg:8});
        if(!calf){
          s.tube([[.925,-.03,.095*side],[.957,-.06-.105*k,.102*side],
            [.957,-.058-.25*k,.111*side],[.923,-.049-.363*k,.117*side]],
            [.037,.033,.024,.009],TUSK,7,2);
        }
        const rows=s.detail>1?3:1,n=calf?4:s.detail>1?11:6;
        for(let row=0;row<rows;row++)for(let i=0;i<n;i++){
          const t=(i+.22*row)/n,theta=t*1.7,y=.019-row*.021-.012*t;
          const x=.938+.08*Math.cos(theta),z=.014+.11*Math.sin(theta);
          const len=(calf?.052:.113)*(.86+.12*Math.cos(5*i+row)-row*.06);
          const spread=.058*t,root=s.fine?.004:.007;
          if(s.detail<=1){
            s.tube([[x,y,z*side],[x+.037-.025*t,y-len,(z+spread)*side]],[.005,.001],'#F3DEBA',3);
            continue;
          }
          s.tube([[x,y,z*side],[x+.035,y-len*.3,(z+spread*.46)*side],
            [x+.042-.03*t,y-len,(z+spread)*side]],[root,root*.86,.0009],
            i%3===0?'#C8A581':'#F3DEBA',3,1);
        }
        s.limb([[.908,.083,.039,.04],[.962,.095,.033,.035],[.995,.085,.023,.028]],D,{z:.027*side,seg:7});
        s.limb([[.981,.095,.015,.011],[1.002,.087,.013,.008]],INK,{z:.028*side,seg:6});
      }
    },{tag});
    b.part('tail','torso',[-.46,0,0],s=>s.hull([[-.834,.062,-.065,.095],[-.664,.125,-.119,.145],
      [-.515,.175,-.162,.177],[-.371,.18,-.157,.182]],skin,{seg:8}),{tag});
    b.pair('foot','tail',[-.791,0,.055],s=>{
      s.foil([[[-.739,.01,.12],[-.747,0,.009],.042],[[-.891,.012,.189],[-.902,-.01,.021],.031],
        [[-1.036,0,.231],[-1.027,-.023,.061],.018],[[-1.077,-.018,.218],[-1.057,-.031,.092],.006]],UP,D);
      if(s.detail>1)for(let i=0;i<5;i++){
        const z=.08+i*.034,x=-1.081+.028*Math.sin(i*.79);
        s.tube([[-.91,.016,.032+i*.033],[-1.014,-.004,z],[x,-.018,z+.006]],
          [.014,.018,.011],D,4,1);
      }
    },{chiral:true,tag});
    b.pair('fin','torso',[.2,-.14,.2],s=>{
      s.foil([[[.349,-.113,.17],[.068,-.159,.187],.066],[[.332,-.159,.343],[.04,-.172,.35],.054],
        [[.23,-.175,.474],[.006,-.209,.463],.029],[[.124,-.209,.555],[.047,-.22,.54],.01]],UP,[A,D],D);
      if(s.detail>1)for(let i=0;i<5;i++){
        const x=.037+i*.047;
        s.tube([[x*1.15,-.144,.403],[x,-.188,.482],[x-.026,-.207,.548-.027*Math.cos(i*1.42)]],
          [.009,.021,.016],D,5,1);
      }
    },{chiral:true,tag});
    b.muzzle = [0.99, -0.03];
  },
};

/* ---- sea otter ---- */
const PELT = '#5E4032', PELT_D = '#44302A', STRAWY = '#D9C3A0';
const sea_otter: RigSpec = {
  size: 0.32, len: 1.25, young: 0.42, female: 0.88,
  plan: afloat({ axis: 'up', amp: 0.34, stride: 0.75, idle: 0.3, limber: 1.4, ride: 0, leap: 0.06, back: true }, { look: 1.2,
    pose: (j, c) => {
      // On its back: paws on the chest, toes in the air. Under way: paws tucked, both feet kicking with the tail.
      const p = c.p, lie = smooth(p.roll / 2.6), B = c.phase * TAU, kick = Math.sin(B - 1.2) * (1 - lie) * (1 - c.dry), tap = mood(c) * lie, beat = Math.max(0, Math.sin(c.t * 9 + c.seed * 9)) * tap, H = j.at('head'), S = j.at('clam');
      wing(j, 'paw', 0.25 * lie * (1 - tap) - 0.1 * c.dry, 0.1, 0.55 * (1 - lie) * (1 - c.dry) - 0.35 * beat);
      wing(j, 'foot', 0.05 + 0.1 * lie, 0.3 * lie * (1 - p.limp) + 0.05 * Math.sin(c.t * 1.3), 0.45 * kick - (0.62 + 0.08 * Math.sin(c.t * 1.1 + c.seed * 9)) * lie);
      j.rz[H] += -0.62 * lie + 0.32 * c.dry + 0.08 * beat; j.sx[S] = j.sy[S] = j.sz[S] = Math.max(0.001, tap); j.rz[j.at('tail')] *= 1 - 0.7 * lie; } }),
  sitter: c => { c.p.roll = Math.PI; c.p.still = 0.2; c.p.hyaw = -0.35; c.air = 1; c.act = 'eat'; c.t = 1.35; },
  build(b) {
    const fur = shade(PELT, PELT, PELT_D, 40, 130);
    b.part('torso', null, [0, 0, 0], s => s.hull([[-0.44, 0.07, -0.07, 0.08], [-0.34, 0.115, -0.115, 0.125], [-0.08, 0.135, -0.14, 0.15], [0.18, 0.12, -0.125, 0.135], [0.32, 0.095, -0.095, 0.1]], fur));
    b.part('head', 'torso', [0.3, 0.005, 0], s => {
      s.limb([[0.24, 0.0, 0.1, 0.1], [0.35, 0.01, 0.095, 0.1], [0.43, 0.02, 0.1, 0.105], [0.51, 0.01, 0.075, 0.08], [0.56, -0.002, 0.045, 0.05]], (a, i) => (i === 0 && a < 120 ? '#A98A68' : a > 100 && i < 2 ? '#C5AB86' : STRAWY), { seg: 8, caps: 'end' });
      nosePad(s, 0.556, 0.026, 0.024, 0.8); s.gaze(0.495, 0.045, 0.014);
      for (const z of [1, -1]) s.limb([[0.545, -0.012, 0.03, 0.026], [0.575, -0.016, 0.012]], '#F1E6D2', { seg: 5, z: 0.03 * z }).limb([[0.4, 0.075, 0.02], [0.385, 0.092, 0.006]], PELT, { seg: 4, z: 0.085 * z });
    });
    b.part('tail', 'torso', [-0.4, 0, 0], s => s.limb([[-0.38, 0, 0.058, 0.075], [-0.54, -0.005, 0.034, 0.055], [-0.7, -0.01, 0.01, 0.022]], fur, { seg: 6 }));
    b.pair('paw', 'torso', [0.2, -0.07, 0.075], s => s.limb([[0.2, -0.05, 0.045], [0.25, -0.135, 0.034], [0.21, -0.185, 0.026], [0.185, -0.2, 0.012]], bands(PELT, PELT_D, INK), { seg: 5, z: [0.085, 0.075, 0.05, 0.045] }), { chiral: true });
    b.pair('foot', 'torso', [-0.36, -0.03, 0.07], s => s.foil([[[-0.32, -0.02, 0.11], [-0.34, -0.03, 0.035], 0.036], [[-0.48, -0.03, 0.165], [-0.5, -0.03, 0.05], 0.02], [[-0.62, -0.035, 0.225], [-0.65, -0.035, 0.08], 0.006]], UP, [PELT, PELT_D]), { chiral: true });
    b.part('clam', 'torso', [0.16, -0.165, 0], s => s.limb([[0.12, -0.165, 0.004, 0.004], [0.14, -0.165, 0.026, 0.04], [0.19, -0.165, 0.028, 0.044], [0.215, -0.165, 0.006, 0.01]], a => (a > 90 ? '#F3E9D6' : '#B9A3C2'), { seg: 6 }));
    b.muzzle = [0.58, -0.02];
  },
};
/** Whether the otter has a shell in hand just now. */
const mood = (c: Cue) => { const q = c.act === 'eat' ? 1 : c.act === 'sit' || c.act === 'enrich' ? 0.5 + 0.5 * Math.sin(c.t * 0.45 + c.seed * 20) : 0; return smooth((q - 0.45) * 5); };

/* ------------------------------------------------------------------ green turtle */
const SCUTE = '#6E6A3A', SEAM = '#C2B06B', PLASTRON = '#EBD9A0';
const sea_turtle: RigSpec = {
  size: 0.28, len: 1.42, young: 0.2,
  plan: afloat({ axis: 'none', amp: 0, stride: 1.5, idle: 0.14, limber: 0.8, ride: -0.02, leap: 0 }, { look: 0.9,
    pose: (j, c) => {
      // A bird's wing beat, and the down stroke takes longer than the lift.
      const q = c.phase % 1, B = (q < 0.6 ? q / 1.2 : 0.5 + (q - 0.6) / 0.8) * TAU, k = (0.25 + 0.75 * c.mv) * (1 - 0.8 * c.p.still) * (1 - c.dry), v = Math.cos(B), f = Math.sin(B), t = c.turn * 0.3, d = c.dry;
      wing(j, 'fin', 0.62 * v * k + 0.08 - t - 0.05 * d, -0.42 * f * k - 0.3 * c.p.limp - 0.2 * d, 0.55 * f * k, 0.62 * v * k + 0.08 + t - 0.05 * d); wing(j, 'foot', 0.12 * v * k - t * 0.7, 0.1 * f * k, 0, 0.12 * v * k + t * 0.7); j.oy[0] -= 0.035 * v * k; j.rz[0] += 0.06 * f * k; j.rz[j.at('neck')] += 0.1 + 0.25 * c.air + 0.1 * d; } }),
  sitter: c => { c.p.roll = 0.4; c.mv = 1; c.phase = 0.12; },
  build(b) {
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.57, 0.0, -0.05, 0.05, 0.3], [-0.42, 0.135, -0.105, 0.26, 0.3], [-0.12, 0.235, -0.14, 0.41, 0.3], [0.18, 0.24, -0.14, 0.42, 0.3], [0.4, 0.15, -0.11, 0.31, 0.35], [0.49, 0.08, -0.07, 0.17, 0.4]], a => (a > 100 ? PLASTRON : SEAM), { seg: 10 });
      const cut = (p: V2[], c = SCUTE) => s.stamp(p, c, { from: 'top', min: 0.12, eps: 0.012 });
      // Five plates down the middle, four broad ones each side with a sunburst, and a rim.
      for (const [x0, x1, w0, w1, m] of [[-0.5, -0.33, 0.04, 0.07, 0.11], [-0.31, -0.13, 0.07, 0.075, 0.125], [-0.11, 0.08, 0.075, 0.075, 0.13], [0.1, 0.27, 0.075, 0.07, 0.12], [0.29, 0.42, 0.07, 0.05, 0.09]]) cut([[x0, -w0], [(x0 + x1) / 2, -m], [x1, -w1], [x1, w1], [(x0 + x1) / 2, m], [x0, w0]]);
      for (const z of [1, -1]) for (const [p, h] of [[[[-0.42, 0.09], [-0.31, 0.1], [-0.23, 0.15], [-0.25, 0.32], [-0.4, 0.2]], [-0.31, 0.2]], [[[-0.21, 0.155], [-0.12, 0.1], [-0.03, 0.155], [-0.02, 0.375], [-0.22, 0.34]], [-0.12, 0.24]], [[[0.0, 0.16], [0.09, 0.1], [0.18, 0.15], [0.21, 0.36], [0.01, 0.375]], [0.1, 0.24]], [[[0.21, 0.145], [0.28, 0.095], [0.38, 0.09], [0.37, 0.26], [0.24, 0.34]], [0.28, 0.2]]] as [V2[], V2][]) {
        cut(p.map(([x, y]): V2 => [x, y * z])); cut([[h[0] - 0.03, h[1] * z], [h[0], (h[1] + 0.09) * z], [h[0] + 0.03, h[1] * z], [h[0], (h[1] - 0.06) * z]], '#97883F');
      }
    });
    b.part('neck', 'torso', [0.42, 0.01, 0], s => s.limb([[0.38, 0.0, 0.1, 0.12], [0.6, 0.035, 0.085, 0.09]], shade('#7C7343', SEAM, PLASTRON, 40, 100), { seg: 7, caps: 'none' }));
    b.part('head', 'neck', [0.58, 0.035, 0], s => { s.limb([[0.54, 0.04, 0.08, 0.085], [0.66, 0.055, 0.102, 0.095], [0.77, 0.035, 0.08, 0.075], [0.84, 0.01, 0.045, 0.045], [0.85, 0.0, 0.02, 0.025]], (a, i) => (a > 100 ? PLASTRON : i > 2 ? '#5D5733' : a < 50 ? SCUTE : SEAM), { seg: 8 }); s.stamp(blot(0.67, 0.045, 0.045, 5, 0.1), SCUTE).stamp(blot(0.755, 0.005, 0.024, 5, 0.1), SCUTE).gaze(0.757, 0.062, 0.018); });
    b.pair('fin', 'torso', [0.3, -0.01, 0.3], s => { s.foil([[[0.41, -0.01, 0.26], [0.2, -0.02, 0.32], 0.045], [[0.45, -0.02, 0.56], [0.24, -0.03, 0.55], 0.03], [[0.27, -0.03, 0.86], [0.12, -0.035, 0.76], 0.018], [[-0.02, -0.045, 1.02], [-0.04, -0.045, 0.97], 0.004]], UP, SEAM, PLASTRON); for (const p of paving(-0.02, 0.38, 0.44, 0.98, 0.075, 0.8)) s.stamp(p, SCUTE, { from: 'top', eps: 0.006 }); }, { chiral: true });
    b.pair('foot', 'torso', [-0.38, -0.03, 0.2], s => s.foil([[[-0.3, -0.03, 0.26], [-0.44, -0.04, 0.12], 0.035], [[-0.52, -0.04, 0.4], [-0.62, -0.045, 0.26], 0.018], [[-0.7, -0.05, 0.44], [-0.72, -0.05, 0.38], 0.004]], UP, SCUTE, PLASTRON), { chiral: true });
    b.muzzle = [0.86, -0.02];
  },
};

/* ------------------------------------------------------------------ sharks: one plan, two heads */
interface Shark { k: number; girth: number; back: string; side: string; belly: string; tip: string[]; fin: number; hammer: boolean; lunate?: boolean; jaws?: boolean; blunt?: boolean; soft?: number; mark?: (s: Shape, k: number) => void }
function shark(b: RigBuilder, o: Shark): void {
  const k = o.k, g = o.girth, skin = shade(o.back, o.side, o.belly, 40, 95), hull = (a: Slice[]): Slice[] => a.map(([x, t, u, w]) => [x * k, t * k * g, u * k * g, w * k * g]), O = { soft: o.soft };
  const p = (x: number, y: number, z = 0): V3 => [x * k, y * k, z * k], st = (a: [V3, V3, number][]): Blade[] => a.map(([u, v, t]) => [u, v, t * k]);
  b.part('torso', null, p(0.05, 0), s => {
    s.hull(hull([[-0.1, 0.06, -0.053, 0.05], [0.06, 0.08, -0.066, 0.066], [0.2, 0.076, -0.07, 0.07], [0.32, 0.058, -0.06, 0.061], ...(o.hammer ? [[0.41, 0.03, -0.034, 0.045], [0.45, 0.014, -0.018, 0.03]] as Slice[] : o.blunt ? [[0.425, 0.041, -0.045, 0.061], [0.482, 0.025, -0.031, 0.052], [0.5, 0.006, -0.015, 0.034]] as Slice[] : [[0.42, 0.04, -0.045, 0.05], [0.48, 0.02, -0.026, 0.034], [0.5, 0.004, -0.012, 0.014]] as Slice[])]), skin, O);
    s.foil(st([[p(0.14, 0.068 * g), p(-0.005, 0.066 * g), 0.012], [p(0.075, 0.068 * g + 0.055 * o.fin), p(0.0, 0.068 * g + 0.045 * o.fin), 0.007], [p(0.02, 0.068 * g + 0.105 * o.fin), p(-0.018, 0.068 * g + 0.09 * o.fin), 0.002]]), SIDE, [o.side, o.tip[0]]);
    for (let i = 0; i < 5; i++) s.stamp(stripe([[(0.262 + i * 0.017) * k, 0.024 * k * g], [(0.256 + i * 0.017) * k, -0.03 * k * g]], [0.004 * k, 0.0055 * k]), '#4A4746', { eps: 0.004 });
    if (o.hammer) {
      level(s, st([[p(0.475, -0.002), p(0.36, -0.002), 0.024], [p(0.47, -0.002, 0.05), p(0.395, -0.002, 0.05), 0.016], [p(0.452, -0.002, 0.105), p(0.405, -0.002, 0.108), 0.011], [p(0.436, -0.002, 0.118), p(0.408, -0.002, 0.118), 0.006]]), o.side, o.belly);
      s.eye(0.43 * k, -0.001 * k, 0.117 * k, 0.0085 * k);
    } else s.gaze(0.418 * k, 0.004 * k, 0.0095 * k).stamp(stripe([[0.435 * k, -0.027 * k * g], [0.385 * k, -0.036 * k * g]], [0.003 * k, 0.006 * k]), '#5A4B49', { eps: 0.004 });
    if (o.jaws) {      // an open grin, two rows of white triangles
      s.stamp([[0.487 * k, -0.014 * k * g], [0.45 * k, -0.02 * k * g], [0.4 * k, -0.034 * k * g], [0.408 * k, -0.046 * k * g], [0.455 * k, -0.036 * k * g], [0.48 * k, -0.026 * k * g]], '#6E2A2C', { eps: 0.005, min: 0.05 });
      const t: V3[][] = []; for (let i = 0; i < 8; i++) for (const z of [1, -1]) { const x = 0.475 - i * 0.0095, y = -0.0165 - i * 0.0022, w = (0.0275 + i * 0.0032) * z * g; t.push([[(x - 0.004) * k, y * k * g, w * k], [x * k, (y - 0.0085) * k * g, w * k * 1.02], [(x + 0.004) * k, y * k * g, w * k]]); } s.sheet(t, '#FFFFFF');
    }
    o.mark?.(s, k);
  });
  b.part('tail', 'torso', p(-0.07, 0), s => {
    s.hull(hull([[-0.255, 0.036, -0.032, 0.031], [-0.16, 0.05, -0.044, 0.042], [-0.1, 0.0598, -0.0528, 0.0498], [-0.05, 0.056, -0.049, 0.046]]), skin, O);
    if (o.blunt) for (let i = 0; i < 4; i++) {
      const x = -0.118 - 0.034 * i;
      s.stamp(stripe([[x * k, 0.087 * k], [(x + 0.005) * k, 0.033 * k], [(x - 0.013) * k, -0.009 * k]], [0.013 * k, 0.011 * k, 0]), '#384244');
    }
    level(s, st([[p(-0.12, -0.034 * g, 0.018), p(-0.17, -0.034 * g, 0.018), 0.006], [p(-0.165, -0.046 * g, 0.062), p(-0.19, -0.046 * g, 0.058), 0.002]]), o.side, o.belly);
  });
  b.part('tail2', 'tail', p(-0.24, 0), s => {
    s.hull(hull([[-0.385, 0.017, -0.014, 0.012], [-0.31, 0.027, -0.023, 0.022], [-0.255, 0.0359, -0.0319, 0.0309], [-0.215, 0.034, -0.03, 0.029]]), skin, O);
    s.foil(st([[p(-0.26, 0.03 * g), p(-0.31, 0.024 * g), 0.005], [p(-0.3, 0.06 * g), p(-0.325, 0.055 * g), 0.0015]]), SIDE, o.tip[1] ?? o.side).foil(st([[p(-0.27, -0.028 * g), p(-0.315, -0.02 * g), 0.005], [p(-0.308, -0.06 * g), p(-0.33, -0.054 * g), 0.0015]]), SIDE, o.tip[1] ?? o.side);
  });
  // The upper lobe is the longer, and the body runs up into it.
  b.part('tail3', 'tail2', p(-0.37, 0), s => o.lunate ? s.foil(st([[p(-0.352, 0.016), p(-0.4, -0.002), 0.013], [p(-0.41, 0.075), p(-0.434, 0.048), 0.008], [p(-0.472, 0.146), p(-0.478, 0.13), 0.002]]), SIDE, o.side).foil(st([[p(-0.352, -0.014), p(-0.4, 0.002), 0.013], [p(-0.405, -0.066), p(-0.428, -0.042), 0.008], [p(-0.458, -0.124), p(-0.464, -0.11), 0.002]]), SIDE, o.side) : s.foil(st([[p(-0.35, 0.016), p(-0.392, -0.004), 0.012], [p(-0.415, 0.075), p(-0.44, 0.032), 0.007], [p(-0.49, 0.145), p(-0.5, 0.122), 0.002]]), SIDE, [o.side, o.side]).foil(st([[p(-0.35, -0.012), p(-0.395, 0.0), 0.011], [p(-0.4, -0.05), p(-0.418, -0.03), 0.006], [p(-0.434, -0.09), p(-0.44, -0.075), 0.002]]), SIDE, [o.side, o.tip[2] ?? o.side]));
  b.pair('fin', 'torso', p(0.2, -0.045 * g, 0.045), s => s.foil(st([[p(0.25, -0.045 * g, 0.04), p(0.155, -0.05 * g, 0.045), 0.012], [p(0.2, -0.06 * g, 0.125), p(0.13, -0.06 * g, 0.12), 0.007], [p(0.15, -0.072 * g, 0.18), p(0.112, -0.072 * g, 0.172), 0.004], [p(0.106, -0.08 * g, 0.222), p(0.094, -0.08 * g, 0.214), 0.0015]]), [0, 1, 0.25], [o.side, o.side, o.tip[3] ?? o.side], [o.belly, o.belly, o.tip[3] ?? o.belly]), { chiral: true });
  b.muzzle = [0.5 * k, -0.02 * k];
}
const glide = (dihedral: number) => (j: Joints, c: Cue) => { const s = Math.sin(c.phase * TAU), t = c.turn * 0.22; wing(j, 'fin', dihedral + 0.03 * s - t + 0.3 * c.dry, 0.04 * s, 0.12 * c.climb, dihedral + 0.03 * s + t + 0.3 * c.dry); };
const BRONZE = '#93A9B6', BRONZE_D = '#5E7584';
const reef_shark: RigSpec = {
  size: 0.38, len: 1.5, young: 0.42, female: 1.05,
  plan: afloat({ amp: 0.27, stride: 0.85, idle: 0.5, limber: 1.1 }, { pose: glide(-0.06) }),
  sitter: c => { c.p.roll = 0.2; c.phase = 0.2; c.mv = 1; },
  build: b => shark(b, { k: 1.5, girth: 1.12, back: BRONZE_D, side: BRONZE, belly: '#F2ECDD', tip: [INK, INK, INK, INK], fin: 1, hammer: false,
    mark: (s, k) => { s.stamp([[-0.095 * k, -0.02 * k], [0.02 * k, 0.012 * k], [0.12 * k, 0.018 * k], [0.24 * k, -0.02 * k]], '#F2ECDD', { min: 0.3 }); for (const z of [1, -1]) s.face([z > 0 ? [[0.06 * k, 0.138 * k, 0.009 * k], [0.078 * k, 0.128 * k, 0.009 * k], [0.0, 0.118 * k, 0.009 * k], [0.0, 0.128 * k, 0.009 * k]] : [[0.0, 0.128 * k, -0.009 * k], [0.0, 0.118 * k, -0.009 * k], [0.078 * k, 0.128 * k, -0.009 * k], [0.06 * k, 0.138 * k, -0.009 * k]]], '#F2ECDD'); } }),
};
const hammerhead: RigSpec = {
  size: 0.72, len: 2.9, young: 0.3, female: 1.08,
  plan: afloat({ amp: 0.25, stride: 0.8, idle: 0.45, limber: 1.1 }, { pose: glide(-0.1) }),
  sitter: c => { c.p.roll = 0.55; c.phase = 0.2; c.mv = 1; },
  build: b => shark(b, { k: 2.9, girth: 0.98, back: '#565F5E', side: '#87877A', belly: '#F0EADA', tip: ['#87877A'], fin: 1.55, hammer: true }),
};

const great_white: RigSpec = {
  size: 1.2, len: 4.8, young: 0.34, female: 1.08,
  plan: afloat({ amp: 0.23, stride: 0.8, idle: 0.42, limber: 0.95 }, { pose: glide(-0.12) }),
  sitter: c => { c.p.roll = 0.25; c.phase = 0.2; c.mv = 1; },
  build: b => shark(b, { k: 4.8, girth: 1.42, back: '#56646E', side: '#6E7E89', belly: '#F7F5EF', tip: ['#6E7E89'], fin: 1.15, hammer: false, lunate: true, jaws: true, soft: 3 }),
};

/* ------------------------------------------------------------------ reef manta */
const NIGHT = '#322A3C', NIGHT_L = '#463C52';
const MANTA_WING: [V3, V3, number][] = [[[0.44, 0.0, 0.2], [-0.46, 0, 0.16], 0.1], [[0.36, 0, 0.42], [-0.37, 0, 0.4], 0.075], [[0.22, 0, 0.68], [-0.25, 0, 0.66], 0.045], [[0.02, 0, 0.94], [-0.2, 0, 0.92], 0.022], [[-0.24, 0, 1.2], [-0.28, 0, 1.18], 0.004]];
const manta_ray: RigSpec = {
  size: 0.85, len: 2.1, young: 0.42, female: 1.08,
  plan: afloat({ axis: 'none', amp: 0, stride: 0.95, idle: 0.3, limber: 0.8 }, {
    pose: (j, c) => {
      const B = c.phase * TAU, k = (0.35 + 0.65 * c.mv) * (1 - 0.35 * c.p.still) * (1 - 0.9 * c.dry), a = 0.46 * Math.sin(B) * k, b = 0.52 * Math.sin(B - 1.05) * k, w = 0.2 * Math.cos(B) * k, t = c.turn * 0.35, e = c.p.curl, R = j.at('tail');
      wing(j, 'fin', a + 0.1 - t, 0, w, a + 0.1 + t); wing(j, 'tip', b + 0.12, 0, 0.16 * Math.cos(B - 1.05) * k); j.oy[0] -= 0.075 * Math.sin(B) * k; j.rz[0] += 0.05 * Math.cos(B) * k; j.rz[R] = -j.rz[0] * 0.6 - 0.05 * Math.sin(B - 1.6); j.ry[R] = c.turn * 0.4;
      wing(j, 'lobe', 0, 0.3 * e, -0.25 * (1 - e) + 0.35 * e); } }),                  // the lobes either side of the mouth unroll to feed
  sitter: c => { c.p.roll = 0.75; c.mv = 1; c.phase = 0.22; },
  build(b) {
    const w = MANTA_WING;
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.6, 0.03, -0.03, 0.04], [-0.46, 0.075, -0.07, 0.18], [-0.1, 0.13, -0.115, 0.27], [0.24, 0.125, -0.11, 0.28], [0.44, 0.085, -0.075, 0.255], [0.52, 0.045, -0.05, 0.215]], a => (a > 90 ? '#F3EEE4' : a < 40 ? NIGHT_L : NIGHT), { seg: 8 });
      s.stamp([[0.4, 0.09], [0.37, 0.3], [0.2, 0.3], [0.1, 0.07], [0.22, 0.05]], '#E9E3DC', { from: 'top', min: 0.2 }).stamp([[0.4, -0.09], [0.22, -0.05], [0.1, -0.07], [0.2, -0.3], [0.37, -0.3]], '#E9E3DC', { from: 'top', min: 0.2 });     // two pale shoulders, so no two are alike from above
      s.box(0.02, 0.05, 0.36, INK, [0.515, -0.005, 0]).foil([[[-0.4, 0.08, 0], [-0.55, 0.05, 0], 0.015], [[-0.5, 0.15, 0], [-0.58, 0.13, 0], 0.004]], SIDE, NIGHT_L);
      s.gaze(0.42, 0.012, 0.022);
    });
    b.pair('lobe', 'torso', [0.46, 0, 0.21], s => s.foil([[[0.44, 0.035, 0.24], [0.44, -0.05, 0.2], 0.022], [[0.6, 0.02, 0.265], [0.6, -0.06, 0.235], 0.018], [[0.74, -0.005, 0.24], [0.71, -0.06, 0.22], 0.006]], [0, 0.2, 1], NIGHT, NIGHT_L), { chiral: true });
    b.pair('fin', 'torso', [0, 0, 0.24], s => { s.foil(w.slice(0, 3), UP, NIGHT, '#F3EEE4'); s.stamp([[0.42, 0.18], [0.37, 0.3], [0.31, 0.42], [0.14, 0.4], [0.16, 0.18]], '#E9E3DC', { from: 'top', min: 0.2 }); }, { chiral: true });
    b.pair('tip', 'fin', [0, 0, 0.66], s => s.foil([[[0.235, 0, 0.65], [-0.258, 0, 0.64], 0.047], ...w.slice(3)], UP, [NIGHT, NIGHT_L], ['#E4DED6', '#7A7080']), { chiral: true });
    b.part('tail', 'torso', [-0.56, 0.01, 0], s => s.limb([[-0.54, 0.01, 0.026], [-0.9, 0.0, 0.012], [-1.25, -0.01, 0.004]], NIGHT, { seg: 4 }));
    b.muzzle = [0.53, -0.02];
  },
};

/* ------------------------------------------------------------------ giant Pacific octopus */
const BRICK = '#B4492F', BRICK_D = '#8C3526', PINKISH = '#F0C9B4', ARMS = 8;
const octopus: RigSpec = {
  size: 0.45, len: 1.75, young: 0.25,
  plan: afloat({ axis: 'none', amp: 0, stride: 0.8, idle: 0.3, limber: 0 }, {
    pose: (j, c) => {
      // Drawn standing on the floor. On foot the arms take turns to reach and pull. To jet it tips over, trails them all, and goes mantle first.
      const p = c.p, g = p.fan, hide = p.hx, t = c.t, gait = c.phase * TAU, still = 1 - 0.8 * p.still, pump = g * Math.max(0, Math.sin(gait * 2)), puff = 0.035 * Math.sin(t * 1.6 + c.seed * 9);
      j.rz[0] = -1.78 * g + (0.1 * Math.sin(t * 0.7 + c.seed * 9) + 0.35 * hide + 0.12 * p.head) * (1 - g) + clamp(c.climb) * g; j.rx[0] = c.turn * 0.4 * g; j.ry[0] = -p.hyaw * 0.5 * (1 - g); j.oy[0] = 0.2 * g - 0.07 * hide - 0.04 * p.limp + 0.02 * Math.sin(gait * 2) * c.mv * (1 - g);
      j.sy[0] = j.sz[0] = 1 + puff - 0.12 * pump; j.sx[0] = 1 + 0.08 * pump;
      for (let i = 0; i < ARMS; i++) {
        const a = 1 + i, q = 9 + i, az = ((i + 0.5) / ARMS) * TAU, f = Math.cos(az), w = gait + i * 2.36, slow = t * (0.7 + 0.13 * (i % 3)) + i * 1.9 + c.seed * 9, step = c.mv * (1 - g), idle = still * (1 - g) * (1 - c.mv * 0.6);
        const reach = Math.max(0, Math.sin(w)), feel = p.curl * (i === 0 || i === ARMS - 1 ? 1 : 0) * (0.5 + 0.5 * Math.sin(t * 2.2 + i));
        j.ry[a] = -az * (1 - g) - (az + 0.2 * Math.sin(gait * 2 + i)) * g + step * 0.2 * Math.sin(w) * Math.sin(az) + idle * 0.12 * Math.sin(slow);
        j.rz[a] = step * 0.38 * reach + feel * 0.7 + hide * 0.25 - g * (1.36 + 0.12 * Math.cos(az)) + g * 0.26 * pump * 1.2;
        j.ry[q] = (1 - g) * ((i % 2 ? 0.55 : -0.55) * (1 + 0.6 * hide + 0.5 * p.limp) + idle * 0.5 * Math.sin(slow * 1.3) + step * 0.35 * Math.sin(w - 1)) ;
        j.rz[q] = -j.rz[a] * (1 - g) * 0.85 + (1 - g) * (0.12 * idle * (1 + Math.sin(slow * 1.1 + 1)) + feel * 0.5) + g * (0.12 * Math.sin(gait * 2 - 1.3 + f) - 0.1);
      } } }),
  build(b) {
    b.part('torso', null, [0, 0.16, 0], s => {
      s.limb([[0.02, 0.045, 0.3, 0.3], [0.01, 0.13, 0.19, 0.2], [-0.01, 0.25, 0.135, 0.15], [-0.06, 0.35, 0.115, 0.115]], (a, i) => (i === 0 ? '#A8432D' : BRICK), { seg: 8, caps: 'none' });              // the web between the arms, and the head
      s.limb([[-0.03, 0.33, 0.115, 0.12], [-0.13, 0.4, 0.165, 0.175], [-0.29, 0.485, 0.182, 0.19], [-0.44, 0.55, 0.13, 0.14], [-0.53, 0.585, 0.04, 0.045]], shade(BRICK_D, BRICK, '#C76B4B', 60, 130), { seg: 8 });
      for (const [x, y, r] of [[-0.17, 0.47, 0.03], [-0.31, 0.55, 0.034], [-0.27, 0.42, 0.028], [-0.41, 0.52, 0.026], [-0.02, 0.2, 0.026], [-0.12, 0.35, 0.024]]) s.stamp(blot(x, y, r, 5, 0.2), PINKISH, { min: 0.4 });
      for (const z of [1, -1]) { s.limb([[0.02, 0.28, 0.05], [0.03, 0.335, 0.045], [0.035, 0.365, 0.02]], BRICK_D, { seg: 6, z: 0.115 * z }); s.box(0.05, 0.02, 0.012, INK, [0.035, 0.325, 0.158 * z]).box(0.066, 0.034, 0.008, '#F1D9A6', [0.035, 0.325, 0.154 * z]); }
      s.limb([[0.0, 0.2, 0.045], [-0.09, 0.17, 0.032]], PINKISH, { seg: 5, z: [0.1, 0.17] });       // siphon
    });
    const under: Paint = a => (a > 100 ? PINKISH : a < 40 ? BRICK_D : BRICK);
    for (let i = 0; i < ARMS; i++) b.part('arm' + i, 'torso', [0, 0.1, 0], s => { s.limb([[0.08, 0.1, 0.075, 0.085], [0.26, 0.088, 0.066, 0.07], [0.46, 0.052, 0.05, 0.052]], under, { seg: 6, caps: 'none', z: [0, 0.035, 0] }); }, { same: 'arm0' });
    for (let i = 0; i < ARMS; i++) b.part('tip' + i, 'arm' + i, [0.45, 0.052, 0], s => s.limb([[0.44, 0.053, 0.05, 0.052], [0.59, 0.038, 0.039, 0.04], [0.73, 0.028, 0.028, 0.029], [0.84, 0.035, 0.019, 0.019], [0.89, 0.065, 0.011, 0.011], [0.87, 0.09, 0.003, 0.003]], under, { seg: 5, caps: 'none', z: [0, -0.03, -0.1, -0.2, -0.27, -0.3] }), { same: 'tip0' });
    b.muzzle = [0.1, 0.3];
  },
};
const clamp = (v: number) => (v < -0.7 ? -0.7 : v > 0.7 ? 0.7 : v);

/* ------------------------------------------------------------------ ocean sunfish */
const TIN = '#93A3A6', TIN_D = '#5E7077', TIN_L = '#DCDDD3';
const sunfish: RigSpec = {
  size: 0.55, len: 1.95, young: 0.35,
  plan: afloat({ amp: 0.1, stride: 0.7, idle: 0.4, limber: 0.35, ride: -0.05 }, { look: 0.3,
    pose: (j, c) => {
      // Both tall fins go over to the same side together, and the lagging edge turns the wag into a push.
      const B = c.phase * TAU, k = (0.35 + 0.65 * c.mv) * (1 - 0.6 * c.p.still) * (1 - 0.9 * c.dry), a = 0.55 * Math.sin(B) * k, w = 0.45 * Math.cos(B) * k, T = j.at('finT'), U = j.at('finU');
      j.rx[T] = a; j.ry[T] = w; j.rx[U] = -a; j.ry[U] = w; j.rx[0] -= 0.09 * Math.sin(B) * k; j.rx[0] += (1.36 * c.p.limp * c.air + 1.4 * c.dry) * (c.seed > 0.5 ? 1 : -1); j.oy[0] -= 0.45 * c.dry; wing(j, 'fan', 0, 0.3 + 0.3 * Math.sin(c.t * 5 + c.seed * 9) * (1 - c.p.still), 0); } }),   // basks flat on its side at the surface
  build(b) {
    b.part('torso', null, [0.05, 0, 0], s => {
      s.hull([[-0.72, 0.6, -0.6, 0.08], [-0.5, 0.7, -0.7, 0.14], [-0.05, 0.69, -0.69, 0.2], [0.35, 0.53, -0.55, 0.2], [0.66, 0.33, -0.36, 0.165], [0.87, 0.14, -0.18, 0.1], [0.94, 0.05, -0.1, 0.055]], (a, i) => (a < 40 ? TIN_D : a < 90 ? (i > 3 ? TIN_D : TIN) : TIN_L), { seg: 8, caps: 'both' });
      for (const [x, y, r] of [[-0.45, 0.42, 0.08], [-0.2, 0.28, 0.1], [0.05, 0.47, 0.07], [0.12, 0.2, 0.08], [-0.5, 0.12, 0.09], [0.36, 0.34, 0.06], [-0.25, 0.55, 0.06]]) s.stamp(blot(x, y, r, 6, 0.3), '#C3CBC6');
      for (const [x, y, r] of [[-0.4, -0.2, 0.09], [-0.1, -0.34, 0.08], [0.16, -0.16, 0.06], [-0.5, -0.45, 0.06]]) s.stamp(blot(x, y, r, 6, 0.3), '#B4BEBB');
      s.stamp(blot(0.6, 0.07, 0.075, 7, 0.06), '#E9E4D2').gaze(0.6, 0.07, 0.045).stamp(stripe([[0.32, 0.03], [0.31, -0.07]], [0.02, 0.03]), TIN_D);
      s.box(0.05, 0.075, 0.07, '#E9E4D2', [0.94, -0.03, 0]).box(0.052, 0.012, 0.072, INK, [0.945, -0.03, 0]);
    });
    // Where a tail should be there is a frill, steered like a rudder.
    const frill: V2[] = [[0.03, 0.58], [-0.1, 0.52], [-0.18, 0.4], [-0.16, 0.3], [-0.25, 0.2], [-0.21, 0.08], [-0.27, -0.03], [-0.21, -0.12], [-0.24, -0.24], [-0.15, -0.34], [-0.16, -0.43], [-0.08, -0.53], [0.03, -0.58]];
    b.part('tail', 'torso', [-0.7, 0, 0], s => s.plate(frill, [-0.7, 0, 0], [1, 0, 0], [0, 1, 0], TIN_D, { thick: 0.05 }));
    const fin = (d: 1 | -1): Blade[] => [[[-0.2, 0.62 * d, 0], [-0.68, 0.54 * d, 0], 0.055], [[-0.42, 1.0 * d, 0], [-0.74, 0.96 * d, 0], 0.032], [[-0.64, 1.34 * d, 0], [-0.77, 1.32 * d, 0], 0.008]];
    b.part('finT', 'torso', [-0.45, 0.62, 0], s => s.foil(fin(1), SIDE, [TIN_D, '#4C5D65']));
    b.part('finU', 'torso', [-0.45, -0.62, 0], s => s.foil(fin(-1), SIDE, [TIN_D, '#4C5D65']));
    b.pair('fan', 'torso', [0.24, 0.0, 0.2], s => s.plate([[0.04, 0.05], [-0.1, 0.13], [-0.18, 0.06], [-0.17, -0.05], [-0.09, -0.09], [0.04, -0.05]], [0.24, 0, 0.205], [1, 0, 0], [0, 1, 0], TIN_D, { thick: 0.015 }), { chiral: true });
    b.muzzle = [0.96, -0.04];
  },
};

/* ------------------------------------------------------------------ elasmosaur: four wings and a neck */
const DEEP = '#1F5560', DEEP_D = '#173E49', FOAM = '#F1E7CF', GLINT = '#79B0A4';
const elasmosaurus: RigSpec = {
  size: 2.7, len: 11, young: 0.3,
  plan: afloat({ amp: 0.07, stride: 0.34, idle: 0.2, limber: 0.55, ride: 0.1, leap: 0 }, { look: 0.5, neckW: [0.4, 0.35, 0.25],
    pose: flippers('paddle', 2.29, .94, .84) }),
  sitter: c => { c.p.roll = 0.3; c.mv = 1; c.phase = 0.45; },
  build(b) {
    const skin = shade(DEEP_D, DEEP, FOAM, 40, 100), seg = 8, dapple = (s: Shape, list: [number, number, number][]) => { for (const [x, y, r] of list) s.stamp(blot(x, y, r, 5, 0.2), GLINT, { min: 0.35 }); };
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-2.05, 0.34, -0.3, 0.34], [-1.4, 0.68, -0.58, 0.78], [-0.4, 0.88, -0.74, 1.1], [0.6, 0.8, -0.7, 1.02], [1.35, 0.52, -0.5, 0.62], [1.75, 0.35, -0.34, 0.38]], skin, { seg: 10 });
      dapple(s, [[-1.35, 0.42, 0.12], [-0.85, 0.55, 0.14], [-0.4, 0.38, 0.13], [0.05, 0.58, 0.15], [0.5, 0.36, 0.12], [0.85, 0.5, 0.12], [1.3, 0.3, 0.09]]);
    });
    b.part('neck', 'torso', [1.6, 0.0, 0], s => { s.limb([[1.45, 0, 0.42, 0.45], [2.3, 0.02, 0.27, 0.27], [3.2, 0.04, 0.21, 0.205]], skin, { seg, caps: 'none' }); dapple(s, [[1.85, 0.16, 0.08], [2.35, 0.13, 0.07], [2.85, 0.13, 0.06]]); });
    b.part('neck2', 'neck', [3.1, 0.04, 0], s => { s.limb([[3.05, 0.04, 0.212, 0.207], [3.9, 0.06, 0.185, 0.18], [4.65, 0.08, 0.165, 0.16]], skin, { seg, caps: 'none' }); dapple(s, [[3.35, 0.14, 0.055], [3.85, 0.15, 0.05], [4.35, 0.15, 0.05]]); });
    b.part('neck3', 'neck2', [4.55, 0.08, 0], s => s.limb([[4.5, 0.08, 0.167, 0.162], [5.2, 0.1, 0.15, 0.15], [5.8, 0.12, 0.15, 0.15]], skin, { seg, caps: 'none' }));
    b.part('head', 'neck3', [5.72, 0.12, 0], s => {
      s.hull([[5.62, 0.27, -0.02, 0.15], [5.85, 0.37, -0.03, 0.2], [6.15, 0.29, -0.02, 0.165], [6.45, 0.17, 0.0, 0.1], [6.55, 0.12, 0.03, 0.04]], shade(DEEP_D, DEEP, FOAM, 50, 95), { seg: 8 });
      const teeth: V3[][] = []; for (let i = 0; i < 5; i++) for (const z of [1, -1]) { const x = 6.12 + i * 0.09, w = (0.165 - i * 0.021) * z; teeth.push([[x - 0.02, 0.055, w], [x + 0.03, -0.045, w * 1.12], [x + 0.03, 0.05, w]]); } s.sheet(teeth, '#F7F1E2').eye(5.97, 0.235, 0.18, 0.04, '#E0C24A').box(0.03, 0.03, 0.01, INK, [5.975, 0.232, 0.196]).box(0.03, 0.03, 0.01, INK, [5.975, 0.232, -0.196]);
    });
    b.part('jaw', 'head', [5.75, 0.02, 0], s => s.hull([[5.66, 0.03, -0.09, 0.14], [5.95, 0.03, -0.09, 0.165], [6.45, 0.035, -0.035, 0.085], [6.53, 0.04, 0.0, 0.03]], a => (a < 50 ? '#D59A86' : FOAM), { seg: 6 }));
    b.part('tail', 'torso', [-1.9, 0.02, 0], s => s.hull([[-3.2, 0.17, -0.12, 0.12], [-2.5, 0.25, -0.2, 0.22], [-2.05, 0.339, -0.299, 0.339], [-1.8, 0.32, -0.28, 0.32]], skin, { seg: 10 }));
    b.part('tail2', 'tail', [-3.12, 0.02, 0], s => { s.hull([[-4.4, 0.04, -0.01, 0.015], [-3.75, 0.11, -0.06, 0.06], [-3.2, 0.169, -0.119, 0.119], [-3.0, 0.16, -0.11, 0.11]], skin, { seg: 10 }); s.foil([[[-3.6, 0.1, 0], [-4.35, 0.03, 0], 0.03], [[-3.95, 0.34, 0], [-4.4, 0.2, 0], 0.008]], SIDE, DEEP_D); });
    b.pair('fin', 'torso', [0.95, -0.32, 0.7], s => s.foil([[[1.25, -0.3, 0.66], [0.6, -0.34, 0.68], 0.1], [[1.22, -0.36, 1.25], [0.62, -0.38, 1.2], 0.08], [[0.85, -0.44, 2.0], [0.42, -0.45, 1.88], 0.045], [[0.16, -0.52, 2.62], [0.06, -0.52, 2.52], 0.01]], [0, 1, 0.12], [DEEP, DEEP, DEEP_D], [FOAM, FOAM, GLINT]), { chiral: true });
    b.pair('paddle', 'torso', [-1.15, -0.25, 0.62], s => s.foil([[[-0.85, -0.23, 0.56], [-1.45, -0.27, 0.54], 0.09], [[-0.92, -0.3, 1.1], [-1.48, -0.32, 1.04], 0.07], [[-1.3, -0.38, 1.75], [-1.68, -0.39, 1.62], 0.04], [[-1.9, -0.46, 2.2], [-1.98, -0.46, 2.1], 0.01]], [0, 1, 0.12], [DEEP, DEEP, DEEP_D], [FOAM, FOAM, GLINT]), { chiral: true });
    b.muzzle = [6.55, 0.03];
  },
};

const tiger_shark: RigSpec = {
  size: 1.24, len: 4.96, young: 0.23, female: 1.11,
  plan: afloat({ amp: 0.234, stride: 0.829, idle: 0.53, limber: 0.92 }, { pose: glide(-0.1) }),
  sitter: c => { c.p.roll = 0.26; c.phase = 0.28; c.mv = 1; },
  build: b => shark(b, {
    k: 4.96, girth: 1.398, back: '#516462', side: '#98A9A3', belly: '#EDE7D1', tip: ['#4C5852'], fin: 0.915, hammer: false, jaws: true, blunt: true,
    mark(s, k) {
      for (let i = 0; i < 10; i++) {
        const x = -0.067 + 0.034 * i, bottom = -0.019 + 0.018 * Math.sin(i * 8);
        s.stamp(stripe([[x * k, 0.123 * k], [(x + 0.016) * k, 0.064 * k], [(x - 0.007) * k, 0.028 * k], [x * k, bottom * k]], [0.016 * k, 0.016 * k, 0.009 * k, 0]), '#394448');
        if (i % 2 === 0) s.stamp(blot((x + 0.014) * k, bottom * k, 0.0055 * k, 6, 0.14), '#50595A');
      }
    },
  }),
};

const leatherback: RigSpec = {
  size: 0.66, len: 2.56, young: 0.18, plan: sea_turtle.plan, sitter: sea_turtle.sitter,
  build(b) {
    const charcoal = '#324251', slate = '#5B6D7A', shell = '#273743', pearl = '#DEDDD1';
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-1.072, 0.02, -0.098, 0.063], [-0.804, 0.145, -0.133, 0.254], [-0.32, 0.304, -0.207, 0.526], [0.166, 0.365, -0.22, 0.61], [0.544, 0.276, -0.177, 0.514], [0.767, 0.131, -0.106, 0.311]], a => a > 99 ? pearl : shell, { seg: 12 });
      // Seven raised keels run the length of the flexible carapace.
      for (let i = -3; i <= 3; i++) {
        const z = Math.sin(i * 0.455), h = Math.cos(i * 0.455);
        s.tube([[-1.056, 0.059 * h - 0.041, z * 0.062], [-0.804, 0.145 * h + 0.008, z * 0.251], [-0.32, 0.261 * h + 0.048, z * 0.523], [0.166, 0.3 * h + 0.069, z * 0.608], [0.544, 0.23 * h + 0.051, z * 0.514], [0.756, 0.12 * h + 0.012, z * 0.309]], [0.005, 0.018, 0.026, 0.028, 0.022, 0.008], slate, 5);
      }
      for (let i = 0; i < 26; i++) s.stamp(blot(-0.765 + 0.053 * i, (0.18 + 0.0081 * i) * Math.sin(7.1 * i), 0.014 + (i % 4) * 0.005, 5, 0.121), pearl, { from: 'top', min: 0.44 });
    });
    b.part('neck', 'torso', [0.68, 0, 0], s => s.limb([[0.573, -0.022, 0.152, 0.23], [0.982, 0.024, 0.144, 0.164]], shade(charcoal, slate, pearl)));
    b.part('head', 'neck', [0.927, 0.036, 0], s => {
      s.hull([[0.866, 0.152, -0.096, 0.108], [1.046, 0.234, -0.124, 0.179], [1.191, 0.226, -0.112, 0.163], [1.31, 0.077, -0.084, 0.105], [1.333, 0.01, -0.063, 0.041]], shade(charcoal, slate, pearl));
      s.stamp(blot(1.082, 0, 0.059, 8, 0.19), '#D3A293', { from: 'top' }).gaze(1.192, 0.123, 0.043);
    });
    b.pair('fin', 'torso', [0.474, -0.101, 0.421], s => {
      s.foil([[[0.647, -0.062, 0.341], [0.287, -0.066, 0.388], 0.117], [[0.772, -0.103, 0.721], [0.336, -0.123, 0.783], 0.086], [[0.546, -0.131, 1.118], [0.237, -0.16, 1.105], 0.061], [[0.102, -0.18, 1.598], [0.037, -0.18, 1.568], 0.015]], UP, charcoal, pearl);
      for (let i = 0; i < 7; i++) s.stamp(blot(0.564 - 0.04 * i + 0.049 * Math.cos(i * 3), 0.652 + 0.112 * i, 0.036, 6, 0.19), pearl, { from: 'top' });
    }, { chiral: true });
    b.pair('foot', 'torso', [-0.544, -0.042, 0.313], s => s.foil([[[-0.332, -0.094, 0.257], [-0.761, -0.065, 0.218], 0.079], [[-0.719, -0.147, 0.509], [-1.128, -0.108, 0.41], 0.06], [[-1.04, -0.157, 0.615], [-1.181, -0.144, 0.546], 0.019]], UP, slate, pearl), { chiral: true });
    b.muzzle = [1.324, -0.055];
  },
};

export const MARINE: Partial<Record<SpeciesId, RigSpec>> = { dolphin: oceanDolphin(false), pacific_dolphin: oceanDolphin(true), tiger_shark, leatherback, orca, beluga, sea_lion, walrus, sea_otter, sea_turtle, reef_shark, hammerhead, great_white, manta_ray, octopus, sunfish, elasmosaurus };

export { afloat, glide, wing, shark, level };
