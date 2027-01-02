import { mapGallery } from '../core/gallery.ts';
// Grow a zoo without scaling a single exhibit. The street stays on the
// south side, so every old position has the same whole-tile translation.
import type { Exhibit, GameState, LinePlan, Sim, World } from '../core/types.ts';
import { MAX_SIDE } from '../core/types.ts';
import { MAX_SAVE_CHARS } from '../core/game.ts';
import { clamp, edgeInfo, hEdge, vEdge } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { MAP_SIZES, newDesign, starterLines } from '../content/zoo-design.ts';
import { isRegion, type RegionId } from '../content/regions.ts';
import { BASE_LEVEL, MAX_STEP, plantSite } from './world.ts';
import { customLand } from './designer.ts';
import { readState, writeState } from './save.ts';
import { loadSim } from './sim.ts';

export function expansionSizes(s: GameState) {
  const { w, h } = s.world;
  if (w !== h || w >= MAX_SIDE || (!s.design && s.scenario !== 'sandbox')) return [];
  return MAP_SIZES.filter(n => n > w);
}

export function expansionOffset(current: number, size: number) {
  return { dx: Math.floor(size / 2) - Math.floor(current / 2), dy: size - current };
}

type Point = { x: number; y: number };

export function extensionLand(s: GameState, size: number, region?: RegionId) {
  return customLand({
    ...newDesign(), size, seed: String(s.seed), climate: s.climate, region,
    terrain: 'plain', trees: region ? 22 : 0, hills: 0, water: 0,
  });
}

/** A coordinate, a row-major tile address and a fence edge are three
 * different things. IDs of residents, trees, stops on ropes, buildings
 * and exhibits remain unchanged. So do relative offsets on a lure. */
function translate(s: GameState, size: number, region?: RegionId) {
  const old = s.world, n = old.w, { dx, dy } = expansionOffset(n, size);
  const move = (p: Point) => { p.x += dx; p.y += dy; };
  const tile = (t: number) => t < 0 ? t : t % n + dx + (Math.floor(t / n) + dy) * size;
  const edge = (e: number) => {
    if (e < 0) return e;
    const { x, y, horizontal } = edgeInfo(old, e);
    return (horizontal ? hEdge : vEdge)(w, x + dx, y + dy);
  };
  const translateGrid = <T>(record: Record<number, T>) =>
    Object.fromEntries(Object.entries(record).map(([k, v]) => [tile(Number(k)), v]));
  const line = (l: LinePlan) => { for (const stop of l.stops) stop.tile = tile(stop.tile); };
  const home = (e: Exhibit) => {
    e.tiles = e.tiles.map(tile);
    e.gate = edge(e.gate);
    e.foodAt = tile(e.foodAt);
    if (e.gallery) e.gallery=mapGallery(e.gallery,tile);
    if(e.aviary)e.aviary={...mapGallery(e.aviary,tile),closed:e.aviary.closed};
    if (e.feedingSpot !== undefined) e.feedingSpot = tile(e.feedingSpot);
  };

  const seed = s.seed, land = extensionLand(s, size, region);
  const w: World = land.world;
  // Keep the new ownership mask. The former unowned margins now join
  // the surrounding land. Preserve the entire old soil and fence mesh.
  if (old.edging) w.edging = new Uint8Array(size * size);
  for (const k of ['terrain', 'path', 'litter', 'edging'] as const) {
    const src = old[k], dst = w[k];
    if (src && dst) for (let y = 0; y < n; y++)
      dst.set(src.subarray(y * n, (y + 1) * n), tile(y * n));
  }
  for (let i = 0; i < old.barrier.length; i++) if (old.barrier[i]) {
    const j = edge(i);
    w.barrier[j] = old.barrier[i];
    w.barrierCond[j] = old.barrierCond[i];
  }
  // Taper to level land outwards. Relaxing the entire new map could
  // lower a summit, a pool or an occupied foundation in the old zoo.
  for (let j = 0; j <= size; j++) for (let i = 0; i <= size; i++) {
    const x = clamp(i - dx, 0, n), y = clamp(j - dy, 0, n);
    const step = (Math.abs(x + dx - i) + Math.abs(y + dy - j)) * MAX_STEP;
    const level = old.heights[x + y * (n + 1)];
    w.heights[i + j * (size + 1)] = clamp(BASE_LEVEL, level - step, level + step);
  }
  s.world = w;
  move(s.entrance);
  if (s.openingView) move(s.openingView);
  if (s.design) {
    const d = s.design;
    d.size = size;
    d.marks = translateGrid(d.marks);
    if (d.patches) d.patches = translateGrid(d.patches);
    starterLines(d).forEach(line);
  }
  s.transport?.forEach(line);
  for(const district of s.districts??[])district.paths=district.paths.map(tile);
  s.props.forEach(move);
  if (region) for (const p of land.plants) {
    const { x, y } = plantSite(p, size);
    if (x >= dx && x < dx + n && y >= dy) continue;
    s.props.push({ id: s.nextId++, x, y, def: p.def, wild: true,
      rot: Math.floor(hash2(p.tile, 1, seed) * 628) / 100,
      scale: Math.round(85 + hash2(p.tile, 2, seed) * 30) / 100 });
  }
  for (const b of s.buildings) {
    move(b);
    if (b.feeding) b.feeding.tile = tile(b.feeding.tile);
  }
  s.exhibits.forEach(home);
  s.waste?.forEach(move);
  for (const r of s.ruins ?? []) home(r.exhibit);
  for (const f of s.fallen ?? []) f.edge = edge(f.edge);
  for (const m of s.messages) if (m.at) move(m.at);
  for (const l of s.letters ?? []) if (l.at) move(l.at);
  if (s.guestSurvey) for (const r of [s.guestSurvey.today, s.guestSurvey.month, s.guestSurvey.last])
    for (const row of r.issues ?? []) row[4] = tile(row[4]);
  for (const list of [s.animals, s.guests, s.staff]) for (const a of list) {
    move(a);
    a.px += dx;
    a.py += dy;
  }
  for (const a of s.animals) {
    a.tx += dx;
    a.ty += dy;
    if (a.nest) a.nest = { ...a.nest, tile: tile(a.nest.tile) };
    if (a.flight) move(a.flight);
    if (a.ledge) {
      move(a.ledge);
      a.ledge.fromX += dx;
      a.ledge.fromY += dy;
    }
  }
  for (const g of s.guests) {
    g.path = g.path.map(tile);
    g.goal.tile = tile(g.goal.tile);
    if (g.visit) {
      g.visit.at = tile(g.visit.at);
      for (const loss of g.visit.losses ?? []) loss[2] = tile(loss[2]);
      if (g.visit.sx >= 0) { g.visit.sx += dx; g.visit.sy += dy; }
    }
    if (g.journey) {
      g.journey.from = tile(g.journey.from);
      g.journey.to = tile(g.journey.to);
    }
  }
  for (const p of s.staff) {
    p.path = p.path.map(tile);
    if(p.patrol)p.patrol.stops=p.patrol.stops.map(tile);
    p.task.tile = tile(p.task.tile);
    if (p.task.type === 'repair') p.task.id = edge(p.task.id);
    if (p.task.type === 'sweep') p.task.id = tile(p.task.id);
    if (p.duty) {
      if (p.duty.sx >= 0) { p.duty.sx += dx; p.duty.sy += dy; }
      p.duty.skip = []; // a formerly blocked job might be reachable now
    }
    if (p.dive) {
      p.dive.outside = tile(p.dive.outside);
      p.dive.tiles = p.dive.tiles.map(tile);
    }
  }
}

/** Stage the entire move on a copy. A failed expansion, including an
 * over-size file, leaves the live zoo and its undo history untouched. */
export function expandZoo(source: Sim, size: number, region?: RegionId): Sim {
  if (!expansionSizes(source.state).includes(size)) throw Error('Choose a larger map for a custom or Freeform zoo.');
  if (region !== undefined && !isRegion(region)) throw Error('Choose a landscape for the new land.');
  // Round-tripping separates any aliased objects in live task and message state.
  const s = readState(writeState(source.state)).state;
  if (s.openingPlan) {
    const plan = readState(s.openingPlan).state;
    if (!plan.planning || plan.world.w !== s.world.w || plan.world.h !== s.world.h)
      throw Error('The saved opening plan does not match this park.');
    translate(plan, size, region);
    s.openingPlan = writeState(plan);
  }
  translate(s, size, region);
  const text = writeState(s);
  if (text.length > MAX_SAVE_CHARS) throw Error('This expanded park is too large to save.');
  return loadSim(text);
}
