import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES } from '../src/content/index.ts';
import { suggestions } from '../src/sim/animal-names.ts';
import { remark } from '../src/sim/guest-memory.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, must, yard } from './fixture-people.ts';

test('each member of an adopted group keeps a personal name and identity across a save', () => {
  const s = field(), e = yard(s, 10, 10, 13, 12, 'moat', 'savanna');
  const ids = must(s, { type: 'buyAnimal', species: 'zebra', sex: 'm', group: true, x: 14.5, y: 14.5 }).created!;
  assert.ok(ids.length > 1);
  const names = ids.map((id, i) => i ? 'Zèbre ' + i : 'Fern & Elm');
  const rng = s.state.rng;
  for (const [i, id] of ids.entries()) {
    const a = s.d.byId.animal(id)!;
    assert.ok(!a.named);
    const opts = suggestions(SPECIES[a.species], a.sex, id);
    assert.ok(opts.length > 10);
    assert.deepEqual(opts, suggestions(SPECIES[a.species], a.sex, id));
    const ref = { type: 'animal' as const, id };
    assert.ok(!s.apply({ type: 'rename', ref, name: '  ' }).ok);
    must(s, { type: 'rename', ref, name: ' ' + names[i] + ' ' });
    assert.equal(a.named, true);
  }
  assert.equal(s.state.rng, rng);
  const other = loadSim(saveSim(s));
  assert.deepEqual(other.state.animals.filter(a => a.named).map(a => a.name), names);
  const first = other.d.byId.animal(ids[0])!;
  assert.equal(first.exhibit, e.id);
  const guest = spawnGroup(other)!;
  remark(other, guest, guest.visit!, 'saw', { animal: first.id, species: first.species, exhibit: e.id }, 0, true);
  assert.ok(guest.thought.includes(first.name));
  must(other, { type: 'rename', ref: { type: 'animal', id: first.id }, name: 'Daisy' });
  remark(other, guest, guest.visit!, 'sponsor', { animal: first.id, species: first.species, exhibit: e.id }, 0, true);
  assert.match(guest.thought, /Daisy/);
  assert.ok(first.comments?.some(c => c.text.includes(names[0])));
  assert.equal(other.d.byId.animal(ids[1])!.name, names[1]);
});
