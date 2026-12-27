import { galleryFloor } from './gallery-height.ts';
// Probe the floor along a swimmer's body. Only rigid specimens count.
// Keep the thin part of a sponge or stem from raising a whole tile.
// A flexible meadow is swimmable, an overhang has a wider footprint.
import type { Animal, Prop, PropDef, Sim } from '../core/types.ts';
import { TANK_DEPTH } from '../core/types.ts';
import { BUILDINGS, PROPS } from '../content/index.ts';
import { clamp } from '../core/grid.ts';
import type { Body } from '../core/bodies.ts';
import type { Gait } from './animal-nav.ts';

export function bedRadius(def:PropDef){
  if(def.flexible)return 0;
  if(def.size===2)return def.kind==='rock'?.423:.367;
  if(def.kind==='rock'||def.id==='plate_coral'||def.id==='table_coral')return .231;
  return def.height<.404?.168:.137;
}
const ease=(t:number)=>t*t*(3-2*t);
export interface BedProfile {
  floor:number;       // solid surface under the animal
  ahead:number;       // starting a climb early makes a much gentler turn
  bend:number;        // signed angle away from the nearest obstruction
}

export function tankBed(s:Sim,a:Pick<Animal,'id'|'x'|'y'|'z'|'heading'|'exhibit'>&Partial<Pick<Animal,'species'>>,body:Body,speed:number,food?:Prop,opening?:number):BedProfile{
  const d=s.d,w=s.state.world;
  const x=a.x,y=a.y,c=Math.cos(a.heading),h=Math.sin(a.heading);
  const half=Math.min(.314,body.half);
  const fore=Math.min(1.32,body.fore*.74),aft=Math.min(1.19,body.aft*.58);
  const lead=speed>0?Math.min(1.644,.171+speed*11):0;
  const near=.579+half;
  const x0=Math.max(0,Math.floor(x+Math.min(-c*aft,c*(fore+lead))-near));
  const x1=Math.min(w.w-1,Math.floor(x+Math.max(-c*aft,c*(fore+lead))+near));
  const y0=Math.max(0,Math.floor(y+Math.min(-h*aft,h*(fore+lead))-near));
  const y1=Math.min(w.h-1,Math.floor(y+Math.max(-h*aft,h*(fore+lead))+near));
  let floor=0,ahead=0,bend=0;
  function sample(dx:number,dy:number,width:number,z:number){
    const u=dx*c+dy*h,v=dy*c-dx*h;
    const side=Math.abs(v);
    const radius=width+half;
    if(side>radius+.12||u< -aft-radius-.12||u>fore+lead+radius+.12)return;
    const off=u-clamp(u,-aft,fore);
    const under=clamp(1-(Math.sqrt(v*v+off*off)-radius*.69)/(radius*.36+.067),0,1);
    const top=Math.min(z,TANK_DEPTH-.356);
    if(under>0)floor=Math.max(floor,top*ease(under));
    if(!lead||u<=0)return;
    const cross=clamp((radius+.12-side)/(.118+.467*radius),0,1);
    const w=clamp((lead+fore+radius-u)/lead,0,1);
    ahead=Math.max(ahead,top*ease(w)*ease(cross));
    // Follow the edge of a rock rather than pushing the animal up a
    // cliff. Never force a detour at the end of a feeding approach.
    if(z>a.z+.034&&u>fore*.14){
      const sideOf=v>.015?1:v<-.015?-1:a.id%2?1:-1;
      const turn=.87*ease(cross)*clamp((z-a.z)*2.23,0,1)*clamp(w*2,0,1);
      if(turn>Math.abs(bend))bend=-turn*sideOf;
    }
  }
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
    const t=j*w.w+i;
    if(d.exhibitAt[t]!==a.exhibit)continue;
    const list=d.propsAt.get(t);
    if(list)for(const p of list){
      if(p===food)continue;
      const def=PROPS[p.def],r=bedRadius(def);
      if(r)sample(p.x-x,p.y-y,r*p.scale,def.height*p.scale);
    }
    const b=d.buildingAt[t]?d.byId.building(d.buildingAt[t]):undefined;
    if(b&&b.id!==opening&&b.def!=='float_toy')sample(i+.5-x,j+.5-y,.423,b.def==='kelp_thicket'?.142:BUILDINGS[b.def].height);
  }
  const g=d.byId.exhibit(a.exhibit)?.gallery;
  if(g){
    floor=Math.max(floor,galleryFloor(w.w,g,a,body));
    if(lead)ahead=Math.max(ahead,galleryFloor(w.w,g,a,body,lead));
  }
  return {floor,ahead:Math.max(floor,ahead),bend};
}

export function steerReef(s:Sim,a:Animal,g:Gait,bed:BedProfile){
  if(!bed.bend||a.plan==='breach'||a.act==='eat'||a.act==='enrich'||a.plan==='feed'||a.hunger<42||a.act==='show')return;
  const near=Math.hypot(a.tx-a.x,a.ty-a.y);
  if(near<g.stop+.27)return;
  const angle=a.heading+bed.bend;
  const w=s.state.world;
  const reach=Math.min(.879,g.body.fore+.39);
  const x=Math.floor(a.x+Math.cos(angle)*reach),y=Math.floor(a.y+Math.sin(angle)*reach);
  if(x<0||x>=w.w||y<0||y>=w.h||s.d.exhibitAt[y*w.w+x]!==a.exhibit)return;
  g.bend=bed.bend*clamp(near-g.stop,0,1);
  g.speed*=1-.375*Math.abs(g.bend);
}
