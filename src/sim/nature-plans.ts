// Starting points for the habitat designer. Keep the drawings editable
// and use the same settings for the portable plans and the Wildwood tour.
import type { AnimalGroup, EdgingId, PathId, Sim, SpeciesId } from '../core/types.ts';
import { type AuroraAnimal, type LivingGiant, type ThunderAnimal, type MythAnimal, BLOSSOM_WATER, CANYON_ANIMALS, ISLAND_ANIMALS, ISLAND_SEA, OCEAN_WHALES, TERRAIN_IDS, type IslandAnimal } from '../content/ids.ts';
import { SPECIES } from '../content/species.ts';
import { PATHS } from '../content/paths.ts';
import { featuredRegion, REGIONS, REGION_IDS, type NatureSpecies, type RegionId } from '../content/regions.ts';
import { newEnclosure, type Enclosure } from './habitat-print.ts';

// Extra drawings belong to the library. Keep the featured species used
// for regional landscapes and the Wildwood tour unchanged.
export type PlanSpecies=NatureSpecies|LivingGiant|ThunderAnimal|MythAnimal|typeof BLOSSOM_WATER[number]|AuroraAnimal|typeof CANYON_ANIMALS[number]|IslandAnimal|'river_otter'|'beaver'|'red_panda';
const extra:Partial<Record<RegionId,PlanSpecies[]>>={
  blossom:[...BLOSSOM_WATER],
  desert:[...CANYON_ANIMALS],
  sierra:['dragon','griffin'],andes:['phoenix'],
  redwoods:['dreadnoughtus','sauropelta','regaliceratops'],
  patagonia:['carcharodontosaurus','ouranosaurus','gigantoraptor'],
  taiga:['irish_elk','elasmotherium'],
  floodplain:['river_otter','beaver','wild_water_buffalo','hydra','wels_catfish'],deciduous:['red_panda','quokka','numbat','unicorn','nine_tailed_fox'],
  rainforest:['sumatran_tiger','harpy_eagle','fossa','tree_kangaroo','proboscis_monkey','crowned_pigeon','bali_myna','forest_elephant','giant_forest_hog'],
  headland:[...OCEAN_WHALES,'bowhead_whale','mako','great_hammerhead',...ISLAND_SEA,'basking_shark','giant_oarfish','kraken','hippocampus'],
};
export function plansForRegion(id:RegionId):PlanSpecies[] {
  // Show the new plans after the region's usual opening selection.
  const [first,...rest]=REGIONS[id].animals;
  return [first,...extra[id]??[],...rest];
}
export const planRegion=(id:SpeciesId)=>featuredRegion(id)??REGION_IDS.find(k=>extra[k]?.some(a=>a===id));

const paving:Record<RegionId,[PathId,EdgingId]>={
  andes:['flagstones','stone'],
  blossom:['boardwalk','lanterns'],
  patagonia:['gravel','timber'],
  floodplain:['boardwalk','rope'],headland:['boardwalk','timber'],
  redwoods:['boardwalk','timber'],sierra:['gravel','stone'],
  taiga:['boardwalk','rope'],rainforest:['boardwalk','timber'],
  deciduous:['gravel','stone'],desert:['flagstones','stone'],
};
const group=(females:number,males:number,youngFemales=0,youngMales=0):AnimalGroup=>
  ({females,males,youngFemales,youngMales});
type Plan=[name:string,width:number,depth:number,variation:number,group:AnimalGroup];
const plans:Record<PlanSpecies,Plan>={
  forest_elephant:['Forest Cathedral',18,13,5,group(2,1,1)],
  wild_water_buffalo:['Crescent Bay',16,12,3,group(3,1,0,1)],
  giant_forest_hog:['Ginger Trail',13,10,2,group(2,1,1,1)],
  basking_shark:['Plankton Channel',18,12,4,group(1,1)],
  wels_catfish:['Willow Bend',11,9,3,group(1,1)],
  giant_oarfish:['Ribbon Trench',16,11,8,group(1,1)],
  dreadnoughtus:['Titan Grove',21,14,3,group(1,1)],
  carcharodontosaurus:['Scarlet Ravine',19,13,2,group(1,1)],
  ouranosaurus:['Sailback Flats',16,11,7,group(2,1)],
  regaliceratops:['Crown Point',15,12,5,group(2,1)],
  gigantoraptor:['Suncrest Dunes',15,11,4,group(1,1)],
  sauropelta:['Shieldwood',14,11,1,group(1,1)],
  dragon:['Ember Peak',18,13,4,group(1,1)],
  griffin:['Golden Aerie',14,11,5,group(1,1,0,1)],
  unicorn:['Starlight Glade',14,10,8,group(2,1,1)],
  phoenix:['Sunrise Court',12,10,3,group(1,1)],
  nine_tailed_fox:['Moon Gate',11,9,7,group(1,1,1)],
  hydra:['Serpent Marsh',16,12,3,group(1,1)],
  kraken:['The Maelstrom',19,13,5,group(1,1)],
  hippocampus:['Sea Horse Lagoon',15,10,8,group(2,1,0,1)],
  red_crowned_crane:['Crane Marsh',13,10,3,group(1,1,1)],
  sika_deer:['Cherry Meadow',13,11,6,group(4,1,1,1)],
  golden_pheasant:['Golden Courtyard',10,8,5,group(3,1,1,1)],
  tanuki:['Plum Grove',10,9,2,group(1,1,1)],
  golden_takin:['Cloud Pine Ridge',15,12,1,group(3,1,1)],
  golden_snub_nosed_monkey:['Lantern Heights',15,11,6,group(4,2,1)],
  koi:['Painted Pond',11,8,4,group(7,7)],
  giant_salamander:['Mossy Narrows',9,8,6,group(1,1)],
  chilean_flamingo:['Rosewater Lagoon',13,10,3,group(5,4,1,1)],
  southern_viscacha:['Sunstep Crags',10,8,4,group(3,1,1)],
  huemul:['Antler Ridge',14,10,6,group(2,1,1)],
  kodkod:['Hidden Glade',11,9,5,group(1,1,0,1)],
  darwins_fox:['Chiloé Crossing',12,9,1,group(1,1,1)],
  south_american_sea_lion:['Pelican Sound',16,12,3,group(3,1,1)],
  quokka:['Sunlit Hollow',10,8,5,group(3,1,1)],
  numbat:['Striped Glade',10,8,4,group(1,0,0,1)],
  tree_kangaroo:['Ginger Heights',12,9,7,group(1,1,1)],
  proboscis_monkey:['Mangrove Crossing',14,10,2,group(4,1,0,1)],
  crowned_pigeon:['Sapphire Court',11,9,6,group(2,2)],
  bali_myna:['White Wings',11,9,3,group(3,2)],
  irrawaddy:['Pearl Inlet',15,11,4,group(2,1,1)],
  bowmouth:['Guitar Bay',14,10,8,group(1,1)],
  cowfish:['Lemon Drop Reef',9,7,3,group(2,1)],
  porcupinefish:['Pincushion Point',9,7,7,group(1,1)],
  spiny_lobster:['Painted Caves',9,7,8,group(3,2)],
  spotted_jelly:['Moonlit Garden',9,7,5,group(6,5)],
  bowhead_whale:['Beneath the Ice',23,15,6,group(1,0,1)],
  elasmotherium:['Amber Steppe',15,11,3,group(1,1,0,1)],
  irish_elk:['Crown Meadow',15,11,4,group(3,1,1)],
  right_whale:['Mother’s Sound',22,15,7,group(1,0,1)],
  fin_whale:['Silver Passage',24,14,2,group(1,1)],
  gray_whale:['Sandbar Bay',21,14,5,group(1,0,0,1)],
  pilot_whale:['Whistling Strait',21,14,4,group(3,1,1)],
  mako:['Bluewater Run',18,12,6,group(1,1)],
  great_hammerhead:['Hammerhead Shoals',18,12,5,group(1,1)],
  sumatran_tiger:['Tiger Lagoon',15,11,7,group(1,0,0,1)],
  harpy_eagle:['Harpy Heights',14,10,3,group(1,1)],
  fossa:['Fossa Ridge',12,9,5,group(1,1)],
  guanaco:['Windward Steppe',15,10,7,group(3,1,1)],
  patagonian_mara:['Mara Warren',10,8,3,group(2,2,1,1)],
  lesser_rhea:['Rhea Run',14,9,6,group(2,1,1,1)],
  southern_pudu:['Pudu Hollow',11,9,2,group(1,1,1)],
  culpeo:['Foxfire Ridge',12,9,5,group(1,1,0,1)],
  river_otter:['Otter Creek',13,9,6,group(2,1,1)],
  beaver:['Willow Island',11,9,4,group(1,1,1,1)],
  red_panda:['Bamboo Ridge',10,8,3,group(1,1,1)],
  mallard:['Lily Bend',9,8,0,group(1,1,2,1)],
  wood_duck:['Cypress Run',9,8,3,group(1,1,1,1)],
  mandarin_duck:['Willow Shade',9,7,7,group(1,1,2)],
  hooded_merganser:['Minnow Pool',9,8,0,group(1,1,1,1)],
  ruddy_duck:['Reed Curtain',9,7,2,group(1,1,1)],
  pintail:['Teal Inlet',10,7,3,group(2,1,1,1)],
  shoveler:['Sedge Flats',9,7,1,group(2,1,1,1)],
  canada_goose:['Goose Green',10,8,7,group(1,1,2,1)],
  bar_headed_goose:['Windward Lake',10,8,2,group(1,1,1,1)],
  nene:['Basalt Meadow',9,8,6,group(1,1,1)],
  black_swan:['Mirror Water',10,8,2,group(1,1,1,1)],
  black_necked_swan:['Swan Reach',10,8,0,group(1,1,1)],
  trumpeter_swan:['Oxbow Island',11,8,1,group(1,1,1,1)],
  brown_pelican:['Sea Stack Cove',11,8,6,group(2,2,1)],
  australian_pelican:['Shelly Shoal',11,8,2,group(2,2,0,1)],
  pelican:['White Wing Bay',11,8,3,group(3,2,1,1)],
  raccoon:['Fern Creek',10,8,5,group(1,1,1)],
  black_bear:['Salmonberry Hollow',12,9,7,group(1,0,1,1)],
  elk:['Redwood Clearing',15,11,4,group(3,1,1)],
  california_condor:['Condor Rim',14,10,5,group(1,1)],
  bighorn:['Granite Pass',13,10,7,group(3,1,0,1)],
  cougar:['Sequoia Bluff',11,9,3,group(1,0,1)],
  moose:['Mosswater Pool',15,10,6,group(1,1,1)],
  sable:['Bilberry Bank',10,8,5,group(1,0,0,1)],
  canada_lynx:['Lynx Lookout',10,8,8,group(1,1)],
  great_grey_owl:['Fir Hollow',11,8,3,group(1,1)],
  crested_porcupine:['Acacia Kopje',10,8,2,group(1,1,1,1)],
  cape_porcupine:['Quiver Tree Kloof',10,8,7,group(2,1,1)],
  addax:['Saharan Dunes',13,10,1,group(3,1,1,1)],
  bobcat:['Red Rock Bluff',12,9,4,group(1,0,1)],
  jackrabbit:['Mesquite Run',12,8,7,group(2,1,1)],
  ringtail:['Moonlight Ledge',10,8,6,group(1,1)],
  gambels_quail:['Quail Crossing',10,8,8,group(3,2,1,1)],
  roadrunner:['Arroyo Trail',10,8,8,group(1,1)],
  sand_cat:['Sandstone Arch',12,9,4,group(1,0,1)],
  binturong:['Fig Tree Canopy',12,9,7,group(1,1)],
  brush_tailed_porcupine:['Ginger Grove',10,8,9,group(2,1,1)],
  bairds_tapir:['Orchid Lagoon',13,9,4,group(1,1,0,1)],
  fallow_deer:['Hornbeam Meadow',14,10,5,group(3,1,1,1)],
  european_badger:['Hazel Sett',11,8,8,group(2,1,1,1)],
  scottish_wildcat:['Bluebell Brae',11,9,7,group(1,0,0,1)],
};

export function naturePlan(sim:Sim,species:PlanSpecies):Enclosure {
  const [name,width,depth,variation,residents]=plans[species];
  const region=planRegion(species)!;
  const [surface,edging]=paving[region];
  const p:Enclosure={
    ...newEnclosure(sim,species),garden:'classic',name,width,depth,variation,groups:{[species]:{...residents}},
    walk:'front',surface,edging,wide:true,lamps:true,
    pool:variation%2?'left':'right',shape:variation%3||species==='moose'?'oval':'soft',
  };
  if(species==='forest_elephant')return {...p,shape:'soft',garden:'backdrop',canopy:'kapok',undergrowth:'elephant_ear',
    clearing:.45,walk:'corner',toys:['browse_rack','mud_wallow']};
  if(species==='wild_water_buffalo')return {...p,shape:'soft',garden:'islands',canopy:'willow',undergrowth:'royal_fern',
    clearing:.47,pool:'left',walk:'corner',toys:['mud_wallow','browse_rack']};
  if(species==='giant_forest_hog')return {...p,garden:'drifts',canopy:'strangler_fig',undergrowth:'red_ginger',
    clearing:.36,toys:['puzzle_feeder','scent_log']};
  if(species==='basking_shark')return {...p,garden:'backdrop',shape:'soft',walk:'ring',hills:false,
    clearing:.66,tankDepth:4,tankLight:'pelagic',toys:['plankton_spring']};
  if(species==='wels_catfish')return {...p,garden:'drifts',undergrowth:'tiger_lotus',hills:false,walk:'corner',
    clearing:.42,tankDepth:3,tankLight:'mangrove',toys:['bubble_rock']};
  if(species==='giant_oarfish')return {...p,garden:'backdrop',shape:'soft',hills:false,walk:'corner',
    clearing:.62,tankDepth:5,tankLight:'twilight',toys:['current_jet']};
  if(species==='dreadnoughtus')return {...p,garden:'backdrop',shape:'soft',canopy:'dawn_redwood',undergrowth:'giant_fern',
    clearing:.54,walk:'corner',toys:['browse_rack']};
  if(species==='carcharodontosaurus')return {...p,garden:'islands',shape:'soft',canopy:'monkey_puzzle',undergrowth:'cycad',
    stone:'sandstone_slab',clearing:.56,walk:'corner',toys:['scent_log']};
  if(species==='ouranosaurus')return {...p,garden:'islands',canopy:'ginkgo',undergrowth:'horsetail',clearing:.46,toys:['browse_rack']};
  if(species==='regaliceratops')return {...p,garden:'backdrop',canopy:'tree_fern',undergrowth:'seed_fern',clearing:.44,toys:['mud_wallow','toy_ball']};
  if(species==='gigantoraptor')return {...p,garden:'drifts',shape:'soft',canopy:'monkey_puzzle',undergrowth:'lycopod',
    clearing:.5,toys:['puzzle_feeder']};
  if(species==='sauropelta')return {...p,garden:'islands',canopy:'dawn_redwood',undergrowth:'cycad',clearing:.47,toys:['browse_rack','mud_wallow']};
  if(species==='dragon')return {...p,shape:'soft',garden:'backdrop',canopy:'bristlecone',undergrowth:'torch_aloe',
    clearing:.48,foliage:1.28,walk:'corner',surface:'flagstones',edging:'lanterns',toys:['scent_log','toy_ball']};
  if(species==='griffin')return {...p,garden:'islands',canopy:'cloud_pine',undergrowth:'lupine',clearing:.48,
    surface:'flagstones',edging:'stone',toys:['scent_log','toy_ball']};
  if(species==='unicorn')return {...p,garden:'drifts',shape:'soft',canopy:'weeping_cherry',undergrowth:'baby_blue_eyes',
    clearing:.43,surface:'boardwalk',edging:'lanterns',toys:['browse_rack','toy_ball']};
  if(species==='phoenix')return {...p,garden:'backdrop',canopy:'flame_tree',undergrowth:'torch_aloe',clearing:.43,
    surface:'flagstones',edging:'lanterns',toys:['puzzle_feeder']};
  if(species==='nine_tailed_fox')return {...p,garden:'islands',canopy:'japanese_maple',undergrowth:'red_spider_lily',
    clearing:.39,surface:'boardwalk',edging:'lanterns',toys:['puzzle_feeder','scent_log']};
  if(species==='hydra')return {...p,garden:'backdrop',shape:'soft',canopy:'water_tupelo',undergrowth:'royal_fern',
    clearing:.46,walk:'corner',toys:['scent_log']};
  if(species==='kraken')return {...p,garden:'islands',shape:'soft',hills:false,walk:'ring',clearing:.52,foliage:1.22,
    tankDepth:5,tankLight:'twilight',toys:['bubble_rock','current_jet']};
  if(species==='hippocampus')return {...p,garden:'drifts',shape:'soft',hills:false,walk:'corner',clearing:.4,foliage:1.49,
    tankDepth:3,tankLight:'atoll',undergrowth:'sea_fan',toys:['bubble_rock']};
  if(species==='red_crowned_crane')return {...p,shape:'soft',garden:'backdrop',pool:'left',
    canopy:'fringe_tree',undergrowth:'forest_grass',shelter:'reed_rookery',clearing:.42,walk:'corner'};
  if(species==='sika_deer')return {...p,shape:'soft',garden:'islands',canopy:'weeping_cherry',
    undergrowth:'baby_blue_eyes',clearing:.42,walk:'corner',toys:['browse_rack']};
  if(species==='golden_pheasant')return {...p,garden:'drifts',canopy:'flowering_plum',undergrowth:'hosta',clearing:.32};
  if(species==='tanuki')return {...p,garden:'backdrop',canopy:'flowering_plum',undergrowth:'camellia',clearing:.33};
  if(species==='golden_takin')return {...p,shape:'soft',garden:'backdrop',canopy:'cloud_pine',undergrowth:'moss_phlox',
    clearing:.41,toys:['browse_rack'],surface:'flagstones',edging:'stone'};
  if(species==='golden_snub_nosed_monkey')return {...p,shape:'soft',garden:'backdrop',canopy:'katsura',
    undergrowth:'forest_grass',clearing:.29,walk:'corner'};
  if(species==='koi')return {...p,shape:'soft',garden:'islands',walk:'ring',undergrowth:'water_wisteria',
    clearing:.58,hills:false,tankLight:'atoll',toys:['bubble_rock']};
  if(species==='giant_salamander')return {...p,shape:'soft',garden:'backdrop',walk:'corner',undergrowth:'willow_moss',
    clearing:.42,hills:false,tankLight:'mangrove',toys:['bubble_rock']};
  if(species==='chilean_flamingo')return {...p,shape:'soft',garden:'islands',pool:'left',
    shelter:'reed_rookery',surface:'boardwalk',edging:'rope',clearing:.43};
  if(species==='southern_viscacha')return {...p,stone:'sun_ledge',garden:'islands',clearing:.44,shape:'soft',surface:'gravel'};
  if(species==='huemul')return {...p,garden:'backdrop',canopy:'lenga',clearing:.36,shape:'soft',lamps:false};
  if(species==='kodkod')return {...p,stone:'sun_ledge',garden:'drifts',canopy:'lenga',clearing:.27,lamps:false};
  if(species==='darwins_fox')return {...p,garden:'backdrop',canopy:'lenga',clearing:.24,pool:'right'};
  if(species==='south_american_sea_lion')return {...p,shore:true,filter:false,window:'reinforced_glass',
    garden:'islands',surface:'boardwalk',edging:'timber',walk:'corner',pool:'left',shape:'soft'};
  if(species==='bowhead_whale')return {...p,walk:'ring',shape:'soft',garden:'backdrop',
    foliage:.96,clearing:.61,hills:false,tankDepth:4,tankLight:'atoll',toys:['plankton_spring']};
  if(species==='elasmotherium'||species==='irish_elk')return {...p,garden:'backdrop',
    canopy:species==='irish_elk'?'larch':undefined,shape:'soft',clearing:.49,stone:species==='irish_elk'?'granite_boulder':undefined};
  if(species==='bobcat'||species==='ringtail')return {...p,garden:'backdrop',stone:'sandstone_slab',clearing:.31,shape:'soft'};
  if(species==='jackrabbit'||species==='gambels_quail')return {...p,garden:'islands',clearing:.45};
  if(ISLAND_ANIMALS.some(id=>id===species))return islandPlan(p);
  // Short grass and low shrubs keep the steppe visible from the front.
  // A steep back wall and a deeper planted edge shelter the woodland pair.
  if(species==='guanaco')return {...p,garden:'backdrop',clearing:.46,canopy:'lenga',pool:'left'};
  if(species==='lesser_rhea')return {...p,garden:'drifts',clearing:.5,shape:'soft',pool:'right'};
  if(species==='patagonian_mara')return {...p,garden:'islands',clearing:.42,shape:'soft'};
  if(species==='southern_pudu')return {...p,garden:'backdrop',canopy:'lenga',clearing:.22,shape:'soft',lamps:false};
  if(species==='culpeo')return {...p,garden:'islands',canopy:'lenga',clearing:.28,
    surface:'flagstones',edging:'stone'};
  // Keep both feeders on the nest side, leaving an open diagonal flight
  // from the meadow to the fir. Either can be moved in Arrange in 3D.
  if(species==='great_grey_owl')p.arrangement={
    furnishings:[
      {id:'ice_block',index:0,x:4.5/width,y:1.5/depth},
      {id:'puzzle_feeder',index:0,x:6.5/width,y:1.5/depth},
    ],plants:[],
  };
  // Cedar rounds keep both river walks buildable before researching Nicer paths.
  if((species==='river_otter'||species==='beaver')&&!sim.unlocked(PATHS.boardwalk))p.surface='endgrain';
  if(species==='river_otter')return {...p,
    garden:'backdrop',shelter:'otter_holt',margins:'all',
    arrangement:{furnishings:[],plants:[
      {id:'umbrella_palm',x:2.5/width,y:1.5/depth,clump:true},
      {id:'papyrus',x:3.5/width,y:2.5/depth,clump:true},
      {id:'water_lily',x:11.5/width,y:3.5/depth,clump:true},
      {id:'royal_fern',x:10.5/width,y:2.5/depth,clump:true},
    ]},
    poolPlan:{water:'fresh',shape:'river',x:.5,y:.55,turn:0,seed:14,bed:'deep',bank:'keep'},
  };
  if(species==='beaver')return {...p,
    shape:'soft',garden:'islands',canopy:'willow',shelter:'beaver_lodge',margins:'all',
    arrangement:{furnishings:[],plants:[
      {id:'willow',x:3.5/width,y:3.5/depth},
      {id:'willow',x:9.5/width,y:2.5/depth},
      {id:'water_lily',x:8.5/width,y:4.5/depth,clump:true},
      {id:'cattail',x:2.5/width,y:5.5/depth,clump:true},
    ]},
    poolPlan:{water:'fresh',shape:'island',x:.5,y:.5,turn:0,seed:4,bed:'beach',bank:'keep'},
  };
  if(species==='red_panda')return {...p,
    garden:'drifts',canopy:'bamboo',toys:['climbing_frame','puzzle_feeder'],
    arrangement:{furnishings:[],plants:[
      {id:'bamboo',x:2.5/width,y:1.5/depth,clump:true},
      {id:'bamboo',x:7.5/width,y:1.5/depth,clump:true},
      {id:'cinnamon_fern',x:6.5/width,y:4.5/depth,clump:true},
      {id:'berry_bush',x:5.5/width,y:6.5/depth,clump:true},
    ]},
  };
  if(region==='floodplain'||region==='headland'){
    p.garden=variation%2?'islands':'backdrop';
    p.foliage=1.27;
    if(region==='floodplain'){
      p.toys=[];
      p.shelter=species==='black_swan'?'winter_garden':'reed_rookery';
    }
    if(species==='nene')p.shelter='winter_garden';
    p.shape=variation%3===2?'oval':'soft';
  }
  if(species==='moose')p.fence='heavy_timber';
  if(species==='fallow_deer'||species==='sable')p.fence='hedge';
  if(species==='addax'||species==='cape_porcupine'||species==='crested_porcupine')p.fence='stone_wall';
  if(species==='crested_porcupine')p.window='split_rail';
  if(species==='scottish_wildcat'||species==='sand_cat'||species==='sable')p.toys=['scent_log','scent_post'];
  return p;
}

// Anchor the silhouette at the rear and keep a channel from the window
// to the feeding spot. Each anchor is an ordinary, movable planting.
function islandPlan(p:Enclosure):Enclosure{
  const {species:id,variation:v}=p;
  const plants:NonNullable<Enclosure['arrangement']>['plants']=[];
  const put=(id:NonNullable<typeof plants[number]['id']>,x:number,y:number,clump=false,rot?:number)=>
    plants.push({id,x,y,clump,rot});
  p.arrangement={plants,furnishings:[]};
  p.garden='backdrop';
  p.clearing=.38;
  p.shape=v%2?'soft':'oval';
  if(SPECIES[id].water==='aquatic'){
    const shelf=SPECIES[id].biome==='reef';
    p.tankLight=id==='spotted_jelly'?'twilight':shelf||id==='irrawaddy'||id==='mako'?'atoll':'pelagic';
    const pelagic=id==='mako'||id==='great_hammerhead'||id==='irrawaddy'||id==='pilot_whale';
    p.hills=false;
    p.shape=shelf?'soft':v%2?'oval':'soft';
    p.clearing=shelf?.42:.53;
    p.garden=shelf?'islands':'backdrop';
    p.foliage=shelf?1.11:1;
    if(id==='pilot_whale'||id==='gray_whale'){
      // A crescent of pale sand picks out the pod against dark volcanic
      // sand. The patches remain editable with the ordinary terrain brush.
      const w=p.width,h=p.depth,tiles=new Uint8Array(w*h);
      const crest=TERRAIN_IDS.indexOf('dunes')+1,bank=TERRAIN_IDS.indexOf('sand')+1;
      for(let x=0;x<w;x++)for(let y=0;y<h;y++){
        const u=(x+.5)/w-.5,v=(y+.5)/h;
        const center = id==='pilot_whale' ? .36+.52*u*u-.12*u : .61-.72*u*u+.18*u;
        const edge=(u/.375)**2+((v-center)/.25)**2;
        if(edge<1)tiles[y*w+x]=edge<.58?crest:bank;
      }
      p.paint={w,h,tiles};
    }
    if(shelf){
      put('reef_window',.27,.26,false,.23);
      put('reef_window',.71,.38,false,5.92);
      put('cherry_coral',.24,.416,true);
      put('turtle_grass',.15,.57,true);
      put('red_gorgonian',.51,.14,true);
      put('blue_coral',.77,.23,true);
      put('chalice_coral',.68,.71,true);
      put('rose_anemone',.42,.284);
    }else{
      put('arch_rock',.154,.263);
      put('basalt_columns',.84,.28);
      put('reef_window',.748,.218,false,.34);
      put('bull_kelp',.207,.216,true);
      put('kelp',.783,.322,true);
      put('oarweed',.225,.337,true);
      put('ribbon_kelp',.688,.116,true);
      put('surfgrass',.16,.67,true);
      put('turtle_grass',.81,.613,true);
      if(id==='spotted_jelly')put('blue_coral',.701,.362);
      if(pelagic){
        put('red_gorgonian',.26,.196,true);
        put('blue_coral',.701,.362,true);
        put('cherry_coral',.184,.593,true);
      }
    }
    return p;
  }
  if(id==='quokka'||id==='numbat'){
    put('rainbow_gum',.24,.214);
    put('bottlebrush',.74,.253,true);
    put('berry_bush',.186,.52,true);
    put('kangaroo_paw',.355,.75,true);
    put('kangaroo_paw',.768,.615,true);
    put('hollow_log',.33,.332);
    if(id==='numbat')p.toys=['termite_feeder','puzzle_feeder'];
    return p;
  }
  const flying=id==='harpy_eagle'||id==='crowned_pigeon'||id==='bali_myna';
  p.garden=flying?'backdrop':v%3?'drifts':'islands';
  p.clearing=flying?.41:.32;
  put('moreton_fig',.149,.314,false,5.94);
  put(flying?'rainbow_gum':'golden_shower',.838,.29,false,3.51);
  put('lychee',.622,.158,false,4.75);
  put('lipstick_palm',.281,.219);
  put('torch_ginger',.233,.418,true);
  put('croton',.764,.31,true);
  put('tiare',.812,.624,true);
  put('rex_begonia',.274,.763,true);
  if(id==='harpy_eagle')p.canopy='moreton_fig';
  if(id==='sumatran_tiger'||id==='fossa'){
    p.shelter='rock_den';
    p.toys=['scent_log','lure_reel'];
    p.pool=id==='sumatran_tiger'?'left':'right';
  }
  return p;
}
