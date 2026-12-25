// Laying paths by line, brush and plaza, the word about paths that lead nowhere, and smoothing rough ground.
import test from 'node:test'; import assert from 'node:assert/strict';
import { box, build, field, must, pave, rim } from './fixture-people.ts';
import { dice, hash } from './core-util.ts';
import { crossedTiles } from '../src/ui/geom.ts';
import { drawPath, pathGap, PATH_MODES } from '../src/ui/path-draw.ts';
import { itemOf, itemOfTool, TABS } from '../src/ui/catalogue.ts';
import { ICON_IDS } from '../src/ui/icons.ts';
import { connected, cutOff, pathRevision } from '../src/sim/paths.ts';
import { createSim, saveSim } from '../src/sim/sim.ts';
import { SANDBOX } from '../src/content/index.ts';
import { hEdge, idx } from '../src/core/grid.ts';
import { corners } from '../src/sim/world.ts';
import type { Command, Sim } from '../src/core/types.ts';

const D = { w: 20, h: 16 }, sorted = (l: readonly number[]) => [...l].sort((a, b) => a - b);
const stroke = (points: [number, number][], width = 1) => {
  const seen = new Set<number>(), at = points.map(([x, y]) => ({ x, y }));
  at.forEach((p, i) => { for (const q of crossedTiles(at[Math.max(0, i - 1)], p)) for (const t of drawPath(D, 'brush', width, q, null).tiles) seen.add(t); });
  return { from: at[0], seen, xFirst: true };
};

test('line, brush and plaza each cover what the drag asked for', () => {
  const to = { x: 6, y: 5 }, s = stroke([[2, 2], [2, 5], [6, 5]]);
  assert.deepEqual(PATH_MODES.map(m => m.v), ['line', 'curve', 'brush', 'plaza', 'round']);
  assert.equal(drawPath(D, 'line', 1, to, s).tiles.length, 8); assert.ok(drawPath(D, 'line', 1, to, s).tiles.includes(idx(D, 6, 2)));
  const b = drawPath(D, 'brush', 1, to, s); assert.deepEqual(sorted(b.tiles), sorted([...s.seen])); assert.ok(b.tiles.includes(idx(D, 2, 5))); assert.ok(!b.tiles.includes(idx(D, 6, 2)));
  const p = drawPath(D, 'plaza', 3, to, s); assert.equal(p.tiles.length, 20); assert.equal(p.note, '5 by 4 tiles');
  // Backwards, off the map, and before anything is pressed.
  assert.equal(drawPath(D, 'plaza', 1, { x: -4, y: 0 }, { ...s, from: { x: 1, y: 1 } }).note, '2 by 2 tiles');
  assert.deepEqual([drawPath(D, 'plaza', 3, to, null).tiles.length, drawPath(D, 'line', 3, to, null).tiles.length, drawPath(D, 'brush', 2, to, null).tiles.length], [1, 9, 4]);
});
test('the brush steps from side to side, so guests can walk a slanted stroke', () => {
  for (const b of [{ x: 9, y: 4 }, { x: 0, y: 9 }, { x: 3, y: 3 }, { x: 4, y: 0 }, { x: 4, y: 4 }]) {
    const a = { x: 4, y: 4 }, c = crossedTiles(a, b); assert.deepEqual(c[0], a); assert.deepEqual(c.at(-1), b);
    assert.equal(c.length, Math.abs(b.x - a.x) + Math.abs(b.y - a.y) + 1);
    for (let i = 1; i < c.length; i++) assert.equal(Math.abs(c[i].x - c[i - 1].x) + Math.abs(c[i].y - c[i - 1].y), 1);
  }
  const s = field(), w = s.state.world, { x, y } = s.state.entrance, tiles = crossedTiles({ x, y: y - 1 }, { x: x - 9, y: y - 14 }).map(p => idx(w, p.x, p.y));
  assert.equal(pathGap(s, tiles).warn, ''); must(s, { type: 'path', tiles, path: 'gravel' }); assert.ok(connected(s, tiles.at(-1)!));
});

test('a path that leads nowhere is pointed out, and never refused', () => {
  const s = field(), w = s.state.world, { x, y } = s.state.entrance, all = 'This path does not reach the front gate yet.', some = 'Part of this path does not reach the front gate yet.';
  const lone = box(s, x - 10, y - 10, 6, 1); assert.deepEqual(pathGap(s, lone), { cut: lone, warn: all }); assert.ok(s.preview({ type: 'path', tiles: lone, path: 'gravel' }).ok);
  pave(s, x, y - 10, 1, 10); assert.equal(pathGap(s, box(s, x, y - 14, 1, 8)).warn, '');       // over the old path and on
  assert.equal(pathGap(s, box(s, x, y - 10, 1, 10)).warn, '', 'over path that is there already');
  pave(s, x - 10, y - 10, 6, 1); assert.equal(pathGap(s, lone).warn, all);
  assert.equal(pathGap(s, box(s, x - 4, y - 10, 4, 1)).warn, '', 'joining the lonely path to the main one');
  assert.equal(pathGap(s, [idx(w, x - 11, y - 10)]).warn, all, 'the end of the lonely path');
  // Two ends, joined to the gate only through a lonely path that is there already.
  assert.equal(pathGap(s, [...box(s, x - 4, y - 10, 4, 1), idx(w, x - 11, y - 10)]).warn, '');
  // Refused in the middle: what lies past the gap is cut off.
  const run = box(s, x + 1, y - 5, 8, 1), gap = [run[3]], g = pathGap(s, run, gap); assert.deepEqual(g, { cut: run.slice(4), warn: some });
});
test('fences, buildings and benches count for a plan as they do for guests', () => {
  const s = field(), w = s.state.world, { x, y } = s.state.entrance; pave(s, x, y - 20, 1, 20);
  const run = box(s, x + 1, y - 8, 5, 1); assert.deepEqual(cutOff(s, run), []);
  must(s, { type: 'barrier', edges: rim(s, x + 3, y - 12, 1, 9).filter(e => !w.barrier[e]), barrier: 'split_rail' }); assert.deepEqual(cutOff(s, run), run.slice(2));
  build(s, 'bench', x, y - 15); assert.deepEqual(cutOff(s, box(s, x - 4, y - 15, 4, 1)), [], 'past a bench');
  build(s, 'restroom', x - 3, y - 6, 3); const under = box(s, x - 8, y - 6, 8, 1), solid = under.filter(t => s.d.buildingAt[t]); assert.ok(solid.length); assert.ok(solid.every(t => cutOff(s, under).includes(t)));
});
test('the plan says just what the walking rules say once it is built, and looking changes nothing', () => {
  let cut = 0, fine = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const s = field({ seed }), w = s.state.world, r = dice(seed * 101), X = () => 6 + r.int(38), Y = () => 6 + r.int(38), { x, y } = s.state.entrance;
    pave(s, x, y - 30, 1, 30);
    for (let i = 0; i < 14; i++) s.apply({ type: 'sculpt', op: r.of(['raise', 'lower'] as const), tiles: box(s, X(), Y(), 1 + r.int(4), 1 + r.int(4)) });
    for (let i = 0; i < 40; i++) {
      const across = r.next() < 0.5, n = 2 + r.int(16), tiles = [...new Set([...box(s, X(), Y(), across ? n : 1, across ? 1 : n), ...(i % 3 ? [] : box(s, X(), Y(), 3, 3))])], cmd: Command = { type: 'path', tiles, path: r.of(['gravel', 'concrete'] as const) };
      if (i % 4 === 1) s.apply({ type: 'barrier', edges: Array.from({ length: 6 }, (_, k) => hEdge(w, 6 + ((k + X()) % 38), Y())), barrier: 'split_rail' });
      if (i % 5 === 2) s.apply({ type: 'building', def: r.of(['bench', 'balloon_cart'] as const), x: X(), y: Y(), rot: 0 });
      const o = s.preview(cmd); if (!o.ok) continue;
      const before = hash(s), rev = pathRevision(s), g = pathGap(s, tiles, o.bad); assert.equal(hash(s), before); assert.equal(pathRevision(s), rev);
      must(s, cmd); const laid = tiles.filter(t => !o.bad?.includes(t));
      assert.deepEqual(sorted(g.cut), sorted(laid.filter(t => !connected(s, t))), `seed ${seed} stroke ${i}`); cut += g.cut.length; fine += laid.length - g.cut.length;
    }
  }
  assert.ok(cut > 200 && fine > 200, `${cut} cut off, ${fine} joined`);
});
test('looking at a plan does not bring the paths of the guests up to date', () => {
  // The count of changes to the network is something guests act on: a build and its undo between two of their looks must read the same with a preview in between.
  const run = (look: boolean) => { const s = field(), t = box(s, 10, 10, 3, 1), a = pathRevision(s); must(s, { type: 'path', tiles: t, path: 'gravel' }); if (look) cutOff(s, t); s.undo(); return pathRevision(s) - a; };
  assert.equal(run(true), run(false));
});

const level = (s: Sim, x: number, y: number) => s.state.world.heights[y * (s.state.world.w + 1) + x];
const steps = (s: Sim) => { const { w, h, heights } = s.state.world, W = w + 1; let top = 0; for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) { const v = y * W + x; if (x) top = Math.max(top, Math.abs(heights[v] - heights[v - 1])); if (y) top = Math.max(top, Math.abs(heights[v] - heights[v - W])); } return top; };
const smooth = (s: Sim, x: number, y: number, w: number, h: number): Command => ({ type: 'sculpt', op: 'smooth', tiles: box(s, x, y, w, h) });
test('smoothing eases a steep bank, for six dollars a corner a level', () => {
  const s = field(); for (let i = 0; i < 2; i++) must(s, { type: 'sculpt', op: 'raise', tiles: box(s, 20, 10, 8, 20) });
  const base = level(s, 10, 20); assert.deepEqual([18, 19, 20, 21, 22].map(x => level(s, x, 20) - base), [0, 0, 2, 2, 2]);
  const before = s.state.world.heights.slice(), cmd = smooth(s, 17, 17, 6, 6), p = s.preview(cmd); assert.deepEqual(s.state.world.heights, before);
  const o = must(s, cmd); assert.equal(o.cost, p.cost); assert.equal(o.cost, 6 * s.state.world.heights.reduce((n, l, i) => n + Math.abs(l - before[i]), 0)); assert.ok(o.cost > 0);
  const now = [17, 18, 19, 20, 21, 22].map(x => level(s, x, 20) - base); assert.ok(now.every((l, i) => !i || Math.abs(l - now[i - 1]) <= 1), now.join());
  assert.ok(s.undo().ok); assert.deepEqual(s.state.world.heights, before);
  const flat = s.apply(smooth(s, 5, 30, 3, 3)); assert.deepEqual([flat.ok, flat.cost, flat.reason, flat.bad], [false, 0, 'That is as smooth as it gets.', undefined]);
});
test('smoothing always comes to an end, and never leaves a step too steep', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const s = field({ seed }), w = s.state.world, r = dice(seed * 77), W = w.w + 1;
    const energy = () => { let e = 0; for (let y = 0; y <= w.h; y++) for (let x = 0; x <= w.w; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (x + dx >= 0 && x + dx <= w.w && y + dy <= w.h) e += (w.heights[y * W + x] - w.heights[(y + dy) * W + x + dx]) ** 2; return e; }; const edge = energy();   // the hills at the edge of the map stay as they are
    for (let k = 0; k < 50; k++) s.apply({ type: 'sculpt', op: r.of(['raise', 'raise', 'lower'] as const), tiles: box(s, 6 + r.int(24), 6 + r.int(24), 1 + r.int(5), 1 + r.int(5)) });
    if (seed % 3 === 0) build(s, 'restroom', 36, 36);
    const rough = energy(); let last = rough, n = 0;
    // Little strokes here and there first, then the whole of it again and again.
    for (; n < 60; n++) {
      const o = s.apply(n < 20 ? smooth(s, 5 + r.int(28), 5 + r.int(28), 1 + r.int(6), 1 + r.int(6)) : smooth(s, 4, 4, 40, 40)), e = energy();
      assert.ok(steps(s) <= 2); if (o.ok) assert.ok(e < last, `rougher after stroke ${n}`); else { assert.equal(e, last); assert.match(o.reason!, /^That is as smooth as it gets\./); if (n >= 20) break; }
      last = e;
    }
    assert.ok(n < 45, `seed ${seed} still moving earth`); assert.ok(last - edge < (rough - edge) / 2, `${rough - edge} to ${last - edge}`);
    const cash = s.state.money; s.apply(smooth(s, 4, 4, 40, 40)); assert.equal(s.state.money, cash);
  }
});
test('smoothing leaves the ground under buildings and water alone, and says what is in the way', () => {
  const s = field(); build(s, 'restroom', 20, 20); must(s, { type: 'terrain', terrain: 'fresh', tiles: box(s, 28, 20, 3, 3) });
  const b = s.state.buildings.find(q => q.def === 'restroom')!, under = [...s.d.buildingAt].flatMap((id, t) => id === b.id ? [t] : []), held = [...under, ...box(s, 28, 20, 3, 3)].flatMap(t => corners(s.state.world, t));
  for (const [x, y] of [[23, 18], [25, 22], [32, 21]]) for (let k = 0; k < 3; k++) s.apply({ type: 'sculpt', op: 'raise', tiles: box(s, x, y, 2, 2) });
  const was = held.map(v => s.state.world.heights[v]); let o = s.apply(smooth(s, 14, 14, 24, 14)); assert.ok(o.ok);
  while ((o = s.apply(smooth(s, 14, 14, 24, 14))).ok);
  assert.deepEqual(held.map(v => s.state.world.heights[v]), was);
  assert.match(s.apply({ type: 'sculpt', op: 'smooth', tiles: under }).reason!, /^The restroom is in the way\.$/);
  // On top of an even mound only the corners of the building itself stand proud.
  const t = field(), T = t.state.world, W = T.w + 1; build(t, 'restroom', 22, 22); const pad = [...t.d.buildingAt].flatMap((id, i) => id && i < 30 * T.w ? corners(T, i) : []).map(v => [v % W, (v / W) | 0]);
  for (let y = 12; y < 36; y++) for (let x = 12; x < 36; x++) T.heights[y * W + x] += Math.max(0, 3 - Math.min(...pad.map(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y)))));
  o = t.apply(smooth(t, 12, 12, 24, 24)); if (o.ok) while ((o = t.apply(smooth(t, 12, 12, 24, 24))).ok);
  assert.equal(o.ok, false); assert.equal(o.reason, 'That is as smooth as it gets. The restroom holds the rest in place.');
});
test('smoothing is in the catalog with a picture, and the help says what the rules say', () => {
  const it = itemOf('s:smooth')!; assert.equal(it.cat, 'height'); assert.equal(itemOfTool({ kind: 'sculpt', op: 'smooth' }), it); assert.ok('icon' in it.pic && ICON_IDS.includes(it.pic.icon));
  const says = (id: string) => TABS.find(t => t.id === id)!.hint; assert.match(says('ground'), /1 to 5 tiles.*whole exhibit.*Plan first.*cost/); assert.match(says('height'), /Paths can follow gentle slopes, but buildings need flat ground/);
  assert.doesNotMatch(itemOf('s:raise')!.facts.join(), /Paths and/);
  const s = field(); for (let k = 0; k < 4; k++) must(s, { type: 'sculpt', op: 'raise', tiles: box(s, 20, 20, 8, 8) });
  const bank = box(s, 19, 23, 1, 1); assert.ok(s.preview({ type: 'path', tiles: bank, path: 'gravel' }).ok); assert.match(s.apply({ type: 'building', def: 'research_lab', x: 18, y: 23, rot: 0 }).reason!, /Too steep/);
});
test('a stroke on the largest map can be judged on every move of the pointer', () => {
  const s = createSim({ scenario: { ...SANDBOX, setup: undefined }, zooName: 'Vast', money: 1e9, allResearch: true, size: [128, 128] }), run = box(s, 60, 10, 3, 100);
  must(s, { type: 'path', tiles: box(s, 3, 3, 122, 122), path: 'gravel' }); cutOff(s, run);
  const t = performance.now(); for (let i = 0; i < 100; i++) cutOff(s, run); const each = (performance.now() - t) / 100;
  assert.ok(each < 8, `${each.toFixed(2)} ms`); assert.ok(saveSim(s).length > 0);   // 0.1 ms on a quiet machine: this only catches a walk over the whole map
});
