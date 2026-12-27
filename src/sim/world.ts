// The ground itself: making a fresh map, and the two operations that need care, moving earth and shaping hills.
import type { World, GameState, TerrainId, PropId } from '../core/types.ts';
import { TERRAIN_IDS, TERRAIN } from '../content/index.ts';
import { edgeCount } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';

export const BASE_LEVEL = 2;           // leaves room to dig as well as to build up
export const MAX_LEVEL = 16;
export const MAX_STEP = 2;             // levels between neighbouring vertices
export { MAX_SIDE } from '../core/types.ts';
export const MIN_SIDE = 24;
export const SCULPT = 6;                // dollars per vertex per level
const RIM = 2;                         // unowned strip on three sides. The street side keeps one tile

export const terrainIndex = (t: TerrainId) => TERRAIN_IDS.indexOf(t);
const WATER = TERRAIN_IDS.map(t => TERRAIN[t].water ?? null);
export const waterAt = (w: World, tile: number): 'fresh' | 'salt' | null => WATER[w.terrain[tile]] ?? null;

/** Smooth value noise in [0,1). */
export function noise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

interface Look { main: TerrainId; patch: TerrainId; edge: TerrainId; trees: PropId[] }
const LOOKS: Record<GameState['climate'], Look> = {
  temperate: { main: 'lawn', patch: 'lawn', edge: 'woodland', trees: ['oak', 'maple', 'birch', 'berry_bush'] },
  continental: { main: 'lawn', patch: 'prairie', edge: 'prairie', trees: ['spruce', 'larch', 'birch', 'juniper'] },
  arid: { main: 'redearth', patch: 'sand', edge: 'sand', trees: ['juniper', 'agave', 'saguaro', 'boulder'] },
  tropical: { main: 'lawn', patch: 'jungle', edge: 'jungle', trees: ['kapok', 'banana', 'tree_fern', 'philodendron'] },
  coastal: { main: 'lawn', patch: 'sand', edge: 'sand', trees: ['date_palm', 'boulder', 'juniper'] },
};

export interface FreshPlant { def: PropId; tile: number; quarter?:number }
export interface FreshLand { world: World; gate: { x: number; y: number }; entrance: { x: number; y: number }; plants: FreshPlant[] }

/** The small plants in a bank can share a tile. Keep older map codes
 * centred and give each plant the same position on both maps and in play. */
export function plantSite({tile,quarter}:FreshPlant, width:number) {
  const x=tile%width, y=Math.floor(tile/width);
  if(quarter===undefined)return {x:x+.5,y:y+.5};
  return {x:x+(quarter%2?.75:.25),y:y+(quarter<2?.25:.75)};
}

/** Level buildable land with some relief and old growth round the edge, open to the street in the south. */
export function makeLand(w: number, h: number, seed: number, climate: GameState['climate']): FreshLand {
  const world: World = {
    w, h, heights: new Uint8Array((w + 1) * (h + 1)), terrain: new Uint8Array(w * h), path: new Uint8Array(w * h),
    barrier: new Uint8Array(edgeCount(w, h)), barrierCond: new Uint8Array(edgeCount(w, h)), litter: new Uint8Array(w * h), owned: new Uint8Array(w * h),
  };
  const look = LOOKS[climate], cx = w >> 1, sea = climate === 'coastal';
  for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) {
    // Distance to the nearest rim that may rise. The street side stays level, and so does the shore.
    const d = Math.min(x, sea ? Infinity : w - x, y), south = Math.min(1, (h - y) / 8);
    const lift = Math.max(0, 1 - d / 6) * south * (0.25 + 0.75 * noise(x / 7, y / 7, seed)) * 3.4;
    world.heights[y * (w + 1) + x] = BASE_LEVEL + Math.round(lift);
  }
  relax(world);
  const plants: FreshLand['plants'] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, d = Math.min(x, w - 1 - x, y), shore = sea && x >= w - RIM;
    world.owned[i] = x >= RIM && x < w - RIM && y >= RIM && y < h - 1 ? 1 : 0;
    const n = noise(x / 6, y / 6, seed + 77), edge = d < 4 + n * 3 && y < h - 6;
    const t: TerrainId = shore ? 'salt' : edge && n > 0.35 ? look.edge : noise(x / 8, y / 8, seed + 191) > 0.72 ? look.patch : look.main;
    world.terrain[i] = terrainIndex(t);
    if (shore || (y === h - 1 && Math.abs(x - cx) < 5)) continue;
    const thick = world.owned[i] ? (d < 5 && y < h - 8 ? 0.05 : 0) : 0.34;
    if (hash2(x, y, seed + 7) < thick) plants.push({ def: look.trees[Math.floor(hash2(x, y, seed + 13) * look.trees.length)], tile: i });
  }
  return { world, gate: { x: cx - 1, y: h - 2 }, entrance: { x: cx, y: h - 3 }, plants };
}

/** Pull any over-steep neighbours together. Lowers peaks, never raises, so it always settles. */
export function relax(w: World): void {
  const W = w.w + 1, H = w.h + 1, q: number[] = [];
  for (let i = 0; i < W * H; i++) q.push(i);
  for (let k = 0; k < q.length; k++) {
    const i = q[k], x = i % W, y = (i / W) | 0, top = w.heights[i] + MAX_STEP;
    const cut = (j: number) => { if (w.heights[j] > top) { w.heights[j] = top; q.push(j); } };
    if (x > 0) cut(i - 1);
    if (x < W - 1) cut(i + 1);
    if (y > 0) cut(i - W);
    if (y < H - 1) cut(i + W);
  }
}

/** Corner vertices of a tile: north-west, north-east, south-west, south-east. */
export const corners = (w: { w: number }, tile: number): [number, number, number, number] => {
  const i = tile + ((tile / w.w) | 0);
  return [i, i + 1, i + w.w + 1, i + w.w + 2];
};
/** Tiles that touch a vertex. */
export function tilesAt(w: { w: number; h: number }, v: number): number[] {
  const W = w.w + 1, x = v % W, y = (v / W) | 0, out: number[] = [];
  for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) if (x + dx >= 0 && y + dy >= 0 && x + dx < w.w && y + dy < w.h) out.push((y + dy) * w.w + x + dx);
  return out;
}

/** Work out the earthmoving needed to put some vertices at given levels, dragging neighbours along so nothing gets
 *  steeper than MAX_STEP. Returns every vertex that moves, or the pinned vertex that stands in the way. */
export function moveEarth(w: World, want: Map<number, number>, pinned: (v: number) => boolean): { moves: Map<number, number>; steps: number } | { stuck: number } {
  const W = w.w + 1, H = w.h + 1, now = new Map(want), q = [...want.keys()];
  const at = (v: number) => now.get(v) ?? w.heights[v];
  for (let k = 0; k < q.length; k++) {
    const i = q[k], x = i % W, y = (i / W) | 0, h = at(i);
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
      if (j < 0) continue;
      const n = at(j), fit = n > h + MAX_STEP ? h + MAX_STEP : n < h - MAX_STEP ? h - MAX_STEP : n;
      if (fit === n) continue;
      if (want.has(j) || pinned(j)) return { stuck: j };
      now.set(j, fit); q.push(j);
    }
  }
  const moves = new Map<number, number>();
  let steps = 0;
  for (const [v, l] of now) if (l !== w.heights[v]) { moves.set(v, l); steps += Math.abs(l - w.heights[v]); }
  return { moves, steps };
}

/** Raise or hollow the ground round a point: `level` levels at the middle, easing out to nothing at radius r. */
export function shapeHill(w: World, cx: number, cy: number, r: number, level: number, pinned: (v: number) => boolean): number[] {
  const W = w.w + 1, touched = new Set<number>();
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(w.h, Math.ceil(cy + r + 1)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w.w, Math.ceil(cx + r + 1)); x++) {
    const v = y * W + x, d = Math.hypot(x - cx - 0.5, y - cy - 0.5) / Math.max(1, r);
    if (d >= 1 || pinned(v)) continue;
    const next = Math.min(MAX_LEVEL, Math.max(0, w.heights[v] + Math.round(level * (0.5 + 0.5 * Math.cos(Math.PI * d)))));
    if (next !== w.heights[v]) { w.heights[v] = next; for (const t of tilesAt(w, v)) touched.add(t); }
  }
  return [...touched].sort((a, b) => a - b);
}
