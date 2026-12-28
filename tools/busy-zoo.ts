// node tools/run.mjs tools/busy-zoo.ts [cleanup]
// Compare builds on the same machine, with no other work running.
// This measures simulation or staff time only. For WebGL use benchmark.mjs.
import { field, box, rim, hire, must, herd } from '../test/fixture-people.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { tickStaff } from '../src/sim/staff.ts';

const sim = field({ size: [256, 256], freeBuild: true, seed: 3412 });
const st = sim.state, w = st.world;

function cleanup() {
  // Isolate a burst of simultaneous dispatches on a heavily littered plaza.
  const paths = box(sim, 45, 45, 140, 140);
  must(sim, { type: 'path', tiles: paths, path: 'asphalt' });
  for (let i = 0; i < 300; i++) hire(sim, 'groundskeeper', 46 + i % 138, 46 + Math.floor(i / 138));
  for (let i = 0; i < paths.length; i += 4) w.litter[paths[i]] = 60;
  const assigned: number[] = [];
  let elapsed = 0;
  for (let i = 0; i < 10; i++) {
    st.tick++;
    const start = performance.now();
    tickStaff(sim);
    elapsed += performance.now() - start;
    assigned.push(st.staff.filter(p => p.task.type === 'sweep').length);
  }
  return { staffMs: elapsed, assigned };
}

function busyZoo() {
  const edges: number[] = [], paths = box(sim, 127, 51, 2, st.entrance.y - 50), lots: [number, number][] = [];
  for (let y = 52; y < 212; y += 20) {
    paths.push(...box(sim, 50, y, 155, 2));
    for (let i = 0; i < 8; i++) {
      const x = 51 + 19 * i + (i > 3 ? 3 : 0);
      edges.push(...rim(sim, x, y + 2, 15, 14));
      lots.push([x, y + 2]);
    }
  }
  must(sim, { type: 'path', tiles: [...new Set(paths)], path: 'asphalt' });
  must(sim, { type: 'barrier', edges, barrier: 'moat' });
  for (const [i, [x, y]] of lots.entries()) {
    const animals = herd(sim, i % 2 ? 'zebra' : 'capybara', x + 5, y + 6, 5);
    if (i % 7 === 0) animals[1].sick = 'flu';
    hire(sim, 'keeper', x, y - 1);
    if (i % 4 === 0) hire(sim, 'vet', x + 2, y - 1);
    if (i % 2 === 0) hire(sim, 'groundskeeper', x + 5, y - 1);
    if (i % 8 === 0) hire(sim, 'educator', x + 3, y - 1);
  }
  for (let i = 0; i < edges.length; i++) w.barrierCond[edges[i]] = i % 43 === 0 ? 53 : 94;
  for (let i = 0; i < paths.length; i += 29) w.litter[paths[i]] = 60;
  st.admission = 0;
  const samples: number[] = [];
  for (let i = -100; i < 800; i++) {
    // Refill up to the game's group limit outside the timed section.
    while (st.guests.length < 170 && spawnGroup(sim)) { /* arrivals */ }
    const start = performance.now();
    sim.step();
    if (i >= 0) samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  const percentile = (p: number) => samples[Math.floor(samples.length * p)];
  return {
    meanMs: samples.reduce((sum, t) => sum + t, 0) / samples.length,
    medianMs: percentile(0.5), p95Ms: percentile(0.95), p99Ms: percentile(0.99),
    animals: st.animals.length, staff: st.staff.length, groups: st.guests.length,
    damaged: edges.filter(e => w.barrierCond[e] < 72).length, deaths: st.counters.deaths,
  };
}

console.log(JSON.stringify(process.argv[2] === 'cleanup' ? cleanup() : busyZoo()));
