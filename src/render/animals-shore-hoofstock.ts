// From West African riverbanks to the Rockies.
import { bands, blot, DOE, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';
import { hoofLeg } from './animals-limbs.ts';

const black = '#211E20',
  cream = '#FFF1D2',
  hooves = '#352E2D';
const red_river_hog: RigSpec = {
  size: 0.36,
  len: 1.409,
  young: 0.34,
  female: 0.88,
  plan: {
    walk: 'lateral',
    run: 'bound',
    eat: 'graze',
    headDown: -0.4,
    tail: 'swish',
    tailRun: 0.18,
    sleep: ['side', 'sternal'],
    neckMax: 1.36,
  },
  build(b) {
    const piglet = b.v.young,
      boar = b.v.male && !piglet,
      tag = piglet ? 'stripes' : boar ? 'boar' : 'sow';
    const coat = piglet ? '#B45C31' : '#B93E1A',
      flank = piglet ? '#DC8339' : '#DD6323',
      mane = piglet ? '#F2B352' : '#FFEFDA',
      mask = piglet ? '#874723' : '#4E2924';
    b.part(
      'torso',
      null,
      [0, 0.458, 0],
      (s) => {
        s.hull(
          [
            [-0.526, 0.534, 0.356, 0.107],
            [-0.421, 0.651, 0.262, 0.173],
            [-0.226, 0.704, 0.219, 0.224],
            [0.069, 0.726, 0.194, 0.239],
            [0.261, 0.688, 0.221, 0.207],
            [0.379, 0.577, 0.346, 0.142],
          ],
          shade(coat, flank, coat, 51, 128),
          { seg: 10 },
        );
        s.stamp(
          stripe(
            [
              [-0.492, 0],
              [-0.26, 0],
              [0.064, 0],
              [0.366, 0],
            ],
            [0.006, 0.029, 0.037, 0.029],
          ),
          mane,
          { from: 'top' },
        );
        if (piglet) {
          for (const d of [0.57, 0.444, 0.337])
            s.stamp(
              stripe(
                [
                  [-0.463, d],
                  [-0.285, d + 0.049],
                  [-0.085, d + 0.02],
                  [0.094, d + 0.036],
                  [0.25, d + 0.029],
                ],
                [0.008, 0.016, 0.023, 0.013, 0.01],
              ),
              cream,
            );
          for (let k = 0; k < 6; k++) s.stamp(blot(-0.381 + 0.115 * k, 0.457 + Math.cos(k * 5) * 0.085, 0.021), cream);
        } else
          for (let k = 0; k < 16; k++) {
            const x = 0.324 - 0.049 * k,
              h = 0.671 + 0.037 * Math.cos(x * 5) - 0.21 * x * x;
            s.lock([x, h - 0.027, 0], [x - 0.057, h + 0.062 + 0.014 * Math.sin(73 * k), 0.012 * Math.sin(k)], 0.073, [0, 0, 1], mane, cream);
          }
      },
      { tag },
    );
    b.part(
      'neck',
      'torso',
      [0.239, 0.518, 0],
      (s) => {
        s.limb(
          [
            [0.135, 0.509, 0.192, 0.202],
            [0.271, 0.515, 0.166, 0.179],
            [0.433, 0.484, 0.138, 0.145],
            [0.519, 0.467, 0.131, 0.116],
          ],
          shade(coat, flank, mask),
        );
        for (let i = 0; i < 5; i++)
          s.lock([0.29 + 0.037 * i, 0.645 - i * 0.011, 0], [0.192 + i * 0.05, 0.758 - 0.02 * i, 0.004], 0.066, [0, 0, 1], mane);
      },
      { tag },
    );
    b.part(
      'head',
      'neck',
      [0.421, 0.494, 0],
      (s) => {
        s.hull(
          [
            [0.319, 0.599, 0.36, 0.134],
            [0.462, 0.672, 0.296, 0.18],
            [0.566, 0.601, 0.274, 0.139],
            [0.714, 0.439, 0.246, 0.099],
            [0.811, 0.412, 0.253, 0.079],
          ],
          shade(mask, mask, '#B0694F'),
          { seg: 10 },
        );
        s.stamp(
          [
            [0.359, 0.562],
            [0.478, 0.604],
            [0.596, 0.558],
            [0.65, 0.485],
            [0.605, 0.495],
            [0.525, 0.551],
            [0.464, 0.57],
          ],
          mane,
        );
        s.stamp(
          stripe(
            [
              [0.367, 0.452],
              [0.501, 0.403],
              [0.624, 0.395],
            ],
            [0.004, 0.017, 0.004],
          ),
          mane,
        );
        s.stamp(
          stripe(
            [
              [0.581, 0.334],
              [0.713, 0.301],
              [0.785, 0.297],
            ],
            [0.004, 0.009, 0.003],
          ),
          black,
        );
        s.gaze(0.536, 0.512, 0.023, undefined, DOE);
        for (const d of [-1, 1]) {
          for (let k = 0; k < 6; k++)
            s.lock(
              [0.529 - k * 0.017, 0.419, d * 0.138],
              [0.34 - 0.021 * k, 0.378 + k * 0.019, d * (0.238 - k * 0.007)],
              0.051,
              [0.18, 0.1, d],
              cream,
              '#CCAB8A',
            );
          if (boar) s.stud([0.612, 0.411, 0.101 * d], [0.13, 0.44, d], 0.047, 0.041, '#643528');
          if (!piglet)
            s.tube(
              [
                [0.65, 0.313, d * 0.098],
                [0.705, 0.343, d * 0.141],
                [0.723, 0.392, d * 0.157],
              ],
              [0.029, 0.017, 0],
              cream,
            );
        }
        s.hull(
          [
            [0.78, 0.406, 0.252, 0.078],
            [0.832, 0.421, 0.253, 0.099],
            [0.861, 0.406, 0.268, 0.091],
          ],
          '#5D3731',
        );
        s.stamp(blot(0.706, 0.411, 0.039, 7, 0.12, 1.51, 0.7), boar ? '#5C3730' : mask);
        for (const d of [-1, 1]) s.stud([0.86, 0.34, d * 0.041], [1, -0.04, 0.1 * d], 0.021, 0.013, black);
      },
      { tag },
    );
    b.pair(
      'ear',
      'head',
      [0.433, 0.59, 0.111],
      (s) => {
        s.leaf([0.462, 0.58, 0.117], [0.366, 0.782, 0.226], 0.141, [0.68, 0.17, 0.7], mask, '#C48874', { cup: 0.052, broad: 0.38 });
        s.tube(
          [
            [0.377, 0.757, 0.219],
            [0.331, 0.831, 0.266],
            [0.262, 0.847, 0.294],
          ],
          [0.021, 0.015, 0],
          mask,
          5,
        );
        s.lock([0.36, 0.791, 0.235], [0.231, 0.829, 0.315], 0.027, [0.82, 0.1, 0.55], cream);
      },
      { chiral: true, tag },
    );
    b.part(
      'tail',
      'torso',
      [-0.435, 0.557, 0],
      (s) =>
        s.limb(
          [
            [-0.407, 0.558, 0.027],
            [-0.565, 0.489, 0.013],
            [-0.65, 0.321, 0.012],
            [-0.7, 0.276, 0.032],
            [-0.747, 0.177, 0.006],
          ],
          bands(coat, coat, mask, black),
        ),
      { tag },
    );
    const lower = bands(mask, mask, mask, hooves);
    hoofLeg(b, 'front', {
      x: 0.243,
      y: 0.439,
      k: 0.201,
      z: 0.117,
      top: 0.129,
      arm: 0.069,
      bone: 0.036,
      hoof: 0.051,
      up: shade(coat, flank, mask),
      low: lower,
      tag,
    });
    hoofLeg(b, 'hind', {
      x: -0.317,
      y: 0.483,
      k: 0.218,
      z: 0.124,
      top: 0.164,
      arm: 0.078,
      bone: 0.039,
      hoof: 0.052,
      up: shade(coat, flank, coat),
      low: lower,
      back: 0.094,
      foot: -0.047,
      tag,
    });
    b.muzzle = [0.849, 0.273];
  },
};

const dromedary: RigSpec = {
  size: 0.77,
  len: 2.94,
  young: 0.38,
  female: 0.91,
  plan: {
    walk: 'pacing',
    run: 'pacing',
    sleep: ['sternal', 'side'],
    tail: 'swish',
    tailRun: 0.26,
    walkNeck: -0.125,
    runNeck: -0.26,
    neckW: [0.67, 0.33],
    neckMax: 2.19,
    headDown: -0.6,
    stoop: [0.31, 0.09],
    drink: 'splay',
    eat: 'browse',
    browse: 0.51,
    heave: 0.053,
  },
  build(b) {
    const bull = b.v.male && !b.v.young,
      tag = b.v.young ? 'calf' : bull ? 'bull' : 'cow',
      hump = b.v.young ? 0.168 : 0.468;
    const flank = bull ? '#C68B53' : '#DEA96A',
      back = bull ? '#995D32' : '#B27946',
      pale = '#ECC893',
      neck = shade(back, flank, pale, 42, 127);
    b.part(
      'torso',
      null,
      [0, 1.34, 0],
      (s) => {
        s.hull(
          [
            [-0.986, 1.464, 1.09, 0.167],
            [-0.759, 1.729, 0.924, 0.315],
            [-0.544, 1.784, 0.857, 0.364],
            [-0.297, 1.784 + 0.63 * hump, 0.792, 0.408],
            [-0.121, 1.81 + hump, 0.779, 0.425],
            [0.021, 1.804 + 0.78 * hump, 0.745, 0.427],
            [0.263, 1.746 + 0.18 * hump, 0.728, 0.402],
            [0.56, 1.732, 0.847, 0.36],
            [0.789, 1.542, 0.943, 0.269],
            [0.867, 1.298, 1.064, 0.139],
          ],
          shade(back, flank, pale, 38, 132),
          { seg: 10 },
        );
        if (!b.v.young)
          for (let k = 0; k < 13; k++) {
            const x = k * 0.043 - 0.36,
              h = 1.76 + hump * (1 - 6.41 * (x + 0.134) ** 2);
            s.lock(
              [x, h - 0.139, 0.021 * Math.sin(k)],
              [x - 0.032, h + 0.047 + 0.019 * Math.cos(3.7 * k), 0.052 * Math.sin(2 * k)],
              0.068,
              [0, 0, 1],
              back,
              flank,
            );
          }
      },
      { tag },
    );
    b.part(
      'neck',
      'torso',
      [0.587, 1.271, 0],
      (s) => {
        s.limb(
          [
            [0.395, 1.283, 0.379, 0.304],
            [0.76, 1.331, 0.329, 0.23],
            [0.962, 1.394, 0.276, 0.174],
            [1.106, 1.597, 0.212, 0.16],
          ],
          neck,
          { seg: 9 },
        );
        if (bull)
          for (let k = 0; k < 11; k++) {
            const x = 0.608 + 0.046 * k,
              y = 1.02 + 0.42 * (x - 0.71);
            s.lock(
              [x, y, 0.023 * Math.sin(k)],
              [x - 0.016, y - 0.192 + 0.047 * Math.sin(k * 9), 0.099 * Math.cos(k)],
              0.099,
              [0, 0, 1],
              back,
              flank,
            );
          }
      },
      { tag },
    );
    b.part(
      'neck2',
      'neck',
      [1.066, 1.53, 0],
      (s) => {
        s.limb(
          [
            [1.007, 1.436, 0.24, 0.153],
            [1.121, 1.642, 0.187, 0.146],
            [1.191, 1.943, 0.151, 0.132],
            [1.271, 2.148, 0.155, 0.13],
            [1.406, 2.234, 0.13, 0.111],
          ],
          neck,
          { seg: 8 },
        );
        if (bull)
          for (let k = 0; k < 8; k++)
            s.lock([0.941 + 0.036 * k, 1.68 + k * 0.067, 0], [0.822 + 0.028 * k, 1.546 + 0.077 * k, 0], 0.124, [0, 0, 1], back);
      },
      { tag },
    );
    b.part(
      'head',
      'neck2',
      [1.335, 2.231, 0],
      (s) => {
        s.hull(
          [
            [1.209, 2.308, 2.131, 0.091],
            [1.374, 2.405, 2.056, 0.158],
            [1.502, 2.353, 2.026, 0.152],
            [1.689, 2.261, 2.054, 0.107],
            [1.802, 2.228, 2.056, 0.109],
            [1.864, 2.214, 2.108, 0.079],
          ],
          shade(flank, '#DDB17E', pale),
          { seg: 9 },
        );
        s.stamp(
          [
            [1.36, 2.29],
            [1.414, 2.316],
            [1.524, 2.343],
            [1.619, 2.293],
            [1.513, 2.306],
            [1.429, 2.295],
          ],
          pale,
        );
        s.stamp(blot(1.501, 2.256, 0.051, 9, 0.06, 1.34, 0.87), back);
        s.stamp(
          stripe(
            [
              [1.428, 2.267],
              [1.488, 2.301],
              [1.569, 2.302],
            ],
            [0.004, 0.012, 0.004],
          ),
          '#56341F',
        );
        s.gaze(1.507, 2.264, 0.032, undefined, DOE);
        s.stamp(blot(1.797, 2.183, 0.027, 7, 0.12, 1.61, 0.72), '#573722');
        s.stamp(
          stripe(
            [
              [1.64, 2.115],
              [1.735, 2.091],
              [1.82, 2.107],
              [1.864, 2.098],
            ],
            [0.004, 0.009, 0.011, 0.006],
          ),
          '#5C3726',
        );
        s.stamp(
          stripe(
            [
              [0, 2.186],
              [0, 2.139],
              [0, 2.095],
            ],
            [0.003, 0.01, 0.006],
          ),
          '#714329',
          { from: 'front' },
        );
        for (let i = 0; i < 10; i++)
          s.lock(
            [1.331 + 0.02 * i, 2.363, 0.042 * Math.sin(i)],
            [1.25 + 0.024 * i, 2.448 + 0.027 * Math.cos(3 * i), 0.065 * Math.sin(i)],
            0.078,
            [0.1, 0.02, 1],
            back,
            flank,
          );
      },
      { tag },
    );
    b.pair(
      'ear',
      'head',
      [1.323, 2.299, 0.094],
      (s) => s.leaf([1.343, 2.295, 0.094], [1.219, 2.431, 0.19], 0.116, [0.92, 0.13, 0.42], flank, '#9F684B', { cup: 0.034, broad: 0.55 }),
      { chiral: true, tag },
    );
    b.part(
      'tail',
      'torso',
      [-0.861, 1.499, 0],
      (s) =>
        s.limb(
          [
            [-0.826, 1.509, 0.074],
            [-1.037, 1.323, 0.042],
            [-1.099, 0.965, 0.045],
            [-1.126, 0.798, 0.088],
            [-1.152, 0.633, 0.02],
          ],
          bands(flank, flank, back, '#593825'),
        ),
      { tag },
    );
    const leg = bands(flank, pale, flank, flank);
    hoofLeg(b, 'front', {
      x: 0.569,
      y: 1.201,
      k: 0.557,
      z: 0.2,
      top: 0.206,
      arm: 0.092,
      bone: 0.049,
      hoof: 0.113,
      up: neck,
      low: leg,
      nails: '#72523B',
      tag,
    });
    hoofLeg(b, 'hind', {
      x: -0.625,
      y: 1.348,
      k: 0.601,
      z: 0.218,
      top: 0.279,
      arm: 0.112,
      bone: 0.056,
      hoof: 0.124,
      up: neck,
      low: leg,
      back: 0.18,
      foot: -0.075,
      nails: '#72523B',
      tag,
    });
    b.muzzle = [1.862, 2.104];
  },
};

function horns(s: Shape, sable: boolean, bull: boolean) {
  const length = sable ? (bull ? 0.78 : 0.58) : bull ? 0.277 : 0.23;
  for (const d of [-1, 1]) {
    const pole = (t: number): V3 => {
      const a = t * 1.51;
      return sable
        ? [
            0.546 - length * (0.04 * t + 0.843 * (1 - Math.cos(a))),
            1.213 + length * (0.708 * Math.sin(a) - 0.051 * t),
            d * (0.061 + 0.162 * t),
          ]
        : [0.537 - length * (0.067 * t + 0.543 * t * t), 1.187 + length * t, d * (0.068 + 0.031 * t)];
    };
    const radius = (t: number) => (sable ? (bull ? 0.046 : 0.036) : 0.028) * (1 - 0.61 * t - 0.374 * t * t);
    const steps = sable ? 11 : 6,
      times = Array.from({ length: steps + 1 }, (_, k) => k / steps);
    s.tube(times.map(pole), times.map(radius), sable ? '#3E3330' : black, 7);
    if (sable && s.fine)
      for (let i = 0; i < 10; i++) {
        const t = 0.081 + 0.063 * i;
        s.tube([pole(t), pole(t + 0.022)], [radius(t) * 1.074, radius(t + 0.022) * 1.03], '#796458', 6);
      }
  }
}

function mountain(sable: boolean): RigSpec {
  return {
    size: sable ? 0.58 : 0.39,
    len: 1.439,
    young: 0.41,
    female: sable ? 0.92 : 0.82,
    plan: {
      walk: 'lateral',
      run: sable ? 'gallop' : 'bound',
      eat: 'graze',
      drink: 'splay',
      sleep: ['sternal', 'side'],
      stoop: [0.28, 0],
      neckMax: 2.03,
      walkNeck: -0.19,
      runNeck: -0.43,
      headDown: -0.72,
      tail: 'swish',
      tailRun: 0.57,
    },
    build(b) {
      const young = b.v.young,
        bull = b.v.male && !young,
        tag = young ? 'calf' : bull ? 'bull' : 'doe';
      const coat = sable ? (bull ? '#2C2121' : young ? '#CC7F3F' : '#914324') : '#F4EAD3';
      const flank = sable ? (bull ? '#42302C' : young ? '#DE9C56' : '#B36230') : '#EADFC5';
      const beard = sable ? '#251B1B' : '#FFF7E1',
        pale = sable ? '#FFF3DF' : '#D4BE99',
        dark = sable ? '#342523' : '#AB9572';
      const layer = shade(coat, flank, pale, 52, sable ? 116 : 132);
      b.part(
        'torso',
        null,
        [0, 0.727, 0],
        (s) => {
          s.hull(
            [
              [-0.534, 0.749, 0.615, 0.087],
              [-0.43, 0.854, 0.543, 0.153],
              [-0.23, 0.893, 0.492, 0.192],
              [-0.026, 0.902, 0.455, 0.208],
              [0.187, sable ? 0.944 : 1.017, 0.439, 0.194],
              [0.315, sable ? 0.946 : 0.987, 0.478, 0.167],
              [0.429, 0.828, 0.627, 0.095],
            ],
            layer,
            { seg: 10 },
          );
          if (sable) {
            s.stamp(
              [
                [-0.525, 0.779],
                [-0.491, 0.712],
                [-0.432, 0.655],
                [-0.404, 0.56],
                [-0.508, 0.587],
              ],
              pale,
            );
            s.stamp(
              [
                [-0.264, 0.547],
                [0.103, 0.555],
                [0.259, 0.538],
                [0.21, 0.394],
                [-0.244, 0.395],
              ],
              pale,
            );
          } else {
            for (let i = 0; i < 14; i++)
              for (const d of [-1, 1]) {
                const x = -0.411 + 0.054 * i,
                  h = 0.496 + 0.039 * Math.cos(i * 3.86) + 0.121 * Math.abs(x);
                s.lock(
                  [x, 0.674 + 0.049 * Math.sin(8 * i), d * (0.144 + 0.048 * Math.cos(x * 6))],
                  [x - 0.053 + 0.031 * Math.sin(i * 5.78), h - 0.141, d * (0.129 + 0.047 * Math.cos(x * 5))],
                  0.131,
                  [0.105, 0.1, d],
                  flank,
                  i % 2 ? cream : flank,
                );
              }
          }
        },
        { tag },
      );
      b.part(
        'neck',
        'torso',
        [0.293, 0.791, 0],
        (s) => {
          const z = sable ? 0.89 : 1;
          s.limb(
            [
              [0.221, 0.721, 0.217, 0.169],
              [0.35, 0.829, 0.196 * z, 0.139],
              [0.419, 0.981, 0.159 * z, 0.111],
              [0.497, 1.109, 0.114 * z, 0.09],
            ],
            layer,
            { seg: 9 },
          );
          for (let k = 0; k < 12; k++) {
            const x = 0.156 + k * 0.022,
              y = 0.898 + 0.023 * k;
            s.lock([x, y - 0.023, 0], [x - 0.036, y + 0.075 + 0.012 * Math.sin(k * 7), 0.012 * Math.sin(k)], 0.059, [0.16, 0.02, 1], beard);
          }
          for (const d of [-1, 1])
            for (let i = 0; i < 8; i++) {
              const x = 0.418 + 0.016 * i,
                h = 0.68 + i * 0.04;
              s.lock(
                [x, h, 0.096 * d],
                [x - 0.067, h - (sable ? 0.098 : 0.243) + 0.035 * Math.sin(4.7 * i), 0.114 * d],
                0.076,
                [0.44, 0, d],
                flank,
                sable ? beard : cream,
              );
            }
        },
        { tag },
      );
      b.part(
        'head',
        'neck',
        [0.488, 1.106, 0],
        (s) => {
          s.hull(
            [
              [0.405, 1.182, 1.064, 0.073],
              [0.504, 1.249, 1.006, 0.114],
              [0.591, 1.227, 0.97, 0.101],
              [0.725, 1.09, 0.936, 0.066],
              [0.796, 1.026, 0.922, 0.058],
              [0.82, 0.994, 0.945, 0.041],
            ],
            sable ? shade(dark, coat, cream) : layer,
            { seg: 9 },
          );
          if (sable) {
            s.stamp(
              [
                [0.462, 1.106],
                [0.537, 1.159],
                [0.646, 1.096],
                [0.695, 1.069],
                [0.638, 0.998],
                [0.599, 1.027],
                [0.561, 1.072],
                [0.485, 1.057],
              ],
              cream,
            );
            s.stamp(
              stripe(
                [
                  [0.49, 1.165],
                  [0.567, 1.181],
                  [0.65, 1.157],
                  [0.728, 1.061],
                  [0.756, 0.984],
                ],
                [0.003, 0.027, 0.019, 0.017, 0.008],
              ),
              cream,
            );
            s.stamp(
              stripe(
                [
                  [0.459, 1.082],
                  [0.564, 1.123],
                  [0.656, 1.076],
                  [0.746, 0.966],
                ],
                [0.012, 0.029, 0.021, 0.007],
              ),
              dark,
              { lift: 1.23 },
            );
          } else {
            s.stamp(blot(0.571, 1.11, 0.043, 9, 0.16, 1.25, 0.69), pale);
            for (let i = 0; i < 9; i++)
              for (const d of [-1, 1]) {
                const x = 0.633 + 0.013 * i;
                s.lock([x, 0.979, 0.034 * d], [x - 0.09, 0.752 + 0.035 * Math.cos(i * 7.81), 0.041 * d], 0.038, [0.09, 0.05, d], cream, pale);
              }
          }
          s.gaze(0.573, 1.116, 0.023, undefined, sable ? { iris: DOE.iris } : { ...DOE, tilt: -0.35 });
          s.hull(
            [
              [0.766, 1.027, 0.966, 0.049],
              [0.812, 1.013, 0.955, 0.062],
              [0.834, 0.99, 0.954, 0.036],
            ],
            black,
          );
          s.stamp(
            stripe(
              [
                [0.653, 0.985],
                [0.709, 0.966],
                [0.785, 0.948],
              ],
              [0.003, 0.007, 0.004],
            ),
            black,
          );
          if (!young) horns(s, sable, bull);
        },
        { tag },
      );
      b.pair(
        'ear',
        'head',
        [0.489, 1.155, 0.061],
        (s) =>
          s.leaf(
            [0.502, 1.137, 0.068],
            [0.362, 1.207, sable ? 0.252 : 0.189],
            sable ? 0.126 : 0.101,
            [0.82, 0.17, 0.54],
            coat,
            sable ? '#E2C099' : '#B79A84',
            { cup: 0.033, broad: 0.517 },
          ),
        { chiral: true, tag },
      );
      b.part(
        'tail',
        'torso',
        [-0.476, 0.785, 0],
        (s) => {
          if (sable)
            s.limb(
              [
                [-0.435, 0.784, 0.036],
                [-0.528, 0.678, 0.026],
                [-0.587, 0.461, 0.023],
                [-0.603, 0.344, 0.056],
                [-0.634, 0.226, 0.006],
              ],
              bands(coat, coat, dark, black),
            );
          else
            s.limb(
              [
                [-0.461, 0.749, 0.048],
                [-0.548, 0.791, 0.059],
                [-0.601, 0.857, 0.024],
              ],
              flank,
            );
        },
        { tag },
      );
      const thick = sable ? 1 : 1.31,
        sock = sable ? bands(coat, flank, flank, hooves) : bands(flank, flank, pale, black);
      hoofLeg(b, 'front', {
        x: 0.259,
        y: 0.707,
        k: 0.331,
        z: 0.117,
        top: 0.115 * thick,
        arm: 0.055 * thick,
        bone: 0.025 * thick,
        hoof: 0.044 * thick,
        up: layer,
        low: sock,
        plain: sable,
        tag,
      });
      hoofLeg(b, 'hind', {
        x: -0.329,
        y: 0.698,
        k: 0.351,
        z: 0.112,
        top: 0.154 * thick,
        arm: 0.071 * thick,
        bone: 0.026 * thick,
        hoof: 0.046 * thick,
        up: layer,
        low: sock,
        plain: sable,
        back: 0.118,
        foot: -0.041,
        tag,
      });
      b.muzzle = [0.821, 0.943];
    },
  };
}
export const SHORE_HOOFSTOCK = { red_river_hog, dromedary, sable_antelope: mountain(true), mountain_goat: mountain(false) };
