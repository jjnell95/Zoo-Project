// Rock, ice and dead wood.
import * as THREE from 'three';
import { lathe, pipe, seeded, TAU, type Tones, type V3 } from './models-util.ts';
import { by, type Grow } from './models-trees.ts';
import { blend, rgb, shade, type RGB } from './models-foliage.ts';


/** Smooth noise over space, about -1 to 1. */
const lumpy = (x: number, y: number, z: number, s: number) => (Math.sin(x * 2.1 + s * 1.7 + Math.sin(z * 1.9 + s)) + Math.sin(y * 2.6 - s * 2.3 + Math.sin(x * 1.7 - s * 0.6)) + Math.sin(z * 2.3 + s * 0.9 + Math.sin(y * 2.2 + s * 1.4))) / 3;
export interface Stone { hi: string; mid: string; lo: string; moss?: string; bands?: string }
/** Three tones for whoever builds with stone, and the block they build with. */
export const GRANITE: Tones = ['#DAD3C4', '#A69F94', '#6B665F'];
export const stone = (seed: number, seg = 7, wob = 0.13) => lathe([[0.86, 0], [1, 0.32], [0.78, 0.72], [0.38, 0.96], [0, 1]], seg, { wob, seed, stagger: true });
export const FIELD_ROCK: Stone = { hi: '#DAD3C4', mid: '#A69F94', lo: '#6B665F', moss: '#7E9A4C' }, SANDSTONE: Stone = { hi: '#F3CF97', mid: '#D9985E', lo: '#96603A', bands: '#C27A48' };
/** A stone that weather has worked on: a ball knocked flat on several sides, with worn corners. `flat` cuts the top level at that share of its height, so somebody can lie on it. */
export function rough(seed: number, detail: number, o: { cuts?: number; flat?: number; wob?: number } = {}): THREE.BufferGeometry {
  const r = seeded(seed * 7 + 3), g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, planes = Array.from({ length: o.cuts ?? 9 }, () => { const a = r() * TAU, y = r() * 1.5 - 0.6, q = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(a) * q, y, Math.sin(a) * q, 0.68 + r() * 0.2]; }), v = new THREE.Vector3();
  if (o.flat) planes.push([0.06, 0.995, -0.05, o.flat]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const w = o.wob ?? 0.1; v.multiplyScalar(1 + w * lumpy(v.x * 1.4, v.y * 1.4, v.z * 1.4, seed) + w * 0.4 * lumpy(v.x * 3.7, v.y * 3.7, v.z * 3.7, seed + 5)); for (const [x, y, z, d] of planes) { const k = v.x * x + v.y * y + v.z * z - d; if (k > 0) { v.x -= x * k * 0.9; v.y -= y * k * 0.9; v.z -= z * k * 0.9; } } p.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
/** Paint for stone: light where the sky falls on it, dark at the foot and underneath, streaked, with moss or beds of another colour where it has them. */
export const mineral = (s: Stone, seed: number, top: number) => (x: number, y: number, z: number, up: number): RGB => {
  const n = lumpy(x * 7, y * 7, z * 7, seed), f = lumpy(x * 23, y * 23, z * 23, seed + 3), k = 0.42 + up * 0.42 + n * 0.16 + f * 0.07; let c = k < 0.5 ? blend(rgb(s.lo), rgb(s.mid), Math.max(0, k * 2)) : blend(rgb(s.mid), rgb(s.hi), Math.min(1, k * 2 - 1));
  if (s.bands) { const b = Math.sin(y * 46 + n * 1.6); if (b > 0.45 && up < 0.6) c = blend(c, rgb(s.bands), 0.55); } if (s.moss && up > 0.25 && lumpy(x * 5 + 3, y * 5, z * 5, seed + 9) > 0.34) c = blend(c, rgb(s.moss), 0.5); return shade(c, 0.66 + 0.34 * Math.min(1, y / (top * 0.35) + 0.15));
};
const boulder: Grow = (k, v) => {
  k.crease = 34; const set = [[[0, 0, 0.27, 0.27, 0.24, 2], [0.2, 0.15, 0.12, 0.13, 0.11, 1], [-0.19, 0.16, 0.08, 0.08, 0.08, 1]], [[-0.07, 0, 0.21, 0.29, 0.22, 2], [0.15, -0.03, 0.17, 0.2, 0.18, 2]], [[0, 0.02, 0.29, 0.25, 0.23, 2], [-0.19, 0.15, 0.11, 0.1, 0.1, 1], [0.2, -0.13, 0.1, 0.1, 0.09, 1]]][v];
  set.forEach(([x, z, rx, h, rz, d], i) => k.dress(rough(v * 7 + i + 2, d, { flat: i ? 0 : 0.78 }), mineral(FIELD_ROCK, v * 5 + i, 0.5), { p: [x, h * 0.8, z], s: [rx * 1.06, h, rz * 1.06], r: [0, i * 2 + v, i ? 0.2 : 0.05] }));
};
/** Broad beds of warm stone, one on another, each with a level top and room on it for a lion. */
const sandstoneSlab: Grow = (k, v) => {
  k.crease = 38; const paint = mineral(SANDSTONE, v * 3 + 1, 0.55), slab = (x: number, y: number, z: number, rx: number, h: number, rz: number, seed: number, turn: number, tip = 0) => k.dress(lathe([[0.9, -0.05], [1, 0.16], [0.95, 0.5], [0.99, 0.72], [0.86, 0.97], [0.45, 1.01], [0, 1.02]], 10, { wob: 0.085, seed, stagger: true }), paint, { p: [x, y, z], s: [rx, h, rz], r: [0, turn, tip] });
  if (v === 0) { slab(0, 0, 0, 0.55, 0.26, 0.43, 3, 0.2); slab(-0.09, 0.25, -0.05, 0.42, 0.2, 0.33, 5, 0.9, 0.03); slab(0.36, 0, 0.3, 0.17, 0.17, 0.15, 6, 1); }
  else if (v === 1) { slab(0.02, 0, 0.02, 0.56, 0.22, 0.42, 8, 0); slab(0.12, 0.21, -0.06, 0.4, 0.16, 0.31, 9, 0.5, -0.03); slab(0.2, 0.36, -0.1, 0.26, 0.14, 0.21, 17, 1.1); slab(-0.38, 0, 0.27, 0.16, 0.15, 0.14, 10, 2); }
  else { slab(-0.2, 0, 0, 0.36, 0.34, 0.38, 12, 0.3); slab(0.26, 0, 0.04, 0.31, 0.27, 0.32, 13, 1.2); slab(0, 0.32, -0.02, 0.5, 0.17, 0.33, 14, 0.6, 0.05); }
};
const basaltColumns: Grow = (k,v,_s,r) => {
  // Columnar jointing with broken, weathered caps and talus at the foot.
  // A slight lean is shared across a flow. The fractures are individual.
  k.crease = 29;
  const size = .124, slope = [.124,-.086,.061][v], pitch = [.062,.115,-.081][v];
  const mid = rgb('#696D76'), lo = rgb('#373C4A'), hi = rgb('#AAA795');
  for (let q=-3; q<=3; q++) for (let p=-3; p<=3; p++) {
    if (Math.abs(p+q)>3) continue;
    const x = size*1.74*(p+q/2), z = size*1.5*q;
    const d = Math.hypot(x-[.08,-.12,0][v],z+[.12,.05,.02][v]);
    if (d > .535 || (d > .39 && r() < .26)) continue;
    const cap = (v === 2 ? .96 - Math.abs(d-.18)*1.68 : 1.1 - d*1.68) - r()*.26;
    const h = Math.max(.093,cap), radius = size*(.93+r()*.16), bevel = .017 + r()*.031;
    const g = lathe([[radius,0],...(h>.42 ? [[radius*.97,h*.54] as [number,number]] : []),[radius*.914,h-bevel],[radius*(.62+r()*.2),h],[0,h+.014]],
      6,{wob:.094,seed:17*p+v*4+q,phase:Math.PI/6+r()*.093});
    const attr = g.attributes.position, dx = (r()-.5)*.35, dz = (r()-.5)*.33;
    for (let i=0; i<attr.count; i++) {
      const a=attr.getX(i), y=attr.getY(i), b=attr.getZ(i);
      attr.setXYZ(i,a+y*slope,y+(dx*a+dz*b)*y/h,b+y*pitch);
    }
    g.computeVertexNormals();
    const tone = .8 + r()*.37;
    k.dress(g,(a,y,b,up) => {
      const band = .88 + .22*lumpy(a*18,y*14,b*19,v);
      const color = blend(lo,mid,Math.min(1,.09+y*1.46));
      return shade(blend(color,hi,Math.max(0,up-.15)),tone*band);
    },{p:[x,-.009,z]});
  }
  k.mark('small', () => {
    for (let j=0; j<5; j++) {
      const a = j*2.4+v, d = .41+r()*.16, rad = .056+r()*.096;
      k.dress(rough(3+j+v*5,0),(_x,y,_z,up) => blend(lo,mid,.34+.32*up+1.45*y),
        {p:[d*Math.cos(a),rad*.32,d*Math.sin(a)],s:[rad,rad*.67,rad*.89]});
    }
  });
};

const iceSlab: Grow = (k, v) => {
  k.crease = 32; const hi = rgb('#FFFFFF'), mid = rgb('#CDEBF6'), lo = rgb('#5FB4D6'), paint = (x: number, y: number, z: number, up: number): RGB => { const t = 0.35 + up * 0.5 + 0.18 * lumpy(x * 9, y * 9, z * 9, v) + y * 0.3; return t < 0.5 ? blend(lo, mid, Math.max(0, t * 2)) : blend(mid, hi, Math.min(1, t * 2 - 1)); };
  const set = [[[0, 0, 0.46, 0.2, 0.4, 0], [0.14, -0.14, 0.26, 0.42, 0.24, -0.1], [-0.28, 0.2, 0.14, 0.16, 0.13, 0.1]], [[0.04, 0.05, 0.47, 0.18, 0.36, 0], [-0.2, -0.1, 0.22, 0.42, 0.24, 0.12], [0.26, -0.14, 0.17, 0.3, 0.17, -0.1]], [[0, 0, 0.48, 0.26, 0.4, 0], [-0.1, -0.08, 0.3, 0.4, 0.28, 0.05]]][v];
  set.forEach(([x, z, rx, h, rz, tip], i) => k.dress(rough(v * 4 + i + 31, 2 - (i ? 1 : 0), { cuts: 14, flat: 0.68, wob: 0.05 }), paint, { p: [x, h * 0.85, z], s: [rx * 1.1, h, rz * 1.1], r: [0, i * 1.3 + v, tip] }));
};

const hollowLog: Grow = (k, v, s) => {
  const L = 0.6, R = 0.165, r = R * 0.72, on = (g: ReturnType<typeof lathe>) => { g.rotateZ(Math.PI / 2); g.translate(0, R * 0.97, 0); return g; };
  const bark = ['#8B6B4F', '#7C6654', '#93754F'][v], ph = 0.3;
  k.add(on(lathe([[R * 1.06, -L / 2], [R, -L * 0.1], [R * 0.95, L * 0.2], [R, L / 2]], 9, { wob: 0.05, seed: v + 1, phase: ph })), bark, { top: by(s, '#7E9A52', '#6F9150', '#9A8A55', '#A79A86') });
  const lip = (x: number, R1: number): V3[][] => Array.from({ length: 9 }, (_, i) => { const p = (t: number, q: number): V3 => [x, R * 0.97 + Math.cos((t / 9) * TAU + ph) * q, Math.sin((t / 9) * TAU + ph) * q]; return [p(i, R1), p(i + 1, R1), p(i + 1, r), p(i, r)]; });
  k.sheet([...lip(-L / 2, R * 1.03), ...lip(L / 2, R * 0.98)], '#D9B98C');
  const inner = lathe([[r, -L / 2], [r * 0.95, 0], [r, L / 2]], 9, { phase: ph }).attributes.position.array, dark: V3[][] = [];
  for (let i = 0; i < inner.length; i += 9) dark.push([0, 3, 6].map((o): V3 => [-inner[i + o + 1], inner[i + o] + R * 0.97, inner[i + o + 2]]));
  k.sheet(dark, '#3B2A25');
  k.add(pipe([[0.08, R * 1.7, 0.03], [0.13, R * 2.05, 0.09]], [0.045, 0.03], 5), bark); k.add(lathe([[0.03, 0], [0, 0.004]], 5), '#D9B98C', { p: [0.13, R * 2.05, 0.09], r: [0.6, 0, -0.5] });
  if (v !== 2) for (const [x, y, z, q] of [[-0.12, 0.22, 0.15, 0.045], [-0.05, 0.17, 0.165, 0.036], [-0.17, 0.15, 0.16, 0.03]]) k.add(lathe([[q, 0], [q * 0.7, 0.014], [0, 0.018]], 6), '#E9A15A', { p: [x, y, z] });
};

const termiteMound: Grow = (k, v) => {
  const spires = [[[0, 0, 0.17, 0.7, 0], [0.13, 0.05, 0.1, 0.42, 1], [-0.11, 0.08, 0.11, 0.34, 2], [0.02, -0.13, 0.1, 0.46, 3]], [[0.02, 0, 0.14, 0.7, 4], [-0.1, 0.03, 0.13, 0.52, 5], [0.11, 0.1, 0.1, 0.26, 6]], [[0, 0, 0.2, 0.56, 7], [0.05, 0.02, 0.11, 0.7, 8], [-0.15, 0.1, 0.08, 0.2, 9]]][v], hi = rgb('#E5A268'), lo = rgb('#93502C');
  spires.forEach(([x, z, R, h, seed]) => k.dress(lathe([[1.3, -0.01], [1.02, 0.1], [0.86, 0.3], [0.7, 0.55], [0.48, 0.8], [0.2, 0.95], [0, 1]], 9, { wob: 0.1, seed, stagger: true }), (a, y, b, up) => shade(blend(lo, hi, 0.42 + 0.35 * up + 0.3 * lumpy(a * 12, y * 6, b * 12, seed)), 0.72 + 0.4 * Math.min(1, y * 3)), { p: [x, 0, z], s: [R, h, R] }));
};

export const ROCKS = { boulder, sandstone_slab: sandstoneSlab, basalt_columns: basaltColumns, ice_slab: iceSlab, hollow_log: hollowLog, termite_mound: termiteMound } satisfies Record<string, Grow>;
