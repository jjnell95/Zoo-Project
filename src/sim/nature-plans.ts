// Starting points for the habitat designer. Keep the drawings editable
// and use the same settings for the portable plans and the Wildwood tour.
import type { AnimalGroup, EdgingId, PathId, Sim, SpeciesId } from '../core/types.ts';
import { PATHS } from '../content/paths.ts';
import { featuredRegion, REGIONS, REGION_IDS, type NatureSpecies, type RegionId } from '../content/regions.ts';
import { newEnclosure, type Enclosure } from './habitat-print.ts';

// Extra drawings belong to the library. Keep the featured species used
// for regional landscapes and the Wildwood tour unchanged.
export type PlanSpecies=NatureSpecies|'river_otter'|'beaver'|'red_panda';
const extra:Partial<Record<RegionId,PlanSpecies[]>>={
  floodplain:['river_otter','beaver'],deciduous:['red_panda'],
};
export function plansForRegion(id:RegionId):PlanSpecies[] {
  // Show the new plans after the region's usual opening selection.
  const [first,...rest]=REGIONS[id].animals;
  return [first,...extra[id]??[],...rest];
}
export const planRegion=(id:SpeciesId)=>featuredRegion(id)??REGION_IDS.find(k=>extra[k]?.some(a=>a===id));

const paving:Record<RegionId,[PathId,EdgingId]>={
  andes:['flagstones','stone'],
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
  chilean_flamingo:['Rosewater Lagoon',13,10,3,group(5,4,1,1)],
  southern_viscacha:['Sunstep Crags',10,8,4,group(3,1,1)],
  huemul:['Antler Ridge',14,10,6,group(2,1,1)],
  kodkod:['Hidden Glade',11,9,5,group(1,1,0,1)],
  darwins_fox:['Chiloé Crossing',12,9,1,group(1,1,1)],
  south_american_sea_lion:['Pelican Sound',16,12,3,group(3,1,1)],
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
  if(species==='chilean_flamingo')return {...p,shape:'soft',garden:'islands',pool:'left',
    shelter:'reed_rookery',surface:'boardwalk',edging:'rope',clearing:.43};
  if(species==='southern_viscacha')return {...p,stone:'sun_ledge',garden:'islands',clearing:.44,shape:'soft',surface:'gravel'};
  if(species==='huemul')return {...p,garden:'backdrop',canopy:'lenga',clearing:.36,shape:'soft',lamps:false};
  if(species==='kodkod')return {...p,stone:'sun_ledge',garden:'drifts',canopy:'lenga',clearing:.27,lamps:false};
  if(species==='darwins_fox')return {...p,garden:'backdrop',canopy:'lenga',clearing:.24,pool:'right'};
  if(species==='south_american_sea_lion')return {...p,shore:true,filter:false,window:'reinforced_glass',
    garden:'islands',surface:'boardwalk',edging:'timber',walk:'corner',pool:'left',shape:'soft'};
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
