// New planting for the paths, floodplain, fossil beds and reef. All foliage is drawn by
// the same wind/season shader as the rest of the park, including the leaves under water.
import { type Grow, by, crown, twigs, bark } from './models-trees.ts';
import { type Tones, type V3, TAU, lathe, pipe, rod, facet } from './models-util.ts';
import { blend, ramp, rgb, shade, type RGB } from './models-foliage.ts';
import { lotus } from './models-pond.ts';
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
// A sword fern has a high arch with drooping tips. The lower fronds
// grow almost horizontally while the inner shoots are still upright.
const giantFern: Grow = (k, v, _s, r) => {
  const tones: Tones = ['#AACE4E', '#629543', '#214A2C'];
  for (let i = 0; i < 18; i++) {
    const tier = i / 18, a = i * 2.4 + v + r() * .33, dx = Math.cos(a), dz = Math.sin(a);
    const spread = (.49 + r() * .08) * (1 - .68 * tier ** 2);
    const lift = .69 + tier * .25, drop = .61 - tier * .32 + r() * .07;
    const width = .08 + .057 * r(), turn = (r() - .5) * .13;
    k.bladeSurface('fern', 5, 2, (u, t) => {
      const d = spread * t, side = u * width + turn * t * t;
      return [dx*d - dz*side, .04 + t*(lift - drop*t) - .03*u*u, dz*d + dx*side];
    }, ramp(tones, .04 + tier * .35), ramp(tones, .47 + tier * .47));
  }
  for (let j = 0; j < 3; j++) {
    const a = 2.4 * j + v, h = .44 + .085 * j;
    k.add(pipe([[0, 0, 0], point(a, .043, h - .06), point(a, .064, h), point(a, .108, h - .01),
      point(a, .105, h - .05), point(a, .08, h - .046)], [.012, .01, .009, .008, .007, .006], 3), '#A6B83B');
  }
};

const bromeliad: Grow = (k, v, _s, r) => {
  // Cup of strap leaves and two whorls of scarlet bracts. Actual surfaces
  // hold the star shape from all four camera angles.
  const greens: Tones = ['#A1BD57', '#447B48', '#103C32'];
  const bracts: Tones = ['#FF8333', '#F02D1E', '#971531'];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4 + v, c = Math.cos(a), s = Math.sin(a);
    const bract = i >= 16, t0 = bract ? (i - 16) / 10 : i / 16;
    const length = (bract ? .184 : .403) * (1 - t0*.49) * (.88 + r()*.2);
    const h = bract ? .226 : .012, rise = bract ? .13 + t0*.065 : .47 + t0*.15;
    const fall = bract ? .1 - t0*.058 : .42 - t0*.095 + r()*.05;
    const width = bract ? .064 : .088 + r()*.028, twist = (r() - .5)*.62;
    const palette = bract ? bracts : greens;
    k.bladeSurface('ribbon', 3, 2, (u, t) => {
      const d = length*t, side = width*u*(.72 + t*.42);
      return [d*c - side*s, h + t*(rise - fall*t) + side*(twist*t + .28*u), d*s + side*c];
    }, ramp(palette, .03 + t0*.3), ramp(palette, .46 + t0*.39 + .13*r()));
  }
  k.add(rod([0, 0, 0], [0, .333, 0], .027, 5, .017), '#A52914');
  for (let j = 0; j < 7; j++) {
    const a = 2.4*j + v, p = point(a, .032, .355 + r()*.045);
    k.add(rod([0, .298, 0], p, .015, 4, .008), '#F7490A');
    egg(k, p, [.011, .016, .011], '#FFDC62', [0, 0, 0], 4, 2);
  }
};

const paradise: Grow = (k, v, _s, r) => {
  const leaves: Tones = ['#99BA5F', '#398454', '#123E33'];
  // Upright leaf fans leave space around the horizontal flower beaks.
  for (let i = 0; i < 13; i++) {
    const a = v + 2.4*i + r()*.18, dx = Math.cos(a), dz = Math.sin(a), q = i / 13;
    const spread = .337 - q*.195 + r()*.05, h = .092 + q*.19;
    const p = point(a, spread*.41, h), twist = r() - .5, width = .07 + r()*.031;
    k.add(rod([0, 0, 0], p, .01, 3, .007), '#657F30');
    k.bladeSurface('banana', 4, 2, (u, t) => {
      const d = spread*(.41 + .61*t), side = u*width;
      const y = h + t*(.30 + q*.16 - t*(.259 - .093*q)) + side*(.32*u + twist*t);
      return [dx*d - dz*side, y, dz*d + dx*side];
    }, ramp(leaves, .14 + q*.29), ramp(leaves, .47 + .33*r()));
  }
  for (let i = 0; i < 3; i++) {
    const a = v + i*TAU/3 + r()*.5, h = .425 + i*.064 + r()*.046;
    const at = (d: number, y: number) => point(a, d, h+y);
    k.add(pipe([[0,0,0], point(a, .11, h*.57), at(.145, 0)], [.014,.011,.01], 4), '#6A8635');
    k.mark('heads', () => {
      k.add(pipe([at(.115, 0), at(.183, .006), at(.333, .027)], [.011,.03,.001], 5), '#582047');
      k.add(rod(at(.161, .016), at(.28, .096), .019, 4, .001), '#4541BA');
      for (let j = 0; j < 3; j++) {
        k.add(pipe([at(.155 + j*.016, .012), at(.146 + j*.049, .084 - j*.012),
          at(.13 + j*.063, .172 - j*.03)], [.011, .022, .001], 4), j === 1 ? '#FFBF0D' : '#FF6818');
      }
    });
  }
};

const cactus: Grow = (k, v, _s, r) => {
  const n = 18 + 2 * v;
  k.add(lathe([[0.12, 0], [0.19, 0.09], [0.205, 0.23], [0.152, 0.33], [0.067, 0.36], [0, 0.35]], n, { rib: 0.2 }), '#83B742');
  for (let i = 0; i < n; i += 2) {
    const a = TAU * i / n;
    for (const y of [0.12, 0.21, 0.29]) k.add(rod(point(a, 0.15, y), point(a, y > 0.23 ? 0.227 : 0.254, y + 0.036), 0.013, 3, 0.0001), '#FFE2AB');
    egg(k, point(a, 0.07, 0.37 + r() * 0.02), 0.037, i % 4 ? '#F5346E' : '#FEAB36', [0, 0, 0], 5, 3);
  }
};

const sponge: Grow = (k, _v, _s, r) => {
  for (let i = 0; i < 8; i++) {
    const h = 0.22 + r() * 0.34, a = i * 2.4;
    k.add(lathe([[0.036, 0], [0.05, h * 0.8], [0.086, h], [0.064, h], [0.029, h * 0.42]], 10, { rib: 0.12 }), ['#FFA324', '#FF7436', '#FCC435'][i % 3], { p: point(a, i / 48, 0), r: [Math.sin(a) * 0.27, 0, -Math.cos(a) * 0.27] });
  }
};
const plate:Grow=(k,v,_s,r)=>{
  // Stacked saucers grow outwards from the same stem. Only the
  // narrow scalloped edge carries a bright line of new skeleton.
  const tone:Tones=[
    ['#FFCBB5','#DA776C','#84415A'],['#FFCCC1','#DE7597','#943567'],['#F8B3DB','#AB6FC2','#664583'],
  ][v] as Tones;
  k.crease=82;
  k.dress(lathe([[.113,0],[.154,.074],[.069,.17],[.046,.27],[0,.29]],8,{wob:.13}),
    (_x,y)=>ramp(tone,.043+y));
  for(let i=0;i<6;i++){
    const a=i*2.4+v,top=i===5,p=point(a,top?.018:.129,.047+i*.049);
    const R=top?.156:.166+r()*.049;
    const rows:[V3,RGB][][]=[];
    for(let j=0;j<=13;j++){
      const b=a-TAU*j/13,wave=.73*Math.sin(3*b+i)+.32*Math.sin(5*b+a);
      const width=R*(.984+.133*wave);
      const lift=.019*Math.cos(b-a)+.022*wave;
      const at=(u:number,y:number):V3=>[p[0]+width*u*Math.cos(b),p[1]+y+u*u*lift,p[2]+width*u*Math.sin(b)];
      rows.push([
        [at(.091,-.029),rgb(tone[2])],[at(.69,.008),ramp(tone,.18)],
        [at(1,.054),ramp(tone,.82)],[at(.967,.066),rgb(tone[0])],
        [at(.806,.043),ramp(tone,.49+.103*wave)],[at(.006,.019),ramp(tone,.319)],
      ]);
    }
    k.profiles(rows);
  }
};

const anemone:Grow=(k,v,_s,r)=>{
  const tones:Tones=[
    ['#FFD7A3','#EE7D6F','#8C3756'],['#FFD2BC','#C56893','#85225E'],['#FFE3C8','#D583B2','#913A63'],
  ][v] as Tones;
  k.crease=118;
  k.dress(lathe([[.079,-.006],[.125,.044],[.134,.066],[.091,.092],[0,.09]],10,{wob:.09,seed:v}),
    (_x,y)=>ramp(tones,y*3.7));
  for(let i=0;i<18;i++){
    const a=i*2.4+v,t=Math.sqrt(i/18),d=.159*t,h=.128+.072*r()-.056*t;
    const w=.724+.32*r(),bend=.024+.033*r(),twist=.55*r()-.23;
    const at=(u:number):V3=>{
      const p=point(a+twist*u,d*(.61+.91*u)+.022*Math.sin(7*u+a),.052+u*(h+.034));
      p[0]+=u*bend;
      p[2]+=u*.016*Math.cos(u*4+a);
      return p;
    };
    k.dress(pipe([0,.31,.607,.829,.949,1].map(at),[.032*w,.027*w,.018*w,.023*w,.016*w,.001],5),
      (_x,y,_z,up)=>{
        const u=(y-.052)/(h+.034);
        const col=blend(ramp(tones,u*.63),rgb(tones[0]),Math.min(1,Math.max(0,(u-.689)*3.4)));
        return shade(col,.87+.24*w+.12*up);
      });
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
  lavender: flowers('lavender'), lupine: flowers('lupine'), poppy: flowers('poppy'), bromeliad,
  paradise, giant_fern: giantFern, barrel_cactus: cactus,
  lotus, sponge, plate_coral: plate, anemone, arch_rock: arch, slate,
  amethyst: crystals(['#F8C4FF', '#A778DC', '#47348D']), obsidian: crystals(['#727793', '#37344B', '#171B2A']),
};
