// Ocean additions. The rear body bends in sections so a turn starts behind the
// gills and reaches the tip of the tail a little later. Mammals beat their flukes
// vertically, fish sweep their tail sideways, and rays fly with their pectorals.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Blade, type RigBuilder, type Shape, type V3 } from './animals-rig.ts';
import { afloat, glide, wing, shark, level } from './animals-marine.ts';

const up: V3 = [0, 1, 0], side: V3 = [0, 0, 1], white = '#F7F3E9', ink = '#192334', blue = '#416887', tau = Math.PI * 2;
const arc: RigSpec['sitter'] = c => { c.p.roll = 0.36; c.phase = 0.19; c.mv = 1; };

/** Draw the rear half of a fish on a four-metre working scale. */
function scull(b: RigBuilder, back: string, flank: string, belly: string, kind: 'speed' | 'ray' | 'whale' | 'reptile') {
  const skin = shade(back, flank, belly, 36, 103), thick = kind === 'whale' ? 1.36 : kind === 'speed' ? 0.87 : 1, saw = kind === 'ray';
  b.part('tail', 'torso', [-0.42, 0, 0], s => {
    s.hull([[-1.03, 0.13 * thick, -0.113 * thick, 0.112 * thick], [-0.763, 0.182 * thick, -0.162 * thick, 0.17 * thick], [-0.5, 0.22 * thick, -0.207 * thick, 0.192 * thick], [-0.34, 0.194 * thick, -0.184 * thick, 0.171 * thick]], skin);
    level(s, [[[-0.536, -0.132, 0.089], [-0.776, -0.123, 0.089], 0.017], [[-0.772, -0.186, 0.274], [-0.902, -0.151, 0.245], 0.005]], flank, belly);
    if (kind === 'whale') speckles(s, -0.882, 0.117, 5, 0.166, 0.024);
  });
  b.part('tail2', 'tail', [-0.978, 0, 0], s => {
    s.hull([[-1.519, 0.066, -0.047, 0.054], [-1.299, 0.086 * thick, -0.079 * thick, 0.077], [-1.02, 0.131 * thick, -0.114 * thick, 0.112 * thick], [-0.94, 0.114 * thick, -0.09 * thick, 0.09]], skin);
    if (kind !== 'reptile') s.foil([[[-0.997, 0.1, 0], [-1.238, 0.08, 0], 0.023], [[-1.158, saw ? 0.349 : 0.218, 0], [-1.244, saw ? 0.298 : 0.203, 0], 0.009]], side, back);
  });
  b.part('tail3', 'tail2', [-1.463, 0, 0], s => {
    const hi = saw ? 0.29 : 0.533, lo = kind === 'speed' || kind === 'reptile' ? -0.504 : saw ? -0.18 : -0.364;
    s.foil([[[-1.406, 0.013, 0], [-1.648, 0, 0], 0.068], [[-1.647, 0.6 * hi, 0], [-1.811, 0.39 * hi, 0], 0.033], [[-1.95, hi, 0], [-2.024, hi - 0.017, 0], 0.009]], side, back);
    s.foil([[[-1.425, -0.003, 0], [-1.648, 0.011, 0], 0.056], [[-1.64, lo * 0.64, 0], [-1.8, lo * 0.4, 0], 0.031], [[-1.945, lo, 0], [-1.981, lo + 0.014, 0], 0.006]], side, flank);
  });
}
function speckles(s: Shape, x: number, step: number, count: number, span: number, radius: number) {
  for (let i = 0; i < count; i++) {
    const x0 = x + step * i, z = span * (0.57 + 0.14 * Math.sin(i * 4));
    for (const side of [-1, 1]) s.stamp(blot(x0, side * z, radius, 5, 0.14), white, { from: 'top', min: 0.22 });
    if (i % 2) s.stamp(blot(x0, 0, radius, 5, 0.18), white, { from: 'top' });
    s.stamp(blot(x0, 0.04 + Math.sin(i * 7) * 0.029, radius * 1.13, 5, 0.1), white);
  }
}
const slate = '#365474', petrol = '#4D8394';
const whale_shark: RigSpec = {
  size: 2.65, len: 4, young: 0.25, female: 1.11,
  plan: afloat({ stride: 0.75, amp: 0.203, idle: 0.26, limber: 0.8 }, { pose: glide(-0.07), eat: 'filter' }),
  sitter: arc,
  build(b) {
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.498, 0.302, -0.28, 0.263], [-0.02, 0.379, -0.325, 0.322], [0.467, 0.406, -0.358, 0.365], [0.918, 0.379, -0.356, 0.384], [1.43, 0.291, -0.291, 0.414], [1.813, 0.204, -0.184, 0.367], [1.984, 0.089, -0.113, 0.27]], shade(slate, petrol, white, 58, 111), { seg: 10, square: 0.85 });
      for (let n = 0; n < 5; n++) s.stamp(stripe([[0.93 + n * 0.066, 0.101], [0.89 + n * 0.066, -0.152]], [0.012, 0.018]), '#29364A');
      for (let n = 0; n < 7; n++) s.stamp(stripe([[-0.387 + n * 0.29, 0.25], [-0.351 + n * 0.29, 0.103]], [0.01, 0.021]), '#88A6AD');
      speckles(s, -0.352, 0.141, 15, 0.353, 0.031);
      s.foil([[[0.247, 0.347, 0], [-0.34, 0.302, 0], 0.062], [[-0.017, 0.593, 0], [-0.309, 0.535, 0], 0.042], [[-0.253, 0.79, 0], [-0.361, 0.731, 0], 0.012]], side, slate);
      s.box(0.04, 0.138, 0.484, ink, [1.98, -0.017, 0], [0, 0, -0.14]);
      s.stamp(stripe([[1.986, -0.027], [1.876, -0.054], [1.809, -0.018]], [0.085, 0.053, 0.008]), ink).gaze(1.704, 0.04, 0.041);
    });
    b.pair('fin', 'torso', [0.56, -0.19, 0.254], s => s.foil([[[0.866, -0.149, 0.206], [0.325, -0.15, 0.211], 0.083], [[0.628, -0.249, 0.576], [0.236, -0.254, 0.558], 0.055], [[0.187, -0.292, 0.917], [0.02, -0.272, 0.89], 0.021]], up, [petrol, slate], white), { chiral: true });
    scull(b, slate, petrol, white, 'whale');
    b.muzzle = [1.968, -0.034];
  },
};

const megalodon: RigSpec = {
  size: 3.4, len: 6, young: 0.26, female: 1.1, sitter: arc,
  plan: afloat({ stride: 0.94, amp: 0.24, idle: 0.26, limber: 0.64 }, { pose: glide(-0.25) }),
  build(b) {
    shark(b, { k: 6, girth: 1.67, back: '#252338', side: '#454F68', belly: '#D8D4C8', tip: ['#38334C', '#242239'], fin: 1.48, hammer: false, jaws: true, lunate: true, soft: 2,
      mark(s) {
        for (let i = 0; i < 6; i++) {
          const x = 0.122 + i * 0.257;
          s.stamp([[x - 0.141, 0.70], [x, 0.12 + (i % 2) * 0.162], [x + 0.142, 0.609]], '#2C2B41');
        }
        for (let i = 0; i < 3; i++) s.stamp(stripe([[1.574 - i * 0.142, 0.464], [1.217 - i * 0.142, -0.048]], [0.022, 0.013]), '#9898A6');
      },
    });
  },
};

const sand = '#978365', olive = '#73614E', apricot = '#E3C991';
const sawfish: RigSpec = {
  size: 1.45, len: 4.56, young: 0.32, plan: afloat({ amp: 0.24, stride: 0.82, idle: 0.24 }, { pose: glide(0.09) }),
  sitter: c => { c.p.roll = 0.53; c.mv = 1; c.phase = 0.33; },
  build(b) {
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.479, 0.212, -0.171, 0.195], [-0.121, 0.244, -0.183, 0.224], [0.387, 0.241, -0.17, 0.324], [0.88, 0.189, -0.138, 0.404], [1.142, 0.14, -0.119, 0.311], [1.37, 0.078, -0.093, 0.127]], shade(olive, sand, white, 35, 105), { flat: true });
      s.hull([[1.172, 0.08, -0.091, 0.188], [1.48, 0.031, -0.049, 0.115], [2.466, 0.018, -0.023, 0.081], [2.544, 0.014, -0.02, 0.036]], shade(sand, apricot, white), { square: 0.7, seg: 6 });
      for (let i = 0; i < 16; i++) for (const z of [-1, 1]) {
        const x = 1.472 + 0.066 * i, w = 0.107 - 0.002 * i;
        s.sheet([[[x - 0.024, -0.009, z * w], [x - 0.017, -0.016, z * (w + 0.093)], [x + 0.017, -0.011, z * w]]], '#FFF3BE');
      }
      s.foil([[[0.092, 0.202, 0], [-0.323, 0.189, 0], 0.042], [[-0.116, 0.498, 0], [-0.304, 0.382, 0], 0.019], [[-0.225, 0.57, 0], [-0.27, 0.526, 0], 0.006]], side, olive);
      for (const z of [-1, 1]) s.stud([1.09, 0.12, 0.213 * z], [0.1, 0.76, z * 0.63], 0.042, 0.026, ink);
    });
    b.pair('fin', 'torso', [0.516, -0.072, 0.21], s => s.foil([[[1.001, 0, 0.261], [-0.037, -0.07, 0.157], 0.087], [[0.718, -0.096, 0.568], [-0.044, -0.079, 0.572], 0.052], [[0.246, -0.195, 0.895], [-0.047, -0.18, 0.861], 0.02], [[0.09, -0.206, 0.944], [0.007, -0.207, 0.921], 0.01]], up, sand, white), { chiral: true });
    scull(b, olive, sand, white, 'ray');
    b.muzzle = [1.117, -0.114];
  },
};

const navy = '#182E60', cobalt = '#096BBC', light = '#48E3EF';
const marlin: RigSpec = {
  size: 1.14, len: 4.39, young: 0.3, female: 1.15, sitter: arc,
  plan: afloat({ amp: 0.37, stride: 1.45, idle: 0.4 }, { pose: glide(-0.11) }),
  build(b) {
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.47, 0.191, -0.171, 0.166], [0, 0.279, -0.24, 0.199], [0.488, 0.324, -0.273, 0.211], [0.871, 0.308, -0.237, 0.184], [1.186, 0.237, -0.173, 0.138], [1.477, 0.097, -0.046, 0.059]], shade(navy, cobalt, '#C8E2EB', 49, 95), { seg: 10 });
      for (let i = 0; i < 12; i++) {
        const x = -0.39 + i * 0.123;
        s.stamp(stripe([[x - 0.03, i < 3 ? 0.151 : 0.216], [x, 0.097], [x - 0.014, -0.062]], [0.018, 0.04, 0.011]), light);
      }
      s.gaze(1.22, 0.068, 0.06, '#F4B539').gaze(1.226, 0.068, 0.043);
      s.limb([[1.237, 0.055, 0.074], [1.534, 0.046, 0.046], [2.464, 0.083, 0.004]], shade(navy, blue, white));
      s.limb([[1.133, -0.093, 0.094, 0.137], [1.452, -0.049, 0.034, 0.069], [1.731, 0.004, 0.001]], shade(ink, '#CAD2D5', white));
      s.foil([[[0.931, 0.268, 0], [0.372, 0.274, 0], 0.036], [[0.789, 0.548, 0], [0.455, 0.382, 0], 0.021], [[0.613, 0.731, 0], [0.567, 0.679, 0], 0.008]], side, [navy, cobalt]);
      for (let i = 0; i < 7; i++) {
        const x = 0.48 - i * 0.143, y = 0.319 - i * 0.019;
        s.sheet([[[x, y - 0.019, 0], [x - 0.151, y + 0.137 - i * 0.011, 0], [x - 0.21, y - 0.063, 0]]], navy);
      }
    });
    b.pair('fin', 'torso', [0.878, -0.086, 0.136], s => s.foil([[[0.973, -0.066, 0.135], [0.735, -0.085, 0.132], 0.037], [[0.702, -0.166, 0.387], [0.589, -0.158, 0.36], 0.012], [[0.457, -0.202, 0.539], [0.426, -0.197, 0.529], 0.004]], up, [navy, cobalt], blue), { chiral: true });
    scull(b, navy, cobalt, white, 'speed');
    b.muzzle = [1.531, 0];
  },
};

const pewter = '#8596A6', ice = '#D4D7D6';
function whale(narwhal: boolean): RigSpec {
  const back = narwhal ? '#596886' : '#263853', flank = narwhal ? pewter : '#364E66', belly = narwhal ? ice : '#DDDCD7';
  const skin = shade(back, flank, belly, 54, 113);
  return {
    size: narwhal ? 1.58 : 3.35, len: narwhal ? 5.03 : 4.04, young: 0.37, female: narwhal ? 0.92 : 1.05,
    plan: afloat({ axis: 'up', amp: narwhal ? 0.27 : 0.212, stride: 0.82, idle: 0.23, limber: 0.75, ride: -0.137, leap: narwhal ? 0.05 : 0.08 }, {
      pose(j, c) {
        const phase = c.phase * tau, swing = 0.16 * Math.sin(phase + 0.7), tilt = c.turn * 0.27;
        wing(j, 'fin', -0.073 + swing - tilt, -0.064 - 0.21 * c.mv, swing * 0.75, -0.073 + swing + tilt);
      },
    }),
    sitter: c => { c.p.roll = 0.26; c.phase = 0.61; c.mv = 1; c.climb = 0.08; },
    build(b) {
      const tusk = narwhal && b.v.male && !b.v.young;
      b.part('torso', null, [0, 0, 0], s => {
        s.hull([[-0.864, 0.236, -0.204, 0.185], [-0.466, 0.335, -0.288, 0.288], [0.027, 0.408, -0.382, 0.365], [0.549, 0.42, -0.379, 0.366], [0.924, 0.346, -0.352, 0.309], [1.102, 0.332, -0.29, 0.283]], skin, { seg: 10 });
        if (narwhal) {
          for (let i = 0; i < 12; i++) {
            const x = 0.961 - i * 0.142;
            s.stamp(blot(x, 0.095 + Math.sin(i * 1.91) * 0.124, 0.066, 6, 0.5), '#435870');
            s.stamp(blot(x, 0.18 * Math.sin(i * 4.25), 0.069, 5, 0.5), '#3D5066', { from: 'top' });
          }
          s.foil([[[0.137, 0.374, 0], [-0.641, 0.25, 0], 0.041], [[-0.21, 0.424, 0], [-0.532, 0.359, 0], 0.012]], side, back);
        } else {
          s.foil([[[-0.413, 0.294, 0], [-0.853, 0.181, 0], 0.073], [[-0.649, 0.439, 0], [-0.821, 0.289, 0], 0.034], [[-0.838, 0.474, 0], [-0.807, 0.407, 0], 0.006]], side, back);
          s.stamp(blot(0.661, -0.236, 0.106, 7, 0.4, 1.52, 0.61), white);
        }
      });
      b.part('head', 'torso', [1.028, 0.021, 0], s => {
        if (narwhal) {
          s.hull([[0.953, 0.314, -0.293, 0.254], [1.213, 0.346, -0.262, 0.28], [1.474, 0.329, -0.195, 0.249], [1.674, 0.191, -0.145, 0.16], [1.747, 0.039, -0.106, 0.104]], skin, { seg: 9 });
          s.stamp(stripe([[1.395, -0.097], [1.6, -0.091], [1.746, -0.037]], [0.01, 0.021, 0.016]), ink).gaze(1.253, 0.04, 0.041);
          if (tusk) {
            s.limb([[1.602, 0.019, 0.061], [1.908, 0.037, 0.052], [2.443, 0.065, 0.031], [3.061, 0.109, 0.002]], '#FFE7BD', { z: -0.028, seg: 7 });
            // A continuous helical ridge follows the taper of the left tooth.
            const spiral: V3[] = [], radii: number[] = [];
            for (let i = 0; i < 40; i++) {
              const x = i / 40, a = x * tau * 8, r = 0.055 * (1 - x * 0.9);
              spiral.push([1.698 + 1.263 * x, 0.023 + 0.074 * x + r * Math.sin(a), r * Math.cos(a) - 0.028]); radii.push(0.009 * (1 - 0.6 * x));
            }
            s.tube(spiral, radii, '#B79B75', 4);
          }
        } else {
          s.hull([[0.94, 0.324, -0.331, 0.291], [1.165, 0.359, -0.322, 0.306], [1.42, 0.296, -0.265, 0.301], [1.718, 0.194, -0.174, 0.242], [1.966, 0.092, -0.082, 0.13], [2.03, 0.05, -0.053, 0.061]], shade(back, flank, belly, 39, 93), { seg: 10 });
          s.stamp(stripe([[1.125, -0.054], [1.475, 0.002], [1.966, 0.014]], [0.03, 0.031, 0.018]), ink).gaze(1.102, -0.007, 0.037);
          for (let i = 0; i < 4; i++) s.stamp(stripe([[1.081, -0.126 - 0.05 * i], [1.38, -0.102 - 0.038 * i], [1.91 - 0.062 * i, -0.05 - 0.031 * i]], [0.011, 0.019, 0.009]), '#818994');
          for (const z of [-1, 1]) for (let i = 0; i < 6; i++) s.stud([1.37 + 0.108 * i, 0.208 - 0.038 * i, z * (0.214 - 0.016 * i)], [0.22, 0.61, z * 0.72], 0.036, 0.04, '#526578');
        }
      }, { tag: tusk ? 'tusk' : '' });
      b.part('tail', 'torso', [-0.823, 0, 0], s => s.hull([[-1.292, 0.133, -0.129, 0.109], [-1.072, 0.192, -0.17, 0.14], [-0.854, 0.236, -0.201, 0.185], [-0.77, 0.227, -0.182, 0.162]], skin));
      b.part('tail2', 'tail', [-1.237, 0, 0], s => s.hull([[-1.673, 0.057, -0.054, 0.069], [-1.489, 0.101, -0.094, 0.076], [-1.29, 0.133, -0.129, 0.109], [-1.185, 0.124, -0.104, 0.094]], skin));
      b.part('tail3', 'tail2', [-1.606, 0, 0], s => {
        const w = narwhal ? 0.46 : 0.646;
        level(s, [[[-1.51, 0, 0], [-1.883, 0, 0], 0.061], [[-1.644, 0, w * 0.46], [-2.04, 0.037, w * 0.38], 0.046], [[-1.764, 0.048, w * 0.83], [-1.962, 0.061, w * 0.8], 0.019], [[-1.932, 0.103, w], [-1.974, 0.103, w], 0.005]], back, belly);
      });
      b.pair('fin', 'torso', [0.613, -0.162, 0.292], s => {
        const fin: Blade[] = narwhal
          ? [[[0.781, -0.143, 0.244], [0.436, -0.132, 0.256], 0.044], [[0.703, -0.281, 0.472], [0.398, -0.224, 0.474], 0.037], [[0.563, -0.282, 0.605], [0.46, -0.271, 0.601], 0.008]]
          : [[[0.794, -0.128, 0.272], [0.406, -0.183, 0.267], 0.066], [[0.495, -0.226, 0.647], [0.124, -0.227, 0.618], 0.044], [[0.151, -0.299, 0.936], [-0.096, -0.261, 0.904], 0.035], [[-0.31, -0.222, 1.323], [-0.378, -0.22, 1.246], 0.006]];
        s.foil(fin, up, narwhal ? back : [flank, '#C9D8DC', white], belly);
      }, { chiral: true });
      b.muzzle = narwhal ? [1.737, -0.049] : [2.01, -0.041];
    },
  };
}


const manatee: RigSpec = {
  size: 1.04, len: 3.41, young: 0.39, female: 1.08, sitter: arc,
  plan: afloat({ axis: 'up', stride: 0.57, idle: 0.13, amp: 0.246, limber: 0.76, ride: -0.112, leap: 0.019 }, {
    pose: (j, c) => { const m = Math.sin(c.phase * tau); wing(j, 'fin', -0.26, 0.4 * m, 0.128, -0.19, -0.4 * m); },
  }),
  build(b) {
    const gray = '#888E94', skin = shade('#65727B', gray, '#BAB8B2');
    b.part('torso', null, [0, 0, 0], s => s.hull([[-0.835, 0.26, -0.217, 0.234], [-0.442, 0.408, -0.398, 0.38], [-0.063, 0.461, -0.472, 0.424], [0.316, 0.441, -0.477, 0.419], [0.609, 0.374, -0.376, 0.33], [0.884, 0.282, -0.24, 0.264]], skin, { seg: 10 }));
    b.part('head', 'torso', [0.82, 0, 0], s => {
      s.hull([[0.711, 0.274, -0.22, 0.238], [0.941, 0.301, -0.272, 0.295], [1.172, 0.255, -0.322, 0.277], [1.317, 0.132, -0.292, 0.195]], skin, { seg: 9 });
      s.gaze(1.114, 0.045, 0.046, '#3E3034').gaze(1.125, 0.053, 0.012, white);
      for (const z of [-1, 1]) {
        s.limb([[1.18, -0.023, 0.127], [1.348, -0.083, 0.172, 0.146], [1.449, -0.176, 0.123]], '#AEAAA3', { z: z * 0.092, seg: 7 });
        s.stud([1.377, 0.057, z * 0.077], [0.6, 0.8, 0], 0.022, 0.014, ink);
        for (let i = 0; i < 4; i++) s.tube([[1.39, -0.071 - 0.024 * i, z * 0.205], [1.426, -0.086 - 0.043 * i, z * 0.27]], [0.007, 0.001], white, 3);
      }
    });
    b.pair('fin', 'torso', [0.551, -0.171, 0.283], s => s.foil([[[0.721, -0.088, 0.28], [0.436, -0.18, 0.215], 0.065], [[0.707, -0.341, 0.458], [0.374, -0.387, 0.417], 0.052], [[0.63, -0.505, 0.638], [0.338, -0.535, 0.554], 0.041], [[0.518, -0.553, 0.649], [0.41, -0.571, 0.622], 0.026]], [0, 0.55, 0.83], '#75808A', '#ADB1AF'), { chiral: true });
    b.part('tail', 'torso', [-0.785, 0, 0], s => s.hull([[-1.304, 0.08, -0.086, 0.197], [-1.063, 0.145, -0.139, 0.162], [-0.826, 0.26, -0.217, 0.231], [-0.722, 0.216, -0.209, 0.228]], skin));
    b.part('tail2', 'tail', [-1.204, 0, 0], s => s.hull([[-1.99, 0.013, -0.013, 0.132], [-1.882, 0.033, -0.033, 0.311], [-1.698, 0.052, -0.052, 0.398], [-1.476, 0.062, -0.062, 0.344], [-1.244, 0.076, -0.082, 0.18], [-1.178, 0.064, -0.071, 0.131]], skin, { seg: 8 }));
    b.muzzle = [1.397, -0.267];
  },
};

const ribbon_seal: RigSpec = {
  size: 0.55, len: 2.03, young: 0.45,
  plan: afloat({ amp: 0.27, idle: 0.33, stride: 0.86, limber: 1.2, ride: -0.036, leap: 0.071 }, {
    pose: (j, c) => { const u = Math.sin(c.phase * tau); wing(j, 'fin', -0.27 - 0.151 * u, -0.23 + 0.41 * u, 0.23 * u); wing(j, 'foot', 0, 0.18 * Math.sin(c.phase * tau + 1.4), 0.068); },
  }),
  sitter: c => { c.mv = 1; c.p.roll = 0.57; c.phase = 0.33; },
  build(b) {
    const fur = b.v.young ? '#ECE6D6' : b.v.male ? '#232237' : '#745F58', ring = b.v.young ? '#CDC1AF' : white, tag = fur;
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.62, 0.116, -0.092, 0.109], [-0.413, 0.211, -0.192, 0.184], [-0.243, 0.226, -0.22, 0.202], [-0.125, 0.229, -0.225, 0.206], [0.097, 0.232, -0.217, 0.198], [0.332, 0.213, -0.179, 0.178], [0.488, 0.154, -0.148, 0.132]], bands(fur, fur, ring, fur), { seg: 10, soft: 1 });
      for (let i = 0; i < 10; i++) {
        const a = i * tau / 10, x = 0.191 + 0.155 * Math.cos(a), y = -0.032 + 0.166 * Math.sin(a);
        const next = a + tau / 10;
        s.stamp(stripe([[x, y], [0.191 + 0.155 * Math.cos(next), -0.032 + 0.166 * Math.sin(next)]], [0.062, 0.062]), ring);
      }
    }, { tag });
    b.part('neck', 'torso', [0.441, 0, 0], s => s.limb([[0.371, 0.01, 0.152], [0.519, 0.018, 0.148], [0.644, 0.064, 0.133], [0.713, 0.082, 0.109]], bands(fur, ring, fur), { seg: 8 }), { tag });
    b.part('head', 'neck', [0.662, 0.069, 0], s => {
      s.hull([[0.597, 0.139, -0.028, 0.092], [0.742, 0.257, -0.061, 0.152], [0.848, 0.216, -0.04, 0.134], [0.965, 0.106, -0.014, 0.062]], shade(fur, fur, pewter));
      s.gaze(0.842, 0.132, 0.04, '#A28265').gaze(0.846, 0.131, 0.03, '#100C14').gaze(0.85, 0.144, 0.008, white);
      s.stud([0.952, 0.096, 0], [1, 0.46, 0], 0.032, 0.023, ink);
      for (const z of [-1, 1]) for (let k = 0; k < 4; k++) s.tube([[0.91, 0.053, 0.077 * z], [0.975 - k * 0.022, 0.096 - 0.032 * k, 0.182 * z]], [0.005, 0.001], white, 3);
    }, { tag });
    b.pair('fin', 'torso', [0.244, -0.074, 0.163], s => s.foil([[[0.332, -0.057, 0.124], [0.199, -0.091, 0.119], 0.044], [[0.262, -0.149, 0.306], [0.103, -0.124, 0.289], 0.025], [[0.124, -0.192, 0.404], [0.053, -0.179, 0.391], 0.01]], up, fur, pewter), { chiral: true, tag });
    b.part('tail', 'torso', [-0.552, 0, 0], s => s.limb([[-0.504, 0, 0.117], [-0.605, 0, 0.106], [-0.788, 0.013, 0.061]], fur), { tag });
    b.pair('foot', 'tail', [-0.75, 0, 0.049], s => s.foil([[[-0.697, 0.04, 0.05], [-0.713, -0.058, 0.049], 0.036], [[-0.94, 0.137, 0.104], [-0.948, -0.101, 0.118], 0.026], [[-1.1, 0.16, 0.149], [-1.05, -0.102, 0.16], 0.007]], side, fur), { chiral: true, tag });
    b.muzzle = [0.96, 0.006];
  },
};

const rayBlue = '#29425D';
const eagle_ray: RigSpec = {
  size: 1, len: 2.42, young: 0.46, female: 1.08,
  plan: afloat({ axis: 'none', stride: 0.95, amp: 0, idle: 0.31 }, {
    pose(j, c) {
      const a = c.phase * tau, k = (0.45 + 0.55 * c.mv) * (1 - 0.9 * c.dry), bank = c.turn * 0.34;
      const sweep = 0.48 * Math.sin(a) * k;
      wing(j, 'fin', 0.05 + sweep - bank, 0, 0.144 * Math.cos(a) * k, 0.05 + sweep + bank);
      wing(j, 'tip', 0.51 * Math.sin(a - 0.821) * k, 0, 0.117 * Math.cos(a - 0.82) * k);
      j.oy[0] -= 0.072 * Math.sin(a) * k; j.ry[j.at('tail')] = c.turn * 0.39; j.rz[j.at('tail2')] = 0.124 * Math.cos(a - 1.2);
    },
  }),
  sitter: c => { c.p.roll = 0.689; c.phase = 0.159; c.mv = 1; },
  build(b) {
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.59, 0.033, -0.024, 0.069], [-0.275, 0.099, -0.08, 0.172], [0, 0.154, -0.109, 0.252], [0.325, 0.136, -0.104, 0.219], [0.544, 0.138, -0.073, 0.138], [0.662, 0.026, -0.066, 0.112], [0.754, -0.005, -0.038, 0.085]], shade(rayBlue, rayBlue, white, 43, 88));
      for (let i = 0; i < 7; i++) for (let k = -1; k <= 1; k++) s.stamp(blot(-0.286 + i * 0.119, k * 0.104 + (i % 2) * 0.052, 0.021), white, { from: 'top', min: 0.22 });
      s.foil([[[-0.236, 0.081, 0], [-0.473, 0.049, 0], 0.029], [[-0.389, 0.229, 0], [-0.44, 0.179, 0], 0.007]], side, rayBlue).gaze(0.528, 0.061, 0.031);
    });
    b.pair('fin', 'torso', [0, 0, 0.2], s => {
      s.foil([[[0.371, 0.008, 0.159], [-0.471, 0.002, 0.116], 0.086], [[0.252, 0, 0.451], [-0.441, 0, 0.446], 0.064], [[0.051, 0.001, 0.776], [-0.432, 0, 0.773], 0.033]], up, rayBlue, white);
      for (let i = 0; i < 5; i++) for (let k = 0; k < 5 - Math.floor(i / 2); k++) s.stamp(blot(-0.364 + k * 0.132 + (i % 2) * 0.058, 0.245 + i * 0.112, 0.026, 5, 0.11), white, { from: 'top' });
    }, { chiral: true });
    b.pair('tip', 'fin', [-0.1, 0, 0.742], s => {
      s.foil([[[0.065, 0, 0.745], [-0.438, 0, 0.745], 0.035], [[-0.175, 0, 1.033], [-0.438, 0, 1.024], 0.018], [[-0.46, 0.014, 1.275], [-0.525, 0.019, 1.288], 0.006]], up, [rayBlue, ink], white);
      for (let i = 0; i < 3; i++) s.stamp(blot(-0.333 + i * 0.107, 0.839, 0.024), white, { from: 'top' });
    }, { chiral: true });
    b.part('tail', 'torso', [-0.509, 0, 0], s => s.limb([[-0.423, 0.014, 0.043], [-0.78, 0.006, 0.022], [-1.111, -0.023, 0.014]], rayBlue));
    b.part('tail2', 'tail', [-1.086, -0.02, 0], s => s.limb([[-1.08, -0.02, 0.015], [-1.467, -0.039, 0.011], [-1.887, -0.007, 0.005]], ink));
    b.muzzle = [0.706, -0.057];
  },
};

const moss = '#305955', reed = '#649184';
const mosasaurus: RigSpec = {
  size: 3, len: 4.05, young: 0.34, sitter: arc,
  plan: afloat({ stride: 1, idle: 0.24, limber: 1.1, amp: 0.41, ride: -0.059, leap: 0.066 }, {
    pose(j, c) { const a = Math.sin(c.phase * tau); wing(j, 'fin', -0.143 + a * 0.17, -0.25 + a * 0.3, 0.16 * a); wing(j, 'hindFin', 0.12 - 0.24 * a, -0.46 - 0.26 * a, 0.121); },
  }),
  build(b) {
    b.part('torso', null, [0, 0, 0], s => {
      s.hull([[-0.472, 0.225, -0.21, 0.189], [-0.138, 0.292, -0.253, 0.226], [0.33, 0.31, -0.284, 0.259], [0.671, 0.261, -0.228, 0.229], [0.89, 0.172, -0.185, 0.174], [1.087, 0.147, -0.145, 0.16]], shade(moss, reed, '#DAD3AE', 62, 129), { seg: 9 });
      for (let i = 0; i < 7; i++) {
        const x = 0.901 - i * 0.199;
        s.stamp([[x - 0.092, 0.31], [x - 0.067, 0.01 - (i % 3) * 0.064], [x + 0.05, 0.336]], '#243B40');
        s.stamp([[x - 0.066, -0.222], [x + 0.061, -0.198], [x + 0.038, 0.225], [x - 0.056, 0.201]], '#243B40', { from: 'top', min: 0.35 });
      }
    });
    b.part('head', 'torso', [0.971, 0, 0], s => {
      s.hull([[0.89, 0.132, -0.097, 0.128], [1.112, 0.193, -0.143, 0.21], [1.382, 0.192, -0.062, 0.214], [1.521, 0.148, -0.038, 0.169], [1.893, 0.11, -0.039, 0.099], [2.044, 0.053, -0.048, 0.063]], shade(moss, reed, '#632D3C', 53, 126), { seg: 9, square: 0.77 });
      s.gaze(1.394, 0.082, 0.041, '#FEC551').gaze(1.402, 0.083, 0.024);
      for (const z of [-1, 1]) for (let i = 0; i < 11; i++) {
        const x = 1.476 + i * 0.05, w = (0.149 - i * 0.009) * z;
        s.sheet([[[x, -0.012, w], [x + 0.018, -0.103 + (i % 3) * 0.013, w], [x + 0.04, -0.01, w]]], white);
      }
    });
    b.part('jaw', 'head', [1.182, -0.107, 0], s => s.limb([[1.095, -0.096, 0.057, 0.112], [1.355, -0.125, 0.084, 0.196], [1.643, -0.153, 0.048, 0.127], [1.979, -0.137, 0.033, 0.057]], shade('#8A4148', reed, '#EAD9AB', 52, 102), { seg: 7 }));
    for (const [name, x] of [['fin', 0.764], ['hindFin', -0.14]] as const) b.pair(name, 'torso', [x, -0.136, 0.14], s => s.foil([[[x + 0.092, -0.09, 0.15], [x - 0.082, -0.105, 0.15], 0.058], [[x + 0.154, -0.203, 0.455], [x - 0.198, -0.222, 0.444], 0.04], [[x - 0.04, -0.261, 0.663], [x - 0.264, -0.259, 0.614], 0.019], [[x - 0.19, -0.29, 0.717], [x - 0.26, -0.272, 0.687], 0.007]], up, [reed, moss, '#243B40'], '#DAD3AE'), { chiral: true });
    scull(b, moss, reed, '#DAD3AE', 'reptile');
    b.muzzle = [2.03, -0.079];
  },
};

export const OCEANS = { whale_shark, sawfish, marlin, megalodon, narwhal: whale(true), humpback: whale(false), manatee, ribbon_seal, eagle_ray, mosasaurus };
