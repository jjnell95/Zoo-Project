import assert from 'node:assert/strict';
import test from 'node:test';
import { SPECIES, TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import { idx } from '../src/core/grid.ts';
import { exhibitGround } from '../src/sim/exhibit-terrain.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { tileOf } from '../src/sim/derive.ts';
import { paintDrawing } from '../src/sim/footprint.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { forecast } from '../src/sim/suitability.ts';
import { terrainIndex, waterAt } from '../src/sim/world.ts';
import { ok } from './core-util.ts';
import { field, herd, yard } from './fixture-people.ts';

test('painting one mixed exhibit previews all the residents, costs only changed tiles and undoes together',()=>{
  const s=field(),e=yard(s,8,8,15,11,'moat','sand');
  herd(s,'giraffe',10,9,2);herd(s,'zebra',13,14,3);
  const before=saveSim(s),cash=s.state.money;
  const plan=exhibitGround(s,e);
  assert.deepEqual(plan.species,['giraffe','zebra']);
  assert.equal(plan.review().ok,false);
  const proposed=plan.suggest();
  const next=plan.review(proposed);
  assert.ok(next.ok,next.reason);
  assert.equal(next.changes.length,2);
  assert.ok(next.changes.every(a=>a.after.score>a.before.score));
  assert.ok(next.goals.every(g=>g.want===g.have),JSON.stringify(next.goals));
  assert.ok(next.cmd.tiles.every(t=>s.d.exhibitAt[t]===e.id));
  assert.equal(next.cmd.tiles.length,new Set(next.cmd.tiles).size);
  assert.equal(next.cost,next.cmd.soils.reduce((n,k)=>n+TERRAIN[k].cost,0));
  assert.equal(saveSim(s),before);
  ok(s,next.cmd);
  assert.equal(s.state.money,cash-next.cost);
  const reload=loadSim(saveSim(s));
  for(const row of next.changes){
    assert.equal(forecast(reload,e.id,row.id,0).score,row.after.score);
    assert.ok(reload.d.animalsIn(e.id).some(a=>a.species===row.id));
  }
  assert.ok(s.undo().ok);
  assert.deepEqual(s.state.world.terrain,loadSim(before).state.world.terrain);
  assert.equal(s.state.money,cash);
  assert.ok(s.redo().ok);
  assert.deepEqual(s.state.world.terrain,reload.state.world.terrain);
});

test('keep a dry route to the keeper and do not put a pond under a resident, plant, food or building',()=>{
  const s=field(),e=yard(s,8,8,14,10,'moat','savanna'),w=s.state.world;
  const animals=[...herd(s,'zebra',10,11,2),...herd(s,'zebra',20,14,1)];
  ok(s,{type:'prop',items:[{def:'acacia',x:9.5,y:14.5}]});
  ok(s,{type:'building',x:18,y:15,def:'browse_rack',rot:0});
  const before=saveSim(s),plan=exhibitGround(s,e);
  const water=terrainIndex('fresh')+1,at=(x:number,y:number)=>plan.index(idx(w,x,y));
  for(const t of [e.foodAt,idx(w,9,14),idx(w,18,15),...animals.map(a=>tileOf(w,a))]){
    assert.equal(plan.allow(plan.index(t),water),false);
    const d=plan.d.tiles.slice();d[plan.index(t)]=water;
    assert.equal(plan.review(d).ok,false);
  }
  const t=at(14,8),u=at(14,17);
  paintDrawing(plan.d,t,u,0,water,plan.allow);
  assert.match(plan.review().reason,/crossing/);
  plan.d.tiles[at(14,12)]=0;
  const edited=plan.review();
  assert.ok(edited.ok,edited.reason);
  assert.equal(saveSim(s),before);
  ok(s,edited.cmd);
  assert.equal(waterAt(w,idx(w,14,12)),null);
  assert.equal(waterAt(w,idx(w,14,10)),'fresh');
  assert.deepEqual(s.state.props,loadSim(before).state.props);
});

test('terrain stays inside curved fences and supports dry floors under tanks',()=>{
  const s=field({freeBuild:true});
  for(const species of ['hippo','elephant','giraffe','dolphin','beluga','red_panda'] as const){
    const p=newEnclosure(s,species);p.shape='oval';
    const trial=tryExhibit(s,habitatPrint(s,p)!.print);
    if(typeof trial==='string')assert.fail(trial);
    const model=trial.sim,e=model.state.exhibits[0],plan=exhibitGround(model,e),before=saveSim(model);
    assert.equal(plan.base.filter(v=>v).length,e.tiles.length);
    const d=plan.d;
    for(let i=0;i<plan.base.length;i++){
      if(!plan.base[i]||e.tank)assert.ok(!plan.allow(i,terrainIndex('fresh')+1));
      if(plan.base[i])assert.ok(e.tiles.includes(plan.at(i)));
    }
    paintDrawing(d,0,d.tiles.length-1,50,terrainIndex('sand')+1,plan.allow);
    const next=plan.review(plan.suggest());
    assert.ok(next.cmd.tiles.every(t=>model.d.exhibitAt[t]===e.id));
    assert.ok(next.cmd.soils.every(t=>TERRAIN_IDS.includes(t)));
    assert.equal(saveSim(model),before);
  }
});

test('a planned but empty habitat can still be improved before adoption',()=>{
  const s=field(),e=yard(s,4,4,12,11,'moat','sand');
  e.intended='eland';e.family=true;
  const p=exhibitGround(s,e),next=p.review(p.suggest());
  assert.ok(next.ok,next.reason);
  assert.deepEqual(next.changes.map(v=>v.id),[SPECIES.eland.id]);
  assert.ok(next.changes[0].after.score>next.changes[0].before.score);
  assert.equal(s.state.animals.length,0);
});
