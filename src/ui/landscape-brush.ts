import { flat, idx, inside } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { growsOn } from '../core/roots.ts';
import type { Command, Sim, TerrainId } from '../core/types.ts';
import type { Landscape } from '../content/wilds.ts';
import { PROPS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { noise } from '../sim/world.ts';

const BESIDE = [[0, -1], [-1, 0], [1, 0], [0, 1]] as const;

/** Sample the same larger landscape with every stroke. Overlapping drags
 * can extend a creek or meadow without a seam or a second charge. */
export function landscapeStroke(sim: Sim, land: Landscape, brush: readonly number[]): Extract<Command, { type: 'terrain' }> {
  const { world: w, seed } = sim.state,
    d = sim.d;
  const tiles: number[] = [],
    soils: TerrainId[] = [];
  const dry = !TERRAIN[land.pond].water;                  // a sand channel may run down a slope, or along the floor of a tank
  const n = seed + TERRAIN_IDS.indexOf(land.banks[0]) * 37;
  // Everything about a tile follows from where it is, its neighbors included, so strokes still meet without a seam.
  const known = new Map<number, number>(), near = (x: number, y: number) => BESIDE.map(([i, j]) => [x + i, y + j] as const);
  const keep = (salt: number, x: number, y: number, work: () => number) => {
    const key = ((y + 8) * 4096 + x + 8) * 2 + salt, had = known.get(key);
    if (had !== undefined) return had;
    const v = work(); known.set(key, v); return v;
  };
  /** Low enough to hold the pond. */
  const low = (x: number, y: number) => keep(0, x, y, () => {
    if (!inside(w, x, y)) return 0;
    const t = idx(w, x, y);
    if (w.path[t] || d.buildingAt[t] || (!dry && (d.byId.exhibit(d.exhibitAt[t])?.tank || !flat(w, x, y)))) return 0;
    return 0.56 * noise((x + 0.5) / 4, (y + 0.5) / 3, n) + 0.32 * noise(x / 2, y / 2, n + 7) + 0.12 * hash2(x, y, n + 33) < land.waterline ? 1 : 0;
  });
  const lows = (x: number, y: number) => near(x, y).filter(([i, j]) => low(i, j));
  /** A pond is three tiles at least. Anything smaller is a puddle, and stays dry. */
  const pond = (x: number, y: number) => {
    if (!low(x, y)) return false;
    const beside = lows(x, y);
    return beside.length > 1 || beside.some(([i, j]) => lows(i, j).length > 1);
  };
  const patch = (x: number, y: number) => keep(1, x, y, () => {
    const b = 0.69 * noise(x / 3.2, y / 2.3, n + 3) + 0.31 * hash2(x, y, n + 17);
    return b < 0.56 ? 0 : b < 0.71 ? 1 : 2;
  });
  /** A lone tile of one soil takes after what is mostly round it. */
  const soil = (x: number, y: number) => {
    const own = patch(x, y), round = near(x, y).map(([i, j]) => patch(i, j)), count = (k: number) => round.filter((q) => q === k).length;
    return round.includes(own) ? own : round.reduce((a, k) => (count(k) > count(a) ? k : a));
  };
  for (const t of brush) {
    if (!w.owned[t] || w.path[t] || d.buildingAt[t]) continue;
    const x = t % w.w,
      y = Math.floor(t / w.w);
    const tank = d.byId.exhibit(d.exhibitAt[t])?.tank;
    const bank = land.banks[soil(x, y)];
    let id = pond(x, y) ? land.pond : bank;
    // Existing plants have priority over the shoreline, including
    // water lilies planted in a previous pass. Never drown a grove.
    const plants = d.propsAt.get(t);
    if (!tank && plants?.length && plants.some((p) => !growsOn(PROPS[p.def], TERRAIN[id].water ?? null))) {
      id = id === bank ? land.pond : bank;
      if ((id === land.pond && !dry && !flat(w, x, y)) || plants.some((p) => !growsOn(PROPS[p.def], TERRAIN[id].water ?? null))) continue;
    }
    tiles.push(t);
    soils.push(id);
  }
  return { type: 'terrain', terrain: land.banks[0], tiles, soils };
}
