import assert from 'node:assert/strict';
import test from 'node:test';
import { PATH_IDS, TERRAIN_IDS } from '../src/content/index.ts';
import { boundaryPlan, afterTrade, roomReview } from '../src/sim/boundary-plan.ts';
import { fitGrowth, growToward } from '../src/sim/exhibit-growth.ts';
import { redraw, shiftChoices } from '../src/sim/resize-exhibit.ts';
import { connected, stepOpen } from '../src/sim/paths.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { field, yard, pave, box, build, hire, must } from './fixture-people.ts';
import { flightGarden } from './fixture-aviary.ts';

test('fit adult group uses open land and preset growth respects the path, pond and neighbouring exhibit',()=>{
  const s=field(),w=s.state.world;
  const e=yard(s,12,14,10,10,'steel_mesh','pasture');
  const other=yard(s,22,14,6,10,'steel_mesh');
  pave(s,11,13,12,1);
  e.intended='zebra';
  e.groups={zebra:{females:11,males:1,youngMales:0,youngFemales:0}};
  must(s,{type:'terrain',terrain:'fresh',tiles:box(s,11,14,1,10)});
  const plan=boundaryPlan(s,e);
  assert.equal(plan.fit('enough').size,1);
  const before=saveSim(s),soil=w.terrain.slice(),path=w.path.slice();
  for(const pct of [10,25,50]){
    const q=plan.grow(pct);
    assert.equal(q.size,pct);
    assert.ok([...q].every(([t,id])=>id===e.id&&!w.path[t]&&!s.d.exhibitAt[t]));
  }
  const cmd=plan.order(plan.grow(50),true);
  const preview=redraw(s,cmd);
  assert.ok(typeof preview!=='string',String(preview));
  assert.ok(preview.soil?.size);
  assert.ok(cmd.take.some(t=>TERRAIN_IDS[soil[t]]==='fresh'));
  const review=afterTrade(s,cmd,preview);
  assert.equal(saveSim(s),before);
  const price=s.preview(cmd).cost;
  assert.equal(price-s.preview({...cmd,match:false}).cost>0,true);
  const prior=[...e.tiles];
  assert.equal(must(s,cmd).cost,price);
  assert.equal(e.tiles.length,150);assert.equal(other.tiles.length,60);
  assert.deepEqual(w.path,path);
  assert.deepEqual(roomReview(s,e),review.get(e.id));
  for(const t of [...prior,...box(s,11,14,1,10)])assert.equal(w.terrain[t],soil[t]);
  assert.ok(s.undo().ok);
  assert.deepEqual(w.terrain,soil);
  assert.equal(e.tiles.length,100);
  assert.ok(s.redo().ok);
  assert.equal(e.tiles.length,150);
});

test('a boxed-in exhibit can grow one side, replacing the path with a connected boardwalk in one edit',()=>{
  const s=field(),w=s.state.world,{x,y}=s.state.entrance;
  const e=yard(s,x-4,y-13,8,8,'glass_wall');
  pave(s,x-5,y-14,10,1);pave(s,x-5,y-5,10,1);
  pave(s,x-5,y-13,1,8);pave(s,x+4,y-13,1,8);
  pave(s,x,y-4,1,5);
  const p=boundaryPlan(s,e);
  assert.equal(p.grow(10).size,0);
  const opt=shiftChoices(s,e).find(r=>r.side===0)!;
  assert.equal(opt.take.length,8);
  assert.equal(opt.pave.length,10);
  const cmd=p.order(new Map(opt.take.map(t=>[t,e.id])));
  const old=w.path.slice(),before=saveSim(s);
  assert.ok(!s.preview({...cmd,slide:false}).ok);
  assert.ok(!s.preview({...cmd,take:opt.take.slice(1)}).ok);
  const shift=redraw(s,cmd);
  assert.ok(typeof shift!=='string',String(shift));
  const view=afterTrade(s,cmd,shift);
  assert.equal(saveSim(s),before);
  must(s,cmd);
  assert.deepEqual(view.get(e.id),roomReview(s,e));
  const check=(park:typeof s)=>{
    assert.equal(park.d.byId.exhibit(e.id)!.tiles.length,72);
    for(const t of opt.take)assert.equal(park.state.world.path[t],0);
    for(const t of opt.lane){
      assert.equal(PATH_IDS[park.state.world.path[t]-1],'boardwalk');
      assert.ok(connected(park,t));
    }
    for(const t of old.keys())if(old[t]&&!opt.take.includes(t))assert.ok(connected(park,t));
  };
  check(s);check(loadSim(saveSim(s)));
  assert.ok(s.undo().ok);
  assert.deepEqual(w.path,old);
  assert.equal(e.tiles.length,64);
  assert.ok(s.redo().ok);check(s);
});

test('a parallel lane is reused, and a worker, bench or plant prevents a path shift through it',()=>{
  const s=field(),w=s.state.world;
  const e=yard(s,14,14,10,10,'steel_mesh','lawn');
  pave(s,13,12,12,2);
  const opt=shiftChoices(s,e)[0];
  assert.equal(opt.pave.length,0);
  const ok=boundaryPlan(s,e).order(new Map(opt.take.map(t=>[t,e.id])));
  assert.ok(s.preview(ok).ok);
  hire(s,'keeper',17,13);
  build(s,'bench',20,13);
  assert.ok(!s.preview(ok).ok);
  const options=shiftChoices(s,e);
  for(const p of options){
    for(const t of p.take)assert.ok(!s.d.buildingAt[t]&&t!==17+13*w.w);
  }
  const q=options[0];
  must(s,boundaryPlan(s,e).order(new Map(q.take.map(t=>[t,e.id]))));
  for(let i=1;i<q.lane.length;i++)assert.ok(stepOpen(s,q.lane[i-1],q.lane[i]));
  pave(s,13,24,12,1);
  must(s,{type:'prop',items:[{def:'oak',x:17.5,y:25.5}]});
  for(const r of shiftChoices(s,e))assert.ok(!r.pave.includes(17+25*w.w));
});

test('presets protect a walk-through route, its entrances and staff gate',()=>{
  const {s,e,doors}=flightGarden(),w=s.state.world;
  const plan=boundaryPlan(s,e);
  for(const d of doors)assert.ok(plan.locks.has(d));
  for(const opt of shiftChoices(s,e))assert.ok(!opt.take.some(t=>doors.includes(t)));
  assert.ok(plan.block(e.aviary!.from));
  const before={...e.aviary!};
  must(s,plan.order(plan.grow(25),true));
  assert.deepEqual(e.aviary,before);
  for(const d of doors)assert.ok(w.path[d]&&connected(s,d));
});

test('directional growth previews only the requested face and applies as one undoable change',()=>{
  const s=field(),w=s.state.world,e=yard(s,20,20,10,10,'steel_mesh');
  const land=boundaryPlan(s,e),original=saveSim(s);
  const sides=[box(s,20,19,10,1),box(s,30,20,1,10),box(s,20,30,10,1),box(s,19,20,1,10)];
  for(const [i,row] of sides.entries()){
    const strip=growToward(s,land,i,10);
    assert.deepEqual([...strip.keys()],row);
    assert.ok(s.preview(land.order(strip)).ok);
  }
  const north=growToward(s,land,0,25);
  assert.equal(north.size,25);
  for(const t of north.keys()){
    assert.ok(t%w.w>=20&&t%w.w<30);
    assert.ok(Math.floor(t/w.w)<20);
  }
  assert.equal(saveSim(s),original);
  must(s,land.order(north));assert.equal(e.tiles.length,125);
  assert.ok(s.undo().ok);assert.equal(e.tiles.length,100);
  assert.ok(s.redo().ok);assert.equal(e.tiles.length,125);
});

test('a narrow edge stops at its blockers instead of spilling over the other faces or crossing the path',()=>{
  const s=field(),e=yard(s,20,20,10,10,'steel_mesh');
  pave(s,19,17,12,1);
  pave(s,20,18,3,2);
  pave(s,24,18,6,1);
  pave(s,30,20,1,10);
  const land=boundaryPlan(s,e),before=s.state.world.path.slice();
  const north=growToward(s,land,0,50);
  assert.deepEqual([...north.keys()],box(s,23,19,7,1));
  assert.equal(growToward(s,land,1,25).size,0);
  assert.equal(growToward(s,land,3,50).size,50);
  must(s,land.order(north));
  assert.deepEqual(s.state.world.path,before);
});

test('fit adults prefers free land, otherwise picks the smallest path change that gives the group room',()=>{
  const s=field(),e=yard(s,19,20,12,8,'steel_mesh');
  e.intended='zebra';
  e.groups={zebra:{females:11,males:1,youngMales:0,youngFemales:0}};
  pave(s,18,19,14,1);
  pave(s,31,20,1,8);
  pave(s,18,28,14,1);
  const land=boundaryPlan(s,e);
  const free=fitGrowth(s,land,shiftChoices(s,e),5,true);
  assert.equal(free.size,5);
  assert.ok(!land.order(free).slide);
  pave(s,18,20,1,8);
  const boxed=boundaryPlan(s,e),options=shiftChoices(s,e);
  const best=fitGrowth(s,boxed,options,5,true);
  assert.equal(best.size,8);
  assert.ok(boxed.order(best).slide);
  assert.equal(fitGrowth(s,boxed,options,20,true).size,12);
  assert.equal(fitGrowth(s,boxed,options,0,true).size,0);
  const old=s.state.world.path.slice();
  must(s,boxed.order(best,true));
  assert.equal(e.tiles.length,104);assert.ok(s.undo().ok);
  assert.deepEqual(s.state.world.path,old);
});
