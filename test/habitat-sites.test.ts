import assert from 'node:assert/strict';
import test from 'node:test';
import { field, pave } from './fixture-people.ts';
import { ok } from './core-util.ts';
import { idx, tx, ty } from '../src/core/grid.ts';
import { roomTiles } from '../src/sim/blueprint.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { servedExhibits } from '../src/sim/paths.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { habitatSites, atSite } from '../src/sim/habitat-sites.ts';
import { WALK_TO_STOP } from '../src/content/zoo-design.ts';

function stations(plaza=false){
  const s=field({freeBuild:true}),{x,y}=s.state.entrance,w=s.state.world;
  const tile=idx(w,x,y-27);
  pave(s,x,y-6,1,6);
  if(plaza)pave(s,x-3,y-30,7,7);
  ok(s,{type:'transport',plan:{name:'Forest train',color:'navy',kind:'monorail',open:true,
    stops:[{tile:idx(w,x,y-6),name:'South'},{tile,name:'Forest'}]}});
  return {s,tile};
}

test('site options beside an isolated platform leave the park intact and deliver the promised viewpoint after adoption',()=>{
  const {s,tile}=stations();
  const draft=habitatPrint(s,{...newEnclosure(s,'giraffe'),name:'Forest Glen',walk:'corner'})!.print;
  const before=saveSim(s),edits=s.edits,found=habitatSites(s,tile,draft);
  assert.ok(found.length>=3);
  assert.ok(before===saveSim(s));assert.equal(s.edits,edits);
  for(const site of found){
    const park=loadSim(before);
    ok(park,atSite(site));
    const p=site.print,t=roomTiles(p,p.rooms[0])[0];
    ok(park,{type:'buyAnimal',species:'giraffe',group:true,sex:'f',x:site.x+tx(p,t)+.5,y:site.y+ty(p,t)+.5});
    const [home]=servedExhibits(park,[tile],WALK_TO_STOP);
    assert.equal(home.exhibit.name,'Forest Glen');
    assert.equal(home.steps,site.steps);assert.equal(home.tile,site.viewpoint);
  }
  assert.ok(s.undo().ok);
  assert.equal(s.state.transport?.length??0,0);
});

test('the site search leaves an existing square untouched and uses real walks to a tank or a custom outline',()=>{
  const {s,tile}=stations(true), w=s.state.world;
  for(const id of ['penguin','zebra','dolphin'] as const){
    const d=newEnclosure(s,id);
    if(id==='zebra')d.drawing={w:10,h:8,tiles:Uint8Array.from({length:80},(_,i)=>i%10<5 && i<20?0:1)};
    const draft=habitatPrint(s,{...d,walk:'ring',wide:true})!.print;
    const [site]=habitatSites(s,tile,draft);
    assert.ok(site,id);
    // A viewpoint can be on the plaza itself, before the new path.
    assert.ok(site.steps<=WALK_TO_STOP && site.steps>0);
    assert.equal(site.clearing,0);
    const paving=w.path.slice();
    const copy=loadSim(saveSim(s));
    ok(copy,atSite(site));
    for(let i=0;i<paving.length;i++)if(paving[i])assert.equal(copy.state.world.path[i],paving[i]);
    const p=site.print,t=roomTiles(p,p.rooms[0])[0];
    ok(copy,{type:'buyAnimal',species:id,group:true,sex:'f',x:site.x+tx(p,t)+.5,y:site.y+ty(p,t)+.5});
    const [view]=servedExhibits(copy,[tile],WALK_TO_STOP);
    assert.equal(view.steps,site.steps);
    assert.equal(view.tile,site.viewpoint);
  }
  assert.deepEqual(habitatSites(s,tile,habitatPrint(s,{...newEnclosure(s,'lemur'),walk:'none'})!.print),[]);
});

test('site suggestions protect trees by default, show clearing counts and keep the original shore',()=>{
  const {s,tile}=stations(),w=s.state.world,x=tx(w,tile),y=ty(w,tile);
  const ring=[tile-1,tile+1,tile-w.w,tile+w.w];
  const items=ring.map(t=>({def:'oak' as const,x:tx(w,t)+.5,y:ty(w,t)+.5}));
  ok(s,{type:'prop',items});
  const draft=habitatPrint(s,newEnclosure(s,'lemur'))!.print;
  assert.deepEqual(habitatSites(s,tile,draft),[]);
  const before=saveSim(s), [site]=habitatSites(s,tile,draft,true);
  assert.ok(site.clearing>=1);
  assert.ok(saveSim(s)===before);
  const existing=new Set(s.state.props.map(p=>p.id));
  ok(s,atSite(site));
  assert.equal(existing.size-s.state.props.filter(p=>existing.has(p.id)).length,site.clearing);
  assert.ok(s.undo().ok);
  assert.equal(s.state.props.length,existing.size);
  ok(s,{type:'bulldoze',tiles:ring,what:'props'});
  ok(s,{type:'terrain',terrain:'fresh',tiles:ring});
  assert.deepEqual(habitatSites(s,idx(w,x,y),draft,true),[]);
});
