// A ready-made place turned and set down on the map: which tile gets what. The ghost and the command both read this drawing, so what is shown is
// what is built. Nothing here looks at the zoo until `reach` asks where the paths meet.
import type { BuildingId, PathId, PlaceCommand, PlaceId, Prop, PropId, Rot, Sim, TerrainId } from '../core/types.ts';
import { BUILDINGS, PATHS, PLACES, PROPS, TERRAIN } from '../content/index.ts';
import { DIRS, footprint, idx, inside, tileEdges } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { connected } from './paths.ts';

export interface PlaceTile { x: number; y: number; path: boolean; built: boolean; soil?: TerrainId; plants: Omit<Prop, 'id'>[] }
export interface PlaceStand { def: BuildingId; x: number; y: number; rot: Rot }
/** Where the path is meant to come in: the tile outside the place, and which way out it lies. */
export interface PlaceJoin { x: number; y: number; rot: Rot }
export interface PlaceLayout { width: number; depth: number; path: PathId; tiles: PlaceTile[]; stands: PlaceStand[]; joins: PlaceJoin[] }

const BENCH: Record<string, Rot> = { v: 0, '<': 1, '^': 2, '>': 3 };
/** The way out in DIRS (north, east, south, west) for a front that looks south, west, north or east. */
export const OUT = [DIRS[2], DIRS[3], DIRS[0], DIRS[1]] as const;

export const placeSize = (id: PlaceId, rot: Rot = 0): [number, number] => footprint({ w: PLACES[id].plan[0].length, d: PLACES[id].plan.length }, rot);

export function placeFor(cmd: PlaceCommand): PlaceLayout {
  const def = PLACES[cmd.place], { rot } = cmd, w0 = def.plan[0].length, d0 = def.plan.length, [width, depth] = placeSize(def.id, rot);
  // A building is known by its north-west tile and a plant by the point it grows on, so each turns with a footprint of its own.
  const turn = (x: number, y: number, fw: number, fd: number) => ({
    x: cmd.x + (rot === 1 ? d0 - y - fd : rot === 2 ? w0 - x - fw : rot === 3 ? y : x),
    y: cmd.y + (rot === 1 ? x : rot === 2 ? d0 - y - fd : rot === 3 ? w0 - x - fw : y),
  });
  const tiles: PlaceTile[] = [], stands: PlaceStand[] = [];
  const stand = (id: BuildingId, x: number, y: number, r: Rot) => { const [fw, fd] = footprint(BUILDINGS[id], r); stands.push({ def: id, ...turn(x, y, fw, fd), rot: ((r + rot) % 4) as Rot }); };
  for (const b of def.stands) stand(...b);
  def.plan.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return;
    const bed = def.beds[c], wet = c === '=' || c === '~' || (!!bed && c === c.toLowerCase()), path = c === ':' || c === '=' || c in BENCH;
    if (c in BENCH) stand('bench', i, j, BENCH[c]);
    const whole = !!bed && bed.length < 4, look = whole ? bed[1] as number | undefined : undefined;
    const plants = (whole ? [bed[0] as PropId] : (bed ?? []) as (PropId | 0)[]).flatMap((id, q) => {
      if (!id) return [];
      // Each plant leans and grows a little differently, and the same way wherever the place is put. Clipped shapes stand straight.
      const seed = (j * w0 + i) * 4 + q, at = turn(i + (whole ? 0.5 : 0.25 + 0.5 * (q & 1)), j + (whole ? 0.5 : 0.25 + 0.5 * (q >> 1)), 0, 0), lean = look ?? (PROPS[id].kind === 'garden' ? 0 : hash2(seed, 1, 41) * 6.28);
      return [{ def: id, ...at, rot: (lean + (4 - rot) * Math.PI / 2) % (2 * Math.PI), scale: Math.round(88 + hash2(seed, 2, 41) * 24) / 100 }];
    });
    tiles.push({ ...turn(i, j, 1, 1), path, built: c === '#', soil: wet ? def.pond : path ? undefined : def.soil, plants });
  }));
  const joins = def.joins.map(([i, j, r]) => { const out = ((r + rot) % 4) as Rot, at = turn(i, j, 1, 1); return { x: at.x + OUT[out][0], y: at.y + OUT[out][1], rot: out }; });
  return { width, depth, path: def.path, tiles, stands, joins };
}

const drawn = (id: PlaceId) => placeFor({ type: 'place', place: id, x: 0, y: 0, rot: 0 });
/** What it comes to on bare, level ground, for the price in the catalog. The ghost knows what is there already. */
export function placeBill(id: PlaceId): { cost: number; upkeep: number; width: number; depth: number } {
  const { width, depth, path, stands, tiles } = drawn(id);
  let cost = 0, upkeep = 0;
  for (const t of tiles) { if (t.path) cost += PATHS[path].cost; if (t.soil) cost += TERRAIN[t.soil].cost; for (const p of t.plants) cost += PROPS[p.def].cost; }
  for (const b of stands) { cost += BUILDINGS[b.def].cost; upkeep += BUILDINGS[b.def].upkeep; }
  return { cost, upkeep, width, depth };
}
/** Everything in a place that has to be researched before it can be built. */
export function placeResearch(id: PlaceId): string[] {
  const { path, stands, tiles } = drawn(id);
  return [...new Set([PATHS[path], ...stands.map(b => BUILDINGS[b.def]), ...tiles.flatMap(t => t.plants.map(p => PROPS[p.def]))].map(d => d.research).filter((r): r is string => !!r))];
}

/** How a place would lie among the paths. `open`: guests can walk in from the gate. `joined`: it touches a path, wherever that leads. Each marked way in is
 *  open where a path meets it. `seen`: there is an exhibit within two tiles on the side a view looks to. */
export function reach(s: Sim, plan: PlaceLayout, view: Rot | null = null): { open: boolean; joined: boolean; joins: (PlaceJoin & { open: boolean })[]; seen: boolean } {
  const w = s.state.world, own = new Set(plan.tiles.map(t => t.y * w.w + t.x)), paths = plan.tiles.filter(t => t.path && inside(w, t.x, t.y));
  /** The path tile one step out from a tile of the place, or on it already. -1 for none, and none is seen through a fence. */
  const on = (x: number, y: number) => (inside(w, x, y) && w.path[idx(w, x, y)] ? idx(w, x, y) : -1);
  const out = (x: number, y: number, d: number) => { const [dx, dy] = DIRS[d]; return own.has((y + dy) * w.w + x + dx) || w.barrier[tileEdges(w, x, y)[d]] ? -1 : on(x + dx, y + dy); };
  const joins = plan.joins.map(j => { const [dx, dy] = OUT[j.rot], x = j.x - dx, y = j.y - dy; return { ...j, open: on(x, y) >= 0 || (inside(w, x, y) && out(x, y, (j.rot + 2) % 4) >= 0) }; });
  const met = paths.flatMap(t => [on(t.x, t.y), ...[0, 1, 2, 3].map(d => out(t.x, t.y, d))]).filter(t => t >= 0);
  const seen = view !== null && paths.some(t => [1, 2].some(n => { const x = t.x + OUT[view][0] * n, y = t.y + OUT[view][1] * n; return inside(w, x, y) && s.d.exhibitAt[idx(w, x, y)] > 0; }));
  return { open: met.some(t => connected(s, t)), joined: met.length > 0, joins, seen };
}
