import test from 'node:test';
import assert from 'node:assert/strict';
import { SaveCapture } from '../src/save-capture.ts';
import type { GameState } from '../src/core/types.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { creativeZoo } from '../src/content/creative.ts';
import { writeState } from '../src/sim/save-write.ts';

// Deliver a message even after cancellation to cover a reply already
// waiting on the event loop when the player moved to another park.
class Job {
  state?: GameState;
  stopped=false;
  onmessage?: (event:{data:unknown})=>void;
  onmessageerror?: ()=>void;
  postMessage(data:GameState) { this.state=structuredClone(data); }
  terminate(){ this.stopped=true; }
  reply(data:unknown){this.onmessage?.({data});}
}
const busy = (tick:number) => ({tick,guests:Array(220),props:[],animals:[]}) as unknown as GameState;

test('a background writer preserves the exact save format and the tick it captured',()=>{
  const s=createSim(creativeZoo());
  for(let i=0;i<15;i++)s.step();
  const snapshot=structuredClone(s.state), text=saveSim(s);
  for(let i=0;i<15;i++)s.step();
  assert.equal(writeState(snapshot),text);
  assert.notEqual(text,saveSim(s));
  assert.equal(loadSim(text).state.tick,snapshot.tick);
});

test('superseded and late autosaves cannot replace a manual or newer park',()=>{
  const jobs: Job[]=[],out:(string|null)[]=[];
  const capture=new SaveCapture(()=>{const j=new Job();jobs.push(j);return j as unknown as Worker;});
  const saved=(text:string|null)=>out.push(text);
  const tick=busy(5);
  assert.ok(capture.start(tick,saved));
  tick.tick=6;
  assert.equal(jobs[0].state!.tick,5);
  assert.ok(capture.start(tick,saved));
  assert.ok(jobs[0].stopped);
  jobs[0].reply('first');
  jobs[1].reply('second');
  jobs[1].reply('duplicate');
  assert.ok(jobs[1].stopped);
  assert.ok(capture.start(busy(7),saved));
  capture.cancel();
  jobs[2].reply('cancelled');
  assert.ok(jobs[2].stopped);
  assert.deepEqual(out,['second']);
});

test('small parks and unsupported or failed workers use the ordinary save path',()=>{
  let made=0;
  const unavailable=new SaveCapture(()=>{made++;throw Error('Blocked');});
  const failed=(text:string|null)=>assert.fail('unexpected result '+text);
  const small=busy(0);small.guests=[];
  assert.equal(unavailable.start(small,failed),false);
  assert.equal(made,0);
  assert.equal(unavailable.start(busy(1),failed),false);
  assert.equal(unavailable.start(busy(2),failed),false);
  assert.equal(made,1);
  const j=new Job(),capture=new SaveCapture(()=>j as unknown as Worker);
  const out:(string|null)[]=[];
  assert.ok(capture.start(busy(3),text=>out.push(text)));
  j.onmessageerror!();
  j.reply('late');
  assert.ok(j.stopped);
  assert.equal(capture.start(busy(4),failed),false);
  assert.deepEqual(out,[null]);
});

test('an unresponsive save worker releases the snapshot and requests a regular save',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const j=new Job(),capture=new SaveCapture(()=>j as unknown as Worker),out:(string|null)[]=[];
  assert.ok(capture.start(busy(22),text=>out.push(text)));
  t.mock.timers.tick(10_001);
  assert.ok(j.stopped);
  j.reply('too late');
  assert.deepEqual(out,[null]);
});
