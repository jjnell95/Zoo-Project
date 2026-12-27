import * as THREE from 'three';
import { angDiff, clamp, vertexLevel } from '../core/grid.ts';
import { doorway, GNAW, ROOF_STICKS, WEAVE } from '../core/lodge.ts';
import { LEVEL_H, type Animal, type Building, type World } from '../core/types.ts';
import { Kit } from './kit.ts';
import { rod, type V3 } from './models-util.ts';

/** The origin of the fork is where the incisors meet. */
export function twig(){
  const k=new Kit();
  k.tube([[-.012,.048,-.438],[.01,.006,-.157],[0,0,0],[.017,-.013,.137],[-.006,.037,.328],[-.021,.068,.51]],
    [.028,.026,.023,.023,.018,.009],'#8D5428',{seg:7});
  k.add(rod([-.012,.048,-.442],[-.012,.047,-.411],.023,7),'#FFDB93');
  k.add(rod([.016,.009,-.17],[.004,.075,-.31],.014,5,.006),'#A5763C');
  k.add(rod([.017,-.013,.13],[.123,.162,.366],.013,5,.006),'#7B4D2D');
  k.add(rod([-.006,.039,.324],[-.046,.177,.406],.009,5,.003),'#916433');
  const leaf=(p:V3,x:number,y:number,z:number,tint:string)=>{
    const end:V3=[p[0]+x,p[1]+y,p[2]+z];
    const mid=(dx:number,dy:number):V3=>[p[0]+x*.51+dx,p[1]+y*.51+dy,p[2]+z*.51];
    k.sheet([[p,mid(-.022,-.003),end,mid(0,.011)],[p,mid(0,.011),end,mid(.022,.012)]],tint);
  };
  leaf([.121,.16,.359],.063,-.039,.159,'#ABC14D');
  leaf([.121,.16,.359],-.016,.05,.124,'#819D36');
  leaf([-.046,.177,.406],-.048,-.038,.167,'#B1C551');
  leaf([-.042,.159,.398],.003,.056,-.113,'#7FAD38');
  leaf([-.021,.068,.51],-.041,-.081,.133,'#769335');
  leaf([.004,.075,-.31],-.063,.013,-.14,'#95B337');
  return k.build();
}

const ease=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export function lodgeMotion(a:Animal,left:number){
  const g=a.gather;
  if(!g||a.plan!=='sticks'||g.stage==='seek')return;
  const gnaw=g.stage==='gnaw',weave=g.stage==='weave';
  const t=gnaw?GNAW-left:weave?WEAVE-left:0;
  const cut=gnaw?ease(t/9)*(1-ease((t-37)/12)):0;
  const bite=cut*Math.sin(t*1.015);
  const push=weave?ease((t-3)/11)*(1-ease((t-20)/10)):0;
  const grip=gnaw?ease((t-29)/9)*(g.lodge?1:ease(left/9)):1;
  const release=weave?ease((t-15)/12):0;
  return {cut,bite,push,grip,release};
}
export type TwigPose=NonNullable<ReturnType<typeof lodgeMotion>>;

export function plinth(w:World,b:Building){
  let high=0;
  for(let j=0;j<=2;j++)for(let i=0;i<=2;i++)high=Math.max(high,vertexLevel(w,b.x+i,b.y+j));
  return high*LEVEL_H;
}

/** Weave across the upper lip. Later deliveries replace the oldest
 * branch, keeping a bounded number of visible twigs on each roof. */
export function onRoof(b:Building,high:number,n:number){
  const slot=n%ROOF_STICKS,side=slot%2?1:-1;
  const out=.864-.041*Math.floor(slot/2),offset=side*(.135-.015*(slot%3));
  const p=doorway(b,offset,out-1);
  return {x:p.x,y:high+.937-.497*out*out-.328*offset*offset,z:p.y,
    yaw:Math.PI*.5*(1-b.rot)+side*(.081+.17*Math.sin(5*slot)),tilt:side*(.128+.073*Math.cos(slot*7)),scale:.823+.074*Math.sin(7*slot)};
}

export function twigAt(p:THREE.Object3D,where:THREE.Vector3,heading:number,length:number,t:number,c:TwigPose,b:Building|undefined,w:World){
  const h=-heading+.072*Math.sin(t*.35)+.28*c.cut;
  const q=c.release&&b?onRoof(b,plinth(w,b),b.sticks??0):undefined;
  const s=clamp(length,.48,1.06)*c.grip;
  const tilt=.057*Math.sin(t*.462)+.29*c.cut;
  p.position.copy(where);
  if(q){
    p.position.x+=(q.x-where.x)*c.release;
    p.position.y+=(q.y-where.y)*c.release+.031*Math.sin(c.release*Math.PI);
    p.position.z+=(q.z-where.z)*c.release;
  }
  p.rotation.set(q?tilt+(q.tilt-tilt)*c.release:tilt,q?h+angDiff(h,q.yaw)*c.release:h,.013*(1-c.release),'YXZ');
  p.scale.setScalar(q?s+(q.scale-s)*c.release:s);
}
