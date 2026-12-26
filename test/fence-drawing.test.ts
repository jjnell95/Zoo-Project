import test from 'node:test';
import assert from 'node:assert/strict';
import { BARRIER_IDS, BARRIERS } from '../src/content/index.ts';
import { edgeCount, edgeInfo, hEdge } from '../src/core/grid.ts';
import { BENDS, curveEdges, ovalTiles } from '../src/ui/curve.ts';
import { edgeRun, outline, perimeter, rectOf, type Dim, type Pt } from '../src/ui/geom.ts';
import { money } from '../src/ui/text.ts';
import { dice, land } from './core-util.ts';
import { desk, withPage } from './fixture-dom.ts';

/** Walk the proposed fence in order. Each piece starts at the last post and ends at a new one. */
function trace(d: Dim, start: Pt, edges: number[]) {
  const posts = [start], seen = new Set([start.y * (d.w + 1) + start.x]);
  for (const e of edges) {
    assert.ok(Number.isInteger(e) && e >= 0 && e < edgeCount(d.w, d.h));
    const { x, y, horizontal } = edgeInfo(d, e), a = { x, y }, b = horizontal ? { x: x + 1, y } : { x, y: y + 1 };
    const prev = posts.at(-1)!, forward = prev.x === x && prev.y === y;
    if (!forward) assert.deepEqual(prev, b);
    const next = forward ? b : a, id = next.y * (d.w + 1) + next.x;
    assert.ok(!seen.has(id), 'no loops or doubled sections'); seen.add(id); posts.push(next);
  }
  return posts;
}

test('curved fences stay joined from post to post through tight turns and at the map edge', () => {
  const d = { w: 30, h: 16 }, r = dice(482), point = () => ({ x: r.int(d.w + 1), y: r.int(d.h + 1) });
  for (const { v } of BENDS) for (let i = 0; i < 100; i++) {
    const a = i ? point() : { x: 0, y: 0 }, b = i ? point() : { x: d.w, y: d.h };
    const trail = [a, point(), point(), point(), b], edges = curveEdges(d, a, b, v, trail);
    assert.deepEqual(trace(d, a, edges).at(-1), b);
    const back = v === 'left' ? 'right' : v === 'right' ? 'left' : v;
    assert.deepEqual(curveEdges(d, b, a, back, trail.reverse()), edges.reverse());
  }
});

const preview = (d: ReturnType<typeof desk>) => {
  const g = d.ghost();
  assert.ok(g?.kind === 'edges' && d.tools.readout.ready, d.tools.readout.bad);
  return g.edges;
};

test('Round closes one oval with a working gate for every fence, including aquarium glass', () => withPage(() => {
  const s = land(), w = s.state.world, d = desk(s), { tools } = d, before = w.barrier.slice(), cash = s.state.money;
  const a = { x: 26, y: 21 }, b = { x: 12, y: 12 }, tiles = ovalTiles(w, a, b), edges = outline(w, tiles);
  assert.ok(tiles.length < 15 * 10);
  let closed = 0;
  d.app.closed = id => { closed = id; };
  for (const id of BARRIER_IDS) {
    tools.set({ kind: 'barrier', id }); tools.setOpts({ barrier: 'round' });
    d.world.fire('pointerdown', d.point(a.x + .5, a.y + .5));
    const release = d.point(b.x + .5, b.y + .5), cost = BARRIERS[id].cost * edges.length;
    assert.deepEqual(preview(d), edges); assert.equal(tools.readout.cost, money(cost));
    d.world.fire('pointerup', release);
    assert.equal(s.state.money, cash - cost); assert.equal(s.state.exhibits.length, 1);
    const e = s.state.exhibits[0];
    assert.equal(e.id, closed); assert.ok(edges.includes(e.gate)); assert.equal(e.tank, !!BARRIERS[id].tank);
    assert.deepEqual(new Set(e.tiles), new Set(tiles));
    assert.ok(tools.undo()); assert.deepEqual(w.barrier, before); assert.equal(s.state.money, cash);
  }
}));

test('Round refuses a gap at the property line and uses a panel already on the rim', () => withPage(() => {
  const s = land(), w = s.state.world, d = desk(s), { tools } = d, id = 'chain_link';
  d.app.closed = () => {};
  tools.set({ kind: 'barrier', id }); tools.setOpts({ barrier: 'round' });
  d.world.fire('pointerdown', d.point(12.5, 12.5));
  const outside = d.point(.5, 22.5);
  assert.ok(!tools.readout.ready); assert.match(tools.readout.bad, /outside your land.*close the fence/);
  d.world.fire('pointerup', outside); assert.ok(!w.barrier.some(Boolean));
  const existing = hEdge(w, 17, 12);
  assert.ok(s.apply({ type: 'barrier', edges: [existing], barrier: id }).ok);
  d.world.fire('pointerdown', d.point(12.5, 12.5));
  const release = d.point(22.5, 22.5), edges = preview(d);
  assert.ok(edges.includes(existing)); assert.equal(tools.readout.cost, money((edges.length - 1) * BARRIERS[id].cost));
  d.world.fire('pointerup', release); assert.equal(s.state.exhibits.length, 1);
  assert.ok(tools.undo()); assert.ok(w.barrier[existing]); assert.equal(w.barrier.filter(Boolean).length, 1);
}));

test('a fence follows the drag, changes bend in the preview, and joins a second arc', () => withPage(() => {
  const s = land(), w = s.state.world, d = desk(s), { tools } = d, a = { x: 12, y: 20 }, b = { x: 32, y: 20 };
  d.app.closed = () => {};
  tools.set({ kind: 'barrier', id: 'chain_link' }); tools.setOpts({ barrier: 'curve' }); assert.ok(tools.bends());
  d.world.fire('pointerdown', d.point(a.x, a.y));
  for (let i = 1; i < 20; i++) d.point(a.x + i, a.y - 7 * Math.sin(Math.PI * i / 20));
  const release = d.point(b.x, b.y), free = preview(d);
  assert.ok(trace(w, a, free).some(p => p.y < 15));
  for (const bend of ['left', 'right', 'ess', 'free']) {
    tools.rotate(); tools.frame(.016); assert.equal(tools.opts.bend, bend);
    const posts = trace(w, a, preview(d));
    assert.equal(posts.some(p => p.y < 20), bend !== 'right');
    assert.equal(posts.some(p => p.y > 20), bend === 'right' || bend === 'ess');
  }
  d.world.fire('pointerup', release); assert.ok(free.every(e => w.barrier[e]));
  tools.setOpts({ bend: 'left' }); d.world.fire('pointerdown', d.point(b.x, b.y));
  d.world.fire('pointerup', d.point(a.x, a.y)); assert.equal(s.state.exhibits.length, 1);
  assert.ok(tools.undo()); assert.equal(s.state.exhibits.length, 0); assert.ok(free.every(e => w.barrier[e]));
  assert.ok(tools.undo()); assert.ok(!w.barrier.some(Boolean));
}));

test('the keyboard starts curves on posts, places a single piece and keeps Box and Line available', () => withPage(() => {
  const s = land(), w = s.state.world, d = desk(s), { tools } = d, a = { x: 15, y: 20 }, b = { x: 25, y: 20 };
  tools.set({ kind: 'barrier', id: 'stone_wall' }); tools.setOpts({ barrier: 'curve' });
  d.point(a.x + .5, a.y + .5); tools.step(null);
  tools.press(); tools.press(); assert.ok(w.barrier[hEdge(w, a.x, a.y)]); assert.ok(tools.undo());
  tools.rotate(-1); tools.press(); tools.step('r', 10); assert.deepEqual(preview(d), curveEdges(w, a, b, 'ess', []));
  tools.setOpts({ barrier: 'run' }); tools.frame(.016); assert.ok(!tools.bends()); assert.deepEqual(preview(d), edgeRun(w, a, b, true));
  tools.setOpts({ barrier: 'yard' }); tools.frame(.016); assert.deepEqual(preview(d), perimeter(w, rectOf(w, a, b)));
  tools.cancel(); assert.ok(!w.barrier.some(Boolean));
}));
