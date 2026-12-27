// Trails are habitat substrate, never guest paths. Follow connected
// strokes one bend at a time. Only a heading and a short remaining walk
// travel in a save, so a trail can be repainted while an animal uses it.
import type { Sim, Animal, SpeciesDef } from '../core/types.ts';
import { TERRAIN_IDS } from '../content/index.ts';
import { hash2 } from '../core/rng.ts';
import { maskFor, straight, standable, tileAt, type Region } from './animal-nav.ts';
import { setOut } from './animal-mind.ts';

const trail=TERRAIN_IDS.indexOf('game_trail');

function next(s:Sim,a:Animal,sp:SpeciesDef,t:number) {
  const w=s.state.world, x=t%w.w, y=Math.floor(t/w.w), mask=maskFor(sp,false);
  let best=-Infinity, choice=-1;
  const last=a.plan==='trail'?a.trail:undefined;
  const heading=last?.bearing??a.heading;
  for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++){
    const i=x+dx,j=y+dy;
    if(!dx&&!dy||i<0||i>=w.w||j<0||j>=w.h)continue;
    const u=j*w.w+i;
    if(w.terrain[u]!==trail||s.d.exhibitAt[u]!==a.exhibit||s.d.buildingAt[u]||!standable(s,u,mask))continue;
    const ahead=Math.cos(Math.atan2(dy,dx)-heading);
    if(last?.bearing!==undefined && ahead<-.92)continue;
    if(!straight(s,x+.5,y+.5,i+.5,j+.5,mask,0))continue;
    // At a bend, prefer the continuous inside edge over cutting a corner.
    const diagonal=dx&&dy&&(w.terrain[t+dx]===trail||w.terrain[t+dy*w.w]===trail);
    const score=ahead+(diagonal?-1.2:0)+hash2(a.id,u,t)*.39;
    if(score>best){best=score;choice=u;}
  }
  return choice;
}

export function followTrail(s:Sim,a:Animal,sp:SpeciesDef,r:Region,invited=false) {
  const {trails}=r.sites;
  if(trails.length<2)return false;
  const w=s.state.world.w, at=tileAt(s,a.x,a.y);
  const distance=(t:number)=>Math.abs(t%w+.5-a.x)+Math.abs(Math.floor(t/w)+.5-a.y);
  // An invitation shows the whole walk from a nearby end. Wild
  // choices join part-way along a trail, sampling even a very big brush.
  const ids=!invited&&trails.length>72 ?
    Array.from({length:24},(_,i)=>trails[Math.floor(hash2(i,a.id,s.state.tick)*trails.length)]) : trails;
  const brush=s.state.world.terrain;
  const score=(t:number)=>{
    let n=0;
    if(invited)for(const d of [-1,1,-w,w,-w-1,-w+1,w-1,w+1])
      if(brush[t+d]===trail&&s.d.exhibitAt[t+d]===a.exhibit)n++;
    return distance(t)+(n>1?9:0);
  };
  const near=ids.map(t=>({t,score:score(t)})).sort((u,v)=>u.score-v.score);
  for(const {t} of near){
    if(next(s,a,sp,t)<0)continue;
    if(!setOut(s,a,sp,'trail',t%w+.5,Math.floor(t/w)+.5))continue;
    a.trail={left:invited?34:10+Math.floor(hash2(a.id,s.state.tick,156)*9)};
    if(t===at&&distance(t)<.33)continueTrail(s,a,sp,t);
    return true;
  }
  return false;
}
export function continueTrail(s:Sim,a:Animal,sp:SpeciesDef,t:number){
  const w=s.state.world;
  if(!a.trail||a.trail.left<=0||w.terrain[t]!==trail||a.energy<21)return false;
  const u=next(s,a,sp,t);
  if(u<0)return false;
  const x=u%w.w,y=Math.floor(u/w.w);
  if(!setOut(s,a,sp,'trail',x+.5,y+.5))return false;
  a.trail={left:a.trail.left-1,bearing:Math.atan2(y-Math.floor(t/w.w),x-t%w.w)};
  return true;
}
