import type { Building, GuestGroup, PropId, Sim } from '../core/types.ts';
import { footprint } from '../core/grid.ts';
import { BUILDINGS, PROPS, SPECIES } from '../content/index.ts';

export const gardenSeat=(def:Building['def'])=>def==='quiet_garden'||def==='orchid_court';

/** Count species of plants, not individual stems. Only inspect the narrow
 * border of the house, once per completed visit or inspector refresh. */
export function borderPlants(s:Sim,b:Building){
  const kinds=new Set<PropId>();
  const [w,d]=footprint(BUILDINGS[b.def],b.rot),world=s.state.world;
  const right=b.x+w-1,bottom=b.y+d-1;
  for(let y=Math.max(0,b.y-3);y<=Math.min(world.h-1,bottom+3);y++){
    for(let x=Math.max(0,b.x-3);x<=Math.min(world.w-1,right+3);x++){
      const dx=Math.max(0,b.x-x,x-right),dy=Math.max(0,b.y-y,y-bottom);
      if(!(dx||dy)||dx*dx+dy*dy>9)continue;
      const plants=s.d.propsAt.get(x+world.w*y);
      if(plants)for(const p of plants){
        const k=PROPS[p.def].kind;
        if(k==='tree'||k==='shrub'||k==='grass'||k==='aquatic')kinds.add(p.def);
      }
    }
  }
  return kinds;
}

/** The guest log contains distinct sightings. Never award a sighting
 * just because a party paid to visit the lab. */
export function shoreMatches(g:GuestGroup){
  let count=0;
  for(const id of g.seen){
    const sp=SPECIES[id];
    if(sp.group==='marine'||sp.biome==='wetland'||sp.biome==='coast'){
      if(++count===4)break;
    }
  }
  return count;
}

export function glasshouseBonus(s:Sim,b:Building){
  return Math.min(6,borderPlants(s,b).size);
}
