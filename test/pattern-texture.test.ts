import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SRGBColorSpace } from 'three';
import { PATTERNS, PATTERN_SIDE, PATTERN_SMALL, PATTERN_COLS } from '../src/render/patterns.ts';
import { PatternTexture } from '../src/render/view-pattern.ts';

const rows=Math.ceil(Object.keys(PATTERNS).length/PATTERN_COLS);
const sheet=(side:number)=>({width:side*PATTERN_COLS,height:side*rows}) as HTMLImageElement;

test('both WebP coat sheets have the same grid and the compact sheet fits a 2048 pixel texture',()=>{
  let bytes=0;
  for(const [name,side] of [['patterns',PATTERN_SIDE],['patterns-small',PATTERN_SMALL]] as const){
    const data=readFileSync('src/render/'+name+'.webp');
    bytes+=data.length;
    assert.equal(data.toString('ascii',8,16),'WEBPVP8X');
    assert.equal(data.readUIntLE(24,3)+1,side*PATTERN_COLS);
    assert.equal(data.readUIntLE(27,3)+1,side*rows);
  }
  assert.ok(rows*PATTERN_SMALL<=2048&&PATTERN_COLS*PATTERN_SMALL<=2048);
  assert.ok(PATTERN_SIDE>=2*PATTERN_SMALL);
  assert.ok(bytes<3500000,bytes+' bytes across both sheets');
});

test('switching coat detail replaces the GPU texture and keeps all active uniform bindings',async()=>{
  const requests:string[]=[];
  const library=new PatternTexture(async url=>{
    requests.push(url);return sheet(url==='low'?PATTERN_SMALL:PATTERN_SIDE);
  });
  const {uPlate,uPrinted}=library.uniforms;
  assert.equal(uPrinted.value,0);
  await library.start('low','high',false);
  const first=uPlate.value;
  assert.deepEqual(requests,['low']);
  assert.equal(uPrinted.value,1);
  assert.equal(first.colorSpace,SRGBColorSpace);
  assert.equal(first.flipY,false);
  let freed=0;
  first.addEventListener('dispose',()=>freed++);
  await Promise.all([library.select(true),library.select(true)]);
  assert.equal(freed,1);
  assert.deepEqual(requests,['low','high']);
  assert.notEqual(first,uPlate.value);
  assert.equal((uPlate.value.image as HTMLImageElement).width,PATTERN_COLS*PATTERN_SIDE);
  uPlate.value.addEventListener('dispose',()=>freed++);
  await library.select(false);
  assert.equal((uPlate.value.image as HTMLImageElement).width,PATTERN_COLS*PATTERN_SMALL);
  assert.equal(freed,2);
});

test('a late full-size decode cannot undo Low and a broken sheet leaves the prior painting in use',async t=>{
  let finish!:(image:HTMLImageElement)=>void;
  const library=new PatternTexture(url=>url==='low'?Promise.resolve(sheet(PATTERN_SMALL)):
    new Promise(resolve=>{finish=resolve;}));
  await library.start('low','high',false);
  const first=library.uniforms.uPlate.value,loading=library.select(true);
  await library.select(false);
  finish(sheet(PATTERN_SIDE));await loading;
  assert.equal(library.uniforms.uPlate.value,first);
  const warn=t.mock.method(console,'warn',()=>{});
  const retry=library.select(true);
  finish(sheet(12));await retry;
  assert.equal(warn.mock.callCount(),1);
  assert.equal(library.uniforms.uPlate.value,first);
  const valid=library.select(true);
  finish(sheet(PATTERN_SIDE));await valid;
  assert.notEqual(library.uniforms.uPlate.value,first);
});
