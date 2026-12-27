import type { ClamMeal } from '../core/clams.ts';
import { smallPrey, clamValve, siphon, disturbedSand } from './animals-prey.ts';
import { hidingEdge } from '../sim/bottom-hunt.ts';
import type { Ambush } from '../core/bottom-hunt.ts';
import { reefLip } from '../sim/reef-life.ts';
import { reefGreens, type ReefMotion } from '../core/reef-life.ts';
import type { V3 } from './models-util.ts';
import { onRoof, plinth, twig, twigAt, type TwigPose } from './animals-lodge.ts';
import { ROOF_STICKS } from '../core/lodge.ts';
import { fruitShape, windfall } from './animals-fruit.ts';
import * as THREE from 'three';
import { Kit, modelMaterial } from './kit.ts';
import { morsel } from './models-rations.ts';
import { rationFor } from '../content/rations.ts';
import { LEVEL_H, type Building, type Prop, type SpeciesId, type World } from '../core/types.ts';
import type { Tray } from '../sim/meals.ts';
import { clamp } from '../core/grid.ts';

/** The dish fits in one tile. Match the tangent of its bilinear surface.
 * On a saddle, lift the base just enough for the high corners of the rim.
 * Food and feeding poses use this same surface, including on painted hills. */
export function traySurface(w:World,{x,y,scale}: Pick<Tray,'x'|'y'|'scale'>){
  const col=Math.floor(x),row=Math.floor(y),r=w.w+1,i=row*r+col,h=w.heights;
  const u=x-col,v=y-row, dx=h[i+1]-h[i],dy=h[i+r]-h[i],bend=h[i+r+1]-h[i+r]-dx;
  const sx=(dx+bend*v)*LEVEL_H, sz=(dy+bend*u)*LEVEL_H;
  const lift=Math.abs(bend)*LEVEL_H*.5*(.282*scale)**2;
  return {sx,sz,z:(h[i]+u*dx+v*dy+u*v*bend)*LEVEL_H+lift};
}

/** Project the food into the tilted frame of the animal. A root which
 * already leans downhill must not lower the nose by the same amount again. */
export function biteHeight(w:World,tray:Pick<Tray,'x'|'y'|'scale'>,root:Float32Array,scale:number){
  const {sx,sz,z}=traySurface(w,tray);
  const bite=.107*tray.scale/Math.sqrt(1+sx*sx+sz*sz);
  return ((tray.x-bite*sx-root[3])*root[1]+(z+bite-root[7])*root[5]+
    (tray.y-bite*sz-root[11])*root[9])/(scale*scale);
}

function ease(v:number){
  const t=clamp(v,0,1);
  return t*t*(3-2*t);
}

/** Feeding lasts 45–80 ticks. A bite at the end of each visit, after
 * the animal has had time to turn, nose through the food and settle. */
export function mealAt(left:number,height:number,aim=0){
  const grip=ease((35-left)/5);
  const lift=ease((32-left)/14);
  const swallow=ease((13-left)/9);
  const ready=ease((1.03-Math.abs(aim))/.86);
  return {left,height,grip:grip*ready,lift,ready,swallow};
}
export type Meal = ReturnType<typeof mealAt>&{pickup?:number};

/** Let the swimmer coast the last inches into the bite. At this point
 * the head has already turned, and the snout distance reflects the real
 * size of this individual. Only a small correction is safe beside rocks.
 * Move the whole body by the same amount as the measured bite point. */
export function settleBite(root:Float32Array,point:THREE.Vector3,c:ReefMotion,food:Prop,heading:number,height:number){
  const edge=reefLip(food);
  const dx=food.x-Math.cos(heading)*edge-point.x,dy=height-point.y,dz=food.y-Math.sin(heading)*edge-point.z;
  const dist=Math.hypot(dx,dy,dz);
  const k=ease(c.reach)*c.engage*(1-ease((dist-.16)/.18));
  root[3]+=dx*k;root[7]+=dy*k;root[11]+=dz*k;
  point.x+=dx*k;point.y+=dy*k;point.z+=dz*k;
}

/** A few short blades anchored between the lips. The split folds into
 * a U as it would in a current. Kept in one mesh per type of algae. */
function clipping(kind:NonNullable<ReturnType<typeof reefGreens>>){
  const k=new Kit(),n=kind==='blade'?6:4;
  const colors=kind==='red'?['#B4454E','#CF6366','#943348']:kind==='algae'?
    ['#81B949','#5A9C4A','#A5CE62']:['#91C255','#74AA4B','#B6D86C'];
  for(let i=0;i<n;i++){
    const a=i*2.39996,d=.08+.105*Math.sin(a),s=Math.cos(a),h=.122+.054*(i%3);
    function point(t:number,edge:number):V3{
      const w=edge*(kind==='blade'?.011:.024)*(.93-.64*t**4);
      return [t*d+w*s+.058*Math.sin(Math.PI*t),
        -h*t+.075*t*t+.02*Math.sin(t*5+a)*t,s*(.009+t*.108)-w*Math.sin(a)];
    }
    for(let j=0;j<5;j++){
      const t=j/5,u=(j+1)/5;
      k.sheet([[point(t,-1),point(u,-1),point(u,1),point(t,1)]],colors[i%3]);
    }
  }
  return k.build();
}

/** Small food props follow the actual jaws, hand or trunk joint.
 * At most one draw call per food, even with a whole herd chewing. */
export class Mouthfuls{
  private batches=new Map<string,THREE.InstancedMesh>();
  private mat=modelMaterial();
  private pose=new THREE.Object3D();
  private cane=new THREE.Vector3();
  constructor(private scene:THREE.Scene){}
  begin(){
    for(const m of this.batches.values())m.count=0;
  }
  private batch(key:string,produce:()=>THREE.BufferGeometry){
    let m=this.batches.get(key);
    if(!m){
      m=new THREE.InstancedMesh(produce(),this.mat,192);
      m.frustumCulled=false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.count=0;
      this.scene.add(m);
      this.batches.set(key,m);
    }
    return m;
  }
  private branch(){
    const m=this.batch('branch',twig);
    if(m.count>=m.instanceMatrix.count)return;
    this.pose.updateMatrix();
    m.setMatrixAt(m.count++,this.pose.matrix);
  }
  lodge(b:Building,w:World){
    const sticks=b.sticks??0,high=plinth(w,b),p=this.pose;
    for(let i=Math.min(sticks,ROOF_STICKS);i>0;i--){
      const q=onRoof(b,high,sticks-i);
      p.position.set(q.x,q.y,q.z);
      p.scale.setScalar(q.scale);
      p.rotation.set(q.tilt,q.yaw,0,'YXZ');
      this.branch();
    }
  }
  sticks(tip:THREE.Vector3,heading:number,length:number,t:number,c:TwigPose,b:Building|undefined,w:World){
    if(c.grip<.01)return;
    twigAt(this.pose,tip,heading,length,t,c,b,w);
    this.branch();
  }
  graze(tip:THREE.Vector3,angle:number,length:number,c:ReefMotion,source:Prop){
    // Close the mouth on the downstroke. Draw the cut ends back in
    // before the next dip. Do not make an extra bite while swimming off.
    const q=c.cycle-Math.floor(c.cycle);
    const take=ease(q/.105)*c.engage*(1-ease((q-.211)/.446));
    if(c.cycle<1||take<.006)return;
    const leaf=reefGreens(source.def);
    if(!leaf)return;
    const m=this.batch(leaf,()=>clipping(leaf));
    if(m.count>=m.instanceMatrix.count)return;
    const p=this.pose;
    p.position.copy(tip);
    p.rotation.set(.29*Math.sin(c.cycle*3.6),-angle+.169*Math.sin(c.cycle*4.8),-.216+.356*q,'YXZ');
    p.scale.setScalar(clamp(length*.638,.183,1.08)*take);
    p.updateMatrix();m.setMatrixAt(m.count++,p.matrix);
  }
  clam(mouth:THREE.Vector3,x:number,y:number,z:number,angle:number,scale:number,q:ClamMeal){
    const p=this.pose,c=Math.cos(angle),h=Math.sin(angle);
    const size=clamp(scale*1.49,.55,1.2);
    if(q.shell>.005){
      const k=q.shell*size,open=.58+.87*q.take;
      const m=this.batch('clam',clamValve);
      for(const side of [-1,1]){
        if(m.count>=m.instanceMatrix.count)break;
        p.position.set(x-.026*c,y+.019*k,z-.026*h);
        p.rotation.set(side*open,-angle,Math.PI*.49,'YZX');
        p.scale.setScalar(k);
        p.updateMatrix();m.setMatrixAt(m.count++,p.matrix);
      }
      const flesh=k*(1-q.take);
      if(flesh>.008){
        const meat=this.batch('mantle',siphon);
        if(meat.count<meat.instanceMatrix.count){
          p.position.set(x,y+.029*k,z).lerp(mouth,q.draw);
          p.rotation.set(0,-angle,.19,'YXZ');p.scale.set(flesh,flesh*(1+q.draw),flesh);
          p.updateMatrix();meat.setMatrixAt(meat.count++,p.matrix);
        }
      }
    }
    // Reconstruct each plume directly from simulation time. Pausing,
    // scrubbing through a save or moving the camera has no effect on it.
    if(q.t<24||q.t>64)return;
    const silt=this.batch('silt',disturbedSand);
    for(const at of [24,35,46]){
      for(let i=0;i<10;i++){
        const t=(q.t-at-(i%4)*.79)/14;
        if(t<=0||t>=1||silt.count>=silt.instanceMatrix.count)continue;
        const a=(i%2?-1:1)*(.41+i*.17)+angle+Math.sin(at)*.46;
        const r=(.083+(.29+.066*Math.cos(9*i))*(2-t)*t)*size;
        const lift=(.044+.121*Math.sin(Math.PI*t)*(.72-.28*Math.cos(i*1.7)))*size;
        const k=Math.sin(Math.PI*t)**.55*size;
        p.position.set(x+r*Math.cos(a),y+lift,z+r*Math.sin(a));
        p.rotation.set(t*4,a,t*3,'YXZ');p.scale.set(k*1.29,k,k);
        p.updateMatrix();silt.setMatrixAt(silt.count++,p.matrix);
      }
    }
  }
  prey(mouth:THREE.Vector3,floor:number,heading:number,length:number,a:Ambush,food:Prop){
    const m=this.batch(a.kind,()=>smallPrey(a.kind));
    if(m.count>=m.instanceMatrix.count)return;
    const crab=a.kind==='crab',t=a.t,c=Math.cos(heading),s=Math.sin(heading);
    const size=clamp(length*(crab?1.35:1.62),.54,1.34);
    const out=hidingEdge(food)-.059*(1-a.approach);
    const side=.079*a.sideways*size;
    const rise=crab?.009+.003*(1-a.close)*Math.sin(2.7*t):.058+.015*Math.sin(.64*t);
    const x=food.x-out*c-side*s,z=food.y-out*s+side*c;
    const p=this.pose;
    p.position.set(x,floor+rise,z).lerp(mouth,a.take);
    p.rotation.set(.08*Math.sin(2.4*t),Math.PI-heading+.46*a.sideways,
      crab?.23*a.take:.27*Math.sin(t*1.35)*(1-a.take)-.09*a.take,'YXZ');
    p.scale.setScalar(size*a.visible);
    p.updateMatrix();m.setMatrixAt(m.count++,p.matrix);
  }
  reeds(tip:THREE.Vector3,angle:number,length:number,t:number,grip:number){
    const m=this.batch('greens',()=>morsel('greens'));
    if(m.count>=m.instanceMatrix.count)return;
    const p=this.pose;
    p.position.copy(tip);
    p.rotation.set(.46+.09*Math.sin(t*.74),-angle+.139,-.513,'YXZ');
    p.scale.setScalar(clamp(length*.597,.297,.574)*grip);
    p.updateMatrix();m.setMatrixAt(m.count++,p.matrix);
  }
  fruit(w:World,plant:Prop,x:number,z:number,meal:Meal,where:THREE.Vector3,heading:number,size:number,hand:boolean){
    const f=windfall(w,plant,x,z,meal.left,size);
    const radius=f.radius*f.amount*(1-meal.swallow);
    if(radius<.002)return;
    const m=this.batch('fruit:'+plant.def,()=>fruitShape(plant.def));
    if(m.count>=m.instanceMatrix.count)return;
    // Take hold after the fall. From here the meal follows a joint.
    const reach=meal.grip;
    const pose=this.pose;
    pose.scale.setScalar(radius);
    pose.rotation.set(hand?.694*reach:0,-heading+.16,f.turn*(1-reach)-.193*reach,'YXZ');
    pose.position.set(f.x,f.y,f.z).lerp(where,reach);
    pose.updateMatrix();
    m.setMatrixAt(m.count++,pose.matrix);
  }
  show(id:SpeciesId,meal:Meal,where:THREE.Vector3,heading:number,size:number,hand:boolean){
    const what=rationFor(id);
    const amount=meal.grip*(1-meal.swallow);
    if(amount<.025||what==='nectar')return;
    const m=this.batch(what,()=>morsel(what));
    if(m.count>=m.instanceMatrix.count)return;
    // Scale for a muzzle. Two paws can hold a much longer bamboo cane.
    const scale=clamp(size*.79,.24,1.57)*amount;
    const pose=this.pose;
    pose.rotation.set(hand?.8:.12*Math.sin(meal.left*.42),-heading+.13,.23,'YXZ');
    pose.position.copy(where);
    if(what==='bamboo'&&hand){
      // The lower paw holds the near end of the cane under the chin,
      // the other hand guides the tip. Only the short end crosses the
      // lip. Feed more cane through as the last bite is swallowed.
      const len=scale*1.782;
      pose.rotation.set(1.385,-heading+.829,0,'YXZ');
      this.cane.set(0,0,1).applyQuaternion(pose.quaternion);
      pose.position.addScaledVector(this.cane,len*(.11-.058*meal.swallow));
      pose.scale.set(scale,scale,len);
    }else pose.scale.set(scale,scale,scale*(hand&&(what==='gum'||what==='browse')?1.81:1));
    pose.updateMatrix();
    m.setMatrixAt(m.count++,pose.matrix);
  }
  flush(){
    for(const m of this.batches.values()){
      m.visible=m.count>0;
      if(m.count)m.instanceMatrix.needsUpdate=true;
    }
  }
  dispose(){
    for(const m of this.batches.values()){this.scene.remove(m);m.geometry.dispose();m.dispose();}
    this.batches.clear();
    this.mat.dispose();
  }
}
