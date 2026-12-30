// Orthographic park view for crowded zoos. Only the geometry-heavy passes
// move to the software rasterizer. The live WebGL pass still draws tools,
// signs, particles and selection over the same camera-space depth buffer.
import * as THREE from 'three';
import type { Stage } from '../view.ts';
import { MAX_SPAN } from '../view-camera.ts';
import { Batch } from '../view-batch.ts';
import { mark, sameMatrix } from '../view-backdrop.ts';
import { Arena, BufferSlot, parkKernel, type Kernel } from './memory.ts';
import { Motion, type Lens, type Pan, type Crop } from './motion.ts';
import { Display } from './display.ts';
import { color, Shapes } from './shapes.ts';

type Mesh=THREE.Mesh<THREE.BufferGeometry,THREE.Material>;
const identity = new THREE.Matrix4();
const white = new THREE.Vector4(1,1,1,.99);
const scratch = new THREE.Matrix4();
const dye = new THREE.Vector4();
const rWear = new THREE.Color();
const Z_ORIGIN = 512;

function surface() {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const p=new THREE.Mesh(g,new THREE.ShaderMaterial({
    uniforms:{ picture:{value:new THREE.DataTexture()},zmap:{value:new THREE.DataTexture()},distanceScale:{value:new THREE.Vector2()} },
    depthFunc:THREE.AlwaysDepth,blending:THREE.NoBlending,
    vertexShader:'void main(){ gl_Position=vec4(position,1.); }',
    fragmentShader:`
      uniform highp sampler2D picture, zmap;
      uniform vec2 distanceScale;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        float z=texelFetch(zmap,p,0).r;
        gl_FragColor=vec4(texelFetch(picture,p,0).rgb,1.);
        gl_FragDepth=z==0.?1.:(distanceScale.x-z)*distanceScale.y;
      }`
  }));
  p.material.uniforms.zmap.value.format=THREE.RedFormat;
  p.material.uniforms.zmap.value.type=THREE.FloatType;
  p.frustumCulled=false; p.visible=false; p.renderOrder=-1e6;
  return p;
}

class Layer {
  private c:BufferSlot;
  private z:BufferSlot;
  constructor(private a:Arena) { this.c=new BufferSlot(a); this.z=new BufferSlot(a); }
  get pixels() { return this.c.ptr; }
  get depth() { return this.z.ptr; }
  use(w:number,h:number) {
    this.a.k.target(this.c.reserve(w*h*4),this.z.reserve(w*h*4),w,h);
  }
  /** The camera has moved by whole pixels. Wrapping a row into the one
   * beside it is safe since the two exposed edges are cleared and redrawn. */
  scroll(w:number,h:number,dx:number,dy:number) {
    const shift=(dx+dy*w)*4, bytes=w*h*4, b=this.a.b;
    const move=(p:number)=>b.copyWithin(p+Math.max(0,shift),p-Math.min(0,shift),p+bytes-Math.max(0,shift));
    move(this.pixels);move(this.depth);
  }
  copy(source:Layer, bytes:number) {
    const b=this.a.b;
    b.copyWithin(this.pixels,source.pixels,source.pixels+bytes);
    b.copyWithin(this.depth,source.depth,source.depth+bytes);
  }
}

export class ParkPass {
  static create(s:Stage) {
    const k=parkKernel();
    return k?new ParkPass(s,new Arena(k)):null;
  }
  private readonly base:Layer;
  private readonly live:Layer;
  private readonly shapes:Shapes;
  private readonly film:BufferSlot;
  private readonly ink:BufferSlot;
  private readonly atmosphere:BufferSlot;
  private samples=0;
  private readonly screen=surface();
  private readonly view:number;
  private readonly visible=new THREE.Frustum();
  private readonly matrix=new THREE.Matrix4();
  private readonly keys=new WeakMap<THREE.Material,string>();
  private readonly backdrop:Mesh[]=[];
  private readonly cast:Mesh[]=[];
  private readonly glass:Mesh[]=[];
  private readonly hidden:Mesh[]=[];
  private readonly masks:number[]=[];
  private stamp='';
  private lastWidth=0;
  private lastHeight=0;
  private lastX=0;
  private lastDotsX=0;
  private lastDotsY=0;
  private readonly direction=new THREE.Quaternion();
  private readonly padded=new THREE.Matrix4();
  private readonly wideView:number;
  private scaled=false;
  private lastY=0;
  private seen=0;
  private previous:THREE.Matrix4=new THREE.Matrix4();
  private marks=0;
  private revision=0;
  private readonly motion:Motion;
  private readonly display=new Display();
  cancel(){this.motion.cancel();}
  thumbnail(){return this.display.thumbnail();}
  hide(){this.cancel();this.display.hide();}
  readonly stats={worker:false,workerMs:0,direct:false,animals:0,figures:0,rounds:0,glass:0,animalsMs:0,figuresMs:0,shadowsMs:0,glassMs:0,triangles:0,scenery:0,draws:0,bytes:0,baseMs:0,motionMs:0,setupMs:0};
  private constructor(private s:Stage,private a:Arena) {
    this.motion=new Motion(a,s.wake);
    this.view=a.take(48);
    this.wideView=a.take(48);
    this.shapes=new Shapes(a,s);
    this.film=new BufferSlot(a);
    this.ink=new BufferSlot(a);
    this.atmosphere=new BufferSlot(a);
    this.base=new Layer(a);
    this.live=new Layer(a);
    this.s.scene.add(this.screen);
  }
  private key(m:THREE.Material) {
    let key=this.keys.get(m);
    if (!key) {key=m.customProgramCacheKey();this.keys.set(m,key);}
    return key;
  }
  private choose=(o:THREE.Object3D)=>{
    if (!(o instanceof THREE.Mesh)||!o.layers.test(this.s.rig.camera.layers)||Array.isArray(o.material)||!o.material.visible) return;
    if (o.frustumCulled&&!this.visible.intersectsObject(o)) return;
    const m=o as Mesh, g=m.geometry, attrs=g.attributes, mat=m.material;
    if(!attrs.position || g.drawRange.count===0)return;
    const key=this.key(mat);
    if (mat===this.s.ground.material || mat===this.s.stuff.plant || mat===this.s.stuff.solid ||
        key==='mm-transit' || key==='mm-aquarium-passage' || key==='mm-inlay') {
      if (o.userData.stationary===false || o instanceof THREE.BatchedMesh&&!o.userData.stationary ||
          (key==='mm-transit'&&o instanceof THREE.InstancedMesh)) this.cast.push(m);
      else {
        this.marks=(Math.imul(this.marks,31) + mark(o))|0;
        this.backdrop.push(m);
      }
    } else if(o===this.s.standing.mesh) {
      // A tree casts the same shadow all day while the animals move.
      this.backdrop.push(m);
      this.marks=(Math.imul(this.marks,31)+(attrs.aDark as THREE.InterleavedBufferAttribute).data.version)|0;
    } else if (m.userData.effect || attrs.aLimb || attrs.aWho || attrs.aDark || m.name.startsWith('Diver ')) this.cast.push(m);
    else if (attrs.aFace || m.name==='Aquarium passage' || m.name==='Aviary screens' || m.name==='Hot spring' || key==='mm-pond' || key==='mm-pond-distant' || key==='mm-glass') {
      if(mat.side!==THREE.BackSide) {
        if (o.userData.stationary===false || (o instanceof THREE.BatchedMesh&&!o.userData.stationary))this.cast.push(m);
        else {
          this.glass.push(m);
          this.marks=(Math.imul(this.marks,31) + mark(o))|0;
        }
      }
    } else return;
    this.masks.push(o.layers.mask); this.hidden.push(m); o.layers.mask=0;
  };
  private crop(w:number,h:number,x:number,y:number,tx:number,ty:number):Crop|undefined {
    if(w!==this.lastWidth||h!==this.lastHeight||Math.abs(this.s.rig.camera.quaternion.dot(this.direction))<=1-1e-12)return;
    const sx=this.lastDotsX/x, sy=this.lastDotsY/y;
    const u=this.lastX-tx*sx, v=this.lastY-ty*sy;
    if(sx>=.6&&sy>=.6&&u>=-.5&&v>=-.5&&u+(w-1)*sx<=w-.5&&v+(h-1)*sy<=h-.5)
      return [sx,sy,u,v];
  }
  /** Load a wider ring of scenery only when a zoom uses up the previous
   * ring. This also works for a trackpad anchored away from the center. */
  zoomMargin(){
    const r=this.s.rig,c=r.camera,w=this.lastWidth,h=this.lastHeight;
    const v=c.matrixWorldInverse.elements,x=w/(c.right-c.left),y=h/(c.top-c.bottom);
    return w&&this.crop(w,h,x,y,(v[12]-c.left)*x-.5,(v[13]-c.bottom)*y-.5)?1:
      Math.min(1.32,Math.max(1,2*MAX_SPAN/r.span-1));
  }
  private collect() {
    const s=this.s, c=s.rig.camera;
    this.backdrop.length=this.cast.length=this.glass.length=0;
    this.marks=0;
    s.scene.updateMatrixWorld();
    this.matrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
    this.padded.copy(this.matrix);
    if(s.zoomMargin>1)for(const i of [0,1,4,5,8,9,12,13])this.padded.elements[i]/=s.zoomMargin;
    this.visible.setFromProjectionMatrix(this.padded);
    s.scene.traverseVisible(this.choose);
  }

  private draw(m:Mesh) {
    const geom=this.shapes, k=geom.output, g=m.geometry;
    if (g.attributes.aDark) { geom.shadows(m); return; }
    if (g.attributes.aWho) { geom.accessories(m); return; }
    if (g.attributes.aLimb) { geom.visitors(m); return; }
    if(this.key(m.material)==='mm-inlay') { geom.inlays(m); return; }
    const screen=m.name==='Aquarium passage'||m.name==='Aviary screens',spring=m.name==='Hot spring';
    const tank=g.attributes.aFace!==undefined, water=this.key(m.material).startsWith('mm-pond');
    const alpha=screen?52:spring?184:m.name==='Diver bubbles'?135:tank?75:water?104:m.material===this.s.stuff.glass?93:256;
    const unlit=tank||water||screen||spring||m.material instanceof THREE.MeshBasicMaterial;
    const base=screen?0xe9b951:spring?0x98a944:tank?0xf7bf4f:water?0xb89d31:0xffffff;
    const both=m.material.side===THREE.DoubleSide;
    const part=(shape:THREE.BufferGeometry, matrix:THREE.Matrix4,t:THREE.Vector4) => {
      if (m.material===this.s.stuff.solid&&Math.max(t.y,t.z)>1.5) {
        shape=geom.painted(shape,t.y,t.z);
        t=dye.set(t.x,t.x,t.x,t.w);
      }
      if (shape.attributes.aInst && t.w>=0&&t.w<20&&m.material===this.s.stuff.solid&&this.s.shade.u.uWear.value>.5) {
        const health=Math.min(1,Math.floor(t.w)/10);
        rWear.setRGB(health<.5?.9:1.7-1.68*health,.09+.65*Math.min(1,2*health),.08+.18*health);
        t=dye.set(rWear.r,rWear.g,rWear.b,t.w);
      }
      const fade = t.w-Math.floor(t.w);
      if(!fade&&t.w!==1&&(m.material===this.s.stuff.solid||m.material===this.s.stuff.plant||m.material===this.s.stuff.glass))return;
      const a=fade>0 && fade<.965?Math.round(alpha*fade):alpha;
      if (a<2) return;
      k.paint(both,a,!unlit);
      geom.mesh(shape,matrix.equals(identity)?null:matrix,Math.sqrt(t.x),Math.sqrt(t.y),Math.sqrt(t.z),base);
    };
    if(m instanceof THREE.BatchedMesh) Batch.owners.get(m)?.visit(part);
    else if(m instanceof THREE.InstancedMesh) {
      const attr=g.attributes.aInst;
      for(let i=0;i<m.count;i++) {
        m.getMatrixAt(i,scratch);
        if(!m.matrixWorld.equals(identity))scratch.premultiply(m.matrixWorld);
        if(attr)dye.fromBufferAttribute(attr as THREE.BufferAttribute,i);
        else if(m.instanceColor) dye.set(m.instanceColor.getX(i),m.instanceColor.getY(i),m.instanceColor.getZ(i),.99);
        part(g,scratch,attr||m.instanceColor?dye:white);
      }
    } else part(g,m.matrixWorld,white);
  }

  private foreground(draw:Kernel|Motion) {
    const s=this.s, drops=s.sky.particles, lamps=s.lamps.halos;
    const lights=lamps.visible?lamps.geometry.attributes.position:undefined;
    const bulbs=lights?.count??0,dropCount=drops?.visible?drops.geometry.drawRange.count:0;
    if(bulbs||dropCount){
      const p=this.atmosphere.reserve(bulbs*28+dropCount*12);
      if(bulbs&&lights){
        const rgb=p+bulbs*12;
        this.a.f.set(lights.array,p>>2);
        this.a.f.set(lamps.geometry.attributes.aBulb.array,rgb>>2);
        draw.halos(p,rgb,bulbs,s.shade.mood.uLamps.value);
      }
      if(dropCount&&drops){
        const at=p+bulbs*28,u=drops.material.uniforms,o=u.centre.value;
        const seeds=drops.geometry.attributes.position.array as Float32Array;
        this.a.f.set(seeds.subarray(0,dropCount*3),at>>2);
        draw.showers(at,dropCount,!!u.flake.value,u.opacity.value,u.clock.value,u.width.value,o.x,o.y,o.z);
      }
    }
    const g=this.s.marks.selectionInk;
    if(!g)return;
    const n=g.drawRange.count, p=this.ink.reserve(n*28+48), c=p+n*12;
    this.a.f.set((g.attributes.position.array as Float32Array).subarray(0,n*3),p>>2);
    this.a.f.set((g.attributes.color.array as Float32Array).subarray(0,n*4),c>>2);
    draw.guides(p,c,n,c+n*16);
  }

  render(gl:THREE.WebGLRenderer,w:number,h:number,direct:boolean) {
    const s=this.s, a=this.a, k=a.k, c=s.rig.camera, t=performance.now(), stats=this.stats;
    this.base.use(w,h);
    const view=c.matrixWorldInverse.elements, x=w/(c.right-c.left), y=h/(c.top-c.bottom);
    const tx=(view[12]-c.left)*x-.5, ty=(view[13]-c.bottom)*y-.5;
    a.f.set([view[0]*x,view[4]*x,view[8]*x,tx, view[1]*y,view[5]*y,view[9]*y,ty,
      view[2],view[6],view[10],Z_ORIGIN],this.view>>2);
    const tone=s.shade.u.uTone.value;
    const light=(l:number)=>Math.sqrt(Math.max(0.16,l));
    const lens:Lens=[this.view,x,...s.mood.now.dir,light(tone.x),light(tone.y),light(tone.z)];
    k.camera(...lens);
    this.shapes.begin(s.shade.stamp);
    try {
      const herds=this.shapes.parts;
      herds.length=0;
      s.herd.direct(x,this.shapes.visit);
      this.collect();
      const start=performance.now();
      const v=s.sim.d.versions;
      const terrain=s.ground.u, overlay=terrain.uOverOn.value>.25?terrain.uOver.value!.version:-1;
      const stamp=[w,h,terrain.uGrid.value,overlay,s.shade.u.uWear.value>.5,s.ground.canopy.texture.version,s.sim.edits,v.terrain,v.paths,v.props,v.barriers,v.buildings,v.exhibits,s.transit.lightVersion,s.lamps.stamped,s.sky.damp,s.shade.stamp,s.mood.stamp].join('/');
      const shifted=!sameMatrix(this.previous,this.matrix);
      let pan:Pan|undefined;
      const gesture=direct&&s.zooming&&!s.plants.fading&&!s.houses.fading;
      const wide=gesture?s.zoomMargin:1;
      let crop:Crop|undefined;
      // A fixed direction is essential. Turning the view, changing a
      // building, or releasing the trackpad always redraws the full view.
      if(gesture&&stamp===this.stamp)crop=this.crop(w,h,x,y,tx,ty);
      const refresh=!crop&&(this.scaled || stamp!==this.stamp || shifted || this.seen!==this.marks);
      if (refresh) {
        this.revision++;
        this.shapes.garden();
        const f=s.shade.field;
        const clear=(0xff000000|color(f.r*tone.x,f.g*tone.y,f.b*tone.z))>>>0;
        // Limit the glass cache to eight MiB. Oversized views draw
        // their original surfaces instead of losing any fragments.
        const limit=Math.min(699000,Math.max(64000,Math.floor(w*h*1.1)));
        const panes=this.glass.length?this.film.reserve(limit*12):0;
        const paint=(left:number,bottom:number,width:number,height:number)=>{
          if(!width||!height)return;
          k.clip(left,bottom,width,height);
          k.clear(clear);
          // Most ground pixels in a mature park are behind an opaque roof
          // or tree. Test those depths before looking up soil and canopy
          // textures. A cutaway still needs the ground under its fades.
          const roofsFirst=direct&&!s.cutaway&&!s.marks.selected&&!s.plants.fading&&!s.houses.fading;
          const roof=(m:Mesh)=>m.material===s.stuff.plant||m.material===s.stuff.solid;
          if(roofsFirst)for(const m of this.backdrop)if(roof(m))this.draw(m);
          for(const m of this.backdrop)if(m!==s.standing.mesh&&(!roofsFirst||!roof(m)))this.draw(m);
          if(this.backdrop.includes(s.standing.mesh as Mesh))this.draw(s.standing.mesh as Mesh);
          if(panes && this.samples>=0) {
            const from=panes+12*this.samples;
            k.record(from,limit-this.samples);
            for(const m of this.glass)this.draw(m);
            const n=k.recorded(from);
            this.samples=n<0?-1:this.samples+n;
          }
        };
        const dx=Math.round(tx-this.lastX),dy=Math.round(ty-this.lastY);
        const mx=Math.abs(dx),my=Math.abs(dy);
        const drift=!gesture&&!this.scaled&&stamp===this.stamp&&shifted&&(mx||my)&&mx<w*.36&&my<h*.36&&
          !s.plants.fading&&!s.houses.fading&&!s.cutaway&&
          this.previous.elements.slice(0,12).every((p,i)=>Math.abs(p-this.matrix.elements[i])<1e-10);
        if(drift) {
          const previous=this.samples;
          this.base.scroll(w,h,dx,dy);
          if(!panes)this.samples=0;
          else if(this.samples>0)this.samples=k.slide(panes,this.samples,dx,dy);
          pan={width:w,height:h,dx,dy,kept:this.samples,previous};
          paint(dx>0?0:w-mx,0,mx,h);
          paint(dx>0?mx:0,dy>0?0:h-my,w-mx,my);
        } else {
          this.samples=0;
          if(wide>1) {
            const cx=(w-1)*.5,cy=(h-1)*.5,at=this.wideView>>2;
            a.f.copyWithin(at,this.view>>2,(this.view>>2)+12);
            for(let i=0;i<8;i++)a.f[at+i]/=wide;
            a.f[at+3]+=cx*(1-1/wide);
            a.f[at+7]+=cy*(1-1/wide);
            crop=[1/wide,1/wide,cx*(1-1/wide),cy*(1-1/wide)];
            const broad:Lens=[...lens];
            broad[0]=this.wideView;
            broad[1]=x/wide;
            k.camera(...broad);
          }
          paint(0,0,w,h);
        }
        this.stamp=stamp; this.previous.copy(this.matrix); this.seen=this.marks;
        this.direction.copy(c.quaternion);
        this.lastWidth=w; this.lastHeight=h;
        this.lastDotsX=x/wide; this.lastDotsY=y/wide;
        this.lastX=tx/wide+(w-1)*.5*(1-1/wide);
        this.lastY=ty/wide+(h-1)*.5*(1-1/wide);
      }
      this.scaled=!!crop;
      stats.scenery=k.faces();
      if(refresh&&wide>1)k.camera(...lens);
      const before=k.faces();
      const dynamic=performance.now();
      this.live.use(w,h);
      // Keep the static park, interaction tools and immediate fallback
      // available on this thread. Only queue the moving meshes after the
      // first frame, with a known display and a stable projection.
      const worker=this.motion;
      const defer=direct && stats.direct && (!refresh||pan!==undefined) && this.samples>=0;
      if(defer) {
        worker.start();
        if(worker.busy){s.wake();return;}
      } else worker.cancel();
      const recording=defer && worker.available;
      if(recording) {
        worker.begin(lens,this.revision,w*h*4,this.base,this.film.ptr,this.samples,pan);
        this.shapes.worker=worker;
      } else if(crop)k.rescale(this.base.pixels,this.base.depth,...crop);
      else this.live.copy(this.base,w*h*4);
      stats.figuresMs=stats.shadowsMs=stats.figures=stats.rounds=0;
      const wildlife=performance.now();
      this.shapes.wildlife();
      stats.animalsMs=performance.now()-wildlife;
      if(recording)worker.animals();
      stats.animals=k.faces()-before;
      for(const m of this.cast) {
        const start=performance.now(), at=m.geometry.attributes;
        this.draw(m);
        if(at.aLimb) { stats.figures=(m.geometry as THREE.InstancedBufferGeometry).instanceCount; stats.rounds=k.rounded(); stats.figuresMs=performance.now()-start; }
        else if(at.aDark) stats.shadowsMs+=performance.now()-start;
      }
      if(recording) {
        this.foreground(worker);
        const scenery=stats.scenery;
        stats.bytes=a.b.length;
        stats.setupMs=start-t;stats.baseMs=dynamic-start;stats.motionMs=performance.now()-dynamic;
        worker.send(w,h,lens,this.base,this.live,this.film.ptr,this.samples,img=>{
          if(w!==gl.domElement.width||h!==gl.domElement.height)return;
          if(!this.display.show(gl.domElement,img.ink,s)) { worker.dispose();s.wake();return; }
          stats.worker=true;stats.workerMs=img.ms;
          stats.animals=img.animals;stats.rounds=img.rounds;stats.triangles=img.triangles+scenery;
          stats.draws++;
        },crop);
        return;
      }
      stats.worker=false;stats.workerMs=0;
      const water=performance.now(), opaque=k.faces();
      if(this.samples<0) {for(const m of this.glass)this.draw(m);}
      else if(this.samples&&crop)k.glassAt(this.film.ptr,this.samples,...crop);
      else if(this.samples)k.reflect(this.film.ptr,this.samples);
      if(direct)this.foreground(k);
      stats.glassMs=performance.now()-water; stats.glass=k.faces()-opaque;
      stats.triangles=k.faces()-before+stats.scenery; stats.draws++; stats.bytes=a.b.length;
      stats.setupMs=start-t; stats.baseMs=dynamic-start; stats.motionMs=performance.now()-dynamic;
      stats.direct=direct && this.display.show(gl.domElement, new Uint8ClampedArray(a.b.buffer,this.live.pixels,w*h*4),s);
      if(stats.direct)return;
      this.display.hide();
      const uniforms=this.screen.material.uniforms, picture=uniforms.picture.value, zmap=uniforms.zmap.value;
      if (picture.image.width!==w||picture.image.height!==h) { picture.dispose(); zmap.dispose(); }
      picture.image={data:new Uint8Array(a.b.buffer,this.live.pixels,w*h*4),width:w,height:h};
      zmap.image={data:new Float32Array(a.b.buffer,this.live.depth,w*h),width:w,height:h};
      picture.needsUpdate=zmap.needsUpdate=true;
      uniforms.distanceScale.value.set(Z_ORIGIN-view[14]-c.near,1/(c.far-c.near));
      this.screen.visible=true;
      gl.render(s.scene,c);
    } finally {
      this.shapes.worker=undefined;
      this.screen.visible=false;
      for(let i=0;i<this.hidden.length;i++) this.hidden[i].layers.mask=this.masks[i];
      this.hidden.length=this.masks.length=0;
    }
  }
  dispose() {
    this.motion.dispose();
    this.display.dispose();
    const p=this.screen;
    p.removeFromParent();
    p.geometry.dispose(); p.material.dispose();
    p.material.uniforms.picture.value.dispose();
    p.material.uniforms.zmap.value.dispose();
  }
}
