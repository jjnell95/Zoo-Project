// The wind-scoured tree line, the low tundra and the edge of a glacier.
import { by, type Grow } from './models-trees.ts';
import { blend, crown, ramp, rgb, shade } from './models-foliage.ts';
import { blade, lathe, orb, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import { bloom, fall, foliage, frost, jade, lime, ray, root, rosette, sage, spires } from './models-wild.ts';

const needles: Tones = ['#89B78B', '#346D57', '#173E40'];
const hemlock: Grow = (k, v, s, r) => {
  const snow = s === 'winter',
    tone = snow ? frost : needles;
  // A hemlock's leader bends over and its sprays droop at the tips.
  k.add(
    pipe([root, [0.022, 0.49, 0], [0, 1.37, 0.038], [0.057, 1.86, 0.027], [0.118, 1.81, 0.02]], [0.087, 0.055, 0.026, 0.009, 0.002], 7),
    '#58443F',
  );
  for (let level = 0; level < 9; level++) {
    const f = level / 9,
      y = 0.38 + 1.45 * f,
      width = (1 - f) ** 0.81 * 0.47 + 0.078;
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5 + level * 1.88 + v,
        span = width * (0.78 + 0.28 * r());
      const pt = (t: number) => ray(a, t * span, y + span * t * (0.19 - 0.41 * t));
      const mid = pt(0.58),
        tip = pt(1);
      if (level < 5) k.add(rod(pt(0), mid, 0.014, 4, 0.004), '#635440');
      k.frond('pine', [pt(0), mid, tip], [0.117, 0.194, 0.106], ramp(tone, 0.08 + f * 0.31), {
        tip: ramp(tone, 0.69 + f * 0.26),
        n: ray(a, 0.92, 0.81),
      });
      for (const side of [-1, 1]) {
        k.frond('cedar', [mid, ray(a + 0.72 * side, 0.33 * span, -0.099, mid)], 0.105, ramp(tone, 0.13 + 0.23 * f), {
          tip: ramp(tone, 0.56 + 0.25 * r()),
        });
      }
      k.bunch('pine', mid, 0.138, ramp(tone, 0.27 + 0.37 * f), ray(a, 1, 0.4), i % 4, 0.84);
      if (snow || level % 3 === 0)
        k.bunch('tuft', ray(a, 0, 0.043, mid), 0.129, snow ? rgb('#F0F9FF') : ramp(tone, 0.58 + 0.31 * f), ray(a, 0.68, 0.76), i % 4, 0.68);
    }
  }
  k.frond(
    'pine',
    [
      [0.012, 1.59, 0.023],
      [0.057, 1.86, 0.027],
      [0.143, 1.77, 0.01],
    ],
    0.09,
    ramp(tone, 0.48),
    { tip: ramp(tone, 1) },
  );
};

const birch: Grow = (k, v, s, r) => {
  const heads: number[][] = [];
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4 + v,
      base = ray(a, 0.046, 0),
      mid = ray(a, 0.146, 0.106),
      tip = ray(a + 0.15, 0.22, 0.22 + r() * 0.172);
    k.add(pipe([base, mid, tip], [0.018, 0.011, 0.004], 4), '#704439');
    heads.push([...tip, 0.132, 0.089]);
    for (let i = 0; i < 3; i++) {
      const d = a + i * 2.1,
        end = ray(d, 0.084, 0.096, tip);
      k.add(rod(tip, end, 0.006, 3, 0.0024), '#845B49');
      if (s === 'winter') {
        k.bunch('winter', end, 0.096, rgb('#84695E'), ray(d, 0.8, 0.8), i);
      } else if (i === 0) {
        k.add(rod(end, ray(a, 0.022, -0.077, end), 0.009, 4, 0.005), '#BE7538');
      }
    }
  }
  if (s !== 'winter') crown(k, by(s, lime, jade, fall, frost), heads, 780 + v, 4, { leaf: 'small', size: 0.095, flat: 0.86, dense: 0.69 });
};

const crowberry: Grow = (k, v, s, r) => {
  const tone = by(s, lime, needles, fall, sage);
  for (let j = 0; j < 14; j++) {
    const a = j * 2.4 + v,
      p = ray(a, 0.081 + 0.161 * r(), 0.09 + 0.091 * r());
    k.add(pipe([root, ray(a, 0.131, 0.058), p], [0.009, 0.006, 0.003], 3), '#6F4844');
    for (let i = 0; i < 6; i++) {
      const q = ray(a + 2.4 * i, 0.051, 0.028 * r(), p);
      k.bunch('cedar', q, 0.079, ramp(tone, 0.16 + 0.71 * r()), ray(i, 0.84, 1), i % 4, 0.81);
    }
    if (s === 'winter') continue;
    for (let i = 0; i < 3; i++) k.add(orb(0.017, 5, 2), s === 'spring' ? '#D6636A' : '#272035', { p: ray(a + i * 2.1, 0.038, 0.044, p) });
  }
};

const lichen: Grow = (k, v, s, r) => {
  const tone: Tones = s === 'winter' ? frost : ['#EBEAC9', '#BAC696', '#6C8067'];
  for (let i = 0; i < 32; i++) {
    const a = 2.4 * i + v,
      h = 0.069 + r() * 0.081,
      base = ray(a, 0.26 * Math.sqrt(i / 32), 0.003),
      tip = ray(a, 0.043, h, base);
    k.frond('net', [base, tip], 0.069, ramp(tone, 0.11), { tip: ramp(tone, 0.96) });
    for (let j = 0; j < 4; j++) {
      const p = ray(j * 1.57, 0.043, 0.016 * r(), tip);
      k.bunch('thorn', p, 0.052, ramp(tone, 0.57 + 0.43 * r()), ray(j, 0.71, 0.81), j, 0.94);
    }
  }
};

function cushions(pink: boolean): Grow {
  return (k, v, s, r) => {
    const tone = by(s, lime, pink ? jade : needles, pink ? sage : fall, frost);
    for (let i = 0; i < 9; i++) {
      const a = 2.4 * i + v,
        p = ray(a, 0.196 * Math.sqrt(i / 9), 0.054 + 0.028 * r());
      k.add(orb(0.103, 5, 3), tone[2], { p: [p[0], 0, p[2]], s: [1, 0.46, 1] });
      for (let j = 0; j < 12; j++) {
        const pos = ray(j * 2.4, 0.101 * Math.sqrt(j / 12), 0.031 - j * 0.0028, p);
        k.bunch('rosette', pos, 0.044, ramp(tone, 0.23 + r() * 0.59), ray(j, 0.74, 1), j % 4, 0.83);
        if (s !== 'winter' && j % 2 === 0)
          k.bunch(
            'petal',
            ray(0, 0, 0.026, pos),
            pink ? 0.024 : 0.031,
            shade(rgb(pink ? '#FF79AE' : '#B147D9'), 0.76 + r() * 0.51),
            [0, 0.95, 0.13],
            j % 4,
          );
      }
    }
  };
}

function flowers(id: 'poppy' | 'avens' | 'buttercup'): Grow {
  return (k, v, s, r) => {
    const poppy = id === 'poppy',
      avens = id === 'avens';
    rosette(k, r, 21, 0.226, 0.093, 0.054, foliage(s, poppy ? sage : jade), poppy ? 'fern' : 'compound');
    if (s === 'winter') return;
    for (let i = 0; i < (avens ? 4 : 6); i++) {
      const a = i * 2.4 + v,
        h = 0.104 + 0.086 * r(),
        top = ray(a, 0.062 + 0.126 * r(), h);
      k.add(pipe([ray(a, 0.06, 0), ray(a, 0.11, h * 0.69), top], [0.005, 0.004, 0.0028], 4), poppy ? '#807444' : '#7B9C47');
      if (s === 'autumn') {
        k.bunch('puff', top, 0.034, rgb('#E7DAAE'), ray(a, 0.42, 0.8), i % 4);
      } else {
        const petal = avens ? '#FFFFF1' : poppy ? ['#FFD83E', '#FFF4BA', '#FFB71C'][v] : '#FFDE05';
        bloom(k, top, a, petal, poppy ? 0.064 : 0.047, avens ? 8 : poppy ? 4 : 5, poppy ? 0.75 : avens ? 0.23 : 0.47);
      }
    }
  };
}

const lily: Grow = (k, v, s, r) => {
  rosette(k, r, 15, 0.242, 0.226, 0.046, foliage(s), 'silver');
  if (s === 'winter') return;
  for (let j = 0; j < 5; j++) {
    const a = j * 2.4 + v,
      p = ray(a, 0.089, 0.22 + r() * 0.026),
      q = ray(a, 0.072, 0.019, p),
      tip = ray(a, 0.096, -0.036, p);
    k.add(pipe([ray(a, 0.047, 0), p, q, tip], [0.005, 0.004, 0.003, 0.002], 4), '#72842B');
    for (let i = 0; i < 6; i++) {
      const d = a + (i * TAU) / 6;
      k.sheet(
        blade(tip, d, 0.083, 0.033, -0.25, -1.9, 5, (t) => Math.sin(0.38 + Math.PI * 0.85 * t)),
        i % 2 ? '#FFD01D' : '#FFE258',
      );
      k.add(rod(tip, ray(d, 0.015, -0.048, tip), 0.003, 3, 0.002), '#CC6315');
    }
  }
};

const blue = rgb('#28699E'),
  cyan = rgb('#5ED7F5'),
  white = rgb('#F4FFFF');
function ice(arch: boolean, berg: boolean): Grow {
  return (k, v, _s, r) => {
    // Blue compressed ice underneath. Thin slanting bands and white
    // frost gather on upturned facets.
    const strata = (x: number, y: number, z: number, up: number) => {
      const vein = Math.sin(34 * (y - 0.14 * x + 0.08 * z) + v + Math.sin(x * 4));
      const face = blend(blue, cyan, 0.41 + 0.21 * vein + 0.17 * Math.sin(x * 23 + z * 14));
      return blend(face, white, Math.min(0.97, Math.max(0.013, 0.11 + up * 0.63 + y * 0.27 + 0.14 * vein)));
    };
    if (arch) {
      const path: V3[] = [],
        radii: number[] = [];
      for (let j = 0; j <= 16; j++) {
        const a = (TAU * j) / 32;
        path.push([0.413 * Math.cos(a), 0.845 * Math.sin(a), 0.044 * Math.sin(4 * a + v)]);
        radii.push(0.123 + 0.036 * r() + 0.035 * Math.abs(Math.cos(a)));
      }
      k.dress(pipe(path, radii, 8, 0.12), strata);
      for (let i = 0; i < 10; i++) {
        const p = path[3 + i],
          l = 0.18 + r() * 0.191;
        k.dress(pipe([p, ray(0, 0, -0.133, p), ray(0, 0.006, -l, p)], [0.068, 0.042, 0.001], 5), strata);
      }
    }
    for (let j = 0; j < (arch ? 6 : 9); j++) {
      const a = j * 2.4 + v,
        d = j === 0 ? 0 : 0.161 + 0.224 * r(),
        h = arch ? 0.21 + r() * 0.23 : (j === 0 ? 1 : 0.33 + r() * 0.42) * (berg ? 0.64 : 1.25);
      const p: V3 = arch ? [(j % 2 ? 1 : -1) * (0.39 + r() * 0.068), 0, 0.25 - j * 0.086] : ray(a, d, 0);
      const w = (j === 0 && !arch ? 0.265 : 0.152) + 0.042 * r();
      k.dress(
        lathe(
          [
            [w, 0],
            [w * 0.94, h * 0.29],
            [w * 0.79, h * 0.4],
            [w * 0.85, h * 0.45],
            [w * 0.72, h * 0.82],
            [w * 0.64, h],
            [0, h * 1.01],
          ],
          6,
          { seed: v * 31 + j, wob: 0.21, stagger: true },
        ),
        strata,
        { p, r: [0, a, 0] },
      );
    }
  };
}

export const ALPINE = {
  arctic_poppy: flowers('poppy'),
  purple_saxifrage: cushions(false),
  dwarf_birch: birch,
  mountain_avens: flowers('avens'),
  reindeer_lichen: lichen,
  crowberry,
  arctic_lupine: spires('lupine'),
  mountain_hemlock: hemlock,
  glacier_lily: lily,
  moss_campion: cushions(true),
  snow_buttercup: flowers('buttercup'),
  fireweed: spires('fireweed'),
  serac: ice(false, false),
  ice_arch: ice(true, false),
  iceberg: ice(false, true),
} satisfies Record<string, Grow>;
