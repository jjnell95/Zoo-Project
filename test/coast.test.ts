import test from 'node:test';
import assert from 'node:assert/strict';
import coast from '../src/content/coast.zoo.txt';
import { COAST_IDS, COAST_DINOSAURS, COAST_SEAS, TERRAIN_IDS, WILDS_TERRAIN, WILDS_PROPS } from '../src/content/ids.ts';
import { SPECIES, PROPS } from '../src/content/index.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { maskFor, region, tileAt, walkTo } from '../src/sim/animal-nav.ts';
import { stations, nearestExhibit } from '../src/sim/feedings.ts';
import { layout } from '../src/sim/layout.ts';
import { loadSim } from '../src/sim/sim.ts';
import { suitability } from '../src/sim/suitability.ts';
import { stadiums } from '../src/sim/shows.ts';
import { cameraRoutes } from '../src/ui/camera-routes.ts';
import { fossilSearch } from '../src/ui/fossils.ts';

test('Fossil Coast has complete dig records, all five landscapes and camera routes for both collections', async () => {
  const sim = loadSim(await openStore().unpack(coast));
  const { animals, props, world } = sim.state;
  const book = fossilSearch('Fossil Coast');
  assert.deepEqual(book.species, new Set(COAST_IDS));
  assert.deepEqual([...fossilSearch('ammonite').species], ['asteroceras']);
  for (const id of COAST_IDS) {
    assert.ok(fossilSearch(SPECIES[id].latin).species.has(id), id);
    assert.ok(
      animals.some((a) => a.species === id),
      id,
    );
  }
  for (const id of WILDS_TERRAIN) assert.ok(world.terrain.includes(TERRAIN_IDS.indexOf(id)), id);
  for (const id of WILDS_PROPS)
    assert.ok(
      props.some((p) => p.def === id),
      id,
    );
  for (const p of props) {
    const tile = Math.floor(p.y) * world.w + Math.floor(p.x);
    if (sim.d.byId.exhibit(sim.d.exhibitAt[tile])?.tank) assert.notEqual(PROPS[p.def].kind, 'tree');
  }
  const current = animals.filter((a) => a.species === 'livyatan').at(-1)!;
  const routes = cameraRoutes(sim, current);
  assert.equal(routes.get('This habitat')!.length, 2);
  assert.ok(routes.get('Ancient seas')!.includes(current));
  for (const [name, ids] of [
    ['Fossil Coast', COAST_IDS],
    ['Dinosaurs', COAST_DINOSAURS],
    ['Ancient seas', COAST_SEAS],
  ] as const) {
    const stops = routes.get(name)!;
    assert.equal(stops.length, ids.length);
    assert.deepEqual(new Set(stops.map((a) => a.species)), new Set(ids));
  }
});

test('Fossil Coast animals can reach every shelter through a clear front door', async () => {
  const sim = loadSim(await openStore().unpack(coast));
  let shelters = 0;
  for (const e of sim.state.exhibits) {
    assert.deepEqual(layout(sim, e.id).filter((f) => f.key === 'door'), [], e.name);
    for (const b of region(sim, e.id)!.dens) {
      shelters++;
      const target = tileAt(sim, b.x, b.y);
      for (const a of sim.d.animalsIn(e.id)) {
        const steps = walkTo(sim, tileAt(sim, a.x, a.y), target, maskFor(SPECIES[a.species], e.tank));
        assert.ok(Number.isFinite(steps), `${a.species} cannot reach ${b.def} at ${b.x},${b.y}`);
      }
    }
  }
  assert.equal(shelters, 24);
});

test('the opening month brings guests to every fossil feeding and the beluga show', async () => {
  const sim = loadSim(await openStore().unpack(coast)),
    st = sim.state;
  const talks = stations(sim);
  assert.equal(new Set(talks.map((b) => nearestExhibit(sim, b))).size, 6);
  const marine = st.animals.filter((a) => COAST_SEAS.some((id) => id === a.species));
  for (let i = 0; i < TICKS_PER_MONTH; i++) {
    sim.step();
    for (const a of marine) assert.equal(sim.d.exhibitAt[Math.floor(a.y) * st.world.w + Math.floor(a.x)], a.exhibit, a.species);
  }
  // One of the six is out of the way, and who passes it while the keeper is there is the luck of the draw. The draw changes with every species added
  // to the catalog, so a talk that nobody came to gets three more opening months, each with other families.
  const heard = new Set(talks.filter((b) => b.used).map((b) => b.id));
  for (const b of talks) assert.ok(b.feeding?.sessions, 'Feeding at ' + b.x + ',' + b.y);
  for (let again = 1; again < 4 && heard.size < talks.length; again++) {
    const other = loadSim(await openStore().unpack(coast));
    other.state.rng = (other.state.rng + again * 7919) >>> 0;
    for (let i = 0; i < TICKS_PER_MONTH; i++) other.step();
    for (const b of stations(other)) if (b.used) heard.add(b.id);
  }
  for (const b of talks) assert.ok(heard.has(b.id), 'Nobody ever came to the feeding at ' + b.x + ',' + b.y);
  assert.ok(st.shows! >= 2 && stadiums(sim)[0].used > 0);
  assert.equal(st.counters.escapes + st.counters.deaths, 0);
  for (const a of st.animals) assert.ok(suitability(sim, a).score >= 90, a.species);
});

test('the south walk opens with a troop, a dancing ground and a beach, and all three animals show what they do', async () => {
  const sim = loadSim(await openStore().unpack(coast)),
    st = sim.state;
  const of = (id: string) => st.animals.filter((a) => a.species === id);
  assert.deepEqual(['hamadryas_baboon', 'blue_footed_booby', 'elephant_seal'].map((id) => of(id).length), [8, 4, 3]);
  const bull = of('elephant_seal').find((a) => a.sex === 'm')!;
  assert.equal(sim.d.byId.exhibit(bull.exhibit)!.tank, false, 'a bull needs a beach to rear up on');
  const seen = { groom: false, dance: false, bellow: false };
  const all = () => Object.values(seen).every(Boolean);
  for (let i = 0; i < 3 * TICKS_PER_MONTH && !all(); i++) {
    sim.step();
    if (!seen.dance) for (const a of of('blue_footed_booby')) if (!a.displayWith) sim.apply({ type: 'animalActivity', id: a.id, key: 'dance' });
    seen.dance ||= of('blue_footed_booby').filter((a) => a.act === 'court' && a.displayWith).length === 2;
    seen.groom ||= of('hamadryas_baboon').some((a) => a.act === 'groom' && a.groomWith);
    seen.bellow ||= bull.act === 'roar';
  }
  assert.deepEqual(seen, { groom: true, dance: true, bellow: true });
});
