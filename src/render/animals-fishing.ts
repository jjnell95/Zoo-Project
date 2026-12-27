import * as THREE from 'three';
import { Kit, modelMaterial } from './kit.ts';
import type { Fishing } from '../core/fishing.ts';
import { clamp } from '../core/grid.ts';

/** Draw the same small silver fish in the shallows and in the bill.
 * Two shared meshes keep the tail free to beat while the body turns. */
function minnows(){
  const body=new Kit(),tail=new Kit();
  body.ball(1,'#C6DBD2',{p:[.035,0,0],s:[.384,.131,.098],detail:1});
  body.ball(1,'#45717C',{p:[.008,.057,0],s:[.333,.091,.085],detail:1});
  body.ball(1,'#F4E9CE',{p:[.086,-.048,0],s:[.292,.099,.084],detail:1});
  for(const side of [-1,1]){
    body.ball(.033,'#F9C970',{p:[.257,.033,.075*side],detail:0});
    body.ball(.021,'#0F2732',{p:[.263,.036,.099*side],detail:0});
    body.sheet([[[.104,.004,.086*side],[-.071,-.11,.167*side],[.035,-.072,.087*side]]],'#EB9953');
  }
  body.sheet([[[-.168,.083,0],[-.127,.22,0],[.058,.134,0]]],'#729FA2');
  tail.ball(1,'#8CAFAE',{p:[-.066,.006,0],s:[.098,.057,.045],detail:0});
  for(const side of [-1,1]){
    tail.sheet([[[-.064,.047*side,0],[-.313,.195*side,0],[-.228,0,0],[-.087,-.032*side,0]]],'#ED9747');
  }
  return [body.build(),tail.build()];
}

export class FishingPool{
  private mat=modelMaterial();
  private pieces:THREE.InstancedMesh[]=[];
  private length=0;
  private body=new THREE.Object3D();
  private tail=new THREE.Object3D();
  constructor(private scene:THREE.Scene){}
  begin(){this.length=0;}
  private put(x:number,y:number,z:number,angle:number,roll:number,size:number,beat:number){
    if(size<.007||this.length>=256)return;
    if(!this.pieces.length){
      this.pieces=minnows().map(g=>{
        const m=new THREE.InstancedMesh(g,this.mat,256);
        m.frustumCulled=false;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.scene.add(m);
        return m;
      });
    }
    const {body,tail}=this;
    body.position.set(x,y,z);
    body.rotation.set(.07*Math.sin(beat),-angle,roll,'YXZ');
    body.scale.setScalar(size);
    body.updateMatrix();
    tail.position.set(-.288,0,0);
    tail.rotation.y=.52*Math.sin(beat);
    tail.updateMatrix();
    tail.matrix.premultiply(body.matrix);
    this.pieces[0].setMatrixAt(this.length,body.matrix);
    this.pieces[1].setMatrixAt(this.length,tail.matrix);
    this.length++;
  }
  carry(tip:THREE.Vector3,angle:number,length:number,t:number,grip:number,throat:number){
    const span=clamp(length*.205,.073,.155);
    this.put(tip.x,tip.y,tip.z,angle+(1-throat)*1.492+.112*Math.sin(1.7*t),
      .157*Math.sin(t*1.17)-.42*throat,span*grip,t*1.84);
  }
  /** The little school scatters on the strike. Keep the swimming fish
   * on their water tile and the captured one attached to the jaw. */
  show(f:Fishing,x:number,y:number,z:number,angle:number,length:number,tip:THREE.Vector3){
    const {t,held,shoal,side}=f;
    const span=clamp(length*(f.bird?.23:.204),.145,.265);
    const cross=angle+side*Math.PI/2;
    const along=Math.cos(angle),across=Math.sin(angle);
    if(shoal>0)for(const sign of [-1,1]){
      const wheel=.082*t+1.83*sign,run=clamp((t-53)/9,0,1);
      const lateral=.185*sign+.095*Math.cos(wheel)+.127*run*sign;
      const fore=.191*Math.sin(wheel)+.058+run*.083;
      this.put(x+along*fore-across*lateral,y-.038,z+along*lateral+across*fore,
        angle+wheel-.28*sign,0,span*.74*shoal,t*1.6+sign);
    }
    const touch=clamp((t-53)/8,0,1),alive=clamp((t-11)/13,0,1)*(1-clamp((t-89)/8,0,1));
    if(!alive)return;
    const lateral=.228*side*Math.sin((t-57)*.116),fore=.068*Math.cos(.16*t);
    const px=x+along*fore-across*lateral,pz=z+along*lateral+across*fore;
    this.put(px+touch*(tip.x-px),y-.045+touch*(tip.y-y+.045),pz+touch*(tip.z-pz),
      cross+.124*Math.sin(1.39*t),held*(.22*Math.sin(.812*t)-.569*f.gulp),span*alive,t*1.31);
  }
  flush(){
    for(const m of this.pieces){
      m.count=this.length;
      m.visible=this.length>0;
      if(this.length)m.instanceMatrix.needsUpdate=true;
    }
  }
  dispose(){
    for(const m of this.pieces){this.scene.remove(m);m.geometry.dispose();m.dispose();}
    this.mat.dispose();
    this.pieces=[];
  }
}
