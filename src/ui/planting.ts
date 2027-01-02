// A brush is an editing preference. A stroke still submits one ordinary prop
// command so the saved park needs no recipe book and undo is atomic.
import { readBlend } from '../core/plant-mix.ts';
import { PROP_IDS } from '../content/index.ts';
import { LANDSCAPES, type Landscape } from '../content/wilds.ts';
import { isLayout } from './planting-layout.ts';
import { DENSITIES, PALETTE_SIZE, SHELF_SIZE, type GardenMix } from '../sim/planting.ts';
export * from '../sim/planting.ts';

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
  {name:'Plum courtyard',ids:['flowering_plum','weeping_cherry','camellia','moss_phlox','anemone_bed','forest_grass'],density:'natural',width:5,layout:'grove'},
  {name:'Mountain garden',ids:['cloud_pine','katsura','kerria','hosta','red_spider_lily','forest_grass'],density:'natural',width:5,layout:'layered'},
  {name:'Blue stream',ids:['fringe_tree','hosta','forest_grass','toad_lily','sedge','floating_heart'],density:'natural',width:5,layout:'margin'},
  {name:'Koi pool',ids:['water_wisteria','willow_moss','vallisneria','hornwort','waterweed'],density:'lush',width:3},
  ...LANDSCAPES.map(landscapeMix),
  {name:'Rainforest orchard',ids:['lychee','moreton_fig','mango','guava','croton','rex_begonia'],density:'lush',width:7,layout:'grove'},
  {name:'Golden walk',ids:['golden_shower','silk_tree','frangipani','tiare','torch_ginger','croton'],density:'lush',width:5,layout:'layered'},
  {name:'Rainbow grove',ids:['rainbow_gum','bottlebrush','kangaroo_paw','blue_puya','bracken','hollow_log'],density:'natural',width:7,layout:'grove'},
  {name:'Coral windows',ids:['reef_window','cherry_coral','blue_coral','red_gorgonian','chalice_coral','turtle_grass'],density:'light',width:5,layout:'reef'},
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
      const blend=readBlend(entry.blend,ids);
      shelf.push({ name, ids,...(blend?{blend}:{}), density: entry.density, width: entry.width, ...(isLayout(entry.layout) ? { layout: entry.layout } : {}) });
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
