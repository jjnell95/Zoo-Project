import assert from 'node:assert/strict';
import test from 'node:test';
import { TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import { idx } from '../src/core/grid.ts';
import type { TerrainId } from '../src/core/types.ts';
import { soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { exhibitGround } from '../src/sim/exhibit-terrain.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import type { Drawing } from '../src/sim/footprint.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { landscapeStroke, landscapes } from '../src/sim/landscape-paint.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { terrainIndex } from '../src/sim/world.ts';
import { field, must, yard } from './fixture-people.ts';

const code=(id:TerrainId)=>terrainIndex(id)+1;
const pad=()=>({w:21,h:13,tiles:new Uint8Array(21*13)});
const bank=(d:Drawing)=>new Uint8Array(d.tiles.length).fill(code('lawn'));
function trace(d:Drawing,stroke:ReturnType<typeof landscapeStroke>,points:[number,number][]){
  let start=idx(d,...points[0]);
  for(const p of points){
    const next=idx(d,...p);
    stroke(start,next,(i,v)=>d.tiles[i]=v);
    start=next;
  }
}
test('interpolated water keeps a continuous deep channel inside gently varied shallows and a dry bank',()=>{
  const d=pad(),base=bank(d),river=landscapes(false)[0];
  const points:[number,number][]=[[3,4],[10,4],[13,8],[8,8],[8,4]];
  trace(d,landscapeStroke(d,base,d.tiles.slice(),river,0),points);
  const at=(x:number,y:number)=>TERRAIN_IDS[d.tiles[idx(d,x,y)]-1];
  for(let x=3;x<=10;x++)assert.equal(at(x,4),'fresh_pool');
  for(let y=4;y<=8;y++)assert.equal(at(8,y),'fresh_pool');
  assert.equal(at(5,3),'fresh_ford');
  assert.ok(['silt','hummocks','marsh'].includes(at(5,2)));
  trace(d,landscapeStroke(d,base,d.tiles.slice(),river,0),[[5,1],[5,7]]);
  assert.equal(at(4,4),'fresh_pool');
  assert.equal(at(3,4),'fresh_pool');
});
test('all layers stay inside the footprint and dense sampling gives the same stroke',()=>{
  for(const tank of [false,true])for(const style of landscapes(tank))for(const n of [0,1,2]){
    const a=pad(),b=pad(),ground=bank(a);
    for(let i=0;i<ground.length;i+=7)ground[i]=0;
    trace(a,landscapeStroke(a,ground,a.tiles.slice(),style,n),[[0,6],[20,6]]);
    trace(b,landscapeStroke(b,ground,b.tiles.slice(),style,n),Array.from({length:21},(_,i)=>[i,6]));
    assert.deepEqual(a,b,style.name);
    assert.ok(new Set(a.tiles).size>=3);
    a.tiles.forEach((v,i)=>{
      if(!ground[i])assert.equal(v,0);
      if(v&&tank)assert.ok(!TERRAIN[TERRAIN_IDS[v-1]].water);
    });
  }
});
test('landscapes survive habitat planning, a trial, rotation, construction and saving',()=>{
  const s=field();
  for(const [species,tank] of [['capybara',false],['clownfish',true]] as const){
    const paint=pad(),style=landscapes(tank)[0];
    trace(paint,landscapeStroke(paint,bank(paint),paint.tiles.slice(),style,1),[[5,6],[10,7],[15,5]]);
    const {print:p,frame}=habitatPrint(s,{...newEnclosure(s,species),width:paint.w,depth:paint.h,shape:'box',paint})!;
    assert.ok(soundPrint(p));
    paint.tiles.forEach((v,i)=>{
      if(v)assert.equal(p.soil[idx(p,i%paint.w+frame.x,Math.floor(i/paint.w)+frame.y)],TERRAIN_IDS[v-1]);
    });
    const count=p.soil.filter(t=>t===style.layers[0]).length;
    const trial=tryExhibit(s,p);
    if(typeof trial==='string')assert.fail(trial);
    const have=(park:typeof s)=>park.state.exhibits[0].tiles.filter(t=>park.state.world.terrain[t]===code(style.layers[0])-1).length;
    assert.equal(have(trial.sim),count);
    must(s,{type:'stamp',print:turnPrint(p,1,true),x:10,y:11,rot:0});
    assert.equal(have(s),count);
    assert.equal(have(loadSim(saveSim(s))),count);
    assert.ok(s.undo().ok);
  }
});
test('in a built exhibit a brush skips protected roots and applies all allowed layers in one paid edit',()=>{
  const s=field(),e=yard(s,12,11,18,14,'steel_mesh','mud');
  must(s,{type:'prop',items:[{def:'oak',x:20.5,y:18.5}]});
  const plan=exhibitGround(s,e),{d,allow,base}=plan;
  const before=saveSim(s);
  trace(d,landscapeStroke(d,base,d.tiles.slice(),landscapes(false)[0],1,allow),[[4,7],[13,7]]);
  const state=plan.review();
  assert.ok(state.ok,state.reason);
  assert.ok(new Set(state.cmd.soils).size>=3);
  assert.equal(must(s,state.cmd).cost,state.cost);
  assert.equal(s.state.world.terrain[idx(s.state.world,20,18)],terrainIndex('mud'));
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
});

test('the first aquarium brushes match the water while retaining the entire editable palette',()=>{
  const all=landscapes(true);
  for(const water of ['fresh','salt'] as const){
    const ordered=landscapes(true,water);
    const n=all.filter(b=>b.bed===water).length;
    assert.ok(n>=4);
    assert.deepEqual(new Set(ordered),new Set(all));
    assert.ok(ordered.slice(0,n).every(b=>b.bed===water));
  }
  assert.deepEqual(landscapes(true),all);
});
