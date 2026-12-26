import { edgeBetween } from './grid.ts';
import type { Rot } from './types.ts';

/** Offset from the winch to the far end, in whole tiles. Persisting the
 * vector keeps a course aligned when a habitat is picked up or turned. */
export type Course=[dx:number,dy:number];
export const MIN_COURSE=4, MAX_COURSE=18;
export function isCourse(v:unknown):v is Course{
  if(!Array.isArray(v)||v.length!==2||!Number.isInteger(v[0])||!Number.isInteger(v[1]))return false;
  const length=Math.hypot(v[0],v[1]);
  return length>=MIN_COURSE&&length<=MAX_COURSE;
}
export function turnCourse([dx,dy]:Course,rot:Rot,flip=false):Course{
  const x=flip?-dx:dx;
  const [u,v]=rot===0?[x,dy]:rot===1?[-dy,x]:rot===2?[-x,-dy]:[dy,-x];
  return [u||0,v||0];
}

/** A winch pulls a fabric lure across the ground. Animals approach the
 * far end on foot, line up, accelerate and pounce near the padded base.
 * The clock starts at the line. A negative time means not yet started. */
export interface Pursuit {
  course:Course;
  release:number;
  caught:number;
}
export const READY=31, HOLD=47;
export function chaseStage(p:Pursuit,tick:number){
  return p.caught>=0?'catch':p.release<0?'walk':tick<p.release?'watch':'run';
}

export interface CourseSurface {
  w:number; h:number; rise?:ArrayLike<number>;
  dry:(tile:number)=>boolean;
  wall:(edge:number)=>boolean;
}
/** Run three parallel traces across the tiles, one at each shoulder and
 * one down the middle. At a corner neither of the two possible ways
 * through can cross a wall, even across an interior dividing fence. */
export function clearLane(m:CourseSurface,b:{x:number;y:number},d:Course,path?:Set<number>){
  if(!isCourse(d))return false;
  const [u,v]=d,n=Math.hypot(u,v),steps=Math.ceil(5*n);
  const step=m.w+1,origin=b.y*m.w+b.x;
  for(const offset of [0,.34,-.34]){
    let last=origin;
    for(let i=1;i<=steps;i++){
      const x=Math.floor(b.x+.5+u*i/steps-offset*v/n),y=Math.floor(b.y+.5+v*i/steps+offset*u/n);
      if(x<0||y<0||x>=m.w||y>=m.h)return false;
      const at=y*m.w+x;
      if(at===last)continue;
      if(!m.dry(at))return false;
      if(m.rise){
        const p=y*step+x,h=m.rise;
        if(Math.max(h[p],h[p+1],h[p+step],h[p+step+1])-Math.min(h[p],h[p+1],h[p+step],h[p+step+1])>2)return false;
      }
      if(Math.abs(last-at)===1||Math.abs(last-at)===m.w){
        if(m.wall(edgeBetween(m,last,at)))return false;
      }else{
        const corner=last%m.w+y*m.w,other=last-last%m.w+x;
        path?.add(corner);path?.add(other);
        if(!m.dry(corner)||!m.dry(other)||m.wall(edgeBetween(m,last,corner))||m.wall(edgeBetween(m,last,other))
          ||m.wall(edgeBetween(m,at,corner))||m.wall(edgeBetween(m,at,other)))return false;
      }
      path?.add(at);last=at;
    }
  }
  return true;
}

const candidates:Course[]=[];
for(let v=-MAX_COURSE;v<=MAX_COURSE;v++)for(let u=-MAX_COURSE;u<=MAX_COURSE;u++)
  if(isCourse([u,v]))candidates.push([u,v]);
candidates.sort(([x,y],[u,v])=>u*u+v*v-x*x-y*y);
export function lanes(m:CourseSurface,b:{x:number;y:number}){
  const open=(d:Course)=>m.dry((b.y+d[1])*m.w+b.x+d[0])&&clearLane(m,b,d);
  return {
    valid:(d:Course)=>isCourse(d)&&open(d),
    choices:()=>candidates.filter(open),
    automatic:()=>candidates.find(open)
  };
}

function settle(t:number){
  return t<=0?0:t>=1?1:t*t*(3-2*t);
}
/** Pose, paw beats, line and cloth share the same clock as the run.
 * Negative time counts down to release, age counts up from the catch. */
export function chaseAt(p:Pursuit,tick:number){
  if(p.release<0)return;
  const t=Math.max(-READY,tick-p.release),age=p.caught<0?-1:Math.max(0,tick-p.caught);
  const stage=chaseStage(p,tick);
  const ready=settle((t+READY-2)/14),start=settle((t+2)/4);
  const grab=settle((age+1)/5),finish=settle((age-HOLD+11)/10);
  const paw=settle((age-6)/6)*(1-finish);
  return {stage,t,age,ready,start,grab,finish,paw};
}
export type Chase=NonNullable<ReturnType<typeof chaseAt>>;
