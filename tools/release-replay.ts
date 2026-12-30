// node tools/run.mjs tools/release-replay.ts [fixture-directory]
// No browser, storage or patched globals. Run the real engine, compare the
// entire portable state, and optionally retain exact inputs for a second build.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BUILDINGS, PROPS, SANDBOX, SCENARIOS, SPECIES, RESEARCH } from '../src/content/index.ts';
import { newDesign } from '../src/content/zoo-design.ts';
import type { Sim } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { inGrounds } from '../src/sim/admissions.ts';
import { customGame } from '../src/sim/designer.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';

const store = openStore(), dir = process.argv[2];
if (dir) mkdirSync(dir, { recursive: true });
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const tick = (s: Sim, n: number) => { for (let i = 0; i < n; ++i) s.step(); };
const read = async (file: string) => loadSim(await store.unpack(readFileSync(file, 'utf8')));
const southern = () => read('src/content/southern-skies.zoo.txt');
function summarize(sim: Sim) {
  const s = sim.state;
  return { tick: s.tick, guests: inGrounds(s), groups: s.guests.length, animals: s.animals.length,
    exhibits: s.exhibits.length, buildings: s.buildings.length, staff: s.staff.length, props: s.props.length,
    plants: s.props.filter(p => PROPS[p.def].kind !== 'rock').length, escapes: s.counters.escapes, deaths: s.counters.deaths };
}
async function record(id: string, sim: Sim) {
  const raw = saveSim(sim), code = await store.pack(raw);
  assert.ok(code.startsWith('MM1.'));
  if (dir) writeFileSync(join(dir, id + '.zoo.txt'), code + '\n');
  return loadSim(await store.unpack(code));
}
function same(sim: Sim, copy: Sim, caseName: string) {
  const a = saveSim(sim), b = saveSim(copy);
  if (a !== b) {
    // The portable format makes no promises about object key order.
    assert.deepStrictEqual(JSON.parse(a), JSON.parse(b), caseName);
  }
  return digest(a);
}
async function replay(id: string, sim: Sim, steps = 1200) {
  const before = sim.state.tick;
  tick(sim, steps);
  assert.equal(sim.state.tick, before + (sim.state.planning ? 0 : steps));
  const checkpoint = summarize(sim), copy = await record(id, sim);
  const snapshot = same(sim, copy, id + ' on load');
  tick(sim, 100);
  tick(copy, 100);
  const continuation = same(sim, copy, id + ' after 100 more ticks');
  console.log(JSON.stringify({ id, ...checkpoint, snapshot, continuation }));
  return checkpoint;
}
console.log(JSON.stringify({ species: Object.keys(SPECIES).length, buildings: Object.keys(BUILDINGS).length,
  props: Object.keys(PROPS).length, research: Object.keys(RESEARCH).length, scenarios: SCENARIOS.length }));
for (const scenario of [...SCENARIOS, SANDBOX]) {
  const sim = createSim({ scenario, zooName: scenario.name });
  assert.deepEqual(setupIssues(sim), []);
  await replay(scenario.id, sim);
}
const plan = { ...newDesign(), size: 56 as const, name: 'Riverwood', marks: { 518: 'path' as const } };
await replay('riverwood', createSim(customGame(plan)));
await replay('blueprint-map', createSim(customGame(plan, true)));
const southernResult = await replay('southern', await southern());
assert.equal(southernResult.exhibits, 8);
assert.equal(southernResult.deaths + southernResult.escapes, 0);
for (const target of [100, 500, 1000]) {
  const sim = await southern();
  assert.ok(sim.apply({ type: 'crowd', size: 'packed' }).ok);
  assert.ok(sim.apply({ type: 'guestLimit', limit: target }).ok);
  // Give visitors time to travel. Use ordinary arrivals, paths and needs.
  tick(sim, 900);
  for (let n = 0; n < 2400 && inGrounds(sim.state) < target - 2; ++n) sim.step();
  assert.ok(inGrounds(sim.state) >= target * .95, 'Attendance below fixture minimum ' + target + ', got ' + inGrounds(sim.state));
  await replay('crowd-' + target, sim, 0);
}
for (const [i, path] of process.argv.slice(3).entries()) {
  await replay('import-' + i, await read(path), 0);
}
