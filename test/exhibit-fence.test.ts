import test from 'node:test';
import assert from 'node:assert/strict';
import { BARRIERS } from '../src/content/index.ts';
import { hEdge, vEdge } from '../src/core/grid.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { sectionPattern } from '../src/sim/fence-sections.ts';
import { draftSections, liveFence, perimeterChoices, straightRun, fenceStats, type FenceOrder } from '../src/sim/exhibit-fence.ts';
import { barrierAt } from '../src/sim/exhibits.ts';
import { field, yard, herd, pave } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('painting the perimeter follows the sketch through path changes, resize, turn, mirror and a trial',()=>{
  const s=field({freeBuild:true}),p=newEnclosure(s,'zebra');
  p.fence='steel_mesh';p.window='glass_wall';p.shape='box';p.walk='ring';
  const plan=habitatPrint(s,p)!,print=plan.print,sections=draftSections(print,['glass_wall','rock_bluff']);
  const walls=new Map(print.fence);
  const first=sections.find(q=>q.edge===hEdge(print,3,1))!;
  assert.ok(first.path);
  const run=straightRun(print,sections,first);
  assert.equal(run.length,p.width);
  const gap=sections.filter(q=>q.edge!==hEdge(print,4,1));
  assert.equal(straightRun(print,gap,first).length,3);
  assert.equal(fenceStats(sections,walls).open,sections.length);
  for(const q of run)walls.set(q.edge,'rock_bluff');
  walls.set(vEdge(print,1,3),'split_rail');
  assert.equal(fenceStats(sections,walls).open,sections.length-p.width);
  p.sections=sectionPattern(print,plan.frame,walls);
  assert.equal(p.sections.fence.length,p.width+1);
  p.walk='front';p.wide=true;
  const layout=habitatPrint(s,p)!.print;
  assert.equal(new Map(layout.fence).get(vEdge(layout,0,2)),'split_rail');
  assert.equal(new Map(layout.fence).get(hEdge(layout,0,0)),'rock_bluff');
  assert.equal(new Map(layout.fence).get(hEdge(layout,0,p.depth)),'glass_wall');
  const before=saveSim(s);
  for(const turn of [0,1,2,3] as const)for(const flip of [false,true]){
    const rotated=turnPrint(layout,turn,flip);
    const result=readPrintCode(printCode(rotated));
    if(typeof result==='string')assert.fail(result);
    assert.deepEqual(new Map(result.fence),new Map(rotated.fence));
    const trial=tryExhibit(s,result);
    if(typeof trial==='string')assert.fail(trial);
    const home=trial.sim.state.exhibits[0];
    const built=perimeterChoices(trial.sim,home).sections.map(q=>barrierAt(trial.sim.state.world,q.edge)!.id);
    assert.equal(built.filter(id=>id==='rock_bluff').length,p.width);
    assert.equal(built.filter(id=>id==='split_rail').length,1);
  }
  assert.equal(saveSim(s),before);
  p.width+=4;p.depth+=2;
  const expanded=habitatPrint(s,p)!.print;
  assert.equal(expanded.fence.filter(([,id])=>id==='rock_bluff').length,p.width);
  p.neighbors=['giraffe'];
  assert.ok(habitatPrint(s,p)!.print.fence.every(([,id])=>id!=='split_rail'));
});

test('change only selected sections, including the gate, without disturbing the herd or the rest of the fence',()=>{
  const s=field(),w=s.state.world;
  pave(s,8,7,14,1);
  const e=yard(s,8,8,14,10,'steel_mesh','savanna');
  const animals=[...herd(s,'giraffe',11,12,2),...herd(s,'zebra',17,14,3)];
  const {gate,foodAt}=e,original=animals.map(a=>a.id);
  assert.ok(gate>=0);
  const scene=liveFence(s,e);
  if(typeof scene==='string')assert.fail(scene);
  const current=new Map(scene.print.fence),unchanged=scene.sections.find(q=>!q.path&&!q.gate)!;
  assert.equal(scene.order(current).edges.length,0);
  for(const q of scene.sections)if(q!==unchanged)current.set(q.edge,q.path?'reinforced_glass':'rock_bluff');
  const cmd=scene.order(current);
  assert.ok(cmd.edges.includes(gate));assert.equal(cmd.edges.length,47);
  const old=perimeterChoices(s,e).sections.find(q=>!cmd.edges.includes(q.edge))!.edge;
  w.barrierCond[old]=64;w.barrierCond[gate]=52;
  const before=saveSim(s),cash=s.state.money,check=s.preview(cmd);
  assert.ok(check.ok,check.reason);
  assert.equal(check.cost,cmd.materials.reduce((n,b)=>n+BARRIERS[b].cost,0));
  assert.equal(saveSim(s),before);
  ok(s,cmd);
  assert.equal(s.state.money,cash-check.cost);
  const built=saveSim(s),reload=loadSim(built);
  for(const game of [s,reload]){
    const live=game.d.byId.exhibit(e.id)!;
    assert.equal(live.gate,gate);assert.equal(live.foodAt,foodAt);
    assert.deepEqual(game.d.animalsIn(e.id).map(a=>a.id),original);
    assert.ok(!game.state.animals.some(a=>a.escaped));
    const world=game.state.world;
    assert.equal(world.barrierCond[old],64);assert.equal(world.barrierCond[gate],100);
    assert.ok(cmd.edges.every((edge,i)=>barrierAt(world,edge)?.id===cmd.materials[i]));
  }
  assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);assert.equal(saveSim(s),built);
});

test('a bad panel on either side of a shared wall rejects the whole order, including for planned arrivals',()=>{
  const s=field(),w=s.state.world;
  const first=yard(s,8,8,8,6,'steel_mesh'),second=yard(s,16,8,8,6,'steel_mesh');
  herd(s,'zebra',11,11,3);
  const near=hEdge(w,9,8),shared=vEdge(w,16,10),other=hEdge(w,18,8);
  const cmd:FenceOrder={type:'exhibitFence',exhibit:first.id,edges:[near,shared],materials:['split_rail','split_rail']};
  assert.ok(s.preview(cmd).ok);
  second.intended='lion';
  assert.match(s.preview(cmd).reason!,/both exhibits/);
  herd(s,'lion',18,11,2);
  const info=perimeterChoices(s,first).sections;
  assert.equal(info.filter(q=>q.shared===second.name).length,6);
  assert.equal(info.find(q=>q.edge===shared)?.allowed.includes('split_rail'),false);
  const before=saveSim(s);
  for(const bad of [cmd,{...cmd,edges:[near]},{...cmd,edges:[near,near]},{...cmd,edges:[near,other]},
    {...cmd,edges:[near,NaN]},{...cmd,exhibit:-1},{...cmd,materials:['split_rail','tank_glass']},
    {...cmd,materials:['split_rail','steel_mesh']},{...cmd,edges:[],materials:[]} ] as FenceOrder[]){
    assert.equal(s.preview(bad).ok,false);assert.equal(s.apply(bad).ok,false);
    assert.equal(saveSim(s),before);
  }
  cmd.materials[1]='reinforced_glass';
  s.state.money=1;
  const low=saveSim(s);
  assert.match(s.apply(cmd).reason!,/Needs/);
  assert.equal(saveSim(s),low);
  s.state.money=10000;ok(s,cmd);
  assert.equal(barrierAt(w,near)?.id,'split_rail');
  assert.equal(barrierAt(w,shared)?.id,'reinforced_glass');
  assert.equal(s.state.exhibits.length,2);
});

test('large live exhibits are editable beyond the size limit of the blueprint library',()=>{
  const s=field(),e=yard(s,5,8,44,7,'steel_mesh');
  const scene=liveFence(s,e);if(typeof scene==='string')assert.fail(scene);
  assert.ok(scene.print.w>40);
  const current=new Map(scene.print.fence);
  for(const q of scene.sections)current.set(q.edge,'stone_wall');
  const cmd=scene.order(current);
  assert.equal(cmd.edges.length,102);
  ok(s,cmd);assert.ok(cmd.edges.every(edge=>barrierAt(s.state.world,edge)?.id==='stone_wall'));
});
