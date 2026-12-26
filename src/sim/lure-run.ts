import type { Animal, Building, Sim } from '../core/types.ts';
import { HOLD, READY, type Course } from '../core/lure.ts';
import { SPECIES } from '../content/index.ts';
import { BLOCKED, courseFor } from './lure-lane.ts';
import { maskFor, tileAt, walkTo, WATER, type Gait } from './animal-nav.ts';

/** Reserve a working reel and walk to the far end first. A run is only
 * offered if the animal can actually reach the starting point. */
export function prepareRun(s:Sim,a:Animal,b:Building){
  if(!b.open||b.condition<=0)return 'This reel needs attention.';
  if(a.energy<30||a.sick||a.health<45)return 'Let '+a.name+' rest first.';
  if(s.d.animalsIn(a.exhibit).some(other=>other!==a&&other.lure&&other.invitedTo===b.id))
    return 'The reel is in use. Wait for a turn.';
  const d=courseFor(s,b);
  if(!d)return b.course?'The chase course is blocked. Choose another start.':BLOCKED;
  const x=b.x+.5+d[0],y=b.y+.5+d[1];
  if(!Number.isFinite(walkTo(s,tileAt(s,a.x,a.y),tileAt(s,x,y),maskFor(SPECIES[a.species],false))))
    return 'Leave a clear route to the start of the course.';
  return {x,y,course:d};
}

export function reserveReel(a:Animal,b:Building,course:Course){
  a.invitedTo=b.id;
  a.lure={course:[...course],release:-1,caught:-1};
}

export function lineUp(s:Sim,a:Animal,b:Building){
  const p=a.lure!,t=s.state.tick;
  a.tx=b.x+.5;a.ty=b.y+.5;a.act='enrich';
  if(p.release<0){
    p.release=t+READY;
    a.actUntil=p.release+1;
  }else{
    p.caught=t;
    a.actUntil=t+HOLD;
  }
}

/** The normal walker does the actual steering, acceleration, avoidance
 * and braking. Never move an animal along a rail or past an obstacle. */
export function checkRun(s:Sim,a:Animal,b:Building,fore:number){
  const p=a.lure!,d=courseFor(s,b),now=s.state.tick;
  if(!d||d[0]!==p.course[0]||d[1]!==p.course[1]||a.energy<17||b.condition<=0)return false;
  if(p.release<0||p.caught>=0||now<p.release)return true;
  if(now===p.release){
    const n=Math.hypot(...d),back=(.572+fore)/n;
    a.tx=b.x+.5+back*d[0];a.ty=b.y+.5+back*d[1];
    a.act='run';a.actUntil=now+50+Math.ceil(n*8);
  }
  const u=a.x-b.x-.5,v=a.y-b.y-.5;
  // Yield the reel if another animal pushes the runner off the lane.
  return a.act==='run'&&Math.abs(u*d[1]-v*d[0])<=1.58*Math.hypot(...d);
}
export function runGait(a:Animal,g:Gait){
  if(!a.lure)return;
  g.direct=true;
  if(a.lure.release<0)return;
  g.mask|=WATER;
  const [u,v]=a.lure.course,n=Math.hypot(u,v);
  const drift=Math.abs((a.x-a.tx)*v-(a.y-a.ty)*u)/n;
  const top=a.species==='cheetah'?.427:.338;
  g.speed=Math.min(top,.163+.026*n,Math.max(.192,g.speed*1.722));
  if(drift>.7)g.speed*=.81;
  g.turn=Math.max(.326,g.turn);
  g.stop=.143;
}
