// Real habitat tests, deterministic starting groups. Skip only the draws
// between shots, never the simulation ticks or an animal's route.
import type { LightId, SpeciesId } from '../src/core/types.ts';
import { SANDBOX } from '../src/content/index.ts';
import { createSim } from '../src/sim/sim.ts';
import { arrangeReef } from '../src/sim/arrange-exhibit.ts';
import type { Seascape } from '../src/sim/reef.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { featuredRegion, type NatureSpecies } from '../src/content/regions.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { readPrintCode } from '../src/sim/blueprint-code.ts';
import { tryExhibit, type ExhibitTrial } from '../src/sim/exhibit-trial.ts';
import { createView } from '../src/render/view.ts';
import { materials } from '../src/render/load-surfaces.ts';

const canvas=document.querySelector('canvas')!;
const view=createView(canvas);
const park=createSim({scenario:{...SANDBOX,setup:undefined},zooName:'Garden',allResearch:true,freeBuild:true,size:[56,56]});
let trial:ExhibitTrial, clock=0, subject=0;

export async function init(high:boolean){
  await materials(high);
  view.gl.debug.checkShaderErrors=true;
  view.quality(high?'high':'low');
  view.hold(0);
}
function size(w:number,h:number) {
  canvas.style.width=w+'px';
  canvas.style.height=h+'px';
  view.resize();
}
function to(tick:number) {
  if(tick<clock)throw Error('Reopen the habitat to rewind.');
  while(clock<tick){trial.step();clock++;}
}
export function open({species,action,start,close,light,orbit=[0,0,1],width,height,code,scape,animal=0,nature=false}:{
  species:SpeciesId;action:string;start:number;close:boolean;light:LightId;orbit:number[];width:number;height:number;code?:string;scape?:Seascape;animal?:number;nature?:boolean;
}){
  const p=nature&&featuredRegion(species)?naturePlan(park,species as NatureSpecies):newEnclosure(park,species);
  let print=code?readPrintCode(code):habitatPrint(park,p)!.print;
  if(scape&&!code){
    const result=arrangeReef(park,p,habitatPrint(park,p)!,scape);
    if(typeof result==='string')throw Error(result);
    print=result.layout.print;
  }
  if(typeof print==='string')throw Error(print);
  const result=tryExhibit(park,print);
  if(typeof result==='string')throw Error(result);
  trial=result;
  subject=animal;
  const a=trial.sim.state.animals[subject];
  if(!a||a.species!==species)throw Error('Check the resident for '+species);
  clock=0;
  const why=action==='feed'?trial.feed():action?trial.perform(a.id,action):'';
  if(why)throw Error(why);
  to(Math.max(0,start-7));
  size(224,144);
  const {x,y,side}=trial.center;
  view.setSim(trial.sim,{x,y,span:side*.96});
  view.light(light,true);
  if(close)view.follow(action==='diver'?{type:'staff',id:trial.sim.state.staff[0].id}:{type:'animal',id:a.id},true);
  // Let the renderer finish the close mesh and settle the lens on the animal.
  for(let i=0;i<11;i++){
    if(i===3&&close){
      view.orbit(orbit[0],orbit[1]);
      view.zoomBy(orbit[2]??1);
    }
    if(i>=5&&clock<start-1)to(clock+1);
    view.frame(.1,1,false);
  }
  size(width,height);
}
export function frame(tick:number,light?:LightId){
  // For a short sequence, keep the intermediate footfalls, hands and
  // camera turns even on ticks where no picture is being saved.
  // After a long gap, ease into the new activity before posing for
  // the camera. This prevents a walking footfall carrying into a meal.
  const gap=tick-clock>10, w=canvas.clientWidth, h=canvas.clientHeight;
  if(gap){size(224,144);to(tick-10);}
  while(tick-clock>1){
    to(clock+1);
    view.frame(.1,1,false);
  }
  if(gap)size(w,h);
  const dt=Math.min(.1,(tick-clock)*.1);
  to(tick);
  if(light)view.light(light,true);
  view.frame(dt,1,false);
  // Resizing from the small warm-up view may itself request a more
  // detailed drawing. Let the same per-frame mesh budget finish it.
  for(let i=0;view.herdDetail()==='pending';i++){
    if(i>=100)throw Error('Animal detail failed to settle');
    view.frame(0,1,false);
  }
  const a=trial.sim.state.animals[subject], image=canvas.toDataURL('image/webp',.96);
  return {tick,detail:view.herdDetail(),act:a.act,plan:a.plan,x:a.x,y:a.y,z:a.z,heading:a.heading,image};
}
