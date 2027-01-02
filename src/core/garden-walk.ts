import type { EdgingId, PropId, Rot } from './types.ts';

/** A choice of trees, shoulder planting and two ground covers. The
 * last two are low enough to have no effect on a line of sight. */
interface Palette {
  name:string;
  border:EdgingId;
  tree:PropId; small:PropId; middle:PropId; color:PropId;
  carpet:PropId; bloom:PropId;
}
export const walks={
  sakura:{name:'Blossom Valley',border:'lacquer',tree:'weeping_cherry',small:'flowering_plum',middle:'camellia',color:'anemone_bed',carpet:'moss_phlox',bloom:'snowdrop'},
  brook:{name:'Blue stream',border:'rope',tree:'fringe_tree',small:'hydrangea',middle:'hosta',color:'toad_lily',carpet:'baby_blue_eyes',bloom:'twinflower'},
  gold:{name:'Golden hillside',border:'flowers',tree:'katsura',small:'japanese_maple',middle:'kerria',color:'red_spider_lily',carpet:'mountain_avens',bloom:'red_clover'},
  pine:{name:'Pine garden',border:'lanterns',tree:'cloud_pine',small:'flowering_plum',middle:'forest_grass',color:'hosta',carpet:'wood_sorrel',bloom:'baby_blue_eyes'},
  moon:{name:'Moon garden',border:'lanterns',tree:'jacaranda',small:'dogwood',middle:'moon_crystals',color:'toad_lily',carpet:'baby_blue_eyes',bloom:'snowdrop'},
  fossil:{name:'Fossil forest',border:'timber',tree:'wollemi',small:'tree_fern',middle:'giant_fern',color:'ammonite',carpet:'resurrection_fern',bloom:'wood_sorrel'},
  orchid:{name:'Orchid river',border:'rope',tree:'orchid_tree',small:'fan_palm',middle:'monstera',color:'torch_ginger',carpet:'resurrection_fern',bloom:'red_clover'},
  blossom:{name:'Cherry promenade',border:'flowers',tree:'cherry',small:'japanese_maple',middle:'lavender',color:'poppy',carpet:'wild_strawberry',bloom:'snowdrop'},
  redwood:{name:'Redwood glade',border:'timber',tree:'redwood',small:'japanese_maple',middle:'sword_fern',color:'lupine',carpet:'wood_sorrel',bloom:'twinflower'},
  lagoon:{name:'Lantern lagoon',border:'lanterns',tree:'jacaranda',small:'fan_palm',middle:'paradise',color:'bromeliad',carpet:'resurrection_fern',bloom:'tsamma'},
  formal:{name:'Topiary garden',border:'hedge',tree:'elephant_topiary',small:'topiary',middle:'flower_bed_purple',color:'flower_bed_yellow',carpet:'red_clover',bloom:'mountain_avens'}
} as const satisfies Record<string,Palette>;
export type WalkStyle=keyof typeof walks;
export const walkStops=['bench','bin','drinking_fountain'] as const;
export type WalkFixture=typeof walkStops[number];
export interface Bed { path:number; side:Rot; layer:'carpet'|'border'|'shrub'|'tree' }
export interface RestStop { at:number; def:WalkFixture; rot:Rot }
export interface WalkOrder {
  type:'gardenWalk';
  style:WalkStyle;
  beds:Bed[];
  borders:number[];
  previous:number[];
  stops:RestStop[];
}
