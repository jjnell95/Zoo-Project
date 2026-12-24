import test from 'node:test';
import assert from 'node:assert/strict';
import { Bench } from './fixture-animals.ts';
import { field, must, yard } from './fixture-people.ts';
import { BOUGHS, GRIP } from '../src/core/canopy.ts';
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
import { CANOPY_BIRDS } from '../src/core/canopy.ts';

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
