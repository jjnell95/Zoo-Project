// Three big theropods. The hip and shoulder line is shared as a measuring
// stick. Each has its own skull, soft tissues, integument and proportions.
import { toeLeg } from './animals-limbs.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Shape, type Slice } from './animals-rig.ts';
import { keratin, orbit, plume, side, teeth, up } from './animals-paleo.ts';

const coats = {
  ceratosaurus: ['#432F2B', '#995738', '#DDAB72', '#452828', '#D1793A'],
  acrocanthosaurus: ['#25322F', '#6F764D', '#D6BF87', '#313C36', '#B37A3D'],
  yutyrannus: ['#483F43', '#A09483', '#ECE1C5', '#504341', '#AD4133'],
};

function predator(id: keyof typeof coats): RigSpec {
  const horn = id === 'ceratosaurus',
    ridge = id === 'acrocanthosaurus',
    down = id === 'yutyrannus';
  const [back, coat, cream, dark, flame] = coats[id],
    skin = shade(back, coat, cream, 46, 115);
  const face = horn ? '#B65731' : ridge ? '#927550' : '#766054';
  const y = horn ? 1.888 : ridge ? 1.824 : 2.031;
  const h = down ? 1.78 : ridge ? 1.71 : 1.62,
    end = ridge ? 2.78 : horn ? 2.67 : 2.581;
  const length = ridge ? 4.27 : down ? 3.69 : 3.9;
  return {
    size: horn ? 1.62 : ridge ? 2.78 : 2.05,
    len: length + end,
    young: 0.235,
    female: 0.97,
    plan: {
      skin: down ? 'hair' : 'hide',
      walk: 'biped',
      run: ridge ? 'biped' : 'sprint',
      stride: ridge ? 1.11 : 1.04,
      tail: 'counter',
      tailUp: 0.13,
      tailRun: 0.047,
      eat: 'gnaw',
      drink: 'peck',
      look: 0.75,
      walkNeck: -0.073,
      runNeck: -0.18,
      stoop: [0.46, 0.25],
      neckMax: 1.89,
      headDown: -0.76,
      sleep: ['sternal'],
      sit: 'perch',
      oneLeg: 0,
      heave: 0.012,
      pose(j, c) {
        const B = c.phase * 2 * Math.PI,
          k = c.mv * (1 - c.p.still);
        for (const i of j.rig.arms) {
          const d = j.rig.parts[i].side;
          j.rz[i] = -0.28 * c.p.df + d * 0.155 * k * Math.sin(B - 0.48) - 0.19 * c.p.foldH;
          j.rx[i] = -d * (0.07 * c.run + 0.16 * c.p.fan + 0.025 * Math.sin(c.t * 2.1));
        }
        if (down) j.rz[j.at('ruff')] = 0.18 * c.p.fan + 0.03 * k * Math.sin(2 * B - 0.83);
      },
    },
    build(b) {
      const young = b.v.young,
        tag = young ? 'chick' : '',
        ornaments = { tag };
      const arc = (s: Shape, x: number, top: number, base: number, w: number) =>
        s.stamp(
          stripe(
            [
              [x, top],
              [x - 0.07, top * 0.55 + base * 0.45],
              [x + 0.035, base],
            ],
            [w, w * 0.68, 0.007],
          ),
          dark,
          { min: 0.38 },
        );
      b.part('torso', null, [0, h, 0], (s) => {
        const slices: Slice[] = ridge
          ? [
              [-0.71, 1.996, 1.455, 0.232],
              [-0.48, 2.197, 1.317, 0.311],
              [-0.11, 2.292, 1.176, 0.415, 0.404],
              [0.31, 2.34, 1.065, 0.434, 0.407],
              [0.66, 2.316, 1.041, 0.421, 0.428],
              [1.01, 2.18, 1.149, 0.343, 0.409],
              [1.263, 1.986, 1.37, 0.25],
            ]
          : down
            ? [
                [-0.64, 1.981, 1.481, 0.22],
                [-0.423, 2.141, 1.32, 0.31],
                [0.012, 2.247, 1.245, 0.415],
                [0.48, 2.205, 1.14, 0.449],
                [0.782, 2.125, 1.153, 0.419],
                [1.038, 2.041, 1.286, 0.368],
                [1.228, 1.989, 1.5, 0.28],
              ]
            : [
                [-0.642, 1.805, 1.323, 0.207],
                [-0.412, 1.954, 1.22, 0.306],
                [-0.134, 2.004, 1.071, 0.386],
                [0.233, 1.998, 1.008, 0.411],
                [0.667, 1.916, 0.986, 0.385],
                [0.992, 1.881, 1.121, 0.316],
                [1.17, 1.826, 1.306, 0.202],
              ];
        s.hull(slices, skin, { seg: 10, soft: 16 });
        if (down) {
          plume(s, [-0.432, 2.044, 0.062], [0.038, 2.197, 0.06], 5, 0.29, -0.1, [coat, '#655A55', back], 0.108, true);
          plume(s, [0.024, 2.2, 0.06], [0.989, 2.066, 0.091], 9, 0.329, -0.102, ['#756A5D', back, '#594F4E'], 0.13, true);
          plume(s, [0.249, 1.667, 0.39], [0.86, 1.668, 0.375], 6, 0.256, 0.199, [coat, '#918373', '#776C61'], 0.178);
        } else {
          for (let i = 0; i < 6; i++) arc(s, -0.39 + i * 0.269, ridge ? 2.31 : 2.029, 1.34 + 0.18 * Math.cos(2.6 * i), 0.083);
          if (horn)
            for (let i = 0; i < 16; i++) {
              const x = -0.46 + i * 0.101;
              s.stud([x, 1.949 - 0.097 * x * x, 0], up, 0.041, 0.119 + 0.016 * Math.cos(1.1 * i), '#64382B', { lean: [-0.03, 0, 0] });
            }
          if (s.fine)
            for (let i = 0; i < 6; i++) s.stamp(blot(-0.314 + i * 0.259, 1.468 + 0.082 * Math.sin(i * 1.93), 0.031, 5, 0.1), cream);
        }
      });
      b.part('neck', 'torso', [0.988, h - 0.068, 0], (s) => {
        s.limb(
          [
            [0.884, h - 0.094, 0.344, 0.313],
            [1.129, h - 0.041, 0.361, 0.295],
            [1.387, y, 0.303, 0.247],
            [1.628, y + 0.111, 0.281, 0.234],
            [1.878, y + 0.122, 0.212, 0.181],
          ],
          skin,
          { seg: 9, soft: 16 },
        );
        s.stamp(
          stripe(
            [
              [1.12, h - 0.077],
              [1.434, y + 0.015],
              [1.849, y + 0.166],
            ],
            [0.024, 0.069, 0.081],
          ),
          dark,
          { min: 0.39 },
        );
        if (horn)
          for (let i = 0; i < 5; i++)
            s.stud([1.309 + 0.112 * i, y + 0.205 + 0.116 * Math.sin((i + 0.3) * 0.46), 0], up, 0.043, 0.112, back);
      });
      if (down)
        b.part('ruff', 'neck', [1.531, 2.135, 0], (s) => {
          plume(s, [1.157, 1.961, 0.212], [1.561, 2.224, 0.213], 6, 0.196, 0.186, ['#C1AD91', coat, '#89715E'], 0.117);
          plume(s, [1.263, 2.178, 0.092], [1.807, 2.333, 0.088], 9, 0.284, -0.142, [cream, '#CABBA3', '#A79583'], 0.117, true);
        });
      b.part(
        'head',
        'neck',
        [1.746, y + 0.091, 0],
        (s) => {
          const faceLine: Slice[] = ridge
            ? [
                [1.63, 0.269, -0.068, 0.123],
                [1.785, 0.421, -0.085, 0.25],
                [1.986, 0.383, -0.044, 0.249],
                [2.197, 0.309, -0.034, 0.19],
                [2.388, 0.302, -0.066, 0.153],
                [2.66, 0.251, -0.052, 0.124],
                [2.754, 0.165, -0.022, 0.09],
                [end, 0.107, 0.022, 0.039],
              ]
            : horn
              ? [
                  [1.62, 0.227, -0.072, 0.138],
                  [1.813, 0.339, -0.081, 0.209],
                  [1.966, 0.34, -0.046, 0.196],
                  [2.211, 0.254, -0.044, 0.149],
                  [2.419, 0.238, -0.067, 0.151],
                  [2.602, 0.187, -0.034, 0.126],
                  [end, 0.084, -0.008, 0.049],
                ]
              : [
                  [1.596, 0.227, -0.078, 0.118],
                  [1.784, 0.355, -0.108, 0.208],
                  [1.993, 0.35, -0.042, 0.217],
                  [2.148, 0.262, -0.041, 0.164],
                  [2.358, 0.241, -0.038, 0.127],
                  [2.51, 0.205, -0.03, 0.115],
                  [end, 0.117, 0.015, 0.043],
                ];
          s.hull(
            faceLine.map(([x, t, b, w]) => [x, t + y, b + y, w]),
            shade(back, face, dark, 40, 128),
            { seg: 10 },
          );
          s.stamp(
            stripe(
              [
                [1.683, y + 0.103],
                [1.955, y + 0.178],
                [2.278, y + 0.099],
                [end - 0.121, y + 0.092],
              ],
              [0.039, 0.083, 0.049, 0.019],
            ),
            dark,
          );
          s.stamp(blot(end - 0.14, y + 0.132, 0.029, 7, 0.05, 1.38, 0.65), '#291F1F', { eps: 0.014 });
          if (s.fine)
            s.stamp(
              stripe(
                [
                  [1.88, y + 0.027],
                  [2.167, y + 0.002],
                  [end - 0.089, y + 0.012],
                ],
                [0.014, 0.019, 0.009],
              ),
              '#382225',
            );
          orbit(s, 1.961, y + 0.182, 0.044, down ? '#F5B455' : '#E8AF45', dark);
          const k = young ? 0.42 : 1;
          if (horn) {
            // One compressed nasal horn in front of two shorter lacrimal horns.
            s.plate(
              [
                [-0.113, 0],
                [-0.052, 0.15 * k],
                [0.078, 0.23 * k],
                [0.094, 0.13 * k],
                [0.076, -0.014],
              ],
              [2.388, y + 0.213, 0],
              [1, 0, 0],
              up,
              flame,
              { thick: 0.052, round: true },
            );
          }
          for (const d of [-1, 1]) {
            const z = d * 0.154;
            s.limb(
              [
                [1.84, y + 0.283, 0.041, 0.045],
                [1.994, y + 0.32, horn ? 0.074 * k : 0.054, 0.048],
                [2.113, y + 0.276, 0.045, 0.037],
                [down ? 2.357 : 2.215, y + 0.21, 0.025, 0.025],
              ],
              young ? coat : flame,
              { z: [z * 0.84, z, z * 0.93, z * 0.6], seg: 5 },
            );
            if (horn) s.stud([2.033, y + 0.341, z], [-0.15, 1, 0.18 * d], 0.057, 0.116 * k, flame);
          }
          teeth(s, [2.025, y - 0.037, 0.102], [end - 0.083, y - 0.028, 0.065], 11, horn ? 0.094 : 0.069);
        },
        ornaments,
      );
      b.part('jaw', 'head', [1.835, y - 0.024, 0], (s) => {
        s.hull(
          [
            [1.731, y - 0.015, y - 0.162, 0.103],
            [1.932, y - 0.024, y - (ridge ? 0.253 : 0.205), 0.183],
            [2.184, y - 0.036, y - (ridge ? 0.224 : 0.166), 0.143],
            [end - 0.14, y - 0.041, y - 0.159, 0.113],
            [end - 0.04, y - 0.009, y - 0.113, 0.084],
            [end - 0.018, y - 0.034, y - 0.087, 0.031],
          ],
          shade('#925159', face, cream, 57, 98),
        );
        s.stamp(
          stripe(
            [
              [1.905, y - 0.041],
              [2.182, y - 0.064],
              [end - 0.069, y - 0.048],
            ],
            [0.011, 0.018, 0.012],
          ),
          dark,
          { min: 0.45 },
        );
        if (s.fine) teeth(s, [2.051, y - 0.05, 0.074], [end - 0.112, y - 0.042, 0.053], 9, 0.047, true);
      });
      b.muzzle = [end, y - 0.022];

      const v = h - 0.028,
        k = ridge ? 0.141 : 0;
      b.part('tail', 'torso', [-0.48, v, 0], (s) => {
        s.hull(
          [
            [-1.736, v + 0.151, v - 0.182, 0.125],
            [-1.333, v + 0.229 + k * 0.3, v - 0.226, 0.188],
            [-0.855, v + 0.258 + k, v - 0.287, 0.243],
            [-0.337, v + 0.342 + k, v - 0.344, 0.313],
          ],
          skin,
        );
        if (down) plume(s, [-1.581, v + 0.122, 0.044], [-0.424, v + 0.279, 0.076], 8, 0.265, -0.062, [back, coat, '#796A62'], 0.129, true);
        else for (let i = 0; i < 4; i++) arc(s, -0.735 - i * 0.262, v + 0.37 + k, v - 0.214 + i * 0.033, 0.088);
      });
      b.part('tail2', 'tail', [-1.61, v, 0], (s) => {
        s.hull(
          [
            [-2.808, v - 0.009, v - 0.169, 0.067],
            [-2.306, v + 0.078, v - 0.167, 0.088],
            [-1.544, v + 0.172, v - 0.188, 0.149],
          ],
          skin,
        );
        for (let i = 0; i < 4; i++) arc(s, -1.815 - i * 0.236, v + 0.22, v - 0.134 + i * 0.011, 0.066);
      });
      b.part('tail3', 'tail2', [-2.733, v - 0.087, 0], (s) => {
        s.hull(
          [
            [-length, v - 0.269, v - 0.287, 0.008],
            [-3.416, v - 0.124, v - 0.198, 0.032],
            [-2.635, v + 0.02, v - 0.176, 0.074],
          ],
          bands(dark, coat),
          { seg: 6 },
        );
        if (down) plume(s, [-3.554, v - 0.161, 0.013], [-2.672, v - 0.04, 0.04], 6, 0.209, 0.033, [back, coat, '#796A62'], 0.114, true);
      });
      b.pair(
        'arm',
        'torso',
        [0.901, h - 0.094, 0.282],
        (s) => {
          const wrist = h - (horn ? 0.484 : 0.599),
            z = down ? 0.413 : 0.377;
          s.limb(
            [
              [0.916, h + 0.029, 0.106, 0.083],
              [0.864, h - 0.151, 0.139, 0.118],
              [0.785, h - 0.357, 0.089, 0.07],
              [1.014, wrist + 0.07, 0.066, 0.054],
              [1.093, wrist, 0.042, 0.054],
            ],
            bands(coat, coat, face, face),
            { z: [0.261, 0.318, 0.355, z, z] },
          );
          for (let i = 0; i < 3; i++) {
            const x = 1.072 + i * 0.052,
              y = wrist - 0.119 - (i === 1 ? 0.039 : 0);
            s.limb(
              [
                [1.093, wrist + 0.016, 0.032],
                [x, y, 0.024],
              ],
              face,
              { z: [z, z - 0.031], seg: 4, caps: 'none' },
            );
            s.tube(
              [
                [x + 0.004, y + 0.009, z - 0.021],
                [x - 0.041, y - 0.031, z - 0.059],
              ],
              [0.024, 0.015],
              keratin,
              4,
            );
            s.stud([x - 0.041, y - 0.031, z - 0.059], [-1, 0.34, -0.38], 0.016, 0.054, keratin, { sides: 4 });
          }
          if (down)
            for (let i = 0; i < 5; i++)
              s.lock([0.866, h - 0.26 + i * 0.034, 0.388], [0.637, h - 0.424 + i * 0.058, 0.417], 0.076, side, back, cream);
        },
        { chiral: true },
      );
      toeLeg(b, {
        hip: [0.006, h, 0.304],
        knee: [0.463, h * 0.674],
        ankle: [-0.165, h * 0.319],
        ball: [0.063, 0.119],
        thigh: ridge ? 0.331 : 0.293,
        wide: 0.195,
        calf: ridge ? 0.178 : 0.157,
        shin: ridge ? 0.113 : 0.095,
        bone: ridge ? 0.093 : 0.08,
        toe: 0.385,
        tw: 0.053,
        up: bands(coat, coat, down ? '#8D8279' : coat),
        kneePad: coat,
        low: bands(coat, coat, '#675045'),
        foot: '#53433F',
        claw: keratin,
        mark(s) {
          if (down)
            for (let i = 0; i < 5; i++)
              s.lock(
                [0.011 + i * 0.073, h - 0.202 - i * 0.048, 0.463],
                [0.009 + i * 0.054, h - 0.44 - i * 0.05, 0.437],
                0.146,
                side,
                coat,
                cream,
              );
          else for (let i = 0; i < 3; i++) arc(s, -0.159 + i * 0.143, h + 0.218, h - 0.139 - 0.067 * i, 0.057);
        },
      });
    },
  };
}

export const COAST_HUNTERS = {
  ceratosaurus: predator('ceratosaurus'),
  acrocanthosaurus: predator('acrocanthosaurus'),
  yutyrannus: predator('yutyrannus'),
};
