import * as THREE from 'three';
import type { Motion } from './motion.ts';
import type { Stage } from '../view.ts';
import { paintedColors } from '../models-paint.ts';
import { PAINT_IDS } from '../../content/paints.ts';
import { TERRAIN_IDS } from '../../content/ids.ts';
import { SOIL, soilStack, leafBoard, LEAF } from '../view-texture.ts';
import { surfaces } from '../view-ground.ts';
import { Arena, BufferSlot } from './memory.ts';

const byte = (c:number) => Math.min(255,Math.sqrt(Math.max(0,c))*255 + .5 | 0);
export const color = (r:number,g:number,b:number) => byte(r) | byte(g)<<8 | byte(b)<<16;
const tint = (c:THREE.Color,v:number) => color(c.r*v,c.g*v,c.b*v);

type Form = { v:number; bounds:number; index:number; leaf:number; n:number; version:number; last:number; key:number };
type Mesh = THREE.Mesh<THREE.BufferGeometry,THREE.Material>;

/** Palette in the same order as the terrain builder's MODE. Zoomed out
 * there can be hundreds of thousands of tiny facets, so prepare them once. */
function land(s:Stage) {
  const u=s.shade.u, a=u.uTerA.value,b=u.uTerB.value,path=u.uPathC.value,edge=u.uPathE.value;
  const grass=a.map((c,i)=>c.clone().lerp(b[i],.55));
  const kinds=TERRAIN_IDS.map(id=>1+SOIL[surfaces[id][0]]);
  const stone=new THREE.Color(0x9f9077);
  return (mode:number, id:number, value:number) => {
    const n=id&127;
    const bank=mode===2?path[n]:mode===3?edge[n]:mode===6?path[1]:mode===7?b[n]:mode===5?stone:grass[n];
    const kind=mode===2?16+n:mode===0?(kinds[n]??3):32;
    const ratio=mode===0?(kind<=4?.68:.78):mode===2?.85:mode===6?.77:.95;
    const dye=bank??stone;
    const strength=value/128*ratio;
    const base=id&128?color(dye.r*strength*.45,dye.g*strength*.77,dye.b*strength*.92):tint(dye,strength);
    return (kind<<24)|base;
  };
}

// Tris.mat stores four bytes per vertex (material, surface, tone, detail).
// A whole hillside repeats a small set of these colours. Only allocate a
// row for each material/surface actually drawn in this season. A real ink
// is never zero because its high byte contains the surface kind.
export function terrainPalette(soil:ReturnType<typeof land>) {
  const rows:Uint32Array[]=[];
  return (out:Uint32Array, at:number, mat:Uint8Array) => {
    for(let i=0,j=at+3;i<mat.length;i+=4,j+=4) {
      const mode=mat[i], id=mat[i+1], tag=mat[i+3];
      const tuft=mode===1 && tag<8;
      const tone=tuft?120:mat[i+2];
      const row=rows[(mode<<8)|id]??=new Uint32Array(256);
      const ink=row[tone]|| (row[tone]=soil(mode,id,tone));
      out[j]=tuft?(ink&0xffffff)|((80+tag)<<24):ink;
    }
  };
}

export class Shapes {
  private readonly cache = new Map<number,Form>();
  private readonly coats = new WeakMap<THREE.BufferGeometry,Map<number,THREE.BufferGeometry>>();
  painted(g:THREE.BufferGeometry, main:number, accent:number) {
    if(!g.attributes.aGlow||!g.attributes.color)return g;
    let variations=this.coats.get(g);
    if(!variations)this.coats.set(g,variations=new Map());
    const id=main*256+accent;
    let out=variations.get(id);
    if (!out) {
      out=new THREE.BufferGeometry();
      out.attributes={...g.attributes,color:paintedColors(g,PAINT_IDS[main-2]??null,PAINT_IDS[accent-2]??null)};
      out.setIndex(g.index);
      // Bound the previews retained while browsing all district colours.
      if(variations.size>=10)variations.delete(variations.keys().next().value!);
      variations.set(id,out);
    }
    out.setDrawRange(g.drawRange.start,g.drawRange.count);
    return out;
  }
  private readonly temp:BufferSlot;
  private readonly spots:BufferSlot;
  private readonly skin:BufferSlot;
  private readonly m:number;
  private readonly atlas:number;
  private readonly canopy:BufferSlot;
  private readonly heat:BufferSlot;
  private readonly lights:BufferSlot;
  private lightVersion=-1;
  private readonly sheet:BufferSlot;
  private sheetId=-1;
  private canopyVersion=-1;
  private heatVersion=-1;
  readonly parts:THREE.InstancedMesh[]=[];
  private readonly frames:THREE.BufferGeometry[]=[];
  readonly visit=(m:THREE.InstancedMesh,g:THREE.BufferGeometry)=>{
    this.frames[this.parts.length]=g;
    this.parts.push(m);
  };
  private age=0;
  private terrainKey=-1;
  private paintLand!:ReturnType<typeof terrainPalette>;
  private readonly k;
  worker?:Motion;
  get output(){ return this.worker??this.k; }
  constructor(private a:Arena, private s:Stage) {
    this.k=a.k;
    this.m=a.take(64);
    const blades=leafBoard().image, pixels=blades.data as Uint8Array, at=a.take(pixels.byteLength);
    a.b.set(pixels,at);
    this.k.board(at,blades.width,LEAF.grass,LEAF.plume);
    const soils=soilStack().image.data as Uint8Array;
    this.atlas=a.take(soils.byteLength);a.b.set(soils,this.atlas);
    this.canopy=new BufferSlot(a); this.heat=new BufferSlot(a); this.lights=new BufferSlot(a);
    this.temp=new BufferSlot(a); this.spots=new BufferSlot(a);
    this.skin=new BufferSlot(a);
    this.sheet=new BufferSlot(a);
  }

  begin(key:number) {
    if (this.terrainKey!==key) { this.paintLand=terrainPalette(land(this.s)); this.terrainKey=key; }
    if (++this.age%60===0) for(const [id,f] of this.cache) if (this.age-f.last>150) {
      this.a.free(f.v);this.a.free(f.index);this.a.free(f.leaf); this.a.free(f.bounds);this.cache.delete(id);
    }
  }

  garden() {
    const {ground,shade,sim}=this.s, a=this.a;
    const {w,h}=sim.state.world, {texture,uv}=ground.canopy;
    const {width,height,data}=texture.image;
    if(this.canopyVersion!==texture.version) {
      if (!data) throw new Error('Missing ground shade data');
      const ptr=this.canopy.reserve(data.byteLength);
      a.b.set(data as Uint8Array,ptr);
      this.canopyVersion=texture.version;
    }
    const over=ground.u.uOver.value!;
    const on=ground.u.uOverOn.value>.25;
    if(on && this.heatVersion!==over.version){
      const ptr=this.heat.reserve(ground.over.byteLength);
      const d=ground.over;
      for(let i=0;i<d.length;i+=4) {
        a.u[(ptr+i)>>2]=color(d[i]/255,d[i+1]/255,d[i+2]/255)|(d[i+3]<<24);
      }
      this.heatVersion=over.version;
    }
    const u=shade.mood, lamp=u.uGlow.value as THREE.DataTexture;
    if(u.uLamps.value>0 && lamp.image?.data) {
      const {data,width:w,height:h}=lamp.image;
      if(lamp.version!==this.lightVersion){
        const p=this.lights.reserve(data.byteLength);
        a.b.set(data as Uint8Array,p);
        this.lightVersion=lamp.version;
      }
      const m=u.uGlowAt.value, warm=u.uPool.value, cool=u.uAqua.value;
      this.k.illumination(this.lights.ptr,w,h,w*m.x,w*m.z,h*m.w,warm.x,warm.y,warm.z,cool.x,cool.y,cool.z);
    }else this.k.illumination(0,0,0,0,0,0,0,0,0,0,0,0);
    this.k.earth(this.atlas,this.canopy.ptr,on?this.heat.ptr:0,w,h,width,height,width*uv.x,uv.z/uv.x,
      shade.u.uWet.value,shade.u.uSnow.value,shade.u.uDusk.value,!!ground.u.uGrid.value);
  }

  private form(g:THREE.BufferGeometry, key:number, base:number) {
    const a=this.a, at=g.attributes, p=at.position as THREE.BufferAttribute, c=at.color, terrain=at.aMat as THREE.BufferAttribute|undefined, tags=at.aLimb, leaf=at.aLeaf;
    const version=p.version + (g.index?.version??0) + ((c as THREE.BufferAttribute)?.version??0) + (terrain?.version??0);
    let f=this.cache.get(g.id);
    if (f) {
      f.last=this.age;
      if (f.version===version && terrain && f.key!==key) {
        // Seasonal tints change neither coordinates nor packet bounds.
        // Refresh the ink in place and invalidate any old worker identity.
        this.paintLand(a.u,f.v>>2,terrain.array as Uint8Array);
        f={...f,key};
        this.cache.set(g.id,f);
      }
      if (f.version===version && f.key===key) {
        this.worker?.form(f,g.index?.count??0);
        return f;
      }
      a.free(f.v);a.free(f.index);a.free(f.leaf); a.free(f.bounds);
    }
    const n=p.count, v=a.take(n*16), index=g.index?a.take(g.index.count*4):0;
    const ink=key===-2?at.uv:undefined;
    const offsets=(leaf||ink)?a.take(n*16):0;
    const u=a.u, d=a.f;
    if (g.index) u.set(g.index.array,index>>2);
    for(let i=0, j=v>>2;i<n;i++,j+=4) {
      d[j]=p.getX(i); d[j+1]=p.getY(i); d[j+2]=p.getZ(i);
      if (terrain) continue;
      if (tags) u[j+3]=tags.getX(i)|(tags.getY(i)<<8);
      else if (c) u[j+3]=color(c.getX(i),c.getY(i),c.getZ(i));
      else u[j+3]=base;
      if(at.aMask) {
        const mask=at.aMask;
        u[j+3]|=(mask.getX(i)?1:mask.getY(i)?2:mask.getZ(i)?3:0)<<24;
      }
      if(ink) {
        const t=(offsets>>2)+i*4;
        d[t]=0;d[t+1]=0;d[t+2]=ink.getX(i);d[t+3]=ink.getY(i);
      }
      if (leaf) {
        const t=(offsets>>2)+i*4;
        d[t]=leaf.getZ(i);d[t+1]=leaf.getW(i);d[t+2]=leaf.getX(i);d[t+3]=leaf.getY(i);
      }
    }
    if(terrain)this.paintLand(u,v>>2,terrain.array as Uint8Array);
    const bounds=a.take((1+Math.ceil(n/192))*24);
    this.k.packets(v,n,bounds);
    f={ v,index,n,version,last:this.age,key,leaf:offsets,bounds };
    this.cache.set(g.id,f);
    this.worker?.form(f,g.index?.count??0);
    return f;
  }

  inlays(m:Mesh) {
    const texture=(m.material as THREE.MeshLambertMaterial).map!;
    const canvas=texture.image as HTMLCanvasElement;
    const {width,height}=canvas;
    if (this.sheetId!==texture.id) {
      const pixels=canvas.getContext('2d')!.getImageData(0,0,width,height).data;
      const at=this.sheet.reserve(pixels.byteLength);
      this.a.b.set(pixels,at);
      this.sheetId=texture.id;
    }
    this.k.inlays(this.sheet.ptr,width,height);
    this.output.paint(false,256,false);
    this.mesh(m.geometry,null,1,1,1,-2);
    this.k.inlays(0,0,0);
  }

  mesh(g:THREE.BufferGeometry, matrix:THREE.Matrix4|null=null, r=1, green=1,b=1, base=0xffffff) {
    const start=g.drawRange.start, count=Math.min(g.drawRange.count,(g.index?.count??g.attributes.position.count)-start);
    if (count<3) return;
    const f=this.form(g,g.attributes.aMat?this.terrainKey:base,base), a=this.a;
    const n=f.index?f.n:count, scratch=this.temp.reserve(n*16);
    if (matrix) a.f.set(matrix.elements,this.m>>2);
    if (!start)this.output.bounds(f.bounds);
    if (f.leaf) this.output.leaves(f.leaf+(f.index?0:start*16));
    const ground=!!g.attributes.aMat;
    if(ground)this.k.ground(true);
    this.output.mesh(f.v+(f.index?0:start*16),n,f.index?f.index+start*4:0,count,scratch,matrix?this.m:0,r,green,b);
    if(ground)this.k.ground(false);
  }

  shadows(m:Mesh) {
    const g=m.geometry as THREE.InstancedBufferGeometry, count=g.instanceCount;
    if(!count)return;
    const p=this.spots.reserve(count*36);
    this.a.f.set((g.attributes.aPlace.array as Float32Array).subarray(0,count*9),p>>2);
    this.output.shadows(p,count);
  }

  accessories(m:Mesh) {
    const g=m.geometry as THREE.InstancedBufferGeometry, frames=this.s.people.carried;
    const count=g.instanceCount, instances=g.attributes.aWho.array;
    const f=this.form(g,0,0), a=this.a;
    const dyes=this.spots.reserve(36), scratch=this.temp.reserve(f.n*16);
    const n=g.index?.count??f.n, at=this.m>>2;
    this.output.paint(false,256,true);
    for(let i=0;i<count;i++){
      const row=i*12, joint=instances[row+1]*12, pose=frames?.[instances[row]];
      if(!pose)continue;
      for(let j=0;j<12;j++) a.f[at+j+Math.floor(j/3)]=pose[joint+j];
      for(let j=0;j<9;j++) a.f[(dyes>>2)+j]=Math.sqrt(instances[row+3+j]);
      this.output.dyes(dyes);
      this.output.mesh(f.v,f.n,f.index,n,scratch,this.m,1,1,1);
    }
  }

  visitors(m:Mesh) {
    const g=m.geometry as THREE.InstancedBufferGeometry;
    const people=g.instanceCount, n=Math.min(g.attributes.position.count,g.drawRange.count);
    if (!people || !n) return;
    const spots=this.spots.reserve(people*64);
    const data=g.attributes.aSpot.array as Float32Array;
    this.a.f.set(data.subarray(0,people*16), spots>>2);
    this.output.paint(false,256,true);
    if(this.s.rig.width*this.s.dense/this.s.rig.span<62) this.output.walkers(spots,people);
    else {
      const form=this.form(g,0,0), scratch=this.temp.reserve(n*16);
      this.output.visitors(form.v,n,spots,people,scratch);
    }
  }

  wildlife() {
    const a=this.a;
    this.output.paint(false,256,true);
    this.frames.length=this.parts.length;
    for(let slot=0;slot<this.parts.length;slot++) {
      const m=this.parts[slot],g=this.frames[slot];
      const count=g.index?.count??g.attributes.position.count;
      if(!count)continue;
      const f=this.form(g,0xffffff,0xffffff);
      const bones=m.userData.bends as Float32Array|undefined;
      const flex=bones?this.skin.reserve(112):0;
      const scratch=this.temp.reserve(f.n*16), mat=m.instanceMatrix.array as Float32Array;
      const tint=m.instanceColor?.array;
      for(let i=0;i<m.count;i++) {
        const r=tint?Math.sqrt(tint[i*3]):1, green=tint?Math.sqrt(tint[i*3+1]):1,b=tint?Math.sqrt(tint[i*3+2]):1;
        for(let j=0;j<16;j++)a.f[(this.m>>2)+j]=mat[i*16+j];
        if(bones) {
          for(let j=0;j<28;j++)a.f[(flex>>2)+j]=bones[i*28+j];
          this.output.bend(f.v,f.n,f.index,count,scratch,this.m,r,green,b,flex);
        } else {
          this.output.bounds(f.bounds);
          this.output.mesh(f.v,f.n,f.index,count,scratch,this.m,r,green,b);
        }
      }
    }
  }
}
