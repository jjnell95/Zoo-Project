import type { PropId, TerrainId } from '../core/types.ts';

import { REGIONS, REGION_IDS } from './regions.ts';

export type Layout = 'open' | 'grove' | 'layered' | 'margin' | 'reef';
/** A landscape keeps the land brush, the matching planting mix and the
 * shop filters together. Related items can also be used individually. */
export interface Landscape {
  name: string;
  group: string;
  hint: string;
  banks: [TerrainId, TerrainId, TerrainId];
  /** Fills the low ground. Usually a pool, but a desert wash runs dry. */
  pond: TerrainId;
  waterline: number;
  mix: PropId[];
  also: PropId[];
  other?: TerrainId[];
  density: 'natural' | 'light' | 'lush';
  /** How the mix is laid out (planting-layout.ts). */
  layout: Layout;
}
export const LANDSCAPES: Landscape[] = [
  {
    name: 'Cypress swamp',
    group: 'Swamps',
    hint: 'Dark pools, moss and muddy islands. Drag across flat land.',
    banks: ['hummocks', 'moss', 'mud'],
    pond: 'swamp',
    waterline: 0.48,
    mix: ['water_tupelo', 'bald_cypress', 'royal_fern', 'buttonbush', 'skunk_cabbage', 'duckweed'],
    also: ['saw_palmetto', 'hollow_log', 'mangrove', 'horsetail', 'cinnamon_fern', 'pitcher', 'water_lily', 'sundew'],
    density: 'natural',
    layout: 'margin',
  },
  {
    name: 'Freshwater marsh',
    group: 'Marshes',
    hint: 'Channels weave through sedges and peat. Drag across flat land.',
    banks: ['marsh', 'peat', 'silt'],
    pond: 'reed_channel',
    waterline: 0.429,
    mix: ['cattail', 'cardinal_flower', 'marsh_marigold', 'spatterdock', 'water_clover', 'soft_rush'],
    also: ['wild_calla', 'reeds', 'papyrus', 'wild_rice', 'iris', 'sedge', 'willow', 'pickerelweed', 'water_hyacinth', 'water_poppy'],
    density: 'natural',
    layout: 'margin',
  },
  {
    name: 'Arctic tundra',
    group: 'Tundra',
    hint: 'Flowering ground, lichen and snow around meltwater pools.',
    banks: ['tundra', 'lichen_rock', 'snow'],
    pond: 'meltwater',
    waterline: 0.308,
    mix: ['dwarf_birch', 'arctic_poppy', 'purple_saxifrage', 'reindeer_lichen', 'crowberry', 'arctic_lupine'],
    also: ['mountain_avens', 'dwarf_willow', 'moss_campion', 'heather', 'cloudberry', 'cottongrass', 'lingonberry', 'erratic'],
    density: 'natural',
    layout: 'open',
  },
  {
    name: 'Tide pools',
    group: 'Tide pools',
    hint: 'Saltwater pools, shells and black sand among coastal rocks.',
    banks: ['tidal_rock', 'black_sand', 'shell_bed'],
    pond: 'tide_pool',
    waterline: 0.496,
    mix: ['sea_palm', 'irish_moss', 'surfgrass', 'coralline', 'sea_stars', 'urchin_pool'],
    also: ['feather_boa_kelp', 'mussel_bed', 'driftwood', 'sea_oats', 'sea_lettuce', 'dulse', 'bladderwrack'],
    density: 'natural',
    layout: 'margin',
  },
  {
    name: 'Glacier margin',
    group: 'Glaciers',
    hint: 'Blue ice and rock meet a glacial lake. Add pack ice for a saltwater shore.',
    banks: ['blue_ice', 'moraine', 'glacier'],
    pond: 'meltwater',
    waterline: 0.401,
    other: ['pack_ice', 'snow'],
    mix: ['mountain_hemlock', 'glacier_lily', 'snow_buttercup', 'fireweed', 'serac', 'iceberg'],
    also: ['ice_arch', 'moss_campion', 'reindeer_lichen', 'ice_slab', 'blue_spruce', 'erratic', 'edelweiss'],
    density: 'light',
    layout: 'open',
  },
  {
    name: 'Savanna',
    group: 'Savanna',
    hint: 'Green and dry grass, red earth and small watering holes.',
    banks: ['savanna', 'straw', 'redearth'],
    pond: 'fresh',
    waterline: 0.285,
    mix: ['acacia', 'baobab', 'elephant_grass', 'thorn_scrub', 'papyrus', 'termite_mound'],
    also: ['sausage_tree', 'euphorbia', 'feather_grass', 'torch_aloe', 'wattle', 'boulder'],
    other: ['clay'],
    density: 'light',
    layout: 'open',
  },
  {
    name: 'Woodland glade',
    group: 'Woodlands',
    hint: 'Forest floor and fallen leaves around a sunny meadow and a small pond.',
    banks: ['woodland', 'leaves', 'meadow'],
    pond: 'fresh',
    waterline: 0.285,
    mix: ['oak', 'birch', 'cinnamon_fern', 'wild_rose', 'hollow_log', 'water_lily'],
    also: ['maple', 'beech', 'elm', 'dogwood', 'rowan', 'maidenhair', 'berry_bush', 'azalea', 'snowdrop', 'slate'],
    other: ['lawn'],
    density: 'natural',
    layout: 'grove',
  },
  {
    name: 'Rainforest floor',
    group: 'Rainforest',
    hint: 'Moss and fallen bamboo leaves between deep green pools.',
    banks: ['jungle', 'moss', 'bamboo_mat'],
    pond: 'fresh',
    waterline: 0.33,
    mix: ['kapok', 'tree_fern', 'philodendron', 'heliconia', 'elephant_ear', 'victoria_lily'],
    also: ['banana', 'bamboo', 'banyan', 'giant_fern', 'bromeliad', 'rain_orchid', 'caladium', 'water_hyacinth'],
    density: 'lush',
    layout: 'layered',
  },
  {
    name: 'Desert wash',
    group: 'Desert',
    hint: 'Dry sand channels wind through red earth, clay and dunes. No water needed.',
    banks: ['redearth', 'dunes', 'clay'],
    pond: 'sand',
    waterline: 0.5,
    mix: ['palo_verde', 'saguaro', 'agave', 'ocotillo', 'barrel_cactus', 'sandstone_slab'],
    also: ['yucca', 'joshua_tree', 'opuntia', 'sagebrush', 'spinifex', 'quiver_tree', 'spire', 'arch_rock'],
    other: ['saltpan'],
    density: 'light',
    layout: 'open',
  },
  {
    name:'Orchid backwater',group:'Orchid garden',
    hint:'Plant orchid trees above a still pool with white water snowflakes, red anthuriums and arching sedges.',
    banks:['jungle','rain_litter','moss'],pond:'fresh',waterline:.348,
    mix:['orchid_tree','monstera','jade_vine','anthurium','umbrella_palm','water_snowflake'],
    also:['staghorn_fern','screw_pine','basking_branch','tree_fern','birds_nest_fern'],
    density:'lush',layout:'layered',
  },
  ...REGION_IDS.map(id=>REGIONS[id].landscape),
  {
    name:'Emerald canopy', group:'Emerald Isles', hint:'Towering figs and flowering palms above a forest pool.',
    banks:['jungle','woodland','moss'], pond:'fresh', waterline:.34,
    mix:['moreton_fig','lipstick_palm','torch_ginger','rex_begonia','birds_nest_fern','canna'],
    also:['lychee','rainbow_gum','golden_shower','croton','tiare','banyan','frangipani'],
    density:'lush',layout:'layered',
  },
  {
    name:'Island headland',group:'Whale Coast',hint:'Island pines, white flowers and sea lavender above a saltwater cove.',
    banks:['woodland','coastal_turf','sand'], pond:'salt', waterline:.384,
    mix:['norfolk_pine','frangipani','tiare','sea_lavender','sea_oats','seagrass'],
    also:['coconut','bottlebrush','blue_puya','silk_tree','croton','date_palm','sea_palm'],
    density:'natural',layout:'margin',
  },
];

export const landscapeGroups = (id: PropId | TerrainId) =>
  LANDSCAPES.filter(
    (l) =>
      l.pond === id ||
      l.banks.includes(id as TerrainId) ||
      l.other?.includes(id as TerrainId) ||
      l.mix.includes(id as PropId) ||
      l.also.includes(id as PropId),
  ).map((l) => l.group);
