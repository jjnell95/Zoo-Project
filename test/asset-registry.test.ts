import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { AssetRegistry } from '../src/render/asset-registry.ts';
import { readModel } from '../src/render/import-model.ts';
import { SEATS } from '../src/render/models-seats.ts';
import { buildingModel } from '../src/render/models.ts';
import { version } from '../src/render/view-lite.ts';
import { markMaterials } from '../src/render/view-masonry.ts';

const source = {kind:'building', id:'rainforest_cafe', scale:1} as const;
const cafe = Uint8Array.from(readFileSync('src/render/assets/rainforest_cafe.glb')).buffer;

test('the Blender cafe fits its lot and retains all twelve functional seats and surface layers', async () => {
  const library = new AssetRegistry();
  const entry = await readModel(source,cafe);
  assert.ok(entry.kind === 'building');
  library.register(entry);
  assert.throws(() => library.register(entry),/Duplicate/);
  const {body} = library.building(source.id,() => assert.fail('unnecessary fallback'));
  assert.equal(body.index,null);
  assert.ok(Math.abs(entry.bounds.max.y-2.16)<.05 && entry.bounds.min.y>-.04);
  const p = body.attributes.position;
  assert.ok(p.count/3<=10000);
  assert.ok(entry.materials.includes('reed_roof_03') && entry.materials.includes('rough_wood'));
  const seats = SEATS.rainforest_cafe!;
  assert.equal(seats.length,12);
  for (const seat of seats) {
    let hits=0;
    for (let i=0; i<p.count; i++) {
      if (Math.abs(p.getY(i)-seat.y)<.002 && Math.hypot(p.getX(i)-seat.x,p.getZ(i)-seat.z)<.073) hits++;
    }
    assert.ok(hits>=6,'missing stool');
  }
  body.setAttribute('aGlow',new THREE.BufferAttribute(new Float32Array(p.count),1));
  markMaterials(body);
  const tags = body.attributes.aGlow.array;
  assert.ok(tags.some(tag => tag===-20) && tags.some(tag => tag===0));
  for (const cell of [.05,.105]) {
    const reduced = version(body,cell);
    assert.ok(reduced.userData.seen>300 && reduced.userData.seen<p.count);
    assert.ok(reduced.attributes.position.array.every(Number.isFinite));
    assert.deepEqual(reduced.boundingBox,body.boundingBox);
  }
});

test('broken, wrongly scaled and mismatched models leave the procedural drawings available', async () => {
  const library = new AssetRegistry();
  await assert.rejects(readModel({...source,scale:2},cafe),/in tiles/);
  await assert.rejects(readModel({...source,id:'entrance'},cafe),/Wrong content/);
  await assert.rejects(readModel(source,cafe.slice(0,25)));
  const {body} = library.building(source.id,buildingModel);
  assert.ok(body.attributes.position.count>100 && !body.userData.surfaces);
  assert.equal(library.animal('giraffe',500),null);
});
