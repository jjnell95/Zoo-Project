// A sketch is a draft, never part of a zoo file. Completed habitats use the
// regular blueprint format, including all fence edges, paths and furnishings.
import { DIRS, idx, inside, tx, ty } from '../core/grid.ts';
import { MIN_TILES } from './exhibits.ts';

export interface Drawing { w:number; h:number; tiles:Uint8Array }

export function resizeDrawing(source:Drawing,w:number,h:number):Drawing {
  // Always sample the original. Moving a slider back and forth must not
  // progressively lose details or change the positions of small notches.
  const tiles=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=Math.floor((x+.5)*source.w/w), j=Math.floor((y+.5)*source.h/h);
    tiles[y*w+x]=source.tiles[idx(source,i,j)];
  }
  return {w,h,tiles};
}

/** Identify unjoined pieces and landlocked empty cells. The same four
 * directions are used when finding the exhibits after construction. */
export function inspectDrawing(d:Drawing) {
  const {tiles,w,h}=d;
  const home=new Set<number>(),outside=new Set<number>();
  let x0=w,y0=h,x1=-1,y1=-1,area=0;
  for(let i=0;i<w*h;i++){
    const x=tx(d,i),y=ty(d,i);
    if(tiles[i]){
      if(!home.size)home.add(i);
      area++;
      x0=Math.min(x0,x); x1=Math.max(x1,x);
      y0=Math.min(y0,y); y1=Math.max(y1,y);
    } else if(!x||!y||x===w-1||y===h-1)outside.add(i);
  }
  for(const set of [home,outside])for(const i of set){
    for(const [dx,dy] of DIRS) {
      const x=tx(d,i)+dx,y=ty(d,i)+dy;
      if(!inside(d,x,y))continue;
      const to=idx(d,x,y);
      if(tiles[to]===tiles[i])set.add(to);
    }
  }
  const gaps:number[]=[],loose:number[]=[];
  for(let i=0;i<w*h;i++){
    if(!tiles[i]&&!outside.has(i))gaps.push(i);
    if(tiles[i]&&!home.has(i))loose.push(i);
  }
  const issue=area<MIN_TILES?'Draw at least '+MIN_TILES+' tiles.':
    loose.length?'Join the pieces along an edge. Corners alone do not connect.':
    gaps.length?'Fill the gaps or open them to the outside.':'';
  return {area,issue,loose,gaps,x0,y0,x1,y1};
}

/** Remove unused margins before generating scenery and viewing walks. */
export function trimDrawing(d:Drawing):Drawing|null {
  const {x0,y0,x1,y1,issue}=inspectDrawing(d);
  if(issue)return null;
  // Allow enough room for the filter and furnishings on very small plans.
  const w=Math.max(4,x1-x0+1),h=Math.max(4,y1-y0+1);
  const tiles=new Uint8Array(w*h);
  for(let y=y0;y<=y1;y++)tiles.set(d.tiles.subarray(idx(d,x0,y),idx(d,x1,y)+1),(y-y0)*w);
  return {w,h,tiles};
}

/** Lay a square brush continuously between samples. Take a shared edge
 * at diagonal corners, even with a one-tile pen on a fast drag. */
export function paintDrawing(d:Drawing,from:number,to:number,radius:number,add:boolean|number,allow?:(i:number,value:number)=>boolean){
  traceDrawing(d,from,to,(u,v)=>{
    for(let y=v-radius;y<=v+radius;y++)for(let x=u-radius;x<=u+radius;x++)
      if(inside(d,x,y)){
        const i=idx(d,x,y);
        if(!allow||allow(i,+add))d.tiles[i]=+add;
      }
  });
}

export function traceDrawing(d:Drawing,from:number,to:number,paint:(u:number,v:number)=>void) {
  const x0=tx(d,from),y0=ty(d,from),dx=tx(d,to)-x0,dy=ty(d,to)-y0;
  const n=Math.max(1,Math.abs(dx),Math.abs(dy));
  let x=x0,y=y0;
  paint(x,y);
  for(let i=1;i<=n;i++) {
    const u=Math.round(x0+dx*i/n),v=Math.round(y0+dy*i/n);
    if(u!==x && v!==y)paint(u,y);
    paint(u,v);x=u;y=v;
  }
}
