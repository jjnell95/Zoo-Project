import { tankDepth, TANK_DEPTHS } from '../core/tank-depth.ts';
import * as THREE from 'three';
import { GALLERY_STYLES, galleryTiles, galleryStride, type GalleryStyle } from '../core/gallery.ts';
import { tx, ty, tileEdges, edgeMid, groundY } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { doorways } from '../sim/gallery.ts';
import { birdBay, birdCurtain, birdLodge, canopyLift } from './models-aviary.ts';
import { galleryBay, galleryGlass, galleryPortal } from './models-gallery.ts';
import { modelMaterial } from './kit.ts';
import type { Culler } from './view-batch.ts';
import { patch, type Shade } from './view-shade.ts';

type Piece={column:number;style:GalleryStyle;m:THREE.Matrix4;bird:boolean;high:boolean};
export function glassPassages(s:Sim){
  const w=s.state.world;
  const bays:Piece[]=[],portals=new Map<number,Piece>();
  for(const e of s.state.exhibits){
    const column=tankDepth(e),bird=!e.tank,g=bird?e.aviary:e.gallery;
    if(!g)continue;
    const high=!!e.aviary?.raised,along=galleryStride(w.w,g)!==1;
    const at=(x:number,z:number,flip=false)=>new THREE.Matrix4()
      .makeRotationY((along?-Math.PI*.5:0)+(flip?Math.PI:0)).setPosition(x,groundY(w,x,z),z);
    for(const t of galleryTiles(w.w,g))bays.push({column,style:g.style,bird,high,m:at(tx(w,t)+.5,ty(w,t)+.5)});
    for(const [i,end] of doorways(s,g,false).entries()){
      if(!bird&&!end.open)continue;
      const t=i?g.to:g.from,d=along?i?2:0:i?1:3;
      const edge=tileEdges(w,tx(w,t),ty(w,t))[d];
      // Adjoining aquariums share one doorway. The posts meet the
      // higher rim regardless of which enclosure was built first.
      const other=portals.get(edge);
      if(other&&other.column>=column)continue;
      const p=edgeMid(w,edge);
      portals.set(edge,{column,style:g.style,bird,high,m:at(p.x,p.y,!!i)});
    }
  }
  return {bays,portals};
}

/** The same bays and entrances on the model table and the translucent
 * blueprint. Geometry here is shared. Each view owns only its wrappers. */
const shapes=new Map<string,THREE.BufferGeometry>();
export function passageModel(s:Sim,put:(g:THREE.BufferGeometry,poses:THREE.Matrix4[])=>void){
  if(!s.state.exhibits.some(e=>e.gallery||e.aviary))return;
  const {bays,portals}=glassPassages(s);
  for(const [bird,high] of [[false,false],[true,false],[true,true]])for(const style of GALLERY_STYLES)for(const door of [false,true])for(const column of door&&!bird?TANK_DEPTHS:[tankDepth()]){
    const list=door?[...portals.values()]:bays;
    const poses=list.filter(piece=>piece.style===style&&piece.bird===bird&&piece.high===high&&(!door||piece.column===column)).map(piece=>piece.m);
    if(!poses.length)continue;
    const key=style+'-'+door+'-'+bird+'-'+high+'-'+column;
    let shape=shapes.get(key);
    if(!shape){
      shape=bird?(door?high?canopyLift(style):birdLodge(style):birdBay(style,high)):(door?galleryPortal(style,column):galleryBay(style));
      shapes.set(key,shape);
    }
    put(shape,poses);
  }
  return portals;
}

// The reflected band and rim depend on the viewing angle. The same
// material is readable from above, from the bank and inside a vault.
const film=()=>new THREE.ShaderMaterial({
  uniforms:{clock:{value:0}},
  side:THREE.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
  vertexShader:`
    varying vec3 n,dir,world;
    void main(){
      world=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
      n=normalMatrix*mat3(instanceMatrix)*normal;
      dir=isOrthographic?vec3(0.,0.,1.):-p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`
    varying vec3 n,dir,world;
    uniform float clock;
    void main(){
      vec3 m=normalize(n);
      float f=1.-abs(dot(m,normalize(dir)));
      float catchLight=pow(max(0.,dot(m,normalize(vec3(-.33,.73,.5)))),43.);
      // Two travelling bands break up the reflected light without hiding a passing animal.
      vec2 p=world.xz+world.y*.83;
      float swell=sin(p.x*4.+clock*.63+sin(p.y*3.7))+sin(p.y*6.-clock*.71+sin(p.x*5.));
      float shimmer=pow(max(0.,1.-abs(swell)*.77),7.);
      float edge=f*f;
      vec3 gleam=mix(vec3(.19,.66,.78),vec3(.71,1.,.93),min(1.,f+shimmer));
      gl_FragColor=vec4(gleam,.037+.27*edge+.12*catchLight+.083*shimmer);
    }`
});

export class Galleries{
  private meshes:THREE.InstancedMesh[]=[];
  private parts=new WeakMap<THREE.InstancedMesh,Piece[]>();
  private version=-2;
  private solid:THREE.MeshLambertMaterial;
  private glass=film();
  private design='';
  ports=new Set<number>();
  constructor(private scene:THREE.Scene,shade:Shade){
    this.glass.uniforms.clock=shade.u.uTime;
    this.solid=patch(modelMaterial(),shade,{key:'aquarium-passage'});
  }
  sync(s:Sim){
    const {bays,portals}=glassPassages(s);
    const design=[...portals.keys()].join(',')+'|'+bays.map(({style,m,bird,column,high})=>
      [bird,high,style,column,m.elements[0],m.elements[12],m.elements[13],m.elements[14]].join(',')).join(';');
    if(this.design===design)return false;
    this.clear();this.design=design;
    this.ports=new Set(portals.keys());
    if(!bays.length)return true;
    const draw=(name:string,parts:Piece[],geo:()=>THREE.BufferGeometry,glass=false)=>{
      if(!parts.length)return;
      const mesh=new THREE.InstancedMesh(geo(),glass?this.glass:this.solid,parts.length);
      mesh.name=name;
      mesh.frustumCulled=false;
      if(!glass)mesh.userData.fixedBackdrop=true;
      this.parts.set(mesh,parts);this.version=-2;
      parts.forEach(({m},i)=>mesh.setMatrixAt(i,m));
      mesh.receiveShadow=!glass;
      if(glass)mesh.renderOrder=.85;
      this.scene.add(mesh);this.meshes.push(mesh);
    };
    const entries=[...portals.values()];
    for(const style of GALLERY_STYLES){
      draw('Gallery · '+style,bays.filter(q=>!q.bird&&q.style===style),()=>galleryBay(style));
      for(const column of TANK_DEPTHS)draw('Arch · '+style,entries.filter(q=>!q.bird&&q.style===style&&q.column===column),()=>galleryPortal(style,column));
      draw('Canopy · '+style,bays.filter(q=>q.high&&q.style===style),()=>birdBay(style,true));
      draw('Lift · '+style,entries.filter(q=>q.high&&q.style===style),()=>canopyLift(style));
      draw('Boardwalk · '+style,bays.filter(q=>q.bird&&!q.high&&q.style===style),()=>birdBay(style));
      draw('Vestibule · '+style,entries.filter(q=>q.bird&&!q.high&&q.style===style),()=>birdLodge(style));
    }
    draw('Aquarium passage',bays.filter(q=>!q.bird),galleryGlass,true);
    draw('Aviary screens',entries.filter(q=>q.bird&&!q.high),birdCurtain,true);
    return true;
  }
  /** One material can cover passages at opposite ends of a park. A
   * single bounding sphere would make every arch appear in every draw. */
  commit(c?:Culler){
    const stamp=c?.version??-1;
    if(stamp===this.version)return;
    this.version=stamp;
    const center=new THREE.Vector3();
    for(const mesh of this.meshes){
      const geo=mesh.geometry;
      if(!geo.boundingSphere)geo.computeBoundingSphere();
      const {center:local,radius}=geo.boundingSphere!;
      mesh.count=0;
      for(const {m} of this.parts.get(mesh)!){
        center.copy(local).applyMatrix4(m);
        if(c&&!c.sees(center.x,center.y,center.z,radius))continue;
        mesh.setMatrixAt(mesh.count++,m);
      }
      mesh.visible=mesh.count>0;
      if(mesh.visible){
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
  }
  private clear(){
    for(const mesh of this.meshes){
      this.scene.remove(mesh);mesh.geometry.dispose();mesh.dispose();
    }
    this.meshes.length=0;
  }
  dispose(){this.clear();this.solid.dispose();this.glass.dispose();}
}
