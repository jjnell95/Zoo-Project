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
