// New planting for the paths, floodplain, fossil beds and reef. All foliage is drawn by
// the same wind/season shader as the rest of the park, including the leaves under water.
import { type Grow, by, crown, twigs, bark } from './models-trees.ts';
import { type Tones, type V3, TAU, lathe, pipe, rod, facet } from './models-util.ts';
import { ramp, rgb } from './models-foliage.ts';
import { egg } from './models-parts.ts';

const lime: Tones = ['#BAD74D', '#6CAB34', '#39702D'];
const sea: Tones = ['#61CDA0', '#368858', '#0D513A'];
const red: Tones = ['#FFB434', '#F8551C', '#B32613'];
const cherry: Tones = ['#FFF2EB', '#FFABCC', '#BC578B'];
const purple: Tones = ['#F6D2FF', '#AC7CF9', '#60449F'];
const point = (a: number, radius: number, y: number): V3 => [Math.cos(a) * radius, y, Math.sin(a) * radius];

function flowering(tree: 'jacaranda' | 'cherry' | 'flame' | 'maple' | 'mangrove' | 'dragon'): Grow {
  return (k, v, s, r) => {
    const mangrove = tree === 'mangrove', dragon = tree === 'dragon', spread = dragon || tree === 'flame';
    const wood = dragon ? '#917563' : mangrove ? '#815135' : '#6D4734', fork: V3 = [r() * 0.12 - 0.06, spread ? 0.93 : 0.69, 0];
    k.dress(pipe([[0, 0, 0], [-0.02, 0.28, 0.03], fork], [dragon ? 0.24 : 0.125, dragon ? 0.18 : 0.078, dragon ? 0.12 : 0.063], 8), bark(wood, 1.4));
    if (mangrove) for (let i = 0; i < 9; i++) {
      const a = TAU * (i + r() * 0.65) / 9;
      k.add(pipe([[0, 0.43 + r() * 0.19, 0], point(a, 0.24, 0.39), point(a, 0.43, 0.21), point(a, 0.5, -0.028)], [0.056, 0.043, 0.034, 0.021], 4), wood);
    }
    const lumps: number[][] = [];
    for (let i = 0; i < 6 + v; i++) {
      const a = 2.399 * i + r() * 0.48, high = i < 2;
      const to = point(a, (high ? 0.14 : 0.38) + r() * 0.09, 1.12 + r() * 0.16 + (high ? (spread ? 0.07 : 0.33) : 0));
      k.add(pipe([fork, point(a, 0.23, fork[1] + 0.13), to], [dragon ? 0.089 : 0.046, dragon ? 0.071 : 0.033, 0.016], 5), wood);
      lumps.push([...to, spread ? 0.344 : 0.31, spread ? 0.17 : 0.28]);
    }
    if (s === 'winter' && (tree === 'cherry' || tree === 'maple')) { twigs(k, wood, lumps, r, 8); return; }
    const colors = tree === 'cherry' ? by(s, cherry, lime, red, cherry) :
      tree === 'maple' ? by<Tones>(s, red, ['#E85045', '#B02838', '#771527'], red, lime) :
      tree === 'jacaranda' ? by(s, purple, purple, sea, sea) : tree === 'flame' ? by(s, red, red, lime, sea) : sea;
    crown(k, colors, lumps, 311 + v, 5, { flat: spread ? 0.66 : 1, leaf: dragon ? 'spray' : tree === 'maple' ? 'maple' : 'compound', dense: 0.76 });
    if (colors === cherry || colors === purple || tree === 'flame' && colors === red) for (const [x, y, z] of lumps) {
      for (let i = 0; i < 8; i++) {
        const a = r() * TAU;
        k.bunch('bloom', [x + Math.cos(a) * 0.225, y + 0.08 + r() * 0.15, z + Math.sin(a) * 0.225], 0.104, ramp(colors, 0.58 + r() * 0.39), point(a, 1, 0.5), i);
      }
    }
  };
}

const redwood: Grow = (k, v, s, r) => {
  k.dress(pipe([[0, 0, 0], [0, 0.36, 0], [0, 2.3, 0], [0, 3.17, 0]], [0.24, 0.155, 0.084, 0.027], 9), bark('#AB5434', 3.2, 0.23));
  const T: Tones = ['#6FAE55', '#337E4D', '#164733'];
  for (let i = 0; i < 7; i++) {
    const y = 0.78 + i * 0.35, d = 0.63 - i * 0.052;
    k.add(lathe([[0, 0], [d * 0.74, 0.08], [0.05, 0.6]], 9, { wob: 0.13, seed: v + i }), T[2], { p: [0, y, 0] });
    for (let j = 0; j < 15; j++) {
      const a = (j + r()) * TAU / 15, top = [0, y + 0.53 + r() * 0.08, 0] as V3;
      k.frond('pine', [top, point(a, d * 0.71, y + 0.2), point(a, d, y + r() * 0.13)], 0.29, ramp(T, r() * 0.5 + i * 0.04), { tip: s === 'winter' ? rgb('#D6EAE2') : ramp(T, 0.74), n: point(a, 1, 1) });
    }
  }
};
const cypress: Grow = (k, v, _s, r) => {
  const x = r() * 0.08;
  k.add(rod([0, 0, 0], [x, 1.68, 0], 0.068, 7, 0.021), '#775338');
  crown(k, ['#90B840', '#438040', '#1D502C'], [[0, 0.54, 0, 0.25, 0.49], [x, 1, 0, 0.23, 0.46], [x, 1.43, 0, 0.16, 0.53]], 93 + v, 6, { leaf: 'cedar', size: 0.16 });
};
const palm: Grow = (k, v, _s, r) => {
  const x = [0.14, -0.09, 0.03][v], tip: V3 = [x, 1.05, 0];
  k.add(pipe([[0, 0, 0], [x, 0.77, 0], tip], [0.097, 0.043, 0.078], 8, 0.12), '#976634');
  for (let i = 0; i < 16; i++) {
    const a = 2.4 * i, l = i / 16, h = 1.45 - l * 0.58, radius = 0.24 + l * 0.34;
    const at = point(a, radius * 0.4, (h + 1.12) / 2);
    at[0] += x;
    k.add(rod(tip, at, 0.014), '#8B9B22');
    for (let j = -3; j <= 3; j++) {
      const theta = a + j * 0.115, end = point(theta, radius * (1 - 0.019 * j * j), h + r() * 0.047);
      end[0] += x;
      k.add(rod(at, end, 0.054, 3, 0.0001), j % 2 ? '#84B638' : '#5A9B3C');
    }
  }
};

function flowers(kind: 'lavender' | 'lupine' | 'poppy'): Grow {
  return (k, v, _s, r) => {
    const colors = kind === 'poppy' ? ['#E73919', '#FF8D27', '#FF513C'] : kind === 'lupine' ? ['#9E85FB', '#426ED4', '#FFE6F3'] : ['#AE74D7', '#9D67CC', '#E199FC'];
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, d = 0.19 * Math.sqrt(i / 18), h = 0.2 + r() * 0.15;
      k.frond('grass', [[0, 0, 0], point(a, d * 0.74, h * 0.32), point(a, d * 1.25, h * 0.62)], 0.114, rgb('#4B773A'), { tip: rgb('#A5C34D') });
      k.add(rod(point(a, d * 0.5, 0), point(a, d, h), 0.008, 3), '#638530');
      const tint = colors[(i + v) % 3];
      k.mark('heads', () => {
        if (kind === 'poppy') {
          egg(k, point(a, d, h), [0.048, 0.032, 0.048], tint, [0.2, a, -0.3], 5, 3);
          egg(k, point(a, d, h + 0.026), 0.014, '#452327', [0, 0, 0], 4, 2);
        } else {
          k.add(lathe([[0, 0], [0.033, 0.03], [0.029, 0.092], [0, 0.16]], 5, { rib: 0.26 }), tint, { p: point(a, d, h - 0.1), r: [Math.sin(a) * 0.27, 0, -Math.cos(a) * 0.27] });
        }
      });
    }
  };
}
function rosette(kind: 'fern' | 'paradise' | 'scarlet'): Grow {
  return (k, _v, _s, r) => {
    const fern = kind === 'fern';
    for (let i = 0; i < 24; i++) {
      const a = i * 2.399, d = 0.35 - i * 0.01, h = i * 0.019 + r() * 0.14;
      const T = i > 15 && kind === 'scarlet' ? red : fern ? lime : sea;
      k.frond(fern ? 'fern' : 'banana', [[0, 0, 0], point(a, d * 0.32, h * 0.8 + 0.15), point(a, d * 0.8, h + 0.13), point(a, d, h)], fern ? 0.19 : 0.14, ramp(T, 0.18 + r() * 0.41), { tip: ramp(T, 0.9), n: point(a, 0.6, 1) });
    }
    if (kind === 'paradise') for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6, h = 0.4 + r() * 0.26, p = point(a, 0.18, h);
      k.add(rod([0, 0, 0], p, 0.012), '#65883A');
      k.mark('heads', () => {
        k.add(rod(p, point(a, 0.32, h + 0.043), 0.037, 5, 0.001), '#753694');
        for (let j = 0; j < 3; j++) k.add(rod(p, point(a + j * 0.11, 0.2 + j * 0.05, h + 0.14 - j * 0.03), 0.034, 4, 0.001), j === 1 ? '#FFCA1D' : '#FF6E0D');
      });
    }
  };
}
const cactus: Grow = (k, v, _s, r) => {
  const n = 18 + 2 * v;
  k.add(lathe([[0.12, 0], [0.19, 0.09], [0.205, 0.23], [0.152, 0.33], [0.067, 0.36], [0, 0.35]], n, { rib: 0.2 }), '#83B742');
  for (let i = 0; i < n; i += 2) {
    const a = TAU * i / n;
    for (const y of [0.12, 0.21, 0.29]) k.add(rod(point(a, 0.15, y), point(a, y > 0.23 ? 0.227 : 0.254, y + 0.036), 0.013, 3, 0.0001), '#FFE2AB');
    egg(k, point(a, 0.07, 0.37 + r() * 0.02), 0.037, i % 4 ? '#F5346E' : '#FEAB36', [0, 0, 0], 5, 3);
  }
};

const lotus: Grow = (k, _v, _s, r) => {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    k.add(lathe([[0, 0.012], [0.12, 0.02], [0.12, 0.024], [0, 0.018]], 10), i % 2 ? '#7BBE41' : '#4D9A4F', { p: point(a, 0.15 * r() + 0.064, r() * 0.019) });
    const p = point(a, 0.062, 0.15);
    egg(k, p, [0.041, 0.072, 0.038], i % 2 ? '#FF6397' : '#FFA1BD', [0.5 * Math.sin(a), 0, -0.5 * Math.cos(a)], 6, 4);
  }
  k.add(rod([0, 0, 0], [0, 0.16, 0], 0.017), '#32783D');
  egg(k, [0, 0.17, 0], 0.046, '#FFCC23');
};
const sponge: Grow = (k, _v, _s, r) => {
  for (let i = 0; i < 8; i++) {
    const h = 0.22 + r() * 0.34, a = i * 2.4;
    k.add(lathe([[0.036, 0], [0.05, h * 0.8], [0.086, h], [0.064, h], [0.029, h * 0.42]], 10, { rib: 0.12 }), ['#FFA324', '#FF7436', '#FCC435'][i % 3], { p: point(a, i / 48, 0), r: [Math.sin(a) * 0.27, 0, -Math.cos(a) * 0.27] });
  }
};
const plate: Grow = (k, v, _s, r) => {
  for (let i = 0; i < 9; i++) {
    const a = TAU * i / 3.7, h = 0.06 + i * 0.035, R = 0.12 + 0.07 * r(), p = point(a, 0.19 - i * 0.015, h);
    k.add(rod([0, 0, 0], p, 0.041, 4), '#6F5798');
    k.add(lathe([[0, 0], [R, 0.035], [R, 0.06], [R * 0.57, 0.04], [0, 0.03]], 9, { seed: i + v, wob: 0.16 }), i % 2 ? '#9F6EC9' : '#E982B1', { p, top: i % 2 ? '#CA9BFF' : '#FCA7CE' });
  }
};
const anemone: Grow = (k, _v, _s, r) => {
  k.add(lathe([[0.12, 0], [0.18, 0.1], [0, 0.09]], 16), '#B93763');
  for (let i = 0; i < 21; i++) {
    const a = i * 2.4, d = 0.21 * Math.sqrt(i / 21), tip = point(a, d * 1.26, 0.19 + r() * 0.13);
    k.add(pipe([point(a, d * 0.6, 0.076), point(a + 0.25, d, 0.15), tip], [0.038, 0.028, 0.016], 4), i % 2 ? '#FF7082' : '#D254BA');
    egg(k, tip, 0.028, '#FFCEC8', [0, 0, 0], 4, 3);
  }
};
const arch: Grow = (k, v, _s, r) => {
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * i / 8, height = 0.21 + r() * 0.037;
    facet(k, lathe([[0.14, -height], [0.205, 0], [0.19, height]], 7, { wob: 0.18, seed: 9 * v + i }), ['#FFF1CE', '#DBB28B', '#8F5B41'], { p: [0.433 * Math.cos(a), height + 0.44 * Math.sin(a), 0.03 * r()], r: [0, 0, a] });
  }
};
const slate: Grow = (k, v, _s, r) => {
  for (let i = 0; i < 6; i++) {
    const d = 0.295 - 0.025 * i;
    facet(k, lathe([[d * 0.7, 0], [d, 0.018], [d, 0.065], [d * 0.76, 0.087], [0, 0.087]], 7, { seed: i + 31 * v, wob: 0.16 }), ['#ACAFC7', '#6D748C', '#445277'], { p: point(i * 1.7, 0.047 * r(), i * 0.08), r: [0, i * 1.28, 0] });
  }
};
const crystals = (mineral: Tones): Grow => (k, _v, _s, r) => {
  for (let i = 0; i < 10; i++) {
    const a = i * 2.399, h = 0.88 - i * 0.069 + r() * 0.13, tilt = i / 15;
    facet(k, lathe([[0.086, -0.07], [0.135, h * 0.78], [0, h]], 6), mineral, { p: point(a, i * 0.037, 0.068), r: [Math.sin(a) * tilt, 0.11, -Math.cos(a) * tilt] }, 0.35);
  }
};
export const GARDENS = {
  cherry: flowering('cherry'), flame_tree: flowering('flame'), jacaranda: flowering('jacaranda'), dragon_tree: flowering('dragon'),
  japanese_maple: flowering('maple'), mangrove: flowering('mangrove'), redwood, fan_palm: palm, cypress,
  lavender: flowers('lavender'), lupine: flowers('lupine'), poppy: flowers('poppy'), bromeliad: rosette('scarlet'),
  paradise: rosette('paradise'), giant_fern: rosette('fern'), barrel_cactus: cactus,
  lotus, sponge, plate_coral: plate, anemone, arch_rock: arch, slate,
  amethyst: crystals(['#F8C4FF', '#A778DC', '#47348D']), obsidian: crystals(['#727793', '#37344B', '#171B2A']),
};
