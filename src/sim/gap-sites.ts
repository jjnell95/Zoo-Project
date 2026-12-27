import type { Area } from '../core/blueprint.ts';
import { DIRS, idx, inside, tx, ty } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { availableLand } from './available-land.ts';
import { GRID_SIDE } from './park-footprint.ts';
import { connected } from './paths.ts';

export interface Gap extends Area {
  home:'land'|'tank'|'either';
  near:boolean;
  linked:boolean;
  frontage:number;
  shared:number;
  plants:number;
  distance:number;
}

type Cell=NonNullable<ReturnType<typeof availableLand>>;
const popcount=(n:number)=>(n&1)+(n>>1&1)+(n>>2&1)+(n>>3&1);

/** Look inward from straight sections of the public path. The first
 * open row beyond the side fences is left available for another plot.
 * A path, a park edge or a building can also bound either end. */
export function gapSites(s:Sim,origin:{x:number;y:number},near?:number,clear=false,banks=false){
  const w=s.state.world;
  const visited=new Uint8Array(w.path.length),cells:(Cell|undefined)[]=[];
  const gaps=new Map<string,Gap>();
  function land(x:number,y:number){
    if(!inside(w,x,y))return;
    const t=idx(w,x,y);
    if(!visited[t]){
      const cell=availableLand(s,x,y,near);
      if(cell&&(clear||!cell.plants))cells[t]=cell;
      visited[t]=1;
    }
    return cells[t];
  }
  function bound(x:number,y:number){
    if(!inside(w,x,y))return true;
    const t=idx(w,x,y);
    return !w.owned[t]||!!(w.path[t]||s.d.exhibitAt[t]||s.d.buildingAt[t]);
  }
  function consider(t:number,k:number){
    const [dx,dy]=DIRS[k],side=(k+1)%4,[u,v]=DIRS[side];
    const x=tx(w,t)-dx,y=ty(w,t)-dy;
    const front=(a:number,b:number)=>{
      const tile=land(a,b);
      return tile&&(banks||tile.home!==3)&&(tile.walk&1<<k)?tile:undefined;
    };
    const first=front(x,y);
    if(!first||front(x-u,y-v)&&!w.barrier[first.edges[(side+2)%4]])return;
    let width=1;
    while(width<=GRID_SIDE){
      const next=front(x+u*width,y+v*width);
      if(!next||w.barrier[next.edges[(side+2)%4]])break;
      width++;
    }
    if(width<2||width>GRID_SIDE)return;
    let depth=0,plants=0,shared=0,home=0,touch=false;
    rows:for(let j=0;j<GRID_SIDE;j++){
      const a=x-dx*j,b=y-dy*j;
      if(!bound(a-u,b-v)||!bound(a+u*width,b+v*width))break;
      let walls=0,foliage=0,types=home,adjacent=false;
      for(let i=0;i<width;i++){
        const tile=land(a+u*i,b+v*i);
        if(!tile||i&&w.barrier[tile.edges[(side+2)%4]]||j&&w.barrier[tile.edges[k]])break rows;
        types|=tile.home;
        if(types===3&&!banks)break rows;
        const contacts=popcount(tile.walls);
        walls+=contacts;
        if(tile.contact>contacts)adjacent=true;
        foliage+=tile.plants;
      }
      depth++;home=types;plants+=foliage;shared+=walls;touch||=adjacent;
    }
    if(depth<2||depth*width<8)return;
    const a=x+u*(width-1)-dx*(depth-1),b=y+v*(width-1)-dy*(depth-1);
    const left=Math.min(x,a),top=Math.min(y,b),cols=Math.abs(a-x)+1,rows=Math.abs(b-y)+1;
    const distance=Math.hypot(origin.x-left-cols/2,origin.y-top-rows/2);
    const id=[left,top,cols,rows].join('/');
    const previous=gaps.get(id),linked=connected(s,t);
    if(previous&&(previous.linked!==linked?previous.linked:previous.frontage>=width))return;
    gaps.set(id,{x:left,y:top,w:cols,h:rows,distance,shared,plants,linked,frontage:width,near:touch,
      home:banks?'either':home===2?'tank':home===1?'land':'either'});
  }
  for(let t=0;t<w.path.length;t++)if(w.path[t]){
    for(let k=0;k<4;k++)consider(t,k);
  }
  return [...gaps.values()].sort((a,b)=>Number(b.near)-Number(a.near)||Number(b.linked)-Number(a.linked)||
    Number(b.shared>0)-Number(a.shared>0)||a.distance-b.distance||b.shared-a.shared||b.w*b.h-a.w*a.h);
}
