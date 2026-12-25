import test from 'node:test';
import assert from 'node:assert/strict';
import { box, fence, land, ok } from './core-util.ts';
import { PROP_IDS, PROPS } from '../src/content/index.ts';
import { decodeMixes, DENSITIES, GARDENS, scatterMix, SHELF_SIZE, type GardenMix, type PlantSite } from '../src/ui/planting.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';

const bank: GardenMix = { name: 'Lakeshore', ids: ['oak', 'water_lily', 'kelp'], density: 'lush', width: 7 };
test('a single stroke crosses a shore and a tank without putting the wrong plant in either', () => {
  const s = land();
  ok(s, { type: 'terrain', tiles: box(s, 17, 10, 7, 7), terrain: 'fresh' });
  fence(s, 24, 10, 7, 7, 'tank_glass');
  const tiles = box(s, 10, 10, 21, 7);
  const items = scatterMix(s, tiles, bank, 37);
  assert.equal(new Set(items.map((p) => p.def)).size, 3);
  assert.ok(items.every((p) => p.def === (p.x < 17 ? 'oak' : p.x < 24 ? 'water_lily' : 'kelp')));
  const original = structuredClone(s.state.props);
  const cmd = { type: 'prop' as const, items };
  const preview = s.preview(cmd);
  assert.equal(preview.planting?.length, items.length, preview.reason);
  assert.deepEqual(s.state.props, original);
  const made = ok(s, cmd);
  assert.deepEqual(made.planting, preview.planting);
  const saved = loadSim(saveSim(s)).state.props;
  assert.deepEqual(
    saved.slice(original.length).map(({ id, ...p }) => p),
    preview.planting,
  );
});
test('one undo restores the whole stroke including its cost, leaving pre-existing plants untouched', () => {
  const s = land(),
    items = scatterMix(s, box(s, 10, 10, 9, 9), { ...GARDENS[0], layout: undefined }, 13); // evenly, so that one oak can only stand in the way of one plant
  const first = items[0];
  ok(s, { type: 'prop', items: [{ ...first, def: 'oak' }] });
  const initial = structuredClone(s.state.props);
  const before = s.state.money,
    cmd = { type: 'prop' as const, items };
  const preview = s.preview(cmd);
  assert.ok(preview.ok);
  assert.equal(preview.planting!.length, items.length - 1);
  assert.equal(
    preview.cost,
    items.slice(1).reduce((n, p) => n + PROPS[p.def].cost, 0),
  );
  const made = ok(s, cmd);
  assert.equal(s.state.money, before - preview.cost);
  assert.deepEqual(
    s.state.props.slice(initial.length).map(({ id, ...p }) => p),
    preview.planting,
  );
  assert.equal(made.created?.length, items.length - 1);
  assert.ok(s.undo().ok);
  assert.deepEqual(s.state.props, initial);
  assert.equal(s.state.money, before);
});
test('drag direction and frame rate cannot reshuffle the brush, denser strokes fill in the gaps', () => {
  const s = land(),
    tiles = box(s, 10, 10, 25, 25),
    sort = (a: PlantSite, b: PlantSite) => a.y - b.y || a.x - b.x;
  // Even planting takes a new roll of the dice for each stroke. A layout belongs to the ground, so it stays put.
  for (const layout of [undefined, GARDENS[0].layout!]) {
    let last: PlantSite[] = [];
    for (const density of Object.keys(DENSITIES) as GardenMix['density'][]) {
      const mix = { ...GARDENS[0], density, layout },
        a = scatterMix(s, tiles, mix, 2),
        b = scatterMix(s, [...tiles].reverse(), mix, 2);
      assert.deepEqual(a.sort(sort), b.sort(sort));
      assert.ok(last.length < a.length && last.every((p) => a.some((q) => q.def === p.def && q.x === p.x && q.y === p.y)));
      const next = scatterMix(s, tiles, mix, 3).sort(sort);
      if (layout) assert.deepEqual(a, next);
      else assert.notDeepEqual(a, next);
      last = a;
    }
    assert.equal(new Set(last.map((p) => p.def)).size, GARDENS[0].ids.length);
  }
});
test('saved brushes accept only known purchasable items, widths and densities', () => {
  // There are more starter mixes than places on the shelf, so read them back a shelf at a time.
  for (let i = 0; i < GARDENS.length; i += SHELF_SIZE) assert.deepEqual(decodeMixes(JSON.stringify(GARDENS.slice(i, i + SHELF_SIZE))), GARDENS.slice(i, i + SHELF_SIZE));
  for (const raw of [
    '',
    null,
    {},
    [null],
    [{ ...bank, name: ' ' }],
    [{ ...bank, ids: ['oak', 'oak'] }],
    [{ ...bank, ids: ['palm_fake'] }],
    [{ ...bank, ids: [] }],
    [{ ...bank, width: 1 }],
    [{ ...bank, density: 'bogus' }],
  ]) {
    assert.deepEqual(decodeMixes(JSON.stringify(raw)), []);
  }
  assert.equal(decodeMixes(JSON.stringify([...GARDENS, ...GARDENS])).length, SHELF_SIZE);
  const s = land({ allResearch: false });
  const locked = PROP_IDS.find((id) => !s.unlocked(PROPS[id]));
  if (locked) assert.deepEqual(scatterMix(s, box(s, 8, 8, 8, 8), { ...bank, ids: [locked] }, 1), []);
});
