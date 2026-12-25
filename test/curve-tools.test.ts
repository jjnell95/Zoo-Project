// The Curve and Round tools, borders and brush shapes, driven the way a player drives them.
import test from 'node:test'; import assert from 'node:assert/strict';
import { desk, withPage } from './fixture-dom.ts';
import { land } from './core-util.ts';
import { EDGING_IDS, TERRAIN_IDS } from '../src/content/index.ts';

const joined = (w: number, tiles: number[]) => { const all = new Set(tiles), seen = new Set([tiles[0]]); for (const t of seen) for (const n of [t - 1, t + 1, t - w, t + w]) if (all.has(n)) seen.add(n); return seen.size === all.size; };
const drag = (d: ReturnType<typeof desk>, way: [number, number][]) => { d.world.fire('pointerdown', d.point(...way[0])); for (const p of way.slice(1)) d.point(...p); d.world.fire('pointerup', d.point(...way[way.length - 1])); };

test('a curve goes the way it is dragged, is laid with its border, and comes back out in one step', () => withPage(() => {
  const s = land(), w = s.state.world, d = desk(s), { tools } = d, y0 = 30, before = w.path.slice();
  tools.set({ kind: 'path', id: 'concrete' }); tools.setOpts({ pathMode: 'curve', pathWidth: 2, edging: 'hedge' }); assert.ok(tools.bends());
  drag(d, Array.from({ length: 21 }, (_, i): [number, number] => [20.5 + i, y0 + 0.5 - 6 * Math.sin((i / 20) * Math.PI)]));
  const laid = [...w.path.keys()].filter(t => w.path[t] && !before[t]), top = Math.min(...laid.map(t => Math.floor(t / w.w))); assert.ok(laid.length > 40, `${laid.length} tiles`); assert.ok(joined(w.w, laid)); assert.ok(top < y0 - 4 && top > y0 - 8, `up to ${top}`);
  assert.ok(laid.every(t => EDGING_IDS[w.edging![t] - 1] === 'hedge')); assert.ok(tools.undo()); assert.deepEqual(w.path, before); assert.ok(w.edging!.every(v => v === 0));
  // The preview says which line it will be, and R goes round the set bends.
  d.point(25.5, 25.5); const g = d.ghost(); assert.ok(g?.kind === 'tiles' && g.flow === 'concrete'); const seen: string[] = []; for (let i = 0; i < 4; i++) { tools.rotate(1); seen.push(tools.opts.bend); } assert.deepEqual(seen, ['left', 'right', 'ess', 'free']); tools.setOpts({ pathMode: 'line' }); assert.ok(!tools.bends());
}));
test('a brush shape is remembered, and used for strokes and boxes of ground', () => withPage(() => {
  const s = land(), w = s.state.world, d = desk(s), { tools } = d, code = TERRAIN_IDS.indexOf('sand'), sand = () => w.terrain.filter(v => v === code).length, had = sand();
  tools.set({ kind: 'terrain', id: 'sand' }); tools.setOpts({ brush: 5, brushSet: true, shape: 'round' }); assert.equal(d.app.prefs.brush, 'round');
  drag(d, [[30.5, 30.5]]); assert.equal(sand() - had, 21); assert.ok(tools.undo()); assert.equal(sand(), had);
  tools.setOpts({ brush: 'rect' }); drag(d, [[30.5, 30.5], [37.5, 35.5]]); const oval = sand() - had; assert.ok(oval > 28 && oval < 48, `${oval}`); assert.ok(tools.undo());
  tools.setOpts({ shape: 'square' }); drag(d, [[30.5, 30.5], [37.5, 35.5]]); assert.equal(sand() - had, 48);
}));
