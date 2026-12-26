import test from 'node:test';
import assert from 'node:assert/strict';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';
import { hillLimits, hillBrush, hillCorners, fitHills, sculptHills } from '../src/sim/hill-shape.ts';
import { MAX_STEP } from '../src/sim/world.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import type { Drawing } from '../src/sim/footprint.ts';

function check(d:Drawing,limit:Drawing){
  for(const [i,v] of d.tiles.entries()){
    assert.ok(v<=limit.tiles[i]);
    if(i%d.w)assert.ok(Math.abs(v-d.tiles[i-1])<=MAX_STEP);
    if(i>=d.w)assert.ok(Math.abs(v-d.tiles[i-d.w])<=MAX_STEP);
  }
}

test('a hill stroke supports its peak, merges repeated touches, and respects a new shoreline',()=>{
  const limit=hillLimits(16,15,k=>k!==16*7+4);
  let d={...limit,tiles:new Uint8Array(limit.tiles.length)};
  const points=hillCorners(16,hillBrush(16,15,[121,120,121],0));
  d=sculptHills(d,limit,'raise',[...points,...points]);
  assert.equal(Math.max(...d.tiles),1);
  for(let i=0;i<8;i++){d=sculptHills(d,limit,'raise',points);check(d,limit);}
  assert.equal(Math.max(...d.tiles),6);
  const smaller=hillLimits(12,10,k=>k%12<7);
  const changed=fitHills(d,smaller);check(changed,smaller);
  assert.ok(Math.max(...changed.tiles)>0);
  for(const mode of ['lower','smooth','flatten'] as const){
    d=sculptHills(d,limit,mode,points);check(d,limit);
  }
  for(const k of points)assert.equal(d.tiles[k],0);
});

test('custom hills survive a mirror, rotation, code, play test, construction and save',()=>{
  const s=field({freeBuild:true}),before=saveSim(s);
  const p=newEnclosure(s,'ibex');
  p.width=15;p.depth=13;
  const start=habitatPrint(s,p)!,limit=start.ceiling!;
  const center=limit.tiles.indexOf(Math.max(...limit.tiles));
  let d={...limit,tiles:new Uint8Array(limit.tiles.length)};
  for(let i=0;i<3;i++)d=sculptHills(d,limit,'raise',[center]);
  p.elevations=d;
  const layout=habitatPrint(s,p)!;
  assert.equal(Math.max(...layout.print.rise!),3);
  const plan=turnPrint(layout.print,1,true);
  const copy=readPrintCode(printCode(plan));
  if(typeof copy==='string')assert.fail(copy);
  assert.deepEqual(copy.rise,plan.rise);
  const trial=tryExhibit(s,copy);
  if(typeof trial==='string')assert.fail(trial);
  for(let i=0;i<25;i++)trial.step();
  assert.equal(saveSim(s),before);
  ok(s,{type:'stamp',print:copy,x:6,y:6,rot:0});
  const w=loadSim(saveSim(s)).state.world;
  const at=(v:number)=>w.heights[(6+Math.floor(v/(copy.w+1)))*(w.w+1)+6+v%(copy.w+1)];
  const peak=copy.rise!.indexOf(3);
  assert.equal(at(peak)-at(0),3);
  assert.equal(habitatPrint(s,newEnclosure(s,'orca'))?.ceiling,undefined);
});
