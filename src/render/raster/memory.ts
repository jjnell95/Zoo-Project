// Runtime for the optional orthographic park pass in assembly/park.ts.
// Compile lazily, keep one module across parks, give each view its own arena.
declare const ZOO_RASTER: string;
export interface Kernel {
  memory: WebAssembly.Memory;
  target(color:number, depth:number, w:number, h:number): void;
  clip(x:number, y:number, w:number, h:number): void;
  clear(color:number): void;
  camera(m:number, scale:number, sx:number, sy:number, sz:number, r:number, g:number, b:number): void;
  paint(twoSided:boolean, alpha:number, lit:boolean):void;
  mesh(v:number, n:number, index:number, count:number, scratch:number, m:number, r:number, g:number, b:number): void;
  board(bytes:number,side:number,grass:number,plume:number):void;
  record(at:number,capacity:number):void;
  recorded(start:number):number;
  slide(at:number,n:number,dx:number,dy:number):number;
  reflect(at:number,n:number):void;
  inlays(data:number,w:number,h:number):void;
  leaves(offsets:number):void;
  illumination(p:number,w:number,h:number,scale:number,x:number,z:number,r:number,g:number,b:number,a:number,d:number,e:number):void;
  halos(pos:number,color:number,count:number,level:number):void;
  showers(seeds:number,count:number,snow:boolean,level:number,time:number,span:number,x:number,y:number,z:number):void;
  earth(soil:number,shade:number,heat:number,w:number,h:number,sw:number,sh:number,scale:number,pad:number,rain:number,snow:number,dusk:number,grid:boolean):void;
  rescale(p:number,z:number,sx:number,sy:number,tx:number,ty:number):void;
  glassAt(at:number,n:number,sx:number,sy:number,tx:number,ty:number):void;
  ground(on:boolean):void;
  packets(v:number,n:number,out:number):void;
  bounds(p:number):void;
  guides(p:number,c:number,n:number,scratch:number):void;
  shadows(p:number,n:number):void;
  dyes(d:number):void;
  walkers(p:number,n:number):void;
  rounded():number;
  visitors(form:number,count:number,spots:number,people:number,scratch:number):void;
  bend(v:number,n:number,idx:number,count:number,scratch:number,m:number,r:number,g:number,b:number,bends:number):void;
  faces():number;
}
let library: WebAssembly.Module | undefined;
export function parkKernel():Kernel|null {
  if (typeof ZOO_RASTER === 'undefined' || typeof WebAssembly === 'undefined') return null;
  try {
    library ??= new WebAssembly.Module(Uint8Array.from(atob(ZOO_RASTER), c=>c.charCodeAt(0)));
    return new WebAssembly.Instance(library).exports as unknown as Kernel;
  } catch { return null; } // e.g. a content policy prohibits WebAssembly
}

// Byte offsets remain valid even across memory growth. Never retain a
// subarray across a reserve. Size classes let transient LODs recycle space.
export class Arena {
  f!: Float32Array<ArrayBuffer>;
  u!: Uint32Array<ArrayBuffer>;
  b!: Uint8Array<ArrayBuffer>;
  private readonly bins = new Map<number, number[]>();
  private top = 65536; // first page reserved for the module
  constructor(readonly k: Kernel) { this.refresh(); }
  private refresh() {
    const b = this.k.memory.buffer;
    this.f = new Float32Array(b); this.u = new Uint32Array(b); this.b = new Uint8Array(b);
  }
  /** A block's first four bytes (before the returned address) store its size. */
  take(bytes:number) {
    if (bytes > 128*1024*1024 || !(bytes >= 0)) throw new RangeError('Oversize park buffer');
    const n = 2**Math.ceil(Math.log2(Math.max(64, bytes)));
    const spare = this.bins.get(n)?.pop();
    if (spare !== undefined) return spare;
    const ptr = this.top + 16;
    const end = ptr + n;
    if (end > this.b.byteLength) {
      if (end > 256*1024*1024) throw new RangeError('Park buffer budget exceeded');
      this.k.memory.grow((Math.ceil(end / 8388608)*8388608 - this.b.byteLength)/65536);
      this.refresh();
    }
    this.top = end;
    this.u[(ptr-4)>>2] = n;
    return ptr;
  }
  free(ptr:number) {
    if (!ptr) return;
    const n = this.u[(ptr-4)>>2];
    let items = this.bins.get(n);
    if (!items) this.bins.set(n,items=[]);
    items.push(ptr);
  }
}

export class BufferSlot {
  ptr = 0;
  private capacity = 0;
  constructor(private arena:Arena) {}
  reserve(bytes:number) {
    if (bytes > this.capacity) {
      this.arena.free(this.ptr);
      this.ptr = this.arena.take(bytes);
      this.capacity = 2**Math.ceil(Math.log2(Math.max(64,bytes)));
    }
    return this.ptr;
  }
}
