import { drawnSize } from '../core/bodies.ts';
import type { Animal, Sim } from '../core/types.ts';
import { ford } from './animal-ground.ts';
import { SPECIES, TERRAIN_IDS } from '../content/index.ts';
import { clamp } from '../core/grid.ts';
import { DIVE_TICKS, penguin } from '../core/dive.ts';
import { maskFor, standable, straight, tileAt, wetAt, type Region, type Gait } from './animal-nav.ts';
import { setOut } from './animal-mind.ts';

const MIN=2.12,MAX=6.4;
/** Stay in the same pool, even with several islands in the exhibit.
 * A normal swim may go ashore, but not between takeoff and splashdown. */
export function poolReach(s:Sim,a:Animal,x:number,y:number,tx:number,ty:number,shoulder=.272){
  const dx=tx-x,dy=ty-y,n=Math.hypot(dx,dy),steps=Math.max(1,Math.ceil(n*6)),mask=maskFor(SPECIES[a.species],false);
  if(!straight(s,x,y,tx,ty,mask,0))return false;
  const k=shoulder/Math.max(.1,n);
  for(let i=0;i<=steps;i++){
    const u=x+dx*i/steps,v=y+dy*i/steps;
    for(const shift of [0,k,-k]){
      const t=tileAt(s,u-dy*shift,v+dx*shift);
      if(s.d.exhibitAt[t]!==a.exhibit||!wetAt(s,t)||ford(TERRAIN_IDS[s.state.world.terrain[t]])||!standable(s,t,mask)||s.d.buildingAt[t])return false;
    }
  }
  return true;
}
function fartherBank(s:Sim,a:Animal,x:number,y:number){
  const w=s.state.world;
  const neighbors=s.d.animalsIn(a.exhibit).filter(b=>b.id!==a.id&&Math.hypot(b.x-x,b.y-y)<MAX+1);
  let high=-Infinity,aim:{x:number;y:number}|undefined;
  const reach=Math.ceil(MAX);
  for(let j=Math.max(0,Math.floor(y)-reach);j<=Math.min(w.h-1,Math.floor(y)+reach);j++){
    for(let i=Math.max(0,Math.floor(x)-reach);i<=Math.min(w.w-1,Math.floor(x)+reach);i++){
      const t=j*w.w+i;
      if(s.d.exhibitAt[t]!==a.exhibit||!wetAt(s,t))continue;
      const u=i+.5,v=j+.5,d=Math.hypot(u-x,v-y);
      if(d<=Math.max(MIN,high)||d>MAX||!poolReach(s,a,x,y,u,v))continue;
      let score=d;
      // An unobstructed diagonal is preferable to having to squeeze
      // between another swimmer and the bank during the airborne arc.
      for(const q of neighbors){
        const p=clamp(((q.x-x)*(u-x)+(q.y-y)*(v-y))/(d*d),0,1);
        const gap=Math.hypot(q.x-x-(u-x)*p,q.y-y-(v-y)*p);
        score-=Math.max(0,.914-gap)*(1+Math.sin(p*Math.PI))*1.67;
      }
      if(score>high){high=score;aim={x:u,y:v};}
    }
  }
  // The route is measured from the hips. Finish short of the far
  // tile centre so the outstretched bill also lands in open water.
  if(aim){
    const dx=aim.x-x,dy=aim.y-y;
    const inset=.86*drawnSize(SPECIES[a.species].size)/Math.hypot(dx,dy);
    aim.x-=dx*inset;aim.y-=dy*inset;
  }
  return aim;
}
/** Lead a bird to the water on foot. It finds its own heading after the
 * walk, in case a companion has occupied the original corner. */
export function findPool(s:Sim,a:Animal,r:Region){
  if(!penguin(a.species))return false;
  if(wetAt(s,tileAt(s,a.x,a.y))&&launch(s,a))return true;
  const w=s.state.world.w,d=(i:number)=>Math.hypot(i%w+.5-a.x,Math.floor(i/w)+.5-a.y);
  for(const t of r.wet.slice().sort((a,b)=>d(a)-d(b))){
    const x=t%w+.5,y=Math.floor(t/w)+.5;
    if(fartherBank(s,a,x,y)&&setOut(s,a,SPECIES[a.species],'launch',x,y))return true;
  }
  return false;
}

export function launch(s:Sim,a:Animal){
  const end=fartherBank(s,a,a.x,a.y);
  if(!end)return false;
  a.plan='dive';a.act='swim';a.tx=end.x;a.ty=end.y;a.actUntil=s.state.tick+DIVE_TICKS;
  return true;
}

/** Velocity ramps up under water and holds through the leap. Pace the
 * crossing by the actual distance left so a shorter pool also works. */
export function diveGait(s:Sim,a:Animal,g:Gait) {
  const left=a.actUntil-s.state.tick,t=DIVE_TICKS-left;
  const distance=Math.hypot(a.tx-a.x,a.ty-a.y);
  g.direct=true;g.turn=.49;g.glide=.06;
  g.speed=clamp(distance/Math.max(1,left-3-Math.max(0,9-t)*.58),.033,.178)*clamp((t-2)/7,.12,1);
  g.stop=.105;
}
