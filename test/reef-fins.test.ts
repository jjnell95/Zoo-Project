import test from 'node:test';
import assert from 'node:assert/strict';
import type { SpeciesId } from '../src/core/types.ts';
import { animate, newPose, settle, type Cue } from '../src/render/animals-motion.ts';
import { rigOf } from '../src/render/animals.ts';
import { LAGOON_FISH_RIGS } from '../src/render/animals-lagoon-fish.ts';
import { SURFACE } from '../src/render/animals-surfaces.ts';

const group=Object.keys(LAGOON_FISH_RIGS) as SpeciesId[];
function pose(t:number,extra:Partial<Cue>={}):Cue{
  return {act:'swim',phase:t,seed:0,t,dt:Infinity,style:.2,speed:0,mv:0,run:0,
    reach:1,turn:0,climb:0,air:0,dry:0,over:0,leaps:0,spin:0,look:0,grown:1,male:true,
    slope:0,bank:0,droop:0,p:newPose(),...extra};
}
function sample(id:SpeciesId,c:Cue){
  const r=rigOf(id,true,false);
  settle(r,c);
  const j=animate(r,c);
  assert.ok(j.m.every(Number.isFinite),id);
  const l=j.at('coverL'),right=j.at('coverR');
  assert.ok(Math.abs(j.ry[l]+j.ry[right])<1e-6);
  return {open:-j.rz[r.jaw],flare:j.ry[right],balance:j.rx[j.at('pelvicR')]+j.rx[j.at('pelvicL')]};
}
test('reef fish draw water, then open their gill covers. Both pelvic fins balance a turn.',()=>{
  for(const id of group){
    const inhale=sample(id,pose(.242)),exhale=sample(id,pose(.59));
    assert.ok(inhale.open>exhale.open+.03,id);
    assert.ok(exhale.flare>inhale.flare+.07,id);
    const l=sample(id,pose(.1,{turn:.56})),r=sample(id,pose(.1,{turn:-.56}));
    assert.ok(l.balance*r.balance<-.01,id);
    assert.ok(sample(id,pose(.242,{act:'sleep'})).open<inhale.open,id);
  }
});

test('food, a cleaning client and a surface insect each time the lower jaw',()=>{
  const bite={angle:.5,pitch:.5,engage:1,reach:1,jaw:1,cycle:.16};
  for(const id of ['parrotfish','copperband','yellow_tang','mandarinfish','regal_angelfish',
    'emperor_angelfish','powder_blue_tang','foxface','sixline_wrasse'] as const){
    const at=(jaw:number)=>sample(id,pose(.2,{act:'enrich',reefBite:{...bite,jaw}}));
    assert.ok(at(1).open-at(0).open>.22,id);
  }
  const hunt={t:35,lunge:1,angle:.29,insect:0,catching:1};
  assert.ok(sample('archerfish',pose(.4,{act:'enrich',hunt})).open>.29);
  const station={offer:1,stroke:1,along:.38,working:true,side:1 as const};
  assert.ok(sample('cleaner_wrasse',pose(.4,{act:'groom',station})).open>.17);
});

test('scales stay on the flanks and tail stock, leaving the fins, eyes and smooth mandarinfish bare',()=>{
  for(const id of group){
    const r=rigOf(id,true,false);
    const sides=new Set([SURFACE.broadScales,SURFACE.fineScales]);
    let tris=0,close=0;
    for(const [i,p] of r.parts.entries()){
      const mesh=r.geo[i],near=mesh.userData.close(Infinity);
      tris+=mesh.attributes.position.count/3;
      close+=near.attributes.position.count/3;
      const scaled=id!=='mandarinfish'&&(p.name==='torso'||p.name==='tail');
      assert.equal(sides.has(mesh.userData.coat),scaled,id+' '+p.name);
      for(const attr of ['position','normal','color'])assert.ok(near.attributes[attr].array.every(Number.isFinite));
    }
    assert.ok(tris<=6200&&close>tris&&close<19500,id+' '+tris+' / '+close);
  }
});
