import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, SPECIES } from '../src/content/index.ts';
import { LAND_HIDEAWAYS, WATER_HIDEAWAYS, BANK_DENS } from '../src/content/ids.ts';
import { shelterFor } from '../src/core/shelter.ts';
import type { BuildingId, SpeciesId } from '../src/core/types.ts';
import { newEnclosure, habitatPrint, fitFurnishings } from '../src/sim/habitat-print.ts';
import { turnPrint, soundPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { tileAt } from '../src/sim/animal-nav.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { arrange, movable } from '../src/sim/arrange-exhibit.ts';
import { plannedCare } from '../src/sim/planned-care.ts';
import { field, must, yard } from './fixture-people.ts';

const park=field({freeBuild:true});
const make=(id:SpeciesId,shelter:BuildingId,variation=0)=>({...newEnclosure(park,id),shelter,
  width:id==='walrus'?16:14,depth:12,variation});
const examples:SpeciesId[]=['zebra','zebra','walrus','capybara','meerkat','red_panda','polar_bear','tiger',
  'flamingo','red_panda','giraffe','tiger','elephant','elephant','blue_ring','axolotl','clownfish','zebra_shark','wobbegong','beaver','river_otter'];

test('all 21 hideaways survive the blueprint shelf and house their intended animal in a habitat test',()=>{
  const ids=[...LAND_HIDEAWAYS,...WATER_HIDEAWAYS,...BANK_DENS];
  assert.equal(ids.length,examples.length);
  for(const [i,shelter] of ids.entries()){
    const id=examples[i],p=make(id,shelter),label=id+' '+shelter;
    const {print}=habitatPrint(park,p)!;
    assert.ok(print.stands.some(q=>q.def===shelter),label);
    assert.ok(soundPrint(print),label);
    const copy=readPrintCode(printCode(print));
    assert.ok(typeof copy!=='string',label);
    const demo=tryExhibit(park,copy);
    assert.ok(typeof demo!=='string',label+' '+demo);
    const s=demo.sim,a=s.state.animals[0],key='shelter';
    const before=saveSim(s),check=s.preview({type:'animalActivity',key,id:a.id});
    assert.ok(check.ok,label+' '+check.reason);
    assert.equal(saveSim(s),before,label);
    assert.equal(demo.perform(a.id,key),'',label);
    for(let j=0;j<480&&a.act!=='sleep';j++)demo.step();
    assert.equal(a.act,'sleep',label);
    assert.equal(a.plan,'shelter',label);
    assert.equal(s.d.byId.building(s.d.buildingAt[tileAt(s,a.x,a.y)])?.def,shelter,label);
    if(shelter==='canopy_nest')assert.ok(a.z>.39);
    if(BUILDINGS[shelter].place==='tank')assert.ok(a.z<BUILDINGS[shelter].height*.65,label);
  }
});

test('underwater shelters need an aquarium, can be arranged by hand and have a clear route out after rotation and reload',()=>{
  const s=field({freeBuild:true});
  yard(s,6,7,8,8,'steel_mesh');
  assert.match(s.preview({type:'building',def:'amphora',rot:0,x:8,y:9}).reason!,/tank/);
  const p=make('clownfish','reef_shelf'),layout=habitatPrint(s,p)!;
  const b=movable(layout).find(q=>q.id==='reef_shelf')!;
  const changed=arrange(s,p,layout,{move:b},layout.frame.x+7+(layout.frame.y+4)*layout.print.w);
  assert.ok(typeof changed!=='string',String(changed));
  for(const rot of [0,1,2,3] as const){
    const trial=tryExhibit(s,turnPrint(changed.layout.print,rot,true));
    assert.ok(typeof trial!=='string');
    const a=trial.sim.state.animals[0];
    assert.equal(trial.perform(a.id,'shelter'),'');
    for(let i=0;i<400&&a.haven?.stage!=='rest';i++)trial.step();
    assert.equal(a.haven?.stage,'rest');
    const saved=loadSim(saveSim(trial.sim)),animal=saved.d.byId.animal(a.id)!;
    assert.ok(animal.haven);
    assert.deepEqual(animal.haven,a.haven);
    const site=animal.haven.site;
    let left=false;
    for(let i=0;i<286;i++){
      trial.step();saved.state.tick++;moveAnimals(saved);
      assert.ok(Math.hypot(a.x-animal.x,a.y-animal.y,a.z-animal.z)<1e-5);
      if(!animal.haven){
        left=true;
        assert.notEqual(saved.d.buildingAt[tileAt(saved,animal.x,animal.y)],site);
        assert.equal(saved.d.exhibitAt[tileAt(saved,animal.x,animal.y)],animal.exhibit);
        break;
      }
    }
    assert.ok(left);
  }
});

test('a jar has one occupant, and removing it lets the animal swim freely again',()=>{
  const trial=tryExhibit(park,habitatPrint(park,make('clownfish','amphora'))!.print);
  assert.ok(typeof trial!=='string');
  const s=trial.sim,[a,c]=s.state.animals;
  assert.equal(trial.perform(a.id,'shelter'),'');
  assert.match(trial.perform(c.id,'shelter'),/space inside/);
  for(let i=0;i<400&&a.haven?.stage!=='rest';i++)trial.step();
  assert.equal(a.haven?.stage,'rest');
  const x=a.x,y=a.y;
  must(s,{type:'bulldoze',what:'buildings',tiles:[tileAt(s,x,y)]});
  trial.step();
  assert.ok(!a.haven&&a.plan!=='shelter');
  assert.ok(Math.hypot(x-a.x,y-a.y)<.27);
});

test('a hollow log cannot stand in for a bear den and an open rookery counts for waterbirds',()=>{
  const log=BUILDINGS.hollow_cedar;
  assert.ok(shelterFor(SPECIES.meerkat,log));
  assert.ok(!shelterFor(SPECIES.polar_bear,log));
  assert.ok(!shelterFor(SPECIES.red_panda,BUILDINGS.reed_rookery));
  assert.ok(shelterFor(SPECIES.flamingo,BUILDINGS.reed_rookery));
  assert.ok(!shelterFor(SPECIES.dolphin,BUILDINGS.lava_tube));
  const judge=(id:SpeciesId,shelter:BuildingId)=>plannedCare(park,habitatPrint(park,make(id,shelter))!.print)
    .get(id)!.parts.find(q=>q.key==='shelter')!.score;
  assert.equal(judge('flamingo','reed_rookery'),100);
  assert.equal(judge('tiger','mesa_overhang'),100);
});

test('Fit furnishings grows only the necessary axis and respects a drawn outline',()=>{
  const p={...make('gharial','dune_hall'),width:12,depth:11};
  const copy=structuredClone(p);
  const fit=fitFurnishings(park,p);
  assert.deepEqual(fit,{width:13,depth:11});
  assert.deepEqual(p,copy);
  assert.ok(habitatPrint(park,{...p,...fit})!.print.stands.some(b=>b.def==='dune_hall'));
  assert.equal(fitFurnishings(park,{...p,drawing:{w:12,h:11,tiles:new Uint8Array(132).fill(1)}}),undefined);
});

test('selecting a particular shelter sends its resident there and cannot summon from a different exhibit',()=>{
  for(const [id,shelter,second] of [['clownfish','amphora','reef_shelf'],['tiger','rock_den','mesa_overhang']] as const){
    const p={...make(id,shelter),shape:'box' as const,hills:false,water:0,foliage:0,rocks:0,toys:[]};
    const trial=tryExhibit(park,habitatPrint(park,p)!.print);
    assert.ok(typeof trial!=='string');
    const s=trial.sim,a=s.state.animals[0],e=s.d.byId.exhibit(a.exhibit)!,w=s.state.world;
    const x=Math.min(...e.tiles.map(t=>t%w.w)),y=Math.min(...e.tiles.map(t=>Math.floor(t/w.w)));
    const spot=must(s,{type:'building',def:second,x:x+5,y:y+8,rot:0});
    const site=spot.created![0],cmd={type:'invite' as const,id:a.id,building:site};
    const before=saveSim(s);
    assert.ok(s.preview(cmd).ok);
    assert.equal(saveSim(s),before);
    must(s,cmd);
    for(let i=0;i<460&&a.act!=='sleep';i++)trial.step();
    assert.equal(s.d.buildingAt[tileAt(s,a.x,a.y)],site);
    assert.equal(a.act,'sleep');
    if(id==='tiger'){
      const outside=must(s,{type:'building',def:'rock_den',x:3,y:3,rot:0});
      a.act='idle';a.plan=null;
      assert.ok(!s.preview({...cmd,building:outside.created![0]}).ok);
    }
  }
});
