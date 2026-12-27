import assert from 'node:assert/strict';
import test from 'node:test';
import { limbsOf } from '../src/render/animals-climbing.ts';
import { bodyOf } from '../src/core/bodies.ts';
import { rigOf, drawnLength } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { mealAt } from '../src/render/animals-meal.ts';
import { PROPS, SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { angDiff, groundY } from '../src/core/grid.ts';
import { bearsFruit, crops, fruitMenu } from '../src/core/orchard.ts';
import type { SpeciesId } from '../src/core/types.ts';
import { fruitSource } from '../src/sim/orchard.ts';
import { exhibitGarden } from '../src/sim/exhibit-garden.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { habitWord } from '../src/sim/animal-habits.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { tileAt, wetAt } from '../src/sim/animal-nav.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { seatDistance } from '../src/sim/meals.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { windfall } from '../src/render/animals-fruit.ts';
import { field, must } from './fixture-people.ts';

const park=field({freeBuild:true});
function bedFor(id:SpeciesId,variation=0,count=5){
  const p={...newEnclosure(park,id),variation,foliage:variation%2?.62:0};
  const test=tryExhibit(park,habitatPrint(park,p)!.print);
  if(typeof test==='string')throw Error(test);
  const s=test.sim,a=s.state.animals[0],e=s.d.byId.exhibit(a.exhibit)!;
  const bed=exhibitGarden(s,e);
  assert.ok(bed.food.length,id);
  const result=bed.design({style:'forage',count});
  assert.ok(result.ok&&result.plants.length,id);
  assert.ok(result.plants.every(p=>bearsFruit(fruitMenu(id)!,p.def)),id);
  must(s,result.cmd);
  return {s,a,e,test};
}

test('a foraging bed gives every fruit eater a reachable, dry bite, even with other animals in the way',()=>{
  for(const species of SPECIES_IDS.filter(fruitMenu)){
    const {s,a,test}=bedFor(species);
    assert.ok(test.activities(a.id).some(p=>p.key==='fruit'),species);
    assert.equal(test.perform(a.id,'fruit'),'');
    const plant=fruitSource(s,a)!;
    assert.ok(bearsFruit(fruitMenu(a.species)!,plant.def));
    assert.ok(habitWord(s,a)?.includes(crops[plant.def]!.name));
    let reached=false;
    for(let i=0;i<500&&a.plan==='fruit'&&!a.pickedAt;i++){
      test.step();
      if(a.act!=='eat'||a.actUntil-s.state.tick!==32)continue;
      const miss=Math.abs(Math.hypot(a.tx-a.x,a.ty-a.y)-seatDistance(a,bodyFor(s,a).fore));
      assert.ok(miss<.092,species+' '+miss);
      assert.ok(Math.abs(angDiff(a.heading,Math.atan2(a.ty-a.y,a.tx-a.x)))<.45,species);
      assert.ok(!wetAt(s,tileAt(s,a.x,a.y))&&!wetAt(s,tileAt(s,a.tx,a.ty)),species);
      reached=true;
    }
    assert.ok(reached&&a.pickedAt,species);
  }
});

test('an invitation reserves a real tree, survives a save and awards a small snack only once',()=>{
  const {s,a,e,test}=bedFor('chimpanzee',0,1);
  const cmd={type:'animalActivity',id:a.id,key:'fruit'} as const;
  const before=saveSim(s);
  assert.ok(s.preview(cmd).ok);
  assert.ok(saveSim(s)===before);
  must(s,cmd);
  const peer=s.d.animalsIn(e.id).find(q=>q.id!==a.id)!;
  assert.ok(peer);
  assert.ok(!s.preview({...cmd,id:peer.id}).ok,'the same picking spot is taken');
  for(let i=0;i<450&&a.act!=='eat';i++)test.step();
  assert.equal(a.act,'eat');
  const copy=loadSim(saveSim(s)),q=copy.d.byId.animal(a.id)!;
  assert.deepEqual(q.fruit,a.fruit);
  assert.equal(fruitSource(copy,q)!.id,a.fruit!.plant);
  q.hunger=71;q.stimulation=51;
  const rations=copy.d.byId.exhibit(e.id)!.food;
  for(let i=0;i<160&&copy.state.tick<q.actUntil-10;i++){copy.state.tick++;moveAnimals(copy);}
  assert.equal(q.pickedAt,undefined);
  const h=q.hunger,v=q.stimulation;
  copy.state.tick++;moveAnimals(copy);
  assert.equal(q.pickedAt,copy.state.tick);
  assert.ok(q.hunger>h+2.9&&q.stimulation>v+6.9);
  for(let i=0;i<8;i++){copy.state.tick++;moveAnimals(copy);}
  // Eating itself also adds a little stimulation each tick.
  assert.equal(q.hunger,h+3);
  assert.ok(q.stimulation<v+7.15);
  assert.equal(copy.d.byId.exhibit(e.id)!.food,rations);
});

test('removing a plant during the last approach or while eating cancels the visit',()=>{
  for(const wait of [false,true]){
    const {s,a,test}=bedFor('elephant',0,1);
    assert.equal(test.perform(a.id,'fruit'),'');
    const p=fruitSource(s,a)!;
    if(wait)for(let i=0;i<500&&a.act!=='eat';i++)test.step();
    assert.equal(a.act==='eat',wait);
    must(s,{type:'bulldoze',tiles:[tileAt(s,p.x,p.y)],what:'props'});
    test.step();
    assert.equal(a.fruit,undefined);
    assert.notEqual(a.plan,'fruit');
    assert.equal(a.pickedAt,undefined);
    assert.ok(!test.activities(a.id).some(q=>q.key==='fruit'));
  }
});

test('a herd mate blocking the last stride leaves room for a second approach',()=>{
  for(const [id,variation] of [['nilgai',23],['tapir',20],['asian_elephant',14],['gaur',19]] as const){
    const {a,test}=bedFor(id,variation);
    assert.equal(test.perform(a.id,'fruit'),'');
    for(let i=0;i<630&&a.plan==='fruit'&&!a.pickedAt;i++)test.step();
    assert.ok(a.pickedAt,id);
  }
});

test('a windfall clears the soil during the bounce and settles at the actual picking spot',()=>{
  const {s,a,test}=bedFor('gorilla',0,1);
  assert.equal(test.perform(a.id,'fruit'),'');
  for(let i=0;i<450&&a.act!=='eat';i++)test.step();
  assert.equal(a.act,'eat');
  const p=fruitSource(s,a)!,w=s.state.world;
  assert.ok(PROPS[p.def].height>0);
  const at=(t:number)=>windfall(w,p,a.tx,a.ty,t,1);
  assert.equal(at(54).amount,0);
  for(let t=53;t>34;t-=.25){
    const f=at(t);
    assert.ok(f.y>=groundY(w,f.x,f.z)+f.radius-1e-6);
  }
  const f=at(35);
  assert.ok(at(52).y>f.y);
  assert.deepEqual([f.x,f.z,f.amount],[a.tx,a.ty,1]);
  assert.equal(f.y,groundY(w,f.x,f.z)+f.radius);
});

test('fruit held between the paws or hands starts at the ground and travels up to its mouth',()=>{
  for(const id of SPECIES_IDS.filter(fruitMenu)){
    const r=rigOf(id,true,false);
    if(!r.plan.hand||r.plan.eat!=='hold')continue;
    const k=drawnLength(id)/r.spec.len;
    const reach=seatDistance({species:id,sex:'m'},bodyOf(id,SPECIES[id].size).fore);
    const c:Cue={act:'eat',t:1.6,dt:Infinity,seed:.22,style:.34,phase:0,speed:0,mv:0,run:0,reach:1,turn:0,climb:0,air:0,
      dry:0,over:0,leaps:0,spin:0,look:0,grown:1,male:true,slope:0,bank:0,droop:0,p:newPose()};
    for(const left of [35,16]){
      c.meal={...mealAt(left,.043/k),pickup:reach/k};settle(r,c);
      const m=animate(r,c).m;
      const position=(i:number,u:readonly number[],tip=0)=>{
        const [x,y,z]=r.parts[i].at;
        return [0,4,8].map(n=>{
          const o=i*12+n;
          return k*((u[0]-x+tip)*m[o]+(u[1]-y)*m[o+1]+((u[2]??0)-z)*m[o+2]+m[o+3]);
        });
      };
      const hands=r.legs.filter(l=>l.front).map(l=>position(l.foot<0?l.lower:l.foot,l.ankle,l.toe*.43));
      if(!hands.length)for(const l of limbsOf(r))if(l.front){
        const [x,y,z]=r.parts[l.foot].at;
        const p=r.plan.palm;
        hands.push(position(l.foot,[x+(p?.[0]??0),y+(p?.[1]??-l.tip),z+(p?.[2]??0)*l.side]));
      }
      assert.equal(hands.length,2);
      const [x,y,z]=position(r.head,r.muzzle);
      const d=Math.hypot(...hands[0].map((q,i)=>(q+hands[1][i])*.5-(left===35?[reach,.043,0]:[x,y,z])[i]));
      assert.ok(d<.071,id+' '+left+' '+d);
    }
  }
});
