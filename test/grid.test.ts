import test from 'node:test'; import assert from 'node:assert/strict';
import { edgeCount, edgeInfo, edgeTiles, hEdge, vEdge, edgeBetween, tileEdges, idx, frontTile } from '../src/core/grid.ts';
const w = { w: 7, h: 5 };
test('edge ids round-trip', () => { for (let e = 0; e < edgeCount(7, 5); e++) { const i = edgeInfo(w, e); assert.equal(i.horizontal ? hEdge(w, i.x, i.y) : vEdge(w, i.x, i.y), e); } });
test('edges sit between the right tiles', () => {
  assert.deepEqual(edgeTiles(w, hEdge(w, 3, 2)), [idx(w, 3, 1), idx(w, 3, 2)]); assert.deepEqual(edgeTiles(w, vEdge(w, 0, 2)), [-1, idx(w, 0, 2)]);
  assert.equal(edgeBetween(w, idx(w, 3, 2), idx(w, 4, 2)), tileEdges(w, 3, 2)[1]); assert.equal(edgeBetween(w, idx(w, 3, 2), idx(w, 3, 3)), tileEdges(w, 3, 2)[2]);
});
test('front tile follows rotation', () => { const d = { w: 3, d: 2 }; assert.deepEqual(frontTile(d, 4, 4, 0), { x: 5, y: 6 }); assert.deepEqual(frontTile(d, 4, 4, 1), { x: 3, y: 5 }); assert.deepEqual(frontTile(d, 4, 4, 2), { x: 5, y: 3 }); assert.deepEqual(frontTile(d, 4, 4, 3), { x: 6, y: 5 }); });
