import { BUILDINGS } from '../content/index.ts';
import type { Building, Sim } from '../core/types.ts';
import { services } from './guest-services.ts';
import { stepOpen, walkable } from './paths.ts';

export const BIN_REACH=BUILDINGS.bin.radius??3;

/** Only a short walk counts. A can across the fence, at the top of
 * a cliff or a monorail ride away is no help with a snack wrapper. */
export function binRange(s:Sim,at:number,range=BIN_REACH){
  const steps=new Map<number,number>();
  if(!walkable(s,at))return steps;
  const w=s.state.world.w;
  steps.set(at,0);
  for(const [t,d] of steps){
    if(d>=range)continue;
    for(const next of [t-w,t+1,t+w,t-1])
      if(!steps.has(next)&&stepOpen(s,t,next))steps.set(next,d+1);
  }
  return steps;
}

interface Reach {bin:Building;steps:number}
const nearby=new WeakMap<ReturnType<typeof services>,Map<number,Reach[]>>();

/** Index by path tile once per path/structure change. Open state and
 * remaining space can change from one guest to the next. */
export function binsByPath(s:Sim){
  const book=services(s);
  let index=nearby.get(book);
  if(!index){
    index=new Map();
    for(const {b,def,door} of book.bins){
      for(const [t,steps] of binRange(s,door,def.radius)){
        let list=index.get(t);
        if(!list)index.set(t,list=[]);
        list.push({bin:b,steps});
      }
    }
    for(const list of index.values())list.sort((a,b)=>a.steps-b.steps||a.bin.id-b.bin.id);
    nearby.set(book,index);
  }
  return index;
}

export function canFor(s:Sim,tile:number):Building|'full'|undefined{
  const options=binsByPath(s).get(tile);
  if(!options)return;
  // The routes are already shortest-first. When the closest can is
  // getting full, take up to two more open steps to a quieter one.
  let full=false,best:Building|undefined,cost=Infinity;
  for(const {bin,steps} of options){
    if(steps>=cost)break;
    if(!bin.open)continue;
    if(bin.litterLoad>=100){full=true;continue;}
    const effort=steps+Math.max(0,bin.litterLoad-60)/15;
    if(effort<cost){best=bin;cost=effort;}
  }
  if(best)return best;
  if(full)return 'full';
}

/** Before dropping a wrapper, look for a usable can on the next short
 * stretch of the actual walk. Don't reach through walls or across a ride.
 * Nothing goes into that can until the party reaches normal bin range. */
export function binAhead(s:Sim,tile:number,walk:readonly number[]){
  for(let i=0;i<walk.length&&i<9;i++){
    const next=walk[i];
    if(tile!==next&&!stepOpen(s,tile,next))break;
    const bin=canFor(s,next);
    if(bin&&bin!=='full')return true;
    tile=next;
  }
  return false;
}
