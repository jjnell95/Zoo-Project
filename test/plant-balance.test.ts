import test from 'node:test';
import assert from 'node:assert/strict';
import type { PropId,Sim } from '../src/core/types.ts';
import { idx } from '../src/core/grid.ts';
import { PROPS,SPECIES } from '../src/content/index.ts';
import { readBlend,type Breadth } from '../src/core/plant-mix.ts';
import { GARDENS, decodeMixes, scatterMix,type GardenMix } from '../src/ui/planting.ts';
import { exhibitGarden,KEEP_OPEN } from '../src/sim/exhibit-garden.ts';
import { gateTiles } from '../src/sim/staff-nav.ts';
import { treetops } from '../src/sim/treetops.ts';
import { tileOf } from '../src/sim/derive.ts';
import { facts,greenery,plenty } from '../src/sim/suitability.ts';
import { feedingSite } from '../src/sim/feeding-spot.ts';
import { loadSim,saveSim } from '../src/sim/sim.ts';
import { box,build,field,herd,must,pave,yard } from './fixture-people.ts';

const coast=GARDENS.find(m=>m.name==='Coast redwood forest')!;
function mix(breadth:Breadth,weights:Partial<Record<PropId,number>>={}):GardenMix{
  return {...coast,blend:{v:1,breadth,weights}};
}
test('legacy recipes, damaged controls, duplicate IDs and new settings in the same shelf',()=>{
  const newMix=mix(150,{sword_fern:5,coast_redwood:7});
  const broken={...coast,blend:{v:1,breadth:.7,weights:{sword_fern:'9',redwood:1.2,oak:7,coast_redwood:-2}}};
  const raw=JSON.stringify([coast,{...coast,ids:['oak','oak']},newMix,broken,{...newMix,blend:{v:2}}]);
  assert.deepEqual(decodeMixes(raw),[coast,newMix,coast,coast]);
  assert.equal(readBlend({v:1,breadth:100,weights:{sword_fern:3}},coast.ids),undefined);
  const s=field(),tiles=box(s,10,10,22,22);
  assert.deepEqual(scatterMix(s,tiles,mix(100),5),scatterMix(s,tiles,coast,5));
});
test('drift span changes spatial clustering independently of density and width, without using the simulation RNG',()=>{
  let fine=0,broad=0;
  function measure(s:Sim,span:Breadth){
    const recipe=mix(span),w=s.state.world,tiles=box(s,9,9,38,38);
    const group=scatterMix(s,tiles,recipe,9);
    const key=(p:typeof group[number])=>p.x+' '+p.y+' '+p.def;
    assert.deepEqual(group.map(key).sort(),scatterMix(s,tiles.reverse(),recipe,9).map(key).sort());
    assert.equal(recipe.width,coast.width);assert.equal(recipe.density,coast.density);
    const used=new Set(group.map(p=>tileOf(w,p)));
    return Array.from(used).reduce((n,t)=>n+Number(used.has(t+1))+Number(used.has(t+w.w)),0)/used.size;
  }
  for(const seed of [3,7,11,12,18,29]){
    const s=field({seed}),before=saveSim(s);
    fine+=measure(s,50);broad+=measure(s,200);
    assert.equal(saveSim(s),before);
  }
  assert(broad>fine*1.06,JSON.stringify({broad,fine}));
});
test('weights change relative abundance within layers, between layers and in even scatter',()=>{
  for(const layout of [undefined,'layered'] as const){
    function count(w:number){
      const totals=new Map<PropId,number>();
      for(const seed of [2,5,9,13,23]){
        const s=field({seed}),tiles=box(s,8,8,40,40);
        const preset={...mix(100,{coast_redwood:w,redwood:10-w,sword_fern:w,wood_sorrel:10-w}),layout};
        for(const p of scatterMix(s,tiles,preset,seed))totals.set(p.def,1+(totals.get(p.def)??0));
      }
      return (id:PropId)=>totals.get(id)??0;
    }
    const a=count(1),b=count(9);
    assert(b('coast_redwood')>2*a('coast_redwood'));
    assert(a('redwood')>2*b('redwood'));
    assert(b('sword_fern')>2*a('sword_fern'));
    assert(a('wood_sorrel')>2*b('wood_sorrel'));
  }
});
test('gates, food, paths, rope runs and hand-planted trees survive one paid protected stroke, undo and redo',()=>{
  const s=field({seed:60}),z=s.state,w=z.world;
  const e=yard(s,10,10,18,15,'glass_wall');
  const gate=gateTiles(s,e),food=idx(w,22,17);
  build(s,'climbing_pole',12,14);build(s,'climbing_pole',16,14);
  assert.equal(treetops(s).ropes.length,1);
  must(s,{type:'feedingSpot',tile:food,exhibit:e.id});
  const path=feedingSite(s,e,food).path;
  assert(path.length>2);
  pave(s,11,27,20,1);
  must(s,{type:'prop',items:[{def:'oak',x:18.5,y:24.5,form:undefined}]});
  const old=structuredClone(z.props),before=z.money,rng=z.rng;
  const protect=[gate.in,gate.out,food,idx(w,14,14),idx(w,13,27),idx(w,18,24),...path];
  const natural=scatterMix(s,box(s,8,8,24,22),mix(150,{sword_fern:9}),5);
  const items=[...new Set(protect)].map(t=>({x:t%w.w+.5,y:Math.floor(t/w.w)+.5,def:'redwood' as const}));
  const cmd={type:'prop' as const,garden:true as const,items:[...items,...natural]};
  const preview=s.preview(cmd);
  for(const t of protect)assert(preview.bad?.includes(t),String(t));
  assert(preview.ok&&preview.planting&&preview.planting.length>10);
  assert(preview.planting.every(p=>!protect.includes(tileOf(w,p))));
  assert.equal(preview.cost,preview.planting.reduce((n,p)=>n+PROPS[p.def].cost,0));
  const bill=must(s,cmd);
  const finish=z.money,done=structuredClone(z.props);
  assert.deepEqual(done.slice(0,old.length),old);
  assert.deepEqual(done.slice(old.length).map(({id,...rest})=>rest),preview.planting);
  assert.equal(bill.cost,preview.cost);assert.equal(finish,before-bill.cost);
  assert.deepEqual(feedingSite(s,e,food).path,path);
  assert(treetops(s).ropes.some(r=>r.a.x===12.5&&r.b.x===16.5||r.a.x===16.5&&r.b.x===12.5));
  assert.equal(s.undo().ok,true);assert.equal(z.money,before);assert.deepEqual(z.props,old);
  assert.equal(s.redo().ok,true);assert.equal(z.money,finish);
  assert.deepEqual(z.props,done);assert.equal(z.rng,rng);
  assert.deepEqual(loadSim(saveSim(s)).state.props,done);
});
test('masked exhibit gardening uses a saved mix, protects clearings and fits current resident cover',()=>{
  const s=field({seed:48}),e=yard(s,12,12,21,20,'glass_wall','woodland');
  herd(s,'black_bear',14,14,1);
  const bed=exhibitGarden(s,e),reserved=box(s,18,19,5,7);
  for(const t of reserved)bed.drawing.tiles[bed.index(t)]=KEEP_OPEN;
  const recipe=mix(150,{sword_fern:9});
  const before=saveSim(s),plan=bed.design({mix:recipe});
  assert(plan.ok&&plan.plants.length>10,plan.reason);
  assert.deepEqual(plan.plants,bed.design({mix:recipe}).plants);
  assert(plan.plants.every(p=>recipe.ids.includes(p.def)&&!reserved.includes(tileOf(s.state.world,p))));
  assert.equal(before,saveSim(s));
  must(s,plan.cmd);
  const sp=SPECIES.black_bear,g=greenery(facts(s,e),sp);
  assert(g.right+g.wrong<=plenty(sp)+1e-7);
});
