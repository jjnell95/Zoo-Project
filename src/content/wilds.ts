import type { PropId, TerrainId } from '../core/types.ts';

/** A landscape keeps the land brush, the matching planting mix and the
 * shop filters together. Related items can also be used individually. */
export interface Landscape {
  name: string;
  group: string;
  hint: string;
  banks: [TerrainId, TerrainId, TerrainId];
  pond: TerrainId;
  waterline: number;
  mix: PropId[];
  also: PropId[];
  other?: TerrainId[];
  density: 'natural' | 'light' | 'lush';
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
    also: ['saw_palmetto', 'hollow_log', 'mangrove', 'horsetail', 'cinnamon_fern', 'pitcher', 'water_lily'],
    density: 'natural',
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
    density: 'lush',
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
