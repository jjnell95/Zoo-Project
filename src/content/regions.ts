// The same plant communities can cover a starting map, a hand-painted
// district or a small exhibit. Only the landscape brush creates new ponds.
import type { Biome, GameState, PropId, SpeciesId } from '../core/types.ts';
import { BLOSSOM_LAND, ANDEAN_ANIMALS, PATAGONIA_ANIMALS } from './ids.ts';
import type { WaterfowlId, LandscapeAnimalId } from './ids.ts';
import type { Landscape } from './wilds.ts';

export const REGION_IDS=['taiga','rainforest','deciduous','desert','redwoods','sierra','floodplain','headland','patagonia','andes','blossom'] as const;
export type NatureSpecies=typeof BLOSSOM_LAND[number]|typeof ANDEAN_ANIMALS[number]|typeof PATAGONIA_ANIMALS[number]|WaterfowlId|'trumpeter_swan'|'brown_pelican'|'australian_pelican'|'pelican'|LandscapeAnimalId|'moose'|'crested_porcupine'|'raccoon'|'black_bear'|'elk'|'bighorn'|'cougar'|'california_condor';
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
  blossom:{
    label:'Blossom Valley',climate:'temperate',biome:'temperate',
    animals:[...BLOSSOM_LAND],
    landscape:{
      name:'Blossom Valley',group:'Blossom Valley',
      hint:'Trace a jade stream under weeping cherries. Pink phlox, striped hostas and yellow flowers soften its banks.',
      banks:['petal_lawn','fern_bank','ginkgo_leaves'],pond:'jade_stream',waterline:.34,
      mix:['weeping_cherry','cloud_pine','hosta','moss_phlox','forest_grass','floating_heart'],
      also:['flowering_plum','katsura','fringe_tree','camellia','kerria','toad_lily','baby_blue_eyes','anemone_bed','red_spider_lily',
        'water_wisteria','stone_lantern','garden_pagoda','japanese_maple','ginkgo','bamboo','wisteria','peony','lotus'],
      other:['blue_flower_field','maple_drift','mossy_stone','raked_gravel'],density:'natural',layout:'layered',
    },
    canopy:['cloud_pine','weeping_cherry','flowering_plum','fringe_tree','katsura'],
    ground:['hosta','forest_grass','moss_phlox','baby_blue_eyes','camellia','kerria','anemone_bed','toad_lily','red_spider_lily'],
  },
  andes:{
    label:'Andes & Pacific',climate:'temperate',biome:'alpine',
    animals:[...ANDEAN_ANIMALS],
    landscape:{
      name:'Andean foothills',group:'Andes & Pacific',
      hint:'Plant lenga groves above the lagoon and leave room for mountain puya on the granite slopes.',
      banks:['lenga_floor','granite','steppe'],pond:'fresh',waterline:.32,
      mix:['lenga','firebush','mountain_puya','coiron','inca_lily','granite_stack'],
      also:['monkey_puzzle','copihue','sword_fern','calafate','lupine','pampas','boulder','juniper','maidenhair','sedge','sun_ledge','wild_strawberry'],
      other:['woodland','scree','meadow'],density:'light',layout:'open',
    },
    canopy:['lenga','monkey_puzzle','lenga','juniper'],
    ground:['sword_fern','mountain_puya','copihue','firebush','inca_lily','coiron','granite_stack'],
  },
  patagonia:{
    label:'Patagonia',climate:'temperate',biome:'prairie',
    animals:[...PATAGONIA_ANIMALS],
    landscape:{
      name:'Patagonian steppe',group:'Patagonia',
      hint:'Keep the windy uplands open. Sweep tall grass around granite outcrops, with pockets of woodland by the water.',
      banks:['steppe','granite','lenga_floor'],pond:'fresh',waterline:.33,
      mix:['coiron','calafate','lenga','pampas','lupine','boulder'],
      also:['juniper','granite_stack','whitebark_pine','hazel','beech','sword_fern','blackberry','bracken'],
      other:['prairie','fescue','meadow'],density:'light',layout:'open',
    },
    canopy:['juniper','lenga','beech','hazel'],
    ground:['coiron','pampas','calafate','lupine','boulder'],
  },
  floodplain:{
    label:'Wetlands',climate:'temperate',biome:'wetland',
    animals:['mallard','black_necked_swan','hooded_merganser','mandarin_duck','canada_goose',
      'pintail','shoveler','wood_duck','ruddy_duck','bar_headed_goose','black_swan','trumpeter_swan'],
    landscape:{
      name:'Oxbow meadow',group:'Floodplains',
      hint:'Bend a slow river through wet meadows. Plant low drifts of arrowhead and frogbit between clumps of willow.',
      banks:['flood_meadow','peat_bank','alder_litter'],pond:'oxbow',waterline:.476,
      mix:['willow','sedge','arrowhead','iris','frogbit','golden_club'],
      also:['bald_cypress','water_tupelo','buckbean','soft_rush','water_hawthorn','scouring_rush','cattail','wild_rice'],
      other:['marsh','hummocks','fresh_ford'],density:'natural',layout:'margin',
    },
    canopy:['water_tupelo','willow','bald_cypress','birch'],
    ground:['marsh_marigold','red_clover','sedge','cardinal_flower','iris','royal_fern'],
  },
  headland:{
    label:'Coast',climate:'coastal',biome:'coast',
    animals:['brown_pelican','nene','australian_pelican','pelican'],
    landscape:{
      name:'Basalt headland',group:'Headlands',
      hint:'Join black rock ledges to shell beaches with ribbons of short grass. Tuck seagrass into the sheltered water.',
      banks:['coastal_turf','oyster_sand','basalt_shore'],pond:'eelgrass_bay',waterline:.42,
      mix:['stone_pine','dune_grass','sea_lavender','cordgrass','sea_oats','seagrass'],
      also:['glasswort','juniper','surfgrass','sea_palm','mussel_bed','sea_lettuce','bull_kelp','sea_stars'],
      other:['salt_shelf','tidal_rock','tide_pool'],density:'natural',layout:'margin',
    },
    canopy:['juniper','stone_pine','stone_pine','saw_palmetto'],
    ground:['sea_oats','dune_grass','sea_lavender','pampas','glasswort'],
  },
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
