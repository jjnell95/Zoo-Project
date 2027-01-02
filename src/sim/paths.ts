import { screenedHut } from '../content/buildings.ts';
import { galleryAt, galleryEnds, galleryStride, galleryTiles } from '../core/gallery.ts';
// Walking on paths: one breadth-first distance field per destination, kept until the ground under it changes.
import { links, travelField, type Links } from './transport.ts';
import type { Sim, BarrierDef, Building, Exhibit, TransitLine } from '../core/types.ts';
import { BARRIERS, BUILDINGS, BARRIER_IDS, SPECIES, PROPS } from '../content/index.ts';
import { DIRS, dist, edgeTiles, footprint, frontTile, idx, inside, tileEdges, tx, ty, vertexLevel } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { plannedSpecies } from './adoption.ts';
import { carries, cast, line, SIGHT } from './exposure.ts';

/** Distance in a field to somewhere there is no way to. */
export const FAR = 0xffff;
// Keep the old capacity through 128 × 128 and cap larger maps at 16 MiB.
const MAX_FIELDS = 384, FIELD_WORDS = 8 * 1024 * 1024;
const MAX_STEP = 2;            // levels between neighbouring tile centres
const VIEW_RANGE = 3;          // tiles between a visitor and the nearest exhibit tile
const MAX_SPOTS = 28;

const DEFS: (BarrierDef | null)[] = [null, ...BARRIER_IDS.map(id => BARRIERS[id])];
/** Barrier definition for a value of world.barrier, or null. */
export const barrierDef = (v: number): BarrierDef | null => DEFS[v] ?? null;

/** A place to stand and watch one exhibit. `via` is a viewing blind or overlook deck entered from this tile, or 0.
 *  `plain` is the quality from the path itself, which is what is left when the lookout is closed.
 *  `sum` is how much shows from the path. `x,y` is where to stand inside the lookout, or the middle of the tile. */
export interface ViewSpot { tile: number; quality: number; plain: number; sum: number; x: number; y: number; lookX: number; lookY: number; via: number }

interface Cache {
  terrain: number; paths: number; barriers: number; buildings: number;   // versions this was built from
  open: Uint8Array;                          // per tile, bit d set when a walker can step in DIRS[d], and FOOTING where one can stand at all
  fields: Map<number, Uint16Array>;          // by target tile, oldest use first
  views: Map<number, View>; stamp: number;   // spots, and a count of everything built when they were last checked
  queue: Int32Array;
  lines?: TransitLine[]; rides: Links;
  rev: number;
}
interface View { stamp: number; sign: number; spots: ViewSpot[]; all: ViewSpot[] }
const caches = new WeakMap<Sim, Cache>();
const FOOTING = 16;            // so that a lone paving stone, with nowhere to step from it, still counts as a change

/** Mean level of the four corners: how high you stand in the middle of a tile. */
export const tileLevel = (s: Sim, x: number, y: number) => {
  const w = s.state.world;
  return (vertexLevel(w, x, y) + vertexLevel(w, x + 1, y) + vertexLevel(w, x, y + 1) + vertexLevel(w, x + 1, y + 1)) / 4;
};
/** A path tile nobody has built on. Benches and other onPath furniture do not count as building on it. */
export function walkable(s: Sim, tile: number): boolean {
  return tile >= 0 && (!!s.state.world.path[tile] || !!galleryAt(s,tile)) && unbuilt(s, tile);
}
/** Nothing solid stands there, so a path on it can be walked on. */
function unbuilt(s: Sim, tile: number): boolean {
  const b = s.d.buildingAt[tile];
  if (!b) return true;
  const own = s.d.byId.building(b);
  return !own || !!BUILDINGS[own.def].onPath;
}

/** The tile next door in DIRS[d], or -1 where the map ends, a fence stands or the bank is too steep. Whether there is a path to step on is another question. */
export function nextDoor(s: Sim, x: number, y: number, d: number): number {
  const w = s.state.world, nx = x + DIRS[d][0], ny = y + DIRS[d][1];
  if(!inside(w,nx,ny)||Math.abs(tileLevel(s,nx,ny)-tileLevel(s,x,y))>MAX_STEP)return -1;
  const a=idx(w,x,y),b=idx(w,nx,ny);
  // The sheltering glass remains intact for the inhabitants. A person
  // can pass through a tank wall only along the axis of the tube.
  const here=galleryAt(s,a),there=galleryAt(s,b);
  if(here||there){
    const span=Math.abs(b-a);
    if(here&&galleryStride(w.w,here)!==span||there&&galleryStride(w.w,there)!==span)return -1;
    if(!here&&s.d.exhibitAt[a]||!there&&s.d.exhibitAt[b])return -1;
    if(here&&there&&here!==there&&tileLevel(s,nx,ny)!==tileLevel(s,x,y))return -1;
    return b;
  }
  return w.barrier[tileEdges(w,x,y)[d]]?-1:b;
}

function rebuild(s: Sim, open: Uint8Array): void {
  const w = s.state.world;
  open.fill(0);
  for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) {
    const i = y * w.w + x;
    if (!walkable(s, i)) continue;
    open[i] |= FOOTING;
    // East and south only: the relation is symmetric, so each pair is tested once.
    for (const d of [1, 2] as const) {
      const j = nextDoor(s, x, y, d);
      if (!walkable(s, j)) continue;
      open[i] |= 1 << d; open[j] |= 1 << (d ^ 2);
    }
  }
}

function cache(s: Sim): Cache {
  const v = s.d.versions, w = s.state.world, n = w.path.length;
  let c = caches.get(s);
  if (c && c.lines===s.state.transport && c.paths === v.paths && c.barriers === v.barriers && c.buildings === v.buildings && c.terrain === v.terrain && c.open.length === n) return c;
  const fresh = new Uint8Array(n);
  rebuild(s, fresh);
  if (!c || c.open.length !== n) {
    c = {
      terrain: v.terrain, paths: v.paths, barriers: v.barriers, buildings: v.buildings, open: fresh, fields: new Map(), queue: new Int32Array(n), rev: (c?.rev ?? 0) + 1,
      views: new Map(), stamp: 0, lines:s.state.transport, rides:links(s),
    };
    caches.set(s, c);
    return c;
  }
  c.terrain = v.terrain; c.paths = v.paths; c.barriers = v.barriers; c.buildings = v.buildings;
  // Painting grass or placing a bench bumps a version without changing where anyone can walk. Keep the fields then.
  let same = c.lines===s.state.transport;
  for (let i = 0; i < n; i++) if (fresh[i] !== c.open[i]) { same = false; break; }
  if (!same) { c.open = fresh; c.lines=s.state.transport; c.rides=links(s); c.fields.clear(); c.rev++; }
  return c;
}

/** Changes whenever the walkable network does. */
export const pathRevision = (s: Sim): number => cache(s).rev;

export const transfer=(s:Sim,a:number,b:number)=>cache(s).rides.get(a)?.find(r=>r.tile===b);

/** Can a guest step from a to b? They must be orthogonal neighbours. */
export function stepOpen(s: Sim, a: number, b: number): boolean {
  if (a < 0 || b < 0) return false;
  const w = s.state.world, d = b === a - w.w ? 0 : b === a + 1 ? 1 : b === a + w.w ? 2 : b === a - 1 ? 3 : -1;
  return d >= 0 && (cache(s).open[a] & (1 << d)) !== 0;
}

/** Steps to `target` from every tile, FAR where there is no way. Steps are symmetric, so it also gives the way from `target`
 *  to everywhere. Shared and cached: do not modify, and do not keep across ticks. */
export function field(s: Sim, target: number, feetOnly = false): Uint16Array {
  const c = cache(s);
  // Use the same invalidation and memory budget for walking alternatives.
  // Keep invalid targets distinct from the negative keys for walking.
  const key = target < 0 || target >= c.open.length ? c.open.length : feetOnly && c.rides.size ? ~target : target;
  const hit = c.fields.get(key);
  if (hit) { c.fields.delete(key); c.fields.set(key, hit); return hit; }
  const w = s.state.world.w, open = c.open, q = c.queue;
  let f: Uint16Array;
  if (c.fields.size >= Math.min(MAX_FIELDS, Math.floor(FIELD_WORDS / open.length))) {
    const [oldest, arr] = c.fields.entries().next().value!;
    c.fields.delete(oldest); f = arr;
  } else f = new Uint16Array(open.length);
  f.fill(FAR);
  if (c.rides.size && !feetOnly && walkable(s,target)) travelField(f,target,w,open,c.rides,q);
  else if (walkable(s, target)) {
    let head = 0, tail = 0;
    f[target] = 0; q[tail++] = target;
    while (head < tail) {
      const i = q[head++], m = open[i], g = f[i] + 1;
      if (m & 1 && f[i - w] === FAR) { f[i - w] = g; q[tail++] = i - w; }
      if (m & 2 && f[i + 1] === FAR) { f[i + 1] = g; q[tail++] = i + 1; }
      if (m & 4 && f[i + w] === FAR) { f[i + w] = g; q[tail++] = i + w; }
      if (m & 8 && f[i - 1] === FAR) { f[i - 1] = g; q[tail++] = i - 1; }
    }
  }
  c.fields.set(key, f);
  return f;
}

/** Search many short walks in the same park without building and
 * clearing a full distance map for every possible service counter.
 * The returned array is reused and lasts only until the next search. */
export function serviceRange(s:Sim,limit:number){
  const c=cache(s),f=new Uint16Array(c.open.length).fill(FAR),tiles:number[]=[];
  return (door:number)=>{
    for(const t of tiles)f[t]=FAR;
    tiles.length=0;
    if(walkable(s,door))travelField(f,door,s.state.world.w,c.open,c.rides,c.queue,limit,tiles);
    return tiles;
  };
}

/** Distances to the closest of several doors on the guest network.
 * A manager can compare whole-park coverage before and after a change
 * without evicting animal or visitor routes from the simulation. */
export function serviceField(s:Sim,doors:readonly number[]){
  const c=cache(s),f=new Uint16Array(c.open.length).fill(FAR);
  const targets=doors.filter(i=>walkable(s,i));
  travelField(f,targets,s.state.world.w,c.open,c.rides,c.queue);
  return f;
}

/** Path-tile route from one path tile to another, excluding the start, or null. Cached distance fields per target. */
export function route(s: Sim, from: number, to: number, feetOnly = false): number[] | null {
  if (from < 0 || to < 0) return null;
  const f = field(s, to, feetOnly);
  if (from >= f.length || f[from] === FAR) return null;
  const out: number[] = [], w = s.state.world.w, {open,rides} = cache(s);
  const step = [-w, 1, w, -1];
  // Each journey leans to one axis first, so two walkers crossing a plaza do not share one groove.
  const lean = hash2(from, to, 11) < 0.5 ? 0 : 1;
  let at = from, last = -1;
  while (at !== to) {
    const want = f[at] - 1, m = open[at];
    let best = -1;
    for (let k = 0; k < 4; k++) {
      const d = (k + lean) % 4;
      if (!(m & (1 << d)) || f[at + step[d]] !== want) continue;
      if (d === last) { best = d; break; }
      if (best < 0) best = d;
    }
    if (best===-1) {
      if (feetOnly) return null;
      const ride=rides.get(at)?.find(r=>f[r.tile]+r.cost===f[at]);
      if(!ride) return null;
      at=ride.tile;
    } else at += step[best];
    last = best; out.push(at);
  }
  return out;
}

/** Steps from `from` to `to` on paths, Infinity when not connected. */
export function pathDistance(s: Sim, from: number, to: number): number {
  if (from < 0 || to < 0) return Infinity;
  const v = field(s, to)[from];
  return v === undefined || v === FAR ? Infinity : v;
}

/** Closest walkable path tile to a point, within `max` tiles, or -1. */
export function nearestPath(s: Sim, x: number, y: number, max = 8): number {
  const w = s.state.world, cx = Math.floor(x), cy = Math.floor(y);
  let best = -1, bd = max + 1e-6;
  const reach = Math.min(Math.ceil(max) + 1, w.w + w.h);
  for (let r = 0; r <= reach && r - 1 <= bd; r++) {
    for (let dy = -r; dy <= r; dy++) {
      const edge = Math.abs(dy) === r;
      for (let dx = -r; dx <= r; dx += edge || r === 0 ? 1 : 2 * r) {
        const nx = cx + dx, ny = cy + dy;
        if (!inside(w, nx, ny) || !walkable(s, idx(w, nx, ny))) continue;
        const d = dist(x, y, nx + 0.5, ny + 0.5);
        if (d < bd) { bd = d; best = idx(w, nx, ny); }
      }
    }
  }
  // The tile underfoot is always in reach, even from its far corner.
  if (best < 0 && inside(w, cx, cy) && walkable(s, idx(w, cx, cy))) best = idx(w, cx, cy);
  return best;
}

export const entranceTile = (s: Sim): number => idx(s.state.world, Math.floor(s.state.entrance.x), Math.floor(s.state.entrance.y));

/** Is the tile walkable path connected to the entrance? */
export function connected(s: Sim, tile: number): boolean {
  return pathDistance(s, tile, entranceTile(s)) < Infinity;
}

/** Everywhere guests can walk to from the gate today, for `cutOff`. Kept apart from the cache above: guests notice when that one is
 *  brought up to date, and looking at a plan must not be something they notice. */
interface Reach { lines?:TransitLine[]; rides:Links; key: string; from: Uint8Array; seen: Uint8Array; queue: Int32Array }
const reaches = new WeakMap<Sim, Reach>();
function reach(s: Sim): Reach {
  const v = s.d.versions, w = s.state.world, n = w.path.length, gate = entranceTile(s), key = [v.terrain, v.paths, v.barriers, v.buildings, gate, n].join();
  const old = reaches.get(s);
  if (old?.key === key && old.lines===s.state.transport) return old;
  const from = new Uint8Array(n), queue = new Int32Array(n), r: Reach = { key, from, lines:s.state.transport, rides:links(s), seen: new Uint8Array(n), queue };
  let tail = 0;
  if (walkable(s, gate)) { from[gate] = 1; queue[tail++] = gate; }
  for (let head = 0; head < tail; head++) {
    const i=queue[head];
    for (let d=0; d<4; d++) {
      const j = nextDoor(s, i % w.w, (i / w.w) | 0, d);
      if (j >= 0 && !from[j] && walkable(s, j)) { from[j] = 1; queue[tail++] = j; }
    }
    for(const {tile} of r.rides.get(i)??[]) if(!from[tile]) {from[tile]=1;queue[tail++]=tile;}
  }
  reaches.set(s, r);
  return r;
}
/** Which of these tiles guests could not walk to from the front gate if every one of them were path. Asks the walking rules and changes
 *  nothing. The work is in the size of the stroke and of any lonely paths it joins up, not of the zoo. */
export function cutOff(s: Sim, tiles: readonly number[]): number[] {
  const w = s.state.world, { from, seen, queue, rides } = reach(s), gate = entranceTile(s);
  // `seen`: 1 for a tile that would be path, 2 once it is reached.
  seen.fill(0);
  for (const t of tiles) if (unbuilt(s, t)) seen[t] = 1;
  let tail = 0;
  for (const t of tiles) {
    if (seen[t] !== 1) continue;
    let ok = from[t] === 1 || t === gate;
    for (let d = 0; !ok && d < 4; d++) { const j = nextDoor(s, t % w.w, (t / w.w) | 0, d); ok = j >= 0 && from[j] === 1; }
    if (ok) { seen[t] = 2; queue[tail++] = t; }
  }
  for (let head = 0; head < tail; head++) {
    const i=queue[head];
    for (let d=0; d<4; d++) {
      const j=nextDoor(s,i%w.w,(i/w.w)|0,d);
      if (j >= 0 && seen[j] !== 2 && !from[j] && (seen[j] === 1 || walkable(s, j))) { seen[j] = 2; queue[tail++] = j; }
    }
    for(const {tile} of rides.get(i)??[]) if(!from[tile] && seen[tile]!==2) {seen[tile]=2;queue[tail++]=tile;}
  }
  return tiles.filter(t => seen[t] !== 2);
}

type DoorSite=Pick<Building,'x'|'y'|'rot'|'def'>;
/** Use the central door first. A wide frontage can also accept a side
 * approach. Prefer an entrance-connected path to an isolated centre tile.
 * Test the final step as well as the paving, in both preview and play. */
export function doorTile(s:Sim,b:DoorSite):number{
  const w=s.state.world,d=BUILDINGS[b.def];
  if(d.onPath){
    const i=idx(w,b.x,b.y);
    return inside(w,b.x,b.y)&&walkable(s,i)?i:-1;
  }
  const f=frontTile(d,b.x,b.y,b.rot),mid=d.w>>1;
  let fallback=-1;
  for(let k=-1;k<d.w;k++){
    if(k===mid)continue;
    const shift=k===-1?0:k-mid,x=f.x+(b.rot%2?0:shift),y=f.y+(b.rot%2?shift:0);
    if(!inside(w,x,y))continue;
    const t=idx(w,x,y);
    if(!walkable(s,t)||nextDoor(s,x,y,b.rot)<0)continue;
    if(d.w===1||reach(s).from[t])return t;
    if(fallback<0)fallback=t;
  }
  return fallback;
}

/** Plain-language diagnosis at the same location that a guest would use.
 * The construction reach map is separate from the guest route cache. */
export function frontAccess(s:Sim,b:DoorSite){
  const w=s.state.world,d=BUILDINGS[b.def],tile=doorTile(s,b);
  const f=d.onPath?{x:b.x,y:b.y}:frontTile(d,b.x,b.y,b.rot);
  if(tile>=0){
    const open=!!reach(s).from[tile];
    return {x:tx(w,tile),y:ty(w,tile),tile,open,word:open?'Entrance connected':'Isolated path',
      reason:open?'':'The door faces a path, but guests cannot reach it from the entrance.'};
  }
  for(let i=0;i<d.w&&!d.onPath;i++){
    const delta=i-(d.w>>1),x=f.x+(b.rot%2?0:delta),y=f.y+(b.rot%2?delta:0);
    if(!inside(w,x,y)||!walkable(s,idx(w,x,y)))continue;
    const fence=w.barrier[tileEdges(w,x,y)[b.rot]];
    return {x,y,tile,open:false,word:fence?'Fence at door':'Steep approach',
      reason:fence?'A fence separates the path from the door. Clear the front or turn the building.':'Level the approach between the path and the door.'};
  }
  return {...f,tile,open:false,word:'Needs a path here',reason:'Its front door needs a path before anyone can use it.'};
}

/** Share of the view that survives a straight look from a to b (tile centres): barriers crossed, then planting in between.
 *  `over` is how much of the planting an elevated visitor sees past, 0..1. Blinds and decks never block their own visitors. Without `fences` or `roofs` it is as if there were no fences, or no buildings, on the way. */
export function sightThrough(s: Sim, ax: number, ay: number, bx: number, by: number, over = 0, fences = true, roofs = true): number {
  if (over >= 1 && !fences) return 1;
  const w = s.state.world, dx = bx - ax, dy = by - ay;
  let x = Math.floor(ax), y = Math.floor(ay), left = 1;
  const ex = Math.floor(bx), ey = Math.floor(by), sx = Math.sign(dx), sy = Math.sign(dy);
  const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity;
  let mx = dx ? (sx > 0 ? x + 1 - ax : ax - x) * tdx : Infinity, my = dy ? (sy > 0 ? y + 1 - ay : ay - y) * tdy : Infinity;
  for (let guard = 0; (x !== ex || y !== ey) && guard < 64; guard++) {
    const e = tileEdges(w, x, y);
    let v: number;
    if (mx < my) { v = w.barrier[e[sx > 0 ? 1 : 3]]; x += sx; mx += tdx; } else { v = w.barrier[e[sy > 0 ? 2 : 0]]; y += sy; my += tdy; }
    if (!inside(w, x, y)) return 0;
    const def = barrierDef(v);
    if (def && fences) left *= def.view;
    if (left < 0.02) return 0;
    if (x === ex && y === ey) break;
    const i = idx(w, x, y), b = s.d.buildingAt[i], role = b ? s.d.byId.building(b)?.def : undefined;
    if (role && (!roofs || BUILDINGS[role].role === 'view')) continue;
    left *= 1 - 0.85 * s.d.tall[i] * (1 - over);
  }
  return left;
}

/** Where to stand to watch an exhibit, best first, with how good each place is and where to look. */
export function viewSpotInfo(s: Sim, exhibit: number): ViewSpot[] { return viewOf(s, exhibit).spots; }
/** Every tile of path near an exhibit, with how good its view is, in no order. The places above are a spread of the best of these. */
export function nearbyViews(s: Sim, exhibit: number): ViewSpot[] { return viewOf(s, exhibit).all; }
export const lookoutOpen = (s: Sim, p: ViewSpot): boolean => p.via !== 0 && !!s.d.byId.building(p.via)?.open;
/** How good a place is just now: the path itself has to do while the lookout is closed. */
export const worth = (s: Sim, p: ViewSpot): number => (lookoutOpen(s, p) ? p.quality : p.plain);
/** Changes with anything built, dug or planted that a view can depend on. */
export const viewStamp = (s: Sim): number => { const v = s.d.versions; return v.terrain + v.paths + v.barriers + v.props + v.buildings + v.exhibits; };
function viewOf(s: Sim, exhibit: number): View {
  const c = cache(s), stamp = viewStamp(s);
  if (c.stamp !== stamp) { c.stamp = stamp; for (const id of c.views.keys()) if (!s.d.byId.exhibit(id)) c.views.delete(id); }
  const hit = c.views.get(exhibit);
  if (hit && hit.stamp === stamp) return hit;
  // Something was built. Working the spots out again is slow, so do it only where the change can be seen from.
  const sign = surroundings(s, c, exhibit);
  if (hit && hit.sign === sign) { hit.stamp = stamp; return hit; }
  const view = { stamp, sign, ...findSpots(s, s.d.byId.exhibit(exhibit)) };
  c.views.set(exhibit, view);
  return view;
}
/** Tiles round an exhibit that can matter: the walk along it, or with lookouts about, a deck six tiles off, its footprint and its door. */
const BESIDE = VIEW_RANGE + 1, LOOKOUT = 11;
/** A hash of all that findSpots looks at: footing, barriers, planting and buildings in and round an exhibit, and its own ground. */
function surroundings(s: Sim, c: Cache, exhibit: number): number {
  const e = s.d.byId.exhibit(exhibit), w = s.state.world, { barrier } = w, { buildingAt } = s.d, tall = new Uint32Array(s.d.tall.buffer), V = w.w * (w.h + 1);
  let h = 0x811c9dc5, x0 = w.w, y0 = w.h, x1 = 0, y1 = 0;
  const mix = (v: number) => { h = Math.imul(h ^ v, 0x01000193); h ^= h >>> 15; };
  for (const t of e?.tiles ?? []) { const x = t % w.w, y = (t / w.w) | 0; mix(t); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  let far = BESIDE;
  for (const b of s.state.buildings) if (b.open && BUILDINGS[b.def].role === 'view' && b.x > x0 - LOOKOUT && b.x < x1 + LOOKOUT && b.y > y0 - LOOKOUT && b.y < y1 + LOOKOUT) { far = LOOKOUT; mix(b.id); }
  mix(far);
  for (let y = Math.max(0, y0 - far); y <= Math.min(w.h - 1, y1 + far); y++) for (let x = Math.max(0, x0 - far); x <= Math.min(w.w - 1, x1 + far); x++) {
    const i = y * w.w + x;
    mix(c.open[i] | (barrier[i] << 8) | (barrier[V + y * (w.w + 1) + x] << 16)); mix(tall[i]); mix(buildingAt[i]);
  }
  return h;
}

/** Uncached sightlines for a proposed floor and its new walls. */
export function findSpots(s: Sim, e: Pick<Exhibit,'tiles'|'gallery'>|undefined): Pick<View, 'spots' | 'all'> {
  if (!e || !e.tiles.length) return { spots: [], all: [] };
  const w = s.state.world, mine = new Set(e.tiles);
  // A blind or deck lends its position to the path tile at its door, while it is open.
  const lookouts = new Map<number, { x: number; y: number; id: number; deck: boolean }>();
  for (const b of s.state.buildings) {
    if (!b.open || BUILDINGS[b.def].role !== 'view') continue;
    const door = doorTile(s, b);
    if (door < 0) continue;
    const p = lookoutPoint(s, b, e.tiles);
    if (p) lookouts.set(door, { ...p, id: b.id, deck: !screenedHut(b.def) });
  }
  // Candidate path tiles: anything within reach of a perimeter tile, plus the doors of lookouts.
  const cand = new Set<number>();
  for (const t of e.tiles) {
    const x = tx(w, t), y = ty(w, t);
    const rim = DIRS.some(([ox, oy]) => !inside(w, x + ox, y + oy) || !mine.has(idx(w, x + ox, y + oy)));
    if (!rim) continue;
    for (let oy = -VIEW_RANGE; oy <= VIEW_RANGE; oy++) for (let ox = -VIEW_RANGE; ox <= VIEW_RANGE; ox++) {
      if (ox * ox + oy * oy > VIEW_RANGE * VIEW_RANGE + 1 || !inside(w, x + ox, y + oy)) continue;
      const i = idx(w, x + ox, y + oy);
      if (!mine.has(i) && w.path[i] && walkable(s, i)) cand.add(i);
    }
  }
  if(e.gallery){
    const line=galleryTiles(w.w,e.gallery);
    for(const t of galleryEnds(w.w,w.h,e.gallery))cand.delete(t);
    // Leave the doorways clear where there is room. Interior viewing
    // spots go through the usual plant, sight, crowd and animal checks.
    for(const t of line.length>3?line.slice(1,-1):line)if(walkable(s,t))cand.add(t);
  }
  for (const door of lookouts.keys()) if (!mine.has(door)) cand.add(door);

  const all: ViewSpot[] = [];
  for (const t of cand) {
    const plain = judge(s, tx(w, t) + 0.5, ty(w, t) + 0.5, e.tiles, false);
    let best: ViewSpot = { tile: t, quality: plain.q, plain: plain.q, sum: plain.sum, x: tx(w, t) + 0.5, y: ty(w, t) + 0.5, lookX: plain.x, lookY: plain.y, via: 0 };
    const lo = lookouts.get(t);
    if (lo) {
      const j = judge(s, lo.x, lo.y, e.tiles, lo.deck), q = Math.min(1, j.q * 1.35 + 0.12);
      if (j.q > 0.03 && q > best.quality) best = { tile: t, quality: q, plain: plain.q, sum: plain.sum, x: lo.x, y: lo.y, lookX: j.x, lookY: j.y, via: lo.id };
    }
    all.push(best);
  }
  const spots = all.filter(p => p.quality > 0.04);
  spots.sort((a, b) => b.quality - a.quality || a.tile - b.tile);
  // Greedy spread: each pick makes its neighbours less attractive, so the list walks around the perimeter.
  const picked: ViewSpot[] = [], weight = spots.map(p => p.quality);
  while (picked.length < Math.min(MAX_SPOTS, spots.length)) {
    let bi = -1;
    for (let i = 0; i < spots.length; i++) if (weight[i] > 0 && (bi < 0 || weight[i] > weight[bi])) bi = i;
    if (bi < 0) break;
    const p = spots[bi], px = tx(w, p.tile), py = ty(w, p.tile);
    picked.push(p); weight[bi] = -1;
    for (let i = 0; i < spots.length; i++) if (weight[i] > 0) {
      const d = dist(px, py, tx(w, spots[i].tile), ty(w, spots[i].tile));
      if (d < 4) weight[i] *= 0.4 + 0.15 * d;
    }
  }
  return { spots: picked, all };
}

/** Point inside a blind or deck closest to the exhibit, if it is close enough to be of use. */
function lookoutPoint(s: Sim, b: Building, tiles: number[]): { x: number; y: number } | null {
  const w = s.state.world, [fw, fd] = footprint(BUILDINGS[b.def], b.rot), reach = !screenedHut(b.def) ? 6 : 4;
  let best = reach, at: { x: number; y: number } | null = null;
  for (let y = b.y; y < b.y + fd; y++) for (let x = b.x; x < b.x + fw; x++) for (const t of tiles) {
    const d = dist(x, y, tx(w, t), ty(w, t));
    if (d < best) { best = d; at = { x: x + 0.5, y: y + 0.5 }; }
  }
  return at;
}

export const judgingDistance=(deck:boolean)=>deck?8:5.5;

/** Quality 0..1 of a standing point, how much it shows, and the middle of that. Leave the planting, the fences or the buildings out to learn what they take away. */
export function judge(s: Sim, x: number, y: number, tiles: number[], deck: boolean, plants = true, fences = true, roofs = true): { q: number; sum: number; x: number; y: number } {
  const w = s.state.world, range = judgingDistance(deck);
  let sum = 0, best = 0, wx = 0, wy = 0;
  for (const t of tiles) {
    const bx = tx(w, t) + 0.5, by = ty(w, t) + 0.5, d = dist(x, y, bx, by);
    if (d > range) continue;
    const v = sightThrough(s, x, y, bx, by, !plants ? 1 : deck ? 0.5 : 0, fences, roofs) * (1 - d / (range + 2));
    if (v <= 0) continue;
    sum += v; wx += bx * v; wy += by * v; if (v > best) best = v;
  }
  if (sum <= 0) return { q: 0, sum, x, y };
  // Mostly the clearest line, partly how much of the exhibit is in view.
  return { q: Math.min(1, best * 0.75 + Math.min(1, sum / 8) * 0.45), sum, x: wx / sum, y: wy / sum };
}

/** Clarity at which an animal counts as seen. */
export const NOTICE = 0.13;
/** A place shows an exhibit when an animal in the open and at its ease can be made out on this share of the ground, or on this many tiles of a large one. With less, most parties go home without having seen anybody. */
const SHOWN = 1 / 6, PLENTY = 10;
/** Whether somebody at this point gets to see the residents. A place can be fair by `judge` and still show nothing: through a stockade no animal is ever clear enough to count.
 *  It goes by the line and the fading of sightings(), for the largest animal, which shows from farthest. */
export function makesOut(s: Sim, x: number, y: number, e: Exhibit, deck: boolean): boolean {
  const w = s.state.world, herd = s.d.animalsIn(e.id), ids = herd.length ? herd.map(a => a.species) : plannedSpecies(e), size = Math.max(0, ...ids.map(id => SPECIES[id].size));
  const reach = SIGHT + (deck ? 3 : 0) + carries(size), dims = 0.75 - 0.4 * Math.min(1, size / 1.2), enough = Math.min(PLENTY, e.tiles.length * SHOWN);
  let n = 0;
  for (const t of e.tiles) {
    const ax = tx(w, t) + 0.5, ay = ty(w, t) + 0.5, d = dist(x, y, ax, ay), best = (1 - (d / reach) ** 2 * dims) * (1 - 0.45 * s.d.cover[t]);
    if (d > reach || best < NOTICE) continue;
    cast(s, x, y, ax, ay);
    if (best * line.view * (1 - line.planting * (deck ? 0.5 : 1)) >= NOTICE && ++n >= enough) return true;
  }
  return false;
}

/** A lookout guests can walk up to that would show them this exhibit, if only it were open. */
export function shutLookout(s: Sim, exhibit: number): Building | undefined {
  const e = s.d.byId.exhibit(exhibit); if (!e) return undefined;
  return s.state.buildings.find(b => {
    if (b.open || BUILDINGS[b.def].role !== 'view') return false;
    const p = lookoutPoint(s, b, e.tiles), door = p ? doorTile(s, b) : -1, deck = !screenedHut(b.def);
    return !!p && door >= 0 && connected(s, door) && judge(s, p.x, p.y, e.tiles, deck).q > 0.03 && makesOut(s, p.x, p.y, e, deck);
  });
}

/** Path tiles from which an exhibit can be watched (within 3 tiles, some view through the barrier), best first. */
export function viewSpots(s: Sim, exhibit: number): number[] { return viewSpotInfo(s, exhibit).map(v => v.tile); }

/** Barrier edges around a set of tiles, for repairs. */
export function perimeter(s: Sim, tiles: number[]): number[] {
  const w = s.state.world, mine = new Set(tiles), out: number[] = [];
  for (const t of tiles) for (const e of tileEdges(w, tx(w, t), ty(w, t))) {
    const [a, b] = edgeTiles(w, e);
    if (!(mine.has(a) && mine.has(b)) && w.barrier[e]) out.push(e);
  }
  return out;
}

/** Count public path tiles in the connected park, including districts
 * reached only by transport. A disconnected swatch adds no progress. */
export function borderedPaths(s:Sim) {
  const {edging}=s.state.world;
  if(!edging)return 0;
  const {from}=reach(s);
  let count=0;
  for(let i=0;i<from.length;i++)if(from[i] && edging[i])count++;
  return count;
}

/** A tile counts once even if there are flower beds on both sides.
 * Only living plants in public spaces count, including pond plants. */
export function plantedPaths(s:Sim,planned?:ReadonlySet<number>){
  const w=s.state.world,{from}=reach(s);
  let count=0;
  for(let t=0;t<from.length;t++){
    if(!from[t]||!w.path[t]||s.d.exhibitAt[t])continue;
    const x=tx(w,t),y=ty(w,t),edges=tileEdges(w,x,y);
    for(let side=0;side<4;side++){
      const [dx,dy]=DIRS[side];
      if(!inside(w,x+dx,y+dy)||w.barrier[edges[side]])continue;
      const i=idx(w,x+dx,y+dy);
      if(w.owned[i]!==1||s.d.exhibitAt[i])continue;
      if(planned?.has(i)||s.d.propsAt.get(i)?.some(p=>{
        const prop=PROPS[p.def];
        return prop.kind!=='rock'&&prop.kind!=='garden'&&!prop.relic;
      })){
        count++;
        break;
      }
    }
  }
  return count;
}

/** A short walk from one or more platforms. Following only path edges
 * prevents a second ride, a wall or the other bank of a river from
 * making an exhibit count as local. */
export function walkingRange(s:Sim,platforms:number[],limit:number) {
  const {open}=cache(s), {w}=s.state.world, offsets=[-w,1,w,-1];
  const distance=new Uint8Array(open.length).fill(255), queue:number[]=[];
  for(const i of platforms)if(walkable(s,i) && distance[i]!==0){
    queue.push(i);distance[i]=0;
  }
  for(let head=0;head<queue.length;head++){
    const at=queue[head],steps=distance[at]+1;
    if(steps>limit)break;
    for(let d=0;d<4;d++)if(open[at] & (1<<d)){
      const next=at+offsets[d];
      if(distance[next]!==255)continue;
      distance[next]=steps;queue.push(next);
    }
  }
  return {distance,queue};
}

/** Select a real viewpoint. The builder also checks this for empty enclosures before adoption. */
export function walkToView(s:Sim,id:number,distance:Uint8Array) {
  let steps=255,tile=-1;
  for(const p of nearbyViews(s,id))if(distance[p.tile]<steps && worth(s,p)>.04){
    tile=p.tile;steps=distance[tile];
  }
  return tile!==-1?{steps,tile}:null;
}

export function servedExhibits(s:Sim,platforms:number[],limit:number) {
  if(!platforms.length || !s.state.exhibits.length)return [];
  const {distance}=walkingRange(s,platforms,limit);
  const views:{exhibit:Exhibit;steps:number;tile:number}[]=[];
  for(const exhibit of s.state.exhibits) {
    if(!s.d.animalsIn(exhibit.id).length)continue;
    const view=walkToView(s,exhibit.id,distance);
    if(view)views.push({exhibit,...view});
  }
  return views.sort((a,b)=>a.steps-b.steps);
}
