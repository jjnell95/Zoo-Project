// A coiled mollusc, a Cambrian radiodont and a swimming sea scorpion.
// Soft parts, patterns and locomotion are reconstructions.
import { clamp } from '../core/grid.ts';
import { afloat, wing } from './animals-marine.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type V3, type Shape } from './animals-rig.ts';
import { bone, keratin, orbit, side, up } from './animals-paleo.ts';

const tau = Math.PI * 2,
  ink = '#271F25',
  chestnut = '#9E4B29',
  ochre = '#D78B43',
  amber = '#F3B961';

// A continuous logarithmic coil. Each rib crosses the keel, fans out on
// the outside and falls away into the umbilicus on each side. Keep the
// rib profile in the vertices even where the shell is seen edge-on.
function ammoniteShell(s: Shape) {
  const steps = s.fine ? 152 : 60,
    sides = s.fine ? 10 : 8;
  const bands: V3[][][] = [[], [], [], [], [], []];
  let previous: V3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = ((i - steps) * 2.37 * tau) / steps,
      angle = t - 1.277,
      r = 0.655 * Math.exp(0.152 * t);
    const next: V3[] = [];
    for (let j = 0; j < sides; j++) {
      const q = (j / sides) * tau,
        v = Math.cos(q),
        w = Math.sin(q),
        keel = Math.abs(w) < 0.11 && v > 0;
      const rib = s.fine ? 0.045 * Math.cos(16 * t - 1.55 * v) : 0.019;
      const rad = r * (1 + v * (0.486 + rib) + (keel ? 0.014 : 0));
      next.push([-0.134 + rad * Math.cos(angle), 0.129 + rad * Math.sin(angle), r * (0.423 + rib * 1.15) * w]);
    }
    if (i)
      for (let j = 0; j < sides; j++) {
        const u = (j + 1) % sides,
          v = Math.cos(((j + 0.5) * tau) / sides);
        const pigment = i === steps ? 0 : v > 0.939 ? 1 : Math.sin(t * 8 - v * 1.3) > 0.49 ? 2 : v < -0.19 ? 3 : 4;
        bands[pigment].push([previous[j], next[j], next[u], previous[u]]);
      }
    previous = next;
  }
  bands[5].push(previous.reverse());
  const colors = [bone, '#673A29', '#964225', '#9F5632', '#D99149', ink];
  bands.forEach((list, i) => s.face(list, colors[i]));
  for (const d of [-1, 1]) s.stud([-0.134, 0.129, 0.012 * d], [0, 0, d], 0.096, 0.072, '#784029', { sides: 9 });
}

const asteroceras: RigSpec = {
  size: 0.16,
  len: 2.096,
  young: 0.368,
  sitter: (c) => {
    c.mv = 1;
    c.phase = 0.24;
  },
  plan: afloat(
    { axis: 'none', stride: 0.483, idle: 0.347, limber: 0.131 },
    {
      look: 0.294,
      pose(j, c) {
        const q = tau * c.phase,
          jet = (c.power ?? 1) * (0.36 + 0.64 * c.mv) * (1 - c.dry),
          k = 1 - c.p.still;
        j.rz[0] = 0.364 * j.rz[0] + 0.071 * Math.sin(q - 0.861) * jet;
        j.rx[0] *= 0.67;
        const h = j.at('head'),
          siphon = j.at('siphon');
        j.ox[h] = -0.046 * (1 - jet) - 0.103 * c.p.still;
        j.sy[siphon] = 0.77 + 0.25 * Math.sin(q + 0.713) * jet;
        j.sz[siphon] = 0.86 + 0.19 * Math.sin(q + 0.638) * jet;
        for (let i = 0; i < 5; i++) {
          const t = q - 0.31 * i,
            bend = 0.082 * Math.sin(c.t * 1.763 + i) + 0.139 * k * Math.sin(t);
          wing(
            j,
            'arm' + i,
            bend,
            0.173 * Math.cos(t + 0.731),
            -0.171 * (2 - i) * k - 0.114 * jet * Math.cos(t),
            0.096 * Math.cos(t + 0.193),
            0.132 * k * Math.cos(t - 0.179),
          );
        }
      },
    },
  ),
  build(b) {
    b.part('torso', null, [0, 0, 0], ammoniteShell);
    b.part('head', 'torso', [0.069, -0.431, 0], (s) => {
      s.hull(
        [
          [-0.097, -0.293, -0.735, 0.143],
          [0.16, -0.186, -0.792, 0.283],
          [0.351, -0.162, -0.664, 0.266],
          [0.493, -0.148, -0.564, 0.24],
          [0.621, -0.253, -0.478, 0.15],
        ],
        shade('#543836', '#914336', '#F2B873', 48, 128),
      );
      s.stamp(
        stripe(
          [
            [0.118, -0.488],
            [0.366, -0.418],
            [0.561, -0.334],
          ],
          [0.031, 0.078, 0.017],
        ),
        '#542C2C',
      );
      s.limb(
        [
          [0.116, -0.246, 0.039, 0.176],
          [0.349, -0.176, 0.091, 0.222],
          [0.526, -0.151, 0.056, 0.149],
          [0.639, -0.233, 0.026, 0.118],
        ],
        shade('#BC6C31', ochre, '#A85428'),
        { seg: 7 },
      );
      orbit(s, 0.428, -0.371, 0.063, amber);
      for (let i = 0; i < 6; i++) s.stamp(blot(0.211 + i * 0.051, -0.292 + 0.046 * Math.sin(i * 1.247), 0.016, 6, 0.117), bone);
    });
    b.part('siphon', 'head', [0.219, -0.535, 0], (s) =>
      s.limb(
        [
          [0.109, -0.507, 0.081],
          [0.214, -0.624, 0.109],
          [0.073, -0.749, 0.079],
          [-0.018, -0.753, 0.064],
        ],
        bands(chestnut, ochre, bone),
        { seg: 6 },
      ),
    );
    for (let i = 0; i < 5; i++) {
      const x = 0.487 + 0.039 * Math.sin(i * 0.814),
        y = -0.244 - 0.068 * i,
        z = 0.081 + 0.051 * Math.cos(i * 1.739);
      b.pair(
        'arm' + i,
        'head',
        [x, y, z],
        (s) => {
          const l = 0.391 + 0.148 * Math.cos(i * 2.43),
            k = 0.077 * (2 - i),
            d = 0.201 + 0.112 * Math.sin(i * 1.263);
          s.tube(
            [
              [x, y, z],
              [0.723, y + k * 0.419, d],
              [0.651 + l * 0.59, y + k, d + 0.091],
              [0.629 + l * 0.86, y + k * 0.801 + 0.036 * Math.sin(2 * i), d + 0.021],
              [0.691 + l, y + k * 0.363 + 0.051 * Math.sin(2 * i), d - 0.079],
            ],
            [0.046, 0.036, 0.024, 0.013, 0.002],
            i % 2 ? '#D7834A' : '#B65F39',
            4,
          );
        },
        { chiral: true },
      );
    }
    b.muzzle = [0.636, -0.368];
  },
};

// The paired lateral lobes overlap like shingles. A wave passes from the
// head towards the tail fan on both sides. The grasping appendages close
// towards the oral cone when the animal feeds.
const anomalocaris: RigSpec = {
  size: 0.22,
  len: 3.682,
  young: 0.396,
  sitter: (c) => {
    c.phase = 0.179;
    c.mv = 1;
    c.p.roll = 0.57;
  },
  plan: afloat(
    { axis: 'none', stride: 0.521, idle: 0.495, limber: 0.337 },
    {
      look: 0.337,
      pose(j, c) {
        const k = (0.314 + 0.686 * c.mv) * (1 - 0.913 * c.dry) * (1 - 0.69 * c.p.still) * (c.power ?? 1);
        const turn = clamp(c.turn * 0.286, -0.38, 0.38),
          B = c.phase * tau;
        for (let i = 0; i < 6; i++) {
          const t = B - i * 1.036,
            wave = 0.462 * k * Math.sin(t);
          wing(j, 'lobe' + i, wave - turn * 0.384, 0.187 * k * Math.cos(t), 0.152 * k * Math.cos(t - 0.27), wave + turn * 0.384);
        }
        const eating = c.act === 'eat' || c.act === 'enrich',
          fold = eating ? 0.5 + 0.35 * Math.sin(c.t * 3.72) : 0;
        wing(j, 'arm', -0.061, -0.123 * fold, 0.233 * fold + 0.098 * Math.sin(B - 0.872) * k);
        j.oy[0] += 0.017 * k * Math.sin(B - 0.414);
      },
    },
  ),
  build(b) {
    const slate = '#2A4855',
      blue = '#326675',
      reef = '#53928A',
      tail = '#F4B66A',
      soft = '#D47841';
    b.part('torso', null, [0, 0, 0], (s) => {
      s.hull(
        [
          [-1.354, 0.034, -0.011, 0.042],
          [-1.109, 0.119, -0.099, 0.194],
          [-0.654, 0.184, -0.122, 0.259],
          [-0.01, 0.234, -0.171, 0.329],
          [0.491, 0.249, -0.173, 0.351],
          [0.983, 0.217, -0.148, 0.302],
          [1.171, 0.117, -0.085, 0.171],
        ],
        shade(slate, blue, reef, 62, 119),
        { seg: 9, soft: 11 },
      );
      for (let i = 0; i < 11; i++) {
        const x = -1.043 + i * 0.184,
          w = 0.187 + 0.097 * Math.cos((x - 0.48) * 1.434) + 0.042;
        s.stamp(
          stripe(
            [
              [x - 0.049, -w],
              [x + 0.038, -0.027],
              [x + 0.04, 0.017],
              [x - 0.049, w],
            ],
            [0.016, 0.032, 0.026, 0.013],
          ),
          reef,
          { from: 'top', min: 0.31 },
        );
      }
      for (let d = -1; d <= 1; d += 2)
        for (let i = 0; i < 3; i++) {
          const x = -0.886 - i * 0.153,
            z = (0.692 - i * 0.146) * d;
          s.foil(
            [
              [[x + 0.161, 0, d * 0.047], [x - 0.223, -0.011, d * 0.056], 0.067],
              [[x - 0.143, 0.032, z * 0.718], [x - 0.494, 0.012, z * 0.726], 0.036],
              [[x - 0.521, 0.098 - i * 0.031, z], [x - 0.604, 0.053 - i * 0.031, z * 0.96], 0.006],
            ],
            up,
            [blue, reef],
            [reef, tail],
          );
        }
    });
    b.part('head', 'torso', [0.984, 0.024, 0], (s) => {
      s.hull(
        [
          [0.848, 0.203, -0.096, 0.226],
          [1.127, 0.243, -0.162, 0.33],
          [1.346, 0.184, -0.148, 0.281],
          [1.477, 0.11, -0.119, 0.187],
          [1.537, 0.051, -0.014, 0.092],
        ],
        shade(slate, reef, soft),
      );
      for (const d of [-1, 1]) {
        s.limb(
          [
            [1.107, 0.105, 0.079],
            [1.278, 0.192, 0.087],
            [1.421, 0.21, 0.123],
            [1.506, 0.196, 0.046],
          ],
          bands(blue, reef, ink),
          { z: [0.186 * d, 0.349 * d, 0.427 * d, 0.427 * d], seg: 7 },
        );
      }
      // Both compound eyes sit on stout stalks outside the carapace.
      s.eye(1.412, 0.207, 0.521, 0.064, '#835134').eye(1.418, 0.213, 0.529, 0.054, '#17252C');
      s.limb(
        [
          [1.207, -0.066, 0.163, 0.167],
          [1.209, -0.156, 0.176, 0.163],
          [1.213, -0.208, 0.144, 0.157],
        ],
        bands(soft, ink),
        { seg: 10 },
      );
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12;
        s.stud([1.209 + 0.139 * Math.cos(a), -0.186, 0.134 * Math.sin(a)], [-Math.cos(a), -0.613, -Math.sin(a)], 0.027, 0.082, tail);
      }
    });
    b.pair(
      'arm',
      'head',
      [1.34, -0.071, 0.139],
      (s) => {
        s.limb(
          [
            [1.287, -0.036, 0.071],
            [1.451, -0.114, 0.103],
            [1.673, -0.168, 0.091],
            [1.801, -0.296, 0.079],
            [1.813, -0.439, 0.068],
            [1.689, -0.547, 0.059],
            [1.523, -0.586, 0.039],
            [1.413, -0.551, 0.009],
          ],
          bands(chestnut, soft, ochre, ochre, soft, chestnut, ink),
          { seg: 6, z: [0.149, 0.184, 0.253, 0.266, 0.267, 0.243, 0.202, 0.163] },
        );
        for (let i = 0; i < 9; i++) {
          const a = -1.186 + i * 0.364,
            p = Math.cos(a),
            q = Math.sin(a);
          s.stud([1.583 + p * 0.216, -0.353 + q * 0.206, 0.228], [-p, -q, -0.046], 0.041, 0.122, tail, { sides: 5 });
          s.stud([1.583 + p * 0.224, -0.353 - q * 0.216, 0.239], [p, -q, 0.127], 0.026, 0.061, chestnut, { sides: 5 });
        }
      },
      { chiral: true },
    );
    b.muzzle = [1.524, -0.096];
    for (let i = 0; i < 6; i++) {
      const x = 0.963 - 0.338 * i,
        z = 0.238 - 0.032 * Math.max(0, i - 2);
      b.pair(
        'lobe' + i,
        'torso',
        [x, -0.037, z],
        (s) => {
          for (let m = 0; m < (i === 5 ? 3 : 2); m++) {
            const a = x - m * 0.153,
              r = 0.508 + 0.234 * Math.sin((i + m * 0.52) * 0.609 + 0.334) - 0.056 * i;
            s.foil(
              [
                [[a + 0.123, 0, z - 0.164], [a - 0.148, -0.037, z - 0.131], 0.051],
                [[a - 0.053, -0.043, z + r * 0.652], [a - 0.464, -0.065, z + r * 0.583], 0.047],
                [[a - 0.464, -0.104, z + r], [a - 0.551, -0.113, z + r * 0.917], 0.004],
              ],
              up,
              [m ? reef : blue, m === 2 ? reef : soft],
              [reef, tail],
            );
          }
        },
        { chiral: true },
      );
    }
  },
};

// A broad prosoma, twelve visible tergites and the pointed telson. On the
// bottom four pairs of walking legs take alternating steps. Afloat they
// trail behind the rear pair of paddle-shaped swimming appendages.
const eurypterus: RigSpec = {
  size: 0.15,
  len: 3.458,
  young: 0.377,
  sitter: (c) => {
    c.phase = 0.399;
    c.mv = 1;
    c.p.roll = 0.664;
  },
  plan: afloat(
    { axis: 'none', stride: 0.364, idle: 0.231, limber: 0.729 },
    {
      look: 0.219,
      pose(j, c) {
        const B = c.phase * tau,
          active = (1 - c.p.still) * (1 - c.dry);
        const wet = c.p.fan * active,
          k = c.mv * active;
        const pull = wet * (0.28 + 0.72 * c.mv) * (c.power ?? 1);
        wing(j, 'paddle', 0.221 * pull * Math.cos(B), -0.193 + 0.472 * pull * Math.sin(B), -0.339 * pull * Math.cos(B));
        wing(j, 'blade', -0.12 * pull * Math.cos(B), -0.173 + 0.254 * pull * Math.sin(B - 0.591), 0.326 * pull * Math.sin(B));
        for (let i = 0; i < 3; i++) {
          const q = B + i * 2.693,
            rise = Math.sin(q) * k,
            step = 0.39 * Math.cos(q) * k * (1 - wet);
          wing(
            j,
            'foot' + i,
            -0.128 * wet + 0.29 * Math.max(0, rise),
            -0.308 * wet + step,
            0,
            -0.128 * wet + 0.29 * Math.max(0, -rise),
            -0.308 * wet - step,
          );
        }
        const eat = c.act === 'eat' ? 1 : 0;
        wing(j, 'claw', 0.129 * eat * Math.cos(c.t * 4.1), 0.257 * eat * Math.sin(c.t * 4.1), 0.153 * eat);
        for (let i = 0; i < j.rig.tail.length; i++) {
          const n = j.rig.tail[i];
          j.ry[n] += 0.137 * Math.sin(B - 0.68 * i) * k;
          j.rz[n] -= 0.082 * wet * Math.sin(B - 0.82 * i);
        }
        j.oy[0] -= 0.207 * wet;
      },
    },
  ),
  build(b) {
    const back = '#502826',
      red = '#943D25',
      bright = '#D37637',
      brown = '#A25331',
      sand = '#CD9458',
      body = shade(back, red, sand, 51, 116);
    // Overlap the tergites by a narrow lip, wider at the thorax.
    function tergite(s: Shape, x: number, w: number, h: number, step: number, level: number) {
      s.hull(
        [
          [x - step * 0.59, level + 0.79 * h, level - 0.51 * h, w * 0.794],
          [x - step * 0.421, level + h, level - h * 0.89, w],
          [x + step * 0.354, level + 0.949 * h, level - 0.95 * h, w * 0.971],
          [x + step * 0.588, level + 0.746 * h, level - 0.69 * h, w * 0.849],
        ],
        shade(red, brown, sand, 44, 119),
        { seg: 5 },
      );
      s.stamp(
        stripe(
          [
            [x - step * 0.36, -w * 0.89],
            [x - step * 0.446, 0],
            [x - step * 0.36, w * 0.89],
          ],
          [0.012, 0.025, 0.012],
        ),
        back,
        { from: 'top', min: 0.394, last: true, eps: 0.004 },
      );
    }
    b.part('torso', null, [0, 0, 0], (s) => {
      for (let i = 0; i < 5; i++) tergite(s, 0.731 - i * 0.181, 0.383 + 0.049 * Math.sin(0.897 * i), 0.171, 0.185, 0.236);
    });
    b.part('head', 'torso', [0.779, 0.258, 0], (s) => {
      s.hull(
        [
          [0.682, 0.347, 0.135, 0.281],
          [0.842, 0.476, 0.076, 0.437],
          [1.091, 0.507, 0.116, 0.498],
          [1.322, 0.442, 0.148, 0.426],
          [1.455, 0.352, 0.169, 0.312],
          [1.514, 0.243, 0.181, 0.149],
        ],
        shade('#77382A', red, sand, 48, 122),
        { seg: 10 },
      );
      s.stamp(
        stripe(
          [
            [1.181, -0.391],
            [1.386, -0.162],
            [1.417, 0.076],
            [1.196, 0.406],
          ],
          [0.016, 0.031, 0.032, 0.016],
        ),
        bright,
        { from: 'top' },
      );
      for (const d of [-1, 1]) {
        s.limb(
          [
            [0.976, 0.434, 0.052, 0.064],
            [1.064, 0.474, 0.067, 0.079],
            [1.165, 0.432, 0.043, 0.061],
          ],
          ink,
          { z: d * 0.248, seg: 6 },
        );
        s.stud([1.102, 0.523, d * 0.249], up, 0.021, 0.018, bone, { sides: 6 });
      }
      s.stamp(blot(1.098, 0, 0.057, 7, 0.061), bright, { from: 'top' });
    });
    b.muzzle = [1.513, 0.205];
    b.pair(
      'claw',
      'head',
      [1.341, 0.164, 0.086],
      (s) => {
        s.limb(
          [
            [1.318, 0.219, 0.055],
            [1.549, 0.151, 0.066],
            [1.652, 0.122, 0.032],
          ],
          bands(brown, ochre),
          { z: [0.052, 0.153, 0.141], seg: 4 },
        );
        for (const d of [-1, 1]) s.stud([1.606, 0.123, 0.147 + d * 0.02], [1, -0.32, d * 0.266], 0.026, 0.137, keratin);
      },
      { chiral: true },
    );
    for (let i = 0; i < 3; i++) {
      const x = 1.246 - i * 0.191,
        z = 0.267,
        reach = 0.39 + 0.121 * i;
      b.pair(
        'foot' + i,
        'head',
        [x, 0.174, z],
        (s) => {
          for (let m = 0; m < (i === 0 ? 2 : 1); m++) {
            const dx = 0.342 - 0.228 * i + m * 0.161,
              dz = reach - m * 0.079;
            s.limb(
              [
                [x, 0.166, 0.055],
                [x + dx * 0.39, 0.201, 0.064],
                [x + dx * 0.691, 0.23, 0.047],
                [x + dx * 0.879, 0.108, 0.041],
                [x + dx, -0.067, 0.016],
              ],
              bands(brown, bright, red, back),
              { z: [z, z + 0.17, z + dz * 0.661, z + dz * 0.929, z + dz], seg: 4 },
            );
            for (const u of [0.72, 0.897]) s.stud([x + dx * u, 0.137 + (1 - u) * 0.191, z + dz * u], [1, -1, 0.2], 0.021, 0.092, ochre);
          }
        },
        { chiral: true },
      );
    }
    b.pair(
      'paddle',
      'torso',
      [0.671, 0.166, 0.301],
      (s) => {
        s.limb(
          [
            [0.744, 0.194, 0.081],
            [0.591, 0.123, 0.104],
            [0.381, 0.133, 0.097],
            [0.193, 0.156, 0.066],
          ],
          bands(brown, bright, red),
          { z: [0.173, 0.511, 0.691, 0.794], seg: 6 },
        );
      },
      { chiral: true },
    );
    b.pair(
      'blade',
      'paddle',
      [0.266, 0.143, 0.736],
      (s) => {
        s.foil(
          [
            [[0.377, 0.18, 0.731], [0.182, 0.151, 0.649], 0.061],
            [[0.097, 0.15, 1.024], [-0.179, 0.118, 0.816], 0.058],
            [[-0.259, 0.119, 1.208], [-0.416, 0.111, 1.043], 0.044],
            [[-0.493, 0.096, 1.235], [-0.544, 0.084, 1.183], 0.009],
          ],
          up,
          [bright, red, back],
          [sand, brown, back],
        );
      },
      { chiral: true },
    );
    b.part('tail', 'torso', [-0.061, 0.226, 0], (s) => {
      for (let i = 0; i < 3; i++) tergite(s, -0.168 - i * 0.174, 0.354 - i * 0.057, 0.156 - i * 0.011, 0.184, 0.227 - i * 0.017);
    });
    b.part('tail2', 'tail', [-0.537, 0.199, 0], (s) => {
      for (let i = 0; i < 4; i++) tergite(s, -0.656 - i * 0.151, 0.225 - i * 0.036, 0.13 - i * 0.013, 0.154, 0.194 - i * 0.019);
      s.hull(
        [
          [-1.714, 0.09, 0.075, 0.004],
          [-1.389, 0.152, 0.054, 0.092],
          [-1.224, 0.186, 0.06, 0.117],
          [-1.093, 0.203, 0.086, 0.079],
        ],
        body,
        { seg: 6 },
      );
    });
  },
};

export const COAST_INVERTEBRATES = { asteroceras, anomalocaris, eurypterus };
