// Brief impressions in snow, sand and soft earth. One bounded draw at
// wildlife distance, independent of herd size, with no edits to terrain.
import * as THREE from 'three';
import { inside, clamp } from '../core/grid.ts';
import type { SpeciesId, World } from '../core/types.ts';
import { BEARS } from '../core/wildlife.ts';
import { TERRAIN_IDS, SPECIES, soilType } from '../content/index.ts';
import { soilY, type Relief } from './view-relief.ts';
import type { Rig } from './animals-motion.ts';

const MAX = 168;
const enum Mark { Pad, Bear, Split, Hoof, Column, Bird, Three, Flipper, Belly, Four }
const split = new Set<SpeciesId>([
  'giraffe','sika_deer','golden_takin','irish_elk','moose','caribou','red_deer','whitetail','elk','fallow_deer','chital','bighorn','mountain_goat',
  'eland','waterbuck','okapi','kudu','bongo','buffalo','musk_ox','blackbuck','addax','nilgai','gaur',
  'sable_antelope','scimitar_oryx','warthog','red_river_hog','dromedary',
]);
function shape(id: SpeciesId, r: Rig) {
  if (r.plan.swimmer?.haul) return Mark.Flipper;
  if (r.wings.length || r.plan.walk==='biped') return Mark.Bird;
  if (id==='elephant'||id==='asian_elephant'||id==='mammoth') return Mark.Column;
  if (r.plan.bottomWalker) return Mark.Four;
  if (id.endsWith('_rhino') || id.endsWith('tapir')) return Mark.Three;
  if (id==='zebra'||id==='grevy'||id==='wild_horse'||id==='wild_ass') return Mark.Hoof;
  if (BEARS.has(id)) return Mark.Bear;
  if (split.has(id)) return Mark.Split;
  if (SPECIES[id].group==='prehistoric' && !SPECIES[id].cat) return Mark.Column;
  return Mark.Pad;
}
const material = TERRAIN_IDS.map(id=>{
  const soil=soilType(id);
  return soil==='snow' && id!=='blue_ice' && id!=='glacier' ? 1 :
    soil==='sand'||soil==='mud'||soil==='redearth'||id==='shell_bed' ? 2 : 0;
});

const vert = /* glsl */`
varying vec2 sole;
varying vec3 pigment;
void main() {
  sole=position.xz;
  pigment=instanceColor;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`;
const frag = /* glsl */`
varying vec2 sole;
varying vec3 pigment;
float spot(vec2 at, vec2 span){ return (length(at/span)-1.)*min(span.x,span.y); }
float toe(vec2 p, vec2 end) {
  return length(p-end*clamp(dot(p,end)/dot(end,end),0.,1.));
}
float printAt(vec2 p, int kind) {
  vec2 q=vec2(p.x,abs(p.y));
  if(kind==${Mark.Belly})return spot(p,vec2(.97,.857));
  if(kind==${Mark.Flipper}){
    float paddle=spot(p+vec2(.047,0.),vec2(.819,.369+.106*p.x));
    float digits=min(spot(p-vec2(.676,0.),vec2(.224,.097)),
      min(spot(q-vec2(.595,.161),vec2(.248,.096)),spot(q-vec2(.486,.316),vec2(.217,.085))));
    return min(paddle,digits);
  }
  if(kind==${Mark.Bird}){
    vec2 t=q+vec2(.34,0.);
    float sides=toe(t,vec2(.73,.58))-.076;
    return min(sides,toe(t,vec2(1.19,0.))-.092);
  }
  if(kind==${Mark.Split}){
    q.y-=.321-.091*q.x;
    return spot(q,vec2(.794,.248-.042*q.x));
  }
  if(kind==${Mark.Hoof}){
    float foot=spot(p,vec2(.762,.688));
    return max(foot,-spot(p+vec2(.65,0.),vec2(.49,.24)));
  }
  if(kind==${Mark.Column})return spot(p,vec2(.827,.769));
  if(kind==${Mark.Four}){
    float pad=spot(p+vec2(.214,0.),vec2(.559,.545));
    float inner=spot(q-vec2(.452,.202),vec2(.381,.188));
    float outer=spot(q-vec2(.206,.569),vec2(.283,.162));
    return min(pad,min(inner,outer));
  }
  if(kind==${Mark.Three}){
    float pad=spot(p+vec2(.153,0.),vec2(.612,.638));
    return min(pad,min(length(q-vec2(.394,.475))-.237,length(p-vec2(.594,0.))-.258));
  }
  if(kind==${Mark.Bear}){
    float pad=spot(p+vec2(.205,0.),vec2(.615,.523));
    float claw=min(length(q-vec2(.53,.304)),length(q-vec2(.384,.588)));
    return min(pad,min(claw,length(p-vec2(.61,0.)))-.142);
  }
  float pad=spot(p+vec2(.274,0.),vec2(.428,.476));
  float toes=min(spot(q-vec2(.494,.224),vec2(.254,.183)),spot(q-vec2(.181,.605),vec2(.236,.169)));
  return min(pad,toes);
}
void main() {
  int kind=int(pigment.x+.5);
  float d=printAt(sole,kind), w=clamp(fwidth(d),.023,.19);
  if(kind==${Mark.Belly})w=max(w,.31);
  float body=1.-smoothstep(-w,w,d);
  float rim=smoothstep(-.033,.012,d)*(1.-smoothstep(.012,.074+w,d));
  bool snow=abs(pigment.z-1.)<.25, damp=pigment.z<.25;
  vec3 base=snow?vec3(.066,.128,.192):vec3(.038,.016,.007);
  float edge=clamp((dFdx(d)-dFdy(d))/w,0.,1.);
  float shine=(damp?0.:rim)*edge*.74;
  float press=.857+.143*smoothstep(-.28,.34,sole.x);
  gl_FragColor=vec4(mix(base,snow?vec3(1.):vec3(.879,.742,.483),shine),press*pigment.y*(body+.33*shine));
  #include <colorspace_fragment>
  // Multiply the already lit surface. A depression must never glow in
  // the shadow of the foot that made it.
  gl_FragColor.rgb*=gl_FragColor.a;
}`;

function corners(w: World,t: number) {
  const k=t+Math.floor(t/w.w), h=w.heights;
  return h[k]|h[k+1]<<8|h[k+w.w+1]<<16|h[k+w.w+2]<<24;
}

interface Print {
  tile:number; soil:number; level:number; kind:Mark; time:number; life:number; opacity:number; transform:THREE.Matrix4;
}

export class Tracks {
  private readonly marks: Print[] = [];
  private readonly colour = new THREE.Color();
  private readonly mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),
    new THREE.ShaderMaterial({vertexShader:vert,fragmentShader:frag,transparent:true,depthWrite:false,
      blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}),MAX);
  constructor(private scene: THREE.Scene) {
    this.mesh.count=0;
    this.mesh.name='Animal tracks';
    this.mesh.frustumCulled=false;
    this.mesh.raycast=()=>{};
    this.mesh.renderOrder=1;
  }
  stamp(w:World,relief:Relief|undefined,id:SpeciesId,rig:Rig,x:number,z:number,angle:number,length:number,wet:number,belly=false) {
    if(!inside(w,Math.floor(x),Math.floor(z)))return;
    const t=Math.floor(z)*w.w+Math.floor(x), soil=w.terrain[t], soft=material[soil];
    if ((!soft && wet<.27) || w.path?.[t] || relief?.built[t] || relief?.tank[t])return;
    const radius=clamp(length*.695,.033,belly?.239:.145);
    const a=Math.cos(angle)*radius,b=Math.sin(angle)*radius;
    const y=soilY(w,x,z,relief), front=soilY(w,x+a,z+b,relief), back=soilY(w,x-a,z-b,relief);
    const right=soilY(w,x-b,z+a,relief),left=soilY(w,x+b,z-a,relief);
    // A ridge sharp enough to split the stamp would leave it airborne.
    if (Math.max(Math.abs(front+back-2*y),Math.abs(left+right-2*y))>.017) return;
    const mark:Print = this.marks.length<MAX ?
      {tile:0,soil:0,level:0,kind:0,time:0,life:0,opacity:0,transform:new THREE.Matrix4()} : this.marks.shift()!;
    mark.tile=t; mark.soil=soil; mark.kind=belly?Mark.Belly:shape(id,rig); mark.time=0;
    mark.level=corners(w,t);
    mark.life=soft===1 ? 15 : soft===2 ? 10 : 4.2;
    mark.opacity=soft===1 ? .57 : soft===2 ? .47+wet*.14 : wet*.452;
    if(belly){mark.opacity*=.28;mark.life*=.75;}
    mark.transform.set(a,0,-b,x,(front-back)*.5,1,(right-left)*.5,y+.0026,b,0,a,z,0,0,0,1);
    this.marks.push(mark);
  }
  step(w:World,relief:Relief|undefined,dt:number,dots:number) {
    const m=this.mesh;
    if(!this.marks.length && !m.parent)return;
    let n=0;
    for(let i=this.marks.length-1;i>=0;i--) {
      const p=this.marks[i], t=p.tile;
      if ((p.time+=dt)>p.life || w.terrain[t]!==p.soil || w.path?.[t] || relief?.built[t] || relief?.tank[t] ||
          corners(w,t)!==p.level) {
        this.marks.splice(i,1); continue;
      }
      const alpha=p.opacity*Math.min(1,2*(1-p.time/p.life))*clamp((dots-58)/63,0,1);
      if(alpha<.016)continue;
      m.setMatrixAt(n,p.transform);
      m.setColorAt(n++,this.colour.setRGB(p.kind,alpha,material[p.soil]));
    }
    m.count=n;
    if(!n){ if(m.parent)this.scene.remove(m); return; }
    if(!m.parent)this.scene.add(m);
    m.instanceColor!.needsUpdate=true;
    m.instanceMatrix.needsUpdate=true;
  }
  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
