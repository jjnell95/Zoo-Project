// Rock, ice and dead wood.
import * as THREE from 'three';
import { lathe, pipe, seeded, TAU, type Tones, type V2, type V3 } from './models-util.ts';
import { by, type Grow } from './models-trees.ts';
import { blend, rgb, shade, type Plant, type RGB } from './models-foliage.ts';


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
// Keep a shallow foot in the ground even when the cut planes leave one
// face much flatter than the others. All dimensions are local to a plant.
function outcrop(k:Plant, stone:Stone, seed:number, cut:number, top:number, tilt:number,
  x:number,z:number,rx:number,ry:number,rz:number,turn:number) {
  const g=rough(seed,cut,{cuts:14,flat:top,wob:.122});
  g.scale(rx,ry,rz);
  g.rotateZ(tilt);
  g.rotateY(turn);
  g.computeBoundingBox();
  g.translate(x,-g.boundingBox!.min.y-.13*ry,z);
  k.dress(g,mineral(stone,seed,ry*1.58));
}

const boulder: Grow = (k,v,_s,r) => {
  k.crease=31;
  const granite:Stone={hi:'#BDB6A6',mid:'#92887B',lo:'#544E45',moss:'#7E8A49',bands:'#887765'};
  const turn=.38+v*.41;
  outcrop(k,granite,v*5+3,3,[.48,.67,.38][v],[-.23,.07,.18][v],
    -.055,.015,.299,.31,.26,turn);
  // An inclined shoulder breaking away along the grain, a few small
  // chips at the foot. Vary the aspect, rather than scaling a sphere.
  outcrop(k,granite,29+v,1,.53,-.23,.165,-.064,.143,.16+r()*.078,.185,turn-.22);
  for(let i=0;i<3;i++){
    const a=turn+i*2.14, scale=.062+.056*r();
    outcrop(k,granite,i+74,1,.63,-.26,.252*Math.cos(a),.24*Math.sin(a),scale,scale*.67,scale*.81,-a);
  }
};

const erratic:Grow=(k,v,_s,r)=>{
  k.crease=27;
  const gneiss:Stone={hi:'#B6BAB5',mid:'#777F83',lo:'#414451',bands:'#939182',moss:'#879657'};
  const a=[-.26,.29,.13][v];
  // A broad scoured top and slanting fracture planes. Small angular
  // fragments carry the cooler mineral color down into the moraine.
  outcrop(k,gneiss,80+v,3,[.46,.59,.69][v],a,-.073,-.046,.493,.498,.446,v*.72);
  outcrop(k,gneiss,33+v,2,.47,a+.093,.232,.185,.271,.342,.266,v*.72+.24);
  for(let i=0;i<5;i++){
    const angle=(i+.33*r())*TAU/5+v, size=(i===v?.196:.072)+r()*.058;
    outcrop(k,gneiss,136+i+v,i%2, .56,a-.17,.45*Math.cos(angle),.408*Math.sin(angle),
      size,size*.83,size*.64,-angle);
  }
};

/** Flared sandstone beds with the last course planed level.
 * The long axis of all three perches is local +X. The same height
 * appears in the catalogue and in the animals' jumping arcs. */
const sandstoneSlab: Grow = (k,v) => {
  k.crease=36;
  const paint=mineral(SANDSTONE,v*3+1,.55),n=11+v;
  const course=(at:number,h:number,w:number,d:number,seed:number,x:number,z:number,cap=false)=>{
    const profile:V2[]=cap?[[.86,0],[1,.39],[.96,.78],[.883,1],[0,1]]:
      [[.94,0],[1,.14],[.931,.54],[.997,.79],[.966,1],[0,1]];
    k.dress(lathe(profile,n,{wob:.057,seed,flat:cap,stagger:true}),paint,
      {p:[x,at,z],s:[w,h,d],r:[0,cap?0:(seed%5-2)*.085,0]});
  };
  course(-.033,.291,.62,.457,4+v*2,-.023*v,.012);
  course(.214,.21,.548,.409,13+v*11,.015*v,-.011*v);
  course(.374,.176,.655,.442,29+v,0,0,true);
  for(const [i,side] of [-1,1].entries()){
    const a=side*(1.127+v*.44);
    k.dress(stone(v*4+i,9),paint,{p:[.473*Math.cos(a),-.019,.4*Math.sin(a)],s:[.189,.184+.037*v,.132]});
  }
};

const lichen:Stone={hi:'#DAD2BE',mid:'#90877E',lo:'#605753',moss:'#A5AA6B',bands:'#988671'};
const sunLedge:Grow=(k,v)=>{
  k.crease=31;
  const paint=mineral(lichen,14+v*5,.64),r=seeded(719+v);
  for(let i=0;i<6;i++){
    const a=(i+r()*.44)*TAU/6,y=i%3===v?.34:.08+r()*.217;
    k.dress(rough(18+v*4+i,1,{cuts:10,flat:.71}),paint,
      {p:[Math.cos(a)*.49,y*.956,Math.sin(a)*.366],s:[.181+r()*.123,y,.179],r:[0,a,.145]});
  }
  k.dress(lathe([[.91,-.023],[1,.077],[.97,.25],[.826,.38],[.91,.495],[0,.49]],12,
    {wob:.1,seed:1+v,stagger:true}),paint,{s:[.64,1,.471]});
  // A broken seam around the lip catches the side light. Keep the
  // last ring absolutely horizontal, including the two ends of the slab.
  k.dress(lathe([[.8,.403],[.97,.465],[1,.532],[.98,.586],[.906,.64],[.611,.64],[0,.64]],
    15,{wob:.052,seed:v+9,flat:true,stagger:true}),paint,{s:[.72,1,.479]});
};

/** How a lava bed cracks as it cools: each centre keeps the ground nearer to it than to any other, so the bed is shared out in many-sided cells.
 *  A cell on the edge of the stand is cut off `far` from its own centre. `next` names the cell that has the whole of a side in common, or -1 where the side looks out on open air. */
export function joints(sites: V2[], far: number): { rim: V2[]; next: number[] }[] {
  const rims = sites.map((s, i) => {
    let rim = Array.from({ length: 6 }, (_, k): V2 => [s[0] + Math.cos(k * TAU / 6 + i * 2.4) * far, s[1] + Math.sin(k * TAU / 6 + i * 2.4) * far]);
    sites.forEach((o, j) => {
      if (j === i) return; const nx = o[0] - s[0], nz = o[1] - s[1], d = (nx * (s[0] + o[0]) + nz * (s[1] + o[1])) / 2, side = (p: V2) => nx * p[0] + nz * p[1] - d, cut: V2[] = [];
      rim.forEach((a, n) => { const b = rim[(n + 1) % rim.length], fa = side(a), fb = side(b); if (fa <= 0) cut.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); cut.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); rim = cut;
    });
    return rim;
  }), same = (p: V2, q: V2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-7;
  return rims.map((rim, i) => ({ rim, next: rim.map((a, n) => { const b = rim[(n + 1) % rim.length]; return rims.findIndex((o, j) => j !== i && o.some((p, m) => same(p, b) && same(o[(m + 1) % o.length], a))); }) }));
}
const BASALT = { lo: rgb('#30353F'), mid: rgb('#626A76'), hi: rgb('#ACADA1'), rust: rgb('#695D52'), lichen: rgb('#B4B58E'), ochre: rgb('#BC9E50'), moss: rgb('#56792F'), mossHi: rgb('#7C9A3E') };
/** Paint for basalt: dark and a little blue low down and under a lip, stained with rust, bleached where the weather gets at the top of it,
 *  with pale and mustard lichen on a dry stone and moss on a wet one. Nothing here follows the seasons. */
const basalt = (seed: number, tone: number, wet: number, top: number) => (x: number, y: number, z: number, up: number): RGB => {
  const B = BASALT, n = lumpy(x * 5.3, y * 4.1, z * 5.3, seed), f = lumpy(x * 17, y * 13, z * 17, seed + 4), lift = Math.max(0, up);
  let c = blend(B.lo, B.mid, Math.min(1, Math.max(0, 0.3 + (y / top) * 0.55 + n * 0.22 + f * 0.1)));
  c = blend(c, B.rust, Math.max(0, lumpy(x * 3.1 + 2, y * 6, z * 3.1, seed + 8) - 0.1) * 0.5 * (1 - lift));
  c = blend(c, B.hi, Math.min(1, lift * lift * (0.62 + f * 0.25) + Math.max(0, y / top - 0.75) * 0.3));
  const patch = lumpy(x * 8 + 1, y * 5, z * 8 - 2, seed + 11), green = lumpy(x * 4.2 - 1, y * 3, z * 4.2 + 3, seed + 15);
  if (up > 0.3 && patch > 0.36 - wet * 0.1) c = blend(c, patch > 0.62 ? B.ochre : B.lichen, 0.5 * (1 - wet * 0.6));
  if (wet && up > 0.3 && green + up * 0.5 + wet * 0.45 > 0.95) c = blend(c, green > 0.45 ? B.mossHi : B.moss, Math.min(0.78, up * 0.95));
  return shade(c, tone * (0.93 + 0.09 * f));
};
/** A stand of basalt columns that share their joints. Each cell rises to its own height from `tall`, with a worn shoulder and a cap that broke off askew.
 *  A wall is only built where it shows: down to the ground on the outside, down to the shoulder of a lower neighbour inside. */
function colonnade(k: Plant, sites: V2[], tall: (x: number, z: number, i: number) => number, r: () => number, o: { far: number; lean: V2; seed: number; wet: number; top: number }): void {
  const cells = joints(sites, o.far), col = cells.map(({ rim }, i) => {
    const [sx, sz] = sites[i], h = tall(sx, sz, i), wide = Math.max(...rim.map(p => Math.hypot(p[0] - sx, p[1] - sz))), bevel = Math.min(h * 0.4, 0.022 + r() * 0.03), snap = r() < 0.3 ? 0.5 : 0.16, tx = (r() - 0.5) * snap, tz = (r() - 0.5) * snap, inset = 0.7 + r() * 0.14;
    const at = (p: V2, q: number, drop: number): V3 => { const x = sx + (p[0] - sx) * q, z = sz + (p[1] - sz) * q; return [x, h - drop + (x - sx) * tx + (z - sz) * tz, z]; };
    return { h, rim, shoulder: rim.map(p => at(p, 1, bevel)), cap: rim.map(p => at(p, inset, 0)), low: h - bevel - (Math.abs(tx) + Math.abs(tz)) * wide, tone: 0.84 + r() * 0.3 };
  });
  col.forEach((c, i) => {
    const pos: number[] = [], n = c.rim.length, tri = (a: V3, b: V3, d: V3) => { for (const p of [a, b, d]) pos.push(p[0] + p[1] * o.lean[0], p[1], p[2] + p[1] * o.lean[1]); };
    for (let e = 0; e < n; e++) {
      const f = (e + 1) % n, a = c.shoulder[e], b = c.shoulder[f], j = cells[i].next[e], y0 = j < 0 ? -0.03 : col[j].low - 0.012;
      tri(a, c.cap[e], b); tri(b, c.cap[e], c.cap[f]); if (e > 1) tri(c.cap[0], c.cap[e], c.cap[e - 1]);
      if (y0 >= Math.max(a[1], b[1])) continue;
      // A long face out in the open has a cross joint part of the way up, where the stain changes.
      const steps = j < 0 && c.h > 0.6 ? [y0, c.h * (0.3 + 0.35 * ((i * 7 + e * 3) % 5) / 5)] : [y0]; let lo: [V3, V3] = [[c.rim[e][0], y0, c.rim[e][1]], [c.rim[f][0], y0, c.rim[f][1]]];
      for (let s = 1; s <= steps.length; s++) { const hi: [V3, V3] = s < steps.length ? [[c.rim[e][0], steps[s], c.rim[e][1]], [c.rim[f][0], steps[s], c.rim[f][1]]] : [a, b]; tri(lo[0], hi[0], lo[1]); tri(lo[1], hi[0], hi[1]); lo = hi; }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); k.dress(g, basalt(o.seed + i, c.tone, o.wet, o.top));
  });
}
/** Basalt as it weathers out of a hillside. One stand is all columns; the other two are worn masses of the same stone with a rank of columns showing in one flank.
 *  Pieces that came off lie at the foot. The first is dry and lichened, the second mossy, the third between the two. */
const basaltColumns: Grow = (k, v, _s, r) => {
  k.crease = 40;
  const wet = [0, 1, 0.45][v], a = 0.2, lean: V2 = [[0.07, 0.035], [-0.05, 0.06], [0.03, -0.06]][v] as V2, sites: V2[] = [], grid = (keep: (x: number, z: number) => boolean) => { for (let q = -4; q <= 4; q++) for (let p = -4; p <= 4; p++) { const x = a * (p + q / 2) + (r() - 0.5) * a * 0.42, z = a * 0.866 * q + (r() - 0.5) * a * 0.42; if (keep(x, z)) sites.push([x, z]); } };
  const step = (h: number) => Math.max(0.1, Math.round(h / 0.085) * 0.085 + (r() - 0.5) * 0.03), stand = (tall: (x: number, z: number) => number, seed: number) => colonnade(k, sites, (x, z) => step(tall(x, z)), r, { far: a * 0.62, lean, seed, wet, top: 0.95 });
  // A worn mass stands `h` high and lies a little in the ground.
  const mass = (x: number, z: number, rx: number, h: number, rz: number, d: number, seed: number, turn: number, tip = 0.07) => k.dress(rough(seed, d, { cuts: 11, flat: 0.74, wob: 0.12 }), basalt(seed, 0.97, wet, 0.95), { p: [x, h * 0.6 - 0.03, z], s: [rx, h * 0.6, rz], r: [tip, turn, -tip * 0.8] });
  if (v === 0) {
    const cx = 0.05, cz = -0.06; grid((x, z) => { const d = Math.hypot(x - cx, z - cz); return d < 0.44 && !(d > 0.34 && r() < 0.3); });
    stand((x, z) => 1.02 - Math.hypot(x - cx, z - cz) * 1.4 - r() * 0.22, 3);
  } else if (v === 1) {
    mass(-0.12, 0.1, 0.4, 0.56, 0.33, 2, 21, 0.4); mass(0.24, 0.26, 0.25, 0.3, 0.2, 1, 23, 1.9, -0.1);
    grid((x, z) => Math.hypot(x - 0.12, z + 0.2) < 0.31);
    stand((x, z) => 1.0 - Math.hypot(x - 0.04, z + 0.12) * 1.5 - r() * 0.12, 31);
  } else {
    mass(0.16, -0.14, 0.38, 0.44, 0.31, 2, 41, 2.6); mass(-0.28, -0.26, 0.23, 0.3, 0.2, 1, 43, 0.7, -0.09);
    grid((x, z) => Math.hypot(x + 0.12, z - 0.16) < 0.3);
    stand((x, z) => 0.98 - Math.hypot(x + 0.02, z - 0.02) * 1.9 - r() * 0.12, 51);
  }
  k.mark('small', () => {
    // A length or two of fallen column, lying where it rolled, and the rubble round it.
    for (let j = 0; j < (v ? 1 : 2); j++) { const t = j * 2.7 + v * 1.3 + 0.4 + r() * 0.5, d = 0.44 + r() * 0.06, w = 0.058 + r() * 0.02, len = 0.07 + r() * 0.05; k.dress(lathe([[0, -len], [w * 0.8, -len], [w, -len * 0.7], [w * 1.04, len * 0.8], [w * 0.55, len], [0, len * 0.9]], 6, { wob: 0.07, seed: j + v * 3 }), basalt(60 + j, 0.84 + r() * 0.14, wet, 0.4), { p: [Math.cos(t) * d, w * 0.62, Math.sin(t) * d], r: [Math.PI / 2 - 0.2 + r() * 0.3, t + 1.2 + r(), 0] }); }
    for (let j = 0; j < 4; j++) { const t = j * 1.7 + v * 2.1 + 0.9, d = 0.38 + r() * 0.17, rad = (j ? 0.04 : 0.07) + r() * 0.04; k.dress(rough(3 + j + v * 5, j ? 0 : 1, { cuts: 6 }), basalt(70 + j, 0.95, wet, 0.3), { p: [Math.cos(t) * d, rad * 0.4, Math.sin(t) * d], s: [rad * 1.25, rad * 0.75, rad], r: [0.2, t, 0.1] }); }
  });
};

const iceSlab: Grow = (k, v) => {
  k.crease = 32; const hi = rgb('#FFFFFF'), mid = rgb('#CDEBF6'), lo = rgb('#5FB4D6'), paint = (x: number, y: number, z: number, up: number): RGB => { const t = 0.35 + up * 0.5 + 0.18 * lumpy(x * 9, y * 9, z * 9, v) + y * 0.3; return t < 0.5 ? blend(lo, mid, Math.max(0, t * 2)) : blend(mid, hi, Math.min(1, t * 2 - 1)); };
  const chunks=[[-.358,.192,.238,.264],[.294,-.24,.279,.211],[-.44,-.2,.132,.153]];
  for(const [i,[x,z,rx,h]] of chunks.entries())k.dress(rough(v*4+i+31,1,{cuts:11,flat:.6,wob:.08}),paint,
    {p:[x,h*.922,z],s:[rx*1.15,h,.215],r:[0,i*1.3+v,.078]});
  k.dress(lathe([[.81,-.031],[1,.12],[.78,.335],[.87,.407],[.807,.51],[0,.51]],9,
    {seed:v*4+33,wob:.125,stagger:true}),paint,{s:[.6,1,.453]});
  k.dress(lathe([[.83,.42],[1,.515],[.925,.6],[0,.6]],10,{seed:v*5+41,wob:.063,flat:true}),
    paint,{s:[.607,1,.437]});
};

// Model the outer bark, the broken sapwood and the hollow from a single
// set of points. The jagged rim then remains closed from either end.
const hollowLog: Grow = (k,v,s,r) => {
  const n=18, rings=5, phase=.53*v;
  const shell:V3[][]=[], hollow:V3[][]=[];
  const grain=Array.from({length:n},(_,i)=>({
    t:TAU*(i+r()*.22)/n+phase,
    ridge:.94+r()*.119,
    start:-.293+(r()-.53)*.066+(i===v?.073:0),
    end:.289+(r()-.5)*.081-(i===v+2?.067:0),
  }));
  for(let j=0;j<rings;j++){
    const t=j/(rings-1);
    shell[j]=[];hollow[j]=[];
    for(const g of grain){
      const a=g.t+.15*t+.035*Math.sin(t*4+phase);
      const x=g.start*(1-t)+g.end*t;
      const radius=(.177-.041*t)*g.ridge*(.95+.084*r());
      const y=.133+.008*Math.cos(t*7+phase),z=.021*Math.sin(t*4+phase);
      const edge=(d:number):V3=>[x,y+Math.cos(a)*d*.951,z+Math.sin(a)*d];
      shell[j].push(edge(radius));
      hollow[j].push(edge(radius*(.65+r()*.14)));
    }
  }
  const surface=(strips:V3[][],paint:ReturnType<typeof mineral>)=>{
    const vertices:number[]=[];
    for(let j=0;j<strips.length-1;j++)for(let i=0;i<n;i++){
      const h=(i+1)%n, a=strips[j], b=strips[j+1];
      vertices.push(...a[i],...a[h],...b[h],...a[i],...b[h],...b[i]);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    k.dress(g,paint);
  };
  const bark=rgb(['#88694B','#725C47','#856D56'][v]);
  const moss=rgb(by(s,'#719348','#668445','#918348','#9D9675'));
  const growth=(x:number,y:number,z:number)=>lumpy(x*6,y*6,z*7,v+4);
  surface(shell,(x,y,z,up)=>{
    const h=growth(x,y,z), patch=Math.min(1,Math.max(0,up*.83+h*1.7+.17));
    return shade(blend(bark,moss,patch),.74+.32*h+.28*Math.max(0,up));
  });
  surface(hollow.slice().reverse(),(x,y,z)=>shade(rgb('#574535'),.21+Math.abs(x)*2.27+.12*growth(x,y,z)));
  const weathered=(x:number,y:number,z:number)=>blend(rgb('#8C6D50'),rgb('#DFB47F'),.5+.44*growth(x,y,z));
  surface([hollow[0],shell[0]],weathered);
  surface([shell[rings-1],hollow[rings-1]],weathered);
  // Broken side branches with a thin exposed cut and small turkey-tail
  // fungi growing out in shelves on the damper side of the log.
  const x=.066-.081*v;
  k.add(pipe([[x,.197,.042],[x+.022,.281,.073],[x+.086,.336,.097]],
    [.062,.044,.029],8),'#694E37');
  k.add(lathe([[.031,0],[.022,.007],[0,.004]],8,{wob:.17,seed:v+31}),'#B68C60',
    {p:[x+.086,.336,.097],r:[.21,0,-.8]});
  if(v!==2)for(let i=0;i<4;i++){
    const q=.032+r()*.024;
    k.add(lathe([[0,0],[q,.009],[q*.84,.013],[q*.43,.018],[0,.021]],9,
      {seed:5+i,wob:.129}),'#C0A275',{top:'#896342',
        p:[-.193+i*.048,.175+.025*Math.sin(i*2.4),.158],s:[1,.85,.78],r:[-.14,i*.22,0]});
  }
};

const termiteMound: Grow = (k, v) => {
  const spires = [[[0, 0, 0.17, 0.7, 0], [0.13, 0.05, 0.1, 0.42, 1], [-0.11, 0.08, 0.11, 0.34, 2], [0.02, -0.13, 0.1, 0.46, 3]], [[0.02, 0, 0.14, 0.7, 4], [-0.1, 0.03, 0.13, 0.52, 5], [0.11, 0.1, 0.1, 0.26, 6]], [[0, 0, 0.2, 0.56, 7], [0.05, 0.02, 0.11, 0.7, 8], [-0.15, 0.1, 0.08, 0.2, 9]]][v], hi = rgb('#E5A268'), lo = rgb('#93502C');
  spires.forEach(([x, z, R, h, seed]) => k.dress(lathe([[1.3, -0.01], [1.02, 0.1], [0.86, 0.3], [0.7, 0.55], [0.48, 0.8], [0.2, 0.95], [0, 1]], 9, { wob: 0.1, seed, stagger: true }), (a, y, b, up) => shade(blend(lo, hi, 0.42 + 0.35 * up + 0.3 * lumpy(a * 12, y * 6, b * 12, seed)), 0.72 + 0.4 * Math.min(1, y * 3)), { p: [x, 0, z], s: [R, h, R] }));
};

export const ROCKS = { boulder, erratic, sun_ledge:sunLedge, sandstone_slab: sandstoneSlab, basalt_columns: basaltColumns, ice_slab: iceSlab, hollow_log: hollowLog, termite_mound: termiteMound } satisfies Record<string, Grow>;
