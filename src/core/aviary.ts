// A walk has the same straight span as a glass passage, but access is
// controlled at its vestibules. It never joins the public path graph.
import { galleryStride, galleryTiles, onGallery, type Gallery } from './gallery.ts';
import type { Sim, SpeciesId } from './types.ts';

export interface Aviary extends Gallery { closed:boolean }
export type BirdVisit='enter'|'watch'|'exit'|'return';
export const WALK_BIRDS:readonly SpeciesId[]=['lorikeet','toucan','kookaburra','crowned_pigeon','bali_myna'];
export const WALK_SHORT=5,WALK_LONG=22;
export const walkSize=(w:number,r:Gallery)=>1+(r.to-r.from)/galleryStride(w,r);
export const walkCapacity=(w:number,r:Gallery)=>Math.min(24,6+2*(walkSize(w,r)-2));
export const walkCost=(w:number,r:Gallery)=>620+89*walkSize(w,r);
export const walkSpan=(w:number,r:Gallery,reverse=false)=>{
  const line=galleryTiles(w,r);
  return reverse?line.reverse():line;
};
export function birdWalkAt(s:Sim,t:number){
  const id=s.d.exhibitAt?.[t],r=id?s.d.byId.exhibit(id)?.aviary:undefined;
  return r&&onGallery(s.state.world.w,r,t)?r:undefined;
}
