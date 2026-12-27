import type { Crossing } from '../core/hippos.ts';
// Support under a walking or floating body. Sample the actual bank
// triangles, so wet paws, a dry rump and a floating chest can coexist.
import { clamp, groundY, inside } from '../core/grid.ts';
import { WATER_DROP, type World } from '../core/types.ts';
import { TERRAIN_IDS } from '../content/ids.ts';
import { waterDepth } from '../content/terrain.ts';
import { nearWater, soilY, type Relief } from './view-relief.ts';
import type { Rig } from './animals-motion.ts';

const depth = TERRAIN_IDS.map(waterDepth);
const smooth = (v: number) => { const t = clamp(v, 0, 1); return t*t*(3-2*t); };

function bottom(w: World, r: Relief | undefined, x: number, z: number) {
  const y = groundY(w,x,z);
  if (r) return Math.max(0,y-soilY(w,x,z,r));
  const ix=clamp(Math.floor(x),0,w.w-1), iz=clamp(Math.floor(z),0,w.h-1);
  const bed = depth[w.terrain[ix+iz*w.w]];
  return bed ? WATER_DROP + bed : 0;
}

/** Reused by one actor. Heights are in tiles relative to undug ground.
 * Fore and hind buoyancy are independent, letting a swimmer reach for
 * the bank while its back legs are still kicking. */
export class Bank {
  sink = 0;
  pitch = 0;
  roll = 0;
  wet = 0;
  fore = 0;
  hind = 0;
  stroke = 0;
  inWater = false;
  sample(w: World, relief: Relief | undefined, x: number, z: number, heading: number,
         rig: Rig, scale: number, beach: boolean, river?:Crossing) {
    this.inWater = false;
    this.sink = this.pitch = this.roll = this.wet = this.fore = this.hind = this.stroke = 0;
    const ix=Math.floor(x), iz=Math.floor(z);
    if (!inside(w,ix,iz) || (relief ? !nearWater(relief,ix,iz) : !depth[w.terrain[ix+iz*w.w]])) return;
    const long = rig.spec.len*scale;
    const half = Math.min(.74, long*(beach ? .255 : rig.legs.length===2 ? .135 : .237));
    const wide = clamp(rig.halfW*scale*.82, .052, .44);
    const c=Math.cos(heading), s=Math.sin(heading);
    const mid=bottom(w,relief,x,z);
    const front=bottom(w,relief,x+c*half,z+s*half);
    const back=bottom(w,relief,x-c*half,z-s*half);
    const right=bottom(w,relief,x-s*wide,z+c*wide);
    const left=bottom(w,relief,x+s*wide,z-c*wide);
    if (Math.max(mid,front,back,right,left)<.001) return;
    this.inWater=true;
    // Flippers support a seal on its belly. A legged animal transfers
    // weight to its chest as the water reaches the body waterline.
    const belly = beach ? Math.min(0,rig.belly)*scale : 0;
    const draft = Math.max(.024, beach ? -(rig.plan.swimmer?.ride??0)*scale-belly : rig.float*scale);
    // A hippo can sink all the way to the floor. Keep the front and
    // rear contacts independent on an incline, including as it rises.
    const travel=river?.bed??0;
    const cap=WATER_DROP+draft+travel*Math.max(0,Math.max(mid,front,back)-WATER_DROP-draft);
    const fore = Math.min(front,cap), hind = Math.min(back,cap);
    const mean = .5*Math.min(mid,cap)+.25*(fore+hind);
    const breadth = (Math.min(left,cap)+Math.min(right,cap))*.5;
    // Do not bridge a convex lip with the underside of the belly.
    this.sink = belly + Math.min(mid+.075*long,.78*mean+.22*breadth);
    this.pitch = clamp(Math.atan2(hind-fore,2*half),-.41,.41);
    this.roll = clamp(Math.atan2(Math.min(left,cap)-Math.min(right,cap),2*wide),-.268,.268);
    this.wet = clamp((mean-WATER_DROP)/draft,0,1);
    const start = beach ? .18 : rig.plan.wade ? .88 : .60;
    const stroke = (v:number)=>smooth(((v-WATER_DROP)/draft-start)/(1-start))*(1-travel);
    if(river)this.sink-=long*(.026*river.inhale+.009*river.push)*this.wet;
    this.fore=stroke(.67*front+.33*mid);
    this.hind=stroke(.67*back+.33*mid);
    this.stroke=.48*stroke(mid)+.26*(this.fore+this.hind);
  }
}
