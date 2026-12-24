import type { RigSpec } from './animals-motion.ts';
import { bands, blot, stripe, shade, type RigBuilder, type Slice } from './animals-rig.ts';
import { pawLeg, toeLeg } from './animals-limbs.ts';
import { orbit, bone, keratin, side, up } from './animals-paleo.ts';

function stocky(b: RigBuilder, front: boolean, x: number, y: number, z: number, r: number, base: string, low: string) {
  pawLeg(b, front ? 'front' : 'hind', {
    x,
    y,
    z,
    k: y * 0.524,
    top: r,
    wide: r * 0.71,
    arm: r * 0.538,
    bone: r * 0.381,
    paw: r * 0.47,
    flat: !front,
    back: y * (front ? 0.104 : -0.116),
    foot: y * (front ? 0.072 : -0.087),
    toe: 1.39,
    up: base,
    low: bands(base, low, low),
    markLow(s) {
      const fx = x + y * (front ? 0.072 : -0.087);
      for (const a of [-0.636, 0, 0.636])
        s.stud([fx + r * 0.481 * Math.cos(a), r * 0.186, z + r * 0.42 * Math.sin(a)], [1, -0.316, a], r * 0.142, r * 0.234, '#534032', {
          sides: 5,
        });
    },
  });
}

// The armor lies in transverse bands around the curvature of the trunk.
// Paired shoulder spines flare outward, leaving room for the moving forefeet.
const borealopelta: RigSpec = {
  size: 1.45,
  len: 5.603,
  young: 0.268,
  plan: {
    skin: 'hide',
    walk: 'lateral',
    run: 'amble',
    stride: 0.96,
    heave: 0.026,
    lift: 0.82,
    sleep: ['sternal'],
    sit: 'sternal',
    eat: 'graze',
    drink: 'reach',
    gape: 0.263,
    tail: 'still',
    tailUp: 0.071,
    tailRun: 0.052,
    headDown: -0.819,
    stoop: [0.183, 0.047],
    look: 0.47,
    oneLeg: 0,
    pose(j, c) {
      j.ry[j.at('tail')] += 0.138 * Math.sin(c.phase * Math.PI * 2 - 0.21) * c.mv;
      j.ry[j.at('tail2')] += 0.108 * Math.sin(c.phase * Math.PI * 2 - 0.83) * c.mv;
      j.ry[j.at('head')] += 0.117 * c.p.fan * Math.sin(c.t * 3.274);
    },
  },
  build(b) {
    const rust = '#A24C2D',
      hide = '#8B492E',
      copper = '#B4653F',
      shell = '#753321',
      cream = '#DFAD70',
      tan = '#BC885B';
    const tag = b.v.young ? 'young' : '',
      k = b.v.young ? 0.53 : 1;
    b.part(
      'torso',
      null,
      [0, 0.999, 0],
      (s) => {
        const rows: Slice[] = [
          [-1.394, 1.197, 0.577, 0.486],
          [-1.164, 1.377, 0.483, 0.618],
          [-0.875, 1.531, 0.393, 0.723],
          [-0.572, 1.632, 0.364, 0.812],
          [-0.258, 1.681, 0.333, 0.882],
          [0.057, 1.683, 0.318, 0.893],
          [0.362, 1.632, 0.301, 0.872],
          [0.656, 1.547, 0.316, 0.824],
          [0.937, 1.478, 0.397, 0.765],
          [1.213, 1.382, 0.532, 0.668],
          [1.479, 1.197, 0.639, 0.493],
        ];
        s.hull(rows, shade(shell, rust, cream, 64, 108), { seg: 12, soft: 16 });
        for (let i = 1; i < rows.length - 1; i++) {
          const [x, top, base, w] = rows[i],
            y = (top + base) * 0.5,
            r = (top - base) * 0.5;
          for (const d of [-1, 1])
            for (let m = 0; m < 4; m++) {
              const q = (m + 0.5) * 0.359,
                a = Math.cos(q),
                p = Math.sin(q);
              s.stud(
                [x, y + a * r - 0.008, d * p * w],
                [0, a, d * p],
                0.163,
                0.054 + k * (m * 0.025 + (i > 6 ? 0.029 : 0)),
                (m + i) % 3 ? copper : rust,
                { sides: 7, long: 1.106, lean: [-0.124, 0, 0] },
              );
            }
          if (i <= 6) for (const d of [-1, 1]) s.stud([x, y + 0.032, d * w * 0.965], [-0.54, 0.14, d], 0.126, 0.304 * k, tan, { sides: 7 });
        }
        for (const d of [-1, 1]) {
          // The long parascapular spike has a dark keratin tip.
          s.limb(
            [
              [1.003, 1.24, 0.124, 0.12],
              [0.841, 1.191, 0.169, 0.156],
              [0.639, 1.142, 0.116, 0.097],
              [0.433, 1.139, 0.064, 0.07],
              [0.237, 1.208, 0.007, 0.008],
            ],
            bands(rust, '#BE8350', '#E1AF70', '#694235'),
            { seg: 7, z: [d * 0.488, d * 0.719, d * (0.724 + 0.291 * k), d * (0.726 + 0.523 * k), d * (0.739 + 0.705 * k)] },
          );
        }
      },
      { tag },
    );
    b.part(
      'neck',
      'torso',
      [1.243, 0.953, 0],
      (s) => {
        s.hull(
          [
            [1.054, 1.283, 0.648, 0.447],
            [1.364, 1.323, 0.578, 0.542],
            [1.686, 1.235, 0.549, 0.424],
            [1.845, 1.146, 0.615, 0.353],
          ],
          shade(shell, copper, cream, 54, 106),
        );
        for (let i = 0; i < 3; i++)
          for (const d of [-1, 1])
            for (let n = 0; n < 3; n++) {
              const q = (n + 0.5) * 0.518;
              s.stud(
                [1.352 + 0.196 * i, 0.93 - 0.034 * i + Math.cos(q) * 0.359, d * Math.sin(q) * (0.506 - i * 0.049)],
                [-0.36, Math.cos(q), d * Math.sin(q)],
                0.121,
                0.184 * k,
                n === 2 ? tan : rust,
                { sides: 6 },
              );
            }
      },
      { tag },
    );
    b.part(
      'head',
      'neck',
      [1.706, 0.832, 0],
      (s) => {
        s.hull(
          [
            [1.567, 1.144, 0.624, 0.266],
            [1.783, 1.169, 0.557, 0.399],
            [2.041, 1.073, 0.554, 0.317],
            [2.211, 0.935, 0.564, 0.268],
            [2.374, 0.814, 0.558, 0.247],
            [2.444, 0.711, 0.567, 0.171],
          ],
          shade(shell, hide, cream, 68, 128),
          { square: 0.771, seg: 9 },
        );
        for (const d of [-1, 1]) {
          s.stud([1.791, 0.951, d * 0.356], [-0.48, 0.49, d], 0.118, 0.171 * k, copper, { sides: 6 });
          s.stud([1.884, 0.662, d * 0.341], [-0.49, -0.32, d], 0.103, 0.173 * k, '#C48C5D', { sides: 6 });
        }
        s.hull(
          [
            [2.291, 0.781, 0.558, 0.207],
            [2.436, 0.807, 0.508, 0.238],
            [2.547, 0.684, 0.473, 0.143],
            [2.568, 0.592, 0.488, 0.082],
          ],
          shade('#754330', '#513128', keratin),
        );
        s.stamp(blot(2.308, 0.778, 0.034, 6, 0.09, 1.523, 0.789), keratin);
        orbit(s, 2.055, 0.841, 0.057, '#CA8D48');
        for (let i = 0; i < 3; i++) s.stud([1.892 + i * 0.141, 1.111 - i * 0.052, 0], up, 0.102, 0.074, copper, { sides: 7 });
      },
      { tag },
    );
    b.part('jaw', 'head', [1.946, 0.583, 0], (s) =>
      s.hull(
        [
          [1.844, 0.621, 0.474, 0.199],
          [2.042, 0.617, 0.406, 0.271],
          [2.373, 0.594, 0.39, 0.208],
          [2.478, 0.547, 0.422, 0.159],
        ],
        shade(keratin, hide, tan, 57, 102),
      ),
    );
    b.muzzle = [2.553, 0.475];
    b.part('tail', 'torso', [-1.172, 0.918, 0], (s) => {
      s.hull(
        [
          [-2.337, 0.698, 0.417, 0.142],
          [-2.104, 0.841, 0.422, 0.196],
          [-1.713, 1.08, 0.483, 0.337],
          [-1.156, 1.279, 0.502, 0.607],
        ],
        shade(shell, rust, tan, 64, 111),
      );
      for (let i = 0; i < 5; i++)
        for (const d of [-1, 1]) {
          const x = -1.321 - i * 0.206,
            t = 1.196 - i * 0.121;
          s.stud([x, t - 0.046, d * (0.184 - i * 0.029)], [-0.52, 1, d * 0.414], 0.106, 0.162, copper, { sides: 6 });
          s.stud([x, t - 0.283 + i * 0.026, d * (0.481 - i * 0.081)], [-0.56, 0.19, d], 0.106, 0.193, tan, { sides: 6 });
        }
    });
    b.part('tail2', 'tail', [-2.247, 0.59, 0], (s) => {
      s.hull(
        [
          [-3.043, 0.389, 0.347, 0.024],
          [-2.693, 0.542, 0.371, 0.079],
          [-2.176, 0.742, 0.416, 0.164],
        ],
        shade(shell, rust, tan),
      );
      for (let i = 0; i < 4; i++) s.stud([-2.339 - i * 0.157, 0.658 - 0.065 * i, 0], [-0.432, 1, 0], 0.071, 0.108, copper, { sides: 6 });
    });
    stocky(b, false, -0.817, 1.018, 0.642, 0.382, hide, '#77412D');
    stocky(b, true, 0.873, 0.936, 0.664, 0.351, hide, '#77412D');
  },
};

// A rough nasal boss and a broad scalloped frill with recurved horns.
const pachyrhinosaurus: RigSpec = {
  size: 1.56,
  len: 6.332,
  young: 0.291,
  plan: {
    skin: 'hide',
    walk: 'lateral',
    run: 'trot',
    stride: 1.08,
    lift: 0.92,
    sleep: ['sternal'],
    sit: 'sternal',
    tail: 'sway',
    tailUp: 0.19,
    tailRun: 0.065,
    headDown: -0.492,
    gape: 0.21,
    neckMax: 1.512,
    stoop: [0.237, 0.113],
    eat: 'graze',
    drink: 'reach',
    look: 0.46,
    oneLeg: 0,
    pose(j, c) {
      const f = c.p.fan * Math.sin(3.96 * c.t);
      j.ry[j.at('neck')] += 0.176 * f;
      j.rx[j.at('head')] += 0.151 * f;
    },
  },
  build(b) {
    const back = '#413831',
      grey = '#857467',
      sand = '#C9AD87',
      sideColor = '#66574E',
      red = '#AD4E34',
      skin = shade(back, grey, sand, 58, 116);
    const k = b.v.young ? 0.39 : 1,
      tag = b.v.young ? 'calf' : '';
    b.part('torso', null, [0, 1.407, 0], (s) => {
      s.hull(
        [
          [-1.677, 1.681, 0.964, 0.326],
          [-1.323, 1.982, 0.762, 0.529],
          [-0.88, 2.182, 0.611, 0.694],
          [-0.261, 2.196, 0.488, 0.783],
          [0.368, 2.104, 0.439, 0.816],
          [0.846, 2.158, 0.572, 0.721],
          [1.281, 2.018, 0.814, 0.656],
          [1.519, 1.868, 1.089, 0.465],
        ],
        skin,
        { seg: 10, soft: 21 },
      );
      for (let i = 0; i < 8; i++) {
        const x = -1.269 + i * 0.334;
        s.stamp(
          stripe(
            [
              [x, 2.092],
              [x + 0.107, 1.772],
              [x + 0.11, 1.431 + 0.158 * Math.cos(1.78 * i)],
            ],
            [0.088, 0.113, 0.017],
          ),
          sideColor,
          { min: 0.456 },
        );
      }
    });
    b.part('neck', 'torso', [1.176, 1.449, 0], (s) =>
      s.limb(
        [
          [0.991, 1.473, 0.462, 0.507],
          [1.42, 1.463, 0.617, 0.634],
          [1.808, 1.402, 0.468, 0.49],
        ],
        skin,
        { seg: 9 },
      ),
    );
    b.part(
      'head',
      'neck',
      [1.657, 1.389, 0],
      (s) => {
        s.hull(
          [
            [1.513, 1.692, 0.994, 0.287],
            [1.817, 1.917, 0.819, 0.568],
            [2.144, 1.903, 0.864, 0.541],
            [2.486, 1.721, 0.819, 0.433],
            [2.792, 1.473, 0.758, 0.389],
            [3.03, 1.234, 0.706, 0.264],
          ],
          shade(sideColor, '#9D6A4C', sand, 42, 126),
          { seg: 10 },
        );
        s.stamp(
          stripe(
            [
              [1.755, 1.298],
              [2.149, 1.526],
              [2.59, 1.208],
            ],
            [0.087, 0.169, 0.018],
          ),
          '#49302A',
        );
        orbit(s, 2.185, 1.493, 0.079, '#DF9943');
        // A relatively flat surface across the snout. In a calf the boss has hardly begun to rise.
        s.hull(
          [
            [2.27, 1.794, 1.521, 0.203],
            [2.491, 1.627 + 0.332 * k, 1.402, 0.394],
            [2.704, 1.511 + 0.402 * k, 1.289, 0.402],
            [2.895, 1.411 + 0.27 * k, 1.245, 0.266],
          ],
          shade('#B99B73', '#866144', '#6E4839', 59, 108),
          { seg: 9, square: 0.697 },
        );
        for (let i = 0; i < 5; i++) {
          const x = 2.42 + i * 0.083;
          if (s.fine)
            s.stamp(
              stripe(
                [
                  [x, 1.567 + 0.372 * k],
                  [x + 0.033, 1.64],
                  [x + 0.052, 1.519],
                ],
                [0.012, 0.024, 0.014],
              ),
              '#64422E',
              { last: true },
            );
        }
        s.hull(
          [
            [2.818, 1.266, 0.839, 0.298],
            [3.023, 1.312, 0.696, 0.327],
            [3.206, 1.194, 0.659, 0.232],
            [3.304, 1.061, 0.513, 0.114],
            [3.316, 0.711, 0.49, 0.036],
          ],
          shade('#A88656', '#674D39', keratin, 41, 104),
        );
        s.stamp(blot(2.817, 1.132, 0.071, 6, 0.037, 1.214, 0.783), '#2D201F');
        for (const d of [-1, 1]) {
          s.stud([1.926, 1.132, d * 0.484], [-0.53, -0.471, d], 0.128, 0.277 * k, '#BD9265', { sides: 7 });
          s.stud([2.126, 1.721, d * 0.347], [0.271, 0.822, d * 0.67], 0.168, 0.189 * k, '#A3815C', { long: 1.268, sides: 8 });
        }
      },
      { tag },
    );
    b.part(
      'frill',
      'head',
      [1.908, 1.577, 0],
      (s) => {
        // The long axis tilts up and back from the eyes.
        const len = 0.771 + 0.519 * k;
        for (const d of [-1, 1]) {
          const x = 1.921,
            z = 0.084,
            u: [number, number, number] = [0, 0, d],
            v: [number, number, number] = [-0.61 * len, 0.793 * len, 0];
          const pos = (a: number, w: number, off: number): [number, number, number] => [x + v[0] * w + off, 1.473 + v[1] * w, d * (a + z)];
          s.plate(
            [
              [-0.241, -0.121],
              [0.511, -0.257],
              [0.826, 0.061],
              [0.953, 0.357],
              [0.841, 0.724],
              [0.616, 0.944],
              [0.31, 1.079],
              [-0.174, 0.893],
            ],
            pos(0, 0, 0),
            u,
            v,
            '#703E2D',
            { thick: 0.089, round: true, back: back },
          );
          s.plate(
            [
              [0.059, 0.056],
              [0.522, 0.129],
              [0.782, 0.418],
              [0.612, 0.806],
              [0.332, 0.896],
              [0.033, 0.739],
            ],
            pos(0, 0, 0.082),
            u,
            v,
            red,
            { round: true, thick: 0.027 },
          );
          s.plate(
            [
              [0.234, 0.112],
              [0.493, 0.293],
              [0.59, 0.614],
              [0.357, 0.81],
              [0.195, 0.639],
            ],
            pos(0, 0, 0.12),
            u,
            v,
            '#DE9D4E',
            { round: true, thick: 0.016 },
          );
          for (const [q, w] of [
            [0.831, 0.217],
            [0.876, 0.411],
            [0.812, 0.627],
            [0.701, 0.771],
            [0.525, 0.897],
            [0.113, 0.922],
          ]) {
            s.stud(pos(q, w, 0), [-0.515, w, d * q], 0.093, 0.189 * k, bone, { sides: 6 });
          }
          s.tube(
            [pos(0.394, 0.892, 0), pos(0.422, 1.099, 0), pos(0.256, 1.163, 0.104), pos(0.099, 1.142, 0.269)],
            [0.106 * k, 0.097 * k, 0.053 * k, 0.006],
            bone,
            5,
          );
        }
      },
      { tag },
    );
    b.part('jaw', 'head', [2.137, 0.899, 0], (s) =>
      s.hull(
        [
          [1.912, 1.061, 0.689, 0.289],
          [2.217, 1.067, 0.522, 0.409],
          [2.572, 0.886, 0.477, 0.324],
          [2.918, 0.814, 0.496, 0.232],
          [3.148, 0.743, 0.524, 0.119],
        ],
        shade('#492929', '#866141', sand, 61, 116),
      ),
    );
    b.muzzle = [3.298, 0.501];
    b.part('tail', 'torso', [-1.341, 1.414, 0], (s) =>
      s.hull(
        [
          [-2.413, 1.159, 0.741, 0.146],
          [-2.032, 1.43, 0.816, 0.241],
          [-1.597, 1.732, 0.92, 0.327],
          [-1.283, 1.836, 0.887, 0.428],
        ],
        skin,
      ),
    );
    b.part('tail2', 'tail', [-2.304, 1.013, 0], (s) =>
      s.hull(
        [
          [-3.024, 0.65, 0.577, 0.031],
          [-2.735, 0.837, 0.608, 0.104],
          [-2.214, 1.237, 0.795, 0.181],
        ],
        skin,
      ),
    );
    stocky(b, true, 0.974, 1.429, 0.566, 0.476, grey, sideColor);
    stocky(b, false, -0.932, 1.528, 0.548, 0.518, grey, sideColor);
  },
};

// Ordinary locomotion on four limbs, with the forefeet lifted to run.
const lambeosaurus: RigSpec = {
  size: 1.98,
  len: 8.332,
  young: 0.265,
  plan: {
    skin: 'hide',
    walk: 'lateral',
    run: 'sprint',
    stride: 1.092,
    heave: 0.023,
    sleep: ['sternal'],
    sit: 'sternal',
    eat: 'browse',
    drink: 'reach',
    tail: 'counter',
    tailRun: 0.106,
    tailUp: 0.153,
    upright: 0.337,
    oneLeg: 0,
    stoop: [0.223, 0.126],
    walkNeck: -0.07,
    runNeck: -0.41,
    headDown: -0.709,
    neckMax: 2.01,
    look: 0.71,
    pose(j, c) {
      const n = j.at('neck'),
        h = j.at('head'),
        call = c.p.fan;
      j.rz[n] += 0.208 * call;
      j.rz[h] += 0.058 * call * Math.sin(c.t * 6.21);
    },
  },
  build(b) {
    const pine = '#273F39',
      green = '#60805D',
      tan = '#CEA768',
      ink = '#332B29',
      band = '#C68541',
      skin = shade(pine, green, tan, 41, 123);
    b.part('torso', null, [-0.133, 2.04, 0], (s) => {
      s.hull(
        [
          [-1.326, 2.457, 1.634, 0.298],
          [-0.867, 2.733, 1.357, 0.485],
          [-0.294, 2.897, 1.106, 0.62],
          [0.372, 2.784, 0.894, 0.721],
          [0.918, 2.523, 0.918, 0.639],
          [1.517, 2.222, 1.151, 0.489],
          [1.902, 2.108, 1.437, 0.34],
        ],
        skin,
        { seg: 10, soft: 13 },
      );
      s.stamp(
        stripe(
          [
            [-1.223, 2.118],
            [-0.392, 2.372],
            [0.259, 2.266],
            [1.049, 1.883],
            [1.688, 1.787],
          ],
          [0.044, 0.097, 0.12, 0.079, 0.027],
        ),
        band,
        { min: 0.46 },
      );
      for (let i = 0; i < 8; i++) {
        const x = -0.852 + i * 0.303,
          y = 2.089 - 0.214 * x * x - 0.156 * x;
        s.stamp(blot(x, y, 0.113 - 0.019 * Math.sin(i * 2.091), 6, 0.122, 0.78, 1.5), pine);
        if (s.fine) s.stamp(blot(x + 0.088, y - 0.259, 0.052, 5, 0.163), tan);
      }
    });
    b.part('neck', 'torso', [1.508, 1.78, 0], (s) => {
      s.limb(
        [
          [1.206, 1.589, 0.382, 0.393],
          [1.623, 1.732, 0.431, 0.348],
          [1.976, 2.041, 0.336, 0.313],
          [2.176, 2.395, 0.29, 0.238],
          [2.519, 2.576, 0.243, 0.21],
        ],
        skin,
        { seg: 9, soft: 14 },
      );
      s.stamp(
        stripe(
          [
            [1.483, 1.794],
            [1.893, 1.964],
            [2.147, 2.361],
            [2.432, 2.581],
          ],
          [0.016, 0.063, 0.087, 0.047],
        ),
        band,
      );
    });
    b.part(
      'head',
      'neck',
      [2.397, 2.506, 0],
      (s) => {
        const k = b.v.young ? 0.25 : 1;
        s.hull(
          [
            [2.193, 2.676, 2.347, 0.127],
            [2.437, 2.867, 2.178, 0.33],
            [2.713, 2.836, 2.201, 0.31],
            [2.968, 2.54, 2.086, 0.231],
            [3.247, 2.31, 1.963, 0.191],
            [3.424, 2.239, 1.956, 0.21],
          ],
          shade('#364534', green, '#D8B778', 52, 101),
        );
        // Hatchet-shaped blade above the eyes and a separate spur pointing aft.
        const red = '#AE442D';
        s.plate(
          [
            [-0.388 * k, -0.037],
            [-0.525 * k, 0.534 * k],
            [-0.418 * k, 0.764 * k],
            [0.019, 0.886 * k],
            [0.293 * k, 0.716 * k],
            [0.243, 0.322 * k],
            [0.147, -0.048],
          ],
          [2.598, 2.743, 0],
          [1, 0, 0],
          up,
          red,
          { thick: 0.093, round: true, bow: 0.028 },
        );
        s.limb(
          [
            [2.591, 2.813, 0.141, 0.122],
            [2.373, 2.782 + 0.071 * k, 0.115, 0.118],
            [2.213 - 0.332 * k, 2.785 + 0.093 * k, 0.023, 0.029],
          ],
          shade('#702C22', '#AD4C27', '#DE9742'),
          { seg: 6 },
        );
        for (const d of [-1, 1]) {
          s.plate(
            [
              [-0.166, 0.021],
              [-0.338, 0.432],
              [-0.251, 0.671],
              [0.027, 0.736],
              [0.158, 0.591],
              [0.111, 0.314],
            ],
            [2.598, 2.755, d * 0.111],
            [k, 0, 0],
            [0, k, 0],
            '#D37B38',
            { thick: 0.023, round: true },
          );
          s.plate(
            [
              [-0.062, 0.041],
              [-0.161, 0.433],
              [-0.066, 0.597],
              [0.052, 0.54],
              [0.054, 0.259],
            ],
            [2.598, 2.76, d * 0.134],
            [k, 0, 0],
            [0, k, 0],
            '#E9AD4C',
            { thick: 0.013, round: true },
          );
        }
        s.stamp(
          stripe(
            [
              [2.254, 2.511],
              [2.569, 2.593],
              [2.908, 2.372],
              [3.207, 2.183],
            ],
            [0.043, 0.118, 0.069, 0.016],
          ),
          ink,
        );
        s.hull(
          [
            [3.187, 2.263, 1.977, 0.182],
            [3.456, 2.218, 1.907, 0.285],
            [3.658, 2.138, 1.881, 0.306],
            [3.746, 2.073, 1.917, 0.22],
            [3.789, 1.994, 1.93, 0.113],
          ],
          shade('#B7874C', '#785332', keratin, 52, 107),
        );
        s.stamp(blot(3.199, 2.215, 0.059, 7, 0.117, 1.414, 0.6), ink);
        orbit(s, 2.658, 2.565, 0.072, '#EDAF4C');
      },
      { tag: b.v.young ? 'calf' : '' },
    );
    b.part('jaw', 'head', [2.543, 2.227, 0], (s) =>
      s.hull(
        [
          [2.364, 2.318, 2.039, 0.151],
          [2.638, 2.318, 1.926, 0.261],
          [2.954, 2.141, 1.878, 0.193],
          [3.287, 2.005, 1.733, 0.169],
          [3.603, 1.936, 1.761, 0.247],
          [3.711, 1.902, 1.819, 0.183],
        ],
        shade('#574031', '#BE8B4B', '#D7B473', 63, 116),
      ),
    );
    b.muzzle = [3.79, 1.908];
    b.part('tail', 'torso', [-1.131, 2.051, 0], (s) => {
      s.hull(
        [
          [-3.075, 2.116, 1.716, 0.137],
          [-2.381, 2.27, 1.646, 0.209],
          [-1.862, 2.389, 1.661, 0.249],
          [-1.004, 2.591, 1.531, 0.361],
        ],
        skin,
      );
      s.stamp(
        stripe(
          [
            [-3, 1.962],
            [-2.293, 2.049],
            [-1.063, 2.142],
          ],
          [0.019, 0.042, 0.061],
        ),
        band,
      );
      for (let i = 0; i < 6; i++) s.stamp(blot(-1.368 - i * 0.26, 1.916 - 0.01 * i, 0.089 - 0.006 * i), pine);
    });
    b.part('tail2', 'tail', [-2.933, 1.918, 0], (s) =>
      s.hull(
        [
          [-4.552, 1.873, 1.825, 0.01],
          [-4.066, 1.947, 1.768, 0.061],
          [-3.65, 1.994, 1.739, 0.077],
          [-2.837, 2.164, 1.704, 0.155],
        ],
        skin,
      ),
    );
    pawLeg(b, 'front', {
      x: 1.329,
      y: 1.598,
      k: 0.846,
      z: 0.432,
      top: 0.33,
      wide: 0.227,
      arm: 0.142,
      bone: 0.089,
      paw: 0.123,
      toe: 1.218,
      back: 0.248,
      foot: 0.045,
      up: green,
      low: bands(green, '#6C7151', '#524333'),
    });
    toeLeg(b, {
      hip: [-0.332, 2.182, 0.514],
      knee: [0.127, 1.417],
      ankle: [-0.524, 0.564],
      ball: [-0.209, 0.138],
      thigh: 0.501,
      wide: 0.352,
      calf: 0.224,
      shin: 0.134,
      bone: 0.113,
      toe: 0.433,
      tw: 0.076,
      kneePad: green,
      up: bands(green, green, green),
      low: bands(green, green, '#6C7151'),
      foot: '#635342',
      claw: keratin,
    });
  },
};

export const COAST_HERBIVORES = { borealopelta, pachyrhinosaurus, lambeosaurus };
