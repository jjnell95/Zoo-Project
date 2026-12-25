// Playable companions to visual-review.mjs, kept out of the game bundle.
// node tools/run.mjs tools/visual-parks.ts [output directory]
// Choose Load game > Open zoo file, then Park guide > Named.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SCENARIOS, SPECIES } from '../src/content/index.ts';
import { creativeZoo } from '../src/content/creative.ts';
import type { Animal, Sim } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { suitability } from '../src/sim/suitability.ts';
import { untilAct } from './acts.mjs';

const folder = process.argv[2] ?? '.shots/parks';
mkdirSync(folder, { recursive: true });
const store = openStore();
const subject = (a: Animal) => [a.name, a.species, a.act] as const;
const parks: { name: string; file: string; seed: number; tick: number; subjects: ReturnType<typeof subject>[] }[] = [];

async function exportPark(sim: Sim, name: string, names: readonly string[]) {
  assert.deepEqual(setupIssues(sim), []);
  assert.ok(sim.apply({ type:'rename', ref:'zoo', name }).ok);
  const chosen = names.map(star => {
    const a = sim.state.animals.find(a => a.name === star);
    assert.ok(a, star);
    // Confirming the existing name puts this individual in the Named tab.
    assert.ok(sim.apply({ type:'rename', ref:{ type:'animal', id:a.id }, name:star }).ok);
    return subject(a);
  });
  const text = saveSim(sim), code = await store.pack(text);
  const restored = loadSim(await store.unpack(code));
  const { animals, tick, seed, zooName, outcome } = restored.state;
  assert.equal(tick, sim.state.tick);
  assert.equal(zooName, name);
  assert.equal(outcome, 'playing');
  const subjects = animals.filter(a => a.named).map(subject);
  assert.deepEqual([...subjects].sort(), chosen.sort());
  for (const a of animals) {
    if (a.named || restored.state.sandbox) assert.ok(suitability(restored, a).score >= 90, a.name);
  }
  const file = name.replaceAll(' ', '-') + '.zoo.txt';
  parks.push({ name, file, seed, tick, subjects });
  writeFileSync(join(folder, file), code + '\n');
  console.log(file, 'tick', tick, names.join(', '));
}

// The single-animal comparison shots use the same adoption sites. Give
// both species their full social group for a park that someone can play.
const sun = createSim(creativeZoo());
for (const [species, name, x, y] of [['grevy','Vesper',36.5,60.5], ['pacific_dolphin','Aster',68.5,57.5]] as const) {
  const r = sun.apply({ type:'buyAnimal', species, x, y, sex:'m', group:true });
  assert.ok(r.ok && r.created && r.created.length >= SPECIES[species].groupMin, r.reason);
  assert.ok(sun.apply({ type:'rename', ref:{ type:'animal', id:r.created[0] }, name }).ok);
}
await exportPark(sun, 'Suncrest Portraits', ['Chege','Vesper','Waffles','Sam','Aster','Quartzite']);

// The first two are saved as soon as somebody of the kind is asleep,
// the named one if it is among the first to drop off.
for (const [id, sleeper, name, stars] of [
  ['big_cats', 'tiger', 'Tiger Hollow', ['Sally']],
  ['pedigree', 'red_panda', 'Red Panda Grove', ['Dolly']],
  ['shark_cove', '', 'Penguin Beach', ['Rashidi']],
  ['long_winter', '', 'Emperor Point', ['Bjorn','Toby']],
] as const) {
  const scenario = SCENARIOS.find(d => d.id === id);
  assert.ok(scenario, id);
  const sim = createSim({ scenario, zooName:scenario.place });
  const found = sleeper && untilAct(sim, sleeper, 'sleep', stars[0]);
  await exportPark(sim, name, found ? [sim.state.animals.find(a => a.id === found)!.name] : stars);
}
writeFileSync(join(folder, 'guide.json'), JSON.stringify(parks, null, 2) + '\n');
