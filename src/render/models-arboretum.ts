// Trees in the arboretum. Limbs are positioned in three dimensions so
// fruit, forks and bare winter twigs line up at any camera rotation.
import { by, bark, wood, twigs, type Grow } from './models-trees.ts';
import { lathe, needle, orb, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import { blend, crown, ramp, rgb, shade } from './models-foliage.ts';
import type { LeafId } from './view-texture.ts';

const moss: Tones = ['#B1CC61', '#66863B', '#2C4B2C'];
const green: Tones = ['#9ECF5C', '#49873B', '#1D492E'];
const spruce: Tones = ['#75AA86', '#3D7760', '#1F403A'];
const spring: Tones = ['#D5E886', '#93B34E', '#476D2E'];
const gold: Tones = ['#FFDA5D', '#EDA438', '#AC5725'];
const scarlet: Tones = ['#FC9943', '#BF381A', '#612324'];
const silver: Tones = ['#CED691', '#7E9C6D', '#405F46'];
const copper: Tones = ['#C67A56', '#813B39', '#492930'];
const radial = (a: number, d: number, y: number, x = 0, z = 0): V3 =>
  [x + Math.cos(a) * d, y, z + Math.sin(a) * d];

interface Boughs {
  bark: string; leaf: LeafId; palette: Tones;
  height: number; spread: number; rise: number; fork: number; stem: number;
  autumn?: Tones; blossom?: string; fruit?: 'berry' | 'olive' | 'mango' | 'pod' | 'cacao';
  form?: 'umbrella' | 'vase' | 'cloud' | 'pillar' | 'lean';
}

function hardwood(o: Boughs): Grow {
  return (k, v, s, r) => {
    const { height: H, spread: W, rise, stem: R, leaf, fruit, form } = o;
    const trunk = form === 'lean' ? .12 : .049;
    const x = (v - 1) * trunk, z = r() * .038, f = H * o.fork;
    const top: V3 = [x, f, z], clusters: number[][] = [];
    const count = 6 + v, wide = form === 'umbrella', column = form === 'pillar', vase = form === 'vase';
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + v * 1.4 + .55 * r(), t = (i + .46) / count;
      const d = (i === count - 1 ? .018 : W * (.43 + .32 * r()) * (column ? 1 - t * .62 : vase ? 1.26 * t + .14 : 1 - t * .39));
      const y = f + (H - f) * (.23 + .74 * t + r() * .09);
      const size = W * (.4 + .19 * r()) * (column ? 1.24 - t * .38 : 1);
      clusters.push([...radial(a, d, y, x, z), size, rise * (.82 + r() * .41)]);
    }
    wood(k, o.bark, [[0,-.009,0], [x * .11,.092,0], [x * .46 + .015, f * .54, z], top],
      [R * 1.48,R * 1.17,R,R * .67], top, clusters, R * .51,
      { seed: v, roots: R < .07 ? 3 : 5, sag: vase ? -.064 : .062, top: H });
    // The spaces below each pad of leaves are crossed by tapering
    // secondary limbs. Leave the same silhouette of twigs in winter.
    k.mark('small', () => {
      clusters.forEach(([px,py,pz,size], i) => {
        const a = Math.atan2(pz - z, px - x), b: V3 = [px * .8 + x * .2, py * .83 + f * .17, pz * .8 + z * .2];
        k.dress(needle(b, radial(a + (i%2 ? 1 : -1), size * .7, py + rise * .35, px,pz), R * .215), bark(o.bark, H));
      });
    });
    if (s === 'winter' && o.autumn) { twigs(k, o.bark, clusters, r, 11, R * .138); return; }
    const colors = o.autumn ? by(s, o.palette === copper ? copper : spring, o.palette, o.autumn, o.palette) : o.palette;
    crown(k, colors, clusters, 402 + v, 6,
      { leaf, size: W * .35, dense: column ? .58 : .78, flat: wide ? .69 : 1, under: wide ? -.33 : -.46 });
    for (const [i, [px, py, pz, size, h]] of clusters.entries()) {
      if (o.blossom && s === 'spring') {
        const count = wide ? 6 : 4;
        for (let j = 0; j < count; j++) {
          const a = j * 2.4 + r(), u = r() * .97;
          const p = radial(a, size * (.82 + r() * .24 - .34 * u), py + h * u, px, pz);
          k.bunch(wide ? 'bloom' : 'petal', p, (wide ? .095 : .072) * (.68 + r() * .55),
            shade(rgb(o.blossom), .64 + r() * .56), radial(a,1,.42+u), j);
        }
      }
      if (!fruit || s === 'spring' || s === 'winter' || fruit === 'cacao') continue;
      const a = r() * TAU, p = radial(a, size * .77, py - h * .21, px, pz);
      if (fruit === 'berry') {
        k.bunch('umbels',p,.078,rgb('#F23D1F'),radial(a,1,.56),v);
      } else if (fruit === 'pod') {
        if (i % 2) continue;
        const bottom: V3 = [p[0] + r() * .06,p[1] - .15 - r() * .26,p[2]];
        k.add(rod([px,py,pz],bottom,.005,3),'#756C37');
        k.add(lathe([[0,-.18],[.038,-.155],[.043,-.037],[.022,0]],5),'#988348',{ p: bottom,r:[.07,0,r()*.3-.15] });
      } else {
        const mango = fruit === 'mango';
        k.add(orb(mango ? .042 : .021,mango ? 4 : 5,3),mango ? r() < .5 ? '#FFC552' : '#E67E24' : '#493850',
          {p:[p[0],p[1] - .052,p[2]],s:[1,1.35,1],r:[0,0,.32]});
      }
    }
    if (fruit === 'cacao') for (let j = 0; j < 6; j++) {
      const a = j * 2.38 + v, p = radial(a,R + .024,.2 + .07 * j,x * .61,z * .65);
      k.add(lathe([[0,-.11],[.043,-.037],[.035,.03],[0,.077]],8,{rib:.34}),
        ['#DDA324','#AD4720','#95AB32'][j%3],{p,r:[.19*Math.cos(a),a,.22*Math.sin(a)]});
    }
  };
}

const aspen: Grow = (k, v, s, r) => {
  const stems = v === 2 ? 3 : 2, barkHi = rgb('#F3EFDF'), barkLo = rgb('#473C34');
  const colors = by(s, spring, moss, gold, silver), heads: number[][] = [];
  for (let j = 0; j < stems; j++) {
    const x = (j - (stems - 1) * .5) * .134, z = Math.cos(j * 2.46 + v) * .09;
    const lean = x * .72 + .031 * (v - 1), h = 1.76 - j * .21 - r() * .1;
    const pt = (t: number): V3 => [x + lean * t ** 1.46, h * t, z * (1 + .36 * t)];
    k.dress(pipe([0,.09,.34,.61,.76,.93].map(pt), [.055,.044,.038,.031,.026,.012], 7),
      (xx,y,zz) => blend(barkLo, barkHi, Math.min(.97,.5+y*1.6+.14*Math.sin(y*67+xx*13+zz*19))));
    for (let m = 0; m < 7; m++) {
      const p = pt(.06 + .077 * m + r() * .06), angle = m * 2.4;
      k.add(needle(radial(angle-.5,.038,p[1],p[0],p[2]),radial(angle+.5,.043,p[1]+.01,p[0],p[2]),.012),'#55443C');
    }
    for (let i = 0; i < 4; i++) {
      const a = 2.4 * i + j * .8, p = pt(.54 + i * .14), tip = radial(a,.109 - i*.021,p[1]+.07,p[0],p[2]);
      k.add(needle(pt(.54 + i * .14 - .15 / h),tip,.017),'#A79F84');
      heads.push([...tip, .182 - .012*i,.217]);
    }
  }
  if (s === 'winter') twigs(k,'#92806A',heads,r,7,.009);
  else crown(k,colors,heads,90+v,5,{leaf:'poplar',dense:.6,size:.147});
};

// Tall conifers carry descending skirts on the lower limbs, upright
// sprays near the leader and smaller, lighter needles on new growth.
function spire(kind: 'fir' | 'spruce' | 'cedar' | 'dawn'): Grow {
  const cedar = kind === 'cedar', dawn = kind === 'dawn', blue = kind === 'spruce';
  const sea: Tones = ['#BDDCD8','#699596','#31525F'];
  const red: Tones = ['#EDB452','#A95325','#5F291B'];
  return (k, v, s, r) => {
    const h = cedar ? 2.29 : blue ? 1.91 : 2.45, bare = dawn && s === 'winter';
    const barkColor = dawn ? '#AA5331' : cedar ? '#91745B' : '#745246';
    const tones = blue ? sea : dawn ? by(s,spring,green,red,spruce) : cedar ? spruce : by(s,green,spruce,spruce,spruce);
    const width = (blue ? .42 : .589) * (1.01 - v * .047);
    const foot = (cedar ? .39 : dawn ? .22 : blue ? .16 : .12) + .015 * v;
    const trunk = dawn ? .182 : blue ? .081 : .124;
    const stem: V3[] = [[0,-.012,0],[0,.12,0],[0,h*.39,0],[(v-1)*.021,h*.96,.015]];
    k.dress(pipe(stem,[trunk*1.29,trunk*.87,trunk*.56,trunk*.083],9,.11),bark(barkColor,h));
    const n = cedar ? 8 : bare ? 8 : 12;
    for (let i = 0; i < n; i++) {
      const u = i/n, y = (foot + (.95-foot)*u) * h, reach = width * (1-u*(cedar?.57:.91));
      const arms = Math.round((cedar ? 7 : 11) * (1-u*.57));
      for (let j = 0; j < arms; j++) {
        const a = (j+r()*.59) / arms * TAU + i * .74;
        const d = reach * (.79+.32*r()), sag = d * (cedar ? -.04 : dawn ? .019 : blue ? .62 : .51) - u*.07;
        const b: V3 = [0,y+r()*.062,0], elbow = radial(a,d*.57,b[1]-sag*.49);
        const tip = radial(a,d,b[1]-sag + .048 + r()*.023);
        const tone = .04 + u * .35 + r() * .29, norm = radial(a,1,.85);
        if (bare || cedar || j%4===0) k.mark('small', () => {
          const limb: V3[] = bare ? [b,elbow,tip] :
            [b,radial(a,d*.47,elbow[1]-.026),radial(a,d*.76,tip[1]-.032)];
          k.dress(pipe(limb,[.018*(1-u*.72),.008,.001],3),bark(bare ? barkColor : '#504538',h));
          if (bare) k.add(needle(elbow,radial(a+.43,d*.98,b[1]+.14),.01),barkColor);
        });
        if (bare) continue;
        const w = (cedar ? .253 : dawn ? .154 : .192) * (1-u*.63);
        const needleId = cedar ? 'cedar' : dawn ? 'tuft' : j%3===2 ? 'spray' : 'pine';
        k.frond(needleId,[b,elbow,tip],[w*.65,w,w*.83],ramp(tones,tone),{tip:ramp(tones,tone+.29),n:norm});
        if (j%2===0 || cedar) {
          const off = a + (j%2 ? -.32 : .32), end = radial(off,d*.92,tip[1]+(cedar?.015:.09));
          k.frond(needleId,[elbow,end],w*.76,ramp(tones,tone+.12),{tip:ramp(tones,tone+.56),n:norm});
        }
      }
    }
    if (!bare) for (let i = 0; i < 12; i++) {
      const y = h * (.82+i*.014), a = i*2.4;
      k.frond(cedar ? 'cedar' : 'pine', [[0,y-.11,0],radial(a,.158-i*.012,y+.079)], .089-i*.002,
        ramp(tones,.38+i*.017),{tip:ramp(tones,.81),n:radial(a,.71,1)});
    }
  };
}

const bristlecone: Grow = (k,v,_s,r) => {
  const wood = bark('#C09573',1.25,.31), tops: number[][] = [];
  const lean = .16 + v*.036;
  k.dress(pipe([[0,0,0],[.06,.25,.028],[-.024,.49,.04],[lean,.78,.02],[lean+.05,1.25,0]],
    [.17,.124,.094,.068,.008],9,.29),wood);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + v, y = .23 + i*.083, x = y < .52 ? .028 : lean * Math.min(1,(y-.49)/.29);
    const mid = radial(a,.131,y+.021,x,.024), high = y+.17+r()*.18;
    const end = radial(a+.35,.23+r()*.11,high,x,.02);
    k.dress(pipe([[x,y,.024],mid,radial(a,.205,y+.11,x,.024),end],[.054,.041,.028,.008],5,.16),wood);
    k.dress(needle(mid,radial(a-.47,.28,high-.04,x,.024),.029),wood);
    if (i !== 5 && i !== 7) tops.push([...end,.177,.129]);
  }
  tops.push([lean*.92,1.14,-.059,.174,.16]);
  crown(k,spruce,tops,v+218,6,{leaf:'pine',size:.105,dense:.65,flat:.82});
};

const palms = (fan: boolean): Grow => (k,v,_s,r) => {
  const h = fan ? .66 : 1.65, lean = (v-1)*.095, top: V3 = [lean,h,0];
  const color = rgb(fan ? '#907B4B' : '#B69675'), neck = rgb('#78973D');
  const n = fan ? 10 : 20, stone: V3[] = [], radii: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i/n;
    stone.push([lean*t*t,h*t,0]);
    radii.push(fan ? .065+.022*t : (.071 + (i%2)*.007 - .015*t + .048 * Math.max(0,1-t*8)));
  }
  k.dress(pipe(stone,radii,8),(_x,y) => y > h*.81 ? neck :
    shade(color,.58+Math.abs(Math.cos(y*n/h*Math.PI*.5))*.66));
  // Stagger the arching outer leaves and the upright new growth.
  const branches = fan ? 13 : 19;
  for (let j = 0; j < branches; j++) {
    const u = j / (branches-1), a = j*2.4 + v*.63, ring = Math.floor(u*3);
    const axis = (u-.5)*2.82, length = fan ? .65+.24*Math.cos(axis) : .48+.13*r()+.052*ring;
    const pos = (t: number): V3 => fan ?
      [lean+length*Math.sin(axis)*t, h+length*(Math.cos(axis)*t-.24*t*t*Math.abs(axis)),
        Math.sin(a)*(.028+.057*t)+t*t*.04*(j%2 ? 1 : -1)] :
      radial(a, length*t*(.63+u*.46),h + length * ((1.15-u*.95)*t-.88*t*t),lean);
    const start = fan ? .4+.08*r() : .14;
    if (fan) k.add(rod([top[0],h-.084,0],pos(start),.017,4,.011),'#7F983D');
    const col = ramp(green,.22+r()*.26), bright = ramp(moss,.81-u*.25);
    if (fan) k.bladeSurface('banana',4,2,(x,t) => {
      const p = pos(start+(1-start)*t), w = .086*x;
      return [p[0]+w*Math.cos(axis),p[1]-w*Math.sin(axis),p[2]+w*(.31*x+.14*Math.cos(a))];
    },col,bright);
    else {
      const fresh = ramp(['#a2d548','#25834c','#073831'],.12+.42*(1-u)+r()*.24);
      const light = ramp(['#abd756','#43a048','#116c42'],.39+.36*(1-u));
      if(j%2){
        // A real central fold breaks up the silhouette of a crown even
        // at a low camera angle. Each blade tapers past its widest point.
        k.bladeSurface('palm',4,2,(x,t)=>{
          const p=pos(t),width=x*(.074+.101*Math.sin(Math.PI*t));
          return [p[0]-Math.sin(a)*width,p[1]-.056*Math.abs(x)*Math.sin(Math.PI*t),p[2]+Math.cos(a)*width];
        },fresh,light);
        k.add(rod(top,pos(.48),.012,4,.006),'#bac74e');
      }else k.frond('palm',[top,pos(.36),pos(.73),pos(1)],[.079,.16,.149,.083],fresh,{tip:light,n:radial(a,.52,1)});
    }
  }
  if (!fan) for(let j=0;j<8;j++){
    const a=j*2.4;
    k.add(rod([lean,h-.13,0],radial(a,.14,h-.15-.046*(j%3),lean),.042,4,.014),j%2?'#ae7334':'#8e5728');
  }
  if (!fan) for (let i = 0; i < 5; i++) {
    k.bunch('umbels', radial(i*2.4,.091,h-.087,lean),.053,rgb('#EB9225'),radial(i*2.4,1,.31),v);
  }
};

const joshua: Grow = (k,v,s,r) => {
  const stem = bark('#8D704D',1.12,.23);
  k.dress(pipe([[0,0,0],[.03,.19,0],[-.03,.48,.015],[.06,.75,.02],[.03,1.12,0]],
    [.127,.099,.083,.064,.046],8,.11),stem);
  for (let i = 0; i < 7; i++) {
    const a = i*2.4+v, t = i/7, y = .31+t*.57, d = i===6 ? 0 : .24 + .124*r();
    const tip = radial(a,d,y + .28+r()*.21);
    if (i!==6) k.dress(pipe([[0,y,0],radial(a,d*.65,y+.09),radial(a,d,y+.18),tip],
      [.058,.047,.039,.041],6,.13),stem);
    for (let j = 0; j < 7; j++) {
      const dir = j*2.4, high = j/7, len = .182 * (.83+r()*.31);
      const p = radial(dir,len*(1-high*.64),tip[1]+(high-.45)*.36,tip[0],tip[2]);
      k.frond('grass',[tip,p],.08,high<.3?rgb('#937049'):ramp(silver,.19),{tip:ramp(silver,high+.1)});
    }
    if (s === 'spring' && i%2) k.bunch('bloom',[tip[0],tip[1]+.14,tip[2]],.082,rgb('#FFFBCA'),[0,1,0],v,1.52);
  }
};

const lycopod: Grow = (k,v,_s,r) => {
  // Fork the stem three times. Only the outer tips of the clubmoss
  // carry the narrow, radiating leaves of the mature plant.
  const trunk = rgb('#807454'), olive = rgb('#849148');
  k.dress(pipe([[0,0,0],[0,.2,0],[0,1.06,0],[0,1.64,0]], [.19,.124,.095,.084],10,.18),
    (x,y,z) => shade(blend(trunk,olive,y*.43),.7 + .37*Math.sin(y*53 + 3*Math.atan2(x,z))));
  const divide = (from: V3, a: number, depth: number) => {
    for (const side of [-1,1]) {
      const d = a + side * 1.25 + r()*.39, radius = .186 - depth*.034;
      const end = radial(d,radius,from[1]+.183+r()*.11,from[0],from[2]);
      k.add(rod(from,end,.061-depth*.015,5,.044-depth*.014),depth===2?'#788242':'#887D4A');
      if (depth < 2) divide(end,d,depth+1);
      else for (let n = 0; n < 9; n++) {
        const tip = radial(n*2.4,.16,end[1]-.2+n*.044,end[0],end[2]);
        k.frond('spray',[end,tip],.086,ramp(moss,.14),{tip:ramp(moss,n*.1+.14)});
      }
    }
  };
  divide([0,1.62,0],v+.5,0);
};

// Water-worn stump. Exposed roots and chalky splinters grow away from
// the east fork, where the same level landing bough as a living tree fits.
const driftwood: Grow = (k,v,season,r) => {
  const bend=(v-1)*.079;
  const bole:V3[]=[[0,0,0],[.017,.088,bend*.51],[-.024,.21,0],[-.013,.32,bend],[-.12,.442,bend+.027],[-.137,.587,bend]];
  const pale=bark('#BBA58A',.71,.19), worn=bark('#917458',.81,.21);
  k.dress(pipe(bole,[.116,.112,.097,.08,.066,.042],9),worn);
  for(let i=0;i<6;i++) {
    const a=(i+.14*r())*TAU/6, length=.26+r()*.19;
    const root=radial(a,length*.56,.036), tip=radial(a+.13,length,.012);
    k.dress(pipe([bole[1],radial(a-.18,.117,.084),root,tip],[.062,.053,.035,.007],6),i%2?worn:pale);
    k.dress(pipe([root,radial(a+.32,length*.71,.046),radial(a+.55,length*.93,.008)],[.023,.019,.003],4),worn);
  }
  for(let i=0;i<7;i++){
    const a=i*TAU/7,z=bend+.03*Math.sin(a),x=-.137+.031*Math.cos(a);
    k.dress(pipe([[x,.55,z],[x-.006,.601,z],[x-.02+.017*r(),.617+.095*r(),z+.012]],[.018,.014,.001],4),pale);
  }
  const split:V3=[-.285,.422,-.106+bend];
  k.dress(pipe([bole[3],[-.128,.378,bend-.102],split,[-.385,.49,bend-.17],[-.47,.584,bend-.22]],[.05,.042,.028,.018,.006],6),pale);
  k.dress(pipe([split,[-.378,.454,bend-.096],[-.482,.462,bend-.061]],[.021,.016,.003],5),worn);
  k.dress(pipe([bole[2],[-.137,.24,.183],[-.173,.31,.256],[-.172,.355,.31]],[.058,.034,.021,.008],6),worn);
  if (season==='winter') k.dress(pipe([[-.17,.407,bend-.108],[-.285,.447,bend-.106],[-.368,.502,bend-.165]],[.022,.017,.007],5),bark('#EEEFEA'));
};

export const ARBORETUM = {
  driftwood,
  aspen, joshua_tree: joshua, traveller_palm: palms(true), royal_palm: palms(false),
  douglas_fir: spire('fir'), blue_spruce: spire('spruce'), cedar: spire('cedar'),
  bristlecone, dawn_redwood: spire('dawn'), lycopod,
  cottonwood: hardwood({ bark:'#988174', leaf:'poplar', palette:green, height:1.96, spread:.57, rise:.31, fork:.36, stem:.098, autumn:gold, form:'cloud' }),
  lenga: hardwood({ bark:'#685954', leaf:'small', palette:moss, height:1.25, spread:.52, rise:.25, fork:.21, stem:.087, autumn:scarlet }),
  beech: hardwood({ bark:'#8C847F', leaf:'fig', palette:copper, height:1.56, spread:.57, rise:.32, fork:.3, stem:.094, autumn:scarlet }),
  elm: hardwood({ bark:'#79634D', leaf:'poplar', palette:moss, height:1.77, spread:.51, rise:.273, fork:.41, stem:.086, autumn:gold, form:'vase' }),
  rowan: hardwood({ bark:'#766755', leaf:'compound', palette:green, height:1.14, spread:.39, rise:.19, fork:.32, stem:.051, autumn:scarlet, fruit:'berry', blossom:'#FFF5C9' }),
  magnolia: hardwood({ bark:'#836C58', leaf:'fig', palette:green, height:1.42, spread:.56, rise:.32, fork:.27, stem:.087, blossom:'#FFF7E8' }),
  dogwood: hardwood({ bark:'#674C3A', leaf:'poplar', palette:moss, height:1.02, spread:.42, rise:.155, fork:.48, stem:.058, form:'umbrella', blossom:'#FFDEE0', autumn:scarlet }),
  olive: hardwood({ bark:'#A18965', leaf:'silver', palette:silver, height:1.02, spread:.43, rise:.2, fork:.41, stem:.089, form:'lean', fruit:'olive' }),
  cacao: hardwood({ bark:'#755136', leaf:'fig', palette:green, height:1.24, spread:.43, rise:.173, fork:.54, stem:.062, fruit:'cacao' }),
  mango: hardwood({ bark:'#68412A', leaf:'silver', palette:green, height:1.56, spread:.59, rise:.29, fork:.4, stem:.095, fruit:'mango', blossom:'#FBE68B' }),
  coral_tree: hardwood({ bark:'#9C8267', leaf:'fig', palette:moss, height:1.45, spread:.58, rise:.21, fork:.53, stem:.091, form:'umbrella', blossom:'#F03B19' }),
  sausage_tree: hardwood({ bark:'#90765A', leaf:'compound', palette:moss, height:1.57, spread:.57, rise:.205, fork:.56, stem:.089, form:'umbrella', fruit:'pod' }),
  palo_verde: hardwood({ bark:'#96A257', leaf:'thorn', palette:silver, height:1.08, spread:.43, rise:.163, fork:.28, stem:.051, blossom:'#FFF250', form:'lean' }),
} satisfies Record<string, Grow>;
