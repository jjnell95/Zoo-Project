// Grasses and shrubs.
import { lathe, pipe, facet, many, blade, needle, orb, upper, TAU, type Tones, type V3 } from './models-util.ts';
import { by, crown, twigs, type Grow } from './models-trees.ts';
import { ramp, rgb, type Plant } from './models-foliage.ts';
import type { LeafId } from './view-texture.ts';

/** Upright pictures of grass standing round a middle, leaning out: the ones at the back tall, the ones in front short. */
function tuft(k: Plant, id: LeafId, n: number, R: number, h: number, wide: number, tones: Tones, r: () => number, o: { lean?: number; tip?: string } = {}): void {
  for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), q = R * Math.sqrt((i + 0.3) / n), c = Math.cos(a), z = Math.sin(a), H = h * (0.68 + r() * 0.46) * (1 - 0.31 * q / (R + 0.01)), l = (o.lean ?? 0.53) * q, u = 0.15 + r() * 0.35, tip = o.tip ? rgb(o.tip) : ramp(tones, u + 0.5); k.frond(id, [[c * q, -0.01, z * q], [c * (q + l * 0.4), H * 0.55, z * (q + l * 0.4)], [c * (q + l), H, z * (q + l)]], wide * (0.85 + r() * 0.3), ramp(tones, u), { tip, n: [c * 0.4, 1, z * 0.4] }); }
}
const elephantGrass: Grow = (k, v, s, r) => { const T = by<Tones>(s, ['#C6E468', '#8DB946', '#4B7A2E'], ['#C9DF66', '#93B446', '#4E7A30'], ['#DCC95E', '#A9A244', '#66702F'], ['#D9D08C', '#A8A45E', '#6D7440']); tuft(k, 'grass', [9, 8, 10][v], 0.19, 0.49, 0.126, T, r); tuft(k, 'plume', [5, 4, 5][v], 0.114, 0.73, 0.093, T, r, { tip: by(s, '#EAE7B0', '#F0E6AE', '#F3DCA0', '#EFE6C6') }); };

const thornScrub: Grow = (k, v, s, r) => {
  const n = [9, 8, 10][v], wood = [], thorns = [], pads: V3[][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.5, R = 0.15 + r() * 0.1, h = 0.24 + r() * 0.17, c = Math.cos(a), q = Math.sin(a), k1: V3 = [c * R * 0.55 - q * 0.05, h * 0.55, q * R * 0.55 + c * 0.05], k2: V3 = [c * R * 0.8 + q * 0.05, h * 0.8, q * R * 0.8 - c * 0.05], tip: V3 = [c * R * 1.2, h, q * R * 1.2];
    wood.push(pipe([[c * 0.02, 0, q * 0.02], k1, k2, tip], [0.02, 0.014, 0.01, 0.003], 3), needle(k1, [k1[0] - q * 0.12, k1[1] + 0.12, k1[2] + c * 0.12], 0.01), needle(k2, [k2[0] + q * 0.11, k2[1] + 0.07, k2[2] - c * 0.11], 0.008));
    for (let j = 0; j < 3; j++) { const p = [k1, k2, tip][j]; thorns.push(needle(p, [p[0] + c * 0.045, p[1] + 0.045 - j * 0.02, p[2] + q * 0.045], 0.006)); }
    for (const p of [k2, tip, [k1[0] - q * 0.1, k1[1] + 0.11, k1[2] + c * 0.1] as V3]) { const w = 0.05 + r() * 0.025, y = p[1] + 0.01; pads.push([[p[0] - w, y, p[2]], [p[0], y + 0.012, p[2] + w * 0.8], [p[0] + w, y, p[2]], [p[0], y + 0.018, p[2] - w * 0.8]]); }
  }
  many(k, wood, '#85705B'); many(k, thorns, '#EDE3CF');
  const dry = s === 'winter' ? 3 : s === 'autumn' ? 2 : 1;
  const T = by<Tones>(s, ['#C9D873', '#93AC4E', '#5B7436'], ['#B6C566', '#829944', '#4F6530'], ['#CDB55C', '#A08B41', '#665A30'], ['#BFAE7C', '#94855A', '#665B40']); pads.forEach((q, i) => { if (i % dry === 0) k.bunch('small', [(q[0][0] + q[2][0]) / 2, q[0][1] + 0.02, (q[0][2] + q[2][2]) / 2], 0.072 + r() * 0.03, ramp(T, 0.2 + r() * 0.7), [q[0][0] * 2, 1, q[0][2] * 2], Math.floor(r() * 8), 0.8); });
};

// Radial petioles hold the heavy mature blades close to the earth.
// The youngest leaves are paler, narrower and still folded along the vein.
const philodendron: Grow = (k, v, s, r) => {
  const n = [11, 9, 13][v], spread = [1, .78, 1.12][v];
  const palette = by<Tones>(s, ['#A8E354','#32863F','#073D30'], ['#86D751','#27804B','#0B392F'],
    ['#B6CD4B','#4B8731','#18392A'], ['#89C950','#347545','#0A3829']);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + v + r() * .48, c = Math.cos(a), z = Math.sin(a);
    const age = 1 - i / n, out = (.04 + age * .088) * spread;
    const h = .135 + (1 - age) * .218 + r() * .07;
    const tip: V3 = [c * out, h, z * out];
    k.dress(pipe([[0, -.005, 0],[c*out*.7, h*.59, z*out*.7],tip],[.014,.009,.005],3),
      (_,y) => ramp(palette,.12 + y * 1.6));
    const length = (.143 + age * .086 + r() * .033) * spread;
    const width = (.067 + r() * .054) * (.71 + age * .54);
    const lift = .19 - .18 * age, fold = .014 + r() * .022;
    const curl = (r() - .5) * .066, tone = .06 + (1 - age) * .47 + r() * .13;
    k.bladeSurface('split', 3, 2, (u,t) => {
      const step = out + t * length;
      const side = width * u * (.67 + .36 * Math.sin(Math.PI * t)) + curl * t * t;
      const y = h + t * (lift - .157 * t) - u * u * fold + u * curl * Math.cos(t * 4);
      return [c * step - z * side, y, z * step + c * side];
    },ramp(palette,tone),ramp(palette,tone+.24));
  }
  if (v === 1 && s !== 'winter') {
    // New growth. A rolled copper spear and a cream spadix.
    k.add(pipe([[0,0,0],[-.06,.35,.03],[-.087,.49,.07]],[.013,.022,.002],5),'#CC7546');
    k.add(pipe([[0,0,0],[.12,.26,.05],[.16,.32,.05]],[.012,.016,.009],5),'#779941');
    k.add(pipe([[.13,.26,.05],[.16,.32,.05],[.18,.38,.045]],[.014,.019,.005],5),'#FFE28B');
  }
};

const bluestem: Grow = (k, v, s, r) => { const T = by<Tones>(s, ['#CDEB72', '#8DBB4B', '#4F7F38'], ['#A9D07A', '#6A9E58', '#3E6C42'], ['#F08A4A', '#C25E38', '#77372A'], ['#EFC98A', '#CC9A5E', '#8A623E']); tuft(k, 'grass', [8, 7, 9][v], 0.13, s === 'spring' ? 0.4 : 0.5, 0.16, T, r); if (s !== 'spring') tuft(k, 'plume', [5, 5, 6][v], 0.12, 0.58, 0.15, T, r, { tip: by(s, '', '#B27A86', '#A84A3E', '#D9AC80') }); };

const berryBush: Grow = (k, v, s, r) => {
  const lumps = [
    [[0, 0.36, 0, 0.16, 0.17], [0.14, 0.26, 0.06, 0.14, 0.15], [-0.13, 0.25, 0.08, 0.14, 0.15], [0.02, 0.24, -0.14, 0.14, 0.15]],
    [[0.04, 0.38, 0.02, 0.15, 0.16], [-0.13, 0.28, -0.05, 0.15, 0.17], [0.13, 0.22, -0.1, 0.13, 0.14], [0.02, 0.2, 0.15, 0.14, 0.14]],
    [[-0.04, 0.35, -0.03, 0.17, 0.18], [0.13, 0.28, 0.05, 0.15, 0.17], [-0.08, 0.2, 0.15, 0.13, 0.13]],
  ][v];
  many(k, lumps.map(([x, y, z]) => pipe([[x * 0.2, 0, z * 0.2], [x * 0.8, y, z * 0.8]], [0.018, 0.01], 3)), '#7A675C');
  if (s === 'winter') { twigs(k, '#8D7469', lumps, r, 9, 0.009); return; }
  crown(k, by<Tones>(s, ['#CDEB7A', '#8CC04E', '#4A8038'], ['#A6D65E', '#5CA044', '#2B6432'], ['#FFA24A', '#E0603A', '#9A342F'], ['', '', '']), lumps, v + 81, 6, { leaf: 'small', size: 0.1 });
  const berry = rgb(s === 'autumn' ? '#7A2C5A' : '#8E2F6A'); lumps.forEach(([x, y, z, R, h], j) => { for (let i = 0; i < 4; i++) { const a = i * 1.6 + r() + j, e = 0.2 + r() * 0.9, p: V3 = [x + Math.cos(a) * Math.cos(e) * R * 1.02, y + Math.sin(e) * h * 0.85, z + Math.sin(a) * Math.cos(e) * R * 1.02]; if (s === 'spring') k.bunch('bloom', p, 0.06, rgb('#FFFFFF'), [Math.cos(a), 1, Math.sin(a)], i); else if (s === 'summer') { const o = orb(0.022, 5, 3); k.dress(o, () => berry, { p: [p[0], p[1] - 0.02, p[2]] }); } } });
};

const juniper: Grow = (k, v, s, r) => {
  const n = [6, 5, 7][v], lumps = Array.from({ length: n }, (_, i) => { const a = i * 2.4 + v, t = i / n; return [Math.cos(a) * t * 0.19, 0.34 - t * 0.18, Math.sin(a) * t * 0.19, 0.13, 0.13]; }), T = by<Tones>(s, ['#C6E6A6', '#7FB58A', '#38695A'], ['#B2D69C', '#6BA37E', '#2E5C50'], ['#A9CB94', '#669A78', '#2C584C'], ['#A9C79C', '#679A7E', '#2E5A50']);
  crown(k, T, lumps, v + 95, 6, { leaf: 'puff', size: 0.115, under: -0.2 }); if (s === 'autumn' || s === 'winter') lumps.forEach(([x, y, z], i) => k.dress(orb(0.02, 5, 3), () => rgb('#5D74B8'), { p: [x + Math.cos(i * 2) * 0.12, y + 0.05, z + Math.sin(i * 2) * 0.12] })); void r;
};

const cushionPlant: Grow = (k, v, s, r) => {
  const domes = [[[0, 0, 0.21, 0.1], [0.14, 0.12, 0.1, 0.07]], [[-0.03, 0.02, 0.18, 0.09], [0.14, -0.08, 0.12, 0.07], [-0.1, -0.15, 0.08, 0.05]], [[0, 0, 0.23, 0.1]]][v], T = by<Tones>(s, ['#A9D35F', '#6EA446', '#3D6E34'], ['#97C458', '#5E9440', '#356430'], ['#CDBB56', '#93903F', '#5C6330'], ['#A3AF7C', '#7C8A5E', '#55644A']);
  domes.forEach(([x, z, R, h], d) => {
    k.dress(lathe([[R, -0.01], [R * 0.88, h * 0.5], [R * 0.52, h * 0.85], [0, h * 0.95]], 10, { wob: 0.07, seed: d + v * 7, stagger: true }), (_x, y) => ramp(T, 0.2 + (y / h) * 0.6), { p: [x, 0, z] });
    for (let i = 0; i < Math.round(R * 55); i++) { const t = Math.sqrt((i + 0.5) / (R * 55)), a = i * 2.4, q = t * R * 0.95, bloom = (s === 'spring' || s === 'summer') && i % 3 !== 0; k.bunch(bloom ? 'bloom' : 'small', [x + Math.cos(a) * q, h * (1 - t * t * 0.7) + 0.004, z + Math.sin(a) * q], bloom ? 0.046 : 0.055, bloom ? rgb(i % 4 ? '#FF86B4' : '#FFD0E2') : ramp(T, 0.4 + r() * 0.5), [0, 1, 0], i % 8, 0.6); }
  });
};

const dwarfWillow: Grow = (k, v, s, r) => {
  const n = [5, 4, 6][v], lumps = Array.from({ length: n }, (_, i) => { const a = i * 2.4 + v, t = Math.sqrt(i / n); return [Math.cos(a) * t * 0.21, 0.15 - t * 0.04 + r() * 0.03, Math.sin(a) * t * 0.21, 0.11, 0.09]; }); many(k, lumps.map(([x, y, z]) => pipe([[0, 0, 0], [x * 0.6, y * 0.5, z * 0.6], [x, y, z]], [0.018, 0.012, 0.005], 4)), '#8C6B52');
  if (s === 'winter') { twigs(k, '#A07A5C', lumps, r, 8, 0.008); return; }
  crown(k, by<Tones>(s, ['#DDF08A', '#A5CF5C', '#5F9440'], ['#BDDC78', '#80B050', '#467A3A'], ['#FFD654', '#EDA236', '#A8662A'], ['', '', '']), lumps, v + 97, 5, { leaf: 'small', size: 0.075 });
};

const agave: Grow = (k, v) => {
  const n = [18, 16, 20][v], set: [V3[][], V3[][]] = [[], []], spikes = [];
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.4, lift = 0.22 + t * 1.12, len = 0.27 - Math.abs(t - 0.5) * 0.06, b: V3 = [Math.cos(a) * 0.03, 0.02 + t * 0.03, Math.sin(a) * 0.03];
    set[i % 2].push(...blade(b, a, len, 0.085 - t * 0.025, lift, -0.25, 2, u => (u < 0.1 ? 0.7 : 1), 0.55));
    const x = Math.cos(lift + 0.12) * len, y = Math.sin(lift + 0.12) * len; spikes.push(needle([b[0] + Math.cos(a) * x * 0.93, b[1] + y * 0.93, b[2] + Math.sin(a) * x * 0.93], [b[0] + Math.cos(a) * x * 1.1, b[1] + y * 1.1, b[2] + Math.sin(a) * x * 1.1], 0.006));
  }
  const [a, b] = [['#A9C6B4', '#83A898'], ['#B9CC9A', '#8FAE7C'], ['#9BBCB6', '#76A09C']][v];
  k.sheet(set[0], a); k.sheet(set[1], b); many(k, spikes, '#6B3F3A');
};

const spinifex: Grow = (k, v, s, r) => {
  const T = by<Tones>(s, ['#EFF09A', '#C2C663', '#7E8A42'], ['#FFE58C', '#D9BC5C', '#8F7F3E'], ['#FBDD8A', '#D0AE58', '#8A743C'], ['#F2E0AA', '#CDB87C', '#8F8054']), tufts = v === 2 ? Array.from({ length: 6 }, (_, i): V3 => [Math.cos((i / 6) * TAU) * 0.18, 0.62, Math.sin((i / 6) * TAU) * 0.18]) : v === 1 ? [[-0.07, 0.95, 0.02], [0.13, 0.7, -0.05], [0.02, 0.62, 0.14]] as V3[] : [[0, 1.1, 0]] as V3[];
  crown(k, T, tufts.map(([x, q, z]) => [x, 0.1 * q, z, 0.2 * q, 0.18 * q]), v + 99, 7, { leaf: 'puff', size: v ? 0.11 : 0.15, under: 0, dense: 1.3 }); void r;
};

const reeds: Grow = (k, v, s, r) => {
  const colors=by<Tones>(s,['#B9D36A','#779D48','#385C34'],['#B6C763','#6E9443','#365935'],
    ['#D9BC6F','#AB8F45','#725D31'],['#E7D495','#B49D62','#806543']);
  tuft(k,'grass',8,.213,.55,.135,colors,r,{lean:.43});
  // Phragmites carries a loose, nodding panicle. Leave the solid brown
  // spikes to the cattails. The tall stems bow with a common breeze.
  const count=7+v;
  for(let i=0;i<count;i++){
    const a=i*2.4+v, R=.035+.17*Math.sqrt(i/count);
    const x=Math.cos(a)*R, z=Math.sin(a)*R, h=.465+r()*.21;
    const dx=x*.39+.041,dz=z*.43+.028;
    const stem=(t:number):V3=>[x+dx*t*t,t*h,z+dz*t*t];
    const p=stem(1),q=stem(.56);
    k.dress(pipe([stem(0),q,p],[.0075,.005,.0035],3),(_x,y)=>ramp(colors,.19+y*.72));
    for(let j=0;j<4;j++){
      const from=stem(.37+j*.133), angle=a+j*3.09;
      const c=Math.cos(angle),d=Math.sin(angle),reach=.133+r()*.12;
      k.frond('ribbon',[from,[from[0]+c*reach*.41,from[1]+.09,from[2]+d*reach*.41],
        [from[0]+c*reach,from[1]+.023+.077*r(),from[2]+d*reach]],[.014,.023,.003],
        ramp(colors,.28+j*.09),{tip:ramp(colors,.72+r()*.25),n:[c*.4,.89,d*.4]});
    }
    if(i%4===3)continue;
    const bract=rgb(by(s,'#90704F','#855454','#AA7850','#B8956B'));
    const tip=rgb(by(s,'#E6D4A0','#D7B597','#E5C58B','#F1DFBF'));
    for(let j=0;j<6;j++){
      const c=Math.cos(a+j*2.4),d=Math.sin(a+j*2.4),l=.086+j*.014;
      k.frond('puff',[p,[p[0]+.025+c*.036,p[1]+l*.68,p[2]+d*.042],
        [p[0]+.061+c*.052,p[1]+l,p[2]+d*.047]],[.014,.036,.013],bract,{tip,n:[c*.31,1,d*.31]});
    }
  }
};
export const PLANTS = { elephant_grass: elephantGrass, thorn_scrub: thornScrub, philodendron, bluestem, berry_bush: berryBush, juniper, cushion_plant: cushionPlant, dwarf_willow: dwarfWillow, agave, spinifex, reeds } satisfies Record<string, Grow>;
