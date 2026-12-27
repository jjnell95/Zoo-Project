import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { colorIndex, colorsFor, coatOfAnimal, inheritColor, pigmentIndex } from '../src/core/animal-colors.ts';
import { hash2 } from '../src/core/rng.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { AnimalRenderer } from '../src/render/animals.ts';
import { studyModel } from '../src/render/view-study.ts';
import { field, yard } from './fixture-people.ts';
import { ok } from './core-util.ts';

test('each available color can be adopted, illustrated at any age and saved, at the original price',()=>{
  const renderer=new AnimalRenderer(new THREE.Scene());
  for(const species of SPECIES_IDS){
    const choices=colorsFor(species);
    if(!choices.length)continue;
    const tank=SPECIES[species].water==='aquatic',s=field();
    const e=yard(s,10,10,16,16,tank?'tank_glass':'rampart',tank?'sand':'savanna');
    if(tank)e.salinity=SPECIES[species].salinity!;
    assert.ok(choices.length<=4);
    assert.ok(Math.abs(1-choices.reduce((n,c)=>n+c.weight,0))<.00001);
    const base={type:'buyAnimal',species,sex:'m',x:12,y:14} as const;
    const before=saveSim(s);
    for(const color of [-1,.5,NaN,choices.length])assert.equal(s.apply({...base,color}).ok,false);
    assert.equal(saveSim(s),before);
    const price=s.preview(base).cost;
    for(let color=0;color<choices.length;color++){
      const cmd={...base,color,x:13+2*color};
      assert.equal(s.preview(cmd).cost,price);
      ok(s,cmd);
      const look=studyModel(renderer,{species,color,sex:'m',stage:'family'});
      const bounds=new THREE.Box3().setFromObject(look.root);
      assert.ok(bounds.min.toArray().every(Number.isFinite) && !bounds.isEmpty());
      assert.equal(look.root.children.length,3);
      look.dispose();
    }
    const other=loadSim(saveSim(s));
    for(const [i,a] of other.d.animalsIn(e.id).entries()){
      assert.equal(colorIndex(a),i);
      assert.deepEqual(coatOfAnimal(a),choices[i]);
      assert.equal(pigmentIndex(a.species,colorIndex(a))>0,i>0);
    }
  }
  renderer.dispose();
});

test('descendants inherit a copy from either parent without advancing the behaviour generator',()=>{
  const s=field();
  yard(s,10,10,16,16,'rampart','lawn');
  const mother=spawnAnimal(s,'tiger','f',13,13,{color:1}),father=spawnAnimal(s,'tiger','m',14,15,{color:0});
  const cub=spawnAnimal(s,'tiger','f',16,14,{sire:father.id,dam:mother.id,ageYears:0});
  assert.deepEqual(cub.colors,[1,0]);
  assert.equal(colorIndex(cub),0);
  const rng=s.state.rng,children=new Set<number>();
  const carrier={...father,colors:cub.colors};
  for(let id=1;id<200;id++){
    const baby={...cub,id};
    inheritColor(baby,s.state.seed,cub,carrier);
    children.add(colorIndex(baby));
  }
  assert.deepEqual(children,new Set([0,1]));
  assert.equal(s.state.rng,rng);
  delete father.colors;
  const other=loadSim(saveSim(s));
  assert.equal(colorIndex(other.d.byId.animal(father.id)!),0);
  assert.deepEqual(other.d.byId.animal(cub.id)!.colors,[1,0]);
});

test('family colors and individual markings stay independent in an instanced group',()=>{
  const r=new AnimalRenderer(new THREE.Scene()),s=field();
  yard(s,10,10,16,16,'rampart','savanna');
  const a=spawnAnimal(s,'jaguar','f',13,13,{color:1});
  const b=spawnAnimal(s,'jaguar','f',18,15,{color:0});
  const read=()=>{
    r.sync(s,1,2,.05);
    const part=r.scene.children.find(m=>m.userData.coatSeeds) as THREE.InstancedMesh;
    return Array.from(part.userData.coatSeeds as Float32Array).slice(0,2);
  };
  const expected=[a,b].map(q=>Math.fround(pigmentIndex(q.species,colorIndex(q))+hash2(q.id,17)));
  assert.deepEqual(read(),expected);
  s.state.animals.reverse();
  assert.deepEqual(read(),expected.reverse());
  assert.equal(SPECIES[a.species].name,'Jaguar');
  r.dispose();
});
