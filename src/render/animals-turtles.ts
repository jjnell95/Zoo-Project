import { shade, blot, stripe, type Shape, type V2, type V3 } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';
import { reptileLeg } from './animals-lizards.ts';

const gold = '#F1BC4F',
  horn = '#734727',
  tan = '#E6A344',
  stone = '#645642',
  moss = '#495039',
  dark = '#342923';
/** Draw the stars across the actual curvature of the carapace. Each scute has
 * a golden growth center, larger rays and a second, finer set at close range. */
function stars(s: Shape) {
  for (const side of [false, true]) {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.182,
        y = side ? 0.37 - Math.abs(i - 2) * 0.023 : 0;
      const cut = (poly: V2[], color: string) => s.stamp(poly, color, { from: side ? 'side' : 'top', min: 0.12, eps: 0.006 });
      const h = (side ? 0.147 : 0.183) * (1 - 0.159 * Math.abs(i - 2));
      for (let k = 0; k < (s.fine ? 8 : 4); k++) {
        const a = k * Math.PI * 0.5 + 0.77 + (k >= 4 ? 0.78 : 0),
          u = Math.cos(a) * 0.112,
          v = Math.sin(a) * h;
        const w = k >= 4 ? 0.006 : 0.012;
        cut(
          [
            [x - 0.012 * Math.sin(a), y + 0.012 * Math.cos(a)],
            [x + 0.012 * Math.sin(a), y - 0.012 * Math.cos(a)],
            [x + u + w * Math.sin(a), y + v - w * Math.cos(a)],
            [x + u, y + v],
          ],
          k >= 4 ? tan : gold,
        );
      }
      cut(blot(x, y, 0.026, 7, 0.053, 1, 1.18), gold);
    }
  }
}
function ridges(s: Shape) {
  for (const side of [-1, 0, 1]) {
    const n = side ? 6 : 8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        x = (t - 0.5) * (side ? 0.804 : 0.89),
        a = 0.24 - (t - 0.5) ** 2;
      const z = side * (0.142 + 0.317 * a),
        y = 0.306 + a * 0.609 - (side ? 0.065 : 0);
      const tip: V3 = [x - 0.049, y + 0.072 + 0.018 * (i % 2), z * 1.11];
      const rim: V3[] = [
        [x - 0.081, y - 0.039, z],
        [x - 0.034, y - 0.038, z + 0.067],
        [x + 0.06, y - 0.028, z + 0.069],
        [x + 0.081, y - 0.027, z],
        [x + 0.041, y - 0.035, z - 0.078],
        [x - 0.048, y - 0.029, z - 0.082],
      ];
      for (let k = 0; k < rim.length; k++)
        s.sheet([[rim[k], rim[(k + 1) % rim.length], tip]], k === 5 || k === 4 ? '#806C46' : k % 2 ? stone : moss);
    }
  }
}
function turtle(snap: boolean): RigSpec {
  const base = snap ? stone : '#382821',
    limb = snap ? '#8D8059' : tan,
    eye = snap ? '#DFC792' : '#FFE4A1',
    y = snap ? 0.238 : 0.316;
  return {
    size: snap ? 0.265 : 0.16,
    len: snap ? 1.91 : 1.38,
    young: 0.35,
    female: snap ? 0.74 : 1.06,
    plan: {
      skin: 'hide',
      walk: 'sprawl',
      run: 'sprawl',
      sleep: ['prone'],
      sit: 'sternal',
      tail: 'still',
      tailRun: 0,
      headDown: -0.16,
      walkNeck: 0.12,
      waterline: 0.66,
      swimPitch: 0.083,
      heave: 0.013,
      look: 0.52,
      stride: 0.93,
      pose(j, c) {
        const retreat = Math.max(c.p.ears, c.p.still),
          n = j.at('neck');
        j.ox[n] = -retreat * (snap ? 0.084 : 0.249);
        j.oy[n] = -retreat * 0.063;
        if (snap) {
          const open = Math.max(c.p.jaw, 0.95 * (1 - c.mv) * (1 - c.p.still) * Math.max(0, Math.sin(c.t * 0.93 + c.seed * 8)));
          j.rz[j.rig.jaw] = -0.65 * open;
          const lure = j.at('lure');
          j.rz[lure] = 0.45 * Math.sin(c.t * 12);
          j.sy[lure] = 0.024 + 0.98 * open;
        }
      },
    },
    sitter(c) {
      c.p.jaw = snap ? 0.75 : 0;
    },
    build(b) {
      b.part('torso', null, [0, y, 0], (s) => {
        if (snap) {
          s.hull(
            [
              [-0.51, 0.239, 0.166, 0.105],
              [-0.432, 0.32, 0.116, 0.241],
              [-0.26, 0.392, 0.094, 0.334],
              [0.073, 0.435, 0.101, 0.35],
              [0.319, 0.382, 0.114, 0.31],
              [0.473, 0.291, 0.155, 0.151],
            ],
            shade(moss, base, '#99804E', 53, 113),
            { seg: 10 },
          );
          ridges(s);
          // Serrated rear rim.
          for (let i = 0; i < 8; i++) {
            const a = 1.7 + i * 0.396,
              c = Math.cos(a),
              v = Math.sin(a);
            s.lock([0.44 * c, 0.208, 0.289 * v], [0.569 * c, 0.226, 0.352 * v], 0.121, [0, 1, 0], stone);
          }
        } else {
          s.hull(
            [
              [-0.5, 0.298, 0.198, 0.128, 0.3],
              [-0.41, 0.495, 0.127, 0.239, 0.29],
              [-0.238, 0.608, 0.092, 0.331, 0.27],
              [0, 0.646, 0.094, 0.36, 0.265],
              [0.226, 0.601, 0.101, 0.331, 0.27],
              [0.404, 0.476, 0.136, 0.235, 0.294],
              [0.489, 0.31, 0.192, 0.125, 0.3],
            ],
            shade('#2B2520', base, horn, 62, 119),
            { seg: 10, soft: 4 },
          );
          stars(s);
          s.stamp(
            stripe(
              [
                [-0.462, 0.207],
                [-0.217, 0.163],
                [0.1, 0.154],
                [0.403, 0.195],
              ],
              [0.013, 0.015, 0.015, 0.012],
            ),
            gold,
          );
        }
      });
      const hy = snap ? 0.274 : 0.421,
        x = snap ? 0.582 : 0.601,
        nose = snap ? 0.881 : 0.782;
      b.part('neck', 'torso', [0.317, y - 0.023, 0], (s) =>
        s.limb(
          [
            [0.259, y - 0.045, 0.112, 0.1],
            [0.45, y - 0.038, 0.109, 0.087],
            [x - 0.042, hy - 0.011, snap ? 0.096 : 0.063, snap ? 0.103 : 0.072],
            [x + 0.059, hy, 0.062, 0.065],
          ],
          shade(base, limb, eye, 40, 132),
          { seg: 7 },
        ),
      );
      b.part('head', 'neck', [x, hy, 0], (s) => {
        const r = snap ? 0.123 : 0.092,
          w = snap ? 0.144 : 0.078;
        s.hull(
          [
            [x - 0.05, hy + r * 0.68, hy - r * 0.49, w * 0.68],
            [x + 0.026, hy + r, hy - r * 0.69, w],
            [x + 0.104, hy + 0.857 * r, hy - r * 0.37, w * 0.94],
            [nose - 0.042, hy + 0.66 * r, hy - 0.22 * r, w * 0.61],
            [nose, hy + 0.32 * r, hy - 0.55 * r, w * 0.31],
          ],
          shade(snap ? moss : horn, limb, eye, 46),
          { seg: 9 },
        );
        const iris = snap ? 0.143 : 0.083;
        s.stamp(blot(x + iris, hy + 0.035, 0.033, 8, 0.15, 1.64, 0.97), base);
        s.gaze(x + iris, hy + 0.037, 0.024, eye).gaze(x + iris + 0.004, hy + 0.038, 0.016);
        s.stamp(blot(nose - 0.028, hy + 0.032, 0.009), dark);
        if (snap) {
          for (let i = 0; i < 4; i++)
            for (const side of [-1, 1])
              s.lock(
                [x + i * 0.026, hy + 0.064, w * side * 0.61],
                [x - 0.052 + i * 0.036, hy + 0.135, w * side * 0.85],
                0.047,
                [1, 0, 0],
                stone,
              );
          s.tube(
            [
              [nose - 0.075, hy + 0.035, 0],
              [nose - 0.007, hy - 0.008, 0],
              [nose - 0.004, hy - 0.109, 0],
            ],
            [0.039, 0.036, 0.003],
            '#C2A66D',
            6,
          );
        }
      });
      b.part('jaw', 'head', [x + 0.04, hy - 0.021, 0], (s) =>
        s.hull(
          [
            [x - 0.001, hy - 0.009, hy - 0.081, 0.071],
            [x + 0.078, hy - 0.021, hy - 0.092, snap ? 0.107 : 0.072],
            [nose - 0.064, hy - 0.024, hy - 0.089, snap ? 0.073 : 0.035],
            [nose - 0.022, hy - 0.043, hy - 0.063, 0.016],
          ],
          shade('#A34F49', limb, eye, 49),
          { seg: 6 },
        ),
      );
      if (snap) {
        b.part('lure', 'jaw', [0.765, hy - 0.033, 0], (s) =>
          s.tube(
            [
              [0.765, hy - 0.042, 0],
              [0.785, hy + 0.021, 0],
              [0.751, hy + 0.052, 0],
            ],
            [0.018, 0.015, 0.009],
            '#F8887F',
          ),
        );
        b.part('tail', 'torso', [-0.347, 0.193, 0], (s) =>
          s.limb(
            [
              [-0.334, 0.205, 0.115],
              [-0.516, 0.184, 0.096],
              [-0.701, 0.117, 0.073],
            ],
            stone,
          ),
        );
        b.part('tail2', 'tail', [-0.68, 0.117, 0], (s) =>
          s.limb(
            [
              [-0.661, 0.123, 0.073],
              [-0.852, 0.077, 0.042],
              [-1.021, 0.052, 0.008],
            ],
            base,
          ),
        );
      } else
        b.part('tail', 'torso', [-0.41, 0.21, 0], (s) =>
          s.limb(
            [
              [-0.375, 0.203, 0.068],
              [-0.506, 0.167, 0.046],
              [-0.595, 0.142, 0.012],
            ],
            limb,
          ),
        );
      for (const f of [true, false]) {
        const sign = f ? 1 : -1;
        reptileLeg(
          b,
          f,
          [sign * 0.299, y - 0.061, 0.136],
          [sign * 0.276, 0.163, snap ? 0.374 : 0.281],
          [sign * 0.381, 0, snap ? 0.39 : 0.286],
          snap ? 0.078 : 0.104,
          snap ? 0.134 : 0.102,
          limb,
          snap ? dark : horn,
          'claw',
        );
      }
      b.muzzle = [nose, hy - 0.055];
    },
  };
}
export const TURTLES = { radiated_tortoise: turtle(false), snapping_turtle: turtle(true) };
