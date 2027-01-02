import test from 'node:test';
import assert from 'node:assert/strict';
import { BIG_MAPS, newDesign, validGround, isGate } from '../src/content/zoo-design.ts';
import { hEdge, vEdge } from '../src/core/grid.ts';
import { MAX_SIDE } from '../src/core/types.ts';
import { expandZoo, expansionOffset, expansionSizes } from '../src/sim/expand.ts';
import type { ExitIssue } from '../src/sim/guest-feedback.ts';
import { MAX_STEP } from '../src/sim/world.ts';
import { editOpening, playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { connected, entranceTile, pathDistance } from '../src/sim/paths.ts';
import { designFile, readDesignFile } from '../src/ui/design-file.ts';
import { openStore } from '../src/saves.ts';
import { field, must, pave, smallZoo } from './fixture-people.ts';

test('a fully painted 256 square, camera and entrances survive design, building and opening files', () => {
  assert.equal(MAX_SIDE, 256);
  const d = newDesign();
  d.size = MAX_SIDE;
  d.patches = {};
  for (let i = 0; i < d.size ** 2; i++) if (validGround(d.size, i) && !isGate(d.size, i)) {
    d.marks[i] = 'foothills';
    d.patches[i] = 'rainforest';
  }
  const copy = readDesignFile(designFile(d))!;
  assert.equal(copy.size, d.size);
  assert.deepEqual(copy.patches, d.patches);
  assert.deepEqual(copy.marks, d.marks);
  for (const size of BIG_MAPS) {
    const plan = createSim(customGame({ ...newDesign(), size, terrain: 'plain', trees: 0, hills: 0, water: 0 }, true));
    const openingView = { x: size - 7.5, y: size - 12, span: 16, rot: 2 as const };
    setOpeningRules(plan, { ...plan.state.design!, openingView });
    const park = loadSim(saveSim(playOpening(plan)));
    assert.deepEqual(park.state.openingView, openingView);
    assert.equal(park.state.world.w, size);
    assert.ok(connected(park, entranceTile(park)));
    assert.equal(editOpening(park).state.design?.size, size);
  }
});

test('expansion moves both fence axes, paths, bent tracks and high tile addresses without flattening the old park', () => {
  const s = field({ freeBuild: true }), before = s.state.world;
  const { x, y } = s.state.entrance, near = (y - 6) * before.w + x, far = near - 12 * before.w;
  pave(s, x, y - 6, 1, 6);
  must(s, { type: 'transport', plan: { kind: 'monorail', name: 'Glen', color: 'pine', open: true,
    stops: [{ name: 'Gate', tile: near, bend: 1 }, { name: 'Pond', tile: far }] } });
  must(s, { type: 'barrier', barrier: 'stone_wall', edges: [hEdge(before, 18, 37), vEdge(before, 18, 37)] });
  must(s, { type: 'path', path: 'gravel', edging: 'timber', tiles: [near + 1] });
  const price = s.state.money, distance = pathDistance(s, entranceTile(s), far);
  const original = saveSim(s);
  const big = expandZoo(s, 256), w = big.state.world;
  assert.equal(saveSim(s), original);
  assert.equal(big.state.money, price);
  assert.deepEqual(big.state.entrance, { x: 128, y: 253 });
  const moved = (t: number) => (Math.floor(t / before.w) + 200) * w.w + t % before.w + 100;
  assert.ok(moved(near) > 32767);
  assert.deepEqual(big.state.transport![0].stops.map(stop => stop.tile), [moved(near), moved(far)]);
  assert.equal(big.state.transport![0].stops[0].bend, 1);
  assert.equal(pathDistance(big, entranceTile(big), moved(far)), distance);
  assert.equal(w.edging![moved(near + 1)], before.edging![near + 1]);
  assert.ok(w.barrier[hEdge(w, 118, 237)]);
  assert.ok(w.barrier[vEdge(w, 118, 237)] > 0 && vEdge(w, 118, 237) > 65535);
  for (let y = 0; y <= w.h; y++) for (let x = 0; x <= w.w; x++) {
    const v = x + y * (w.w + 1);
    if (x) assert.ok(Math.abs(w.heights[v] - w.heights[v - 1]) <= MAX_STEP);
    if (y) assert.ok(Math.abs(w.heights[v] - w.heights[v - w.w - 1]) <= MAX_STEP);
    if (x >= 100 && x <= 156 && y >= 200)
      assert.equal(w.heights[v], before.heights[(y - 200) * 57 + x - 100]);
  }
  assert.deepEqual(expansionSizes(big.state), []);
  assert.throws(() => expandZoo(s, 40), /larger/);
  assert.throws(() => expandZoo(s, 512), /larger/);
  assert.throws(() => expandZoo(s, 160, 'bad' as never), /landscape/);
});

test('an occupied park keeps its own residents, visits, field staff and editable opening when it gains a forest', async () => {
  const { default: bay } = await import('../src/content/redwood-bay.zoo.txt');
  const s = loadSim(await openStore().unpack(bay));
  for (let n = 0; n < 400 && (!s.state.staff.some(p => p.dive) || !s.state.guests.length); n++) s.step();
  const before = s.state, text = saveSim(s);
  const big = expandZoo(s, 192, 'redwoods'), st = big.state;
  assert.equal(saveSim(s), text);
  assert.deepEqual(st.counters, before.counters);
  assert.deepEqual(st.ledger, before.ledger);
  assert.equal(st.tick, before.tick);
  assert.ok(st.props.some(p => p.wild && p.def === 'coast_redwood'));
  assert.ok(st.props.filter(p => p.wild).every(p => p.x < 48 || p.x >= 144 || p.y < 96));
  assert.ok(st.guests.length);
  assert.equal(st.guests.length, before.guests.length);
  const move = (t: number) => (96 + Math.floor(t / 96)) * 192 + t % 96 + 48;
  for (const a of before.animals) {
    const b = big.d.byId.animal(a.id)!;
    assert.deepEqual([b.x, b.y, b.tx, b.ty, b.exhibit, b.plan], [a.x + 48, a.y + 96, a.tx + 48, a.ty + 96, a.exhibit, a.plan]);
  }
  for (const [i, g] of before.guests.entries()) assert.deepEqual(st.guests[i].path, g.path.map(move));
  const diver = before.staff.find(p => p.dive)!;
  assert.ok(diver?.dive);
  assert.deepEqual(st.staff.find(p => p.id === diver.id)?.dive?.tiles, diver.dive.tiles.map(move));
  const restored = loadSim(saveSim(big)), opening = editOpening(restored);
  assert.equal(opening.state.world.w, 192);
  assert.equal(opening.state.tick, 0);
  assert.equal(opening.state.exhibits.length, st.exhibits.length);
  for (let n = 0; n < 160; n++) restored.step();
  assert.equal(restored.state.counters.escapes + restored.state.counters.deaths, 0);
});

test('places in old letters and guest reports move with the land', () => {
  const s = smallZoo({ opts: { freeBuild: true } });
  for (let n = 0; n < 2000 && !s.state.guests.some(g => g.visit); n++) s.step();
  const g = s.state.guests.find(q => q.visit)!, { w } = s.state.world, t = 21 * w + 21;
  g.visit!.losses = [['hunger', 4, t, 0]];
  const row = (): ExitIssue => ['hunger', 2, 1, 8, t, 0], tally = { n: 2, mood: 90, angry: 1, learning: 0 };
  s.state.guestSurvey = { today: { ...tally }, month: { ...tally, issues: [row()] }, last: { ...tally, issues: [row()] } };
  (s.state.letters ??= []).push({ id: s.state.nextId++, kind: 'farm_sale', from: 'Ada', title: 'Hello', body: 'Hello.', sent: 0, expires: 1, yes: '', no: '', gain: '', state: 'lapsed', at: { x: 32.5, y: 47.5 } });
  const big = expandZoo(s, 96), st = big.state, { dx, dy } = expansionOffset(w, 96), to = (21 + dy) * 96 + 21 + dx;
  assert.equal(st.guests.find(q => q.id === g.id)!.visit!.losses![0][2], to);
  assert.equal(st.guestSurvey!.month.issues![0][4], to);
  assert.equal(st.guestSurvey!.last.issues![0][4], to);
  assert.deepEqual(st.letters!.at(-1)!.at, { x: 32.5 + dx, y: 47.5 + dy });
  const text = saveSim(big); assert.equal(saveSim(loadSim(text)), text);
});
