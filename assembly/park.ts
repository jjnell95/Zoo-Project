// The orthographic park pass for low throughput adapters. Coordinates are
// genuine 3D positions from the same meshes and skeletons as the WebGL pass.
// The caller owns all buffers. No managed allocation in the inner loops.
// Float depth grows towards the camera and is independent of camera pans.
// Rows run from bottom to top, as in an unflipped WebGL texture.

import { locate, texel } from './garden';
export { earth, illumination } from './garden';

let material:i32=0;
let guiding:bool=false;
export function ground(on:bool):void { material=on?1:0; }

let width: i32 = 0, height: i32 = 0;
let pixels: usize = 0, depth: usize = 0;
let xMin: i32 = 0, xMax: i32 = 0, yMin: i32 = 0, yMax: i32 = 0;
let px: f32 = 1, sunX: f32 = 0, sunY: f32 = 0, sunZ: f32 = 0;
let lightR: f32 = 1, lightG: f32 = 1, lightB: f32 = 1;
let twoSides: bool = false, opacity: u32 = 256, shade: bool = true;
let nFaces: i32 = 0;

// World -> framebuffer matrix, stored as three rows of four floats.
let xx: f32, xy: f32, xz: f32, xt: f32;
let yx: f32, yy: f32, yz: f32, yt: f32;
let zx: f32, zy: f32, zz: f32, zt: f32;

export function target(col: usize, z: usize, w: i32, h: i32): void {
  pixels = col; depth = z; width = w; height = h;
  clip(0, 0, w, h);
}

export function clip(x: i32, y: i32, w: i32, h: i32): void {
  xMin = max(0, x); yMin = max(0, y);
  xMax = min(width, x + w); yMax = min(height, y + h);
}

export function clear(color: u32): void {
  const bytes = (xMax - xMin) << 2;
  if (bytes <= 0 || yMax <= yMin) return;
  let offset = (xMin + yMin * width) << 2;
  for (let x = 0; x < bytes; x += 4) store<u32>(pixels + offset + x, color);
  for (let y = yMin; y < yMax; y++, offset += width << 2) {
    if (y > yMin) memory.copy(pixels + offset, pixels + offset - (width << 2), bytes);
    memory.fill(depth + offset, 0, bytes);
  }
}

export function camera(m: usize, scale: f32, sx: f32, sy: f32, sz: f32, r: f32, g: f32, b: f32): void {
  xx = load<f32>(m); xy = load<f32>(m,4); xz = load<f32>(m,8); xt = load<f32>(m,12);
  yx = load<f32>(m,16); yy = load<f32>(m,20); yz = load<f32>(m,24); yt = load<f32>(m,28);
  zx = load<f32>(m,32); zy = load<f32>(m,36); zz = load<f32>(m,40); zt = load<f32>(m,44);
  px = scale;
  locate(m);
  sunX = (xx*sx + xy*sy + xz*sz) / scale;
  sunY = (yx*sx + yy*sy + yz*sz) / scale;
  sunZ = zx*sx + zy*sy + zz*sz;
  lightR = r; lightG = g; lightB = b;
  nFaces = 0;
}

export function faces(): i32 { return nFaces; }

export function paint(doubleSided: bool, alpha: u32, lit: bool): void {
  twoSides = doubleSided; opacity = alpha; shade = lit;
}

@inline function mix(a: u32, b: u32, t: u32): u32 {
  let rb = a & 0xff00ff, g = a & 0xff00;
  rb += ((((b & 0xff00ff) - rb) * t) >> 8);
  g += ((((b & 0xff00) - g) * t) >> 8);
  return 0xff000000 | (rb & 0xff00ff) | (g & 0xff00);
}

@inline function rgb(r: f32, g: f32, b: f32): u32 {
  return 0xff000000 | min(<u32>r, 255) | (min(<u32>g,255)<<8) | (min(<u32>b,255)<<16);
}

@inline function tone(c: u32, r: f32, g: f32, b: f32): u32 {
  return rgb(<f32>(c&255)*r, <f32>((c>>8)&255)*g, <f32>((c>>16)&255)*b);
}

// Water and tank walls are stationary. Keep their individual depth
// samples in draw order so moving animals can swim between two panes.
// Only record clear lines of sight through the static landscape. A
// full buffer always falls back to ordinary drawing for this view.
let film:usize=0, filmEnd:usize=0, overflow:bool=false;
export function record(at:usize,capacity:i32):void {
  film=at; filmEnd=at+<usize>capacity*12; overflow=false;
}
export function recorded(start:usize):i32 {
  const n=overflow?-1:<i32>((film-start)/12);
  film=0; return n;
}
export function reflect(at:usize,n:i32):void {
  for(let p=at,end=at+<usize>n*12;p<end;p+=12) {
    const q=load<usize>(p);
    if(load<f32>(p,4)<=load<f32>(depth+q))continue;
    const c=load<u32>(p,8);
    store<u32>(pixels+q,mix(load<u32>(pixels+q), c, c>>24));
  }
}
export function slide(at:usize,n:i32,dx:i32,dy:i32):i32 {
  let out=at;
  for(let p=at,end=at+<usize>n*12;p<end;p+=12) {
    const old=load<i32>(p)>>2;
    const x=old%width+dx, q=old+dx+dy*width;
    if(<u32>x>=<u32>width || <u32>q>=<u32>(width*height))continue;
    store<i32>(out,q<<2);
    store<u64>(out,load<u64>(p,4),4);
    out+=12;
  }
  return <i32>((out-at)/12);
}

// The first memory page belongs to the module. Reuse this small lookup
// table for horizontal samples and the glass pass. No per-frame allocation.
const table=memory.data(32768);
const COLUMNS=4096;

// A change of orthographic scale, with the viewing direction fixed,
// preserves depth. Always filter the original surfaces. Moving models still
// use the new projection at full resolution, including behind glass.
export function rescale(src:usize,z:usize,sx:f32,sy:f32,tx:f32,ty:f32):void {
  for(let first=0;first<width;first+=COLUMNS) {
    const last=min(first+COLUMNS,width);
    // An offset is naturally four-byte aligned. The two low bits record
    // whether there is a right neighbor and which sample supplies depth.
    for(let x=first,p=table;x<last;x++,p+=8) {
      const u=max<f32>(0,min<f32>(<f32>(width-1),tx+<f32>x*sx)), x0=<i32>u;
      store<i32>(p,(x0<<2)|(<i32>(x0+1<width)<<1)|(<i32>(u+.5)-x0));
      store<u32>(p,<u32>((u-<f32>x0)*256),4);
    }
    for(let y=0;y<height;y++) {
      const v=max<f32>(0,min<f32>(<f32>(height-1),ty+<f32>y*sy)), y0=<i32>v;
      const row=src+((y0*width)<<2), row2=src+((min(y0+1,height-1)*width)<<2);
      const fy=<u32>((v-<f32>y0)*256), nearest=z+((<i32>(v+.5)*width)<<2);
      const end=(last+y*width)<<2;
      for(let q=(first+y*width)<<2,p=table;q<end;q+=4,p+=8) {
        const col=load<u32>(p), fx=load<u32>(p,4), x0=col&~3, x1=x0+((col&2)<<1);
        const a=mix(load<u32>(row+x0),load<u32>(row+x1),fx);
        const b=mix(load<u32>(row2+x0),load<u32>(row2+x1),fx);
        store<u32>(pixels+q,mix(a,b,fy));
        store<f32>(depth+q,load<f32>(nearest+x0+((col&1)<<2)));
      }
    }
  }
}

// Glass can occupy hundreds of thousands of pixels in an aquarium. Map
// the endpoints once per source column and row, keeping the original order
// of panes and their individual depths where multiple walls overlap.
function ranges(p:usize,length:i32,offset:f32,scale:f32):void {
  for(let i=0;i<length;i++,p+=8){
    const x=<f32>i-offset-.5;
    store<i32>(p,max(0,<i32>Mathf.ceil(x*scale)));
    store<i32>(p,min(length,<i32>Mathf.ceil((x+1)*scale)),4);
  }
}
export function glassAt(at:usize,n:i32,sx:f32,sy:f32,tx:f32,ty:f32):void {
  const ax:f32=1/sx, ay:f32=1/sy, lookup=width+height<=COLUMNS && n>width+height;
  const rows=table+(width<<3);
  if(lookup){ ranges(table,width,tx,ax); ranges(rows,height,ty,ay); }
  for(let p=at,end=at+<usize>n*12;p<end;p+=12){
    const i=load<i32>(p)>>2;
    let left:i32,right:i32,bottom:i32,top:i32;
    if(lookup) {
      const col=table+((i%width)<<3);
      left=load<i32>(col); right=load<i32>(col,4);
      if(left>=right)continue;
      const row=rows+((i/width)<<3);
      bottom=load<i32>(row);top=load<i32>(row,4);
    } else {
      const xx=<f32>(i%width)-tx-.5, yy=<f32>(i/width)-ty-.5;
      left=max(0,<i32>Mathf.ceil(xx*ax)); right=min(width,<i32>Mathf.ceil((xx+1)*ax));
      if(left>=right)continue;
      bottom=max(0,<i32>Mathf.ceil(yy*ay)); top=min(height,<i32>Mathf.ceil((yy+1)*ay));
    }
    const c=load<u32>(p,8), d=load<f32>(p,4);
    for(let y=bottom;y<top;y++)for(let x=left;x<right;x++) {
      const q=(x+width*y)<<2;
      if(d>load<f32>(depth+q))store<u32>(pixels+q,mix(load<u32>(pixels+q), c, c>>24));
    }
  }
}

// The board contains the exact silhouettes used by the WebGL foliage shader.
// Two rows give affine UVs for the current triangle (orthographic camera).
let boardData:usize=0, side:i32=0, grass:i32, plume:i32;
// Trail markings are printed from the player's actual inlay sheet.
// The canvas stores its top row first and Three.js flips that row on upload.
let sheet:usize=0, sw:i32, sh:i32;
export function inlays(data:usize,w:i32,h:i32):void { sheet=data;sw=w;sh=h; }
let mapped:bool=false, leafUV:usize=0;
let ux:f32,uy:f32,u0:f32,vx:f32,vy:f32,v0:f32;
export function board(data:usize,width:i32,blade:i32,spike:i32):void {
  boardData=data;side=width;grass=blade;plume=spike;
}
@inline function U(a:usize):f32 {
  if(leafUV)return load<f32>(a+leafUV,8)*<f32>(sheet?sw:side);
  const corner=load<u8>(a,15);
  return <f32>(((corner<84?grass:plume)%6)*128+(corner&1)*125)+1.5;
}
@inline function V(a:usize):f32 {
  if(sheet)return (1-load<f32>(a+leafUV,12))*<f32>sh;
  if(leafUV)return load<f32>(a+leafUV,12)*<f32>side;
  const corner=load<u8>(a,15);
  return <f32>(((corner<84?grass:plume)/6)*128+((corner>>1)&1)*125)+1.5;
}

// Span end is exclusive. Only shared, exactly horizontal edges need
// special treatment, handled by skipping an empty half below.
function rows(y0: i32, y1: i32, l: f32, dl: f32, r: f32, dr: f32,
              x0: f32, start: f32, dzdx: f32, dzdy: f32, color: u32): void {
  for (let y = y0; y < y1; y++, l += dl, r += dr, start += dzdy) {
    const a = max(xMin, <i32>Mathf.ceil(l)), b = min(xMax, <i32>Mathf.ceil(r));
    if (a >= b) continue;
    const at = width * y;
    let z = start + (<f32>a - x0) * dzdx;
    if (mapped) {
      const u=uy*<f32>y+u0, v=vy*<f32>y+v0;
      if(sheet) {
        for(let x=a;x<b;x++,z+=dzdx) {
          const i=(at+x)<<2;
          if(z<=load<f32>(depth+i))continue;
          const tx=<i32>(u+ux*<f32>x),ty=<i32>(v+vx*<f32>x);
          if(<u32>tx>=<u32>sw || <u32>ty>=<u32>sh)continue;
          const tex=load<u32>(sheet+((tx+ty*sw)<<2));
          if(tex>>24<107)continue;
          store<u32>(pixels+i,tone(tex,lightR,lightG,lightB));store<f32>(depth+i,z);
        }
        continue;
      }
      for(let x=a;x<b;x++,z+=dzdx) {
        const i=(at+x)<<2;
        if(z<=load<f32>(depth+i))continue;
        const tx=<i32>(u+ux*<f32>x), ty=<i32>(v+vx*<f32>x);
        if(<u32>tx>=<u32>side || <u32>ty>=<u32>side)continue;
        const tex=load<u32>(boardData+((tx+ty*side)<<2));
        if((tex>>24)<88)continue;
        const gain:f32=.66+<f32>(tex&255)*.0021;
        const paint=tone(color,gain,gain,gain);
        if(opacity==256){ store<u32>(pixels+i,paint); store<f32>(depth+i,z); }
        else store<u32>(pixels+i,mix(load<u32>(pixels+i),paint,opacity));
      }
      continue;
    }
    if (material) {
      const kind=<i32>(color>>24);
      for(let x=a; x<b; x++,z+=dzdx) {
        const q=(at+x)<<2;
        if (z<=load<f32>(depth+q))continue;
        store<u32>(pixels+q,texel(color,kind,x,y,z));
        store<f32>(depth+q,z);
      }
      continue;
    }
    if(guiding) {
      // The same selection ink as the two WebGL passes. A wall in
      // front leaves a faint outline so the player can still follow it.
      for(let i=(at+a)<<2,end=(at+b)<<2;i<end;i+=4,z+=dzdx) {
        const t=z+.006<load<f32>(depth+i)?(opacity*72)>>8:opacity;
        store<u32>(pixels+i,mix(load<u32>(pixels+i),color,t));
      }
      continue;
    }
    if(film) {
      for(let i=(at+a)<<2,end=(at+b)<<2;i<end;i+=4,z+=dzdx) {
        if(z<=load<f32>(depth+i))continue;
        if(film>=filmEnd){ overflow=true;break; }
        store<i32>(film,i); store<f32>(film,z,4);
        store<u32>(film,(color&0xffffff)|(min<u32>(255,opacity)<<24),8);
        film+=12;
      }
      continue;
    }
    for (let i = (at + a) << 2, end = (at + b) << 2; i < end; i += 4, z += dzdx) {
      if (z <= load<f32>(depth + i)) continue;
      if (opacity == 256) {
        store<u32>(pixels + i, color);
        store<f32>(depth + i, z);
      } else {
        store<u32>(pixels + i, mix(load<u32>(pixels + i), color, opacity));
      }
    }
  }
}

function tri(a: usize, b: usize, c: usize, red: f32, green: f32, blue: f32): void {
  let ax = load<f32>(a), bx = load<f32>(b), cx = load<f32>(c);
  let ay = load<f32>(a,4), by = load<f32>(b,4), cy = load<f32>(c,4);
  const area = (bx-ax)*(cy-ay) - (cx-ax)*(by-ay);
  if (area < 0.000001 && (!twoSides || area > -0.000001)) return;
  if (min(ax,min(bx,cx)) >= <f32>xMax || max(ax,max(bx,cx)) < <f32>xMin) return;
  const tag=load<u8>(a,15);
  mapped=leafUV!=0 || (material!=0&&tag>=80&&tag<88);
  if(mapped) {
    const u=U(a), v=V(a), dx=U(b)-u,dy=U(c)-u,ex=V(b)-v,ey=V(c)-v;
    ux=(dx*(cy-ay)-dy*(by-ay))/area; uy=(dy*(bx-ax)-dx*(cx-ax))/area;
    vx=(ex*(cy-ay)-ey*(by-ay))/area; vy=(ey*(bx-ax)-ex*(cx-ax))/area;
    u0=u-ux*ax-uy*ay;v0=v-vx*ax-vy*ay;
  }
  let az = load<f32>(a,8), bz = load<f32>(b,8), cz = load<f32>(c,8);
  let tmp: f32;
  if (ay > by) { tmp=ay; ay=by; by=tmp; tmp=ax; ax=bx; bx=tmp; tmp=az; az=bz; bz=tmp; }
  if (ay > cy) { tmp=ay; ay=cy; cy=tmp; tmp=ax; ax=cx; cx=tmp; tmp=az; az=cz; cz=tmp; }
  if (by > cy) { tmp=by; by=cy; cy=tmp; tmp=bx; bx=cx; cx=tmp; tmp=bz; bz=cz; cz=tmp; }
  const y0 = max(yMin, <i32>Mathf.ceil(ay)), y2 = min(yMax, <i32>Mathf.ceil(cy));
  if (y2 <= y0) return;
  const y1 = min(y2,max(y0,<i32>Mathf.ceil(by)));
  const abx = bx-ax, acx = cx-ax, aby = by-ay, acy = cy-ay;
  const abz = bz-az, acz = cz-az;
  const cross = abx*acy - acx*aby, inv: f32 = 1.0 / cross;
  const dx: f32 = (abz*acy - acz*aby)*inv, dy: f32 = (acz*abx - abz*acx)*inv;
  let lum: f32 = 1;
  if (shade) {
    // The projected depth gradient gives the camera-space face normal.
    const nx = -dx*px, ny = -dy*px;
    const lambert = max<f32>(0,(nx*sunX + ny*sunY + sunZ) / Mathf.sqrt(1 + nx*nx + ny*ny));
    lum = 0.72 + 0.43*lambert;
  }
  let color = guiding ? load<u32>(a,12) : tone(load<u32>(a,12),red*lightR*lum, green*lightG*lum, blue*lightB*(0.90*lum+0.1));
  if (material) color=(color&0xffffff)|(load<u32>(a,12)&0xff000000);
  const long = acx/acy;
  if (y0 < y1) {
    const short = abx/aby, off = <f32>y0 - ay;
    const dl = cross > 0 ? long : short, dr = cross > 0 ? short : long;
    rows(y0, y1, ax + dl*off, dl, ax + dr*off, dr, ax, az + dy*off, dx, dy, color);
  }
  if (y1 < y2) {
    const short = (cx-bx)/(cy-by), off = <f32>y1 - by;
    const l0 = ax + long*(<f32>y1-ay), l1 = bx + short*off;
    if (cross > 0) rows(y1,y2,l0,long,l1,short,bx,bz + dy*off,dx,dy,color);
    else rows(y1,y2,l1,short,l0,long,bx,bz + dy*off,dx,dy,color);
  }
}

// Pack positions and RGB into a screen vertex (16 bytes). Indexed and
// unindexed drawing both read the first vertex's colour for each face.
@inline function project(out: usize, x: f32, y: f32, z: f32, color: u32): void {
  store<f32>(out, xx*x + xy*y + xz*z + xt);
  store<f32>(out, yx*x + yy*y + yz*z + yt,4);
  store<f32>(out, zx*x + zy*y + zz*z + zt,8);
  store<u32>(out,color,12);
}

/** Draw the original ground strips after the panes without writing depth.
 * Position triples and linear RGBA quads are copied from the marks mesh. */
export function guides(p:usize,c:usize,n:i32,scratch:usize):void {
  guiding=true; paint(true,256,false);
  for(let i=0;i+2<n;i+=3,p+=36,c+=48) {
    const ink=rgb(255*Mathf.sqrt(load<f32>(c)),255*Mathf.sqrt(load<f32>(c,4)),255*Mathf.sqrt(load<f32>(c,8)));
    opacity=min<u32>(256,<u32>((load<f32>(c,12)+load<f32>(c,28)+load<f32>(c,44))*(256.0/3.0)));
    project(scratch, load<f32>(p),load<f32>(p,4),load<f32>(p,8),ink);
    project(scratch+16,load<f32>(p,12),load<f32>(p,16),load<f32>(p,20),ink);
    project(scratch+32,load<f32>(p,24),load<f32>(p,28),load<f32>(p,32),ink);
    tri(scratch,scratch+16,scratch+32,1,1,1);
  }
  guiding=false;
  nFaces+=n/3;
}

function draw(out: usize, index: usize, count: i32, r: f32, g: f32, b: f32): void {
  nFaces += count/3;
  if (index == 0) {
    for (let i = 0; i+2 < count; i += 3, out += 48) tri(out,out+16,out+32,r,g,b);
  } else {
    for (let j = 0; j+2 < count; j += 3, index += 12) {
      tri(out+(load<usize>(index)<<4),out+(load<usize>(index,4)<<4),out+(load<usize>(index,8)<<4),r,g,b);
    }
  }
}

let fabrics: usize = 0;
export function dyes(d: usize): void { fabrics=d; }
let foliage: usize = 0;
export function leaves(offsets: usize): void { foliage = offsets; }

// Per-mesh bounds followed by bounds for packets of 64 consecutive faces.
// Terrain chunks and the park-wide water surface are spatially ordered.
// A narrow exposed strip usually needs only a handful of those packets.
const PACKET=192;
function box(v:usize,n:i32,b:usize):void {
  let x: f32=1e6, y:f32=1e6, z:f32=1e6, x1:f32=-1e6, y1:f32=-1e6, z1:f32=-1e6;
  for(let i=0;i<n;i++,v+=16) {
    const a=load<f32>(v), t=load<f32>(v,4), c=load<f32>(v,8);
    x=min(x,a); y=min(y,t); z=min(z,c);
    x1=max(x1,a); y1=max(y1,t); z1=max(z1,c);
  }
  store<f32>(b,(x+x1)*.5); store<f32>(b,(y+y1)*.5,4); store<f32>(b,(z+z1)*.5,8);
  store<f32>(b,(x1-x)*.5,12); store<f32>(b,(y1-y)*.5,16); store<f32>(b,(z1-z)*.5,20);
}
export function packets(v:usize,n:i32,b:usize):void {
  box(v,n,b);
  for(let i=0;i<n;i+=PACKET) { b+=24; box(v+(i<<4),min(PACKET,n-i),b); }
}

function outside(b:usize,m:usize,margin:f32):bool {
  let x=load<f32>(b), y=load<f32>(b,4), z=load<f32>(b,8);
  let rx=load<f32>(b,12)+margin, ry=load<f32>(b,16)+margin, rz=load<f32>(b,20)+margin;
  if (m) {
    const u=x,v=y,l=z,ru=rx,rv=ry,rl=rz;
    x=load<f32>(m)*u + load<f32>(m,16)*v + load<f32>(m,32)*l + load<f32>(m,48);
    y=load<f32>(m,4)*u + load<f32>(m,20)*v + load<f32>(m,36)*l + load<f32>(m,52);
    z=load<f32>(m,8)*u + load<f32>(m,24)*v + load<f32>(m,40)*l + load<f32>(m,56);
    rx=abs(load<f32>(m))*ru + abs(load<f32>(m,16))*rv + abs(load<f32>(m,32))*rl;
    ry=abs(load<f32>(m,4))*ru + abs(load<f32>(m,20))*rv + abs(load<f32>(m,36))*rl;
    rz=abs(load<f32>(m,8))*ru + abs(load<f32>(m,24))*rv + abs(load<f32>(m,40))*rl;
  }
  const u=xx*x+xy*y+xz*z+xt;
  const du=abs(xx)*rx+abs(xy)*ry+abs(xz)*rz+1;
  if(u+du < <f32>xMin || u-du >= <f32>xMax) return true;
  const v=yx*x+yy*y+yz*z+yt;
  const dv=abs(yx)*rx+abs(yy)*ry+abs(yz)*rz+1;
  return v+dv < <f32>yMin || v-dv >= <f32>yMax;
}

let limits:usize=0;
export function bounds(p:usize):void { limits=p; }

// Input matrices are column-major, the same layout as THREE.Matrix4.
export function mesh(verts: usize, size: i32, index: usize, count: i32, scratch: usize, m: usize,
                     r: f32, g: f32, b: f32): void {
  const all=limits;
  limits=0;
  if(all && outside(all,m,foliage?0.6:0)) { foliage=0; fabrics=0; return; }
  if(all && size>PACKET && !index && !foliage && !fabrics) {
    for(let i=0, packet=all+24;i<size;i+=PACKET,packet+=24) {
      if(outside(packet,m,0))continue;
      const n=min(PACKET,size-i);
      group(verts+(i<<4),n,0,n,scratch,m,r,g,b);
    }
  } else group(verts,size,index,count,scratch,m,r,g,b);
}
function group(verts:usize,size:i32,index:usize,count:i32,scratch:usize,m:usize,r:f32,g:f32,b:f32):void {
  for (let i = 0, v = verts, p = scratch; i < size; i++, v += 16, p += 16) {
    const x = load<f32>(v), y = load<f32>(v,4), z = load<f32>(v,8);
    if (!m) project(p,x,y,z,load<u32>(v,12));
    else project(p,
      load<f32>(m)*x + load<f32>(m,16)*y + load<f32>(m,32)*z + load<f32>(m,48),
      load<f32>(m,4)*x + load<f32>(m,20)*y + load<f32>(m,36)*z + load<f32>(m,52),
      load<f32>(m,8)*x + load<f32>(m,24)*y + load<f32>(m,40)*z + load<f32>(m,56),load<u32>(v,12));
  }
  if (fabrics) {
    for(let i=0, p=scratch; i<size; i++, p+=16) {
      const c=load<u32>(p,12), dye=c>>24;
      if (!dye) continue;
      const d=fabrics+(dye-1)*12;
      store<u32>(p,tone(c,load<f32>(d),load<f32>(d,4),load<f32>(d,8)),12);
    }
    fabrics=0;
  }
  if (foliage) {
    const scale = m ? px*Mathf.sqrt(load<f32>(m)*load<f32>(m)+load<f32>(m,4)*load<f32>(m,4)+load<f32>(m,8)*load<f32>(m,8)) : px;
    for(let i=0, p=scratch, q=foliage; i<size; i++, p+=16, q+=16) {
      store<f32>(p,load<f32>(p)+load<f32>(q)*scale);
      store<f32>(p,load<f32>(p,4)+load<f32>(q,4)*scale,4);
    }
    leafUV=foliage-scratch;
    foliage = 0;
  }
  draw(scratch,index,count,r,g,b);
  leafUV=0;
}


// Distant visitors share the same shape, gait, clothing and seat angles as
// people-figure.ts. The two small tags in a vertex select the joint & dye.
export function visitors(form: usize, count: i32, spots: usize, people: i32, scratch: usize): void {
  const hip: f32 = 0.19, shoulder: f32 = 0.308, neck: f32 = 0.318;
  for (let k = 0; k < people; k++, spots += 64) {
    const x0 = load<f32>(spots), y0 = load<f32>(spots,4), z0 = load<f32>(spots,8);
    const a = load<f32>(spots,12), swing = load<f32>(spots,16), sit = load<f32>(spots,20);
    const arms = load<f32>(spots,24), size = load<f32>(spots,28);
    const cx = Mathf.cos(a)*size, sx = Mathf.sin(a)*size, dy: f32 = y0 - (1-Mathf.cos(swing))*0.16*size;
    const cut = <i32>load<f32>(spots,48), brim = load<f32>(spots,52);
    const head = load<f32>(spots,56), girth = load<f32>(spots,60);
    let last = -1, cos: f32 = 1, sin: f32 = 0;
    for (let i = 0, v = form, out = scratch; i < count; i++, v += 16, out += 16) {
      let x = load<f32>(v), y = load<f32>(v,4), z = load<f32>(v,8);
      const limb = load<u8>(v,12), dye = load<u8>(v,13);
      if (limb >= 1 && limb <= 4) {
        const leg = limb <= 2;
        if (limb != last) {
          const angle: f32 = leg ? (limb == 1 ? -swing : swing) + sit : (limb == 3 ? swing : -swing)*0.75 + arms;
          cos = Mathf.cos(angle); sin = Mathf.sin(angle); last = limb;
        }
        const pivot = leg ? hip : shoulder, d = y - pivot;
        const q: f32 = leg && sit > 0.1 ? max<f32>(-0.1,d) : d;
        y = pivot + x*sin + q*cos + (d-q);
        x = x*cos - q*sin;
      } else if (limb == 5 || limb == 6) {
        if (limb == 6 && brim < 0.5) { x = 0; y = neck + 0.05; z = 0; }
        else { x *= head; y = neck + (y-neck)*head; z *= head; }
      } else if (limb == 7) {
        if ((cut & 1)==0) { x = 0; y = hip; z = 0; }
        else if (sit > 0.1) { x += (hip+0.03-y)*0.8; y = hip-0.012+(y-hip)*0.3; }
      }
      if (limb < 5 || limb == 7) { x *= girth; z *= girth; }
      const slot: i32 = dye == 4 ? ((cut & 2) ? 2 : 1) : dye;
      const c = <u32>load<f32>(spots + (slot<<2),32);
      const color = ((c & 255) << 16) | (c & 0xff00) | (c >> 16);
      project(out,x*cx - z*sx + x0,y*size + dy,x*sx + z*cx + z0,color);
    }
    draw(scratch,0,count,1,1,1);
  }
}

// Rigid parts use one matrix. Flexible parts blend up to two quaternion
// joints around their pivots (the same 28-float record as animals-skin.ts).
export function bend(v: usize, size:i32, idx:usize, count:i32, scratch:usize, m:usize,
                     red:f32, green:f32, blue:f32, bends:usize):void {
  for(let i=0, out=scratch; i<size; i++,v+=16,out+=16) {
    let x=load<f32>(v), y=load<f32>(v,4), z=load<f32>(v,8);
      for (let j = 0, bone = bends + 16; j < 2; j++, bone += 48) {
        const flag = load<f32>(bone,12);
        if (flag == 0) break;
        const ox=load<f32>(bone), oy=load<f32>(bone,4), oz=load<f32>(bone,8);
        const a=x-ox, b=y-oy, c=z-oz;
        const d = a*load<f32>(bone,16)+b*load<f32>(bone,20)+c*load<f32>(bone,24)+flag-4;
        if (d <= -1) continue;
        const t: f32 = min<f32>(1,(d+1)*0.5), weight: f32 = t*t*(3-2*t);
        const u = weight*load<f32>(bone,32), vq = weight*load<f32>(bone,36);
        const wq = weight*load<f32>(bone,40), s: f32 = 1-weight+weight*load<f32>(bone,44);
        const mul: f32 = 2/(u*u+vq*vq+wq*wq+s*s);
        const p = vq*c-wq*b+s*a, q=wq*a-u*c+s*b, r=u*b-vq*a+s*c;
        const expand: f32 = 1+weight*load<f32>(bone,28);
        x = ox+(a+(vq*r-wq*q)*mul)*expand;
        y = oy+(b+(wq*p-u*r)*mul)*expand;
        z = oz+(c+(u*q-vq*p)*mul)*expand;
      }
    project(out,
      load<f32>(m)*x + load<f32>(m,16)*y + load<f32>(m,32)*z + load<f32>(m,48),
      load<f32>(m,4)*x + load<f32>(m,20)*y + load<f32>(m,36)*z + load<f32>(m,52),
      load<f32>(m,8)*x + load<f32>(m,24)*y + load<f32>(m,40)*z + load<f32>(m,56),
      load<u32>(v,12));
  }
  draw(scratch,idx,count,red,green,blue);
}


// Project a contact shadow directly from its local slope and bank. Testing
// against depth prevents a path's shade from climbing the side of a building.
export function shadows(p: usize, n: i32): void {
  for (let i=0; i<n; i++,p+=36) {
    const x=load<f32>(p), y: f32=load<f32>(p,4)+0.009, z=load<f32>(p,8);
    const ox=xx*x+xy*y+xz*z+xt, oy=yx*x+yy*y+yz*z+yt, oz=zx*x+zy*y+zz*z+zt;
    const angle=load<f32>(p,12), c=Mathf.cos(angle), s=Mathf.sin(angle);
    const a=load<f32>(p,16), b=load<f32>(p,20), slope=load<f32>(p,24), bank=load<f32>(p,28);
    const ux=(xx*c+xy*slope+xz*s)*a, uy=(yx*c+yy*slope+yz*s)*a, uz=(zx*c+zy*slope+zz*s)*a;
    const vx=(-xx*s+xy*bank+xz*c)*b, vy=(-yx*s+yy*bank+yz*c)*b, vz=(-zx*s+zy*bank+zz*c)*b;
    const determinant=ux*vy-uy*vx;
    if (Mathf.abs(determinant)<0.04) continue;
    const rx=Mathf.abs(ux)+Mathf.abs(vx), ry=Mathf.abs(uy)+Mathf.abs(vy);
    const x0=max(xMin,<i32>Mathf.ceil(ox-rx)), x1=min(xMax,<i32>Mathf.ceil(ox+rx));
    const y0=max(yMin,<i32>Mathf.ceil(oy-ry)), y1=min(yMax,<i32>Mathf.ceil(oy+ry));
    const ax=vy/determinant, ay=-vx/determinant, bx=-uy/determinant, by=ux/determinant;
    const alpha=load<f32>(p,32),square=alpha<0;
    const power: f32=alpha>1.5 ? alpha-2 : Mathf.abs(alpha);
    const edge: f32=square?0.72:alpha>1.5?0.42:0.12;
    for(let j=y0;j<y1;j++){
      const dx=<f32>x0-ox, dy=<f32>j-oy;
      let u=ax*dx+ay*dy, v=bx*dx+by*dy;
      for(let l=x0;l<x1;l++,u+=ax,v+=bx) {
        const q=(j*width+l)<<2;
        const d=square?max(Mathf.abs(u),Mathf.abs(v)):Mathf.sqrt(u*u+v*v);
        if(d>=1 || load<f32>(depth+q)>oz+uz*u+vz*v) continue;
        const t: f32=min<f32>(1,(1-d)/(1-edge));
        store<u32>(pixels+q,mix(load<u32>(pixels+q),0x10131a,<u32>(power*t*t*(3-2*t)*255)));
      }
    }
  }
}

// When a person covers only a handful of pixels, use rounded 3D limbs.
// Intersect each orthographic camera ray with the cylinder and its two
// spherical caps. This retains depth order through rails, crowds and glass.
let bx0:f32, by0:f32, bz0:f32, alongX:f32, alongY:f32, alongZ:f32;
let acrossX:f32, acrossY:f32, acrossZ:f32, upX:f32, upY:f32, upZ:f32, sizePx:f32;
let roundCount:i32 = 0;

export function rounded():i32 { return roundCount; }

function limb(x0:f32,y0:f32,x1:f32,y1:f32,offset:f32,r:f32,hue:u32):void {
  const x=bx0+alongX*x0+acrossX*offset+upX*y0, y=by0+alongY*x0+acrossY*offset+upY*y0;
  const z=bz0+alongZ*x0+acrossZ*offset+upZ*y0;
  const dx=alongX*(x1-x0)+upX*(y1-y0), dy=alongY*(x1-x0)+upY*(y1-y0);
  const dz=alongZ*(x1-x0)+upZ*(y1-y0), rad=r*sizePx;
  const l=max(xMin,<i32>Mathf.ceil(min(x,x+dx)-rad)), right=min(xMax,<i32>Mathf.ceil(max(x,x+dx)+rad));
  const bot=max(yMin,<i32>Mathf.ceil(min(y,y+dy)-rad)), top=min(yMax,<i32>Mathf.ceil(max(y,y+dy)+rad));
  if(right<=l||top<=bot) return;
  roundCount++;
  const rr=rad*rad, len=max<f32>(0.000001,dx*dx+dy*dy), len3=len+dz*dz;
  const inv:f32=1/len, slope=Mathf.sqrt(len3*inv), tip:f32=dz/len3;
  const nz:f32=1/px, invR:f32=1/rad;
  for(let j=bot;j<top;j++) {
    const v=<f32>j-y, at=j*width;
    for(let i=l;i<right;i++) {
      const u=<f32>i-x;
      let t=(u*dx+v*dy)*inv;
      let nx=u-t*dx, ny=v-t*dy;
      const sq=rr-nx*nx-ny*ny;
      if(sq<=0)continue;
      const lift=Mathf.sqrt(sq)*slope;
      let height=t*dz+lift;
      t+=lift*tip;
      if(t<0 || t>1) {
        t=t<0?0:1;
        nx=u-t*dx; ny=v-t*dy;
        const d=rr-nx*nx-ny*ny;
        if(d<=0)continue;
        height=t*dz+Mathf.sqrt(d);
      } else { nx=u-t*dx; ny=v-t*dy; }
      const ptr=(at+i)<<2, surface:f32=z+height*nz;
      if (load<f32>(depth+ptr)>=surface)continue;
      const diff=max<f32>(0,(nx*sunX+ny*sunY+(height-t*dz)*sunZ)*invR);
      const power:f32=0.79+diff*0.42;
      const paint=tone(hue,lightR*power,lightG*power,lightB*power);
      store<f32>(depth+ptr,surface);
      store<u32>(pixels+ptr,paint);
    }
  }
}
@inline function dyeAt(p:usize):u32 {
  const c=<u32>load<f32>(p);
  return ((c&255)<<16) | (c&0xff00) | (c>>16);
}

export function walkers(p:usize,n:i32):void {
  roundCount=0;
  for(let i=0;i<n;i++,p+=64) {
    const x=load<f32>(p), y=load<f32>(p,4), z=load<f32>(p,8);
    const swing=load<f32>(p,16), sit=load<f32>(p,20), raise=load<f32>(p,24);
    const size=load<f32>(p,28), lift:f32=y-(1-Mathf.cos(swing))*.16*size;
    bx0=xx*x+xy*lift+xz*z+xt; by0=yx*x+yy*lift+yz*z+yt; bz0=zx*x+zy*lift+zz*z+zt;
    sizePx=size*px;
    const pad=sizePx*.55;
    if(bx0+pad<0||bx0-pad>=<f32>width||by0+pad<0||by0-pad>=<f32>height)continue;
    const a=load<f32>(p,12),c=Mathf.cos(a)*size,s=Mathf.sin(a)*size;
    alongX=xx*c+xz*s; alongY=yx*c+yz*s; alongZ=(zx*c+zz*s)*px;
    acrossX=xz*c-xx*s; acrossY=yz*c-yx*s; acrossZ=(zz*c-zx*s)*px;
    upX=xy*size;upY=yy*size;upZ=zy*sizePx;
    const top=dyeAt(p+32), pants=dyeAt(p+36), skin=dyeAt(p+40), hair=dyeAt(p+44);
    const flags=<i32>load<f32>(p,48), girth=load<f32>(p,60), head=load<f32>(p,56);
    for(let side=-1;side<=1;side+=2) {
      const sign=<f32>side, off=sign*.023*girth, step=sit+swing*sign;
      const dx=Mathf.sin(step), dy=Mathf.cos(step);
      const knee:f32=.19-.093*dy, k:f32=.093*dx;
      const tx:f32=sit>.1?k+.009:dx*.17+.004, ty:f32=sit>.1?knee-.076:.19-dy*.17;
      if((flags&2)||sit>.1){
        limb(0,.18,k,knee,off,.027*girth,pants);
        limb(k,knee,tx,ty,off,.021*girth,(flags&2)?skin:pants);
      } else limb(0,.177,tx,ty,off,.025*girth,pants);
      const arm:f32=raise-swing*.75*sign;
      limb(0,.28,Mathf.sin(arm)*.108,.286-Mathf.cos(arm)*.108,sign*.055*girth,.021*girth,top);
    }
    if(flags&1) limb(0,.18,sit>.1?.04:0,.155,0,.069*girth,top);
    limb(0,.222,0,.274,0,.055*girth,top);
    limb(.006,.342,.01,.365,0,.042*head,skin);
    limb(-.012,.366,-.006,.388,0,.043*head,hair);
    if(load<f32>(p,52)>.5)limb(-.006,.39,.047,.39,0,.033*head,hair);
  }
}


// Add light only where there is no wall between the source and the eye.
// The halos match the positions of the WebGL lamps and the moving wheel.
export function halos(pos:usize,bulb:usize,n:i32,level:f32):void {
  const glow=Mathf.sqrt(level);
  for(let i=0;i<n;i++,pos+=12,bulb+=16) {
    const x=load<f32>(pos),y=load<f32>(pos,4),z=load<f32>(pos,8);
    const u=xx*x+xy*y+xz*z+xt,v=yx*x+yy*y+yz*z+yt;
    const size=load<f32>(bulb,12),r=min<f32>(130,max<f32>(1.4,size*px*.5));
    if(u < -r || u >= <f32>width+r || v < -r || v >= <f32>height+r)continue;
    const d=zx*x+zy*y+zz*z+zt+.24,frac:f32=1/(r*r);
    const red=load<f32>(bulb),green=load<f32>(bulb,4),blue=load<f32>(bulb,8);
    const half=size<=.4;
    const l=max(0,<i32>(u-r)),end=min(width,<i32>(u+r)+1);
    for(let j=max(0,<i32>(v-r)),h=min(height,<i32>(v+r)+1);j<h;j++){
      const dy=<f32>j-v;
      for(let k=l;k<end;k++) {
        const dx=<f32>k-u,a=(dx*dx+dy*dy)*frac;
        if(a>=1)continue;
        const q=(j*width+k)<<2;
        if(d<load<f32>(depth+q))continue;
        const c=load<u32>(pixels+q),edge:f32=1-Mathf.sqrt(a);
        const soft=edge*edge*edge*level*(half?135:105);
        const centre:f32=max<f32>(0,1-a*(half?3:54));
        const core=centre*centre*glow*(half?236:180);
        store<u32>(pixels+q,rgb(<f32>(c&255)+red*soft+(.4*red+.6)*core,
          <f32>((c>>8)&255)+green*soft+(.4*green+.558)*core,
          <f32>((c>>16)&255)+blue*soft+(.4*blue+.468)*core));
      }
    }
  }
}
@inline function fract(v:f32):f32{return v-Mathf.floor(v);}
@inline function fade(v:f32):f32{const a=min<f32>(1,max<f32>(0,v));return a*a*(3-2*a);}

// Use the same seeded volume and clock as view-weather.ts, with depth at
// each drop. No rain inside a roof or in front of a tree that hides it.
export function showers(seeds:usize,n:i32,flake:bool,level:f32,t:f32,span:f32,cx:f32,cy:f32,cz:f32):void {
  const color:u32=flake?0xffffffff:0xffffedcf;
  for(let i=0;i<n;i++,seeds+=12){
    const a=load<f32>(seeds),b=load<f32>(seeds,4),c=load<f32>(seeds,8);
    const speed:f32=.8+.4*a, high=fract(b-t*speed*(flake?.14:1.25));
    const drift=flake?t*.29+Mathf.sin(t*1.55+b*12.56)*.24:t*1.32;
    const x=cx+(fract(a+(drift-cx)/span+.5)-.5)*span;
    const y=cy+9*high-1.5;
    const z=cz+(fract(c+(-.23*drift-cz)/span+.5)-.5)*span;
    const u=xx*x+xy*y+xz*z+xt,v=yx*x+yy*y+yz*z+yt;
    if(u < -10 || v < -10 || u >= <f32>width+10 || v >= <f32>height+10)continue;
    const d=zx*x+zy*y+zz*z+zt;
    const size=min<f32>(flake?7.5:19,max<f32>(2,px*speed*(flake?.051:.17)));
    const opacity=level*255*fade(high/.12)*fade((1-high)/.22);
    const spread:f32=flake?size*.5:max<f32>(.65,size/12);
    for(let j=max(0,<i32>(v-size*.5)),h=min(height,<i32>(v+size*.5)+1);j<h;j++) {
      const dy=<f32>j-v, mid=flake?u:u+.2*dy;
      for(let k=max(0,<i32>(mid-spread)),w=min(width,<i32>(mid+spread)+1);k<w;k++) {
        const q=(j*width+k)<<2;
        if(d<load<f32>(depth+q))continue;
        const dx=(<f32>k-mid)/spread,f=dy*2/size;
        const weight=fade((1-dx*dx-f*f)*1.35);
        if(weight>0)store<u32>(pixels+q,mix(load<u32>(pixels+q),color,<u32>(opacity*weight)));
      }
    }
  }
}
