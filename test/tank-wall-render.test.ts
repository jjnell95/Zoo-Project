import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { vEdge } from '../src/core/grid.ts';
import { BARRIERS, BARRIER_IDS } from '../src/content/index.ts';
import { barrierHeight } from '../src/content/barriers.ts';
import { barrierModel } from '../src/render/models.ts';
import { Ground } from '../src/render/view-ground.ts';
import { Shade } from '../src/render/view-shade.ts';
import { Barriers, Stuff } from '../src/render/view-objects.ts';
import { field, yard } from './fixture-people.ts';

test('the planted side changes when the next tank comes and goes without replacing the existing panel',()=>{
  const s=field(),edge=vEdge(s.state.world,17,14);
  yard(s,9,10,8,7,'reef_wall');
  const scene=new THREE.Scene(),shade=new Shade(),stuff=new Stuff(shade),ground=new Ground(scene,shade,s);
  const walls=new Barriers(scene,stuff,ground);
  function batch(wet:number){
    ground.readTiles(s);
    walls.sync(s);
    const wall=walls['all'].get(edge)!;
    assert.equal(wall.wet,wet);
    return wall.body.pool;
  }
  try{
    const old=batch(1);
    yard(s,17,10,8,7,'reef_wall');
    const twice=batch(2);
    assert.notEqual(old,twice);
    assert.ok(s.undo().ok);assert.equal(batch(1),old);
    assert.ok(s.redo().ok);assert.equal(batch(2),twice);
  }finally{
    walls.dispose();ground.dispose();stuff.dispose();shade.dispose();
  }
});

test('all wet and dry rock variants meet the coping, hold the water line and stay in budget',()=>{
  for(const id of BARRIER_IDS.filter(id=>BARRIERS[id].tank&&!BARRIERS[id].view)){
    for(let variant=0;variant<8;variant++)for(const wet of [0,1,2]){
      const {body,glass}=barrierModel(id,false,variant,wet),box=body.boundingBox!;
      assert.equal(glass,undefined);
      assert.ok(box.min.x>-.72&&box.max.x<.72&&box.min.z>-.52&&box.max.z<.52);
      assert.ok(Math.abs(box.max.y-barrierHeight(id))<.05);
      assert.ok(body.attributes.position.count/3<=820);
      assert.ok(body.attributes.normal.array.every(Number.isFinite));
      assert.ok(barrierModel(id,true,variant,wet).body.attributes.position.count/3<=1200);
    }
  }
});
