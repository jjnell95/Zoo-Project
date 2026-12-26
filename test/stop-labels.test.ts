import test from 'node:test';
import assert from 'node:assert/strict';
import { stopLabels } from '../src/ui/stop-labels.ts';

const point=(x:number,y:number)=>({x,y,width:80,height:26});
const page={l:0,t:0,r:320,b:220};
test('station names fit round map edges, the transport panel and the other stops',()=>{
  assert.deepEqual(stopLabels([point(24,55),point(300,129)],14,page,[],true),['right','left']);
  const stops=[point(136,50),point(195,50)];
  assert.deepEqual(stopLabels(stops,14,page,[],true),['left','right']);
  const panel={l:0,t:0,r:92,b:220};
  assert.deepEqual(stopLabels(stops,14,page,[panel],true),['above','right']);
  const neighbors=[point(135,20),point(174,20)];
  assert.deepEqual(stopLabels(neighbors,14,page,[panel],true),['none','right']);
  assert.deepEqual(stopLabels(neighbors,14,page,[panel],false),['below','right']);
});
test('a close group of names gives priority to all the numbers and never stacks the names',()=>{
  const stops=[point(10,80),point(10,106),point(10,132)];
  assert.deepEqual(stopLabels(stops,14,page,[],true),['right','none','right']);
});
