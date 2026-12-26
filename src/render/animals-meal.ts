import * as THREE from 'three';
import { modelMaterial } from './kit.ts';
import { morsel } from './models-rations.ts';
import { rationFor, type Ration } from '../content/rations.ts';
import type { SpeciesId } from '../core/types.ts';
import { clamp } from '../core/grid.ts';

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
export type Meal = ReturnType<typeof mealAt>;

/** Small food props follow the actual jaws, hand or trunk joint.
 * At most one draw call per food, even with a whole herd chewing. */
export class Mouthfuls{
  private batches=new Map<Ration,THREE.InstancedMesh>();
  private mat=modelMaterial();
  private pose=new THREE.Object3D();
  private cane=new THREE.Vector3();
  constructor(private scene:THREE.Scene){}
  begin(){
    for(const m of this.batches.values())m.count=0;
  }
  show(id:SpeciesId,meal:Meal,where:THREE.Vector3,heading:number,size:number,hand:boolean){
    const what=rationFor(id);
    const amount=meal.grip*(1-meal.swallow);
    if(amount<.025||what==='nectar')return;
    let m=this.batches.get(what);
    if(!m){
      m=new THREE.InstancedMesh(morsel(what),this.mat,192);
      m.frustumCulled=false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.count=0;
      this.scene.add(m);
      this.batches.set(what,m);
    }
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
