import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { SHORES_IDS, SHORES_MAMMALS, SHORES_REPTILES, SHORES_MARINE } from '../src/content/ids.ts';
import { animalGroups } from '../src/core/wildlife.ts';
import { field, herd, yard } from './fixture-people.ts';
import { Bench } from './fixture-animals.ts';
import { breathing } from '../src/sim/animal-swim.ts';
import { TANK_DEPTH, TICKS_PER_MONTH } from '../src/core/types.ts';
import { prunePedigree } from '../src/sim/animal-memory.ts';
import { actWord } from '../src/ui/text.ts';
import { animalMonth, spawnAnimal } from '../src/sim/animals.ts';
import { openStore } from '../src/saves.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { directory, searchStops } from '../src/ui/guide.ts';
import { allItems, departments, matches } from '../src/ui/catalogue.ts';

test('living collection filters find whole groups and every Wild Shores animal', () => {
  const filter = (name: string) =>
    allItems()
      .filter((i) => i.species && departments(i).includes(name))
      .map((i) => i.species!);
  assert.deepEqual(new Set(filter('Wild Shores')), new Set(SHORES_IDS));
  for (const [kind, n] of Object.entries({
    Mammals: 166,
    Birds: 62,
    Reptiles: 28,
    'New arrivals': 185,
    'Living giants': 6,
    'Thunder Basin': 6,
    'Mythical creatures': 8,
    'Blossom Valley': 8,
    'Emerald Isles': 12,
    Whales: 11,
    Predators: 77,
    'Andes & Pacific': 6,
    Patagonia: 5,
    Cryptids: 4,
    Amphibians: 2,
    Freshwater: 12,
    Snakes: 6,
    'Marine mammals': 29,
    'Flying birds': 21,
    'Sharks and rays': 20,
    'Bony fish': 45,
    'Sea turtles': 3,
    Invertebrates: 11,
  })) {
    assert.equal(filter(kind).length, n, kind);
  }
  const arrivals = filter('New arrivals');
  for (const id of ['bobcat', 'jackrabbit', 'ringtail', 'gambels_quail', 'bowhead_whale'] as const) {
    assert.ok(arrivals.includes(id), id);
  }
  for (const id of ['elasmotherium', 'irish_elk'] as const) {
    assert.ok(filter('Ice Age').includes(id) && !arrivals.includes(id), id);
  }
  for (const species of SPECIES_IDS) {
    const group = animalGroups(SPECIES[species]);
    assert.equal(Boolean(group.length), SPECIES[species].group !== 'prehistoric');
  }
  for (const id of SHORES_IDS) {
    const item = allItems().find((i) => i.species === id)!;
    assert.ok(matches(item, 'wild shores ' + SPECIES[id].latin), id);
    if (SHORES_MAMMALS.some((s) => s === id)) assert.ok(matches(item, 'mammals'));
    if (SHORES_REPTILES.some((s) => s === id)) assert.ok(matches(item, 'reptiles'));
    if (SHORES_MARINE.some((s) => s === id)) assert.equal(SPECIES[id].water, 'aquatic');
  }
});

for (const id of ['seahorse', 'armadillo'] as const)
  test(id + ' families keep the right parents through gestation, save and reload', () => {
    const sim = field(),
      pouch = id === 'seahorse';
    yard(sim, 10, 10, 12, 12, pouch ? 'tank_glass' : 'moat');
    const [father, mother] = herd(sim, id, 15, 15, 2),
      parent = pouch ? father : mother;
    father.happiness = mother.happiness = 100;
    for (let i = 0; i < 150 && !parent.pregnant; i++) animalMonth(sim);
    assert.ok(parent.pregnant > sim.state.tick);
    assert.equal(parent.sireOfYoung, father.id);
    assert.equal(parent.damOfYoung, pouch ? mother.id : undefined);
    assert.equal((pouch ? mother : father).pregnant, 0);
    const again = loadSim(saveSim(sim)),
      adult = again.d.byId.animal(parent.id)!;
    assert.equal(adult.pregnant, parent.pregnant);
    assert.equal(adult.damOfYoung, parent.damOfYoung);
    again.state.tick = adult.pregnant - 1;
    for (let i = 0; i < 40 && adult.pregnant; i++) again.step();
    assert.equal(adult.pregnant, 0);
    assert.equal(adult.damOfYoung, undefined);
    assert.equal(adult.sireOfYoung, 0);
    const babies = loadSim(saveSim(again)).state.animals.filter((a) => a.born > 0);
    assert.ok(babies.length >= SPECIES[id].litter[0] && babies.length <= SPECIES[id].litter[1]);
    if (!pouch) {
      assert.equal(babies.length, 4);
      assert.equal(new Set(babies.map((a) => a.sex)).size, 1);
    }
    for (const a of babies) {
      assert.equal(a.sire, father.id);
      assert.equal(a.dam, mother.id);
      assert.equal(a.inbreeding, 0);
    }
  });

test('seahorses hold an eelgrass stem and release it to forage', () => {
  const b = new Bench();
  b.yard(8, 8, 14, 14, 'tank_glass', 'reef');
  for (const [x, y] of [
    [11, 12],
    [15, 15],
    [13, 16],
    [18, 17],
  ])
    b.prop('seagrass', x + 0.5, y + 0.5);
  b.rebuild();
  const a = spawnAnimal(b, 'seahorse', 'm', 15.5, 15.5);
  let held = 0,
    released = false;
  b.run(1900, () => {
    if (a.act === 'sit') {
      const tile = Math.floor(a.x) + b.state.world.w * Math.floor(a.y);
      assert.ok(b.d.propsAt.get(tile)?.some((p) => p.def === 'seagrass'));
      assert.ok(Math.hypot(a.x - a.px, a.y - a.py) < 0.001);
      held++;
    } else if (held && a.act === 'swim') released = true;
  });
  assert.ok(held >= 100 && released);
});

test('tank species follow the bottom, wait in ambush or surface for air according to their anatomy', () => {
  for (const id of ['blue_whale', 'commerson', 'spider_crab', 'wobbegong', 'moray', 'sand_tiger', 'mahi'] as const) {
    const b = new Bench();
    const yard = b.yard(8, 8, 23, 23, 'tank_glass', 'sand');
    const a = spawnAnimal(b, id, 'm', 19, 19);
    let air = 0,
      floor = 0,
      ambush = 0,
      moving = 0,
      high = 0;
    b.run(1700, () => {
      if (b.state.tick < 130) return;
      assert.equal(a.exhibit, yard.id);
      if (breathing(b, a) && a.z > TANK_DEPTH - 0.18) air++;
      if (a.z < 0.065) floor++;
      if (a.act === 'sit' && a.z < 0.31 && a.x === a.px && a.y === a.py) ambush++;
      if (Math.hypot(a.x - a.px, a.y - a.py) > 0.001) moving++;
      if (a.z > TANK_DEPTH * 0.54) high++;
    });
    assert.ok(moving > 110, id + ' went looking for food');
    if (id === 'blue_whale' || id === 'commerson') assert.ok(air > 30, id + ' surfaced to breathe');
    else assert.equal(air, 0, id);
    if (id === 'spider_crab') assert.ok(floor > 1500, 'the crab walks on the bed of the tank');
    if (id === 'wobbegong' || id === 'moray') assert.ok(ambush > 40, id + ' rests in ambush');
    if (id === 'mahi') assert.ok(high > 520, 'mahi-mahi cruise the upper water');
  }
});

test('Wild Shores has six guided feeding stops, working shows and viewing paths for every species', async () => {
  const { default: shores } = await import('../src/content/shores.zoo.txt');
  const { connected, viewSpots } = await import('../src/sim/paths.ts');
  const { stations, nearestExhibit } = await import('../src/sim/feedings.ts');
  const { stadiums } = await import('../src/sim/shows.ts');
  const s = loadSim(await openStore().unpack(shores)),
    st = s.state;
  assert.deepEqual(new Set(st.animals.map((a) => a.species)), new Set(SHORES_IDS));
  const book = directory(s);
  for (const [q, n] of [
    ['Wild Shores', 36],
    ['reptiles', 12],
    ['snakes', 4],
    ['marine mammals', 2],
    ['Potamochoerus porcus', 1],
  ] as const) {
    const stops = searchStops(book, 'Animals', q);
    assert.equal(stops.filter((p) => p.ref.type === 'exhibit').length, n, q);
    assert.ok(
      stops.some((p) => p.ref.type === 'animal' && p.camera),
      q,
    );
  }
  st.world.path.forEach((path, t) => {
    if (path) assert.ok(connected(s, t));
  });
  for (const e of st.exhibits) assert.ok(viewSpots(s, e.id).length >= 3, e.name);
  const subjects = stations(s).map((b) => s.d.animalsIn(nearestExhibit(s, b))[0].species);
  assert.deepEqual(subjects.sort(), ['anaconda', 'bat_eared_fox', 'blue_whale', 'green_iguana', 'wobbegong', 'wolverine']);
  const fed = new Set<number>();
  for (let i = 0; i < 2 * TICKS_PER_MONTH; i++) {
    s.step();
    for (const a of st.animals) if (a.act === 'eat') fed.add(a.id);
  }
  assert.equal(st.counters.escapes, 0);
  assert.equal(st.counters.deaths, 0);
  assert.ok(st.shows! >= 2 && stadiums(s)[0].used > 0);
  assert.equal(fed.size, 79);
});

test('a male seahorse keeps the maternal family line when his mate moves to a different zoo', () => {
  const s = field();
  yard(s, 10, 10, 12, 12, 'tank_glass');
  const [grandfather, grandmother] = herd(s, 'seahorse', 16, 16, 2);
  const father = spawnAnimal(s, 'seahorse', 'm', 13, 14);
  const mother = spawnAnimal(s, 'seahorse', 'f', 15, 13, { ageYears: 3, sire: grandfather.id, dam: grandmother.id });
  for (const a of [grandfather, grandmother]) assert.ok(s.apply({ type: 'transferAnimal', id: a.id }).ok);
  father.happiness = mother.happiness = 100;
  for (let n = 0; n < 100 && !father.pregnant; n++) animalMonth(s);
  assert.equal(father.damOfYoung, mother.id);
  assert.ok(s.apply({ type: 'transferAnimal', id: mother.id }).ok);
  prunePedigree(s);
  const copy = loadSim(saveSim(s));
  assert.deepEqual(copy.state.pedigree?.[mother.id], [grandfather.id, grandmother.id]);
  copy.state.tick = father.pregnant - 1;
  for (let n = 0; n < 30; n++) copy.step();
  const child = copy.state.animals.find((a) => a.dam === mother.id);
  assert.equal(child?.sire, father.id);
});

test('basking and warning displays occur during normal play', () => {
  const poses = {
    king_cobra: 'Spreading its hood',
    rattlesnake: 'Rattling',
    frilled_lizard: 'Flaring its frill',
    skunk: 'Stamping its front feet',
    dhole: 'Whistling',
    blue_tongue: 'Flashing its tongue',
  } as const;
  for (const id of Object.keys(poses) as Array<keyof typeof poses>) {
    const b = new Bench();
    b.yard(8, 8, 12, 12, 'rampart', 'sand');
    for (const x of [11.5, 16.5]) b.prop('sandstone_slab', x, 12.5);
    b.rebuild();
    const a = spawnAnimal(b, id, 'm', 15.5, 13.5);
    let display = false,
      bask = false;
    b.run(8400, () => {
      const label = actWord(a.act, a.species, a.plan === 'perch');
      if (label === poses[id]) display = true;
      if (label === 'Basking on a rock' && a.z >= 0.4) bask = true;
    });
    assert.ok(display, id);
    if (id === 'frilled_lizard' || id === 'blue_tongue' || id === 'rattlesnake') assert.ok(bask, id + ' basked');
  }
});

test('an idle tank animal is never described as standing', () => {
  for (const id of SPECIES_IDS) if (SPECIES[id].water === 'aquatic') {
    assert.equal(actWord('idle', id), 'At rest', id);
  }
  assert.equal(actWord('swim', 'dolphin'), 'Swimming');
  assert.equal(actWord('idle', 'zebra'), 'Standing around');
});
