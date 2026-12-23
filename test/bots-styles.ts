// What a careful player would set out to do in each scenario. One without an entry is played on general principles.
import type { Style } from './bots.ts';
export const STYLES: Record<string, Style> = {
  the_pit: { reserve: 900 },
  no_fences: { must: [{ species: 'lion', n: 2 }] },
  big_cats: { research: ['shelter_design', 'grasslands', 'forest_floor', 'cold_country', 'enrichment_1', 'natural_barriers', 'souvenirs', 'menus', 'heavy_engineering'] },
  long_winter: { must: [{ species: 'gray_wolf', n: 3 }, { species: 'moose', n: 2 }] },
  red_ink: { reserve: 500, opening: p => { for (const x of p.st.buildings.filter(q => !q.open)) p.do({ type: 'removeBuilding', id: x.id }); p.do({ type: 'loan', amount: 3000 }); }, research: ['shelter_design', 'souvenirs'] },
  low_tide: { save: 8000, must: [{ species: 'sea_otter', n: 2 }, { species: 'dolphin', n: 4 }], research: ['kelp_forest', 'reef_craft', 'open_ocean', 'souvenirs', 'interpretation', 'shelter_design', 'menus', 'grasslands'], hurry: true },
  rainforest: { save: 6000, must: [{ species: 'orangutan', n: 2 }, { species: 'chimpanzee', n: 4 }], research: ['primates', 'shelter_design', 'enrichment_1', 'big_cats', 'souvenirs', 'menus', 'grasslands', 'reptile_house'], hurry: true },
  pedigree: { must: [{ species: 'giant_panda', n: 2 }, { species: 'lemur', n: 6 }, { species: 'penguin', n: 10 }], research: ['enrichment_1', 'preventive_medicine', 'studbooks', 'primates', 'bamboo_programme', 'enrichment_2', 'menus'], save: 9000 },
  shark_cove: { save: 8000, must: [{ species: 'hammerhead', n: 3 }, { species: 'great_white', n: 1 }], research: ['kelp_forest', 'open_ocean', 'souvenirs', 'menus', 'interpretation', 'forest_floor', 'grasslands', 'amusements'], hurry: true, reserve: 2000 },
  tar_and_ice: { save: 9000, must: [{ species: 'smilodon', n: 2 }], dig: ['smilodon', 'mammoth'], research: ['enrichment_1', 'grasslands', 'forest_floor', 'cold_country', 'menus', 'souvenirs'], hurry: true, reserve: 2000 },
  // No room to waste: grazers that get along share an exhibit.
  short_visit: { share: [['zebra', 'ostrich'], ['giraffe', 'warthog'], ['kangaroo', 'peafowl']], research: ['shelter_design', 'cold_country', 'amusements', 'enrichment_1', 'big_cats', 'interpretation', 'members'] },
  deep_time: { save: 9000, must: [{ species: 'tyrannosaurus', n: 1 }], dig: ['triceratops', 'tyrannosaurus'], research: ['apex', 'forest_floor', 'menus', 'souvenirs', 'enrichment_1', 'cold_country', 'big_cats', 'interpretation', 'amusements', 'members'], hurry: true, reserve: 2500 },
};
