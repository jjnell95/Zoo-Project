import { idx, tx, ty } from '../core/grid.ts';
import type { Sim, World } from '../core/types.ts';
import { judgingDistance, nearbyViews, viewStamp } from './paths.ts';

const known=new WeakMap<Sim,{stamp:number;world:World;used:Uint8Array}>();

// Reserve sightlines as far as the guest scoring model can see. Trace
// each short offset once. Include both sides of exact corner crossings.
export function sightlines(s:Sim):Readonly<Uint8Array>{
  const stamp=viewStamp(s),cached=known.get(s);
  if(cached?.stamp===stamp&&cached.world===s.state.world)return cached.used;
  const w=s.state.world,used=new Uint8Array(w.path.length);
  const cache=new Map<number,number[]>();
  function through(dx:number,dy:number){
    const key=dx*32+dy;
    const prior=cache.get(key);
    if(prior)return prior;
    const offsets:number[]=[],sx=Math.sign(dx),sy=Math.sign(dy);
    let x=0,y=0;
    while(x!==dx||y!==dy){
      const a=(2*Math.abs(x)+1)*Math.abs(dy),b=(2*Math.abs(y)+1)*Math.abs(dx);
      if(a===b)offsets.push(y*w.w+x+sx,(y+sy)*w.w+x);
      if(a<=b)x+=sx;
      if(b<=a)y+=sy;
      offsets.push(y*w.w+x);
    }
    cache.set(key,offsets);
    return offsets;
  }
  for(const e of s.state.exhibits){
    function mark(x:number,y:number,range:number){
      for(const t of e.tiles){
        const i=tx(w,t),j=ty(w,t);
        if((x-i)**2+(y-j)**2>range*range)continue;
        const at=idx(w,x,y);
        for(const off of through(i-x,j-y))used[at+off]=1;
      }
    }
    for(const p of nearbyViews(s,e.id)){
      if(p.plain>0)mark(tx(w,p.tile),ty(w,p.tile),judgingDistance(false));
      if(p.via)mark(Math.floor(p.x),Math.floor(p.y),judgingDistance(true));
    }
  }
  known.set(s,{stamp,world:w,used});
  return used;
}
