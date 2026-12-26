import test from 'node:test';
import assert from 'node:assert/strict';
import { CLIMATES, LANDSCAPES, type ZooDesign, newDesign, readDesign } from '../src/content/zoo-design.ts';
import { PROPS } from '../src/content/props.ts';
import { growsOn } from '../src/core/roots.ts';
import { customGame, customLand } from '../src/sim/designer.ts';
import { loadSim, createSim, saveSim } from '../src/sim/sim.ts';
import { plantSite, waterAt } from '../src/sim/world.ts';
import { designFile, readDesignFile } from '../src/ui/design-file.ts';

const inlet=():ZooDesign=>{
  const d:ZooDesign={...newDesign(),terrain:'plain',trees:0,hills:0,water:0,size:40,clearing:6,seed:'Inlet'};
  for(let y=7;y<30;y++)for(let x=6;x<12;x++){
    if(x===11&&y%9<5)continue;
    d.marks[y*40+x]='fresh';d.marks[y*40+x+19]='salt';
  }
  for(let x=4;x<16;x++)d.marks[18*40+x]=x>=6&&x<12?'bridge':'path';
  for(let y=8;y<16;y++){
    d.marks[40*y+5]='land';d.marks[40*y+31]='sand';d.marks[40*y+24]='forest';
  }
  return d;
};

test('shore planting keeps a hand-drawn pond and sea distinct, preserves brush strokes and leaves the middle open',()=>{
  const d=inlet();
  const before=customLand(d);
  assert.deepEqual(customLand(readDesignFile(designFile(d))!),before);
  assert.ok(!readDesign({...d,banks:'dense'}));
  const low=customLand({...d,banks:'low'}), trees=customLand({...d,banks:'wooded'});
  for(const {world:w,plants} of [trees,low]){
    assert.deepEqual(w.heights,before.world.heights);
    assert.deepEqual(w.path,before.world.path);
    const fresh=new Set<string>(),salt=new Set<string>();
    for(const p of plants){
      const water=waterAt(w,p.tile);
      assert.ok(growsOn(PROPS[p.def],water),p.def);
      assert.ok(!w.path[p.tile]);
      if(water==='salt')salt.add(p.def);
      if(water==='fresh')fresh.add(p.def);
      if(water)assert.ok(![8,27].includes(p.tile%40)||p.tile/40<10||p.tile/40>=27);
    }
    assert.ok(fresh.has('water_lily')||fresh.has('spatterdock'));
    assert.ok(salt.has('surfgrass')||salt.has('sea_palm'));
    assert.ok([...fresh].every(k=>!salt.has(k)));
    for(const k of Object.keys(d.marks).map(Number)){
      assert.equal(w.terrain[k],before.world.terrain[k]);
      if(['forest','land','sand'].includes(d.marks[k]))
        assert.deepEqual(plants.filter(p=>p.tile===k),before.plants.filter(p=>p.tile===k));
    }
  }
  const tall=(land:typeof trees)=>land.plants.filter(p=>land.world.owned[p.tile]&&!d.marks[p.tile]&&PROPS[p.def].height>1);
  assert.equal(tall(low).length,0);
  assert.ok(tall(trees).length>4);
});

test('shore trees, ground cover and water plants respect the climate, substrate, opening paths and clear space',()=>{
  for(const climate of Object.keys(CLIMATES) as ZooDesign['climate'][])
  for(const terrain of Object.keys(LANDSCAPES) as ZooDesign['terrain'][]){
    const d:ZooDesign={...newDesign(),size:56,climate,terrain,hills:87,water:72,trees:71,clearing:8,banks:'wooded'};
    const plain=customLand({...d,banks:undefined});
    const {world:w,plants}=customLand(d);
    assert.deepEqual(w.heights,plain.world.heights);
    assert.deepEqual(w.path,plain.world.path);
    for(let i=0;i<w.terrain.length;i++)assert.equal(waterAt(w,i),waterAt(plain.world,i));
    const keys=new Set<number>();
    for(const p of plants){
      const water=waterAt(w,p.tile);
      assert.ok(growsOn(PROPS[p.def],water),p.def);
      assert.ok(!w.path[p.tile]);
      assert.ok(Math.hypot(p.tile%56-28,(52.5-Math.floor(p.tile/56))*.894)>8||!w.owned[p.tile]);
      if(water==='salt')assert.ok(['mussel_bed','surfgrass','irish_moss','sea_palm'].includes(p.def));
      const key=p.tile*5;
      if(p.quarter===undefined){
        for(let j=0;j<4;j++)assert.ok(!keys.has(key+j));
      }else assert.equal(PROPS[p.def].size,1);
      assert.ok(!keys.has(key+4)&&!keys.has(key+(p.quarter??4)));
      keys.add(key+(p.quarter??4));
    }
  }
});

test('the exact shoreline and its small clumps survive a design file, building, saving and starting over',()=>{
  const d:ZooDesign={...inlet(),banks:'wooded'};
  const design=readDesignFile(designFile(d))!;
  assert.deepEqual(design,d);
  const land=customLand(design), s=createSim(customGame(design,true));
  assert.deepEqual(s.state.world,land.world);
  const sites=land.plants.map(p=>({def:p.def,...plantSite(p,d.size)}));
  assert.deepEqual(s.state.props.map(({x,y,def})=>({def,x,y})),sites);
  assert.ok(sites.some(p=>p.x%1===.25));
  const code=saveSim(s),loaded=loadSim(code);
  assert.equal(saveSim(loaded),code);
  assert.equal(saveSim(createSim(customGame(loaded.state.design!,true))),code);
  assert.deepEqual(customLand({...design,banks:undefined}),customLand(inlet()));
});
