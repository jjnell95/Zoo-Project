// Moving transport and its construction preview. All time comes from the
// simulation so a train, its riders and the clock stop at the same instant.
import * as THREE from 'three';
import type { LinePlan, Sim, TransitLine } from '../core/types.ts';
import { PAINTS } from '../content/paints.ts';
import { groundY } from '../core/grid.ts';
import { FIRM, type Blobs } from './view-blobs.ts';
import { planError, planOfLine, sameRoute, timetable } from '../core/transport.ts';
import { modelMaterial } from './kit.ts';
import { guideway } from './models-guideway.ts';
import { passengers, vehicle } from './models-transit.ts';
import { layout, position, type Layout } from './transit-layout.ts';
import { hitBox, type Beam } from './view-pick.ts';
import type { Culler } from './view-batch.ts';
import { patch, type Shade } from './view-shade.ts';

const point=new THREE.Object3D();
const glow=/*glsl*/`
  float beacon=step(.991,diffuseColor.r)*step(.991,diffuseColor.g)*(1.-step(.65,diffuseColor.b));
  totalEmissiveRadiance+=beacon*(.13+uLamps*1.32)*vec3(1.,.76,.32);
`;

class Fleet {
  readonly fixed:THREE.Mesh;
  readonly cars:THREE.InstancedMesh;
  readonly riders:THREE.InstancedMesh;
  readonly full=new Set<number>();
  readonly poses:ReturnType<typeof position>[]=[];
  constructor(public layout:Layout,private sim:Sim,private scene:THREE.Scene,mat:THREE.Material,public key:string) {
    const {line}=layout, paint=PAINTS[line.color].hex, n=timetable(sim.state.world,line).cars;
    this.fixed=new THREE.Mesh(guideway(layout,paint),mat);
    this.fixed.userData.fixedBackdrop=true;
    this.cars=new THREE.InstancedMesh(vehicle(line.kind,paint),mat,n);
    this.riders=new THREE.InstancedMesh(passengers(line.kind),mat,n);
    for(const obj of [this.cars,this.riders]){
      obj.frustumCulled=false;
      obj.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    for(const obj of [this.fixed,this.cars,this.riders]){
      obj.castShadow=obj!==this.riders; obj.receiveShadow=true;
      scene.add(obj);
    }
  }
  update(tick:number,visible:boolean) {
    const {line}=this.layout, w=this.sim.state.world;
    this.fixed.visible=visible;
    this.cars.visible=visible && line.open;
    this.riders.visible=false;
    this.riders.count=0;
    if(!this.cars.visible)return;
    // Follow and picking use the real car number, including off-screen
    // cars. Only compact the GPU list, after the camera has moved.
    for(let i=0;i<this.cars.instanceMatrix.count;i++)this.poses[i]=position(w,this.layout,i,tick);
  }
  commit(c?:Culler){
    if(!this.cars.visible)return;
    this.cars.count=this.riders.count=0;
    for(let i=0;i<this.poses.length;i++){
      const p=this.poses[i];
      if(c&&!c.sees(p.x,p.up+.45,p.z,2))continue;
      point.position.set(p.x,p.up,p.z);
      point.rotation.set(0,-p.angle,p.pitch);
      point.updateMatrix();
      this.cars.setMatrixAt(this.cars.count++,point.matrix);
      if(this.full.has(i)) this.riders.setMatrixAt(this.riders.count++,point.matrix);
    }
    this.riders.visible=this.riders.count>0;
    for(const mesh of [this.cars,this.riders])if(mesh.count){
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  dispose(){
    for(const obj of [this.fixed,this.cars,this.riders]){
      this.scene.remove(obj); obj.geometry.dispose();
    }
    this.cars.dispose(); this.riders.dispose();
  }
}

export class TransitView {
  private readonly material:THREE.MeshLambertMaterial;
  readonly fleets=new Map<number,Fleet>();
  private last?:TransitLine[];
  private ground='';
  private draft?:TransitLine;
  private changed=false;
  private hidden=false;
  lightVersion=0;
  model(tile:number) {
    for(const f of this.fleets.values()){
      const {line,stations}=f.layout, index=line.stops.findIndex(s=>s.tile===tile);
      if(index<0) continue;
      const p=stations[index];
      return {kind:line.kind,color:line.color,roof:line.roof,open:line.open,angle:p.angle, height:p.up-p.ground};
    }
  }
  /** Moving shadows for the lower graphics settings. Match the same
   * direction as the towers and fit a tangent to the sloping ground.
   * A second, close patch lands on the station floor under a waiting car. */
  shadows(out:Blobs,sun:THREE.Vector3){
    const w=this.sim.state.world,dx=-sun.x/sun.y,dz=-sun.z/sun.y;
    for(const f of this.fleets.values()){
      if(!f.cars.visible)continue;
      const rail=f.layout.line.kind==='monorail';
      for(const p of f.poses){
        const rise=p.up+(rail?.27:.41)-groundY(w,p.x,p.z);
        const x=p.x+dx*rise,z=p.z+dz*rise;
        if(x<0||z<0||x>=w.w||z>=w.h)continue;
        const y=groundY(w,x,z);
        const c=Math.cos(p.angle)*.5,s=Math.sin(p.angle)*.5;
        const grade=groundY(w,x+c,z+s)-groundY(w,x-c,z-s);
        const bank=groundY(w,x-s,z+c)-groundY(w,x+s,z-c);
        out.add(x,y+.008,z,p.angle,rail?1.06:.48,rail?.425:.41,FIRM+(rail?.154:.23),grade,bank);
        if(p.edge<.81){
          const opacity=Math.min(1,(.81-p.edge)*2);
          out.add(p.x,p.up+.012,p.z,p.angle,rail?.83:.375,.31,.41*opacity);
        }
      }
    }
  }
  *layouts(){
    if(!this.hidden)for(const f of this.fleets.values()) yield f.layout;
  }
  *litStations() {
    if(this.hidden) return;
    for(const f of this.fleets.values()) if(f.layout.line.open){
      const height=f.layout.line.kind==='monorail'?.81:1.107;
      for(const p of f.layout.stations) yield {...p, height};
    }
  }
  ride:{id:number;car:number;previewTick?:number}|null=null;
  constructor(private scene:THREE.Scene,shade:Shade,private sim:Sim){
    this.material=patch(modelMaterial(),shade,{byWater:true,key:'transit',light:glow});
  }
  preview(p:LinePlan|null,id?:number) {
    const s=this.sim.state;
    const l=id && s.transport?.find(l=>l.id===id);
    this.draft=p&&!planError(s.world,p)?{
      ...planOfLine(p),id:id??-1,started:l&&sameRoute(l,p)?l.started:s.tick,riders:0
    }:undefined;
    this.changed=true;
  }
  private prepare() {
    const lines=this.sim.state.transport, v=this.sim.d.versions;
    if(!lines && !this.draft && !this.fleets.size) return;
    const ground=[v.terrain,v.paths,v.buildings,v.props].join('/');
    if(lines===this.last && this.ground===ground && !this.changed) return;
    this.last=lines; this.changed=false; this.ground=ground;
    const skyline=new Map<number,number>(), platforms:Layout['stations']=[], next=[...lines??[]];
    if(this.draft) {
      const i=next.findIndex(l=>l.id===this.draft!.id);
      if(i<0) next.push(this.draft); else next[i]=this.draft;
    }
    for(const [id,f] of this.fleets) if(!next.some(l=>l.id===id)){
      f.dispose(); this.fleets.delete(id); this.lightVersion++;
    }
    for(const l of next) {
      const route=layout(this.sim,l,skyline,platforms), old=this.fleets.get(l.id);
      // A change to another area should never rebuild every station and vehicle.
      const key=[l.kind,l.open,l.color,l.roof,l.frequency,!!l.loop,...route.stations.flatMap(p=>[p.x,p.z,p.up,p.ground,p.lift?.angle,p.lift?.ground]),
        ...route.legs.flatMap(l=>[l.track.sweep,l.towers.length,...l.towers.flatMap(p=>[p.t,p.ground,+p.onPath])])].join('/');
      if(old?.key===key) {old.layout=route;continue;}
      old?.dispose(); this.lightVersion++;
      this.fleets.set(l.id,new Fleet(route,this.sim,this.scene,this.material,key));
    }
  }
  frame(alpha:number,hidden:boolean,defer=false){
    this.prepare(); if(!this.fleets.size) return;
    if(this.hidden!==(hidden&&!this.draft)){this.hidden=!this.hidden;this.lightVersion++;}
    for(const fleet of this.fleets.values()) fleet.full.clear();
    const {state}=this.sim;
    for(const g of state.guests){
      const j=g.journey;
      if(j && j.car>=0) this.fleets.get(j.line)?.full.add(j.car);
    }
    const now=state.planning ? this.ride?.previewTick??0 : state.tick-1+alpha;
    for(const fleet of this.fleets.values()){
      const l=fleet.layout.line;
      fleet.update(Math.max(l.started,now),!hidden || !!this.draft);
      if(!defer)fleet.commit();
    }
  }
  commit(c?:Culler){
    for(const fleet of this.fleets.values())fleet.commit(c);
  }
  seat(id:number,car:number) {
    const fleet=this.fleets.get(id), p=fleet?.poses[car];
    return fleet?.cars.visible && p?{x:p.x,y:p.up+.23,z:p.z}:null;
  }
  follow(){
    if(!this.ride) return null;
    const p=this.seat(this.ride.id,this.ride.car);
    return p && {x:p.x,up:p.y+.08,y:p.z};
  }
  hit(b:Beam,limit:number):number|undefined {
    let id:number|undefined;
    const test=(line:number,x:number,y:number,z:number,r:number,h:number)=>{
      const t=hitBox(b,x-r,y,z-r,x+r,y+h,z+r);
      if(t>=0 && t<limit) {id=line;limit=t;}
    };
    for(const [line,f] of this.fleets) if(f.fixed.visible) {
      const cable=f.layout.line.kind==='gondola';
      for(const p of f.layout.stations) {
        test(line,p.x,p.ground,p.z,.416,p.up-p.ground);
        test(line,p.x,p.up-.17,p.z,.83,cable?1.65:1.1);
      }
      if(f.cars.visible) for(const p of f.poses) test(line,p.x,p.up,p.z,cable?.33:.48,.626);
    }
    return id;
  }
  dispose(){
    for(const f of this.fleets.values()) f.dispose();
    this.fleets.clear(); this.material.dispose();
  }
}
