import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SPECIES_IDS } from '../src/content/index.ts';
import type { SpeciesId } from '../src/core/types.ts';
import { AnimalRenderer, rigOf } from '../src/render/animals.ts';
import { Herd } from '../src/render/view-herd.ts';
import { Shade } from '../src/render/view-shade.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { field } from './fixture-people.ts';
import { bendPortrait } from '../src/render/animals-skin.ts';
import { combLocks } from '../src/render/animals-locks.ts';
import { Shape } from '../src/render/animals-rig.ts';
import { hand } from '../src/render/animals-primate.ts';
import type { Rig } from '../src/render/animals-motion.ts';
// @ts-expect-error a plain script, shared with the tools that run without a build
import { untilAct } from '../tools/acts.mjs';

const part = (r: Rig, name: string) => r.byName.get(name)!;
const close = (r: Rig, i: number, until = Infinity) => (r.geo[i].userData.close as (until: number) => THREE.BufferGeometry | null)(until);
const count = (g: THREE.BufferGeometry) => g.attributes.position.count / 3;

/** How far the light breaks where two parts cross: the mean angle, as a cosine, between each corner and the nearest one of the other part within `reach`. */
function seam(r: Rig, geo: readonly THREE.BufferGeometry[], a: number, b: number, reach: number): number {
  const P = geo[a].attributes, Q = geo[b].attributes, A = r.parts[a].at, B = r.parts[b].at; let sum = 0, n = 0;
  const [lo, hi] = [geo[b].boundingBox!.min, geo[b].boundingBox!.max], step = P.position.count > 1500 ? 7 : 1;
  for (let i = 0; i < P.position.count; i += step) {
    let near = reach, hit = -1; const x = P.position.getX(i) + A[0] - B[0], y = P.position.getY(i) + A[1] - B[1], z = P.position.getZ(i) + A[2] - B[2];
    if (x < lo.x - reach || y < lo.y - reach || z < lo.z - reach || x > hi.x + reach || y > hi.y + reach || z > hi.z + reach) continue;
    for (let j = 0; j < Q.position.count; j++) { const d = Math.hypot(x - Q.position.getX(j), y - Q.position.getY(j), z - Q.position.getZ(j)); if (d < near) { near = d; hit = j; } }
    if (hit < 0) continue; n++; sum += P.normal.getX(i) * Q.normal.getX(hit) + P.normal.getY(i) * Q.normal.getY(hit) + P.normal.getZ(i) * Q.normal.getZ(hit);
  }
  assert.ok(n > 6, `${n} corners along the seam`); return sum / n;
}

test('a shoulder and a haunch run into the body without a crease', () => {
  for (const s of ['gorilla', 'lion', 'elephant'] as const) for (const which of ['frontUpperR', 'hindUpperL']) {
    const r = rigOf(s, true, false), limb = part(r, which), reach = r.spec.len * 0.022, was = seam(r, r.drawn, limb, 0, reach), near = r.parts.map((_, i) => close(r, i)!), now = seam(r, near, limb, 0, reach);
    assert.ok(now > 0.86 && now > was + 0.1, `${s} ${which}: ${was.toFixed(2)} became ${now.toFixed(2)}`);
  }
});

test('the left side is the right side in a mirror, and nothing is dented by joining', () => {
  for (const s of ['gorilla', 'zebra', 'tyrannosaurus', 'giant_tortoise'] as const) {
    const r = rigOf(s, true, false), a = r.geo[part(r, 'hindUpperR')].attributes, b = r.geo[part(r, 'hindUpperL')].attributes;
    assert.equal(a.position.count, b.position.count);
    for (let i = 0; i < a.position.count; i += 3) {
      // The first two corners of each triangle change places, so that it still faces out.
      assert.ok(Math.abs(a.position.getX(i) - b.position.getX(i + 1)) < 1e-6 && Math.abs(a.position.getZ(i) + b.position.getZ(i + 1)) < 1e-6 && Math.abs(a.normal.getZ(i) + b.normal.getZ(i + 1)) < 1e-6);
    }
    r.geo.forEach((g, i) => { const p = g.attributes.position, q = r.drawn[i].attributes.position; if (p.count !== q.count || r.parts[i].side < 0) return; for (let k = 0; k < p.count; k++) { const d = Math.hypot(p.getX(k) - q.getX(k), p.getY(k) - q.getY(k), p.getZ(k) - q.getZ(k)); assert.ok(d < 0.06 * r.spec.len, `${s} ${r.parts[i].name} moved ${d}`); } });
  }
});

test('the skin of a leg stays with the flank at the top and meets the shank at the knee, however far it swings', () => {
  const at = new THREE.Vector3(), m = new THREE.Matrix4();
  for (const s of ['gorilla', 'lion', 'zebra', 'iguanodon'] as const) {
    const r = rigOf(s, true, false), leg = r.legs.find(l => !l.front && l.side > 0)!, J = r.joints, dx = leg.knee[0] - leg.hip[0], dy = leg.knee[1] - leg.hip[1], long = Math.hypot(dx, dy);
    // One small triangle fixed to the thigh, or to the shank, and posed as the shader would.
    const pose = (i: number, x: number, y: number) => {
      const g = new THREE.BufferGeometry(), p = new THREE.BufferAttribute(new Float32Array([x, y, 0]), 3); g.setAttribute('position', p); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1]), 3)); bendPortrait(g, J, r.bindings![i]); return at.fromBufferAttribute(p, 0).clone();
    };
    for (const swing of [-0.7, 0.5, 1.2]) {
      J.reset(); J.rz[leg.upper] = swing; J.rz[leg.lower] = -swing * 0.8;
      const turn = m.makeRotationZ(swing).clone(), top = pose(leg.upper, -dx * 0.2, -dy * 0.2).applyMatrix4(turn);
      assert.ok(Math.hypot(top.x + dx * 0.2, top.y + dy * 0.2) < 1e-4 * long, `${s}: the top of the thigh slides over the flank`);
      const foot = turn.clone().multiply(new THREE.Matrix4().makeTranslation(dx, dy, 0)).multiply(new THREE.Matrix4().makeRotationZ(-swing * 0.8));
      for (const [u, v] of [[0, 0], [0.03, 0.02], [-0.04, 0.01], [0.02, -0.05]]) {
        const a = pose(leg.upper, dx + u * long, dy + v * long).applyMatrix4(turn), b = pose(leg.lower, u * long, v * long).applyMatrix4(foot);
        assert.ok(a.distanceTo(b) < 0.012 * long, `${s}: the knee opens by ${a.distanceTo(b)} at ${swing}`);
      }
    }
    J.reset();
  }
});

const APES: SpeciesId[] = ['gorilla', 'chimpanzee', 'orangutan', 'mandrill', 'lemur', 'red_ruffed', 'patas', 'hamadryas_baboon'];
test('in front of the wildlife camera an animal has more corners, a bounded number, and eyes that still close', () => {
  for (const s of new Set([...APES, ...SPECIES_IDS.filter((_, i) => i % 5 === 0)])) {
    const r = rigOf(s, true, false), near = r.parts.map((_, i) => close(r, i)!); let n = 0, was = 0;
    near.forEach((g, i) => { n += count(g); was += count(r.geo[i]); for (const k of ['position', 'normal', 'color']) assert.ok((g.attributes[k].array as Float32Array).every(Number.isFinite), `${s} ${r.parts[i].name} ${k}`); assert.equal(!!g.userData.eyelids?.length, !!r.geo[i].userData.eyelids?.length, `${s} lids`); });
    assert.ok(n >= was && n < 19500, `${s}: ${was} became ${n}`);
  }
});

test('the close drawing waits for its turn and is only made once', () => {
  const r = rigOf('aardvark', false, true), first = close(r, 0, -1);
  if (first === null) assert.ok(close(r, 0));      // nobody else has drawn this one yet
  assert.equal(close(r, 0, -1), close(r, 0));
});

test('apes and monkeys have fingers and thumbs, up close only, and look at you with both eyes', () => {
  const fist = (s: Shape) => { hand(s, { x: 0, z: 0.1, palm: 0.05, reach: 0.1, skin: '#444444', nail: '#222222' }); return s.build().attributes.position?.count ?? 0; };
  const far = fist(new Shape(false)), day = fist(new Shape(true)), near = fist(new Shape(true, 1.7));
  assert.equal(far, 0); assert.ok(day > 0 && day < 900 && near > day * 1.5, `${day} ${near}`);
  for (const s of APES) {
    const r = rigOf(s, true, false), g = r.geo[r.head], lids = g.userData.eyelids as [number, number][], z = lids.map(([i]) => g.attributes.position.getZ(i));
    assert.ok(lids.length > 60 && z.some(v => v > 0.005) && z.some(v => v < -0.005), s);
  }
});

test('the review tools wait for an act instead of counting on a tick', () => {
  const park = (at: number) => { const state = { tick: 0, animals: [{ id: 1, name: 'Ash', species: 'tiger', act: 'idle' }, { id: 2, name: 'Bo', species: 'tiger', act: 'idle' }, { id: 3, name: 'Bo', species: 'lion', act: 'sleep' }] }; return { state, step() { if (++state.tick === at) state.animals[0].act = state.animals[1].act = 'sleep'; } }; };
  const sim = park(40); assert.equal(untilAct(sim, 'tiger', 'sleep', 'Bo'), 2); assert.equal(sim.state.tick, 40);
  assert.equal(untilAct(park(7), 'tiger', 'sleep', 'Nobody'), 1);
  assert.throws(() => untilAct(park(90), 'tiger', 'sleep', 'Bo', 50), /50 ticks/);
});

test('the herd takes up the close drawing for a few animals near the lens, and not from further off, for a crowd or without shadows', () => {
  const sim = field(), shade = new Shade(), herd = new Herd(new THREE.Scene(), shade), actors = new AnimalRenderer(herd.pen);
  const drawn = (near: number, shadows = true) => { for (let k = 0; k < 400; k++) { herd.gather(0, near, shadows); if (!(herd as unknown as { waiting: boolean }).waiting) break; } return (herd as unknown as { main: number }).main / 3; };
  spawnAnimal(sim, 'brown_bear', 'm', 7, 7); actors.sync(sim, 1, 1, 0.016);
  const day = drawn(1), near = drawn(9); assert.ok(near > day * 1.8 && near < 19500, `${day} ${near}`);
  assert.equal(drawn(3.6), near); assert.equal(drawn(3), day); assert.equal(drawn(9, false), day);
  for (let i = 0; i < 20; i++) spawnAnimal(sim, 'brown_bear', 'm', 8 + i, 9);
  actors.sync(sim, 1, 1.1, 0.016); assert.equal(drawn(9), day * 21);
  actors.dispose(); herd.dispose(); shade.dispose();
});

test('a lock tapers to a single rounded end with matching strands on each side and each mirror',()=>{
  for(const detail of [1,1.7])for(const thin of [true,false]){
    const s=new Shape(true,detail);
    s.thin=thin;
    s.lock([0,0,0],[0,1,0],.5,[0,0,1],'#654731','#bd9563');
    const geo=s.build(),p=geo.attributes.position, n=p.count;
    assert.equal(n,(detail>1?7:6)*3*(thin?1:2));
    const uv=new Uint16Array(n*2);
    combLocks(uv,geo.userData.loose);
    const mirror=new Uint16Array(n*2);
    const idx=Uint32Array.from({length:n},(_,i)=>n-1-i);
    combLocks(mirror,geo.userData.loose,true,idx);
    const seen=new Map<number,number>();
    for(let i=0;i<n;i++){
      assert.equal(uv[i*2],65535);
      const code=uv[i*2+1];
      const other=i%3===2?i:i+(i%3?-1:1);
      assert.equal(mirror[idx[other]*2+1],code);
      assert.ok(Math.abs((code>>11)/31-p.getY(i))<.08);
      if(seen.has(code))assert.equal(seen.get(code),p.getX(i));
      seen.set(code,p.getX(i));
    }
    assert.equal(seen.size,detail>1?9:8);
    assert.equal([...seen.keys()].filter(u=>u>>11===31).length,1);
    assert.equal([...seen.keys()].filter(u=>u>>11>=28).length,3);
  }
});
