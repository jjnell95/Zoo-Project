import test from 'node:test';
import assert from 'node:assert/strict';
import { CLIMATES, LANDSCAPES, MAP_SIZES, TASKS, type TaskKind, type Landscape, type ZooDesign, newDesign, readDesign } from '../src/content/zoo-design.ts';
import { STYLES } from '../src/content/architecture.ts';
import { EDGING_IDS } from '../src/content/edgings.ts';
import { PATH_IDS } from '../src/content/ids.ts';
import { customGame, customLand, linkToGate, resizeDrawing } from '../src/sim/designer.ts';
import { createSim, saveSim, loadSim } from '../src/sim/sim.ts';
import { goalProgress } from '../src/sim/goals.ts';
import { idx, flat } from '../src/core/grid.ts';
import { connected, entranceTile } from '../src/sim/paths.ts';
import { BASE_LEVEL, MAX_LEVEL, MAX_STEP, waterAt } from '../src/sim/world.ts';
import { ok } from './core-util.ts';

function setup(size=56) {
  const d=newDesign();
  d.size=size; d.gate='Jade pavilion'; d.colors='fair'; d.admission=2.25;
  d.seed='Otter Run'; d.name='Otter Run Zoo';d.month=10;
  d.service={kind:'gondola',name:'Treetops',open:true,color:'poppy',stops:[
    {tile:(size-7)*size+16,name:'Entrance'}, {tile:12*size+14,name:'Cove'}]};
  d.tasks=[{kind:'stations',target:2}];
  d.marks[12*size+14]='fresh';
  d.months=24; d.border='flowers';
  return d;
}

test('all custom landscapes have a walkable entrance, level water and paths, bounded slopes and no trees on the track platforms',()=>{
  let i=0;
  for(const climate of Object.keys(CLIMATES) as ZooDesign['climate'][]) {
    for(const terrain of Object.keys(LANDSCAPES) as Landscape[]) {
      const n=MAP_SIZES[i++%5], d=setup(n);
      Object.assign(d,{terrain,climate,hills:100,water:i%2?100:63,trees:95,seed:'seed '+i});
      const f=customLand(d),w=f.world;
      const entry=idx(w,f.entrance.x,f.entrance.y);
      assert.ok(w.path[entry] && !waterAt(w,entry));
      assert.ok(w.path[d.service!.stops[1].tile]===PATH_IDS.indexOf('boardwalk')+1);
      for(let j=0;j<n*n;j++) {
        if(waterAt(w,j) || w.path[j])assert.ok(flat(w,j%n,Math.floor(j/n)));
      }
      for(let j=0;j<w.heights.length;j++) {
        const h=w.heights[j];
        assert.ok(h>=0 && h<=MAX_LEVEL);
        if(j%(n+1))assert.ok(Math.abs(h-w.heights[j-1])<=MAX_STEP);
        if(j>n)assert.ok(Math.abs(h-w.heights[j-n-1])<=MAX_STEP);
      }
      for(const p of f.plants)assert.ok(!waterAt(w,p.tile)&&!w.path[p.tile]);
      const s=createSim(customGame(d));
      assert.deepEqual(s.state.world,w);
      assert.equal(entranceTile(s),entry);
      assert.ok(connected(s,d.service!.stops[1].tile));
      assert.ok(linkToGate(n,d.service!.stops[0].tile).every(t=>w.path[t] && w.edging![t]===EDGING_IDS.indexOf('flowers')+1));
    }
  }
});
test('empty land stays flat, brushes, boardwalks, uphill shoulders and station marks can be chosen independently',()=>{
  const d:ZooDesign={...newDesign(),size:40,terrain:'plain',water:0,hills:0,trees:0};
  const clear=customLand(d);
  assert.ok(clear.world.heights.every(h=>h===BASE_LEVEL));
  assert.equal(clear.plants.filter(p=>clear.world.owned[p.tile]).length,0);
  assert.equal(clear.world.path.filter(Boolean).length,1);
  d.marks[802]='rise';d.marks[701]='path';d.marks[343]='bridge';d.marks[411]='fresh';
  const f=customLand(d);
  assert.ok(f.world.heights.some(h=>h>BASE_LEVEL));
  assert.ok(f.world.path[701] && !waterAt(f.world,701));
  assert.ok(f.world.path[343] && waterAt(f.world,343));assert.equal(waterAt(f.world,411),'fresh');
  assert.deepEqual(customLand(d),f);
  resizeDrawing(d,96);assert.ok(Object.keys(d.marks).length>4);assert.ok(readDesign(d));
  resizeDrawing(d,56);assert.ok(Object.keys(d.marks).length>0);
});

test('the map, opening month, research, funds, station goals and entrance survive save, win and replay',()=>{
  const d=setup();
  d.research=false;d.budget=12345;
  assert.deepEqual(readDesign(d),d);
  const s=createSim(customGame(d)), st=s.state, l=st.transport![0];
  assert.equal(st.scenario,'custom');assert.equal(st.money,12345);assert.equal(st.admission,d.admission);
  assert.equal(st.startMonth,10); assert.equal(st.colors,d.colors);assert.ok(!st.research.done.length && !st.sandbox && !st.freeBuild);
  assert.equal(st.buildings.find(b=>b.def==='entrance')?.facade?.roof,'pagoda');
  assert.equal(st.transport?.[0].stops[1].name,'Cove');
  assert.equal(s.scenario.deadlineMonths,d.months);
  const fresh=saveSim(s);
  assert.equal(saveSim(createSim(customGame(d))),fresh);
  d.service!.stops[1].name='Bay';
  assert.equal(saveSim(s),fresh);
  const restored=loadSim(fresh);assert.equal(saveSim(restored),fresh);
  assert.deepEqual(restored.scenario.goals,s.scenario.goals);
  assert.equal(goalProgress(restored,restored.scenario.goals[0]).value,2);
  ok(restored,{type:'transport',plan:{...l,open:false},id:l.id});
  assert.equal(goalProgress(restored,restored.scenario.goals[0]).value,0);
  assert.ok(restored.undo().ok);
  for(let i=0;i<20;i++)restored.step();
  assert.equal(restored.state.outcome,'won');
  const won=saveSim(restored);
  assert.equal(saveSim(loadSim(won)),won);
  assert.equal(saveSim(createSim(customGame(restored.state.design!))),fresh);
});
test('workshop, animal and transport progress share the ordinary scenario rules and do not leak into creative games',()=>{
  const d:ZooDesign={...newDesign(),terrain:'plain',hills:0,trees:0,water:0};
  const free=createSim(customGame(d));assert.ok(free.state.freeBuild && free.state.sandbox);
  d.tasks=[{kind:'facilities',target:1},{kind:'transport_rides',target:10},{kind:'have_species',target:2,species:'giraffe'}];
  const s=createSim(customGame(d)), [shops, rides]=s.scenario.goals;
  assert.equal(goalProgress(s,shops).value,0);
  ok(s,{type:'building',def:'gift_shop',facade:STYLES[1].facade,x:17,y:17,rot:0});
  assert.equal(goalProgress(s,shops).value,1);
  assert.equal(goalProgress(s,rides).value,0);
  const back=loadSim(saveSim(s));
  assert.equal(goalProgress(back,back.scenario.goals[0]).done,true);
  assert.match(back.scenario.goals[2].label,/giraffe/i);
  for(const kind of Object.keys(TASKS) as TaskKind[]) {
    d.tasks=[{kind,target:TASKS[kind][3],...(kind==='have_species'?{species:'lion' as const}:{})}];
    const game=createSim(customGame(d));
    assert.ok(!goalProgress(game,game.scenario.goals[0]).done);
    assert.ok(game.scenario.goals[0].label.length>6);
  }
});
test('portable designs reject bad tile, stop, calendar and goal data without damaging old games',()=>{
  const d=setup();
  for(const bad of [null,{}, {version:2},{brief:'\u202eSpoof'},{brief:'s'.repeat(281)}, {tasks:[{kind:'toString',target:2}]},{tasks:[{kind:'have_species',species:'invented',target:2}]},
    {tasks:Array(7).fill({kind:'rating',target:75})},{months:1e10},{month:12},{admission:-1},{name:'  '},{gate:'missing'},
    {size:123123},{terrain:'not a map'},{marks:{'12':'land'}},{marks:{'333':'bogus'}},{service:{...d.service,stops:[]}}]){
    const raw=bad&&Object.keys(bad).length?{...d,...bad}:bad;
    assert.equal(readDesign(raw),undefined);
  }
  const game=createSim(customGame(d)), data=JSON.parse(saveSim(game));
  data.rest.design.gate='missing';
  const old=loadSim(JSON.stringify(data));
  assert.equal(old.state.design,undefined);assert.ok(old.state.sandbox);
  assert.equal(old.state.transport?.length,1);
});

test('custom maps draw multiple separate services and the initial footpath network can be manual',()=>{
  const d=setup(),t=(x:number,y:number)=>d.size*y+x;
  d.budget=100;
  d.extraLines=[
    {name:'Island Express',kind:'monorail',color:'navy',open:true,stops:[{name:'Market',tile:t(19,13)},{name:'Bay',tile:t(42,25)}]},
    {name:'Harbor',kind:'gondola',color:'teal',open:true,loop:true,stops:[{name:'Dock',tile:t(42,26)},{name:'Kiosk',tile:t(42,44)},{name:'Aquarium',tile:t(30,37)}]},
  ];
  const checked=readDesign(JSON.parse(JSON.stringify(d)))!;
  assert.deepEqual(checked,d);
  const s=createSim(customGame(d)), w=s.state.world;
  assert.equal(s.state.money,100,'surveyed routes are in place before opening');
  assert.equal(s.state.transport?.length,3);
  assert.equal(goalProgress(s,s.scenario.goals[0]).value,7);
  assert.deepEqual(w,customLand(d).world);
  assert.equal(saveSim(loadSim(saveSim(s))),saveSim(s));
  assert.equal(s.state.transport?.[2].loop,true);
  assert.ok(s.state.transport?.every(l=>l.stops.every(p=>connected(s,p.tile))));
  d.manualPaths=true;
  const a=createSim(customGame(d));
  assert.equal(goalProgress(a,a.scenario.goals[0]).value,0);
  assert.ok(a.state.transport?.every(l=>l.stops.every(p=>a.state.world.path[p.tile])));
  const placed=d.extraLines[0].stops[0].tile;
  resizeDrawing(d,96);
  assert.notEqual(d.extraLines[0].stops[0].tile,placed);
  assert.equal(createSim(customGame(d)).state.transport?.length,3);
  d.extraLines[0].stops[0].tile=d.service!.stops[0].tile;
  assert.equal(readDesign(d),undefined,'a transfer uses adjacent platforms');
  for(const value of [null,{},[null],Array(12).fill({}),[[{}]]]){
    assert.equal(readDesign({...setup(),extraLines:value}),undefined);
  }
});

test('animal plans remain suggestions through design files, building, play and saves',()=>{
  const d=newDesign();
  const source=['amur_tiger','giraffe','zebra','dolphin','tyrannosaurus'];
  const copy=readDesign({...d,wishlist:source});
  assert.ok(copy);
  assert.deepEqual(copy.wishlist,source);
  source.reverse();
  assert.equal(copy.wishlist?.[0],'amur_tiger');
  for(const planning of [true,false]){
    const sim=createSim(customGame(copy,planning)),untouched=createSim(customGame(d,planning));
    assert.deepEqual(sim.state.animals,[]);
    assert.deepEqual(sim.state.exhibits,[]);
    assert.equal(sim.state.money,untouched.state.money);
    assert.deepEqual(loadSim(saveSim(sim)).state.design?.wishlist,copy.wishlist);
  }
  for(const wishlist of [['tiger','tiger'],['__proto__'],['toString'],['lion',null],{},'tiger',null,new Array(1)]){
    assert.equal(readDesign({...d,wishlist}),undefined);
  }
  assert.deepEqual(readDesign({...d,wishlist:[]}),d);
});
