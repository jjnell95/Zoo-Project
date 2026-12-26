import assert from 'node:assert/strict';
import test from 'node:test';
import { SPECIES, SPECIES_IDS, TERRAIN_IDS, TERRAIN, BUILDINGS } from '../src/content/index.ts';
import type { Rot } from '../src/core/types.ts';
import { habitatPrint, habitatSize, newEnclosure, SHAPES, WALKS } from '../src/sim/habitat-print.ts';
import { paintDrawing } from '../src/sim/footprint.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { roomTiles, soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('all 271 animal choices have four buildable footprints, with a secure rim even at cut corners',()=>{
  const sim=field({freeBuild:true}), before=saveSim(sim);
  let i=0;
  const walks=Object.keys(WALKS) as (keyof typeof WALKS)[];
  for(const id of SPECIES_IDS)for(const shape of Object.keys(SHAPES) as (keyof typeof SHAPES)[]){
    const msg=id+' '+shape,opts={...newEnclosure(sim,id),shape,walk:walks[i%4],wide:!!(i%2),variation:i>>2,
      ...habitatSize(id,shape)};
    const plan=habitatPrint(sim,opts);
    assert.ok(plan,msg);const {print,area,need}=plan;
    assert.ok(area>=need,msg);
    assert.ok(soundPrint(print),msg);
    assert.equal(roomTiles(print,print.rooms[0]).length,area,msg);
    const result=sim.preview({type:'stamp',print,x:6,y:6,rot:i%4 as Rot,flip:i%7===1});
    assert.ok(result.ok,msg+' '+result.reason);
    i++;
  }
  assert.equal(saveSim(sim),before);
});

test('custom viewing walks, habitat signs, aquarium filters and animal plans survive the blueprint shelf and undo',()=>{
  const sim=field({freeBuild:true});
  for(const id of ['zebra','cockatoo','giraffe','orca','beluga','triceratops'] as const){
    const p=newEnclosure(sim,id);
    p.name='Lakeside';p.walk='ring';p.wide=true;p.lamps=true;p.edging='lanterns';
    const original=habitatPrint(sim,p)!.print;
    const b=readPrintCode(printCode(turnPrint(original,1,true)));
    assert.ok(b && typeof b!=='string');
    assert.ok(b.stands.some(v=>v.def==='exhibit_sign' && v.words===p.name));
    const before=saveSim(sim);
    ok(sim,{type:'stamp',print:b,rot:0,x:8,y:8});
    const loaded=loadSim(saveSim(sim)), ex=loaded.state.exhibits[0];
    assert.equal(ex.intended,id);
    assert.equal(ex.name,p.name);
    assert.ok(!soundPrint({...b,rooms:[{...b.rooms[0],name:'x'.repeat(41)}]}));
    if(SPECIES[id].water==='aquatic'){
      assert.ok(ex.tank);
      assert.equal(ex.salinity,SPECIES[id].salinity??'salt');
      assert.ok(loaded.state.buildings.some(b=>b.def==='filtration_plant'));
    }
    assert.ok(sim.undo().ok);
    assert.equal(saveSim(sim),before);
  }
});

test('hand-painted pond edges survive paths, a resize, rotations, stamps and a save',()=>{
  const sim=field({freeBuild:true});
  const p=newEnclosure(sim,'amur_tiger'),original=habitatPrint(sim,p)!;
  const {w,h}=original.frame,paint={w,h,tiles:new Uint8Array(w*h)};
  const start=w+2,end=w*(h-2)+Math.floor(w/2);
  paintDrawing(paint,start,end,1,TERRAIN_IDS.indexOf('meltwater')+1);
  p.paint=paint;
  const strokes=paint.tiles.slice();
  p.wide=true;p.walk='ring';p.pool='left';p.variation+=7;
  const check=()=>{
    const {frame,print}=habitatPrint(sim,p)!;
    assert.ok(soundPrint(print));
    const tiles=roomTiles(print,print.rooms[0]);
    const wet=tiles.filter(t=>print.soil[t]==='meltwater');
    assert.ok(wet.length>4);
    for(const t of tiles){
      const x=t%print.w-frame.x,y=Math.floor(t/print.w)-frame.y;
      if(strokes[Math.floor((y+.5)*h/frame.h)*w+Math.floor((x+.5)*w/frame.w)])assert.equal(print.soil[t],'meltwater');
    }
    for(const b of print.stands){
      const {w,d}=BUILDINGS[b.def];
      for(let y=0;y<d;y++)for(let x=0;x<w;x++)assert.ok(!wet.includes(b.x+x+(b.y+y)*print.w));
    }
    for(const t of print.plants)assert.ok(!wet.includes(Math.floor(t.x)+Math.floor(t.y)*print.w));
    return {print,wet:wet.length};
  };
  const one=check();
  p.width+=2;p.depth+=3;check();p.width=w;p.depth=h;
  assert.deepEqual(check(),one);
  assert.deepEqual(paint.tiles,strokes);
  const b=readPrintCode(printCode(turnPrint(one.print,1,true)));
  assert.ok(b && typeof b!=='string');
  assert.ok(plannedCare(sim,b).has('amur_tiger'));
  const before=saveSim(sim);
  ok(sim,{type:'stamp',print:b,rot:0,x:6,y:6});
  const saved=loadSim(saveSim(sim)).state;
  assert.equal(saved.exhibits[0].tiles.filter(t=>TERRAIN_IDS[saved.world.terrain[t]]==='meltwater').length,one.wet);
  assert.ok(sim.undo().ok);assert.equal(saveSim(sim),before);
});

test('the ground brush leaves aquarium water to the tank and never paints outside an enclosure',()=>{
  const sim=field({freeBuild:true});
  const p=newEnclosure(sim,'dolphin');
  p.shape='oval';
  const {w,h}=habitatPrint(sim,p)!.frame;
  p.paint={w,h,tiles:new Uint8Array(w*h).fill(TERRAIN_IDS.indexOf('reef')+1)};
  let b=habitatPrint(sim,p)!.print;
  const tiles=roomTiles(b,b.rooms[0]);
  assert.ok(tiles.every(k=>b.soil[k]==='reef'));
  assert.equal(b.soil.filter(Boolean).length,tiles.length);
  assert.ok(soundPrint(b));
  p.paint.tiles.fill(TERRAIN_IDS.indexOf('fresh')+1);
  b=habitatPrint(sim,p)!.print;
  assert.ok(b.soil.every(k=>!k || !TERRAIN[k].water));
  assert.equal(b.rooms[0].salinity,'salt');
});
