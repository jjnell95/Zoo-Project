import test from 'node:test';
import assert from 'node:assert/strict';
import { debut } from '../src/core/marine.ts';
import { idx, vEdge } from '../src/core/grid.ts';
import { viewArrival, viewOutcome } from '../src/sim/visiting.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { build, field, hire, must, yard } from './fixture-people.ts';

for (const kind of ['feedingSpot', 'gallery'] as const) test('redo finds a rebuilt exhibit for ' + kind + ' after another hire takes its old number', () => {
  const s = field(), w = s.state.world, tank = kind === 'gallery';
  const e = yard(s, 10, 10, 8, 8, tank ? 'tank_glass' : 'moat');
  const tile = idx(w, 13, 13), gallery = { from: idx(w, 10, 13), to: idx(w, 17, 13), style: 'lagoon' as const };
  must(s, tank ? { type: 'gallery', exhibit: e.id, gallery } : { type: 'feedingSpot', exhibit: e.id, tile });
  assert.ok(s.undo().ok && s.undo().ok);
  hire(s, 'keeper');
  assert.ok(s.redo().ok);
  const rebuilt = s.state.exhibits[0];
  assert.notEqual(rebuilt.id, e.id);
  const o = s.redo();
  assert.ok(o.ok, o.reason);
  if (tank) assert.deepEqual(rebuilt.gallery, gallery);
  else assert.equal(rebuilt.foodAt, tile);
});

test('undoing a shared fence removal leaves visit reports only in the exhibit where they were recorded', () => {
  const s = field(), w = s.state.world;
  const a = yard(s, 10, 10, 8, 8), b = yard(s, 18, 10, 8, 8);
  const visitors = spawnGroup(s)!;
  viewArrival(w, b, visitors, false);
  viewOutcome(b, visitors, 'saw', w);
  const views = structuredClone(b.watching);
  must(s, { type: 'barrier', edges: [vEdge(w, 18, 13)], barrier: null });
  assert.equal(s.state.exhibits.length, 1);
  assert.deepEqual(a.watching, views);
  assert.ok(s.undo().ok);
  assert.deepEqual(s.d.byId.exhibit(b.id)!.watching, views);
  assert.equal(s.d.byId.exhibit(a.id)!.watching, undefined);
});

test('redo follows rebuilt exhibits when creating, revising and retiring a guest trail', () => {
  const s = field();
  const a = yard(s, 10, 10, 8, 8), b = yard(s, 20, 10, 8, 8);
  const plan = { name: 'Hill walk', stops: [a.id, b.id], color: 'fern' as const, offer: 'regular' as const };
  const id = must(s, { type: 'trail', plan }).created![0];
  must(s, { type: 'trail', id, plan: { ...plan, name: 'Hill tour' } });
  must(s, { type: 'trail', id, plan: null });
  for (let i = 0; i < 5; i++) assert.ok(s.undo().ok);
  hire(s, 'keeper');
  const again = () => { const o = s.redo(); assert.ok(o.ok, o.reason); };
  again(); again(); again();
  const trail = () => s.state.trails?.[0];
  assert.deepEqual(trail()?.stops, s.state.exhibits.map(e => e.id));
  again();
  assert.equal(trail()?.name, 'Hill tour');
  again();
  assert.equal(trail(), undefined);
});

test('redo follows a rebuilt show stadium and the selected tank', () => {
  const s = field();
  const tank = yard(s, 10, 10, 9, 9, 'tank_glass');
  const b = build(s, 'show_stadium', 11, 21, 0);
  must(s, { type: 'marineProgram', building: b.id, program: { ...debut(), tank: tank.id } });
  for (let i = 0; i < 3; i++) assert.ok(s.undo().ok);
  hire(s, 'keeper');
  for (let i = 0; i < 3; i++) {
    const o = s.redo();
    assert.ok(o.ok, o.reason);
  }
  const stadium = s.state.buildings.find(b => b.def === 'show_stadium')!;
  assert.equal(stadium.program?.tank, s.state.exhibits[0].id);
});

test('delayed undo of a merge does not recreate pooled food, donations or visits', () => {
  const s = field(), w = s.state.world;
  const a = yard(s, 10, 10, 8, 8), b = yard(s, 18, 10, 8, 8);
  a.food = 9;
  b.food = 12;
  b.donations = 30;
  const visitors = spawnGroup(s)!;
  viewArrival(w, b, visitors, false);
  viewOutcome(b, visitors, 'saw', w);
  must(s, { type: 'barrier', edges: [vEdge(w, 18, 13)], barrier: null });
  s.step();
  const totals = () => s.state.exhibits.reduce((sum, e) => ({
    food: sum.food + e.food, donations: sum.donations + e.donations, viewers: sum.viewers + e.viewers, saw: sum.saw + (e.watching?.saw ?? 0),
  }), { food: 0, donations: 0, viewers: 0, saw: 0 });
  const merged = totals();
  assert.ok(s.undo().ok);
  assert.equal(s.state.exhibits.length, 2);
  assert.deepEqual(totals(), merged);
});

test('undo after redo returns prepaid fence panels to the shed each time', () => {
  const s = field(), edge = vEdge(s.state.world, 18, 13);
  s.state.post!.shed.moat = 1;
  assert.equal(must(s, { type: 'barrier', barrier: 'moat', edges: [edge] }).cost, 0);
  for (let i = 0; i < 2; i++) {
    assert.equal(s.state.post!.shed.moat, undefined);
    assert.ok(s.undo().ok);
    assert.equal(s.state.post!.shed.moat, 1);
    assert.ok(s.redo().ok);
  }
});
