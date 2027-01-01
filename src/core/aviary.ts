// A walk has the same straight span as a glass passage, but access is
// controlled at its vestibules. It never joins the public path graph.
import { galleryStride, galleryTiles, onGallery, type Gallery } from './gallery.ts';
import type { Sim, SpeciesId } from './types.ts';

export interface Aviary extends Gallery { closed:boolean; raised?:true }
/** Raised crossings keep the public above land animals. Access is by lift
 * inside the first and last bay. Standard walks retain their bird checks. */
export const CANOPY_RISE=1.85;
export const walkLimit=(r:Gallery)=>isRaised(r)?40:WALK_LONG;
export const isRaised=(r:Gallery)=>'raised' in r&&r.raised===true;
export type BirdVisit='enter'|'watch'|'exit'|'return';
export const WALK_BIRDS:readonly SpeciesId[]=['lorikeet','toucan','kookaburra','crowned_pigeon','bali_myna'];
export const WALK_SHORT=5,WALK_LONG=22;
export const walkSize=(w:number,r:Gallery)=>1+(r.to-r.from)/galleryStride(w,r);
export const walkCapacity=(w:number,r:Gallery)=>Math.min(24,6+2*(walkSize(w,r)-2));
export const walkCost=(w:number,r:Gallery)=>isRaised(r)?1640+148*walkSize(w,r):620+89*walkSize(w,r);
export const walkSpan=(w:number,r:Gallery,reverse=false)=>{
  const line=galleryTiles(w,r);
  return reverse?line.reverse():line;
};
export function birdWalkAt(s:Sim,t:number){
  const id=s.d.exhibitAt?.[t],r=id?s.d.byId.exhibit(id)?.aviary:undefined;
  return r&&onGallery(s.state.world.w,r,t)?r:undefined;
}

/** The two covered lift bays take visitors up from and back to the path.
 * Use one height profile for both walkers and the first-person tour. */
export function canopyHeight(w:number,r:Aviary,x:number,y:number){
  if(!r.raised)return 0;
  const along=galleryStride(w,r)===1?x-r.from%w:y-Math.floor(r.from/w);
  const f=Math.max(0,Math.min(1,(Math.min(along,walkSize(w,r)-along)-.1)/.8));
  return CANOPY_RISE*f*f*(3-2*f);
}
