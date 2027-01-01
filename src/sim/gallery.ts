import { placeOnReef } from './reef-contact.ts';
import { atPortal, removeGallery, galleryCost, galleryAt, galleryEnds, galleryFits, galleryStride, galleryTiles, sameGallery, type Gallery, type GalleryStyle } from '../core/gallery.ts';
import type { Command, Exhibit, Prop, Sim } from '../core/types.ts';
import { tx, ty } from '../core/grid.ts';
import { BUILDINGS } from '../content/index.ts';
import { connected, tileLevel, walkable } from './paths.ts';
import { putProps, takeProps } from './sim-edit.ts';
import type { SimCore } from './sim-core.ts';
import { no, REFUND, type Plan } from './commands.ts';

type Order=Extract<Command,{type:'gallery'}>;

/** Keep the original planting in drifts. A clump moves together, at the
 * same offsets, with the same IDs and rotations. Use each vacancy once. */
export function makeRoom(s:Sim,e:Exhibit,g:Gallery,canMove?:(from:number,to:number)=>boolean){
  const w=s.state.world,span=galleryTiles(w.w,g),clear=new Set(span);
  const out:Prop[]=[],moved:Prop[]=[],lost:Prop[]=[];
  let obstacle=e.gateManual&&atPortal(s,e.gate,g)?'Service gate':'';
  let available:number[]|undefined;
  for(const t of span){
    const b=s.d.byId.building(s.d.buildingAt[t]);
    if(b&&!obstacle)obstacle=BUILDINGS[b.def].name;
    const plants=s.d.propsAt.get(t);
    if(!plants?.length)continue;
    out.push(...plants);
    available??=e.tiles.filter(t=>e.feedingSpot!==t&&!clear.has(t)&&!s.d.buildingAt[t]&&!s.d.propsAt.get(t)?.length);
    let choice=-1,low=Infinity;
    const x=tx(w,t),y=ty(w,t);
    for(let i=0;i<available.length;i++){
      const target=available[i],dx=tx(w,target)-x,dy=ty(w,target)-y;
      if(canMove&&!canMove(t,target))continue;
      const dist=dx*dx+dy*dy;
      if(dist<low){choice=i;low=dist;}
    }
    if(choice<0){lost.push(...plants);continue;}
    const at=available.splice(choice,1)[0],dx=tx(w,at)-x,dy=ty(w,at)-y;
    for(const p of plants)moved.push({...p,x:p.x+dx,y:p.y+dy});
  }
  return {span,obstacle,out,moved,lost};
}

/** Check the walk to each entrance without using the span it would
 * replace. Otherwise the far end of an existing bridge looks connected
 * even when this is the only way across. */
function without(s:Sim,e:Exhibit):Sim{
  if(!e.gallery)return s;
  const room={...e,gallery:undefined},old=s.d.byId;
  return {...s,d:{...s.d,byId:{...old,exhibit:(id:number)=>id===e.id?room:old.exhibit(id)}}};
}

export function doorways(s:Sim,g:Gallery,reach=true){
  const w=s.state.world,step=galleryStride(w.w,g);
  return galleryEnds(w.w,w.h,g).map((t,i)=>{
    const end=i?g.to:g.from,link=galleryAt(s,t);
    const join=t>=0&&(!link||galleryStride(w.w,link)===step)&&
      Math.abs(tileLevel(s,tx(w,t),ty(w,t))-tileLevel(s,tx(w,end),ty(w,end)))<=(link?0:2);
    const open=join&&walkable(s,t);
    return {tile:t,join,open,linked:reach&&open&&connected(s,t),tank:!!link&&open,
      next:t>=0?s.d.exhibitAt[t]:0};
  });
}

/** Continuing a passage must actually be possible. A neighbour may
 * be higher, have a narrow corner or have machinery in the way. */
export function canExtendGallery(s:Sim,g:Gallery,i:number){
  const w=s.state.world,step=galleryStride(w.w,g),end=i?g.to:g.from;
  const first=galleryEnds(w.w,w.h,g)[i],across=step===1;
  const e=first>=0?s.d.byId.exhibit(s.d.exhibitAt[first]):undefined;
  if(!e?.tank||e.id===s.d.exhibitAt[end]||
    tileLevel(s,tx(w,end),ty(w,end))!==tileLevel(s,tx(w,first),ty(w,first)))return false;
  const inc=i?step:-step;
  let last=first;
  for(;;){
    if(s.d.buildingAt[last])return false;
    if(across&&tx(w,last)===(i?w.w-1:0)||s.d.exhibitAt[last+inc]!==e.id)break;
    last+=inc;
  }
  return last!==first&&(!e.gateManual||!atPortal(s,e.gate,
    {from:Math.min(first,last),to:Math.max(first,last),style:g.style}));
}

export function* passageLines(width:number,tiles:readonly number[],style:GalleryStyle){
  const inside=new Set(tiles);
  for(const from of tiles)for(const step of [1,width]){
    if((step>1||from%width!==0)&&inside.has(from-step))continue;
    let to=from;
    while((step>1||to%width!==width-1)&&inside.has(to+step))to+=step;
    if(to!==from)yield {from,to,style};
  }
}

export function galleryLines(s:Sim,e:Exhibit,style:GalleryStyle='lagoon'){
  const park=without(s,e),list:GalleryLine[]=[];
  if(!e.tank)return list;
  for(const gallery of passageLines(s.state.world.w,e.tiles,style)){
    const doors=doorways(park,gallery);
    const step=galleryStride(s.state.world.w,gallery);
    const {span,out,lost,obstacle}=makeRoom(s,e,gallery);
    list.push({gallery,doors,span,obstacle,move:out.length-lost.length,lost:lost.length,
      axis:step===1?'across':'along',open:doors.filter(d=>d.open).length,linked:doors.some(d=>d.linked)});
  }
  return list.sort((a,b)=>+!!a.obstacle-+!!b.obstacle||+b.linked-+a.linked||b.open-a.open||
    a.lost-b.lost||a.move-b.move||b.span.length-a.span.length||a.gallery.from-b.gallery.from);
}

export interface GalleryLine{
  gallery:Gallery;
  doors:ReturnType<typeof doorways>;
  span:number[];
  axis:'across'|'along';
  move:number;
  lost:number;
  obstacle:string;
  open:number;
  linked:boolean;
}

export function planGallery(c:SimCore,cmd:Order):Plan{
  const e=c.d.byId.exhibit(cmd.exhibit),w=c.state.world,g=cmd.gallery;
  if(!e?.tank)return no('Choose a glass tank.');
  const old=e.gallery,inside=e.viewPlan?.inside;
  if(g===null&&!old)return no('There is no passage in this tank.');
  if(g!==null&&!galleryFits(w.w,w.h,e.tiles,g))return no('Choose a straight span from wall to wall in the same tank.');
  const keep=!!g&&sameGallery(g,old);
  if(keep&&old?.style===g.style)return no('The passage already looks like this.');
  const plan=g?makeRoom(c,e,g):undefined;
  if(plan?.obstacle)return no('Move the '+plan.obstacle.toLowerCase()+' first.',plan.span);
  if(plan?.lost.length&&!cmd.clear)return no('Choose whether to remove the scenery that cannot be replanted.',plan.span);
  const cost=keep?0:(g?galleryCost(w.w,g):0)-(old?galleryCost(w.w,old)*REFUND:0);
  const anchor=g??old!;
  const at={x:(tx(w,anchor.from)+tx(w,anchor.to)+1)/2,y:(ty(w,anchor.from)+ty(w,anchor.to)+1)/2};
  return {ok:true,cost,at,build:ed=>{
    ed.log.push(()=>{
      const room=c.d.byId.exhibit(e.id);
      if(!room)return;
      if(old)room.gallery=old;else room.gallery = undefined;
      if(inside&&!g&&old)room.viewPlan={pace:room.viewPlan?.pace??'regular',inside:true};
      if(!old)removeGallery(room);
    });
    if(plan?.out.length){
      takeProps(c,ed,plan.out);
      putProps(c,ed,plan.moved);
      // Relocated clumps keep their IDs. Restore the same order as a saved park.
      if(plan.moved.length)c.state.props.sort((a,b)=>a.id-b.id);
    }
    if(g)e.gallery={from:g.from,to:g.to,style:g.style};
    else removeGallery(e);
    if(!keep)for(const a of c.d.animalsIn(e.id))ed.animals.set(a.id,{...a});
    ed.touched.gates.add(e.id);
    for(const line of [g,old])if(line)for(const t of galleryTiles(w.w,line))ed.touched.paths.add(t);
  },after:()=>{
    if(!keep)for(const a of c.d.animalsIn(e.id))placeOnReef(c,a);
  }};
}
