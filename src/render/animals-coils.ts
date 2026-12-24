import { afloat, wing } from './animals-marine.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Slice, type V3 } from './animals-rig.ts';

const tau = Math.PI * 2,
  black = '#171C1C',
  side: V3 = [0, 0, 1],
  ivory = '#F0E8B7';
const moray: RigSpec = {
  size: 0.58,
  len: 2.461,
  young: 0.434,
  sitter(c) {
    c.mv = 0.819;
    c.phase = 0.12;
    c.p.roll = 0.28;
  },
  plan: afloat(
    { axis: 'none', stride: 0.526, idle: 0.145, limber: 0.75 },
    {
      pose(j, c) {
        const phase = tau * c.phase,
          k = (0.221 + 0.46 * c.mv) * (1 - 0.64 * c.p.still) * (1 - c.dry);
        const tangent = (i: number) => k * Math.sin(phase + 0.881 * i);
        j.ry[0] += tangent(0);
        j.rz[0] *= 0.71;
        for (let i = 0; i < j.rig.tail.length; i++) j.ry[j.rig.tail[i]] += tangent(-i - 1) - tangent(-i);
        for (let i = 0; i < j.rig.neck.length; i++) {
          j.ry[j.rig.neck[i]] += tangent(i + 1) - tangent(i);
          j.rz[j.rig.neck[i]] += (i === 0 ? 0.17 : -0.09) * (1 - c.mv);
        }
        j.ry[j.rig.head] -= 0.48 * tangent(2);
        j.rz[j.rig.jaw] = -0.056 - (0.26 + 0.06 * c.mv) * (0.5 + 0.5 * Math.cos(c.t * 3.53 + c.seed * 11)) - 0.31 * c.p.jaw;
      },
    },
  ),
  build(b) {
    const back = '#627322',
      body = '#98AB2D',
      chin = '#CBD879',
      rim = '#B7BF37',
      skin = shade(back, body, chin, 45, 111);
    // Dorsal fin runs over a sinuous back to the narrow tip.
    for (const i of [0, 1, 2, -1, -2, -3, -4, -5, -6]) {
      const id = (k: number) => (k === 0 ? 'torso' : k > 0 ? 'neck' + k : 'tail' + -k);
      const x = 0.029 + i * 0.231;
      // Use the same continuous profile at both ends of every joint. Tuck
      // the ring caps inside the next section so that bends stay smooth.
      const radius = (u: number) => 0.11 * Math.min(1, 0.092 + Math.max(0, x + u + 1.49) * 0.902);
      const height = (u: number) => Math.max(x + u - 0.029, 0) * 0.208;
      b.part(id(i), i === 0 ? null : id(i - Math.sign(i)), [x - Math.sign(i) * 0.116, height(-Math.sign(i) * 0.116), 0], (s) => {
        const slice = (u: number, overlap = 1): Slice => {
          const d = radius(u) * overlap,
            level = height(u),
            width = 0.658 + 0.185 * Math.min(1, Math.max(0, x + u + 1.03));
          return [x + u, level + d, level - d, width * d];
        };
        s.hull([slice(-0.153, 0.658), slice(-0.121, 0.98), slice(0.011), slice(0.118, 0.991), slice(0.157, 0.643)], skin, {
          seg: 8,
          caps: i === -6 ? 'start' : i === 2 ? 'end' : 'none',
        });
        const fin = (u: number, k: number): V3 => [x + u, height(u) + radius(u) * k, 0];
        const thick = Math.min(0.0175, radius(0) * 0.196);
        s.foil(
          [
            [fin(0.152, 0.78), fin(-0.16, 0.78), thick],
            [fin(0.146, 1.247), fin(-0.154, 1.236), thick * 0.68],
            [fin(0.14, 1.365), fin(-0.15, 1.357), thick * 0.26],
          ],
          side,
          [back, rim],
        );
        if (i < -1)
          s.foil(
            [
              [fin(0.149, -0.744), fin(-0.151, -0.769), thick * 0.78],
              [fin(0.138, -1.227), fin(-0.156, -1.201), thick * 0.31],
            ],
            side,
            back,
          );
        if (i > -6)
          for (let k = 0; k < (s.fine ? 7 : 3); k++) {
            const u = 0.104 * Math.sin(k * 6.995 + i * 4.36);
            s.stamp(
              blot(x + u, height(u) + radius(u) * 0.69 * Math.cos(k * 8.235 + i), k % 3 ? 0.005 : 0.011, 6, 0.186, 1.28, 1),
              k % 3 ? rim : back,
              { eps: 0.0022 },
            );
          }
      });
    }
    b.part('head', 'neck2', [0.594, 0.111, 0], (s) => {
      s.hull(
        [
          [0.522, 0.203, 0.003, 0.086],
          [0.627, 0.249, 0.013, 0.109],
          [0.816, 0.248, 0.056, 0.109],
          [0.972, 0.199, 0.096, 0.077],
          [1.081, 0.152, 0.104, 0.038],
        ],
        shade(back, body, '#6C382E', 61, 128),
        { seg: 9 },
      );
      s.stamp(blot(0.905, 0.166, 0.041, 10, 0.171), back);
      s.gaze(0.908, 0.173, 0.027, ivory).gaze(0.912, 0.173, 0.018, black);
      s.stamp(blot(0.626, 0.082, 0.029, 7, 0.081, 0.611, 1.53), black);
      for (const sign of [-1, 1]) {
        s.tube(
          [
            [1.019, 0.16, 0.036 * sign],
            [1.069, 0.202, 0.047 * sign],
          ],
          [0.011, 0.008],
          body,
          6,
        );
        for (let k = 0; k < 6; k++) {
          const x = 0.862 + 0.033 * k,
            y = 0.082 + 0.006 * k,
            z = sign * (0.064 - 0.006 * k);
          s.tube(
            [
              [x, y + 0.009, z],
              [x - 0.012, y - 0.022, z],
            ],
            [0.008, 0],
            ivory,
            4,
          );
        }
      }
    });
    b.part('jaw', 'head', [0.716, 0.073, 0], (s) => {
      s.hull(
        [
          [0.657, 0.082, 0.018, 0.088],
          [0.783, 0.082, -0.013, 0.101],
          [0.985, 0.101, 0.037, 0.061],
          [1.076, 0.113, 0.082, 0.031],
        ],
        shade('#9B5453', body, chin, 66, 113),
        { seg: 7 },
      );
      for (const sign of [-1, 1])
        for (let k = 0; k < 7; k++) {
          const x = 0.831 + k * 0.036,
            y = 0.075 + 0.004 * k,
            z = (0.068 - 0.006 * k) * sign;
          s.tube(
            [
              [x, y, z],
              [x - 0.008, y + 0.016 + (k % 2) * 0.009, z],
            ],
            [0.009, 0],
            ivory,
            4,
          );
        }
    });
    b.muzzle = [1.079, 0.114];
  },
};

const seahorse: RigSpec = {
  size: 0.15,
  len: 1.134,
  young: 0.54,
  female: 1.03,
  sitter(c) {
    c.climb = 0.064;
    c.p.roll = 0.07;
  },
  plan: afloat(
    { axis: 'none', stride: 0.44, idle: 0.25, limber: 0.31 },
    {
      pose(j, c) {
        // Only a small forward tilt. Propulsion comes from the dorsal fin,
        // while the little fins behind the head steer independently.
        const wave = c.t * 47 + c.seed * 31,
          k = 1 - c.dry;
        j.ry[j.at('dorsal')] = 0.64 * Math.sin(wave) * k;
        wing(j, 'fin', 0.36 * Math.sin(wave * 0.73), 0.45 * Math.cos(wave * 0.73), 0.24, 0.3 * Math.sin(wave * 0.73 + 1.6));
        j.rz[0] = k * (-0.163 * c.mv + 0.034 * Math.sin(c.t * 1.8 + c.seed * 5.16));
        j.rx[0] *= 0.33;
        j.rz[j.rig.head] *= 0.52;
        j.oy[0] += 0.34 * c.dry;
        j.rz[j.rig.tail[0]] = -0.109 * k * c.mv;
        j.rz[j.rig.tail[1]] = 0.326 * k * c.mv * Math.sin(c.t * 2.34);
        if (c.brooding && j.at('pouch') >= 0) {
          j.sx[j.at('pouch')] = 1.454;
          j.sz[j.at('pouch')] = 1.37;
        }
      },
    },
  ),
  build(b) {
    const lemon = '#FFCA28',
      orange = '#DF7925',
      brown = '#AE501D',
      pale = '#FFEB89';
    b.part('torso', null, [0, 0, 0], (s) => {
      s.hull(
        [
          [-0.137, 0.172, -0.109, 0.044],
          [-0.107, 0.218, -0.153, 0.063],
          [-0.054, 0.227, -0.207, 0.087],
          [0.034, 0.172, -0.176, 0.092],
          [0.122, 0.113, -0.061, 0.075],
          [0.134, 0.059, -0.021, 0.043],
        ],
        shade(orange, lemon, pale, 36, 112),
        { seg: 10 },
      );
      s.stamp(
        stripe(
          [
            [-0.052, 0.201],
            [-0.092, 0.11],
            [-0.097, -0.014],
            [-0.039, -0.204],
          ],
          [0.007, 0.012, 0.008, 0.003],
        ),
        pale,
      );
      for (let i = 0; i < 8; i++) {
        const y = 0.167 - i * 0.043,
          x = -0.119 + 0.031 * (i / 7);
        s.stamp(
          stripe(
            [
              [x - 0.018, y],
              [x + 0.051, y - 0.023],
              [0.114 - i * 0.01, y - 0.05],
            ],
            [0.008, 0.005, 0.003],
          ),
          orange,
        );
        s.lock([x + 0.018, y, 0], [x - 0.048, y - 0.039, 0], 0.037, [0, 0, 1], orange, pale);
        if (i < 6) s.stamp(blot(x + 0.104, y - 0.026, 0.012, 7, 0.11), pale, { lift: 1.4 });
      }
    });
    if (b.v.male && !b.v.young)
      b.part('pouch', 'torso', [0.014, -0.11, 0], (s) =>
        s.limb(
          [
            [0.043, -0.043, 0.063, 0.061],
            [0.076, -0.128, 0.071, 0.069],
            [0.011, -0.208, 0.041, 0.052],
          ],
          shade(lemon, pale, orange),
        ),
      );
    b.part('dorsal', 'torso', [-0.122, 0.006, 0], (s) =>
      s.foil(
        [
          [[-0.088, 0.108, 0], [-0.071, -0.114, 0], 0.014],
          [[-0.201, 0.098, 0], [-0.206, -0.083, 0], 0.009],
          [[-0.218, 0.089, 0], [-0.221, -0.071, 0], 0.003],
        ],
        side,
        [pale, orange],
      ),
    );
    b.part('neck', 'torso', [-0.012, 0.15, 0], (s) => {
      s.limb(
        [
          [-0.014, 0.111, 0.11, 0.076],
          [-0.089, 0.216, 0.081, 0.063],
          [-0.071, 0.311, 0.068, 0.051],
          [0.014, 0.386, 0.092, 0.074],
        ],
        shade(orange, lemon, pale),
      );
      for (let i = 0; i < 4; i++)
        s.lock([-0.121 + 0.014 * i, 0.211 + 0.042 * i, 0], [-0.211 + 0.022 * i, 0.212 + 0.052 * i, 0.01], 0.051, [0, 0, 1], orange, pale);
    });
    b.part('head', 'neck', [0.002, 0.381, 0], (s) => {
      s.hull(
        [
          [-0.096, 0.473, 0.366, 0.044],
          [-0.023, 0.519, 0.306, 0.078],
          [0.08, 0.476, 0.304, 0.097],
          [0.163, 0.402, 0.288, 0.068],
          [0.216, 0.326, 0.236, 0.041],
          [0.323, 0.223, 0.163, 0.033],
        ],
        shade(orange, lemon, pale, 49, 122),
        { seg: 9 },
      );
      s.limb(
        [
          [0.306, 0.201, 0.036, 0.03],
          [0.338, 0.177, 0.043, 0.034],
          [0.354, 0.162, 0.023, 0.023],
        ],
        bands(lemon, brown),
        { seg: 8 },
      );
      s.gaze(0.089, 0.411, 0.053, brown).gaze(0.09, 0.411, 0.044, pale).gaze(0.095, 0.411, 0.03, black);
      s.stamp(blot(0.011, 0.342, 0.024, 7, 0.151), orange);
      for (let k = -2; k <= 2; k++) {
        s.tube(
          [
            [-0.028, 0.463, k * 0.016],
            [-0.07 + 0.017 * Math.abs(k), 0.549, 0.019 * k],
            [-0.041 + 0.021 * k, 0.56 + 0.025 * Math.cos(7 * k), 0.041 * k],
          ],
          [0.024, 0.013, 0.021],
          lemon,
          5,
        );
      }
    });
    b.pair(
      'fin',
      'head',
      [-0.017, 0.38, 0.068],
      (s) =>
        s.foil(
          [
            [[0.027, 0.389, 0.076], [-0.051, 0.374, 0.057], 0.016],
            [[-0.019, 0.367, 0.133], [-0.116, 0.332, 0.109], 0.013],
            [[-0.064, 0.322, 0.167], [-0.133, 0.303, 0.14], 0.005],
          ],
          [0, 1, 0],
          pale,
        ),
      { chiral: true },
    );
    b.part('tail', 'torso', [-0.026, -0.131, 0], (s) =>
      s.limb(
        [
          [-0.038, -0.104, 0.074, 0.058],
          [0.006, -0.221, 0.054, 0.049],
          [0.032, -0.278, 0.043, 0.039],
          [0.053, -0.336, 0.034, 0.03],
        ],
        bands(orange, lemon, pale),
        { seg: 8 },
      ),
    );
    b.part('tail2', 'tail', [0.047, -0.311, 0], (s) => {
      const rings: V3[] = [[0.039, -0.291, 0]],
        radii = [0.037];
      for (let k = 0; k <= 23; k++) {
        const a = 2.844 + k * 0.359,
          r = 0.134 - 0.0047 * k;
        rings.push([0.168 + r * Math.cos(a), -0.362 + r * Math.sin(a), 0]);
        radii.push(0.033 - 0.001132 * k);
      }
      s.jointed(rings, radii, lemon, 6);
      for (let k = 1; k <= 18; k += 3) s.tube([rings[k], rings[k + 1]], [radii[k] * 1.12, radii[k + 1] * 1.12], orange, 6);
    });
    b.muzzle = [0.355, 0.168];
  },
};
export const COILS = { moray, seahorse };
