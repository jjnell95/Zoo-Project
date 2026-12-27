// Trees, ground cover, reef life and geology. The same builders make the
// small pictures in the catalog and the full-height plants in the park.
import { bark, by, crown, twigs, type Grow } from './models-trees.ts';
import { blend, ramp, rgb, shade, type RGB } from './models-foliage.ts';
import { TAU, facet, lathe, pipe, rod, type Tones, type V3 } from './models-util.ts';
import { giantLily } from './models-pond.ts';
import { egg } from './models-parts.ts';

const green: Tones = ['#BBD74A', '#59A02B', '#315F2E'];
const teal: Tones = ['#AFCD81', '#548756', '#284F40'];
const dark: Tones = ['#7EB956', '#28763E', '#124331'];
const copper: Tones = ['#FFC148', '#B75B24', '#853326'];
const frosted: Tones = ['#E0F1EC', '#8FAD95', '#27585A'];
const at = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
const plus = (p: V3, d: V3): V3 => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];

// The prop roots and the wide skirt of leaves are what separate a fig
// from the domed pines and the silver, twisted limbs of the mountain gum.
function shadeTree(kind: 'fig' | 'pine' | 'wattle' | 'gum'): Grow {
  return (k, v, s, r) => {
    const fig = kind === 'fig', pine = kind === 'pine', gum = kind === 'gum', golden = kind === 'wattle';
    const wood = fig ? '#88604C' : pine ? '#A6532C' : gum ? '#E2CDA9' : '#7B5639';
    const y = pine ? 1.26 : golden ? 0.36 : fig ? 0.73 : 0.56;
    const base: V3 = [0, 0, 0], fork = at(v * 2, gum ? 0.12 : 0.05, y), thick = fig ? 0.17 : pine ? 0.095 : 0.065;
    k.dress(pipe([base, at(v + 2, gum ? 0.16 : 0.04, y * 0.4), fork], [thick, thick * 0.65, thick * 0.56], 7, 0.15), bark(wood, y));
    const tops: number[][] = [];
    for (let i = 0; i < 6 + (fig ? 2 : 0); i++) {
      const a = i * 2.4 + r() * 0.44, reach = (i === 0 ? 0.06 : fig ? 0.58 : 0.36) + 0.07 * r();
      const p = at(a, reach, y + (i === 0 ? 0.7 : gum ? 0.49 + 0.45 * r() : 0.34 + 0.24 * r()));
      const crook = at(a, reach * 0.73, y + (pine ? 0.29 : gum ? 0.09 : 0.19));
      k.add(pipe([fork, crook, p], [thick * 0.53, thick * 0.36, 0.02], 5), wood);
      if (fig && i) for (let j = 0; j < 3; j++) {
        const x = a + (j - 1) * 0.15, d = reach * (0.72 + r() * 0.21);
        k.add(pipe([p, at(x, d, y + 0.13), at(x, d + 0.02, j === 2 ? 0.36 : -0.01)], [0.014, 0.017, j === 2 ? 0.006 : 0.033], 3), j ? '#916449' : '#69412C');
      }
      tops.push([...p, fig ? 0.44 : gum ? 0.26 : 0.34, pine ? 0.19 : 0.33]);
      if (golden && s !== 'autumn') {
        for (let j = 0; j < 14; j++) {
          const b = j * 2.4, dir = at(b, 0.24, r() * 0.4 - 0.06);
          k.bunch('bloom', plus(p, dir), 0.145, rgb(j % 2 ? '#FFC400' : '#FFEA4D'), dir, j % 8);
        }
      }
    }
    const tones = fig ? dark : s === 'winter' && (pine || gum) ? frosted : pine || gum ? teal : green;
    crown(k, tones, tops, v + 91, 5, { leaf: pine ? 'pine' : fig ? 'fig' : 'compound', dense: fig ? 0.56 : 0.78, flat: pine ? 0.6 : 1 });
  };
}

const quiver: Grow = (k, v, _s, r) => {
  const trunk: V3 = [0, 0.65, 0], wood = '#BC7E45';
  k.add(lathe([[0.19, 0], [0.135, 0.13], [0.088, 0.49], [0.072, 0.69]], 9, { rib: 0.12 }), wood, { top: '#E2B579' });
  for (let i = 0; i < 4; i++) {
    const a = TAU * (i + 0.4 * r()) / 4, p = at(a, 0.28, 0.85 + r() * 0.16);
    k.add(pipe([trunk, at(a, 0.24, 0.73), p], [0.072, 0.059, 0.039]), '#D8A066');
    for (const side of [-1, 1]) {
      const top = plus(p, at(a + side * 1.28, 0.14, 0.18 + 0.1 * r()));
      k.add(rod(p, top, 0.043, 5, 0.028), '#ECC089');
      for (let j = 0; j < 11; j++) {
        const b = (v + j) * 2.4, y = 0.018 * j;
        k.frond('banana', [top, plus(top, at(b, 0.086, y * 0.6 + 0.04)), plus(top, at(b, 0.185 - y * 0.53, y))], [0.065, 0.082, 0.012], ramp(teal, 0.25 + 2 * y), { tip: rgb('#D2DD80') });
      }
    }
  }
};

const coconut: Grow = (k, v, _s, r) => {
  const lean = v * 1.64, top = at(lean, 0.19, 1.44);
  k.dress(pipe([[0, 0, 0], at(lean, 0.12, 0.42), at(lean, 0.19, 0.99), top], [0.105, 0.058, 0.05, 0.042], 7), bark('#8F6740', 1.43));
  for (let i = 0; i < 13; i++) {
    const d = i / 13, a = i * 2.399, reach = 0.41 + 0.22 * Math.sin(d * Math.PI) + 0.1 * r();
    const mid = plus(top, at(a, reach * 0.46, 0.39 - d * 0.33)), tip = plus(top, at(a, reach, 0.42 - d * 0.86));
    k.add(rod(top, mid, 0.014, 3, 0.009), '#B19C28');
    k.frond('palm', [top, mid, plus(top, at(a, reach * 0.8, 0.42 - d * 0.49)), tip], 0.15, ramp(dark, 0.33 + r() * 0.4), { tip: ramp(green, 0.8 - d * 0.51), n: at(a, 0.7, 1) });
  }
  for (let i = 0; i < 7; i++) egg(k, plus(top, at(1.7 * i, 0.09, -0.04 - r() * 0.08)), [0.052, 0.064, 0.052], i % 2 ? '#7C4D22' : '#B69C2F', [0, 0, i], 5, 3);
};

const cypress: Grow = (k, v, s, r) => {
  // Fluting continues from the buttress into the bole. The knees
  // emerge singly and in pairs on the far side of the roots.
  const trunk = bark(['#87624C','#785547','#755540'][v],2.16,.18);
  k.round(53,() => k.dress(lathe([[.299,-.016],[.203,.164],[.109,.41],[.073,.82],[.055,1.63],[.009,2.16]],12,
    {rib:.19,seed:405+v,wob:.07}),trunk));
  for (let i=0; i<5; i++) {
    const a = 1.26*i + v*.87 + .3*r(), d = .32+.13*r(), h = .092+.144*r();
    k.dress(pipe([at(a,.09,.34),at(a+.04,.22,.096),at(a-.134,d,.005)],
      [.022,.067,.024],4),trunk);
    const p = at(a-.134,d,0);
    k.dress(lathe([[.052,0],[.037,h*.61],[.019,h],[0,h+.008]],5,{wob:.137,seed:i+v}),trunk,{p});
  }
  const tops: number[][] = [];
  for (let i=0; i<9; i++) {
    const a = v*1.87 + i*2.4 + r()*.41, d = (.479-.039*i)*(.85+r()*.26);
    const y = .82 + i*.153 + r()*.094, p = at(a,d,y);
    k.add(rod([0,y-.17,0],p,.036,4,.012), '#77563E');
    tops.push([...p,(.359-i*.017)*(.92+r()*.17),.178+r()*.104]);
  }
  if (s === 'winter') twigs(k, '#765742', tops, r, 7);
  else {
    const palette = by<Tones>(s,['#BBD76A','#6AA157','#426942'],['#91B976','#467F54','#315D48'],copper,frosted);
    crown(k,palette,tops,v+546,4,{leaf:'cedar',size:.222,dense:.47,flat:.94,under:-.51});
    // Short, feathery sprays droop between the spreading lower boughs.
    for (const [x,y,z,d] of tops.slice(0,7)) {
      const a = Math.atan2(z,x);
      for (let j=-1; j<=1; j++) {
        const c = Math.cos(a+j*.79)*d, q = Math.sin(a+j*.79)*d;
        const fall = .095+r()*.186;
        k.frond('cedar',[[x+c*.41,y+.062,z+q*.41],[x+c*.85,y-.045,z+q*.85],[x+c*.92,y-fall,z+q*.92]],
          [.059,.104,.06],ramp(palette,.19),{tip:ramp(palette,.44),n:[c,.16,q]});
      }
    }
  }
};

const wollemi: Grow = (k, v, _s, r) => {
  k.dress(pipe([[0, 0, 0], [0, 0.3, 0], [0, 2.44, 0]], [0.15, 0.098, 0.036], 8, 0.22), bark('#683F2B', 2.4));
  for (let i = 0; i < 42; i++) {
    const y = 0.5 + i * 0.046, a = 2.399 * i + v * 0.25, reach = (0.44 + r() * 0.23) * (1 - (i / 43) ** 5);
    const p: V3 = [0, y, 0], joint = at(a, reach * 0.6, y + 0.092);
    k.add(rod(p, joint, 0.024, 3, 0.01), '#89603D');
    k.frond('fern', [p, joint, at(a, reach, y + 0.264 - reach * 0.6)], 0.32, ramp(dark, 0.12 + r() * 0.45), { tip: ramp(green, 0.42 + i / 77), n: at(a, 0.5, 1) });
  }
};

const autumnAzalea:Tones = ['#D49C47','#905129','#472E22'];
const azaleaFlowers:Tones[] = [
  ['#FFE1C7','#EE7A72','#B03150'], ['#FFF9EC','#FFDFC9','#ED9891'], ['#F9CDDD','#CB6189','#842054'],
];

function flowering(heather: boolean): Grow {
  return (k, v, s, r) => {
    const bed: number[][] = [];
    const leaf = s === 'winter' ? frosted : heather ? teal : s==='autumn'?autumnAzalea:dark;
    const tint = azaleaFlowers[v];
    for (let i = 0; i < 6; i++) {
      const p = at(2.4 * i, i * 0.04, 0.105 + 0.028 * (5 - i) + 0.039 * r());
      k.add(rod([0, 0, 0], p, 0.026, 3, 0.018), '#5D5237');
      bed.push([...p, 0.179, 0.16]);
      if (s === 'winter') continue;
      const clusters = heather ? 6 : s==='spring'?12:s==='summer'?8:0;
      for (let j = 0; j < clusters; j++) {
        const b = 2.4 * j, q = plus(p, at(b, r() * 0.145, 0.073 + 0.066 * r()));
        if (heather) {
          const end = plus(q, [0, 0.1 * r(), 0]);
          k.add(rod(p, end, 0.0045, 3), '#785945');
          k.bunch('bloom', end, 0.067, rgb((j + v) % 2 ? '#CF7CF6' : '#A553CA'), [0, 1, 0], j % 8, 1.28);
        } else {
          const n = at(b,.85,.48), size = .052+.049*r(), vivid = .13+r()*.69;
          k.bunch('bloom',q,size,ramp(tint,vivid),n,j%8,.93,b);
          k.bunch('petal',plus(q,at(b,size*.54,.022)),size*.54,ramp(tint,vivid+.14),n,j%4);
        }
      }
    }
    crown(k, leaf, bed, 677 + v, 4, { leaf: heather ? 'spray' : 'small', dense: 0.64 });
  };
}

const aloe: Grow = (k, v, _s, r) => {
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, h = 0.09 + i * 0.011, d = 0.33 - i * 0.009;
    k.frond('banana', [[0, 0, 0], at(a, 0.58 * d, h + 0.055), at(a, d, h)], [0.09, 0.081, 0.014], ramp(teal, 0.22 + r() * 0.39), { tip: rgb('#BFCD6B') });
  }
  for (let i = 0; i < v + 3; i++) {
    const a = i * 2.4, p = at(a, 0.145, 0.33 + 0.15 * r());
    k.add(rod([0, 0, 0], p, 0.013, 4), '#BB6B28');
    k.add(lathe([[0.04, 0], [0.047, 0.051], [0.037, 0.106], [0, 0.19]], 10, { rib: 0.16 }), '#E7420C', { p, top: '#FFAD19' });
    for (let j = 0; j < 7; j++) {
      const b = j * 2.4;
      k.add(rod(plus(p, at(b, 0.03, 0.043)), plus(p, at(b, 0.06, -0.016)), 0.016, 3), '#FF9E14');
    }
  }
};

const pear: Grow = (k, v, _s, r) => {
  egg(k, [0, 0.124, 0], [0.12, 0.17, 0.049], '#4B8139', [0, v, 0], 7, 4);
  for (let i = 0; i < 4; i++) {
    const a = TAU * (i + 0.38 * r()) / 4, h = 0.28 + r() * 0.095;
    const pad: V3 = [0, -a, -0.66];
    egg(k, at(a, 0.118, h), [0.116, 0.178, 0.046], i % 2 ? '#80B445' : '#609D46', pad, 7, 4);
    egg(k, at(a, 0.244, h + 0.163), [0.09, 0.136, 0.04], '#9FBE44', [0, -a, -0.29], 7, 4);
    for (let j = -1; j <= 1; j++) egg(k, at(a, 0.276 + 0.054 * j, h + (j ? 0.283 : 0.307)), [0.024, 0.046, 0.024], j === 1 ? '#FF942B' : '#EE395D', [0, -a, -0.46 * j], 5, 3);
  }
};

function reed(type: 'cotton' | 'pampas' | 'iris'): Grow {
  return (k, v, s, r) => {
    const iris = type === 'iris', tall = type === 'pampas';
    const gold = s === 'autumn' || s === 'winter';
    for (let i = 0; i < 42; i++) {
      const a = i * 2.4, reach = 0.1 + 0.22 * r(), y = 0.086 + (tall ? 0.45 : 0.24) * r();
      k.frond('grass', [at(a, 0.047, 0), at(a, reach * 0.53, y * 0.8), at(a, reach, y * (tall && i % 2 ? 0.54 : 1.08))], 0.11, ramp(iris ? teal : green, 0.17 + r() * 0.39), { tip: rgb(gold ? '#E8BF5C' : '#BCCF49') });
      if (i > 14) continue;
      const h = (0.33 + 0.22 * r()) * (tall ? 1.6 : 1), top = at(a, reach * 0.78, h);
      k.add(rod([0, 0, 0], top, 0.006, 3), gold ? '#BD842A' : '#708425');
      if (iris) {
        for (let j = 0; j < 3; j++) {
          const b = a + j * TAU / 3;
          k.frond('broad', [top, plus(top, at(b, 0.04, 0.035)), plus(top, at(b, 0.087, -0.01))], 0.068, rgb('#FDCB62'), { tip: rgb(v === 1 ? '#6745C2' : '#2239AD') });
        }
        k.bunch('bloom', plus(top, [0, 0.026, 0]), 0.09, rgb(i % 2 ? '#9595FF' : '#5942E0'), [0, 1, 0], i % 8);
      } else k.bunch(tall ? 'plume' : 'puff', top, tall ? 0.062 : 0.056, rgb(tall ? (v === 0 ? '#F2D395' : '#FFDFB9') : '#FFFAFB'), at(a, 0.2, 1), tall ? 0 : i % 8, tall ? 2 : 1, tall ? 0.29 * Math.cos(a) : 0);
    }
  };
}

const rafflesia: Grow = (k, v, _s, r) => {
  for (let i = 0; i < 5; i++) {
    const a = (i + r() * 0.1) * TAU / 5;
    k.bunch('broad', at(a + 0.54, 0.264, 0.022), 0.104, ramp(dark, r()), at(a, 0.7, 1), i);
    egg(k, at(a, 0.222, 0.084), [0.136, 0.05, 0.128], i % 2 ? '#D45127' : '#D03818', [0, -a, -0.07], 9, 4);
    for (let j = 0; j < 7; j++) {
      const p = plus(at(a, 0.222, 0.132), at(j * 2.4, 0.082 * r(), 0));
      k.bunch('puff', p, 0.023, rgb('#FFDD83'), [0, 1, 0], j);
    }
  }
  k.add(lathe([[0.16, 0.06], [0.16, 0.12], [0.115, 0.18], [0.064, 0.163], [0.07, 0.095], [0, 0.075]], 14, { wob: 0.06, seed: v }), '#922414', { top: '#F89331' });
};

const coral: Grow = (k, v, _s, r) => {
  const root: V3 = [0, 0, 0];
  k.add(lathe([[0.19, 0], [0.108, 0.075], [0, 0.105]], 8, { wob: 0.25, seed: v }), '#503343');
  for (let i = 0; i < 7; i++) {
    const a = 2.4 * i, y = 0.43 + 0.27 * r(), d = 0.079 + r() * 0.19, p = at(a, d, y);
    k.add(pipe([root, at(a, d * 0.8, 0.18), at(a, d * 1.23, 0.26), p], [0.043, 0.024, 0.017, 0.009], 4), '#3D2949');
    for (let j = 0; j < 7; j++) {
      const t = (j + 1) / 9, b = a + (j % 2 ? -1 : 1) * 1.1, q = at(a, d * (1.23 - t * 0.23), 0.26 + (y - 0.26) * t);
      const tip = plus(q, at(b, 0.11, 0.126));
      k.add(pipe([q, plus(q, at(b, 0.07, 0.032)), tip], [0.014, 0.01, 0.004], 3), '#754172');
      k.bunch('bloom', tip, 0.056, rgb(i % 2 ? '#E06AAA' : '#FCAB54'), [0, 0.8, 0.3], j);
    }
  }
};

// Two corrugated valves meet at the hinge. Carry each fold through
// the live mantle, with a soft overhang and a darker incurrent slit.
const clam: Grow = (k,v,_s,r) => {
  k.crease=86;
  const silk:Tones=[
    ['#7FECD1','#2486A8','#26365E'],
    ['#C2A8EC','#536CBE','#402F59'],
    ['#82DAD4','#425BB1','#26274F'],
  ][v] as Tones;
  const shell:Tones=['#F6E4C1','#CCA07C','#755D51'];
  const phase=r()*.96,span=.325+.034*r();
  for(const side of [-1,1]){
    const rows:[V3,RGB][][]=[];
    for(let i=0;i<=22;i++){
      const u=side*(i/11-1),x=u*span;
      const edge=Math.sqrt(Math.max(0,1-u*u));
      const flute=Math.cos(u*15.7+phase+.41*Math.sin(u*5));
      const lip=.15+.128*edge+.025*flute*edge;
      const w=side*edge*(.132+.034*flute);
      const hue=.48+.33*flute;
      const blue=blend(rgb(silk[1]),rgb(silk[0]),.27+.24*Math.sin(i*1.74-side));
      rows.push([
        [[x*.52,-.004,w*.13],ramp(shell,.09)],
        [[x*.76,lip*.29,w*.82],ramp(shell,.24+.25*hue)],
        [[x*.94,lip*.57,w*1.12],ramp(shell,hue)],
        [[x*.98,lip*.74,w*1.09],ramp(shell,.64+.36*hue)],
        [[x,lip*.87,w*.93],ramp(shell,.47+.43*hue)],
        [[x*1.02,lip*.899,w*1.112],rgb(silk[2])],
        [[x*1.024,lip*.958,w*1.16],blue],
        [[x*1.017,lip,w*.81],ramp(silk,.36+.53*hue)],
        [[x,lip*.972,w*.48],shade(blue,.78)],
        [[x,.15+.119*edge,0],ramp(silk,.12+.16*hue)],
      ]);
    }
    k.profiles(rows);
  }
  // The opening has a raised lip. The small exhalant siphon sits
  // farther towards the hinge than the long intake.
  const siphon=(x:number,y:number,size:number,stretch:number)=>{
    k.dress(lathe([[.064,0],[.048,.029],[.033,.024],[.029,.011],[0,.009]],7),
      (u,h,z)=>Math.hypot((u-x)/stretch,z)>.034*size?ramp(silk,.37+9*(h-y)):rgb('#201E42'),
      {p:[x,y,0],s:[size*stretch,size,size]});
  };
  siphon(.069,.251,1,1.71);
  siphon(-.14,.242,.77,.91);
};

const dulse: Grow = (k, v, _s, r) => {
  const scarlet: Tones = ['#FF7865', '#B32456', '#5B1542'];
  for (let i = 0; i < 36; i++) {
    const a = i * 2.4, y = 0.23 + r() * 0.26, d = r() * 0.31;
    k.frond('split', [[0, 0, 0], at(a + 0.37, d * 0.5, y * 0.32), at(a, d, y * 0.72), at(a + 0.4, d, y)], [0.034, 0.105, 0.12, 0.069], ramp(scarlet, r() * 0.52), { tip: ramp(scarlet, 0.87 + 0.05 * v), n: at(a, 1, 0.38) });
  }
};

const spire: Grow = (k, v, _s, r) => {
  const stone: Tones = ['#F7C47D', '#BA5425', '#842F20'];
  for (let i = 0; i < 4; i++) {
    const p = at(v + 2.4 * i, i ? 0.38 : 0, 0), scale = i ? 0.22 + r() * 0.48 : 1;
    const profile = lathe([[0.378, 0], [0.27, 0.23], [0.195, 0.29], [0.22, 0.33], [0.119, 0.83], [0.205, 0.93], [0.222, 1.05], [0, 1.086]], 9, { wob: 0.23, seed: 42 * v + i });
    facet(k, profile, stone, { p, s: [scale, scale, scale] }, 0.12, 0.89);
    k.add(lathe([[0.147, 0.73], [0.151, 0.782]], 8), '#FFB56D', { p, s: [scale, scale, scale] });
  }
};

const geode: Grow = (k, v, _s, r) => {
  k.add(lathe([[0.24, 0], [0.31, 0.09], [0.274, 0.29], [0.241, 0.33], [0.146, 0.14], [0, 0.126]], 12, { wob: 0.1, seed: v }), '#56526C', { top: '#E8D8C6' });
  for (let i = 0; i < 17; i++) {
    const a = 2.4 * i, d = 0.198 * Math.sqrt(i / 17), h = 0.09 + r() * 0.14;
    k.add(lathe([[0.052, 0], [0.054, h], [0.001, h + 0.065]], 6), ['#1694A9', '#3661B5', '#18798E'][i % 3], {
      p: at(a, d, 0.136 + d * 0.58), r: [0.28 * Math.sin(a), 0, -0.28 * Math.cos(a)], top: '#BCFFFF',
    });
  }
};

const ammonite: Grow = (k, v, _s, r) => {
  const chalk: Tones = ['#F2CB92', '#AE845B', '#635043'];
  const slab = lathe([[0.286, 0], [0.342, 0.07], [0.326, 0.34], [0.242, 0.38], [0, 0.38]], 10, { seed: v, wob: 0.16 });
  facet(k, slab, chalk, { s: [1, 1, 0.9] }, 0.13, 0.23);
  for (let i = 0; i < 36; i++) {
    const t = i / 36, a = t * Math.PI * 3.7 + r() * 0.025 + v * 2.4, w = 0.012 + 0.036 * t;
    egg(k, at(a, 0.042 + t * t * 0.174, 0.384), [w, w * 0.62, 0.014 + 0.024 * t], i % 2 ? '#895836' : '#754021', [0, -a, 0], 5, 3);
  }
};

export const RESERVE = {
  banyan: shadeTree('fig'), stone_pine: shadeTree('pine'), quiver_tree: quiver, wattle: shadeTree('wattle'),
  bald_cypress: cypress, coconut, snow_gum: shadeTree('gum'), wollemi,
  torch_aloe: aloe, azalea: flowering(false), opuntia: pear, heather: flowering(true),
  cottongrass: reed('cotton'), pampas: reed('pampas'), iris: reed('iris'), rafflesia,
  victoria_lily: giantLily, black_coral: coral, giant_clam: clam, dulse,
  spire, geode, ammonite,
} satisfies Record<string, Grow>;
