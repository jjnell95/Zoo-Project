import test from 'node:test';
import assert from 'node:assert/strict';
import { BARRIERS, SPECIES, TERRAIN } from '../src/content/index.ts';
import { edgeTiles, hEdge, idx, vEdge } from '../src/core/grid.ts';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { suggestedGroup } from '../src/sim/adoption.ts';
import { arrange } from '../src/sim/arrange-exhibit.ts';
import { roomTiles, turnPrint, soundPrint, printCost } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { fitPrint } from '../src/sim/close-fit.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { balanceRow, facing, layoutRow, newRow, rowHabitat, type ExhibitRow } from '../src/sim/exhibit-row.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { groupForecast } from '../src/sim/suitability.ts';
import { field, must, pave, yard } from './fixture-people.ts';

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

function squares(s:Sim,...species:SpeciesId[]){
  const row=plan(s,...species);
  for(const {design} of row.plots){design.width=8;design.depth=8;design.filter=false;}
  return row;
}

test('two walks join end to end, with land and tank panels on either side of a continuous path',()=>{
  const s=field(),w=s.state.world;
  const row=squares(s,'zebra','lion','archerfish','clownfish');
  balanceRow(row);
  const p=layout(s,row).print;
  const x=7,y=6,at=x+p.w;
  must(s,{type:'stamp',print:p,x,y,rot:0});
  const print=readPrintCode(printCode(p));
  if(typeof print==='string')throw Error(print);
  const cmd={type:'stamp',print,x:at+1,y,rot:0,join:true} as const;
  const before=saveSim(s);
  assert.equal(fitPrint(s,{...cmd,join:false},print),undefined);
  assert.equal(fitPrint(s,{...cmd,x:at+2},print),undefined);
  const match=fitPrint(s,cmd,print)!;
  assert.equal(match.cmd.x,at);
  assert.equal(match.cmd.y,y);
  assert.equal(match.reuse.length,16);
  assert.equal(match.change.length,0);
  const apart=s.preview(cmd),quote=s.preview(match.cmd);
  assert.ok(quote.ok&&apart.ok);
  const saved=print.fence.filter(([e])=>edgeTiles(print,e)[0]<0&&e>=vEdge(print,0,0))
    .reduce((sum,[,key])=>sum+BARRIERS[key].cost,0);
  assert.equal(apart.cost-quote.cost,saved);
  assert.equal(saveSim(s),before);
  assert.equal(must(s,match.cmd).cost,quote.cost);
  for(let i=0;i<2*p.w;i++)assert.ok(w.path[idx(w,x+i,y+8)]);
  assert.ok(s.undo().ok);
  assert.equal(saveSim(s),before);
  assert.ok(s.redo().ok);
  const copy=loadSim(saveSim(s));
  assert.equal(copy.state.exhibits.length,8);
  for(const e of copy.state.exhibits){
    assert.equal(e.tiles.length,64);
    assert.ok(e.gate>=0&&edgeTiles(w,e.gate).some(t=>t>=0&&!copy.d.exhibitAt[t]));
    const plan=plannedArrival(copy,e,e.intended!);
    assert.ok(plan.cmd,plan.reason);must(copy,plan.cmd);
    assert.ok(groupForecast(copy,e).get(e.intended!)!.score>=95);
  }
});

test('a walk upgrades just the panels a tiger touches and protects manual gates on both sides',()=>{
  const s=field(),w=s.state.world;
  const p=layout(s,squares(s,'peafowl','tiger')).print;
  const x=7,y=12,e=yard(s,x,y-8,p.w,8,'chain_link');
  const cmd={type:'stamp',print:p,x,y,rot:0,join:true} as const;
  const authored=structuredClone(p);
  authored.rooms[0].gate=hEdge(p,3,0);
  assert.match(s.preview({...cmd,print:authored}).reason!,/gate/);
  must(s,{type:'moveGate',exhibit:e.id,edge:hEdge(w,x+4,y)});
  assert.match(s.preview(cmd).reason!,/gate/);
  must(s,{type:'moveGate',exhibit:e.id,edge:hEdge(w,x+4,y-8)});
  const match=fitPrint(s,{...cmd,y:y+1},p)!;
  assert.equal(match.cmd.y,y);
  assert.deepEqual(new Set(match.reuse),new Set(Array.from({length:8},(_,i)=>hEdge(w,x+i,y))));
  assert.deepEqual(new Set(match.change),new Set(Array.from({length:8},(_,i)=>hEdge(w,x+i+8,y))));
  const kept=match.reuse.map(edge=>w.barrier[edge]);
  must(s,match.cmd);
  assert.deepEqual(kept,match.reuse.map(edge=>w.barrier[edge]));
  assert.ok(match.change.every(edge=>w.barrier[edge]!==kept[0]));
  assert.equal(e.gate,hEdge(w,x+4,y-8));
});

test('a planting bed, lookout or bench fits the open corners on both sides without touching the four habitats',()=>{
  const zoo=field({freeBuild:true}),row=plan(zoo,'mallard','wood_duck','hawksbill','yellow_tang');
  row.straight=false;
  row.wide=true;
  for(const [i,p] of row.plots.entries()){
    p.side=i>1?1:0;
    p.design.shape=i%2?'oval':'soft';
    p.design.width=p.design.depth=10;
    p.design.benches=false;
  }
  const base=layout(zoo,row).print;
  const interior=new Set(base.rooms.flatMap(r=>roomTiles(base,r)));
  for(const mode of ['shore','meadow','marsh','wood','view','seats'] as const){
    const {print:p,corners}=layout(zoo,{...row,corners:mode});
    assert.ok(corners>0);
    for(const key of ['w','h','fence','rooms','rise'] as const)assert.deepEqual(p[key],base[key],key);
    const added=p.path.flatMap((q,t)=>p.soil[t]!==base.soil[t]||q!==base.path[t]?[t]:[]);
    assert.equal(added.length,corners);
    assert.ok(added.every(i=>!interior.has(i)&&!base.path[i]&&!base.soil[i]));
    if(mode==='view'||mode==='seats'){
      assert.ok(added.every(t=>p.path[t]===row.surface&&p.edging?.[t]===row.edging));
      if(mode==='seats')assert.ok(p.stands.filter(b=>b.def==='bench').length>=2);
    }else{
      assert.ok(p.plants.length>=base.plants.length+corners*2);
      for(const q of p.plants.slice(base.plants.length))assert.ok(added.includes(idx(p,Math.floor(q.x),Math.floor(q.y))));
    }
    const q=readPrintCode(printCode(turnPrint(p,3,true)));
    if(typeof q==='string')throw Error(q);
    const s=field({freeBuild:true});
    const existing=s.state.props.length;
    const cmd={type:'stamp',x:6,y:5,rot:1,print:q} as const;
    const cost=s.preview(cmd);
    assert.ok(cost.ok,cost.reason);
    assert.equal(must(s,cmd).cost,cost.cost);
    assert.equal(s.state.exhibits.length,4);
    assert.equal(s.state.exhibits.reduce((n,e)=>n+e.tiles.length,0),interior.size);
    assert.equal(s.state.props.length-existing,p.plants.length);
  }
});

test('corner planting leaves the unused end of a short exhibit walk available for construction',()=>{
  const s=field({freeBuild:true}),row=plan(s,'zebra','gazelle','giraffe');
  row.plots[2].side=1;
  row.align=0;
  const q=layout(s,{...row,corners:'wood'});
  assert.equal(q.corners,0);
  const last=q.homes[2];
  for(let y=last.y+1;y<q.print.h;y++)for(let x=last.print.w;x<q.print.w;x++){
    const t=idx(q.print,x,y);
    assert.ok(!q.print.soil[t]&&!q.print.path[t]);
  }
});
