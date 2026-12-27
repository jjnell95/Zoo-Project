// Ridge stamps work on the same four corners used for normal digging.
// A brush stroke represents the crest, so dragging farther joins peaks
// without piling each sample on top of the last.
import type { MountainSpec, TerrainId, World } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import { grade, hillCorners } from './hill-shape.ts';
import type { Drawing } from './footprint.ts';
import { BASE_LEVEL, MAX_LEVEL, noise, tilesAt } from './world.ts';

export const SUMMIT:MountainSpec={rise:10,profile:'ridge',finish:'alpine'};
export const RIDGES={ridge:'Peaks',rolling:'Foothills',mesa:'Mesa'} as const;
export const FINISHES={alpine:'Snow line',granite:'Granite',canyon:'Red rock',keep:'Keep soil'} as const;

export function isMountain(spec:MountainSpec){
  return !!spec&&Number.isInteger(spec.rise)&&spec.rise>=2&&spec.rise<=MAX_LEVEL-BASE_LEVEL&&
    typeof spec.profile==='string'&&Object.hasOwn(RIDGES,spec.profile)&&
    typeof spec.finish==='string'&&Object.hasOwn(FINISHES,spec.finish);
}

/** Eight-way distance to the stroke in two passes, including diagonals.
 * Drawing a long range therefore takes time proportional to map size. */
function distance(w:number,h:number,crest:Iterable<number>){
  const n=w*h,d=new Float32Array(n).fill(Infinity);
  for(const k of crest)if(k>=0&&k<n)d[k]=0;
  for(let i=0;i<n;i++){
    const west=i%w!==0;
    if(west)d[i]=Math.min(d[i],d[i-1]+1);
    if(i<w)continue;
    d[i]=Math.min(d[i],d[i-w]+1);
    if(west)d[i]=Math.min(d[i],d[i-1-w]+Math.SQRT2);
    if((i+1)%w)d[i]=Math.min(d[i],d[i+1-w]+Math.SQRT2);
  }
  for(let i=n-1;i>=0;i--){
    const east=(i+1)%w!==0;
    if(east)d[i]=Math.min(d[i],d[i+1]+1);
    if(i>=n-w)continue;
    d[i]=Math.min(d[i],d[i+w]+1);
    if(east)d[i]=Math.min(d[i],d[i+1+w]+Math.SQRT2);
    if(i%w)d[i]=Math.min(d[i],d[i-1+w]+Math.SQRT2);
  }
  return d;
}

/** Works on a park or the corner grid of a portable habitat. The first
 * grade adds support. A second downward grade abuts the result against
 * locked corners without moving those corners or lowering existing land. */
export function raiseRange(current:Drawing,crest:Iterable<number>,base:number,spec:MountainSpec,seed:number,
  limit:(vertex:number)=>number) {
  const {w,h,tiles:was}=current,tiles=was.slice(),draft={w,h,tiles};
  const points=[...crest],d=distance(w,h,points),{profile,rise}=spec;
  const summit=(i:number)=>noise(i%w/4.23,((i/w)|0)/4.91,seed+83);
  // Anchor the tallest point to the requested level. Short strokes
  // make one peak, while a longer spine has dips between summits.
  let high=0;
  if(profile!=='mesa'&&points.length>4)for(const i of points)high=Math.max(high,summit(i));
  const mesa=profile==='mesa',soft=profile==='rolling';
  const reach=soft?rise*1.18+2:mesa?rise*.52+2:rise*.763+.85;
  for(let i=0;i<tiles.length;i++){
    if(d[i]>reach+2||was[i]>=base+rise)continue;
    const x=i%w,y=(i/w)|0;
    // Vary shoulder widths on both sides of a long crest. Sheltered
    // flanks receive a wash of eroded material, exposed ones recede.
    const fold=noise(x/3.96,y/4.12,seed+821)-.5;
    const veer=noise(x/2.04,y/2.04,seed+827)-.5;
    const u=Math.max(0,d[i]+Math.min(1,d[i]*.4)*(fold*2.86+veer*1.29));
    const fraction=soft?.5+.5*Math.cos(Math.PI*Math.min(1,u/reach)):
      mesa?1-Math.max(0,u-2)/(reach-2):Math.max(0,1-u/reach)**1.19;
    // Where rounded hills meet, keep a saddle instead of a flat roof.
    const saddle=high?Math.min(.48,Math.max(0,high-summit(i))*(soft?.41:.74)):0;
    const add=Math.round(rise*fraction*(1-.86*saddle));
    if(add>0)tiles[i]=Math.max(was[i],base+add);
  }
  grade(draft,true);
  for(let i=0;i<tiles.length;i++)if(tiles[i]>was[i])tiles[i]=Math.max(was[i],Math.min(tiles[i],limit(i)));
  grade(draft);
  return draft;
}

function face(w:number,t:number,heights:Uint8Array,spec:MountainSpec,seed:number):TerrainId {
  const x=t%w,y=(t/w)|0,i=t+y;
  const a=heights[i],b=heights[i+1],c=heights[i+w+1],d=heights[i+w+2];
  const grade=Math.max(a,b,c,d)-Math.min(a,b,c,d);
  const line=((a+b+c+d)*.25-BASE_LEVEL)/spec.rise;
  const weather=noise(x*.313,y*.334,seed+728);
  const high=line+.183*(weather-.5)+.054*(a+c-b-d);
  const stone=grade>=2&&high>.218||high>.49;
  if(spec.finish==='canyon'){
    if(high>.821)return weather>.49?'clay':'desert_pavement';
    return stone?'redearth':weather>.49?'wind_sand':'sand';
  }
  if(spec.finish==='alpine'&&high>.65+(grade>2?.16:0))
    return grade<2&&high>.761&&weather<.284?'glacier':'snow';
  if(stone)return weather>.29?'granite':high>.49?'scree':'moraine';
  return high>.243&&weather>.57?'lichen_rock':weather>.375?'alpine_meadow':'needlebed';
}

export function mountainField(w:World,tiles:Iterable<number>,spec:MountainSpec,seed:number,
  locked:(v:number)=>boolean) {
  const before={w:w.w+1,h:w.h+1,tiles:w.heights};
  const next=raiseRange(before,hillCorners(w.w,tiles),BASE_LEVEL,spec,seed,v=>locked(v)?w.heights[v]:MAX_LEVEL);
  const moves=new Map<number,number>(),land=new Set<number>();
  let steps=0;
  for(let v=0;v<next.tiles.length;v++){
    const z=next.tiles[v];
    if(z<=w.heights[v])continue;
    moves.set(v,z);
    steps+=z-w.heights[v];
    for(const t of tilesAt(w,v))land.add(t);
  }
  const soils:[number,TerrainId][]=[];
  if(spec.finish!=='keep')for(const t of land)soils.push([t,face(w.w,t,next.tiles,spec,seed)]);
  return {moves,steps,soils,land,heights:next.tiles};
}
