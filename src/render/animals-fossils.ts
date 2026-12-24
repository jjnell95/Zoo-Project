// Light-footed bipeds, a dome-headed browser, and the double line of neck spines
// of Amargasaurus. Display colors and soft tissue are artistic interpretations.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Shape } from './animals-rig.ts';
import { toeLeg, pawLeg } from './animals-limbs.ts';

const ivory = '#ECD9AD', ink = '#281C25', umber = '#6C3728', amber = '#F8B836';
const palette = {
  allosaurus: ['#304A49', '#688B81', '#F7D8A0', '#193342'],
  carnotaurus: ['#5B2632', '#C65134', '#F3B66B', '#341F27'],
  dilophosaurus: ['#23545A', '#359992', '#F4D894', '#162B46'],
  pachycephalosaurus: ['#774C30', '#BE8741', '#FFDEA0', '#642831'],
};
function biped(id: keyof typeof palette): RigSpec {
  const horned = id === 'carnotaurus', dome = id === 'pachycephalosaurus', allo = id === 'allosaurus';
  const [back, coat, belly, stripeColor] = palette[id], skin = shade(back, coat, belly, 45, 114);
  const skull = allo ? 2.67 : dome ? 2.534 : horned ? 2.268 : 2.459, y = allo ? 2.371 : dome ? 2.531 : horned ? 2.441 : 2.296;
  return {
    size: allo ? 2.17 : dome ? 1.05 : horned ? 1.93 : 1.52, len: allo ? 6.41 : dome ? 5.4 : 6.13, young: 0.27, female: 0.97,
    plan: { skin: 'hide', walk: 'biped', run: 'sprint', tail: 'counter', eat: dome ? 'browse' : 'gnaw', drink: 'peck', sit: 'perch', sleep: ['sternal'],
      neckMax: 1.9, headDown: -0.71, stoop: [0.36, 0.25], walkNeck: -0.106, runNeck: -0.24, tailUp: 0.13, tailRun: 0.09, oneLeg: 0,
      pose(j, c) {
        for (const n of j.rig.arms) j.rz[n] = j.rig.parts[n].side * 0.22 * c.mv * Math.sin(c.phase * 6.28) - 0.38 * c.p.df;
        if (dome) j.rz[j.at('head')] -= c.p.fan * (0.16 + 0.11 * Math.sin(c.t * 5.1));
      },
    },
    build(b) {
      const young = b.v.young, tag = young ? 'hatchling' : '', k = young ? 0.46 : 1;
      b.part('torso', null, [0, 1.72, 0], s => {
        const chest = allo ? 1.055 : dome ? 0.94 : horned ? 1.07 : 1.201;
        s.hull([[-0.595, 2.033, 1.433, 0.268], [-0.22, 2.196, 1.241, 0.387], [0.24, 2.227, chest + 0.032, 0.435], [0.667, 2.162, chest, 0.418], [1.018, 2.083, chest + 0.16, 0.344], [1.306, 1.967, 1.478, 0.208]], skin, { seg: 9 });
        if (dome) {
          for (let i = 0; i < 6; i++) s.stamp(blot(-0.371 + 0.252 * i, 1.76 + Math.sin(i * 3.2) * 0.134, 0.09, 6, 0.32), ivory);
        } else {
          for (let i = 0; i < 6; i++) {
            const x = -0.427 + i * 0.301;
            s.stamp(stripe([[x, 2.199], [x - 0.074, 1.855], [x - 0.035, 1.638 - i % 2 * 0.264]], [0.187, 0.097, 0.006]), stripeColor);
            s.stamp([[x - 0.09, 0.349], [x + 0.088, 0.349], [x + 0.088, -0.334], [x - 0.09, -0.337]], stripeColor, { from: 'top', min: 0.54 });
          }
          if (horned) for (let i = 0; i < 9; i++) for (const z of [-1, 1]) s.stud([-0.437 + i * 0.194, 2.146 - 0.224 * ((i - 3) / 5) ** 2, z * 0.144], [0, 1, z * 0.6], 0.068, 0.082, back, { sides: 5 });
        }
      });
      b.part('neck', 'torso', [1.04, 1.786, 0], s => s.limb([[0.973, 1.695, 0.373, 0.321], [1.284, 1.865, 0.314, 0.247], [1.473, y - 0.243, horned ? 0.29 : 0.205, horned ? 0.232 : 0.17], [1.717, y, horned ? 0.252 : 0.153, horned ? 0.195 : 0.148]], skin, { seg: 8 }));
      b.part('head', 'neck', [1.636, y, 0], s => {
        if (dome) {
          s.hull([[1.531, y + 0.171, y - 0.12, 0.153], [1.744, y + 0.254, y - 0.173, 0.222], [1.953, y + 0.186, y - 0.141, 0.196], [2.126, y + 0.019, y - 0.135, 0.11], [2.217, y - 0.068, y - 0.172, 0.031]], (a, i) => i === 3 ? umber : a > 118 ? belly : coat);
          s.hull([[1.499, y + 0.178, y + 0.061, 0.106], [1.629, y + 0.169 + 0.24 * k, y + 0.098, 0.216], [1.803, y + 0.224 + 0.27 * k, y + 0.109, 0.246], [1.957, y + 0.164 + 0.182 * k, y + 0.098, 0.199], [2.064, y + 0.129, y + 0.058, 0.104]], shade('#FFF3C9', ivory, back), { seg: 10 });
          for (let i = -3; i <= 3; i++) s.stud([1.54 + 0.019 * i * i, y + 0.11, i * 0.086], [-1, 0.26, i * 0.42], 0.072, 0.16 * k, ivory, { sides: 5 });
          s.gaze(1.924, y + 0.017, 0.054, amber).gaze(1.934, y + 0.015, 0.035);
        } else {
          const d = allo ? 0.278 : horned ? 0.321 : 0.185;
          s.hull([[1.504, y + 0.123, y - 0.121, 0.131], [1.674, y + d, y - 0.241, 0.256], [1.929, y + d, y - 0.197, 0.237], [2.092, y + d * 0.67, y - 0.146, 0.164], [skull - 0.044, y + 0.094, y - 0.148, 0.129], [skull, y + 0.02, y - 0.119, 0.081]], shade(back, coat, '#933D3A', 32, 144), { square: horned ? 0.72 : 0.94 });
          s.stamp(stripe([[1.601, y + 0.151], [1.869, y + 0.075], [2.116, y - 0.034]], [0.057, 0.148, 0.019]), stripeColor);
          s.gaze(1.866, y + 0.076, 0.052, amber).gaze(1.874, y + 0.074, 0.023);
          s.gaze(skull - 0.084, y + 0.008, 0.017);
          for (const z of [-1, 1]) {
            if (allo) {
              s.tube([[1.791, y + 0.206, z * 0.143], [1.879, y + 0.232, z * 0.173], [1.948, y + 0.218 + 0.216 * k, z * 0.178]], [0.108, 0.083, 0.018], '#E46B33', 6);
              s.tube([[1.941, y + 0.209, z * 0.146], [2.22, y + 0.142, z * 0.104], [2.487, y + 0.112, z * 0.09]], [0.051, 0.039, 0.011], '#F59E40', 5);
              for (let i = 0; i < 9; i++) {
                const x = skull - 0.108 - i * 0.062, w = z * (0.082 + i * 0.008);
                s.tube([[x, y - 0.11, w], [x - 0.012, y - 0.196, w]], [0.02, 0.002], ivory, 4);
              }
            } else if (horned) {
              s.tube([[1.838, y + 0.18, z * 0.116], [1.824, y + 0.18 + 0.19 * k, z * (0.116 + k * 0.137)], [1.753, y + 0.18 + 0.376 * k, z * (0.116 + k * 0.416)]], [0.132, 0.113, 0.008], ivory, 7);
            } else {
              // Two rounded, paper-thin crests rising above the snout.
              s.plate([[0, 0], [0.112, 0.177 * k], [0.307, 0.346 * k], [0.455, 0.319 * k], [0.56, 0.235 * k], [0.682, -0.033], [0.491, -0.052], [0.094, -0.012]],
                [1.69, y + 0.113, z * 0.106], [1, -0.14, 0], [0, 1, z * 0.174], '#F15B31', { thick: 0.041, round: true });
              s.stud([2.071, y + 0.229 * k, z * 0.165], [0, 0, z], 0.071 * k, 0.018, amber, { long: 1.5 });
            }
          }
        }
      }, { tag });
      const tip = dome ? 2.194 : skull;
      b.part('jaw', 'head', [1.69, y - 0.166, 0], s => {
        s.limb([[1.639, y - 0.146, 0.084, 0.155], [1.857, y - 0.214, 0.103, 0.152], [tip - 0.066, y - 0.198, 0.065, 0.087], [tip, y - 0.166, 0.031, 0.057]], shade('#A54952', belly, belly));
        if (!dome) for (let i = 0; i < 6; i++) for (const z of [-1, 1]) {
          const x = tip - 0.091 - 0.059 * i, w = (0.077 + 0.006 * i) * z;
          s.sheet([[[x - 0.023, y - 0.173, w], [x, y - 0.082, w], [x + 0.021, y - 0.173, w]]], ivory);
        }
      });
      b.pair('arm', 'torso', [1.006, 1.586, 0.276], s => {
        if (allo) {
          s.limb([[1.059, 1.647, 0.154], [0.857, 1.211, 0.115], [1.243, 1.047, 0.077], [1.296, 0.911, 0.069]], bands(coat, coat, back), { z: [0.235, 0.434, 0.407, 0.37] });
          for (let i = 0; i < 3; i++) s.tube([[1.247 + i * 0.063, 0.942, 0.374], [1.281 + i * 0.071, 0.84, 0.352], [1.315 + i * 0.097, 0.757, 0.305], [1.366 + i * 0.083, 0.725, 0.237]], [0.038, 0.032, 0.019, 0.004], ivory, 5);
        } else if (horned) s.limb([[1.006, 1.595, 0.122], [0.922, 1.391, 0.061], [0.802, 1.323, 0.017]], coat, { z: [0.263, 0.349, 0.368] });
        else {
          s.limb([[1.041, 1.589, 0.105], [0.979, 1.215, 0.073], [1.247, 1.062, 0.048], [1.326, 0.945, 0.04]], bands(coat, coat, back), { z: [0.24, 0.309, 0.256, 0.226] });
          for (let i = 0; i < 3; i++) s.tube([[1.295 + i * 0.024, 0.976, 0.226], [1.34 + i * 0.04, 0.896 + i * 0.014, 0.22], [1.397 + i * 0.041, 0.872 + i * 0.014, 0.187]], [0.027, 0.018, 0.002], ink, 4);
        }
      }, { chiral: true });
      b.part('tail', 'torso', [-0.514, 1.766, 0], s => {
        s.hull([[-1.423, 1.982, 1.617, 0.15], [-0.929, 2.002, 1.536, 0.22], [-0.59, 2.032, 1.436, 0.267], [-0.465, 1.997, 1.459, 0.234]], skin);
        for (const x of [-0.778, -1.132]) s.stamp([[x - 0.084, 2.024], [x + 0.087, 2.015], [x - 0.079, 1.624]], stripeColor);
      });
      b.part('tail2', 'tail', [-1.369, 1.812, 0], s => s.hull([[-2.483, 1.927, 1.743, 0.072], [-1.97, 1.951, 1.679, 0.111], [-1.421, 1.981, 1.617, 0.149], [-1.311, 1.937, 1.642, 0.122]], bands(coat, stripeColor, coat)));
      b.part('tail3', 'tail2', [-2.45, 1.842, 0], s => s.limb([[-2.421, 1.834, 0.092], [-2.761, 1.852, 0.069], [-3.151, 1.87, 0.044], [dome ? -3.332 : -3.722, 1.913, 0.007]], bands(back, coat, stripeColor)));
      toeLeg(b, { hip: [0.01, 1.706, 0.279], knee: [0.42, 1.101], ankle: [-0.158, 0.587], ball: [0.06, 0.12], thigh: 0.384, wide: 0.211, calf: 0.183, shin: 0.103, bone: 0.082, toe: 0.431, tw: 0.064, up: coat, low: bands(coat, back), foot: back, claw: ink });
      b.muzzle = [tip - 0.009, y - 0.173];
    },
  };
}

const plum = '#56364E', lilac = '#98637A', pink = '#D77969';
const amargasaurus: RigSpec = {
  size: 2.47, len: 10.4, young: 0.23,
  plan: { skin: 'hide', walk: 'pacing', run: 'amble', tail: 'sway', tailRest: 0.05, tailRun: 0.12, tailUp: 0.2, eat: 'graze', sleep: ['stand', 'sternal'],
    neckW: [0.64, 0.36], neckMax: 2.18, headDown: -0.72, look: 0.68, walkNeck: -0.15, runNeck: -0.23, lift: 0.73, oneLeg: 0, shy: 0.2 },
  build(b) {
    const skin = shade(plum, lilac, ivory, 49, 122), young = b.v.young, tag = young ? 'calf' : '';
    // Each pair follows the vertebra below it as the animal lowers its head.
    const spines = (s: Shape, row: [number, number, number][]) => {
      for (const [x, y, n] of row) for (const sign of [-1, 1]) {
        const h = n * (young ? 0.46 : 1);
        if (n < 0.91) {
          s.stud([x, y, 0.066 * sign], [-0.33, 1, 0.26 * sign], 0.084, h * 1.08, pink, { sides: 6 });
          continue;
        }
        s.tube([[x, y, 0.066 * sign], [x - 0.136 * h, y + 0.511 * h, (0.093 + 0.085 * h) * sign], [x - 0.442 * h, y + h, (0.137 + 0.18 * h) * sign]], [0.093, 0.066, 0.005], '#F5A451', 5);
      }
    };
    b.part('torso', null, [0, 1.997, 0], s => {
      s.hull([[-1.473, 2.434, 1.491, 0.397], [-1.004, 2.762, 1.162, 0.727], [-0.163, 2.813, 0.847, 0.867], [0.566, 2.661, 0.936, 0.759], [1.244, 2.485, 1.148, 0.616], [1.673, 2.442, 1.593, 0.327]], skin);
      for (let i = 0; i < 7; i++) {
        const x = -1.185 + i * 0.393;
        s.stamp(stripe([[x, 2.69], [x - 0.153, 2.173], [x - 0.041, 1.776 - (i % 2) * 0.226]], [0.286, 0.176, 0.014]), plum);
        s.stamp(blot(x + 0.122, 1.98 - (i % 2) * 0.052, 0.098), pink);
      }
      spines(s, [[-1.26, 2.479, 0.314], [-0.94, 2.649, 0.39], [-0.59, 2.718, 0.437], [-0.22, 2.761, 0.459], [0.15, 2.67, 0.506], [0.499, 2.591, 0.55], [0.853, 2.465, 0.62], [1.185, 2.399, 0.791]]);
    }, { tag });
    b.part('neck', 'torso', [1.293, 2.021, 0], s => {
      s.limb([[1.162, 1.977, 0.475, 0.454], [1.627, 2.146, 0.409, 0.346], [2.316, 2.59, 0.276, 0.222], [2.758, 2.888, 0.251, 0.196]], skin, { seg: 8 });
      spines(s, [[1.486, 2.408, 0.91], [1.722, 2.529, 1.107], [1.993, 2.665, 1.223], [2.247, 2.817, 1.316], [2.494, 2.969, 1.299]]);
    }, { tag });
    b.part('neck2', 'neck', [2.705, 2.829, 0], s => {
      s.limb([[2.651, 2.813, 0.241, 0.201], [3.019, 3.086, 0.213, 0.181], [3.426, 3.333, 0.184, 0.147], [3.827, 3.452, 0.146, 0.127]], skin, { seg: 8 });
      spines(s, [[2.723, 3.066, 1.224], [2.975, 3.213, 1.127], [3.213, 3.367, 0.914], [3.466, 3.47, 0.701], [3.698, 3.499, 0.453]]);
    }, { tag });
    b.part('head', 'neck2', [3.693, 3.424, 0], s => {
      s.hull([[3.597, 3.555, 3.369, 0.095], [3.861, 3.688, 3.296, 0.188], [4.046, 3.624, 3.264, 0.175], [4.298, 3.501, 3.131, 0.159], [4.45, 3.327, 3.146, 0.12]], skin);
      s.gaze(3.991, 3.513, 0.054, amber).gaze(4.001, 3.515, 0.029);
      s.stamp(stripe([[4.043, 3.39], [4.238, 3.289], [4.461, 3.21]], [0.017, 0.037, 0.016]), umber);
    });
    b.part('tail', 'torso', [-1.369, 1.952, 0], s => {
      s.hull([[-2.864, 2.116, 1.668, 0.219], [-2.114, 2.323, 1.518, 0.304], [-1.472, 2.437, 1.495, 0.398], [-1.304, 2.371, 1.601, 0.322]], skin);
      spines(s, [[-2.46, 2.136, 0.214], [-2.08, 2.248, 0.248], [-1.68, 2.313, 0.28]]);
    }, { tag });
    b.part('tail2', 'tail', [-2.814, 1.897, 0], s => s.hull([[-4.429, 1.883, 1.682, 0.094], [-3.686, 2.001, 1.697, 0.144], [-2.86, 2.116, 1.669, 0.219], [-2.698, 2.063, 1.73, 0.187]], skin));
    b.part('tail3', 'tail2', [-4.354, 1.784, 0], s => s.limb([[-4.324, 1.793, 0.107], [-4.874, 1.755, 0.086], [-5.374, 1.677, 0.041], [-5.971, 1.614, 0.007]], bands(lilac, plum, pink)));
    const low = bands(lilac, plum, '#957363');
    pawLeg(b, 'front', { x: 0.905, y: 1.857, k: 0.954, z: 0.409, top: 0.383, wide: 0.249, arm: 0.242, bone: 0.158, paw: 0.208, toe: 1.14, up: lilac, low });
    pawLeg(b, 'hind', { x: -0.744, y: 2.044, k: 1.107, z: 0.419, top: 0.553, wide: 0.298, arm: 0.281, bone: 0.189, paw: 0.238, toe: 1.17, flat: true, back: -0.127, foot: -0.067, up: lilac, low });
    b.muzzle = [4.441, 3.174];
  },
};

// A small head, a tall neck and a heavy belly balanced by a short tail.
// The hands face inward and rise together when it reaches up to feed.
const therizinosaurus: RigSpec = {
  size: 2.45, len: 8.93, young: 0.224, female: 0.97,
  plan: { walk: 'biped', run: 'sprint', tail: 'counter', eat: 'browse', drink: 'peck', sit: 'perch', sleep: ['sternal'], stride: 0.932, lift: 0.92,
    neckMax: 2.23, headDown: -0.534, stoop: [0.367, 0.185], walkNeck: -0.053, runNeck: -0.237, neckW: [0.58, 0.42], tailUp: 0.207, tailRun: 0.128, oneLeg: 0,
    pose(j, c) {
      const reach = c.act === 'eat' || c.act === 'groom' ? 0.649 + 0.229 * Math.cos(c.t * 2.19) : 0;
      for (const n of j.rig.arms) j.rz[n] = j.rig.parts[n].side * 0.212 * c.mv * Math.sin(c.phase * 6.28) + reach + 0.316 * c.p.df;
    },
  },
  build(b) {
    const back = '#292E3C', plumage = '#495462', chest = '#CCA068', skin = shade(back, plumage, chest, 38, 115), neck = '#AE4536';
    b.part('torso', null, [-0.001, 2.713, 0], s => {
      s.hull([[-1.202, 2.985, 2.018, 0.446], [-0.611, 3.412, 1.609, 0.84], [0.114, 3.637, 1.185, 1.028], [0.958, 3.934, 1.217, 0.977], [1.588, 4.135, 1.804, 0.803], [2.03, 4.21, 2.618, 0.612], [2.362, 4.134, 3.426, 0.333]], skin, { seg: 10 });
      for (const z of [-1, 1]) for (let i = 0; i < 9; i++) {
        const x = -0.571 + 0.273 * i, h = 3.247 + 0.383 * x, w = (0.741 - 0.09 * (x - 0.338) ** 2) * z;
        s.lock([x, h, w], [x - 0.582, h - 0.679, w * 1.417], 0.43, [0, 0.47, z], i % 2 ? plumage : '#616C74', '#CFBD90');
      }
    });
    b.part('neck', 'torso', [1.899, 3.627, 0], s => s.limb([[1.66, 3.311, 0.783, 0.608], [2.154, 3.972, 0.537, 0.391], [2.313, 4.767, 0.36, 0.303]], skin, { seg: 8 }));
    b.part('neck2', 'neck', [2.31, 4.63, 0], s => {
      s.limb([[2.286, 4.546, 0.386, 0.304], [2.436, 5.02, 0.287, 0.248], [2.633, 5.45, 0.235, 0.191], [2.979, 5.691, 0.188, 0.163]], (a, i) => a < 41 ? back : a > 111 ? ivory : i === 0 ? plumage : neck);
      for (let i = 0; i < 6; i++) s.lock([2.134 + i * 0.122, 4.89 + i * 0.153, 0], [1.687 + i * 0.15, 4.249 + i * 0.243, 0], 0.31, [0, 1, 0], plumage, back);
    });
    b.part('head', 'neck2', [2.895, 5.68, 0], s => {
      s.hull([[2.723, 5.834, 5.529, 0.156], [3.013, 6.008, 5.451, 0.265], [3.263, 5.915, 5.411, 0.211], [3.562, 5.733, 5.42, 0.139], [3.687, 5.564, 5.364, 0.077], [3.7, 5.458, 5.321, 0.023]], (a, i) => i > 2 ? '#E4AF57' : a < 58 ? back : a > 137 ? ivory : neck);
      s.gaze(3.192, 5.737, 0.088, amber).gaze(3.198, 5.737, 0.052);
      s.stamp(stripe([[3.079, 5.664], [2.913, 5.563], [2.813, 5.622]], [0.038, 0.106, 0.077]), ivory);
    });
    b.part('jaw', 'head', [3.056, 5.45, 0], s => s.limb([[3.018, 5.482, 0.114, 0.165], [3.295, 5.367, 0.084, 0.133], [3.605, 5.368, 0.043, 0.079]], bands(ivory, '#C48840')));
    b.pair('arm', 'torso', [1.512, 3.304, 0.676], s => {
      s.limb([[1.563, 3.445, 0.342], [1.396, 2.499, 0.254], [1.995, 2.04, 0.202], [2.519, 1.906, 0.143]], bands(plumage, back, '#734D3A'), { z: [0.634, 0.992, 1.098, 1.069] });
      for (let i = 0; i < 5; i++) s.lock([1.331 + i * 0.163, 2.556 - i * 0.105, 1.111], [0.831 + i * 0.179, 1.712 - i * 0.116, 1.338], 0.349, [0.19, 0.011, 1], back, chest);
      for (let i = 0; i < 3; i++) {
        const x = 2.315 + 0.19 * i, y = 1.964 + 0.03 * i;
        s.tube([[x, y, 1.059], [x + 0.271, y - 0.209, 1.063], [x + 0.542 + i * 0.096, y - 0.577, 1.007], [x + 0.781 + i * 0.129, y - 1.01 + i * 0.082, 0.929]], [0.113, 0.101, 0.069, 0.012], ivory, 6);
      }
    }, { chiral: true });
    b.part('tail', 'torso', [-0.916, 2.541, 0], s => s.limb([[-0.859, 2.576, 0.653, 0.593], [-1.742, 2.352, 0.383, 0.382], [-2.58, 2.073, 0.252, 0.241]], skin));
    b.part('tail2', 'tail', [-2.451, 2.114, 0], s => s.limb([[-2.324, 2.142, 0.251], [-3.016, 1.983, 0.196], [-3.658, 1.86, 0.118]], bands(back, plumage)));
    b.part('tail3', 'tail2', [-3.537, 1.88, 0], s => {
      s.limb([[-3.498, 1.897, 0.121], [-4.271, 1.794, 0.084], [-4.829, 1.821, 0.024]], bands(plumage, back));
      for (let i = -3; i <= 3; i++) s.lock([-3.536, 1.89, 0], [-4.913 + i * i * 0.049, 1.829, 0.177 * i], 0.261, [0, 1, 0], back, i % 2 ? ivory : chest);
    });
    toeLeg(b, { hip: [0, 2.546, 0.583], knee: [0.705, 1.578], ankle: [-0.183, 0.843], ball: [0.079, 0.178], thigh: 0.623, wide: 0.449, calf: 0.331, shin: 0.194, bone: 0.158, toe: 0.697, tw: 0.119, up: plumage, low: bands(plumage, back), foot: '#77593F', claw: '#EDD8B0' });
    b.muzzle = [3.622, 5.33];
  },
};

export const FOSSILS = {
  therizinosaurus, allosaurus: biped('allosaurus'), carnotaurus: biped('carnotaurus'), dilophosaurus: biped('dilophosaurus'),
  pachycephalosaurus: biped('pachycephalosaurus'), amargasaurus,
};
