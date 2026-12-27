import type { Building, PropId } from './types.ts';

// Trees and low woody stems with soft bark. Branch collecting leaves
// the player's tree in place, without changing the next planting bill.
export const twigTrees = new Set<PropId>([
  'willow','dwarf_willow','aspen','birch','dwarf_birch','dogwood','water_tupelo','persimmon','maple','buttonbush',
]);

export type Gathering={
  tree:number; lodge:number; stage:'seek'|'gnaw'|'carry'|'weave';
  retry?:boolean;
};

export const GNAW=52, WEAVE=34, ROOF_STICKS=8;
const front=[[0,1],[-1,0],[0,-1],[1,0]] as const;

/** The middle of the mouth of the shelter, in tiles. The animal
 * approaches from the front, even if the drawing has been flipped. */
export function doorway(b:Building,across=0,out=0){
  const [dx,dy]=front[b.rot];
  return {x:b.x+1+dx*(1+out)+dy*across,y:b.y+1+dy*(1+out)-dx*across};
}
