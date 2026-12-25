// The tools and panels at work: which way a place turns itself, what Alt + click copies, ground that is lit up, and the colors of a layer in a paused zoo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { land, fence, ok } from './core-util.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { idx } from '../src/core/grid.ts';
import { Marks } from '../src/render/view-marks.ts';
import { layout } from '../src/sim/layout.ts';
import { PLACES } from '../src/content/index.ts';
import { LANDSCAPES } from '../src/content/wilds.ts';
import { takes } from '../src/ui/boxes.ts';
import { TABS } from '../src/ui/catalogue.ts';
import { Inspector } from '../src/ui/inspect.ts';
import { daySoFar } from '../src/ui/guest-day.ts';
import { Binds, h } from '../src/ui/dom.ts';
import type { Ghost, PlaceId, Rot, Sim } from '../src/core/types.ts';

function field(): Sim {
  const s = land({ size: [48, 48] }), w = s.state.world, e = s.state.entrance; w.heights.fill(2);
  if (!w.path[idx(w, e.x, e.y)]) ok(s, { type: 'path', tiles: [idx(w, e.x, e.y)], path: 'concrete' });
  return s;
}
const pave = (s: Sim, x: number, y: number, w: number, d: number) => { const tiles: number[] = []; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) tiles.push(idx(s.state.world, x + i, y + j)); ok(s, { type: 'path', tiles, path: 'brick' }); return tiles; };

test('a viewing place keeps its open side to the animals, and says so when a path or nothing at all is there', () => withPage(() => {
  const s = field(); fence(s, 18, 22, 10, 8);                  // the north side of the exhibit is the line y = 22
  const strip = pave(s, 21, 19, 3, 2), d = desk(s), { tools } = d;
  tools.set({ kind: 'place', id: 'savanna_bay' });
  // The player's path comes up to one tile from the fence. Facing the animals, beds would lie over it. Turned round, everything fits and the benches look at trees.
  assert.ok(s.preview({ type: 'place', place: 'savanna_bay', x: 19, y: 19, rot: 2 }).ok);
  d.point(22.5, 20.5); assert.equal(tools.opts.rot, 0); assert.match(tools.readout.bad, /path in the way/);
  const g = d.ghost() as Extract<Ghost, { kind: 'habitat' }>; assert.equal(g.ok, false); assert.ok(g.bad!.length && g.bad!.every(t => strip.includes(t)), 'and marks the path');
  // With the path gone it faces the same way, and there is nothing to add but how to get in.
  ok(s, { type: 'path', tiles: strip, path: null }); d.point(22.6, 20.5); assert.equal(tools.opts.rot, 0); assert.ok(tools.readout.ready); assert.doesNotMatch(tools.readout.warn, /in view/);
  // Turned away by hand, and out in the open, it says what is missing, and what else there is to say.
  tools.rotate(1); tools.rotate(1); d.point(22.7, 20.5); assert.equal(tools.opts.rot, 2); assert.ok(tools.readout.ready); assert.match(tools.readout.warn, /Join its path.*There is no exhibit in view/);
  tools.set(null); tools.set({ kind: 'place', id: 'savanna_bay' }); d.point(22.5, 8.5); assert.match(tools.readout.warn, /no exhibit in view/);
  // An overlook has a pond of its own, and a picnic is not about the view.
  for (const id of ['wetland_overlook', 'picnic_nook'] as const) { tools.set({ kind: 'place', id }); d.point(22.5, 8.5); assert.ok(tools.readout.ready, id); assert.doesNotMatch(tools.readout.warn, /in view/, id); }
}));
test('of two ways round that are as good, a place takes the one with its tall trees behind', () => withPage(() => {
  const s = field(), d = desk(s), { tools } = d;
  for (const id of Object.keys(PLACES) as PlaceId[]) for (const rot of [0, 1, 2, 3] as Rot[]) {
    tools.set({ kind: 'place', id }); tools.opts.rot = rot; d.point(22.5, 12.5);
    assert.ok(tools.opts.rot < 2, `${id} left turned ${rot} by the one before it`); assert.equal(tools.opts.rot, rot < 2 ? rot : 0, `${id} turned ${rot}`);
  }
  // A path still counts for more than the trees, and the player's own word for more than either.
  const e = s.state.entrance; pave(s, 26, 3, 1, e.y - 2); pave(s, 26, e.y, Math.abs(e.x - 26) + 1, 1);
  tools.set({ kind: 'place', id: 'cafe_courtyard' }); tools.opts.rot = 0; d.point(29.5 - 0.5, 15.5); const by = tools.opts.rot; assert.equal(by, 1, 'its way in meets the path on its west side');
  tools.rotate(1); d.point(29.1, 15.5); assert.equal(tools.opts.rot, 2);
}));

test('Alt + click takes up one plant like that one, whatever was being planted before', () => withPage(() => {
  const s = field(); ok(s, { type: 'prop', items: [{ def: 'oak', x: 20.5, y: 20.5, rot: 0.29, scale: 1.09 }] });
  const d = desk(s), { tools } = d, garden = { name: 'Oak woodland', ids: ['oak', 'birch'], density: 'natural', width: 5 } as never;
  for (const had of [{ scatter: true, mix: true, garden }, { scatter: true, mix: true, garden: undefined }, { scatter: true, mix: false, garden: undefined }]) {
    tools.set({ kind: 'prop', id: 'oak' }); tools.setOpts(had); const e = d.point(20.5, 20.5); d.world.fire('pointerdown', { ...e, altKey: true });
    const { scatter, mix, garden: left, plantRot, plantScale } = tools.opts; assert.deepEqual([scatter, mix, left, plantRot, plantScale], [false, false, undefined, 0.29, 1.09]);
    d.point(24.5, 24.5); const g = d.ghost() as Extract<Ghost, { kind: 'prop' }>; assert.deepEqual(g.items.map(i => [i.def, i.rot, i.scale]), [['oak', 0.29, 1.09]]);
  }
}));

test('ground lit up by Show me goes dark with the page that explains it', () => withPage(() => {
  const s = field(); fence(s, 14, 14, 8, 7); const id = s.state.exhibits[0].id, w = s.state.world;
  const pond: number[] = []; for (let y = 14; y < 21; y++) pond.push(idx(w, 17, y), idx(w, 18, y)); ok(s, { type: 'terrain', tiles: pond, terrain: 'fresh' }); ok(s, { type: 'planFor', exhibit: id, species: 'zebra' });
  assert.ok(layout(s, id).length, 'the pond cuts the exhibit in two');
  const { app, tools } = desk(s), panel = new Inspector(app), el = panel.el as unknown as Fake; panel.open({ type: 'exhibit', id }, 'good');
  const show = () => el.all('spot').flatMap(r => r.all('btn'))[0], tab = (n: number) => el.all('tab')[n];
  show().fire('click'); assert.ok(tools.marked.length);
  const good = el.all('tab').findIndex(t => t.getAttribute('aria-selected') === 'true'); tab(good === 0 ? 1 : 0).fire('click'); assert.deepEqual(tools.marked, []);
  tab(good).fire('click'); show().fire('click'); assert.ok(tools.marked.length, 'and can be shown again');
}));

test('what a party did is told in order, without a date', () => withPage(() => {
  const s = field(), e = (fence(s, 14, 14, 8, 7), s.state.exhibits[0]); e.name = 'Giraffe Exhibit';
  const day = [['saw', 100, e.id, 'giraffe', 1, ''], ['bench', 9000, 0, '', 1, '']], { app } = desk(s), b = new Binds(), el = h('div', null, daySoFar(app, b, () => ({ visit: { day } }) as never)) as unknown as Fake;
  assert.deepEqual(el.all('day-i').map(l => l.textContent), ['Saw giraffesGiraffe Exhibit', 'Sat down for a rest']);
}));

test('the hint over the terrain shelf names the kinds of country Mix landscape can paint', () => {
  const hint = TABS.find(t => t.id === 'ground')!.hint.toLowerCase();
  for (const kind of ['savanna', 'woodland', 'rainforest', 'desert', 'swamp', 'tundra']) { assert.ok(hint.includes(kind), kind); assert.ok(LANDSCAPES.some(l => l.name.toLowerCase().includes(kind)), kind); }
});

test('a panel uncovers what it has just covered, and fetches nobody back from elsewhere', () => {
  const desk = { l: 170, t: 0, r: 1140, b: 850 }, open = { ...desk, l: 440 }, phone = { l: 0, t: 86, r: 390, b: 420 }, sheet = { ...phone, b: 330 };
  assert.ok(takes(desk, open, { x: 300, y: 400 })); assert.ok(takes(desk, open, { x: 700, y: 400 }), 'in view: uncover looks whether it is clear of the panel');
  assert.ok(!takes(desk, open, { x: -900, y: 400 })); assert.ok(!takes(desk, open, { x: 1300, y: 400 }), 'under a panel already'); assert.ok(!takes(open, open, { x: 445, y: 400 }), 'from one tab to the next');
  assert.ok(takes(phone, sheet, { x: 200, y: 400 }));
});

test('a layer shows an edit in the first picture after it, though the zoo stands still', () => {
  const s = field(), w = s.state.world, e = s.state.entrance, over = new Uint8Array(w.w * w.h * 4), stub = {} as never;
  fence(s, e.x + 1, e.y - 12, 8, 7); const path = pave(s, e.x, e.y - 12, 1, 12);
  const marks = new Marks(new THREE.Group(), { over, u: { uOverOn: { value: 0 }, uOver: { value: { needsUpdate: false } } } } as never, stub, stub, stub), frame = () => marks.frame(s, 1, 0, 1 / 60, 20), lit = () => path.filter(t => over[t * 4 + 3]).length;
  marks.setOverlay('views'); frame(); const all = lit(); assert.ok(all > 5);
  ok(s, { type: 'path', tiles: path, path: null }); frame(); assert.equal(lit(), 0); s.undo(); frame(); assert.equal(lit(), all);
});
