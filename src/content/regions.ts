// The same plant communities can cover a starting map, a hand-painted
// district or a small exhibit. Only the landscape brush creates new ponds.
import type { Biome, GameState, PropId, SpeciesId } from '../core/types.ts';
import type { LandscapeAnimalId } from './ids.ts';
import type { Landscape } from './wilds.ts';

export const REGION_IDS=['taiga','rainforest','deciduous','desert','redwoods','sierra'] as const;
export type NatureSpecies=LandscapeAnimalId|'moose'|'crested_porcupine'|'raccoon'|'black_bear'|'elk'|'bighorn'|'cougar'|'california_condor';
export type RegionId=typeof REGION_IDS[number];
export const isRegion=(id:unknown):id is RegionId=>REGION_IDS.includes(id as RegionId);

export interface Region {
  label:string;
  climate:GameState['climate'];
  biome:Biome;
  animals:NatureSpecies[];
  landscape:Landscape;
  canopy:PropId[];
  ground:PropId[];
}

export const REGIONS:Record<RegionId,Region>={
  redwoods:{
    label:'Redwoods',climate:'temperate',biome:'temperate',
    animals:['raccoon','black_bear','elk'],
    landscape:{
      name:'Coast redwood forest',group:'Redwoods',
      hint:'Plant tall redwoods above old logs, sword ferns and sorrel. Draw water through low ground to make a creek.',
      banks:['redwood_duff','sorrel_bed','woodland'],pond:'fresh',waterline:.279,
      mix:['coast_redwood','redwood','vine_maple','sword_fern','wood_sorrel','nurse_log'],
      also:['redwood_snag','salmonberry','trillium','douglas_fir','sequoia','granite_boulder','maidenhair','monkeyflower'],
      other:['moss','leaves'],density:'lush',layout:'layered',
    },
    canopy:['redwood','coast_redwood','coast_redwood','douglas_fir','vine_maple','redwood_snag'],
    ground:['trillium','wood_sorrel','sword_fern','salmonberry','nurse_log'],
  },
  sierra:{
    label:'Sierra',climate:'continental',biome:'alpine',
    animals:['bighorn','cougar','california_condor'],
    landscape:{
      name:'High Sierra',group:'Sierra',
      hint:'Break up pale granite with flower meadows, pine groves and cold pools. Plant giant sequoias in sheltered valleys.',
      banks:['alpine_meadow','granite','redwood_duff'],pond:'meltwater',waterline:.265,
      mix:['sequoia','whitebark_pine','manzanita','penstemon','bear_grass','granite_boulder'],
      also:['incense_cedar','mountain_hemlock','granite_stack','lupine','monkeyflower','glacier_lily','bristlecone','erratic'],
      other:['scree','snow','glacier','lichen_rock'],density:'light',layout:'open',
    },
    canopy:['whitebark_pine','sequoia','incense_cedar','whitebark_pine'],
    ground:['granite_boulder','penstemon','bear_grass','manzanita','monkeyflower','granite_stack'],
  },
  taiga:{
    label:'Taiga', climate:'continental', biome:'boreal',
    animals:['moose','canada_lynx','sable','great_grey_owl'],
    landscape:{
      name:'Taiga lakeshore', group:'Taiga',
      hint:'Moss, heath and a carpet of spruce needles around cold pools. Grow firs and bogbean along the edge.',
      banks:['feather_moss','bilberry_heath','needlebed'], pond:'meltwater', waterline:.36,
      mix:['balsam_fir','larch','bilberry','twinflower','buckbean','reindeer_lichen'],
      also:['spruce','birch','heather','fireweed','cottongrass','juniper','cloudberry','erratic'],
      other:['taiga','moraine'],density:'natural', layout:'grove',
    },
    canopy:['spruce','balsam_fir','larch','birch'],
    ground:['reindeer_lichen','bilberry','twinflower','heather','fireweed'],
  },
  rainforest:{
    label:'Rainforest', climate:'tropical', biome:'rainforest',
    animals:['binturong','bairds_tapir','brush_tailed_porcupine'],
    landscape:{
      name:'Rainforest ravine', group:'Rainforest',
      hint:'Red banks wind through damp leaves and forest soil. Layer bird’s nest ferns below buttress roots.',
      banks:['rain_litter','jungle','laterite'], pond:'fresh', waterline:.37,
      mix:['strangler_fig','tree_fern','birds_nest_fern','red_ginger','jewel_orchid','victoria_lily'],
      also:['kapok','banana','banyan','giant_fern','philodendron','elephant_ear','bromeliad','heliconia'],
      other:['moss'],density:'lush',layout:'layered',
    },
    canopy:['kapok','strangler_fig','tree_fern','banyan'],
    ground:['jewel_orchid','birds_nest_fern','philodendron','red_ginger','bromeliad'],
  },
  deciduous:{
    label:'Deciduous', climate:'temperate', biome:'temperate',
    animals:['scottish_wildcat','fallow_deer','european_badger'],
    landscape:{
      name:'Deciduous woodland', group:'Deciduous',
      hint:'Spring bluebells and fallen oak leaves. Hazel, foxgloves and hornbeams frame open glades.',
      banks:['bluebell_wood','oak_litter','woodland'], pond:'fresh', waterline:.29,
      mix:['hornbeam','oak','hazel','foxglove','bluebell','hollow_log'],
      also:['beech','birch','willow','rowan','maidenhair','wild_rose','snowdrop','water_lily'],
      other:['leaves','meadow'],density:'natural',layout:'grove',
    },
    canopy:['oak','hornbeam','beech','birch'],
    ground:['maidenhair','bluebell','hazel','foxglove','snowdrop'],
  },
  desert:{
    label:'Desert', climate:'arid', biome:'desert',
    animals:['crested_porcupine','cape_porcupine','addax','sand_cat','roadrunner'],
    landscape:{
      name:'Desert dunes', group:'Desert',
      hint:'Wind-rippled sand spills over stony ground. Scatter dune grasses, camel thorns and welwitschia.',
      banks:['wind_sand','desert_pavement','straw'], pond:'sand', waterline:.39,
      mix:['camel_thorn','welwitschia','desert_rose','dune_grass','quiver_tree','sandstone_slab'],
      also:['torch_aloe','euphorbia','spinifex','arch_rock','boulder','thorn_scrub'],
      other:['redearth','dunes','saltpan'],density:'light',layout:'open',
    },
    canopy:['quiver_tree','camel_thorn','euphorbia'],
    ground:['welwitschia','dune_grass','desert_rose','torch_aloe','sandstone_slab'],
  },
};

export const regionAt=(d:{region?:RegionId;patches?:Record<number,RegionId>},tile:number)=>d.patches?.[tile]??d.region;

/** These are featured communities, distinct from the climate or care
 * rules. For example crested porcupines use scrub at the desert edge. */
export const featuredRegion=(id:SpeciesId)=>REGION_IDS.find(k=>REGIONS[k].animals.some(a=>a===id));

/** Lead with one species per painted biome, then the rest of each group. */
export function regionalAnimals(d:{region?:RegionId;patches?:Record<number,RegionId>}):NatureSpecies[]{
  const ids=new Set<RegionId>(d.region?[d.region]:[]);
  for(const id of Object.values(d.patches??{}))ids.add(id);
  const groups=[...ids].map(id=>REGIONS[id].animals);
  return [...groups.map(g=>g[0]),...groups.flatMap(g=>g.slice(1))];
}
