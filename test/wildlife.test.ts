import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { type SpeciesId } from '../src/core/types.ts';
import { loadSim, saveSim, createSim } from '../src/sim/sim.ts';
import { creativeZoo } from '../src/content/creative.ts';
import { field, yard } from './fixture-people.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { hash2 } from '../src/core/rng.ts';
import { Stage } from '../src/render/view.ts';
import { Herd } from '../src/render/view-herd.ts';
import { Shade } from '../src/render/view-shade.ts';
import { AnimalRenderer, rigOf } from '../src/render/animals.ts';
import { Rig, PortraitSight, portraitSpan, MIN_SPAN } from '../src/render/view-camera.ts';
import { TERRAIN_IDS } from '../src/content/ids.ts';
import { TERRAIN } from '../src/content/terrain.ts';
import { Blobs, CLEAR, FIRM, GROUND_LIGHT, bodyPatch, standOut } from '../src/render/view-blobs.ts';
import { hazeStrength } from '../src/render/view-haze.ts';
import { PATTERNS, PATTERN_COLS, PATTERN_SIDE } from '../src/render/patterns.ts';
import { projectPattern } from '../src/render/view-pattern.ts';

test('Coats are attached to the species and stay within their painting in every pose variant', () => {
  const ids = Object.keys(PATTERNS) as SpeciesId[], rows = Math.ceil(ids.length / PATTERN_COLS);
  for (const [i,id] of ids.entries()) {
    for (const male of [true, false]) for (const young of [true, false]) {
      const r = rigOf(id,male,young);
      let marked = 0;
      r.geo.forEach((g,part) => {
        if (!g.userData.pattern) return;
        const uv = projectPattern(g.userData.pattern,g.attributes.position.array as Float32Array,g.attributes.color.array as Float32Array);
        assert.equal(uv.length,2 * g.attributes.position.count);
        for (let j=0; j<uv.length; j+=2) {
          if (!uv[j] && !uv[j+1]) continue;
          const x = uv[j]/65535*PATTERN_COLS - i%PATTERN_COLS, y = uv[j+1]/65535*rows - Math.floor(i/PATTERN_COLS);
          const inset = Math.min(x,y,1-x,1-y)*PATTERN_SIDE;
          assert.ok(inset > .9, id + ' ' + r.parts[part].name + ' at ' + [x,y].join(','));
          marked++;
        }
      });
      if(id==='guineafowl'&&young){
        assert.equal(marked,0,'Striped keets do not wear the adult spots');
        assert.notDeepEqual(r.geo[0].attributes.color.array,rigOf(id,male,false).geo[0].attributes.color.array);
      }else assert.ok(marked > 100, id);
    }
  }
  const material = (id: SpeciesId) => rigOf(id,true,false).geo[0].userData.coat;
  assert.equal(new Set([material('elephant'),material('tiger'),material('crocodile'),material('dolphin')]).size,4);
});

test('an animal keeps its markings across renaming, saves, slot changes and a growing herd', () => {
  const sim = field();
  // Fill past the initial capacity of a part buffer.
  for (let i=0; i<10; i++) spawnAnimal(sim,'zebra','m',10+i,10);
  const a = sim.state.animals[0];
  const scene = new THREE.Scene(), shade = new Shade(), herd = new Herd(scene,shade);
  const actors = new AnimalRenderer(herd.pen);
  const check = (s: typeof sim) => {
    actors.sync(s,1,1,.016);
    herd.gather();
    const texture = (herd as unknown as {parts:{value:THREE.DataTexture}}).parts.value;
    const d = texture.image.data as Float32Array;
    let part = 0;
    const keys = s.state.animals.map(a=>Math.fround(hash2(a.id,17)));
    assert.equal(new Set(keys).size, keys.length);
    for (const obj of herd.pen.children) {
      if (!(obj instanceof THREE.InstancedMesh) || !obj.userData.coatSeeds) continue;
      // Left and right limbs can share a mesh.
      const copies = obj.count / keys.length;
      assert.ok(Number.isInteger(copies) && copies >= 1);
      for (let i=0;i<obj.count;i++) {
        assert.equal(obj.instanceMatrix.array[i*16+15],1);
        const seed = d[part++*16+15];
        assert.equal(seed,obj.userData.coatSeeds[i]);
        assert.equal(seed,keys[Math.floor(i/copies)]);
      }
    }
    assert.equal(part, keys.length*rigOf('zebra',true,false).parts.length);
  };
  check(sim);
  assert.ok(sim.apply({type:'rename', ref:{type:'animal',id:a.id}, name:'Quill'}).ok);
  const live = loadSim(saveSim(sim));
  live.state.animals.reverse();
  check(live);
  assert.equal(live.d.byId.animal(a.id)?.name,'Quill');
  actors.dispose(); herd.dispose(); shade.dispose();
});

test('A close-up follows a tall animal right to the boundary and through each turn', () => {
  for (const still of [false,true]) for (const [width,height] of [[390,844],[1450,810]]) {
    const r = new Rig(16,16,0), at = { x:.1, y:15.9, up:3 };
    r.resize(width,height); r.close = true; r.still = still;
    const span = portraitSpan(1.6,2.1,r.aspect);
    assert.ok(span >= 1.6 && span/r.aspect > 2.1);
    r.place(2,2,span); r.follow(at);
    for (let i=0;i<36;i++) r.update(.05);
    for (let turn=0;turn<4;turn++) {
      r.rotate(1);
      for (let step=0;step<12;step++) {
        r.update(.04);
        const p = new THREE.Vector3(at.x,at.up,at.y).project(r.camera);
        assert.ok(Math.abs(p.x)<.001 && Math.abs(p.y)<.001, 'lost center on turn ' + turn + ' step ' + step);
      }
      assert.equal(r.settling,false);
    }
    r.zoomBy(20);
    for (let i=0;i<36;i++) r.update(.05);
    assert.ok(r.span<MIN_SPAN);
    r.close=false; r.follow(null); r.place(4,8,r.span);
    assert.equal(r.span,MIN_SPAN);
  }
});

test('The wildlife camera leaves room for open wings and honours manual zoom after landing', () => {
  for (const [width, height] of [
    [390, 844],
    [1280, 720],
  ])
    for (const still of [false, true]) {
      const r = new Rig(40, 40, 0);
      const settle = () => {
        for (let frame = 0; frame < 30; frame++) r.update(1 / 30);
        assert.ok(!r.settling);
      };
      r.resize(width, height);
      r.close = true;
      r.still = still;
      r.portrait({ x: 4, y: 7, up: 0.9 }, 0.7, 0.45, 0);
      const folded = r.span;
      r.frameWings(2);
      r.update(0.04);
      assert.ok(r.span > folded);
      if (!still) assert.ok(r.settling);
      settle();
      assert.ok(r.span > 2 && r.span / r.aspect > 2);
      const open = r.span;
      r.frameWings(0);
      settle();
      assert.equal(r.span, folded);
      r.frameWings(2);
      settle();
      r.zoomBy(1.3);
      settle();
      r.frameWings(0);
      settle();
      assert.equal(r.span, open / 1.3);
    }
});

test('continuous orbit centres the face from either side and keeps a manual angle through turns and resizing', () => {
  const at = {x:.1,y:31.9,up:2.1};
  for (const still of [false,true]) for (let n=0; n<8; n++) {
    const rig = new Rig(32,32,.5), point = new THREE.Vector3(at.x,at.up,at.y);
    const centred = () => {
      const p = point.clone().project(rig.camera);
      assert.ok(Math.hypot(p.x,p.y)<1e-6);
    };
    rig.resize(1280,720); rig.place(8,9,21,2); rig.still = still;
    const eye = rig.toEye.clone(), heading = Math.PI*n/4;
    rig.orbit(168,-72); // The building camera is fixed.
    assert.deepEqual(rig.toEye,eye);
    rig.close = true;
    rig.portrait(at,1.9,2.1,heading);
    centred();
    const f = rig.toEye.x*Math.cos(heading) + rig.toEye.z*Math.sin(heading);
    assert.ok(f>.4 && f<.6);
    for (const dy of [38,1800,-1800,100]) {
      rig.orbit(165,dy); centred();
      assert.ok(rig.toEye.y>.2 && rig.toEye.y<.9);
    }
    const custom = rig.toEye.clone();
    rig.resize(390,844); rig.portrait(at,1.9,2.1); centred();
    assert.ok(custom.distanceTo(rig.toEye)<1e-7);
    for (let i=0;i<4;i++) {
      rig.rotate(1); centred();
      for (let j=0;j<12;j++) { rig.update(.04); centred(); }
    }
    assert.ok(custom.distanceTo(rig.toEye)<1e-7);
    rig.close = false; rig.place(8,9,21,2);
    assert.deepEqual(rig.toEye,eye);
  }
});

test('leaving the wildlife camera restores the map after zooming and changing animals', () => {
  const sim = field();
  const birds = [spawnAnimal(sim,'macaw','m',14,36),spawnAnimal(sim,'macaw','f',17,30)];
  const stage = new Stage(sim,true), r = stage.rig;
  r.resize(1280,800); r.place(9,18,24,2);
  const initial = r.camera.matrixWorld.clone();
  for (const a of birds) {
    stage.closeUp(true);
    stage.frame(.1,1,null,{type:'animal',id:a.id});
    assert.ok(r.span < 3);
    r.zoomBy(1.25); r.rotate(1); r.orbit(340,110);
  }
  stage.closeUp(false);
  stage.frame(.1,1,null,null);
  assert.deepEqual([r.x,r.y,r.span,r.rot],[9,18,24,2]);
  assert.ok(initial.equals(r.camera.matrixWorld));
  stage.dispose();
});

test('The first giraffes start clear of the rocks in the plains', () => {
  const s = createSim(creativeZoo()).state;
  const stone = s.props.find(p => p.def === 'sandstone_slab')!;
  for (const a of s.animals.filter(a => a.species === 'giraffe')) assert.ok(Math.hypot(a.x-stone.x,a.y-stone.y)>1);
});

test('the wildlife camera clears foreground glass, roofs and trees while preserving the background at every turn', () => {
  const k = Math.sqrt(1/3);
  for (const x of [-1,1]) for (const z of [-1,1]) {
    const sight = new PortraitSight(new THREE.Vector3(x*k,k,z*k), 25, 0, 30, .42, .5);
    const opacity = (along:number,side:number,r:number,h:number) =>
      sight.opacity(25 + along*x + side*z,0,30 + along*z - side*x,r,h);
    assert.equal(opacity(1,0,.55,2.2), 0, 'glass in front');
    assert.equal(opacity(1.5,0,1.1,2.3), 0, 'roof in front');
    assert.equal(opacity(2,0,.64,3.2), 0, 'tree in front');
    assert.equal(opacity(-1,0,.7,5), 1, 'tree behind');
    assert.equal(opacity(.5,1.4,.44,4), 1, 'next to the animal');
    assert.equal(opacity(1.5,0,.45,.3), 1, 'low foliage');
  }
});

test('close-ups remove the bright rim from only the selected tank and restore it on exit', () => {
  const sim = field();
  const near = yard(sim, 7, 7, 12, 12, 'tank_glass', 'sand'),
    far = yard(sim, 22, 7, 12, 12, 'tank_glass', 'reef');
  const a = spawnAnimal(sim, 'wrasse', 'm', 13, 13),
    b = spawnAnimal(sim, 'seahorse', 'f', 27, 14);
  const stage = new Stage(sim, true),
    glass = (id: number) => stage.water.tanks.find((t) => t.id === id)!.mesh.material.uniforms;
  stage.rig.resize(1280, 800);
  stage.closeUp(true);
  stage.frame(0.1, 1, null, { type: 'animal', id: a.id });
  assert.equal(glass(near.id).uPortrait.value, true);
  assert.equal(glass(far.id).uFocus.value.w, 1);
  assert.equal(glass(far.id).uPortrait.value, false);
  far.waterQuality = 60;
  stage.frame(0.1, 1, null, { type: 'animal', id: b.id });
  assert.equal(glass(near.id).uPortrait.value, false);
  assert.equal(glass(far.id).uPortrait.value, true);
  assert.ok(glass(far.id).uDirt.value > 0.25);
  stage.closeUp(false);
  stage.frame(0.1, 1, null, null);
  assert.equal(glass(far.id).uPortrait.value, false);
  assert.equal(glass(near.id).uFocus.value.w, 0);
  stage.dispose();
});

test('the wildlife camera puts air behind its subject at animal height, next to none at the usual angle and none over the park', () => {
  // Strength by the sine of the pitch: all of it at the 12.9 degree floor, a trace at 22.5, nothing from 27 up.
  const full = hazeStrength(Math.sin(Math.PI / 14));
  assert.ok(full > .35 && full < .55);
  assert.equal(hazeStrength(.1), full);
  const usual = hazeStrength(Math.sin(Math.PI / 8));
  assert.ok(usual > 0 && usual < full * .12, 'the ground stays clear at the usual angle: ' + usual);
  assert.equal(hazeStrength(Math.sin(Math.PI / 6)), 0);
  for (let s = .05, last = full; s < 1; s += .01) { const k = hazeStrength(s); assert.ok(k <= last + 1e-9, 'thins as the camera rises'); last = k; }

  const sim = field();
  yard(sim, 7, 7, 12, 12, 'chain_link', 'savanna');
  const tank = yard(sim, 24, 7, 12, 12, 'tank_glass', 'sand');
  const zebra = spawnAnimal(sim, 'zebra', 'm', 13, 13), fish = spawnAnimal(sim, 'wrasse', 'm', 30, 13);
  assert.equal(fish.exhibit, tank.id);
  const stage = new Stage(sim, true), u = stage.shade.u, r = stage.rig;
  r.resize(1280, 800);
  stage.frame(.1, 1, null, { type: 'animal', id: zebra.id });
  assert.equal(u.uHaze.value.w, 0, 'following an animal over the park');
  stage.closeUp(true);
  stage.frame(.1, 1, null, { type: 'animal', id: zebra.id });
  assert.ok(Math.abs(u.uHaze.value.w - usual) < 1e-6);
  r.orbit(0, 900);
  stage.frame(.1, 1, null, { type: 'animal', id: zebra.id });
  assert.ok(Math.abs(u.uHaze.value.w - full) < 1e-6);
  // The air stands behind the animal as the eye sees it, clear of its body, and is thickest by the far edge of the picture or a little beyond.
  const at = u.uHazeAt.value, away = new THREE.Vector2(-r.toEye.x, -r.toEye.z).normalize();
  assert.ok(Math.abs(at.x - away.x) < 1e-6 && Math.abs(at.y - away.y) < 1e-6);
  const depth = (x: number, z: number) => (x * at.x + z * at.y - at.z) * at.w, here = stage.where({ type: 'animal', id: zebra.id }, 1)!;
  assert.ok(depth(here.x, here.z) < 0 && depth(here.x + away.x * .6, here.z + away.y * .6) < 0, 'the subject is clear from nose to tail');
  assert.ok(depth(here.x - away.x * 3, here.z - away.y * 3) < 0, 'and so is everything in front of it');
  const edge = r.span / r.aspect / 2 / r.toEye.y, far = depth(here.x + away.x * edge, here.z + away.y * edge);
  assert.ok(far > .3 && far <= 1, 'depth at the top of the picture: ' + far);
  r.zoomBy(.2);
  stage.frame(.1, 1, null, { type: 'animal', id: zebra.id });
  assert.ok(1 / u.uHazeAt.value.w <= 12, 'a wide picture still fills with air');
  r.orbit(0, -900);
  stage.frame(.1, 1, null, { type: 'animal', id: zebra.id });
  assert.equal(u.uHaze.value.w, 0, 'looking down');
  r.orbit(0, 900);
  stage.frame(.1, 1, null, { type: 'animal', id: fish.id });
  stage.frame(.1, 1, null, { type: 'animal', id: fish.id });
  assert.equal(u.uHaze.value.w, 0, 'water has its own depth');
  r.orbit(0, 900);
  stage.frame(.1, 1, null, { type: 'animal', id: zebra.id });
  r.orbit(0, 900);
  stage.frame(.1, 1, null, { type: 'animal', id: zebra.id });
  assert.ok(u.uHaze.value.w > .35);
  stage.closeUp(false);
  stage.frame(.1, 1, null, null);
  assert.equal(u.uHaze.value.w, 0, 'back in the park');
  // The patches under far animals lie on ground the air has paled, and read the same two numbers.
  const blobs = (stage.underfoot as unknown as { material: THREE.ShaderMaterial }).material.uniforms;
  assert.equal(blobs.uHaze, u.uHaze); assert.equal(blobs.uHazeAt, u.uHazeAt);
  stage.dispose();
});

test('a still from the wildlife camera shows what stands in the way whole or not at all', () => {
  const k = Math.sqrt(1/3), eye = new THREE.Vector3(k,k,k);
  const soft = new PortraitSight(eye, 25, 0, 30, .42, .5), whole = new PortraitSight(eye, 25, 0, 30, .42, .5, false, true);
  let partial = 0;
  for (let along = -2; along <= 3; along += .05) for (let side = -2; side <= 2; side += .05) {
    const x = 25 + along*k + side*k, z = 30 + along*k - side*k, a = soft.opacity(x,0,z,.55,2.2), b = whole.opacity(x,0,z,.55,2.2);
    assert.ok(b === 0 || b === 1);
    if (a === 0 || a === 1) assert.equal(b, a); else { partial++; assert.equal(b, a < .5 ? 0 : 1); }
  }
  assert.ok(partial > 20, 'the sample crosses the fade');
});

test('coats are told from the ground as it is painted, and the print never ends up closer to it', () => {
  const light = (id: string) => GROUND_LIGHT[TERRAIN_IDS.indexOf(id as typeof TERRAIN_IDS[number])];
  assert.equal(GROUND_LIGHT.length, TERRAIN_IDS.length);
  for (const id of TERRAIN_IDS) {
    const c = new THREE.Color(TERRAIN[id].color), swatch = Math.sqrt(c.r * .3 + c.g * .6 + c.b * .1);
    assert.ok(light(id) > .2 && light(id) < swatch, id + ' is painted darker than its lighter swatch');
  }
  // Measured in the running game in May: savanna grass .56, rainforest floor .40, sand .81, snow .89. Spring grass
  // measured .62 and is a little deeper in summer, which is what the table holds.
  for (const [id, seen] of [['lawn', .57], ['savanna', .56], ['jungle', .4], ['woodland', .42], ['sand', .81], ['snow', .89], ['mud', .35], ['redearth', .46]] as const)
    assert.ok(Math.abs(light(id) - seen) < .035, id + ' ' + light(id));
  for (let ground = .2; ground < .95; ground += .025) for (let coat = .15; coat < .97; coat += .0125) {
    const k = standOut(coat, ground), was = Math.abs(coat - ground), now = Math.abs(coat * Math.sqrt(k) - ground);
    assert.ok(k >= .74 && k <= 1.25);
    if (was >= CLEAR) assert.equal(k, 1);
    // Further off than it was, and within a whisker of the furthest the print is allowed to take it.
    else assert.ok(now > was && now > Math.min(CLEAR, .118 * coat) - .021, `coat ${coat} on ${ground} went from ${was} to ${now}`);
  }
  // Savanna grass is painted far darker than its swatch: giraffes and zebras on it keep their own colours,
  // and a sauropod on the rainforest floor is no longer printed as a dark shape.
  const coat = (id: SpeciesId) => rigOf(id, true, false).light;
  for (const id of ['giraffe', 'zebra'] as const) assert.equal(standOut(coat(id), light('savanna')), 1, id);
  assert.equal(standOut(coat('brachiosaurus'), light('jungle')), 1);
  assert.equal(standOut(coat('gorilla'), light('jungle')), 1);
  assert.ok(standOut(coat('lion'), light('savanna')) > 1, 'a lion on dry grass is lifted off it');
  assert.ok(standOut(coat('polar_bear'), light('snow')) < 1, 'white on white can only go darker');
});

test('the shade under a big animal does not pile onto its lamp shadow, and each foot gets a firm line in the wildlife camera', () => {
  // No lamp shadows: the patch is the only thing that sets an animal down, and stays as deep as ever.
  assert.deepEqual(bodyPatch(.55, 1.7, .58, .3, false), { dark: .55, size: 1, alike: 0, feet: 1 });
  const small = bodyPatch(.4, .45, .58, .3, true), giant = bodyPatch(.4, 1.7, .58, .3, true);
  assert.equal(small.dark, .4); assert.equal(small.size, 1);
  assert.ok(giant.dark <= .21 && giant.size < .8 && giant.feet < .7);
  // A pale coat on ground of its own lightness gets a deeper patch to stand on. A dark coat would be lost in one.
  assert.ok(bodyPatch(.4, .45, .55, .55, true).dark > .55);
  const dark = bodyPatch(.4, .45, .23, .25, true);
  assert.equal(dark.alike, 0); assert.ok(dark.dark < .3);

  const sim = field();
  spawnAnimal(sim, 'zebra', 'm', 20, 20);
  const scene = new THREE.Scene(), herd = new Herd(scene, new Shade()), actors = new AnimalRenderer(herd.pen);
  actors.sync(sim, 1, 1, .016, 300);
  const patches = (close: boolean) => { const out: number[][] = []; actors.ground({ add: (...p: number[]) => { out.push(p); } } as unknown as Blobs, .4, sim.state.world, true, close); return out; };
  const park = patches(false), camera = patches(true), feet = park.length - 1;
  assert.ok(feet >= 2 && camera.length === park.length);
  assert.ok(park.every(p => p[6] > 0 && p[6] < 1));
  for (let i = 0; i < feet; i++) {
    assert.ok(camera[i][6] > FIRM && camera[i][6] < FIRM + 1, 'firm');
    assert.ok(camera[i][4] > park[i][4] * 1.2 && camera[i][5] > park[i][5] * 1.2, 'wide enough to show past the hoof');
    assert.ok(Math.hypot(camera[i][0] - park[i][0], camera[i][2] - park[i][2]) < camera[i][4] * .3, 'still under the foot');
  }
  assert.deepEqual(camera[feet], park[feet]);
});
