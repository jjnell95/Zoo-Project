import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { SPECIES, SPECIES_IDS, TERRAIN_IDS } from '../src/content/index.ts';
import { TANK_DEPTH, type Animal, type AnimalAct, type Sim, type SpeciesId } from '../src/core/types.ts';
import { Rig as CameraRig } from '../src/render/view-camera.ts';
import { KNACKS, ROPE_R, freeAt, ropeAt, sagOf, seatAt, DROP } from '../src/core/treetops.ts';
import { newGrip } from '../src/render/animals-climbing.ts';
import { CANOPY_BIRDS } from '../src/core/canopy.ts';
import { LEAPERS, ledgeAt, onTopAt } from '../src/core/ledge.ts';
import { drape } from '../src/render/animals-snakes.ts';
import { BRANCH_CLIMBERS, SNAKES } from '../src/core/wildlife.ts';
import { soilY, WATER_DROP } from '../src/render/view-relief.ts';
import { PondWakes } from '../src/render/view-wakes.ts';
import { bodyOf, drawnSize } from '../src/core/bodies.ts';
import { GALLERY_RADIUS } from '../src/core/gallery.ts';
import { clearGallery, glassRoof } from '../src/sim/gallery-height.ts';
import { AnimalRenderer, drawnLength, eyelids, rigOf } from '../src/render/animals.ts';
import { mealAt, Mouthfuls } from '../src/render/animals-meal.ts';
import { Effects } from '../src/render/view-effects.ts';
import { bendPortrait } from '../src/render/animals-skin.ts';
import { Footing } from '../src/render/animals-contact.ts';
import { animate, newPose, settle, strideOf, type Cue, type Rig } from '../src/render/animals-motion.ts';
import { DOE, Shape, partGeometry } from '../src/render/animals-rig.ts';
import { ROLLERS } from '../src/sim/animal-ground.ts';
import { DUST_TICKS, dustAt } from '../src/core/wallow.ts';
import { DABBLE_TICKS, dabbleAt, pondMenu, pondStyle } from '../src/core/waterfowl.ts';
import { waterDepth } from '../src/content/terrain.ts';
import { pondDrop } from '../src/render/animals-dabble.ts';
import { RIGS } from '../src/render/animals-species.ts';

const ALL = [...SPECIES_IDS], SWIM = ALL.filter(s => SPECIES[s].water === 'aquatic'), LAND = ALL.filter(s => SPECIES[s].water !== 'aquatic');      // LAND: everything with legs or a belly on the ground
const ACTS: AnimalAct[] = ['idle', 'walk', 'run', 'eat', 'drink', 'sleep', 'hide', 'pace', 'swim', 'play', 'social', 'sit', 'enrich', 'court', 'show', 'roar', 'roll', 'groom', 'rear'];
const SIZE = 40;
const animal = (id: number, species: SpeciesId, x: number, y: number, o: Partial<Animal> = {}): Animal => ({ id, species, sex: 'm', x, y, z: 0, px: x, py: y, pz: 0, heading: 0, act: 'idle', actUntil: 0, sedated: 0, sick: null, ...o }) as Animal;
const zoo = (animals: Animal[]): Sim => ({ state: { tick: 0, animals, guests: [], world: { w: SIZE, h: SIZE, heights: new Uint8Array((SIZE + 1) ** 2), terrain: new Uint8Array(SIZE * SIZE) } } }) as unknown as Sim;
const renderer = (years = 99) => { const r = new AnimalRenderer(new THREE.Scene()); r.age = () => years; return r; };
const drawn = (r: AnimalRenderer) => r.scene.children.reduce((n, m) => n + (m as THREE.InstancedMesh).count, 0);
const cue = (act: AnimalAct, o: Partial<Cue> = {}): Cue => ({ act, t: 5, dt: 1e6, seed: 0.4, style: 0.2, phase: 0, speed: 0, mv: 0, run: 0, reach: 1, turn: 0, climb: 0, air: 0, dry: 0, over: 0, leaps: 0, spin: 0, look: 0, grown: 1, male: true, slope: 0, bank: 0, droop: 0, p: newPose(), ...o });
/** Height of the lowest vertex of the parts whose names match. */
function lowest(r: Rig, names: RegExp): number {
  let y=Infinity;
  const j=r.joints,m=j.m;
  r.geo.forEach((g,i)=>{
    if(!names.test(r.parts[i].name))return;
    // Match writeMatrix, including the local scales that shorten a
    // folded haunch without scaling the attached leg and paw as well.
    const p=g.attributes.position,o=i*12;
    for(let k=0;k<p.count;k++)y=Math.min(y,
      m[o+4]*j.sx[i]*p.getX(k)+m[o+5]*j.sy[i]*p.getY(k)+m[o+6]*j.sz[i]*p.getZ(k)+m[o+7]);
  });
  return y;
}

/** A tank animal swimming at height z for a while, and the renderer that drew it. */
function tank(s: SpeciesId, o: Partial<Animal> = {}, each: (a: Animal, k: number) => void = () => {}, dry = false): { r: AnimalRenderer; mid: () => number; up: () => number; nose: () => number; side: () => number } {
  const r = renderer(), a = animal(1, s, 12, 20, { act: 'swim', z: 1, pz: 1, ...o }), sim = zoo([a]); (sim as { d: unknown }).d = { byId: { exhibit: () => ({ tank: !dry }) } };
  for (let k = 0; k < 150; k++) { sim.state.tick++; a.px = a.x; a.py = a.y; a.pz = a.z; each(a, k); r.sync(sim, 1, 1 + k / 30, 1 / 30); }
  const m = (r.scene.children[0] as THREE.InstancedMesh).instanceMatrix.array;      // the trunk is always the first mesh
  return { r, mid: () => m[13], up: () => m[5], nose: () => m[1], side: () => Math.hypot(m[4], m[6]) };
}

test('every species has a drawing of its own, within budget, and those with legs stand on the ground', () => {
  for (const s of ALL) {
    assert.ok(RIGS[s], `${s} has no rig`);
    for (const male of [true, false]) for (const young of [true, false]) {
      const r = rigOf(s, male, young), tris = r.geo.reduce((n, g) => n + g.attributes.position.count / 3, 0);
      assert.ok(r.parts.length <= (s === 'octopus' ? 17 : 16), `${s}: ${r.parts.length} parts`); assert.ok(tris >= 800 && tris <= 6200, `${s}: ${tris} triangles`); const plain = r.geo.reduce((n, g) => n + g.userData.rough().attributes.position.count / 3, 0); assert.ok(plain >= 250 && plain <= 2300, `${s}: ${plain} facets from further off`);
      assert.equal(!!r.plan.swimmer, SWIM.includes(s), `${s}: legs or fins`); if (r.plan.swimmer) assert.equal(r.legs.length, 0); else assert.ok(Math.abs(r.box.min.y) < 0.02 * r.spec.len, `${s} stands at ${r.box.min.y}`);
      assert.ok(r.muzzle[0] > (r.head < 0 ? 0 : r.parts[r.head].at[0]), `${s} faces +x`);
    }
  }
});
test('up close a form is round and its colors run together, from further off it is a few facets', () => {
  for (const s of ['zebra', 'lion', 'dolphin'] as SpeciesId[]) { const g = rigOf(s, true, false).geo[0], n = g.attributes.normal, p = g.attributes.position, at = new Map<string, number[]>(); for (let i = 0; i < p.count; i++) { const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i)); assert.ok(Math.abs(l - 1) < 0.01, `${s}: a normal of length ${l}`); const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(4)).join(); (at.get(k) ?? at.set(k, []).get(k)!).push(i); } let shared = 0, apart = 0; for (const l of at.values()) for (const j of l.slice(1)) (n.getX(l[0]) * n.getX(j) + n.getY(l[0]) * n.getY(j) + n.getZ(l[0]) * n.getZ(j) > 0.98 ? shared++ : apart++); assert.ok(shared > apart * 12, `${s}: ${apart} creases against ${shared} smooth joins`); assert.ok(g.userData.rough().attributes.position.count < p.count * 0.6, s); }
});
test('variants share a mesh only when the shape really is the same', () => {
  for (const s of ALL) for (const male of [true, false]) for (const young of [true, false]) {
    const r = rigOf(s, male, young);
    r.parts.forEach((p, i) => { const own = partGeometry(p); for (const k of ['position', 'color']) assert.deepEqual(own.attributes[k].array, r.drawn[i].attributes[k].array, `${s} ${male ? 'm' : 'f'} ${young ? 'young' : 'grown'} ${p.name}: needs a tag (${k})`); });     // as drawn, before the parts are joined (animals-weld.ts)
  }
});
test('faces of closed parts point outward', () => {
  for (const s of ALL) { const r = rigOf(s, true, false), p = r.geo[0].attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let v = 0; for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); v += a.dot(b.cross(c)) / 6; } assert.ok(v > 0, `${s} is inside out`); }
});
test('no act breaks a joint, and feet stay on the ground', () => {
  for (const s of LAND) for (const act of ACTS) for (const grown of [0.1, 1]) for (const style of [0.1, 0.9]) {
    const r = rigOf(s, true, grown < 0.6), go = act === 'walk' || act === 'run' || act === 'pace' || act === 'swim', c = cue(act, { grown, style, mv: go ? 1 : 0, run: act === 'run' ? 1 : 0, speed: r.legH * (act === 'run' ? 3 : 1), look: 0.3 });
    for (let k = 0; k < 12; k++) {
      c.phase = k / 12; c.t += 0.13; settle(r, c); animate(r, c); c.dt = 0.05;
      assert.ok(r.joints.m.every(Number.isFinite), `${s} ${act}: bad matrix`);
      if (act !== 'swim' && act !== 'sleep' && act !== 'roll') { const y = lowest(r, SNAKES.has(s) ? /torso|tail|neck|head/ : /Lower|Foot/) / r.spec.len; assert.ok(y > -0.04, `${s} ${act}: foot ${y.toFixed(3)} under`); assert.ok(y < (r.plan.run === 'hop' ? 0.3 : 0.12), `${s} ${act}: ${y.toFixed(3)} in the air`); }
    }
  }
});
test('all snakes keep a continuous spine over a ridge while a raised hood stays clear', () => {
  for (const id of SNAKES) {
    const a = animal(1, id, 12, 12, { act: 'eat', heading: .75 });
    const sim = zoo([a]), w = sim.state.world, r = renderer(), rig = rigOf(id, true, false);
    w.heights.fill(2);
    w.heights[12 * (SIZE + 1) + 12] = 3;
    r.sync(sim, 1, 1, .033);
    const parts = r.scene.children as THREE.InstancedMesh[];
    const matrix = (i: number) => parts[i].instanceMatrix.array;
    for (const i of [...rig.tail, ...rig.neck, rig.head]) {
      const p = rig.parts[i], at = p.at, m = matrix(i), parent = matrix(p.parent), from = rig.parts[p.parent].at;
      // Displacing neighbouring plates independently would open cracks.
      const joint = parent[13] + (at[0] - from[0])*parent[1] + (at[1] - from[1])*parent[5];
      assert.ok(Math.abs(m[13] - joint) < 1e-5, `${id} open joint at ${p.name}`);
      if (id === 'rattlesnake' && i === rig.tail.at(-1)) continue;
      const floor = soilY(w, m[12], m[14]);
      assert.ok(m[13] >= floor - 1e-4, `${id} buried at ${p.name}`);
      if (i === rig.tail[0] || i === rig.neck[0]) assert.ok(Math.abs(m[13] - at[1]*m[5] - floor) < 1e-4);
    }
    if (id === 'king_cobra') {
      const low = matrix(rig.head)[13];
      a.act = 'roar';
      for (let i = 1; i <= 40; i++) { sim.state.tick++; r.sync(sim, 1, 1 + i/30, 1/30); }
      const head = matrix(rig.head);
      assert.ok(head[13] > low + .15);
      assert.ok(r.topOf(1)!.y > head[13]);
      const ray = new THREE.Ray(new THREE.Vector3(head[12], head[13], head[14] + 2), new THREE.Vector3(0, 0, -1));
      assert.equal(r.pick(ray)?.id, 1, 'the raised hood is clickable');
    }
    r.dispose();
  }
});

test('snakes keep their bellies grounded while a wave travels through the spine, then coil up to sleep', () => {
  for (const s of SNAKES) {
    const r = rigOf(s, true, false), c = cue('walk', { mv: 1 });
    assert.ok(r.plan.serpentine);
    assert.equal(r.legs.length, 0);
    assert.equal(r.neck.length + r.tail.length, 13);
    settle(r, c);
    const motion: number[] = [];
    for (let i=0;i<24;i++) {
      c.phase = i/24;
      const j = animate(r, c);
      motion.push(j.m[12*r.tail[3]+11]);
      assert.ok(Math.abs(lowest(r, /torso|neck|tail|head/)) < .008 * r.spec.len, s);
      for (let k=1;k<r.tail.length;k++) {
        const a=12*r.tail[k-1], b=12*r.tail[k];
        const d = Math.hypot(...[3,7,11].map(n=>j.m[b+n]-j.m[a+n]));
        assert.ok(d >= .999 && d < 1.03, s+' spine length');
      }
    }
    assert.ok(Math.max(...motion)-Math.min(...motion)>2.2, s+' lateral travel');
    const rest=cue('sleep'); settle(r, rest);
    const j = animate(r, rest), n = j.at('tongue');
    assert.equal(eyelids(rest,r),0);
    assert.ok(j.sx[n]<.1 && j.m[12*r.head+3]<4, s+' curled up');
    const show = cue('roar'); settle(r,show);
    animate(r,show);
    if (s === 'king_cobra') assert.ok(j.sz[r.neck[4]]>2.5 && j.m[12*r.head+7] > 3.5);
    if (s === 'rattlesnake') assert.ok(j.m[12*r.tail[6]+7] > .95);
  }
});
test('All canopy birds put their feet on the branch and drive the primaries with their wrists', () => {
  for (const species of CANOPY_BIRDS) {
    const r = rigOf(species, true, false);
    const frame = (act: AnimalAct, t: number) => {
      const c = cue(act, { t, crossing: 0.5 });
      settle(r, c);
      const j = animate(r, c);
      assert.ok(j.m.every(Number.isFinite));
      return {
        feet: lowest(r, /Foot/),
        tip: lowest(r, /hand/),
        tail: lowest(r, /tail/),
        reach: j.m[j.at('handR') * 12 + 11] - j.m[j.at('handL') * 12 + 11],
      };
    };
    const rest = frame('perch', 0);
    assert.ok(Math.abs(rest.feet) < 0.016, species + ' feet on wood');
    if (species === 'macaw' || species === 'hyacinth') assert.ok(rest.tail < -0.12, species + ' tail hangs beneath branch');
    assert.ok(r.geo[r.head].userData.eyelids?.length, species + ' eyelids');
    const sky = Array.from({ length: 24 }, (_, i) => frame('fly', i / 48));
    assert.ok(
      sky.every((a) => a.feet > rest.feet + 0.03),
      'feet tucked',
    );
    assert.ok(Math.max(...sky.map((a) => a.reach)) > rest.reach + 0.08, 'wrists extend');
    assert.ok(Math.max(...sky.map((a) => a.tip)) - Math.min(...sky.map((a) => a.tip)) > 0.27, species + ' wing beats');
  }
});

test('The tips of the primaries fit a close-up in both orientations across a full wing beat', () => {
  for (const species of CANOPY_BIRDS) {
    const a = animal(1, species, 12, 20, {
      act: 'fly',
      actUntil: 18,
      flight: { x: 9, y: 20, z: 0, start: 0, tree: 0 },
      z: 1,
      pz: 1,
      sex: 'f',
    });
    const sim = zoo([a]),
      r = renderer(),
      f = r.framing(sim, a);
    assert.ok(f.wingspan > f.length, species);
    const cameras = [
      [390, 844],
      [1280, 720],
    ].map(([width, height]) => {
      const view = new CameraRig(SIZE, SIZE, 0);
      view.resize(width, height);
      view.close = true;
      view.portrait({ x: a.x + f.dx, y: a.y + f.dz, up: a.z + f.rise }, f.length, f.height, 0, 0, f.wingspan);
      return new THREE.Matrix4().multiplyMatrices(view.camera.projectionMatrix, view.camera.matrixWorldInverse);
    });
    const point = new THREE.Vector3(),
      part = new THREE.Matrix4(),
      screen = new THREE.Matrix4();
    let edge = 0;
    for (let i = 0; i < 24; i++) {
      sim.state.tick = 1 + Math.floor(i / 4);
      r.sync(sim, (i % 4) / 4, i / 40, 1 / 40, 400);
      for (const mesh of r.scene.children) {
        if (!(mesh instanceof THREE.InstancedMesh) || !mesh.count) continue;
        mesh.getMatrixAt(0, part);
        const p = mesh.geometry.attributes.position;
        for (const camera of cameras) {
          screen.multiplyMatrices(camera, part);
          for (let j = 0; j < p.count; j++) {
            point.fromBufferAttribute(p, j).applyMatrix4(screen);
            edge = Math.max(edge, Math.abs(point.x), Math.abs(point.y));
          }
        }
      }
    }
    r.dispose();
    assert.ok(edge > 0.3 && edge < 1, species + ' reaches ' + edge);
  }
});

test('a planted foot does not slide', () => {
  const r = rigOf('zebra', true, false), c = cue('walk', { mv: 1, speed: r.legH }); settle(r, c);
  const l = r.legs[2], at = r.parts[l.lower].at, o = l.lower * 12, m = r.joints.m, sole = () => m[o] * (l.sole[0] - at[0]) + m[o + 1] * (l.sole[1] - at[1]) + m[o + 3];
  animate(r, c); c.phase = 0.55; animate(r, c); const a = sole(); c.phase = 0.75; animate(r, c); const b = sole();
  const stride = (a - b) / 0.2; c.phase = 0.95; animate(r, c); assert.ok(Math.abs((b - sole()) / 0.2 - stride) < stride * 0.12, 'even speed over the ground');
});
test('a supporting dinosaur foot holds its mark as the body turns, then lifts clear', () => {
  const w = zoo([]).state.world;
  for (const s of ['tyrannosaurus', 'velociraptor', 'allosaurus'] as const) {
    const r = rigOf(s, true, false), h = r.legH, footing = new Footing(r.legs.length);
    const c = cue('walk', { mv: 1, speed: h, turn: .48, footing });
    const l = r.legs.find(l => !l.front && l.side > 0)!;
    const at = r.parts[l.foot].at, o = l.foot * 12, m = r.joints.m;
    const sole = (i: number) => m[o+i]*(l.sole[0]-at[0]) + m[o+i+1]*(l.sole[1]-at[1]) + m[o+i+2]*(l.sole[2]-at[2]) + m[o+i+3];
    let x = 16, z = 16, startX = x, startZ = z, lift = 0;
    for (let k = 0; k <= 80; k++) {
      const a = .012*k, u = Math.cos(a), v = Math.sin(a);
      if (k) { x += .01*u*strideOf(r, 0, h); z += .01*v*strideOf(r, 0, h); }
      footing.start(w, undefined, new Float32Array([u,0,-v,x,0,1,0,0,v,0,u,z]), a, 1, 0);
      c.phase = (.55 + k/100) % 1; c.t += .01; settle(r, c); animate(r, c); c.dt = .01;
      const px = x + u*sole(0) - v*sole(8), pz = z + v*sole(0) + u*sole(8);
      if (k === 0) { startX = px; startZ = pz; }
      if (k <= 40) assert.ok(Math.hypot(px-startX, sole(4), pz-startZ) < h*.001, s + ' slips at ' + k);
      else lift = Math.max(lift, sole(4));
    }
    assert.ok(lift > h*.09, s + ' drags its toes');
  }
});

test('each foot samples its own patch of a bank and releases a stale mark on resize', () => {
  const w = zoo([]).state.world, feet = new Footing(2);
  w.heights[5*(w.w+1)+6] = 1;
  const m = new Float32Array([1,0,0,5,0,1,0,0,0,0,1,5]);
  feet.start(w, undefined, m, 0, 1, 0);
  feet.place(0, 0, .6, .7, 0, 2, 1);
  assert.ok(Math.abs(feet.rise - soilY(w, 5.7, 5)) < .00001 && feet.rise > .05);
  feet.place(1, 0, .6, -.7, 0, 2, 1);
  assert.equal(feet.rise, 0);
  feet.start(w, undefined, m, 0, 1.5, 0);
  feet.place(1, .2, .6, 0, 0, 2, 1);
  assert.equal(feet.x, 0);
});

test('whatever lies down lies on the ground', () => {
  for (const s of LAND) for (const act of ['sleep', 'sit'] as AnimalAct[]) for (const seed of [0.2, 0.8]) for (const style of [0.05, 0.5, 0.95]) { const r = rigOf(s, true, false), c = cue(act, { seed, style }); settle(r, c); animate(r, c); const y = lowest(r, /./) / r.spec.len; assert.ok(y > -0.026 && y < 0.05, `${s} ${act}: ${(y * 100).toFixed(1)}% of its length`); }
});
test('a curled animal keeps its nose down and its tail above ground on either side', () => {
  for (const species of LAND) {
    const r = rigOf(species, true, false), pose = r.plan.sleep.indexOf('curl');
    if (pose < 0) continue;
    for (const seed of [.2,.8]) {
      const c = cue('sleep', { seed, style: (pose+.5)/r.plan.sleep.length });
      settle(r,c);
      for (const t of [0,2.6,5,7.9]) {
        c.t = t;
        const {m} = animate(r,c), at = r.parts[r.head].at, o = 12*r.head;
        const dy = m[o+4]*(r.muzzle[0]-at[0]) + m[o+5]*(r.muzzle[1]-at[1]);
        assert.ok(dy <= .001*r.spec.len, species+' resting chin');
        assert.ok(lowest(r,/tail/) > -.014*r.spec.len, species+' tail');
      }
    }
  }
});

test('eyelids blink at an individual pace, close during sleep and stay open on fish', () => {
  const r = rigOf('red_fox', true, false), fish = rigOf('blue_tang', true, false);
  const head = r.geo[r.head];
  assert.ok(head.userData.eyelids.length > 40);
  for (const [i, delta] of head.userData.eyelids) {
    assert.ok(i >= 0 && i < head.attributes.position.count);
    assert.ok(Number.isFinite(delta) && Math.abs(delta) < .05);
  }
  const peak = (3.1 + .4 * 4.7) / 2;
  const c = cue('idle',{seed:.4,t:peak});
  assert.equal(eyelids(c,r),16);
  assert.equal(eyelids({...c,seed:.6},r),0);
  assert.equal(eyelids({...c,t:peak+.2},r),0);
  assert.equal(eyelids(cue('sleep'),r),16);
  assert.equal(eyelids(cue('sleep'),fish),0);
});
test('a close-up eye has an iris, a pupil and lids, and only the eye itself blinks', () => {
  const dark = (g: THREE.BufferGeometry, i: number) => g.attributes.color.getX(i) + g.attributes.color.getY(i) + g.attributes.color.getZ(i) < .05;
  const draw = (look?: Parameters<Shape['gaze']>[4]) => { const s = new Shape(true); s.hull([[0, .2, -.2, .15], [.4, .2, -.2, .15], [.8, .2, -.2, .15]], '#F4F0E6'); s.gaze(.4, .02, .03, '#120D0D', look); return s.build(); };
  const bare = draw(), eye = draw({ iris: DOE.iris }), lidded = draw({ ...DOE, fold: '#C9BBA6', tilt: -.4 });
  const count = (g: THREE.BufferGeometry) => g.attributes.position.count;
  // Both sides: the pupil is a second disc of twelve, the lids are two stamps that follow the skull.
  assert.equal(count(eye) - count(bare), 2 * 12 * 3);
  assert.ok(count(lidded) > count(eye) + 60);
  for (const g of [bare, eye, lidded]) {
    const eyes = g.userData.eyes as [number, number, number, number, number][];
    assert.equal(eyes.length, 1);
    const [first, end, x, y, r] = eyes[0];
    assert.equal(end, count(g));
    assert.equal(end - first, g === bare ? 2 * (16 + 7) * 3 : 2 * (16 + 12 + 7) * 3);
    for (let i = first; i < end; i++) assert.ok(Math.hypot(g.attributes.position.getX(i) - x, (g.attributes.position.getY(i) - y) / .86) <= r * 1.0001);
  }
  // The iris is brown round a dark pupil. Without one the whole bead is dark.
  const [from] = (eye.userData.eyes as number[][])[0];
  assert.ok(!dark(eye, from) && dark(eye, from + 2 * 16 * 3) && dark(bare, (bare.userData.eyes as number[][])[0][0]));
  // Lids stay on the skull while the iris, pupil and glint close together.
  for (const species of ['zebra', 'grevy', 'penguin', 'emperor_penguin'] as const) {
    const head = rigOf(species, true, false), g = head.geo[head.head];
    assert.equal(g.userData.eyelids.length, 2 * (16 + 12 + 7) * 3, species);
  }
});

test('drawn sizes keep the order of the real ones and never vanish', () => {
  const by = [...ALL].sort((a, b) => SPECIES[a].size - SPECIES[b].size);
  for (let i = 1; i < by.length; i++) assert.ok(drawnLength(by[i]) >= drawnLength(by[i - 1]), `${by[i]} against ${by[i - 1]}`);
  for (const s of ALL) { assert.ok(drawnLength(s) >= 0.55, `${s} is lost at ${drawnLength(s)}`); assert.equal(drawnLength(s), drawnSize(SPECIES[s].size)); }
});
test('sync draws what is there, grows its buffers, and forgets what has gone', () => {
  const r = renderer(), n = rigOf('zebra', true, false).parts.length, herd = Array.from({ length: 30 }, (_, i) => animal(i + 1, 'zebra', 2 + i, 20)), sim = zoo(herd);
  r.sync(sim, 1, 1, 0.016); assert.equal(drawn(r), 30 * n);
  const m = r.scene.children[0] as THREE.InstancedMesh, xs = new Set(Array.from({ length: 30 }, (_, i) => Math.round(m.instanceMatrix.array[i * 16 + 12] * 10))); assert.ok(xs.size > 25, 'all thirty keep their own place after growing');
  sim.state.animals.length = 1; r.sync(sim, 1, 1.1, 0.016); assert.equal(drawn(r), n);
  sim.state.animals.length = 0; r.sync(sim, 1, 1.2, 0.016); assert.equal(drawn(r), 0);
  r.dispose(); assert.equal(r.scene.children.length, 0);
});
test('young grow up without a glitch', () => {
  const r = renderer(0), sim = zoo([animal(1, 'lion', 5, 5)]); r.sync(sim, 1, 1, 0.016); const cub = drawn(r); r.age = () => 9; r.sync(sim, 1, 1.02, 0.016); assert.equal(drawn(r), cub); assert.ok(cub > 0);
});
test('pick finds the nearest animal and misses empty ground', () => {
  const r = renderer(), sim = zoo([animal(7, 'penguin', 10, 10), animal(8, 'elephant', 20, 10)]), down = (x: number, z: number) => r.pick(new THREE.Ray(new THREE.Vector3(x, 30, z), new THREE.Vector3(0, -1, 0)));
  assert.equal(r.pick(new THREE.Ray(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0))), null);
  r.sync(sim, 1, 1, 0.016); assert.equal(down(10, 10)?.id, 7); assert.equal(down(20, 10)?.id, 8); assert.equal(down(15, 15), null);
  assert.equal(r.pick(new THREE.Ray(new THREE.Vector3(0, 0.2, 10), new THREE.Vector3(1, 0, 0)))?.id, 7);
});
test('an undrawn or unknown species gets a stand-in instead of a crash', () => {
  const r = renderer(), sim = zoo([animal(1, 'quagga' as SpeciesId, 5, 5), animal(2, 'nessie' as SpeciesId, 8, 8)]);
  assert.doesNotThrow(() => r.sync(sim, 0.5, 1, 0.016)); assert.ok(drawn(r) > 0);
  for (const s of SPECIES_IDS) assert.ok(new THREE.Box3().setFromObject(r.portraitModel(s)).getSize(new THREE.Vector3()).x > 0.1, s);
});
test('long legs wade where others swim', () => {
  const at = (s: SpeciesId,act:AnimalAct='swim') => { const r = renderer(), sim = zoo([animal(1, s, 12.5, 12.5, { act })]); sim.state.world.terrain.fill(TERRAIN_IDS.indexOf('fresh')); for (let k = 0; k < 90; k++) r.sync(sim, 1, 1 + k / 30, 1 / 30); let top = -9; for (const m of r.scene.children as THREE.InstancedMesh[]) { if (m.count) top = Math.max(top, m.instanceMatrix.array[13]); } return top; };
  assert.ok(at('flamingo') > 0.2, 'a flamingo stands clear of the water'); assert.ok(at('capybara') < 0.15, 'a capybara is in it to the ears');
  assert.ok(Math.abs(at('amur_tiger','idle')-at('amur_tiger'))<.01, 'a new pool floats the tiger before its next decision');
});
test('at the map rim, in water and on a slope', () => {
  const sim = zoo([animal(1, 'hippo', 0.01, 0.01, { act: 'swim' }), animal(2, 'moose', SIZE - 0.01, SIZE - 0.01), animal(3, 'polar_bear', 12, 12, { act: 'swim' }), animal(4, 'giraffe', 20.5, 20.5)]), w = sim.state.world, r = renderer();
  w.terrain.fill(TERRAIN_IDS.indexOf('fresh'), 12 * SIZE, 13 * SIZE); for (let x = 21; x <= SIZE; x++) for (let y = 0; y <= SIZE; y++) w.heights[y * (SIZE + 1) + x] = 1;
  for (let k = 0; k < 20; k++) r.sync(sim, 0.5, 1 + k / 60, 1 / 60);
  for (const m of r.scene.children as THREE.InstancedMesh[]) for (let i = 0; i < m.count * 16; i++) assert.ok(Number.isFinite(m.instanceMatrix.array[i]));
  assert.equal(r.pick(new THREE.Ray(new THREE.Vector3(20.5, 9, 20.5), new THREE.Vector3(0, -1, 0)))?.id, 4);
});
test('no act breaks a swimmer, in the water, at the surface or out of it', () => {
  for (const s of SWIM) for (const act of ACTS) for (const grown of [0.1, 1]) for (const [air, dry] of [[0, 0], [1, 0], [0, 1]]) {
    const r = rigOf(s, true, grown < 0.6), c = cue(act, { grown, air, dry, mv: dry ? 0 : 1, run: act === 'play' ? 1 : 0, turn: 0.8, climb: 0.5, look: 0.3 });
    for (let k = 0; k < 12; k++) {
      c.phase = k / 7; c.t += 0.13; settle(r, c); animate(r, c); c.dt = 0.05; assert.ok(r.joints.m.every(Number.isFinite), `${s} ${act}: bad matrix`);
      if (s === 'octopus' && act === 'walk') { const y = lowest(r, /arm|tip/); assert.ok(y > -0.12 && y < 0.08, `octopus arms at ${y.toFixed(3)}`); }
    }
  }
});
test('swimmers pitch to climb and dive, lean into a turn, and keep level otherwise', () => {
  for (const s of ['dolphin', 'beluga', 'reef_shark', 'manta_ray', 'elasmosaurus'] as SpeciesId[]) {
    const v = SPECIES[s].speed / 30, on = (a: Animal) => { a.x += v * Math.cos(a.heading); a.y += v * Math.sin(a.heading); };
    const level = tank(s, {}, on), rise = tank(s, { z: 0.2 }, a => { on(a); a.z += 0.012; }), dive = tank(s, { z: 2 }, a => { on(a); a.z -= 0.012; }), turn = tank(s, {}, a => { on(a); a.heading += 0.03; });
    assert.ok(rise.nose() > level.nose() + 0.02 && dive.nose() < level.nose() - 0.02, `${s}: nose ${dive.nose().toFixed(3)} ${level.nose().toFixed(3)} ${rise.nose().toFixed(3)}`); assert.ok(turn.side() > level.side() + 0.03, `${s} banks`); assert.ok(level.up() > 0, `${s} right way up`);
  }
});
test('breathers show their backs at the surface, fish stay under, an otter turns over', () => {
  for (const s of SWIM) { if (s === 'octopus') continue; const y = tank(s, { act: 'sleep', z: TANK_DEPTH - 0.1 }).mid(), r = rigOf(s, true, false), back = r.back * (drawnLength(s) / r.spec.len); assert.ok(r.plan.swimmer!.ride === null ? y < TANK_DEPTH - 0.05 : y + back > TANK_DEPTH, `${s} floats at ${y.toFixed(2)}`); }
  assert.ok(tank('sea_otter', { act: 'sit', z: TANK_DEPTH - 0.1 }).up() < 0, 'belly up'); assert.ok(tank('sea_otter', { act: 'swim', z: 1 }).up() > 0, 'and right side up to swim');
});
test('a swimmer without its tank lies on the ground, not in it', () => {
  for (const s of SWIM) { const { r } = tank(s, { act: 'idle', z: 0 }, () => {}, true); let low = Infinity; const v = new THREE.Vector3(), q = new THREE.Matrix4(); for (const m of r.scene.children as THREE.InstancedMesh[]) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, q); const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k += 3) low = Math.min(low, v.fromBufferAttribute(p, k).applyMatrix4(q).y); } assert.ok(low > -0.14 * Math.max(1, SPECIES[s].size) && low < 0.08, `${s}: lowest point ${low.toFixed(3)}`); }
});
test('dinosaurs carry their tails', () => {
  for (const s of ['tyrannosaurus', 'velociraptor', 'triceratops', 'stegosaurus', 'diplodocus', 'ankylosaurus', 'parasaurolophus'] as SpeciesId[]) for (const act of ['idle', 'walk', 'run', 'eat', 'drink', 'pace', 'hide', 'social', 'court'] as AnimalAct[]) {
    const r = rigOf(s, true, false), go = act === 'walk' || act === 'run' || act === 'pace', c = cue(act, { mv: go ? 1 : 0, run: act === 'run' ? 1 : 0, speed: r.legH }); for (let k = 0; k < 12; k++) { c.phase = k / 12; c.t += 0.3; settle(r, c); animate(r, c); c.dt = 0.05; const y = lowest(r, /^tail/); assert.ok(y > 0.12 * r.legH, `${s} ${act}: tail at ${y.toFixed(2)}`); }
  }
});
test('a hadrosaur walks on four feet and runs on two', () => {
  const r = rigOf('parasaurolophus', true, false), hand = (act: AnimalAct) => { const c = cue(act, { mv: 1, run: act === 'run' ? 1 : 0, speed: r.legH }); let low = Infinity; for (let k = 0; k < 12; k++) { c.phase = k / 12; settle(r, c); animate(r, c); low = Math.min(low, lowest(r, /^frontLower/)); } return low; };
  assert.ok(hand('walk') < 0.05 * r.legH); assert.ok(hand('run') > 0.2 * r.legH);
});
test('a long pan retires distant poses and returns to current locations without remaking meshes', () => {
  const a = animal(1, 'zebra', 4, 4), b = animal(2, 'giraffe', 32, 10);
  const sim = zoo([a, b]), r = renderer();
  let focus = 4, poses = 0;
  const view = { sees: (x: number, _y: number, _z: number, radius: number) => Math.abs(x - focus) <= 3 + radius };
  const draw = () => r.sync(sim, 1, sim.state.tick++ / 10, .1, 100, view);
  r.age = () => { poses++; return 99; };
  draw();
  assert.ok(r.topOf(a.id)); assert.equal(r.topOf(b.id), null);
  focus = 32;
  draw();
  const meshes = r.scene.children.slice();
  poses = 0;
  for (let i = 0; i < 10; i++) draw();
  assert.equal(poses, 10, 'only the visible giraffe needs a pose');
  assert.equal(r.topOf(a.id), null); assert.ok(r.topOf(b.id));
  a.x = a.px = focus = 12;
  draw();
  assert.ok(Math.abs(r.topOf(a.id)!.x - 12) < 1);
  assert.equal(r.topOf(b.id), null);
  assert.deepEqual(r.scene.children, meshes);
});

test('eighty animals cost little, and drawing them makes no new meshes', () => {
  const L: SpeciesId[] = ['zebra', 'giraffe', 'lion', 'elephant', 'gorilla', 'flamingo', 'kangaroo', 'crocodile', 'dolphin', 'sea_turtle', 'octopus', 'elasmosaurus', 'tyrannosaurus', 'stegosaurus', 'mammoth'], r = renderer();
  const sim = zoo(Array.from({ length: 80 }, (_, i) => animal(i + 1, L[i % 15], 2 + (i % 36), 20, { act: ACTS[i % ACTS.length], z: SPECIES[L[i % 15]].water === 'aquatic' ? 1 : 0 }))); sim.state.guests = Array.from({ length: 170 }, (_, i) => ({ x: i % 40, y: 18 })) as never;
  for (let k = 0; k < 200; k++) r.sync(sim, 1, k / 60, 1 / 60); const meshes = r.scene.children.slice(), t = performance.now(); for (let k = 200; k < 500; k++) r.sync(sim, 1, k / 60, 1 / 60);
  assert.ok((performance.now() - t) / 300 < 4, 'milliseconds a frame'); assert.deepEqual(r.scene.children, meshes);
});
test('feet keep pace with the ground when the clock runs fast', () => {
  for (const s of ['zebra', 'lion', 'elephant', 'capybara', 'gray_wolf', 'ostrich', 'cheetah', 'warthog', 'crocodile', 'komodo_dragon'] as SpeciesId[]) for (const warp of [1, 3, 8]) {
    const r = renderer(), v = SPECIES[s].speed * warp / 60, a = animal(3, s, 1, 20), sim = zoo([a]), rig = rigOf(s, true, false), actor = () => (r as unknown as { actors: Map<number, { x: number; scale: number }> }).actors.get(3)!, X: number[][] = [], Y: number[][] = [];
    for (let i = 0; i < 300; i++) {
      sim.state.tick++; a.px = a.x; a.x += v; r.sync(sim, 1, 10 + i / 60, 1 / 60); if (i < 120) continue; const m = rig.joints.m, k = actor(), sole = (row: number) => rig.legs.map(l => { const p = l.foot >= 0 ? l.foot : l.lower, at = rig.parts[p].at, o = p * 12 + row; return m[o] * (l.sole[0] - at[0]) + m[o + 1] * (l.sole[1] - at[1]) + m[o + 2] * (l.sole[2] - at[2]) + m[o + 3]; });
      X.push(sole(0).map(x => k.x + x * k.scale)); Y.push(sole(4));
    }
    // A foot is down while it is within a hair of the lowest it gets. The faster the clock, the shorter that is, and the more of the way is flown.
    let slip = 0, n = 0; rig.legs.forEach((_, q) => { const low = Math.min(...Y.map(y => y[q])) + 0.02 * rig.legH; for (let i = 1; i < Y.length; i++) if (Y[i][q] < low && Y[i - 1][q] < low) { slip += Math.abs(X[i][q] - X[i - 1][q]); n++; } });
    assert.ok(n === 0 ? warp > 1 : slip / n < v * (rig.legs[0].sprawl && warp === 8 ? 0.3 : 0.17), `${s} at ${warp}x slides ${((slip / n / v) * 100).toFixed(0)}%`); r.dispose();
  }
});
test('cats and wolves sit on their haunches, and nobody sinks into the ground asleep', () => {
  for (const s of ['lion', 'tiger', 'cheetah', 'smilodon', 'gray_wolf'] as SpeciesId[]) {
    const r = rigOf(s, true, false), c = cue('sit'); settle(r, c); const J = animate(r, c), l = r.legs.find(l => !l.front)!, o = l.lower * 12, hip = l.upper * 12; assert.ok(J.m[o + 3] > J.m[hip + 3] && J.m[o + 7] > 0.05 * r.legH, `${s}: knee in front of the hip`);
    for (const style of [0, 0.4, 0.8]) { const q = cue('sleep', { style }); settle(r, q); animate(r, q); const y = lowest(r, /./) / r.spec.len; assert.ok(y > -0.05, `${s} asleep ${y.toFixed(3)} under`); }
  }
});

test('marine models move their own fins, arms and tentacles while drifting', () => {
  const movement = (id: SpeciesId, part: string, field: 'sx'|'sy'|'rz'|'ry') => {
    const rig = rigOf(id,true,false), i = rig.joints.at(part);
    assert.ok(i >= 0, id+' '+part);
    const values = Array.from({length:12}, (_,k) => {
      const c = cue('swim',{mv:.65,phase:k/12});
      settle(rig,c);
      animate(rig,c);
      return rig.joints[field][i];
    });
    return Math.max(...values)-Math.min(...values);
  };
  assert.ok(movement('moon_jelly','torso','sx')>.1);
  assert.ok(movement('moon_jelly','torso','sy')>.3);
  assert.ok(movement('thresher','tail5','ry')>.15);
  assert.ok(movement('sperm_whale','tail3','rz')>.15);
  assert.ok(movement('giant_squid','clubR','ry')>.25);
  assert.ok(movement('lionfish','finL','rz')>.1);
});

test('a whole group of moon jellies shares one transparent bell draw', () => {
  const r=renderer(), sim=zoo(Array.from({length:17},(_,i)=>animal(i+1,'moon_jelly',3+i,12,{act:'swim',z:1,pz:1})));
  r.sync(sim,1,1,.016);
  const transparent = (r.scene.children as THREE.InstancedMesh[]).filter(m=>(m.material as THREE.Material).transparent);
  assert.equal(transparent.length,1);
  assert.equal(transparent[0].count,17);
  assert.equal((transparent[0].material as THREE.Material).depthWrite,false);
  assert.equal(transparent[0].castShadow,false);
  r.dispose();
});

test('shores animals carry their distinctive movements into each individual pose', () => {
  const pose = (id: SpeciesId, act: AnimalAct, options: Partial<Cue> = {}) => {
    const rig = rigOf(id, true, false),
      c = cue(act, options);
    settle(rig, c);
    return animate(rig, c);
  };
  const ch = pose('panther_chameleon', 'idle', { t: 0.2 });
  assert.ok(Math.abs(ch.ry[ch.at('turretL')] - ch.ry[ch.at('turretR')]) > 0.24, 'the eyes can look in different directions');
  for (const id of ['panther_chameleon','jacksons_chameleon'] as const){
    const still=pose(id,'enrich',{observing:.19});
    assert.ok(still.sx[still.at('tongue')]<.1&&still.sx[still.at('beetle')]>.9);
    const hit=pose(id,'enrich',{observing:.51});
    assert.ok(hit.sx[hit.at('tongue')]>.93);
    assert.ok(hit.ry[hit.at('turretL')]<-.86&&hit.ry[hit.at('turretR')]>.86);
    const after=pose(id,'enrich',{observing:.8});
    assert.ok(after.sx[after.at('tongue')]<.1&&after.sx[after.at('beetle')]<.01);
  }
  const shell=pose('box_turtle','enrich',{observing:.37});
  assert.ok(shell.ox[shell.at('neck')]<-.34&&shell.rz[shell.at('hinge')]>.51);
  for(const id of ['gaboon_viper','emerald_boa'] as const){
    const j=pose(id,'enrich',{observing:.5});
    assert.ok(j.m[12*j.rig.head+3]<4,id+' curled up');
  }
  const ruff = pose('frilled_lizard', 'sleep'),
    folded = ruff.sz[ruff.at('ruff')];
  const open = pose('frilled_lizard', 'roar', { t: 1 });
  assert.ok(open.sz[open.at('ruff')] > 2 * folded, 'frill opens for display');
  const hare = pose('snowshoe_hare', 'idle'),
    i = hare.rig.ears[0],
    alert = hare.rz[i];
  assert.ok(hare.rig.ears.length === 2);
  const bound = pose('snowshoe_hare', 'run', { mv: 1, run: 1, speed: 2, phase: 0.64 });
  assert.ok(bound.rz[i] > alert + 0.35, 'ears fold back during a bound');
  const brooding = pose('seahorse', 'swim', { brooding: true }),
    p = brooding.at('pouch');
  assert.ok(brooding.sx[p] > 1.4 && brooding.sz[p] > 1.3);
  assert.equal(pose('seahorse', 'swim').sx[p], 1, 'a second male does not inherit the full brood pouch');
  assert.equal(rigOf('seahorse', false, false).joints.at('pouch'), -1);
  const moray = pose('moray', 'sit', { t: 0 }),
    jaw = moray.rig.jaw,
    gape = moray.rz[jaw];
  assert.ok(Math.abs(pose('moray', 'sit', { t: 0.5 }).rz[jaw] - gape) > 0.12, 'gills are ventilated even in ambush');
  const crab = pose('spider_crab', 'walk', { mv: 1, phase: 0.01 });
  const legs = crab.rig.parts.map((p, i) => (p.name.startsWith('walk') ? i : -1)).filter((i) => i >= 0);
  const lifted = () => legs.filter((i) => Math.abs(crab.rx[i]) > 0.06);
  assert.equal(legs.length, 8);
  const first = lifted();
  assert.equal(first.length, 4);
  pose('spider_crab', 'walk', { mv: 1, phase: 0.51 });
  assert.equal(lifted().length, 4);
  assert.equal(lifted().filter((i) => first.includes(i)).length, 0);
});

test('waterline is local to the tank and survives growing the render batches', () => {
  const swimmers = Array.from({ length: 21 }, (_, i) => animal(i + 1, 'commerson', 5 + i, 12, { act: 'swim', z: 1, pz: 1 }));
  const r = renderer(),
    sim = zoo(swimmers);
  sim.state.world.heights.fill(5);
  r.sync(sim, 1, 1, 0.016);
  const batches = (r.scene.children as THREE.InstancedMesh[]).filter((m) => m.userData.surface);
  assert.ok(batches.length > 3);
  for (const m of batches) {
    assert.equal(m.count, 21);
    for (const h of m.userData.surface.slice(0, m.count)) assert.equal(h / 40, 2.5 + TANK_DEPTH);
  }
  r.dispose();
});

test('the inspector can keep the whole standing giraffe clear at both camera angles', () => {
  const r = renderer(), a = animal(31, 'giraffe', 10, 12), sim = zoo([a]);
  const project = (x: number, y: number, z: number) => ({ x: 120 * x, y: 120 * (z * .45 - y) });
  assert.equal(r.screenBox(a.id, project), null);
  r.sync(sim, 1, 0, .1);
  const front = r.screenBox(a.id, project)!;
  assert.ok(front.t < project(a.x, 1, a.y).y && front.b >= project(a.x, 0, a.y).y);
  assert.ok(front.l < 120 * a.x && front.r > 120 * a.x);
  const side = r.screenBox(a.id, (x, y, z) => project(z, y, x))!;
  assert.ok(front.r - front.l > side.r - side.l, 'the projection respects the body heading');
  r.dispose();
});

test('Pacing transfers weight to the supporting side and the head leads the turn', () => {
  const r = rigOf('giraffe',true,false), c = cue('walk',{mv:1,speed:r.legH});
  settle(r,c);
  const sample = (phase:number,turn:number) => {
    c.phase=phase;
    c.turn=turn;
    const j=animate(r,c);
    return {side:j.oz[0], gaze:j.ry[r.head]+r.neck.reduce((a,n)=>a+j.ry[n],0)};
  };
  const left=sample(.3,0), right=sample(.8,0);
  assert.ok(left.side<-.01 && right.side>.01);
  assert.ok(Math.abs(left.side+right.side)<1e-6);
  assert.ok(sample(.8,1).gaze<right.gaze-.05);
  assert.ok(sample(.8,-1).gaze>right.gaze+.05);
  c.mv=0;
  assert.equal(sample(.8,1).side,0);
});

test('The chest continues the same breath on the transition to sleep', () => {
  const r = rigOf('zebra',true,false), c=cue('idle',{t:83.123});
  c.p.still=.4999;
  const a=animate(r,c).sy[0];
  c.p.still=.5001;
  assert.ok(Math.abs(animate(r,c).sy[0]-a)<.00001);
});

test('close bow waves follow the watched swimmer, skip dry land and stop on a dive',()=>{
  const r=renderer(),wakes=new PondWakes();
  const group=Array.from({length:6},(_,i)=>animal(i+1,'capybara',9+i*.38,12.5,{act:'swim'}));
  const s=zoo(group),w=s.state.world,focus=group[4];
  w.terrain.fill(TERRAIN_IDS.indexOf('fresh'));w.heights.fill(4);
  r.sync(s,1,.1,.1,620);
  r.bowWaves(w,focus,group,wakes);
  const u=wakes.u;
  assert.equal(u.uSwimmers.value,4);
  assert.equal(u.uBody.value[0].x,focus.x);
  assert.equal(u.uStroke.value[0].y,2-WATER_DROP);
  const phase=u.uStroke.value[0].z;
  wakes.clear();r.sync(s,1,.4,.3,620);
  r.bowWaves(w,focus,group,wakes);
  assert.equal(u.uStroke.value[0].z,phase,'held frame');
  w.terrain.fill(TERRAIN_IDS.indexOf('meadow'));
  wakes.clear();r.bowWaves(w,focus,group,wakes);
  assert.equal(u.uSwimmers.value,0);
  wakes.add(w,focus.x,focus.y,0,1,1,1,.8);
  assert.equal(u.uSwimmers.value,0,'no bow wave below the surface');
  r.dispose();
});

test('capybara pups share a face while the scent gland belongs only to adult males',()=>{
  const head=(male:boolean,pup:boolean)=>{
    const rig=rigOf('capybara',male,pup);
    return rig.geo[rig.head];
  };
  assert.equal(head(true,true),head(false,true));
  assert.notEqual(head(true,false),head(false,false));
  assert.notEqual(head(true,true),head(true,false));
});

test('Steps disturb the shallows and only surface swimmers leave a wake', () => {
  for (const [species,z,visible] of [
    ['flamingo',0,true],['dolphin',TANK_DEPTH-.075,true],['dolphin',.56,false],['reef_shark',TANK_DEPTH-.075,false],
  ] as const) {
    const r = renderer(), a=animal(1,species,9,13,{act:'swim',z,pz:z}), s=zoo([a]);
    s.state.world.terrain.fill(TERRAIN_IDS.indexOf('fresh'));
    const advance = (move:boolean) => {
      if (move) { a.px=a.x; a.x+=.043; }
      s.state.tick++;
      r.sync(s,1,s.state.tick*.05,.05,148);
    };
    for (let n=0; n<40; n++) advance(true);
    const ripple=r.scene.getObjectByName('Surface ripples') as THREE.InstancedMesh | undefined;
    assert.equal(!!ripple?.visible,visible,species+' '+z);
    if (ripple) {
      assert.ok(ripple.count>0 && ripple.count<=32);
      const saved = ripple.instanceMatrix.array.slice();
      const ages = ripple.instanceColor!.array.slice();
      r.sync(s,1,2.1,.1,148);
      assert.deepEqual(ripple.instanceMatrix.array,saved);
      assert.deepEqual(ripple.instanceColor!.array,ages);
      for (let n=0; n<30; n++) advance(false);
      assert.equal(ripple.visible,false);
      assert.equal(ripple.parent,null);
    }
    r.dispose();
  }
});

test('gorillas blink, move the lower jaw and trade chest beats with both feet grounded', () => {
  const r=rigOf('gorilla',true,false), head=r.geo[r.head];
  assert.ok(r.jaw>=0 && head.userData.eyelids?.length>40);
  assert.equal(eyelids(cue('sleep'),r),16);
  const strokes:number[]=[];
  // Sample a call from the same instant on the pose clock as both legs.
  // Measure both hands in world space. A pose high on the torso in the
  // rest frame would put the knuckles at face height once the ape stands.
  for (let i=0;i<16;i++) {
    const c=cue('roar',{ t:i/40 });
    settle(r,c);
    const j=animate(r,c), m=j.m;
    assert.ok(j.rz[r.jaw]<-.1);
    const hands=r.legs.filter(l=>l.front).map(l=>{
      const o=12*l.lower, [x,y,z]=l.sole.map((v,k)=>v-l.knee[k]);
      const height=m[o+4]*x+m[o+5]*y+m[o+6]*z+m[o+7];
      const belowJaw=m[12*r.jaw+7]-height;
      assert.ok(belowJaw>.2 && belowJaw<.38);
      return m[o]*x+m[o+1]*y+m[o+2]*z+m[o+3];
    });
    strokes.push(hands[0]-hands[1]);
    for (const part of [/hindLowerL/,/hindLowerR/]) assert.ok(Math.abs(lowest(r,part))<.045);
  }
  assert.ok(Math.max(...strokes)>.17 && Math.min(...strokes)<-.17);
});

test('the tyrannosaur closes both rows of teeth and keeps a roar within a plausible gape', () => {
  for (const young of [true, false]) {
    const r = rigOf('tyrannosaurus', true, young);
    const enamel = new THREE.Color('#F5E3BD');
    const row = (part: number) => {
      const {position, color} = r.geo[part].attributes;
      const teeth = new THREE.Box3();
      const v = new THREE.Vector3(), at = new THREE.Vector3(...r.parts[part].at);
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(color.getX(i)-enamel.r) + Math.abs(color.getY(i)-enamel.g) + Math.abs(color.getZ(i)-enamel.b) < .00001)
          teeth.expandByPoint(v.fromBufferAttribute(position, i).add(at));
      }
      assert.ok(teeth.max.x - teeth.min.x > .9 && teeth.min.z < 0 && teeth.max.z > 0, r.parts[part].name);
      return teeth;
    };
    const top = row(r.head), bottom = row(r.jaw);
    assert.ok(top.min.y < bottom.max.y && top.max.z > bottom.max.z, 'lower teeth close inside the upper row');
    let shut = Infinity, widest = 0;
    for (let frame = 0; frame <= 64; frame++) {
      const c = cue('roar', {t: frame / 20, grown: young ? .3 : 1});
      settle(r, c);
      const j = animate(r, c);
      const open = -j.rz[r.jaw];
      shut = Math.min(shut, open);
      widest = Math.max(widest, open);
    }
    assert.ok(shut < .02 && widest > .8 && widest < 1, 'gape during a complete call');
  }
});

test('a horse parts its lips to call and never gapes like a lion', () => {
  for (const s of ['zebra', 'grevy', 'wild_horse'] as SpeciesId[]) {
    const r = rigOf(s, true, false); assert.ok(r.jaw >= 0 && r.plan.bite);
    let widest = 0;
    for (const act of ACTS) for (let i = 0; i < 40; i++) { const c = cue(act, { t: i / 3 }); settle(r, c); widest = Math.max(widest, -animate(r, c).rz[r.jaw]); }
    assert.ok(widest > 0.2 && widest <= r.plan.bite! + 1e-6, `${s} opens its mouth ${widest}`);
  }
  // A cat keeps the whole of its roar.
  const lion = rigOf('lion', true, false); let open = 0;
  for (let i = 0; i < 40; i++) { const c = cue('roar', { t: i / 3 }); settle(lion, c); open = Math.max(open, -animate(lion, c).rz[lion.jaw]); }
  assert.ok(open > 0.8);
});

test('curled sleepers bring the muzzle and tail around the same flank without propping up the chest', () => {
  for (const species of ['tiger', 'snow_leopard', 'red_fox', 'gray_wolf', 'red_panda'] as const) {
    for (const male of [false, true]) for (const seed of [.22, .78]) {
      const r = rigOf(species, male, false), style = (r.plan.sleep.indexOf('curl') + .5) / r.plan.sleep.length;
      const c = cue('sleep', {seed, style, male}), side = seed < .5 ? -1 : 1, length = r.spec.len;
      settle(r, c);
      for (const t of [0, 2, 4, 6]) {
        c.t = t;
        const {m} = animate(r, c), h = 12 * r.head, at = r.parts[r.head].at;
        const nose = side * (m[h+11] + m[h+8]*(r.muzzle[0] - at[0]) + m[h+9]*(r.muzzle[1] - at[1]));
        assert.ok(nose > .09*length && nose < .34*length, species + ' muzzle outside the chest and close to a paw');
        const paw = r.legs.find(l => l.front && l.side === side)!;
        const leg = 12 * paw.lower;
        const z = side * (m[leg+11] + m[leg+8]*(paw.sole[0] - paw.knee[0]) + m[leg+9]*(paw.sole[1] - paw.knee[1]));
        assert.ok(Math.abs(nose - z) < .083 * length, species + ' folded paw under the muzzle');
        const tip = 12 * r.tail[1];
        assert.ok(side * m[tip+11] > r.halfW, species + ' tail outside the flank');
        assert.ok(lowest(r, /tail/) < .04 * length, species + ' tail in contact with the bed');
        assert.ok(lowest(r, /torso/) < .05 * length, species + ' chest near ground');
      }
    }
  }
});

test('the shoulders, tail and haunches stay on the skin through a curl and the return to standing', () => {
  for (const species of ['tiger', 'gray_wolf'] as const) {
    const r = rigOf(species, false, false), root = new THREE.Vector3(...r.parts[0].at);
    // Mark the attachment points on the torso, then transform those points
    // exactly as the skin shader does and compare them with the rigid joints.
    const parts = [r.neck[0], r.tail[0], ...r.legs.map(l => l.upper)];
    const pins = new THREE.BufferGeometry().setFromPoints(parts.map(i => new THREE.Vector3(...r.parts[i].at).sub(root)));
    pins.setAttribute('normal', pins.attributes.position.clone());
    for (const seed of [.15, .85]) {
      const c = cue('idle', {seed, style: (r.plan.sleep.indexOf('curl') + .5)/r.plan.sleep.length, male: false});
      settle(r, c);
      c.dt = 1/20;
      for (let f = 0; f < 150; f++) {
        c.act = f < 76 ? 'sleep' : 'idle';
        c.t += c.dt;
        settle(r, c);
        const j = animate(r, c), m = j.m, skin = pins.clone();
        bendPortrait(skin, j, r.bindings![0]);
        if (f === 75) assert.ok(Math.abs(j.spine) > .45, species + ' back stays straight');
        if (f === 149) assert.ok(Math.abs(j.spine) < .001, species + ' back stays curled');
        for (const [k, i] of parts.entries()) {
          const v = new THREE.Vector3().fromBufferAttribute(skin.attributes.position, k);
          for (const row of [0, 4, 8]) {
            const at = m[row] * v.x + m[row+1] * v.y + m[row+2] * v.z + m[row+3];
            assert.ok(Math.abs(at - m[i*12+row+3]) < 1e-5, species + ' ' + r.parts[i].name + ' lifted off the torso');
          }
        }
      }
    }
  }
});

test('tail bends and penguin necks stay joined while moving, breathing and resting', () => {
  const v = new THREE.Vector3();
  for (const species of ['tiger', 'lion', 'jaguar', 'snow_leopard', 'cheetah', 'red_panda', 'penguin', 'emperor_penguin'] as const) {
    const r = rigOf(species, false, false);
    const penguin = species === 'penguin' || species === 'emperor_penguin';
    const [a, b] = penguin ? [0, r.neck[0]] : r.tail;
    const points = (part: number, geometry: THREE.BufferGeometry) => {
      const p = geometry.attributes.position, map = new Map<string, number>();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        map.set(v.toArray().map((x, k) => Math.round((x + r.parts[part].at[k])*1e5)).join(), i);
      }
      return map;
    };
    for (const rough of [false, true]) {
      const mesh = (p: number) => rough ? r.geo[p].userData.rough() as THREE.BufferGeometry : r.geo[p];
      const left = points(a, mesh(a)), right = points(b, mesh(b));
      const shared = Array.from(left.keys()).filter(k => right.has(k));
      assert.ok(shared.length >= 5, species + ' open cross section');
      if (rough) continue;
      const actions = penguin ? ['idle', 'walk', 'swim', 'roar'] as const : ['idle', 'walk', 'sleep'] as const;
      for (const act of actions) for (const seed of [.15, .85]) {
        const style = penguin ? 0 : (r.plan.sleep.indexOf('curl') + .5) / r.plan.sleep.length;
        const c = cue(act, {seed, style, male: false, mv: act === 'walk' || act === 'swim' ? 1 : 0});
        settle(r, c);
        const j = animate(r, c), m = j.m;
        const posed = (part: number, keys: Map<string, number>) => {
          const skin = r.geo[part].clone();
          if (r.geo[part].userData.flexible) bendPortrait(skin, j, r.bindings![part]);
          return shared.flatMap(k => {
            v.fromBufferAttribute(skin.attributes.position, keys.get(k)!);
            v.set(v.x * j.sx[part], v.y * j.sy[part], v.z * j.sz[part]);
            return [0, 4, 8].map(row => {
              const o = part * 12 + row;
              return m[o]*v.x + m[o+1]*v.y + m[o+2]*v.z + m[o+3];
            });
          });
        };
        const base = posed(a, left), tip = posed(b, right);
        assert.ok(base.every((n, i) => Math.abs(n-tip[i]) < 1e-5), species + ' seam during ' + act);
      }
    }
  }
});

test('a curled sleeper faces the lens after turning to lie down or extending a nap', () => {
  const a = animal(198, 'tiger', 11, 11, {act: 'idle', heading: -2.5, sex: 'f'});
  const sim = zoo([a]), r = renderer();
  r.sync(sim, 1, 0, .1, 1200);
  a.act = 'sleep';
  a.actUntil = 2098;
  a.heading = Math.PI / 2;
  const first = r.framing(sim, a);
  assert.equal(first.tucked, 1);
  assert.equal(first.heading, a.heading);
  r.sync(sim, 1, .1, .1, 1200);
  for (let i = 0; i < 10; i++) {
    a.actUntil++;
    assert.equal(r.framing(sim, a).tucked, first.tucked);
  }
});

test('the wildlife camera follows a wading penguin down into the shallows', () => {
  for (const species of ['penguin', 'emperor_penguin'] as const) {
    const a = animal(1, species, 12.5, 12.5), sim = zoo([a]), r = renderer();
    r.sync(sim, 1, 0, .1, 1200);
    const dry = r.framing(sim, a), head = r.topOf(a.id)!.y;
    sim.state.world.terrain.fill(TERRAIN_IDS.indexOf('fresh'));
    for (let i = 1; i <= 25; i++) {
      sim.state.tick++;
      r.sync(sim, 1, i / 10, .1, 1200);
    }
    const wet = r.framing(sim, a), drop = head - r.topOf(a.id)!.y;
    assert.ok(drop > .1);
    assert.ok(Math.abs(dry.rise - wet.rise - drop) < .001, species + ' shifted below the centre of the picture');
    assert.equal(wet.height, dry.height);
  }
});

test('park icons clear the wildlife picture immediately and still expire while the camera is open', () => {
  const scene = new THREE.Scene(), rig = new CameraRig(SIZE, SIZE, 0), fx = new Effects(scene);
  const sim = zoo([]), visible = () => scene.children.filter(o => o.visible).length;
  fx.calm = true;
  fx.confetti(4, 0, 4); // reduced motion uses a single heart
  fx.frame(sim, 1, .1, rig, false);
  assert.equal(visible(), 1);
  rig.close = true;
  fx.frame(sim, 1, 0, rig, false);
  assert.equal(visible(), 0);
  fx.frame(sim, 1, 3, rig, false);
  rig.close = false;
  fx.frame(sim, 1, 0, rig, false);
  assert.equal(visible(), 0);
  fx.dispose();
});

test('Drinking makes small rings on the water in front of a stationary animal, only until the pool is gone',()=>{
  for(const species of ['eland','guineafowl','elephant','zebra'] as const){
    const r=renderer(),a=animal(1,species,9.3,13.5,{act:'drink',plan:'drink',tx:10.5,ty:13.5}),s=zoo([a]);
    const tile=13*SIZE+10,terrain=s.state.world.terrain;
    terrain[tile]=TERRAIN_IDS.indexOf('fresh');
    const step=()=>{ s.state.tick++;r.sync(s,1,s.state.tick*.05,.05,148); };
    const waves=()=>r.scene.getObjectByName('Surface ripples') as THREE.InstancedMesh|undefined;
    let visible=0;
    for(let n=0;n<180;n++){
      step();
      const ripples=waves();if(!ripples?.visible)continue;
      visible++;
      const m=ripples.instanceMatrix.array;
      assert.equal(Math.floor(m[12]),10,species);
      assert.equal(Math.floor(m[14]),13,species);
    }
    assert.ok(visible>10,species);
    terrain[tile]=0;
    for(let n=0;n<60;n++)step();
    assert.ok(!waves()?.visible);
    r.dispose();
  }
});

test('a bounding cat flexes its spine through two suspensions and the hind feet pass the forefeet',()=>{
  const cats=['cheetah','lion','tiger','amur_tiger','jaguar','leopard','black_panther','snow_leopard'] as const;
  for(const id of cats)for(const male of [true,false]){
    const r=rigOf(id,male,false),h=r.legH,c=cue('run',{mv:1,run:1,speed:10*h,male});
    let close=Infinity,rear=0,front=0,low=0,high=0;
    for(let i=0;i<120;i++){
      c.phase=i/120;
      settle(r,c);
      const j=animate(r,c),feet=r.legs.map(l=>{
        const n=l.foot<0?l.lower:l.foot,o=r.parts[n].at;
        const x=l.sole[0]-o[0],y=l.sole[1]-o[1],z=l.sole[2]-o[2];
        return [0,1,2].map(d=>{
          const a=n*12+d*4,m=j.m;
          return (x*m[a]+y*m[a+1]+z*m[a+2]+m[a+3])/h;
        });
      });
      const height=Math.min(...feet.map(p=>p[1]));
      assert.ok(height>-.03,id+' foot below ground');
      if(c.phase<.5)front=Math.max(front,height);
      else rear=Math.max(rear,height);
      low=Math.min(low,j.arch);high=Math.max(high,j.arch);
      for(let a=0;a<2;a++)for(let b=2;b<4;b++)
        close=Math.min(close,Math.hypot(...feet[a].map((v,k)=>v-feet[b][k])));
    }
    assert.ok(front>.079&&rear>.079,id+' airborne at full stretch and gathered');
    assert.ok(low<-.15&&high>.071,id+' arch and extend');
    assert.ok(close>.156,id+' paws stay apart '+close);
    const rest=cue('idle',{male});
    settle(r,rest);
    assert.equal(animate(r,rest).arch,0);
  }
});

test('both panda paws stay wrapped around the bamboo through each chew',()=>{
  const scene=new THREE.Scene(),food=new Mouthfuls(scene);
  for(const id of ['giant_panda','red_panda'] as const){
   const r=rigOf(id,true,false),L=r.spec.len,paw=(id==='giant_panda'?.082:.031);
   const c=cue('eat',{seed:.22,male:true});
   for(let t=0;t<60;t++){
    c.t=t/10;c.meal=mealAt(30-(t%18),.12);settle(r,c);
    const J=animate(r,c);
    const point=(i:number,x:number,y:number,z:number)=>{
      const at=r.parts[i].at,o=i*12,m=J.m;
      const pos=(d:number)=>(x-at[0])*m[o+d]+(y-at[1])*m[o+d+1]+(z-at[2])*m[o+d+2]+m[o+d+3];
      return new THREE.Vector3(pos(0),pos(4),pos(8));
    };
    const mouth=point(r.head,r.muzzle[0],r.muzzle[1]-.008*L,0);
    food.begin();food.show(id,c.meal,mouth,0,L,true);
    const M=new THREE.Matrix4();
    (scene.children[0] as THREE.InstancedMesh).getMatrixAt(0,M);
    const shaft=new THREE.Line3(new THREE.Vector3(0,0,-.138).applyMatrix4(M),new THREE.Vector3(0,.006,.124).applyMatrix4(M));
    for(const l of r.legs)if(l.front){
      const palm=point(l.lower,l.sole[0]+l.toe*.53,l.sole[1]+.027*L,l.sole[2]);
      const p=shaft.closestPointToPoint(palm,true,new THREE.Vector3());
      const dist=palm.distanceTo(p);
      // The radius of the shaft and each curved pad overlap. Neither
      // forepaw should pass right through the cane to meet the other.
      assert.ok(dist>paw*.47&&dist<paw*1.07,id+' '+t+' '+l.side+' '+dist);
    }
   }

  }
  food.dispose();
});

test('the forepaws of a sunning cat bend flat onto the stone at the wrists',()=>{
  const ledge={stone:8,cave:true,x:4,y:4,top:1.225,along:0,fromX:6,fromY:4,start:1,down:210};
  for(const id of LEAPERS)for(const male of [true,false]){
    const r=rigOf(id,male,false);
    if(!r.plan.levelPaws)continue;
    const c=cue('sit',{male,ledge:ledgeAt(ledge,onTopAt(ledge)+16)});
    settle(r,c);const j=animate(r,c);
    for(const l of r.legs.filter(q=>q.front)){
      const g=r.geo[l.lower].clone(),o=l.lower*12;
      bendPortrait(g,j,r.bindings![l.lower]);
      const p=g.attributes.position;
      let pad=Infinity,x=-Infinity,tip=Infinity;
      for(let i=0;i<p.count;i++){
        const v=(k:number)=>j.m[o+k]*p.getX(i)+j.m[o+k+1]*p.getY(i)+j.m[o+k+2]*p.getZ(i)+j.m[o+k+3];
        pad=Math.min(pad,v(4));
        if(v(0)>x){x=v(0);tip=v(4);}
      }
      assert.ok(Math.abs(pad)<r.spec.len*.032,id+' pad '+pad);
      assert.ok(tip<l.pad!*1.1,id+' toes '+tip);
      g.dispose();
    }
    const launch=cue('sit',{male,ledge:ledgeAt(ledge,ledge.start+19)});
    settle(r,launch);
    assert.equal(animate(r,launch).pads,0);
  }
});

test('a tiger lowers its shoulders for a stalk without tipping its paws or sliding on its heels',()=>{
  for(const male of [true,false])for(const young of [true,false]){
    const r=rigOf('sumatran_tiger',male,young);
    for(const observing of [0,.06,.15,.28,.5,.86,.95,1]){
      const c=cue('enrich',{male,grown:young?.25:1,observing});
      settle(r,c);
      const j=animate(r,c);
      if(observing===.5)assert.ok(j.oy[0]<-.16);
      for(const leg of r.legs){
        const mesh=r.geo[leg.lower].clone(),o=leg.lower*12;
        bendPortrait(mesh,j,r.bindings![leg.lower]);
        const p=mesh.attributes.position;
        let ground=Infinity,tip=-Infinity,toes=Infinity;
        for(let i=0;i<p.count;i++){
          const at=(axis:number)=>j.m[o+axis]*p.getX(i)+j.m[o+axis+1]*p.getY(i)+j.m[o+axis+2]*p.getZ(i)+j.m[o+axis+3];
          ground=Math.min(ground,at(4));
          if(at(0)>tip){tip=at(0);toes=at(4);}
        }
        assert.ok(Math.abs(ground)<.009,'paw contact '+ground);
        assert.ok(toes<leg.pad!*.61,'raised toes '+toes);
        assert.ok(tip>leg.sole[0]+leg.pad!*1.27,'front of pad '+tip);
        mesh.dispose();
      }
    }
    const rest=cue('idle',{male});
    settle(r,rest);
    assert.equal(animate(r,rest).plantPads,false);
  }
});

test('a binturong braces on the boards before walking the rope one paw at a time', () => {
  // A tower and a smaller post at different elevations. Measure the paws
  // after the joint solve, including the steps up from and down to the deck.
  const len = 3.536, a = .72, b = .31, sag = sagOf(len);
  const ra = seatAt(a, KNACKS.binturong), rb = seatAt(b, KNACKS.binturong);
  for (const scale of [.75, .99, 1.12]) for (const h1 of [1.5, 1.7, 2]) {
    const r = rigOf('binturong', true, scale < .8), c = cue('walk'), grip = newGrip();
    const rope = { x0: 0, y0: 0, h0: 1.7, x1: len, y1: 0, h1 };
    let transfer = false;
    const raised = new Set<number>();
    for (let d = ra; d <= len - rb; d += .0125) {
      const deck = (d < len / 2 ? rope.h0 : h1) - DROP, edge = (d < len / 2 ? a : len - b) - d;
      const free = freeAt(d, len, ra, rb), y = deck + (ropeAt(rope, d / len) - deck) * free;
      c.hold = { mode: 'balance', x: d, y, z: 0, c: 1, s: 0, scale, rope, len, sag, d, free,
        moving: true, deck, edge, skin: 0, grip };
      const { m } = animate(r, c);
      assert.ok(m.every(Number.isFinite));
      let held = 0, fore = 0, push = false;
      for (const l of r.legs) {
        const at = (k: number) => {
          const i = l.lower * 12 + k;
          return scale * (m[i + 3] + m[i] * (l.sole[0] - l.knee[0]) +
            m[i + 1] * (l.sole[1] - l.knee[1]) + m[i + 2] * (l.sole[2] - l.knee[2]));
        };
        const x = d + at(0), h = y + at(4);
        const line = Math.hypot(h - ropeAt(rope, x / len), at(8)) <= ROPE_R + .015;
        const board = (x < a + .025 || x > len - b - .025) && Math.abs(h - deck) < .025;
        if (line || board) held++;
        else if (free === 1) raised.add(l.lower);
        if (line && l.front) fore++;
        if (board && !l.front) push = true;
      }
      assert.ok(held >= (free === 1 ? 3 : 1), `only ${held} paws at ${d}, size ${scale}, end ${h1}`);
      if (d < len / 2 && fore === 2 && push) transfer = true;
    }
    assert.ok(transfer, 'front paws grip before the final push off');
    assert.equal(raised.size, 4);
  }
});

test('the climbing branch supports the toes and the loops of a resting tree boa at every scale',()=>{
  for(const id of BRANCH_CLIMBERS)for(const scale of [.85,1,1.15]){
    const r=rigOf(id,true,false),unit=drawnLength(id)/r.spec.len,radius=.065*scale/unit;
    const c=cue('sit',{branch:1,branchRadius:radius});
    settle(r,c);
    const j=animate(r,c),m=j.m;
    if(id==='emerald_boa'){
      drape(j,c);
      const parts=[...r.tail,...r.neck];
      for(const n of parts){
        const a=n*12;
        assert.ok(Math.abs(Math.hypot(m[a+7]+radius,m[a+11])-radius-.481)<.001);
      }
      assert.ok(parts.some(n=>m[n*12+7]<-radius*2));
      for(const chain of [r.tail,r.neck])for(let i=1;i<chain.length;i++){
        const d=Math.hypot(...[3,7,11].map(k=>m[chain[i]*12+k]-m[chain[i-1]*12+k]));
        assert.ok(Math.abs(1-d)<.001);
      }
    }else{
      assert.equal(r.legs.length,4);
      for(const l of r.legs){
        const at=r.parts[l.lower].at,o=l.lower*12;
        const sole=(i:number)=>m[o+i]*(l.sole[0]-at[0])+m[o+i+1]*(l.sole[1]-at[1])+m[o+i+2]*(l.sole[2]-at[2])+m[o+i+3];
        assert.ok(Math.abs(Math.hypot(sole(4)+radius,sole(8))-radius)*unit<.004,id);
        assert.ok(sole(8)*l.side>0,id);
      }
    }
  }
});

test('a dust bath puts the weight on the flank or back without burying the head, antlers or feet',()=>{
  for(const id of Object.keys(ROLLERS) as SpeciesId[])for(const seed of [.24,.76]){
    const r=rigOf(id,true,false);
    for(const tick of [25,30,36,43,51,61]){
      const dust=dustAt(DUST_TICKS-tick,id),c=cue('roll',{t:tick/10,seed,dust});
      settle(r,c);animate(r,c);
      const y=lowest(r,/./)/r.spec.len;
      assert.ok(y>-.008&&y<.008,id+' at '+tick+' on '+seed+' height '+y);
      assert.ok(Math.abs(c.p.roll)<(dust.flank?1.11:2.8));
      if(!dust.flank&&tick===30)assert.ok(Math.abs(c.p.roll)>2.5);
    }
  }
});

test('mane, trunk, neck and antlers move continuously through a full kneel, roll and recovery',()=>{
  for(const id of ['lion','elephant','elk','zebra','mammoth','giant_panda'] as const){
    const r=rigOf(id,true,false),c=cue('roll',{dt:1/60,seed:.69});
    let last:Float32Array|undefined;
    for(let i=0;i<=DUST_TICKS*6;i++){
      c.t=i/60;c.dust=dustAt(DUST_TICKS-i/6,id);settle(r,c);animate(r,c);
      const m=r.joints.m;
      if(last)for(let a=0;a<m.length;a+=12){
        const jump=Math.hypot(m[a+3]-last[a+3],m[a+7]-last[a+7],m[a+11]-last[a+11])/r.spec.len;
        assert.ok(jump<.055,id+' '+r.parts[a/12].name+' frame '+i);
      }
      if(!last)last=new Float32Array(m.length);
      last.set(m);
    }
  }
});

test('pond feeders put their bills in water and clear the bed through both the dive and the return stroke',()=>{
  for(const id of ALL.filter(pondMenu)){
    const r=rigOf(id,true,false),scale=drawnSize(SPECIES[id].size)/r.spec.len;
    const h=r.head,at=r.parts[h].at,dx=r.muzzle[0]-at[0],dy=r.muzzle[1]-at[1];
    for(const terrain of ['fresh_ford','fresh','fresh_pool'] as const){
      const depth=waterDepth(terrain),meal=pondStyle(id,depth),surface=Math.min(depth,r.float*scale);
      let immersed=0;
      for(let i=0;i<=DABBLE_TICKS;i+=2){
        const p=dabbleAt(meal,DABBLE_TICKS-i);
        const sink=surface+pondDrop(p.under,scale,depth,surface);
        const c=cue('enrich',{t:i/10,dive:p.under,paddling:true,pondMeal:{...p,line:sink/scale,depth:depth/scale}});
        settle(r,c);
        const m=animate(r,c).m,q=h*12;
        const bill=(m[q+4]*dx+m[q+5]*dy+m[q+7])*scale-sink;
        const low=lowest(r,/torso|neck|jaw|head|Lower|Upper/)*scale-sink;
        const msg=id+' '+terrain+' at '+i;
        assert.ok(Math.min(bill,low)>-depth,msg);
        if(bill<0&&p.reach>.91)immersed++;
        if(!i||i===DABBLE_TICKS)assert.ok(bill>0,msg);
      }
      assert.ok(immersed>=8,id+' '+terrain+' missed the food');
    }
  }
});

test('sea turtle wrists bend through a full stroke and clear an arched passage on both sides',()=>{
  const g={from:10*SIZE+5,to:10*SIZE+17,style:'lagoon' as const};
  for(const species of ['hawksbill','sea_turtle','leatherback'] as const){
    const r=rigOf(species,true,false),body=bodyOf(species,SPECIES[species].size);
    const length=drawnLength(species),scale=1.06*length/r.spec.len;
    let maxBend=0,low=Infinity,high=-Infinity;
    for(let frame=0;frame<16;frame++){
      const c=cue('swim',{phase:frame/16,mv:1,speed:1,turn:frame<8?1:-1});
      settle(r,c);
      const j=animate(r,c),m=j.m;
      for(const index of r.duos.get('fin')!){
        const source=r.geo[index],skin=source.clone();
        assert.ok(source.userData.flexible);
        bendPortrait(skin,j,r.bindings![index]);
        const p=skin.attributes.position,rest=source.attributes.position,o=index*12;
        const spots=[0,.4,.73,1.02,1.28].map(off=>{
          const a=animal(1,species,9,10.5+off,{heading:frame%2?.47:0});
          clearGallery(SIZE,g,a,body);
          return a;
        });
        for(let i=0;i<p.count;i+=3){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
          const height=(m[o+4]*x+m[o+5]*y+m[o+6]*z+m[o+7])*scale;
          low=Math.min(low,height);high=Math.max(high,height);
          if(Math.abs(z)<r.spec.len*.3)continue;
          maxBend=Math.max(maxBend,Math.abs(y-rest.getY(i))*scale);
          if(height>0)continue;
          const u=(m[o]*x+m[o+1]*y+m[o+2]*z+m[o+3])*scale;
          const v=(m[o+8]*x+m[o+9]*y+m[o+10]*z+m[o+11])*scale;
          for(const a of spots){
            const y=a.y+u*Math.sin(a.heading)+v*Math.cos(a.heading);
            if(Math.abs(y-10.5)>GALLERY_RADIUS)continue;
            assert.ok(a.z+height>=glassRoof(SIZE,g,a.x,y),species+' struck the roof');
          }
        }
        skin.dispose();
      }
    }
    assert.ok(maxBend>.05*length&&low<-.24*length&&high>.22*length,species+' lacks a stroke');
  }
});

test('crocodilians glide with the eyes and nostrils clear, feet trailing and a travelling tail stroke',()=>{
  for(const id of ['crocodile','alligator','spectacled_caiman','saltwater_crocodile','gharial'] as const){
    for(const male of [false,true])for(const young of [false,true]){
      const r=rigOf(id,male,young);
      let left=0,right=0;
      for(let step=0;step<48;step++){
        const sweep=step/48,c=cue('swim',{male,grown:young?.15:1,mv:.94,speed:1,phase:.37,sweep,t:5+sweep});
        settle(r,c);
        const j=animate(r,c),m=j.m;
        function at(i:number,x:number,y:number,z:number,row=1){
          const o=i*12+row*4,p=r.parts[i].at;
          return (x-p[0])*m[o]*j.sx[i]+(y-p[1])*m[o+1]*j.sy[i]+(z-p[2])*m[o+2]*j.sz[i]+m[o+3];
        }
        const nose=at(r.head,r.muzzle[0]-.047,.401,0)-r.float;
        assert.ok(nose>.005&&nose<.078,id+' nose at '+nose);
        assert.ok(at(r.head,1.076,.472,.155)>r.float&&at(r.neck[0],.764,.46,0)>r.float);
        const tip=at(r.tail.at(-1)!,-2.17,.135,0,2);
        left=Math.min(left,tip);right=Math.max(right,tip);
        for(const l of r.legs){
          const [x,y,z]=l.sole;
          assert.ok(at(l.lower,x,y,z,0)<l.hip[0]-.23);
          const toe=at(l.lower,x+.17,.016,z);
          assert.ok(toe<.245&&toe>0,id+' toe at '+toe);
        }
      }
      assert.ok(left<-.24&&right>.24,id+' tail sweeps both ways');
    }
  }
});
