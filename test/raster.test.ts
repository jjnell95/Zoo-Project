import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execute, Motion, type Frame, type Image, type Lens, type Pan } from '../src/render/raster/motion.ts';
import { Arena, parkKernel } from '../src/render/raster/memory.ts';
import { terrainPalette } from '../src/render/raster/shapes.ts';

test('seasonal terrain updates replace only ink, preserving heights, water flags and individual blade types',()=>{
  let calls=0;
  const mat=new Uint8Array([
    0, 2, 0, 0,   0, 130, 0, 0,    2, 2, 255, 1,   1, 2, 20, 6,
    1, 2, 43, 2,  1, 2, 17, 8,     2, 2, 255, 0,   7, 255, 120, 0,
  ]);
  const pixels=Uint32Array.from({length:mat.length+4},(_,i)=>i+1000);
  const expected=pixels.slice();
  for(const season of [0,5]){
    const soil=(mode:number,id:number,tone:number)=>((mode+1)<<24)|(season<<16)|(id<<8)|tone;
    const paint=terrainPalette((mode,id,tone)=>{calls++;return soil(mode,id,tone);});
    calls=0;
    for(let i=0;i<mat.length;i+=4) {
      const [mode,id,tone,tag]=mat.slice(i,i+4);
      const tuft=mode===1&&tag<8;
      const c=soil(mode,id,tuft?120:tone);
      expected[i+5]=tuft?(c&0xffffff)|((80+tag)<<24):c;
    }
    paint(pixels,2,mat);
    assert.deepEqual(pixels,expected);
    assert.equal(calls,6);
    paint(pixels,2,mat);
    assert.equal(calls,6);
    assert.deepEqual(pixels,expected);
  }
});

function testView() {
  const k = parkKernel()!;
  assert.ok(k);
  const a = new Arena(k), w = 10, h = 12;
  const picture = a.take(w*h*4), depth = a.take(w*h*4), m = a.take(64);
  const v = a.take(4*16), idx = a.take(6*4), temp = a.take(4*16);
  k.target(picture,depth,w,h);
  k.clear(0xff000000);
  a.f.set([1,0,0,0, 0,1,0,0, 0,0,1,0],m/4);
  k.camera(m,1,0,0,1,1,1,1);
  a.u.set([0,1,2,0,2,3],idx/4);
  function box(z:number,col:number,alpha=256,back=false) {
    a.f.set([1,2,z,0, 9,2,z,0, 9,10,z,0, 1,10,z,0],v/4);
    for(let i=0;i<4;i++) a.u[v/4+i*4+3]=col;
    a.u.set(back ? [2,1,0,3,2,0] : [0,1,2,0,2,3],idx/4);
    k.paint(false,alpha,false);
    k.mesh(v,4,idx,6,temp,0,1,1,1);
  }
  return { k, a, box, m,v,idx,temp,picture,depth,pixel:(x:number,y:number)=>a.u[picture/4+y*w+x], z:(x:number,y:number)=>a.f[depth/4+y*w+x] };
}
test('3D park pass draws adjacent facets once, respecting winding, color, depth and scissor',()=>{
  const {k,box,pixel,z} = testView();
  box(2,0x33cc77); box(3,0x2222ff,256,true); box(1,0xff);
  for(let y=0;y<12;y++) for(let x=0;x<10;x++){
    const inside=x>=1&&x<9&&y>=2&&y<10;
    assert.equal(pixel(x,y), inside?0xff33cc77:0xff000000);
    assert.equal(z(x,y),inside?2:0);
  }
  assert.equal(k.faces(),6);
  k.clip(3,2,2,6);
  box(3,0x111133);
  assert.equal(z(2,4),2); assert.equal(z(3,4),3);
  k.clear(0xff000088);
  assert.equal(pixel(4,7),0xff000088);
  assert.equal(z(4,7),0); assert.equal(z(4,8),2);
});
test('glass tints exactly once over a nearer surface and preserves underlying depth',()=>{
  const {box,pixel,z}=testView();
  box(2,0xff0000); box(1,0xffffff,128); box(4,0x0000ff,128);
  for(let y=2;y<10;y++) for(let x=1;x<9;x++){
    assert.equal(pixel(x,y),0xff7f007f);
    assert.equal(z(x,y),2);
  }
});
test('cached tank glass still separates swimmers, walls and the path as the camera pans',()=>{
  const {k,a,box,pixel}=testView();
  const film=a.take(128*12);
  box(1,0xff0000);
  k.record(film,128);
  box(2,0x00ff00,128); box(4,0x0000ff,128);
  assert.equal(k.recorded(film),128);
  assert.equal(pixel(3,3),0xffff0000);
  box(3,0xffffff);
  k.reflect(film,128);
  assert.equal(pixel(3,3),0xff7f7fff);
  k.clear(0xff000000);
  const count=k.slide(film,128,-3,3);
  assert.equal(count,6*7*2);
  k.reflect(film,count);
  assert.equal(pixel(0,5),0xff003f7f);
  assert.equal(pixel(6,5),0xff000000);
  assert.equal(pixel(7,4),0xff000000);
  k.record(film,6);
  box(1,0x88ff00,64);
  assert.equal(k.recorded(film),-1);
  box(3,0xffff33);
  assert.equal(pixel(3,3),0xffffff33);
});

test('wasm growth preserves data, recycles blocks and has a hard upper bound',()=>{
  const {a,box,pixel} = testView();
  box(2,0xcc);
  const p=a.take(1048576);
  assert.equal(pixel(2,2),0xff0000cc);
  a.free(p);
  assert.equal(p,a.take(800000));
  assert.throws(()=>a.take(512*1024*1024));
});

test('Selection stays faintly visible behind a wall and never alters the depth of the zoo',()=>{
  const {k,a,box,pixel,z}=testView();
  const p=a.take(36),c=a.take(48),temp=a.take(48);
  box(5,0);
  a.f.set([0,0,4, 9,0,4, 0,10,4],p>>2);
  a.f.set([1,1,0,1, 1,1,0,1, 1,1,0,1],c>>2);
  k.guides(p,c,3,temp);
  assert.equal(pixel(0,1),0xff00ffff);
  assert.equal(pixel(2,3),0xff004747);
  assert.equal(z(2,3),5);
  assert.equal(z(0,1),0);
  assert.equal(pixel(8,9),0xff000000);
});

test('An isolated motion worker reconstructs the same pixels for a new scene and diagonal pans',()=>{
  const {k,a,box,m,picture,depth}=testView();
  const peer=parkKernel()!,motion=new Motion(a,()=>assert.fail('worker stopped'));
  const size=10*12*4,base={pixels:picture,depth},live={pixels:a.take(size),depth:a.take(size)};
  const film=a.take(128*12),p=a.take(36),c=a.take(48),temp=a.take(48);
  const lens:Lens=[m,1,0,0,1,1,1,1];
  a.f.set([0,0,4, 9,0,4, 0,10,4],p>>2);
  a.f.set([1,0,0,1, 1,0,0,1, 1,0,0,1],c>>2);
  let captured:Image|undefined;
  Object.assign(motion,{worker:{postMessage:(frame:Frame)=>{captured=execute(peer,frame);}}});
  let revision=0,samples=0;
  function compare(pan?:Pan){
    motion.begin(lens,++revision,size,base,film,samples,pan);
    motion.animals();
    motion.guides(p,c,3,temp);
    motion.send(10,12,lens,base,live,film,samples,()=>{});
    assert.ok(captured);
    k.target(live.pixels,live.depth,10,12);
    for(const key of ['pixels','depth'] as const)a.b.copyWithin(live[key],base[key],base[key]+size);
    k.reflect(film,samples);
    k.guides(p,c,3,temp);
    assert.deepEqual(new Uint8Array(captured.ink),a.b.slice(live.pixels,live.pixels+size));
    k.target(picture,depth,10,12);
  }
  box(1,0x12aa77);k.record(film,128);box(3,0x34ff89,99);
  samples=k.recorded(film);
  compare();
  for(const [dx,dy] of [[2,1],[-1,-3],[-2,2],[3,-1],[0,2]]){
    for(const key of [picture,depth]){
      const src=a.u.slice(key/4,(key+size)/4);
      for(let i=0;i<120;i++){
        const x=i%10-dx,y=Math.floor(i/10)-dy;
        a.u[key/4+i]=(x<0||x>=10||y<0||y>=12)?(key===depth?0:0xffbacada):src[x+y*10];
      }
    }
    const previous=samples;
    samples=k.slide(film,samples,dx,dy);
    compare({width:10,height:12,dx,dy,previous,kept:samples});
  }
});

test('A continuous zoom reuses the original surface, keeps depth, and respects glass occlusion',()=>{
  const {k,a,box,pixel,z,picture,depth}=testView();
  const src=a.take(480),zs=a.take(480),film=a.take(128*12);
  box(2,0x00ff00);
  k.record(film,128);
  box(4,0xff0000,128);
  const count=k.recorded(film);
  a.b.copyWithin(src,picture,picture+480);
  a.b.copyWithin(zs,depth,depth+480);
  // Pixel x=2,y=4 is on the rescaled boundary of the green square.
  k.rescale(src,zs,.5,.5,0,0);
  assert.equal(z(2,4),2);
  assert.equal(z(0,0),0);
  assert.equal(pixel(2,4),0xff00ff00);
  assert.equal(pixel(1,4),0xff007f00);
  assert.equal(pixel(9,11),0xff00ff00);
  box(5,0x777777);
  k.glassAt(film,count,.5,.5,0,0);
  assert.equal(pixel(9,11),0xff7f7f00);
  assert.equal(pixel(4,6),0xff777777);
  assert.equal(z(4,6),5);
  k.rescale(src,zs,1,1,0,0);
  assert.deepEqual(a.b.slice(picture,picture+480),a.b.slice(src,src+480));
  assert.deepEqual(a.b.slice(depth,depth+480),a.b.slice(zs,zs+480));
});

test('path lamps, rain and snow respect nearer roofs and leave the picking depth alone',()=>{
  const {k,a,box,pixel,z}=testView();
  const pos=a.take(12),bulb=a.take(16),seed=a.take(12);
  for(const depth of [3,7]){
    k.clear(0xff000000);
    box(5,0);
    a.f.set([3,4,depth],pos>>2);
    a.f.set([1,.68,.32,3],bulb>>2);
    k.halos(pos,bulb,1,1);
    assert.equal(pixel(3,4)!==0xff000000,depth>5);
    assert.equal(z(3,4),5);
    for(const snow of [false,true]){
      k.clear(0xff000000);
      box(5,0);
      a.f.set([.15,.5,depth/20],seed>>2);
      k.showers(seed,1,snow,.8,0,20,0,1,0);
      assert.equal(pixel(3,4)!==0xff000000,depth>5);
      assert.equal(z(3,4),5);
    }
  }
});

test('warm paths and cool pools use separate lighting channels on the same surface',()=>{
  const {k,a,box,pixel}=testView();
  const p=a.take(16);
  k.ground(true);
  k.earth(0,0,0,0,0,0,0,0,0,0,0,0,false);
  k.illumination(p,2,2,0,.5,.5,1,0,0,0,0,1);
  a.u.fill(255,p>>2,(p>>2)+4);
  box(1,0x20000000);
  assert.equal(pixel(3,4),0xff00008c);
  a.u.fill(0xff00,p>>2,(p>>2)+4);
  box(2,0x20000000);
  assert.equal(pixel(3,4),0xff8c0000);
  k.illumination(0,0,0,0,0,0,0,0,0,0,0,0);
  box(3,0x20000000);
  assert.equal(pixel(3,4),0xff000000);
});
