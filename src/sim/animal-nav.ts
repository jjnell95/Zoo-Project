import { diveAt } from '../core/dive.ts';
// How animals get about: which tiles they may use, where things are in their exhibit, and one tick of walking or swimming.
// Nothing here remembers individual animals. Routes are distance fields towards a target tile, shared and recomputed when
// something is built, so a loaded game moves exactly as it would have.
import type { Sim, Animal, Building, SpeciesDef, World } from '../core/types.ts';
import { TERRAIN, TERRAIN_IDS, PROPS, BUILDINGS, SPECIES, soilType } from '../content/index.ts';
import { GroundSites, terrainPace } from './animal-ground.ts';
import {isLedgeStone} from '../core/ledge.ts';
import { BOUGHS, GRIP } from '../core/canopy.ts';
import { bodyOf, type Body } from '../core/bodies.ts';
import { groundY, angDiff, clamp, edgeBetween, edgeTiles, footprint, hEdge, tileEdges, vEdge } from '../core/grid.ts';
import { buildStamp, perSim } from './animal-memory.ts';

/** Math.hypot takes care of numbers no map has room for, and is several times slower. */
const far2d = (x: number, y: number) => Math.sqrt(x * x + y * y);

/* ------------------------------------------------------------------ what blocks what */
export const HARD = 1, WATER = 2, ROCK = 4, DEN = 8;
const WET = TERRAIN_IDS.map(t => !!TERRAIN[t].water);
const GRASS = TERRAIN_IDS.map(soilType).map(t => t === 'lawn' || t === 'savanna' || t === 'prairie' || t === 'woodland' || t === 'taiga' || t === 'jungle' || t === 'mud');
/** Buildings an animal can go into. Everything else it walks round. */
const enterable = (b: Building) => !!BUILDINGS[b.def].shelter || b.def === 'hide_box' || b.def === 'climbing_frame' || b.def === 'hot_spring';
const flatOnGround = (b: Building) => b.def === 'mud_wallow' || BUILDINGS[b.def].onPath;

interface Land {
  stamp: number;
  solid: Uint8Array;                    // per tile, the flags above
  walled: Uint8Array;                   // per edge, 1 where a shelter has a wall and not a door
  depth: Uint8Array;                    // per tile, steps to the nearest barrier
  elbow: Uint8Array;                    // the same to the nearest barrier, big rock, shelter or building
  tight: Uint8Array;                    // per tile, 1 where a body has something to mind: the rim, a barrier or a shelter wall on an edge, a big rock, a building
  stem: Uint8Array;                     // per tile, 1 where a trunk or a rock stands on it, and 2 added where one stands on it or on a tile next to it
  over: Uint8Array;                     // per tile, 1 where animals scramble over a rock or wade, because there is no other way across
  fields: Map<number, Uint16Array>;
  regions: Map<number, Region>;
}
const FAR = 65535, MAX_FIELDS = 240;
const landCache = perSim<Land>(() => ({ stamp: -1, solid: new Uint8Array(0), walled: new Uint8Array(0), depth: new Uint8Array(0), elbow: new Uint8Array(0), tight: new Uint8Array(0), stem: new Uint8Array(0), over: new Uint8Array(0), fields: new Map(), regions: new Map() }));
let queue = new Int32Array(0);

const last: { sim: Sim | null; land: Land | null } = { sim: null, land: null };   // it is nearly always the same zoo that asks again
function land(s: Sim): Land {
  const c = s === last.sim ? last.land! : landCache(s), stamp = buildStamp(s);
  if (s !== last.sim) { last.sim = s; last.land = c; }
  if (c.stamp === stamp) return c;
  const w = s.state.world, n = w.w * w.h;
  c.stamp = stamp; c.fields.clear(); c.regions.clear();
  if (queue.length < n) queue = new Int32Array(n);
  c.solid = new Uint8Array(n); c.walled = new Uint8Array(w.barrier.length); c.depth = new Uint8Array(n).fill(255); c.over = new Uint8Array(n);
  for (let t = 0; t < n; t++) if (WET[w.terrain[t]]) c.solid[t] |= WATER;
  for (const p of s.state.props) if (PROPS[p.def].kind === 'rock' && PROPS[p.def].size === 2) c.solid[Math.floor(p.y) * w.w + Math.floor(p.x)] |= ROCK;
  for (const b of s.state.buildings) {
    if (flatOnGround(b)) continue;
    const [fw, fd] = footprint(BUILDINGS[b.def], b.rot);
    const flag = enterable(b) ? DEN : HARD;
    for (let y = b.y; y < b.y + fd; y++) for (let x = b.x; x < b.x + fw; x++) {
      const t = y * w.w + x;
      // The pool has its own floor. Painting water underneath must not seal its seats.
      c.solid[t] = b.def === 'hot_spring' ? DEN : c.solid[t] | flag;
    }
  }
  for (const b of s.state.buildings) if (BUILDINGS[b.def].shelter&&BUILDINGS[b.def].place!=='tank') hangDoors(s, c, b);
  for (const e of s.state.exhibits) bridge(s, c, e.tiles);
  const spread = (out: Uint8Array, starts: (t: number, x: number, y: number) => boolean) => {
    let head = 0, tail = 0; out.fill(255);
    for (let t = 0; t < n; t++) if (starts(t, t % w.w, (t / w.w) | 0)) { out[t] = 0; queue[tail++] = t; }
    while (head < tail) {
      const t = queue[head++], d = out[t] + 1, next = (q: number) => { if (out[q] > d) { out[q] = d; queue[tail++] = q; } }, x = t % w.w;
      if (t >= w.w) next(t - w.w);
      if (t < n - w.w) next(t + w.w);
      if (x > 0) next(t - 1);
      if (x < w.w - 1) next(t + 1);
    }
  };
  const fenced = (t: number, x: number, y: number) => x === 0 || y === 0 || x === w.w - 1 || y === w.h - 1 || !!(w.barrier[t] || w.barrier[t + w.w] || w.barrier[vEdge(w, x, y)] || w.barrier[vEdge(w, x + 1, y)]), stiff = (t: number) => (c.solid[t] & (HARD | ROCK | DEN)) !== 0;
  c.elbow = new Uint8Array(n); spread(c.depth, fenced); spread(c.elbow, (t, x, y) => fenced(t, x, y) || stiff(t) || stiff(t - 1) || stiff(t + 1) || stiff(t - w.w) || stiff(t + w.w));
  c.stem = new Uint8Array(n);
  for (const p of s.state.props) if (TRUNK[p.def]) {
    const px = Math.floor(p.x), py = Math.floor(p.y); if (px < 0 || py < 0 || px >= w.w || py >= w.h) continue; c.stem[py * w.w + px] |= 1;
    for (let y = Math.max(0, py - 1); y <= Math.min(w.h - 1, py + 1); y++) for (let x = Math.max(0, px - 1); x <= Math.min(w.w - 1, px + 1); x++) c.stem[y * w.w + x] |= 2;
  }
  c.tight = new Uint8Array(n); for (let t = 0; t < n; t++) { const x = t % w.w, y = (t / w.w) | 0, v = vEdge(w, x, y); if (fenced(t, x, y) || stiff(t) || c.walled[t] || c.walled[t + w.w] || c.walled[v] || c.walled[v + 1]) c.tight[t] = 1; }
  return c;
}
/** The edges round a building, those its front opens on and the others. */
export function wallsOf(w: World, b: Building): { front: number[]; rest: number[] } {
  const [fw, fd] = footprint(BUILDINGS[b.def], b.rot), front: number[] = [], rest: number[] = [];
  for (let x = b.x; x < b.x + fw; x++) { (b.rot === 2 ? front : rest).push(hEdge(w, x, b.y)); (b.rot === 0 ? front : rest).push(hEdge(w, x, b.y + fd)); }
  for (let y = b.y; y < b.y + fd; y++) { (b.rot === 1 ? front : rest).push(vEdge(w, b.x, y)); (b.rot === 3 ? front : rest).push(vEdge(w, b.x + fw, y)); }
  return { front, rest };
}
/** A shelter is entered from its front. If the front opens on a fence or a rock, animals squeeze in anywhere. */
function hangDoors(s: Sim, c: Land, b: Building): void {
  const w = s.state.world, { front, rest } = wallsOf(w, b);
  const usable = front.some(e => !w.barrier[e] && edgeTiles(w, e).every(t => t >= 0 && !(c.solid[t] & (HARD | ROCK | WATER))));
  if (usable) for (const e of rest) c.walled[e] = 1;
}

/** Rocks, sheds and ponds can cut a yard into pieces. Rather than let part of a herd starve in sight of its dinner, find the
 *  shortest way over whatever lies between and let animals use it. If only a shelter lies between, they go through that. Fences stay shut. */
function bridge(s: Sim, c: Land, tiles: readonly number[]): void {
  const w = s.state.world, mine = new Set(tiles), piece = new Map<number, number>(), sizes: number[] = [];
  const beside = (t: number, walls = true): number[] => { const x = t % w.w, y = (t / w.w) | 0, e = tileEdges(w, x, y), out: number[] = []; [t - w.w, t + 1, t + w.w, t - 1].forEach((q, i) => { if (mine.has(q) && !w.barrier[e[i]] && !(walls && c.walled[e[i]])) out.push(q); }); return out; };
  for (const t of tiles) {
    if (c.solid[t] || piece.has(t)) continue;
    const list = [t]; piece.set(t, sizes.length);
    for (const q of list) for (const r of beside(q)) if (!c.solid[r] && !piece.has(r)) { piece.set(r, sizes.length); list.push(r); }
    sizes.push(list.length);
  }
  const joined = new Set([sizes.indexOf(Math.max(...sizes))]);
  for (let through = false; joined.size < sizes.length;) {
    const from = new Map<number, number>(), list = tiles.filter(t => joined.has(piece.get(t) ?? -1));
    for (const t of list) from.set(t, -1);
    let hit = -1;
    for (let k = 0; k < list.length && hit < 0; k++) for (const r of beside(list[k], !through)) {
      if (from.has(r) || (!through && c.solid[r] & DEN)) continue;
      from.set(r, list[k]); list.push(r);
      if (!c.solid[r]) { hit = r; break; }
    }
    if (hit < 0) { if (through) return; through = true; continue; }
    joined.add(piece.get(hit)!);
    for (let t = hit, back = from.get(t)!; back >= 0; t = back, back = from.get(t)!) { c.walled[edgeBetween(w, t, back)] = 0; if (c.solid[back]) c.over[back] = 1; }
  }
}

/** What is in the way where, for telling the player about it (layout.ts). To read, not to keep or change. */
export const groundOf = (s: Sim): Pick<Land, 'solid' | 'walled' | 'over'> => land(s);

/** Flags that stop this species. Swimmers in a tank pass over everything. */
export const maskFor = (sp: SpeciesDef, tank: boolean) => (tank ? 0 : HARD | ROCK | DEN | (sp.water === 'swim' || sp.water === 'aquatic' ? 0 : WATER));
const open = (s: Sim, c: Land, t: number, mask: number, goal: number) => (c.solid[t] & mask) === 0 || c.over[t] === 1 || (goal !== 0 && (c.solid[t] & mask) === DEN && s.d.buildingAt[t] === goal);
export const wetAt = (s: Sim, t: number) => !!(land(s).solid[t] & WATER);
export const tileAt = (s: Sim, x: number, y: number) => {
  const w = s.state.world;
  return clamp(Math.floor(y), 0, w.h - 1) * w.w + clamp(Math.floor(x), 0, w.w - 1);
};
export const depthAt = (s: Sim, t: number) => land(s).depth[t];
/** Tiles of free ground all round the middle of a tile, before a fence, a big rock or a building is in the way. */
export const roomAt = (s: Sim, t: number) => land(s).elbow[t] + 0.5;
/** May an animal of this kind stand on the tile (shelters aside)? */
export const standable = (s: Sim, t: number, mask: number) => (land(s).solid[t] & mask) === 0;

/* ------------------------------------------------------------------ an exhibit as its animals know it */
export interface Fence { tile: number; dx: number; dy: number }  // direction the fence lies in
/** A flat-topped rock an animal can lie on: its middle, its top, and which way it is longest. */
export interface Bough { id: number; x: number; y: number; top: number; facing: number }
export interface Crag { id:number; tile: number; x: number; y: number; top: number; along: number }
export interface Region {
  sites: GroundSites;
  id: number; dry: number[]; wet: number[]; grass: number[];
  cover: number[];                      // tiles worth hiding on, best first
  shade: number[]; plants: number[]; shore: number[]; fence: Fence[];
  boughs: Bough[];
  dens: Building[]; toys: Building[]; crags: Crag[]; limbs: Crag[]; deepest: number; roomiest: number;   // the most free ground any tile has round it
}
const EDGE = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export function region(s: Sim, id: number): Region | null {
  const c = land(s), known = c.regions.get(id);
  if (known) return known;
  const ex = s.d.byId.exhibit(id), w = s.state.world;
  if (!ex) return null;
  const r: Region = { id, sites:new GroundSites(), dry: [], wet: [], grass: [], cover: [], shade: [], plants: [], shore: [], fence: [], dens: [], toys: [], crags: [], limbs: [], boughs: [], deepest: 0, roomiest: 0.5 };
  const seen = new Set<number>();
  for (const t of ex.tiles) {
    const x = t % w.w, y = (t / w.w) | 0, wet = (c.solid[t] & WATER) !== 0, clear = (c.solid[t] & (HARD | ROCK | DEN)) === 0;
    r.deepest = Math.max(r.deepest, c.depth[t]); r.roomiest = Math.max(r.roomiest, c.elbow[t] + 0.5);
    const b = s.d.buildingAt[t];
    if (b && !seen.has(b)) {
      seen.add(b);
      const at = s.d.byId.building(b);
      if (at && BUILDINGS[at.def].shelter) r.dens.push(at); else if (at && BUILDINGS[at.def].enrich) r.toys.push(at);
    }
    if (c.solid[t] & ROCK) for (const p of s.d.propsAt.get(t) ?? []) {
      const place=p.def==='basking_branch'?r.limbs:isLedgeStone(p.def)?r.crags:null;
      place?.push({ id:p.id, tile: t, x: p.x, y: p.y, top: PROPS[p.def].height * p.scale, along: -p.rot });
    }
    if (s.d.cover[t] >= 0.25 && (clear || (c.solid[t] & DEN))) r.cover.push(t);
    tileEdges(w, x, y).forEach((e, i) => { if (w.barrier[e] || x + EDGE[i][0] < 0 || y + EDGE[i][1] < 0 || x + EDGE[i][0] >= w.w || y + EDGE[i][1] >= w.h) r.fence.push({ tile: t, dx: EDGE[i][0], dy: EDGE[i][1] }); });
    if (!clear) continue;
    if (!b) r.sites.add(t,TERRAIN_IDS[w.terrain[t]],wet);
    if (wet) { r.wet.push(t); continue; }
    r.dry.push(t);
    if (GRASS[w.terrain[t]]) r.grass.push(t);
    let shade = 0, plant = false;
    for (const p of s.d.propsAt.get(t) ?? []) {
      const b = BOUGHS[p.def];
      if (b) {
        const x = p.x + GRIP * p.scale * Math.cos(p.rot), y = p.y - GRIP * p.scale * Math.sin(p.rot);
        const top = groundY(w, p.x, p.y) - .012 + b * p.scale - groundY(w, x, y);
        if (tileAt(s, x, y) === t && top > .25 && top < 3) r.boughs.push({ id: p.id, x, y, top, facing: Math.PI / 2 - p.rot });
      }
      shade = Math.max(shade, PROPS[p.def].shade); plant ||= PROPS[p.def].kind !== 'rock' && PROPS[p.def].kind !== 'garden'; }
    if (shade >= 0.5) r.shade.push(t);
    if (plant) r.plants.push(t);
    if (tileEdges(w, x, y).some((e, i) => !w.barrier[e] && x + EDGE[i][0] >= 0 && x + EDGE[i][0] < w.w && y + EDGE[i][1] >= 0 && y + EDGE[i][1] < w.h && WET[w.terrain[t + EDGE[i][0] + EDGE[i][1] * w.w]])) r.shore.push(t);
  }
  r.cover.sort((a, b) => s.d.cover[b] - s.d.cover[a] || a - b);
  c.regions.set(id, r);
  return r;
}

/* ------------------------------------------------------------------ routes */
const passable = (s: Sim, c: Land, e: number) => !s.state.world.barrier[e] && !c.walled[e];
/** Steps from every tile to the target. Blocked tiles get a distance too, so an animal that finds a barn on its head can walk out. */
function field(s: Sim, target: number, mask: number): Uint16Array {
  const c = land(s), key = target * 16 + mask, known = c.fields.get(key);
  if (known) return known;
  const w = s.state.world, n = w.w * w.h, goal = c.solid[target] & DEN ? s.d.buildingAt[target] : 0;
  // One 256 × 256 field is 128 KiB. Recycle the oldest buffer without
  // invalidating all the other routes when the 8 MiB budget is full.
  let f: Uint16Array;
  if (c.fields.size >= Math.min(MAX_FIELDS, Math.floor(4 * 1024 * 1024 / n))) {
    const [old, buffer] = c.fields.entries().next().value!;
    c.fields.delete(old);
    f = buffer;
  } else f = new Uint16Array(n);
  f.fill(FAR);
  let head = 0, tail = 0;
  f[target] = 0; queue[tail++] = target;
  const spread = (t: number, q: number, e: number, blocked: boolean) => {
    if (f[q] !== FAR || !passable(s, c, e) || open(s, c, q, mask, goal) === blocked) return;
    f[q] = f[t] + 1; queue[tail++] = q;
  };
  const flood = (blocked: boolean) => {
    while (head < tail) {
      const t = queue[head++], x = t % w.w, y = (t / w.w) | 0;
      if (y > 0) spread(t, t - w.w, hEdge(w, x, y), blocked);
      if (x < w.w - 1) spread(t, t + 1, vEdge(w, x + 1, y), blocked);
      if (y < w.h - 1) spread(t, t + w.w, hEdge(w, x, y + 1), blocked);
      if (x > 0) spread(t, t - 1, vEdge(w, x, y), blocked);
    }
  };
  flood(false);
  if (mask) { head = 0; flood(true); }
  c.fields.set(key, f);
  return f;
}
/** Walking distance in tiles, Infinity if there is no way. */
export function walkTo(s: Sim, from: number, target: number, mask: number): number {
  const d = field(s, target, mask)[from];
  return d === FAR ? Infinity : d;
}

/** Can it go straight from one point to the other? */
export function straight(s: Sim, x0: number, y0: number, x1: number, y1: number, mask: number, goal: number, ontoRoof=false): boolean {
  const c = land(s), w = s.state.world;
  let x = Math.floor(x0), y = Math.floor(y0);
  const ex = Math.floor(x1), ey = Math.floor(y1), dx = x1 - x0, dy = y1 - y0, sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const stepX = dx ? Math.abs(1 / dx) : Infinity, stepY = dy ? Math.abs(1 / dy) : Infinity;
  let nextX = dx ? (sx > 0 ? x + 1 - x0 : x0 - x) * stepX : Infinity, nextY = dy ? (sy > 0 ? y + 1 - y0 : y0 - y) * stepY : Infinity;
  for (let guard = 0; (x !== ex || y !== ey) && guard < 200; guard++) {
    let e: number;
    if (y === ey || (x !== ex && nextX < nextY)) { e = vEdge(w, sx > 0 ? x + 1 : x, y); x += sx; nextX += stepX; }
    else { e = hEdge(w, x, sy > 0 ? y + 1 : y); y += sy; nextY += stepY; }
    if(x<0||y<0||x>=w.w||y>=w.h)return false;
    const tile=y*w.w+x;
    // A jump onto a roof clears the wall of that particular shelter.
    // Exhibit fences and the walls of any other building still block it.
    if(!passable(s,c,e)&&!(ontoRoof&&goal&&s.d.buildingAt[tile]===goal&&!w.barrier[e]))return false;
    if(!open(s,c,tile,mask,goal))return false;
  }
  return true;
}

/** Next point to head for on the way to (tx,ty). False when there is no way there. */
const way = { x: 0, y: 0, bendX: 0, bendY: 0 };
function waypoint(s: Sim, a: Animal, tx: number, ty: number, mask: number): boolean {
  const c = land(s), w = s.state.world, target = tileAt(s, tx, ty), goal = c.solid[target] & DEN ? s.d.buildingAt[target] : 0;
  way.x = tx; way.y = ty; way.bendX = way.bendY = 0;
  if (straight(s, a.x, a.y, tx, ty, mask, goal)) return true;
  const f = field(s, target, mask);
  let t = tileAt(s, a.x, a.y);
  if (f[t] === FAR) return false;
  // Look a few tiles down the route and cut the corner as far as the way is clear.
  // In a narrow zigzag a long animal can rock between two diagonal shortcuts as it
  // turns. When very hungry, follow the flood one tile at a time around the bend.
  const ahead = a.plan === 'feed' && a.hunger < 28 ? 1 : 5;
  for (let k = 0; k < Math.max(2, ahead) && f[t] > 0; k++) {
    const x = t % w.w, y = (t / w.w) | 0, inside = open(s, c, t, mask, goal);
    let best = -1, d = f[t];
    // A long body pressed into a corner may straddle two tiles. Taking
    // the first equal route each tick can reverse its turn every time
    // it crosses the seam. Prefer the exit already closest to its feet.
    const nearest = ahead === 1 && k === 0;
    const offset = (q:number) => (q % w.w + .5 - a.x) ** 2 + (((q / w.w) | 0) + .5 - a.y) ** 2;
    const look = (q: number, e: number) => {
      if (f[q] > d || f[q] === d && !(nearest && best >= 0 && offset(q) < offset(best))) return;
      if (passable(s, c, e) && (!inside || open(s, c, q, mask, goal))) { d = f[q]; best = q; }
    };
    if (y > 0) look(t - w.w, hEdge(w, x, y));
    if (x < w.w - 1) look(t + 1, vEdge(w, x + 1, y));
    if (y < w.h - 1) look(t + w.w, hEdge(w, x, y + 1));
    if (x > 0) look(t - 1, vEdge(w, x, y));
    if (best < 0) return k > 0;
    const cx = (best % w.w) + 0.5, cy = ((best / w.w) | 0) + 0.5;
    // The centre follows the next tile. Let the head lead into the
    // turn one step earlier so a long nose can clear an outside fence.
    if (k === ahead) { way.bendX = cx - way.x; way.bendY = cy - way.y; break; }
    if (k > 0 && !straight(s, a.x, a.y, cx, cy, mask, goal)) break;
    way.x = cx; way.y = cy; t = best;
  }
  return true;
}

/** An animal joining a performance still has to get round the corners
 * of a tank. Use the same shortcuts as ordinary swimming. */
export function showWaypoint(s: Sim, a: Animal, x: number, y: number) {
  return waypoint(s, a, x, y, 0) ? { x: way.x, y: way.y } : null;
}

/* ------------------------------------------------------------------ one tick of movement */
export interface Gait {
  bend?:number;                         // lateral correction around a coral head
  mask: number; speed: number;          // tiles per tick
  stop: number;                         // close enough
  turn: number;                         // radians per tick
  glide: number;                        // share of speed kept through a sharp turn. Swimmers glide, walkers turn on the spot
  clear: number;                        // distance its middle likes to keep from a fence
  girth: number;                        // radius, for trees and rocks
  direct: boolean;                      // in a hurry, or keeping to a line
  body: Body;                           // the ground it covers as drawn
}
export const RIM = 0.07;                // nothing's middle ever gets closer to a barrier than this
// Neighbors, tree trunks and fences all push an animal off its line. Together they never push harder than it walks, or a herd round a
// food pile, or one elephant between two trees, would stand there until it starved.
const YIELD = 0.85, SHOVE = 0.45, EASE = 0.3;

// A greeting deliberately brings two muzzles together. The youngster
// approaches the mother head-on instead of steering around her.
const greeting=(a:Animal,b:Animal)=>a.plan==='family'&&b.plan==='family'&&
  a.familyWith===b.id&&b.familyWith===a.id&&(a.dam===b.id||b.dam===a.id)||
  // One sits down within reach of the other's hands.
  !!a.groomWith&&a.groomWith===b.id&&b.groomWith===a.id;

/** A long swimmer can enter a one-tile inlet nose first and then have
 * no room to turn for dinner. Back along the channel until there is room
 * for the turn. Test both banks, so a single wall still allows a normal turn. */
function backOut(s: Sim, a: Animal, g: Gait, dx: number, dy: number) {
  if (g.mask || a.act !== 'swim' || a.plan !== 'swim' || a.hunger >= 42) return false;
  const reach = Math.min(g.body.fore, g.body.aft) + AIR;
  if (reach <= .5) return false;
  const x = Math.cos(a.heading), y = Math.sin(a.heading);
  if (x * dx + y * dy >= -.25) return false;
  const alongX = Math.abs(x) > Math.abs(y);
  const ux = alongX ? Math.sign(x) : 0, uy = alongX ? 0 : Math.sign(y);
  // Near a stepped corner the nose and tail meet opposite banks on
  // different tiles. Check clearance for the whole turn, not just the centre.
  const clear = (u: number, v: number) => straight(s, a.x, a.y, a.x + ux*u - uy*v, a.y + uy*u + ux*v, 0, 0);
  const radius = reach + g.body.half * .55, corner = radius * .707;
  if (clear(0, radius) && clear(0, -radius) &&
      clear(corner, corner) && clear(corner, -corner) &&
      clear(-corner, corner) && clear(-corner, -corner)) return false;
  if (ux * dx + uy * dy >= 0 || !straight(s,a.x,a.y,a.x-ux*.5,a.y-uy*.5,0,0)) return false;
  a.heading += clamp(angDiff(a.heading, Math.atan2(uy, ux)), -g.turn, g.turn);
  const step = Math.min(.075, g.speed * .86);
  nudge(s, a, -ux * step, -uy * step, g, 0);
  keepIn(s, a, g);
  return true;
}

/** Move towards (tx,ty) by one tick. `was` is last tick's distance covered. Returns 'there', 'going' or 'lost'. */
export function advance(s: Sim, a: Animal, tx: number, ty: number, g: Gait, was: number, near: readonly Animal[], bodies: (b: Animal) => Body): 'there' | 'going' | 'lost' {
  const x0 = a.x, y0 = a.y, left = far2d(tx - x0, ty - y0);
  if (left <= g.stop) return 'there';
  if (!waypoint(s, a, tx, ty, g.mask)) return 'lost';
  let dx = way.x - x0, dy = way.y - y0;
  const len = far2d(dx, dy) || 1;
  dx /= len; dy /= len;
  if (backOut(s, a, g, dx, dy)) return 'going';
  // Lean away from whoever is in the way, and pass on one side instead of stopping nose to nose.
  let px = 0, py = 0; const nose = g.body.fore * 0.7, noseX = x0 + Math.cos(a.heading) * nose, noseY = y0 + Math.sin(a.heading) * nose;
  const wide = Math.max(g.body.fore, g.body.aft) + reachIn(near) + 0.5, wide2 = wide * wide; let alone = a.hunger >= 28;
  const raft = a.raft?.peer, display = a.displayWith, brood = a.brood;
  if (alone) for (const b of near) {
    const mx = x0 - b.x, my = y0 - b.y, m2 = mx * mx + my * my; if (m2 > wide2 || b === a) continue;
    if(greeting(a,b))continue;
    alone = false;
    // A displaying pair has coordinated targets. They still keep
    // physical separation below, but needn't yield the whole route.
    if(raft && raft===b.id && b.raft?.peer===a.id)continue;
    if(display && display===b.id && b.displayWith===a.id || brood && brood.mother===b.brood?.mother)continue;
    const o = bodies(b), far = g.body.fore + Math.max(o.fore, o.aft) + 0.5; if (m2 > far * far || apartInDepth(s, a, b, g.body, o)) continue;
    // What matters is the nearest part of the other one, seen from its own nose and shoulders.
    const c = Math.cos(b.heading), q = Math.sin(b.heading), reach = g.body.half + o.half + 0.3 + g.body.fore * 0.25;
    nearest(b, o, c, q, noseX, noseY); const nx = back.x, ny = back.y, nd = back.d; nearest(b, o, c, q, x0, y0);
    if (nd < back.d) { back.x = nx; back.y = ny; back.d = nd; }
    if (back.d >= reach) continue;
    const ox = back.x, oy = back.y, d = back.d || 0.01, push = (1 - d / reach) * 1.1, side = a.id < b.id ? 1 : -1;
    px += (ox / d) * push - (oy / d) * push * 0.5 * side; py += (oy / d) * push + (ox / d) * push * 0.5 * side;
  }
  const give = Math.min(1, YIELD / (far2d(px, py) || 1));
  dx += px * give; dy += py * give;
  // Nobody but a surveyor walks in a straight line.
  const amble = left > 1 && !g.direct ? 0.42 * Math.min(1, left - 1) * Math.sin(s.state.tick * 0.043 + a.id * 1.7) : 0;
  const corner = (way.bendX || way.bendY) && len < g.body.fore + 0.45;
  const lead = corner ? Math.min(2.2, g.body.fore / len) : 0;
  const off = angDiff(a.heading, Math.atan2(dy + way.bendY * lead, dx + way.bendX * lead) + (corner ? 0 : amble) + (g.bend??0));
  a.heading += clamp(off, -g.turn, g.turn);
  if (a.heading > Math.PI) a.heading -= Math.PI * 2; else if (a.heading < -Math.PI) a.heading += Math.PI * 2;
  // Do not stretch a timed dive or lure course, or slow aquarium swimmers.
  const stride = !g.mask || a.lure || a.plan==='dive' || a.plan==='riverbed' ? 1 : terrainPace(s.state.world,a,g.body,dx,dy);
  // Once hungry enough to squeeze past neighbors, a long body
  // approaching a meal side-on can orbit its seat faster
  // than it can turn. Use short steps for the last turn. Step / turn is
  // approximately the turning radius, which must fit inside the stop.
  const cruise=g.speed*stride;
  const floor=a.plan==='feed' && a.hunger<28 && left<.8
    ? Math.min(cruise*g.glide,g.stop*g.turn*.72) : cruise*g.glide;
  const want = Math.min(Math.max(floor,cruise*Math.cos(off)), 0.35 * left + 0.01);
  // Last tick's displacement also contains any shove from a neighbour
  // and clearance from rocks. A gallop can't carry those impulses forward
  // as extra speed, especially when turning back into the herd.
  const coast=a.act==='run'?Math.min(was-.05,g.speed*stride):was-.05;
  const pace = clamp(want, coast, was + Math.max(0.006, g.speed * 0.14));
  // At a bend take short side steps. Pointing straight down the first
  // leg instead would push the nose into a wall and stall at its foot.
  const side = corner ? 0.75 : 0;
  let nx = x0 + (Math.cos(a.heading) * (1 - side) + dx * side) * pace;
  let ny = y0 + (Math.sin(a.heading) * (1 - side) + dy * side) * pace;
  if (g.mask) {
    const w = s.state.world, fx = Math.floor(nx), fy = Math.floor(ny), { over, stem } = land(s);
    let bx = 0, by = 0;
    if (fx < 0 || fy < 0 || fx >= w.w || fy >= w.h || stem[fy * w.w + fx]) for (let y = fy - 1; y <= fy + 1; y++) for (let x = fx - 1; x <= fx + 1; x++) {
      const i = y * w.w + x, props = x < 0 || x >= w.w || y < 0 || y >= w.h || !(stem[i] & 1) || over[i] ? undefined : s.d.propsAt.get(i);
      if (props) for (const p of props) {
        const r = TRUNK[p.def];
        if (!r) continue;
        const ox = nx - p.x, oy = ny - p.y, reach = r + g.girth, d2 = ox * ox + oy * oy;
        if (d2 >= reach * reach) continue;
        // Slide round the trunk: out a little, and along whichever way it was already going.
        const d = Math.sqrt(d2) || 0.01, out = Math.min(0.05, reach - d), along = Math.cos(a.heading) * -oy + Math.sin(a.heading) * ox >= 0 ? 1 : -1;
        bx += (ox / d) * out - (oy / d) * out * 0.7 * along; by += (oy / d) * out + (ox / d) * out * 0.7 * along;
      }
    }
    const shove = Math.min(1, SHOVE * pace / (far2d(bx, by) || 1));
    nx += bx * shove; ny += by * shove;
  }
  // Coming in to its target it stops minding the fence, or a big animal could never reach food left near one.
  const goal = goalOf(s, tx, ty);
  const press = a.hunger < 28 ? 0 : a.hunger < 42 ? 0.4 : 1;     // a hungry one squeezes past, and a starving one minds nobody
  // Nor does a starving one keep its distance from walls. At the corner of a shelter only one step of two gets it anywhere, and leaning away from the fence
  // undid that step: it could stand there until it died.
  shift(s, a, nx, ny, g, g.clear * Math.min(1, left / (1 + g.clear)), goal, press ? EASE * pace : 0);
  // Its nose is at the fence, or against a neighbor it cannot get round, and what it came for is within reach of it: that is as close as it gets.
  // Rocks and neighbors never push harder than it walks, or two in a corner would hold each other there until they starved.
  const held = (a.plan === 'leave' ? 0 : keepIn(s, a, g, goal, g.turn, pace * SHOVE * press)) + (alone ? 0 : keepOff(s, a, g, near, bodies, goal, Math.min(0.05, tank(g) ? Math.max(0.03, pace * 0.6) : pace * 0.6) * press)), got = far2d(a.x - x0, a.y - y0);
  // A display needs a real position. The partner may still be a full
  // stride away or on the other side of the waterline.
  if(held<=pace*.3||got>=pace*.45||left>=g.body.fore+.75)return 'going';
  // The beach is the destination. Turning at the waterline or being
  // shouldered by a swimming neighbour does not count as hauling out.
  if(a.plan==='haul'&&(left>.42||wetAt(s,tileAt(s,a.x,a.y))))return 'going';
  if(a.plan==='dip'&&!wetAt(s,tileAt(s,a.x,a.y)))return 'going';
  if((a.plan==='fruit'||a.plan==='sticks'||a.plan==='dabble'||a.plan==='submerge')&&left>.28)return 'going';
  if(a.plan==='branch'&&left>.45)return 'going';
  if((a.familyWith||a.groomWith)&&left>.088)return 'going';
  if(a.displayWith){
    const feet=tileAt(s,a.x,a.y);
    if(left>.45||feet!==tileAt(s,tx,ty))return 'going';
  }
  return 'there';
}

/* ------------------------------------------------------------------ the whole body */
const tank = (g: { mask: number }) => g.mask === 0;
/** Air between the drawn body and whatever it must not touch. */
const AIR = 0.06;
/** The most a fence moves an animal in a tick, so that it steps back and does not jump. */
const HASTE = 0.085;
export { bodyOf, type Body };
/** The point of another animal's back nearest to (x, y): the way from it to (x, y), and how far that is. `c` and `q` are the cosine and sine of its heading. The answer is left in `back`: this runs for every pair of neighbors, every tick. */
const back = { x: 0, y: 0, d: 0 };
function nearest(b: Animal, o: Body, c: number, q: number, x: number, y: number, nose=.9): void {
  const dx = x - b.x, dy = y - b.y, t = clamp(dx * c + dy * q, -o.aft * 0.85, o.fore * nose), ex = dx - c * t, ey = dy - q * t; back.x = ex; back.y = ey; back.d = far2d(ex, ey);
}
/** The longest reach of anybody in a herd, grown up. Most neighbors are further off than that, and that is all there is to work out about them. */
type Herd = readonly Animal[] & { reach?: number };          // the list of a tick, with this written on it
function reachIn(near: Herd): number {
  if (near.reach === undefined) { let r = 0; for (const b of near) { const o = bodyOf(b.species, SPECIES[b.species].size); r = Math.max(r, o.fore, o.aft); } near.reach = r; }
  return near.reach;
}
/** One swims well above the other. */
function swimHeight(s:Sim,a:Animal,o:Body){
  if(a.plan!=='dive')return a.z;
  // Use the same phase as the rendered porpoising arc. A surface
  // swimmer should not shove a bird underneath it back onto the bank.
  const phase=diveAt(a,s.state.tick);
  return phase?(phase.air*.488-phase.under*.29)*(o.fore+o.aft):a.z;
}
function apartInDepth(s:Sim,a:Animal,b:Animal,p:Body,q:Body){
  if(a.plan==='dive'||b.plan==='dive'){
    return Math.abs(swimHeight(s,a,p)-swimHeight(s,b,q))>Math.max(.174,(p.half+q.half)*.87);
  }
  return Math.abs(a.z-b.z)>Math.max(.35,(p.half+q.half)*1.1);
}
/** Slide the animal by (dx, dy) without crossing anything. */
export function nudge(s: Sim, a: Animal, dx: number, dy: number, g: { mask: number }, goal: number): void { if (dx || dy) shift(s, a, a.x + dx, a.y + dy, g, 0, goal, 0); }
/** Nothing at all on the tiles a body lies over, so there is nothing to look at more closely. True most of the time. */
function clearRound(c: Land, w: World, a: Animal, p: Body, tank: boolean): boolean {
  const ch = Math.cos(a.heading), sh = Math.sin(a.heading), r = AIR + p.half, x0 = a.x - ch * p.aft, x1 = a.x + ch * p.fore, y0 = a.y - sh * p.aft, y1 = a.y + sh * p.fore;
  const west = Math.floor(Math.min(x0, x1) - r), east = Math.floor(Math.max(x0, x1) + r), north = Math.floor(Math.min(y0, y1) - r), south = Math.floor(Math.max(y0, y1) + r);
  if (west < 0 || north < 0 || east >= w.w || south >= w.h) return false;
  for (let y = north; y <= south; y++) for (let t = y * w.w + west, end = t + east - west; t <= end; t++) if (tank ? !c.depth[t] : c.tight[t]) return false;
  return true;
}
/** Bring the drawn body, nose to tail, back inside the fence and off big rocks and shelters. Fences are absolute. From the rest it is eased, or a large animal
 *  could be wedged between two boulders for good. When it is longer than the ground is wide it is turned to lie along it. Returns how far it had to be moved. */
export function keepIn(s: Sim, a: Animal, g: { mask: number; body: Body }, goal = 0, turn = 0.08, most = 0.05): number {
  const c = land(s), w = s.state.world, { fore, aft, half } = g.body, n = Math.max(2, Math.ceil((fore + aft) / 0.45)), tank = g.mask === 0; let moved = 0;
  if (clearRound(c, w, a, g.body, tank)) return 0;
  for (let pass = 0; pass < 3; pass++) {
    const cx = clamp(Math.floor(a.x), 0, w.w - 1), cy = clamp(Math.floor(a.y), 0, w.h - 1), home = cy * w.w + cx, den = c.solid[home] & DEN ? s.d.buildingAt[home] : goal, free = !tank && (c.solid[home] & (HARD | ROCK)) === 0 && !c.over[home];
    // How far it must go east, west, south and north. `hard` for fences, `soft` for what stands about.
    let he = 0, hw = 0, hs = 0, hn = 0, se = 0, sw = 0, ss = 0, sn = 0; const ch = Math.cos(a.heading), sh = Math.sin(a.heading);
    // The walls of a shelter only ease it over, or a long animal could not find its way out of the door again.
    const wall = (x: number, y: number, e: number) => x < 0 || y < 0 || x >= w.w || y >= w.h || w.barrier[e] !== 0, thing = (x: number, y: number, e: number) => { if (!tank && c.walled[e]) return true; if (!free) return false; const q = y * w.w + x, f = c.solid[q]; return ((f & (HARD | ROCK)) !== 0 || ((f & DEN) !== 0 && s.d.buildingAt[q] !== den)) && !c.over[q]; };
    for (let i = 0; i <= n; i++) {
      const t = -aft + ((fore + aft) * i) / n, r = AIR + half * (i === 0 ? 0.3 : i === n ? 0.55 : 1), px = a.x + ch * t, py = a.y + sh * t; let x = cx, y = cy; const ex = Math.floor(px), ey = Math.floor(py);
      // Walk from the middle of the animal to this point of its back, and stop at the first thing in the way.
      let stop = false; for (let guard = 0; (x !== ex || y !== ey) && guard < 24 && !stop; guard++) {
        const sx = ex > x ? 1 : -1, sy = ey > y ? 1 : -1, tx = x === ex ? Infinity : Math.abs((sx > 0 ? x + 1 : x) - a.x) / Math.max(1e-6, Math.abs(px - a.x)), ty = y === ey ? Infinity : Math.abs((sy > 0 ? y + 1 : y) - a.y) / Math.max(1e-6, Math.abs(py - a.y));
        if (tx < ty) { const e = vEdge(w, sx > 0 ? x + 1 : x, y), hard = wall(x + sx, y, e); if (hard || thing(x + sx, y, e)) { const d = sx > 0 ? px + r - (x + 1) : x - (px - r); if (sx > 0) hard ? (hw = Math.max(hw, d)) : (sw = Math.max(sw, d)); else hard ? (he = Math.max(he, d)) : (se = Math.max(se, d)); stop = true; } else x += sx; }
        else { const e = hEdge(w, x, sy > 0 ? y + 1 : y), hard = wall(x, y + sy, e); if (hard || thing(x, y + sy, e)) { const d = sy > 0 ? py + r - (y + 1) : y - (py - r); if (sy > 0) hard ? (hn = Math.max(hn, d)) : (sn = Math.max(sn, d)); else hard ? (hs = Math.max(hs, d)) : (ss = Math.max(ss, d)); stop = true; } else y += sy; }
      }
      if (stop) continue;
      const w1 = r - (px - x), e1 = r - (x + 1 - px), n1 = r - (py - y), s1 = r - (y + 1 - py);
      if (w1 > 0) wall(x - 1, y, vEdge(w, x, y)) ? (he = Math.max(he, w1)) : thing(x - 1, y, vEdge(w, x, y)) && (se = Math.max(se, w1));
      if (e1 > 0) wall(x + 1, y, vEdge(w, x + 1, y)) ? (hw = Math.max(hw, e1)) : thing(x + 1, y, vEdge(w, x + 1, y)) && (sw = Math.max(sw, e1));
      if (n1 > 0) wall(x, y - 1, hEdge(w, x, y)) ? (hs = Math.max(hs, n1)) : thing(x, y - 1, hEdge(w, x, y)) && (ss = Math.max(ss, n1));
      if (s1 > 0) wall(x, y + 1, hEdge(w, x, y + 1)) ? (hn = Math.max(hn, s1)) : thing(x, y + 1, hEdge(w, x, y + 1)) && (sn = Math.max(sn, s1));
    }
    const both = (p: number, m: number) => (p > 0 && m > 0 ? (p - m) / 2 : p - m), left = Math.max(0, HASTE - moved), soft = pass ? 0 : most, dx = clamp(both(he, hw), -left, left) + (he || hw ? 0 : clamp(both(se, sw), -soft, soft)), dy = clamp(both(hs, hn), -left, left) + (hs || hn ? 0 : clamp(both(ss, sn), -soft, soft)), hit = Math.abs(dx) + Math.abs(dy);
    if (hit < 1e-4 && !(he && hw) && !(hs && hn)) break;
    nudge(s, a, dx, dy, g, goal); moved += hit;
    // Turn along whatever it is up against: across a narrow place it has no choice, and elsewhere it looks as if it had thought of it.
    if (pass === 0) {
      const tightX = he > 0 && hw > 0, tightY = hs > 0 && hn > 0; if (tightX !== tightY) { const to = tightX ? (sh >= 0 ? Math.PI / 2 : -Math.PI / 2) : ch >= 0 ? 0 : Math.PI; a.heading += clamp(angDiff(a.heading, to), -0.12, 0.12); }
      else if (turn > 0 && !tightX) { const nose = (hw > 0 && ch > 0.35) || (he > 0 && ch < -0.35) ? 'x' : (hn > 0 && sh > 0.35) || (hs > 0 && sh < -0.35) ? 'y' : ''; if (nose) { const to = nose === 'x' ? (sh >= 0 ? Math.PI / 2 : -Math.PI / 2) : ch >= 0 ? 0 : Math.PI; a.heading += clamp(angDiff(a.heading, to), -turn * 0.5, turn * 0.5); } }
      if (a.heading > Math.PI) a.heading -= Math.PI * 2; else if (a.heading < -Math.PI) a.heading += Math.PI * 2;
    }
  }
  return moved;
}
/** Settled animals do not get up for one that brushes past. It goes round them. */
const PLANTED = new Set<Animal['act']>(['sleep', 'sit', 'hide', 'drink', 'fish']);
/** Step out of any neighbor. Both give way by half, unless the other lies down. Returns how far it was moved. */
export function keepOff(s: Sim, a: Animal, g: { mask: number; body: Body }, near: readonly Animal[], bodies: (b: Animal) => Body, goal = 0, limit = 0.06): number {
  const x0 = a.x, y0 = a.y, p = g.body, c = Math.cos(a.heading), q = Math.sin(a.heading), longest = Math.max(p.fore * 0.88, p.aft * 0.8); let dx = 0, dy = 0;
  const wide = Math.max(p.fore, p.aft) + reachIn(near) + 0.1, wide2 = wide * wide;
  for (const b of near) {
    const mx = x0 - b.x, my = y0 - b.y, m2 = mx * mx + my * my; if (m2 > wide2 || b === a || b.exhibit !== a.exhibit) continue;
    if(greeting(a,b)&&m2>(p.half+bodies(b).half)**2)continue;
    const o = bodies(b), far = Math.max(p.fore, p.aft) + Math.max(o.fore, o.aft) + 0.1; if (m2 > far * far || apartInDepth(s, a, b, p, o)) continue;
    // Muzzles meet over the tray. Give the neck less width here while
    // continuing to separate shoulders, hips and tails.
    const share=a.plan==='feed'&&b.plan==='feed'&&a.act==='eat'&&b.act==='eat';
    const bc=Math.cos(b.heading),bq=Math.sin(b.heading),touch=(p.half+o.half)*(share?.845:.9)+.02;
    nearest(b,o,bc,bq,x0,y0,share?.7:.9);
    if (back.d - longest >= touch) continue;             // no part of its own back can be that much nearer than its middle
    let kx = back.x, ky = back.y, kd = back.d; for (let i = 0; i < 4; i++) { const t = i === 0 ? p.fore * 0.45 : i === 1 ? p.fore * (share?.7:.88) : i === 2 ? -p.aft * 0.4 : -p.aft * 0.8; nearest(b, o, bc, bq, x0 + c * t, y0 + q * t,share?.7:.9); if (back.d < kd) { kx = back.x; ky = back.y; kd = back.d; } }
    const deep = touch - kd; if (deep <= 0) continue;
    // Right on top of one another there is no way out to see, so each has one of its own.
    const ux = kd > 0.02 ? kx / kd : Math.cos(a.id * 2.4), uy = kd > 0.02 ? ky / kd : Math.sin(a.id * 2.4), mine = PLANTED.has(b.act) && !PLANTED.has(a.act) ? 1 : PLANTED.has(a.act) && !PLANTED.has(b.act) ? 0.12 : 0.5; dx += ux * deep * mine; dy += uy * deep * mine;
  }
  const l = far2d(dx, dy); if (l < 1e-3) return 0; const most = Math.min(limit, l) / l; nudge(s, a, dx * most, dy * most, g, goal); return l * most;
}
/** Would the body lie clear of fences, rocks and buildings here, turned this way? */
export function fits(s: Sim, x: number, y: number, heading: number, body: Body): boolean {
  const c = land(s), w = s.state.world, tx = Math.floor(x), ty = Math.floor(y); if (tx < 0 || ty < 0 || tx >= w.w || ty >= w.h) return false;
  for (const [t, r] of [[body.fore, 0.5], [-body.aft, 0.3], [body.fore * 0.5, 1], [-body.aft * 0.5, 1]]) for (const q of [-1, 1]) {
    const px = x + Math.cos(heading) * t - Math.sin(heading) * q * body.half * r, py = y + Math.sin(heading) * t + Math.cos(heading) * q * body.half * r; if (!straight(s, x, y, px, py, HARD | ROCK | DEN, 0)) return false;
  }
  return (c.solid[ty * w.w + tx] & (HARD | ROCK | DEN)) === 0;
}
export const TRUNK = Object.fromEntries(Object.values(PROPS).map(p => [p.id, p.kind === 'rock' ? (p.size === 2 ? 0.45 : 0.2) : p.kind === 'tree' ? (p.id === 'baobab' ? 0.34 : p.size === 2 ? 0.16 : 0.09) : 0]));
const goalOf = (s: Sim, tx: number, ty: number) => { const t = tileAt(s, tx, ty); return land(s).solid[t] & DEN ? s.d.buildingAt[t] : 0; };

/** Put an animal at (nx,ny), or as near as the walls allow. The only place that changes x and y, one axis at a time, so no barrier is ever crossed. */
function shift(s: Sim, a: Animal, nx: number, ny: number, g: { mask: number }, clear: number, goal: number, most: number): void {
  const c = land(s), w = s.state.world;
  let cx = clamp(Math.floor(a.x), 0, w.w - 1), cy = clamp(Math.floor(a.y), 0, w.h - 1);
  const inside = open(s, c, cy * w.w + cx, g.mask, goal);
  const wall = (x: number, y: number, e: number) => x < 0 || y < 0 || x >= w.w || y >= w.h || !passable(s, c, e);
  const shut = (x: number, y: number, e: number) => wall(x, y, e) || (inside && !open(s, c, y * w.w + x, g.mask, goal));
  // Ease away from fences. A long animal keeps its middle well in, so its nose does not go through the mesh.
  const room = (dx: number, dy: number, at: number) => {
    for (let k = 0; k < 2; k++) {
      const x = cx + dx * k, y = cy + dy * k, qx = x + dx, qy = y + dy;
      if (x < 0 || y < 0 || x >= w.w || y >= w.h) return at + k - 1;
      const e = dx ? vEdge(w, dx > 0 ? x + 1 : x, y) : hEdge(w, x, dy > 0 ? y + 1 : y);
      if (k === 0 ? shut(qx, qy, e) : wall(qx, qy, e)) return at + k;
    }
    return Infinity;
  };
  const ease = (d: number, limit: number) => (d < limit ? Math.min(0.03, most, (limit - d) * 0.12) : 0);
  if (clear > 0 && most > 0) {
    const west = room(-1, 0, nx - cx), east = room(1, 0, cx + 1 - nx), north = room(0, -1, ny - cy), south = room(0, 1, cy + 1 - ny);
    const wide = Math.min(clear, (west + east) / 2), tall = Math.min(clear, (north + south) / 2);
    nx += ease(west, wide) - ease(east, wide);
    ny += ease(north, tall) - ease(south, tall);
  }
  const ix = Math.floor(nx);
  if (ix !== cx) { const to = ix > cx ? cx + 1 : cx - 1; if (shut(to, cy, vEdge(w, Math.max(to, cx), cy))) nx = to > cx ? cx + 1 - RIM : cx + RIM; else cx = to; }
  const iy = Math.floor(ny);
  if (iy !== cy) { const to = iy > cy ? cy + 1 : cy - 1; if (shut(cx, to, hEdge(w, cx, Math.max(to, cy)))) ny = to > cy ? cy + 1 - RIM : cy + RIM; else cy = to; }
  // Never within a hand's breadth of a barrier, whichever tile it ended on.
  if (wall(cx - 1, cy, vEdge(w, cx, cy))) nx = Math.max(nx, cx + RIM);
  if (wall(cx + 1, cy, vEdge(w, cx + 1, cy))) nx = Math.min(nx, cx + 1 - RIM);
  if (wall(cx, cy - 1, hEdge(w, cx, cy))) ny = Math.max(ny, cy + RIM);
  if (wall(cx, cy + 1, hEdge(w, cx, cy + 1))) ny = Math.min(ny, cy + 1 - RIM);
  a.x = nx; a.y = ny;
}
/** Turn on the spot towards a point. */
export function face(a: Animal, x: number, y: number, turn: number): void {
  const dx = x - a.x, dy = y - a.y;
  if (dx * dx + dy * dy < 0.0025) return;
  a.heading += clamp(angDiff(a.heading, Math.atan2(dy, dx)), -turn, turn);
}
