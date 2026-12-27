import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { COAST_SEAS } from '../src/content/ids.ts';
import { strokePower } from '../src/core/strokes.ts';
import { AnimalRenderer, rigOf } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue, type Rig } from '../src/render/animals-motion.ts';
import { BEND_FLOATS, bendPortrait } from '../src/render/animals-skin.ts';
import { Herd } from '../src/render/view-herd.ts';
import { Shade } from '../src/render/view-shade.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { field } from './fixture-people.ts';

function rim(r: Rig, part: number, x: number) {
  const origin = new THREE.Vector3(...r.parts[part].at),
    points = new Map<string, number>();
  const { position } = r.geo[part].attributes;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).add(origin);
    if (Math.abs(p.x - x) < 1e-5) points.set([p.y, p.z].map((n) => Math.round(n * 1e5)).join(), i);
  }
  return points;
}

function posed(r: Rig, part: number) {
  const mesh = r.geo[part].clone();
  bendPortrait(mesh, r.joints, r.bindings![part]);
  const m = r.joints.m,
    i = part * 12;
  mesh.applyMatrix4(
    new THREE.Matrix4().set(
      m[i],
      m[i + 1],
      m[i + 2],
      m[i + 3],
      m[i + 4],
      m[i + 5],
      m[i + 6],
      m[i + 7],
      m[i + 8],
      m[i + 9],
      m[i + 10],
      m[i + 11],
      0,
      0,
      0,
      1,
    ),
  );
  return mesh;
}

test('shared rings stay watertight on a turning, growing swimmer through an entire stroke', () => {
  const a = new THREE.Vector3(),
    b = new THREE.Vector3();
  let joins = 0;
  for (const id of [...COAST_SEAS, 'whale_shark', 'manatee', 'dugong', 'dolphin', 'pacific_dolphin'] as const) {
    const continuous = rigOf(id, true, false).spec.continuous;
    const dolphin = id === 'dolphin' || id === 'pacific_dolphin';
    const sirenian = id === 'manatee' || id === 'dugong';
    if (dolphin || sirenian) assert.ok(continuous, id + ' needs a shared skin');
    if (!continuous) continue;
    for (const young of [true, false]) {
      const r = rigOf(id, true, young);
      const seams = [...r.tail, ...r.neck, r.head].filter(child => child >= 0).flatMap((child) => {
        const parent = r.parts[child].parent,
          x = r.parts[child].at[0];
        const left = rim(r, parent, x),
          right = rim(r, child, x);
        // A forked fin overlaps the peduncle and has no shared cross section.
        if (child === r.tail.at(-1) && ['xiphactinus', 'helicoprion', 'leedsichthys', 'whale_shark'].includes(id)) return [];
        const shared = Array.from(left.keys()).filter((key) => right.has(key));
        assert.ok(shared.length >= 12, id + ' ' + r.parts[child].name + ' ' + shared.length);
        return [{ parent, child, index: shared.map((key) => [left.get(key)!, right.get(key)!]) }];
      });
      if (dolphin) assert.equal(seams.length, 4, 'skull, peduncle and flukes must stay connected');
      if (sirenian) assert.equal(seams.length, 3, id + ' keeps its neck and tail connected');
      joins += seams.length;
      for (let i = 0; i <= 8; i++) {
        const c: Cue = {
          act: 'swim',
          t: 1 + i * 0.13,
          dt: Infinity,
          seed: 0.23,
          style: 0.81,
          phase: i / 8,
          speed: 1,
          mv: 1,
          run: 0,
          reach: 1,
          turn: Math.sin(i * 0.8),
          climb: Math.cos(i * 0.8),
          air: 0.08,
          dry: 0,
          over: 0,
          leaps: 0,
          spin: 0,
          look: 0.24,
          grown: young ? 0.12 : 1,
          male: true,
          slope: 0,
          bank: 0,
          droop: 0,
          p: newPose(),
          power: 1,
        };
        settle(r, c);
        animate(r, c);
        const sections = r.parts.map((_, n) => posed(r, n));
        for (const { parent, child, index } of seams)
          for (const pair of index)
            for (const attr of dolphin || sirenian ? ['position', 'normal', 'color'] : ['position', 'normal']) {
              a.fromBufferAttribute(sections[parent].attributes[attr], pair[0]);
              b.fromBufferAttribute(sections[child].attributes[attr], pair[1]);
              assert.ok(a.distanceTo(b) < 0.00002, id + ' ' + r.parts[child].name + ' ' + attr + ' ' + a.distanceTo(b));
            }
        for (const g of sections) g.dispose();
      }
    }
  }
  assert.ok(joins > 60);
});

test('sim and renderer share individual strokes, including a quiet glide', () => {
  for (const id of COAST_SEAS) {
    const wave = Array.from({ length: 240 }, (_, i) => strokePower(id, 42, i));
    assert.ok(Math.min(...wave) >= 0 && Math.min(...wave) < 0.6 && Math.max(...wave) === 1, id);
    assert.notDeepEqual(
      wave,
      wave.map((_, i) => strokePower(id, 43, i)),
    );
    for (let i = 1; i < wave.length; i++) assert.ok(Math.abs(wave[i] - wave[i - 1]) < 0.45, id);
  }
  assert.equal(strokePower('orca', 1, 500), 1);
});

test('per-actor skin data stays aligned with the herd on resize, reorder and removal', () => {
  const sim = field(),
    shade = new Shade(),
    herd = new Herd(new THREE.Scene(), shade),
    actors = new AnimalRenderer(herd.pen);
  const pack = herd as unknown as { parts: { value: THREE.DataTexture }; bends: { value: THREE.DataTexture | null } };
  const verify = () => {
    actors.sync(sim, 1, 1, 0.016);
    herd.gather();
    const parts = pack.parts.value.image.data as Float32Array;
    const skin = pack.bends.value?.image.data as Float32Array | undefined;
    let count = 0;
    for (const o of herd.pen.children) {
      if (!(o instanceof THREE.InstancedMesh) || !o.userData.coatSeeds) continue;
      for (let i = 0; i < o.count; i++, count++) {
        const buf = o.userData.bends as Float32Array | undefined;
        assert.equal(parts[count * 16 + 11] >= 4, !!buf);
        if (!buf) continue;
        assert.ok(skin && skin[count * BEND_FLOATS + 3] > 0);
        const row = skin.subarray(count * BEND_FLOATS, (count + 1) * BEND_FLOATS);
        assert.ok(row.every(Number.isFinite));
        assert.deepEqual(row, buf.subarray(i * BEND_FLOATS, (i + 1) * BEND_FLOATS));
      }
    }
    return count;
  };
  // A bird stays rigid all over. A zebra bends at the neck, tail and legs
  // and nowhere else, so both kinds of part sit side by side in the herd.
  spawnAnimal(sim, 'flamingo', 'm', 7, 7);
  spawnAnimal(sim, 'zebra', 'm', 8, 8);
  spawnAnimal(sim, 'yutyrannus', 'm', 9, 9);
  const initial = verify();
  for (let i = 0; i < 18; i++) spawnAnimal(sim, 'yutyrannus', 'm', 10 + i, 10);
  const expanded = verify();
  assert.ok(expanded > initial + 128);
  sim.state.animals.reverse();
  assert.equal(verify(), expanded);
  sim.state.animals.splice(0, sim.state.animals.length - 1);
  assert.ok(verify() < initial);
  assert.equal(pack.bends.value, null);
  actors.dispose();
  herd.dispose();
  shade.dispose();
});

test('crocodilian skin joins the neck and four tail sections while the jaw and feet move independently', () => {
  for (const id of ['crocodile', 'alligator', 'spectacled_caiman', 'saltwater_crocodile', 'gharial'] as const) {
    const r = rigOf(id, true, false);
    const links = (name: string) => r.bindings![r.byName.get(name)!].links.map(l => (l.undo ? '-' : '+') + r.parts[l.index].name);
    assert.deepEqual(links('torso').sort(), ['+neck', '+tail'], id);
    assert.deepEqual(links('neck'), ['-neck', '+head'], id);
    assert.deepEqual(links('head'), ['-head'], id);
    assert.deepEqual(links('jaw'), [], id);
    for (const leg of r.legs) assert.deepEqual(r.bindings![leg.lower].links, [], id);
    assert.deepEqual(links('tail'), ['-tail', '+tail2'], id);
    assert.deepEqual(links('tail2'), ['-tail2', '+tail3'], id);
    assert.deepEqual(links('tail3'), ['-tail3', '+tail4'], id);
    assert.deepEqual(links('tail4'), ['-tail4'], id);
  }
});

test('a zebra bends its neck, the root of its tail and its legs, and nothing else', () => {
  const r = rigOf('zebra', true, false),
    part = (name: string) => r.byName.get(name)!;
  const links = (name: string) => r.bindings![part(name)].links.map((l) => (l.undo ? '-' : '+') + r.parts[l.index].name);
  assert.deepEqual(links('torso'), []);
  assert.deepEqual(links('head'), []);
  for (const which of ['front', 'hind']) for (const side of ['R', 'L']) {
    assert.deepEqual(links(which + 'Upper' + side), ['-' + which + 'Upper' + side, '+' + which + 'Lower' + side]);
    assert.deepEqual(links(which + 'Lower' + side), ['-' + which + 'Lower' + side]);
  }
  assert.deepEqual(links('neck'), ['-neck', '+head']);
  assert.deepEqual(links('tail'), ['-tail']);
  for (const name of ['torso', 'head', 'earR']) assert.ok(!r.geo[part(name)].userData.flexible, name);
  for (const name of ['neck', 'tail', 'frontUpperR', 'hindLowerL']) assert.ok(r.geo[part(name)].userData.flexible, name);
  assert.ok(!rigOf('flamingo', true, false).bindings);
  // No link on a head set straight on the body: tusks and ears ride on it.
  const elephant = rigOf('elephant', true, false);
  assert.deepEqual(elephant.bindings![elephant.head].links, []);

  // Along the neck from the shoulders: the buried end stays where the body
  // is, the far end goes all the way, and a nod only moves the last of it.
  const neck = part('neck'),
    at = r.parts[neck].at,
    to = r.parts[r.head].at,
    axis = new THREE.Vector2(to[0] - at[0], to[1] - at[1]),
    reach = axis.length();
  axis.normalize();
  const rest = r.geo[neck].attributes.position,
    along = (i: number) => (rest.getX(i) * axis.x + rest.getY(i) * axis.y) / reach;
  const bent = (turn: (j: Rig['joints']) => void) => {
    const g = r.geo[neck].clone();
    r.joints.reset();
    turn(r.joints);
    bendPortrait(g, r.joints, r.bindings![neck]);
    r.joints.reset();
    return g.attributes.position;
  };
  const p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    undo = new THREE.Matrix4().makeRotationZ(0.9);
  const lowered = bent((j) => (j.rz[neck] = -0.9));
  let held = 0,
    free = 0;
  for (let i = 0; i < rest.count; i++) {
    p.fromBufferAttribute(rest, i);
    q.fromBufferAttribute(lowered, i);
    if (along(i) < -0.07) { held++; assert.ok(q.distanceTo(p.applyMatrix4(undo)) < 1e-4); }
    else if (along(i) > 0.56) { free++; assert.ok(q.distanceTo(p) < 1e-4); }
  }
  assert.ok(held > 8 && free > 100, `${held} ${free}`);
  const nodded = bent((j) => (j.rz[r.head] = 0.5));
  let still = 0,
    turned = 0;
  for (let i = 0; i < rest.count; i++) {
    const d = p.fromBufferAttribute(rest, i).distanceTo(q.fromBufferAttribute(nodded, i));
    if (along(i) < 0.7) { still++; assert.ok(d < 1e-4); }
    else if (d > 0.01) turned++;
  }
  assert.ok(still > 100 && turned > 20, `${still} ${turned}`);
});

test('elephant trunk joints remain closed as a calf or adult scoops and sprays water',()=>{
  const a=new THREE.Vector3(),b=new THREE.Vector3();
  for(const id of ['elephant','asian_elephant'] as const)for(const young of [false,true]){
    const r=rigOf(id,true,young);
    assert.equal(r.trunk.length,3);
    const edges=r.trunk.map(part=>{
      const out=new Map<string,number>(),p=r.geo[part].attributes.position;
      const base=new THREE.Vector3(...r.parts[part].at);
      for(let i=0;i<p.count;i++){
        const k=a.fromBufferAttribute(p,i).add(base).toArray().map(v=>Math.round(v*1e5)).join(',');
        out.set(k,i);
      }
      return out;
    });
    const shared=edges.slice(1).map((edge,k)=>
      [...edge].flatMap(([p,i])=>edges[k].has(p)?[[edges[k].get(p)!,i]]:[]));
    for(const ring of shared)assert.equal(ring.length,14,id+' has a full ring of shared vertices');
    for(let k=0;k<=12;k++){
      const lift=k/12;
      const cue:Cue={t:17+lift,dt:Infinity,seed:.28,style:.1,phase:.32,speed:0,mv:0,run:0,
        reach:1,turn:0,climb:0,air:0,dry:1,over:0,leaps:0,spin:0,look:0,grown:young?.12:1,
        male:true,slope:0,bank:0,droop:0,p:newPose(),power:1,act:'drink',shower:{lift,spray:lift}};
      settle(r,cue);
      animate(r,cue);
      const parts=r.trunk.map(i=>posed(r,i));
      shared.forEach((ring,i)=>{
        for(const [p,q] of ring)for(const key of ['position','normal']){
          a.fromBufferAttribute(parts[i].attributes[key],p);
          b.fromBufferAttribute(parts[i+1].attributes[key],q);
          assert.ok(a.distanceTo(b)<.00003,id+' joint '+i+' at '+lift+' '+key+' '+a.distanceTo(b));
        }
      });
      parts.forEach(g=>g.dispose());
    }
  }
});
