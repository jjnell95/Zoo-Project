// Trees, one builder per species. Each starts from what tells the tree apart at forty pixels: the acacia's umbrella, the spruce's
// skirts, the monkey puzzle's tiers. Wood is solid, leaves are painted pictures (models-foliage.ts). Heights are set by the caller.
import { Kit } from './kit.ts';
import { lathe, pipe, bow, rod, many, needle, orb, seeded, TAU, type Season, type Tones, type V3 } from './models-util.ts';
import { Plant, blend, crown, lump, ramp, rgb, shade, type RGB } from './models-foliage.ts';

export type Grow = (k: Plant, v: number, s: Season, r: () => number) => void;
const by = <T>(s: Season, spring: T, summer: T, autumn: T, winter: T): T => (s === 'spring' ? spring : s === 'summer' ? summer : s === 'autumn' ? autumn : winter);
export const SNOW = '#F4F8F9';

/** What is left of a leaf mass in winter: a fan of twigs filling the same space. */
function twigs(k: Kit, color: string, lumps: number[][], r: () => number, each = 9, thick = 0.012) {
  const g = [];
  // Start at the end of the actual bough. Grow forks off the preceding
  // twig so the winter silhouette stays connected when the leaves fall.
  for (const [x, y, z, rad, h] of lumps) {
    const base: V3 = [x,y,z];
    let fork: V3 = base, dir = r()*TAU;
    for (let i = 0; i < each; i++) {
      if (i%3 === 0) {
        dir += 2.4+r()*.41;
        const l = rad * (.38 + .32*r());
        fork = [x + Math.cos(dir)*l, y + (.08+.47*r())*(h??rad), z + Math.sin(dir)*l];
        g.push(needle(base, fork, thick*1.68));
        if (k instanceof Plant && i < (lumps.length > 12 ? 3 : 6)) {
          const end: V3 = [fork[0] + .43*rad*Math.cos(dir), fork[1]+(h??rad)*.59, fork[2]+.43*rad*Math.sin(dir)];
          k.frond('winter',[fork,end],rad*.38,shade(rgb(color),.51),{n:[Math.cos(dir),.31,Math.sin(dir)]});
        }
      } else {
        const t = .62 + r() * .31, a = dir + (i%3 === 1 ? -1 : 1)*(.4+.67*r());
        const p: V3 = [x+(fork[0]-x)*t,y+(fork[1]-y)*t,z+(fork[2]-z)*t];
        const l = rad * (.24 + .39*r());
        g.push(needle(p, [p[0]+Math.cos(a)*l,p[1]+(.2+.45*r())*(h??rad),p[2]+Math.sin(a)*l],thick*.85));
      }
    }
  }
  many(k, g, color);
}
/** Bark: darker at the foot and in the shade of the crown, streaked along the stem, lit on top of what lies flat. */
export const bark = (color: string, top = 1, streak = 0.12) => { const c = rgb(color); return (x: number, y: number, z: number, up: number): RGB => shade(c, (0.72 + 0.42 * Math.min(1, Math.max(0, y / (top * 0.35)))) * (1 - 0.3 * Math.min(1, Math.max(0, (y / top - 0.55) * 1.6))) * (1 + streak * Math.sin(Math.atan2(z, x) * 7 + y * 3)) * (1 + 0.12 * Math.max(0, up))); };
/** How far round an edge may bend and still be shaded as part of a round limb. A four-sided root is one, a three-sided twig is not. */
export const LIMB = 100;
/** A trunk that spreads where it meets the ground, with roots that run out into it, and boughs from a fork to each mass of leaves. */
export function wood(k: Plant, color: string, pts: V3[], radii: number[], fork: V3, lumps: number[][], r0: number, o: { roots?: number; seg?: number; sag?: number; seed?: number; top?: number } = {}): void {
  const top = o.top ?? pts[pts.length - 1][1] * 1.5, paint = bark(color, top), n = o.roots ?? 5, R = radii[0];
  k.round(LIMB, () => {
    k.dress(pipe([[pts[0][0], -0.02, pts[0][2]], ...pts.slice(1)], [R * 1.2, ...radii.slice(1)], o.seg ?? 8), paint);
    k.mark('small', () => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + (o.seed ?? 0) + (i % 2) * .3, c = Math.cos(a), q = Math.sin(a);
        const s = Math.sin(i * 4.155 + .34 + (o.seed ?? 0)), run = R * (1.82 + s * .42);
        const mid: V3 = [c * R * .95, R * .45, q * R * .95];
        const toe: V3 = [c * run - q * s * .035, -.014, q * run + c * s * .035];
        k.dress(pipe([[c * R * .35, R * (1.49 + s * .15), q * R * .35], mid, toe], [R * .42, R * .355, R * .084], 4), paint);
        if (i % 2 && lumps.length < 8) k.dress(rod(mid, [c * .75 * run + q * .09, -.01, q * .75 * run - c * .09], R * .2, 3, .005), paint);
        k.frond('grass', [[toe[0], .003, toe[2]], [toe[0] + c * .02, .109 + .017 * s, toe[2] + q * .02]], .063, rgb('#51492b'), { tip: rgb('#9f9c59') });
      }
      for (const [x, y, z] of lumps) k.dress(bow(fork, [x, y, z], r0, r0 * 0.4, [x * 0.2, -(o.sag ?? 0.05), z * 0.2], lumps.length > 7 ? 4 : 5), paint);
    });
  });
}

const acacia: Grow = (k, v, s, r) => {
  const tones = by<Tones>(s, ['#CFE27A', '#93B848', '#4E7430'], ['#B6D062', '#7FA53F', '#46692C'], ['#D9CB5E', '#A9A03F', '#5F6A2C'], ['#CDC46F', '#9C9A4A', '#62662F']), plates = [
    [[-0.22, 1.24, 0.1, 0.36], [0.2, 1.4, -0.1, 0.42], [0.26, 1.2, 0.26, 0.24], [-0.3, 1.36, -0.24, 0.26]],
    [[-0.24, 1.4, -0.04, 0.4], [0.27, 1.28, 0.12, 0.34], [0.02, 1.18, 0.34, 0.24], [0.1, 1.42, -0.3, 0.28]],
    [[0, 1.41, 0, 0.5], [-0.33, 1.23, 0.18, 0.25], [0.35, 1.25, -0.08, 0.27]],
  ][v], fork: V3 = [(v - 1) * .148, .55+v*.093, .066-v*.052], paint = bark('#765844', 1.3, .21), dark = rgb(tones[2]);
  k.round(LIMB);
  k.dress(pipe([[0, -0.01, 0], [0.012, 0.08, 0.01], [fork[0]*.41-.025, .39, .012], fork], [.119,.081,.065,.047], 8), paint);
  for (let i=0; i<5; i++) {
    const a = i*1.29 + v, c = Math.cos(a), z = Math.sin(a);
    const run = .164 + r()*.122;
    k.dress(pipe([[0,.164,0],[c*.091,.055,z*.091],[c*run,-.008,z*run]],[.049,.039,.011],4),paint);
    k.frond('grass',[[c*run,.005,z*run],[c*run*1.09,.123+r()*.102,z*run*1.09]],.108,
      rgb('#6B5328'),{tip:rgb('#CCB754')});
  }
  for (const [x, y, z, rad] of plates) {
    const elbow: V3 = [x*.79,y-.254,z*.76];
    k.dress(pipe([fork, [fork[0]*.54+x*.21,y-.42,fork[2]*.54+z*.18],elbow,[x*.8,y-.141,z*.8]],
      [.044,.037,.024,.017],5), paint);
    const side: V3 = [x*.67-z*.29,y-.203,z*.68+x*.39];
    k.dress(rod(elbow,side,.021,4,.013),paint);
    k.dress(rod(side,[x*.72-z*.64,y-.018,z*.72+x*.71],.013,3,.003),paint);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); k.dress(rod([x * 0.8, y - 0.16, z * 0.8], [x + Math.cos(a) * rad * 0.6, y - 0.02, z + Math.sin(a) * rad * 0.6], 0.014, 3, 0.006), paint); }
    k.dress(lathe([[0, -0.03], [0.7, -0.022], [0.9, 0.01], [0.6, 0.05], [0, 0.07]], 8, { wob: 0.09, seed: v * 9 + rad * 50 }), (_a, _b, _c, up) => shade(dark, up > 0 ? 0.95 : 0.6), { p: [x, y - 0.01, z], s: [rad, 1, rad * 0.92] });
    const n = Math.round(9 + rad * 34); for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.4) / n), a = i * 2.4 + rad * 9, dx = Math.cos(a) * q, dz = Math.sin(a) * q; k.bunch('thorn', [x + dx * rad * 0.98, y + 0.061 * (1 - q * q) + .019 + Math.sin(a*4)*.038, z + dz * rad * 0.9], 0.156 + r() * 0.093, shade(ramp(tones, 0.42 + (1 - q) * 0.35 + (r() - 0.5) * 0.5), 0.94 + r() * 0.12), [dx * 0.5, 1, dz * 0.5], Math.floor(r() * 8), 0.77, (r() - 0.5) * 0.83); }
  }
};

const baobab: Grow = (k, v, s, r) => {
  const fat = [.84, .95, .74][v], c = rgb('#B88E72'), lo = rgb('#643F30'), fold = (a: number, y: number) => Math.sin(a * 5 + y * 1.6 + v * 2.1), paint = (x: number, y: number, z: number, up: number): RGB => { const a = Math.atan2(z, x), m = 0.5 + 0.5 * Math.sin(a * 5 + y * 1.6) * Math.sin(y * 9 + a * 2); return shade(blend(lo, c, Math.min(1, 0.35 + y * 0.9 + m * 0.3)), (1 + 0.14 * up) * (1 - 0.16 * Math.max(0, Math.sin(y * 34 + Math.sin(a * 3) * 1.4))) * (0.95 + 0.07 * fold(a, y))); };
  // The bottle is round, with five shallow folds that wind as they climb and run out into the roots at the foot. No facet marks where one begins.
  const fluted = (g: ReturnType<typeof lathe>, deep: number) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), q = 1 + deep * (fold(a, y) * (1.5 - Math.min(1, y * 2.2)) + 0.4 * Math.sin(a * 3 - y * 2.3 + v)); p.setXYZ(i, x * q, y, z * q); } return g; };
  const tips: number[][] = [], n = [6,5,6][v];
  k.round(LIMB, () => {
    k.dress(fluted(lathe([[0.45 * fat, -0.02], [0.34 * fat, 0.09], [0.292 * fat, 0.3], [0.344 * fat, 0.58], [0.279 * fat, 0.88], [0.215 * fat, 1.08], [0.1, 1.18], [0, 1.2]], 15, { wob: 0.02, seed: v + 3, flat: true }), 0.06), paint);
    if (v === 1) k.dress(fluted(lathe([[0.21, -0.02], [0.14, 0.12], [0.14, 0.42], [0.09, 0.66], [0, 0.76]], 8, { wob: 0.04, seed: 8, flat: true }), 0.05), paint, { p: [0.33, 0, 0.12], r: [0, 0, -0.14] });
    // A root leaves the foot of each fold.
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI / 2 - v * 2.1 + i * TAU) / 5, c = Math.cos(a), q = Math.sin(a), edge = .448 + .112 * r();
      k.dress(pipe([[c * .2 * fat, .26, q * .2 * fat], [c * .33, .062, q * .33], [c * edge, -.023, q * edge]], [.09, .082, .021], 4), paint);
      k.frond('grass', [[c * edge, .006, q * edge], [c * edge, .153 + r() * .104, q * edge]], .112, rgb('#54451A'), { tip: rgb('#AD9B43') });
    }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r() * 0.5, R = .29 + r()*.181, y = 1.37+r()*.342, x = Math.cos(a), z = Math.sin(a);
      k.dress(pipe([[x*.113,.866,z*.113], [x*R*.722-z*.052,1.147+r()*.112,z*R*.722+x*.052], [x * R * 1.06, y + .03, z * R * 1.06]], [.112,.061,.014], 5), paint); k.dress(rod([x*R*.722-z*.052,1.183,z*R*.722+x*.052], [x * R * 1.26 - z * 0.13, y - 0.09, z * R * 1.26 + x * 0.13], 0.034, 4, 0.01), paint);
      tips.push([x * R * 1.06, y + 0.03, z * R * 1.06, 0.169 + r() * 0.067, 0.125], [x * R * 1.26 - z * 0.13, y - 0.09, z * R * 1.26 + x * 0.13, 0.152, 0.097]);
    }
    k.dress(pipe([[0, 1.05, 0], [0.03, 1.4, 0.02], [0.06, 1.72, -0.03]], [0.09, 0.05, 0.015], 5), paint); tips.push([0.06, 1.72, -0.03, 0.207, 0.139]);
  });
  if (s === 'winter') { twigs(k, '#9A826F', tips, r, 5, 0.011); return; }
  crown(k, by<Tones>(s, ['#C2E374', '#86B848', '#4C7A34'], ['#A4CC5E', '#6E9F41', '#41692F'], ['#E3CD57', '#B79A3D', '#77692E'], ['', '', '']), tips, v + 20, 5, { leaf: 'compound', size: .15, dense: .76, flat: .91 });
  if (s === 'spring') tips.filter((_, i) => i % 3 === 0).forEach(([x, y, z]) => k.bunch('bloom', [x, y + 0.06, z], 0.07, rgb('#FFFDF4'), [0, 1, 0]));
};

const euphorbia: Grow = (k, v, s, r) => {
  const n = [9, 10, 8][v], a0 = rgb(by(s, '#7DB87E', '#6AA36C', '#739C68', '#648F66')), lo = rgb('#3F6B4C'); k.dress(pipe([[0, 0, 0], [0.01, 0.34, 0]], [0.062, 0.045], 7), bark('#87705A', 0.8));
  for (let i = 0; i < n + 4; i++) {
    const inner = i >= n, a = (inner ? (i - n) / 4 : i / n) * TAU + (inner ? 0.5 : 0) + r() * 0.2, R = inner ? 0.075 : 0.19 + r() * 0.05, top = inner ? 1.02 + r() * 0.08 : 0.78 + r() * 0.2, c = Math.cos(a), q = Math.sin(a), y0 = 0.3 + r() * 0.12;
    k.dress(pipe([[c * 0.015, y0, q * 0.015], [c * R * 0.85, y0 + 0.1, q * R * 0.85], [c * R, y0 + 0.26, q * R], [c * R * 1.04, top, q * R * 1.04], [c * R * 1.04, top + 0.035, q * R * 1.04]], [0.028, 0.04, 0.041, 0.036, 0.001], 6, 0.24), (x, y, z) => shade(blend(lo, a0, Math.min(1, (y - 0.25) * 1.5)), 0.86 + 0.3 * (0.5 + 0.5 * Math.sin(Math.atan2(z - q * R, x - c * R) * 6))));
    if (i % 2 === 0 && (s === 'spring' || s === 'summer')) k.bunch('bloom', [c * R * 1.04, top + 0.02, q * R * 1.04], 0.045, rgb(s === 'spring' ? '#FFE04A' : '#E8573C'), [0, 1, 0]);
  }
};

/** Fallen sheaths, moss and small ferns around humid trunks. They share
 * the tree's draw call and do not change the number of plants in the pen. */
function forestFloor(k: Plant, v: number, radius: number) {
  const r = seeded(71+v*421);
  for (let j=0; j<3; j++) {
    const a = j*2.4 + v + r(), x = Math.cos(a)*radius, z = Math.sin(a)*radius;
    const height = .091 + r()*.132;
    for (let i=0; i<5; i++) {
      const angle = i*2.4 + r(), dx = Math.cos(angle), dz = Math.sin(angle);
      const w = .041 + r()*.019, length = .058 + r()*.12, y = height*(.46+r()*.68);
      const at = (t: number): V3 => [x+dx*t*length,y*t*(2.36-1.66*t),z+dz*t*length];
      k.frond(i%2 ? 'fern' : 'split',[at(0),at(.52),at(1)],w,rgb('#1D5225'),
        {tip:rgb(j===0 ? '#9AC33C' : '#68AC41')});
    }
    const dx = Math.cos(a+1.4), dz = Math.sin(a+1.4);
    k.bladeSurface('banana',1,1,(u,t) => [x+dx*.16*t-dz*u*.038,.007+t*.016,z+dz*.16*t+dx*u*.038],
      rgb('#6C471D'),rgb('#C7943D'));
  }
}

const kapok: Grow = (k, v, s, r) => {
  forestFloor(k, v, .31);
  const lean = (v - 1) * 0.06, top: V3 = [lean, 1.98, 0], paint = bark('#C4BAA6', 2.2, 0.08); k.round(LIMB).dress(pipe([[0, 0, 0], [0, 0.55, 0], [lean * 0.6, 1.3, 0], top], [0.14, 0.105, 0.088, 0.07], 8), paint);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + v * 0.4, c = Math.cos(a), q = Math.sin(a), at = (d: number, y: number, w: number): V3 => [c * d - q * w, y, q * d + c * w]; for (const w of [-1, 1]) { const o = 0.016 * w, g = [[0.04, 0.72], [0.13, 0.34], [0.24, 0.11], [0.4, -0.01]] as const; for (let j = 0; j < 3; j++) { const A = at(g[j][0], g[j][1], o * 0.4), B = at(g[j + 1][0], g[j + 1][1], o), C = at(g[j + 1][0] * 0.4, -0.01, o), D = at(g[j][0] * 0.4, -0.01, o); k.sheet([[A, B, C, D]], j ? '#A89D88' : '#BDB29C'); } } }
  const lumps = [
    [[0, 2.32, 0, 0.44, 0.25], [0.34, 2.12, 0.14, 0.3, 0.18], [-0.34, 2.16, 0.12, 0.3, 0.18], [0.04, 2.08, -0.38, 0.29, 0.18], [0.02, 1.84, 0.36, 0.23, 0.14], [-0.28, 1.72, -0.22, 0.19, 0.12]],
    [[0.02, 2.36, 0.04, 0.41, 0.23], [0.38, 2.2, -0.08, 0.29, 0.17], [-0.32, 2.24, -0.16, 0.31, 0.19], [-0.12, 2.04, 0.38, 0.29, 0.17], [0.32, 1.86, 0.24, 0.23, 0.14], [-0.36, 1.8, 0.04, 0.2, 0.12]],
    [[0.06, 2.34, -0.04, 0.47, 0.24], [-0.3, 2.18, 0.2, 0.31, 0.18], [0.36, 2.14, 0.2, 0.28, 0.17], [-0.16, 2.1, -0.36, 0.28, 0.17], [0.3, 1.8, -0.22, 0.22, 0.13]],
  ][v].map(l => [l[0] + lean, ...l.slice(1)]);
  for (const l of lumps) k.dress(bow([lean * 0.7, 1.56, 0], [l[0] * 0.8, l[1] - 0.05, l[2] * 0.8], 0.05, 0.018, [l[0] * 0.2, -0.06, l[2] * 0.2], 5), paint);
  crown(k, by<Tones>(s, ['#A5DB62', '#58A146', '#22612F'], ['#8BC957', '#45903F', '#1C552B'], ['#93C254', '#4E8C3E', '#245529'], ['#88BA54', '#48833E', '#20502A']), lumps, v + 11, 7, { leaf: 'fig', size: 0.2, flat: 0.82 });
  if (s === 'spring') lumps.slice(0, 4).forEach(([x, y, z, R, h], i) => k.bunch('bloom', [x + Math.cos(i * 2.1) * R * 0.5, y + h * 0.75, z + Math.sin(i * 2.1) * R * 0.5], 0.09, rgb('#FFC4B4'), [0, 1, 0]));
};

const banana: Grow = (k, v, s, r) => {
  forestFloor(k, v, .154);
  const stems = [
    [[0,0,.62,7],[.16,.07,.33,5],[-.093,.124,.21,4]],
    [[.046,-.04,.71,8],[-.14,.081,.36,5]],
    [[-.064,0,.59,6],[.12,-.04,.43,6],[.024,.154,.24,3]],
  ][v];
  const tones = by<Tones>(s, ['#D8EF66','#73B536','#176537'], ['#B8E85D','#529D34','#105834'],
    ['#DADB4C','#709F29','#325826'], ['#BCDA54','#5D9832','#225937']);
  for (const [x,z,h,n] of stems) {
    const dx = x * 1.28, dz = z * 1.36;
    k.dress(pipe([[x,0,z],[x*1.05,h*.56,z*1.14],[dx,h,dz]],[.054,.039,.022],6),
      (_x,y) => blend(rgb('#75522F'),rgb('#C8D663'),Math.min(1,y/h)));
    const spiral = x*11 + v;
    for (let i=0; i<n; i++) {
      const a = i*2.4 + r()*.38 + spiral, c = Math.cos(a), q = Math.sin(a);
      const age = 1-i/n, L = (.27 + h*.32)*(.86 + r()*.21);
      const turn = (r()-.5)*.14, arch = .54 + (1-age)*1.09;
      const droop = .92 + r()*.18, w = (.075+r()*.031) * (.67 + h*.54);
      const light = .075 + r()*.23 + (1-age)*.36;
      k.bladeSurface('banana',4,2,(u,t) => {
        const d = L*t*(.45+.56*age), side = u*w*(.32+.72*Math.sin(t*Math.PI*.79)) + turn*t*t;
        const y = h-.032 + L*t*(arch-t*droop) - .039*u*u + .036*u*Math.sin(a+4*t);
        return [dx + c*d-q*side, y, dz + q*d+c*side];
      }, ramp(tones,light),ramp(tones,light+.29));
    }
    k.add(pipe([[dx,h-.033,dz],[dx+.014,h+.15,dz-.02],[dx+.028,h+.26,dz-.066]],[.01,.016,.002],4),'#C0D951');
  }
  // A pendulous flower and overlapping hands of fruit. Small offshoots
  // stay fruitless so that a grove has some empty space between the stems.
  const [x,z,h] = stems[0];
  if (v === 2) return;
  k.add(pipe([[x*1.28,h,z],[x+.113,h+.056,z+.077],[x+.18,h-.238,z+.119]],[.013,.013,.007],4),'#839143');
  for (let i=0; i<3; i++) {
    k.add(lathe([[.012,0],[.047,.027],[.053,.071],[.04,.081]],7,{rib:.29,phase:i}),
      s === 'winter' ? '#A4BD4A' : ['#DECC33','#FED34A','#ADC849'][i],{p:[x+.166-i*.009,h-.203+i*.05,z+.112]});
  }
  k.add(lathe([[0,-.08],[.035,-.022],[0,.026]],6),'#A42A56',{p:[x+.18,h-.213,z+.119]});
};

const treeFern: Grow = (k, v, s, r) => {
  forestFloor(k, v, .128);
  const h = [.66,.55,.7][v], lean = [.053,-.087,.094][v], n = [15,13,14][v];
  const tones = by<Tones>(s, ['#C9E761','#568C34','#13552D'], ['#99D453','#327F37','#16422B'],
    ['#AEC460','#4E872D','#224836'], ['#96B452','#346F3E','#204832']);
  k.dress(lathe([[.084,0],[.049,.1],[.062,.2],[.042,.32],[.056,.42],[.047,.55],[.063,.72]],8,
    { stagger:true }),bark('#684739',.9,.24),{s:[1,h/.72,1],r:[0,0,-lean/h]});
  // Older leaf scars and a skirt of spent fronds stop the crown floating
  // when seen from below. A flush of new fronds rises from the middle.
  for (let i=0; i<8; i++) {
    const angle = i * 2.4, c = Math.cos(angle), q = Math.sin(angle);
    const at = (d: number, drop: number): V3 => [lean+c*d,h-drop,q*d];
    k.frond('fern', [at(.025,.045),at(.129,.115),at(.146,.203+r()*.205)],.058,
      rgb('#493D26'),{tip:rgb(i%2 ? '#AA7742' : '#897338')});
  }
  for (let i=0; i<n; i++) {
    const a = i*2.4 + r()*.2, c = Math.cos(a), z = Math.sin(a), tier = i/n;
    const run = (.45 + r()*.122)*(1-.51*tier*tier), lift = .23+.37*tier;
    const drop = .47 - .31*tier + r()*.077, curl = (r()-.5)*.108;
    const base = .06 + r()*.19 + tier*.37, width = .082 + r()*.053;
    k.bladeSurface('fern',4,2,(u,t) => {
      const d = run*t, side = width*u + curl*t*t;
      const y = h + lift*t - (drop + .13)*t*t - .041*u*u + .02*u*Math.sin(a+3*t);
      return [lean+c*d-z*side,y,z*d+c*side];
    },ramp(tones,base),ramp(tones,base+.28));
  }
  // Three croziers at different stages of unfurling.
  for (let i=0; i<3; i++) {
    const a = i*2.1+v, c = Math.cos(a), q = Math.sin(a), rise = .202 + i*.043;
    const at = (d: number, y: number): V3 => [lean+c*d,h+y,q*d];
    k.add(pipe([at(0,0),at(.032,rise-.03),at(.061,rise),at(.096,rise-.021),
      at(.089,rise-.063),at(.064,rise-.052)],[.012,.009,.009,.009,.008,.007],3),i===1 ? '#BAD048' : '#C2A54A');
  }
};

const bamboo: Grow = (k, v, s, r) => {
  const n = [10, 9, 11][v], stem = ['#C6D65E', '#9DBF4C', '#DCD96E'].map(rgb), tones = by<Tones>(s, ['#C3EA6C', '#7FBE46', '#437F32'], ['#AADB5C', '#69AC40', '#38742E'], ['#C4D163', '#8FA545', '#556F2F'], ['#B5C468', '#829B4B', '#536E38']);
  k.round(LIMB);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU * 1.62, R = 0.04 + 0.14 * Math.sqrt(i / n), x = Math.cos(a) * R, z = Math.sin(a) * R, h = 0.98 + r() * 0.42, out = 0.35 + r() * 0.5, at = (t: number): V3 => [x * (1 + out * t * t * 1.4), h * t, z * (1 + out * t * t * 1.4)], c = stem[i % 3];
    k.dress(pipe([at(0), at(0.5), at(1)], [0.021, 0.018, 0.004], 5), (_x, y) => shade(c, Math.abs(((y * 7 + i) % 1) - 0.06) < 0.09 ? 0.6 : 0.95));
    for (let j = 0; j < 5; j++) { const t = 0.42 + j * 0.14, p = at(Math.min(1, t)), d = i * 1.9 + j * 2.2, L = 0.2 + r() * 0.07, q: V3 = [p[0] + Math.cos(d) * 0.09, p[1] + 0.05, p[2] + Math.sin(d) * 0.09]; k.frond('bamboo', [[q[0] + Math.cos(d) * 0.05, q[1] - L, q[2] + Math.sin(d) * 0.05], q], 0.115, ramp(tones, 0.15 + t * 0.55 + (r() - 0.5) * 0.4), { n: [Math.cos(d) + x * 3, 1.1, Math.sin(d) + z * 3] }); }
  }
};

const oak: Grow = (k, v, s, r) => {
  const lumps = [
    [[0, 1.42, 0, 0.42, 0.37], [0.31, 1.17, 0.12, 0.35, 0.3], [-0.31, 1.21, 0.08, 0.36, 0.31], [0.05, 1.1, 0.3, 0.34, 0.27], [-0.04, 1.18, -0.3, 0.35, 0.3], [0.31, 0.98, -0.21, 0.27, 0.2]],
    [[0.05, 1.44, 0.02, 0.4, 0.36], [0.32, 1.2, -0.08, 0.36, 0.3], [-0.29, 1.12, 0.16, 0.37, 0.3], [0.13, 1.06, 0.3, 0.33, 0.26], [-0.17, 1.28, -0.23, 0.36, 0.31], [-0.35, 0.94, -0.08, 0.26, 0.18]],
    [[-0.04, 1.4, -0.04, 0.43, 0.39], [0.28, 1.24, 0.17, 0.35, 0.3], [-0.3, 1.1, -0.13, 0.35, 0.29], [-0.14, 1.12, 0.28, 0.35, 0.29], [0.26, 1.05, -0.25, 0.34, 0.28]],
  ][v];
  wood(k, '#8A6C52', [[0, 0, 0], [0, 0.12, 0], [(v - 1) * .047, 0.48, 0.023], [0, .685, 0]], [0.13, 0.1, 0.085, 0.024], [(v - 1) * .032, 0.5, 0.023], lumps, 0.049, { roots: 5, seed: v, sag: 0.07, top: 1.2 });
  if (s === 'winter') twigs(k, '#8C7A69', lumps, r, 11, 0.012);
  else crown(k, by<Tones>(s, ['#BFEB6C', '#78C04A', '#3A8037'], ['#A3D359', '#5BA040', '#29632D'], ['#F2B04C', '#C9742F', '#7E4128'], ['', '', '']), lumps, v + 21, 7, { leaf: 'oak', size: 0.195, dense: 1.19 });
};

const maple: Grow = (k, v, s, r) => {
  const w = [1, 0.92, 1.06][v], lumps = [
    [0, 1.42, 0, 0.25, 0.33], [0.2, 1.14, 0.12, 0.28, 0.29], [-0.21, 1.18, 0.06, 0.28, 0.29], [0.02, 1.1, -0.24, 0.28, 0.28], [-0.08, 0.86, 0.25, 0.28, 0.24], [0.25, 0.8, -0.1, 0.27, 0.22], [-0.27, 0.8, -0.12, 0.26, 0.22],
  ].map(([x, y, z, R, h], i) => { const c = Math.cos(v * 1.9), q = Math.sin(v * 1.9); return [(x * c - z * q) * w, y + ((i * 7 + v * 5) % 3 - 1) * 0.03, (x * q + z * c) * w, R * w, h]; });
  wood(k, '#8C7563', [[0, 0, 0], [0, 0.1, 0], [0, 0.62, 0], [0, 1.3, 0]], [0.1, 0.076, 0.062, 0.025], [0, 0.5, 0], lumps.slice(1), 0.038, { roots: 5, seed: v, sag: 0.02, top: 1.1 });
  if (s === 'winter') twigs(k, '#938277', lumps, r, 9, 0.011);
  else crown(k, by<Tones>(s, ['#C6EB6C', '#86C64C', '#448838'], ['#92C955', '#4E983F', '#256030'], [['#FFB23F', '#F0702E', '#B23A2A'], ['#FF8A3C', '#E04A33', '#992B30'], ['#FFD04A', '#F29A34', '#C05A2B']][v] as Tones, ['', '', '']), lumps, v + 31, 6, { leaf: 'maple', size: 0.18 });
};

const birch: Grow = (k, v, s, r) => {
  const stems = [[[0, 0, 1.5, 0.05], [0.11, 0.05, 1.22, -0.1]], [[0, 0, 1.52, -0.06]], [[-0.05, 0.02, 1.46, -0.08], [0.06, 0.04, 1.3, 0.12], [0.02, -0.07, 1.08, 0.02]]][v], lumps: number[][] = [], white = rgb('#F7F3EA'), black = rgb('#3A3336');
  k.round(LIMB);
  for (const [x, z, h, lean] of stems) {
    const at = (t: number): V3 => [x + lean * t * t * 1.5, h * t, z + z * t * 1.4];
    k.dress(pipe([at(0), at(0.1), at(0.15), at(0.24), at(0.29), at(0.4), at(0.5), at(1)], [0.05, 0.043, 0.041, 0.039, 0.037, 0.034, 0.03, 0.006], 5), (px, y, pz) => { const m = Math.sin(y * 41 + x * 30) + Math.sin(Math.atan2(pz - z, px - x) * 2 + y * 17); return m > 0.95 || y < 0.04 ? blend(black, white, 0.15) : shade(white, 0.92 + 0.08 * Math.sin(y * 13)); });
    const n = stems.length === 1 ? 6 : stems.length === 2 ? 4 : 3; for (let i = 0; i < n; i++) { const u = i / (n - 1), p = at(0.56 + u * 0.39), a = i * 2.4 + v + x * 20, R = 0.23 * (1 - u * 0.5);
      const tip: V3 = [p[0] + Math.cos(a) * R * .4, p[1], p[2] + Math.sin(a) * R * .4];
      if (s === 'winter') k.add(needle(at(.42+u*.47),tip,.016),'#927F77');
      lumps.push([...tip,R,.24-u*.05]); }
  }
  if (s === 'winter') { twigs(k, '#9C8580', lumps, r, 9, 0.009); return; }
  const tones = by<Tones>(s, ['#D2F47E', '#96D652', '#529A3C'], ['#C2E368', '#82BB48', '#437F35'], ['#FFE35A', '#F2BE36', '#BE8628'], ['', '', '']); crown(k, tones, lumps, v + 41, 6, { leaf: 'poplar', size: 0.137, dense: 1.05 });
  for (const [x, y, z, R] of lumps) for (let i = 0; i < 4; i++) { const a = i * 1.57 + r() * 1.2, c = Math.cos(a) * R * 0.8, q = Math.sin(a) * R * 0.8; k.frond('strand', [[x + c * 1.1, y - 0.2 - r() * 0.08, z + q * 1.1], [x + c, y + 0.03, z + q]], 0.075, ramp(tones, 0.3 + r() * 0.5)); }
};

/** A stem in skirts of drooping boughs, each bough a spray of needles. */
function conifer(k: Plant, tones: Tones, o: { h: number; y0: number; wide: number; tiers: number; n: number; droop: number; spray: number; trunk: string; seed: number; curl?: number; thin?: number }): void {
  const r = seeded(o.seed), dark = blend(shade(rgb(tones[2]), 0.85), rgb(tones[1]), 0.25); k.dress(pipe([[0, 0, 0], [0, 0.07, 0], [0, o.h * 0.94, 0]], [0.062, 0.042, 0.008], 6), bark(o.trunk, o.h * 0.7));
  if (!o.thin) k.dress(lathe([[0.02, o.y0 + 0.02], [o.wide * 0.42, o.y0 + 0.05], [o.wide * 0.22, o.y0 + (o.h - o.y0) * 0.5], [0, o.h * 0.97]], 7, { wob: 0.08, seed: o.seed }), (_x, y) => shade(dark, 0.7 + 0.5 * y / o.h));
  for (let i = 0; i < o.tiers; i++) {
    const t = i / (o.tiers - 1), y = o.y0 + (o.h - o.y0) * 0.93 * t, L = o.wide * (1 - t * 0.86) * (i % 2 ? 1.06 : 0.92), n = Math.max(4, Math.round(o.n * (1 - t * 0.62)));
    for (let j = 0; j < n; j++) { const a = (j / n) * TAU + i * 1.1 + r() * 0.35, base = y + (r() - .5) * .092, c = Math.cos(a), q = Math.sin(a), l = L * (0.79 + r() * 0.38) + .016 * t, d = l * o.droop, u = 0.18 + t * 0.4 + (r() - 0.5) * 0.3; k.frond(o.thin ? 'tuft' : 'pine', [[c * 0.01, base + 0.035, q * 0.01], [c * l * 0.55, base - d * 0.35, q * l * 0.55], [c * l, base - d + l * (o.curl ?? 0), q * l]], o.spray * (.41 + .65 * (1 - t)), ramp(tones, u), { tip: ramp(tones, u + 0.34), n: [c * 0.9, 0.8, q * 0.9] }); }
  }
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, c = Math.cos(a), q = Math.sin(a), h = o.h * (.77 + .018 * i);
    const reach = o.wide * (.31 - .023 * i);
    k.frond(i % 3 === 1 ? 'spray' : o.thin ? 'tuft' : 'pine', [[0, h - .05, 0], [c * reach, h + .052, q * reach]],
      .061 - i * .001, ramp(tones, .22 + r() * .38), { tip: ramp(tones, .64 + r() * .34), n: [c,.67,q] });
  }
  k.frond('spray', [[0, o.h * 0.84, 0], [0, o.h, 0]], o.spray * 0.5, ramp(tones, 0.6), { tip: ramp(tones, 0.95), n: [0.2, 1, 0.2] });
}
const spruce: Grow = (k, v, s) => conifer(k, by<Tones>(s, ['#A4DB86', '#4B9560', '#1F5A48'], ['#7FBF78', '#3B8257', '#194E40'], ['#79B271', '#397A54', '#194A3D'], ['#7CB07E', '#36765A', '#194840']), { h: 1.7, y0: 0.2, wide: [0.4, 0.36, 0.43][v], tiers: [12, 13, 12][v], n: 14, droop: 0.62, spray: 0.15, trunk: '#6B5242', seed: v * 13 + 3, curl: 0.12 });
const larch: Grow = (k, v, s, r) => {
  if (s !== 'winter') { conifer(k, by<Tones>(s, ['#D9F07C', '#9CCB52', '#5C8F3C'], ['#B7DD6A', '#77AE48', '#40783A'], ['#FFDD58', '#EFB638', '#B47B28'], ['', '', '']), { h: 1.7, y0: 0.34, wide: [0.4, 0.42, 0.37][v], tiers: [10, 9, 10][v], n: 8, droop: 0.12, spray: 0.1, trunk: '#8A6A56', seed: v * 17 + 5, curl: 0.16, thin: 1 }); return; }
  const arms = [], tiers = [9, 8, 9][v]; k.round(LIMB, () => k.dress(rod([0, 0, 0], [0, 1.66, 0], 0.045, 5, 0.008), bark('#8A6A56', 1.4)));
  for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y = 0.34 + 1.22 * t, len = (0.38 - 0.31 * t) * (i % 2 ? 0.9 : 1.08), n = t > 0.8 ? 4 : 6; for (let j = 0; j < n; j++) { const a = (j / n) * TAU + i * 0.8 + r() * 0.3, c = Math.cos(a), q = Math.sin(a), sag = -0.05 - 0.04 * (1 - t); arms.push(needle([0, y, 0], [c * len, y + sag + 0.03, q * len], 0.011), needle([c * len * 0.5, y + sag * 0.5, q * len * 0.5], [c * len * 0.8 - q * 0.06, y + sag, q * len * 0.8 + c * 0.06], 0.007)); } }
  many(k, arms, '#8D7263');
};

const saguaro: Grow = (k, v, s) => {
  const hi = rgb(by(s, '#8FC070', '#7FB064', '#83AC62', '#7BA362')), lo = rgb('#3F6B45'), tips: V3[] = [], h = [1.4, 1.4, 1.18][v], paint = (cx: number, cz: number) => (x: number, y: number, z: number, up: number): RGB => shade(blend(lo, hi, 0.5 + 0.5 * Math.sin(Math.atan2(z - cz, x - cx) * 9)), 0.9 + 0.2 * up + 0.1 * Math.min(1, y));
  k.dress(lathe([[0.085, 0], [0.105, 0.3], [0.112, h * 0.65], [0.095, h - 0.12], [0.056, h - 0.03], [0, h]], 18, { rib: 0.16 }), paint(0, 0)); tips.push([0, h, 0]);
  for (const [a, y, top, R] of [[[0.2, 0.52, 1.02, 0.2], [2.9, 0.68, 1.18, 0.19]], [[0.5, 0.5, 0.86, 0.19], [2.5, 0.66, 1.08, 0.2], [4.4, 0.4, 0.98, 0.21]], [[3.4, 0.5, 0.8, 0.2]]][v]) { const c = Math.cos(a) * R, q = Math.sin(a) * R; k.dress(pipe([[c * 0.3, y, q * 0.3], [c * 0.8, y + 0.01, q * 0.8], [c * 1.08, y + 0.1, q * 1.08], [c * 1.1, top - 0.08, q * 1.1], [c * 1.1, top - 0.02, q * 1.1], [c * 1.1, top, q * 1.1]], [0.055, 0.066, 0.069, 0.063, 0.038, 0.0005], 10, 0.18), paint(c * 1.1, q * 1.1)); tips.push([c * 1.1, top, q * 1.1]); }
  if (s === 'spring' || s === 'summer') for (const [x, y, z] of tips) k.bunch('bloom', [x, y - 0.005, z], 0.06, rgb(s === 'spring' ? '#FFFDF0' : '#F0564A'), [0, 1, 0]);
};

const datePalm: Grow = (k, v, s, r) => {
  const lean = [0.12, -0.16, 0.06][v], h = 1.34, n = [19, 18, 20][v], hi = rgb(by(s, '#C6E467', '#AED65A', '#BCCB58', '#AEC461')), lo = rgb(by(s, '#5D9A3F', '#4C8A3A', '#62823A', '#577F42')), curve = (t: number): V3 => [lean * t * t, h * t, 0], N = 9, stem = rgb('#B98F63');
  for (let i = 0; i < N; i++) { const a = curve(i / N), b = curve((i + 1) / N); k.dress(pipe([a, [a[0], a[1] + 0.012, 0], b], i ? [0.05, 0.062, 0.047] : [0.095, 0.07, 0.05], 8), (_x, y) => shade(stem, 0.66 + 0.5 * ((y / h * N) % 1) + (y < 0.08 ? 0.1 : 0))); }
  const T = curve(1);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU * 2 + r() * 0.3, ring = i / n, L = 0.62 + r() * 0.06, lift = 1.2 - ring * 1.3, c = Math.cos(a), q = Math.sin(a), at = (t: number): V3 => [T[0] + c * L * t * (0.8 + 0.2 * Math.cos(lift)), T[1] - 0.01 + L * (Math.sin(lift) * t * 1.0 - t * t * 0.86), T[2] + q * L * t * (0.8 + 0.2 * Math.cos(lift))]; const u = 0.75 - ring * 0.55 + (r() - 0.5) * 0.25; k.frond('palm', [at(0), at(0.28), at(0.62), at(1)], [0.09, 0.125, 0.12, 0.07], blend(lo, hi, u * 0.7), { tip: blend(lo, hi, Math.min(1, u + 0.3)) }); }
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.5; k.add(lathe([[0, -0.12], [0.045, -0.07], [0.024, 0.03], [0, 0.04]], 6, { wob: 0.1 }), by(s, '#C6B256', '#F0A02E', '#D4672A', '#A87A4A'), { p: [T[0] + Math.cos(a) * 0.09, h - 0.07, Math.sin(a) * 0.09] }); }
};

const eucalyptus: Grow = (k, v, s, r) => {
  const lumps = [
    [[-0.34, 1.5, 0.08, 0.25, 0.18], [0.02, 1.8, -0.04, 0.29, 0.2], [0.35, 1.58, 0.06, 0.27, 0.19], [0.24, 1.28, 0.28, 0.21, 0.16], [-0.18, 1.34, -0.3, 0.22, 0.16], [-0.4, 1.16, 0.14, 0.17, 0.13]],
    [[0.32, 1.76, 0.02, 0.29, 0.2], [-0.12, 1.82, 0.1, 0.26, 0.18], [-0.36, 1.46, -0.08, 0.26, 0.18], [0.16, 1.44, -0.32, 0.22, 0.16], [0.38, 1.3, 0.2, 0.2, 0.15], [-0.2, 1.2, 0.32, 0.19, 0.14]],
    [[-0.06, 1.84, 0, 0.3, 0.2], [0.34, 1.52, -0.12, 0.27, 0.18], [-0.38, 1.56, 0.06, 0.25, 0.17], [0.1, 1.36, 0.34, 0.23, 0.16], [-0.2, 1.24, -0.3, 0.2, 0.15]],
  ][v], bend = [0.1, -0.1, 0.06][v], cream = rgb('#EFE2CC'), rust = rgb('#B98A6C'), paint = (x: number, y: number, z: number): RGB => { const m = Math.sin(Math.atan2(z, x) * 2 + y * 5) + Math.sin(y * 9 + x * 14); return m > 0.7 || y < 0.12 ? blend(rust, cream, 0.35) : shade(cream, 0.9 + 0.1 * Math.sin(y * 7)); };
  k.round(LIMB).dress(pipe([[0, -0.01, 0], [0.01, 0.1, 0], [bend, 0.5, 0.02], [bend * 0.4, 0.92, 0]], [0.14, 0.09, 0.074, 0.058], 8), paint); const f1: V3 = [bend * 0.7, 0.72, 0.01];
  lumps.forEach(([x, y, z], i) => k.dress(pipe([f1, [f1[0] + (x - f1[0]) * 0.55, f1[1] + (y - f1[1]) * (i % 2 ? 0.35 : 0.6), z * 0.7], [x, y, z]], [0.05, 0.032, 0.012], 5), paint));
  const tones = by<Tones>(s, ['#CFE29A', '#93B86A', '#567D4C'], ['#BBD48A', '#7FA862', '#466F47'], ['#C2CC84', '#8BA25C', '#517048'], ['#B6C88C', '#7E9E66', '#4A6E4C']); crown(k, tones, lumps, v + 51, 6, { leaf: 'silver', size: 0.15 });
  for (const [x, y, z, R] of lumps) for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(), px = x + Math.cos(a) * R * 0.8, pz = z + Math.sin(a) * R * 0.8; k.frond('bamboo', [[px, y - 0.2 - r() * 0.05, pz], [px, y + 0.02, pz]], 0.1, ramp(tones, 0.25 + r() * 0.45)); }
};

const willow: Grow = (k, v, s, r) => {
  const cx = [.065,-.068,.036][v], n = [8,7,8][v], bare = s==='winter';
  const boughs: number[][] = [], tones = by<Tones>(s,
    ['#D7E98B','#ACC862','#6B9845'], ['#B2CD71','#7EAD52','#447D46'],
    ['#EDD67A','#CBAC4B','#947936'], ['#D8B777','#B49461','#826B45']);
  // The low limbs trail over the water in separate curtains. Let light
  // in under the short ones and leave a gap between the two long ones.
  for (let i=0; i<n; i++) {
    const inner = i===n-1, a = i/(n-1)*TAU + v*.8 + r()*.45;
    const reach = inner ? .045 : .26 + r()*.118;
    const y = inner ? 1.43 : 1.04 + ((i*3)%4)*.078 + r()*.067;
    const size = inner ? .28 : .185+r()*.065;
    boughs.push([cx+Math.cos(a)*reach,y,Math.sin(a)*reach,size,size*.81]);
  }
  wood(k,'#74624C',[[0,0,0],[-.023,.15,0],[cx,.56,.013]],[.13,.095,.078],[cx,.5,0],
    boughs.map(([x,y,z]) => [x,y+.03,z]),.05,{roots:5,seed:v,sag:-.1,top:1.1});
  if (!bare) crown(k,tones,boughs,v+61,6,{leaf:'silver',size:.172});
  else twigs(k,tones[1],boughs,r,7,.009);
  boughs.forEach(([x,y,z,size],i) => {
    const inner = i===n-1, a = Math.atan2(z,x-cx), m = inner ? 8 : 6;
    const base = inner ? .63 : .072+.46*r();
    for(let j=0; j<m; j++) {
      const t = a + (inner ? j/m*TAU : (j-(m-1)/2)*.45) + .18*r();
      const c = Math.cos(t), q = Math.sin(t), end = base+.24*r();
      const d = size*(.95+r()*.32), u = .36+r()*.36;
      const sweep = (r()-.5)*.085, width = bare ? .042 : .073+r()*.063;
      k.frond('willow',[
        [x+c*d*1.13-sweep*q,end,z+q*d*1.13+sweep*c],
        [x+c*d*1.06,y-(y-end)*.46,z+q*d*1.06],
        [x+c*size*.59,y+.032,z+q*size*.59],
      ],[width*.41,width,width*.85],ramp(tones,u-.17),{tip:ramp(tones,u+.17),n:[c,.51,q]});
    }
  });
};

const monkeyPuzzle: Grow = (k, v, s, r) => {
  const tiers = [8, 7, 6][v], y0 = [0.6, 0.9, 1.15][v], hi = rgb(by(s, '#8BC25C', '#74AE50', '#7AA84E', '#6E9F52')), lo = rgb('#285A32'); k.dress(pipe([[0, 0, 0], [0, 0.1, 0], [0, 2.2, 0]], [0.12, 0.085, 0.03], 9), (x, y, z) => shade(rgb('#8F7D70'), 0.72 + 0.34 * Math.abs(Math.sin(y * 13)) + 0.06 * Math.sin(Math.atan2(z, x) * 6)));
  for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y = y0 + (2.12 - y0) * t, len = (v === 2 ? 0.54 - 0.3 * t : 0.54 - 0.4 * t), n = 9 - (i % 2); for (let j = 0; j < n; j++) { const a = (j / n) * TAU + i * 0.45 + r() * 0.12, c = Math.cos(a), q = Math.sin(a), up = 0.06 + t * 0.12, u = r() * 0.3; k.frond('spray', [[c * 0.02, y, q * 0.02], [c * len * 0.55, y - 0.05 + up * 0.3, q * len * 0.55], [c * len * 0.88, y + up * 0.6, q * len * 0.88], [c * len, y + up + 0.06, q * len]], 0.075, blend(lo, hi, 0.3 + u), { tip: blend(lo, hi, 0.75 + u) }); } }
  k.frond('spray', [[0, 2.0, 0], [0, 2.38, 0]], 0.1, blend(lo, hi, 0.5), { tip: hi, n: [0, 1, 0] });
};

const ginkgo: Grow = (k, v, s, r) => {
  // A ginkgo keeps one leader and puts out its limbs one at a time, each with a pad of leaves of its own. The crown is stepped and lopsided, and the sky shows between the tiers.
  const n = [6, 5, 7][v], lean = [0.05, -0.045, 0.03][v], at = (y: number): V3 => [lean * Math.sin(y * 2.1), y, lean * 0.6 * Math.sin(y * 1.3 + v)], lumps: number[][] = [], paint = bark('#93806E', 1.1);
  for (let i = 0; i < n; i++) { const t = i / (n - 1), a = i * 2.4 + v * 0.7 + (r() - 0.5) * 0.6, y = 0.66 + 0.6 * t + (r() - 0.5) * 0.07, [x, , z] = at(y), d = (0.21 - 0.11 * t) * (0.8 + r() * 0.45) + (i === 1 || i === 4 ? 0.07 : 0), R = 0.2 - 0.07 * t + (r() - 0.5) * 0.04; lumps.push([x + Math.cos(a) * d, y, z + Math.sin(a) * d, R, R * (0.62 + r() * 0.4)]); }
  const tip = at(1.42); lumps.push([tip[0] + 0.03, 1.4, tip[2] - 0.02, 0.14, 0.28]);
  wood(k, '#93806E', [at(0), at(0.5), at(1), at(1.45)], [0.075, 0.052, 0.034, 0.012], at(0.4), [], 0.026, { roots: 4, seed: v, top: 1.1 });
  k.round(LIMB, () => k.mark('small', () => { for (const [x, y, z, R] of lumps.slice(0, n)) k.dress(bow(at(y - 0.12 - R * 0.5), [x, y - R * 0.15, z], 0.024, 0.01, [0, -0.03, 0], 4), paint); }));
  if (s === 'winter') { twigs(k, '#9B8B7C', lumps, r, 7, 0.011); return; }
  crown(k, by<Tones>(s, ['#DDF47F', '#A6D74F', '#659F3C'], ['#B7E063', '#76BA48', '#3F823A'], ['#FFEA5C', '#F9C92F', '#CC9424'], ['', '', '']), lumps, v + 71, 5, { leaf: 'fan', size: 0.14, dense: 1.2 });
  if (s === 'autumn') k.add(lathe([[0.26, 0.006], [0, 0.012]], 9, { wob: 0.16, seed: v }), '#F5C93C');
};

export const TREES = { acacia, baobab, euphorbia, kapok, banana, tree_fern: treeFern, bamboo, oak, maple, birch, spruce, larch, saguaro, date_palm: datePalm, eucalyptus, willow, monkey_puzzle: monkeyPuzzle, ginkgo } satisfies Record<string, Grow>;
export { by, crown, twigs, lump, orb };
