import test from 'node:test';
import assert from 'node:assert/strict';
import { edgeTiles, idx, vEdge } from '../src/core/grid.ts';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { newEnclosure, habitatPrint, type Enclosure } from '../src/sim/habitat-print.ts';
import { turnPrint, soundPrint } from '../src/sim/blueprint.ts';
import { fitPrint } from '../src/sim/close-fit.ts';
import { shareWalk } from '../src/sim/shared-walk.ts';
import { neighborSites } from '../src/sim/neighbor-sites.ts';
import { connected } from '../src/sim/paths.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { build, field, must, yard, pave } from './fixture-people.ts';

function draft(s:Sim,species:SpeciesId,extra:Partial<Enclosure>={}){
  return habitatPrint(s,{...newEnclosure(s,species),width:10,depth:10,shape:'box',walk:'front',filter:false,...extra})!.print;
}
function avenue(size=56){
  const s=field({size:[size,size]}),{x,y}=s.state.entrance;
  const e=yard(s,x-5,y-24,10,10,'steel_mesh');
  const walk=Array.from({length:10},(_,n)=>idx(s.state.world,x-5+n,y-14));
  must(s,{type:'path',path:'asphalt',edging:'stone',tiles:walk});
  pave(s,x,y-13,1,14);
  return {e,s,walk};
}
test('compare a connected wall and facing windows on a reserve without changing the park or the design',()=>{
  const {s,e}=avenue(256),p=draft(s,'zebra'),original=structuredClone(p),before=saveSim(s);
  const sites=neighborSites(s,e.id,p);
  assert.equal(saveSim(s),before);
  assert.deepEqual(p,original);
  assert.ok(sites.some(q=>q.linked&&q.facing));
  const site=sites.find(q=>q.walls===10&&q.linked)!;
  assert.equal(site.reuse.length,10);
  assert.equal(site.change.length,0);
  assert.equal(site.price,must(s,site.cmd).cost);
  assert.equal(s.state.exhibits.length,2);
  const z=s.state.exhibits.find(q=>q.intended==='zebra')!;
  assert.equal(z.tiles.length,100);
  for(const edge of site.reuse){
    assert.deepEqual(new Set(edgeTiles(s.state.world,edge).map(t=>s.d.exhibitAt[t])),new Set([z.id,e.id]));
  }
  for(const q of loadSim(saveSim(s)).state.exhibits){
    assert.ok(edgeTiles(s.state.world,q.gate).some(t=>!s.d.exhibitAt[t]));
  }
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
});
test('the same paved walk can serve a tank and a land exhibit and keeps its surface and trim',()=>{
  const {s,e,walk}=avenue(),w=s.state.world;
  const read=()=>walk.map(t=>[w.path[t],w.edging?.[t]]);
  const before=read(),sites=neighborSites(s,e.id,draft(s,'clownfish'));
  assert.ok(sites.length&&sites.every(q=>q.facing&&!q.walls));
  const site=sites.find(q=>q.direction===2&&q.paths&&q.linked)!;
  assert.ok(site);
  must(s,site.cmd);
  assert.deepEqual(read(),before);
  assert.ok(walk.every(t=>connected(s,t)));
  assert.ok(s.state.exhibits.some(q=>q.tank&&q.intended==='clownfish'));
  assert.equal(s.d.byId.exhibit(e.id)!.tank,false);
});
test('a manual gate stays exposed when a bent habitat is fitted beside an occupied boundary',()=>{
  const s=field(),e=yard(s,12,16,10,10,'chain_link'),edge=vEdge(s.state.world,22,21);
  must(s,{type:'moveGate',exhibit:e.id,edge});
  const sites=neighborSites(s,e.id,draft(s,'tiger',{shape:'bend',walk:'none'}));
  assert.ok(sites.length);
  assert.ok(sites.every(q=>![...q.reuse,...q.change].includes(edge)));
  for(const q of sites){
    must(s,q.cmd);
    assert.equal(s.d.byId.exhibit(e.id)?.gate,edge);
    assert.ok(edgeTiles(s.state.world,edge).some(t=>!s.d.exhibitAt[t]));
    assert.ok(s.undo().ok);
  }
});
test('a belt of mature trees can be cleared only by opting in and the cost includes their removal',()=>{
  const s=field(),e=yard(s,19,18,10,10,'steel_mesh'),p=draft(s,'zebra',{walk:'none'});
  const items:{def:'oak';x:number;y:number}[]=[];
  for(let i=0;i<10;i++)for(const [x,y] of [[19+i,17],[19+i,28],[18,18+i],[29,18+i]])
    items.push({def:'oak',x:x+.5,y:y+.5});
  must(s,{type:'prop',items});
  const oaks=new Set(s.state.props.filter(p=>items.some(i=>i.x===p.x&&i.y===p.y)).map(p=>p.id));
  assert.equal(oaks.size,40);
  const before=saveSim(s);
  assert.equal(neighborSites(s,e.id,p).length,0);
  const sites=neighborSites(s,e.id,p,true);
  assert.ok(sites.length&&sites.every(q=>q.clearing>0));
  assert.equal(saveSim(s),before);
  const q=sites[0];
  assert.equal(must(s,q.cmd).cost,q.price);
  assert.equal(s.state.props.filter(p=>oaks.has(p.id)).length,40-q.clearing);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
});

test('snap a mirrored tank onto an existing viewing path without overwriting the first sign or its furniture',()=>{
  const s=field(),w=s.state.world,x=7,y=10,front=y+10;
  const first=draft(s,'lion',{name:'Pride Rock',surface:'asphalt',edging:'stone'});
  const second=draft(s,'clownfish',{name:'Anemone Cove',surface:'boardwalk'});
  must(s,{type:'stamp',print:first,x,y,rot:0});
  const prior=structuredClone(s.state.buildings);
  const tiles=Array.from({length:10},(_,i)=>idx(w,x+i,front));
  const surfaces=()=>tiles.map(t=>[w.path[t],w.edging?.[t]]);
  const old=surfaces(),before=saveSim(s),original=structuredClone(second);
  const facing=turnPrint(second,2,true);
  const cmd={type:'stamp',print:second,x,y:front+1,rot:2,flip:true,join:false} as const;
  assert.equal(s.preview({...cmd,y:front}).ok,false);
  assert.equal(fitPrint(s,cmd,facing),undefined);
  assert.equal(fitPrint(s,{...cmd,y:front+2},facing,true),undefined);
  const spot=fitPrint(s,cmd,facing,true)!;
  assert.ok(soundPrint(spot.print));assert.deepEqual(second,original);
  assert.equal(spot.cmd.y,front);assert.equal(spot.cmd.x,x);
  assert.equal(spot.walk!.paths,10);
  assert.equal(spot.walk!.moved,1);assert.equal(spot.walk!.reused,2);
  const quote=s.preview(spot.cmd);
  assert.ok(quote.ok&&quote.cost<s.preview(cmd).cost);
  assert.equal(saveSim(s),before);
  assert.equal(must(s,spot.cmd).cost,quote.cost);
  assert.deepEqual(surfaces(),old);
  for(const b of prior)assert.deepEqual(s.d.byId.building(b.id),b);
  const path=s.state.buildings.filter(b=>b.y===front);
  assert.deepEqual(path.filter(b=>b.def==='exhibit_sign').map(b=>b.words),['Pride Rock','Anemone Cove']);
  assert.equal(path.length,4);
  assert.ok(s.undo().ok);assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);
  assert.deepEqual(loadSim(saveSim(s)).state.buildings.filter(b=>b.y===front),path);
});

test('a full walk never overwrites a sign to fit a second one',()=>{
  const s=field(),x=5,y=5;
  pave(s,x,y+10,10,1);
  for(let i=0;i<10;i++)build(s,'exhibit_sign',x+i,y+10);
  const p=draft(s,'zebra',{name:'Meadow'}),before=saveSim(s);
  assert.ok(shareWalk(s,p,x,y).blocked);
  assert.equal(fitPrint(s,{type:'stamp',print:p,x,y,rot:0,join:true},p,true),undefined);
  assert.equal(saveSim(s),before);
});
