// What the player is told about looking after an exhibit: company, lookouts that open and close, whom it is meant for, and how it is laid out.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs'; import { inflateRawSync } from 'node:zlib';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { readiness, stillToDo, GOOD, type ReadyKey } from '../src/sim/readiness.ts';
import { couple, suitability } from '../src/sim/suitability.ts';
import { FINE, zookeeperTips } from '../src/sim/advice.ts';
import { exposureOn, sightings } from '../src/sim/exposure.ts';
import { viewSpotInfo } from '../src/sim/paths.ts';
import { viewing } from '../src/sim/exhibits.ts';
import { layout } from '../src/sim/layout.ts';
import { groundOf, walkTo, maskFor } from '../src/sim/animal-nav.ts';
import { adviceOf, planOf } from '../src/ui/parts.ts';
import { buildingTiles } from '../src/sim/derive.ts';
import { creativeZoo } from '../src/content/creative.ts';
import { createSim } from '../src/sim/sim.ts';
import { SPECIES } from '../src/content/index.ts';
import type { Exhibit, Sim, SpeciesId } from '../src/core/types.ts';
import { box, build, field, herd, must, pave, rim, yard } from './fixture-people.ts';

const at = (s: Sim, x: number, y: number) => y * s.state.world.w + x;
const row = (s: Sim, e: Exhibit, key: ReadyKey, plan?: SpeciesId) => readiness(s, e.id, plan)!.rows.find(r => r.key === key);
const adopt = (s: Sim, species: SpeciesId, x: number, y: number, sex: 'm' | 'f' = 'f') => s.d.byId.animal(must(s, { type: 'buyAnimal', species, sex, x, y }).created![0])!;
/** The save without the log of the game, so that two zoos can be compared to the last digit. */
const written = (s: Sim) => saveSim(s);

/* ------------------------------------------------------------------ company */
test('the list asks after company with the same two parts and the same words as the advice', () => {
  const s = field(), e = yard(s, 10, 10, 12, 12, 'steel_mesh', 'savanna');
  assert.equal(row(s, e, 'group', 'zebra'), undefined, 'an empty habitat is not short of friends'); assert.equal(row(s, e, 'neighbors', 'zebra'), undefined);
  const zebra = adopt(s, 'zebra', 13, 13), part = (key: 'social' | 'company') => suitability(s, zebra, FINE).parts.find(p => p.key === key);
  assert.equal(row(s, e, 'neighbors'), undefined, 'nobody shares it');
  const alone = row(s, e, 'group')!; assert.equal(alone.done, false); assert.equal(alone.text, part('social')!.advice); assert.match(alone.text, /lonely/);
  assert.ok(zookeeperTips(s, { type: 'exhibit', id: e.id }).some(t => t.text === alone.text)); assert.equal(adviceOf(alone.tip!, false).item, 'a:zebra', 'and the cure is another zebra');
  assert.match(stillToDo(readiness(s, e.id)!, 9), /adopt some company/);
  while (s.d.animalsIn(e.id).length < SPECIES.zebra.groupMin) adopt(s, 'zebra', 14, 14);
  assert.deepEqual([row(s, e, 'group')!.done, row(s, e, 'group')!.text], [true, 'Nobody is lonely.']);
  // Friends, then somebody who hunts them.
  const pal = SPECIES.zebra.mixes.find(id => SPECIES[id].water !== 'aquatic' && !SPECIES[id].prey.includes('zebra'))!;
  for (let i = 0; i < Math.max(1, SPECIES[pal].groupMin); i++) adopt(s, pal, 17, 17);
  assert.deepEqual([row(s, e, 'neighbors')!.done, row(s, e, 'neighbors')!.text], [true, 'They all get along.']);
  adopt(s, 'lion', 20, 20); const hunted = row(s, e, 'neighbors')!;
  assert.equal(hunted.done, false); assert.equal(hunted.text, part('company')!.advice); assert.match(hunted.text, /terrified/); assert.equal(adviceOf(hunted.tip!, false).cat, undefined, 'no shelf in the catalog cures that');
  assert.equal(readiness(s, e.id)!.ready, false); assert.equal(readiness(s, e.id)!.left, readiness(s, e.id)!.rows.filter(r => !r.done).length);
});

test('an animal that likes to live alone is not lonely, and a couple is no trouble', () => {
  const s = field(), e = yard(s, 10, 10, 12, 12, 'tank_glass'), first = adopt(s, 'octopus', 13, 13, 'm');
  assert.equal(SPECIES.octopus.groupMax, 1); assert.deepEqual([row(s, e, 'group')!.done, row(s, e, 'group')!.text], [true, 'Octopuses like to live alone.']);
  adopt(s, 'octopus', 15, 15, 'f'); assert.ok(couple(s, e.id, 'octopus')); assert.ok(suitability(s, first).parts.find(p => p.key === 'social')!.score < GOOD);
  assert.deepEqual([row(s, e, 'group')!.done, row(s, e, 'group')!.text], [true, 'Good enough for now.']);
  adopt(s, 'octopus', 17, 17, 'f'); const crowd = row(s, e, 'group')!; assert.equal(crowd.done, false); assert.match(crowd.text, /like to live alone/); assert.equal(crowd.ask, 'move some out');
});

/* ------------------------------------------------------------------ lookouts */
test('a lookout that closes stops helping at once, and one that opens starts again, while the game is paused', () => {
  const s = field(), { x, y } = s.state.entrance, e = yard(s, x + 2, y - 14, 10, 8, 'moat', 'savanna');
  pave(s, x, y - 20, 1, 20); pave(s, x, y - 3, 14, 1);
  const deck = build(s, 'overlook_deck', x + 4, y - 5, 0), hut = build(s, 'viewing_blind', x + 8, y - 4, 0), door = (id: number) => viewSpotInfo(s, e.id).find(v => v.via === id);
  const a = herd(s, 'okapi', x + 9, y - 7, 1)[0], tick = s.state.tick; a.exhibit = e.id;
  assert.ok(door(deck.id) && door(hut.id), 'both have a door that shows the exhibit');
  const far = herd(s, 'zebra', x + 5, y - 13.5, 1)[0], sees = () => sightings(s, deck.x + 1, deck.y + 1).some(v => v.animal === far);
  assert.ok(sees(), 'from the deck the far side can be seen');
  s.state.guests.push({ id: s.id(), name: 'G', members: [{ kind: 'adult', look: 1 }, { kind: 'child', look: 2 }], x: hut.x + 1, y: hut.y + 0.5, px: 0, py: 0, heading: 0, state: 'view', until: 1e6, goal: { type: 'exhibit', id: e.id, tile: at(s, hut.x, hut.y + 1) }, path: [], hunger: 90, thirst: 90, bladder: 90, energy: 90, mood: 80, learning: 0, money: 5, spent: 0, loves: [], seen: [], visited: [], thought: '', thoughtTone: 0, carry: 'none', arrived: 0 });
  const hidden = exposureOn(s, a).total;
  must(s, { type: 'setOpen', building: deck.id, open: false });
  assert.equal(sees(), false, 'the height is gone'); assert.equal(door(deck.id), undefined); assert.ok(door(hut.id), 'the other one is still open');
  must(s, { type: 'setOpen', building: hut.id, open: false });
  assert.equal(door(hut.id), undefined); assert.ok(exposureOn(s, a).total > hidden * 1.5, 'and so is the cover');
  for (const b of [deck, hut]) must(s, { type: 'setOpen', building: b.id, open: true });
  assert.ok(sees() && door(deck.id) && door(hut.id)); assert.equal(exposureOn(s, a).total, hidden); assert.equal(s.state.tick, tick);
});

test('guests are not said to see an exhibit from a deck that is shut, and nobody stays up there', () => {
  const s = field(), { x, y } = s.state.entrance, e = yard(s, x + 2, y - 16, 8, 8, 'moat', 'savanna');
  pave(s, x, y - 4, 6, 1); pave(s, x, y - 4, 1, 4);
  const deck = build(s, 'overlook_deck', x + 3, y - 6, 0); herd(s, 'zebra', x + 5, y - 12, 3);
  assert.ok(viewSpotInfo(s, e.id).every(v => v.via === deck.id), 'the deck is the only place to see it from'); assert.equal(viewing(s, e.id), 'ok');
  for (let i = 0; i < 900 && !s.state.guests.some(g => g.state === 'view' && g.visit?.via === deck.id); i++) s.step();
  assert.ok(s.state.guests.some(g => g.visit?.via === deck.id), 'somebody went up');
  must(s, { type: 'setOpen', building: deck.id, open: false }); assert.equal(viewing(s, e.id), 'none');
  const seen = readiness(s, e.id)!.rows.find(r => r.key === 'viewing')!; assert.match(seen.text, /^The lookout here is closed/); assert.equal(adviceOf(seen.tip!, false).cat, undefined, 'nothing to buy, only to open');
  s.step(); assert.ok(s.state.guests.every(g => g.visit?.via !== deck.id), 'they come down again');
  must(s, { type: 'setOpen', building: deck.id, open: true }); assert.equal(viewing(s, e.id), 'ok');
});

test('a closed lookout is only offered where opening it would show something, and stray path does not hide it', () => {
  const s = field(), { x, y } = s.state.entrance, e = yard(s, x + 2, y - 16, 8, 8, 'moat', 'savanna'), seen = () => row(s, e, 'viewing')!;
  pave(s, x, y - 4, 6, 1); pave(s, x, y - 4, 1, 4); herd(s, 'zebra', x + 5, y - 12, 3);
  const deck = build(s, 'overlook_deck', x + 3, y - 6, 0); must(s, { type: 'setOpen', building: deck.id, open: false });
  pave(s, x + 5, y - 17, 1, 1); assert.equal(viewing(s, e.id), 'cut', 'one tile on the far side, joined to nothing');
  assert.match(seen().text, /^The lookout here is closed/); must(s, { type: 'setOpen', building: deck.id, open: true }); assert.equal(seen().done, true, 'and opening it is the cure');
  // Through wooden slats there is nothing to see from up there either.
  must(s, { type: 'setOpen', building: deck.id, open: false }); must(s, { type: 'barrier', edges: rim(s, x + 2, y - 16, 8, 8), barrier: 'stockade' });
  assert.equal(seen().done, false); assert.doesNotMatch(seen().text, /lookout/); must(s, { type: 'setOpen', building: deck.id, open: true }); assert.match(seen().text, /^Guests can walk up, but the fence blocks the view/);
});

/* ------------------------------------------------------------------ whom it is for */
test('whom an exhibit is for is saved with it, and nonsense in a save is dropped quietly', () => {
  const s = field(), e = yard(s, 10, 10, 6, 6, 'split_rail'), before = written(s);
  assert.equal(s.preview({ type: 'planFor', exhibit: e.id, species: 'zebra' }).ok, true); assert.equal(written(s), before, 'asking changes nothing');
  must(s, { type: 'planFor', exhibit: e.id, species: 'zebra' }); const text = saveSim(s), back = loadSim(text);
  assert.equal(planOf(back, e.id), 'zebra'); assert.equal(saveSim(back), text); assert.deepEqual(readiness(back, e.id, planOf(back, e.id))!.species, ['zebra']);
  for (const odd of ['"missing_species_for_test"', '"constructor"', '42', 'null', '{}']) { const bad = text.replace('"zebra"', odd); assert.notEqual(bad, text); const l = loadSim(bad); assert.equal(planOf(l, e.id), undefined, odd); assert.equal(l.state.exhibits.length, 1); }
  assert.equal(planOf(loadSim(before), e.id), undefined, 'an old save knows of no plan'); assert.equal(saveSim(loadSim(before)), before);
  for (const species of ['missing_species_for_test', 'constructor'] as unknown as SpeciesId[]) assert.equal(s.apply({ type: 'planFor', exhibit: e.id, species }).ok, false);
  assert.equal(s.apply({ type: 'planFor', exhibit: 999, species: 'lion' }).ok, false); assert.equal(planOf(s, e.id), 'zebra');
  must(s, { type: 'planFor', exhibit: e.id, species: null }); assert.equal(written(s), before, 'and taken back it leaves no trace');
});

test('undoing a fence removal hours later gives the empty exhibit back with its plan', () => {
  for (const ticks of [0, 40]) {
    const s = field(), e = yard(s, 10, 10, 8, 8, 'split_rail'), other = yard(s, 18, 10, 8, 8, 'split_rail'), V = s.state.world.w * (s.state.world.h + 1), wall = Array.from({ length: 8 }, (_, k) => V + (10 + k) * (s.state.world.w + 1) + 18);
    must(s, { type: 'planFor', exhibit: e.id, species: 'zebra' }); herd(s, 'capybara', 21, 13, 2); must(s, { type: 'barrier', edges: wall, barrier: null }); assert.equal(s.state.exhibits.length, 1);
    for (let i = 0; i < ticks; i++) s.step();
    if (ticks) assert.equal(planOf(s, e.id), undefined, 'others live there now'); assert.ok(s.undo().ok);
    const homes = s.state.exhibits.map(x => [planOf(s, x.id), s.d.animalsIn(x.id).length]); assert.equal(homes.length, 2); assert.deepEqual(homes.find(h => !h[1]), ['zebra', 0], `after ${ticks} ticks`); assert.ok(homes.some(h => h[1] === 2 && !h[0])); assert.ok(s.d.byId.exhibit(other.id));
  }
});

test('making a plan is not an undo step and does not get in the way of one', () => {
  const s = field(), clean = written(s), e = yard(s, 10, 10, 6, 6, 'split_rail'), fence = written(s), money = s.state.money, trees = s.state.props.length;
  must(s, { type: 'prop', items: [{ def: 'acacia', x: 12.5, y: 12.5 }] }); must(s, { type: 'planFor', exhibit: e.id, species: 'zebra' });
  assert.ok(s.undo().ok); assert.equal(s.state.props.length, trees, 'the tree goes'); assert.equal(planOf(s, e.id), 'zebra', 'the plan stays'); assert.equal(s.state.money, money);
  must(s, { type: 'planFor', exhibit: e.id, species: null }); assert.equal(written(s), fence, 'exactly as it was');
  must(s, { type: 'planFor', exhibit: e.id, species: 'lion' }); assert.ok(s.undo().ok); assert.equal(written(s), clean);
  // The next exhibit may get the number of the one that is gone. It does not get its plan.
  const next = yard(s, 25, 10, 6, 6, 'split_rail'); assert.equal(next.id, e.id); assert.equal(planOf(s, next.id), undefined);
});

test('a plan shares the life of its exhibit: taken down, put back, fallen in and mended, split and joined', () => {
  const s = field(), e = yard(s, 10, 10, 12, 6, 'split_rail'), all = rim(s, 10, 10, 12, 6); must(s, { type: 'planFor', exhibit: e.id, species: 'zebra' });
  must(s, { type: 'barrier', edges: all, barrier: null }); assert.equal(planOf(s, e.id), undefined); assert.ok(s.undo().ok); assert.equal(planOf(s, e.id), 'zebra');
  must(s, { type: 'barrier', edges: [all[0]], barrier: null }); assert.equal(s.state.exhibits.length, 0); s.step();
  const loaded = loadSim(saveSim(s)); for (const z of [s, loaded]) { must(z, { type: 'barrier', edges: [all[0]], barrier: 'split_rail' }); assert.equal(planOf(z, e.id), 'zebra', 'closed again it is the same exhibit'); }
  const wall = Array.from({ length: 6 }, (_, k) => s.state.world.w * (s.state.world.h + 1) + (10 + k) * (s.state.world.w + 1) + 18);
  must(s, { type: 'barrier', edges: wall, barrier: 'split_rail' }); const other = s.state.exhibits.find(x => x.id !== e.id)!;
  assert.deepEqual([planOf(s, e.id), planOf(s, other.id)], ['zebra', undefined], 'the larger part is the old exhibit, the other is new');
  must(s, { type: 'planFor', exhibit: other.id, species: 'lion' }); must(s, { type: 'barrier', edges: wall, barrier: null }); assert.deepEqual(s.state.exhibits.map(x => planOf(s, x.id)), ['zebra']);
});

test('building a habitat says whom it is for, a plan that came true stays and one that did not goes', () => {
  const s = field({ size: [96, 96] }), { x, y } = s.state.entrance, habitat = () => { must(s, { type: 'habitat', species: 'zebra', x, y: y - 25, style: 'natural', variation: 0 }); return s.state.exhibits.at(-1)!; };
  const e = habitat(); assert.equal(planOf(s, e.id), 'zebra'); assert.ok(s.undo().ok); assert.equal(s.state.exhibits.length, 0); assert.equal(habitat().id, e.id); assert.equal(planOf(s, e.id), 'zebra');
  const spot = e.tiles.find(t => s.preview({ type: 'buyAnimal', species: 'zebra', sex: 'f', x: t % 96 + 0.5, y: Math.floor(t / 96) + 0.5 }).ok)!, p = [spot % 96 + 0.5, Math.floor(spot / 96) + 0.5] as const;
  const zebra = adopt(s, 'zebra', ...p); assert.equal(planOf(s, e.id), 'zebra'); assert.deepEqual([readiness(s, e.id, 'zebra')!.planned, s.apply({ type: 'planFor', exhibit: e.id, species: 'lion' }).ok], [false, false]);
  must(s, { type: 'transferAnimal', id: zebra.id }); assert.deepEqual(readiness(s, e.id, planOf(s, e.id))!.species, ['zebra'], 'still a home for zebras');
  const lion = adopt(s, 'lion', ...p); assert.equal(planOf(s, e.id), undefined); must(s, { type: 'transferAnimal', id: lion.id }); assert.equal(planOf(s, e.id), undefined, 'and now the list asks again');
});

test('the same seed and the same commands, plans among them, give the same zoo', () => {
  const play = (through: boolean) => {
    let s = field({ size: [96, 96] }); const { x, y } = s.state.entrance, w = 96;
    must(s, { type: 'habitat', species: 'zebra', x, y: y - 25, style: 'natural', variation: 1 }); const e = yard(s, x + 12, y - 12, 6, 6, 'split_rail'); must(s, { type: 'planFor', exhibit: e.id, species: 'okapi' });
    for (let i = 0; i < 60; i++) s.step(); if (through) s = loadSim(saveSim(s));
    must(s, { type: 'planFor', exhibit: e.id, species: 'zebra' }); must(s, { type: 'prop', items: [{ def: 'acacia', x: x + 14.5, y: y - 9.5 }] });
    for (const t of s.state.exhibits[0].tiles) if (s.apply({ type: 'buyAnimal', species: 'zebra', sex: 'm', x: t % w + 0.5, y: Math.floor(t / w) + 0.5 }).ok) break;
    for (let i = 0; i < 400; i++) s.step(); return written(s);
  };
  const once = play(false); assert.equal(play(false), once); assert.equal(play(true), once, 'a save in the middle makes no difference');
});

/* ------------------------------------------------------------------ the layout */
const pond = (s: Sim, x: number, y: number, w: number, h: number) => must(s, { type: 'terrain', tiles: box(s, x, y, w, h), terrain: 'fresh' });
const keys = (s: Sim, e: Exhibit) => layout(s, e.id).map(f => f.key);
test('a pond right across an exhibit is told for those who cannot swim, with the tiles they wade over', () => {
  const s = field(), e = yard(s, 10, 10, 10, 6, 'moat', 'savanna'); must(s, { type: 'planFor', exhibit: e.id, species: 'zebra' });
  assert.deepEqual(layout(s, e.id), []); pond(s, 14, 10, 2, 5); assert.deepEqual(layout(s, e.id), [], 'there is a dry way round');
  const before = written(s); pond(s, 14, 15, 2, 1); const [f] = layout(s, e.id);
  assert.equal(f.text, 'The pond cuts this exhibit in two. Animals have to wade across here. Leave a dry way around it.');
  assert.ok(f.tiles.length > 1 && f.tiles.every(t => groundOf(s).over[t] === 1 && s.d.exhibitAt[t] === e.id)); assert.ok(walkTo(s, at(s, 10, 12), at(s, 19, 12), maskFor(SPECIES.zebra, false)) < Infinity, 'nobody is stuck');
  assert.equal(layout(s, e.id), layout(s, e.id), 'worked out once'); assert.notEqual(written(s), before); const now = written(s); layout(s, e.id); assert.equal(written(s), now, 'reading it changes nothing');
  must(s, { type: 'planFor', exhibit: e.id, species: 'hippo' }); assert.deepEqual(keys(s, e), [], 'a hippo swims'); must(s, { type: 'planFor', exhibit: e.id, species: null }); assert.deepEqual(keys(s, e), [], 'and with nobody named, some animals would');
  herd(s, 'zebra', 11, 12, 1); assert.deepEqual(keys(s, e), ['cut']); assert.ok(s.undo().ok); assert.deepEqual(keys(s, e), []);
});

test('rocks across a corner, and a nook that nobody misses', () => {
  const s = field(), e = yard(s, 10, 10, 10, 8, 'moat', 'savanna'); must(s, { type: 'planFor', exhibit: e.id, species: 'zebra' });
  const rocks = (l: [number, number][]) => must(s, { type: 'prop', items: l.map(([x, y]) => ({ def: 'sandstone_slab', x: x + 0.5, y: y + 0.5 })) });
  rocks([[10, 11], [11, 10]]); assert.equal(groundOf(s).over.some((v, t) => v && s.d.exhibitAt[t] === e.id), true); assert.deepEqual(keys(s, e), [], 'one tile behind two rocks');
  rocks([[19, 13], [18, 13], [17, 12], [16, 11], [16, 10]]); const [f] = layout(s, e.id);
  assert.equal(f.text, 'Big rocks close off a corner of this exhibit. Animals have to scramble over a rock here. Take it away to open the way.'); assert.equal(f.tiles.length, 1); assert.ok([at(s, 19, 13), at(s, 18, 13), at(s, 17, 12), at(s, 16, 11), at(s, 16, 10)].includes(f.tiles[0]));
});

test('a shelter with its front against a fence, and one that another shuts in', () => {
  const s = field(), e = yard(s, 10, 10, 10, 10, 'moat', 'savanna'); must(s, { type: 'planFor', exhibit: e.id, species: 'zebra' });
  const good = build(s, 'lean_to', 12, 12, 0); assert.deepEqual(keys(s, e), []); must(s, { type: 'removeBuilding', id: good.id });
  const back = build(s, 'lean_to', 12, 10, 2), [f] = layout(s, e.id); assert.match(f.text, /^The front of the .* is up against a fence, so animals squeeze in at the side\. /); assert.deepEqual(f.tiles, buildingTiles(s.state.world, back)); must(s, { type: 'removeBuilding', id: back.id });
  const front = build(s, 'lean_to', 12, 12, 0), [, fd] = [0, buildingTiles(s.state.world, front).length / 2]; build(s, 'lean_to', 12, 12 + fd, 0);
  const [g] = layout(s, e.id); assert.match(g.text, /up against another building, and animals cannot get in\./); assert.deepEqual(g.tiles, buildingTiles(s.state.world, front)); assert.equal(walkTo(s, at(s, 10, 10), g.tiles[0], maskFor(SPECIES.zebra, false)), Infinity);
  must(s, { type: 'planFor', exhibit: e.id, species: 'elephant' }); assert.deepEqual(keys(s, e), [], 'an elephant would not go in there anyway');
});

test('little ground left to walk on, and no corner to itself for a shy animal', () => {
  const s = field(), { x, y } = s.state.entrance, e = yard(s, x + 2, y - 8, 6, 6, 'moat', 'savanna'), plan = (species: SpeciesId) => must(s, { type: 'planFor', exhibit: e.id, species });
  plan('zebra'); pond(s, x + 3, y - 7, 4, 4); pond(s, x + 3, y - 3, 3, 1); const [f] = layout(s, e.id); assert.equal(f.text, 'Only 17 of 36 tiles are free to walk on. Water takes up the rest. Clear some of it.'); assert.equal(f.tiles.length, 19);
  plan('hippo'); assert.deepEqual(keys(s, e), []); assert.ok(s.undo().ok && s.undo().ok);
  plan('okapi'); assert.deepEqual(keys(s, e), [], 'no path, no guests'); pave(s, x + 1, y - 9, 8, 1); pave(s, x + 1, y - 2, 8, 1); pave(s, x + 1, y - 9, 1, 8); pave(s, x + 8, y - 9, 1, 8); assert.deepEqual(keys(s, e), [], 'nor from a path that is not joined to the gate'); pave(s, x, y - 2, 1, 3);
  const [q] = layout(s, e.id); assert.equal(q.key, 'quiet'); assert.match(q.text, /^Okapis are shy, /); assert.ok(q.tiles.length && q.tiles.every(t => s.d.exhibitAt[t] === e.id));
  plan('zebra'); assert.deepEqual(keys(s, e), [], 'a zebra does not mind'); plan('okapi');
  must(s, { type: 'barrier', edges: rim(s, x + 2, y - 8, 6, 6), barrier: 'stone_wall' }); assert.deepEqual(keys(s, e), [], 'nobody presses through a wall');
});

test('nobody is said to crowd a shy animal from a path no guest can reach', () => {
  const s = field(), { x, y } = s.state.entrance, e = yard(s, x + 2, y - 10, 5, 5, 'moat', 'savanna'); must(s, { type: 'planFor', exhibit: e.id, species: 'okapi' });
  pave(s, x + 1, y - 11, 7, 1); pave(s, x + 1, y - 5, 7, 1); pave(s, x + 1, y - 11, 1, 7); pave(s, x + 7, y - 11, 1, 7);
  assert.equal(viewing(s, e.id), 'cut'); assert.deepEqual(keys(s, e), []);
  pave(s, x, y - 5, 1, 6); assert.equal(viewing(s, e.id), 'ok'); assert.deepEqual(keys(s, e), ['quiet'], 'joined to the gate it is true');
});

test('a tank has nothing across its way, and the parks that come with the game are told only what is so', () => {
  const s = field(), tank = yard(s, 10, 10, 8, 8, 'tank_glass'); must(s, { type: 'planFor', exhibit: tank.id, species: 'dolphin' }); assert.ok(tank.tank); assert.deepEqual(layout(s, tank.id), []);
  const parks = ['coast', 'shores', 'canopy', 'lakeside', 'atlas-gardens', 'willow'].map(f => loadSim(inflateRawSync(Buffer.from(readFileSync(`src/content/${f}.zoo.txt`, 'utf8').replace(/\s+/g, '').slice(4), 'base64')).toString('utf8'))); parks.push(createSim(creativeZoo()));
  let n = 0, found = 0;
  for (const z of parks) for (const e of z.state.exhibits) {
    n++; for (const f of layout(z, e.id)) {
      found++; assert.ok(!e.tank); assert.match(f.text, /^[A-Z][^—]*\.$/); assert.ok(f.tiles.length && f.tiles.every(t => z.d.exhibitAt[t] === e.id));
      if (/cannot get in/.test(f.text)) for (const a of z.d.animalsIn(e.id)) assert.equal(walkTo(z, at(z, Math.floor(a.x), Math.floor(a.y)), f.tiles[0], maskFor(SPECIES[a.species], false)), Infinity, `${e.name}: ${f.text}`);
      if (f.key === 'cut') assert.ok(f.tiles.every(t => groundOf(z).over[t] === 1));
    }
  }
  assert.ok(n > 100 && found <= 6, `${found} findings in ${n} exhibits`);
});
