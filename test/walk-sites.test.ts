import test from 'node:test';
import assert from 'node:assert/strict';
import { edgeTiles, idx } from '../src/core/grid.ts';
import { fitWalk } from '../src/sim/compact-walk.ts';
import { balanceRow, newRow, rowHabitat } from '../src/sim/exhibit-row.ts';
import { connected, entranceTile, stepOpen } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { walkSites } from '../src/sim/walk-sites.ts';
import { field, must, pave } from './fixture-people.ts';

function avenue(size=56){
  const s=field({size:[size,size],freeBuild:true});
  pave(s,s.state.entrance.x,12,1,s.state.entrance.y-11);
  const row=newRow(rowHabitat(s,'zebra'));
  for(const id of ['lion','archerfish','clownfish'] as const)row.plots.push({side:0,design:rowHabitat(s,id)});
  balanceRow(row);
  return {s,row};
}
const area={x:22,y:12,w:15,h:12},options={turn:0 as const,rotate:true};

test('two walks fit exactly on an avenue, with safe adjoining fences and a real guest approach',()=>{
  const {s,row}=avenue(),w=s.state.world;
  const saved=saveSim(s),original=structuredClone(row);
  const a=walkSites(s,row,area,options).sites[0];
  assert.ok(a.linked&&a.turn%2===1);
  assert.deepEqual([a.windows,a.paths,a.walls],[24,12,0]);
  assert.equal(saveSim(s),saved);
  must(s,a.cmd);
  const before=saveSim(s);
  const b=walkSites(s,row,{...area,y:24},options).sites[0];
  assert.deepEqual(row,original);
  assert.equal(saveSim(s),before);
  assert.equal(b.reuse.length,12);
  assert.deepEqual(b.change,[]);
  assert.equal(b.paths,12);
  assert.equal(b.windows,24);
  assert.deepEqual(b.frontage,[6,6,6,6]);
  assert.equal(b.approach.at(-1),entranceTile(s));
  assert.equal(must(s,b.cmd).cost,b.price);
  assert.equal(s.state.exhibits.length,8);
  for(const m of b.reuse)assert.ok(edgeTiles(w,m).every(t=>s.d.exhibitAt[t]));
  for(const [i,t] of b.approach.entries()){
    assert.ok(connected(s,t));
    if(i)assert.ok(stepOpen(s,b.approach[i-1],t));
  }
  for(const e of s.state.exhibits)assert.ok(edgeTiles(w,e.gate).some(t=>!s.d.exhibitAt[t]));
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);
  assert.equal(loadSim(saveSim(s)).state.exhibits.length,8);
});

test('a path along an outside wall cannot make a separate guest walk look connected',()=>{
  const {s,row}=avenue();
  must(s,walkSites(s,row,area,options).sites[0].cmd);
  must(s,walkSites(s,row,{...area,y:24},options).sites[0].cmd);
  const q=walkSites(s,row,{x:29,y:36,w:15,h:12},{turn:3}).sites[0];
  assert.ok(q);
  assert.equal(q.linked,false);
  assert.equal(q.approach.length,0);
  must(s,q.cmd);
  assert.ok(!connected(s,idx(s.state.world,37,40)));
});

test('plot boundaries and protected planting apply even on the largest map',()=>{
  const {s,row}=avenue(256);
  const lot={...area,x:122};
  must(s,{type:'prop',items:[{def:'oak',x:124.5,y:17.5}]});
  const tree=s.state.props.find(p=>p.x===124.5&&p.y===17.5)!;
  const snapshot=saveSim(s);
  const no=walkSites(s,row,lot,options);
  assert.equal(no.sites.length,0);
  assert.match(no.problem!,/plants/);
  const q=walkSites(s,row,lot,{...options,clear:true}).sites[0];
  assert.equal(q.clearing,1);
  assert.ok(q.linked);
  assert.deepEqual([q.cmd.x,q.cmd.y,q.cmd.print.w,q.cmd.print.h],[122,12,15,12]);
  assert.equal(saveSim(s),snapshot);
  must(s,q.cmd);
  assert.ok(!s.state.props.some(p=>p.id===tree.id));
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),snapshot);
});

test('a pinned walk turns to fit the marked land and never falls back to an oversized placement',()=>{
  const {s,row}=avenue(),exact=fitWalk(s,row,{width:12,depth:15});
  if(typeof exact==='string')throw Error(exact);
  assert.match(walkSites(s,row,area,{turn:0,exact}).problem!,/12 × 15/);
  const site=walkSites(s,row,area,{...options,exact}).sites[0];
  assert.deepEqual(site.fit.row,exact.row);
  assert.equal(walkSites(s,row,{...area,h:11},{...options,exact}).sites.length,0);
  for(const patch of [{w:0},{w:41},{x:-1},{y:48},{h:6.4}]){
    assert.equal(walkSites(s,row,{...area,...patch},options).sites.length,0);
  }
});
