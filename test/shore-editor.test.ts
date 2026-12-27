import assert from 'node:assert/strict';
import test from 'node:test';
import { TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import { idx } from '../src/core/grid.ts';
import { arrange } from '../src/sim/arrange-exhibit.ts';
import { soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { exhibitGround } from '../src/sim/exhibit-terrain.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { newEnclosure, habitatPrint, SHAPES } from '../src/sim/habitat-print.ts';
import { newPool, poolStats, shapePool, WATER_SHAPES } from '../src/sim/pools.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { terrainIndex, waterAt } from '../src/sim/world.ts';
import { field, herd, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

const shapes=Object.keys(WATER_SHAPES) as (keyof typeof WATER_SHAPES)[];
const outlines=Object.keys(SHAPES) as (keyof typeof SHAPES)[];

test('six shorelines fit a changing outline and respect coverage in fresh and salt water',()=>{
  const s=field({freeBuild:true}),before=saveSim(s);
  for(const species of ['capybara','walrus'] as const)for(const shape of shapes)for(const [i,outline] of outlines.entries()){
    const water=species==='walrus'?'salt':'fresh';
    const p={...newEnclosure(s,species),shape:outline,variation:i,width:14,depth:10,
      poolPlan:{...newPool(water),shape},water:.43};
    const plan=habitatPrint(s,p)!;
    assert.ok(soundPrint(plan.print));
    const {w,h,soil}=plan.print;
    const d={w,h,tiles:Uint8Array.from(soil,q=>q?terrainIndex(q)+1:0)};
    const stats=poolStats(d);
    assert.equal(stats.area,plan.area);
    assert.equal(stats.wet,Math.round(stats.area*.43));
    assert.equal(stats.components,1);
    assert.ok(stats.dry&&stats.edges);
    for(const id of soil)if(id&&TERRAIN[id].water)assert.equal(TERRAIN[id].water,water);
    const copy=readPrintCode(printCode(turnPrint(plan.print,1,true)));
    assert.ok(typeof copy!=='string');
    const trial=tryExhibit(s,copy);
    assert.ok(typeof trial!=='string',String(trial));
    const world=trial.sim.state.world;
    assert.equal(trial.sim.state.exhibits[0].tiles.filter(t=>waterAt(world,t)).length,stats.wet);
  }
  assert.equal(saveSim(s),before);
});

test('an island surrounds a dry middle and changes depth without changing its coastline',()=>{
  const w=20,h=18,tiles=new Uint8Array(w*h).fill(terrainIndex('sand')+1);
  const d={w,h,tiles},p={...newPool('salt'),shape:'island' as const};
  const deep=shapePool(d,{...p,bed:'deep'},.5);
  const shoal=shapePool(d,{...p,bed:'shallows'},.5);
  const stats=poolStats(deep);
  assert.equal(stats.wet,180);
  assert.equal(stats.components,1);
  assert.ok(stats.deep>40);
  assert.equal(poolStats(shoal).deep,0);
  assert.ok(poolStats(shoal).shoal>65);
  const wet=(v:number)=>Number(!!TERRAIN[TERRAIN_IDS[v-1]].water);
  assert.deepEqual(deep.tiles.map(wet),shoal.tiles.map(wet));
  const mask=deep.tiles.map(wet);
  assert.ok(!mask[9*w+10]&&!mask[0]);
  assert.ok([0,1,2,3].every(i=>Array.from({length:8},(_,n)=>mask[9*w+10+n*[1,-1,w,-w][i]]).some(Boolean)));
  assert.ok(tiles.every(q=>q===terrainIndex('sand')+1));
});

test('moving a pool retains a hand planting and a deliberately painted patch',()=>{
  const s=field({freeBuild:true});
  const p={...newEnclosure(s,'walrus'),width:12,depth:11,water:.46,poolPlan:newPool('salt')};
  p.foliage=0;
  const first=habitatPrint(s,p)!;
  const id=first.print.soil.findIndex(q=>q==='salt_pool');
  assert.ok(id>=0);
  const fix=arrange(s,p,first,{plant:'clam_bed'},id);
  assert.ok(typeof fix!=='string',String(fix));
  p.arrangement=fix.arrangement;
  const locked=new Uint8Array(p.width*p.depth);
  const anchor=p.width*2+1;
  locked[anchor]=terrainIndex('blue_ice')+1;
  p.paint={w:p.width,h:p.depth,tiles:locked};
  p.poolPlan.x=.05;p.poolPlan.y=.1;p.poolPlan.shape='bay';
  const {frame,print}=habitatPrint(s,p)!;
  const place=frame.x+1+(frame.y+2)*print.w;
  assert.equal(print.soil[place],'blue_ice');
  assert.ok(print.plants.some(p=>p.def==='clam_bed'&&Math.floor(p.x)+Math.floor(p.y)*print.w===id));
  assert.equal(TERRAIN[print.soil[id]!].water,'salt');
});

test('the live editor keeps routes and previous strokes and undoes the whole shoreline in one step',()=>{
  const s=field(),e=yard(s,8,8,14,10,'moat','savanna'),world=s.state.world;
  const animals=[...herd(s,'zebra',10,11,2),...herd(s,'zebra',20,14,1)];
  ok(s,{type:'prop',items:[{def:'acacia',x:9.5,y:14.5}]});
  ok(s,{type:'building',x:18,y:15,def:'browse_rack',rot:0});
  const before=saveSim(s),plan=exhibitGround(s,e);
  const mark=plan.index(idx(world,15,15));
  plan.d.tiles[mark]=terrainIndex('redearth')+1;
  const target={...newPool('fresh'),shape:'river' as const,turn:1 as const};
  const out=plan.pool(target,.35),review=plan.review(out.strokes);
  assert.ok(review.ok,review.reason);
  assert.equal(saveSim(s),before);
  assert.equal(out.strokes[mark],plan.d.tiles[mark]);
  assert.equal(poolStats(out).wet,out.wanted);
  ok(s,review.cmd);
  const after=loadSim(saveSim(s)).state.world;
  for(const anchor of [e.foodAt,idx(world,18,15),idx(world,9,14),
    ...animals.map(a=>idx(world,Math.floor(a.x),Math.floor(a.y)))])assert.equal(waterAt(after,anchor),null);
  assert.equal(after.terrain[idx(world,15,15)],terrainIndex('redearth'));
  assert.ok(s.undo().ok);
  assert.deepEqual(s.state.world.terrain,loadSim(before).state.world.terrain);
  assert.ok(s.redo().ok);
  assert.deepEqual(s.state.world.terrain,after.terrain);
});

test('a small pool connects protected plants around existing slopes even when aimed far away',()=>{
  const s=field({freeBuild:true}),plan={...newEnclosure(s,'zebra'),width:14,depth:11,
    variation:2,shape:'oval' as const,foliage:1.12};
  const trial=tryExhibit(s,habitatPrint(s,plan)!.print);
  assert.ok(typeof trial!=='string');
  const pond=exhibitGround(trial.sim,trial.sim.state.exhibits[0]);
  for(const p of [{...newPool('fresh'),shape:'bay' as const},
    {...newPool('fresh'),shape:'bow' as const,turn:1 as const}]){
    const fit=pond.pool(p,.19);
    const m=poolStats(fit);
    assert.equal(m.wet,24);
    assert.equal(m.largest,m.wet);
    fit.fixed.forEach((fixed,i)=>{
      if(fixed)assert.equal(fit.tiles[i],pond.base[i]);
    });
    assert.ok(pond.review(fit.strokes).ok);
  }
});

test('the swim lane count ignores shallows, land and holes between rows',()=>{
  const tile=(k:typeof TERRAIN_IDS[number])=>terrainIndex(k)+1;
  const tiles=Uint8Array.of(tile('salt_pool'),tile('salt'),tile('salt_pool'),tile('salt_shelf'),tile('salt'),
    tile('salt'),tile('salt'),0,tile('salt_pool'),tile('salt_pool'),
    tile('sand'),tile('salt_pool'),tile('salt_pool'),tile('salt'),tile('salt'),
    tile('salt'),0,0,0,0);
  const stats=poolStats({w:5,h:4,tiles});
  assert.equal(stats.swimRun,4);
  assert.equal(stats.salt,14);
  assert.equal(stats.shoal,1);
  assert.equal(stats.components,2);
  tiles[12]=tile('fresh_ford');
  assert.equal(poolStats({w:5,h:4,tiles}).swimRun,3);
});

test('a clam bed fits on a thin island shelf and keeps an approach after reshaping an occupied pool',()=>{
  const s=field({freeBuild:true});
  for(const variation of [498,507,647]){
    const p={...newEnclosure(s,'walrus'),shore:true,shape:variation===498?'oval' as const:'bend' as const,variation,
      filter:true,poolPlan:{...newPool('salt'),shape:variation===647?'narrows' as const:'island' as const,
        turn:(variation%4) as 2|3,bed:'shallows' as const}};
    const {print}=habitatPrint(s,p)!;
    assert.ok(print.plants.some(p=>p.def==='clam_bed'));
    assert.ok(print.soil.includes('salt_shelf'));
    assert.ok(!print.soil.includes('salt_pool'));
    for(const reshape of [false,true]){
      const demo=tryExhibit(s,turnPrint(print,p.poolPlan.turn,true));
      assert.ok(typeof demo!=='string');
      const {sim}=demo,animal=sim.state.animals[0];
      if(reshape){
        const e=sim.state.exhibits[0],g=exhibitGround(sim,e);
        const patch=g.pool({...newPool('salt'),x:.28,y:.75,shape:'lagoon',bed:'shallows'},.43);
        const change=g.review(patch.strokes);
        assert.ok(change.ok,change.reason);
        ok(sim,change.cmd);
      }
      assert.equal(demo.perform(animal.id,'forage'),'');
      for(let i=0;i<470&&animal.act!=='enrich'&&animal.plan==='forage';i++)demo.step();
      assert.equal(animal.act,'enrich');
      assert.equal(animal.plan,'forage');
    }
  }
});
