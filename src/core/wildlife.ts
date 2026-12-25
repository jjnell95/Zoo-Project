import { SHORES_IDS, SHORES_REPTILES, type SpeciesId } from '../content/ids.ts';
import { CANOPY_BIRDS } from './canopy.ts';
import type { SpeciesDef } from './types.ts';

export const SNAKES = new Set<SpeciesId>(['king_cobra', 'anaconda', 'reticulated_python', 'rattlesnake']);
/** Small reptiles that can climb onto the flat top of a slab to bask. */
export const ROCK_BASKERS = new Set<SpeciesId>([
  'rattlesnake',
  'gila_monster',
  'frilled_lizard',
  'panther_chameleon',
  'green_iguana',
  'leopard_gecko',
  'blue_tongue',
]);
export const LAND_REPTILES = new Set<SpeciesId>([
  ...SHORES_REPTILES,
  'crocodile',
  'komodo_dragon',
  'giant_tortoise',
  'alligator',
  'gharial',
  'marine_iguana',
]);
export const LAND_BIRDS = new Set<SpeciesId>([
  ...CANOPY_BIRDS,
  'ostrich',
  'flamingo',
  'peafowl',
  'penguin',
  'emperor_penguin',
  'crowned_crane',
  'cassowary',
  'emu',
  'shoebill',
  'scarlet_ibis',
  'secretary_bird',
  'puffin',
  'pelican',
]);
export const SHARKS_RAYS = new Set<SpeciesId>([
  'reef_shark',
  'hammerhead',
  'manta_ray',
  'great_white',
  'whale_shark',
  'sawfish',
  'eagle_ray',
  'tiger_shark',
  'zebra_shark',
  'bluespot',
  'thresher',
  'lemon_shark',
  'sand_tiger',
  'wobbegong',
]);
export const BONY_FISH = new Set<SpeciesId>([
  'sunfish',
  'marlin',
  'bluefin',
  'lionfish',
  'clownfish',
  'blue_tang',
  'moray',
  'seahorse',
  'leafy_seadragon',
  'mahi',
  'wrasse',
  'moorish_idol',
  'triggerfish',
]);
const INVERTEBRATES = new Set<SpeciesId>(['octopus', 'giant_squid', 'moon_jelly', 'nautilus', 'cuttlefish', 'spider_crab']);
const SHORES = new Set<SpeciesId>(SHORES_IDS);

/** The groups apply within the two living collections. A penguin is in Land
 * even though it swims, and the prehistoric collection has its own filters. */
export function animalGroups({ id, group }: SpeciesDef): string[] {
  if (group === 'prehistoric') return [];
  const tags =
    group === 'land'
      ? LAND_BIRDS.has(id)
        ? ['Birds']
        : LAND_REPTILES.has(id)
          ? ['Reptiles']
          : ['Mammals']
      : BONY_FISH.has(id)
        ? ['Bony fish']
        : SHARKS_RAYS.has(id)
          ? ['Sharks and rays']
          : INVERTEBRATES.has(id)
            ? ['Invertebrates']
            : id === 'sea_turtle' || id === 'leatherback'
              ? ['Sea turtles']
              : ['Marine mammals'];
  if (CANOPY_BIRDS.has(id)) tags.push('Flying birds');
  if (SNAKES.has(id)) tags.push('Snakes');
  if (SHORES.has(id)) tags.push('Wild Shores');
  return tags;
}
