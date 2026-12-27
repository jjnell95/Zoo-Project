import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PROPS, TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import { WATER_GARDEN, WILD_GARDEN } from '../src/content/ids.ts';
import { growsOn } from '../src/core/roots.ts';
import { arrange, arrangeReef } from '../src/sim/arrange-exhibit.ts';
import { reefPalette, reefSites } from '../src/sim/reef.ts';
import { roomTiles, soundPrint } from '../src/sim/blueprint.ts';
import { tileOf } from '../src/sim/derive.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { OPENINGS, PATTERNS, completeBeds, plantingBeds } from '../src/sim/plant-beds.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { Ground } from '../src/render/view-ground.ts';
import { Shade } from '../src/render/view-shade.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('the new planting fills out land, coastal habitats and both kinds of tank, with clear ground and room for the animals',()=>{
  const s=field({freeBuild:true});
  for(const id of ['walrus','tiger','zebra','capybara','polar_bear','dolphin','clownfish','axolotl'] as const){
    const p=newEnclosure(s,id);
    const {area,print}=habitatPrint(s,p)!;
    const classic=habitatPrint(s,{...p,garden:'classic'})!.print;
    assert.ok(print.plants.length>classic.plants.length,id);
    assert.ok(new Set(print.plants.map(b=>tileOf(print,b))).size<area*.84,id);
    assert.ok(plannedCare(s,print).get(id)!.score>=95,id);
    assert.deepEqual(habitatPrint(s,p)!.print,print);
    for(const garden of PATTERNS)assert.ok(soundPrint(habitatPrint(s,{...p,garden})!.print),id);
    const cleared=habitatPrint(s,{...p,foliage:0,rocks:0})!.print;
    assert.equal(cleared.plants.length,0,id);
  }
});

test('a wider opening removes sites from the same planted shoulders without shifting the pattern',()=>{
  const cells=Array.from({length:16*12},(_,key)=>({key,i:key%16,j:Math.floor(key/16)}));
  for(const tank of [false,true])for(const garden of ['drifts','backdrop','islands','low'] as const){
    const beds=OPENINGS.map(clearing=>plantingBeds(cells,16,12,{garden,clearing},()=>.5,tank).allowed);
    for(let i=1;i<beds.length;i++){
      assert.ok(beds[i].size<beds[i-1].size);
      for(const cell of beds[i])assert.ok(beds[i-1].has(cell));
    }
  }
});

test('bare pond margins leave room for hand planting, and the automatic option respects painted water',()=>{
  const s=field({freeBuild:true});
  for(const id of ['moose','capybara','spectacled_caiman'] as const){
    const p=newEnclosure(s,id),start=habitatPrint(s,p)!;
    const {print:q,frame:f}=start;
    const water=roomTiles(q,q.rooms[0]).filter(t=>TERRAIN[q.soil[t]!].water);
    const inWater=(print:typeof q)=>print.plants.filter(b=>water.includes(tileOf(print,b)));
    assert.ok(inWater(q).length>0,id);
    p.margins='bare';
    assert.equal(inWater(habitatPrint(s,p)!.print).length,0);
    const tiles=new Uint8Array(f.w*f.h);
    for(const t of water)tiles[t%q.w-f.x+(Math.floor(t/q.w)-f.y)*f.w]=TERRAIN_IDS.indexOf(q.soil[t]!)+1;
    p.paint={w:f.w,h:f.h,tiles};
    p.margins='auto';
    assert.equal(inWater(habitatPrint(s,p)!.print).length,0);
    p.margins='all';
    assert.ok(inWater(habitatPrint(s,p)!.print).length>0);
    if(id==='capybara'){
      p.margins='bare';
      const hand=arrange(s,p,habitatPrint(s,p)!,{plant:'reeds'},water[1]);
      assert.ok(typeof hand!=='string');
      assert.deepEqual(inWater(hand.layout.print).map(b=>b.def),['reeds']);
    }
  }
});

test('every underwater collection is available through a compatible brush and the largest patch stays portable',()=>{
  const s=field({freeBuild:true}),seen=new Set<string>();
  for(const id of ['dolphin','clownfish','axolotl','orca','anglerfish'] as const){
    const p=newEnclosure(s,id),l=habitatPrint(s,p)!;
    const sites=reefSites(l),at=sites[sites.length>>1];
    const salinity=l.print.rooms[0].salinity!;
    for(const bed of reefPalette(s,p,l)){
      for(const def of [...bed.crown,...bed.edge]){
        seen.add(def);
        assert.ok(growsOn(PROPS[def],salinity,true));
      }
      const change=arrangeReef(s,p,l,{patch:{kind:bed.key,wide:true},at});
      assert.ok(typeof change!=='string',bed.key);
      assert.ok(change.layout.print.plants.some(b=>tileOf(l.print,b)===at&&bed.crown.some(id=>id===b.def)));
    }
    const result=arrangeReef(s,p,l,'cove');
    assert.ok(typeof result!=='string',id);
    assert.ok(result.layout.print.plants.every(b=>b.scale<=1.15));
    assert.ok(soundPrint(result.layout.print));
  }
  assert.deepEqual(WATER_GARDEN.filter(k=>!seen.has(k)),[]);
});

test('understory follows the actual planted quarters through a save, a clearing stroke and undo',()=>{
  for(const id of ['axolotl','clownfish'] as const){
    const s=field({freeBuild:true}),p=newEnclosure(s,id),{print}=habitatPrint(s,p)!;
    ok(s,{type:'stamp',print,x:6,y:6,rot:0});
    const live=loadSim(saveSim(s)),scene=new THREE.Scene();
    const ground=new Ground(scene,new Shade(),live);
    const tile=tileOf(live.state.world,live.state.props.find(p=>PROPS[p.def].kind==='aquatic')!);
    const mask=()=>ground.relief.beds![tile];
    const planted=mask();
    assert.ok(planted&15);
    ok(live,{type:'bulldoze',what:'props',tiles:[tile]});
    ground.updateWoodland(live);
    assert.equal(mask(),0);
    assert.ok(live.undo().ok);
    ground.readTiles(live);
    assert.equal(mask(),planted);
    ground.dispose();
  }
});

test('a small bed fills empty quarters before giving up on cover, keeping authored plants and clear lanes',()=>{
  const plants=[
    {def:'seagrass' as const,x:.25,y:.25,rot:0,scale:1.1},
    {def:'seagrass' as const,x:2.25,y:.75,rot:3,scale:1},
    {def:'seagrass' as const,x:2.75,y:.25,rot:1,scale:1},
  ];
  const originals=structuredClone(plants);
  completeBeds(plants,1,2,2,[],()=>.3);
  assert.deepEqual(plants.slice(0,3),originals);
  assert.deepEqual(plants.slice(3).map(p=>[p.x,p.y]).sort(),[[2.25,.25],[2.75,.75]]);
  const s=field({freeBuild:true});
  for(const [id,garden] of [
    ['platypus','backdrop'],['jaguar','islands'],['snapping_turtle','islands'],['capybara','backdrop'],
    ['octopus','low'],['axolotl','low'],['blue_ram','low'],
  ] as const){
    const q=habitatPrint(s,{...newEnclosure(s,id),garden})!.print;
    assert.ok(soundPrint(q),id);
    const care=plannedCare(s,q).get(id)!;
    assert.ok(care.parts.find(p=>p.key==='foliage')!.score>=95,id);
  }
});

test('each new plant in a pond respects salinity and the distinction between a shore and floating leaves',()=>{
  for(const id of WILD_GARDEN){
    const p=PROPS[id];
    assert.equal(growsOn(p,null),p.needs!=='water',id);
    for(const water of ['fresh','salt'] as const){
      assert.equal(growsOn(p,water),water===p.salinity,id);
      assert.equal(growsOn(p,water,true),false,id);
    }
  }
});
