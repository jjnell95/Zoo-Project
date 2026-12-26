import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import type { SpeciesId } from '../src/core/types.ts';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { RATIONS, rationFor } from '../src/content/rations.ts';
import { dish, trays, seatDistance } from '../src/sim/meals.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { doing } from '../src/ui/text.ts';
import { field } from './fixture-people.ts';
import { rigOf, drawnLength } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { biteHeight, mealAt, Mouthfuls, traySurface } from '../src/render/animals-meal.ts';
import { groundY } from '../src/core/grid.ts';

test('the menu accounts for all residents and fits on one tile, independent of adoption order',()=>{
  const animals=SPECIES_IDS.filter(s=>SPECIES[s].water!=='aquatic').map(species=>({species}));
  const full=trays(animals,50,609);
  assert.deepEqual(full.map(t=>t.what),Object.keys(RATIONS).sort());
  assert.deepEqual(trays(animals.reverse(),50,609),full);
  const every=full.map(({what})=>animals.find(a=>rationFor(a.species)===what)!);
  for(let n=1;n<=every.length;n++){
    const list=trays(every.slice(0,n),50,609);
    for(const t of list){
      assert.ok(t.scale>0);
      assert.ok(Math.hypot(t.x-9.5,t.y-12.5)+.275*t.scale<.5);
      for(const u of list)if(t!==u)assert.ok(Math.hypot(t.x-u.x,t.y-u.y)>.275*(t.scale+u.scale));
    }
  }
  assert.equal(rationFor('giant_panda'),'bamboo');
  assert.equal(rationFor('koala'),'gum');
  assert.deepEqual(trays([{species:'giraffe'},{species:'zebra'},{species:'ostrich'},{species:'zebra'}],50,609)
    .map(t=>t.what),['browse','grass','seeds']);
});

test('mixed groups, a penguin colony and large dinosaurs face the right food when they take a bite',()=>{
  const zoo=field({freeBuild:true});
  const groups:SpeciesId[][]=[
    ['giraffe','zebra','ostrich'],['nilgai','blackbuck','chital'],['pelican','flamingo'],
    ['penguin'],['elephant'],['brachiosaurus'],['spinosaurus']
  ];
  for(const [id,...others] of groups){
    const plan=newEnclosure(zoo,id);
    plan.neighbors=others;
    const trial=tryExhibit(zoo,habitatPrint(zoo,plan)!.print);
    if(typeof trial==='string')assert.fail(trial);
    const {sim}=trial,{animals,exhibits}=sim.state;
    const fed=new Set<number>();
    assert.equal(trial.feed(),'');
    for(let i=0;i<560&&fed.size<animals.length;i++){
      trial.step();
      for(const a of animals){
        if(a.act!=='eat'||a.plan!=='feed'||a.actUntil-sim.state.tick!==34)continue;
        const plate=dish(sim,a,exhibits[0].foodAt);
        assert.equal(a.tx,plate.x,a.species);assert.equal(a.ty,plate.y,a.species);
        assert.equal(doing(a),RATIONS[plate.what][1]);
        const dx=plate.x-a.x,dy=plate.y-a.y;
        assert.ok(Math.cos(Math.atan2(dy,dx)-a.heading)>.93,a.species+' faces the tray');
        assert.ok(Math.abs(Math.hypot(dx,dy)-seatDistance(a,bodyFor(sim,a).fore))<.245,a.species+' in reach');
        fed.add(a.id);
      }
    }
    assert.equal(fed.size,animals.length,id);
    assert.equal(exhibits[0].food,0);
  }
});

test('a penguin bows all the way to the fish, an elephant uses its trunk and a grazer lifts a mouthful',()=>{
  for(const species of ['penguin','emperor_penguin','shoebill','painted_stork','elephant','asian_elephant','zebra','giraffe','lion'] as const){
    const plate=trays([{species}],30,33)[0],r=rigOf(species,true,false);
    const k=drawnLength(species)/r.spec.len,level=plate.scale*.107;
    const c:Cue={act:'eat',t:1.6,dt:Infinity,seed:.22,style:.34,phase:0,speed:0,mv:0,run:0,reach:1,turn:0,climb:0,air:0,
      dry:0,over:0,leaps:0,spin:0,look:0,grown:1,male:true,slope:0,bank:0,droop:0,p:newPose()};
    for(const left of [34,16]){
      c.meal=mealAt(left,level/k);settle(r,c);
      const m=animate(r,c).m;
      const trunk=!!r.trunk.length;
      const i=trunk?r.trunk.at(-1)!:r.head;
      const box=r.geo[i].boundingBox!,at=r.parts[i].at;
      const x=trunk?(box.min.x+box.max.x)*.5:r.muzzle[0]-at[0];
      const y=trunk?box.min.y:r.muzzle[1]-at[1],o=i*12+4;
      const high=k*(x*m[o]+y*m[o+1]+m[o+3]);
      if(left===34)assert.ok(Math.abs(high-level)<.069,species+' reaches the plate');
      else assert.ok(high-level>.187,species+' lifts a bite');
    }
  }
});

test('food in the mouth batches by kind, goes away after swallowing and releases every prop',()=>{
  const scene=new THREE.Scene(),bites=new Mouthfuls(scene);
  const frame=(left:number)=>{
    bites.begin();
    for(const species of ['giraffe','giraffe','zebra','penguin'] as const)
      bites.show(species,mealAt(left,.1),new THREE.Vector3(51,1,22),.25,1,false);
    bites.flush();
  };
  frame(41);assert.equal(scene.children.length,0);
  frame(21);assert.equal(scene.children.length,3);
  assert.deepEqual(scene.children.map(m=>(m as THREE.InstancedMesh).count),[2,1,1]);
  frame(1);assert.ok(scene.children.every(m=>!m.visible));
  bites.dispose();assert.equal(scene.children.length,0);
});

test('the dish follows a hill and a cat leaning with it counts the incline only once',()=>{
  const w=field().state.world,r=w.w+1,i=8*r+7;
  const tray=trays([{species:'pallas_cat'}],w.w,8*w.w+7)[0];
  for(const [a,b,c,d] of [[2,2,2,2],[2,3,2,3],[3,2,3,2],[2,2,3,3],[2,3,3,2]]){
    w.heights[i]=a;w.heights[i+1]=b;w.heights[i+r]=c;w.heights[i+r+1]=d;
    const {sx,sz,z}=traySurface(w,tray), {x,y}=tray;
    const n=new THREE.Vector3(-sx,1,-sz).normalize();
    const tip=new THREE.Vector3(x,z,y);
    for(let j=0;j<48;j++){
      const angle=j*Math.PI/24;
      const p=new THREE.Vector3(.28*tray.scale*Math.cos(angle),0,.28*tray.scale*Math.sin(angle));
      p.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),n)).add(tip);
      assert.ok(p.y>=groundY(w,p.x,p.z)-1e-6,'even the uphill edge is above the soil');
    }
    if(a+d!==b+c)continue;
    for(const off of [-.32,.32])for(const scale of [.34,.75]){
      const root=new Float32Array(12);
      root[1]=scale*n.x;root[5]=scale*n.y;root[9]=scale*n.z;
      root[3]=x+off;root[7]=groundY(w,x+off,y-off);root[11]=y-off;
      assert.ok(Math.abs(biteHeight(w,tray,root,scale)*scale-.107*tray.scale)<1e-5);
    }
  }
});
