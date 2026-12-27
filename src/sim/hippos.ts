import type { Animal, Sim } from '../core/types.ts';
import { CROSSING_TICKS, hippoKind, riverStep } from '../core/hippos.ts';
import { clamp, tx, ty } from '../core/grid.ts';
import { SPECIES, TERRAIN_IDS } from '../content/index.ts';
import { bodyFor, setOut } from './animal-mind.ts';
import { fits, tileAt, type Gait, type Region } from './animal-nav.ts';
import { poolReach } from './penguins.ts';

const deep=(s:Sim,t:number)=>t>=0&&t<s.state.world.terrain.length&&TERRAIN_IDS[s.state.world.terrain[t]]==='fresh_pool';
export const riverHere=(s:Sim,r:Region)=>r.wet.some(t=>deep(s,t));

/** Ordinary wading stays available in the shallows. Only attempt a
 * submerged crossing when the feet and shoulders have a deep lane. */
function lane(s:Sim,a:Animal,x:number,y:number,u:number,v:number,margin:number){
  const dx=u-x,dy=v-y,n=Math.hypot(dx,dy);
  if(!deep(s,tileAt(s,x,y))||!deep(s,tileAt(s,u,v))||!poolReach(s,a,x,y,u,v,margin))return false;
  const k=margin/Math.max(.1,n),steps=Math.max(1,Math.ceil(n*5));
  for(let i=0;i<=steps;i++){
    const px=x+dx*i/steps,py=y+dy*i/steps;
    if(!deep(s,tileAt(s,px,py))||!deep(s,tileAt(s,px+dy*k,py-dx*k))||!deep(s,tileAt(s,px-dy*k,py+dx*k)))return false;
  }
  return true;
}
export function stillUnder(s:Sim,a:Animal){
  return hippoKind(a.species)&&!a.sick&&lane(s,a,a.x,a.y,a.tx,a.ty,.052);
}
function crossingEnd(s:Sim,a:Animal,x:number,y:number){
  const w=s.state.world,body=bodyFor(s,a);
  if(!deep(s,tileAt(s,x,y)))return;
  const nearby=s.d.animalsIn(a.exhibit).filter(q=>q.id!==a.id&&Math.hypot(q.x-x,q.y-y)<6);
  let best:{x:number;y:number}|undefined,high=-Infinity;
  for(let i=Math.max(0,Math.floor(x)-5);i<=Math.min(w.w-1,Math.floor(x)+5);i++){
    for(let j=Math.max(0,Math.floor(y)-5);j<=Math.min(w.h-1,Math.floor(y)+5);j++){
      const t=j*w.w+i;
      if(s.d.exhibitAt[t]!==a.exhibit||!deep(s,t))continue;
      const dx=i+.5-x,dy=j+.5-y,span=Math.hypot(dx,dy);
      if(span<1.33||span>5.3)continue;
      const heading=Math.atan2(dy,dx),m=1-.52*body.fore/span;
      const u=x+dx*m,v=y+dy*m;
      if(!fits(s,u,v,heading,body)||!lane(s,a,x,y,i+.5,j+.5,body.half*.84))continue;
      let score=span+.26*Math.cos(a.heading-heading);
      for(const q of nearby){
        const p=clamp(((q.x-x)*dx+(q.y-y)*dy)/(span*span),0,1);
        const clear=Math.hypot(q.x-x-p*dx,q.y-y-p*dy);
        score-=3*Math.max(0,body.half+bodyFor(s,q).half+.32-clear);
      }
      if(score>high){high=score;best={x:u,y:v};}
    }
  }
  return best;
}
export function startCrossing(s:Sim,a:Animal){
  if(!hippoKind(a.species))return false;
  const q=crossingEnd(s,a,a.x,a.y);
  if(!q)return false;
  a.plan='riverbed';a.act='swim';a.tx=q.x;a.ty=q.y;a.actUntil=s.state.tick+CROSSING_TICKS;
  return true;
}
export function seekRiver(s:Sim,a:Animal,r:Region){
  if(!hippoKind(a.species))return false;
  if(startCrossing(s,a))return true;
  const w=s.state.world;
  const dist=(t:number)=>Math.hypot(tx(w,t)+.5-a.x,ty(w,t)+.5-a.y);
  const starts=r.wet.filter(t=>deep(s,t)).sort((i,j)=>dist(i)-dist(j));
  for(const t of starts){
    const x=tx(w,t)+.5,y=ty(w,t)+.5;
    if(crossingEnd(s,a,x,y)&&setOut(s,a,SPECIES[a.species],'submerge',x,y))return true;
  }
  return false;
}
export function riverGait(s:Sim,a:Animal,g:Gait){
  const left=a.actUntil-s.state.tick;
  g.direct=true;g.turn=.19;g.glide=.06;
  const n=Math.hypot(a.x-a.tx,a.y-a.ty);
  g.speed=Math.min(.092,n*riverStep(CROSSING_TICKS-left));
  g.stop=.044;
}
