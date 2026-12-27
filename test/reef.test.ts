import test from 'node:test';
import assert from 'node:assert/strict';
import { PROPS } from '../src/content/index.ts';
import { growsOn } from '../src/core/roots.ts';
import { tx,ty } from '../src/core/grid.ts';
import { arrange, arrangeReef, footprint } from '../src/sim/arrange-exhibit.ts';
import { reefPalette, reefSites } from '../src/sim/reef.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { tileOf } from '../src/sim/derive.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { turnPrint, soundPrint, standTiles } from '../src/sim/blueprint.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('aquascaping leaves deliberate open water, preserves fixtures and keeps habitats suitable',()=>{
  const s=field({freeBuild:true}),before=saveSim(s);
  for(const id of ['clownfish','seahorse','blue_tang','dolphin'] as const){
    for(const shape of ['soft','oval','bend','box'] as const){
      const p={...newEnclosure(s,id),shape};
      const start=habitatPrint(s,p)!;
      for(const style of ['channel','islets','lagoon','forest','cove','ridges'] as const){
        const result=arrangeReef(s,p,start,style);
        assert.ok(typeof result!=='string',String(result));
        const {print,frame}=result.layout;
        assert.ok(soundPrint(print));
        assert.ok(plannedCare(s,print).get(id)!.score>=95);
        assert.deepEqual(print.stands,start.print.stands);
        assert.equal(result.arrangement.plants.length,reefSites(start).length);
        assert.ok(print.plants.length>=5);
        const bare=result.arrangement.plants.filter(q=>q.id===null);
        assert.ok(bare.length>=start.area*.18);
        const again=habitatPrint(s,{...p,variation:3,arrangement:result.arrangement})!;
        const occupied=new Set(again.print.plants.map(b=>tileOf(print,b)));
        for(const point of bare){
          const tile=tileOf(print,{x:frame.x+frame.w*point.x,y:frame.y+frame.h*point.y});
          assert.ok(!occupied.has(tile));
        }
        if(style==='channel')for(const plant of print.plants){
          const k=tileOf(print,plant);
          const a=(tx(print,k)-frame.x+.5)/frame.w,b=(ty(print,k)-frame.y+.5)/frame.h;
          assert.ok(Math.abs(b-.5-.109*Math.sin(6.28*a))>=.138);
        }
      }
    }
  }
  assert.equal(saveSim(s),before);
});

test('brush footprints, clear swim lanes and individual edits agree after a turn, a share and a save',()=>{
  const s=field({freeBuild:true}),p=newEnclosure(s,'clownfish');
  const l=habitatPrint(s,p)!,tile=reefSites(l)[Math.floor(l.area/2)];
  const tool={plant:null,reef:{kind:'head',wide:true}} as const;
  const covered=footprint(l,tool,tile);
  assert.ok(!covered.reason&&covered.tiles.length>=6);
  const placed=arrange(s,p,l,tool,tile);
  assert.ok(typeof placed!=='string');
  assert.equal(placed.arrangement.plants.length,covered.tiles.length);
  assert.ok(covered.tiles.every(t=>placed.layout.print.plants.some(b=>tileOf(l.print,b)===t)));
  assert.ok(l.print.stands.flatMap(b=>standTiles(l.print,b)).every(t=>!covered.tiles.includes(t)));
  p.arrangement=placed.arrangement;
  const erase={plant:null,reef:{kind:'clear',wide:false}} as const;
  const cleared=arrange(s,p,placed.layout,erase,tile);
  assert.ok(typeof cleared!=='string');
  for(const t of footprint(l,erase,tile).tiles)assert.ok(!cleared.layout.print.plants.some(b=>tileOf(l.print,b)===t));
  p.arrangement=cleared.arrangement;
  const added=arrange(s,p,cleared.layout,{plant:'rose_anemone',clump:true,scale:1.1},tile);
  assert.ok(typeof added!=='string');
  const code=printCode(turnPrint(added.layout.print,1,true));
  const copy=readPrintCode(code);
  assert.ok(typeof copy!=='string'&&soundPrint(copy));
  const trial=tryExhibit(s,copy);
  assert.ok(typeof trial!=='string',String(trial));
  ok(s,{type:'stamp',x:9,y:9,rot:0,print:copy});
  for(const sim of [s,trial.sim,loadSim(saveSim(s))]){
    const plants=sim.state.props.filter(p=>p.def==='rose_anemone');
    assert.ok(plants.length>=3);
    assert.ok(plants.some(p=>Math.abs(p.scale-1.1)<.002));
  }
});

test('clownfish visit anemones in the test tank and leave them to forage',()=>{
  const s=field({freeBuild:true}),p=newEnclosure(s,'clownfish');
  const bed=arrangeReef(s,p,habitatPrint(s,p)!,'channel');
  assert.ok(typeof bed!=='string');
  const trial=tryExhibit(s,bed.layout.print);
  assert.ok(typeof trial!=='string');
  const hosts=trial.sim.state.props.filter(p=>p.def==='anemone'||p.def==='rose_anemone');
  const came=new Set<number>(),left=new Set<number>();
  for(let i=0;i<900;i++){
    trial.step();
    for(const a of trial.sim.state.animals){
      if(a.act==='sit'&&hosts.some(p=>Math.hypot(p.x-a.x,p.y-a.y)<.56))came.add(a.id);
      if(a.act==='swim'&&came.has(a.id))left.add(a.id);
    }
  }
  assert.ok(left.size>=2);
});

test('reef brushes require an aquarium and the right salinity',()=>{
  const s=field({freeBuild:true});
  for(const id of ['walrus','capybara','clownfish'] as const){
    const p=newEnclosure(s,id),l=habitatPrint(s,p)!;
    const beds=reefPalette(s,p,l);
    assert.equal(!!beds.length,id==='clownfish');
    assert.ok(!beds.some(b=>b.key==='lake'));
    assert.equal(typeof arrangeReef(s,p,l,{at:reefSites(l)[0],patch:{kind:'lake',wide:false}}),'string');
  }
  assert.equal(growsOn(PROPS.coral_knoll,'fresh',true),false);
  assert.equal(growsOn(PROPS.waterweed,'salt',true),false);
  assert.equal(growsOn(PROPS.waterweed,'fresh',true),true);
  assert.equal(growsOn(PROPS.waterweed,'fresh',false),false);
});
