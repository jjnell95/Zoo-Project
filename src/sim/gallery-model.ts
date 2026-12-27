import type { Exhibit, Sim } from '../core/types.ts';
import { mapGallery, type Gallery } from '../core/gallery.ts';
import { tx, ty } from '../core/grid.ts';
import { tileAt, type Taken } from './blueprint.ts';
import { doorways, makeRoom } from './gallery.ts';

/** Change only the model on the table. Use the same destination and
 * offsets for every transplanted clump as actual construction. */
export function passageScene(s:Sim,e:Exhibit,original:Taken,g?:Gallery){
  const w=s.state.world,{area,print:p}=original;
  const local=(t:number)=>(ty(w,t)-area.y)*p.w+tx(w,t)-area.x;
  const rooms=p.rooms.map((r,i)=>{
    if(original.rooms[i]?.id!==e.id)return r;
    const copy={...r};
    if(g)copy.gallery=mapGallery(g,local);
    else delete copy.gallery;
    return copy;
  });
  if(!g)return {...p,rooms};
  const {span,moved}=makeRoom(s,e,g);
  const lifted=new Set(span.map(local));
  const plants=p.plants.filter(q=>!lifted.has(tileAt(p,q)));
  for(const {def,x,y,rot,scale} of moved)plants.push({def,x:x-area.x,y:y-area.y,rot,scale});
  // Beside another tank the single-room model omits the other water.
  // Show the threshold where that room already has an open passage.
  const path=p.path.slice();
  for(const d of doorways(s,g,false))if(d.tank&&tx(w,d.tile)>=area.x&&tx(w,d.tile)<area.x+p.w&&
    ty(w,d.tile)>=area.y&&ty(w,d.tile)<area.y+p.h)path[local(d.tile)]='boardwalk';
  return {...p,rooms,plants,path};
}
