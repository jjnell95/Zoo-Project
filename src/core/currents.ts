import { clamp } from './grid.ts';
import type { Animal, BuildingId, SpeciesId } from './types.ts';

export const currents=['plankton_spring','kelp_thicket','bubble_rock','current_jet'] as const;
export type Current=typeof currents[number];
export const current=(id:string):id is Current=>(currents as readonly string[]).includes(id);
export const naturalCurrent=(id:BuildingId)=>id!=='current_jet'&&current(id);
export const streamKinds=['loop','filter','skim','weave','rise'] as const;
type Method=typeof streamKinds[number];
export interface Run {
  at:number;
  method:Method;
  heading:number;
  span:number;
  ticks:number;
}

export function swimStyle(id:Current,sp:SpeciesId):Method{
  if(id==='kelp_thicket')return 'weave';
  if(id!=='plankton_spring')return 'rise';
  if(sp==='manta_ray')return 'loop';
  return sp==='basking_shark'||sp==='bowhead_whale'||sp==='right_whale'||sp==='fin_whale'||sp==='gray_whale'||sp==='whale_shark'||sp==='leedsichthys'||sp==='humpback'||sp==='blue_whale'?'filter':'skim';
}
export function swimName(id:Current,sp:SpeciesId){
  switch(swimStyle(id,sp)){
    case 'loop':return 'Loop through plankton';
    case 'filter':return 'Filter plankton';
    case 'skim':return 'Pick at plankton';
    case 'weave':return 'Weave through kelp';
    case 'rise':return id==='current_jet'?'Ride the water jet':'Ride the spring';
  }
}
export const swimCaption:Record<Method,string>={
  loop:'Looping through a plankton bloom',filter:'Filtering a cloud of plankton',skim:'Picking at plankton',
  weave:'Weaving between kelp blades',rise:'Riding a rising current',
};
function ease(value:number){
  const u=clamp(value,0,1);
  return u*u*(3-2*u);
}

/** Signed progress along the line chosen at the spring. The animal
 * drives the animation by swimming the same path in the simulation.
 * Keep the velocity continuous at both ends of a manta's loop. */
export function throughCurrent(run:Run,progress:number){
  const u=clamp(progress,0,1),pulse=ease(6*Math.min(u,1-u));
  const p=2*u-1,span=run.span;
  let along=span*p,side=0,rise=0,turn=0,pitch=0,bank=0,feed=0;
  switch(run.method){
    case 'loop': {
      const radius=.432,arc=2*Math.PI*radius;
      const d=u*(2*span+arc)-span;
      pitch=clamp(d/radius,0,2*Math.PI);
      along=d<=0?d:d>=arc?d-arc:Math.sin(pitch)*radius;
      rise=radius*(1-Math.cos(pitch));
      feed=ease((d+.632)/.533)*ease((arc+.52-d)/.69);
      break;
    }
    case 'filter': {
      // Start taking plankton as the muzzle reaches the outer
      // edge of the cloud. Ease the jaws shut after it passes.
      const front=along+span-.723;
      feed=ease((front+.695)/.472)*ease((.967-front)/.731);
      rise=.19*Math.sin(Math.PI*u);
      pitch=.09*Math.cos(Math.PI*u)*pulse;
      break;
    }
    case 'skim': {
      feed=pulse*(.38+.62*Math.cos(4*Math.PI*u)**2);
      along=span*(.54*p+.46*p**3);
      rise=.102*Math.sin(u*5*Math.PI)*pulse;
      pitch=.273*Math.cos(u*5*Math.PI)*pulse;break;
    }
    case 'weave': {
      const phase=2*Math.PI*u;
      const sway=Math.min(.245,span*.232);
      side=Math.sin(phase)*sway;
      turn=Math.atan(Math.cos(phase)*Math.PI*sway/span);
      bank=.371*Math.sin(phase);
      rise=.11*Math.cos(phase);
      pitch=-.14*Math.sin(phase);break;
    }
    case 'rise': {
      // Hold station in the upward flow, then coast out at the top.
      const lift=ease((u-.146)/.52);
      along=span*(.394*p+.606*p**3);
      rise=.56*lift-.145*ease((u-.72)/.28);
      pitch=(.39*Math.sin(Math.PI*clamp((u-.146)/.52,0,1))-.13*ease((u-.61)/.24))*pulse;
      bank=.231*Math.sin(u*Math.PI*2)*pulse;break;
    }
  }
  return {along,side,rise,turn,pitch,bank,feed,pulse};
}

export function swimAt(a:Animal,tick:number){
  const run=a.current;
  if(a.plan!=='current'||a.act!=='enrich'||!run)return;
  return throughCurrent(run,1-(a.actUntil-tick)/run.ticks);
}
export type CurrentPose=ReturnType<typeof throughCurrent>;
