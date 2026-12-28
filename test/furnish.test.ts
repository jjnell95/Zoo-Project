import { planActivity } from '../src/sim/animal-activities.ts';
import { edgeTiles } from '../src/core/grid.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import type { BuildingId, Exhibit, Rot } from '../src/core/types.ts';
import { BUILDINGS } from '../src/content/index.ts';
import { buildingTiles } from '../src/sim/derive.ts';
import { courseFor } from '../src/sim/lure-lane.ts';
import { openings, type Furnish } from '../src/sim/furnish.ts';
import { suggestFurnishings } from '../src/sim/furnish-sites.ts';
import { previewCare, assess } from '../src/sim/preview-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { field, build, herd, hire, yard } from './fixture-people.ts';
import { fence, land, ok } from './core-util.ts';

function furnish(e:Exhibit,def:BuildingId,x:number,y:number,rot:Rot=0,from?:number):Furnish{
  return {type:'furnish',exhibit:e.id,def,x,y,rot,from};
}

test('a moved beaver lodge retains its identity, resident work and condition through overlapping moves, undo, redo and reload',()=>{
  const s=field(),e=yard(s,8,8,12,12),b=build(s,'beaver_lodge',12,12);
  b.sticks=6;b.condition=68;
  const before=saveSim(s),cmd=furnish(e,b.def,13,12,1,b.id);
  assert.equal(s.preview(cmd).cost,0);
  assert.equal(saveSim(s),before);
  const out=ok(s,cmd);
  assert.equal(out.cost,0);
  assert.deepEqual(out.created,[b.id]);
  const after=saveSim(s);
  const placed=s.d.byId.building(b.id)!;
  assert.deepEqual(placed,{...b,x:13,rot:1});
  assert.equal(s.d.buildingAt[12+12*s.state.world.w],0);
  for(const t of buildingTiles(s.state.world,placed))assert.equal(s.d.buildingAt[t],b.id);
  assert.deepEqual(loadSim(after).d.byId.building(b.id),placed);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);
  assert.equal(saveSim(s),after);
});

test('an exchange refunds the old item once, requires permission to clear and restores the whole bed with one undo',()=>{
  const s=field(),e=yard(s,9,8,12,12),b=build(s,'lean_to',12,12);
  const untouched=s.state.props.slice();
  ok(s,{type:'prop',items:[{def:'cinnamon_fern',x:12.5,y:13.5}]});
  const before=saveSim(s),balance=s.state.money;
  const cmd=furnish(e,'savanna_thatch',12,12,0,b.id);
  assert.match(s.apply(cmd).reason!,/clearing/);
  assert.equal(saveSim(s),before);
  cmd.clear=true;
  const expected=BUILDINGS.savanna_thatch.cost-.5*BUILDINGS.lean_to.cost;
  assert.equal(s.preview(cmd).cost,expected);
  assert.equal(ok(s,cmd).cost,expected);
  assert.equal(balance-s.state.money,expected);
  assert.deepEqual(s.state.props,untouched);
  assert.equal(s.d.byId.building(b.id),undefined);
  assert.equal(s.apply(cmd).ok,false);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
});

test('fronts stay inside their own fence and neither new nor neighboring shelter loses its approach',()=>{
  const s=field(),e=yard(s,8,8,8,8);
  const other=yard(s,16,8,8,8);
  const b=build(s,'hollow_cedar',15,11,0);
  const before=saveSim(s);
  assert.match(s.apply(furnish(e,b.def,b.x,b.y,3,b.id)).reason!,/door/);
  assert.match(s.apply(furnish(e,'toy_ball',15,12)).reason!,/entrance/);
  assert.equal(s.apply(furnish(other,b.def,18,9,0,b.id)).ok,false);
  assert.equal(s.apply(furnish(e,'lean_to',15,11,0,b.id)).ok,false);
  assert.equal(s.apply(furnish(e,'amphora',11,11)).ok,false);
  assert.equal(s.apply(furnish(e,'entrance',11,11)).ok,false);
  assert.equal(s.apply(furnish(e,'hollow_cedar',-1,12)).ok,false);
  assert.equal(s.apply(furnish(e,'hollow_cedar',10,10,6 as Rot)).ok,false);
  assert.equal(saveSim(s),before);
  const turn=furnish(e,b.def,b.x,b.y,1,b.id);
  ok(s,turn);
  assert.deepEqual(openings(s,e,s.d.byId.building(b.id)!),[14+11*s.state.world.w]);
});

test('a course turns with its reel, retains the exact offset and cannot be blocked by new furniture',()=>{
  const s=field(),e=yard(s,7,7,15,15),b=build(s,'lure_reel',11,11);
  ok(s,{type:'lureCourse',building:b.id,course:[6,0]});
  assert.match(s.preview(furnish(e,'toy_ball',14,11)).reason!,/chase course/);
  const bad=furnish(e,b.def,12,19,1,b.id);
  assert.match(s.preview(bad).reason!,/chase course/);
  const turned=furnish(e,b.def,12,11,1,b.id);
  ok(s,turned);
  const moved=s.d.byId.building(b.id)!;
  assert.deepEqual(moved.course,[0,6]);
  assert.deepEqual(courseFor(s,moved),[0,6]);
  assert.match(s.preview(furnish(e,'toy_ball',12,15)).reason!,/chase course/);
  assert.ok(s.undo().ok);
  assert.deepEqual(s.d.byId.building(b.id)?.course,[6,0]);
});

test('the last passage around the middle of a compact exhibit stays open',()=>{
  const s=field(),e=yard(s,10,10,7,3,'split_rail');
  build(s,'toy_ball',13,10);build(s,'toy_ball',13,12);
  const cmd=furnish(e,'salt_lick',13,11);
  assert.match(s.preview(cmd).reason!,/route/);
  const spot=furnish(e,'salt_lick',14,12);
  ok(s,spot);
  assert.equal(s.d.buildingAt[13+11*s.state.world.w],0);
});

test('neither move nor delayed undo can dislodge an animal or remove a reserved aquarium refuge',()=>{
  const s=field(),e=yard(s,8,9,13,11,'tank_glass','sand'),b=build(s,'amphora',10,11);
  const a=herd(s,'clownfish',18.5,15.5,1)[0];
  const move=furnish(e,b.def,11,13,1,b.id);
  ok(s,move);
  s.step();
  a.haven={site:b.id,stage:'approach',lane:0,through:false};a.plan='shelter';
  assert.match(s.preview({...move,y:16}).reason!,/finish/);
  assert.match(s.undo().reason!,/finish/);
  delete a.haven;a.plan=null;
  a.x=a.px=10.5;a.y=a.py=11.5;
  assert.match(s.undo().reason!,/restoring/);
  a.x=a.px=17.5;
  assert.ok(s.undo().ok);
  assert.equal(s.d.byId.building(b.id)?.x,10);
  s.step();
  assert.ok(s.redo().ok);
  assert.equal(s.d.byId.building(b.id)?.x,11);
});

test('a proposal protects both feeding and service access and tells the difference between a tank and a pond',()=>{
  const s=field(),e=yard(s,9,9,10,10,'split_rail'),w=s.state.world;
  e.feedingSpot=13+12*w.w;
  assert.match(s.preview(furnish(e,'lean_to',12,12)).reason!,/feeding/);
  const cmd=furnish(e,'toy_ball',13,13);
  ok(s,{type:'terrain',terrain:'fresh_pool',tiles:[13+13*w.w]});
  assert.match(s.preview(cmd).reason!,/dry/);
  assert.equal(s.preview({...cmd,def:'reef_shelf'}).ok,false);
  assert.ok(s.preview({...cmd,def:'float_toy'}).ok);
  assert.ok(e.gate>=0);
  {
    const {x,y}=edgeTiles(w,e.gate).filter(t=>s.d.exhibitAt[t]===e.id).map(t=>({x:t%w.w,y:Math.floor(t/w.w)}))[0];
    assert.match(s.preview({...cmd,x,y}).reason!,/gate/);
  }
});

test('position choices in a living habitat preserve care forecasts, all animals and all unselected furniture',()=>{
  for(const [id,def] of [['clownfish','amphora'],['zebra','savanna_thatch'],['beaver','hollow_cedar'],['walrus','basalt_cave']] as const){
    const park=field({freeBuild:true});
    const p={...newEnclosure(park,id),width:15,depth:11};
    const trial=tryExhibit(park,habitatPrint(park,p)!.print);
    assert.ok(typeof trial!=='string');
    const s=trial.sim,e=s.state.exhibits[0],before=saveSim(s);
    const old=s.state.buildings.find(b=>BUILDINGS[b.def].shelter);
    const sites=suggestFurnishings(s,e,def,old,true);
    assert.ok(sites.length>=2&&sites.length<=6,id);
    assert.equal(new Set(sites.map(q=>q.cmd.x+','+q.cmd.y)).size,sites.length);
    assert.equal(saveSim(s),before);
    const animals=s.state.animals.map(a=>a.id),others=s.state.buildings.filter(b=>b!==old);
    for(const {cmd} of sites){
      const preview=previewCare(s,cmd,s.preview(cmd),true);
      assert.equal(preview.length,1);
      assert.equal(saveSim(s),before);
      const result=ok(s,cmd);
      const placed=s.d.byId.building(result.created![0])!;
      assert.ok(openings(s,e,placed).length>0);
      assert.deepEqual(s.state.animals.map(a=>a.id),animals);
      assert.deepEqual(s.state.buildings.filter(b=>b!==placed),others);
      const actual=assess(s,e);
      for(const row of preview[0].rows)assert.equal(actual.get(row.species)?.score,row.after);
      assert.ok(s.undo().ok);
      assert.equal(saveSim(s),before);
    }
  }
});

test('a half-blocked arch must still admit a full-grown turtle before and after adoption',()=>{
  const s=field(),e=yard(s,8,9,13,11,'tank_glass','sand');
  e.intended='sea_turtle';
  const arch=furnish(e,'root_arch',12,11),stone=furnish(e,'bubble_rock',12,13);
  const before=saveSim(s);
  ok(s,stone);
  assert.match(s.preview(arch).reason!,/swim in/);
  assert.ok(s.preview({...arch,rot:2}).ok);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
  ok(s,arch);
  assert.match(s.preview(stone).reason!,/entrance/);
  const a=herd(s,'sea_turtle',18.5,15.5,1)[0];
  assert.match(s.preview(stone).reason!,/entrance/);
  const open={...stone,x:11};
  ok(s,open);
  const b=s.state.buildings.find(q=>q.def==='root_arch')!;
  const enter=planActivity(s,a.id,'shelter',true,b.id);
  assert.ok(typeof enter==='function');
  enter();
  assert.equal(a.haven?.site,b.id);
});


test('suggestions know when moving an existing item or trading it in makes a shelter affordable',()=>{
  const s=field(),e=yard(s,8,8,12,12),b=build(s,'lean_to',14,14);
  s.state.money=BUILDINGS.savanna_thatch.cost-.5*BUILDINGS.lean_to.cost;
  assert.ok(s.state.money>0);
  assert.equal(suggestFurnishings(s,e,'savanna_thatch').length,0);
  const offers=suggestFurnishings(s,e,'savanna_thatch',b);
  assert.ok(offers.length);
  assert.equal(s.preview(offers[0].cmd).cost,s.state.money);
  s.state.money=-100;
  assert.equal(suggestFurnishings(s,e,'savanna_thatch',b).length,0);
  assert.ok(suggestFurnishings(s,e,'lean_to',b).length);
});


test('returning a lodge to its old site waits for the keeper and keeps repairs and branches gained since the move',()=>{
  const s=field(),e=yard(s,8,8,12,12),b=build(s,'beaver_lodge',10,10);
  b.condition=80;b.sticks=2;
  ok(s,furnish(e,b.def,15,14,2,b.id));
  const live=s.d.byId.building(b.id)!;
  live.condition=92;live.sticks=7;
  ok(s,{type:'setOpen',building:b.id,open:false});
  const staff=hire(s,'keeper');
  staff.x=10.5;staff.y=10.5;
  assert.match(s.undo().reason!,/staff/);
  staff.x=9.5;
  assert.ok(s.undo().ok);
  const restored=s.d.byId.building(b.id)!;
  assert.equal(restored.x,10);
  assert.equal(restored.condition,92);
  assert.equal(restored.sticks,7);
  assert.equal(restored.open,false);
  assert.ok(s.redo().ok);
  assert.equal(s.d.byId.building(b.id)!.sticks,7);
});

test('a moved item keeps its place in the list, so a reloaded zoo is the same zoo',()=>{
  const s=land();
  fence(s,10,10,12,10);const e=s.state.exhibits[0];
  const first=ok(s,{type:'building',def:'toy_ball',x:12,y:12,rot:0}).created![0];
  ok(s,{type:'building',def:'scent_post',x:18,y:16,rot:0});
  const order=()=>s.state.buildings.map(b=>b.id),was=order(),before=saveSim(s);
  ok(s,{type:'furnish',exhibit:e.id,from:first,def:'toy_ball',x:14,y:14,rot:0});
  assert.equal(s.d.byId.building(first)!.x,14);
  assert.deepEqual(order(),was);
  assert.equal(saveSim(loadSim(saveSim(s))),saveSim(s));
  assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
});
