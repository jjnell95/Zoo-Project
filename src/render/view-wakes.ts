import * as THREE from 'three';
import { groundY } from '../core/grid.ts';
import type { World } from '../core/types.ts';
import { WATER_DROP } from './view-relief.ts';

const MAX_BOWS = 4;

/** A continuous meniscus and bow wave meet the animal while the older
 * crests travel away as independent rings (animals-splash.ts). Share the
 * interpolated pose and clock with the close animal mesh, even on pause. */
export class PondWakes {
  readonly u = {
    uSwimmers: {value:0},
    uBody: {value:Array.from({length:MAX_BOWS},()=>new THREE.Vector4())},
    uStroke: {value:Array.from({length:MAX_BOWS},()=>new THREE.Vector4())},
  };
  clear(){this.u.uSwimmers.value=0;}
  get full(){return this.u.uSwimmers.value===MAX_BOWS;}
  add(w:World,x:number,z:number,heading:number,long:number,time:number,speed:number,dive:number) {
    if(this.full||dive>=.36||long<.075)return;
    const i=this.u.uSwimmers.value++, level=groundY(w,x,z)-WATER_DROP;
    this.u.uBody.value[i].set(x,z,Math.cos(heading),Math.sin(heading));
    this.u.uStroke.value[i].set(1/long,level,time,(1-dive/.36)*Math.min(1,.27+.93*speed));
  }
}

export const GLSL_BOW_PARS = /* glsl */`
uniform int uSwimmers;
uniform vec4 uBody[${MAX_BOWS}];
uniform vec4 uStroke[${MAX_BOWS}];
`;

// In body lengths. Contour the bow with an ellipse and let the sides
// fan out toward the stern. Leave the centre of the wake relatively calm.
// In a stepped landscape only a pond at the animal's height may respond.
export const GLSL_BOW = /* glsl */`
float cleared=0.;
if(uSwimmers>0 && macro>.001 && c.wet>.43){
  float wakeLight=0.;
  for(int i=0;i<${MAX_BOWS};i++){
    if(i>=uSwimmers)break;
    vec4 pose=uBody[i], stroke=uStroke[i];
    if(abs(vWorld.y-stroke.y)>.08)continue;
    vec2 dp=(p-pose.xy)*stroke.x;
    if(dot(dp,dp)>1.9)continue;
    vec2 along=vec2(dot(dp,pose.zw),dot(dp,vec2(-pose.w,pose.z)));
    float astern=max(0.,-along.x);
    float beam=abs(along.y);
    float bow=length(vec2(max(0.,along.x-.16)*.63,beam))-.156-.34*astern;
    float mask=(1.-smoothstep(.51,1.23,astern)) * macro * smoothstep(.44,.65,c.wet);
    float pixel=clamp(fw*stroke.x,.002,.028);
    float age=stroke.z*5.1;
    float distanceToBow=bow+.008*sin(34.*along.x+age)+.02*(w2-.5);
    float lift=sin(distanceToBow*67.-age+1.84*w1);
    float fringe=1.-smoothstep(.0,.015+pixel,abs(distanceToBow+.012*lift));
    float fan=smoothstep(-.045,.04,bow)*(1.-smoothstep(.055,.347,bow));
    float chop=.24+.76*smoothstep(.18,.74,w3+.23*lift);
    float trails=smoothstep(.23,.95,lift)*fan;
    float power=mask*stroke.w;
    wakeLight+=power*(.32+.62*chop)*(.37*fringe+.18*trails-.079*fan);
    lean+=sign(along.y)*power*(.34*fringe+.19*fan*lift)*vec2(-pose.w,pose.z);
    cleared=max(cleared,mask*(1.-smoothstep(.0,.19,distanceToBow)));
  }
  col=mix(col,vec3(.056,.123,.106),cleared*.12);
  col+=vec3(.73,.92,1.)*wakeLight;
  opacity=max(opacity,clamp(.57+1.35*wakeLight,0.,.94));
}
`;
