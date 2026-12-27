// Starting points for the habitat designer. Keep the drawings editable
// and use the same settings for the portable plans and the Wildwood tour.
import type { AnimalGroup, EdgingId, PathId, Sim } from '../core/types.ts';
import { featuredRegion, type NatureSpecies, type RegionId } from '../content/regions.ts';
import { newEnclosure, type Enclosure } from './habitat-print.ts';

const paving:Record<RegionId,[PathId,EdgingId]>={
  floodplain:['boardwalk','rope'],headland:['boardwalk','timber'],
  redwoods:['boardwalk','timber'],sierra:['gravel','stone'],
  taiga:['boardwalk','rope'],rainforest:['boardwalk','timber'],
  deciduous:['gravel','stone'],desert:['flagstones','stone'],
};
const group=(females:number,males:number,youngFemales=0,youngMales=0):AnimalGroup=>
  ({females,males,youngFemales,youngMales});
type Plan=[name:string,width:number,depth:number,variation:number,group:AnimalGroup];
const plans:Record<NatureSpecies,Plan>={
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

export function naturePlan(sim:Sim,species:NatureSpecies):Enclosure {
  const [name,width,depth,variation,residents]=plans[species];
  const [surface,edging]=paving[featuredRegion(species)!];
  const p:Enclosure={
    ...newEnclosure(sim,species),garden:'classic',name,width,depth,variation,groups:{[species]:{...residents}},
    walk:'front',surface,edging,wide:true,lamps:true,
    pool:variation%2?'left':'right',shape:variation%3||species==='moose'?'oval':'soft',
  };
  // Keep both feeders on the nest side, leaving an open diagonal flight
  // from the meadow to the fir. Either can be moved in Arrange in 3D.
  if(species==='great_grey_owl')p.arrangement={
    furnishings:[
      {id:'ice_block',index:0,x:4.5/width,y:1.5/depth},
      {id:'puzzle_feeder',index:0,x:6.5/width,y:1.5/depth},
    ],plants:[],
  };
  const region=featuredRegion(species);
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
