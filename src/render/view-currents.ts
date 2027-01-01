import { depthAt } from '../core/tank-depth.ts';
import * as THREE from 'three';
import { type Building, type Sim } from '../core/types.ts';
import { clamp, groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import type { Culler } from './view-batch.ts';

// Only visible springs need a cloud. All their flecks and bubbles fit
// in one stream. Pausing the simulation freezes a bloom in place too.
const CAP=2048,TAU=2*Math.PI;
const vertexShader=/* glsl */`
attribute vec4 detail;
varying vec4 v;
void main(){
  v=detail;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_PointSize=detail.x;
}`;
const fragmentShader=/* glsl */`
varying vec4 v;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=length(p);
  if(d>1.) discard;
  vec3 tint;
  float mask;
  if(v.z>.5){
    float rim=1.-smoothstep(.08,.32,abs(d-.72));
    float point=1.-smoothstep(.08,.28,length(p+vec2(.32,.37)));
    tint=mix(vec3(.36,.75,.82),vec3(.95,1.,1.),rim*.69+point);
    mask=(.15+.52*rim+.89*point)*(1.-smoothstep(.81,1.,d));
  }else{
    tint=mix(vec3(.52,.78,.26),vec3(1.,.793,.412),v.w);
    mask=1.-smoothstep(.31,1.,length(vec2(p.x+p.y*(v.w-.5),p.y*1.23)));
  }
  gl_FragColor=vec4(tint,v.y*mask);
  #include <colorspace_fragment>
}`;
export class Currents{
  private positions=new THREE.BufferAttribute(new Float32Array(3*CAP),3).setUsage(THREE.DynamicDrawUsage);
  private detail=new THREE.BufferAttribute(new Float32Array(4*CAP),4).setUsage(THREE.DynamicDrawUsage);
  private points=new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position',this.positions).setAttribute('detail',this.detail),
    new THREE.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false}));
  private draws=new Map<number,{x:number;y:number;z:number;strength:number}>();
  constructor(private scene:THREE.Scene){
    this.points.frustumCulled=false;
    this.points.visible=false;
    scene.add(this.points);
  }
  /** The stream follows the actual mouth, including the top of a loop. */
  take(id:number,point:THREE.Vector3,strength:number){
    this.draws.set(id,{x:point.x,y:point.y,z:point.z,strength});
  }
  flush(sim:Sim,sites:readonly Building[],tick:number,dots:number,cull:Pick<Culler,'sees'>|null){
    const w=sim.state.world;
    let n=0;
    // The first frames of a zoo are drawn from a moment before tick zero.
    tick=Math.max(0,tick);
    if(dots>29)for(const b of sites){
      if(!b.open||b.condition<=0||n>=CAP)continue;
      const column=depthAt(sim,b.y*w.w+b.x);
      const x=b.x+.5,z=b.y+.5,y=groundY(w,x,z);
      if(cull&&!cull.sees(x,y+1,z,1.42))continue;
      const take=this.draws.get(b.id),bloom=b.def==='plankton_spring';
      const count=bloom?take?256:122:b.def==='current_jet'?46:33;
      const quality=clamp((dots-29)/136,0,1);
      for(let i=0;i<count*(.26+.74*quality)&&n<CAP;i++){
        const a=hash2(i,b.id),v=hash2(i,b.id,311),seed=hash2(i,b.id,684);
        const air=!bloom||i%11===0;
        const u=(v+tick*(air?.014:.005)*(1+a*.628))%1;
        const angle=TAU*(seed+u*(air?.61:.317)+.082*Math.sin(a*38.1+6.28*u));
        const width=(.035+Math.sqrt(u)*(.072+(air?.129:.685)*a))*(.91+.117*Math.sin(seed*13+u*8));
        let px=x+width*Math.cos(angle)+.123*u*Math.sin(.026*tick+b.id);
        let pz=z+width*Math.sin(angle)-.063*u;
        let py=y+.116+u*(column-.167),size=1;
        if(take&&!air){
          const dx=take.x-px,dy=take.y-py,dz=take.z-pz;
          const distance=Math.sqrt(dx*dx+dy*dy+dz*dz);
          const pull=take.strength*clamp(1-distance/.838,0,1);
          px+=dx*pull;py+=dy*pull;pz+=dz*pull;
          size*=1-pull*pull;
        }
        const alpha=clamp(Math.min(u,1-u)*8,0,1)*(.224+.676*quality)*(air?.86:take?.86:.63)*size;
        const radius=dots*(air?.012+.045*seed**2:.009+.013*a);
        this.positions.setXYZ(n,px,py,pz);
        this.detail.setXYZW(n++,clamp(radius*size,1,air?16:6),alpha,air?1:0,seed);
      }
    }
    this.draws.clear();
    this.points.visible=n>0;
    if(!n)return;
    this.points.geometry.setDrawRange(0,n);
    for(const attr of [this.positions,this.detail]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);
      attr.needsUpdate=true;
    }
  }
  dispose(){
    this.scene.remove(this.points);
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
