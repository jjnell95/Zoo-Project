import test from 'node:test';
import assert from 'node:assert/strict';
import { ParkClock } from '../src/core/park-clock.ts';

test('late-frame wakeups do not double-count time when a delayed paint arrives',()=>{
  for(const speed of [1,3,8] as const){
    const clock=new ParkClock();
    let n=0;
    const advance=(now:number,late:boolean)=>clock.advance(now,speed,late,()=>n++,()=>false);
    clock.reset(0,true);
    // 2 FPS. Wakeups are not phase-locked to a paint. Some paints arrive
    // twice with the same timestamp and one carries an older timestamp.
    for(let i=1;i<=10000;i++){
      if(i%(speed===1?84:42)===0)advance(i,true);
      if(i%500===0){
        advance(i,false);advance(i,false);advance(i-25,false);
      }
    }
    assert(Math.abs(n+clock.alpha-speed*100)<1e-8);
  }
});
test('a hidden park never catches up, and changing parks loses the old partial tick',()=>{
  const clock=new ParkClock();
  let n=0;
  const advance=(t:number)=>clock.advance(t,1,false,()=>n++,()=>false);
  advance(50);clock.reset(50);
  clock.advance(80150,0,true,()=>n++,()=>false);
  clock.reset(80200);advance(80250);
  assert.equal(n,1);
  advance(80300);clock.reset(80500,true);advance(80550);
  assert.equal(n,1);
  advance(80610);assert.equal(n,2);
  advance(3600000);assert.equal(n,3);
});
test('a long step or pause defers at most one tick even at fast speed',()=>{
  const clock=new ParkClock();
  let n=0;
  clock.advance(245,8,true,()=>n++,()=>true);
  assert.equal(n,1);assert.equal(clock.alpha,1);
  clock.advance(246,8,false,()=>n++,()=>false);
  assert.equal(n,2);assert(clock.alpha<.1);
});
