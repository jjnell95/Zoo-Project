import test from 'node:test';
import assert from 'node:assert/strict';
import { BARRIERS, SPECIES, TERRAIN } from '../src/content/index.ts';
import { edgeTiles, idx } from '../src/core/grid.ts';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { suggestedGroup } from '../src/sim/adoption.ts';
import { arrange } from '../src/sim/arrange-exhibit.ts';
import { roomTiles, turnPrint, soundPrint, printCost } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { balanceRow, facing, layoutRow, newRow, rowHabitat, type ExhibitRow } from '../src/sim/exhibit-row.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { groupForecast } from '../src/sim/suitability.ts';
import { field, must, pave } from './fixture-people.ts';

function plan(s:Sim,...ids:SpeciesId[]){
  const row=newRow(rowHabitat(s,ids[0]));
  for(const id of ids.slice(1))row.plots.push({design:rowHabitat(s,id),side:0});
  return row;
}
function layout(s:Sim,row:ExhibitRow){
  const draft=layoutRow(s,row);
  if(typeof draft==='string')throw Error(draft);
  return draft;
}

test('a compact walk shares safe walls and viewing paths and costs less to build',()=>{
  const s=field({freeBuild:true}),row=plan(s,'zebra','lion','archerfish','clownfish');
  balanceRow(row);
  const a=layout(s,row),p=a.print;
  assert.deepEqual(row.plots.map(q=>q.side),[0,0,1,1]);
  assert.equal(a.joins,0);
  assert.equal(a.sharedWalk,14);
  assert.equal(a.panels.length,13);
  assert.ok(printCost(p)<a.homes.reduce((n,q)=>n+printCost(q.print),0));
  for(const edge of a.panels){
    const [x,y]=edgeTiles(p,edge),id=p.fence.find(q=>q[0]===edge)![1];
    const pair=p.rooms.filter(r=>roomTiles(p,r).some(t=>t===x||t===y));
    assert.equal(pair.length,2);
    for(const r of pair){
      const sp=SPECIES[r.species!],b=BARRIERS[id];
      assert.ok(b.strength*.95>=sp.force&&b.height>=sp.jump);
      assert.equal(!!b.tank,!!r.salinity);
    }
  }
  assert.equal(p.stands.filter(b=>b.def==='exhibit_sign').length,p.rooms.length);
  const {x,y}=s.state.entrance;
  pave(s,x,y-27,1,28);
  const cmd={type:'stamp',x:x-p.w,y:y-27-a.homes[0].print.h+1,print:p,rot:0} as const;
  const state=saveSim(s);
  const price=s.preview(cmd);
  assert.ok(price.ok);assert.ok(state===saveSim(s));
  assert.equal(must(s,cmd).cost,price.cost);
  assert.equal(s.state.exhibits.length,4);
  for(const e of s.state.exhibits){
    assert.ok(viewSpots(s,e.id).some(t=>connected(s,t)),e.name);
    assert.ok(e.gate>=0&&edgeTiles(s.state.world,e.gate).some(t=>!s.d.exhibitAt[t]));
    assert.ok(groupForecast(s,e).get(e.intended!)!.score>=95);
  }
  assert.ok(s.undo());
  assert.equal(s.state.exhibits.length,0);
  assert.ok(s.redo());
  assert.equal(s.state.exhibits.length,4);
  for(const e of s.state.exhibits){
    const {cmd,reason}=plannedArrival(s,e,e.intended!);
    assert.ok(cmd,reason);must(s,cmd);
  }
  const copy=loadSim(saveSim(s));
  for(const e of copy.state.exhibits){
    assert.ok(copy.d.animalsIn(e.id).every(a=>a.species===e.intended));
    assert.ok(copy.d.animalsIn(e.id).length>0);
    if(e.tank)assert.equal(e.salinity,SPECIES[e.intended!].salinity??'salt');
  }
});

test('mixed walls get a service path while a double walk keeps the furniture on its own side',()=>{
  const s=field(),row=plan(s,'tiger','hawksbill','black_bear');
  const one=layout(s,row);
  assert.equal(one.joins,2);assert.equal(one.panels.length,0);
  assert.ok(one.print.path.filter(Boolean).length>one.print.w);
  assert.ok(s.preview({type:'stamp',x:5,y:5,print:one.print,rot:0}).ok);
  for(const q of row.plots)q.design.lamps=true;
  row.plots[1].side=1;
  const split=layout(s,row);
  assert.ok(split.panels.length&&split.sharedWalk);
  row.wide=true;
  const double=layout(s,row);
  assert.equal(double.sharedWalk,0);assert.equal(double.omitted,0);
  assert.equal(double.print.h,split.print.h+1);
  assert.equal(double.print.stands.length,double.homes.reduce((sum,q)=>sum+q.print.stands.length,0));
  const saved=structuredClone(row);
  row.plots.push(...row.plots.map(q=>structuredClone({...q,side:0 as const})));
  assert.equal(typeof layoutRow(s,row),'string');
  assert.deepEqual(layout(s,saved),double);
});

test('a drawn pond, planted reed, feeding spot, and authored family get their own room after rotating and mirroring a walk',()=>{
  const s=field({freeBuild:true}),row=plan(s,'clownfish','capybara','river_otter');
  const q=row.plots[1],p=q.design;
  q.side=row.plots[2].side=1;q.mirror=true;
  row.straight=true;
  p.shape='bend';p.foliage=0;p.rocks=0;p.width=11;p.depth=10;
  p.groups={capybara:suggestedGroup('capybara',true)};
  p.name='Willow Bank';
  const start=habitatPrint(s,p)!,print=start.print;
  const wet=roomTiles(print,print.rooms[0]).find(t=>TERRAIN[print.soil[t]!].water==='fresh')!;
  const pos=arrange(s,p,start,{plant:'reeds',rot:1},wet);
  assert.ok(typeof pos==='object');p.arrangement=pos.arrangement;
  for(let i=0;i<p.width*p.depth;i++){
    p.feedingSpot={x:i%p.width,y:Math.floor(i/p.width)};
    if(habitatPrint(s,p)?.print.rooms[0].feedingSpot!==undefined)break;
  }
  assert.equal(facing(row,p).shape,'bend');
  const before=structuredClone(row),walk=layout(s,row);
  assert.deepEqual(row,before);
  const restored=readPrintCode(printCode(walk.print));
  if(typeof restored==='string')throw Error(restored);
  for(const turn of [0,1,2,3] as const)for(const flip of [false,true]){
    const built=field({freeBuild:true}),w=built.state.world;
    const rotated=turnPrint(restored,turn,flip);
    assert.ok(soundPrint(rotated));
    const x=4,y=5;
    must(built,{type:'stamp',x,y,print:restored,rot:turn,flip});
    const e=built.state.exhibits.find(q=>q.name===p.name)!;
    assert.deepEqual(e.groups,p.groups);
    const room=rotated.rooms.find(r=>r.name===p.name)!;
    assert.equal(e.tiles.length,walk.homes[1].area);
    assert.ok(room.feedingSpot!==undefined);
    assert.equal(e.feedingSpot,idx(w,x+room.feedingSpot%rotated.w,y+Math.floor(room.feedingSpot/rotated.w)));
    const reed=rotated.plants.find(r=>r.def==='reeds'&&roomTiles(rotated,room).includes(Math.floor(r.x)+Math.floor(r.y)*rotated.w))!;
    assert.ok(built.state.props.some(p=>p.def==='reeds'&&p.x===reed.x+x&&p.y===reed.y+y&&Math.abs(p.rot-reed.rot)<.01));
  }
});
