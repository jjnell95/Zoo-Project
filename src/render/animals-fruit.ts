import { PROPS } from '../content/props.ts';
import { crops } from '../core/orchard.ts';
import { clamp, groundY, lerp } from '../core/grid.ts';
import type { Prop, PropId, World } from '../core/types.ts';
import { Kit } from './kit.ts';
import { egg } from './models-parts.ts';
import { blade, pipe, rod } from './models-util.ts';

/** Unit fruit, with the centre at the bite. A berry mouthful is a
 * cluster. The pale flesh of a tsamma melon is exposed after it splits. */
export function fruitShape(id:PropId){
  const k=new Kit(),{kind,color}=crops[id]!;
  if(kind==='berry'){
    for(let i=0;i<5;i++){
      const a=i*2.4,x=.51*Math.cos(a),z=.51*Math.sin(a),y=(i-2)*.284;
      egg(k,[x,y,z],.468,color,[0,0,0],7,4);
      egg(k,[x+.17,y+.375,z-.047],.089,'#553631',[0,0,0],5,2);
    }
  }else if(kind==='pods'){
    for(const sign of [-1,1]){
      k.add(pipe([[-.037,0,-1.52],[.24*sign,.21,-.83],[.34*sign,.109,.29],[.28*sign,-.17,1.16],[0,-.32,1.46]],
        [.081,.196,.213,.196,.04],7),color);
    }
  }else if(kind==='melon'){
    egg(k,[0,0,0],[1,.81,1.04],color);
    egg(k,[0,.256,.154],[.89,.686,.872],'#F7E5B2');
    egg(k,[0,.291,.211],[.867,.673,.855],'#E8CB7D');
    for(let j=0;j<6;j++){
      const a=j*1.047;
      egg(k,[.515*Math.cos(a),.808,.217+.384*Math.sin(a)],[.07,.042,.12],'#523421',[0,a,0],6,3);
    }
  }else{
    egg(k,[0,0,0],[1,id==='mango'?1.24:.894,.96],color);
    k.add(rod([0,.716,0],[.278,1.362,0],.089,6,.059),'#73452B');
    k.sheet(blade([.168,1.083,0],.43,1.01,.398,.31,.72,4,undefined,.28),'#648730');
    if(id==='persimmon')for(let i=0;i<4;i++)k.sheet(blade([0,.89,0],i*1.571,.67,.33,.14,.68,4),'#668034');
  }
  return k.build();
}

export function biteRadius(p:Prop,length:number){
  return clamp(crops[p.def]!.radius*p.scale,.019,Math.max(.023,length*.094));
}

/** Release, ballistic descent, a short bounce and roll. The last
 * part of the reach interpolates to a live muzzle or trunk joint. */
export function windfall(w:World,p:Prop,x:number,z:number,left:number,length:number){
  const crop=crops[p.def]!,plant=PROPS[p.def];
  const radius=biteRadius(p,length);
  const height=plant.height*p.scale*crop.fall;
  const elapsed=53-left;
  const stem=plant.kind==='tree'?.728:.64;
  const ox=lerp(p.x,x,stem),oz=lerp(p.y,z,stem);
  const start=groundY(w,ox,oz)+height,end=groundY(w,x,z)+radius;
  const drop=Math.max(0,start-end);
  // Time in tenths of a second. A tall crown takes longer to empty.
  const duration=Math.sqrt(drop/.019);
  const fall=clamp(elapsed/Math.max(duration,.1),0,1),bounce=clamp((elapsed-duration)/4,0,1);
  const progress=duration<.5?1:.69*fall+.31*bounce;
  const u=lerp(ox,x,progress),v=lerp(oz,z,progress);
  const floor=groundY(w,u,v)+radius;
  const hop=Math.min(drop*.09,.081)*4*bounce*(1-bounce);
  return {x:u,z:v,y:Math.max(floor,start-drop*fall*fall)+hop,
    radius,turn:progress*1.89,amount:clamp(elapsed/1.76,0,1)};
}
