import test from 'node:test';
import assert from 'node:assert/strict';
import { body, box, fence, hash, land, ok } from './core-util.ts';
import { SPECIES_IDS } from '../src/content/index.ts';
import { groundGoals, paintPatch } from '../src/sim/ground-plan.ts';
import { companions } from '../src/ui/habitat-chart.ts';

test('habitat chart has whole tile targets for every zoo inhabitant and counts all painted variants', () => {
  const s = land(); fence(s, 12, 12, 9, 7);
  const e = s.state.exhibits[0], w = s.state.world;
  ok(s, { type: 'terrain', terrain: 'clay', tiles: e.tiles.slice(0, 6) });
  ok(s, { type: 'terrain', terrain: 'redearth', tiles: e.tiles.slice(6, 10) });
  for (const id of SPECIES_IDS) {
    const goals = groundGoals(w, e, id);
    assert.equal(goals.reduce((t, g) => t + g.want, 0), e.tiles.length, id);
    assert.equal(goals.reduce((t, g) => t + g.have, 0), e.tiles.length, id);
    assert.equal(goals.find(g => g.id === 'redearth')?.have, 10, id);
  }
});

test('guided terrain painting uses only surplus, previews safely and undoes an entire patch', () => {
  const s = land(); fence(s, 10, 10, 10, 6);
  const e = s.state.exhibits[0], w = s.state.world, a = body(s, 'zebra', 13, 13);
  const target = { species: a.species, exhibit: e.id }, start = 10 * w.w + 10;
  const before = hash(s);
  assert.deepEqual(paintPatch(s, target, 'fresh', start - 1).tiles, []);
  const brush = paintPatch(s, target, 'fresh', start);
  assert.equal(brush.tiles.length, 3);
  assert.equal(brush.tiles[0], start);
  assert.equal(hash(s), before);
  ok(s, { type: 'terrain', terrain: 'fresh', tiles: brush.tiles });
  assert.ok(s.undo().ok);
  assert.deepEqual(groundGoals(w, e, a.species).find(g => g.id === 'fresh')?.have, 0);
  for (const terrain of ['clay', 'fresh', 'savanna'] as const) {
    const { tiles } = paintPatch(s, target, terrain, start);
    assert.ok(tiles.length && tiles.every(t => e.tiles.includes(t)));
    ok(s, { type: 'terrain', terrain, tiles });
    assert.equal(paintPatch(s, target, terrain, start).tiles.length, 0);
  }
  for (const g of groundGoals(w, e, a.species)) assert.equal(g.have, g.want);
});

test('a guided pond avoids trees and slopes, and a stale habitat brush cannot affect new occupants', () => {
  const s = land(); fence(s, 10, 10, 10, 6);
  const e = s.state.exhibits[0], a = body(s, 'zebra', 13, 13), t = box(s, 11, 11, 3, 3);
  const target = { species: a.species, exhibit: e.id };
  ok(s, { type: 'prop', items: [{ def: 'oak', x: 11.5, y: 11.5 }] });
  ok(s, { type: 'sculpt', op: 'raise', tiles: [t[8]] });
  const { tiles } = paintPatch(s, target, 'fresh', t[0]);
  assert.ok(tiles.length > 0 && !tiles.includes(t[0]));
  assert.ok(!s.preview({ type: 'terrain', terrain: 'fresh', tiles }).bad?.length);
  a.exhibit = 0;
  assert.equal(paintPatch(s, target, 'savanna', t[0]).tiles.length, 0);
});

test('a mixed exhibit suggests only species that get along with all residents', () => {
  const s = land(); fence(s, 10, 10, 10, 6);
  const a = body(s, 'zebra', 13, 13);
  const choices = () => companions(s, a.exhibit, a.species).map(p => p.id);
  assert.ok(choices().includes('giraffe'));
  body(s, 'giraffe', 15, 13); assert.ok(!choices().includes('giraffe'));
  body(s, 'lion', 16, 12); assert.deepEqual(choices(), []);
});

test('matching the ground for giraffes keeps the drinking pond for a zebra herd', () => {
  const s = land(); fence(s, 10, 10, 10, 6);
  const e = s.state.exhibits[0], w = s.state.world, a = body(s, 'giraffe', 13, 13);
  body(s, 'zebra', 14, 14);
  const pond = e.tiles.slice(0, 3);
  ok(s, { type: 'terrain', terrain: 'fresh', tiles: pond });
  const patch = paintPatch(s, { species: a.species, exhibit: e.id }, 'savanna', pond[0]);
  assert.ok(patch.tiles.length && !patch.tiles.some(i => pond.includes(i)));
  assert.equal(groundGoals(w, e, a.species, ['zebra']).find(g => g.id === 'fresh')?.want, 3);
});
