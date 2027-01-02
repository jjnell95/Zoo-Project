import { MAX_LEVEL } from '../sim/world.ts';
// The shape of the ground, without three.js: where water sinks it, where a moat cuts it, how a path slab is
// outlined, and the triangles of one chunk. Pure functions, so they can be tested in node.
import type { World } from '../core/types.ts';
import { LEVEL_H, WATER_DROP } from '../core/types.ts';
import { TERRAIN_IDS, BARRIER_IDS, PATH_IDS } from '../content/ids.ts';
import { POND_DEPTH, soilType, TERRAIN, waterDepth } from '../content/terrain.ts';
import { hash2 } from '../core/rng.ts';
import { groundY, hEdge, vEdge, edgeTiles, edgeInfo } from '../core/grid.ts';
import { noiseAt, warp, fray } from './view-shade.ts';
import { flowPaths, type Flow } from './view-flow.ts';

export const CHUNK = 16;
export { WATER_DROP };
export const WATER_BED = WATER_DROP + POND_DEPTH; // ordinary lake floor below the bank
const depths = TERRAIN_IDS.map(waterDepth);
export const MOAT_DEPTH = 0.72;
export const PATH_RISE = 0.05;
const MOAT = BARRIER_IDS.indexOf('moat') + 1;
export const WATER_ID = TERRAIN_IDS.map(t => !!TERRAIN[t].water);
/** Tiles of land with a shape of its own beyond the map on every side, and how far the plain runs on after that, into the haze. */
export const APRON = 10, FAR = 74;
/** What lies along the south, measured from the map: the sidewalk, the road from `near` to `far`, a green verge, and the parking lot from `lot` to `end`, two rows of bays with a lane between them. */
export const STREET = { walk: 0.2, near: 1.25, far: 3.55, lot: 4.35, row: 1.75, end: 9.3, bay: 0.92, half: 11 } as const;

export const TANK_FLOOR = 128; // high bit of the terrain id in the soil mesh
export const FRESH_TANK = 1, SALT_TANK = 2;
export const PASSAGE_BED = 64; // outside the six bits for living cover
export interface Relief { world: World; paving?:Uint8Array; exhibitAt: Int32Array; tank: Uint8Array; built: Int32Array; beds?: Uint8Array; flow?: Flow }  // flow: how the paths are drawn (view-flow.ts). tank: 0 on open ground, otherwise FRESH_TANK or SALT_TANK

const pond = (r: Relief, x: number, y: number): number => {
  const w = r.world, cx = x < 0 ? 0 : x >= w.w ? w.w - 1 : x, cy = y < 0 ? 0 : y >= w.h ? w.h - 1 : y, i = cy * w.w + cx;
  return r.tank[i] ? 0 : depths[w.terrain[i]];
};
/** Does the tile or one of its eight neighbours hold open water? */
export function nearWater(r: Relief, x: number, y: number): boolean {
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (pond(r, x + i, y + j)) return true;
  return false;
}
/** 0 on dry land, 1 in the middle of water, 0.5 exactly on the drawn shoreline. The shader computes the same field. */
export function waterness(r: Relief, x: number, y: number): number {
  return pool(r, x, y, false);
}
const sink = (r: Relief, x: number, y: number) => pool(r, x, y, true);
/** Interpolate the depth of submerged corners only. All paints share
 * the original bank profile down to the water line, even where a deep
 * pool meets dry ground or a ford follows a one-tile stream. */
function pool(r: Relief, x: number, y: number, bed: boolean): number {
  const [wx, wy] = warp(x, y), qx = wx - 0.5, qy = wy - 0.5, ix = Math.floor(qx), iy = Math.floor(qy), u = qx - ix, v = qy - iy;
  const a = pond(r, ix, iy), b = pond(r, ix+1, iy), c = pond(r, ix, iy+1), d = pond(r, ix+1, iy+1);
  const wet = (((a ? 1-u : 0) + (b ? u : 0)) * (1-v) + ((c ? 1-u : 0) + (d ? u : 0)) * v);
  const w = fray(wet, x, y);
  if (!bed) return w;
  const t = Math.min(1, Math.max(0, (w - .245) / .74));
  const original = WATER_BED * t * t * (3 - 2 * t);
  if (original <= WATER_DROP || wet < 1e-6) return original;
  const depth = ((a * (1-u) + b * u) * (1-v) + (c * (1-u) + d * u) * v) / wet;
  return WATER_DROP + (original - WATER_DROP) * depth / POND_DEPTH;
}

/** A contact solver visits the same four corners many times in one
 * pose. Reuse their exact heights until the next pose or terrain edit. */
export class BedSamples {
  private keys=new Int32Array(256).fill(-1);
  private heights=new Float64Array(256);
  clear(){this.keys.fill(-1);}
  read(r:Relief,x:number,y:number){
    const a=x*4,b=y*4,id=a+b*(r.world.w*4+1),at=(a&15)+(b&15)*16;
    if(this.keys[at]!==id){
      this.heights[at]=groundY(r.world,x,y)-sink(r,x,y);
      this.keys[at]=id;
    }
    return this.heights[at];
  }
}

/** Exact height of the triangle fan used by buildChunk on dry land. A
 * straight line from the centre to an edge never leaves its triangle.
 * At a pond, sample the bank mesh and optionally cap immersion for a swimmer. */
export function soilY(w: World, px: number, py: number, r?: Relief, maxDepth = Infinity, bedSamples?: BedSamples): number {
  px = Math.max(0, Math.min(px, w.w - 1e-5));
  py = Math.max(0, Math.min(py, w.h - 1e-5));
  const x = Math.floor(px), y = Math.floor(py);
  if (r && nearWater(r, x, y)) {
    const u = Math.floor(px * 4) / 4, v = Math.floor(py * 4) / 4;
    const a = bedSamples ? bedSamples.read(r, u, v) : groundY(w, u, v) - sink(r, u, v);
    const b = bedSamples ? bedSamples.read(r, u + .25, v) : groundY(w, u + .25, v) - sink(r, u + .25, v);
    const c = bedSamples ? bedSamples.read(r, u, v + .25) : groundY(w, u, v + .25) - sink(r, u, v + .25);
    const d = bedSamples ? bedSamples.read(r, u + .25, v + .25) : groundY(w, u + .25, v + .25) - sink(r, u + .25, v + .25);
    const s = (px - u) * 4, t = (py - v) * 4;
    const bed = Math.abs(a - d) <= Math.abs(b - c)
      ? (s > t ? a + s * (b - a) + t * (d - b) : a + t * (c - a) + s * (d - c))
      : (s + t < 1 ? a + s * (b - a) + t * (c - a) : d + (1 - t) * (b - d) + (1 - s) * (c - d));
    return Math.max(bed, groundY(w, px, py) - maxDepth);
  }
  if (!r && Number.isFinite(maxDepth) && WATER_ID[w.terrain[y*w.w+x]]) return groundY(w, px, py) - maxDepth;
  const cx = x + .5, cy = y + .5, dx = px - cx, dy = py - cy;
  const t = 2 * Math.max(Math.abs(dx), Math.abs(dy)), centre = groundY(w, cx, cy);
  return t ? centre + t * (groundY(w, cx + dx / t, cy + dy / t) - centre) : centre;
}

/* ------------------------------------------------------------------ moats */
export interface Ditch { x0: number; y0: number; x1: number; y1: number }
/** Which side of an edge the ditch is dug on: the enclosed one, or both while nothing is enclosed yet. */
export function moatSides(r: Relief, e: number): [north: boolean, south: boolean] {
  const [a, b] = edgeTiles(r.world, e), ea = a < 0 ? 0 : r.exhibitAt[a], eb = b < 0 ? 0 : r.exhibitAt[b];
  if (!ea && !eb) return [a >= 0, b >= 0];
  return [ea > 0, eb > 0];
}
/** Moat edges that dig into this tile. A ditch stays inside its own enclosure and wraps round outside corners. */
export function ditches(r: Relief, x: number, y: number): Ditch[] {
  const w = r.world, me = r.exhibitAt[y * w.w + x], out: Ditch[] = [];
  const test = (e: number) => {
    if (w.barrier[e] !== MOAT) return;
    const [a, b] = edgeTiles(w, e), [sa, sb] = moatSides(r, e), i = edgeInfo(w, e);
    const north = i.horizontal ? y < i.y : x < i.x, t = north ? a : b;
    if (!(north ? sa : sb) || t < 0 || r.exhibitAt[t] !== me) return;
    out.push(i.horizontal ? { x0: i.x, y0: i.y, x1: i.x + 1, y1: i.y } : { x0: i.x, y0: i.y, x1: i.x, y1: i.y + 1 });
  };
  for (let i = Math.max(0, x - 1); i <= Math.min(w.w - 1, x + 1); i++) { test(hEdge(w, i, y)); test(hEdge(w, i, y + 1)); }
  for (let j = Math.max(0, y - 1); j <= Math.min(w.h - 1, y + 1); j++) { test(vEdge(w, x, j)); test(vEdge(w, x + 1, j)); }
  return out;
}
/** A flat bed a quarter tile wide against the wall, then a slope the animal
 * can walk out of. Clearance reserves room for the whole root on the bank.
 * The sampled ground reaches the top again at .75, beyond the .56 profile. */
export function ditchDepth(d: Ditch[], x: number, y: number, clearance = 0): number {
  let best = 0;
  for (const s of d) {
    const cx = Math.min(Math.max(x, s.x0), s.x1), cy = Math.min(Math.max(y, s.y0), s.y1), k = Math.hypot(x - cx, y - cy) - clearance;
    const v = k <= 0.251 ? 1 : k >= 0.56 ? 0 : (0.56 - k) / 0.31;
    if (v > best) best = v;
  }
  return best * MOAT_DEPTH;
}
/** Drawn ground height at a point, seen from inside tile (x,y). */
export function reliefY(r: Relief, px: number, py: number, d: Ditch[], wet: boolean): number {
  return groundY(r.world, px, py) - (wet ? sink(r, px, py) : 0) - (d.length ? ditchDepth(d, px, py) : 0);
}

/* ------------------------------------------------------------------ path slabs */
export interface Rim { ox: number; oy: number; ix: number; iy: number; open: boolean } // outer and inner point, open = kerb runs from here to the next point
export const KERB = 0.075, INSET = 0.05, SEAM = 0.045;
const ROUND = 0.3, ARC = 4;
/** Outline of a path tile in tile-local units, counter-clockwise seen from above (north-west, south-west, south-east, north-east).
 *  `n` says which of the eight neighbours carry a path: N NE E SE S SW W NW. */
export function slabOutline(n: boolean[]): Rim[] {
  const out: Rim[] = [], T = INSET + KERB;
  // Each corner is worked out as if it were the north-west one, then turned. sideA is the side we arrive along, sideB the one we leave by.
  const corner = (k: number, a: boolean, b: boolean, diag: boolean) => {
    const turn = (x: number, y: number): [number, number] => k === 0 ? [x, y] : k === 1 ? [y, 1 - x] : k === 2 ? [1 - x, 1 - y] : [1 - y, x];
    const put = (ox: number, oy: number, ix: number, iy: number, open: boolean) => { const o = turn(ox, oy), i = turn(ix, iy); out.push({ ox: o[0], oy: o[1], ix: i[0], iy: i[1], open }); };
    if (!a && !b) for (let q = 0; q <= ARC; q++) { const t = (q / ARC) * Math.PI / 2, c = INSET + ROUND, s = Math.sin(t), v = Math.cos(t); put(c - s * ROUND, c - v * ROUND, c - s * (c - T), c - v * (c - T), true); }
    else if (!a && b) put(0, INSET, 0, T, false);          // north side open, west side joined: kerb ends on the joint
    else if (a && !b) put(INSET, 0, T, 0, true);           // west side open: kerb starts here
    else if (!diag) { put(INSET, 0, T, 0, true); const q = Math.SQRT1_2; put(q * INSET, q * INSET, q * T, q * T, true); put(0, INSET, 0, T, false); }
    else put(0, 0, 0, 0, false);
  };
  corner(0, n[0], n[6], n[7]); corner(1, n[6], n[4], n[5]); corner(2, n[4], n[2], n[3]); corner(3, n[2], n[0], n[1]);
  return out;
}

/* ------------------------------------------------------------------ chunk triangles */
/** What a triangle is, read by the ground shader. */
export const MODE = { ground: 0, blade: 1, path: 2, kerb: 3, chip: 4, masonry: 5, road: 6, sea: 7 } as const;
/** How much steeper than it is the land is lit. The shader takes it off again to find real cliffs. */
export const ROLL = 1.15;
export class Tris {
  pos = new Float32Array(3 * 6000); nor = new Int8Array(4 * 6000); mat = new Uint8Array(4 * 6000); n = 0;
  /** Corners laid when the soil was done, and when the paths were: tufts and stones come last, so that they can be left out. */
  soil = 0; hard = 0;
  private room(k: number): void {
    if ((this.n + k) * 3 <= this.pos.length) return;
    const c = Math.max(this.n + k, this.n * 2), p = new Float32Array(c * 3), q = new Int8Array(c * 4), m = new Uint8Array(c * 4);
    p.set(this.pos.subarray(0, this.n * 3)); q.set(this.nor.subarray(0, this.n * 4)); m.set(this.mat.subarray(0, this.n * 4)); this.pos = p; this.nor = q; this.mat = m;
  }
  tri(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, mode: number, id: number, s0: number, s1 = s0, s2 = s0, x0 = 0, x1 = x0, x2 = x0): void {
    this.room(3);
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    nx = Math.round((nx / l) * 127); ny = Math.round((ny / l) * 127); nz = Math.round((nz / l) * 127);
    const p = this.pos, q = this.nor, m = this.mat; let i = this.n * 3, j = this.n * 4;
    p[i++] = ax; p[i++] = ay; p[i++] = az; p[i++] = bx; p[i++] = by; p[i++] = bz; p[i++] = cx; p[i++] = cy; p[i] = cz;
    for (let k = 0; k < 3; k++, j += 4) { q[j] = nx; q[j + 1] = ny; q[j + 2] = nz; m[j] = mode; m[j + 1] = id; m[j + 2] = k === 0 ? s0 : k === 1 ? s1 : s2; m[j + 3] = k === 0 ? x0 : k === 1 ? x1 : x2; }
    this.n += 3;
  }
  /** Light the soil laid since corner `from` as rolling ground, from the lie of the land a tile either way and a little steeper than it is, so that
   *  one level still tells. Lit facet by facet, a rise of one level shows as a dark box. `cut` adds the slope of what is dug into the land there. */
  roll(from: number, y: (x: number, z: number) => number, cut?: (x: number, z: number) => [number, number]): void {
    const p = this.pos, q = this.nor;
    for (let i = from; i < this.n; i++) {
      const x = p[i * 3], z = p[i * 3 + 2], c = cut?.(x, z), nx = (y(x - 1, z) - y(x + 1, z)) * ROLL + (c ? c[0] : 0), nz = (y(x, z - 1) - y(x, z + 1)) * ROLL + (c ? c[1] : 0), k = 127 / Math.hypot(nx, 1, nz);
      q[i * 4] = Math.round(nx * k); q[i * 4 + 1] = Math.round(k); q[i * 4 + 2] = Math.round(nz * k);
    }
  }
  quad(a: number[], b: number[], c: number[], d: number[], mode: number, id: number, s: number, x = 0): void {
    this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], mode, id, s, s, s, x); this.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], mode, id, s, s, s, x);
  }
}

// Sparse detail by terrain: [per tile, density, height, spread]. chips = stones, cones, shells.
const TUFT: Partial<Record<string, [number, number, number, number]>> = {
  feather_moss:[.8,4,.081,.068],bilberry_heath:[1.49,5,.137,.109],
  rain_litter:[1.3,4,.158,.117],laterite:[.14,3,.116,.083],
  petal_lawn:[.53,3,.078,.054],blue_flower_field:[.91,5,.105,.097],
  fern_bank:[1.81,5,.162,.137],mossy_stone:[.36,3,.069,.052],
  steppe:[1.16,5,.13,.11],lenga_floor:[.54,3,.097,.089],
  oak_litter:[.46,3,.099,.077],bluebell_wood:[1.31,5,.122,.088],
  redwood_duff:[.493,3,.089,.059],sorrel_bed:[1.4,5,.084,.068],alpine_meadow:[1.33,6,.138,.116],
  wind_sand:[.061,3,.089,.062],desert_pavement:[.148,4,.136,.087],
  marsh: [2.34, 7, .34, .135], hummocks: [1.24, 5, .215, .114], tundra: [1.1, 5, .11, .106],
  lichen_rock: [.34, 4, .085, .058], moraine: [.11, 3, .084, .057],
  straw: [1.45, 6, 0.26, 0.12], fescue: [1.62, 7, 0.28, 0.12], bamboo_mat: [0.36, 4, 0.12, 0.08],
  leaves: [0.25, 3, 0.1, 0.06], meadow: [0.83, 4, 0.15, 0.11], silt: [0.32, 4, 0.18, 0.07],
  lawn: [0.22, 3, 0.085, 0.05], savanna: [2.12, 5, 0.264, 0.19], prairie: [1.52, 5, 0.223, 0.14], jungle: [2.03, 4, 0.231, 0.206], woodland: [.86, 4, .163, .131], taiga: [0.4, 3, 0.09, 0.05], sand: [0.08, 4, 0.13, 0.07], redearth: [0.49, 5, 0.158, 0.114], mud: [0.45, 4, 0.22, 0.05],
};
const CHIPS: Partial<Record<string, [number, number]>> = {
  feather_moss:[.24,.038],bilberry_heath:[.21,.04],rain_litter:[.13,.048],
  redwood_duff:[.31,.046],granite:[2.327,.107],alpine_meadow:[.356,.051],
  mossy_stone:[1.17,.079],fern_bank:[.44,.041],raked_gravel:[.36,.023],
  steppe:[.42,.056],lenga_floor:[.3,.043],
  laterite:[.63,.061],oak_litter:[.29,.04],wind_sand:[.085,.038],desert_pavement:[2.17,.064],
  moraine: [1.75,.115], tidal_rock: [1.35,.074], blue_ice: [.46,.105],
  tundra: [.46,.061], lichen_rock: [1.19,.074],
  limestone: [0.91, 0.068], needlebed: [0.4, 0.04], shell_bed: [0.9, 0.045], black_sand: [0.3, 0.058], shale: [0.68, 0.056], woodland: [0.2, 0.04], taiga: [0.3, 0.035], sand: [0.2, 0.04], redearth: [0.45, 0.06], scree: [1.1, 0.075], snow: [0.12, 0.08], mud: [0.15, 0.05], reef: [0.9, 0.07], savanna: [0.1, 0.05] };

const tuftOf = TERRAIN_IDS.map(t => TUFT[t]), chipOf = TERRAIN_IDS.map(t => CHIPS[t]);
const isPath = (w: World, x: number, y: number) => x >= 0 && y >= 0 && x < w.w && y < w.h && w.path[y * w.w + x] > 0;

function chipStone(out: Tris, id: number, px: number, py: number, pz: number, a: number, s: number, h: number, tone: number) {
  // A water-worn crown, with its long axis turned into the current.
  // Keep the tiny chips at 15 triangles. A few larger river stones get
  // a rounder outline. The dark contact edge is partly buried.
  const from = out.n, n = s>.071 ? 8 : 5;
  const c = Math.cos(a), d = Math.sin(a);
  const ratio = .58+.37*hash2(px*263,pz*263,178);
  const v: [number,number,number][] = [];
  for (let q=0;q<n;q++) {
    const t=-q*2*Math.PI/n, f=s*(.87+hash2(px*263+q,pz*263,134)*.28);
    const x=Math.cos(t)*f, z=Math.sin(t)*f*ratio;
    v.push([c*x-d*z,h*(.697+.148*hash2(px*263+q,pz*263,139)),d*x+c*z]);
  }
  const dark=Math.floor(tone*.54), high=Math.min(tone+21,255);
  for (let q=0;q<n;q++) {
    const [ax,ay,az]=v[q], [bx,by,bz]=v[(q+1)%n];
    const x0=px+.656*ax, z0=pz+.656*az, x1=px+.656*bx, z1=pz+.656*bz;
    out.tri(px+ax,py-.012,pz+az, px+bx,py-.012,pz+bz, x0,py+ay,z0, MODE.chip,id,dark,dark,tone);
    out.tri(x0,py+ay,z0, px+bx,py-.012,pz+bz, x1,py+by,z1, MODE.chip,id,tone,dark,tone);
    out.tri(x0,py+ay,z0, x1,py+by,z1, px,py+h,pz, MODE.chip,id,tone,tone,high);
  }
  // Use the normal of the parent ellipsoid, retaining a little of each
  // facet so that the broken highlights survive in afternoon sunlight.
  const m=out.nor, p=out.pos;
  for (let q=from;q<out.n;q++) {
    const dx=p[3*q]-px, dz=p[3*q+2]-pz;
    const x=(c*dx+d*dz)/s, z=(c*dz-d*dx)/(ratio*ratio*s);
    const k=4*q;
    const nx=c*x-d*z+m[k]*.0012, ny=Math.max(.142,(p[3*q+1]-py)*s/(h*h))+m[k+1]*.0012;
    const nz=d*x+c*z+m[k+2]*.0012, scale=127/Math.sqrt(nx*nx+ny*ny+nz*nz);
    m[k]=Math.round(nx*scale); m[k+1]=Math.round(ny*scale); m[k+2]=Math.round(nz*scale);
  }
}

// Stands of rushes on open freshwater banks. Use a dedicated range of the
// blade tags so these stay rooted when the travelling fine-grass patch moves.
export const RUSH = 104, RUSH_SEED = 108;
export const EELGRASS = 112, RIVER_GRASS = 116, ALGAE = 120, BED_SHADE = 128;
/** A small contact shadow ties each clump to the bottom. The shader
 * samples the actual painted substrate beneath it. */
export function holdfast(out: Tris, id: number, x: number, y: number, z: number, radius: number, tag: number) {
  const TAU = Math.PI * 2;
  y+=.002;
  for(let k=0;k<7;k++){
    const a=k*TAU/7,b=(k+1)*TAU/7;
    out.tri(x,y,z,x+radius*Math.cos(b),y,z+radius*Math.sin(b)*.83,
      x+radius*Math.cos(a),y,z+radius*Math.sin(a)*.83,MODE.blade,id,128,128,128,tag+2,tag,tag);
  }
}


/** The long leaves curve in the current, with a soft roll across
 * each rounded tip. The wildlife patch has seven heights in its shader
 * tag. Coarse beds retain three spans even in a very large aquarium. */
export function waterBlade(out:Tris,id:number,x:number,y:number,z:number,h:number,w:number,
  a:number,lean:number,tone:number,tag:number,form?:'ribbon'|'paddle'|'fan'){
  const dx=Math.cos(a),dz=Math.sin(a),long=form==='ribbon'||!form&&tag!==ALGAE;
  const n=form?7:3,blade=long?.54:.28;
  const twist=Math.sin(3.2*a+2.041*x+z),sweep=.15+.13*twist;
  const force=lean*(long?.935:.816);
  let lx=x-w*blade*dz,lz=z+w*blade*dx,rx=x+w*blade*dz,rz=z-w*blade*dx;
  let ly=y,ry=y,light=42,dark=37;
  for(let i=1;i<=n;i++){
    const u=i/n,t=1-(1-u)**1.31;
    const bow=t*t*h,arc=bow*(force+.06*Math.sin(5*t+twist));
    const cx=x+dx*arc+bow*sweep,cz=z+dz*arc-bow*.117;
    const cy=y+h*t*(1-(.214+.226*t)*force*t);
    const width=long?.835+.173*Math.sin(t*3.1):
      form==='fan'?.19+Math.sin(t*2.37)*(.95+.265*Math.cos(5.2*Math.PI*u+twist)):
      .238+Math.sin(t*2.171)*.79;
    const r=w*width*(i===n?(long?.158:.127):i+1===n&&form?.813:1);
    const turn=a+twist*t*(.59+.54*t)+.21*Math.sin(t*4.4+a),wx=Math.sin(turn)*r,wz=Math.cos(turn)*r;
    const edge=(i===n?0:r*(.25*twist+.59*Math.sin(6.62*t+a)));
    const left=cx-wx,back=cz+wz,right=cx+wx,front=cz-wz;
    const up=cy+edge,down=cy-edge;
    const bright=Math.min(245,tone*(.43+.97*t)),shadow=bright*(.726+.13*Math.sin(a+4*t));
    out.tri(lx,ly,lz,rx,ry,rz,right,down,front,MODE.blade,id,light,dark,shadow,tag+i-1,tag+i-1,tag+i);
    out.tri(lx,ly,lz,right,down,front,left,up,back,MODE.blade,id,light,shadow,bright,tag+i-1,tag+i,tag+i);
    lx=left;lz=back;rx=right;rz=front;ly=up;ry=down;light=bright;dark=shadow;
  }
}

// Small, permanent groups show where the bed is from a distance. The
// wildlife camera fills the gaps between them with its finer grass patch.
function tuft(out:Tris,id:number,x:number,y:number,z:number,u:number,v:number,angle:number,scale:number,h:number,tag:number,count:number){
  const red=tag===ALGAE;
  for(let i=0;i<count;i++){
    const a=angle+i*2.39996;
    const spread=(.012+.016*hash2(u,v+i,1006))*scale;
    const lean=(red?.38:.14)+hash2(u+i,v,304)*(red?.69:.64);
    const l=h*(.34+.78*hash2(u,v+i,303)),w=scale*(.6+.44*hash2(u+i,v,162))*(red?.0152:.0094);
    const tone=86+Math.floor(57*hash2(u,v+i,317));
    waterBlade(out,id,x+Math.cos(a)*spread,y-.017,z+Math.sin(a)*spread,l+.017,w,a,lean,tone,tag);
  }
}

function sedge(out: Tris, reed: number, px: number, py: number, pz: number, u: number, v: number, angle: number, scale: number, tall: number, tag: number, blades = tag === RUSH ? 10 : 8) {
  for (let i=0; i<blades; i++) {
    const a=angle+2.4*i, dx=Math.cos(a), dz=Math.sin(a), width=(tag === RUSH ? .011+.007*hash2(v,u+i,163) : .016+.012*hash2(u,v+i,162))*scale;
    const h=tall*(.36+.67*hash2(u+i,v,303)), run=tall*(.1+.49*hash2(u,v+i,304));
    const foot = tag === RUSH ? .019 : .009;
    const sx=px+dx*foot, sz=pz+dz*foot, mx=sx+dx*run*.28, mz=sz+dz*run*.28;
    const base=py-.038, mid=py+h*.6, tip=py+h, wx=dz*width, wz=-dx*width;
    const fx=wx*.43, fz=wz*.43;
    const c=83+Math.floor(hash2(u,v+i,317)*54);
    out.tri(sx-fx,base,sz-fz, sx+fx,base,sz+fz, mx-wx,mid,mz-wz, MODE.blade,reed,33,33,c,tag,tag,tag+1);
    out.tri(sx+fx,base,sz+fz, mx+wx,mid,mz+wz, mx-wx,mid,mz-wz, MODE.blade,reed,33,c,c,tag,tag+1,tag+1);
    out.tri(mx-wx,mid,mz-wz, mx+wx,mid,mz+wz, sx+dx*run,tip,sz+dz*run, MODE.blade,reed,c,c,c+44,tag+1,tag+1,tag+2);
  }
}

/** A fan of fine leaves between the larger individual blades.
 * Grass and reeds use the same atlas for these thin silhouettes. */
function spray(out:Tris, id:number, x:number, y:number, z:number, angle:number, span:number, h:number, tone:number, cell:number) {
  const dx = Math.cos(angle)*span, dz = Math.sin(angle)*span;
  const left = x-dx, right = x+dx, z0 = z-dz, z1 = z+dz, root = y-.012, tip = y+h;
  const low = Math.floor(tone*.32), high = Math.min(255,tone+18);
  out.tri(left,root,z0, right,root,z1, right,tip,z1, MODE.blade,id, low,low,high,cell,cell+1,cell+3);
  out.tri(left,root,z0, right,tip,z1, left,tip,z0, MODE.blade,id, low,high,high,cell,cell+3,cell+2);
}

/** A pair of tapered seed spikes on wiry stems. The tip and head share
 * the same wind weight so the spike stays attached as the bank bends. */
function seedHeads(out:Tris, id:number, x:number, y:number, z:number, angle:number, h:number) {
  for (const side of [-1,1]) {
    const a = angle + side*.97, dx = Math.cos(a), dz = Math.sin(a);
    const top = h*(side > 0 ? 1.18 : .98);
    const footX = x - .017*dz, footZ = z + .017*dx;
    const sx = footX + .16*top*dx, sz = footZ + .16*top*dz;
    const sy = y + top*.78, w = .023*top, wx = dz*w, wz = -dx*w;
    const r = RUSH, seed = RUSH_SEED + 2;
    out.tri(footX-wx,y-.026,footZ-wz, footX+wx,y-.026,footZ+wz, sx,sy+.018,sz, MODE.blade,id,61,61,173,r,r,r+2);
    const tx = sx + .059*top*dx, tz = sz + .059*top*dz;
    out.tri(sx,sy,sz, sx-wx*1.8,sy+top*.077,sz-wz*1.8, sx+wx*1.8,sy+top*.077,sz+wz*1.8, MODE.blade,id,70,107,160,seed,seed,seed);
    out.tri(sx-wx*1.8,sy+top*.077,sz-wz*1.8, sx+wx*1.8,sy+top*.077,sz+wz*1.8, tx,y+top,tz, MODE.blade,id,107,160,217,seed,seed,seed);
  }
}

// Larger sea grasses bridge the scale between a reef tank seen from the
// paths and the individual strands that resolve in the wildlife camera.
// Grow an apron of smaller leaves at the planted quarter-tile. Neither
// a cleared lane nor a neighbouring tank inherits these colonies. Keeping
// one mask per tile also caps the cost of the densest hand-built gardens.
function understory(r:Relief,x:number,z:number,id:number,mask:number,salt:boolean,out:Tris){
  for(let q=0;q<4;q++){
    if(!(mask&(1<<q)))continue;
    const ox=x+(q&1)*.5,oz=z+(q>>1)*.5;
    const u=x*2+(q&1), v=z*2+(q>>1);
    const red=salt && (mask&16) && hash2(u,v,212)>.713;
    const count=mask&32?5:3;
    for(let j=0;j<count;j++){
      const angle=j*2.4+hash2(u,v,815)*6.283;
      const radius=.085+.155*hash2(u+j,v,217);
      const px=ox+.25+Math.cos(angle)*radius, pz=oz+.25+Math.sin(angle)*radius;
      const scale=.71+.54*hash2(u+j,v,325),y=groundY(r.world,px,pz);
      const h=scale*(mask&32?.256:.172)*(red?.863:1);
      const tag=red?ALGAE:salt?EELGRASS:RIVER_GRASS;
      holdfast(out,id,px,y,pz,.113*scale,BED_SHADE);
      tuft(out,id,px,y,pz,u+j,v,angle,scale*.85,h,tag,red?4:3);
    }
  }
}
function rockPool(r: Relief, x: number, z: number, id: number, out: Tris) {
  const habitat = soilType(TERRAIN_IDS[id]);
  const rock = habitat === 'reef';
  if (!rock && habitat !== 'sand' && !WATER_ID[id]) return;
  for (let i=0;i<6;i++) {
    const u=x*3+i%3, v=z*2+Math.floor(i/3);
    const px=(u+.05+.9*hash2(u,v,188))/3, pz=(v+.03+.94*hash2(u,v,189))/2;
    const drift = noiseAt(px*.78+11,pz*.78+8,2);
    if (drift + hash2(u,v,124)*.29 < (rock ? .69 : .89)) continue;
    const scale = (.47+.93*hash2(u,v,219))*(rock ? 1.12 : .89);
    const tag = rock && noiseAt(px*.97,pz*.97,0) > .557 ? ALGAE : EELGRASS;
    const y = groundY(r.world,px,pz);
    holdfast(out,id,px,y,pz,.129*scale,BED_SHADE);
    tuft(out,id,px,y,pz,u,v,hash2(u,v,193)*6.28,scale,.175*scale,tag,5);
  }
}
export function fringes(r: Relief, flow: Flow | null, x: number, y: number, out: Tris, textured = true) {
  const w = r.world;
  let green = false, bank = false;
  for (let j=-1; j<=1; j++) for (let i=-1; i<=1; i++) {
    const u=x+i, v=y+j;
    if (u < 0 || v < 0 || u >= w.w || v >= w.h) continue;
    if (!pond(r,u,v)) bank = true;
    else {
      const t = TERRAIN_IDS[w.terrain[v*w.w+u]];
      if (t === 'fresh' || t === 'fresh_ford' || t === 'fresh_pool' || t === 'swamp' || t === 'reed_channel') green = true;
    }
  }
  if (!bank) return;
  const field = noiseAt((x+.5)*.79,(y+.5)*.79,0);
  const stone = TERRAIN_IDS.indexOf('limestone'), reed = TERRAIN_IDS.indexOf('marsh');
  for (let k=0; k<12; k++) {
    const u = x*4 + k%4, v = y*3 + Math.floor(k/4);
    const px = (u+.12+hash2(u,v,317)*.76)/4, pz = (v+.12+hash2(u,v,319)*.76)/3;
    const wet = waterness(r,px,pz);
    if (wet < .24 || wet > .59 || flow?.covers(px,pz,.06)) continue;
    const py = soilY(w,px,pz,r);
    if (py < groundY(w,px,pz)-.17) continue;
    const angle = hash2(u,v,308)*6.283, scale = .48+.78*hash2(u,v,307);
    if (hash2(u,v,310) < .19 + field*.18) {
      // Low stones of varying sizes, with the base tucked into the slope.
      const size = scale*(.047+.105*hash2(u,v,309)), tone = 69+Math.floor(hash2(u,v,301)*56);
      chipStone(out,stone,px,py-size*.225,pz,angle,size,size*.69,tone);
      // Small companions keep the isolated large stones from looking
      // like identical dots. Set every base on the actual sloping bed.
      if(size>.108){
        const qx=px+Math.cos(angle)*size*1.12,qz=pz+Math.sin(angle)*size*1.12;
        if(waterness(r,qx,qz)<.61&&!flow?.covers(qx,qz,.04))
          chipStone(out,stone,qx,soilY(w,qx,qz,r)-size*.09,qz,angle+.54,size*.46,size*.32,tone+19);
      }
      continue;
    }
    if (!green) continue;
    // Drifts form in sheltered patches. Leave open stretches as well
    // as channels between plants, and never cross a tile into a path.
    const patch = .66*field + .34*noiseAt(px*.44+13,pz*.44+17,2);
    if (hash2(u,v,321) > 1.34 - patch*1.55) continue;
    const tall = (.174+.283*scale)*(1.53-.84*patch);
    sedge(out, reed, px, py, pz, u, v, angle, scale, tall, RUSH);
    if (hash2(u,v,311)<.48) seedHeads(out,reed,px,py,pz,angle,tall);
    if (patch>.57) continue;
    const tone = 121+Math.floor(hash2(u,v,320)*50);
    if (textured) {
      spray(out,reed,px,py,pz,angle,tall*.48,tall*.82,tone,0);
      spray(out,reed,px,py,pz,angle+1.62,tall*.56,tall*.93,tone-21,4);
    }
    for(let j=0; j<3; j++){
      const a = angle + 2.4*j, gap = .09+.12*hash2(u+j,v,326);
      const qx = px+Math.cos(a)*gap, qz = pz+Math.sin(a)*gap;
      if (qx<x || qx>=x+1 || qz<y || qz>=y+1 || flow?.covers(qx,qz,.06)) continue;
      const edge = waterness(r,qx,qz);
      if (edge<.225 || edge>.56) continue;
      const qy = soilY(w,qx,qz,r), relative = .42+.44*hash2(u+j,v,323);
      if (qy<groundY(w,qx,qz)-.15) continue;
      sedge(out,reed,qx,qy,qz,u+j+57,v,a,scale*.87,tall*relative,RUSH,6);
    }
  }
}

/** Everything flat on the ground inside one chunk: soil and moat walls first, then path slabs, then tufts and stones. */
export function buildChunk(r: Relief, cx: number, cy: number, out = new Tris()): Tris {
  out.n = 0;
  const w = r.world, x1 = Math.min(w.w, (cx + 1) * CHUNK), y1 = Math.min(w.h, (cy + 1) * CHUNK);
  const info = new Map<number, { d: Ditch[]; wet: boolean; fine: boolean }>();
  const look = (x: number, y: number) => { const k = y * w.w + x; let v = info.get(k); if (!v) { const d = ditches(r, x, y), wet = nearWater(r, x, y); info.set(k, v = { d, wet, fine: wet || d.length > 0 }); } return v; };
  const h: number[] = new Array(25), dug: number[] = new Array(49).fill(0), lie = (x: number, y: number) => outerY(w, x, y);
  for (let y = cy * CHUNK; y < y1; y++) for (let x = cx * CHUNK; x < x1; x++) {
    // The floor ends at the glass. Carry tank membership on its triangles because
    // sampling the original tile at a moved corner would cast a square shadow.
    const me = look(x, y), tile = y * w.w + x, id = w.terrain[tile] | (r.tank[tile] ? TANK_FLOOR : 0);
    if (me.fine) {
      // How far the bank or ditch is dug below the land, a quarter tile out on every side as well, for the light.
      for (let j = -1; j < 6; j++) for (let i = -1; i < 6; i++) {
        const edge = i < 0 || j < 0 || i > 4 || j > 4; if (edge && (i < 0 || i > 4) && (j < 0 || j > 4)) continue;
        const px = x + i / 4, py = y + j / 4, at = reliefY(r, px, py, me.d, me.wet); dug[(j + 1) * 7 + i + 1] = groundY(w, px, py) - at; if (!edge) h[j * 5 + i] = at;
      }
      const damp = (i: number, j: number) => (me.d.length ? Math.round((ditchDepth(me.d, x + i / 4, y + j / 4) / MOAT_DEPTH) * 255) : 0), from = out.n;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const s = 128, X = x + i / 4, Z = y + j / 4, X2 = X + 0.25, Z2 = Z + 0.25, a = h[j * 5 + i], b = h[j * 5 + i + 1], c = h[j * 5 + i + 5], d = h[j * 5 + i + 6];
        const ma = damp(i, j), mb = damp(i + 1, j), mc = damp(i, j + 1), md = damp(i + 1, j + 1);
        if (Math.abs(a - d) <= Math.abs(b - c)) { out.tri(X, a, Z, X, c, Z2, X2, d, Z2, 0, id, s, s, s, ma, mc, md); out.tri(X, a, Z, X2, d, Z2, X2, b, Z, 0, id, s, s, s, ma, md, mb); }
        else { out.tri(X, a, Z, X, c, Z2, X2, b, Z, 0, id, s, s, s, ma, mc, mb); out.tri(X2, b, Z, X, c, Z2, X2, d, Z2, 0, id, s, s, s, mb, mc, md); }
      }
      // One light for each point, as on the fans beside it: the land rolls as it does there, and the dug bank adds its true slope.
      out.roll(from, lie, (px, pz) => { const k = Math.round((pz - y) * 4 + 1) * 7 + Math.round((px - x) * 4 + 1); return [(dug[k + 1] - dug[k - 1]) * 2, (dug[k + 7] - dug[k - 7]) * 2]; });
    } else {
      // A fan from the middle. Sides that meet a finely cut neighbour carry its extra points, so no cracks open.
      const ring: number[] = [], side = (ax: number, ay: number, bx: number, by: number, fine: boolean) => { const n = fine ? 4 : 1; for (let k = 0; k < n; k++) ring.push(x + ax + (bx - ax) * k / n, y + ay + (by - ay) * k / n); };
      const f = (i: number, j: number) => i >= 0 && j >= 0 && i < w.w && j < w.h && look(i, j).fine;
      side(0, 0, 0, 1, f(x - 1, y)); side(0, 1, 1, 1, f(x, y + 1)); side(1, 1, 1, 0, f(x + 1, y)); side(1, 0, 0, 0, f(x, y - 1));
      const mx = x + 0.5, my = y + 0.5, mh = groundY(w, mx, my), n = ring.length / 2, from = out.n;
      for (let k = 0; k < n; k++) {
        const ax = ring[k * 2], ay = ring[k * 2 + 1], q = (k + 1) % n, bx = ring[q * 2], by = ring[q * 2 + 1];
        out.tri(mx, mh, my, ax, groundY(w, ax, ay), ay, bx, groundY(w, bx, by), by, 0, id, 128);
      }
      out.roll(from, lie);
    }
    // Retaining walls wherever two tiles disagree about the height of their shared side.
    const wall = (nx: number, ny: number, ax: number, ay: number, bx: number, by: number) => {
      if (nx >= w.w || ny >= w.h) return;
      const o = look(nx, ny); if (!me.d.length && !o.d.length) return;
      for (let k = 0; k < 4; k++) {
        const px = ax + (bx - ax) * k / 4, py = ay + (by - ay) * k / 4, qx = ax + (bx - ax) * (k + 1) / 4, qy = ay + (by - ay) * (k + 1) / 4;
        const p0 = reliefY(r, px, py, me.d, me.wet), p1 = reliefY(r, px, py, o.d, o.wet), q0 = reliefY(r, qx, qy, me.d, me.wet), q1 = reliefY(r, qx, qy, o.d, o.wet);
        if (Math.abs(p0 - p1) < 0.004 && Math.abs(q0 - q1) < 0.004) continue;
        const s = 116 + Math.floor(hash2(px * 4, py * 4, 9) * 22);
        if (p0 + q0 < p1 + q1) out.quad([px, p1, py], [qx, q1, qy], [qx, q0, qy], [px, p0, py], MODE.masonry, 0, s);
        else out.quad([px, p1, py], [px, p0, py], [qx, q0, qy], [qx, q1, qy], MODE.masonry, 0, s);
      }
    };
    wall(x + 1, y, x + 1, y + 1, x + 1, y); wall(x, y + 1, x, y + 1, x + 1, y + 1);
  }
  out.soil = out.n; const flow = r.flow ?? flowPaths(r);
  flow.fences?.fit(w, out.pos, out.soil);
  for (let y = cy * CHUNK; y < y1; y++) for (let x = cx * CHUNK; x < x1; x++) if (w.path[y * w.w + x]) slab(r, flow, x, y, out);
  out.hard = out.n;
  for (let y = cy * CHUNK; y < y1; y++) for (let x = cx * CHUNK; x < x1; x++) {
    const me = look(x, y), tile = y * w.w + x, id = w.terrain[tile]; if (w.path[tile] || r.built[tile]) continue;
    const bed=r.beds?.[tile];
    if(bed===PASSAGE_BED)continue;
    if(bed&&r.tank[tile])understory(r,x,y,id,bed,r.tank[tile]===SALT_TANK,out);
    if (r.tank[tile] === SALT_TANK) rockPool(r,x,y,id,out);
    if (me.wet && !me.d.length && !r.tank[tile]) fringes(r,flow,x,y,out);
    // Tufts and stones, scattered by hash so they never move between rebuilds.
    const tuft = tuftOf[id], chip = chipOf[id], place = (seed: number): [number, number, number] | null => {
      const px = x + 0.08 + hash2(x, y, seed) * 0.84, py = y + 0.08 + hash2(x, y, seed + 1) * 0.84;
      if (me.d.length && ditchDepth(me.d, px, py, .25) > 0) return null;
      // Keep the outside lip free of plants projecting through the coping.
      if ((px-x < .2 && w.barrier[vEdge(w,x,y)] === MOAT) ||
          (x+1-px < .2 && w.barrier[vEdge(w,x+1,y)] === MOAT) ||
          (py-y < .2 && w.barrier[hEdge(w,x,y)] === MOAT) ||
          (y+1-py < .2 && w.barrier[hEdge(w,x,y+1)] === MOAT)) return null;
      if (me.wet && waterness(r, px, py) > 0.36) return null;
      if (flow.near[tile] && flow.covers(px, py, .06)) return null;
      return [px, reliefY(r, px, py, me.d, me.wet), py];
    };
    // Large loose stands alternate with short open turf. Adjacent chunks
    // agree on where a stand begins, even after a local terrain edit.
    const stand = tuft ? noiseAt((x+.5)*.59,(y+.5)*.59,2) : 0;
    const growth = Math.max(.12, Math.min(2.25,(stand-.21)*3.48));
    const density = tuft ? tuft[0] * growth + (me.wet ? 1.22 : 0) : 0;
    if (tuft) for (let k = 0, c = Math.floor(density + hash2(x, y, 20)); k < c; k++) {
      const p = place(30 + k * 7); if (!p) continue;
      // A pair of small intersecting sprays, rooted in the surface. The
      // fourth byte stores one of four corners, plus a leaf type. All blades
      // in a clump bend together and use the same wind as the canopy.
      const size = (.4 + hash2(x, y, 32 + k*7) * .82) * (.66 + .61*stand + (me.wet ? .28 : 0));
      const tone = 78 + Math.floor(hash2(x, y, 33+k*7) * 64);
      const angle = hash2(x, y, 34+k*7) * 3.142;
      const kinds = tuft[1] >= 4 ? 2 : 1;
      const [px,py,pz] = p;
      for (let b=0; b<kinds; b++) {
        const a = angle + b*1.54, span = tuft[3]*size*(.87 + .35*hash2(y,b+x,41+k));
        const height = tuft[2]*size*(.64 + hash2(y,x+b,45+k)*.48);
        const cell = hash2(x, y+b, 77+k) < .17 && tuft[1] >= 5 ? 4 : 0;
        spray(out,id,px,py,pz,a,span,height,tone,cell);
      }
    }
    if (chip) for (let k = 0, c = Math.floor(chip[0] + hash2(x, y, 21)); k < c; k++) {
      const p = place(130 + k * 7); if (!p) continue;
      const s = chip[1] * (.54 + hash2(x, y, 131+k*7)*.77), a = hash2(x,y,132+k*7)*6.28;
      const tone = 84+Math.floor(hash2(x,y,133+k*7)*72), h = s*(.24+.32*hash2(y,x,k+38));
      chipStone(out,id,p[0],p[1],p[2],a,s,h,tone);
    }
  }
  return out;
}

const HARDWOOD=PATH_IDS.indexOf('hardwood'), PLANKS = PATH_IDS.indexOf('boardwalk'), TRACKS = PATH_IDS.indexOf('fossil_walk');
/** One raised path tile: patterned top, kerb where nothing adjoins, and an outer face down into the soil. */
function slab(r: Relief, flow: Flow, x: number, y: number, out: Tris): void {
  const w = r.world, shown=(t:number)=>(r.paving?.[t]||w.path[t])-1, id = shown(y*w.w+x), p = (i: number, j: number) => isPath(w, x + i, y + j);
  const n = [p(0, -1), p(1, -1), p(1, 0), p(1, 1), p(0, 1), p(-1, 1), p(-1, 0), p(-1, -1)], bent = flow.rims.get(y * w.w + x), rim = bent ?? slabOutline(n);
  const runX = (n[2] ? 1 : 0) + (n[6] ? 1 : 0) >= (n[0] ? 1 : 0) + (n[4] ? 1 : 0), turn = (id === HARDWOOD || id === PLANKS || id === TRACKS) ? flow.way(x, y) : null;
  // Planks lie across the way the path runs, and tracks go along it: 0 to 254 is half a turn.
  const aux = turn === null ? runX ? 0 : 127 : Math.round((Math.round(turn / Math.PI * 12) % 12) * 254 / 12);
  const at = (px: number, py: number, up: number) => groundY(w, x + px, y + py) + up, top = PATH_RISE, kerb = PATH_RISE + 0.018;
  // A tile that a line cuts across is filled from the middle of what is left of it.
  let mx = 0.5, my = 0.5; if (bent) { mx = my = 0; for (const q of rim) { mx += q.ix / rim.length; my += q.iy / rim.length; } }
  const mh = at(mx, my, top), wet = nearWater(r, x, y);
  // By water the outer face reaches down to the bank or the bed, wherever that is. Every point decides for itself, so that the face of one tile goes on where the last one ended.
  const drop = (px: number, py: number) => (wet ? Math.min(0.3, 0.09 + 1.15 * sink(r, px, py)) : 0.09);
  for (let k = 0; k < rim.length; k++) {
    const a = rim[k], b = rim[(k + 1) % rim.length];
    out.tri(x + mx, mh, y + my, x + a.ix, at(a.ix, a.iy, top), y + a.iy, x + b.ix, at(b.ix, b.iy, top), y + b.iy, MODE.path, id, 128, 128, 128, aux);
    if (!a.open) continue;
    const s = 122 + Math.floor(hash2(x * 5 + k, y, 8) * 14);
    const A = [x + a.ox, at(a.ox, a.oy, kerb), y + a.oy], B = [x + b.ox, at(b.ox, b.oy, kerb), y + b.oy], C = [x + b.ix, at(b.ix, b.iy, kerb), y + b.iy], D = [x + a.ix, at(a.ix, a.iy, kerb), y + a.iy];
    out.quad(D, A, B, C, MODE.kerb, id, s);
    out.quad(A, [A[0], A[1] - drop(A[0], A[2]), A[2]], [B[0], B[1] - drop(B[0], B[2]), B[2]], B, MODE.kerb, id, s - 26);
    out.quad(C, [C[0], C[1] - 0.018, C[2]], [D[0], D[1] - 0.018, D[2]], D, MODE.kerb, id, s - 14);
  }
  // Two kinds of paving meet along a flush course of stone, half of it laid by either tile, in the edging of the one further down the list.
  for (let side = 0; side < 4; side++) {
    const seam = flow.band(x, y, side, SEAM), to = seam.length && p([-1, 0, 1, 0][side], [0, 1, 0, -1][side]) ? shown((y + [0, 1, 0, -1][side]) * w.w + x + [-1, 0, 1, 0][side]) : id, up = PATH_RISE + 0.004;
    for (let k = 0; k + 1 < seam.length; k++) { const [ax, ay, cx, cy] = seam[k], [bx, by, dx, dy] = seam[k + 1], y4 = (px: number, py: number) => groundY(w, px, py) + up; out.quad([cx, y4(cx, cy), cy], [ax, y4(ax, ay), ay], [bx, y4(bx, by), by], [dx, y4(dx, dy), dy], MODE.kerb, Math.max(id, to), 124); }
  }
}

/** Distance in tiles from each open-water tile to the nearest bank, scaled 32 per tile, for the depth steps of ponds. */
export function shoreDistance(r: Relief): Uint8Array {
  const { w: W, h: H } = r.world, d = new Float32Array(W * H), out = new Uint8Array(W * H);
  let any = false;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (pond(r, x, y)) { d[y * W + x] = 99; any = true; }
  if (!any) return out;
  const g = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 99 : d[y * W + x]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (d[i]) d[i] = Math.min(d[i], g(x - 1, y) + 1, g(x, y - 1) + 1, g(x - 1, y - 1) + 1.41, g(x + 1, y - 1) + 1.41); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (d[i]) d[i] = Math.min(d[i], g(x + 1, y) + 1, g(x, y + 1) + 1, g(x + 1, y + 1) + 1.41, g(x - 1, y + 1) + 1.41); }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(255, d[i] * 32);
  return out;
}

/** Level most of the land lies at, the middle value of all vertices. */
export function commonLevel(w: World): number {
  const c = new Int32Array(MAX_LEVEL+1); for (const v of w.heights) c[v]++;
  let run = 0; for (let i = 0; i < c.length; i++) { run += c[i]; if (run * 2 >= w.heights.length) return i; }
  return 0;
}
export const levelY = (l: number) => l * LEVEL_H;
/** Rolling noise, 0 to 1. */
const soft = (x: number, y: number, seed: number) => { const ix = Math.floor(x), iy = Math.floor(y), a = x - ix, b = y - iy, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (i: number, j: number) => hash2(ix + i, iy + j, seed); return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v; };
/** What the ground beyond the map is made of: the rim's own kind close by, then drifts of the two kinds that rim is mostly made of, and only the greener or commoner one at the very edge, which runs on into the distance. Along a sea it stays sea. */
export function outerTerrain(w: World): (x: number, y: number) => number {
  const at = (x: number, y: number) => w.terrain[Math.min(w.h - 1, Math.max(0, y)) * w.w + Math.min(w.w - 1, Math.max(0, x))], count = new Int32Array(TERRAIN_IDS.length);
  for (let x = 0; x < w.w; x++) { count[at(x, 0)]++; count[at(x, w.h - 1)]++; } for (let y = 0; y < w.h; y++) { count[at(0, y)]++; count[at(w.w - 1, y)]++; }
  const grass = TERRAIN_IDS.indexOf('lawn'), dry = [...count.keys()].filter(i => count[i] && !WATER_ID[i]).sort((a, b) => count[b] - count[a]), a = dry[0] ?? grass, b = dry[1] ?? a, open = count[grass] ? grass : a, rough = open === a ? b : a;
  return (x, y) => { const near = at(x, y); if (WATER_ID[near]) return near; if (y >= w.h) return open; const off = Math.max(-x, x - w.w + 1, -y); return off < 2 ? near : off >= APRON - 1 ? open : soft(x / 5, y / 5, 57) > 0.56 ? rough : open; };
}
/** Height of the land beyond the map: it carries on from the rim, rolls a little, and lies level by the time the plain takes over. The street side is level. */
export function outerY(w: World, x: number, y: number): number {
  const edge = groundY(w, x, y); if (y >= w.h) return groundY(w, x, w.h); const off = Math.max(-x, x - w.w, -y); if (off <= 0) return edge;
  const t = Math.min(1, off / APRON), k = t * t * (3 - 2 * t), swell = soft(x / 4, y / 4, 41) * 0.8 * Math.min(1, (w.h - y) / 6) * Math.min(1, (1 - t) * 3);
  return edge + (groundY(w, 0, w.h) + swell - edge) * k;
}
