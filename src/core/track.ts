// A monorail span is straight or a circular arc. Every use of a track,
// from the route survey to the onboard camera, advances by distance.
import type { LinePlan, World } from './types.ts';
import { tx, ty } from './grid.ts';

export const MAX_BEND=3;
export interface Track {
  x:number; y:number; dx:number; dy:number;
  length:number; angle:number; sweep:number;
}
export const sections=(l:LinePlan)=>Math.max(0,l.stops.length-(l.loop&&l.stops.length>2?0:1));
export const bendOf=(l:LinePlan,i:number)=>l.kind==='monorail'&&i<sections(l)?l.stops[i].bend??0:0;

export function track(w:Pick<World,'w'>,l:LinePlan,i:number):Track {
  const a=l.stops[i].tile,b=l.stops[(i+1)%l.stops.length].tile;
  const x=tx(w,a)+.5,y=ty(w,a)+.5,dx=tx(w,b)-tx(w,a),dy=ty(w,b)-ty(w,a);
  const chord=Math.hypot(dx,dy), bend=bendOf(l,i);
  // Sagitta is the signed displacement from the chord at its midpoint.
  // Keep even the strongest bend within a quarter of the chord length.
  const sweep=bend?4*Math.atan(bend/(MAX_BEND*2)):0;
  const length=sweep?chord*sweep/(2*Math.sin(sweep*.5)):chord;
  const angle=Math.atan2(dy,dx)+sweep*.5;
  return {x,y,dx,dy,length,angle,sweep};
}
export function along(s:Track,t:number) {
  const angle=s.angle-s.sweep*t;
  if(!s.sweep || t===0 || t===1)return {x:s.x+s.dx*t,y:s.y+s.dy*t,angle};
  const radius=s.length/s.sweep;
  return {x:s.x+radius*(Math.sin(s.angle)-Math.sin(angle)),
    y:s.y+radius*(Math.cos(angle)-Math.cos(s.angle)),angle};
}
export function leavesMap(w:World,s:Track) {
  if(!s.sweep)return false;
  // The extrema of both coordinates have a horizontal or vertical tangent.
  for(let i=-3;i<=3;i++){
    const t=(s.angle-i*Math.PI/2)/s.sweep;
    if(t>0 && t<1){
      const {x,y}=along(s,t);
      if(x<.5 || x>w.w-.5 || y<.5 || y>w.h-.5)return true;
    }
  }
  return false;
}
export const sectionOf=(l:LinePlan,from:number,to:number)=>
  (l.loop?(from+1)%l.stops.length===to:from<to)?from:to;

/** Draw a plan including the closing track, without changing its stop list. */
export function traceTrack(w:Pick<World,'w'>,l:LinePlan,lineTo:(x:number,y:number)=>void) {
  if(!l.stops.length)return;
  const first=l.stops[0].tile;
  lineTo(tx(w,first)+.5,ty(w,first)+.5);
  for(let i=0;i<sections(l);i++) {
    const s=track(w,l,i), n=s.sweep?Math.max(6,Math.ceil(Math.sqrt(s.length*Math.abs(s.sweep)*4))):1;
    for(let j=1;j<=n;j++){
      const p=along(s,j/n);
      lineTo(p.x,p.y);
    }
  }
}
