// Drawing tools for a park without a ruler: curved walks, water and exhibits with natural outlines, hills in terraces and planting in groves and beds.
// Everything ends in ordinary commands, checked the way the game checks a player's. Used by tools/willow.ts.
import { BUILDINGS, PROPS, SPECIES, TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import type { Layout } from '../src/content/wilds.ts';
import { footprint, idx } from '../src/core/grid.ts';
import { growsOn } from '../src/core/roots.ts';
import { isPost, REACH } from '../src/core/treetops.ts';
import { hash2 } from '../src/core/rng.ts';
import type { BarrierId, BuildingId, Command, EdgingId, PaintId, PathId, PropId, Rot, SetupKit, SpeciesId, TerrainId } from '../src/core/types.ts';
import { rimEdges } from '../src/sim/exhibits.ts';
import { idealLeaf, leafOf } from '../src/sim/suitability.ts';
import { noise } from '../src/sim/world.ts';
import { composeMix } from '../src/ui/planting-layout.ts';

export type P = [x: number, y: number];

/* ------------------------------------------------------------------ lines and shapes */
/** A smooth line through the points, a point every quarter tile or so. */
export function smoothLine(pts: P[], closed = false): P[] {
  const out: P[] = [], n = pts.length, at = (i: number): P => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], steps = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 4));
    for (let k = 0; k < steps; k++) {
      const t = k / steps, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
/** A rounded shape: `wob` is how far its edge wanders, `turn` how it lies, in degrees. The higher `full`, the longer its straight sides: 2 is an oval, and a fence along 3 has fewer corners. */
export function blob(cx: number, cy: number, rx: number, ry: number, turn = 0, wob = 0.1, seed = 1, full = 2): P[] {
  const a0 = turn * Math.PI / 180, out: P[] = [];
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * Math.PI * 2, r = (Math.abs(Math.cos(a)) ** full + Math.abs(Math.sin(a)) ** full) ** (-1 / full) * (1 + wob * (0.7 * Math.sin(2 * a + 6.28 * hash2(seed, 1)) + 0.6 * Math.sin(3 * a + 6.28 * hash2(seed, 2)) + 0.3 * Math.sin(5 * a + 6.28 * hash2(seed, 3)))), u = Math.cos(a) * rx * r, v = Math.sin(a) * ry * r;
    out.push([cx + u * Math.cos(a0) - v * Math.sin(a0), cy + u * Math.sin(a0) + v * Math.cos(a0)]);
  }
  return out;
}
export const within = (shape: P[], x: number, y: number): boolean => {
  let odd = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) { const [ax, ay] = shape[i], [bx, by] = shape[j]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) odd = !odd; }
  return odd;
};
/** Distance to a line, and how far along it the nearest place is. */
export function nearest(line: P[], x: number, y: number): { d: number; i: number } {
  let d = Infinity, i = 0;
  for (const [k, [a, b]] of line.entries()) { const e = Math.hypot(a - x, b - y); if (e < d) { d = e; i = k; } }
  return { d, i };
}

export interface Species { id: SpeciesId; m: number; f: number; young?: number }
export interface HomePlan {
  name: string; tiles: Set<number>; who: Species[];
  fence: BarrierId; fences?: [BarrierId, (x: number, y: number) => boolean][];     // another kind where the test says so: the middle of the edge
  stain?: PaintId;
  soils: [TerrainId, number][];                                                    // dry ground and its share, the main one first
  pools?: { shape: P[]; water: TerrainId; shore?: TerrainId }[];
  hill?: [x: number, y: number, r: number, level: number][];
  build?: [BuildingId, number, number, Rot?][];
  specimens?: [PropId, number, number][];                                          // placed by hand, before the rest
  trees: PropId[]; low: PropId[]; rocks: PropId[]; float?: PropId[]; leaf?: number; stone?: number; clear?: P[];   // clear: ground to leave open, with its reach of 2.5 tiles
  stand?: P;
}

export function gardener(z: SetupKit) {
  const s = z.sim, st = s.state, w = st.world, at = (x: number, y: number) => idx(w, x, y), X = (t: number) => t % w.w, Y = (t: number) => Math.floor(t / w.w);
  const run = (cmd: Command) => { const o = s.apply(cmd); if (!o.ok || o.bad?.length) throw Error(JSON.stringify(cmd).slice(0, 160) + ' ' + (o.reason ?? '') + (o.bad ? ' at ' + o.bad.slice(0, 12).map(t => [X(t), Y(t)].join(',')).join(' ') : '')); return o; };
  const every = (f: (x: number, y: number) => boolean): Set<number> => { const out = new Set<number>(); for (let y = 2; y < w.h - 1; y++) for (let x = 2; x < w.w - 2; x++) if (f(x, y)) out.add(at(x, y)); return out; };
  /** No tile left hanging by one side, and no notch a single tile wide. */
  const neat = (tiles: Set<number>, rounds = 4): Set<number> => {
    const out = new Set(tiles), sides = (t: number) => [t - 1, t + 1, t - w.w, t + w.w].filter(q => out.has(q)).length;
    for (let n = 0; n < rounds; n++) { let same = true; for (const t of [...out]) if (sides(t) < 2) { out.delete(t); same = false; } for (const t of [...out]) for (const q of [t - 1, t + 1, t - w.w, t + w.w]) if (!out.has(q) && sides(q) > 2) { out.add(q); same = false; } if (same) break; }
    return out;
  };
  const area = (shape: P[]) => neat(every((x, y) => within(shape, x + 0.5, y + 0.5)));
  /** The tiles under a line of some width, joined from side to side all the way. */
  const ribbon = (line: P[], width: number): Set<number> => {
    const out = every((x, y) => nearest(line, x + 0.5, y + 0.5).d <= width / 2 + (width < 2 ? 0.05 : 0));
    let last = -1;
    for (const [x, y] of line) { const t = at(Math.floor(x), Math.floor(y)); if (last >= 0 && t !== last && X(t) !== X(last) && Y(t) !== Y(last) && !out.has(at(X(t), Y(last))) && !out.has(at(X(last), Y(t)))) out.add(at(X(t), Y(last))); out.add(t); last = t; }
    return out;
  };
  const path = (tiles: Iterable<number>, kind: PathId, edging?: EdgingId | null) => run({ type: 'path', tiles: [...tiles], path: kind, ...(edging !== undefined ? { edging } : {}) });
  const free = (t: number) => !!w.owned[t] && !w.path[t] && !s.d.exhibitAt[t] && !s.d.buildingAt[t];
  /** Plants in a layout, on whatever ground is free among the tiles. */
  const plant = (tiles: Iterable<number>, mix: PropId[], layout: Layout, density: 'light' | 'natural' | 'lush' = 'natural') => {
    const items = composeMix(s, [...tiles].filter(free), mix, layout, density).filter(p => s.preview({ type: 'prop', items: [p] }).ok);
    if (items.length) s.apply({ type: 'prop', items }); return items.length;
  };
  /** Plants by hand. What does not fit is an error. */
  const put = (def: PropId, x: number, y: number, rot?: number, scale?: number) => run({ type: 'prop', items: [{ def, x, y, ...(rot !== undefined ? { rot } : {}), ...(scale !== undefined ? { scale } : {}) }] });

  /** A bed: plants shoulder to shoulder, `thick` to a tile, one kind drifting into the next. Next to a path nothing in it stands tall. */
  const bed = (tiles: Iterable<number>, kinds: PropId[], thick = 3, grain = 2.6) => {
    const items: { def: PropId; x: number; y: number }[] = [], byWalk = (t: number) => [1, -1, w.w, -w.w].some(q => w.path[t + q]);
    for (const t of tiles) { if (!free(t) || s.d.propsAt.get(t)?.length) continue;
      const edge = byWalk(t), wet = !!TERRAIN[TERRAIN_IDS[w.terrain[t]]].water, fit = kinds.filter(k => PROPS[k].kind !== 'tree' && growsOn(PROPS[k], wet ? 'fresh' : null) && (!edge || PROPS[k].height <= 0.6)); if (!fit.length) continue;
      const n = Math.floor(thick + hash2(t, 61, st.seed)), turn = Math.floor(hash2(t, 62, st.seed) * 4), v = noise(X(t) / grain, Y(t) / grain, st.seed + 63);
      for (let k = 0; k < Math.min(4, n); k++) { const q = (turn + [0, 3, 1, 2][k]) % 4, u = Math.min(0.999, Math.max(0, (v - 0.5) * 1.5 + 0.5 + 0.25 * (hash2(t, 64 + k, st.seed) - 0.5))); items.push({ def: fit[Math.floor(u * fit.length)], x: X(t) + 0.25 + 0.5 * (q & 1), y: Y(t) + 0.25 + 0.5 * (q >> 1) }); } }
    const good = items.filter(p => s.preview({ type: 'prop', items: [p] }).ok); if (good.length) s.apply({ type: 'prop', items: good }); return good.length;
  };
  /** A grove: trees stand close in some places and leave a glade in others, never in a row, kinds in company with their own. */
  const grove = (tiles: Iterable<number>, kinds: PropId[], gap = 2, share = 1) => {
    const list = [...tiles].filter(t => free(t) && !s.d.propsAt.get(t)?.length && ![1, -1, w.w, -w.w, w.w + 1, w.w - 1, -w.w + 1, -w.w - 1].some(q => w.path[t + q])).sort((a, b) => hash2(a, 71, st.seed) - hash2(b, 71, st.seed)), stood: number[] = [];
    for (const t of s.state.props) if (PROPS[t.def].kind === 'tree') stood.push(at(Math.floor(t.x), Math.floor(t.y)));
    const items: { def: PropId; x: number; y: number }[] = [];
    for (const t of list) { const thick = noise(X(t) / 3.7, Y(t) / 3.7, st.seed + 77), room = gap * (thick > 0.5 ? 0.74 : 1.35);
      if (thick < 0.34 || hash2(t, 72, st.seed) > share || stood.some(q => Math.hypot(X(q) - X(t), Y(q) - Y(t)) < room)) continue;
      const def = kinds[Math.min(kinds.length - 1, Math.floor(Math.min(0.999, Math.max(0, (noise(X(t) / 4, Y(t) / 4, st.seed + 73) - 0.5) * 1.6 + 0.5 + 0.4 * (hash2(t, 74, st.seed) - 0.5))) * kinds.length))], big = PROPS[def].size === 2, it = { def, x: X(t) + (big ? 0.5 : 0.25 + 0.5 * Math.floor(hash2(t, 75, st.seed) * 2)), y: Y(t) + (big ? 0.5 : 0.25 + 0.5 * Math.floor(hash2(t, 76, st.seed) * 2)) };
      if (s.preview({ type: 'prop', items: [it] }).ok) { items.push(it); stood.push(t); } }
    if (items.length) s.apply({ type: 'prop', items }); return items.length;
  };

  /** Where trees stand together their shade joins, and something else covers the ground: moss under oaks, needles under pines. */
  const shade = (kind: (x: number, y: number) => TerrainId | null) => {
    const near = new Map<number, number>(); for (const t of s.state.props) if (PROPS[t.def].kind === 'tree') { const x = Math.floor(t.x), y = Math.floor(t.y); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.hypot(i, j) < 2.1) { const q = at(x + i, y + j); near.set(q, (near.get(q) ?? 0) + (Math.hypot(i, j) < 1.2 ? 1 : 0.5)); } }
    z.paint(2, 2, w.w - 4, w.h - 3, (x, y): TerrainId | null => { const t = at(x, y); return free(t) && !TERRAIN[TERRAIN_IDS[w.terrain[t]]].water && (near.get(t) ?? 0) >= 1.5 ? kind(x, y) : null; });
  };

  /** An exhibit in one go: ground, water, hills, plants, rocks, shelter, toys, fence and family. */
  function home(o: HomePlan) {
    const tiles = [...o.tiles].sort((a, b) => a - b), set = o.tiles, n = tiles.length, seed = st.seed + tiles[0];
    const x0 = Math.min(...tiles.map(X)), x1 = Math.max(...tiles.map(X)), y0 = Math.min(...tiles.map(Y)), y1 = Math.max(...tiles.map(Y)), all = [x0, y0, x1 - x0 + 1, y1 - y0 + 1] as const;
    for (const t of tiles) if (w.path[t] || s.d.buildingAt[t] || s.d.exhibitAt[t]) throw Error(`${o.name}: ${X(t)},${Y(t)} is taken`);
    s.apply({ type: 'bulldoze', tiles, what: 'props' });
    const plots = new Set<number>();
    for (const h of o.hill ?? []) z.hill(...h);
    // Water, then the shore round it, then the other soils in patches that follow no line.
    const ground = new Map<number, TerrainId>(), pool = new Set<number>(), depth = new Map<number, number>(); for (const t of tiles) ground.set(t, o.soils[0][0]);
    for (const p of o.pools ?? []) for (const t of tiles) if (within(p.shape, X(t) + 0.5, Y(t) + 0.5)) { ground.set(t, p.water); pool.add(t); }
    const shoreAt = (t: number) => { let d = 9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (pool.has(t + j * w.w + i)) d = Math.min(d, Math.hypot(i, j)); return d; };
    if (pool.size) for (const t of tiles) depth.set(t, shoreAt(t));
    const dry = tiles.filter(t => !pool.has(t)), taken = new Set<number>();
    for (const [k, [soil, share]] of o.soils.slice(1).entries()) {
      const wet = pool.size && ['mud', 'sand', 'silt', 'peat', 'dunes', 'marsh'].includes(soil), rank = (t: number) => (wet ? 0.5 * depth.get(t)! : 0) + 1.5 * noise(X(t) / 3.4, Y(t) / 3.4, seed + 31 * k) + 0.2 * hash2(t, k, seed);
      for (const t of dry.filter(t => !taken.has(t)).sort((a, b) => rank(a) - rank(b)).slice(0, Math.round(share * n))) { ground.set(t, soil); taken.add(t); }
    }
    z.paint(...all, (x, y) => ground.get(at(x, y)) ?? null);
    const build = (list: HomePlan['build']) => {      // where it was drawn, or on the nearest spot that takes it
      for (const [def, x, y, rot = 0] of list ?? []) {
        const [fw, fd] = footprint(BUILDINGS[def], rot), fits = (i: number, j: number) => { for (let b = j; b < j + fd; b++) for (let a = i; a < i + fw; a++) { const t = at(a, b); if (!set.has(t) || s.d.buildingAt[t] || pool.has(t) !== (def === 'float_toy' && pool.size > 0)) return false; } return s.preview({ type: 'building', def, x: i, y: j, rot }).ok; };
        const spots: P[] = []; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) spots.push([x + i, y + j]);
        const to = spots.sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y)).find(p => fits(...p)); if (!to) throw Error(`${o.name}: no room for ${def}`);
        run({ type: 'building', def, x: to[0], y: to[1], rot });
      }
    };
    // The fence closes it first, so that whatever goes in is meant for an exhibit.
    const edges = rimEdges(w, tiles, t => set.has(t)), kinds = new Map<BarrierId, number[]>();
    for (const e of edges) { const n0 = w.w * (w.h + 1), flat = e < n0, r = e - n0, x = flat ? e % w.w + 0.5 : r % (w.w + 1), y = flat ? Math.floor(e / w.w) : Math.floor(r / (w.w + 1)) + 0.5, kind = o.fences?.find(([, f]) => f(x, y))?.[0] ?? o.fence; kinds.set(kind, [...kinds.get(kind) ?? [], e]); }
    for (const [barrier, list] of kinds) run({ type: 'barrier', edges: list, barrier });
    const e = s.d.byId.exhibit(s.d.exhibitAt[tiles[0]]); if (!e || e.tiles.length !== n) throw Error(`${o.name} is not closed`);
    build(o.build);
    for (const t of tiles) if (s.d.buildingAt[t]) plots.add(t);
    for (const [p, x, y] of o.specimens ?? []) put(p, x, y);
    // Nothing tall grows where a rope will hang.
    const posts = st.buildings.filter(b => isPost(b.def) && s.d.exhibitAt[at(b.x, b.y)] === e.id).map((b): P => { const [fw, fd] = footprint(BUILDINGS[b.def], b.rot); return [b.x + fw / 2, b.y + fd / 2]; }), roped = new Set(tiles.filter(t => posts.some((p, i) => posts.some((q, j) => { if (j <= i || Math.hypot(p[0] - q[0], p[1] - q[1]) > REACH) return false; const x = X(t) + 0.5, y = Y(t) + 0.5, dx = q[0] - p[0], dy = q[1] - p[1], u = Math.min(1, Math.max(0, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] + dx * u - x, p[1] + dy * u - y) < 0.85; }))));
    // As green and as rocky as those who live there like it. Trees along the back, which is north and east, low plants in clumps, and the middle open.
    const has = (t: number) => plots.has(t) || !!s.d.propsAt.get(t)?.length, near = (t: number, r: number) => (o.clear ?? []).some(([x, y]) => Math.hypot(X(t) + 0.5 - x, Y(t) + 0.5 - y) < r);
    const mean = (f: (id: SpeciesId) => number) => o.who.reduce((a, q) => a + f(q.id), 0) / o.who.length;
    let leaf = mean(id => idealLeaf(SPECIES[id])) * n * (o.leaf ?? 1.12), stone = Math.max(1, mean(id => SPECIES[id].rocks) * n / 10) * (o.stone ?? 1.1);
    for (const t of tiles) for (const p of s.d.propsAt.get(t) ?? []) { leaf -= leafOf(PROPS[p.def]); if (PROPS[p.def].kind === 'rock') stone -= PROPS[p.def].size; }
    const rim = (t: number) => { let d = 9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (!set.has(t + j * w.w + i)) d = Math.min(d, Math.max(Math.abs(i), Math.abs(j))); return d; };
    const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, back = (t: number) => ((X(t) + 0.5 - cx) / (x1 - x0 + 1) - (Y(t) + 0.5 - cy) / (y1 - y0 + 1));   // from -1 at the front to 1 at the back
    const open = dry.filter(t => !has(t)), items: { def: PropId; x: number; y: number }[] = [], used = new Set<number>(), spot = (def: PropId, t: number, k = 0) => { const big = PROPS[def].size === 2, q = Math.floor(hash2(t, 5, seed) * 4 + k) % 4; items.push({ def, x: X(t) + (big ? 0.5 : 0.25 + 0.5 * (q & 1)), y: Y(t) + (big ? 0.5 : 0.25 + 0.5 * (q >> 1)) }); };
    const woods = (t: number) => -1.5 * back(t) + 1.2 * noise(X(t) / 3, Y(t) / 3, seed + 7) + 0.35 * Math.abs(rim(t) - 1.5) + (near(t, 2.5) ? 9 : 0);
    if (o.trees.length) { let part = leaf * (o.low.length ? 0.62 : 1); const rows = open.filter(t => !roped.has(t)).sort((a, b) => woods(a) - woods(b)), stood: number[] = [];
      for (let k = 0; part > 0.1 && k < rows.length; k++) { const def = o.trees[Math.min(o.trees.length - 1, Math.floor(noise(X(rows[k]) / 4, Y(rows[k]) / 4, seed + 11) * 1.3 * o.trees.length) % o.trees.length)], d = PROPS[def], gap = d.size === 2 ? 2.2 : 1.5; if (stood.some(t => Math.hypot(X(t) - X(rows[k]), Y(t) - Y(rows[k])) < gap)) continue; spot(def, rows[k]); stood.push(rows[k]); used.add(rows[k]); part -= leafOf(d); leaf -= leafOf(d); } }
    if (o.rocks.length) { const rows = open.filter(t => !used.has(t) && !roped.has(t) && !near(t, 1.5)).sort((a, b) => noise(X(a) / 2.6, Y(a) / 2.6, seed + 17) - noise(X(b) / 2.6, Y(b) / 2.6, seed + 17)); for (let k = 0; stone > 0.3 && k < rows.length; k++) { const def = o.rocks[k % o.rocks.length]; if (PROPS[def].size === 2 && rim(rows[k]) < 2) continue; spot(def, rows[k]); used.add(rows[k]); stone -= PROPS[def].size; } }
    if (o.low.length) { const clump = (t: number) => noise(X(t) / 2.4, Y(t) / 2.4, seed + 9) + (depth.size ? 0.09 * Math.min(4, depth.get(t)!) : 0) - 0.12 * back(t) + (near(t, 2.5) ? 1 : 0), rows = open.filter(t => !used.has(t)).sort((a, b) => clump(a) - clump(b)); for (let k = 0; leaf > 0.08 && k < rows.length * 3; k++) { const t = rows[Math.floor(k / 3)], def = o.low[Math.floor(noise(X(t) / 3, Y(t) / 3, seed + 23) * 1.4 * o.low.length + hash2(k, 2, seed) * 0.8) % o.low.length]; spot(def, t, k % 3); leaf -= leafOf(PROPS[def]); } }
    for (const t of pool) if (o.float?.length && !has(t) && depth.size && hash2(t, 3, seed) < 0.3 && noise(X(t) / 2.5, Y(t) / 2.5, seed + 3) > 0.55) spot(o.float[Math.floor(hash2(t, 4, seed) * o.float.length)], t);
    for (const it of items) if (s.preview({ type: 'prop', items: [it] }).ok) run({ type: 'prop', items: [it] });
    const [px, py] = o.stand ?? [cx, cy];
    for (const q of o.who) z.animals(q.id, px, py, q.m, q.f, q.young ?? 0);
    run({ type: 'rename', ref: { type: 'exhibit', id: e.id }, name: o.name });
    if (o.stain) run({ type: 'stain', exhibit: e.id, stain: o.stain });
    return s.d.byId.exhibit(e.id)!;
  }
  return { at, X, Y, run, every, neat, area, ribbon, path, free, plant, put, bed, grove, shade, home };
}
