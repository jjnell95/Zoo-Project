import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tourProgress} from '../src/ui/tour-progress.ts';

test('only an actual viewing reports a stop, even starting in the middle and returning to the entrance',()=>{
  const calls:number[]=[];
  const guide=tourProgress([21,55,83],id=>{const first=!calls.includes(id);calls.push(id);return first;});
  assert.equal(guide.observe(1),true);
  assert.equal(guide.observe(1),undefined);
  guide.observe(-1); // traveling
  guide.observe(-1); // entrance
  assert.equal(guide.observe(0),true);
  assert.equal(guide.observe(1),false);
  assert.deepEqual(calls,[55,21,55]);
  assert.deepEqual([...guide.seen],[1,0]);
});

test('highlights hold for a reading, pause without advancing, and stop at the end',()=>{
  const guide=tourProgress([21,55,83]);
  assert.equal(guide.playing,false);
  assert.equal(guide.startAt(-1,false),0);
  assert.equal(guide.startAt(0,false),1);
  assert.equal(guide.startAt(1,true),1);
  guide.hold(1,'Short fact');
  assert.equal(guide.seconds,8);
  assert.equal(guide.advance(60),false); // background tab
  guide.stop();
  assert.equal(guide.advance(1),false);
  guide.hold(1,'Word '.repeat(30));
  assert.equal(guide.seconds,12);
  for(let i=0;i<23;i++)assert.equal(guide.advance(.5),false);
  assert.equal(guide.advance(.5),true);
  guide.hold(2,'Last fact');
  assert.equal(guide.playing,false);
  assert.equal(guide.startAt(2,true),0);
});
