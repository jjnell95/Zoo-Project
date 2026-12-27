import type { SpeciesId } from '../src/core/types.ts';
import { box, fence, land, ok } from './core-util.ts';

export function cove(species:SpeciesId='dolphin') {
  const s=land({size:[56,56],zooName:'Crescent Cove'});
  const {x,y}=s.state.entrance;
  const tiles=box(s,x-16,y-32,34,31);
  s.apply({ type:'bulldoze', tiles, what:'props' });
  s.apply({ type:'sculpt', tiles, op:'level' });
  ok(s,{type:'path',tiles:box(s,x,y-26,1,26),path:'concrete'});
  ok(s,{type:'path',tiles:box(s,x-12,y-16,26,1),path:'concrete'});
  fence(s,x+2,y-28,11,11,'tank_glass');
  const e=s.state.exhibits[0];
  ok(s,{type:'terrain',tiles:e.tiles,terrain:'sand'});
  ok(s,{type:'building',def:'filtration_plant',x:x+14,y:y-28,rot:0});
  const pod=[0,1,2,3].map(i=>s.d.byId.animal(ok(s,{type:'buyAnimal',species,x:x+6+i%2,y:y-23+(i>>1),sex:i?'f':'m'}).created![0])!);
  ok(s,{type:'hire',role:'aquarist', x,y:y-3});
  const b=s.d.byId.building(ok(s,{type:'building',def:'show_stadium',x:x+2,y:y-15,rot:2}).created![0])!;
  return {s,b,pod,e,x,y};
}
