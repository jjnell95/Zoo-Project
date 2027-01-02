// Every content id in the game. Content, models, sim and UI all key off these lists,
// so a missing definition or a missing model is a type error, not a runtime surprise.

export const FOREST_BIRD_IDS = [
  'hyacinth', 'cockatoo', 'lorikeet', 'toucan', 'hornbill', 'kookaburra',
  'kingfisher', 'bald_eagle', 'peregrine', 'barn_owl', 'snowy_owl', 'eagle_owl',
] as const;

export const SHORES_MAMMALS = [
  'red_river_hog', 'dromedary', 'sable_antelope', 'mountain_goat', 'dhole', 'bat_eared_fox',
  'wolverine', 'coati', 'skunk', 'armadillo', 'pangolin', 'snowshoe_hare',
] as const;
export const SHORES_REPTILES = [
  'king_cobra', 'anaconda', 'reticulated_python', 'rattlesnake', 'gila_monster', 'frilled_lizard',
  'panther_chameleon', 'green_iguana', 'leopard_gecko', 'blue_tongue', 'radiated_tortoise', 'snapping_turtle',
] as const;
export const SHORES_MARINE = [
  'blue_whale', 'commerson', 'sand_tiger', 'wobbegong', 'moray', 'seahorse',
  'cuttlefish', 'spider_crab', 'mahi', 'wrasse', 'moorish_idol', 'triggerfish',
] as const;
export const SHORES_IDS = [...SHORES_MAMMALS, ...SHORES_REPTILES, ...SHORES_MARINE] as const;
export type ShoresId = typeof SHORES_IDS[number];

export const COAST_DINOSAURS = [
  'ceratosaurus', 'acrocanthosaurus', 'yutyrannus', 'gallimimus', 'deinocheirus', 'citipati',
  'apatosaurus', 'shunosaurus', 'borealopelta', 'pachyrhinosaurus', 'lambeosaurus', 'psittacosaurus',
] as const;
export const COAST_SEAS = [
  'archelon', 'plesiosaurus', 'tylosaurus', 'shonisaurus', 'basilosaurus', 'livyatan',
  'helicoprion', 'xiphactinus', 'leedsichthys', 'asteroceras', 'anomalocaris', 'eurypterus',
] as const;
export const COAST_IDS = [...COAST_DINOSAURS, ...COAST_SEAS] as const;
export type CoastId = typeof COAST_IDS[number];

export const LANDLIFE_IDS = ['gerenuk', 'pallas_cat', 'crested_porcupine', 'japanese_macaque'] as const;
export type LandlifeId = typeof LANDLIFE_IDS[number];

/** Rivers, lakes and kelp. */
export const WATERLIFE_IDS = ['platypus', 'pelican', 'leafy_seadragon'] as const;
export type WaterlifeId = typeof WATERLIFE_IDS[number];

/** They live on the ropes between climbing poles (core/treetops.ts). */
export const WILLOW_CLIMBERS = ['siamang', 'spider_monkey', 'golden_lion_tamarin', 'two_toed_sloth'] as const;
export const TREETOP_IDS = [...WILLOW_CLIMBERS,'lion_tailed_macaque','binturong','tufted_capuchin','black_howler','tree_kangaroo','proboscis_monkey','golden_snub_nosed_monkey'] as const;
export type TreetopId = typeof TREETOP_IDS[number];

export const GRASSLAND_IDS=['eland','waterbuck','wild_ass','guineafowl','honey_badger','sulcata','aardwolf','amur_tiger'] as const;
export type GrasslandId=typeof GRASSLAND_IDS[number];

export const NORTHERN_IDS=['bighorn','elk','whitetail','coyote','sandhill_crane','wild_turkey','american_badger','trumpeter_swan'] as const;
export type NorthernId=typeof NORTHERN_IDS[number];

export const SOUTH_ASIA_IDS=['gaur','nilgai','chital','blackbuck','sloth_bear','fishing_cat','painted_stork','lion_tailed_macaque'] as const;
export type SouthAsiaId=typeof SOUTH_ASIA_IDS[number];

export const LANDSCAPE_ANIMALS = [
  'sable','great_grey_owl','canada_lynx',
  'brush_tailed_porcupine','binturong','bairds_tapir',
  'scottish_wildcat','fallow_deer','european_badger',
  'addax','sand_cat','roadrunner','cape_porcupine',
] as const;
export type LandscapeAnimalId = typeof LANDSCAPE_ANIMALS[number];

export const LAGOON_FISH = [
  'ribbon_eel','yellow_tang','regal_angelfish','copperband','royal_gramma','mandarinfish','parrotfish',
  'bannerfish','pajama_cardinal','garibaldi','cleaner_wrasse','barracuda','discus',
  'cardinal_tetra','arapaima','piranha','arowana','archerfish','blue_ram',
] as const;
export const LAGOON_ANIMALS = [
  'spinner_dolphin','risso','fur_seal','hawksbill','epaulette','blue_ring',
  'sea_nettle','motoro', ...LAGOON_FISH,
] as const;

export const AQUARIA_ANIMALS = ['axolotl','anglerfish','frogfish'] as const;

export const UNDERSTORY_ANIMALS = ['javan_rhino','sumatran_rhino','amur_leopard','crab_raccoon','ground_pangolin','echidna','mole_rat'] as const;

export const SKY_BIRDS_ANIMALS = ['american_kestrel','kestrel','california_condor','andean_condor','brown_pelican','australian_pelican','kiwi'] as const;

export const HERPS_ANIMALS = ['tuatara','thorny_devil','jacksons_chameleon','emerald_boa','gaboon_viper','box_turtle','mata_mata','spectacled_caiman','saltwater_crocodile'] as const;

export const LEGENDS_ANIMALS = ['jackalope','sasquatch','yeti','nessie'] as const;

// Life on bare ground, from sea cliffs and shingle beaches to desert outcrops.
export const ANDEAN_ANIMALS = ['chilean_flamingo','southern_viscacha','huemul','kodkod','darwins_fox','south_american_sea_lion'] as const;
export const RESERVE_ANIMALS = ['humboldt_penguin','lowland_tapir','tufted_capuchin','black_howler','atlantic_horseshoe_crab','quetzalcoatlus'] as const;
export const PATAGONIA_ANIMALS = ['guanaco','patagonian_mara','lesser_rhea','southern_pudu','culpeo'] as const;
export const OUTCROP_ANIMALS = ['blue_footed_booby','elephant_seal','hamadryas_baboon'] as const;

export const DUCKS = ['mallard','mandarin_duck','wood_duck','shoveler','pintail','ruddy_duck','hooded_merganser'] as const;
export const GEESE = ['canada_goose','nene','bar_headed_goose'] as const;
export const LAKE_SWANS = ['black_swan','black_necked_swan'] as const;
export const WATERFOWL_IDS = [...DUCKS,...GEESE,...LAKE_SWANS] as const;
export type WaterfowlId = typeof WATERFOWL_IDS[number];

export const REEF_FISH = ['emperor_angelfish','powder_blue_tang','foxface','firefish','sixline_wrasse','banggai_cardinal'] as const;
export const AQUARIUM_FISH = [...LAGOON_FISH, ...REEF_FISH] as const;

export const ISLAND_LAND = ['quokka','numbat','tree_kangaroo','proboscis_monkey','crowned_pigeon','bali_myna'] as const;
export const ISLAND_SEA = ['irrawaddy','bowmouth','cowfish','porcupinefish','spiny_lobster','spotted_jelly'] as const;
export const OCEAN_WHALES = ['right_whale','fin_whale','gray_whale','pilot_whale'] as const;
export const WILD_HUNTERS = ['mako','great_hammerhead','sumatran_tiger','harpy_eagle','fossa'] as const;
export const ISLAND_ANIMALS = [...ISLAND_LAND, ...ISLAND_SEA, ...OCEAN_WHALES, ...WILD_HUNTERS] as const;
export type IslandAnimal = typeof ISLAND_ANIMALS[number];

export const CANYON_ANIMALS = ['bobcat','jackrabbit','ringtail','gambels_quail'] as const;

export const AURORA_ANIMALS=['bowhead_whale','elasmotherium','irish_elk'] as const;
export type AuroraAnimal=typeof AURORA_ANIMALS[number];

export const BLOSSOM_LAND=['red_crowned_crane','sika_deer','golden_pheasant','tanuki','golden_takin','golden_snub_nosed_monkey'] as const;
export const BLOSSOM_WATER=['koi','giant_salamander'] as const;
export const BLOSSOM_ANIMALS=[...BLOSSOM_LAND,...BLOSSOM_WATER] as const;
export type BlossomAnimal=typeof BLOSSOM_ANIMALS[number];

export const GIANT_LAND=['forest_elephant','wild_water_buffalo','giant_forest_hog'] as const;
export const GIANT_WATER=['basking_shark','wels_catfish','giant_oarfish'] as const;
export const LIVING_GIANTS=[...GIANT_LAND,...GIANT_WATER] as const;
export type LivingGiant=typeof LIVING_GIANTS[number];

export const THUNDER_ANIMALS=['dreadnoughtus','carcharodontosaurus','ouranosaurus','regaliceratops','gigantoraptor','sauropelta'] as const;
export type ThunderAnimal=typeof THUNDER_ANIMALS[number];

export const MYTH_LAND=['dragon','griffin','unicorn','phoenix','nine_tailed_fox','hydra'] as const;
export const MYTH_SEA=['kraken','hippocampus'] as const;
export const MYTH_ANIMALS=[...MYTH_LAND,...MYTH_SEA] as const;
export type MythAnimal=typeof MYTH_ANIMALS[number];

export const SPECIES_IDS = [
  // land
  'zebra','giraffe','lion','elephant','white_rhino','hippo','cheetah','ostrich','warthog',
  'gorilla','lemur','okapi','orangutan','tiger','red_panda','giant_panda','snow_leopard','camel',
  'gray_wolf','brown_bear','bison','moose','pronghorn','jaguar','giant_anteater','capybara','flamingo',
  'kangaroo','crocodile','komodo_dragon','giant_tortoise','polar_bear','penguin','peafowl',
  'gazelle','wildebeest','gemsbok','hyena','meerkat','black_bear','mandrill','chimpanzee','leopard','black_panther','ibex','emperor_penguin',
  // marine
  'dolphin','beluga','sea_lion','sea_otter','sea_turtle','reef_shark','hammerhead','manta_ray','octopus','sunfish','walrus','orca','great_white',
  // prehistoric and lost
  'triceratops','tyrannosaurus','stegosaurus','diplodocus','velociraptor','ankylosaurus','parasaurolophus','elasmosaurus',
  'spinosaurus','brachiosaurus','mammoth','woolly_rhino','smilodon','megatherium','thylacine','dodo',
  // Additional wildlife, appended to keep all previous atlas and bench indexes stable.
  'red_fox', 'painted_dog', 'raccoon', 'tapir', 'alpaca', 'crowned_crane', 'cassowary', 'fennec', 'aardvark',
  'whale_shark', 'narwhal', 'manatee', 'sawfish', 'marlin', 'eagle_ray', 'humpback', 'ribbon_seal',
  'carnotaurus', 'styracosaurus', 'pachycephalosaurus', 'kentrosaurus', 'dilophosaurus', 'amargasaurus', 'mosasaurus', 'megalodon',
  // Woodlands and plains, open water and fossil expeditions.
  'asian_elephant', 'indian_rhino', 'red_deer', 'kudu', 'scimitar_oryx', 'bongo', 'cougar', 'clouded_leopard',
  'lynx', 'sun_bear', 'prairie_dog', 'tasmanian_devil', 'emu', 'koala', 'buffalo',
  'tiger_shark', 'zebra_shark', 'pacific_dolphin', 'leatherback', 'bluefin', 'harbor_seal', 'bluespot',
  'allosaurus', 'iguanodon', 'protoceratops', 'dimetrodon', 'therizinosaurus', 'ichthyosaurus',
  // Lakeside wildlife reserve.
  'black_rhino', 'grevy', 'wild_horse', 'caribou', 'musk_ox',
  'yak', 'markhor', 'impala', 'saiga', 'pygmy_hippo',
  'caracal', 'serval', 'ocelot', 'arctic_fox', 'maned_wolf', 'spectacled_bear',
  'wallaby', 'wombat', 'beaver', 'river_otter', 'red_ruffed', 'patas',
  'shoebill', 'scarlet_ibis', 'secretary_bird', 'puffin', 'macaw',
  'alligator', 'gharial', 'marine_iguana',
  'dugong', 'leopard_seal', 'vaquita', 'sperm_whale', 'thresher', 'lemon_shark',
  'giant_squid', 'lionfish', 'moon_jelly', 'nautilus', 'clownfish', 'blue_tang',
  'giganotosaurus', 'baryonyx', 'utahraptor', 'corythosaurus', 'edmontonia',
  'centrosaurus', 'plateosaurus', 'argentinosaurus', 'liopleurodon', 'dunkleosteus',
  ...FOREST_BIRD_IDS,
  ...SHORES_IDS,
  ...COAST_IDS,
  ...LANDLIFE_IDS,
  ...WATERLIFE_IDS,
  ...WILLOW_CLIMBERS,
  ...GRASSLAND_IDS,
  ...NORTHERN_IDS,
  ...SOUTH_ASIA_IDS,
  ...LANDSCAPE_ANIMALS,
  ...AQUARIA_ANIMALS,
  ...UNDERSTORY_ANIMALS,
  ...SKY_BIRDS_ANIMALS,
  ...HERPS_ANIMALS,
  ...LEGENDS_ANIMALS,
  ...LAGOON_ANIMALS,
  ...WATERFOWL_IDS,
  ...REEF_FISH,
  ...OUTCROP_ANIMALS,
  ...PATAGONIA_ANIMALS,
  ...RESERVE_ANIMALS,
  ...ANDEAN_ANIMALS,
  ...ISLAND_ANIMALS,
  ...CANYON_ANIMALS,
  ...AURORA_ANIMALS,
  ...BLOSSOM_ANIMALS,
  ...LIVING_GIANTS,
  ...THUNDER_ANIMALS,
  ...MYTH_ANIMALS,
] as const;
export type SpeciesId = typeof SPECIES_IDS[number];

export const WILDS_TERRAIN = [
  'swamp', 'hummocks', 'marsh', 'reed_channel', 'tundra', 'lichen_rock',
  'tide_pool', 'tidal_rock', 'blue_ice', 'moraine', 'meltwater', 'pack_ice',
] as const;
export const REGION_TERRAIN = [
  'feather_moss','bilberry_heath','rain_litter','laterite',
  'oak_litter','bluebell_wood','wind_sand','desert_pavement',
  'redwood_duff','sorrel_bed','granite','alpine_meadow',
] as const;
export const HABITAT_TERRAIN = [
  'fresh_ford', 'fresh_pool', 'salt_shelf', 'salt_pool',
  'pasture', 'tall_grass', 'wallow', 'game_trail',
] as const;
export const WATERSIDE_TERRAIN=[
  'flood_meadow','peat_bank','alder_litter','oxbow',
  'coastal_turf','oyster_sand','basalt_shore','eelgrass_bay',
] as const;
export const PATAGONIA_TERRAIN=['steppe','lenga_floor'] as const;
export const BLOSSOM_TERRAIN=['petal_lawn','ginkgo_leaves','maple_drift','blue_flower_field','fern_bank','raked_gravel','mossy_stone','jade_stream'] as const;
export const TERRAIN_IDS = [
  'lawn','savanna','prairie','jungle','woodland','taiga','sand','redearth','scree','snow','mud','reef','fresh','salt',
  // Variants follow the original fourteen. World saves store terrain by index.
  'meadow','moss','clay','dunes','shale','glacier','peat','lagoon',
  'straw', 'fescue', 'leaves', 'needlebed', 'bamboo_mat', 'saltpan', 'black_sand', 'limestone', 'silt', 'shell_bed',
  ...WILDS_TERRAIN,
  ...REGION_TERRAIN,
  ...HABITAT_TERRAIN,
  ...WATERSIDE_TERRAIN,
  ...PATAGONIA_TERRAIN,
  ...BLOSSOM_TERRAIN,
] as const;
export type TerrainId = typeof TERRAIN_IDS[number];

/** The ground shader counts on this order (view-ground.ts, `paving`), so add at the end. For a list to choose from, sort by cost. gravel is the dirt path, terrazzo the patterned tile. */
export const PATH_IDS = ['gravel','asphalt','brick','terrazzo','boardwalk','concrete','cobblestone','flagstones','terracotta','seaglass','endgrain','fossil_walk','paw_stones','sunburst','limestone','hardwood'] as const;
export type PathId = typeof PATH_IDS[number];

/** Plainest first, then by price. steel_mesh is the tall iron bars, stockade the wooden slats, split_rail post and rope, heavy_timber logs, rampart the dinosaur fence. */
export const BARRIER_IDS = [
  'chain_link','split_rail','stockade','hedge','bamboo_screen','steel_mesh','stone_wall','electric','concrete_wall','heavy_timber',
  'moat','glass_wall','tank_glass','rampart','rock_bluff','reinforced_glass',
  'panorama','porthole','reef_wall','basalt_wall','root_wall','glacier_wall',
] as const;
export type BarrierId = typeof BARRIER_IDS[number];

export const WILDS_PROPS = [
  'water_tupelo', 'saw_palmetto', 'royal_fern', 'buttonbush', 'skunk_cabbage', 'duckweed',
  'marsh_marigold', 'cardinal_flower', 'cattail', 'wild_calla', 'water_clover', 'spatterdock', 'soft_rush',
  'arctic_poppy', 'purple_saxifrage', 'dwarf_birch', 'mountain_avens', 'reindeer_lichen', 'crowberry', 'arctic_lupine',
  'sea_palm', 'surfgrass', 'irish_moss', 'feather_boa_kelp', 'coralline', 'sea_stars', 'urchin_pool', 'mussel_bed',
  'mountain_hemlock', 'glacier_lily', 'moss_campion', 'snow_buttercup', 'fireweed', 'serac', 'ice_arch', 'iceberg',
] as const;
export type WildProp = typeof WILDS_PROPS[number];
export const REGION_PLANTS = [
  'balsam_fir','bilberry','twinflower','buckbean',
  'strangler_fig','birds_nest_fern','red_ginger','jewel_orchid',
  'hornbeam','hazel','foxglove','bluebell',
  'camel_thorn','welwitschia','desert_rose','dune_grass',
] as const;
export type RegionPlant = typeof REGION_PLANTS[number];
export const TROPIC_PLANTS=[
  'basking_branch','staghorn_fern','monstera','anthurium','jade_vine',
  'orchid_tree','screw_pine','umbrella_palm','water_snowflake','sundew',
] as const;
export const SIERRA_PLANTS = [
  'coast_redwood','sequoia','redwood_snag','vine_maple',
  'salmonberry','sword_fern','wood_sorrel','trillium','nurse_log',
  'whitebark_pine','incense_cedar','manzanita','penstemon',
  'bear_grass','monkeyflower','granite_stack','granite_boulder',
] as const;
export const AQUASCAPE_IDS = [
  'elkhorn_coral','pillar_coral','lettuce_coral','sea_plume',
  'button_polyps','rose_anemone','blue_sponge','feather_star',
  'turtle_grass','coral_knoll','coral_bridge','sea_lace',
  'vallisneria','waterweed','hornwort','willow_moss',
] as const;
export const WATER_GARDEN = [
  'bull_kelp','sugar_kelp','sea_grapes','feather_caulerpa','gracilaria',
  'manatee_grass','shoal_grass','oarweed','carnation_coral','scroll_coral',
  'star_polyps','wire_coral','vase_sponge','glass_sponge','sea_pen',
  'tree_worms','tube_worms','mangrove_root','amazon_sword','tiger_lotus',
  'fanwort','red_rotala','java_fern','hairgrass','sunken_root',
] as const;
export const WILD_GARDEN = [
  'crabapple','persimmon','marula','guava','mulberry','mesquite',
  'blackberry','gooseberry','blueberry','buckthorn','buffaloberry','tsamma',
  'wild_strawberry','bearberry','red_clover','jack_in_pulpit','blanket_flower','blue_grama',
  'fountain_grass','red_oat','bracken','resurrection_fern','glasswort','sea_lavender',
  'cordgrass','scouring_rush','arrowhead','water_hawthorn','frogbit','golden_club',
] as const;
export const BLOSSOM_TREES=['weeping_cherry','flowering_plum','cloud_pine','fringe_tree','katsura'] as const;
export const BLOSSOM_BEDS=['camellia','kerria','moss_phlox','baby_blue_eyes','forest_grass','anemone_bed','toad_lily','hosta','red_spider_lily'] as const;
export const BLOSSOM_AQUATICS=['floating_heart','water_wisteria'] as const;
export const LANDMARKS=['starfall_keep','moon_crystals','titan_fossil','elephant_fountain'] as const;
export const BLOSSOM_ORNAMENTS=['stone_lantern','garden_pagoda'] as const;
export const BLOSSOM_PROPS=[...BLOSSOM_TREES,...BLOSSOM_BEDS,...BLOSSOM_AQUATICS,...BLOSSOM_ORNAMENTS] as const;
export type BlossomProp=typeof BLOSSOM_PROPS[number];
export const ISLAND_TREES = [
  'rainbow_gum','moreton_fig','golden_shower','silk_tree','norfolk_pine','frangipani','bottlebrush','lipstick_palm','lychee',
] as const;
export const ISLAND_BEDS = ['croton','torch_ginger','rex_begonia','kangaroo_paw','blue_puya','tiare','canna'] as const;
export const ISLAND_CORALS = ['cherry_coral','red_gorgonian','chalice_coral','blue_coral','reef_window'] as const;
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
  'cherry','jacaranda','redwood','mangrove','fan_palm','cypress','dragon_tree','flame_tree','japanese_maple',
  'lavender','poppy','lupine','bromeliad','paradise','barrel_cactus','giant_fern','lotus',
  'sponge','plate_coral','anemone','arch_rock','slate','amethyst','obsidian',
  // garden, for guests
  'flower_bed','flower_bed_red','flower_bed_yellow','flower_bed_purple','clipped_hedge','topiary','elephant_topiary','giraffe_topiary',
  'banyan', 'stone_pine', 'quiver_tree', 'wattle',
  'bald_cypress', 'coconut', 'snow_gum', 'wollemi',
  'torch_aloe', 'azalea', 'opuntia', 'heather',
  'cottongrass', 'pampas', 'iris', 'rafflesia',
  'victoria_lily', 'black_coral', 'giant_clam', 'dulse',
  'spire', 'geode', 'erratic', 'ammonite',
  // Arboretum
  'aspen', 'cottonwood', 'beech', 'elm', 'rowan', 'magnolia',
  'dogwood', 'olive', 'cacao', 'mango', 'coral_tree', 'sausage_tree',
  'palo_verde', 'joshua_tree', 'traveller_palm', 'royal_palm', 'douglas_fir', 'blue_spruce',
  'bristlecone', 'cedar', 'dawn_redwood', 'lycopod',
  // Understory
  'rain_orchid', 'heliconia', 'caladium', 'elephant_ear', 'cinnamon_fern', 'maidenhair',
  'seed_fern', 'pitcher', 'hibiscus', 'hydrangea', 'wild_rose', 'sagebrush',
  'ocotillo', 'yucca', 'protea', 'cloudberry', 'lingonberry',
  // Meadows
  'snowdrop', 'edelweiss', 'sunflower', 'coneflower', 'feather_grass', 'sedge',
  'sea_oats', 'wild_rice',
  // Lakes and reefs
  'water_hyacinth', 'pickerelweed', 'water_poppy', 'bladderwrack', 'ribbon_kelp', 'sea_lettuce',
  'mermaid_fan', 'sea_whip', 'table_coral', 'organ_pipe', 'sun_coral', 'barrel_sponge',
  'bubble_coral', 'driftwood',
  ...WILDS_PROPS,
  'sun_ledge',
  ...REGION_PLANTS,
  ...AQUASCAPE_IDS,
  ...SIERRA_PLANTS,
  ...TROPIC_PLANTS,
  ...WATER_GARDEN,
  ...WILD_GARDEN,
  'clam_bed',
  'lenga','calafate','coiron',
  // Borders, for the walks
  'peony','wisteria','tulips','planted_urn',
  'copihue','firebush','mountain_puya','inca_lily',
  ...ISLAND_TREES, ...ISLAND_BEDS, ...ISLAND_CORALS,
  ...BLOSSOM_PROPS,...LANDMARKS,
] as const;
/** What a place came with. These stand until somebody clears them, and nobody sells them, so they keep a list of their own:
 *  PROP_IDS is what the catalog offers. Saves hold props by name, so a name stays when the thing it stands for changes:
 *  hay_bale is shipping crates now, field_gate a road barrier, orchard_tree a cherry tree, rail_track broken paving, boxcar an old cage, water_tank a
 *  boarded-up stand, salt_pump the old zoo's sign, salt_heap rubble, dike_post a pier post. */
export const RELIC_IDS = [
  'hay_bale','field_gate','rail_track','boxcar','water_tank','salt_pump','salt_heap','cracked_pool',   // an older zoo
  'fallen_wall','garden_wall','brick_gatepost','dead_snag','orchard_tree',                             // walls and trees
  'street_tree','town_house',                                                                          // the city
  'dike_post',                                                                                         // the shore
  'tar_seep','dig_scaffold','survey_stake','hoodoo','fossil',                                          // digs
] as const;
export type RelicId = typeof RELIC_IDS[number];
export type PropId = typeof PROP_IDS[number] | RelicId;

export const ANDES_VENUES=['valley_market','spring_washrooms','orchid_court','cloud_glasshouse','tide_lab'] as const;
export const TRAIL_AMENITIES = [
  'refill_station', 'mist_arch', 'orchard_cart', 'forest_table', 'quiet_garden', 'trail_lodge', 'coral_nursery', 'fossil_gallery',
] as const;
export const LAND_HIDEAWAYS = ['savanna_thatch','cedar_break','strand_shelter','bamboo_bower','hollow_cedar','root_den','basalt_cave','mesa_overhang','reed_rookery','canopy_nest','winter_garden','earth_lodge','forest_hall','dune_hall'] as const;
export const BANK_DENS = ['beaver_lodge','otter_holt'] as const;
export const WATER_HIDEAWAYS = ['amphora','root_arch','reef_shelf','kelp_tunnel','lava_tube'] as const;
export const BUILDING_IDS = [
  'entrance',
  // food, drink, comfort
  'snack_kiosk','soda_fountain','popcorn_cart','ice_cream_cart','cafeteria','restroom','first_aid','picnic_table','gift_shop','balloon_cart',
  // attractions: walk-in houses, shows, rides, places to look from
  'insect_house','reptile_house','aviary','primate_house','show_stadium','amphitheater','carousel','education_pavilion','info_booth','viewing_blind','overlook_deck',
  // furniture and decoration
  'bench','bin','lamp','drinking_fountain','flag_pole','lion_statue','sculpture','fountain',
  // midway, discovery and family facilities
  'ferris_wheel','turtle_twirl','playground','splash_pad','reef_tunnel','fossil_pit','butterfly_dome','touch_pool',
  'rainforest_cafe','pizza_stand','pretzel_cart','lemonade','coffee','photo_booth','face_paint',
  'gazebo','family_room','fossil_arch','whale_fountain','trail_sign',
  'wildlife_express','petting_farm','rock_falls','fossil_store','cotton_candy','lighthouse','tree_house',
  'taco_truck', 'noodle_house', 'smoothie', 'fish_chips', 'safari_hats',
  'umbrella_cart', 'sponsor', 'picnic_pavilion', 'washrooms', 'tea_garden',
  'swan_lake', 'bee_flight', 'bat_cave', 'nursery', 'pan_mine',
  'encounter', 'high_walk', 'koi', 'flower_arch', 'mammoth_statue',
  // service
  'keeper_station','vet_hospital','research_lab','compost','filtration_plant','paleo_lab',
  // inside exhibits: shelter
  'lean_to','rock_den','nest_platform','heated_house','great_barn',
  // inside exhibits: toys and treats
  'toy_ball','salt_lick','scent_post','float_toy','hide_box','puzzle_feeder','tire_swing','ice_block','basking_lamp','mud_wallow','climbing_frame','current_jet',
  'hot_spring',
  // signs with the player's own words
  'exhibit_sign', 'welcome_arch',
  // inside exhibits: posts with ropes between them
  'climbing_pole', 'treetop_tower',
  // Foraging, browsing and scent enrichment
  'termite_feeder', 'browse_rack', 'scent_log', 'lure_reel',
  ...TRAIL_AMENITIES, ...LAND_HIDEAWAYS, ...WATER_HIDEAWAYS, ...BANK_DENS,
  'plankton_spring','bubble_rock','kelp_thicket',
  'balloon_safari', 'panda_buns', 'track_lab', 'firefly_glade',
  'award_trophy',
  'wildlife_studio','ranger_club','steppe_kitchen','cedar_terrace','cedar_hide',
  ...ANDES_VENUES,
  'whale_watch','predator_hide','manta_gliders','coconut_cafe',
] as const;
export type BuildingId = typeof BUILDING_IDS[number];
/** Ready-made places: see places.ts. */
export const PLACE_IDS = ['savanna_bay', 'picnic_nook', 'wetland_overlook', 'cafe_courtyard', 'entrance_garden', 'market_square', 'glasshouse_walk', 'tide_court'] as const;
export type PlaceId = typeof PLACE_IDS[number];
