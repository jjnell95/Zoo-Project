import { BASE_LEVEL, MAX_LEVEL, MAX_STEP } from './world.ts';
import { resizeDrawing, type Drawing } from './footprint.ts';

export type HillTool='raise'|'lower'|'smooth'|'flatten';

/** Work in local corner coordinates, with the exhibit's outside edge
 * at zero. Distance to the nearest pinned corner bounds a peak. Two
 * sweeps give the exact city-block distance from every lowered corner.
 * Reversing the direction spreads a supported ridge out to its toes. */
export function grade({w,h,tiles:v}:Drawing,up=false){
  const n=w*h;
  const fit=up?(k:number,j:number)=>{if(v[k]+MAX_STEP<v[j])v[k]=v[j]-MAX_STEP;}:
    (k:number,j:number)=>{if(v[k]>v[j]+MAX_STEP)v[k]=v[j]+MAX_STEP;};
  for(let k=0;k<n;k++){
    if(k%w)fit(k,k-1);
    if(k>=w)fit(k,k-w);
  }
  for(let k=n-1;k>=0;k--){
    if((k+1)%w)fit(k,k+1);
    if(k<n-w)fit(k,k+w);
  }
}

/** The ring of four cells touching a corner must stay dry and clear of
 * foundations, rope swings and the running lane. Land outside the
 * footprint is never raised, even in the crook of a concave boundary. */
export function hillLimits(width:number,depth:number,open:(tile:number)=>boolean):Drawing{
  const w=width+1,h=depth+1,tiles=new Uint8Array(w*h);
  for(let y=1;y<depth;y++)for(let x=1;x<width;x++){
    const k=y*width+x;
    if(open(k)&&open(k-1)&&open(k-width)&&open(k-width-1))tiles[y*w+x]=MAX_LEVEL-BASE_LEVEL;
  }
  const field={w,h,tiles};
  grade(field);return field;
}

export function fitHills(input:Drawing,limit:Drawing){
  const {w,h}=limit;
  const d=input.w===w&&input.h===h?{w,h,tiles:input.tiles.slice()}:resizeDrawing(input,w,h);
  for(let k=0;k<d.tiles.length;k++)d.tiles[k]=Math.min(d.tiles[k],limit.tiles[k]);
  grade(d);return d;
}

export function hillBrush(width:number,depth:number,tiles:Iterable<number>,radius:number){
  const cells=new Set<number>();
  for(const t of tiles){
    const x=t%width,y=Math.floor(t/width);
    for(let j=Math.max(0,y-radius);j<=Math.min(depth-1,y+radius);j++)
      for(let i=Math.max(0,x-radius);i<=Math.min(width-1,x+radius);i++)
        if(Math.hypot(i-x,j-y)<radius+.5)cells.add(j*width+i);
  }
  return cells;
}
export function hillCorners(width:number,cells:Iterable<number>){
  const points=new Set<number>();
  for(const t of cells){
    const k=t+Math.floor(t/width);
    points.add(k);points.add(k+1);points.add(k+width+1);points.add(k+width+2);
  }
  return points;
}

/** One stroke changes a shared corner once however often the brush
 * doubles back. Smoothing samples the unmodified neighbours. */
export function sculptHills(current:Drawing,limit:Drawing,tool:HillTool,points:Iterable<number>){
  const {w,h,tiles:was}=current,tiles=was.slice();
  for(const k of new Set(points)){
    if(!limit.tiles[k])continue;
    let v=was[k];
    if(tool==='raise')v++;
    else if(tool==='lower')v--;
    else if(tool==='flatten')v=0;
    else{
      let total=0;
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)total+=was[k+i+j*w];
      v=Math.round(total/9);
    }
    tiles[k]=Math.max(0,Math.min(v,limit.tiles[k]));
  }
  const result={w,h,tiles};
  grade(result,tool==='raise');return result;
}
