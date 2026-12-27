import { availableLand } from './available-land.ts';
// A footprint on the existing park. Tiles are local to the drawing until
// the very last step. Neither measuring a site nor growing an outline is
// allowed to move a plant, alter a fence or use the game's random stream.
import type { Enclosure } from './habitat-print.ts';
import { gridFor, habitatPrint, spaceForGroup } from './habitat-print.ts';
import { clamp, DIRS, idx, inside, tx, ty } from '../core/grid.ts';
import type { BarrierId, Rot, Sim } from '../core/types.ts';
import { coverOf, roomTiles, soundPrint, turnPrint } from './blueprint.ts';
import { inspectDrawing, trimDrawing, type Drawing } from './footprint.ts';
import { homeSpecies } from './coastal.ts';
import { connected } from './paths.ts';
import { siteAt } from './neighbor-sites.ts';

export const GRID_SIDE=28;
export type SiteMark={x:number;y:number;turn:Rot;flip?:boolean;clear:boolean;bank?:BarrierId};
export type MapOptions={clear:boolean;filter:boolean;front?:number;flip?:boolean;walk:boolean;retainWalk?:boolean};
/** A trimmed design in the actual map orientation. The same transform
 * keeps a manually painted or mirrored site when reopening the map. */
export function footprintOf(p:Enclosure,turn:Rot,flip=false){
  const shape=gridFor(p),{x0,y0,x1,y1}=inspectDrawing(shape);
  const width=x1-x0+1,height=y1-y0+1;
  const drawing:Drawing={w:turn%2?height:width,h:turn%2?width:height,tiles:new Uint8Array(width*height)};
  shape.tiles.forEach((v,i)=>{
    if(!v)return;
    const u=flip?x1-tx(shape,i):tx(shape,i)-x0,r=ty(shape,i)-y0;
    const [a,b]=turn===0?[u,r]:turn===1?[height-1-r,u]:turn===2?[width-1-u,height-1-r]:[r,width-1-u];
    drawing.tiles[idx(drawing,a,b)]=1;
  });
  return drawing;
}

export function areaGoal(p:Enclosure){
  const minimum=spaceForGroup(p.species,p.neighbors,p.groups);
  const current=gridFor(p).tiles.reduce((a,b)=>a+b,0);
  return Math.min(GRID_SIDE**2,Math.max(minimum,current));
}

/** Start with the middle of the selected exhibit, or the part of the
 * park the player was looking at. */
export function siteCenter(s:Sim,near:number|undefined,point:{x:number;y:number}){
  const e=near?s.d.byId.exhibit(near):undefined;
  if(!e?.tiles.length)return point;
  const w=s.state.world;
  let x=0,y=0;
  for(const t of e.tiles){x+=tx(w,t)+.5;y+=ty(w,t)+.5;}
  return {x:x/e.tiles.length,y:y/e.tiles.length};
}

export function parkGrid(s:Sim,p:Enclosure,center:{x:number;y:number},near?:number,drawing?:Drawing,anyHome=false,bank?:BarrierId){
  const w=s.state.world,side=Math.min(GRID_SIDE,w.w,w.h);
  const d:Drawing=drawing??{w:side,h:side,tiles:new Uint8Array(side**2)};
  const x=clamp(Math.round(center.x-side/2),0,w.w-side);
  const y=clamp(Math.round(center.y-side/2),0,w.h-side);
  const at=(i:number)=>idx(w,x+i%side,y+ty(d,i));
  const index=(t:number)=>idx(d,tx(w,t)-x,ty(w,t)-y);
  const tank=homeSpecies(p.species,!p.shore).water==='aquatic';
  const contact=new Uint8Array(side**2),glass=new Uint8Array(side**2),linked=new Uint8Array(side**2);
  const free=new Uint8Array(side**2),plants=new Uint8Array(side**2);
  const edges:number[][]=[];
  const homes=new Uint8Array(free.length);
  for(let i=0;i<free.length;i++){
    const a=x+i%side,b=y+ty(d,i);
    edges.push([]);
    const tile=availableLand(s,a,b,near);
    if(!tile)continue;
    const {home,walk}=tile;
    homes[i]=home;
    plants[i]=tile.plants;
    if(!bank&&(home===3||!anyHome&&home&&home!==(tank?2:1)))continue;
    free[i]=1;
    glass[i]=walk;contact[i]=tile.contact;
    for(const [k,[dx,dy]] of DIRS.entries()){
      const q=idx(w,a+dx,b+dy);
      if((walk&(1<<k))&&connected(s,q))linked[i]|=1<<k;
      if(!w.barrier[tile.edges[k]]&&inside(d,a-x+dx,b-y+dy))edges[i].push(index(q));
    }
  }
  function neighbors(){
    const bits=d.tiles.reduce((v,n,i)=>n?v|homes[i]:v,0);
    return bank?'either':bits===3?'mixed':bits===2?'tank':bits===1?'land':'either';
  }
  /** Drag in any direction. Existing paths, structures and exhibits
   * cut holes out of the box. Normal drawing checks still apply. */
  function box(from:number,to:number,clear:boolean){
    const tiles=new Uint8Array(d.tiles.length);
    if(from<0||to<0||from>=tiles.length||to>=tiles.length)return tiles;
    const a=tx(d,from),b=ty(d,from),c=tx(d,to),r=ty(d,to);
    for(let j=Math.min(b,r);j<=Math.max(b,r);j++){
      for(let k=Math.min(a,c);k<=Math.max(a,c);k++){
        const i=idx(d,k,j);
        if(free[i]&&(clear||!plants[i]))tiles[i]=1;
      }
    }
    return tiles;
  }
  function usable(clear:boolean){
    return free.map((v,i)=>v&&(clear||!plants[i])?1:0);
  }
  function start(clear:boolean){
    const open=usable(clear);
    let best=-Infinity,point=-1;
    for(let i=0;i<free.length;i++)if(open[i]){
      const distance=Math.hypot(i%side-side/2+.5,ty(d,i)-side/2+.5);
      const score=(contact[i]?5+Math.min(2,contact[i]):0)+(linked[i]?8:glass[i]?6:0)
        +edges[i].filter(q=>open[q]).length*.42-distance*.38;
      if(score>best){best=score;point=i;}
    }
    return point;
  }
  // Grow away from the seed in compact layers. Existing fences and paths
  // can take the place of one side of a layer. Skip a final cell that
  // would make a ring around somebody else's tree, exhibit or path.
  function fit(from:number,area:number,clear:boolean){
    const open=usable(clear);
    if(!open[from])return;
    const tiles=new Uint8Array(free.length),touch=new Uint8Array(free.length);
    const frontier=new Set([from]),score=new Float32Array(free.length);
    const ex=from%side,ey=ty(d,from);
    for(let i=0;i<open.length;i++){
      const a=Math.abs(i%side-ex),b=Math.abs(ty(d,i)-ey);
      score[i]=-.29*Math.hypot(a,b)-.78*Math.max(a,b)+(contact[i]?.52:0)
        +(linked[i]?.74:glass[i]?.61:0)-plants[i]*.58;
    }
    // Any gap made by closing the next cell has a side against it.
    // A short flood from that side usually reaches open space immediately.
    const seen=new Uint16Array(free.length),queue=new Int16Array(free.length);
    let serial=0;
    function enclosed(i:number){
      if(tiles[i])return false;
      queue[0]=i;seen[i]=++serial;
      let count=1;
      for(let j=0;j<count;j++){
        const t=queue[j],u=t%side;
        if(!u||u===side-1||t<side||t>=side*(side-1))return false;
        for(const k of [t-1,t+1,t-side,t+side])if(!tiles[k]&&seen[k]!==serial){
          queue[count++]=k;seen[k]=serial;
        }
      }
      return true;
    }
    for(let n=0;n<area&&frontier.size;){
      let best=-Infinity,at=-1;
      for(const i of frontier){
        const value=score[i]+touch[i]*.94;
        if(value>best){best=value;at=i;}
      }
      frontier.delete(at);
      tiles[at]=1;
      if(at%side&&enclosed(at-1)||at%side<side-1&&enclosed(at+1)||
        at>=side&&enclosed(at-side)||at<side*(side-1)&&enclosed(at+side)){
        tiles[at]=0;
        continue;
      }
      n++;
      for(const next of edges[at])if(open[next]&&!tiles[next]){
        touch[next]++;
        frontier.add(next);
      }
    }
    // An exact area can end one cell past a complete row. Move a
    // spare tip into an unfinished corner, or borrow a corner to give it
    // a companion. Keep the chosen tile and every protected feature.
    const neighbors=(i:number)=>edges[i].filter(k=>tiles[k]);
    const tryMove=(out:number,to:number)=>{
      tiles[out]=0;tiles[to]=1;
      if(neighbors(to).length>=2&&!inspectDrawing({...d,tiles}).issue)return true;
      tiles[out]=1;tiles[to]=0;return false;
    };
    if(area>=12)for(let i=0;i<tiles.length;i++){
      if(!tiles[i]||neighbors(i).length!==1)continue;
      if(i!==from){
        const corner=[...frontier].filter(k=>neighbors(k).length>=2).sort((a,b)=>score[b]-score[a]);
        const moved=corner.find(to=>tryMove(i,to));
        if(moved!==undefined){
          frontier.add(i);frontier.delete(moved);
          continue;
        }
      }
      const room=edges[i].filter(k=>open[k]&&!tiles[k]&&neighbors(k).length>=2);
      if(!room.length)continue;
      const corners:number[]=[];
      for(let k=0;k<tiles.length;k++)if(tiles[k]&&k!==from&&k!==i){
        const side=neighbors(k);
        if(side.length===2&&side.every(j=>neighbors(j).length>=3))corners.push(k);
      }
      corners.sort((a,b)=>score[a]-score[b]);
      for(const to of room){
        const moved=corners.find(k=>tryMove(k,to));
        if(moved!==undefined){frontier.add(moved);frontier.delete(to);break;}
      }
    }
    return tiles;
  }
  function direction(){
    const sides=[0,0,0,0];
    d.tiles.forEach((v,i)=>{
      if(!v)return;
      for(let k=0;k<4;k++)if(glass[i]&(1<<k))sides[k]+=(linked[i]&(1<<k))?3:1;
    });
    return sides.reduce((best,n,i)=>n>sides[best]?i:best,2);
  }
  function design(options:MapOptions){
    const report=inspectDrawing(d);
    if(report.issue)return report.issue;
    const open=usable(options.clear);
    if(d.tiles.some((v,i)=>v&&!open[i]))return 'Keep the outline on free ground.';
    const {x0,y0,x1,y1}=report;
    const turn=(((options.front??direction())+2)%4) as Rot;
    const width=x1-x0+1,depth=y1-y0+1;
    const drawing:Drawing={w:Math.max(4,turn%2?depth:width),h:Math.max(4,turn%2?width:depth),
      tiles:new Uint8Array(Math.max(4,width)*Math.max(4,depth))};
    d.tiles.forEach((v,i)=>{
      if(!v)return;
      const a=i%side-x0,b=ty(d,i)-y0;
      const [u,r]=turn===0?[a,b]:turn===1?[b,width-1-a]:turn===2?[width-1-a,depth-1-b]:[depth-1-b,a];
      drawing.tiles[idx(drawing,options.flip?(turn%2?depth:width)-u-1:u,r)]=1;
    });
    const mark:SiteMark={x:x+x0,y:y+y0,turn,flip:options.flip,clear:options.clear,...(bank?{bank}:{})};
    const source=trimDrawing(gridFor(p));
    const same=source&&source.w===drawing.w&&source.h===drawing.h&&source.tiles.every((v,i)=>v===drawing.tiles[i]);
    const plan:Enclosure={...p,drawing,width:drawing.w,depth:drawing.h,filter:tank&&options.filter,
      walk:options.retainWalk?p.walk:options.walk?'front':'none',wide:!!options.retainWalk&&p.wide};
    if(same&&!p.drawing)delete plan.drawing;
    if(!same){
      // Coordinate-specific edits remain available in the old draft.
      for(const key of ['course','arrangement','paint','sections','elevations','feedingSpot'] as const)delete plan[key];
    }
    return {plan,mark,same:!!same};
  }
  return {x,y,d,tank,free,plants,contact,glass,linked,at,index,fit,direction,design,box,usable,start,neighbors};
}

export function measureSite(s:Sim,p:Enclosure,mark:SiteMark){
  const layout=habitatPrint(s,p),w=s.state.world;
  if(!layout||!soundPrint(layout.print))return 'Widen the outline to make room for the furnishings.';
  const print=turnPrint(layout.print,mark.turn,mark.flip);
  const room=roomTiles(print,print.rooms[0]);
  let dx=print.w,dy=print.h;
  for(const i of room){dx=Math.min(dx,i%print.w);dy=Math.min(dy,ty(print,i));}
  const x=mark.x-dx,y=mark.y-dy;
  if(x<0||y<0||x+print.w>w.w||y+print.h>w.h)return 'Keep the path, filter and enclosure inside the park.';
  const cover=coverOf(print);
  let paths=0,clearing=0,walls=0;
  for(let i=0;i<cover.length;i++)if(cover[i]){
    const t=idx(w,x+i%print.w,y+ty(print,i));
    if(s.d.exhibitAt[t])return 'Leave room for the exhibit next door.';
    if(cover[i]===2&&w.path[t])paths++;
    clearing+=s.d.propsAt.get(t)?.length??0;
    if(cover[i]===2)continue;
    for(const [u,v] of DIRS)if(inside(w,tx(w,t)+u,ty(w,t)+v)&&s.d.exhibitAt[t+u+v*w.w])walls++;
  }
  if(clearing&&!mark.clear)return 'Allow clearing or move the outline away from plants and rocks.';
  const result=siteAt(s,print,x,y,{direction:(mark.turn+2)%4,paths,clearing,walls,facing:0},mark.bank);
  if(typeof result==='string')return result;
  return {site:result,area:layout.area,need:layout.need};
}
