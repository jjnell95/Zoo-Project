import test from 'node:test';
import assert from 'node:assert/strict';
import { Bench } from './fixture-animals.ts';
import { field, must, yard } from './fixture-people.ts';
import { BOUGHS, CANOPY_BIRDS, FOREST_FLYERS, GRIP } from '../src/core/canopy.ts';
import { groundY } from '../src/core/grid.ts';
import { bodyFor } from '../src/sim/animal-mind.ts';
import { region } from '../src/sim/animal-nav.ts';
import { takeWing } from '../src/sim/animal-flight.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { loadSim } from '../src/sim/sim.ts';
import { writeState } from '../src/sim/save.ts';
import { Brink } from '../src/render/view-brink.ts';
import { plantHeight } from '../src/render/view-objects.ts';
import type { Sim, Animal } from '../src/core/types.ts';

import { habitatFor } from '../src/sim/habitats.ts';
import { allItems, matches } from '../src/ui/catalogue.ts';
import { openStore } from '../src/saves.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { nearestExhibit, stations } from '../src/sim/feedings.ts';
import { directory, searchStops } from '../src/ui/guide.ts';

function launch(s: Sim, a: Animal) {
  return takeWing(s, a, region(s, a.exhibit)!, s.state.animals, bodyFor(s, a));
}

function grove() {
  const s = field({ seed: 42 });
  yard(s, 10, 10, 10, 10, 'moat', 'jungle');
  must(s, { type: 'prop', items: [{ def: 'kapok', x: 15.5, y: 14.5 }] });
  const tree = s.state.props.find((p) => p.def === 'kapok' && p.x === 15.5)!;
  const a = spawnAnimal(s, 'macaw', 'm', 12.5, 14.5, { ageYears: 10 });
  a.hunger = a.composure = a.energy = 95;
  return { s, tree, a };
}

test('A flight resumes from the same step after saving and ends on a rotated branch', () => {
  const { s, tree, a } = grove();
  assert.ok(launch(s, a));
  const end = a.actUntil;
  for (let i = 0; i < Math.floor(end / 2); i++) s.step();
  assert.equal(a.act, 'fly');
  assert.ok(a.z > 0.2);
  assert.equal(a.flight?.tree, tree.id);
  const saved = loadSim(writeState(s.state));
  const bird = saved.d.byId.animal(a.id)!;
  while (s.state.tick <= end + 5) {
    s.step();
    saved.step();
    assert.deepEqual(
      [a.x, a.y, a.z, a.heading, a.act, a.actUntil, a.exhibit],
      [bird.x, bird.y, bird.z, bird.heading, bird.act, bird.actUntil, bird.exhibit],
    );
  }
  assert.equal(a.act, 'perch');
  assert.equal(a.flight, undefined);
  assert.equal(a.x, tree.x + Math.cos(tree.rot) * GRIP * tree.scale);
  assert.equal(a.y, tree.y - Math.sin(tree.rot) * GRIP * tree.scale);
  const h = (x: number, y: number) => groundY(s.state.world, x, y);
  assert.ok(Math.abs(h(a.x, a.y) + a.z - (h(tree.x, tree.y) - 0.012 + BOUGHS.kapok! * tree.scale)) < 1e-6);
});

test('A tree has room for one bird. Removing it during a crossing or rest brings the bird down', () => {
  for (const rest of [false, true]) {
    const { s, tree, a } = grove();
    assert.ok(launch(s, a));
    const b = spawnAnimal(s, 'macaw', 'f', 12.6, 16.5);
    assert.equal(launch(s, b), false);
    const stop = rest ? a.actUntil + 5 : 4;
    for (let k = 0; k < stop; k++) s.step();
    assert.equal(a.act, rest ? 'perch' : 'fly');
    assert.equal(launch(s, b), false);
    must(s, { type: 'bulldoze', tiles: [Math.floor(tree.x) + s.state.world.w * Math.floor(tree.y)], what: 'props' });
    for (let k = 0; k < 60 && (a.act === 'fly' || a.act === 'perch'); k++) s.step();
    assert.equal(a.z, 0);
    assert.equal(a.flight, undefined);
    assert.equal(a.escaped, false);
  }
});

test('Birds stay inside a fence and respect a new wall across their route', () => {
  const b = new Bench();
  b.yard(8, 8, 12, 12, 'steel_mesh', 'jungle');
  const oak = b.prop('oak', 15.5, 12.5);
  b.rebuild();
  const a = spawnAnimal(b, 'macaw', 'f', 11.4, 12.5);
  assert.equal(launch(b, a), false, 'The trunk blocks a direct approach from behind.');
  oak.rot = Math.PI;
  b.rebuild();
  assert.ok(launch(b, a));
  b.run(2);
  b.side(13, 8, 7, 12, 'w', 'steel_mesh');
  b.rebuild();
  b.run(42, () => assert.ok(a.x < 13));
  assert.equal(a.escaped, false);
  assert.equal(launch(b, a), false);
});

test('A perch by a moat stays fixed to the tree at the true height above the bank', () => {
  const b = new Bench();
  b.yard(8, 8, 10, 10, 'moat', 'jungle');
  const p = b.prop('banyan', 8.5, 11.5);
  p.rot = 0.52;
  p.scale = 1.08;
  b.rebuild();
  const a = spawnAnimal(b, 'macaw', 'f', 12.5, 11.7);
  a.composure = a.energy = a.hunger = 100;
  assert.ok(launch(b, a));
  b.run(a.actUntil + 3);
  assert.equal(a.act, 'perch');
  const r = { world: b.state.world, exhibitAt: b.d.exhibitAt, tank: new Uint8Array(1600), built: b.d.buildingAt };
  const brink = new Brink(b, () => r);
  const real = a.z;
  const resident = brink.update(1, 0.1).state.animals[0];
  assert.equal(resident.x, a.x);
  assert.equal(resident.y, a.y);
  assert.deepEqual(brink.at(a, 1), [a.x, a.y]);
  const seat = plantHeight(r, p.def, p.x, p.y) + BOUGHS.banyan! * p.scale;
  assert.ok(Math.abs(groundY(r.world, a.x, a.y) + resident.z - seat) < 0.00001);
  assert.equal(brink.height(a, 1), resident.z);
  assert.equal(a.z, real);
});

test('Moving an animal during flight does not send it back to its former tree', () => {
  const { s, a } = grove();
  assert.ok(launch(s, a));
  s.step();
  s.step();
  assert.ok(a.z > 0);
  must(s, { type: 'moveAnimal', id: a.id, x: 17.5, y: 16.5 });
  assert.equal(a.flight, undefined);
  assert.equal(a.z, 0);
  assert.equal(a.pz, 0);
  assert.equal(a.act, 'idle');
});

test('Search finds each landing tree and all bird habitat styles offer branches facing into the enclosure', () => {
  const choices = allItems()
    .filter((i) => i.tool.kind === 'prop' && matches(i, 'perch'))
    .map((i) => i.key.slice(2));
  assert.deepEqual(new Set(choices), new Set(Object.keys(BOUGHS)));
  const s = field({ seed: 32 });
  for (const species of CANOPY_BIRDS)
    for (const style of ['box', 'natural', 'reserve'] as const) {
      const plan = habitatFor(s, { type: 'habitat', species, style, x: 22, y: 22, variation: 0 });
      const planted = plan.plants.filter((p) => BOUGHS[p.def]);
      assert.ok(planted.length >= 2, species + ' ' + style);
      for (const p of planted.slice(0, 2)) {
        const cx = 22 + (plan.width % 2) * 0.5,
          cy = 22 + (plan.depth % 2) * 0.5;
        assert.ok(Math.cos(p.rot) * (cx - p.x) - Math.sin(p.rot) * (cy - p.y) >= 0);
      }
    }
});

test('A trunk planted during a crossing closes the route even if the original branch is still there', () => {
  const b = new Bench();
  b.yard(8, 8, 12, 12, 'steel_mesh', 'woodland');
  b.prop('oak', 16.5, 12.5).rot = Math.PI;
  b.rebuild();
  const a = spawnAnimal(b, 'bald_eagle', 'f', 10.5, 12.5);
  assert.ok(launch(b, a));
  const destination = a.flight!.tree;
  b.run(2);
  b.prop('beech', 13.5, 12.5);
  b.rebuild();
  b.run(1);
  assert.notEqual(a.flight?.tree, destination);
  // Inspect the first landing. A healthy bird can take off again as
  // soon as its next ordinary choice of activity.
  for (let i = 0; i < 40 && a.act === 'fly'; i++) b.step();
  assert.ok(!a.escaped && a.z === 0 && !a.flight, a.act + ' at ' + a.z);
  assert.notEqual(a.act, 'perch');
});

async function tour() {
  const { default: code } = await import('../src/content/canopy.zoo.txt');
  return loadSim(await openStore().unpack(code));
}

test('Adoption, the flight directory and saved names point to the right birds during a crossing', async () => {
  const s = await tour();
  const adoption = allItems().filter((i) => i.species && matches(i, 'flying birds'));
  assert.equal(adoption.length, 21);
  assert.deepEqual(new Set(adoption.map((i) => i.species)), CANOPY_BIRDS);
  const airborne = s.state.animals.filter((a) => a.act === 'fly');
  // The original tour covers the fourteen forest flyers present at launch.
  const canopy = new Set(FOREST_FLYERS);
  for (const id of ['crowned_pigeon','bali_myna','harpy_eagle'] as const) assert.ok(canopy.delete(id));
  assert.deepEqual(new Set(airborne.map((a) => a.species)), canopy);
  const book = directory(s),
    birds = searchStops(book, 'Flight', '');
  assert.equal(birds.length, 31);
  assert.deepEqual(new Set(birds.slice(0, 14).map((p) => p.camera)), new Set(airborne.map((a) => a.id)));
  const chosen = airborne.find((a) => a.species === 'hyacinth')!;
  for (let n = 0; n < 4; n++) s.step();
  const ref = { type: 'animal' as const, id: chosen.id };
  must(s, { type: 'rename', ref, name: 'Indigo' });
  const copy = loadSim(writeState(s.state)),
    named = searchStops(directory(copy), 'Named', '');
  assert.equal(named[0].title, 'Indigo');
  assert.deepEqual(named[0].ref, ref);
  assert.ok(named[0].sub.includes('Flying'));
  const arrivals = new Set<number>();
  for (let i = 0; i < 40; i++) {
    s.step();
    copy.step();
    for (const a of airborne) {
      const b = copy.d.byId.animal(a.id)!;
      assert.deepEqual([a.act, a.x, a.y, a.z, a.heading], [b.act, b.x, b.y, b.z, b.heading], a.species);
      if (b.act === 'perch') arrivals.add(b.id);
    }
  }
  assert.equal(arrivals.size, 14);
  const perched = searchStops(directory(copy), 'Flight', 'Indigo')[0];
  assert.equal(perched.camera, chosen.id);
  assert.match(perched.sub, /Perched/);
});

test('Every tour habitat has a route between branches. The lagoon paths and feeding stands work', async () => {
  const s = await tour(),
    st = s.state;
  st.world.path.forEach((p, t) => {
    if (p) assert.ok(connected(s, t), String(t));
  });
  for (const e of st.exhibits) {
    assert.ok(viewSpots(s, e.id).length >= 3, e.name);
    const r = region(s, e.id)!;
    const a = s.d.animalsIn(e.id)[0];
    const direct = r.boughs.some((start) => {
      const b: Animal = { ...a, x: start.x, y: start.y, z: start.top, act: 'perch' };
      return takeWing(s, b, r, [], bodyFor(s, b));
    });
    assert.ok(direct, a.species + ' has a branch-to-branch flight');
  }
  const talks = stations(s);
  assert.equal(new Set(talks.map((b) => nearestExhibit(s, b))).size, 3);
  for (let i = 0; i < 480; i++) {
    s.step();
    const claimed = new Set<string>();
    for (const a of st.animals) {
      const t = Math.floor(a.y) * st.world.w + Math.floor(a.x);
      assert.ok(!a.escaped && a.exhibit && s.d.exhibitAt[t] === a.exhibit, a.species);
      if (a.act === 'perch' || a.flight?.tree) {
        const spot = a.tx + ',' + a.ty;
        assert.ok(!claimed.has(spot), 'a single bird claims ' + spot);
        claimed.add(spot);
      }
    }
  }
  for (const b of talks) assert.ok(b.feeding?.sessions, b.id + ' held a talk');
});
