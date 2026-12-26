// Wetland builders. The tall bank plants root on the bottom. Lily pads
// and smaller floating plants take the surface of the pond as their base.
import { bark as barkColor, by, type Grow } from './models-trees.ts';
import { crown, ramp, rgb } from './models-foliage.ts';
import { blade, lathe, orb, pipe, rod, TAU, type V3 } from './models-util.ts';
import { bloom, fall, foliage, frost, jade, lime, ray, root, rosette, sage, spires, straw } from './models-wild.ts';

const tupelo: Grow = (k, v, s, r) => {
  const bark = ['#785F4C', '#695747', '#5F5044'][v], paint = barkColor(bark,1.82,.17);
  k.round(62, () => k.dress(
    pipe(
      [root, [0.029, 0.21, 0], [0, 0.48, 0.015], [-0.04, 0.84, 0], [0.01, 1.24, 0.035], [0, 1.69, 0]],
      [.26,.179,.101,.076,.058,.02],
      10,
      .127,
    ),
    paint,
  ));
  for (let i=0; i<6; i++) {
    const a = i*TAU/6 + v + .39*r(), turn = .37*(r()-.5), length = .34+r()*.16;
    // Shallow, wandering buttresses. Bury the tip in the soil.
    k.round(73, () => k.dress(
      pipe([ray(a,.07,.3+r()*.21),ray(a-turn,.155,.184),ray(a,.259,.063),ray(a+turn,length,-.014)],
        [.029,.078,.055,.021],4),
      paint,
    ));
  }
  const heads = [[0,1.73,.03,.326,.331]];
  for (let i = 0; i < 7; i++) {
    const a = 2.4*i + v + .34*r(),
      y = .714 + .099*i,
      end = ray(a,(.41-.022*i)*(.86+.34*r()), y+.32+r()*.20);
    k.add(pipe([[0, y, 0], ray(a, 0.2, y + 0.105), end], [0.045, 0.031, 0.006], 4), bark);
    k.add(rod(ray(a, 0.21, y + 0.14), ray(a - 0.43, 0.36, end[1] - 0.07), 0.021, 4, 0.004), bark);
    heads.push([...end,(.297-i*.007)*(.88+.21*r()),.188+r()*.11]);
    // Loose strands of epiphytes hang below the foliage.
    for (let j = 0; j < 3; j++) {
      const p = ray(j*2.09 + v*.74,.087+r()*.082,-.067,end), l = .093+r()*.31;
      k.frond('strand',[p,ray(a,.027,-l*.54,p),ray(a+.4,.054,-l,p)],
        [.034,.057,.027],rgb('#49624D'),{tip:rgb('#A6B591')});
    }
  }
  if (s === 'winter') {
    for (const [x, y, z] of heads)
      for (let j = 0; j < 7; j++) k.bunch('winter', [x, y + 0.05, z], 0.24, rgb('#745F4D'), [x, 1, z], j, 1.08);
  } else crown(k, by(s, lime, jade, fall, frost), heads, 190 + v, 5, { leaf: 'fig', size: 0.222, dense: 0.6 });
};

const palmetto: Grow = (k, v, s, r) => {
  k.add(
    lathe(
      [
        [0.087, 0],
        [0.068, 0.15],
        [0.076, 0.2],
        [0, 0.21],
      ],
      7,
      { wob: 0.12, seed: v },
    ),
    '#67452D',
  );
  const colors = s === 'winter' ? sage : jade;
  for (let i = 0; i < 16; i++) {
    const t = i / 16,
      a = i * 2.4 + v,
      p = ray(a, 0.031, 0.126);
    const q = ray(a, 0.024 + 0.147 * t, 0.321 - 0.186 * t + 0.044 * r());
    k.add(rod(p, q, 0.006, 3, 0.004), '#7D8D42');
    const h = 0.17 - 0.23 * t,
      end = ray(a, 0.063 + 0.111 * t, h, q);
    k.frond('fan', [q, ray(a, 0.072, h * 0.72 + 0.027, q), end], [0.081, 0.125, 0.121], ramp(colors, 0.3), {
      tip: ramp(colors, 0.97 - 0.37 * t),
    });
    if (i % 3 === 0)
      for (let j = -3; j <= 3; j++) {
        const dir = a + j * 0.32;
        k.sheet(blade(q, dir, 0.183 + r() * 0.04, 0.029, 1.2 - 1.36 * t - 0.057 * Math.abs(j), 0.49, 2), colors[i % 2]);
      }
  }
};

const fern: Grow = (k, v, s, r) => {
  const tone = foliage(s, jade);
  rosette(k, r, 25, 0.314, 0.435, 0.089, tone, 'fern');
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4 + v,
      h = 0.31 + r() * 0.123,
      p = ray(a, 0.073, h);
    k.add(pipe([root, ray(a, 0.055, h * 0.52), p], [0.005, 0.004, 0.002], 3), '#875339');
    k.frond('spire', [ray(a, 0.066, h * 0.77), p], 0.03, rgb('#974B2C'), { tip: rgb('#DC9739') });
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const x = ray(a, 0.055, 0.064 + i * 0.048);
        k.frond('fern', [x, ray(a + 0.91 * side, 0.123, 0.072, x)], 0.032, ramp(tone, 0.38), { tip: ramp(tone, 0.88) });
      }
  }
};

const buttonbush: Grow = (k, v, s, r) => {
  const heads: number[][] = [],
    tone = by(s, lime, jade, fall, frost);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + v,
      f = i / 8,
      p = ray(a, 0.057 + 0.168 * f, 0.52 - 0.193 * f + 0.075 * r());
    k.add(pipe([root, ray(a, 0.057, 0.232), p], [0.017, 0.011, 0.004], 4), '#71503A');
    heads.push([...p, 0.126, 0.108]);
    if (s === 'winter') {
      k.bunch('winter', p, 0.135, rgb('#8D7960'), ray(a, 0.69, 0.34), i % 4);
      continue;
    }
    for (const side of [-1, 1]) {
      const c = ray(a + 0.44 * side, 0.096, 0.102 + r() * 0.026, p);
      k.add(rod(p, c, 0.0032, 3), '#77903C');
      k.add(orb(0.031, 5, 2), s === 'autumn' ? '#A84622' : '#FFEBA1', { p: c });
      k.bunch('puff', ray(a, 0, 0.03, c), 0.052, rgb(s === 'autumn' ? '#CC5924' : '#FFFEED'), ray(a, 0.63, 0.63), i % 4);
    }
  }
  if (s !== 'winter') crown(k, tone, heads, 802 + v, 4, { leaf: 'broad', size: 0.109, dense: 0.8 });
};

function spathes(yellow: boolean): Grow {
  return (k, v, s, r) => {
    const tone = foliage(s, yellow ? lime : jade);
    rosette(k, r, 12, 0.25, 0.223, 0.071, tone, 'fig');
    // Fold each broad leaf around a pronounced midrib.
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + v,
        h = 0.28 + r() * 0.041;
      k.bladeSurface(
        'solid',
        4,
        2,
        (u, t) => {
          const base = ray(a, t * (0.13 + j * 0.034), h * t * (1.23 - t * (0.24 + j * 0.084)) + 0.018 * u * u);
          return ray(a + Math.PI / 2, u * (0.003 + 0.076 * Math.sin(t * Math.PI)), 0, base);
        },
        ramp(tone, 0.19),
        ramp(tone, 0.84),
      );
    }
    if (s === 'winter') return;
    for (let j = 0; j < 4; j++) {
      const a = j * 2.4 + v,
        p = ray(a, 0.087 + j * 0.017, 0.149 + r() * 0.055);
      k.add(rod(root, p, 0.008, 4), '#719345');
      k.bladeSurface(
        'solid',
        5,
        4,
        (u, t) => {
          const turn = a + u * (2.14 - 1.04 * t);
          const radius = Math.sin(t * Math.PI) * 0.047;
          return ray(turn, radius, 0.142 * t, ray(a, 0.067 * t * t, 0, p));
        },
        rgb(yellow ? '#E18A03' : '#A4BD6A'),
        rgb(yellow ? '#FFDF36' : '#FFFDEF'),
      );
      k.add(rod(p, ray(a, 0.006, 0.098, p), 0.013, 6, 0.009), yellow ? '#AEC43C' : '#FFB31A');
    }
  };
}

function rush(cat: boolean): Grow {
  return (k, v, s, r) => {
    const tone = foliage(s, cat ? jade : sage);
    for (let j = 0; j < 5; j++) {
      const p = ray(j * 2.4 + v, 0.035 + j * 0.038, 0);
      rosette(k, r, cat ? 12 : 16, 0.156, cat ? 0.59 : 0.42, cat ? 0.018 : 0.009, tone, 'ribbon', p);
      const h = (cat ? 0.49 : 0.31) + 0.06 * r(),
        top = ray(j, 0.042, h, p);
      k.add(rod(p, top, 0.006, 4, 0.004), tone[1]);
      if (cat) {
        k.add(
          pipe([top, ray(j, 0.006, 0.013, top), ray(j, 0.013, 0.105, top), ray(j, 0.014, 0.122, top)], [0.009, 0.021, 0.019, 0.006], 6),
          s === 'winter' ? '#C9A06D' : '#703C20',
        );
        k.add(rod(ray(j, 0.014, 0.118, top), ray(j, 0.016, 0.181, top), 0.004, 4, 0.002), '#B98639');
      } else {
        k.bunch('umbels', top, 0.035, rgb('#A96423'), [0, 0.8, 1], j, 1.19);
        k.add(rod(top, ray(j, 0.009, 0.116, top), 0.004, 4, 0.002), tone[1]);
      }
    }
  };
}

const marigold: Grow = (k, v, s, r) => {
  rosette(k, r, 27, 0.245, 0.17, 0.043, foliage(s), 'fig');
  if (s === 'winter') return;
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4 + v,
      p = ray(a, 0.07 + 0.149 * r(), 0.14 + r() * 0.117);
    k.add(rod(root, p, 0.006, 4, 0.003), '#74942D');
    bloom(k, p, a, '#FFC900', 0.054, 5, 0.49);
  }
};

const duckweed: Grow = (k, v, s, r) => {
  const tone = s === 'autumn' ? straw : lime;
  for (let i = 0; i < 67; i++) {
    const a = i * 2.4 + v,
      p = ray(a, 0.29 * Math.sqrt(r()), 0.005 + r() * 0.017);
    // Pairs of adjoining flat fronds form a raft.
    for (let j = 0; j < 2; j++) {
      const d = a + j * 2.29,
        l = 0.03 + r() * 0.02;
      // Keep each frond as one leaf run so distant views thin out the
      // raft evenly. Individual lobes are smaller than one LOD cell.
      k.frond('fig', [p, ray(d, 0.57 * l, 0.008, p), ray(d, l, 0.003, p)], l * 0.57, rgb(tone[(i + j) % 3]), {
        tip: rgb(tone[(i + j) % 2]),
        n: [0, 1, 0],
      });
    }
  }
};

const clover: Grow = (k, v, s, r) => {
  const tone = s === 'autumn' ? straw : jade;
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + v,
      p = ray(a, 0.29 * Math.sqrt(i / 13), 0.018 + 0.083 * r());
    k.add(rod(ray(a, -0.028, -p[1], p), p, 0.0035, 3), '#75873E');
    for (let j = 0; j < 4; j++) {
      const d = a + (j * Math.PI) / 2;
      k.sheet(
        blade(p, d, 0.06, 0.053, 0.33, 0.23, 3, (t) => t * 1.39),
        tone[(j + i) % 3 === 0 ? 0 : 1],
      );
    }
  }
};

const pondLily: Grow = (k, v, s, r) => {
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + v,
      p = ray(a, 0.065 + 0.19 * Math.sqrt(i / 6), 0.013 + 0.009 * r());
    // Broad, deeply notched pad, raised edge and pale radial veins.
    for (let j = 0; j < 10; j++) {
      const edge = (n: number) => ray(a + 0.16 + 0.593 * n, 0.101 + 0.014 * Math.sin(0.59 * n), 0.009 + 0.003 * Math.sin(n), p);
      k.sheet([[p, edge(j), edge(j + 1)]], i % 2 ? '#539425' : '#638B2D');
      if (j % 2 === 0) k.add(rod(p, edge(j), 0.0018, 3, 0.001), '#B0C54F');
    }
    if (i % 2 || s === 'winter') continue;
    const top = ray(a, 0.032, 0.104, p);
    k.add(rod(p, top, 0.006, 4), '#68883B');
    bloom(k, top, a, '#FFD116', 0.055, 6, 1.14);
  }
};

export const MARSH = {
  water_tupelo: tupelo,
  saw_palmetto: palmetto,
  royal_fern: fern,
  buttonbush,
  skunk_cabbage: spathes(true),
  duckweed,
  marsh_marigold: marigold,
  cardinal_flower: spires('cardinal'),
  cattail: rush(true),
  wild_calla: spathes(false),
  water_clover: clover,
  spatterdock: pondLily,
  soft_rush: rush(false),
} satisfies Record<string, Grow>;
