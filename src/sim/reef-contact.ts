import { depthOf } from '../core/tank-depth.ts';
import { walksOnBed } from '../core/marine.ts';
import { glassRoof, clearGallery } from './gallery-height.ts';
import { bodyFor } from './animal-mind.ts';
import type { Animal, Sim } from '../core/types.ts';
import { BUILDINGS, PROPS } from '../content/index.ts';
import { clamp } from '../core/grid.ts';
import { bedRadius, tankBed } from './tank-bed.ts';
import { octopod } from '../core/octopus.ts';

// A swimmer clears the width of the whole body. A crawler can slip
// between two rocks while some of its arms remain on the rocks. Use a
// smaller height field, shared by the simulation and the arm solver.
export function reefLevel(s:Sim,exhibit:number,x:number,y:number){
  const {w,h}=s.state.world,d=s.d;
  const x0=Math.max(0,Math.floor(x-.68)),x1=Math.min(w-1,Math.floor(x+.68));
  const y0=Math.max(0,Math.floor(y-.68)),y1=Math.min(h-1,Math.floor(y+.68));
  const gallery=d.byId.exhibit(exhibit)?.gallery;
  let top=gallery?glassRoof(w,gallery,x,y):0;
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
    const t=j*w+i;
    if(d.exhibitAt[t]!==exhibit)continue;
    const b=d.buildingAt[t]&&d.byId.building(d.buildingAt[t]);
    if(b&&b.def!=='float_toy'){
      const edge=Math.max(Math.abs(x-i-.5),Math.abs(y-j-.5));
      const h=b.def==='kelp_thicket'?.142:BUILDINGS[b.def].height;
      top=Math.max(top,h*clamp((.551-edge)/.14,0,1));
    }
    const list=d.propsAt.get(t);
    if(!list)continue;
    for(const p of list){
      const def=PROPS[p.def],r=bedRadius(def)*p.scale;
      if(!r)continue;
      const dx=x-p.x,dy=y-p.y;
      const reach=r+.043;
      if(Math.abs(dx)>reach||Math.abs(dy)>reach)continue;
      const u=clamp((reach-Math.sqrt(dx*dx+dy*dy))/(.54*r+.049),0,1);
      // A rounded shoulder on a solid outcrop lets the arm drape down
      // either side. Flexible blades never hold a crawler above the bed.
      top=Math.max(top,def.height*p.scale*u*u*(3-2*u));
    }
  }
  return Math.min(depthOf(s,exhibit)-.45,top);
}

export function placeOnReef(s:Sim,a:Animal){
  const room=s.d.byId.exhibit(a.exhibit);
  if(!room?.tank)return;
  if(walksOnBed(a.species)){
    // In a new or paused aquarium the crawler should already be resting
    // on the sand, or on top of a gallery, before its first walking tick.
    const floor=tankBed(s,a,bodyFor(s,a),0).ahead;
    a.pz=a.tz=a.z=Math.min(depthOf(s,a.exhibit)-.45,floor)+(a.species==='spider_crab'?.02:.002);
    return;
  }
  if(!octopod(a.species)){
    if(room.gallery)clearGallery(s.state.world.w,room.gallery,a,bodyFor(s,a),true);
    return;
  }
  a.pz=a.tz=a.z=reefLevel(s,a.exhibit,a.x,a.y)+.002;
}

/** Local-space probes for a visible animal. Keep the basis and
 * horizontal scale identical to its model matrix at every zoom. */
export class ReefContact {
  private sim!:Sim;
  private id=0;
  private x=0;private y=0;private z=0;
  private c=1;private h=0;private scale=1;
  at(s:Sim,id:number,x:number,y:number,z:number,angle:number,scale:number){
    this.sim=s;this.id=id;this.x=x;this.y=y;this.z=z;
    this.c=Math.cos(angle)*scale;this.h=Math.sin(angle)*scale;this.scale=scale;
    return this;
  }
  height(x:number,z:number){
    const floor=reefLevel(this.sim,this.id,this.x+this.c*x-this.h*z,this.y+this.h*x+this.c*z);
    return (floor+.002-this.z)/this.scale;
  }
}
