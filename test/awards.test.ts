// The awards for a big park, how far along each one is, and the page and the catalog that show what is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AWARDS, AWARD_GROUPS } from '../src/content/awards.ts';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import { BEARS, GREAT_APES, PENGUINS } from '../src/core/wildlife.ts';
import { TICKS_PER_DAY, type MonthStat, type Sim, type SpeciesId } from '../src/core/types.ts';
import { awardsLeft, hasAward, lookAt, missingFor, progressOf, reached } from '../src/sim/awards.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import type { App } from '../src/ui/app.ts';
import { progressWords } from '../src/ui/award-words.ts';
import { Books } from '../src/ui/books.ts';
import type { Dialogs } from '../src/ui/dialogs.ts';
import { Dock } from '../src/ui/dock.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { field, herd, yard } from './fixture-people.ts';

const how = (s: Sim, id: string) => progressOf(lookAt(s.state), id), lives = (l: Iterable<SpeciesId>) => [...l].map(species => ({ species, exhibit: 1, id: 5 }));
const pretend = (s: Sim, l: Iterable<SpeciesId>) => { s.state.animals = lives(l) as never; };
const year = (n: number, o: Partial<MonthStat>) => Array.from({ length: n }, () => ({ guests: 300, animalHappiness: 80, guestHappiness: 70, ...o }) as MonthStat);

test('the groups that awards ask for are every one of their family in the catalog', () => {
  const genus = (...g: string[]) => SPECIES_IDS.filter(id => g.includes(SPECIES[id].latin.split(' ')[0])).sort(), same = (set: ReadonlySet<SpeciesId>, l: SpeciesId[]) => assert.deepEqual([...set].sort(), l);
  same(BEARS, genus('Ursus', 'Melursus', 'Tremarctos', 'Helarctos', 'Ailuropoda')); same(GREAT_APES, genus('Gorilla', 'Pongo', 'Pan'));
  same(PENGUINS, genus('Aptenodytes', 'Spheniscus', 'Pygoscelis', 'Eudyptes', 'Eudyptula', 'Megadyptes')); same(PENGUINS, SPECIES_IDS.filter(id => /penguin/i.test(SPECIES[id].name)).sort());
  assert.ok(BEARS.size > 1 && GREAT_APES.size > 1 && PENGUINS.size > 1); assert.ok(SPECIES_IDS.length >= 200);
});

test('progress is done exactly when the award is earned', () => {
  // The rules again in plain words, on a few hundred made-up zoos.
  const s = field(), st = s.state, c = st.counters, count = () => new Set(st.animals.map(a => a.species)).size, has = (...l: SpeciesId[]) => l.every(id => st.animals.some(a => a.species === id)), old = () => st.animals.filter(a => SPECIES[a.species].group === 'prehistoric'), busy = () => Math.max(c.guestsThisMonth, c.guestsLastMonth), last = () => st.history.at(-1), stars = () => st.exhibits.filter(e => e.stars! >= 5 && e.viewersLast > 0).length;
  const RULE: Record<string, () => boolean> = {
    opening: () => c.guestsTotal >= 100, ten_thousand: () => c.guestsTotal >= 1e4, hundred_thousand: () => c.guestsTotal >= 1e5, crowd: () => busy() >= 1000, crowd_2500: () => busy() >= 2500, crowd_5000: () => busy() >= 5000,
    first_baby: () => c.births > 0, births_100: () => c.births >= 100, species_10: () => count() >= 10, species_25: () => count() >= 25, species_50: () => count() >= 50, species_100: () => count() >= 100, species_200: () => count() >= 200,
    five_stars: () => stars() > 0, five_stars_10: () => stars() >= 10, happy_animals: () => st.history.length >= 12 && st.history.slice(-12).every(m => m.animalHappiness >= 75), happy_guests: () => !!last() && last()!.guests >= 200 && last()!.guestHappiness >= 80,
    clean: () => (st.clean ?? 0) >= 3, safari: () => has('lion', 'zebra', 'giraffe', 'elephant'), big_cats: () => has('lion', 'jaguar', 'cheetah', 'snow_leopard') && (has('tiger') || has('amur_tiger')), bears: () => has(...BEARS), apes: () => has(...GREAT_APES), penguins: () => has(...PENGUINS),
    ocean: () => SPECIES_IDS.filter(id => SPECIES[id].group === 'marine' && has(id)).length >= 4, showtime: () => (st.shows ?? 0) >= 10, dinosaur: () => old().some(a => a.id >= (st.wild ?? 0)), tyrant: () => has('tyrannosaurus') && old().length >= 4,
    endangered: () => (st.rareBirths ?? 0) > 0, conservation: () => st.conservation >= 250, best_zoo: () => st.rating >= 80,
    steppe: () => has('guanaco','patagonian_mara','lesser_rhea','southern_pudu','culpeo'),
    rangers: () => (c.rangerPins ?? 0) >= 100,
    high_season: () => st.guests.length >= 100 && st.guests[0].mood >= 80,
  };
  assert.deepEqual(Object.keys(RULE).sort(), AWARDS.map(a => a.id).sort());
  let seed = 7; const roll = (n: number) => (seed = (seed * 48271) % 2147483647) % n, near = (n: number) => Math.max(0, n + (roll(5) - 2) / 2), one = <T,>(l: T[]) => l[roll(l.length)], seen = new Map(AWARDS.map(a => [a.id, new Set<boolean>()]));
  const sets: SpeciesId[][] = [['lion', 'zebra', 'giraffe', 'elephant'], ['lion', 'tiger', 'jaguar', 'cheetah', 'snow_leopard'], [...BEARS], [...GREAT_APES], [...PENGUINS], ['tyrannosaurus', 'triceratops', 'mammoth', 'dodo'], ['triceratops', 'triceratops', 'mammoth', 'dodo'], ['tyrannosaurus', 'tyrannosaurus', 'tyrannosaurus', 'tyrannosaurus'], ['dolphin', 'orca', 'octopus', 'sunfish'], ['guanaco', 'patagonian_mara', 'lesser_rhea', 'southern_pudu', 'culpeo']];
  for (let i = 0; i < 700; i++) {
    const ids = i % 2 ? one(sets).slice(roll(2)) : SPECIES_IDS.slice(roll(9), one([10, 25, 50, 100, 200]) + roll(9)); pretend(s, ids); st.wild = one([0, 9]);
    c.guestsTotal = Math.round(near(one([100, 1e4, 1e5]))); c.guestsThisMonth = Math.round(near(one([1000, 2500, 5000]))); c.guestsLastMonth = roll(1200); c.births = one([0, 1, 99, 100, 101]); st.clean = roll(5); st.shows = 8 + roll(4); st.rareBirths = roll(2); st.conservation = near(250); st.rating = 79.6 + roll(3) / 5;
    st.history = [...year(roll(4), { animalHappiness: 60 }), ...year(10 + roll(4), { animalHappiness: 75 }), ...year(1, { guests: Math.round(near(200)), guestHappiness: 79.5 + roll(3) / 2 })]; st.exhibits = Array.from({ length: one([0, 1, 9, 10, 12]) }, (_, k) => ({ stars: 5, viewersLast: k ? 3 : roll(2) })) as never;
    c.rangerPins = 98 + roll(5);
    // Each group here represents twenty families of five, all in the same mood.
    const crowd = { state:'view', members:Array(5).fill({}), visit:{parties:20}, mood:79 + roll(3) };
    st.guests = Array(99 + roll(3)).fill(crowd);
    for (const a of AWARDS) {
      const p = how(s, a.id), won = RULE[a.id](), words = progressWords(a, p); assert.equal(reached(p), won, `${a.id} ${JSON.stringify(p)}`); seen.get(a.id)!.add(won); assert.ok(p.target >= 1 && p.value >= 0, a.id);
      const [, x, y] = words.match(/^[A-Z][^:]*: ([\d,]+) of ([\d,]+)$/)!; assert.equal(x === y, won, `${a.id}: ${words}`);
      if (p.from && !won) assert.ok(missingFor(lookAt(st), a.id).length > 0, `${a.id} has something to show`);
    }
  }
  for (const [id, v] of seen) assert.equal(v.size, 2, `${id} was both earned and not`);
});

test('the words for a few of them', () => {
  const s = field(), words = (id: string) => progressWords(AWARDS.find(a => a.id === id)!, how(s, id)); pretend(s, ['brown_bear', 'sun_bear', 'gorilla', 'triceratops', 'triceratops']); s.state.counters.guestsTotal = 23456; s.state.rating = 79.96;
  assert.equal(words('bears'), `Bears: 2 of ${BEARS.size}`); assert.equal(words('apes'), 'Great apes: 1 of 3'); assert.equal(words('hundred_thousand'), 'Guests: 23,456 of 100,000'); assert.equal(words('best_zoo'), 'Zoo rating: 79 of 80'); assert.equal(words('species_50'), 'Kinds: 4 of 50');
  assert.equal(words('tyrant'), 'A Tyrannosaurus and three more: 2 of 4'); assert.deepEqual(missingFor(lookAt(s.state), 'tyrant'), ['tyrannosaurus']);
  s.state.history = year(1, { guests: 150, guestHappiness: 95 }); assert.equal(words('happy_guests'), 'Guests last month: 150 of 200'); s.state.history = year(1, { guests: 250, guestHappiness: 74.8 }); assert.equal(words('happy_guests'), 'Guest happiness last month: 74 of 80');
});

test('an Amur tiger is a tiger to a cat lover', () => {
  const s = field(); yard(s, 6, 6, 14, 14, 'glass_wall', 'meadow'); for (const id of ['lion', 'amur_tiger'] as const) herd(s, id, 10, 10, 1);
  assert.equal(progressOf(lookAt(s.state), 'big_cats').value, 2); assert.deepEqual(missingFor(lookAt(s.state), 'big_cats'), ['jaguar', 'cheetah', 'snow_leopard']);
  herd(s, 'tiger', 10, 10, 1); assert.equal(progressOf(lookAt(s.state), 'big_cats').value, 2);
});

test('a whole group is written down with its size, big awards wait for the small ones, and both survive a save', () => {
  const s = field(); yard(s, 6, 6, 14, 14, 'glass_wall', 'meadow'); for (const id of BEARS) herd(s, id, 10, 10, 1); assert.deepEqual(missingFor(lookAt(s.state), 'bears'), []);
  s.state.counters.guestsTotal = 100; for (let i = 0; i < TICKS_PER_DAY; i++) s.step(); assert.deepEqual(s.state.awards!.map(a => a.id), ['opening']);
  for (let i = 0; i < 4 * TICKS_PER_DAY; i++) s.step(); const bears = s.state.awards!.find(a => a.id === 'bears')!; assert.equal(bears.size, BEARS.size); assert.equal(s.state.awards![0].size, undefined);
  const t = loadSim(saveSim(s)); assert.deepEqual(t.state.awards, s.state.awards); assert.ok(hasAward(t.state, 'bears')); assert.ok(!awardsLeft(t.state).some(a => a.id === 'bears'));
  // What cannot be true is dropped, and the award stays.
  for (const size of [-1, 0, 2.5, '7', 1e9]) { const raw = JSON.parse(saveSim(s)); raw.rest.awards.find((a: { id: string }) => a.id === 'bears').size = size; const back = loadSim(JSON.stringify(raw)); assert.ok(hasAward(back.state, 'bears')); assert.equal(back.state.awards!.find(a => a.id === 'bears')!.size, undefined, `${size}`); }
});

/** The parts of a real page these two need on top of the fixture. */
const page = () => { const made = Object.getPrototypeOf(document.createElement('i')) as Fake; Object.assign(globalThis, { HTMLElement: class {}, getComputedStyle: () => ({ fontSize: '16', paddingRight: '0' }), innerWidth: 1200, innerHeight: 800 }); Object.assign(document, { documentElement: { className: '' } }); Object.assign(made, { querySelector(this: Fake, q: string) { return this.all(q.slice(1))[0] ?? null; } }); Object.defineProperty(made, 'options', { configurable: true, get(this: Fake) { return this.children; } }); };
test('the page is in four groups, follows the zoo, and leads to what is missing', () => withPage(() => {
  page(); const s = field(), { app, tools } = desk(s), went: string[][] = []; pretend(s, ['brown_bear']); Object.assign(app, { dock: (c: string, k: string) => { went.push([c, k]); } }); const b = new Books(app as App, () => {}), body = b.el as unknown as Fake; b.open('zoo', 'awards');
  const card = (id: string) => body.all('award').find(e => e.getAttribute('data-award') === id)!, button = (id: string) => card(id).all('btn')[0];
  assert.equal(body.all('award').length, AWARDS.length); assert.equal(body.all('awards').length, AWARD_GROUPS.length); for (const g of AWARD_GROUPS) assert.ok(AWARDS.some(a => a.group === g.id));
  assert.match(card('bears').textContent, new RegExp(`Bears: 1 of ${BEARS.size}`)); assert.equal(button('crowd'), undefined); button('bears').fire('click'); assert.deepEqual(went, [['animals', 'w:bears']]); button('ocean').fire('click'); assert.deepEqual(went[1], ['ocean', 'w:ocean']);
  pretend(s, BEARS); b.update(); assert.match(card('bears').textContent, /Earned/); assert.equal(button('bears'), undefined);
  // A scenario that offers no other bear has nothing to show, and says so.
  pretend(s, ['brown_bear']); s.scenario.only = ['brown_bear', 'lion']; b.open('zoo', 'awards'); assert.equal(button('bears'), undefined); assert.match(card('bears').textContent, /The rest are not offered in this scenario/); assert.ok(button('big_cats')); s.scenario.only = undefined;
  s.state.awards = [{ id: 'bears', tick: 0, size: 7 }]; pretend(s, []); b.update(); assert.ok(card('bears').classList.contains('won')); assert.match(card('bears').textContent, /Won on .*, with all 7Place trophy$/); button('bears').fire('click'); assert.deepEqual(went.at(-1), ['scenery', 'u:award_trophy']); assert.equal(tools.opts.award, 'bears'); assert.match(body.textContent, /You have won 1 of /);
}));

test('the catalog lists the missing ones from every tab until it is told to show all', () => withPage(() => {
  page(); const s = field(), { app, tools } = desk(s); pretend(s, ['brown_bear', 'gorilla']); const d = new Dock(app as App, {} as Dialogs, []); Object.assign(app, { dock: (c: never, k?: string) => d.open(c, k) });
  const cards = () => (d.panel as unknown as Fake).all('it').map(e => e.getAttribute('data-coach')!.slice(7)), bar = () => (d.panel as unknown as Fake).all('lacks')[0];
  d.open('animals', 'w:bears'); assert.deepEqual(cards().sort(), [...BEARS].filter(id => id !== 'brown_bear').sort()); assert.equal(bar().hidden, false); assert.match(bar().textContent, /^Missing for Bear CountryBears: 1 of 7/);
  // The one in hand stays in the list while more are adopted, and goes when it is put away.
  tools.set({ kind: 'animal', id: 'sun_bear' }); pretend(s, ['brown_bear', 'sun_bear']); d.update(); assert.ok(cards().includes('sun_bear')); assert.match(bar().textContent, /2 of 7/); tools.set(null); d.update(); assert.ok(!cards().includes('sun_bear'));
  pretend(s, BEARS); d.update(); assert.deepEqual(cards(), []); assert.match(d.panel.textContent!, /They all live here now/);
  bar().all('btn')[1].fire('click'); assert.equal(bar().hidden, true); assert.ok(cards().length > 100);
  pretend(s, []); d.open('animals', 'w:species_50'); assert.ok(cards().includes('dolphin') && cards().includes('triceratops')); d.open('ocean'); assert.equal(bar().hidden, true); assert.ok(!cards().includes('lion'));
}));
