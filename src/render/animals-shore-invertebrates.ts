import { afloat } from './animals-marine.ts';
import { bands, blot, shade, stripe, type V3 } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';

const tau = Math.PI * 2,
  ivory = '#FFE4B3',
  ink = '#261A21',
  up: V3 = [0, 1, 0];
/** A continuous ribbon fin connects to four joints per side. The crest
 * travels backwards while the mantle pumps and the arms feel forward. */
const cuttlefish: RigSpec = {
  size: 0.265,
  len: 1.388,
  young: 0.43,
  female: 0.872,
  sitter(c) {
    c.mv = 0.627;
    c.phase = 0.43;
    c.p.roll = 0.438;
  },
  plan: afloat(
    { axis: 'none', amp: 0, stride: 0.551, idle: 0.38, limber: 0.517 },
    {
      pose(j, c) {
        const wet = 1 - c.dry,
          w = c.phase * tau,
          hold = 1 - 0.76 * c.p.still;
        j.rx[0] *= 0.61;
        j.sy[0] = 1 + 0.049 * Math.sin(w) * wet;
        for (let i = 1; i < j.rig.parts.length; i++) {
          const part = j.rig.parts[i],
            sign = part.side;
          if (part.name.startsWith('skirt')) {
            const a = w * 2 - ((i - 1) >> 1) * 1.361 + sign * 0.166;
            j.rx[i] = sign * wet * hold * 0.22 * Math.sin(a);
            j.rz[i] = 0.095 * wet * hold * Math.cos(a);
          } else if (part.name.startsWith('feel')) {
            j.rz[i] = -0.116 + 0.153 * hold * Math.sin(w + (i % 4) * 1.633) - 0.253 * c.p.jaw;
            j.ry[i] = sign * (0.039 + 0.143 * Math.cos(w + (i % 4) * 2.2));
            if (part.name.startsWith('feel2')) j.sx[i] = 1 + 0.79 * c.p.jaw;
          }
        }
      },
    },
  ),
  build(b) {
    const rust = '#9F452F',
      copper = '#BC6445',
      milk = '#F5B783',
      light = '#FEEDCE';
    b.part('torso', null, [-0.147, 0.005, 0], (s) => {
      s.hull(
        [
          [-0.718, 0.048, 0.003, 0.061],
          [-0.598, 0.115, -0.065, 0.137],
          [-0.423, 0.18, -0.107, 0.214],
          [-0.227, 0.198, -0.15, 0.256],
          [0.01, 0.184, -0.147, 0.224],
          [0.153, 0.136, -0.126, 0.164],
        ],
        shade(rust, copper, milk, 49, 101),
        { seg: 12 },
      );
      for (let k = 0; k < 10; k++) {
        const x = -0.611 + k * 0.069,
          z = 0.11 + 0.073 * Math.sin(k * 0.331);
        s.stamp(
          stripe(
            [
              [x - 0.025, -z],
              [x, -z * 0.56],
              [x - 0.031, 0],
              [x, 0.46 * z],
              [x + 0.017, z],
            ],
            [0.003, 0.009, 0.015, 0.01, 0.003],
          ),
          k % 3 ? milk : light,
          { from: 'top' },
        );
        if (s.fine) for (const d of [-1, 1]) s.stamp(blot(x, 0.077 * d * Math.cos(k * 6.91), 0.013, 6, 0.189), light, { from: 'top' });
      }
    });
    for (let i = 0; i < 4; i++) {
      const start = 0.117 - 0.203 * i,
        wide = (x: number) => 0.25 - 0.828 * (x + 0.246) ** 2;
      const p = (d: number, z: number): V3 => [start + d, 0.009 * Math.cos((start + d) * 9), wide(start + d) + z];
      b.pair(
        'skirt' + i,
        'torso',
        p(-0.1, -0.021),
        (s) => {
          s.foil(
            [
              [p(0.04, -0.096), p(-0.239, -0.089), 0.017],
              [p(0.039, 0.043), p(-0.246, 0.033), 0.014],
              [p(0.027, 0.074), p(-0.253, 0.061), 0.008],
              [p(0.018, 0.092), p(-0.246, 0.091), 0.002],
            ],
            up,
            [copper, ivory, '#8ACDD3'],
            milk,
          );
          if (s.fine) for (let k = 0; k < 4; k++) s.jointed([p(-0.058 * k, -0.014), p(-0.022 - 0.058 * k, 0.075)], [0.004, 0.002], ivory, 3);
        },
        { chiral: true },
      );
    }
    b.part('head', 'torso', [0.076, 0, 0], (s) => {
      s.hull(
        [
          [0.027, 0.102, -0.09, 0.141],
          [0.123, 0.127, -0.132, 0.194],
          [0.223, 0.131, -0.125, 0.209],
          [0.319, 0.051, -0.089, 0.113],
        ],
        shade(copper, rust, milk),
        { seg: 10 },
      );
      // Carry the pupil and iris on the curved eye surface. Both eyes
      // remain attached even when seen from above and directly end-on.
      for (const d of [-1, 1] as const) {
        s.hull(
          [
            [0.126, 0.067, 0.016, 0.01],
            [0.169, 0.119, -0.034, 0.069],
            [0.218, 0.137, -0.042, 0.09],
            [0.274, 0.111, -0.021, 0.073],
            [0.304, 0.076, 0.021, 0.016],
          ],
          shade(copper, rust, milk, 58, 127),
          { z: [0.143 * d, 0.16 * d, 0.17 * d, 0.153 * d, 0.126 * d], seg: 8 },
        );
        const eye = { last: true, side: d, eps: 0.0028 };
        s.stamp(blot(0.222, 0.057, 0.068, 10, 0.012, 1, 0.91), '#713833', eye);
        s.stamp(blot(0.222, 0.057, 0.064, 10, 0.012, 1, 0.91), '#DBD79D', { ...eye, lift: 1.59 });
        s.stamp(
          stripe(
            [
              [0.17, 0.078],
              [0.199, 0.035],
              [0.224, 0.061],
              [0.248, 0.037],
              [0.278, 0.078],
            ],
            [0.006, 0.013, 0.01, 0.013, 0.006],
          ),
          ink,
          { ...eye, lift: 2.44 },
        );
        s.stamp(blot(0.201, 0.087, 0.008, 7, 0.06), light, { ...eye, lift: 2.65 });
      }
    });
    for (let i = 0; i < 3; i++) {
      const y = 0.064 - i * 0.053;
      b.pair(
        'feel' + i,
        'head',
        [0.254, y, 0.068],
        (s) => {
          for (let k = 0; k < (i === 2 ? 1 : 2); k++) {
            const z = 0.036 + 0.079 * k,
              x = 0.56 + 0.053 * i - 0.069 * k,
              h = y - 0.077 + 0.095 * Math.sin(5 * i + 2 * k);
            s.tube(
              [
                [0.201, y, z],
                [0.312, y - 0.017, z + 0.028],
                [(x + 0.361) * 0.5, (y + h) * 0.5 - 0.034, z + 0.047],
                [x - 0.033, h, z + 0.035],
                [x, h + 0.036, z + 0.016],
                [x - 0.014, h + 0.062, z],
              ],
              [0.045, 0.038, 0.03, 0.022, 0.014, 0.005],
              k ? copper : milk,
              4,
            );
            if (i === 2)
              s.jointed(
                [
                  [x - 0.064, h - 0.009, 0.073],
                  [x + 0.006, h + 0.014, 0.061],
                  [x + 0.044, h + 0.049, 0.037],
                ],
                [0.019, 0.024, 0.008],
                ivory,
                5,
              );
          }
        },
        { chiral: true },
      );
    }
    b.muzzle = [0.67, 0];
  },
};

/** Four pairs of walking legs and two independent chelipeds. Alternate
 * diagonal sets of four contacts, each on the bottom for most of the stride. */
const spider_crab: RigSpec = {
  size: 0.645,
  len: 2.306,
  young: 0.44,
  female: 0.786,
  sitter(c) {
    c.mv = 0.11;
    c.phase = 0.32;
  },
  plan: afloat(
    { axis: 'none', amp: 0, stride: 0.213, idle: 0.096, limber: 0 },
    {
      pose(j, c) {
        const w = c.phase * tau,
          live = 1 - c.p.still;
        j.rx[0] = j.ry[0] = j.rz[0] = j.oy[0] = 0;
        for (let i = 1; i < j.rig.parts.length; i++) {
          const d = j.rig.parts[i].side;
          if (i <= 8) {
            const a = w + (Math.floor((i - 1) / 2) + (d < 0 ? 1 : 0)) * Math.PI;
            const lift = Math.max(0, Math.cos(a) - 0.15) * c.mv;
            j.ry[i] = d * Math.sin(a) * 0.196 * c.mv;
            j.rx[i] = -d * lift * 0.19;
          } else {
            const q = 0.5 + 0.5 * Math.sin(c.t * 2.64 + d * 1.6 + c.seed * 4);
            if (i <= 10) {
              j.ry[i] = d * (0.059 * q + 0.561 * c.p.jaw + 0.09 * c.p.ears);
              j.rz[i] = 0.081 * q * live + c.p.jaw * (0.98 + 0.58 * q);
            } else j.rz[i] = -0.051 - 0.521 * live * q;
          }
        }
      },
    },
  ),
  build(b) {
    const rust = '#CF512A',
      sun = '#EC793B',
      edge = '#F6AC66',
      joint = '#8C3020',
      tip = '#683128';
    b.part('torso', null, [0, 0, 0], (s) => {
      s.hull(
        [
          [-0.368, 0.423, 0.351, 0.109],
          [-0.284, 0.524, 0.284, 0.218],
          [-0.117, 0.612, 0.251, 0.294],
          [0.039, 0.603, 0.246, 0.289],
          [0.235, 0.51, 0.305, 0.173],
          [0.326, 0.435, 0.328, 0.079],
        ],
        shade(sun, rust, ivory, 47, 116),
        { seg: 10 },
      );
      for (let i = 0; i < 12; i++) {
        const x = -0.277 + 0.046 * i;
        s.stamp(blot(x, Math.cos(8.063 * i) * 0.155, 0.033, 6, 0.28, 1.11, 0.837), i % 3 === 0 ? ivory : edge, { from: 'top' });
      }
      for (const d of [-1, 1]) {
        for (let i = 0; i < 5; i++)
          s.lock(
            [-0.216 + i * 0.082, 0.461, 0.19 * d],
            [-0.234 + i * 0.074, 0.52 + 0.061 * Math.cos(1.42 * i), 0.304 * d],
            0.068,
            [0.29, 1, 0.31 * d],
            rust,
            edge,
          );
        s.tube(
          [
            [0.227, 0.423, 0.084 * d],
            [0.321, 0.522, 0.115 * d],
          ],
          [0.049, 0.023],
          rust,
          6,
        );
        s.stud([0.324, 0.529, 0.113 * d], [0.601, 0.57, 0.51 * d], 0.041, 0.033, ink, { sides: 8 });
        s.stud([0.336, 0.553, 0.127 * d], [0.422, 0.7, 0.6 * d], 0.013, 0.012, ivory);
        s.tube(
          [
            [0.23, 0.394, 0.063 * d],
            [0.42, 0.42, 0.033 * d],
          ],
          [0.046, 0.002],
          sun,
          6,
        );
        s.jointed(
          [
            [0.279, 0.358, 0.091 * d],
            [0.352, 0.331, 0.132 * d],
            [0.412, 0.347, 0.061 * d],
          ],
          [0.032, 0.038, 0.009],
          edge,
          6,
        );
      }
    });
    for (let i = 0; i < 4; i++) {
      const x = 0.133 - i * 0.112,
        z = 0.136 + (i === 1 || i === 2 ? 0.034 : 0),
        dx = [0.296, 0.069, -0.166, -0.47][i];
      const knee: V3 = [x + dx, 0.756 - i * 0.041, 0.743 - 0.043 * i],
        knuckle: V3 = [x + dx * 1.37, 0.511, 0.929 - 0.051 * i];
      const heel: V3 = [x + dx * 1.93, 0.15, 1.134 - 0.047 * i],
        toe: V3 = [x + dx * 1.96, 0.002, 1.168 - 0.063 * i];
      b.pair(
        'walk' + i,
        'torso',
        [x, 0.36, z],
        (s) => {
          s.jointed(
            [[x, 0.356, z], [x + dx * 0.28, 0.413, z + 0.161], [x + dx * 0.68, 0.602 - i * 0.024, 0.493], knee],
            [0.069, 0.061, 0.039, 0.047],
            sun,
            7,
          );
          s.jointed([knee, knuckle], [0.051, 0.04], rust, 7);
          s.jointed([knuckle, [knuckle[0] + dx * 0.38, 0.338, 0.999 - 0.043 * i], heel], [0.042, 0.033, 0.016], edge, 7);
          s.jointed([heel, toe], [0.023, 0.004], tip, 6);
          s.stud(knee, [0.043, 1, 0.347], 0.049, 0.047, joint, { sides: 6 });
          s.stud(knuckle, [0, 0.3, 0.891], 0.045, 0.039, sun, { sides: 6 });
          for (let k = 0; k < 3; k++) {
            const t = 0.24 + 0.234 * k;
            s.stud([x + dx * t, 0.383 + (0.366 - 0.041 * i) * t, z + (0.739 - z - 0.044 * i) * t], [0.21, 0.8, 0.55], 0.031, 0.049, ivory, {
              sides: 5,
            });
          }
        },
        { chiral: true },
      );
    }
    b.pair(
      'claw',
      'torso',
      [0.204, 0.342, 0.119],
      (s) => {
        s.jointed(
          [
            [0.166, 0.341, 0.124],
            [0.382, 0.382, 0.493],
            [0.626, 0.208, 0.823],
            [0.886, 0.22, 0.542],
          ],
          [0.064, 0.056, 0.052, 0.043],
          sun,
          8,
        );
        s.stud([0.626, 0.211, 0.823], [0.447, 0.19, 0.813], 0.067, 0.036, edge, { sides: 7 });
        s.jointed(
          [
            [0.841, 0.213, 0.579],
            [0.994, 0.251, 0.406],
            [1.067, 0.23, 0.342],
            [1.169, 0.213, 0.31],
          ],
          [0.048, 0.077, 0.032, 0.026],
          rust,
          9,
        );
        s.jointed(
          [
            [1.149, 0.219, 0.311],
            [1.226, 0.166, 0.277],
          ],
          [0.028, 0.006],
          tip,
          6,
        );
      },
      { chiral: true },
    );
    b.pair(
      'finger',
      'claw',
      [1.019, 0.224, 0.387],
      (s) => {
        s.jointed(
          [
            [1.002, 0.226, 0.409],
            [1.089, 0.151, 0.347],
            [1.152, 0.12, 0.31],
          ],
          [0.042, 0.035, 0.022],
          edge,
          7,
        );
        s.jointed(
          [
            [1.131, 0.129, 0.319],
            [1.222, 0.161, 0.283],
          ],
          [0.024, 0.005],
          tip,
          6,
        );
      },
      { chiral: true },
    );
    b.muzzle = [0.337, 0.314];
  },
};

export const SHORE_INVERTEBRATES = { cuttlefish, spider_crab };
