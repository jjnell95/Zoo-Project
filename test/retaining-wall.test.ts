import test from 'node:test';
import assert from 'node:assert/strict';
import { BARRIERS } from '../src/content/index.ts';
import { edgeTiles, vEdge } from '../src/core/grid.ts';
import type { BarrierId, Sim } from '../src/core/types.ts';
import { bankWalls } from '../src/sim/shared-fence.ts';
import { liveFence, perimeterChoices } from '../src/sim/exhibit-fence.ts';
import { adjacentRooms, boundaryPlan } from '../src/sim/boundary-plan.ts';
import { type ResizeOrder } from '../src/sim/resize-exhibit.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { layoutRow, rowHabitat, newRow } from '../src/sim/exhibit-row.ts';
import { fitWalk } from '../src/sim/compact-walk.ts';
import { neighborSites } from '../src/sim/neighbor-sites.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { barrierAt } from '../src/sim/exhibits.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { box, field, herd, must, pave, yard } from './fixture-people.ts';

function sealed(s:Sim){
  for(const e of s.state.exhibits){
    assert.ok(e.gate>=0);
    assert.ok(edgeTiles(s.state.world,e.gate).some(t=>t>=0&&!s.d.exhibitAt[t]));
    const mixed=perimeterChoices(s,e).sections.filter(q=>q.bank);
    assert.ok(mixed.length);
    for(const q of mixed){
      const wall=barrierAt(s.state.world,q.edge)!;
      assert.ok(wall.tank&&!wall.view&&q.allowed.includes(wall.id));
    }
  }
}

test('a path or a shared bank between land and water, in either construction order',()=>{
  for(const wet of [true,false]){
    const s=field(),e=yard(s,12,12,10,10,wet?'tank_glass':'steel_mesh','sand');
    const fish=herd(s,wet?'clownfish':'zebra',17,16,3);
    const p=habitatPrint(s,{...newEnclosure(s,wet?'zebra':'clownfish'),filter:false,shape:'box',walk:'front'})!.print;
    const before=saveSim(s);
    assert.ok(!neighborSites(s,e.id,p).some(q=>q.retaining));
    assert.ok(!neighborSites(s,e.id,p,false,'panorama').some(q=>q.retaining));
    const choices=neighborSites(s,e.id,p,false,'reef_wall').filter(q=>q.retaining);
    assert.ok(choices.length>=2);
    assert.equal(saveSim(s),before);
    const site=choices[0];
    assert.equal(site.change.length,site.retaining);
    assert.equal(must(s,site.cmd).cost,site.price);
    assert.ok(site.change.every(edge=>barrierAt(s.state.world,edge)?.id==='reef_wall'));
    const after=saveSim(s);
    for(const q of [s,loadSim(after)]){
      sealed(q);
      assert.deepEqual(q.d.animalsIn(e.id).map(a=>a.id),fish.map(a=>a.id));
      assert.equal(q.d.byId.exhibit(e.id)!.tank,wet);
      assert.equal(q.state.exhibits.find(r=>r.id!==e.id)!.tank,!wet);
    }
    assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
    assert.ok(s.redo().ok);assert.equal(saveSim(s),after);
  }
});

test('an alternating walk fits its original rooms in a narrower site and still works when turned, copied or mirrored',()=>{
  const s=field({freeBuild:true}),row=newRow(rowHabitat(s,'clownfish'));
  for(const id of ['zebra','axolotl','capybara'] as const)row.plots.push({design:rowHabitat(s,id),side:0});
  const wide=layoutRow(s,row);
  if(typeof wide==='string')assert.fail(wide);
  assert.equal(wide.joins,3);
  assert.equal(typeof layoutRow(s,{...row,bank:'tank_glass'}),'string');
  const fit=fitWalk(s,{...row,bank:'root_wall'},{width:wide.print.w-3,depth:wide.print.h,fixed:[0,1,2,3],keepSides:true});
  if(typeof fit==='string')assert.fail(fit);
  const {layout:q}=fit;
  assert.ok(fit.fits&&q.retaining>0);
  assert.equal(q.print.w+3,wide.print.w);assert.equal(q.print.h,wide.print.h);
  assert.equal(q.joins,0);
  assert.deepEqual(q.homes.map(h=>h.area),wide.homes.map(h=>h.area));
  for(const rot of [0,1,2,3] as const){
    const copy=readPrintCode(printCode(turnPrint(q.print,rot,true)));
    if(typeof copy==='string')assert.fail(copy);
    const before=saveSim(s);
    must(s,{type:'stamp',print:copy,x:9,y:12,rot:0});
    for(const game of [s,loadSim(saveSim(s))]){
      sealed(game);
      assert.equal(game.state.exhibits.length,4);
      for(const e of game.state.exhibits){
        assert.equal(e.tank,e.intended==='clownfish'||e.intended==='axolotl');
        if(e.tank)assert.equal(e.salinity,e.intended==='clownfish'?'salt':'fresh');
      }
    }
    assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
  }
});

function neighbors(){
  const s=field(),w=s.state.world;
  pave(s,8,20,16,1);
  const grass=yard(s,8,12,8,8,'steel_mesh','sand'),tank=yard(s,16,12,8,8,'root_wall','sand');
  grass.intended='zebra';tank.intended='clownfish';
  return {s,w,grass,tank};
}

test('restyle a retaining wall from either side, while keeping ordinary panels off the wet edge',()=>{
  const {s,grass,tank}=neighbors();
  const choices=bankWalls(s);
  for(const id of [grass.id,tank.id]){
    const scene=liveFence(s,s.d.byId.exhibit(id)!);
    if(typeof scene==='string')assert.fail(scene);
    const after=new Map(scene.print.fence);
    for(const q of scene.sections)if(q.bank){
      assert.deepEqual(q.allowed,choices);
      after.set(q.edge,id===grass.id?'glacier_wall':'basalt_wall');
    }
    const command=scene.order(after);
    assert.equal(command.edges.length,8);
    for(const wrong of ['steel_mesh','panorama','tank_glass','stone_wall'] as BarrierId[]){
      assert.equal(s.preview({...command,materials:command.edges.map(()=>wrong)}).ok,false);
    }
    must(s,command);
    assert.ok(command.edges.every(e=>barrierAt(s.state.world,e)!.id===command.materials[0]));
    assert.ok(BARRIERS[command.materials[0]].tank);
    sealed(s);
  }
});

test('move the bank either way with live residents, without flooding the land or leaving kelp on it',()=>{
  for(const grow of [true,false]){
    const {s,w,grass,tank}=neighbors();
    herd(s,'zebra',11,16,3);herd(s,'clownfish',19,16,2);
    assert.equal(adjacentRooms(s,tank)[0].room.id,grass.id);
    const [first,other]=grow?[tank,grass]:[grass,tank];
    const take=box(s,grow?15:16,12,1,8);
    const order:ResizeOrder={type:'resizeExhibit',exhibit:first.id,next:other.tiles[0],take,give:[]};
    if(!grow){
      must(s,{type:'prop',items:[{def:'kelp',x:16.5,y:14.5}]});
      assert.match(s.preview(order).reason!,/kelp/i);
      assert.match(boundaryPlan(s,grass,tank).block(16+14*w.w)!,/kelp/i);
      assert.ok(s.undo().ok);
    }
    const before=saveSim(s);
    must(s,order);
    const after=saveSim(s);
    for(const game of [s,loadSim(after)]){
      sealed(game);
      assert.equal(game.d.byId.exhibit(first.id)!.tiles.length,72);
      assert.equal(game.d.byId.exhibit(other.id)!.tiles.length,56);
      assert.equal(game.d.byId.exhibit(first.id)!.tank,grow);
      assert.equal(game.d.byId.exhibit(other.id)!.tank,!grow);
      assert.equal(barrierAt(game.state.world,vEdge(w,grow?15:17,15))?.id,'root_wall');
      assert.equal(game.d.animalsIn(tank.id).length,2);
      assert.equal(game.d.animalsIn(grass.id).length,3);
    }
    assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
    assert.ok(s.redo().ok);assert.equal(saveSim(s),after);
  }
});

test('a dry room cannot lose its last dry panel even when it is still empty',()=>{
  const s=field(),p=newEnclosure(s,'zebra'),{print}=habitatPrint(s,p)!;
  print.fence=print.fence.map(([e])=>[e,'root_wall']);
  const before=saveSim(s);
  const proposal=s.apply({type:'stamp',print,x:10,y:10,rot:0});
  assert.equal(proposal.ok,false);
  assert.match(proposal.reason!,/flood/);
  assert.equal(saveSim(s),before);
});
