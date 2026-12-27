import test from 'node:test';
import assert from 'node:assert/strict';
import { LEGENDS_ANIMALS } from '../src/content/ids.ts';
import { SPECIES } from '../src/content/index.ts';
import { animalGroups } from '../src/core/wildlife.ts';
import { TANK_DEPTH } from '../src/core/types.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { field } from './fixture-people.ts';

test('Cryptids stay in folklore and keep their distinctive activities through a save', () => {
  for (const id of LEGENDS_ANIMALS) {
    const species = SPECIES[id];
    assert.equal(species.status, 'MYTH');
    assert.equal(species.release, 0);
    assert.deepEqual(animalGroups(species), ['Cryptids', 'New arrivals']);
    const s = field({ freeBuild: true });
    const p = habitatPrint(s, newEnclosure(s, id))!;
    const trial = tryExhibit(s, p.print);
    if (typeof trial === 'string') assert.fail(trial);
    const a = trial.sim.state.animals[0];
    assert.equal(a.species, id);
    assert.ok(a.suitability >= 95, id);
    assert.equal(trial.perform(a.id, id === 'nessie' ? 'surface' : 'observe'), '', id);
    for (let i = 0; i < 28; i++) trial.step();
    assert.equal(a.plan, id === 'nessie' ? 'swim' : 'observe', id);
    const copy = loadSim(saveSim(trial.sim));
    assert.equal(copy.d.byId.animal(a.id)?.plan, a.plan, id);
    if (id === 'nessie') {
      for (let i = 0; i < 103; i++) trial.step();
      assert.ok(a.z >= TANK_DEPTH - .14, 'Nessie reaches the surface');
    }
  }
});
