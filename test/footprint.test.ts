import assert from 'node:assert/strict';
import test from 'node:test';
import { idx } from '../src/core/grid.ts';
import { inspectDrawing, paintDrawing, resizeDrawing, trimDrawing } from '../src/sim/footprint.ts';
import { gridFor, habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { roomTiles, soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

const empty=()=>({w:20,h:19,tiles:new Uint8Array(20*19)});
test('a hand drawn outline is a single enclosure with no sealed gaps or diagonal breaks',()=>{
  const d=empty();
  assert.equal(trimDrawing(d),null);
  paintDrawing(d,idx(d,0,0),idx(d,19,18),0,true);
  assert.equal(inspectDrawing(d).issue,'');
  const z=empty();
  paintDrawing(z,idx(z,3,3),idx(z,8,6),2,true);
  z.tiles[idx(z,0,6)]=1;
  const report=inspectDrawing(z);assert.ok(report.loose.length);
  assert.equal(trimDrawing(z),null);
  z.tiles[idx(z,0,6)]=0;
  z.tiles[idx(z,8,5)]=0;
  const gaps=inspectDrawing(z);
  assert.deepEqual(gaps.gaps,[idx(z,8,5)]);
  for(const tile of gaps.gaps)z.tiles[tile]=1;
  assert.equal(inspectDrawing(z).issue,'');
  const crop=trimDrawing(z)!;
  assert.deepEqual([crop.w,crop.h],[10,8]);
  const scaled=resizeDrawing(crop,20,16);
  assert.equal(inspectDrawing(scaled).area,4*inspectDrawing(crop).area);
  assert.deepEqual(resizeDrawing(scaled,10,8),crop);
});

test('a hand-painted bay holds its shape, viewing walk, sign and filter through sharing and construction',()=>{
  const s=field({freeBuild:true});
  for(const id of ['zebra','orca','beluga','giraffe','cockatoo','triceratops'] as const){
    const p=newEnclosure(s,id);
    p.width=20;p.depth=19;p.walk='ring';p.wide=true;p.lamps=true;p.name='Orchard Cove';
    p.drawing=gridFor(p);
    const d=p.drawing;
    paintDrawing(d,idx(d,10,18),idx(d,10,12),2,false);
    assert.equal(inspectDrawing(d).issue,'');
    const plan=habitatPrint(s,p)!;
    assert.equal(plan.area,inspectDrawing(d).area);
    const print=readPrintCode(printCode(turnPrint(plan.print,1,true)));
    assert.ok(print && typeof print!=='string' && soundPrint(print));
    assert.equal(roomTiles(print,print.rooms[0]).length,plan.area);
    assert.ok(print.stands.some(b=>b.def==='exhibit_sign' && b.words==='Orchard Cove'));
    if(p.filter)assert.ok(print.stands.some(b=>b.def==='filtration_plant'));
    ok(s,{type:'stamp',print,x:8,y:6,rot:2});
    assert.equal(s.state.exhibits.length,1);
    assert.equal(s.state.exhibits[0].tiles.length,plan.area);
    assert.ok(s.undo().ok);
  }
});
