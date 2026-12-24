import test from 'node:test';
import assert from 'node:assert/strict';
import { PaintPlan } from '../src/ui/paint-plan.ts';
import { TERRAIN_IDS, TERRAIN } from '../src/content/index.ts';
import { brushTiles } from '../src/ui/geom.ts';
import { field, pave } from './fixture-people.ts';

test('multiple brushes preview only final materials, including erased tiles and partially overlapping strokes', () => {
  const s = field(), w = s.state.world, plan = new PaintPlan(), cash = s.state.money;
  const box = brushTiles(w, { x: 24, y: 22 }, 4), a = box[0], b = box[1];
  assert.equal(box.length, 16);
  const start = TERRAIN_IDS[w.terrain[a]];
  plan.add(s, { type: 'terrain', terrain: 'limestone', tiles: box });
  const hover = plan.command(s, { type: 'terrain', terrain: 'snow', tiles: [a, a, b] })!;
  assert.equal(s.preview(hover).cost, 14 * TERRAIN.limestone.cost + 2 * TERRAIN.snow.cost);
  assert.equal(s.preview(plan.command(s)!).cost, 16 * TERRAIN.limestone.cost);
  plan.add(s, { type: 'terrain', terrain: 'snow', tiles: [a, a, b] });
  assert.deepEqual(plan.command(s), hover);
  plan.add(s, { type: 'terrain', terrain: start, tiles: [a] });
  assert.equal(plan.size, 15);
  plan.undo();
  assert.equal(s.preview(plan.command(s)!).cost, s.preview(hover).cost);
  assert.equal(TERRAIN_IDS[w.terrain[a]], start);
  assert.equal(s.state.money, cash);
  plan.undo(); plan.undo();
  assert.equal(plan.command(s), null);
});

test('one terrain invoice charges once and undo also restores displaced plants', () => {
  const s = field(), w = s.state.world, tile = 24 * w.w + 26;
  assert.ok(s.apply({ type: 'prop', items: [{ def: 'birch', x: 26.5, y: 24.5 }] }).ok);
  const plan = new PaintPlan(), cash = s.state.money, soil = w.terrain.slice(), birch = s.d.propsAt.get(tile)![0];
  plan.add(s, { type: 'terrain', terrain: 'fresh', tiles: [tile, tile + 1] });
  plan.add(s, { type: 'terrain', terrain: 'silt', tiles: [tile + 1] });
  const invoice = plan.command(s)!;
  assert.deepEqual(PaintPlan.ghost(invoice), { kind: 'tiles', tiles: [tile, tile + 1], colors: [TERRAIN.fresh.color, TERRAIN.silt.color] });
  const paid = s.apply(invoice);
  assert.equal(paid.cost, TERRAIN.fresh.cost + TERRAIN.silt.cost);
  assert.equal(s.state.money, cash - paid.cost);
  assert.equal(s.state.props.includes(birch), false);
  assert.equal(TERRAIN_IDS[w.terrain[tile]], 'fresh');
  assert.equal(TERRAIN_IDS[w.terrain[tile + 1]], 'silt');
  assert.ok(s.undo().ok);
  assert.deepEqual(w.terrain, soil);
  assert.equal(s.state.money, cash);
  assert.equal(s.d.propsAt.get(tile)![0].id, birch.id);
});

test('blocked water or a malformed order refuses the entire mixed plan without billing', () => {
  const s = field(), w = s.state.world, tile = 24 * w.w + 23;
  pave(s, 23, 24, 1, 1);
  const cash = s.state.money, soil = w.terrain.slice();
  const plan = new PaintPlan();
  plan.add(s, { type: 'terrain', terrain: 'straw', tiles: [tile - 1, tile, tile + 1] });
  const blocked = plan.command(s, { type: 'terrain', terrain: 'fresh', tiles: [tile] })!;
  assert.deepEqual(s.preview(blocked).bad, [tile]);
  assert.equal(s.apply(blocked).ok, false);
  assert.equal(s.apply({ ...blocked, soils: ['snow'] }).ok, false);
  assert.equal(s.apply({ ...blocked, soils: ['sand', 'snow', 'lava' as 'snow'] }).ok, false);
  assert.equal(s.state.money, cash);
  assert.deepEqual(w.terrain, soil);
  assert.ok(s.apply(plan.command(s)!).ok);
});
