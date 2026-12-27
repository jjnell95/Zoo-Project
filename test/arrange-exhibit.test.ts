import test from 'node:test';
import assert from 'node:assert/strict';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { tileOf } from '../src/sim/derive.ts';
import { waterAt } from '../src/sim/world.ts';
import { growsOn } from '../src/core/roots.ts';
import { SPECIES, PROPS, TERRAIN } from '../src/content/index.ts';
import { arrange, movable, footprint, type ArrangeTool } from '../src/sim/arrange-exhibit.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { plantMenu } from '../src/sim/exhibit-plants.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { printCost, roomTiles, soundPrint, turnPrint } from '../src/sim/blueprint.ts';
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

test('reeds and water lilies keep their chosen pond tiles through the habitat test, blueprint and construction',()=>{
  const sim=field({freeBuild:true}),p=newEnclosure(sim,'capybara');
  p.foliage=0;p.rocks=0;
  const start=habitatPrint(sim,p)!,{print}=start;
  const [reed,lily]=roomTiles(print,print.rooms[0]).filter(t=>TERRAIN[print.soil[t]!].water==='fresh');
  assert.ok(lily!==undefined);
  assert.equal(footprint(start,{plant:'reeds'},reed).reason,'');
  const first=arrange(sim,p,start,{plant:'reeds',rot:1},reed);
  assert.ok(typeof first!=='string',String(first));
  p.arrangement=first.arrangement;
  const second=arrange(sim,p,first.layout,{plant:'water_lily'},lily);
  assert.ok(typeof second!=='string',String(second));
  p.arrangement=second.arrangement;
  const built=habitatPrint(sim,p)!;
  const at=(t:number)=>built.print.plants.find(q=>tileOf(built.print,q)===t);
  assert.equal(at(reed)?.def,'reeds');assert.equal(at(reed)?.rot,1);
  assert.equal(at(lily)?.def,'water_lily');
  const remove=arrange(sim,p,built,{plant:null},reed);
  assert.ok(typeof remove!=='string');
  assert.ok(!remove.layout.print.plants.some(q=>tileOf(print,q)===reed));
  assert.equal(habitatPrint(sim,{...p,arrangement:remove.arrangement})!.print.plants.length,1);
  p.walk='ring';p.wide=true;
  const copy=readPrintCode(printCode(turnPrint(habitatPrint(sim,p)!.print,1,true)));
  assert.ok(typeof copy!=='string'&&soundPrint(copy));
  const trial=tryExhibit(sim,copy);
  assert.ok(typeof trial!=='string',String(trial));
  const cmd={type:'stamp',print:copy,x:8,y:9,rot:0} as const;
  assert.ok(sim.preview(cmd).ok);
  ok(sim,cmd);
  for(const zoo of [trial.sim,sim,loadSim(saveSim(sim))]){
    const w=zoo.state.world;
    for(const def of ['reeds','water_lily'] as const){
      const placed=zoo.state.props.find(q=>q.def===def)!;
      assert.equal(waterAt(w,tileOf(w,placed)),'fresh');
      if(zoo!==trial.sim){
        const mark:{x:number;y:number}=copy.plants.find(q=>q.def===def)!;
        assert.deepEqual([placed.x,placed.y],[8+mark.x,9+mark.y]);
      }
    }
  }
  const clear=remove.layout.print;
  const ordinary=field({freeBuild:true});
  ok(ordinary,{...cmd,print:clear});
  const plant={def:'reeds',x:8+at(reed)!.x,y:9+at(reed)!.y} as const;
  ok(ordinary,{type:'prop',items:[plant]});
  assert.ok(ordinary.state.props.some(q=>q.def==='reeds'&&q.x===plant.x&&q.y===plant.y));
});

test('a reed group turns as one, contributes three plants to care and cost and survives a mirrored stamp',()=>{
  const sim=field({freeBuild:true}),p=newEnclosure(sim,'capybara');
  p.foliage=0;p.rocks=0;
  const start=habitatPrint(sim,p)!,{print}=start;
  const tile=roomTiles(print,print.rooms[0]).find(t=>TERRAIN[print.soil[t]!].water==='fresh')!;
  const place=(rot:number,clump=true)=>{
    const result=arrange(sim,p,start,{plant:'reeds',form:2,scale:1.15,rot,clump},tile);
    assert.ok(typeof result!=='string',String(result));
    p.arrangement=result.arrangement;
    return result.layout.print;
  };
  const single=place(0,false),group=place(0);
  assert.equal(printCost(group)-printCost(single),2*PROPS.reeds.cost);
  const fit=(b:typeof print)=>plannedCare(sim,b).get('capybara')!.parts.find(q=>q.key==='foliage')!;
  assert.ok(fit(group).score>fit(single).score);
  const rotations=new Set<string>();
  for(let q=0;q<4;q++){
    const b=place(q*Math.PI/2);
    assert.equal(p.arrangement!.plants.length,1);
    assert.deepEqual(b.plants.map(x=>x.form),[2,2,2]);
    assert.deepEqual(b.plants.map(x=>x.scale),[1.15,1.08,1.01]);
    assert.ok(b.plants.every(o=>tileOf(b,o)===tile));
    rotations.add(b.plants.map(({x,y})=>[x,y].join(',')).sort().join(' '));
  }
  assert.equal(rotations.size,4);
  const copy=readPrintCode(printCode(turnPrint(habitatPrint(sim,p)!.print,3,true)));
  assert.ok(typeof copy!=='string'&&soundPrint(copy));
  const trial=tryExhibit(sim,copy);
  assert.ok(typeof trial!=='string');
  ok(sim,{type:'stamp',print:copy,x:10,y:10,rot:0});
  for(const zoo of [trial.sim,sim,loadSim(saveSim(sim))]){
    const stems=zoo.state.props.filter(o=>o.def==='reeds');
    assert.deepEqual(stems.map(o=>o.form),[2,2,2]);
    assert.deepEqual(stems.map(o=>o.scale).sort(),[1.01,1.08,1.15]);
    assert.equal(new Set(stems.map(o=>tileOf(zoo.state.world,o))).size,1);
  }
});

test('manual plant shelves and placement previews respect pond salinity, tank water and dry land',()=>{
  const sim=field({freeBuild:true});
  for(const id of ['capybara','penguin','dolphin'] as const){
    const p=newEnclosure(sim,id),layout=habitatPrint(sim,p)!,{print}=layout;
    const room=print.rooms[0],tiles=roomTiles(print,room);
    const menu=plantMenu(sim,[SPECIES[id]],print.soil);
    const choices=Object.values(menu).flat();
    if(id==='capybara'){
      assert.ok(choices.includes('water_lily')&&choices.includes('reeds'));
      assert.ok(!plantMenu(sim,[SPECIES[id]],['lawn']).undergrowth.includes('water_lily'));
    }
    assert.equal(choices.includes('sea_palm'),id!=='capybara');
    assert.equal(choices.includes('kelp'),id==='dolphin');
    const wet=tiles.find(t=>!!TERRAIN[print.soil[t]!].water);
    if(wet!==undefined){
      assert.match(footprint(layout,{move:movable(layout)[0]},wet).reason,/dry ground|fence/);
      assert.match(footprint(layout,{plant:'kelp'},wet).reason,/tank/);
      if(id==='capybara')assert.match(footprint(layout,{plant:'sea_palm'},wet).reason,/saltwater/);
      else assert.ok(typeof arrange(sim,p,layout,{plant:'sea_palm'},wet)!=='string');
    }
    const spots=tiles.filter(t=>!footprint(layout,{plant:null},t).reason);
    for(const plant of choices){
      assert.ok(spots.some(t=>!footprint(layout,{plant},t).reason),id+' '+plant);
      for(const t of spots){
        const water=room.salinity??TERRAIN[print.soil[t]!].water??null;
        assert.equal(!footprint(layout,{plant},t).reason,growsOn(PROPS[plant],water,!!room.salinity),id+' '+plant);
      }
    }
  }
});
