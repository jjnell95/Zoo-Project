import test from 'node:test';
import assert from 'node:assert/strict';
import { idx } from '../src/core/grid.ts';
import { connectPath, pathToGate } from '../src/sim/path-link.ts';
import { connected, cutOff, doorTile, nearbyViews, stepOpen, worth } from '../src/sim/paths.ts';
import { saveSim } from '../src/sim/sim.ts';
import { box, build, field, pave, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

function setup(){
  const s=field(), w=s.state.world, {x,y}=s.state.entrance;
  const tiles=[idx(w,x,y-17),idx(w,x-15,y-22)];
  const stops=tiles.map((tile,i)=>({tile,name:'Stop '+i}));
  ok(s,{type:'transport',plan:{kind:'gondola',color:'pine',name:'Forest',open:true,stops}});
  return {s,w,x,y,tiles};
}

test('the suggested link follows paths around an exhibit and only charges for bare ground',()=>{
  const {s,w,x,y,tiles}=setup();
  pave(s,x,y-3,1,3);
  yard(s,x-2,y-10,5,6);
  const before=saveSim(s);
  assert.equal(connected(s,tiles[0]),false);
  const path=pathToGate(s,tiles,'paw_stones')!;
  assert.equal(saveSim(s),before);
  assert.equal(path.route.at(-1),tiles[0]);
  assert.ok(path.route.every(t=>!s.d.exhibitAt[t]));
  assert.ok(path.tiles.every(t=>!w.path[t]));
  assert.deepEqual(cutOff(s,path.tiles),[]);
  const outcome=ok(s,{type:'path',path:'paw_stones',tiles:path.tiles});
  assert.equal(outcome.cost,path.tiles.length*6);
  assert.ok(tiles.every(t=>connected(s,t)));
  assert.ok(path.route.slice(1).every((t,i)=>stepOpen(s,path.route[i],t)));
  assert.deepEqual(pathToGate(s,tiles,'concrete')?.tiles,[]);
  assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
});

test('only a boardwalk crosses a water gap, and an already paved connection is preserved',()=>{
  const {s,w,x,y,tiles}=setup();
  const ring=box(s,x-1,y-18,3,3).filter(t=>t!==tiles[0]);
  ok(s,{type:'terrain',terrain:'fresh',tiles:ring});
  assert.equal(pathToGate(s,[tiles[0]],'concrete'),null);
  const path=pathToGate(s,[tiles[0]],'boardwalk')!;
  const station=w.path[tiles[0]];
  assert.ok(path.tiles.some(t=>ring.includes(t)));
  ok(s,{type:'path',path:'boardwalk',tiles:path.tiles});
  assert.ok(connected(s,tiles[1]));
  assert.equal(w.path[tiles[0]],station);
});

test('clearing trees for access requires an explicit choice and a preview count',()=>{
  const {s,w,x,y,tiles}=setup();
  const items=[[-1,0],[1,0],[0,-1],[0,1]].map(([a,b])=>({def:'oak' as const,x:x+a+.5,y:y-17+b+.5}));
  ok(s,{type:'prop',items});
  assert.equal(pathToGate(s,[tiles[0]],'gravel'),null);
  const path=pathToGate(s,[tiles[0]],'gravel',true)!;
  assert.equal(path.clearing,1);
  const trees=s.state.props.length;
  ok(s,{type:'path',tiles:path.tiles,path:'gravel'});
  assert.ok(connected(s,tiles[0]));
  assert.equal(s.state.props.length,trees-1);
  assert.ok(w.path[tiles[1]]);
});

test('Connect finds the front of a rotated shop and a viewpoint outside a bare habitat',()=>{
  const {s,w,x,y}=setup();
  const shop=build(s,'cafeteria',x-12,y-12,1);
  const e=yard(s,x+6,y-13,6,7,'glass_wall');
  assert.equal(doorTile(s,shop),-1);
  for(const to of [idx(w,shop.x+1,shop.y+1),e.tiles[14]]){
    const before=saveSim(s);
    const link=connectPath(s,to,'sunburst')!;
    assert.ok(link && link.tiles.length);
    assert.equal(saveSim(s),before);
    assert.ok(link.tiles.every(t=>!w.path[t] && !s.d.buildingAt[t] && !s.d.exhibitAt[t]));
    ok(s,{type:'path',path:'sunburst',tiles:link.tiles,edging:'lanterns'});
    assert.ok(link.route.every(t=>connected(s,t)));
    assert.deepEqual(connectPath(s,to,'gravel')?.tiles,[]);
  }
  assert.ok(connected(s,doorTile(s,shop)));
  assert.ok(nearbyViews(s,e.id).some(p=>worth(s,p)>.04 && connected(s,p.tile)));
});

test('a drag can bridge two bare points and avoids trees and existing routes',()=>{
  const {s,w,x,y}=setup(), start=idx(w,x-5,y-29), end=idx(w,x+7,y-29);
  const trees=[{def:'oak' as const,x:x+.5,y:y-29+.5}];
  ok(s,{type:'prop',items:trees});
  pave(s,x+2,y-30,3,1);
  const before=saveSim(s);
  const link=connectPath(s,end,'brick',start)!;
  assert.equal(link.route[0],start);
  assert.equal(link.route.at(-1),end);
  assert.ok(link.route.includes(idx(w,x+2,y-30)));
  assert.ok(!link.tiles.some(t=>w.path[t]||s.d.propsAt.get(t)?.length));
  ok(s,{type:'path',path:'brick',tiles:link.tiles});
  assert.ok(link.route.slice(1).every((t,i)=>stepOpen(s,link.route[i],t)));
  assert.ok(!connected(s,start));
  assert.deepEqual(connectPath(s,end,'brick',start)?.tiles,[]);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
});
