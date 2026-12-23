// Every content id in the game. Content, models, sim and UI all key off these lists,
// so a missing definition or a missing model is a type error, not a runtime surprise.

export const SPECIES_IDS = [
  // land
  'zebra','giraffe','lion','elephant','white_rhino','hippo','cheetah','ostrich','warthog',
  'gorilla','lemur','okapi','orangutan','tiger','red_panda','giant_panda','snow_leopard','camel',
  'gray_wolf','brown_bear','bison','moose','pronghorn','jaguar','giant_anteater','capybara','flamingo',
  'kangaroo','crocodile','komodo_dragon','giant_tortoise','polar_bear','penguin','peafowl',
  // marine
  'dolphin','beluga','sea_lion','sea_otter','sea_turtle','reef_shark','hammerhead','manta_ray','octopus','sunfish',
  // prehistoric and lost
  'triceratops','tyrannosaurus','stegosaurus','diplodocus','velociraptor','ankylosaurus','parasaurolophus','elasmosaurus',
  'mammoth','smilodon','megatherium','thylacine','dodo',
] as const;
export type SpeciesId = typeof SPECIES_IDS[number];

export const TERRAIN_IDS = [
  'lawn','savanna','prairie','jungle','woodland','taiga','sand','redearth','scree','snow','mud','reef','fresh','salt',
] as const;
export type TerrainId = typeof TERRAIN_IDS[number];

export const PATH_IDS = ['gravel','asphalt','brick','terrazzo','boardwalk'] as const;
export type PathId = typeof PATH_IDS[number];

export const BARRIER_IDS = [
  'split_rail','stockade','chain_link','hedge','bamboo_screen','steel_mesh','stone_wall','glass_wall','moat',
  'electric','heavy_timber','rampart','tank_glass',
] as const;
export type BarrierId = typeof BARRIER_IDS[number];

export const PROP_IDS = [
  // savanna / dry
  'acacia','baobab','euphorbia','elephant_grass','thorn_scrub',
  // rainforest
  'kapok','banana','tree_fern','philodendron','bamboo',
  // temperate / prairie
  'oak','maple','birch','bluestem','berry_bush',
  // boreal / alpine / tundra
  'spruce','larch','juniper','cushion_plant','dwarf_willow',
  // desert / outback
  'saguaro','agave','date_palm','eucalyptus','spinifex',
  // wetland
  'reeds','papyrus','water_lily','willow',
  // sea
  'kelp','staghorn_coral','brain_coral','sea_fan','seagrass',
  // deep time
  'cycad','monkey_puzzle','horsetail','ginkgo',
  // rocks and dead wood
  'boulder','sandstone_slab','basalt_columns','ice_slab','hollow_log','termite_mound',
  // garden, for guests
  'flower_bed','topiary','clipped_hedge',
] as const;
/** What a place came with. These stand until somebody clears them, and nobody sells them, so they keep a list of their own:
 *  PROP_IDS is what the catalog offers. Saves hold props by name. */
export const RELIC_IDS = [
  'hay_bale','field_gate','orchard_tree','fallen_wall','dead_snag',          // farm and woods
  'rail_track','boxcar','water_tank','street_tree',                          // railroad and city
  'salt_pump','salt_heap','dike_post',                                       // salt works
  'garden_wall','brick_gatepost',                                            // estate
  'tar_seep','dig_scaffold','survey_stake','hoodoo',                         // digs and badlands
] as const;
export type RelicId = typeof RELIC_IDS[number];
export type PropId = typeof PROP_IDS[number] | RelicId;

export const BUILDING_IDS = [
  'entrance',
  // food, drink, comfort
  'snack_kiosk','soda_fountain','ice_cream_cart','cafeteria','restroom','first_aid','gift_shop','balloon_cart',
  // attractions and teaching
  'carousel','info_booth','education_pavilion','amphitheater','viewing_blind','overlook_deck',
  // furniture
  'bench','bin','lamp','drinking_fountain','sculpture','fountain',
  // service
  'keeper_station','vet_hospital','research_lab','paleo_lab','filtration_plant',
  // inside exhibits: shelter
  'lean_to','rock_den','heated_house','nest_platform','great_barn',
  // inside exhibits: enrichment
  'climbing_frame','puzzle_feeder','mud_wallow','ice_block','hide_box','basking_lamp','salt_lick','scent_post','float_toy','current_jet',
] as const;
export type BuildingId = typeof BUILDING_IDS[number];
