// Paths, plazas and patches of ground whose outlines flow: the lines the picture draws through the tiles, and the tools that draw them.
import test from 'node:test'; import assert from 'node:assert/strict';
import { dice } from './core-util.ts';
import { Flow, flowPaths, lay, sketchFlow, type Drawn } from '../src/render/view-flow.ts';
import { INSET, buildChunk, slabOutline, type Relief } from '../src/render/view-relief.ts';
import { bow, follow, ovalTiles, ribbon, steady } from '../src/ui/curve.ts';
import { areaTiles, BRUSH_SHAPES, brushShapeOf, shapeTiles } from '../src/ui/brush-shape.ts';
import * as THREE from 'three';
import { smallZoo } from './fixture-people.ts';
import { PeopleRenderer } from '../src/render/people.ts';
import { drawPath, PATH_MODES } from '../src/ui/path-draw.ts';
import { ICON_IDS } from '../src/ui/icons.ts';
import { PATH_IDS } from '../src/content/ids.ts';
import { edgeCount, hEdge } from '../src/core/grid.ts';
import type { World } from '../src/core/types.ts';

const map = (rows: string): Drawn => { const r = rows.trim().split('\n').map(l => l.trim()); return { plan: { w: r[0].length, h: r.length }, is: (x, y) => '.#ox'.indexOf(r[y][x]) }; };
const land = (w: number, h: number): World => ({ w, h, heights: new Uint8Array((w + 1) * (h + 1)).fill(2), terrain: new Uint8Array(w * h), path: new Uint8Array(w * h), barrier: new Uint8Array(edgeCount(w, h)), barrierCond: new Uint8Array(edgeCount(w, h)), litter: new Uint8Array(w * h), owned: new Uint8Array(w * h).fill(1) });
const relief = (world: World): Relief => ({ world, exhibitAt: new Int32Array(world.w * world.h), tank: new Uint8Array(world.w * world.h), built: new Int32Array(world.w * world.h) });
/** Kerbs along one side of a drawing, as points on the map. */
const kerbs = (f: Flow, w: number, h: number) => { const out: [number, number][] = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f.has(y * w + x)) for (const q of f.shape(x, y)) if (q.open) out.push([x + q.ox, y + q.oy]); return out; };
const joined = (w: number, tiles: number[]) => { const all = new Set(tiles), seen = new Set([tiles[0]]); for (const t of seen) for (const n of [t - 1, t + 1, t - w, t + w]) if (all.has(n) && Math.abs((n % w) - (t % w)) < 2) seen.add(n); return seen.size === all.size; };

test('straight paths, plazas and the way to a door stay exactly as the tiles lay them', () => {
  const straight = new Flow(map(`
    ..............
    .############.
    ..............
    .####.........
    .####.........
    .####.........
    ..............`));
  assert.equal(straight.rims.size, 0);
  // A stub to a door is no slant: only the corners beside it are eased, and the long side stays where it was.
  const stub = new Flow(map(`
    ..........
    ....#.....
    .########.
    ..........`));
  for (const [x, y] of kerbs(stub, 10, 4)) if (y > 2.5) assert.ok(Math.abs(y - (3 - INSET)) < 0.31, `${x} ${y}`);
  assert.deepEqual([...stub.rims.keys()].filter(t => t % 10 < 3 || t % 10 > 5), []);
});

test('a stair of tiles is drawn as one clean slant, as wide as a straight path', () => {
  const rows = Array.from({ length: 14 }, (_, y) => Array.from({ length: 14 }, (_, x) => (x === y || x === y + 1) && y > 0 && x < 13 ? '#' : '.').join('')).join('\n'), f = new Flow(map(rows));
  const middle = kerbs(f, 14, 14).filter(([x, y]) => x + y > 9 && x + y < 17), side = middle.map(([x, y]) => (x - y) / Math.SQRT2), [lo, hi] = [Math.min(...side), Math.max(...side)];
  assert.ok(middle.length > 8); for (const s of side) assert.ok(s - lo < 0.01 || hi - s < 0.01, 'every kerb point lies on one of two straight lines');
  assert.ok(Math.abs(hi - lo - (1 - INSET * 2)) < 0.25, `${hi - lo} wide`);
  // Three across and one down is a slant as well.
  const flat = new Flow({ plan: { w: 30, h: 12 }, is: (x, y) => (x > 0 && x < 29 && (Math.floor((x - 1) / 3) + 1 === y || (x % 3 === 1 && x > 1 && Math.floor((x - 1) / 3) === y)) ? 1 : 0) });
  const line = kerbs(flat, 30, 12).filter(([x]) => x > 9 && x < 20).map(([x, y]) => y - x / 3), low = Math.min(...line), high = Math.max(...line); for (const s of line) assert.ok(s - low < 0.02 || high - s < 0.02);
});

test('kerbs run on from tile to tile without a gap, whatever is laid', () => {
  const d = dice(5), key = (x: number, y: number) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)}`; let bent = 0;
  for (let round = 0; round < 60; round++) {
    const w = 14, h = 12, kinds = 1 + (round % 3), cells = new Uint8Array(w * h);
    for (let k = 0; k < 5; k++) { let x = 1 + d.int(w - 2), y = 1 + d.int(h - 2); const id = 1 + d.int(kinds); for (let s = 0; s < 14; s++) { cells[y * w + x] = id; if (d.next() < 0.5) x = Math.min(w - 2, Math.max(1, x + d.int(3) - 1)); else y = Math.min(h - 2, Math.max(1, y + d.int(3) - 1)); } }
    const f = new Flow({ plan: { w, h }, is: (x, y) => cells[y * w + x] }), inner = new Map<string, number>(), outer = new Map<string, number>(); bent += f.rims.size;
    for (let t = 0; t < w * h; t++) if (cells[t]) {
      const x = t % w, y = (t / w) | 0, rim = f.shape(x, y); let area = 0;
      rim.forEach((a, i) => {
        const b = rim[(i + 1) % rim.length]; area += b.ix * a.iy - a.ix * b.iy; const A = key(x + a.ix, y + a.iy), B = key(x + b.ix, y + b.iy); if (A === B) return;
        if (a.open) { const o = key(x + a.ox, y + a.oy), p = key(x + b.ox, y + b.oy); outer.set(o, (outer.get(o) ?? 0) + 1); outer.set(p, (outer.get(p) ?? 0) - 1); } else { inner.set(A + '>' + B, 1); }
      });
      assert.ok(area > 0.3, `tile ${t} has a proper shape, not ${area}`);
    }
    for (const e of inner.keys()) assert.ok(inner.has(e.split('>').reverse().join('>')), `round ${round}: nothing meets ${e}`);
    for (const [k, n] of outer) assert.equal(n, 0, `round ${round}: the kerb breaks off at ${k}`);
  }
  assert.ok(bent > 800);
});

test('a fence, a wall and the end of the map hold a path to its tiles', () => {
  const w = land(24, 16), r = relief(w); for (let i = 0; i < 8; i++) { w.path[(3 + i) * 24 + 4 + i] = 1; w.path[(3 + i) * 24 + 5 + i] = 1; }
  assert.ok(flowPaths(r).rims.size > 8);
  // A fence along the upper side of three of the steps.
  for (const i of [3, 4, 5]) w.barrier[hEdge(w, 5 + i, 3 + i)] = 1;
  const f = flowPaths(r); for (const i of [3, 4, 5]) for (const q of f.shape(5 + i, 3 + i)) { assert.ok(q.oy > 0, 'nothing is laid through the fence'); }
  // Buildings do the same, and rough ground too, so that no slab hangs in the air.
  w.barrier.fill(0); for (const i of [3, 4, 5]) r.built[(2 + i) * 24 + 5 + i] = 7;
  const g = flowPaths(r); for (const i of [3, 4, 5]) for (const q of g.shape(5 + i, 3 + i)) assert.ok(q.oy > 0);
  r.built.fill(0); w.heights[7 * 25 + 9] = 3; const rough = flowPaths(r); for (const [x, y] of [[8, 7], [9, 7], [8, 6]]) for (const q of rough.shape(x, y)) assert.ok(q.ox > -1e-3 && q.oy > -1e-3 && q.ox < 1.001 && q.oy < 1.001, `${x} ${y} ${q.ox} ${q.oy}`);
});

test('one more path a long way off changes nothing here', () => {
  const w = land(40, 30), r = relief(w); for (let i = 0; i < 8; i++) { w.path[(3 + i) * 40 + 4 + i] = 1; w.path[(3 + i) * 40 + 5 + i] = 1; }
  const was = flowPaths(r); assert.deepEqual(flowPaths(r).since(was), []); w.path[25 * 40 + 30] = 1; w.path[25 * 40 + 31] = 1; w.path[24 * 40 + 31] = 1;
  const now = flowPaths(r).since(was); assert.ok(now.length > 0 && now.every(t => t > 20 * 40)); w.path[7 * 40 + 9] = 0; assert.ok(flowPaths(r).since(was).includes(6 * 40 + 8));
  // Built block by block, the picture comes out the same as when one line is worked out for all of it.
  const alone = buildChunk(r, 0, 0), once = buildChunk({ ...r, flow: flowPaths(r) }, 0, 0); assert.equal(alone.n, once.n); assert.deepEqual(alone.pos.slice(0, alone.n * 3), once.pos.slice(0, once.n * 3));
});

test('whoever walks a slanted path is drawn on its paving, and plants keep clear of it', () => {
  const w = land(24, 16), r = relief(w); for (let i = 0; i < 8; i++) { w.path[(3 + i) * 24 + 4 + i] = 1; w.path[(3 + i) * 24 + 5 + i] = 1; }
  const f = flowPaths(r), d = dice(9); let moved = 0;
  for (let k = 0; k < 600; k++) {
    const x = 5 + d.next() * 8, y = 4 + d.next() * 7, on = w.path[Math.floor(y) * 24 + Math.floor(x)] > 0, [a, b] = f.clear(x, y, on ? 0.14 : -0.14); if (a !== x || b !== y) moved++;
    assert.equal(f.covers(a, b), on, `${x} ${y}`); assert.ok(Math.hypot(a - x, b - y) < 0.7);
  }
  assert.ok(moved > 60); assert.deepEqual(f.clear(20.5, 13.5, 0.14), [20.5, 13.5], 'nothing moves away from the path');
});

test('a party that spreads out beside a path stays on it', () => {
  const s = smallZoo({ staff: false }), w = s.state.world, { x, y } = s.state.entrance; for (let i = 0; i < 260 && !s.state.guests.length; i++) s.step(); const g = s.state.guests[0]; assert.ok(g);
  const f = lay(w, flowPaths(relief(w))), people = new PeopleRenderer(new THREE.Scene()), aside = (people as unknown as { aside(w: World, px: number, py: number, x: number, y: number): [number, number] }).aside.bind(people);
  for (const [dx, dy] of [[0.6, 0], [-0.7, 0.2], [0, 0.1], [0.4, -0.3]]) { const [a, b] = aside(w, x + 0.5, y - 1.5, x + 0.5 + dx, y - 1.5 + dy); assert.ok(f.covers(a, b), `${dx} ${dy}`); }
});

test('different paving meets along the same line, and a round floor in a plaza is round', () => {
  const f = new Flow(map(`
    ..............
    .############.
    .####ooo#####.
    .###ooooo####.
    .###ooooo####.
    .###ooooo####.
    .####ooo#####.
    .############.
    ..............`)), from = [6.5, 4.5], round: number[] = [];
  for (const [x, y] of [[4, 3], [5, 2], [6, 2], [8, 4], [8, 5], [6, 6]]) for (let side = 0; side < 4; side++) for (const p of f.band(x, y, side, 0.045)) round.push(Math.hypot(p[0] - from[0], p[1] - from[1]));
  assert.ok(round.length > 20 && Math.min(...round) > 2.05 && Math.max(...round) < 2.55, `${Math.min(...round)} to ${Math.max(...round)}`);
  assert.deepEqual(f.band(1, 1, 0, 0.045), [], 'nothing where the paving ends'); assert.deepEqual(f.band(2, 2, 1, 0.045), [], 'or where it goes on');
});

test('planks turn with the path, and stay square to a straight one', () => {
  const w = land(24, 16), r = relief(w); w.path.fill(PATH_IDS.indexOf('boardwalk') + 1, 2 * 24 + 3, 2 * 24 + 12); for (let i = 0; i < 8; i++) { w.path[(4 + i) * 24 + 4 + i] = 1; w.path[(4 + i) * 24 + 5 + i] = 1; }
  const f = flowPaths(r); assert.ok(Math.abs(f.way(8, 8)! - Math.PI / 4) < 0.05); assert.equal(f.way(20, 13), null);
});

test('a drag becomes one smooth bend that guests can walk from end to end', () => {
  const D = { w: 40, h: 40 }, a = { x: 5.5, y: 20.5 }, b = { x: 27.5, y: 24.5 }, idx = (p: { x: number; y: number }) => Math.floor(p.y) * 40 + Math.floor(p.x);
  for (const { v } of [{ v: 'free' }, { v: 'left' }, { v: 'right' }, { v: 'ess' }] as const) for (const width of [1, 2, 3]) {
    const l = ribbon(D, bow(a, b, v, []), width); assert.ok(joined(40, l), v + width); assert.ok(l.includes(idx(a)) && l.includes(idx(b))); assert.equal(new Set(l).size, l.length);
  }
  const left = bow(a, b, 'left', []), right = bow(a, b, 'right', []), mid = (l: { y: number }[]) => l[l.length >> 1].y; assert.ok(mid(left) < 19 && mid(right) > 26);
  // Dragged out over the top, it goes over the top. One that swings both ways comes out as an S.
  const trail: { x: number; y: number }[] = []; for (let i = 0; i <= 40; i++) follow(trail, { x: 5.5 + 22 * i / 40, y: 20.5 + 4 * i / 40 - 7 * Math.sin(Math.PI * i / 40) });
  const free = bow(a, b, 'free', trail); assert.ok(Math.abs(mid(free) - 15.5) < 1, `${mid(free)}`); assert.deepEqual([free[0], free.at(-1)], [a, b]);
  // Going back the way one came takes the end of the trail along.
  const n = trail.length; for (let i = 40; i >= 20; i--) follow(trail, { x: 5.5 + 22 * i / 40, y: 20.5 + 4 * i / 40 - 7 * Math.sin(Math.PI * i / 40) }); assert.ok(trail.length < n * 0.6);
});

test('the brush takes the shake out of a stroke', () => {
  const D = { w: 40, h: 40 }, d = dice(3), shaky = Array.from({ length: 80 }, (_, i) => ({ x: 4.5 + i * 0.35, y: 12.5 + (d.next() - 0.5) * 1.1 }));
  assert.deepEqual([...new Set(ribbon(D, steady(shaky), 1).map(t => Math.floor(t / 40)))], [12], 'a wobbly line along the tiles is a straight path');
  const turn = [...Array.from({ length: 30 }, (_, i) => ({ x: 5 + i * 0.4 + d.next() * 0.3, y: 10 + d.next() * 0.5 })), ...Array.from({ length: 30 }, (_, i) => ({ x: 17 + d.next() * 0.5, y: 10 + i * 0.4 + d.next() * 0.3 }))];
  for (const width of [1, 2, 3]) { const l = ribbon(D, steady(turn), width); assert.ok(joined(40, l)); assert.ok(l.length < 24 * width + 14); }
  assert.deepEqual(steady([{ x: 1, y: 1 }]), [{ x: 1, y: 1 }]);
});

test('every way to draw a path has a name, a picture and a hint, and what it lays is what it shows', () => {
  for (const m of PATH_MODES) { assert.ok(ICON_IDS.includes(m.ic)); assert.ok(m.title.startsWith(m.name === 'Round' ? 'Round plaza:' : m.name + ':')); }
  const D = { w: 30, h: 30 }, from = { x: 5, y: 5 }, s = (to: { x: number; y: number }) => ({ from, seen: new Set<number>(), xFirst: true, trail: [{ x: 5.5, y: 5.5 }, { x: to.x + 0.5, y: to.y + 0.5 }] });
  assert.equal(drawPath(D, 'round', 1, { x: 13, y: 13 }, s({ x: 13, y: 13 })).note, 'Circle, 9 tiles across'); assert.equal(drawPath(D, 'round', 1, { x: 13, y: 9 }, s({ x: 13, y: 9 })).note, 'Oval, 9 by 5 tiles');
  for (const mode of ['curve', 'brush'] as const) { assert.equal(drawPath(D, mode, 2, from, s(from)).tiles.length, 4, 'one press lays one dab'); assert.ok(joined(30, drawPath(D, mode, 2, { x: 20, y: 12 }, s({ x: 20, y: 12 })).tiles)); }
});

test('circles are round, and brushes have the shape they promise', () => {
  const D = { w: 40, h: 40 }, flip = (l: number[]) => l.map(t => (t % 40) * 40 + ((t / 40) | 0)).sort((a, b) => a - b), box = { x: 10, y: 10 };
  for (const size of [4, 5, 7, 9, 12]) { const l = ovalTiles(D, box, { x: 9 + size, y: 9 + size }); assert.deepEqual(flip(l), [...l].sort((a, b) => a - b)); assert.ok(!l.includes(10 * 40 + 10) && l.includes((10 + (size >> 1)) * 40 + 10)); assert.ok(Math.abs(l.length / (Math.PI * size * size / 4) - 1) < 0.15); }
  const c = { x: 20, y: 20 }; for (const size of [1, 2, 3, 4, 5, 7]) {
    const square = shapeTiles(D, c, size, 'square'); assert.equal(square.length, size * size);
    for (const { v } of BRUSH_SHAPES) { const l = shapeTiles(D, c, size, v); assert.ok(l.includes(20 * 40 + 20) && l.every(t => square.includes(t)) && joined(40, l), v + size); assert.deepEqual(l, shapeTiles(D, c, size, v)); }
    if (size > 2) assert.ok(shapeTiles(D, c, size, 'round').length < square.length);
  }
  for (const [w, h] of [[1, 1], [2, 5], [8, 6], [14, 11]]) for (const { v } of BRUSH_SHAPES) { const l = areaTiles(D, box, { x: 9 + w, y: 9 + h }, v); assert.ok(l.length > 0 && joined(40, l), `${v} ${w} ${h}`); assert.ok(l.every(t => t % 40 >= 10 && t % 40 < 10 + w && t / 40 >= 10 && t < (10 + h) * 40)); }
  assert.equal(areaTiles(D, box, { x: 15, y: 13 }, 'square').length, 24);
  assert.deepEqual(['round', 'natural', 'star', ''].map(brushShapeOf), ['round', 'natural', 'square', 'square'], 'a shape nobody knows is a square');
});

test('the preview shows the line the path will have, and touches nothing', () => {
  const w = land(24, 16), r = relief(w); w.path.fill(1, 5 * 24 + 2, 5 * 24 + 8); const before = w.path.slice(), tiles = new Set<number>(); for (let i = 0; i < 6; i++) { tiles.add((5 + i) * 24 + 8 + i); tiles.add((5 + i) * 24 + 9 + i); }
  const ghost = sketchFlow(r, tiles, 'gravel', new Set()); assert.deepEqual(w.path, before); for (const t of tiles) w.path[t] = PATH_IDS.indexOf('gravel') + 1; const real = flowPaths(r);
  for (const t of tiles) assert.deepEqual(ghost.shape(t % 24, (t / 24) | 0), real.shape(t % 24, (t / 24) | 0)); assert.ok(sketchFlow(r, tiles, 'patch', new Set()).rims.size > 0);
  assert.deepEqual(real.shape(3, 5), slabOutline([false, false, true, false, false, false, true, false]));
});
