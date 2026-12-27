import test from 'node:test';
import assert from 'node:assert/strict';
import { BARRIERS, BARRIER_IDS } from '../src/content/index.ts';
import { hEdge, vEdge } from '../src/core/grid.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { sectionPattern } from '../src/sim/fence-sections.ts';
import { draftSections, fenceChoices, liveFence, perimeterChoices, fenceStats, tankBackdrop } from '../src/sim/exhibit-fence.ts';
import { barrierAt } from '../src/sim/exhibits.ts';
import { sightThrough } from '../src/sim/paths.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { field, herd, must, yard, pave } from './fixture-people.ts';

const tanks=BARRIER_IDS.filter(b=>BARRIERS[b].tank);

test('a reef backdrop follows real paths and still leaves viewing windows on a bare plot',()=>{
  const s=field();
  for(const walk of ['none','corner','ring','front'] as const){
    const p=habitatPrint(s,{...newEnclosure(s,'clownfish'),walk,filter:false,shape:'box'})!.print;
    const list=draftSections(p,tanks),original=new Map(p.fence);
    const next=tankBackdrop(p,list,original,'reef_wall');
    assert.deepEqual(new Map(p.fence),original);
    assert.ok([...next.values()].includes('panorama'));
    const {paths,view,open}=fenceStats(list,next);
    assert.equal(open,paths);
    if(walk!=='none')assert.equal(view,100);
    else {
      assert.equal(next.get(hEdge(p,1,0)),'reef_wall');
      assert.equal(next.get(hEdge(p,1,p.h)),'panorama');
      assert.equal(next.get(vEdge(p,0,1)),'reef_wall');
      assert.equal(next.get(vEdge(p,p.w,1)),'panorama');
    }
    assert.ok(list.every(q=>q.path||walk==='none'||next.get(q.edge)==='reef_wall'));
    assert.deepEqual(tankBackdrop(p,list,original,'stone_wall'),original);
  }
});

test('a custom mix of aquarium walls survives a rotation, a portable plan, a trial and construction',()=>{
  const s=field({freeBuild:true});
  for(const species of ['clownfish','archerfish'] as const){
    const p=newEnclosure(s,species),auto=habitatPrint(s,p)!;
    const choices=new Map(auto.print.fence);
    auto.print.fence.forEach(([e],i)=>choices.set(e,tanks[i%tanks.length]));
    p.sections=sectionPattern(auto.print,auto.frame,choices);
    const plan=habitatPrint(s,p)!.print;
    assert.deepEqual(new Map(plan.fence),choices);
    const turned=turnPrint(plan,3,true);
    const copy=readPrintCode(printCode(turned));
    if(typeof copy==='string')assert.fail(copy);
    assert.deepEqual(new Map(copy.fence),new Map(turned.fence));
    const trial=tryExhibit(s,copy);
    if(typeof trial==='string')assert.fail(trial);
    const before=saveSim(s);
    must(s,{type:'stamp',print:copy,x:12,y:12,rot:0});
    for(const game of [trial.sim,s,loadSim(saveSim(s))]){
      const e=game.state.exhibits[0];
      assert.ok(e.tank);
      assert.equal(e.salinity,species==='clownfish'?'salt':'fresh');
      assert.deepEqual(new Set(perimeterChoices(game,e).sections.map(q=>barrierAt(game.state.world,q.edge)?.id)),new Set(tanks));
    }
    assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
  }
});

test('a shared wall stays put during a restyle and can be changed once from either tank without joining the water',()=>{
  const s=field(),w=s.state.world;
  pave(s,9,9,16,1);
  const a=yard(s,9,10,8,7,'tank_glass','sand'),b=yard(s,17,10,8,7,'tank_glass','sand');
  b.salinity='fresh';
  const fish=[...herd(s,'clownfish',12,13,2),...herd(s,'archerfish',21,13,2)].map(a=>a.id);
  const first=liveFence(s,a);
  if(typeof first==='string')assert.fail(first);
  assert.equal(first.sections.filter(q=>q.shared).length,7);
  const next=tankBackdrop(first.print,first.sections,new Map(first.print.fence),'basalt_wall');
  const cmd=first.order(next);
  assert.equal(cmd.edges.length,23);
  must(s,cmd);
  const room=s.d.byId.exhibit(b.id)!,second=liveFence(s,room);
  if(typeof second==='string')assert.fail(second);
  const change=new Map(second.print.fence);
  for(const q of second.sections)if(q.shared){
    assert.equal(change.get(q.edge),'tank_glass');
    change.set(q.edge,'root_wall');
  }
  const order=second.order(change),before=saveSim(s);
  assert.equal(order.edges.length,7);
  assert.equal(s.preview(order).cost,7*BARRIERS.root_wall.cost);
  assert.ok(!s.apply({...order,materials:order.edges.map(()=>'glass_wall' as const)}).ok);
  assert.equal(saveSim(s),before);
  must(s,order);
  const after=saveSim(s);
  for(const g of [s,loadSim(after)]){
    const ea=g.d.byId.exhibit(a.id)!,eb=g.d.byId.exhibit(b.id)!;
    assert.ok(ea.tank&&eb.tank);
    assert.equal(ea.salinity,'salt');assert.equal(eb.salinity,'fresh');
    assert.equal(ea.tiles.length,56);assert.equal(eb.tiles.length,56);
    assert.deepEqual(g.state.animals.map(a=>a.id),fish);
    assert.equal(sightThrough(g,12.5,9.5,12.5,10.5),1);
    assert.equal(sightThrough(g,16.5,11.5,17.5,11.5),0);
    assert.equal(sightThrough(g,12.5,16.5,12.5,17.5),0);
    assert.equal(barrierAt(g.state.world,vEdge(w,17,14))?.id,'root_wall');
  }
  assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);assert.equal(saveSim(s),after);
});

test('a walrus can change safe land fences for a beach and waterproof panels for a tank',()=>{
  const s=field();
  for(const tank of [false,true]){
    const e=yard(s,tank?24:8,13,12,10,tank?'tank_glass':'reinforced_glass','sand');
    e.intended='walrus';
    for(const placed of [false,true]){
      if(placed)herd(s,'walrus',tank?27:11,15,1);
      const choices=fenceChoices(s,e);
      assert.ok(choices.length>1);
      assert.ok(choices.every(id=>!!BARRIERS[id].tank===tank));
      const edge=perimeterChoices(s,e).sections.find(q=>q.gate)!;
      assert.ok(s.preview({type:'exhibitFence',exhibit:e.id,edges:[edge.edge],materials:[tank?'glacier_wall':'steel_mesh']}).ok);
    }
  }
});
