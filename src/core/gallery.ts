// A sealed pedestrian tube occupies the bottom of one straight span of
// a tank. Residents still swim above it. Public paths stop at the glass.
import { edgeTiles } from './grid.ts';
import type { Exhibit, Sim } from './types.ts';

export const GALLERY_STYLES=['lagoon','brass','pearl','aurora'] as const;
export type GalleryStyle=typeof GALLERY_STYLES[number];
export interface Gallery {from:number;to:number;style:GalleryStyle}
export const galleryCost=(width:number,g:Gallery)=>720+218*galleryTiles(width,g).length;
export const GALLERY_HEIGHT=.963;
export const GALLERY_RADIUS=.471;
export const galleryStride=(w:number,g:Gallery)=>g.to-g.from<w?1:w;
export const onGallery=(w:number,g:Gallery,t:number)=>
  t>=g.from&&t<=g.to&&(g.to-g.from<w||(t-g.from)%w===0);

export function galleryAt(s:Sim,t:number){
  const id=s.d.exhibitAt?.[t];
  if(!id)return;
  const e=s.d.byId.exhibit(id),g=e?.gallery;
  if(g&&onGallery(s.state.world.w,g,t))return g;
}

/** Keep the visit pace but never leave a preference pointing at a
 * passage which was removed, converted or lost in a damaged save. */
export function removeGallery(e:Exhibit){
  e.gallery = undefined;
  if(!e.viewPlan?.inside)return;
  if(e.viewPlan.pace==='regular')e.viewPlan = undefined;
  else e.viewPlan={pace:e.viewPlan.pace};
}

export function galleryTiles(w:number,g:Gallery){
  const stride=galleryStride(w,g);
  const tiles:number[]=[];
  for(let i=g.from;i<=g.to;i+=stride)tiles.push(i);
  return tiles;
}

export function galleryEnds(w:number,h:number,g:Gallery):[number,number]{
  if(galleryStride(w,g)===1)return [g.from%w===0?-1:g.from-1,g.to%w===w-1?-1:g.to+1];
  return [g.from<w?-1:g.from-w,g.to+w>=w*h?-1:g.to+w];
}

/** Panel on the axis of an end of a gallery. Keep staff ladders and
 * maintenance gates on their own panels, even before the path opens. */
export function atPortal(s:Sim,edge:number,g:Gallery|undefined){
  if(!g||edge<0)return false;
  const w=s.state.world,[a,b]=edgeTiles(w,edge);
  if(a<0||b<0||galleryStride(w.w,g)!==Math.abs(a-b))return false;
  return Math.min(a,b)===g.to||Math.max(a,b)===g.from;
}

export function sameGallery(a?:Gallery,b?:Gallery){
  return a?.from===b?.from&&a?.to===b?.to;
}

export function mapGallery(g:Gallery,at:(t:number)=>number):Gallery{
  const a=at(g.from),b=at(g.to);
  return {from:Math.min(a,b),to:Math.max(a,b),style:g.style,...('raised' in g&&g.raised===true?{raised:true as const}:{})};
}

/** One continuous row or column, reaching two walls of this tank.
 * The same check applies to live construction, redraws and prints. */
export function galleryFits(w:number,h:number,tiles:readonly number[],g:Gallery){
  if(!g||!GALLERY_STYLES.includes(g.style)||!Number.isInteger(g.from)||!Number.isInteger(g.to)||
    g.from<0||g.from>=g.to||g.to>=w*h)return false;
  if(g.from%w!==g.to%w&&Math.floor(g.from/w)!==Math.floor(g.to/w))return false;
  const inside=new Set(tiles);
  if(galleryEnds(w,h,g).some(t=>inside.has(t)))return false;
  return galleryTiles(w,g).every(t=>inside.has(t));
}
