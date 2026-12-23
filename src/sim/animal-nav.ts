// How animals get about: which tiles they may use, where things are in their exhibit, and one tick of walking or swimming.
// Nothing here remembers individual animals. Routes are distance fields towards a target tile, shared and recomputed when
// something is built, so a loaded game moves exactly as it would have.
import type { Sim, Animal, Building, SpeciesDef } from '../core/types.ts';
import { TERRAIN, TERRAIN_IDS, PROPS, BUILDINGS } from '../content/index.ts';
import { angDiff, clamp, edgeBetween, edgeTiles, footprint, hEdge, tileEdges, vEdge } from '../core/grid.ts';
import { buildStamp, perSim } from './animal-memory.ts';

/* ------------------------------------------------------------------ what blocks what */
export const HARD = 1, WATER = 2, ROCK = 4, DEN = 8;
const WET = TERRAIN_IDS.map(t => !!TERRAIN[t].water);
const GRASS = TERRAIN_IDS.map(t => t === 'lawn' || t === 'savanna' || t === 'prairie' || t === 'woodland' || t === 'taiga' || t === 'jungle' || t === 'mud');
/** Buildings an animal can go into. Everything else it walks round. */
const enterable = (b: Building) => !!BUILDINGS[b.def].shelter || b.def === 'hide_box' || b.def === 'climbing_frame';
const flatOnGround = (b: Building) => b.def === 'mud_wallow' || BUILDINGS[b.def].onPath;

interface Land {
  stamp: number;
  solid: Uint8Array;                    // per tile, the flags above
  walled: Uint8Array;                   // per edge, 1 where a shelter has a wall and not a door
  depth: Uint8Array;                    // per tile, steps to the nearest barrier
  over: Uint8Array;                     // per tile, 1 where animals scramble over a rock or wade, because there is no other way across
  fields: Map<number, Uint16Array>;
  regions: Map<number, Region>;
}
const FAR = 65535, MAX_FIELDS = 240;
const landCache = perSim<Land>(() => ({ stamp: -1, solid: new Uint8Array(0), walled: new Uint8Array(0), depth: new Uint8Array(0), over: new Uint8Array(0), fields: new Map(), regions: new Map() }));
let queue = new Int32Array(0);

function land(s: Sim): Land {
  const c = landCache(s), stamp = buildStamp(s);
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
    for (let y = b.y; y < b.y + fd; y++) for (let x = b.x; x < b.x + fw; x++) c.solid[y * w.w + x] |= enterable(b) ? DEN : HARD;
  }
  for (const b of s.state.buildings) if (BUILDINGS[b.def].shelter) hangDoors(s, c, b);
  for (const e of s.state.exhibits) bridge(s, c, e.tiles);
  let head = 0, tail = 0;
  for (let t = 0; t < n; t++) {
    const x = t % w.w, y = (t / w.w) | 0;
    if (x === 0 || y === 0 || x === w.w - 1 || y === w.h - 1 || w.barrier[t] || w.barrier[t + w.w] || w.barrier[vEdge(w, x, y)] || w.barrier[vEdge(w, x + 1, y)]) { c.depth[t] = 0; queue[tail++] = t; }
  }
  while (head < tail) {
    const t = queue[head++], d = c.depth[t] + 1, next = (q: number) => { if (c.depth[q] > d) { c.depth[q] = d; queue[tail++] = q; } }, x = t % w.w;
    if (t >= w.w) next(t - w.w);
    if (t < n - w.w) next(t + w.w);
    if (x > 0) next(t - 1);
    if (x < w.w - 1) next(t + 1);
  }
  return c;
}
/** A shelter is entered from its front. If the front opens on a fence or a rock, animals squeeze in anywhere. */
function hangDoors(s: Sim, c: Land, b: Building): void {
  const w = s.state.world, [fw, fd] = footprint(BUILDINGS[b.def], b.rot), front: number[] = [], rest: number[] = [];
  for (let x = b.x; x < b.x + fw; x++) { (b.rot === 2 ? front : rest).push(hEdge(w, x, b.y)); (b.rot === 0 ? front : rest).push(hEdge(w, x, b.y + fd)); }
  for (let y = b.y; y < b.y + fd; y++) { (b.rot === 1 ? front : rest).push(vEdge(w, b.x, y)); (b.rot === 3 ? front : rest).push(vEdge(w, b.x + fw, y)); }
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

/** Flags that stop this species. Swimmers in a tank pass over everything. */
export const maskFor = (sp: SpeciesDef, tank: boolean) => (tank ? 0 : HARD | ROCK | DEN | (sp.water === 'swim' || sp.water === 'aquatic' ? 0 : WATER));
const open = (s: Sim, c: Land, t: number, mask: number, goal: number) => (c.solid[t] & mask) === 0 || c.over[t] === 1 || (goal !== 0 && (c.solid[t] & mask) === DEN && s.d.buildingAt[t] === goal);
export const wetAt = (s: Sim, t: number) => WET[s.state.world.terrain[t]];
export const tileAt = (s: Sim, x: number, y: number) => {
  const w = s.state.world;
  return clamp(Math.floor(y), 0, w.h - 1) * w.w + clamp(Math.floor(x), 0, w.w - 1);
};
export const depthAt = (s: Sim, t: number) => land(s).depth[t];
/** May an animal of this kind stand on the tile (shelters aside)? */
export const standable = (s: Sim, t: number, mask: number) => (land(s).solid[t] & mask) === 0;

/* ------------------------------------------------------------------ an exhibit as its animals know it */
export interface Fence { tile: number; dx: number; dy: number }  // direction the fence lies in
export interface Region {
  id: number; dry: number[]; wet: number[]; grass: number[];
  cover: number[];                      // tiles worth hiding on, best first
  shade: number[]; plants: number[]; shore: number[]; fence: Fence[];
  dens: Building[]; toys: Building[]; deepest: number;
}
const EDGE = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export function region(s: Sim, id: number): Region | null {
  const c = land(s), known = c.regions.get(id);
  if (known) return known;
  const ex = s.d.byId.exhibit(id), w = s.state.world;
  if (!ex) return null;
  const r: Region = { id, dry: [], wet: [], grass: [], cover: [], shade: [], plants: [], shore: [], fence: [], dens: [], toys: [], deepest: 0 };
  const seen = new Set<number>();
  for (const t of ex.tiles) {
    const x = t % w.w, y = (t / w.w) | 0, wet = (c.solid[t] & WATER) !== 0, clear = (c.solid[t] & (HARD | ROCK | DEN)) === 0;
    r.deepest = Math.max(r.deepest, c.depth[t]);
    const b = s.d.buildingAt[t];
    if (b && !seen.has(b)) {
      seen.add(b);
      const at = s.d.byId.building(b);
      if (at && BUILDINGS[at.def].shelter) r.dens.push(at); else if (at && BUILDINGS[at.def].enrich) r.toys.push(at);
    }
    if (s.d.cover[t] >= 0.25 && (clear || (c.solid[t] & DEN))) r.cover.push(t);
    tileEdges(w, x, y).forEach((e, i) => { if (w.barrier[e] || x + EDGE[i][0] < 0 || y + EDGE[i][1] < 0 || x + EDGE[i][0] >= w.w || y + EDGE[i][1] >= w.h) r.fence.push({ tile: t, dx: EDGE[i][0], dy: EDGE[i][1] }); });
    if (!clear) continue;
    if (wet) { r.wet.push(t); continue; }
    r.dry.push(t);
    if (GRASS[w.terrain[t]]) r.grass.push(t);
    let shade = 0, plant = false;
    for (const p of s.d.propsAt.get(t) ?? []) { shade = Math.max(shade, PROPS[p.def].shade); plant ||= PROPS[p.def].kind !== 'rock' && PROPS[p.def].kind !== 'garden'; }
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
  if (c.fields.size >= MAX_FIELDS) c.fields.clear();
  const w = s.state.world, n = w.w * w.h, f = new Uint16Array(n).fill(FAR), goal = c.solid[target] & DEN ? s.d.buildingAt[target] : 0;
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
export function straight(s: Sim, x0: number, y0: number, x1: number, y1: number, mask: number, goal: number): boolean {
  const c = land(s), w = s.state.world;
  let x = Math.floor(x0), y = Math.floor(y0);
  const ex = Math.floor(x1), ey = Math.floor(y1), dx = x1 - x0, dy = y1 - y0, sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const stepX = dx ? Math.abs(1 / dx) : Infinity, stepY = dy ? Math.abs(1 / dy) : Infinity;
  let nextX = dx ? (sx > 0 ? x + 1 - x0 : x0 - x) * stepX : Infinity, nextY = dy ? (sy > 0 ? y + 1 - y0 : y0 - y) * stepY : Infinity;
  for (let guard = 0; (x !== ex || y !== ey) && guard < 200; guard++) {
    let e: number;
    if (y === ey || (x !== ex && nextX < nextY)) { e = vEdge(w, sx > 0 ? x + 1 : x, y); x += sx; nextX += stepX; }
    else { e = hEdge(w, x, sy > 0 ? y + 1 : y); y += sy; nextY += stepY; }
    if (x < 0 || y < 0 || x >= w.w || y >= w.h || !passable(s, c, e) || !open(s, c, y * w.w + x, mask, goal)) return false;
  }
  return true;
}

/** Next point to head for on the way to (tx,ty). False when there is no way there. */
const way = { x: 0, y: 0 };
function waypoint(s: Sim, a: Animal, tx: number, ty: number, mask: number): boolean {
  const c = land(s), w = s.state.world, target = tileAt(s, tx, ty), goal = c.solid[target] & DEN ? s.d.buildingAt[target] : 0;
  way.x = tx; way.y = ty;
  if (straight(s, a.x, a.y, tx, ty, mask, goal)) return true;
  const f = field(s, target, mask);
  let t = tileAt(s, a.x, a.y);
  if (f[t] === FAR) return false;
  // Look a few tiles down the route and cut the corner as far as the way is clear.
  for (let k = 0; k < 5 && f[t] > 0; k++) {
    const x = t % w.w, y = (t / w.w) | 0, inside = open(s, c, t, mask, goal);
    let best = -1, d = f[t];
    const look = (q: number, e: number) => { if (f[q] < d && passable(s, c, e) && (!inside || open(s, c, q, mask, goal))) { d = f[q]; best = q; } };
    if (y > 0) look(t - w.w, hEdge(w, x, y));
    if (x < w.w - 1) look(t + 1, vEdge(w, x + 1, y));
    if (y < w.h - 1) look(t + w.w, hEdge(w, x, y + 1));
    if (x > 0) look(t - 1, vEdge(w, x, y));
    if (best < 0) return k > 0;
    const cx = (best % w.w) + 0.5, cy = ((best / w.w) | 0) + 0.5;
    if (k > 0 && !straight(s, a.x, a.y, cx, cy, mask, goal)) break;
    way.x = cx; way.y = cy; t = best;
  }
  return true;
}

/* ------------------------------------------------------------------ one tick of movement */
export interface Gait {
  mask: number; speed: number;          // tiles per tick
  stop: number;                         // close enough
  turn: number;                         // radians per tick
  glide: number;                        // share of speed kept through a sharp turn. Swimmers glide, walkers turn on the spot
  clear: number;                        // distance its middle likes to keep from a fence
  girth: number;                        // radius, for trees and rocks
  direct: boolean;                      // in a hurry, or keeping to a line
}
export const RIM = 0.07;                // nothing's middle ever gets closer to a barrier than this
// Neighbors, tree trunks and fences all push an animal off its line. Together they never push harder than it walks, or a herd round a
// food pile, or one elephant between two trees, would stand there until it starved.
const YIELD = 0.85, SHOVE = 0.45, EASE = 0.3;

/** Move towards (tx,ty) by one tick. `was` is last tick's distance covered. Returns 'there', 'going' or 'lost'. */
export function advance(s: Sim, a: Animal, tx: number, ty: number, g: Gait, was: number, near: readonly Animal[], sizes: (b: Animal) => number): 'there' | 'going' | 'lost' {
  const left = Math.hypot(tx - a.x, ty - a.y);
  if (left <= g.stop) return 'there';
  if (!waypoint(s, a, tx, ty, g.mask)) return 'lost';
  let dx = way.x - a.x, dy = way.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  // Lean away from whoever is in the way, and pass on one side instead of stopping nose to nose.
  let px = 0, py = 0;
  for (const b of near) {
    if (b === a) continue;
    const ox = a.x - b.x, oy = a.y - b.y, reach = (g.girth + sizes(b)) * 1.5 + 0.12, d2 = ox * ox + oy * oy;
    if (d2 >= reach * reach || Math.abs(a.z - b.z) > 0.7) continue;
    const d = Math.sqrt(d2) || 0.01, push = (1 - d / reach) * 1.1, side = a.id < b.id ? 1 : -1;
    px += (ox / d) * push - (oy / d) * push * 0.5 * side; py += (oy / d) * push + (ox / d) * push * 0.5 * side;
  }
  const press = Math.min(1, YIELD / (Math.hypot(px, py) || 1));
  dx += px * press; dy += py * press;
  // Nobody but a surveyor walks in a straight line.
  const amble = left > 1 && !g.direct ? 0.42 * Math.min(1, left - 1) * Math.sin(s.state.tick * 0.043 + a.id * 1.7) : 0;
  const off = angDiff(a.heading, Math.atan2(dy, dx) + amble);
  a.heading += clamp(off, -g.turn, g.turn);
  if (a.heading > Math.PI) a.heading -= Math.PI * 2; else if (a.heading < -Math.PI) a.heading += Math.PI * 2;
  const facing = Math.cos(off), want = Math.min(g.speed * Math.max(g.glide, facing), 0.35 * left + 0.01);
  const pace = clamp(want, was - 0.05, was + Math.max(0.006, g.speed * 0.14));
  let nx = a.x + Math.cos(a.heading) * pace, ny = a.y + Math.sin(a.heading) * pace;
  if (g.mask) {
    const w = s.state.world, fx = Math.floor(nx), fy = Math.floor(ny), over = land(s).over;
    let bx = 0, by = 0;
    for (let y = fy - 1; y <= fy + 1; y++) for (let x = fx - 1; x <= fx + 1; x++) {
      const props = x < 0 || x >= w.w || over[y * w.w + x] ? undefined : s.d.propsAt.get(y * w.w + x);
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
    const shove = Math.min(1, SHOVE * pace / (Math.hypot(bx, by) || 1));
    nx += bx * shove; ny += by * shove;
  }
  // Coming in to its target it stops minding the fence, or a big animal could never reach food left near one.
  shift(s, a, nx, ny, g, g.clear * Math.min(1, left / (1 + g.clear)), goalOf(s, tx, ty), EASE * pace);
  return 'going';
}
const TRUNK = Object.fromEntries(Object.values(PROPS).map(p => [p.id, p.kind === 'rock' ? (p.size === 2 ? 0.45 : 0.2) : p.kind === 'tree' ? (p.id === 'baobab' ? 0.34 : p.size === 2 ? 0.16 : 0.09) : 0]));
const goalOf = (s: Sim, tx: number, ty: number) => { const t = tileAt(s, tx, ty); return land(s).solid[t] & DEN ? s.d.buildingAt[t] : 0; };

/** Put an animal at (nx,ny), or as near as the walls allow. The only place that changes x and y, one axis at a time, so no barrier is ever crossed. */
function shift(s: Sim, a: Animal, nx: number, ny: number, g: Gait, clear: number, goal: number, most: number): void {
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
  const west = room(-1, 0, nx - cx), east = room(1, 0, cx + 1 - nx), north = room(0, -1, ny - cy), south = room(0, 1, cy + 1 - ny);
  const wide = Math.min(clear, (west + east) / 2), tall = Math.min(clear, (north + south) / 2);
  nx += ease(west, wide) - ease(east, wide);
  ny += ease(north, tall) - ease(south, tall);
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
