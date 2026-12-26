import * as THREE from 'three';
import type { Building, World } from '../core/types.ts';
import type { Chase, Course } from '../core/lure.ts';
import { clamp, groundY, lerp } from '../core/grid.ts';
import { Kit, modelMaterial } from './kit.ts';

/** A padded knot and two halves of a trailing tassel. The split lets the
 * fabric stream behind the knot, then collapse around a paw. */
function fabric(){
  const head=new Kit(),tail=new Kit(),line=new Kit();
  const white='#fff2cb',red='#df302b',dark='#982728',yellow='#ffb828';
  head.ball(1,red,{s:[.104,.079,.086]});
  head.ball(1,dark,{s:[.101,.062,.071],p:[.031,-.021,0]});
  head.cyl(.073,.074,.026,white,{r:[0,0,-1.571],p:[.041,0,0],seg:12});
  head.cyl(.029,.046,.068,yellow,{r:[0,0,1.571],p:[-.084,0,0]});
  for(const sign of [-1,1]){
    const col=sign>0?red:yellow;
    tail.tube([[0,0,0],[.051,.024,.031*sign],[.115,.036,.072*sign],[.185,.054,.088*sign],[.244,.033,.105*sign]],
      [.029,.044,.04,.03,.003],col,{s:[1,.72,1]});
    tail.tube([[0,0,0],[.046,.044,.014*sign],[.109,.06,.034*sign],[.206,.04,.066*sign]],
      [.014,.028,.031,.005],sign>0?white:red);
  }
  tail.tube([[0,0,0],[.065,0,.005],[.16,.024,0],[.278,.011,-.011]],[.038,.043,.044,.007],white,{s:[1,.58,1]});
  line.cyl(.0085,.0085,1,'#ffbd4e',{seg:5});
  return [head.build(),tail.build(),line.build()];
}

const CAP=64,UP=new THREE.Vector3(0,1,0);
export class Lures {
  private mat=modelMaterial();
  private parts:THREE.InstancedMesh[];
  private count=0;
  private sections=0;
  private head=new THREE.Object3D();
  private tails=new THREE.Object3D();
  private cord=new THREE.Object3D();
  private to=new THREE.Vector3();
  constructor(private scene:THREE.Scene){
    this.parts=fabric().map((g,i)=>{
      const mesh=new THREE.InstancedMesh(g,this.mat,i===2?CAP*56:CAP);
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      return mesh;
    });
  }
  begin(){this.count=this.sections=0;}
  show(w:World,b:Building,course:Course,c:Chase,x:number,z:number,len:number,tip:THREE.Vector3){
    if(this.count>=CAP)return;
    const [u,v]=course,n=Math.hypot(u,v),dx=u/n,dz=v/n,ox=b.x+.5,oz=b.y+.5;
    const {t,ready,start,grab,age,paw,finish}=c;
    const scale=clamp(.194+.493*len,.49,.857);
    const wave=Math.sin(.81*t);
    const flutter=(.11+.21*ready+.68*start)*(1-grab);
    const twitch=flutter*(.61+.39*Math.cos(1.64*t));
    // During the sprint the animal can yield to a companion. Keep the
    // tassel on its course and ahead of the nose along that direction.
    const ahead=(x-ox)*dx+(z-oz)*dz;
    const rest=n-.926*len-.115-.115*ready-.038*wave;
    const run=ahead-1.06*len-.222+.072*wave;
    const distance=clamp(lerp(rest,run,start),.545,n-.377);
    const shift=.077*wave*flutter;
    let px=ox+dx*distance-dz*shift,pz=oz+dz*distance+dx*shift;
    // The line goes slack on a catch. Follow the lowered muzzle, then
    // retract the soft knot to the bumper as the animal lets go.
    const pull=.91*grab*(1-finish);
    px=lerp(lerp(px,tip.x,pull),ox+dx*.345,finish);
    pz=lerp(lerp(pz,tip.z,pull),oz+dz*.345,finish);
    const floor=groundY(w,px,pz);
    const py=floor+scale*(.085+.145*twitch+.021*Math.abs(Math.sin(age*.6))*paw);
    const {head,tails,cord,to}=this;
    head.position.set(px,py,pz);
    head.scale.setScalar(scale*(1-finish*.94));
    head.rotation.set(.097*wave,-Math.atan2(dz,dx)+.17*flutter*Math.sin(t),.203*wave*flutter,'YXZ');
    head.updateMatrix();
    tails.position.set(.06,0,0);
    tails.rotation.set(.15*wave,.45*Math.cos(t*.73)*flutter+.38*paw*Math.sin(age*.6),.076+flutter*(.11+.232*wave),'YXZ');
    tails.updateMatrix();
    tails.matrix.premultiply(head.matrix);
    this.parts[0].setMatrixAt(this.count,head.matrix);
    this.parts[1].setMatrixAt(this.count++,tails.matrix);

    // Trace the gold cord over the terrain. Only its two ends rise from
    // the turf. Sample at least three times per tile on the run.
    const length=Math.hypot(px-ox,pz-oz),steps=Math.min(56,Math.max(2,Math.ceil(length*3)));
    cord.position.set(ox,groundY(w,ox,oz)+.289,oz);
    for(let i=1;i<=steps;i++){
      const f=i/steps,tx=lerp(ox,px,f),tz=lerp(oz,pz,f);
      const lift=.041+.218*Math.max(0,1-length*f/.91)+.019*twitch;
      const ty=i===steps?py:groundY(w,tx,tz)+lift;
      to.set(tx,ty,tz).sub(cord.position);
      const l=to.length();
      cord.scale.set(1,l+.003,1);
      cord.quaternion.setFromUnitVectors(UP,to.normalize());
      cord.updateMatrix();
      this.parts[2].setMatrixAt(this.sections++,cord.matrix);
      cord.position.set(tx,ty,tz);
    }
  }
  flush(){
    this.parts.forEach((m,i)=>{
      m.count=i===2?this.sections:this.count;
      m.visible=!!m.count;
      if(m.visible)m.instanceMatrix.needsUpdate=true;
    });
  }
  dispose(){
    for(const m of this.parts){this.scene.remove(m);m.geometry.dispose();m.dispose();}
    this.mat.dispose();
  }
}
