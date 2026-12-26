import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, TERRAIN } from '../src/content/index.ts';
import { arrange, movable, footprint, type ArrangeTool } from '../src/sim/arrange-exhibit.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { plantMenu } from '../src/sim/exhibit-plants.ts';
import { roomTiles, soundPrint, turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { saveSim,loadSim } from '../src/sim/sim.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('hand-arranged shelters, toys and plants stay in place through other exhibit edits',()=>{
  const sim=field({freeBuild:true}),before=saveSim(sim);
  for(const species of ['amur_tiger','giraffe','honey_badger','dolphin','triceratops'] as const){
    const p=newEnclosure(sim,species);
    p.width+=3;p.depth+=2;
    let layout=habitatPrint(sim,p)!;
    const positions: {id:string;index:number;x:number;y:number}[]=[];
    const spots=roomTiles(layout.print,layout.print.rooms[0]);
    function put(tool:ArrangeTool){
      const move='move' in tool?tool.move:undefined;
      for(const tile of spots){
        if(move?.tiles.includes(tile))continue;
        const r=arrange(sim,p,layout,tool,tile);
        if(typeof r==='string')continue;
        if(move){
          const current=movable(r.layout).find(v=>v.id===move.id&&v.index===move.index)!;
          if(move.at===current.at)continue;
          const {x,y}=footprint(layout,tool,tile);
          positions.push({id:move.id,index:move.index,x:x-layout.frame.x,y:y-layout.frame.y});
        }
        layout=r.layout;p.arrangement=r.arrangement;
        return tile;
      }
      assert.fail('No place for '+species+' '+JSON.stringify(tool));
    }
    assert.ok(movable(layout).length,species);
    for(const {id,index} of movable(layout).slice(0,2)){
      put({move:movable(layout).find(q=>q.id===id&&q.index===index)!});
    }
    const choices=plantMenu(sim,[SPECIES[species]]);
    const plant=choices.canopy[0]??choices.undergrowth[0];
    const at=put({plant});
    const painted=()=>layout.print.plants.find(t=>Math.floor(t.x)+Math.floor(t.y)*layout.print.w===at);
    assert.equal(painted()?.def,plant);
    const remove=arrange(sim,p,layout,{plant:null},at);
    assert.ok(typeof remove!=='string');
    layout=remove.layout;p.arrangement=remove.arrangement;
    assert.equal(painted(),undefined);
    put({plant});
    p.walk='ring';p.wide=true;p.foliage=0;
    layout=habitatPrint(sim,p)!;
    assert.ok(layout.print.plants.some(t=>t.def===plant));
    for(const {id,index,x,y} of positions){
      const current=movable(layout).find(q=>q.id===id&&q.index===index)!;
      assert.equal(current.at%layout.print.w-layout.frame.x,x);
      assert.equal(Math.floor(current.at/layout.print.w)-layout.frame.y,y);
    }
    const b=readPrintCode(printCode(turnPrint(layout.print,3,true)));
    assert.ok(b&&typeof b!=='string'&&soundPrint(b));
    ok(sim,{type:'stamp',print:b,x:6,y:6,rot:0});
    assert.ok(loadSim(saveSim(sim)).state.props.some(q=>q.def===plant));
    assert.ok(sim.undo().ok);
    assert.equal(saveSim(sim),before);
  }
});

test('the interior tools refuse dry-land items in water, on paths and on other structures without changing the plan',()=>{
  const sim=field({freeBuild:true}),p=newEnclosure(sim,'amur_tiger');
  const layout=habitatPrint(sim,p)!,{print}=layout,base=structuredClone(p);
  const wet=print.soil.findIndex(t=>t&&TERRAIN[t].water);
  assert.ok(wet>=0);
  const buildings=movable(layout),water=arrange(sim,p,layout,{plant:'spruce'},wet);
  assert.match(String(water),/dry ground/);
  assert.match(String(arrange(sim,p,layout,{plant:null},print.path.findIndex(Boolean))),/fence/);
  assert.match(String(arrange(sim,p,layout,{move:buildings[1]},buildings[0].at)),/structure/);
  assert.deepEqual(base,p);
});
