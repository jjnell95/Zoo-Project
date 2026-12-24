// Feathered theropods, plus a small bipedal ceratopsian. The forelimbs of
// a runner fold alongside the ribs. Those of the brooder open across a nest.
import type { Joints, Cue, RigSpec } from './animals-motion.ts';
import { bands, shade, blot, stripe, type Shape } from './animals-rig.ts';
import { toeLeg } from './animals-limbs.ts';
import { bone, keratin, orbit, plume, side, up } from './animals-paleo.ts';

const coal = '#302830',
  flax = '#E6D0A1',
  cinnabar = '#BA5832',
  river = '#16515A',
  teal = '#398186';

function forelimbs(j: Joints, c: Cue) {
  const motion = c.mv * (1 - c.p.still),
    swing = 0.22 * motion * Math.sin(c.phase * Math.PI * 2 - 0.4);
  for (const n of j.rig.arms) {
    const d = j.rig.parts[n].side;
    j.rz[n] = d * swing + 0.22 * c.p.fan - 0.49 * c.p.df + 0.47 * c.p.foldH;
    j.rx[n] = -d * (0.027 * Math.sin(c.t * 2.1) + 0.18 * c.p.fan + 0.092 * c.run);
  }
}

/** Folded flight feathers on the ulna, three small, inward facing fingers. */
function pennants(s: Shape, x: number, y: number, z: number, color: string, tip: string, span: number) {
  for (let i = 0; i < 11; i++) {
    const t = i * 0.1;
    s.lock(
      [x + t * 0.34, y + t * 0.072, z + t * 0.034],
      [x - 0.416 + t * 0.473, y - span * (0.38 + 0.55 * t), z + 0.052 + t * 0.05],
      0.108,
      side,
      color,
      i % 3 ? tip : color,
      true,
    );
  }
  for (let i = 0; i < 3; i++) {
    const u = x + 0.31 + i * 0.043,
      v = y - 0.107 + Math.abs(i - 1) * 0.038;
    s.limb(
      [
        [x + 0.341, y + 0.11, 0.029],
        [u + 0.02, v, 0.018],
      ],
      '#856051',
      { seg: 4, z: [z + 0.038, z + 0.058], caps: 'none' },
    );
    s.stud([u + 0.02, v, z + 0.058], [-0.7, -1, -0.31], 0.021, 0.071, keratin, { sides: 5 });
  }
}

function fan(s: Shape, x: number, y: number, length: number, width: number, color: string, tip: string): void {
  for (let i = -7; i <= 7; i++) {
    const u = i / 7;
    s.lock(
      [x, y, 0.093 * u],
      [x - length * (1 - 0.293 * u * u), y + 0.122 - 0.044 * u * u, width * u],
      0.117,
      up,
      color,
      i % 2 ? tip : color,
      true,
    );
  }
}

const gallimimus: RigSpec = {
  size: 1.42,
  len: 5.41,
  young: 0.251,
  female: 0.94,
  plan: {
    skin: 'hair',
    walk: 'biped',
    run: 'sprint',
    stride: 1.18,
    lift: 1.06,
    eat: 'peck',
    drink: 'peck',
    sit: 'perch',
    neckW: [0.58, 0.42],
    neckMax: 2.3,
    headDown: -0.68,
    walkNeck: -0.125,
    runNeck: -0.48,
    stoop: [0.43, 0.32],
    sleep: ['sternal'],
    tail: 'counter',
    tailRest: 0.01,
    tailUp: 0.16,
    bob: 0.061,
    oneLeg: 0,
    look: 1.22,
    pose: forelimbs,
  },
  build(b) {
    const brown = '#965F37',
      back = '#613E2F',
      skin = shade(back, brown, flax, 41, 106);
    b.part('torso', null, [0, 1.456, 0], (s) => {
      s.hull(
        [
          [-0.559, 1.601, 1.229, 0.141],
          [-0.238, 1.779, 1.116, 0.231],
          [0.12, 1.816, 1.013, 0.314],
          [0.525, 1.766, 0.986, 0.342],
          [0.882, 1.625, 1.075, 0.262],
          [1.059, 1.518, 1.261, 0.218],
        ],
        skin,
      );
      s.stamp(
        stripe(
          [
            [-0.446, 1.492],
            [0.18, 1.656],
            [0.85, 1.529],
          ],
          [0.023, 0.048, 0.012],
        ),
        flax,
      );
      plume(s, [0.079, 1.484, 0.311], [0.712, 1.382, 0.298], 10, 0.183, 0.154, [brown, '#975E39', '#B38352'], 0.126);
    });
    b.part('neck', 'torso', [0.912, 1.407, 0], (s) => {
      s.limb(
        [
          [0.802, 1.341, 0.219, 0.243],
          [1.018, 1.384, 0.202, 0.196],
          [1.235, 1.624, 0.165, 0.139],
          [1.279, 1.797, 0.117, 0.097],
          [1.317, 1.884, 0.093, 0.074],
        ],
        skin,
      );
      s.stamp(
        stripe(
          [
            [0.812, 1.408],
            [1.129, 1.52],
            [1.256, 1.821],
          ],
          [0.043, 0.046, 0.024],
        ),
        flax,
      );
    });
    b.part('neck2', 'neck', [1.273, 1.774, 0], (s) => {
      s.limb(
        [
          [1.253, 1.727, 0.12, 0.097],
          [1.298, 1.851, 0.125, 0.102],
          [1.323, 1.953, 0.119, 0.102],
          [1.49, 2.153, 0.117, 0.091],
          [1.657, 2.186, 0.115, 0.082],
        ],
        skin,
      );
      s.stamp(
        stripe(
          [
            [1.262, 1.746],
            [1.347, 1.985],
            [1.632, 2.196],
          ],
          [0.028, 0.031, 0.049],
        ),
        flax,
      );
      plume(s, [1.302, 2.037, 0.04], [1.619, 2.272, 0.035], 8, 0.131, -0.081, [back, brown, back], 0.081, true);
    });
    b.part('head', 'neck2', [1.606, 2.173, 0], (s) => {
      s.hull(
        [
          [1.518, 2.251, 2.081, 0.076],
          [1.674, 2.351, 2.023, 0.157],
          [1.813, 2.31, 2.012, 0.151],
          [1.946, 2.197, 2.063, 0.086],
          [2.066, 2.149, 2.058, 0.076],
        ],
        shade(back, brown, flax, 51, 106),
      );
      s.stamp(
        stripe(
          [
            [1.542, 2.173],
            [1.768, 2.208],
            [1.918, 2.143],
          ],
          [0.031, 0.059, 0.016],
        ),
        coal,
      );
      s.hull(
        [
          [1.915, 2.177, 2.064, 0.094],
          [2.088, 2.153, 2.053, 0.103],
          [2.221, 2.127, 2.035, 0.112],
          [2.27, 2.061, 2.021, 0.043],
        ],
        '#87603E',
      );
      s.stamp(blot(2.084, 2.118, 0.019, 7, 0.03, 1.51, 0.62), coal);
      orbit(s, 1.759, 2.21, 0.052, '#EEA043');
    });
    b.part('jaw', 'head', [1.793, 2.056, 0], (s) =>
      s.hull(
        [
          [1.735, 2.097, 1.989, 0.092],
          [1.94, 2.07, 1.988, 0.1],
          [2.219, 2.045, 1.981, 0.073],
          [2.257, 2.019, 1.994, 0.043],
        ],
        shade(coal, '#C59560', flax, 58, 112),
      ),
    );
    b.muzzle = [2.269, 2.039];
    b.pair(
      'arm',
      'torso',
      [0.791, 1.33, 0.21],
      (s) => {
        s.limb(
          [
            [0.82, 1.421, 0.082],
            [0.754, 1.26, 0.101],
            [0.558, 0.967, 0.078],
            [0.803, 0.989, 0.056],
            [0.917, 1.059, 0.042],
          ],
          bands(brown, brown, back, back),
          { z: [0.196, 0.267, 0.328, 0.355, 0.379] },
        );
        pennants(s, 0.557, 0.953, 0.341, back, flax, 0.307);
      },
      { chiral: true },
    );
    toeLeg(b, {
      hip: [0.018, 1.45, 0.222],
      knee: [0.328, 1.106],
      ankle: [-0.237, 0.613],
      ball: [0.055, 0.097],
      thigh: 0.213,
      wide: 0.142,
      calf: 0.112,
      shin: 0.058,
      bone: 0.047,
      toe: 0.335,
      tw: 0.041,
      kneePad: brown,
      up: bands(brown, brown, brown),
      low: bands(brown, '#855437', '#684837'),
      foot: '#715347',
      claw: keratin,
    });
    b.part('tail', 'torso', [-0.41, 1.448, 0], (s) => {
      s.hull(
        [
          [-1.371, 1.516, 1.283, 0.093],
          [-0.986, 1.56, 1.253, 0.128],
          [-0.352, 1.706, 1.187, 0.197],
        ],
        skin,
      );
      s.stamp(
        stripe(
          [
            [-1.329, 1.417],
            [-0.929, 1.429],
            [-0.446, 1.492],
          ],
          [0.011, 0.029, 0.023],
        ),
        flax,
      );
    });
    b.part('tail2', 'tail', [-1.285, 1.396, 0], (s) => {
      s.hull(
        [
          [-2.192, 1.433, 1.294, 0.048],
          [-1.89, 1.479, 1.264, 0.077],
          [-1.201, 1.531, 1.266, 0.107],
        ],
        skin,
      );
      for (let i = 0; i < 4; i++) s.stamp(blot(-1.394 - i * 0.218, 1.422, 0.046 - i * 0.004, 6, 0.05, 1.089, 1.869), coal);
    });
    b.part('tail3', 'tail2', [-2.11, 1.368, 0], (s) => {
      s.hull(
        [
          [-3.134, 1.362, 1.347, 0.012],
          [-2.591, 1.394, 1.318, 0.028],
          [-2.023, 1.43, 1.294, 0.046],
        ],
        back,
      );
      fan(s, -2.158, 1.384, 0.97, 0.146, back, flax);
    });
  },
};

// Strongly vaulted premaxilla and a short pygostyle carrying the tail fan.
const citipati: RigSpec = {
  size: 0.68,
  len: 2.967,
  young: 0.32,
  plan: {
    skin: 'hair',
    walk: 'biped',
    run: 'sprint',
    stride: 0.93,
    eat: 'peck',
    drink: 'peck',
    sit: 'perch',
    neckW: [0.58, 0.42],
    sleep: ['sternal'],
    tail: 'counter',
    tailUp: 0.39,
    bob: 0.083,
    headDown: -0.873,
    stoop: [0.48, 0.36],
    pose(j, c) {
      forelimbs(j, c);
      const open = Math.max(c.p.fan, c.p.wing, c.p.foldH * 0.6, c.run * 0.21);
      for (const n of j.rig.arms) {
        const d = j.rig.parts[n].side;
        j.rx[n] -= d * open * (1.028 + 0.082 * Math.sin(c.t * 4.9));
        j.ry[n] += d * open * 0.36;
      }
      const tip = j.at('tail2');
      j.sz[tip] = 0.56 + 0.44 * open;
      j.ry[tip] += 0.12 * Math.sin(c.t * 3.78) * open;
      j.rz[tip] -= 0.26 * open;
    },
  },
  build(b) {
    const tag = b.v.young ? 'chick' : '',
      k = b.v.young ? 0.27 : 1,
      cream = '#F2E0BB';
    b.part('torso', null, [0, 0.978, 0], (s) => {
      s.hull(
        [
          [-0.395, 1.12, 0.871, 0.134],
          [-0.217, 1.241, 0.728, 0.214],
          [0.1, 1.257, 0.63, 0.276],
          [0.411, 1.161, 0.641, 0.254],
          [0.609, 1.06, 0.788, 0.167],
        ],
        shade(river, teal, cream, 46, 104),
      );
      plume(s, [-0.208, 1.115, 0.164], [0.401, 1.071, 0.222], 11, 0.182, 0.117, [river, teal, '#58908A'], 0.096);
      s.stamp(
        stripe(
          [
            [-0.313, 1.04],
            [-0.039, 1.109],
            [0.319, 1.076],
          ],
          [0.009, 0.037, 0.011],
        ),
        '#62968C',
      );
    });
    b.part('neck', 'torso', [0.453, 0.924, 0], (s) => {
      s.limb(
        [
          [0.364, 0.892, 0.164, 0.158],
          [0.581, 0.961, 0.18, 0.149],
          [0.685, 1.18, 0.137, 0.108],
          [0.676, 1.319, 0.096, 0.081],
          [0.677, 1.35, 0.063, 0.053],
        ],
        shade(river, teal, cream, 41, 111),
      );
      s.stamp(
        stripe(
          [
            [0.59, 0.964],
            [0.649, 1.111],
            [0.629, 1.294],
          ],
          [0.023, 0.053, 0.024],
        ),
        '#90B5A7',
      );
    });
    b.part('neck2', 'neck', [0.664, 1.249, 0], (s) =>
      s.limb(
        [
          [0.681, 1.18, 0.082],
          [0.676, 1.27, 0.112],
          [0.667, 1.403, 0.101],
          [0.773, 1.544, 0.117],
          [0.912, 1.561, 0.118],
        ],
        shade(river, teal, cream, 55, 123),
      ),
    );
    b.part(
      'head',
      'neck2',
      [0.85, 1.545, 0],
      (s) => {
        s.hull(
          [
            [0.764, 1.664, 1.437, 0.076],
            [0.904, 1.761, 1.393, 0.157],
            [1.018, 1.763, 1.398, 0.174],
            [1.124, 1.678, 1.452, 0.138],
            [1.18, 1.577, 1.468, 0.098],
          ],
          shade('#17404B', teal, cream, 65, 129),
        );
        s.stamp(
          stripe(
            [
              [0.768, 1.551],
              [0.994, 1.602],
              [1.112, 1.552],
            ],
            [0.013, 0.086, 0.019],
          ),
          cream,
        );
        s.limb(
          [
            [0.938, 1.713, 0.057, 0.055],
            [1.076, 1.693 + 0.116 * k, 0.134 * k + 0.012, 0.067],
            [1.208, 1.669 + 0.113 * k, 0.115 * k + 0.013, 0.055],
            [1.244, 1.586 + 0.047 * k, 0.071, 0.066],
          ],
          shade('#893627', cinnabar, '#D68437', 42, 102),
        );
        s.hull(
          [
            [1.064, 1.56, 1.455, 0.094],
            [1.184, 1.658, 1.45, 0.099],
            [1.277, 1.606, 1.404, 0.077],
            [1.31, 1.475, 1.377, 0.03],
          ],
          shade('#CF963E', '#966032', '#493530', 48, 100),
        );
        s.stamp(blot(1.199, 1.582, 0.015, 6, 0.11, 1.55, 0.65), keratin);
        orbit(s, 1.002, 1.594, 0.043, '#E49336');
      },
      { tag },
    );
    b.part('jaw', 'head', [0.969, 1.451, 0], (s) =>
      s.hull(
        [
          [0.934, 1.489, 1.392, 0.088],
          [1.037, 1.468, 1.339, 0.133],
          [1.213, 1.464, 1.352, 0.074],
          [1.268, 1.449, 1.398, 0.035],
        ],
        shade(coal, '#A97845', bone, 63, 109),
      ),
    );
    b.muzzle = [1.303, 1.378];
    b.pair(
      'arm',
      'torso',
      [0.407, 1.015, 0.189],
      (s) => {
        s.limb(
          [
            [0.48, 1.059, 0.097],
            [0.35, 0.95, 0.071],
            [0.164, 0.735, 0.083],
            [0.328, 0.753, 0.078],
            [0.534, 0.839, 0.049],
          ],
          bands(teal, river, river, teal),
          { z: [0.173, 0.243, 0.286, 0.309, 0.327] },
        );
        pennants(s, 0.162, 0.719, 0.301, river, cream, 0.328);
        for (let i = 0; i < 8; i++)
          s.lock([0.278 + i * 0.026, 0.895, 0.282], [0.048 + i * 0.042, 0.626, 0.398], 0.096, side, teal, '#6BB0A1', true);
      },
      { chiral: true },
    );
    b.part('tail', 'torso', [-0.305, 0.979, 0], (s) =>
      s.hull(
        [
          [-0.887, 0.957, 0.908, 0.057],
          [-0.718, 1.056, 0.855, 0.112],
          [-0.391, 1.154, 0.809, 0.131],
          [-0.251, 1.172, 0.802, 0.177],
        ],
        shade(river, teal, cream),
      ),
    );
    b.part('tail2', 'tail', [-0.722, 0.928, 0], (s) => {
      fan(s, -0.727, 0.933, 0.932, 0.497, river, cream);
      fan(s, -0.665, 0.966, 0.681, 0.413, teal, '#6EAC9D');
    });
    toeLeg(b, {
      hip: [0, 0.974, 0.185],
      knee: [0.247, 0.711],
      ankle: [-0.142, 0.303],
      ball: [0.036, 0.056],
      thigh: 0.178,
      wide: 0.137,
      calf: 0.092,
      shin: 0.05,
      bone: 0.035,
      toe: 0.234,
      tw: 0.036,
      kneePad: teal,
      up: shade(river, teal, cream),
      low: bands(teal, '#866142', '#654B3B'),
      foot: '#71503F',
      claw: keratin,
    });
  },
};

// Deep trunk, exceptionally long forelimbs, wide-tipped scoop and a
// broadened foot for soft ground. Scale includes the feathered tail tip.
const deinocheirus: RigSpec = {
  size: 2.64,
  len: 7.486,
  young: 0.24,
  plan: {
    skin: 'hair',
    walk: 'biped',
    run: 'biped',
    stride: 0.942,
    lift: 0.87,
    heave: 0.037,
    neckW: [0.61, 0.39],
    sleep: ['sternal'],
    sit: 'perch',
    eat: 'gnaw',
    drink: 'reach',
    stoop: [0.48, 0.37],
    neckMax: 2.11,
    walkNeck: -0.121,
    runNeck: -0.318,
    headDown: -0.62,
    oneLeg: 0,
    tail: 'counter',
    tailRun: 0.059,
    tailUp: 0.16,
    wade: true,
    pose(j, c) {
      forelimbs(j, c);
      const rake = c.act === 'eat' || c.act === 'enrich' ? c.p.df * 0.66 : 0;
      for (const n of j.rig.arms) {
        const d = j.rig.parts[n].side;
        j.rz[n] += rake * (1 + 0.42 * Math.cos(c.t * 2.7 + d)) + 0.42 * c.p.foldH;
        j.rx[n] -= d * 0.25 * c.p.foldH;
      }
      j.rz[j.at('tail3')] += 0.06 * Math.sin(c.t * 1.14 - 0.37);
    },
  },
  build(b) {
    const deep = '#312A2B',
      back = '#534038',
      coffee = '#816043',
      straw = '#C19A6A',
      skin = shade(back, coffee, straw, 58, 109);
    b.part('torso', null, [0, 1.799, 0], (s) => {
      s.hull(
        [
          [-0.881, 2.079, 1.353, 0.27],
          [-0.481, 2.473, 1.121, 0.422, 0.409],
          [-0.067, 2.725, 0.967, 0.557, 0.393],
          [0.418, 2.869, 0.868, 0.649, 0.385],
          [0.808, 2.792, 0.816, 0.634, 0.404],
          [1.208, 2.479, 0.956, 0.551, 0.431],
          [1.574, 2.152, 1.273, 0.398],
          [1.72, 2.07, 1.475, 0.312],
        ],
        skin,
        { seg: 10, soft: 22 },
      );
      plume(s, [-0.517, 2.392, 0.12], [0.382, 2.829, 0.111], 7, 0.32, -0.14, [deep, back, '#6D5641'], 0.183, true);
      plume(s, [0.389, 2.837, 0.086], [1.138, 2.486, 0.116], 7, 0.29, -0.18, [deep, back, '#6D5641'], 0.202, true);
      plume(s, [0.422, 1.714, 0.618], [1.157, 1.705, 0.568], 5, 0.302, 0.336, [coffee, '#79543F', '#956C46'], 0.178);
    });
    b.part('neck', 'torso', [1.438, 1.744, 0], (s) => {
      s.limb(
        [
          [1.211, 1.612, 0.316, 0.322],
          [1.538, 1.731, 0.389, 0.334],
          [1.964, 2.027, 0.294, 0.248],
          [2.175, 2.445, 0.234, 0.208],
          [2.193, 2.536, 0.17, 0.162],
        ],
        skin,
        { seg: 8 },
      );
      plume(s, [1.822, 2.127, 0.121], [2.035, 2.529, 0.094], 5, 0.304, 0.152, [deep, back, coffee], 0.164);
    });
    b.part('neck2', 'neck', [2.116, 2.307, 0], (s) => {
      s.limb(
        [
          [2.089, 2.259, 0.191, 0.166],
          [2.166, 2.554, 0.247, 0.204],
          [2.349, 2.727, 0.23, 0.204],
          [2.689, 2.793, 0.186, 0.155],
        ],
        shade(back, coffee, flax, 51, 102),
      );
      plume(s, [2.166, 2.787, 0.084], [2.536, 2.934, 0.07], 5, 0.261, -0.082, [back, coffee, '#6D5641'], 0.129, true);
    });
    b.part('head', 'neck2', [2.584, 2.769, 0], (s) => {
      s.hull(
        [
          [2.42, 2.912, 2.636, 0.112],
          [2.64, 3.024, 2.558, 0.23],
          [2.859, 2.971, 2.567, 0.204],
          [3.026, 2.817, 2.57, 0.148],
          [3.168, 2.723, 2.564, 0.146],
        ],
        shade(back, cinnabar, straw, 54, 110),
      );
      s.stamp(
        stripe(
          [
            [2.464, 2.731],
            [2.779, 2.825],
            [2.944, 2.736],
          ],
          [0.013, 0.085, 0.016],
        ),
        deep,
      );
      s.hull(
        [
          [2.966, 2.784, 2.589, 0.141],
          [3.19, 2.738, 2.563, 0.165],
          [3.47, 2.681, 2.525, 0.213],
          [3.608, 2.683, 2.511, 0.244],
          [3.72, 2.597, 2.491, 0.185],
          [3.76, 2.562, 2.495, 0.049],
        ],
        shade('#BE8E54', '#74422F', '#3A302D', 40, 92),
      );
      s.stamp(blot(3.184, 2.674, 0.034, 6, 0.08, 1.54, 0.59), deep);
      orbit(s, 2.778, 2.819, 0.056, '#F3BC50');
    });
    b.part('jaw', 'head', [2.673, 2.611, 0], (s) => {
      s.hull(
        [
          [2.51, 2.599, 2.456, 0.151],
          [2.791, 2.613, 2.271, 0.223],
          [3.098, 2.586, 2.268, 0.198],
          [3.363, 2.567, 2.368, 0.172],
          [3.608, 2.54, 2.403, 0.213],
          [3.703, 2.511, 2.431, 0.136],
        ],
        shade('#452C2B', '#BD8150', '#E6BF81', 63, 99),
      );
      s.stamp(
        stripe(
          [
            [2.816, 2.428],
            [3.036, 2.369],
            [3.31, 2.457],
          ],
          [0.012, 0.034, 0.008],
        ),
        '#99613C',
      );
    });
    b.muzzle = [3.745, 2.491];
    b.pair(
      'arm',
      'torso',
      [1.186, 1.766, 0.438],
      (s) => {
        s.limb(
          [
            [1.198, 1.879, 0.19, 0.154],
            [1.069, 1.543, 0.201, 0.177],
            [0.873, 1.047, 0.157, 0.121],
            [1.219, 0.871, 0.146, 0.129],
            [1.557, 0.709, 0.12, 0.097],
            [1.638, 0.591, 0.112, 0.109],
          ],
          bands(coffee, back, coffee, '#775243', '#624333'),
          { z: [0.421, 0.504, 0.597, 0.635, 0.655, 0.657] },
        );
        for (let i = 0; i < 3; i++) {
          const z = 0.59 + i * 0.078,
            x = 1.584 + i * 0.128,
            y = 0.434 - Math.sin(i * 1.55) * 0.042;
          s.limb(
            [
              [1.642, 0.648, 0.06],
              [x, y, 0.051],
            ],
            '#765243',
            { z: [0.668, z], seg: 4, caps: 'none' },
          );
          s.limb(
            [
              [x + 0.01, y + 0.01, 0.053],
              [x - 0.086, y - 0.122, 0.039],
              [x - 0.236, y - 0.148, 0.002],
            ],
            keratin,
            { z: [z, z - 0.041, z - 0.076], seg: 4, caps: 'none' },
          );
        }
        if (s.fine)
          for (let i = 0; i < 4; i++)
            s.lock([1.058 - i * 0.038, 1.546 - i * 0.128, 0.614], [0.73 - i * 0.045, 1.24 - i * 0.119, 0.689], 0.163, side, coffee, back);
      },
      { chiral: true },
    );
    b.part('tail', 'torso', [-0.622, 1.752, 0], (s) => {
      s.hull(
        [
          [-1.933, 1.84, 1.447, 0.179],
          [-1.364, 1.948, 1.399, 0.251],
          [-0.891, 2.136, 1.276, 0.315],
          [-0.531, 2.292, 1.26, 0.372],
        ],
        skin,
      );
      plume(s, [-1.722, 1.834, 0.063], [-0.698, 2.177, 0.136], 6, 0.239, -0.113, [back, deep, coffee], 0.183, true);
    });
    b.part('tail2', 'tail', [-1.789, 1.641, 0], (s) =>
      s.hull(
        [
          [-2.889, 1.652, 1.614, 0.041],
          [-2.632, 1.704, 1.528, 0.094],
          [-2.383, 1.737, 1.487, 0.126],
          [-1.668, 1.848, 1.427, 0.207],
        ],
        skin,
      ),
    );
    b.part('tail3', 'tail2', [-2.626, 1.627, 0], (s) => {
      fan(s, -2.643, 1.657, 1.071, 0.441, back, straw);
      plume(s, [-2.681, 1.675, 0.04], [-2.38, 1.699, 0.06], 4, 0.392, -0.086, [coffee, deep], 0.157, true);
    });
    toeLeg(b, {
      hip: [0.048, 1.812, 0.431],
      knee: [0.534, 1.18],
      ankle: [-0.249, 0.463],
      ball: [0.079, 0.144],
      thigh: 0.433,
      wide: 0.292,
      calf: 0.207,
      shin: 0.13,
      bone: 0.124,
      toe: 0.534,
      tw: 0.086,
      kneePad: coffee,
      up: bands(back, coffee, coffee),
      low: bands(coffee, coffee, '#694A39'),
      foot: '#634437',
      claw: keratin,
    });
  },
};

const psittacosaurus: RigSpec = {
  size: 0.46,
  len: 1.884,
  young: 0.316,
  plan: {
    skin: 'hide',
    walk: 'biped',
    run: 'sprint',
    stride: 0.81,
    heave: 0.032,
    sit: 'perch',
    sleep: ['sternal'],
    stoop: [0.42, 0.29],
    neckMax: 1.96,
    headDown: -0.89,
    eat: 'browse',
    drink: 'peck',
    bob: 0.065,
    oneLeg: 0,
    tail: 'counter',
    tailRest: 0.06,
    tailUp: 0.21,
    tailRun: 0.11,
    pose(j, c) {
      forelimbs(j, c);
      j.rz[j.at('brush')] = 0.12 * c.p.fan + 0.054 * c.mv * Math.sin(c.phase * Math.PI * 2 - 0.88);
    },
  },
  build(b) {
    const tag = b.v.young ? 'chick' : '',
      back = '#64452F',
      tan = '#A87B46',
      belly = '#EFD4A1',
      skin = shade(back, tan, belly, 56, 102);
    b.part('torso', null, [0, 0.549, 0], (s) => {
      s.hull(
        [
          [-0.219, 0.627, 0.463, 0.08],
          [-0.119, 0.708, 0.385, 0.132],
          [0.059, 0.745, 0.316, 0.173],
          [0.211, 0.714, 0.281, 0.195],
          [0.387, 0.656, 0.314, 0.154],
          [0.489, 0.567, 0.392, 0.105],
        ],
        skin,
        { seg: 10 },
      );
      for (let i = 0; i < 9; i++)
        s.stamp(blot(-0.113 + 0.064 * i, 0.58 + 0.042 * Math.cos(i * 2.31), 0.018 + (i % 3) * 0.004), i % 3 ? back : belly, { eps: 0.002 });
    });
    b.part('neck', 'torso', [0.403, 0.51, 0], (s) =>
      s.limb(
        [
          [0.366, 0.482, 0.119],
          [0.489, 0.554, 0.147],
          [0.619, 0.638, 0.127],
        ],
        skin,
      ),
    );
    b.part(
      'head',
      'neck',
      [0.567, 0.612, 0],
      (s) => {
        s.hull(
          [
            [0.495, 0.692, 0.529, 0.073],
            [0.564, 0.786, 0.466, 0.132],
            [0.673, 0.801, 0.467, 0.162],
            [0.763, 0.731, 0.531, 0.132],
            [0.849, 0.644, 0.526, 0.077],
          ],
          shade(back, tan, belly, 61, 102),
          { seg: 9 },
        );
        s.stamp(
          stripe(
            [
              [0.524, 0.606],
              [0.647, 0.678],
              [0.798, 0.633],
            ],
            [0.018, 0.077, 0.022],
          ),
          '#593426',
          { eps: 0.002 },
        );
        s.stamp(
          stripe(
            [
              [0.551, 0.702],
              [0.668, 0.766],
              [0.734, 0.734],
            ],
            [0.008, 0.018, 0.006],
          ),
          flax,
          { eps: 0.003 },
        );
        s.hull(
          [
            [0.764, 0.665, 0.529, 0.066],
            [0.827, 0.663, 0.499, 0.083],
            [0.89, 0.594, 0.457, 0.067],
            [0.905, 0.524, 0.428, 0.031],
          ],
          shade('#956C41', '#574131', keratin),
        );
        s.stamp(blot(0.801, 0.633, 0.013, 5, 0.04, 1.26, 0.7), coal, { eps: 0.003 });
        orbit(s, 0.695, 0.664, 0.033, '#DE8834');
        for (const d of [-1, 1]) {
          // Long pyramidal jugal horns point out from the cheek, well below the orbit.
          s.stud([0.622, 0.549, 0.123 * d], [-0.28, -0.39, d], 0.053, b.v.young ? 0.04 : 0.115, '#D99A52', { sides: 7 });
        }
      },
      { tag },
    );
    b.part('jaw', 'head', [0.663, 0.541, 0], (s) =>
      s.hull(
        [
          [0.594, 0.549, 0.446, 0.083],
          [0.698, 0.536, 0.404, 0.121],
          [0.803, 0.539, 0.426, 0.083],
          [0.875, 0.514, 0.439, 0.043],
        ],
        shade('#42251D', '#9A6637', belly, 52, 116),
      ),
    );
    b.muzzle = [0.904, 0.426];
    b.pair(
      'arm',
      'torso',
      [0.349, 0.53, 0.113],
      (s) => {
        s.limb(
          [
            [0.366, 0.565, 0.056],
            [0.328, 0.447, 0.063],
            [0.237, 0.319, 0.047],
            [0.397, 0.249, 0.039],
            [0.471, 0.234, 0.03],
          ],
          bands(tan, tan, '#895936', '#73513D'),
          { z: [0.098, 0.15, 0.187, 0.18, 0.169] },
        );
        for (let i = 0; i < 4; i++)
          s.limb(
            [
              [0.457, 0.251, 0.016],
              [0.49 + 0.013 * i, 0.177 + Math.abs(i - 1) * 0.01, 0.01],
              [0.485 + 0.013 * i, 0.159, 0.005],
            ],
            '#694630',
            { seg: 4, z: [0.162, 0.143 - i * 0.013, 0.116 - i * 0.012] },
          );
      },
      { chiral: true },
    );
    toeLeg(b, {
      hip: [0.002, 0.541, 0.118],
      knee: [0.151, 0.367],
      ankle: [-0.113, 0.157],
      ball: [0.016, 0.057],
      thigh: 0.121,
      wide: 0.081,
      calf: 0.057,
      shin: 0.038,
      bone: 0.031,
      toe: 0.163,
      tw: 0.027,
      kneePad: tan,
      up: skin,
      low: bands(tan, '#8C5D37', '#715038'),
      foot: '#835C39',
      claw: keratin,
      mark(s) {
        for (let i = 0; i < 4; i++) s.stamp(blot(0.014 + i * 0.024, 0.513 - i * 0.043, 0.016, 5), back, { eps: 0.003 });
      },
    });
    b.part('tail', 'torso', [-0.157, 0.548, 0], (s) => {
      s.hull(
        [
          [-0.509, 0.583, 0.434, 0.062],
          [-0.337, 0.613, 0.419, 0.081],
          [-0.104, 0.687, 0.4, 0.132],
        ],
        skin,
      );
      for (let i = 0; i < 3; i++)
        s.stamp(
          stripe(
            [
              [-0.221 - i * 0.103, 0.644],
              [-0.241 - i * 0.103, 0.505],
            ],
            [0.029, 0.015],
          ),
          coal,
          { eps: 0.002 },
        );
    });
    b.part('tail2', 'tail', [-0.471, 0.521, 0], (s) => {
      s.hull(
        [
          [-0.968, 0.43, 0.409, 0.009],
          [-0.767, 0.487, 0.409, 0.028],
          [-0.618, 0.535, 0.398, 0.048],
          [-0.421, 0.579, 0.43, 0.068],
        ],
        skin,
      );
      for (let i = 0; i < 4; i++)
        s.stamp(
          stripe(
            [
              [-0.536 - i * 0.096, 0.558 - i * 0.036],
              [-0.545 - i * 0.096, 0.421],
            ],
            [0.027, 0.012],
          ),
          coal,
          { eps: 0.002 },
        );
    });
    b.part(
      'brush',
      'tail2',
      [-0.556, 0.533, 0],
      (s) => {
        for (let i = 0; i < 25; i++) {
          if (!s.fine && i % 2) continue;
          const t = i / 24,
            x = -0.439 - t * 0.341,
            y = 0.548 - t * 0.092,
            z = 0.014 * Math.sin(i * 1.92);
          const k = (b.v.young ? 0.46 : 1) * (0.071 + 0.119 * Math.sin(0.13 + t * 2.97) + 0.015 * Math.sin(i * 4.12));
          s.lock([x, y, z], [x - 0.83 * k, y + k, z * 2.5], 0.017, side, i % 2 ? back : coal, i % 4 ? coal : '#BE793A');
        }
      },
      { tag },
    );
  },
};

export const COAST_RUNNERS = { gallimimus, deinocheirus, citipati, psittacosaurus };
