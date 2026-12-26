import { groundY, idx, inside, lerp, tx, ty } from '../core/grid.ts';
import { carAt, TRANSIT } from '../core/transport.ts';
import { along, track, type Track } from '../core/track.ts';
import type { Sim, TransitLine, World } from '../core/types.ts';
import { BUILDINGS, PROPS } from '../content/index.ts';
import { LANE, ROPE } from './models-transit.ts';

export interface Support {
  x:number; z:number; ground:number; up:number; angle:number;
  lift?:{ x:number; z:number; ground:number; angle:number };
}
export interface Tower { t:number; x:number; z:number; ground:number; onPath:boolean }
export interface Leg {
  a:Support; b:Support; track:Track; length:number; dip:number;
  towers:Tower[];
}
export interface Layout { stations: Support[]; legs:Leg[]; line:TransitLine }
const tile=(w:World,x:number,z:number)=>idx(w,Math.floor(x),Math.floor(z));
const halfTurn=(a:number,b:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*.5;
const slope=.148;

/** Profile the route at half-tile intervals. Raise the neighbouring spans
 * too when a hill or a crossing would force too steep a climb. */
export function layout(s:Sim,line:TransitLine,skyline:Map<number,number>,prior:Support[]=[]):Layout {
  const w=s.state.world, cable=line.kind==='gondola';
  const point=(x:number,z:number,angle=0):Support=>{
    const ground=groundY(w,x,z);
    return {x,z,ground,angle,up:ground+(cable?1.86:1.44)};
  };
  const stations=line.stops.map(({tile:t})=>point(tx(w,t)+.5,ty(w,t)+.5)), legs:Leg[]=[];
  const height=(x:number,z:number)=>{
    const i=tile(w,x,z), b=s.d.byId.building(s.d.buildingAt[i]);
    let h=b?BUILDINGS[b.def].height:0;
    for(const p of s.d.propsAt.get(i)??[]) h=Math.max(h,PROPS[p.def].height*p.scale);
    return Math.max(groundY(w,x,z)+Math.max(cable?1.75:1.36,h+.34),skyline.get(i)??0);
  };
  // Keep a support out of each building and tree crown. Shift it along
  // the same line first, or bridge the gap using a longer span.
  const supports=(path:Track,spans:number)=>{
    const {length}=path;
    const found:Tower[]=[];
    for(let i=1;i<spans;i++){
      for(let j=0;j<=Math.ceil(length/spans*3);j++){
        const offset=(j%2 ? -1 : 1)*Math.ceil(j/2)*.25;
        const t=i/spans+offset/length;
        if(Math.min(t-(found.at(-1)?.t??0),1-t)*length<1.68) continue;
        const {x,y:z}=along(path,t), at=tile(w,x,z);
        if(skyline.has(at) || s.d.buildingAt[at] || s.d.propsAt.get(at)?.some(p=>PROPS[p.def].kind==='tree')) continue;
        found.push({t,x,z,ground:groundY(w,x,z),onPath:!!w.path[at]});
        break;
      }
    }
    return found;
  };
  const n=stations.length;
  for(let j=1;j<(line.loop?n+1:n);j++) {
    const a=stations[j-1], b=stations[j%n], path=track(w,line,j-1);
    const {length,angle:start,sweep}=path,end=start-sweep;
    const spans=Math.ceil(length/(cable?10.6:5.3)),dip=cable?Math.min(.28,length/spans*.025):0;
    a.angle=j===1?start:halfTurn(a.angle,start);
    b.angle=j===n?halfTurn(end,b.angle):end;
    legs.push({a,b,track:path,length,towers:supports(path,spans),dip});
    const steps=Math.ceil(length*2);
    for(let i=0;i<=steps;i++){
      const t=i/steps, {x,y:z,angle}=along(path,t);
      const h=Math.max(...[-LANE,0,LANE].map(u=>height(x-u*Math.sin(angle),z+u*Math.cos(angle))))+dip;
      // The height of a straight span at d must be >= h. First try
      // raising the near end, respecting the limiting grade either way.
      const extra=h-lerp(a.up,b.up,t);
      if(extra>0){
        const tilt=Math.max(-slope*length,Math.min(slope*length,b.up-a.up+(2*t-1)*extra));
        a.up=Math.max(a.up,h-t*tilt);
        b.up=Math.max(b.up,h+(1-t)*tilt);
      }
    }
  }
  // Propagate a limiting grade past the first station on a loop.
  for(let pass=0;pass<(line.loop?2:1);pass++){
    for(let i=legs.length-1;i>=0;i--){
      const l=legs[i]; l.a.up=Math.max(l.a.up,l.b.up-l.length*slope);
    }
    for(const l of legs) l.b.up=Math.max(l.b.up,l.a.up-l.length*slope);
  }
  // Side by side stations share a concourse. Keep an upper platform
  // above its neighbour's roof and carry the lift on the outside edge.
  for(const p of stations) {
    const near=prior.find(q=>Math.hypot(q.x-p.x,q.z-p.z)<1.5);
    if(near) {
      const angle=Math.atan2(p.z-near.z,p.x-near.x);
      const x=p.x+.43*Math.cos(angle),z=p.z+.43*Math.sin(angle);
      p.lift={x,z,angle,ground:groundY(w,x,z)};
    }
    const clearance=p.up+(line.roof?(cable?2.23:1.94):(cable?2.19:1.35));
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const x=p.x+dx,z=p.z+dz;
      if(!inside(w,x,z))continue;
      const i=tile(w,x,z);
      skyline.set(i,Math.max(clearance,skyline.get(i)??0));
    }
  }
  prior.push(...stations);
  for(const l of legs) {
    for(let n=0;n<=Math.ceil(l.length*2);n++){
      const t=n/Math.ceil(l.length*2), {x,y}=along(l.track,t), i=tile(w,x,y);
      const top=lerp(l.a.up,l.b.up,t)+(cable?ROPE+.37:1.02);
      skyline.set(i,Math.max(top,skyline.get(i)??0));
    }
  }
  return {stations,legs,line};
}

/** Cabin hangers and drawn ropes share a parabolic catenary approximation. */
export function deck(l:Leg,t:number) {
  const height=lerp(l.a.up,l.b.up,t);
  if(!l.dip) return height;
  let start=0, end=1;
  for(const tower of l.towers){
    if(tower.t>=t){end=tower.t;break;}
    start=tower.t;
  }
  const u=(t-start)/(end-start);
  return height-4*l.dip*u*(1-u);
}
export function position(w:World,scene:Layout,car:number,now:number) {
  const {line,legs,stations}=scene, rail=line.kind==='monorail';
  const {from,to,x,y:z,progress,waiting}=carAt(w,line,car,now);
  const forward=line.loop?(from+1)%stations.length===to:from<to;
  const leg=legs[forward?from:to], t=forward?progress:1-progress;
  const up=deck(leg,t);
  let angle=leg.track.angle-leg.track.sweep*t, pitch=rail?Math.atan2(leg.b.up-leg.a.up,leg.length):0;
  const side=forward?LANE:-LANE;
  let dx=-Math.sin(angle)*side, dz=Math.cos(angle)*side;
  if(waiting) {
    const end=!line.loop && (from===0 || from===stations.length-1);
    const last=end?leg:legs[forward?(from-1+legs.length)%legs.length:from];
    const u=waiting/TRANSIT[line.kind].dwell, v=u*u*(3-2*u);
    const old=end?-side:side, turn=end?Math.sin(v*Math.PI)*(forward?-1:1)*(rail?.09:LANE):0;
    const incoming=end?angle:last.track.angle-(forward?last.track.sweep:0);
    dx=lerp(dx,-Math.sin(incoming)*old,v)+Math.cos(angle)*turn;
    dz=lerp(dz, Math.cos(incoming)*old,v)+Math.sin(angle)*turn;
    angle+=Math.atan2(Math.sin(incoming-angle),Math.cos(incoming-angle))*v;
    if(rail) pitch=lerp(pitch,Math.atan2(last.b.up-last.a.up,last.length),v);
  }
  return {x:x+dx,z:z+dz,up,angle,pitch,edge:Math.min(t,1-t)*leg.length};
}
