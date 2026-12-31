// Compact, perching birds. The wrist turns away from the body as the
// humerus rises. The tips of the primaries trail the wrist on each beat.
import { BIRD } from './animals-birds.ts';
import { bands, blot, shade, stripe, type Shape, type RigBuilder, type V3 } from './animals-rig.ts';
import type { Cue, Joints, RigSpec } from './animals-motion.ts';

const ink = '#201E24';
const shoulder: V3 = [0.057, 0.302, 0.083];
const wrist: V3 = [0.07, 0.185, 0.133];

// Shoulder, outstretched arm and the long primary beyond each wrist.
// Let the camera allow for a whole wing beat, even in a glide.
export const openWings = (hand = 1) => 2 * (0.21 + 0.45 * hand);

export interface Plumage {
  mantle: string;
  breast: string;
  belly: string;
  shoulder: string;
  coverts: string;
  secondaries: string;
  primaries: string;
  primaryEdge: string;
  rump: string;
  toes: string;
  collar?: string;
  bars?: string;
  spots?: string;
  streaks?: string;
  broad?: boolean;
  underwing?:string;
  fingers?:boolean;
  talons?:boolean;
}

export function flightPose(j: Joints, c: Cue, frequency: number, glide = 0) {
  const w = c.p.flight,
    sit = c.p.perched,
    phase = (c.flightTime ?? c.t) * frequency * 2 * Math.PI;
  // Broad wings hold a short glide in the middle of a long flight.
  // The primaries continue to flex during the transition into the flare.
  const coast = c.circle&&c.crossing?Math.min(1,Math.sin(c.crossing*Math.PI)*2.1)**2:
    c.hover?0:c.flightTime && c.crossing ? glide * Math.min(1, c.flightTime / c.crossing / 2) * Math.sin(Math.PI * c.crossing) ** 6 : 0;
  const cruise = Math.sin(Math.PI * (c.crossing ?? 0.5)),
    beat = Math.sin(phase) * (1 - coast) + (c.circle?.04+.052*Math.sin(c.t*2):.18) * coast;
  const flex = Math.cos(phase) * (1 - coast);
  const spread = w + (1 - w) * c.p.wing * 0.61;
  for (const n of j.rig.wings) {
    const side = j.rig.parts[n].side;
    const outer = j.at(side > 0 ? 'handR' : 'handL');
    const opening = w * (0.78 + (1 - cruise) * 0.207);
    j.rx[n] = side * (-1.26 * spread - beat * opening);
    j.ry[n] = side * (0.181 * spread + 0.1 * w * flex);
    j.rz[n] = -0.048 * w * beat;
    j.rz[outer] = spread * 0.905 - 0.123 * w * flex;
    j.rx[outer] = -side * (0.216 * spread - 0.375 * w * (1 - coast) * Math.cos(phase - 0.32));
    j.ry[outer] = -side * 0.154 * spread;
  }
  const tail = j.rig.tail[0];
  j.rz[tail] += sit * (0.619 + 0.045 * Math.sin(c.t * 2)) + w * (0.106 - 0.054 * beat);
  j.sz[tail] = 1 + w * 0.47;
  j.oy[0] += w * 0.013 * (1 - coast) * Math.sin(phase + 0.9);
  // Hold the gaze through most of a turn, then glance and cock the head.
  if (sit > 0.001 || c.act === 'idle') {
    j.ry[j.rig.head] += 0.175 * Math.tanh(6 * Math.sin(c.t * 1.64 + c.seed * 6)) * (1 - w);
    j.rx[j.rig.head] += 0.138 * Math.sin(c.t * 2.3) * (1 - w);
  }
}

/** Forward toes and opposing hallux, with a second rear toe on parrots.
 * The claw tips curve over the branch. */
function grasp(b: RigBuilder, p: Plumage, zygodactyl: boolean, tag: string) {
  const z = 0.052;
  b.leg('hind', {
    hip: [-0.016, 0.181, z],
    knee: [-0.06, 0.072, z],
    ankle: [0, 0.019, z],
    sole: [0, 0, z],
    bend: 1,
    tag,
    chiral: true,
    upper: (s) =>
      s.limb(
        [
          [-0.012, 0.193, 0.052, 0.041],
          [-0.029, 0.126, 0.053, 0.039],
          [-0.057, 0.091, 0.035, 0.027],
          [-0.061, 0.062, 0.016, 0.013],
        ],
        bands(p.belly, p.breast, p.belly),
        { z, seg: 7, caps: 'none' },
      ),
    lower: (s) => {
      s.limb(
        [
          [-0.063, 0.078, 0.016, 0.014],
          [-0.048, 0.06, 0.012, 0.011],
          [-0.023, 0.033, 0.011, 0.009],
          [0, 0.018, 0.013, 0.012],
        ],
        p.toes,
        { z, seg: 6 },
      );
      if (s.fine)
        for (let k = 0; k < 3; k++) {
          const x = -0.038 + k * 0.011,
            y = 0.049 - 0.01 * k;
          s.jointed(
            [
              [x + 0.007, y + 0.008, z - 0.007],
              [x + 0.009, y + 0.009, z],
              [x + 0.007, y + 0.008, z + 0.007],
            ],
            [0.002, 0.0026, 0.002],
            '#958A87',
            3,
          );
        }
    },
    foot: (s) => {
      const arcs = zygodactyl
        ? [
            [0.069, 0.025],
            [0.058, -0.021],
            [-0.046, 0.026],
            [-0.053, -0.018],
          ]
        : [
            [0.075, 0.001],
            [0.057, 0.036],
            [0.059, -0.032],
            [-0.05, 0],
          ];
      for (const [x, f] of arcs) {
        if(p.talons){
          const tip:V3=[x*.82,.013,z+f];
          s.jointed([[0,.023,z],[x*.43,.019,z+f*.56],tip],[.013,.012,.009],p.toes,6);
          s.jointed([tip,[x*.998,.019,z+f],[x*1.18,.016,z+f],[x*1.27,.001,z+f]],[.01,.009,.006,.0004],ink,5);
          continue;
        }
        const base: V3 = [0, 0.019, z],
          end: V3 = [x * 0.886, 0.008, z + f * 0.9];
        s.jointed([base, [x * 0.42, 0.014, z + f * 0.48], [x * 0.68, 0.012, z + f * 0.72], end], [0.0084, 0.0062, 0.0068, 0.0048], p.toes, 4);
        s.jointed([end, [x * 0.994, 0.006, z + f], [x * 0.979, 0.0002, z + f]], [0.0056, 0.0036, 0.0006], ink, 4);
      }
    },
  });
}

/** Three overlapping rows of wing coverts and the leading edge of the arm. */
function shoulderFan(s: Shape, p: Plumage) {
  s.limb(
    [
      [-0.177, 0.218, 0.024, 0.015],
      [-0.112, 0.236, 0.05, 0.024],
      [-0.042, 0.244, 0.079, 0.041],
      [0.034, 0.254, 0.074, 0.04],
      [0.087, 0.233, 0.042, 0.022],
    ],
    shade(p.mantle, p.shoulder, p.shoulder, 60, 121),
    { z: [0.064, 0.086, 0.105, 0.099, 0.093], seg: 8 },
  );
  for (let j = 0, n = s.fine ? 9 : 5; j < n; j++) {
    const t = j / (n - 1);
    s.lock(
      [0.057, 0.248 + t * 0.054, 0.083],
      [-0.169 - 0.044 * t, 0.11 + t * 0.136, 0.044 + 0.036 * t],
      s.fine ? 0.051 : 0.073,
      [0, 0.06, 1],
      p.shoulder,
      p.underwing&&t>.28?p.underwing:j % 2 ? p.coverts : p.secondaries,
    );
  }
}

/** Overlapping primaries. The longer blue tips lie underneath the gold,
 * and the lesser coverts round the red shoulder. */
function pinions(s: Shape, p: Plumage) {
  const n = s.fine ? 9 : 6;
  for (let j = 0; j < n; j++) {
    const t = j / (n - 1),
      q = Math.sin(Math.PI * t);
    const tip: V3 = [-0.367 + 0.178 * t * t - (p.broad ? 0.048 * q : 0), 0.069 + 0.075 * t + 0.058 * t * t+(p.fingers?.124*(t-.49):0), 0.061 + 0.031 * t];
    const base: V3 = [0.049, 0.207 + 0.045 * t, 0.091 + 0.01 * q];
    s.lock(
      base,
      tip,
      s.fine ? 0.052 : 0.081,
      [-0.17, -0.065, 1],
      j % 3 ? p.primaries : p.primaryEdge,
      j % 4 ? p.primaries : p.primaryEdge,
      !!p.broad,
    );
    // blue-green edge meeting the secondaries
    s.lock(
      [0.039, 0.21 + 0.042 * t, 0.105 + 0.01 * q],
      [-0.214 + 0.075 * t * t, 0.108 + 0.107 * t, 0.107 + 0.021 * q],
      s.fine ? 0.045 : 0.068,
      [-0.17, 0, 1],
      p.primaryEdge,
      p.underwing??p.secondaries,
      true,
    );
    s.lock(
      [0.032, 0.224 + 0.033 * t, 0.114 + 0.013 * q],
      [-0.142 - 0.029 * q + 0.029 * t, 0.113 + 0.129 * t, 0.122 + 0.025 * q],
      s.fine ? 0.042 : 0.063,
      [-0.19, 0.06, 1],
      p.coverts,
      p.coverts,
      true,
    );
    s.lock(
      [0.071, 0.196 + 0.067 * t, 0.126 + 0.018 * q],
      [-0.039 - 0.028 * q - 0.036 * t, 0.135 + 0.145 * t, 0.148 + 0.021 * q - 0.029 * Math.abs(t - 0.47)],
      s.fine ? 0.045 : 0.067,
      [-0.11, -0.02, 1],
      p.shoulder,
      j % 3 ? p.shoulder : p.coverts,
      true,
    );
    // Pale tips and narrow bars follow the folded wrist as the wing opens.
    if (p.spots && s.fine) {
      const x = -0.071 - 0.028 * q - 0.036 * t,
        y = 0.131 + 0.145 * t;
      s.lock([x + 0.018, y + 0.009, 0.152 + 0.021 * q], [x - 0.003, y, 0.155 + 0.018 * q], 0.011, [-0.1, 0, 1], p.spots);
    }
    if (p.bars && s.fine && j % 2 === 0) {
      const u = 0.792;
      const x = base[0] + (tip[0] - base[0]) * u,
        y = base[1] + (tip[1] - base[1]) * u;
      const z = base[2] + (tip[2] - base[2]) * u + 0.009;
      s.lock([x - 0.008, y + 0.018, z], [x + 0.01, y - 0.013, z], 0.013, [0, 0, 1], p.bars);
    }
  }
}

export function branchBird(b: RigBuilder, p: Plumage, tag: string, zygodactyl = true) {
  b.part(
    'torso',
    null,
    [-0.021, 0.219, 0],
    (s) => {
      s.hull(
        [
          [-0.227, 0.184, 0.118, 0.041],
          [-0.18, 0.216, 0.097, 0.067],
          [-0.115, 0.273, 0.079, 0.093],
          [-0.056, 0.304, 0.074, 0.119],
          [0.018, 0.322, 0.09, 0.126],
          [0.092, 0.337, 0.131, 0.11],
          [0.142, 0.342, 0.199, 0.082],
          [0.165, 0.332, 0.267, 0.044],
        ],
        shade(p.mantle, p.breast, p.belly, 61, 128),
        { seg: 9 },
      );
      if(p.streaks&&s.fine){
        s.thin=true;
        for(const r of s.roots(s.detail>1?110:26,72,r=>r.at[0]>.071&&r.at[1]<.272&&r.at[1]>.164)){
          const [x,y,z]=r.at;
          s.lock([x,y,z],[x-.01,y-.027-.009*r.odd,z*.926],.009,r.out,p.streaks,p.belly);
        }
        s.thin=false;
      }
      if (s.fine)
        for (const side of [-1, 1])
          for (let i = 0; i < 7; i++) {
            const t = i / 6;
            s.lock(
              [0.114 - 0.025 * t, 0.222, side * (0.089 - 0.032 * t)],
              [0.061 - 0.025 * t, 0.138 - 0.034 * t, side * (0.092 - 0.024 * t)],
              0.037,
              [0.682, -0.57, 0.62 * side],
              p.breast,
              p.belly,
            );
          }
    },
    { tag },
  );
  b.part(
    'neck',
    'torso',
    [0.076, 0.288, 0],
    (s) => {
      s.hull(
        [
          [-0.05, 0.341, 0.241, 0.028],
          [0.003, 0.385, 0.223, 0.085],
          [0.074, 0.41, 0.212, 0.112],
          [0.122, 0.407, 0.233, 0.094],
          [0.16, 0.339, 0.263, 0.062],
        ],
        shade(p.collar ?? p.mantle, p.collar ?? p.breast, p.collar ?? p.breast, 52, 121),
        { seg: 7 },
      );
    },
    { tag },
  );
  b.pair('wing', 'torso', shoulder, (s) => shoulderFan(s, p), { chiral: true, tag });
  b.pair('hand', 'wing', wrist, (s) => pinions(s, p), { chiral: true, tag });
  grasp(b, p, zygodactyl, tag);
}

export function macawTail(b: RigBuilder, p: Plumage) {
  const chick = b.v.young;
  b.part(
    'tail',
    'torso',
    [-0.152, 0.172, 0],
    (s) => {
      for (let j = 5; j >= 0; j--)
        for (let sign of [-1, 1]) {
          const d = (j + 0.5) / 5.5,
            z = d * sign,
            blue = j >= 3,
            len = chick ? 0.313 : 0.604;
          s.lock(
            [-0.124, 0.171 - 0.034 * d, 0.054 * z],
            [-len + (0.123 + 0.062 * d) * d, 0.022 + 0.041 * d, 0.119 * z],
            0.048,
            [0, 1, z * 0.15],
            blue ? p.rump : p.mantle,
            blue ? p.primaryEdge : p.breast,
            true,
          );
        }
      for (let i = -3; i <= 3; i++)
        s.lock([-0.129, 0.214, 0.019 * i], [-0.289, 0.13, 0.02 * i], 0.051, [-0.36, 1, 0.05 * i], p.mantle, p.rump, true);
    },
    { tag: chick ? 'short' : '' },
  );
}

const scarlet: Plumage = {
  mantle: '#C41614',
  breast: '#E82516',
  belly: '#AD1517',
  shoulder: '#DB1812',
  coverts: '#FBC333',
  secondaries: '#199D93',
  primaries: '#163DA1',
  primaryEdge: '#1389BD',
  rump: '#167AB0',
  toes: '#61595C',
};

const macaw: RigSpec = {
  size: 0.25,
  len: 0.881,
  wingspan: openWings(),
  young: 0.43,
  female: 0.972,
  plan: {
    ...BIRD,
    headDown: -0.93,
    oneLeg: 0,
    bob: 0.108,
    walkNeck: 0,
    neckMax: 2.68,
    shy: 0.23,
    look: 1.33,
    stride: 0.86,
    gape: 0.28,
    pose: (j, c) => flightPose(j, c, 3.22),
  },
  build(b) {
    const p = scarlet,
      x = 0.114,
      y = 0.381;
    branchBird(b, p, '');
    macawTail(b, p);
    b.part(
      'head',
      'neck',
      [0.07, 0.364, 0],
      (s) => {
        s.hull(
          [
            [-0.012, 0.402, 0.319, 0.041],
            [0.017, 0.442, 0.292, 0.077],
            [0.068, 0.474, 0.282, 0.094],
            [0.113, 0.478, 0.287, 0.097],
            [0.164, 0.46, 0.301, 0.087],
            [0.21, 0.421, 0.32, 0.068],
            [0.222, 0.39, 0.345, 0.047],
          ],
          shade('#F32617', '#E32115', '#BE1912', 64, 117),
          { seg: 10 },
        );
        // The bare cheek follows the edge of the upper bill. Narrow rows
        // of red feathers curve around the eye and taper toward the nape.
        s.stamp(
          [
            [0.048, 0.369],
            [0.055, 0.39],
            [0.073, 0.408],
            [0.115, 0.427],
            [0.157, 0.423],
            [0.196, 0.41],
            [0.202, 0.394],
            [0.185, 0.329],
            [0.143, 0.307],
            [0.096, 0.315],
            [0.072, 0.333],
          ],
          '#FEF0DE',
          { eps: 0.005 },
        );
        if (s.fine)
          for (let i = 0; i < 3; i++) {
            const w = 0.012 * i;
            s.stamp(
              stripe(
                [
                  [0.069 + w, 0.39 + w * 0.46],
                  [0.075 + w, 0.361],
                  [0.092 + w, 0.342 - w * 0.31],
                  [0.144 + w, 0.334 - w * 0.32],
                ],
                [0.0008, 0.0018, 0.00125, 0.0006],
              ),
              '#B95139',
              { eps: 0.0057 },
            );
          }
        // Hooked mandible with a thin keratin edge and nostril.
        s.hull(
          [
            [0.173, 0.406, 0.335, 0.053],
            [0.196, 0.421, 0.326, 0.071],
            [0.228, 0.412, 0.33, 0.068],
            [0.255, 0.395, 0.333, 0.057],
            [0.273, 0.366, 0.321, 0.043],
            [0.284, 0.333, 0.298, 0.029],
            [0.291, 0.337, 0.287, 0.016],
            [0.285, 0.302, 0.259, 0.003],
          ],
          bands('#E1B781', '#F3DFB6', '#E9C58D', '#CD9661', '#AB7A50', '#705447', '#4D3433'),
          { seg: 8 },
        );
        s.stamp(
          stripe(
            [
              [0.178, 0.396],
              [0.191, 0.405],
              [0.202, 0.406],
            ],
            [0.001, 0.0048, 0.001],
          ),
          '#6C4D41',
          { last: true },
        );
        s.gaze(x + 0.01, y + 0.001, 0.0136, b.v.young ? '#7C5F42' : '#F6E3AD').gaze(x + 0.011, y + 0.001, 0.0082);
      },
      { tag: b.v.young ? 'young' : '' },
    );
    b.part('jaw', 'head', [0.182, 0.342, 0], (s) => {
      s.hull(
        [
          [0.164, 0.333, 0.291, 0.037],
          [0.195, 0.347, 0.277, 0.056],
          [0.229, 0.338, 0.276, 0.05],
          [0.258, 0.342, 0.305, 0.027],
          [0.267, 0.345, 0.324, 0.011],
        ],
        bands('#352732', '#1D1A20', '#372933'),
        { seg: 6 },
      );
    });
    b.muzzle = [0.279, 0.275];
  },
};

export const FLIGHT = { macaw };
