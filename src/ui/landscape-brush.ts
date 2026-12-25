import { flat } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { growsOn } from '../core/roots.ts';
import type { Command, Sim, TerrainId } from '../core/types.ts';
import type { Landscape } from '../content/wilds.ts';
import { PROPS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { noise } from '../sim/world.ts';

/** Sample the same larger landscape with every stroke. Overlapping drags
 * can extend a creek or meadow without a seam or a second charge. */
export function landscapeStroke(sim: Sim, land: Landscape, brush: readonly number[]): Extract<Command, { type: 'terrain' }> {
  const { world: w, seed } = sim.state,
    d = sim.d;
  const tiles: number[] = [],
    soils: TerrainId[] = [];
  const dry = !TERRAIN[land.pond].water;                  // a sand channel may run down a slope, or along the floor of a tank
  const n = seed + TERRAIN_IDS.indexOf(land.banks[0]) * 37;
  for (const t of brush) {
    if (!w.owned[t] || w.path[t] || d.buildingAt[t]) continue;
    const x = t % w.w,
      y = Math.floor(t / w.w);
    const h = 0.56 * noise((x + 0.5) / 4, (y + 0.5) / 3, n) + 0.32 * noise(x / 2, y / 2, n + 7) + 0.12 * hash2(x, y, n + 33);
    const b = 0.69 * noise(x / 3.2, y / 2.3, n + 3) + 0.31 * hash2(x, y, n + 17);
    const tank = d.byId.exhibit(d.exhibitAt[t])?.tank;
    const bank = land.banks[b < 0.56 ? 0 : b < 0.71 ? 1 : 2];
    let id = h < land.waterline && (dry || (!tank && flat(w, x, y))) ? land.pond : bank;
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
