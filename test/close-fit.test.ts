import test from 'node:test';
import assert from 'node:assert/strict';
import { BARRIERS, BARRIER_IDS } from '../src/content/index.ts';
import { edgeTiles, vEdge } from '../src/core/grid.ts';
import type { HabitatCommand, Sim, SpeciesId, StampCommand } from '../src/core/types.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { fitHabitat, fitPrint } from '../src/sim/close-fit.ts';
import { habitatFor } from '../src/sim/habitats.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { field, must, yard } from './fixture-people.ts';

function design(s:Sim,species:SpeciesId):StampCommand{
  const p=habitatPrint(s,{...newEnclosure(s,species),shape:'box',width:10,depth:10,walk:'front',filter:false})!;
  return {type:'stamp',print:p.print,x:17,y:12,rot:0,join:true};
}
const gates=(s:Sim)=>{
  assert.equal(s.state.exhibits.length,2);
  for(const e of s.state.exhibits){
    assert.deepEqual(edgeTiles(s.state.world,e.gate).map(t=>s.d.exhibitAt[t]).sort(),[0,e.id]);
  }
};

test('one tile of magnetism, exact billing, undo, redo and saved gates between compact neighbors',()=>{
  const s=field(),w=s.state.world;
  yard(s,7,12,10,10,'steel_mesh');
  const c=design(s,'zebra'),before=saveSim(s);
  assert.equal(fitPrint(s,{...c,x:19},c.print),undefined);
  assert.equal(fitPrint(s,{...c,x:18,join:false},c.print),undefined);
  const match=fitPrint(s,{...c,x:18},c.print)!;
  assert.equal(match.cmd.x,17);
  assert.equal(match.reuse.length,10);
  assert.equal(match.change.length,0);
  const separate=s.preview({...c,x:19});
  const joined=s.preview(match.cmd);
  assert.ok(joined.ok&&separate.ok);
  assert.equal(separate.cost-joined.cost,10*BARRIERS[c.print.fence[0][1]].cost);
  assert.equal(saveSim(s),before);
  assert.equal(must(s,match.cmd).cost,joined.cost);
  for(let y=12;y<22;y++)assert.equal(BARRIER_IDS[w.barrier[vEdge(w,17,y)]-1],'steel_mesh');
  gates(s);
  gates(loadSim(saveSim(s)));
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);
  gates(s);
});

test('upgrades need permission and cannot replace a keeper gate or seal a land pen against a tank',()=>{
  const s=field(),w=s.state.world;
  const e=yard(s,7,12,10,10,'chain_link'),edge=vEdge(w,17,15);
  const c=design(s,'tiger');
  assert.match(s.preview({...c,join:false}).reason!,/Join fences/);
  assert.match(s.preview(design(s,'clownfish')).reason!,/tank/);
  must(s,{type:'moveGate',exhibit:e.id,edge});
  assert.match(s.preview(c).reason!,/gate/);
  const a=fitPrint(s,c,c.print);
  assert.equal(a,undefined);
  must(s,{type:'moveGate',exhibit:e.id,edge:vEdge(w,7,15)});
  const match=fitPrint(s,c,c.print)!;
  assert.equal(match.change.length,10);
  must(s,match.cmd);
  assert.notEqual(BARRIER_IDS[w.barrier[edge]-1],'chain_link');
  assert.match(s.preview({type:'moveGate',exhibit:e.id,edge}).reason!,/outside/);
  gates(s);
  assert.ok(s.undo().ok);
  assert.equal(BARRIER_IDS[w.barrier[edge]-1],'chain_link');
});

test('turned, mirrored aquarium blueprints can share glass and move away again without draining the neighbor',()=>{
  const s=field();
  yard(s,7,12,10,10,'tank_glass');
  const c=design(s,'clownfish');
  c.rot=2;c.flip=true;c.x++;c.y--;
  const match=fitPrint(s,c,turnPrint(c.print,c.rot,c.flip))!;
  assert.equal(match.reuse.length,10);
  must(s,match.cmd);
  gates(s);
  const tank=s.state.exhibits.find(e=>e.intended==='clownfish')!;
  must(s,{type:'shift',from:{x:17,y:12,w:10,h:10,exhibit:tank.id},part:'exhibit',x:30,y:12,rot:0,join:true});
  gates(s);
  for(const e of s.state.exhibits){assert.ok(e.tank);assert.equal(e.tiles.length,100);}
});

test('quick habitat fitting uses the same shared boundary checks and leaves each gate outside',()=>{
  for(const [species,wall] of [['zebra','steel_mesh'],['tiger','chain_link'],['clownfish','tank_glass']] as const){
    const s=field();
    yard(s,7,12,10,10,wall);
    const q:HabitatCommand={type:'habitat',style:'box',x:21,y:17,boxWidth:8,species,variation:0,join:true};
    const p=habitatFor(s,q);
    q.x+=18-Math.min(...p.ground.map(t=>t.x));
    q.y+=12-Math.min(...p.ground.map(t=>t.y));
    const draft=habitatFor(s,q),match=fitHabitat(s,q,draft.ground,draft.fence!)!;
    assert.equal(match.cmd.x,q.x-1);
    assert.ok((species==='tiger'?match.change:match.reuse).length>0);
    must(s,match.cmd);
    gates(s);
  }
});
