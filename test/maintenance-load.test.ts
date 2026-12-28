import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge, idx } from '../src/core/grid.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { hire, smallZoo } from './fixture-people.ts';

test('maintenance prioritizes a failing fence and keeps up with repeated rushes of litter, full bins and repairs', () => {
  const s = smallZoo({ staff: false, opts: { seed: 3412 } });
  const { world: w, entrance: { x, y } } = s.state;
  const crew = [2, 8, 16, 22].map(d => hire(s, 'groundskeeper', x, y - d));
  const bins = s.state.buildings.filter(b => b.def === 'bin');
  const interval = 6 * TICKS_PER_DAY;
  // Five rushes over a month, each at fresh sites along the two side
  // paths and the main avenue. New demand never resets an older job.
  const rushes = [33, 10, 21, 33, 10].map((north, i) => {
    const offset = 13 - 3 * i;
    return {
      spills: [
        idx(w, x - offset, y - 11), idx(w, x + offset, y - 11),
        idx(w, x - offset, y - 23), idx(w, x + offset, y - 23),
        idx(w, x, y - 2 - 6 * i),
      ],
      cans: [bins[i], bins[i + 5]],
      panel: hEdge(w, x + (i % 2 ? -8 : 8), y - north),
      urgent: i % 2 === 0,
    };
  });

  // Run staff alone so neither guests nor daily wear can change a site
  // while we measure how long it takes to receive service.
  for (let i = 0; i <= rushes.length; i++) {
    const batch = rushes[i];
    if (batch) {
      batch.spills.forEach((t, j) => {
        assert.ok(w.path[t]);
        w.litter[t] = [21, 57, 30, 93, 210][j];
      });
      for (const b of batch.cans) b.litterLoad = 100;
      assert.ok(w.barrier[batch.panel]);
      w.barrierCond[batch.panel] = batch.urgent ? 2 : 55;
    }
    for (let t = 0; t < interval; t++) {
      s.state.tick++;
      tickStaff(s);
      if (i === 0 && w.barrierCond[batch.panel] < 100 && crew.some(p => p.task.type === 'empty' || p.task.type === 'sweep')) {
        assert.ok(crew.some(p => p.task.type === 'repair' && p.task.id === batch.panel),
          'the first cleanup started while the failing fence was still unclaimed');
      }
    }
    // Before the next rush, save the failing fence and clear a majority
    // of the fresh spills. Allow one more interval for every remaining job.
    if (batch) {
      if (batch.urgent) assert.equal(w.barrierCond[batch.panel], 100, `urgent repair from rush ${i + 1}`);
      const backlog = batch.spills.filter(t => w.litter[t]).length;
      assert.ok(backlog <= 2, `${backlog} of 5 spills still waiting after rush ${i + 1}`);
    }
    const previous = rushes[i - 1];
    if (previous) {
      for (const b of previous.cans) assert.equal(b.litterLoad, 0, `bin ${b.id} from rush ${i}`);
      assert.equal(w.barrierCond[previous.panel], 100, `panel ${previous.panel} from rush ${i}`);
      for (const t of previous.spills) assert.equal(w.litter[t], 0, `litter at ${t} from rush ${i}`);
    }
  }
});
