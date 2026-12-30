// One worker and a pair of reusable buffers keep animation within two
// frames of the simulation, even if input events arrive faster.
// The simulation, camera and input always stay on the main thread. Only
// typed arrays ever cross the boundary. No shared memory or server headers.
import { embeddedWorker } from '../../core/embedded-worker.ts';
import type { Arena,Kernel } from './memory.ts';

export type Drawing = Pick<Kernel,'paint'|'mesh'|'bend'|'bounds'|'shadows'|'dyes'|'walkers'|'visitors'|'leaves'>;
export type BufferPair={pixels:number,depth:number};
export type Lens=Parameters<Kernel['camera']>;
type Geometry={v:number,n:number,index:number,bounds:number,leaf:number};
export type Crop=[sx:number,sy:number,tx:number,ty:number];
export type Pan={width:number,height:number,dx:number,dy:number,kept:number,previous:number};
export const enum Op { Shift, Data, Paint, Bounds, Mesh, Bend, Walkers, Visitors, Dye, Leaves, Shadows, Animals, Guides, Halos, Showers }
export interface Frame {
  width:number; height:number; bytes:number; lens:Lens;
  base:BufferPair; target:BufferPair; samples:number; film:number; crop?:Crop;
  ink:Uint8ClampedArray<ArrayBuffer>; commands:Float64Array<ArrayBuffer>; length:number;
}
export type Image = Pick<Frame,'commands'|'ink'> & {triangles:number; animals:number; rounds:number; ms:number};
declare const ZOO_MOTION:string;

/** Use the same byte offsets on both sides. Stream posed matrices and
 * per-frame attributes, send immutable models only on first use. */
export class Motion implements Drawing {
  private stream=new Float64Array(65536);
  private bytes=new Uint8Array(this.stream.buffer);
  private ink=new Uint8ClampedArray();
  private offset=0;
  private known=new WeakSet<Geometry>();
  private revision=-1;
  private readonly pending:{started:number,deliver?: (image:Image)=>void}[]=[];
  private readonly spare:Pick<Image,'commands'|'ink'>[]=[];
  private worker?:Worker;
  private ready=false;
  private waiting=0;
  private failed=false;
  constructor(private a:Arena,private redraw:()=>void) {}

  start(){
    if(this.worker || this.failed)return;
    if(typeof ZOO_MOTION==='undefined'||typeof Worker==='undefined'||(navigator.hardwareConcurrency||2)<2){this.failed=true;return;}
    try {
      this.worker=embeddedWorker(ZOO_MOTION,'Zoo motion');
      this.worker.onerror=e=>{e.preventDefault(); this.stop();};
      this.worker.onmessageerror=()=>this.stop();
      this.worker.onmessage=({data}:MessageEvent<Image|'ready'>)=>{
        if(data==='ready'){this.ready=true;return;}
        this.waiting=0;
        const send=this.pending.shift()?.deliver;
        this.spare.push(data);
        send?.(data);
      };
    } catch {this.stop();}
  }
  private stop(){
    this.dispose();
    this.redraw();
  }
  dispose(){
    this.worker?.terminate(); this.worker=undefined;
    this.failed=true;this.ready=false;this.pending.length=this.spare.length=0;
  }
  cancel(){for(const item of this.pending)item.deliver=undefined;}
  get busy(){
    // A background tab, a screenshot or a long load can suspend the main
    // thread while a result is already waiting to be delivered. Only give
    // up after several active frames with no response to a full queue.
    if(this.pending.length<2)return false;
    if(++this.waiting>=6 && performance.now()-this.pending[0].started>800)this.stop();
    return this.pending.length>=2;
  }
  get available(){return this.ready&&!this.busy;}
  private space(n:number){
    const end=this.offset+n;
    if(end<=this.stream.length)return;
    const before=this.stream;
    this.stream=new Float64Array(Math.max(end,before.length*2));
    this.stream.set(before);
    this.bytes=new Uint8Array(this.stream.buffer);
  }
  private put(...values:number[]){
    this.space(values.length);
    for(let i=0;i<values.length;i++) this.stream[this.offset++]=values[i];
  }
  private data(at:number,size:number){
    if(!at||!size)return;
    const words=(size+7)>>>3;
    this.space(words+3);
    this.put(Op.Data,at,size);
    this.bytes.set(this.a.b.subarray(at,at+size),this.offset*8);
    this.offset+=words;
  }
  form(g:Geometry,indices:number){
    if(this.known.has(g))return;
    this.known.add(g);
    this.data(g.v,g.n*16);this.data(g.leaf,g.n*16);this.data(g.index,indices*4);
    this.data(g.bounds,(1+Math.ceil(g.n/192))*24);
  }
  private shift(pan:Pan,base:BufferPair,film:number,samples:number){
    const {width:w,height:h,dx,dy,previous,kept}=pan;
    // Scroll the worker's exact previous background. Only the new strips
    // of ground, wall and water need to travel with the poses.
    this.put(Op.Shift,dx,dy,previous);
    const mx=Math.abs(dx),my=Math.abs(dy);
    for(const p of [base.pixels,base.depth]) {
      if(my)this.data(p+(dy>0?0:h-my)*w*4,my*w*4);
      if(mx)for(let y=dy>0?my:0,end=dy>0?h:h-my;y<end;y++)
        this.data(p+(y*w+(dx>0?0:w-mx))*4,mx*4);
    }
    this.data(film+kept*12,(samples-kept)*12);
  }
  begin(lens:Lens,revision:number,size:number,base:BufferPair,film:number,samples:number,pan?:Pan){
    const back=this.spare.pop();
    if(back){
      this.stream=back.commands;
      this.ink=back.ink;
    }else if(!this.stream.byteLength) {
      this.stream=new Float64Array(65536);
      this.ink=new Uint8ClampedArray();
    }
    this.bytes=new Uint8Array(this.stream.buffer);
    this.offset=0;
    this.data(lens[0],48);
    if(revision!==this.revision) {
      if(pan && this.revision===revision-1 && this.revision>=0 && pan.previous>=0)
        this.shift(pan,base,film,samples);
      else {
        this.data(base.pixels,size);this.data(base.depth,size);
        this.data(film,samples*12);
      }
      this.revision=revision;
    }
  }
  paint(both:boolean,opacity:number,lit:boolean){this.put(Op.Paint,+both,opacity,+lit);}
  bounds(p:number){this.put(Op.Bounds,p);}
  leaves(p:number){this.put(Op.Leaves,p);}
  mesh(v:number,n:number,index:number,count:number,scratch:number,m:number,r:number,g:number,b:number){
    this.data(m,64);
    this.put(Op.Mesh,v,n,index,count,scratch,m,r,g,b);
  }
  bend(v:number,n:number,index:number,count:number,scratch:number,m:number,r:number,g:number,b:number,flex:number){
    this.data(m,64);this.data(flex,112);
    this.put(Op.Bend,v,n,index,count,scratch,m,r,g,b,flex);
  }
  animals(){this.put(Op.Animals);}
  halos(p:number,c:number,n:number,level:number){
    this.data(p,n*12); this.data(c,n*16);
    this.put(Op.Halos,p,c,n,level);
  }
  showers(p:number,n:number,snow:boolean,level:number,t:number,span:number,x:number,y:number,z:number){
    this.data(p,n*12);
    this.put(Op.Showers,p,n,+snow,level,t,span,x,y,z);
  }
  guides(p:number,c:number,n:number,scratch:number){
    this.data(p,n*12);this.data(c,n*16);
    this.put(Op.Guides,p,c,n,scratch);
  }
  shadows(p:number,n:number){this.data(p,n*36);this.put(Op.Shadows,p,n);}
  dyes(p:number){this.data(p,36);this.put(Op.Dye,p);}
  walkers(p:number,n:number){this.data(p,n*64);this.put(Op.Walkers,p,n);}
  visitors(v:number,count:number,p:number,n:number,scratch:number){
    this.data(p,n*64);
    this.put(Op.Visitors,v,count,p,n,scratch);
  }
  send(width:number,height:number,lens:Lens,base:BufferPair,live:BufferPair,film:number,samples:number,deliver:(img:Image)=>void,crop?:Crop){
    if(this.ink.length!==width*height*4)this.ink=new Uint8ClampedArray(width*height*4);
    const frame:Frame={width,height,lens,crop,bytes:this.a.b.length,film,samples,
      base:{pixels:base.pixels,depth:base.depth},target:{pixels:live.pixels,depth:live.depth},
      commands:this.stream,length:this.offset,ink:this.ink};
    this.pending.push({deliver,started:performance.now()});
    try { this.worker!.postMessage(frame,[this.stream.buffer,this.ink.buffer]); }
    catch {this.stop();}
  }
}

/** This decoder also runs against the synchronous renderer in tests. */
export function execute(k:Kernel,frame:Frame):Image {
  const t=performance.now(), {width,height,bytes,lens,base,target,commands:q,length,samples,film,ink,crop}=frame;
  const missing=bytes-k.memory.buffer.byteLength;
  if(missing>0)k.memory.grow(missing/65536);
  const mem=new Uint8Array(k.memory.buffer), stream=new Uint8Array(q.buffer);
  k.target(target.pixels,target.depth,width,height);
  let animals=0,rounds=0,started=false,marks=0,lights=0,rain=0;
  for(let i=0;i<length;){
    const op=q[i++];
    if(op===Op.Shift){
      const dx=q[i++],dy=q[i++],before=q[i++];
      const shift=(dx+dy*width)*4;
      for(const ptr of [base.pixels,base.depth])
        mem.copyWithin(ptr+Math.max(0,shift),ptr-Math.min(0,shift),ptr+ink.length-Math.max(0,shift));
      if(film&&before)k.slide(film,before,dx,dy);
      continue;
    }
    if(op===Op.Data){
      const ptr=q[i++],size=q[i++];
      mem.set(stream.subarray(i*8,i*8+size),ptr);
      i+=(size+7)>>>3;
      continue;
    }
    if(!started) {
      k.camera(...lens);
      if(crop)k.rescale(base.pixels,base.depth,...crop);
      else {
        mem.copyWithin(target.pixels,base.pixels,base.pixels+ink.length);
        mem.copyWithin(target.depth,base.depth,base.depth+ink.length);
      }
      started=true;
    }
    switch(op){
      case Op.Halos:lights=i;i+=4;break;
      case Op.Showers:rain=i;i+=9;break;
      case Op.Guides:marks=i;i+=4;break;
      case Op.Paint:k.paint(!!q[i++],q[i++],!!q[i++]);break;
      case Op.Bounds:k.bounds(q[i++]);break;
      case Op.Leaves:k.leaves(q[i++]);break;
      case Op.Mesh:k.mesh(q[i++],q[i++],q[i++],q[i++],q[i++],q[i++],q[i++],q[i++],q[i++]);break;
      case Op.Bend:k.bend(q[i++],q[i++],q[i++],q[i++],q[i++],q[i++],q[i++],q[i++],q[i++],q[i++]);break;
      case Op.Walkers:k.walkers(q[i++],q[i++]);rounds=k.rounded();break;
      case Op.Visitors:k.visitors(q[i++],q[i++],q[i++],q[i++],q[i++]);break;
      case Op.Shadows:k.shadows(q[i++],q[i++]);break;
      case Op.Dye:k.dyes(q[i++]);break;
      case Op.Animals:animals=k.faces();break;
      default:throw new Error('Unknown park drawing operation');
    }
  }
  if(samples&&crop)k.glassAt(film,samples,...crop);
  else if(samples)k.reflect(film,samples);
  if(lights)k.halos(q[lights],q[lights+1],q[lights+2],q[lights+3]);
  if(rain)k.showers(q[rain],q[rain+1],!!q[rain+2],q[rain+3],q[rain+4],q[rain+5],q[rain+6],q[rain+7],q[rain+8]);
  if(marks)k.guides(q[marks],q[marks+1],q[marks+2],q[marks+3]);
  ink.set(mem.subarray(target.pixels,target.pixels+ink.length));
  return {ink,commands:q,triangles:k.faces(),animals,rounds,ms:performance.now()-t};
}
