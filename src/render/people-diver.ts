import { depthAt } from '../core/tank-depth.ts';
// A marine biologist in a hood, mask and buoyancy jacket. The hip is
// the pivot for changing from vertical on the ladder to level in the
// water. Both fin blades trail their ankles through each kick.
import * as THREE from 'three';
import { Kit, modelMaterial } from './kit.ts';
import type { V3 } from './models-util.ts';
import { type Staff, type Sim } from '../core/types.ts';
import { groundY } from '../core/grid.ts';
import { divePose } from '../sim/diving.ts';

const rubber='#171D27',navy='#203149',aqua='#29AEB3',rim='#D4F5E9',steel='#8CA4B0',gold='#F3C33A';
function suit(){
  const k=new Kit();
  k.tube([[-.042,0,0],[.014,0,0],[.079,0,0],[.161,.005,0],[.191,0,0]],
    [.042,.063,.057,.071,.043],navy,{seg:10,s:[1,.71,1.15]});
  k.ball(.065,navy,{p:[.159,0,0],s:[.83,.8,1.44]});
  k.ball(.054,navy,{p:[.001,0,0],s:[1,.82,1.24]});
  k.ball(.073,rubber,{p:[.11,.023,0],s:[1.24,.68,1.28]});
  k.cyl(.067,.067,.032,rubber,{p:[.014,0,0],seg:11,r:[0,0,-Math.PI/2],s:[.73,1,1.07]});
  k.box(.029,.011,.036,steel,{p:[.029,-.046,0]});
  for(const z of [-1,1]){
    k.tube([[.17,.043,z*.069],[.15,-.04,z*.061],[.066,-.043,z*.034]],[.016,.015,.01],rubber);
    k.box(.046,.008,.021,aqua,{p:[.134,-.052,z*.057],r:[0,-.26*z,0]});
  }
  // High-visibility cylinder, retaining straps, first stage and hose.
  k.cyl(.043,.043,.173,gold,{p:[.004,.084,0],r:[0,0,-Math.PI/2],seg:11});
  k.ball(.043,gold,{p:[.174,.084,0],s:[.52,1,1]});
  k.box(.031,.025,.018,steel,{p:[.206,.084,0]});
  for(const x of [.017,.067,.141])k.cyl(.045,.045,.017,rubber,{p:[x,.084,0],r:[0,0,-Math.PI/2],seg:11});
  k.tube([[.209,.087,0],[.226,.092,.064],[.242,.055,.109],[.22,-.018,.117],
    [.211,-.071,.081],[.239,-.083,.027],[.259,-.076,0]],Array(7).fill(.006),rubber);
  k.ball(.07,rubber,{p:[.248,.007,0],s:[1.06,.98,.89]});
  k.ball(.061,'#BE8766',{p:[.264,-.008,0],s:[.97,1,.9]});
  for(const z of [-1,1]){
    k.ball(.042,aqua,{p:[.299,-.042,z*.029],s:[.74,.76,.91]});
    k.ball(.035,'#326F85',{p:[.308,-.052,z*.029],s:[.69,.672,.9]});
    k.ball(.018,rim,{p:[.321,-.066,z*.029],s:[.61,.333,.91],r:[0,0,.7],detail:0});
  }
  k.ball(.027,rubber,{p:[.259,-.071,0]});
  k.cyl(.015,.015,.011,steel,{p:[.259,-.104,0],seg:9});
  return k.build();
}
function arm(){
  const k=new Kit();
  k.tube([[0,0,0],[.041,-.067,0],[.066,-.09,0],[.155,-.106,0]],[.033,.026,.029,.019],navy);
  k.tube([[.002,0,0],[.012,-.024,0],[.026,-.046,0]],[.034,.034,.033],aqua);
  k.tube([[.123,-.1,0],[.14,-.105,0]],[.024,.025],gold);
  k.ball(.025,rubber,{p:[.164,-.108,0],s:[1.4,.71,1]});
  return k.build();
}
function thigh(){
  const k=new Kit();
  k.tube([[.013,0,0],[-.047,0,0],[-.143,0,0]],[.039,.038,.026],navy,{seg:8});
  k.tube([[-.082,0,0],[-.097,0,0]],[.034,.032],aqua);
  k.ball(.03,rubber,{p:[-.14,0,0]});
  return k.build();
}
function fin(){
  const k=new Kit();
  k.tube([[0,0,0],[-.058,0,0],[-.124,0,0],[-.152,-.016,0]],[.027,.031,.018,.02],rubber);
  k.ball(.028,navy,{p:[-.147,-.015,0],s:[1.4,.81,.92]});
  k.tube([[-.156,-.019,0],[-.207,-.036,0],[-.28,-.063,0]],
    [.022,.041,.044],gold,{seg:8,s:[1,.292,1]});
  for(const z of [-1,1])k.tube([[-.149,-.014,.017*z],[-.213,-.015,.037*z],[-.28,-.018,.042*z]],[.007,.006,.004],rubber);
  return k.build();
}
function bubbles(){
  const k=new Kit();
  k.ball(.986,'#91D4EB',{detail:0});k.ball(.502,'#F0FFFF',{p:[.24,.52,.12],detail:0});
  return k.build();
}

const TAU=Math.PI*2;
export class Divers {
  private mat=modelMaterial();
  private batches=[suit(),arm(),thigh(),fin(),bubbles()].map((g,i)=>{
    const batch=new THREE.InstancedMesh(g,this.mat,[32,64,64,64,320][i]);
    batch.name='Diver '+['suit','arms','legs','fins','bubbles'][i];
    batch.count=0;batch.frustumCulled=false;batch.castShadow=i!==4;
    batch.receiveShadow=true;batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return batch;
  });
  private local=new THREE.Matrix4();
  private joint=new THREE.Matrix4();
  private hip=new THREE.Matrix4();
  private knee=new THREE.Matrix4();
  private angle=new THREE.Euler();
  constructor(private scene:THREE.Scene){scene.add(...this.batches);}
  begin(){for(const b of this.batches)b.count=0;}
  private draw(i:number,m:THREE.Matrix4){
    const batch=this.batches[i];
    if(batch.count>=batch.instanceMatrix.count)return;
    batch.setMatrixAt(batch.count++,m);batch.instanceMatrix.needsUpdate=true;
  }
  show(sim:Sim,p:Staff,heading:number,alpha:number){
    const w=sim.state.world,d=p.dive!,tick=sim.state.tick-1+alpha;
    const column=depthAt(sim,d.tiles[0]);
    const {x,y:z,depth,swim,still}=divePose(w,d,tick,column);
    const t=(tick-d.since)*.1,phase=t*TAU*(still?.5:1.07)+p.id;
    const bottom=groundY(w,x,z),level=bottom+depth-.124*(1-swim);
    const lift=still?-.35:.031*Math.sin(phase);
    const m=this.hip.makeRotationFromEuler(this.angle.set(.071*Math.sin(phase)*swim,-heading,(1-swim)*1.568+swim*lift,'YZX'));
    m.setPosition(x,level,z);this.draw(0,m);
    for(const side of [-1,1]){
      const kick=side*Math.sin(phase);
      const sweep=still?.26*Math.sin(t*3.4+side*1.2):.12*kick;
      this.local.makeRotationFromEuler(this.angle.set(0,-side*(.112+.17*Math.cos(phase)),sweep+(still?-.33:.17)));
      this.local.setPosition(.151,0,.075*side);this.draw(1,this.joint.multiplyMatrices(m,this.local));
      this.local.makeRotationZ(kick*(still?.16:.328)-.034).setPosition(0,0,side*.041);
      this.draw(2,this.knee.multiplyMatrices(m,this.local));
      this.local.makeRotationZ(-.11-.56*Math.max(0,side*Math.sin(phase-.78))-.37*(+still));
      this.local.setPosition(-.14,0,0);this.draw(3,this.joint.multiplyMatrices(this.knee,this.local));
    }
    if(swim<.98)return;
    for(let i=0;i<10;i++){
      const age=(t*.71+i*.041+Math.floor(i/5)*.353)%1;
      const prev=divePose(w,d,tick-age*11,column);
      if(prev.swim<.98)continue;
      const height=prev.depth+age*1.83-.047;
      if(height>column-.013)continue;
      const q=.009+(i%4)*.003+age*.006, drift=.037+age*.093;
      const offset:V3=[prev.x+Math.cos(heading)*.247+drift*Math.sin(i*4.14+age*8.3),
        bottom+height,prev.y+Math.sin(heading)*.247+drift*Math.cos(i*2.13+age*4)];
      this.draw(4,this.joint.makeScale(q,q*.81,q).setPosition(...offset));
    }
  }
  dispose(){
    this.scene.remove(...this.batches);
    for(const b of this.batches){b.geometry.dispose();b.dispose();}
    this.mat.dispose();
  }
}
