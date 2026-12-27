import { Vector4 } from 'three';

// Only vegetation near the camera needs contact detail, and the material
// sees a fixed, small set of influences regardless of the size of the zoo.
export const BENDS=9;
const uniforms=()=>Array.from({length:BENDS},()=>new Vector4());
export class PlantMotion {
  readonly u={
    uTouchCount:{value:0},
    uTouchArea:{value:new Vector4()},
    uTouch:{value:uniforms()},
    uPress:{value:uniforms()},
  };
  private previous=-1;
  private last=new Vector4();
  private drift=new Vector4();
  private age=1;
  private scale=0;
  get full(){return this.u.uTouchCount.value>=BENDS;}
  begin(pixels:number) {
    this.scale=Math.min(1,Math.max(0,(pixels-45)/40));
    this.u.uTouchCount.value=0;
    this.u.uTouchArea.value.set(1e4,1e4,-1e4,-1e4);
    if(!this.scale)this.previous=-1;
    return this.scale>0;
  }
  push(x:number,y:number,z:number,r:number,height:number,dx:number,dz:number,strength:number) {
    if(this.full||r<=0||height<=0||strength<=0||!this.scale)return;
    const i=this.u.uTouchCount.value++;
    this.u.uTouch.value[i].set(x,y,z,r);
    this.u.uPress.value[i].set(dx,r/height,dz,strength*this.scale);
    const b=this.u.uTouchArea.value;
    b.x=Math.min(b.x,x-r);b.y=Math.min(b.y,z-r);b.z=Math.max(b.z,x+r);b.w=Math.max(b.w,z+r);
  }
  // Follow the plant tips back upright after the animal has passed. One
  // footprint is kept in world space so it follows a real turn or stop.
  trail(id:number,dt:number) {
    if(!this.u.uTouchCount.value)return;
    const first=this.u.uTouch.value[0],motion=this.u.uPress.value[0],p=this.last;
    const distance=Math.hypot(first.x-p.x,first.z-p.z);
    this.age+=dt;
    if(this.previous!==id||distance>first.w*2.3||Math.abs(p.y-first.y)>first.w*2){
      this.previous=id;
      p.copy(first);this.drift.copy(motion);this.age=1;
      return;
    }
    if(distance>p.w*.62){
      p.lerp(first,Math.max(.1,1-.55*first.w/distance));
      this.drift.copy(motion);this.age=0;
    }
    if(this.age<.64){
      const f=(1-this.age/.64)**2;
      this.push(p.x,p.y,p.z,p.w,p.w/this.drift.y,this.drift.x,this.drift.z,.63*f);
    }
  }
}

/** Horizontal deflection increases with immersion in a plant. The base
 * stays anchored. The same falloff is used on the frond and its shadow. */
export const CONTACT_PARS=/* glsl */`
uniform int uTouchCount;
uniform vec4 uTouchArea;
uniform vec4 uTouch[${BENDS}];
uniform vec4 uPress[${BENDS}];
vec3 brushPast(vec3 p){
  if(uTouchCount==0 || p.x<uTouchArea.x || p.z<uTouchArea.y || p.x>uTouchArea.z || p.z>uTouchArea.w) return vec3(0.);
  vec3 push=vec3(0.);
  for(int i=0;i<uTouchCount;i++){
    vec4 ball=uTouch[i];
    vec3 v=(p-ball.xyz)/ball.w;
    if(abs(v.x)>1.||abs(v.z)>1.)continue;
    vec4 dir=uPress[i];
    v.y*=dir.y;
    float k=1.-dot(v,v);
    if(k>0.){
      vec2 lean=.77*v.xz*inversesqrt(.084+dot(v.xz,v.xz))+.47*dir.xz;
      push+=vec3(lean.x,-.57,lean.y)*(k*k*dir.w);
    }
  }
  return push*inversesqrt(max(1.,dot(push,push)));
}
`;
