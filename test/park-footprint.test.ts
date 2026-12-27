import test from 'node:test';
import assert from 'node:assert/strict';
import { edgeTiles, idx, tx, ty, vEdge } from '../src/core/grid.ts';
import { inspectDrawing } from '../src/sim/footprint.ts';
import { TERRAIN } from '../src/content/index.ts';
import { roomTiles, turnPrint } from '../src/sim/blueprint.ts';
import { arrange } from '../src/sim/arrange-exhibit.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { areaGoal, footprintOf, parkGrid, measureSite, siteCenter } from '../src/sim/park-footprint.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, must, pave, yard } from './fixture-people.ts';

function street(){
  const s=field(),left=yard(s,10,14,10,10,'steel_mesh'),right=yard(s,27,14,10,10,'steel_mesh');
  pave(s,10,24,27,1);
  const {x,y}=s.state.entrance;
  pave(s,x,24,1,y-23);
  const p=newEnclosure(s,'zebra');
  const grid=parkGrid(s,p,siteCenter(s,left.id,{x:5,y:5}),left.id);
  return {s,p,grid,left,right,w:s.state.world};
}
const reuse={clear:false,filter:false,walk:false};

test('one click can fill the last seven tiles between two enclosures and use their whole guest frontage',()=>{
  const {s,grid,w}=street(),before=saveSim(s);
  const seed=grid.index(idx(w,20,23));
  grid.d.tiles=grid.fit(seed,70,false)!;
  assert.equal(inspectDrawing(grid.d).area,70);
  const design=grid.design(reuse);
  assert.ok(typeof design==='object');
  const info=measureSite(s,design.plan,design.mark);
  assert.ok(typeof info==='object',String(info));
  assert.deepEqual([info.site.reuse.length,info.site.windows,info.site.clearing],[20,7,0]);
  assert.equal(saveSim(s),before);
  assert.equal(must(s,info.site.cmd).cost,info.site.price);
  const read=loadSim(saveSim(s));
  assert.equal(read.state.exhibits.length,3);
  const newRoom=read.state.exhibits.find(e=>e.intended==='zebra')!;
  assert.equal(newRoom.tiles.length,70);
  for(const e of read.state.exhibits)assert.ok(edgeTiles(w,e.gate).some(t=>!read.d.exhibitAt[t]));
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
});

test('every viewing direction keeps the exact hand-drawn notches, even with a filter outside the fence',()=>{
  for(const front of [0,1,2,3])for(const species of ['tiger','clownfish'] as const){
    const s=field(),w=s.state.world,p=newEnclosure(s,species),grid=parkGrid(s,p,{x:26,y:26});
    const actual:number[]=[];
    for(let j=20;j<29;j++)for(let i=21;i<32;i++){
      if(i<24&&j<23||j===28&&i===27)continue;
      const k=idx(w,i,j);
      grid.d.tiles[grid.index(k)]=1;
      actual.push(k);
    }
    const choice=grid.design({...reuse,filter:true,front});
    assert.ok(typeof choice==='object');
    const result=measureSite(s,choice.plan,choice.mark);
    assert.ok(typeof result==='object',String(result));
    must(s,result.site.cmd);
    assert.deepEqual(new Set(s.state.exhibits[0].tiles),new Set(actual));
    assert.equal(s.state.buildings.some(b=>b.def==='filtration_plant'),species==='clownfish');
  }
});

test('painted habitat work survives returning to the same site and the old drawing stays intact when reshaping',()=>{
  const {s,p,grid}=street();
  grid.d.tiles=grid.fit(grid.start(false),areaGoal(p),false)!;
  const q=grid.design(reuse);
  assert.ok(typeof q==='object');
  q.plan.paint=structuredClone(q.plan.drawing!);
  const second=parkGrid(s,q.plan,{x:grid.x+14,y:grid.y+14},undefined,grid.d);
  const same=second.design(reuse);
  assert.ok(typeof same==='object'&&same.same);
  assert.deepEqual(same.plan.paint,q.plan.paint);
  const edge=grid.d.tiles.findIndex(Boolean);
  grid.d.tiles[edge]=0;
  const next=second.design(reuse);
  assert.ok(typeof next==='object'&&!next.same);
  assert.equal(next.plan.paint,undefined);
  assert.ok(q.plan.paint);
});

test('the growth brush protects manual gates, keeps tanks off land fences and leaves no ring around a tree',()=>{
  const {s,p,left,w}=street();
  const edge=vEdge(w,20,18);
  must(s,{type:'moveGate',edge,exhibit:left.id});
  must(s,{type:'prop',items:[{def:'oak',x:23.5,y:20.5}]});
  const g=parkGrid(s,p,{x:22,y:17},left.id);
  assert.equal(g.free[g.index(idx(w,20,18))],0);
  const tree=g.index(idx(w,23,20)),seed=g.index(idx(w,21,21));
  assert.equal(g.usable(false)[tree],0);
  assert.equal(g.usable(true)[tree],1);
  for(let n=0;n<g.free.length;n+=11)if(g.usable(false)[n]){
    g.d.tiles=g.fit(n,81,false)!;
    assert.equal(g.d.tiles[tree],0);
    assert.equal(g.d.tiles[n],1);
    const result=inspectDrawing(g.d);
    assert.equal(result.issue,'',result.issue+' near '+tx(g.d,n)+', '+ty(g.d,n));
  }
  g.d.tiles=g.fit(seed,63,true)!;
  assert.equal(g.d.tiles[tree],1);
  assert.equal(typeof g.design(reuse),'string');
  const tank=parkGrid(s,newEnclosure(s,'hawksbill'),{x:22,y:17});
  assert.equal(tank.free[tank.index(idx(w,20,23))],0);
  assert.equal(tank.free[tank.index(idx(w,21,23))],1);
});

test('moving a hand-planted design keeps the exact draft in all eight orientations, down to a rotated reed',()=>{
  const s=field({freeBuild:true}),p=newEnclosure(s,'capybara');
  p.shape='bend';p.foliage=0;p.rocks=0;
  const start=habitatPrint(s,p)!,{print}=start;
  const wet=roomTiles(print,print.rooms[0]).find(t=>TERRAIN[print.soil[t]!].water==='fresh')!;
  const pos=arrange(s,p,start,{plant:'reeds',rot:1},wet);
  assert.ok(typeof pos==='object');
  p.arrangement=pos.arrangement;
  for(const turn of [0,1,2,3] as const)for(const flip of [false,true]){
    const grid=parkGrid(s,p,{x:24,y:24}),mask=footprintOf(p,turn,flip);
    for(let y=0;y<mask.h;y++)grid.d.tiles.set(mask.tiles.subarray(y*mask.w,(y+1)*mask.w),idx(grid.d,4,y+3));
    const plan=grid.design({...reuse,front:(turn+2)%4,flip,retainWalk:true});
    assert.ok(typeof plan==='object'&&plan.same);
    const review=measureSite(s,plan.plan,plan.mark);
    assert.ok(typeof review==='object',String(review));
    assert.deepEqual(review.site.cmd.print,turnPrint(pos.layout.print,turn,flip));
  }
});
