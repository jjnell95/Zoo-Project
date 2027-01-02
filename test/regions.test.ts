import test from 'node:test';
import assert from 'node:assert/strict';
import { field } from './fixture-people.ts';
import { BLOSSOM_PROPS, BLOSSOM_TERRAIN, PATAGONIA_TERRAIN, WATERSIDE_TERRAIN, WILD_GARDEN } from '../src/content/ids.ts';
import { REGION_IDS, REGIONS, regionalAnimals, regionAt } from '../src/content/regions.ts';
import { isGate, newDesign, readDesign, validGround, type ZooDesign } from '../src/content/zoo-design.ts';
import { PROPS, SIERRA_PLANTS, REGION_PLANTS, REGION_TERRAIN, LANDSCAPE_ANIMALS, TERRAIN_IDS, SPECIES_IDS, SPECIES } from '../src/content/index.ts';
import { customGame, customLand, mixBiomes, resizeDrawing } from '../src/sim/designer.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { plantSite, waterAt } from '../src/sim/world.ts';
import { growsOn } from '../src/core/roots.ts';
import { designFile, readDesignFile } from '../src/ui/design-file.ts';
import { itemOf, matches } from '../src/ui/catalogue.ts';
import { animalTerms, normalize } from '../src/ui/samples.ts';
import { leavesFor } from '../src/sim/animal-browse.ts';
import { tileAt, wetAt } from '../src/sim/animal-nav.ts';
import { habitatPrint, habitatSize, newEnclosure } from '../src/sim/habitat-print.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { plannedCare } from '../src/sim/planned-care.ts';

test('Each biome has distinct groves and soil, and works with ordinary landforms and shores',()=>{
  const plants=new Set<string>(),soils=new Set<string>();
  for(const region of REGION_IDS){
    const d:ZooDesign={...newDesign(),terrain:'river',region,banks:'wooded',size:72,hills:88,trees:75,water:62,seed:'High Divide'};
    const {world:w,plants:flora}=customLand(d);
    const old=customLand({...d,region:undefined});
    assert.deepEqual(w.heights,old.world.heights);
    assert.deepEqual(w.path,old.world.path);
    assert.ok(w.terrain.every((_,i)=>waterAt(w,i)===waterAt(old.world,i)));
    const occupied=new Set<string>();
    for(const p of flora){
      assert.ok(!w.path[p.tile]);
      assert.ok(growsOn(PROPS[p.def],waterAt(w,p.tile)),region+' '+p.def);
      if(PROPS[p.def].size===2)assert.equal(p.quarter,undefined);
      for(const q of p.quarter===undefined?[0,1,2,3]:[p.quarter]){
        const point=p.tile+'/'+q;
        assert.ok(!occupied.has(point),region+' '+p.def);occupied.add(point);
      }
      plants.add(p.def);
    }
    assert.ok(flora.some(p=>p.def===REGIONS[region].canopy[1]));
    for(const soil of REGIONS[region].landscape.banks){
      assert.ok(w.terrain.includes(TERRAIN_IDS.indexOf(soil)),region+' '+soil);soils.add(soil);
    }
    const clear=customLand({...d,trees:0,banks:undefined});
    assert.ok(clear.plants.every(p=>!validGround(d.size,p.tile)),'the zero cover setting keeps buildable land clear');
  }
  assert.ok([...REGION_TERRAIN,...PATAGONIA_TERRAIN].every(k=>soils.has(k)));
  for(const k of [...REGION_PLANTS,...SIERRA_PLANTS])assert.ok(plants.has(k),k);
});

test('Mix all regions creates editable districts at any map size without moving water, hills, paths or the gate',()=>{
  for(const size of [40,72,128])for(const region of REGION_IDS){
    const design:ZooDesign={...newDesign(),size,region,seed:'Evening rain',marks:{[size*9+7]:'rise',[size*9+14]:'path'}};
    const original=customLand(design);
    mixBiomes(design);
    assert.equal(design.region,region);
    assert.deepEqual(readDesignFile(designFile(design)),design);
    const next=customLand(design);
    assert.deepEqual(original.world.heights,next.world.heights);
    assert.deepEqual(original.world.path,next.world.path);
    const ids=Array.from(next.world.terrain,(_,i)=>regionAt(design,i));
    const paintable=ids.filter((_,t)=>validGround(size,t)).length;
    for(const id of REGION_IDS)assert.ok(ids.filter(v=>v===id).length>paintable*.82/REGION_IDS.length,id);
    for(let i=0;i<ids.length;i++)assert.equal(waterAt(original.world,i),waterAt(next.world,i));
    const saved=designFile(design);
    mixBiomes(design);
    assert.equal(designFile(design),saved);
  }
});

test('Painted biomes coexist with a hill, forest, path, pond and clearing through resize, export, save and replay',()=>{
  const d:ZooDesign={...newDesign(),terrain:'plain',region:'taiga',size:40,banks:'low',trees:60,patches:{}};
  for(let y=4;y<34;y++)for(let x=6;x<36;x++)d.patches![40*y+x]=REGION_IDS[1+Math.floor((x-6)/10)];
  for(const x of [8,18,28]){
    d.marks[12*40+x]='rise';d.marks[16*40+x]='land';d.marks[18*40+x]='forest';
    d.marks[21*40+x]='fresh';d.marks[23*40+x]='path';d.marks[24*40+x]='sand';
  }
  const original=customLand(d), unpainted=customLand({...d,patches:undefined});
  assert.deepEqual(original.world.heights,unpainted.world.heights);
  assert.deepEqual(original.world.path,unpainted.world.path);
  for(const x of [8,18,28]){
    assert.equal(waterAt(original.world,21*40+x),'fresh');
    assert.equal(TERRAIN_IDS[original.world.terrain[24*40+x]],'sand');
    assert.ok(original.plants.every(p=>p.tile!==16*40+x));
  }
  const ideas=regionalAnimals(d);
  assert.deepEqual(ideas.slice(0,4),['moose','binturong','scottish_wildcat','crested_porcupine']);
  assert.deepEqual(new Set(ideas),new Set([...LANDSCAPE_ANIMALS,'moose','crested_porcupine']));
  d.wishlist=ideas;
  for(const size of [96,56]){
    resizeDrawing(d,size);
    for(const x of [8,18,28]){
      const t=Math.floor(.5*size)*size+Math.floor((x+.5)*size/40);
      assert.equal(regionAt(d,t),REGION_IDS[1+Math.floor((x-6)/10)]);
    }
    const plan=readDesignFile(designFile(d))!;
    assert.deepEqual(plan,d);
    const map=customLand(plan), s=createSim(customGame(plan,true));
    assert.deepEqual(s.state.world,map.world);
    assert.deepEqual(s.state.props.map(({def,x,y})=>({def,x,y})),map.plants.map(p=>({def:p.def,...plantSite(p,size)})));
    assert.equal(s.state.animals.length,0);
    const code=saveSim(s),back=loadSim(code);
    assert.deepEqual(back.state.design,plan);
    assert.equal(saveSim(createSim(customGame(back.state.design!,true))),code);
  }
});

test('District files reject unknown biomes and invalid positions and can hold both layers across the largest zoo',()=>{
  const d=newDesign();d.size=128;
  for(const bad of ['constructor','__proto__',null,[],42,'tundra']){
    assert.equal(readDesign({...d,region:bad}),undefined);
    assert.equal(readDesign({...d,patches:{999:bad}}),undefined);
  }
  for(const patches of [[],0,null,{'0999':'taiga'},{0:'taiga'},{[(d.size-3)*d.size+64]:'taiga'},{22222:'taiga'}])
    assert.equal(readDesign({...d,patches}),undefined);
  d.patches={};
  for(let t=0;t<d.size*d.size;t++)if(validGround(d.size,t)&&!isGate(d.size,t)){
    d.patches[t]='rainforest';d.marks[t]='forest';
  }
  assert.deepEqual(readDesignFile(designFile(d)),d);
  resizeDrawing(d,40);assert.deepEqual(readDesign(d),d);
});

test('Common animal names and habitat words lead to the same species in the wishlist and the adoption catalogue',()=>{
  assert.equal(SPECIES_IDS.length,451);
  for(const [q,id] of [
    ['bob cat','bobcat'],['jack rabbit','jackrabbit'],['ring tail','ringtail'],['gambels quail','gambels_quail'],
    ['guiña','kodkod'],['mountain vizcacha','southern_viscacha'],['zorro chilote','darwins_fox'],
    ['Fire goby','firefish'],['Powderblue surgeonfish','powder_blue_tang'],['Fox face','foxface'],
    ['Moose','moose'],['Taiga','moose'],['African porcupine','crested_porcupine'],
    ['African porcupine','brush_tailed_porcupine'],['Scottish wild cat','scottish_wildcat'],
    ['Deciduous','fallow_deer'],['rain forest','binturong'],['Desert','sand_cat'],
  ] as const){
    assert.ok(normalize(q).split(' ').every(w=>animalTerms(id).terms.includes(w)),id);
    assert.ok(matches(itemOf('a:'+id)!,q),q);
  }
});

test('Regional habitat soil, editable plants and groups carry through a portable blueprint and a live trial',()=>{
  const s=field({seed:34}), before=saveSim(s);
  for(const id of REGION_IDS.flatMap(k=>REGIONS[k].animals)){
    const p=newEnclosure(s,id), plan=habitatPrint(s,p)!;
    const print=readPrintCode(printCode(plan.print));
    if(typeof print==='string')assert.fail(print);
    assert.deepEqual(print.soil,plan.print.soil);
    const at=(q:typeof print.plants[number])=>q.def+' '+q.x+'/'+q.y;
    assert.deepEqual(print.plants.map(at).sort(),plan.print.plants.map(at).sort(),id);
    assert.ok([...REGION_TERRAIN,...WATERSIDE_TERRAIN,...PATAGONIA_TERRAIN,...BLOSSOM_TERRAIN].some(t=>print.soil.includes(t)),id);
    if(id!=='roadrunner')assert.ok(print.plants.some(p=>[...REGION_PLANTS,...SIERRA_PLANTS,...WILD_GARDEN,...BLOSSOM_PROPS].some(id=>id===p.def)),id);
    const care=plannedCare(s,print).get(id)!,trial=tryExhibit(s,print);
    if(typeof trial==='string')assert.fail(SPECIES[id].name+' '+trial);
    assert.ok(care.score>=90,id);
    const sim=trial.sim;
    assert.ok(sim.state.animals.length>=SPECIES[id].groupMin,id);
    for(const a of sim.state.animals){
      assert.ok(Math.abs(a.suitability-care.score)<.01,id);
      assert.equal(a.species,id);
    }
    trial.step();
    const back=loadSim(saveSim(sim));
    assert.equal(back.state.animals.length,sim.state.animals.length);
  }
  assert.equal(saveSim(s),before);
});

test('Moose reach shoreline shoots in rounded, square, oval and L-shaped habitats without changing a preview',()=>{
  const park=field({seed:86});
  for(const shape of ['soft','box','oval','bend'] as const)
  for(const pool of ['left','right','center'] as const)
  for(const variation of [0,1,2,5,9]){
    const design={...newEnclosure(park,'moose'),shape,...habitatSize('moose',shape),pool,variation};
    const trial=tryExhibit(park,habitatPrint(park,design)!.print);
    if(typeof trial==='string')assert.fail(trial);
    const s=trial.sim,a=s.state.animals[0],label=shape+' '+pool+' '+variation;
    const site=s.state.props.find(q=>q.def==='buckbean');
    assert.ok(site,label);
    assert.ok(wetAt(s,tileAt(s,site.x,site.y)));
    assert.ok(trial.activities(a.id).some(q=>q.key==='pondLeaves'));
    const before=saveSim(s),cmd={type:'animalActivity',id:a.id,key:'pondLeaves'} as const;
    const preview=s.preview(cmd);
    assert.ok(preview.ok,label+' '+preview.reason);
    assert.equal(saveSim(s),before);
    assert.equal(trial.perform(a.id,cmd.key),'',label);
    for(let tick=0;tick<320&&a.act!=='eat';tick++)trial.step();
    const meal=leavesFor(s,a);
    assert.ok(meal,label);
    // On the bank, the muzzle reaches a spray above the waterline.
    // A bite measured from dry ground would be nearly .2 tiles high.
    assert.ok(meal.z>0 && meal.z<.15,label+' bite height '+meal.z);
    assert.ok(wetAt(s,tileAt(s,meal.x,meal.y)),label);
    assert.equal(s.state.props.find(p=>p.x===meal.x&&p.y===meal.y)?.def,'buckbean');
  }
  const dry=habitatPrint(park,{...newEnclosure(park,'moose'),undergrowth:null})!.print;
  assert.ok(!dry.plants.some(p=>p.def==='buckbean'));
  const noWater=habitatPrint(park,{...newEnclosure(park,'moose'),water:0})!.print;
  assert.ok(!noWater.plants.some(p=>p.def==='buckbean'));
});

test('A Scottish wildcat can leap to its cave roof and settle above the glade',()=>{
  const park=field({seed:26}),id='scottish_wildcat';
  const plan=habitatPrint(park,newEnclosure(park,id))!;
  const trial=tryExhibit(park,plan.print);
  if(typeof trial==='string')assert.fail(trial);
  const a=trial.sim.state.animals[0];
  assert.equal(trial.perform(a.id,'cave'),'');
  for(let i=0;i<200&&!(a.act==='sit'&&a.ledge);i++)trial.step();
  assert.equal(a.plan,'perch');
  assert.equal(a.act,'sit');
  for(let i=0;i<24;i++)trial.step();
  assert.ok(a.z>1);
});

test('Sable groundcover leaves room for rocks in every shape and respects manual overrides',()=>{
  const s=field({seed:36});
  for(const shape of ['oval','box','soft','bend'] as const)for(let variation=0;variation<12;variation++){
    const d={...newEnclosure(s,'sable'),...habitatSize('sable',shape,variation%2===1),shape,variation};
    const {print}=habitatPrint(s,d)!;
    const {parts}=plannedCare(s,print).get('sable')!;
    const sites=new Set<string>();
    for(const p of print.plants){
      const key=p.x+'/'+p.y;
      assert.ok(!sites.has(key));
      sites.add(key);
    }
    for(const key of ['foliage','rocks']){
      const part=parts.find(p=>p.key===key)!;
      assert.ok(Math.abs(100-part.score)<1e-8,shape+' '+variation+' '+part.advice);
    }
  }
  const d=newEnclosure(s,'sable');
  for(const override of [{stone:null},{rocks:0}])
    assert.ok(habitatPrint(s,{...d,...override})!.print.plants.every(p=>PROPS[p.def].kind!=='rock'));
});
