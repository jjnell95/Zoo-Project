// Finding a way over open ground: paths preferred, grass allowed, service gates only for the exhibit being visited.
import type { Exhibit, Sim } from '../core/types.ts';
import { BUILDINGS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { edgeTiles, hEdge, inside, tx, ty, vEdge } from '../core/grid.ts';
import { tileLevel } from './paths.ts';

// Costs in tenths of a tile. Grass is slow enough that a path wins unless it is a long way round.
const PATH = 10, GROUND = 21, WATER = 70, SOLID = 0;
const SLOPE = 8;           // per level climbed
const CLIMB = 600;         // over a barrier with a ladder
const DIAGONAL = 1.41;

interface Grid {
  terrain: number; paths: number; buildings: number;   // versions this was built from
  cost: Uint8Array; level: Float32Array;
  g: Float64Array; from: Int32Array; stamp: Int32Array; run: number;
  heap: Int32Array; prio: Float64Array;
}
const grids = new WeakMap<Sim, Grid>();

function grid(s: Sim): Grid {
  const w = s.state.world, n = w.path.length, v = s.d.versions;
  let q = grids.get(s);
  if (q && q.paths === v.paths && q.buildings === v.buildings && q.terrain === v.terrain && q.cost.length === n) return q;
  if (!q || q.cost.length !== n) {
    q = { terrain: 0, paths: 0, buildings: 0, cost: new Uint8Array(n), level: new Float32Array(n), g: new Float64Array(n), from: new Int32Array(n), stamp: new Int32Array(n), run: 0, heap: new Int32Array(n * 8 + 8), prio: new Float64Array(n * 8 + 8) };
    grids.set(s, q);
  }
  q.terrain = v.terrain; q.paths = v.paths; q.buildings = v.buildings;
  for (let i = 0; i < n; i++) {
    const b = s.d.buildingAt[i], def = b ? s.d.byId.building(b)?.def : undefined;
    q.cost[i] = def && !BUILDINGS[def].onPath && !walkIn(def) ? SOLID : w.path[i] ? PATH : TERRAIN[TERRAIN_IDS[w.terrain[i]]].water ? WATER : GROUND;
    q.level[i] = tileLevel(s, tx(w, i), ty(w, i));
  }
  return q;
}
/** Low things a keeper steps over or round without a detour. */
export const walkIn = (def: keyof typeof BUILDINGS) => BUILDINGS[def].place !== 'grounds' && BUILDINGS[def].height < 0.6;

/** Tile just outside an exhibit's service gate, and the tile just inside. -1 where there is none. */
export function gateTiles(s: Sim, e: Exhibit): { out: number; in: number } {
  if (e.gate < 0) return { out: -1, in: -1 };
  const [a, b] = edgeTiles(s.state.world, e.gate);
  return a >= 0 && s.d.exhibitAt[a] === e.id ? { out: b, in: a } : { out: a, in: b };
}

/** Way from one tile to another over open ground, excluding the start, or null. Barriers block, except the service gates of
 *  the exhibits at either end when `gates` is set. With a `ladder` they can be climbed, which is slow and a last resort. The start may be somewhere solid, so nobody is trapped by new construction. */
export function groundRoute(s: Sim, from: number, to: number, gates: boolean, ladder = false, within?: number): number[] | null {
  const w = s.state.world, W = w.w, n = W * w.h;
  if (from < 0 || to < 0 || from >= n || to >= n) return null;
  if (from === to) return [];
  const q = grid(s), { cost, level, g, stamp, heap, prio } = q, prev = q.from, run = ++q.run;
  if (cost[to] === SOLID) return null;
  const gateA = gates ? s.d.byId.exhibit(s.d.exhibitAt[from])?.gate ?? -1 : -1, gateB = gates ? s.d.byId.exhibit(s.d.exhibitAt[to])?.gate ?? -1 : -1;
  const shut = (e: number) => w.barrier[e] !== 0 && e !== gateA && e !== gateB;
  const gx = tx(w, to), gy = ty(w, to), fx = tx(w, from), fy = ty(w, from);
  const guess = (i: number) => { const dx = Math.abs(tx(w, i) - gx), dy = Math.abs(ty(w, i) - gy); return PATH * (dx + dy - 0.59 * Math.min(dx, dy)); };
  let size = 0;
  const push = (i: number, p: number) => {
    let k = size++;
    while (k > 0) { const u = (k - 1) >> 1; if (prio[u] <= p) break; heap[k] = heap[u]; prio[k] = prio[u]; k = u; }
    heap[k] = i; prio[k] = p;
  };
  const pop = () => {
    const top = heap[0], i = heap[--size], p = prio[size];
    let k = 0;
    for (;;) {
      let c = 2 * k + 1;
      if (c >= size) break;
      if (c + 1 < size && prio[c + 1] < prio[c]) c++;
      if (prio[c] >= p) break;
      heap[k] = heap[c]; prio[k] = prio[c]; k = c;
    }
    heap[k] = i; prio[k] = p;
    return top;
  };
  const reach = (i: number, at: number, len: number, climb = 0) => {
    if (cost[i] === SOLID) return;
    const c = g[at] + cost[i] * len + SLOPE * Math.abs(level[i] - level[at]) + climb;
    if (stamp[i] === run && g[i] <= c) return;
    stamp[i] = run; g[i] = c; prev[i] = at; push(i, c + guess(i));
  };
  stamp[from] = run; g[from] = 0; prev[from] = -1; push(from, guess(from));
  while (size) {
    const p = prio[0], i = pop();
    if (i === to) break;
    if (p > g[i] + guess(i) + 1e-6) continue;          // superseded entry
    if (size > heap.length - 9) return null;
    const x = i % W, y = (i / W) | 0;
    // Do not explore a whole park to test a short hand-off across a
    // wall. Even an all-diagonal shortcut must fit both halves of the walk.
    if (within !== undefined && Math.max(Math.abs(x - fx), Math.abs(y - fy)) +
        Math.max(Math.abs(x - gx), Math.abs(y - gy)) > within) continue;
    const N = y > 0 && !shut(hEdge(w, x, y)), S = y < w.h - 1 && !shut(hEdge(w, x, y + 1));
    const E = x < W - 1 && !shut(vEdge(w, x + 1, y)), O = x > 0 && !shut(vEdge(w, x, y));
    if (N) reach(i - W, i, 1); else if (ladder && y > 0) reach(i - W, i, 1, CLIMB);
    if (E) reach(i + 1, i, 1); else if (ladder && x < W - 1) reach(i + 1, i, 1, CLIMB);
    if (S) reach(i + W, i, 1); else if (ladder && y < w.h - 1) reach(i + W, i, 1, CLIMB);
    if (O) reach(i - 1, i, 1); else if (ladder && x > 0) reach(i - 1, i, 1, CLIMB);
    // Cut corners across grass only, and only when all four sides of the corner are open.
    if (cost[i] === PATH) continue;
    if (N && E) corner(i, x, y, 1, -1);
    if (S && E) corner(i, x, y, 1, 1);
    if (S && O) corner(i, x, y, -1, 1);
    if (N && O) corner(i, x, y, -1, -1);
  }
  function corner(i: number, x: number, y: number, dx: number, dy: number): void {
    const j = i + dx + dy * W;
    if (!inside(w, x + dx, y + dy) || cost[j] === PATH || cost[i + dx] === SOLID || cost[i + dy * W] === SOLID) return;
    if (shut(hEdge(w, x + dx, dy > 0 ? y + 1 : y)) || shut(vEdge(w, dx > 0 ? x + 1 : x, y + dy))) return;
    reach(j, i, DIAGONAL);
  }
  if (stamp[to] !== run) return null;
  const out: number[] = [];
  for (let i = to; i !== from; i = prev[i]) out.push(i);
  return within !== undefined && out.length > within ? null : out.reverse();
}

/** Closest tile to `tile` that can be stood on without entering another exhibit, or -1. */
export function standable(s: Sim, tile: number, max = 6): number {
  const w = s.state.world, { cost } = grid(s), x = tx(w, tile), y = ty(w, tile), home = s.d.exhibitAt[tile];
  let best = -1, bd = Infinity;
  for (let dy = -max; dy <= max; dy++) for (let dx = -max; dx <= max; dx++) {
    if (!inside(w, x + dx, y + dy)) continue;
    const i = tile + dx + dy * w.w, d = dx * dx + dy * dy;
    if (d < bd && cost[i] !== SOLID && s.d.exhibitAt[i] === home) { bd = d; best = i; }
  }
  return best;
}

/** Can a member of staff still step between two neighbouring tiles of a route? Only service gates open, unless they have a ladder with them. */
export function stepClear(s: Sim, a: number, b: number, ladder = false): boolean {
  if (a === b) return true;
  const w = s.state.world, W = w.w, ax = a % W, ay = (a / W) | 0, dx = b % W - ax, dy = ((b / W) | 0) - ay, at = s.d.exhibitAt;
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || grid(s).cost[b] === SOLID) return false;
  if (ladder) return true;
  const shut = (e: number, p: number, q: number) => w.barrier[e] !== 0 && s.d.byId.exhibit(at[p])?.gate !== e && s.d.byId.exhibit(at[q])?.gate !== e;
  const h = (x: number, p: number, q: number) => shut(hEdge(w, x, dy > 0 ? ay + 1 : ay), p, q), v = (y: number, p: number, q: number) => shut(vEdge(w, dx > 0 ? ax + 1 : ax, y), p, q);
  if (!dx) return !h(ax, a, b);
  if (!dy) return !v(ay, a, b);
  return !v(ay, a, a + dx) && !h(ax, a, a + dy * W) && !v(ay + dy, a + dy * W, b) && !h(ax + dx, a + dx, b);
}
/** Tenths of a tile's worth of effort to cross: 10 on a path, more on grass, most in water. */
export const footing = (s: Sim, tile: number): number => grid(s).cost[tile] || GROUND;
/** Closest open ground outside an exhibit from which work can be done over the fence, or -1. */
export function overTheFence(s: Sim, e: Exhibit, from: number): number {
  const w = s.state.world, { cost } = grid(s);
  let best = -1, bd = Infinity;
  for (const t of e.tiles) for (const n of [t - w.w, t + w.w, t % w.w ? t - 1 : -1, (t + 1) % w.w ? t + 1 : -1]) {
    if (n < 0 || n >= cost.length || s.d.exhibitAt[n] || cost[n] === SOLID) continue;
    const d = (tx(w, n) - tx(w, from)) ** 2 + (ty(w, n) - ty(w, from)) ** 2;
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
