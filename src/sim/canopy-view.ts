import { SPECIES } from '../content/index.ts';
import { galleryStride } from '../core/gallery.ts';
import { clamp } from '../core/grid.ts';
import type { Exhibit, Sim } from '../core/types.ts';
import { sightings } from './exposure.ts';

/** The clearest line at ground level can be straight through the planks.
 * Prefer a broadside view a few tiles out, while still accounting for
 * foliage, distance and the size of the animal. */
export function canopySubject(s:Sim,e:Exhibit,x:number,y:number){
  const r=e.aviary;
  if(!r?.raised)return;
  const across=galleryStride(s.state.world.w,r)===1;
  let best=-Infinity,pick;
  for(const hit of sightings(s,x,y,true)){
    const a=hit.animal;
    if(a.exhibit!==e.id)continue;
    const side=Math.abs(across?a.y-y:a.x-x);
    const size=SPECIES[a.species].size;
    const score=hit.clarity+Math.min(size,2)*.32+
      Math.min(1,side/3)*1.7-.15*Math.abs(3.3-hit.distance)-
      (side<1.1?2:0);
    if(score>best){best=score;pick=hit;}
  }
  return pick;
}

/** Lean toward the rail, a quarter bay off the centered timber posts. */
export function railView(x:number,y:number,across:boolean,side:number,child:boolean){
  const shift=clamp(side*1.5,-1,1)*(child?.38:.32);
  return {x:x+(across?.24:shift),y:y+(across?shift:.24)};
}
