import type { Dabbling } from '../core/waterfowl.ts';
import type { Joints } from './animals-motion.ts';

export type PondPose=Dabbling&{
  /** Model heights. The surface rises on the body as it dives. */
  line:number;depth:number;
};
/** Distance below normal flotation in world units. Keep room for the
 * hood of a merganser as its head turns to come back up. */
export function pondDrop(under:number,scale:number,available:number,line:number){
  return under*Math.max(0,Math.min(scale*.791,available-.015)-line);
}
const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
const clamp=(a:number)=>Math.max(0,Math.min(1,a));

/** Bend at the base of the neck and the nape so the tip of the bill
 * reaches the water. A long neck can dip on a level body. A short one
 * needs the tail to come up, the feet kicking against the rotation. */
export function pondPose(j:Joints,p:PondPose){
  const {reach,tip,scoop,nibble,under,swallow,depth,line,meal}=p;
  if(reach<=0&&swallow<=0)return;
  const r=j.rig,h=r.head,[n,m]=r.neck;
  if(h<0||n===undefined||m===undefined)return;
  const body=r.parts[0].at,base=r.parts[n].at,knee=r.parts[m].at,head=r.parts[h].at;
  const skim=meal==='sift',dive=meal==='dive';
  const deep=clamp(depth/.64);
  const pitch=-.061*reach-.975*tip*(.33+.67*deep)-.183*under+.081*swallow;
  j.rz[0]=mix(j.rz[0],pitch,Math.max(reach,Math.abs(tip),swallow));
  j.oy[0]+=.111*Math.max(0,tip)+.018*nibble;
  j.rx[0]+=.063*scoop;
  j.rz[j.at('tail')]-=.253*Math.max(0,tip);
  // The angle of the bill is independent of the direction of the neck.
  // A shoveler sweeps with the broad surface nearly flat.
  const low=skim?.115:dive?.91-.49*under:meal==='tip'?.86:.685;
  const tilt=-low+.065*(nibble-.5);
  const water=Math.min(Math.max(.008,depth-.09),skim?.033:dive?.58+.37*under:meal==='tip'?.52:.346);
  const angle=j.rz[0],sn=Math.sin(angle),cs=Math.cos(angle);
  const y=body[1]+j.oy[0]+(base[0]-body[0])*sn+(base[1]-body[1])*cs;
  const bill=(r.muzzle[0]-head[0])*Math.sin(tilt)+(r.muzzle[1]-head[1])*Math.cos(tilt);
  const goal=line-water+.018*nibble;
  const share=r.w(0);
  function at(k:number){
    const a=angle-share*k,b=angle-k;
    return y+(knee[0]-base[0])*Math.sin(a)+(knee[1]-base[1])*Math.cos(a)+
      (head[0]-knee[0])*Math.sin(b)+(head[1]-knee[1])*Math.cos(b)+bill;
  }
  let lo=-.8,hi=Math.min(2.88,2.91+angle);
  for(let i=0;i<11;i++){
    const k=(lo+hi)*.5;
    if(at(k)>goal)lo=k;else hi=k;
  }
  const k=(lo+hi)*.5;
  j.rz[n]=mix(j.rz[n],-share*k,reach)+.182*swallow;
  j.rz[m]=mix(j.rz[m],-(1-share)*k,reach);
  j.rz[h]=mix(j.rz[h],tilt-angle+k,reach)+.212*swallow;
  j.ry[n]=mix(j.ry[n],0,reach)+scoop*(skim?.334:.09);
  j.ry[m]*=1-reach;j.ry[h]=mix(j.ry[h],0,reach)+scoop*(skim?.169:.054);
  const jaw=j.at('jaw');
  if(jaw>=0)j.rz[jaw]-=.096*nibble+.067*swallow+.08*p.grip;
}
