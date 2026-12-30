import { PATH_IDS } from '../content/ids.ts';
import type { GameState } from '../core/types.ts';
import type { Paving } from '../core/district.ts';

const number=(id:typeof PATH_IDS[number])=>PATH_IDS.indexOf(id)+1;
const hardwood=number('hardwood'),stone=number('limestone');
const wood=[number('boardwalk'),number('endgrain'),hardwood];

export function surface(p:Paving,under:number){
  if(!under||p==='existing')return under;
  if(p==='mixed')return wood.includes(under)?hardwood:stone;
  return p==='limestone'?stone:hardwood;
}
/** The renderer owns this buffer. It is never substituted for the park's
 * path array in routing, weather, price, scenery or appeal calculations. */
export function pavingMap(z:GameState){
  let finish:Uint8Array|undefined;
  for(const d of z.districts??[]){
    if(d.paving==='existing'||!d.paths.length)continue;
    finish??=new Uint8Array(z.world.path.length);
    for(const t of d.paths)finish[t]=surface(d.paving,z.world.path[t]);
  }
  return finish;
}
