import type { PropId, Sim } from '../core/types.ts';
import { chooseWeighted, type Blend } from '../core/plant-mix.ts';
import { hash2 } from '../core/rng.ts';
import { PROP_IDS, PROPS } from '../content/index.ts';
import { growsOn, type Water } from '../core/roots.ts';
import { type Layout } from '../content/wilds.ts';
import { waterAt } from './world.ts';
import { composeMix, isLayout } from './planting-layout.ts';

export const PALETTE_SIZE = 6,
  SHELF_SIZE = 16;
export type Density = 'light' | 'natural' | 'lush';
/** Without a layout every tile is planted on its own, as mixes were before there were any. */
export type GardenMix = { name: string; ids: PropId[]; density: Density; width: 3 | 5 | 7; layout?: Layout; blend?: Blend };
export const DENSITIES = { light: 0.16, natural: 0.34, lush: 0.64 } as const;
const catalog = new Set<unknown>(PROP_IDS);
export type PlantSite = { def: PropId; x: number; y: number };
/** Use whole tiles as the hash input. The result is independent of drag
 * direction and refresh rate. A bank and a pond can share a single brush. */
export function scatterMix(sim: Sim, tiles: Iterable<number>, mix: GardenMix, salt: number): PlantSite[] {
  const world = sim.state.world,
    d = sim.d;
  const allowed = mix.ids.filter((id) => catalog.has(id) && sim.unlocked(PROPS[id]));
  if (!allowed.length) return [];
  if (isLayout(mix.layout)) return composeMix(sim, tiles, allowed, mix.layout, mix.density,mix.blend);
  const sites: Water[] = [null, 'fresh', 'salt', 'fresh', 'salt'];
  const groups = sites.map((water, index) => allowed.filter(id => growsOn(PROPS[id], water, index >= 3)));
  const small = groups.map((group) => group.filter((id) => PROPS[id].size === 1));
  const items: PlantSite[] = [];
  for (const tile of tiles) {
    const x = tile % world.w,
      y = Math.floor(tile / world.w);
    if (hash2(x, y, salt) > DENSITIES[mix.density]) continue;
    const e = d.byId.exhibit(d.exhibitAt[tile]);
    const water = e?.tank ? e.salinity : waterAt(world, tile);
    const site = (e?.tank ? 2 : 0) + (water === 'salt' ? 2 : water === 'fresh' ? 1 : 0);
    const list = d.propsAt.get(tile)?.length && small[site].length ? small[site] : groups[site];
    // A brush entirely over unsuitable ground should still explain why.
    // Let the same command that validates a single plant supply the reason.
    const pool = list.length ? list : allowed;
    const def = chooseWeighted(pool,hash2(x, y, salt + 131),mix.blend,q=>q);
    if (PROPS[def].size === 2) items.push({ def, x: x + 0.5, y: y + 0.5 });
    else {
      const q = Math.floor(hash2(y, x, salt + 7) * 4);
      items.push({ def, x: x + 0.25 + (q % 2) * 0.5, y: y + 0.25 + (q >> 1) * 0.5 });
    }
  }
  return items;
}
