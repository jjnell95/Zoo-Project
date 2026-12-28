import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES } from '../src/content/index.ts';
import { hEdge, idx } from '../src/core/grid.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { gateTiles } from '../src/sim/staff-nav.ts';
import { build, field, herd, hire, must, yard } from './fixture-people.ts';

test('a kiosk blocking the service ladder gives an actionable warning before a dive is promised', () => {
  const s = field(), w = s.state.world, e = yard(s, 8, 8, 9, 7, 'tank_glass');
  const p = hire(s, 'aquarist', 15, 6);
  const move = (x: number) => must(s, { type: 'moveGate', exhibit: e.id, edge: hEdge(w, x, 8) });
  const cmd = { type: 'dive', exhibit: e.id } as const;
  move(11);
  assert.ok(s.preview(cmd).ok);
  build(s, 'snack_kiosk', 11, 7);
  assert.equal(gateTiles(s, e).out, idx(w, 11, 7));
  assert.equal(s.preview(cmd).ok, false);
  const result = s.apply(cmd);
  assert.equal(result.ok, false);
  assert.match(result.reason ?? '', /move the service ladder/i);
  assert.equal(p.diveFor, undefined);
  move(13);
  must(s, cmd);
  for (let i = 0; i < 90 && !p.dive; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(p.dive?.outside, idx(w, 13, 7));
});

test('the compost building pays for dirt actually removed by a partial tank cleaning', () => {
  const s = field(), e = yard(s, 8, 8, 9, 7, 'tank_glass');
  const animals = herd(s, 'clownfish', 12, 12, 3);
  const p = hire(s, 'aquarist', 12, 7);
  build(s, 'compost', 18, 11);
  e.dirt = e.food = e.waterQuality = 100;
  for (let i = 0; i < 280 && !p.done; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(p.done, 1);
  assert.ok(e.dirt > 0 && e.dirt < 100);
  const stock = animals.reduce((n, a) => n + 0.4 + SPECIES[a.species].size, 0);
  const expected = Math.round((2 + 1.6 * stock) * (100 - e.dirt) / 60 * 100) / 100;
  assert.equal(s.state.ledger.shops, expected);
});

test('a dive goes to a biologist with a route to the ladder', () => {
  const s = field(), w = s.state.world, e = yard(s, 8, 8, 9, 7, 'tank_glass');
  must(s, { type: 'moveGate', exhibit: e.id, edge: hEdge(w, 11, 8) });
  for (const [x, y] of [[11, 6], [10, 7], [12, 7]]) build(s, 'snack_kiosk', x, y);
  const far = hire(s, 'aquarist', 12, 6);
  // Assignment gives this worker priority over the unassigned one, if both have a route.
  must(s, { type: 'assign', staff: far.id, exhibits: [e.id] });
  const cmd = { type: 'dive', exhibit: e.id } as const;
  assert.equal(s.preview(cmd).ok, false);
  assert.match(s.apply(cmd).reason ?? '', /service ladder/);
  const near = hire(s, 'aquarist', 11, 7);
  must(s, cmd);
  assert.equal(near.diveFor, e.id);
  assert.equal(far.diveFor, undefined);
});

for (const assigned of [true, false]) test(`a patient moved during treatment needs a visit at the new exhibit (${assigned ? 'assigned' : 'roaming'} vet)`, () => {
  const s = field(), first = yard(s, 8, 8, 8, 8), second = yard(s, 32, 8, 8, 8);
  const [a] = herd(s, 'zebra', 11, 11, 1);
  a.sick = 'a cold';
  const vet = hire(s, 'vet', 10, 11);
  if (assigned) must(s, { type: 'assign', staff: vet.id, exhibits: [first.id] });
  for (let i = 0; i < 90 && vet.state !== 'work'; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(vet.state, 'work');
  assert.equal(vet.task.type, 'heal');
  must(s, { type: 'moveAnimal', id: a.id, x: 35, y: 11 });
  assert.equal(a.exhibit, second.id);
  for (let i = 0; i < 90; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(a.sick, 'a cold');
  assert.equal(vet.done, 0);
  if (assigned) must(s, { type: 'assign', staff: vet.id, exhibits: [second.id] });
  for (let i = 0; i < 500 && a.sick; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(a.sick, null);
  assert.equal(vet.done, 1);
  assert.ok(vet.x >= 31);
});

test('a vet can still treat a fish from the rim when the ladder is blocked', () => {
  const s = field(), e = yard(s, 8, 8, 9, 7, 'tank_glass');
  const [a] = herd(s, 'clownfish', 12, 12, 1);
  a.sick = 'a cold';
  must(s, { type: 'moveGate', exhibit: e.id, edge: hEdge(s.state.world, 11, 8) });
  build(s, 'snack_kiosk', 11, 7);
  const vet = hire(s, 'vet', 6, 11);
  for (let i = 0; i < 120 && a.sick; i++) { s.state.tick++; tickStaff(s); }
  assert.equal(a.sick, null);
  assert.equal(vet.done, 1);
  assert.ok(vet.x < 8);
});
