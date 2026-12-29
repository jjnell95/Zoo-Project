import test from 'node:test';
import assert from 'node:assert/strict';
import { idx } from '../src/core/grid.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';
import { problems, problemHelp } from '../src/sim/problems.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { outline } from '../src/ui/geom.ts';
import { field, herd, must, box } from './fixture-people.ts';

test('a hungry swimmer backs out of a stepped inlet and takes a real meal after a reload', () => {
  const s = field(), w = s.state.world;
  const tiles = [...box(s, 8, 8, 12, 8), ...box(s, 20, 10, 1, 5), ...box(s, 21, 11, 1, 3), idx(w, 22, 13)];
  must(s, {type: 'barrier', barrier: 'tank_glass', edges: outline(w, tiles)});
  const e = s.d.byId.exhibit(s.d.exhibitAt[tiles[0]])!;
  const [a] = herd(s, 'nessie', 21.6, 13.5, 1);
  const spot = idx(w, 15, 10);
  must(s, {type: 'feedingSpot', exhibit: e.id, tile: spot});
  Object.assign(a, {x:21.6, px:21.6, y:13.5, py:13.5, tx:15.6, ty:10.5,
    heading:-.27, hunger:0, act:'swim', plan:'swim', actUntil:160});
  e.food = 3;
  const issue = problems(s).find(p => p.cause === 'hungry')!;
  assert.ok(issue.urgent);
  assert.equal(issue.ref?.id, a.id);
  assert.match(problemHelp(s, issue), /open water/);
  for (let i = 0; i < 8; i++) s.step();
  const copy = loadSim(saveSim(s));
  for (let i = 0; i < 8 * TICKS_PER_DAY && !a.hunger; i++) {
    s.step(); copy.step();
    assert.equal(s.d.exhibitAt[idx(w, Math.floor(a.x), Math.floor(a.y))], e.id);
    assert.ok(Math.hypot(a.x-a.px, a.y-a.py) < .4);
  }
  assert.ok(a.hunger > 40);
  assert.ok(Math.hypot(a.x-15.5, a.y-10.5) < 2.1);
  assert.ok(e.food < 2.1);
  assert.equal(e.foodAt, spot);
  assert.equal(problems(s).some(p => p.cause === 'hungry'), false);
  assert.deepEqual(a, copy.d.byId.animal(a.id));
});
