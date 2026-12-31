// The bird and the tree share a landing point, measured in tile units before
// the individual tree's rotation and scale. +X runs along the branch.
import { FOREST_BIRD_IDS } from '../content/ids.ts';
import type { PropId, SpeciesId } from './types.ts';

export const FOREST_FLYERS = new Set<SpeciesId>(['macaw', ...FOREST_BIRD_IDS, 'great_grey_owl', 'crowned_pigeon', 'bali_myna', 'harpy_eagle']);
export const hovers=(id:SpeciesId)=>id==='american_kestrel'||id==='kestrel';
export const soars=(id:SpeciesId)=>id==='california_condor'||id==='andean_condor';
export const CANOPY_BIRDS = new Set<SpeciesId>([...FOREST_FLYERS,
  'kestrel','american_kestrel','california_condor','andean_condor']);
export const GRIP = 0.368;
export const BARK_RADIUS = 0.021;

// Height of the *top* of the exposed lower bough. It must clear both
// the tree's buttresses and its crown when the bird sits on it.
export const BOUGHS: Partial<Record<PropId, number>> = {
  rainbow_gum:1.017, moreton_fig:.867, golden_shower:.627, silk_tree:.51, lychee:.445, norfolk_pine:.673,
  coast_redwood:1.68,sequoia:1.43,redwood_snag:1.42,whitebark_pine:.585,incense_cedar:.66,
  balsam_fir: .417,
  strangler_fig: .69,
  hornbeam: .47,
  camel_thorn: .427,
  driftwood: 0.396,
  water_tupelo: .667,
  kapok: 0.88,
  mango: 0.566,
  banyan: 0.638,
  acacia: 0.55,
  eucalyptus: 0.663,
  stone_pine: 0.741,
  flame_tree: 0.53,
  jacaranda: 0.482,
  cottonwood: 0.672,
  oak: 0.558,
  maple: 0.495,
  beech: 0.524,
  elm: 0.604,
  redwood: 0.863,
  bald_cypress: 0.637,
  coral_tree: 0.506,
};
