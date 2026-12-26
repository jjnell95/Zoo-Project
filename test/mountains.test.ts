import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVEL_H, type MountainSpec, type World } from '../src/core/types.ts';
import { TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import { newDesign } from '../src/content/zoo-design.ts';
import { hitGround } from '../src/render/view-pick.ts';
import { terrainIndex, BASE_LEVEL, corners, MAX_LEVEL, MAX_STEP, SCULPT, waterAt } from '../src/sim/world.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { takeArea, turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { customGame, customLand, resizeDrawing } from '../src/sim/designer.ts';
import { readDesignFile, designFile } from '../src/ui/design-file.ts';
import { SUMMIT } from '../src/sim/mountains.ts';
import { audit } from './robust-util.ts';
import { box, build, field, must, pave, yard } from './fixture-people.ts';

const mountain=(tiles:number[],shape:Partial<MountainSpec>={})=>
  ({type:'sculpt',op:'mountain',shape:{...SUMMIT,...shape},tiles} as const);

function check(w:World) {
  const width=w.w+1;
  for(let i=0;i<w.heights.length;i++){
    const z=w.heights[i];
    assert.ok(z<=MAX_LEVEL);
    if(i%width)assert.ok(Math.abs(z-w.heights[i-1])<=MAX_STEP);
    if(i>=width)assert.ok(Math.abs(z-w.heights[i-width])<=MAX_STEP);
  }
}

test('a range is independent of sample order, charges exactly the preview and undoes as one edit',()=>{
  const s=field(),w=s.state.world,spine=box(s,20,21,9,1);
  const cmd=mountain(spine,{rise:14}),before=saveSim(s),money=s.state.money;
  const q=s.preview(cmd);
  assert.deepEqual(q,s.preview({...cmd,tiles:[...spine,...spine].reverse()}));
  assert.equal(saveSim(s),before);
  assert.ok(q.ok&&q.earth?.length&&q.soils?.length);
  const initial=w.heights.slice(),surface=w.terrain.slice();
  const paint=q.soils.reduce((sum,[t,k])=>sum+(w.terrain[t]===terrainIndex(k)?0:TERRAIN[k].cost),0);
  const earth=q.earth.reduce((sum,[v,z])=>sum+(z-w.heights[v])*SCULPT,0);
  assert.equal(q.cost,paint+earth);
  const built=must(s,cmd);
  assert.equal(built.cost,q.cost);
  assert.equal(s.state.money,money-q.cost);
  for(const [v,z] of q.earth)assert.equal(w.heights[v],z);
  for(const [t,id] of q.soils)assert.equal(TERRAIN_IDS[w.terrain[t]],id);
  const high=Math.max(...w.heights),top=w.heights.indexOf(high);
  assert.equal(high,MAX_LEVEL);
  assert.ok(w.terrain.includes(terrainIndex('snow')));
  assert.ok(w.terrain.includes(terrainIndex('granite')));
  const hit=hitGround(w,{ox:top%(w.w+1),oz:Math.floor(top/(w.w+1)),oy:12,dx:0,dy:-1,dz:0});
  assert.ok(hit&&Math.abs(hit.up-high*LEVEL_H)<.00001);
  check(w);
  assert.equal(s.preview(cmd).ok,false);
  const after=w.heights.slice(),cover=w.terrain.slice();
  assert.ok(s.undo().ok);assert.deepEqual(w.heights,initial);assert.deepEqual(w.terrain,surface);assert.equal(s.state.money,money);
  assert.ok(s.redo().ok);assert.deepEqual(w.heights,after);assert.deepEqual(w.terrain,cover);
  const back=loadSim(saveSim(s));
  assert.deepEqual(back.state.world.heights,after);
  assert.deepEqual(back.state.world.terrain,cover);
  assert.deepEqual(audit(back),[]);
});

test('water, paths, buildings and adjacent habitats stay pinned, including at the edge of a mesa',()=>{
  const s=field(),w=s.state.world;
  const lake=box(s,21,22,4,3),path=box(s,16,28,16,1);
  must(s,{type:'terrain',tiles:lake,terrain:'fresh'});
  pave(s,16,28,16,1);
  build(s,'lean_to',20,25);
  const ex=yard(s,28,16,7,10,'rampart','woodland');
  const keep=[...path,...lake,...ex.tiles,...box(s,20,25,2,1)];
  const before=keep.map(t=>[w.terrain[t],...corners(w,t).map(v=>w.heights[v])]);
  const cmd=mountain(box(s,19,23,9,1),{profile:'mesa',finish:'canyon',rise:12});
  const out=must(s,cmd);
  assert.ok(out.earth?.length);
  assert.ok(out.bad?.length);
  assert.ok(out.soils?.every(([,id])=>['clay','desert_pavement','wind_sand','sand','redearth'].includes(id)));
  assert.deepEqual(keep.map(t=>[w.terrain[t],...corners(w,t).map(v=>w.heights[v])]),before);
  assert.equal(s.preview(mountain(lake)).ok,false);
  assert.equal(s.preview(mountain([-1,NaN])).ok,false);
  for(const shape of [{rise:15},{rise:1.1},{profile:'bad'},{finish:'bogus'}]){
    assert.equal(s.preview({...cmd,shape:{...cmd.shape,...shape} as MountainSpec}).ok,false);
  }
  check(w);
});

test('the tallest peaks survive mirroring, rotation and a blueprint code on a different map',()=>{
  const s=field(),w=s.state.world,cover=w.terrain.slice();
  must(s,mountain(box(s,24,25,5,1),{finish:'keep',rise:14}));
  assert.deepEqual(w.terrain,cover);
  const taken=takeArea(s,{x:10,y:11,w:32,h:32},'all');
  if(typeof taken==='string')assert.fail(taken);
  const p=turnPrint(taken.print,1,true),copy=readPrintCode(printCode(p));
  if(typeof copy==='string')assert.fail(copy);
  assert.deepEqual(copy.rise,p.rise);
  assert.equal(Math.max(...copy.rise!),MAX_LEVEL-BASE_LEVEL);
  const b=field();
  must(b,{type:'stamp',x:10,y:10,rot:0,print:copy});
  check(b.state.world);
  assert.equal(Math.max(...b.state.world.heights),MAX_LEVEL);
});

test('painted ranges, redwoods and high meadows share one portable and resizable map',()=>{
  const d={...newDesign(),size:72,region:'redwoods' as const,terrain:'plain' as const,
    water:0,hills:0,trees:52,seed:'Three Sisters'};
  for(let i=16;i<39;i++)d.marks[72*18+i]='summit';
  d.marks[72*42+21]='mesa';d.marks[72*42+47]='foothills';
  d.marks[72*18+45]='fresh';d.marks[72*24+25]='path';d.marks[72*19+32]='land';
  assert.deepEqual(readDesignFile(designFile(d)),d);
  const a=customLand(d);
  assert.equal(waterAt(a.world,72*18+45),'fresh');
  for(const t of [72*18+45,72*24+25,72*19+32])for(const v of corners(a.world,t))assert.equal(a.world.heights[v],BASE_LEVEL);
  assert.ok(Math.max(...a.world.heights)>=14);check(a.world);
  assert.ok(a.plants.some(p=>p.def==='coast_redwood'));
  for(const p of a.plants)assert.ok(!['snow','glacier'].includes(TERRAIN_IDS[a.world.terrain[p.tile]]),p.def+' above the tree line');
  assert.ok(a.world.terrain.includes(terrainIndex('granite')));
  assert.ok(a.world.terrain.includes(terrainIndex('desert_pavement'))||a.world.terrain.includes(terrainIndex('clay')));
  const game=createSim(customGame(d));
  assert.deepEqual(game.state.world.heights,a.world.heights);
  assert.deepEqual(loadSim(saveSim(game)).state.design?.marks,d.marks);
  resizeDrawing(d,96);check(customLand(d).world);
  assert.ok(Object.values(d.marks).includes('summit'));
});
