import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { build, field, yard } from './fixture-people.ts';
import { DIRS, groundY } from '../src/core/grid.ts';
import { CANOPY_RISE } from '../src/core/aviary.ts';
import { hash2 } from '../src/core/rng.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { AnimalRenderer, rigOf } from '../src/render/animals.ts';
import { art, AssetRegistry } from '../src/render/asset-registry.ts';
import { readModel } from '../src/render/import-model.ts';
import { PATTERNS } from '../src/render/patterns.ts';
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
  await assert.rejects(readModel({...source,scale:-1},cafe),/positive/);
  await assert.rejects(readModel({...source,id:'entrance'},cafe),/Wrong content/);
  await assert.rejects(readModel(source,cafe.slice(0,25)));
  const {body} = library.building(source.id,buildingModel);
  assert.ok(body.attributes.position.count>100 && !body.userData.surfaces);
  assert.equal(library.animal('giraffe',500),null);
});

// The exact exported mesh, inverse binds, weights and UVs. The file holds no
// image: the coat is the giraffe's cell of the painting the herd wears.
async function giraffe() {
  const bytes = readFileSync('src/render/assets/giraffe.glb');
  const document = JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert.equal(document.images,undefined);
  assert.equal(document.extensionsRequired,undefined);
  assert.equal(document.nodes[document.scenes[0].nodes[0]].extras.zooCoat,'FFE2B7');
  const drawing = await readModel({kind:'species',id:'giraffe',scale:1,enter:122,leave:104},
    Uint8Array.from(bytes).buffer);
  assert.ok(drawing.kind === 'species');
  return drawing;
}

test('the near giraffe has a weighted full skeleton and changes detail with hysteresis', async () => {
  const library = new AssetRegistry(), entry = await giraffe();
  library.register(entry);
  assert.equal(library.animal('giraffe',121),null);
  assert.equal(library.animal('giraffe',123),entry);
  assert.equal(library.animal('giraffe',111,true),entry);
  assert.equal(library.animal('giraffe',103,true),null);
  assert.equal(library.animal('okapi',2000),null);
  const model = entry.model;
  assert.ok(model.geometry.index!.count/3 < 14000);
  for (const p of rigOf('giraffe',true,false).parts) {
    const bone = model.bones.find(b => b.name===p.name);
    assert.ok(bone && !bone.extent.isEmpty(),p.name);
  }
  assert.ok(model.geometry.attributes.skinWeight.array.some(v => v>.01 && v<.99));
  // Body and legs lie inside the plate. The face, ears, hooves and tail are paint only.
  assert.equal(model.plate?.cell,Object.keys(PATTERNS).indexOf('giraffe'));
  assert.ok(model.plate.bare.r>.9 && model.plate.bare.b<.6 && !model.material.map);
  const uv = model.geometry.attributes.uv, at = model.geometry.attributes.position;
  let coated = 0;
  for (let i=0; i<uv.count; i++) {
    if (uv.getX(i)<0) continue;
    coated++;
    const [x0,y0,x1,y1] = PATTERNS.giraffe;
    assert.ok(uv.getX(i)<=1 && uv.getY(i)>=0 && uv.getY(i)<=1);
    // The side elevation the herd projects, give or take the wrap over the back.
    assert.ok(Math.abs(x0+uv.getX(i)*(x1-x0)-at.getX(i))<.35 && Math.abs(y0+uv.getY(i)*(y1-y0)-at.getY(i))<.35);
  }
  assert.ok(coated>1500 && coated<uv.count);
});

async function registeredGiraffe() {
  const existing = art.animal('giraffe', Infinity);
  if (existing) return existing;
  const entry = await giraffe();
  art.register(entry);
  return entry;
}

test('the same giraffe stays posed, picked, grounded and selectable across detail switches and removal', async () => {
  const entry = await registeredGiraffe();
  const sim = field(), a = spawnAnimal(sim,'giraffe','m',16,16);
  const scene = new THREE.Scene(), view = new AnimalRenderer(scene);
  view.age = () => 9;
  const actors = () => scene.children.filter((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh);
  const parts = () => scene.children.reduce((n,m) => n+(m instanceof THREE.InstancedMesh ? m.count : 0),0);
  const step = (dots:number) => { sim.state.tick++; view.sync(sim,1,sim.state.tick*.1,.1,dots); };
  step(24);
  assert.equal(actors().length,0);
  assert.ok(parts()>8);
  step(216);
  assert.equal(actors().length,1);
  assert.equal(parts(),0);
  const actor = actors()[0];
  assert.equal(actor.geometry,entry.model.geometry);
  const old = actor.skeleton.bones.find(b => b.name==='head')!.matrixWorld.clone();
  const ray = new THREE.Ray(new THREE.Vector3(a.x,9,a.y),new THREE.Vector3(0,-1,0));
  assert.equal(view.pick(ray)?.id,a.id);
  const box = view.screenBox(a.id,(x,y) => ({x,y}))!;
  assert.ok(box.b-box.t>1 && box.r>box.l);
  for (const act of ['walk','eat','drink','roar','sleep','idle'] as const) {
    a.act = act;
    for (let i=0; i<20; i++) step(216);
    assert.equal(actors()[0],actor);
    assert.ok(actor.frustumCulled && actor.boundingSphere);
    const point = new THREE.Vector3();
    for (let i=0;i<actor.geometry.attributes.position.count;i++) {
      assert.ok(actor.boundingSphere.containsPoint(actor.getVertexPosition(i,point)),act+' vertex '+i);
    }
    actor.computeBoundingBox();
    const b=actor.boundingBox!, floor=groundY(sim.state.world,a.x,a.y);
    assert.ok(b.min.y-floor>-.18 && b.min.y-floor<.1 && b.max.y-floor<3.5,act+' sole '+(b.min.y-floor));
    assert.ok(b.min.x>13 && b.max.x<19 && b.min.z>13 && b.max.z<19);
    assert.ok(!old.equals(actor.skeleton.bones.find(b => b.name==='head')!.matrixWorld));
  }
  const portrait = view.portraitModel('giraffe').children[0] as THREE.Mesh;
  assert.ok(portrait.geometry.attributes.uv);
  assert.ok(!portrait.geometry.attributes.skinWeight);
  assert.ok(portrait.geometry.boundingBox!.max.y>1);
  assert.equal(portrait.geometry.attributes.position.count,actor.geometry.attributes.position.count);
  step(22);
  assert.equal(actors().length,0);
  assert.equal(actor.parent,null);
  assert.ok(parts()>8);
  step(245);
  assert.equal(actors().length,1);
  sim.state.animals.splice(0);
  step(245);
  assert.equal(actors().length,0);
  assert.equal(view.pick(ray),null);
  view.dispose();
});

test('a giraffe folds its neck below the heated house roof at both detail levels', async () => {
  await registeredGiraffe();
  for (const rot of [0, 1, 2, 3] as const) {
    const sim = field();
    yard(sim, 10, 10, 12, 12, 'steel_mesh', 'savanna');
    build(sim, 'heated_house', 15, 15, rot);
    const a = spawnAnimal(sim, 'giraffe', rot < 2 ? 'm' : 'f', 13, 13, { ageYears: 8 });
    const [bx, bz] = DIRS[rot], floor = groundY(sim.state.world, 16, 16);
    // An outside lane, facing the door. Exercise both the standing and
    // lying naps a giraffe might otherwise choose in the open.
    a.x = a.px = 16 + bx * .375 - bz * .75;
    a.y = a.py = 16 + bz * .375 + bx * .75;
    a.heading = Math.atan2(-bz, -bx);
    a.act = 'sleep'; a.plan = 'shelter';
    while (Math.floor(2 * hash2(a.id, a.actUntil, 7)) !== rot % 2) a.actUntil++;
    const scene = new THREE.Scene(), view = new AnimalRenderer(scene);
    const step = (dots: number) => {
      sim.state.tick++;
      view.sync(sim, 1, sim.state.tick / 10, .1, dots);
      return view.topOf(a.id)!.y - floor;
    };
    for (const dots of [22, 240]) {
      const high = step(dots);
      assert.ok(high > .55 && high < .98, `roof at rotation ${rot}, ${dots} px, top ${high}`);
      assert.ok(view.framing(sim, a).tucked);
      const skin = scene.children.find(m => m instanceof THREE.SkinnedMesh);
      assert.equal(!!skin, dots === 240);
      if (skin) {
        skin.computeBoundingBox();
        const box = skin.boundingBox!;
        assert.ok(box.min.y - floor > -.07 && box.min.y - floor < .05);
        assert.ok(box.min.x > 15.1 && box.max.x < 16.9 && box.min.z > 15.1 && box.max.z < 16.9);
        const head = skin.skeleton.bones.find(b => b.name === 'head')!.matrixWorld.elements;
        const hips = skin.skeleton.bones.find(b => b.name === 'torso')!.matrixWorld.elements;
        assert.ok((head[12] - hips[12]) * bx + (head[14] - hips[14]) * bz > .2, 'muzzle over the rump');
      }
    }
    for (const act of ['walk', 'sleep', 'walk'] as const) {
      a.act = act;
      for (let i = 0; i < 25; i++) assert.ok(step(i % 2 ? 240 : 22) < .98, act);
    }
    a.x = a.px = 16 - bx * 3; a.y = a.py = 16 - bz * 3;
    a.plan = null; a.act = 'idle';
    for (let i = 0; i < 20; i++) step(220);
    assert.ok(step(220) > 1.7, 'back to full height outside');
    view.dispose();
  }
});

test('a giraffe ducks under a canopy walk and straightens beyond the beams', async () => {
  await registeredGiraffe();
  for (const east of [true, false]) {
    const sim = field(), w = sim.state.world;
    const e = yard(sim, 10, 10, 12, 12, 'steel_mesh', 'savanna');
    const a = spawnAnimal(sim, 'giraffe', 'm', 13, 13, { ageYears: 8 });
    const from = east ? 15*w.w+10 : 10*w.w+15;
    e.aviary = { from, to: from+11*(east?1:w.w), raised: true, closed: false, style: 'brass' };
    const view = new AnimalRenderer(new THREE.Scene());
    a.act = 'walk';
    a.heading = east ? Math.PI / 2 : 0;
    for (const offset of [-3,-1.18,0,.6,3]) {
      a.x = a.px = 15.5 + (east ? 0 : offset);
      a.y = a.py = 15.5 + (east ? offset : 0);
      for (const dots of [22,240]) {
        for (let i=0;i<12;i++) {
          sim.state.tick++;
          view.sync(sim, 1, sim.state.tick / 10, .1, dots);
        }
        const top = view.topOf(a.id)!.y - groundY(w,a.x,a.y);
        assert.ok(Math.abs(offset)===3 ? top > 1.7 : top < CANOPY_RISE-.08, `height ${top} at ${offset}, ${dots}px`);
      }
    }
    view.dispose();
  }
});

test('the model workshop writes its anchors without Blender and explains a missing runner', () => {
  const bake = (args: string[], env: Record<string,string>) => spawnSync(process.execPath,['tools/blender/bake.mjs',...args],
    {encoding:'utf8', env:{...process.env, BLENDER:'', ZOO_BPY_PYTHON:'', ...env}});
  assert.equal(bake(['--anchors-only'],{}).status,0);
  const anchors = JSON.parse(readFileSync('.tmp/blender/anchors.json','utf8'));
  const rig = rigOf('giraffe',true,false);
  assert.deepEqual(anchors.giraffe.bones.map((b: {name:string}) => b.name),rig.parts.map(p => p.name));
  assert.equal(anchors.giraffe.feet.length,4);
  assert.deepEqual(anchors.giraffe.plate.frame,PATTERNS.giraffe);
  assert.ok(Math.abs(anchors.giraffe.box.max[1]-rig.box.max.y)<1e-6 && anchors.giraffe.len===rig.spec.len);
  assert.deepEqual(Object.keys(anchors).sort(),['giraffe','rainforest_cafe']);
  assert.deepEqual(anchors.rainforest_cafe.seats,SEATS.rainforest_cafe);
  const missing = bake([],{BLENDER:'.tmp/blender/no-such-blender'});
  assert.equal(missing.status,1);
  assert.match(missing.stderr,/BLENDER is not a Blender executable/);
  const both = bake([],{BLENDER:'a', ZOO_BPY_PYTHON:'b'});
  assert.equal(both.status,1);
  assert.match(both.stderr,/not both/);
  const wrong = bake([],{ZOO_BPY_PYTHON:process.execPath});
  assert.equal(wrong.status,1);
  assert.match(wrong.stderr,/cannot import bpy/);
});
