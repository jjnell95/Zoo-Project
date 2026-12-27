// A brush is an editing preference. A stroke still submits one ordinary prop
// command so the saved park needs no recipe book and undo is atomic.
import type { PropId, Sim } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import { PROP_IDS, PROPS } from '../content/index.ts';
import { growsOn, type Water } from '../core/roots.ts';
import { LANDSCAPES, type Landscape, type Layout } from '../content/wilds.ts';
import { waterAt } from '../sim/world.ts';
import { composeMix, isLayout } from './planting-layout.ts';

export const PALETTE_SIZE = 6,
  SHELF_SIZE = 16;
export type Density = 'light' | 'natural' | 'lush';
/** Without a layout every tile is planted on its own, as mixes were before there were any. */
export type GardenMix = { name: string; ids: PropId[]; density: Density; width: 3 | 5 | 7; layout?: Layout };
export const DENSITIES = { light: 0.16, natural: 0.34, lush: 0.64 } as const;
export const landscapeMix = ({name, mix, density, layout}: Landscape): GardenMix => ({
  name, ids: [...mix], density, width: density === 'light' ? 7 : 5, layout,
});
export const GARDENS: GardenMix[] = [
  { name: 'Oak woodland', ids: ['oak', 'maple', 'birch', 'cinnamon_fern', 'wild_rose', 'hollow_log'], density: 'natural', width: 5, layout: 'grove' },
  { name: 'Sunlit meadow', ids: ['bluestem', 'lupine', 'poppy', 'coneflower', 'sunflower', 'feather_grass'], density: 'natural', width: 5, layout: 'open' },
  { name: 'Savanna shade', ids: ['acacia', 'baobab', 'elephant_grass', 'thorn_scrub', 'termite_mound'], density: 'light', width: 7, layout: 'open' },
  {
    name: 'Rainforest trail',
    ids: ['kapok', 'tree_fern', 'heliconia', 'elephant_ear', 'philodendron', 'rain_orchid'],
    density: 'lush',
    width: 5,
    layout: 'layered',
  },
  { name: 'Desert garden', ids: ['saguaro', 'agave', 'ocotillo', 'yucca', 'barrel_cactus', 'sandstone_slab'], density: 'light', width: 5, layout: 'open' },
  { name: 'Fern canyon', ids: ['cycad', 'lycopod', 'monkey_puzzle', 'seed_fern', 'horsetail', 'ammonite'], density: 'natural', width: 5, layout: 'layered' },
  { name: 'Lily pond', ids: ['willow', 'reeds', 'pickerelweed', 'lotus', 'water_lily', 'water_poppy'], density: 'natural', width: 5, layout: 'margin' },
  {
    name: 'Coral shelf',
    ids: ['staghorn_coral', 'brain_coral', 'table_coral', 'sea_fan', 'bubble_coral', 'giant_clam'],
    density: 'natural',
    width: 5,
  },
  { name: 'Macaw grove', ids: ['kapok', 'mango', 'banyan', 'bromeliad', 'heliconia', 'philodendron'], density: 'light', width: 7, layout: 'grove' },
  { name: 'Reef islands', ids: ['coral_knoll','coral_bridge','pillar_coral','sea_plume','lettuce_coral','feather_star'], density: 'natural', width: 5 },
  { name: 'Anemone garden', ids: ['rose_anemone','button_polyps','sea_lace','turtle_grass','blue_sponge'], density: 'lush', width: 3 },
  { name: 'Freshwater garden', ids: ['vallisneria','waterweed','hornwort','willow_moss'], density: 'lush', width: 3 },
  { name: 'Kelp garden', ids: ['kelp', 'ribbon_kelp', 'sea_lettuce', 'seagrass', 'dulse'], density: 'lush', width: 5 },
  ...LANDSCAPES.map(landscapeMix),
];
const STORAGE = 'zd-planting-v1';
const catalog = new Set<unknown>(PROP_IDS);
export function decodeMixes(raw: string): GardenMix[] {
  const shelf: GardenMix[] = [];
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    for (const entry of data) {
      if (!entry || typeof entry.name !== 'string' || !Array.isArray(entry.ids)) continue;
      const name = entry.name.trim().slice(0, 32),
        ids = entry.ids;
      if (
        !name ||
        !ids.length ||
        ids.length > PALETTE_SIZE ||
        new Set(ids).size !== ids.length ||
        !ids.every((id: unknown) => catalog.has(id))
      )
        continue;
      if (typeof entry.density !== 'string' || !Object.hasOwn(DENSITIES, entry.density) || ![3, 5, 7].includes(entry.width)) continue;
      // A layout this version does not know plants evenly.
      shelf.push({ name, ids, density: entry.density, width: entry.width, ...(isLayout(entry.layout) ? { layout: entry.layout } : {}) });
      if (shelf.length === SHELF_SIZE) break;
    }
  } catch {
    /* Ignore an incomplete local write. */
  }
  return shelf;
}
export function shelf() {
  try {
    return decodeMixes(localStorage.getItem(STORAGE) ?? '[]');
  } catch {
    return [];
  }
}
export function keepMixes(items: GardenMix[]) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export type PlantSite = { def: PropId; x: number; y: number };
/** Use whole tiles as the hash input. The result is independent of drag
 * direction and refresh rate. A bank and a pond can share a single brush. */
export function scatterMix(sim: Sim, tiles: Iterable<number>, mix: GardenMix, salt: number): PlantSite[] {
  const world = sim.state.world,
    d = sim.d;
  const allowed = mix.ids.filter((id) => catalog.has(id) && sim.unlocked(PROPS[id]));
  if (!allowed.length) return [];
  if (isLayout(mix.layout)) return composeMix(sim, tiles, allowed, mix.layout, mix.density);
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
    const def = pool[Math.floor(hash2(x, y, salt + 131) * pool.length)];
    if (PROPS[def].size === 2) items.push({ def, x: x + 0.5, y: y + 0.5 });
    else {
      const q = Math.floor(hash2(y, x, salt + 7) * 4);
      items.push({ def, x: x + 0.25 + (q % 2) * 0.5, y: y + 0.25 + (q >> 1) * 0.5 });
    }
  }
  return items;
}
