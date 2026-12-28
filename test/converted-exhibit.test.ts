// Zookeepers look after land and marine biologists look after tanks. An exhibit can turn into the other kind under the people assigned to it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge, idx, vEdge } from '../src/core/grid.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, herd, hire, must, rim, yard } from './fixture-people.ts';

for (const [role, from, to] of [['keeper', 'moat', 'tank_glass'], ['aquarist', 'tank_glass', 'moat']] as const) {
  test(`a ${role} goes back to roaming when the only exhibit on the list becomes the other kind`, () => {
    const s = field(), e = yard(s, 10, 10, 8, 8, from), p = hire(s, role, 9, 9), other = yard(s, 24, 10, 8, 8, from);
    must(s, { type: 'assign', staff: p.id, exhibits: [e.id] });
    herd(s, role === 'keeper' ? 'zebra' : 'clownfish', 27, 13, 2);
    must(s, { type: 'barrier', edges: rim(s, 10, 10, 8, 8), barrier: to });
    assert.equal(e.tank, to === 'tank_glass');
    assert.deepEqual(p.assigned, []);
    assert.ok(s.undo().ok);
    assert.deepEqual(p.assigned, [e.id], 'undo gives the exhibit back');
    assert.ok(s.redo().ok);
    for (let i = 0; i < 400; i++) s.step();
    assert.ok(other.food > 0 && p.done > 0, 'somebody has to eat');
  });
}

test('the rest of a list stays when one exhibit on it becomes a tank, and a vet keeps them all', () => {
  const s = field(), a = yard(s, 10, 10, 8, 8), b = yard(s, 24, 10, 8, 8), keeper = hire(s, 'keeper'), vet = hire(s, 'vet');
  for (const p of [keeper, vet]) must(s, { type: 'assign', staff: p.id, exhibits: [a.id, b.id] });
  must(s, { type: 'barrier', edges: rim(s, 10, 10, 8, 8), barrier: 'tank_glass' });
  assert.deepEqual(keeper.assigned, [b.id]);
  assert.deepEqual(vet.assigned, [a.id, b.id]);
});

test('a closed exhibit rebuilt as a tank does not call its zookeeper back', () => {
  const s = field(), w = s.state.world, e = yard(s, 10, 10, 8, 8), keeper = hire(s, 'keeper'), vet = hire(s, 'vet');
  for (const p of [keeper, vet]) must(s, { type: 'assign', staff: p.id, exhibits: [e.id] });
  must(s, { type: 'barrier', edges: [hEdge(w, 12, 10), vEdge(w, 10, 12)], barrier: null });
  assert.equal(s.state.exhibits.length, 0);
  must(s, { type: 'barrier', edges: rim(s, 10, 10, 8, 8), barrier: 'tank_glass' });
  const tank = s.d.byId.exhibit(s.d.exhibitAt[idx(w, 12, 12)])!;
  assert.ok(tank.tank);
  assert.deepEqual(keeper.assigned, []);
  assert.deepEqual(vet.assigned, [tank.id]);
});

test('a park saved with a zookeeper stuck on a tank puts them back to work', () => {
  const s = field(), tank = yard(s, 10, 10, 8, 8, 'tank_glass'), keeper = hire(s, 'keeper');
  keeper.assigned = [tank.id];
  assert.deepEqual(loadSim(saveSim(s)).d.byId.staff(keeper.id)!.assigned, []);
});
