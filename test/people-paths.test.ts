import test from 'node:test'; import assert from 'node:assert/strict';
import { connected, doorTile, entranceTile, nearestPath, pathDistance, route, stepOpen, viewSpotInfo, viewSpots } from '../src/sim/paths.ts';
import { groundRoute } from '../src/sim/staff-nav.ts';
import { hash2 } from '../src/core/rng.ts';
import { idx, tx, ty, vEdge } from '../src/core/grid.ts';
import type { Sim } from '../src/core/types.ts';
import { box, build, field, must, pave, yard } from './fixture-people.ts';

const at = (s: Sim, x: number, y: number) => idx(s.state.world, x, y);
const wall = (s: Sim, edges: number[]) => must(s, { type: 'barrier', edges, barrier: 'stone_wall' });
/** Plain breadth-first search with no cache, to check the cached one against. */
function slow(s: Sim, a: number, b: number): number {
  const w = s.state.world.w, d = new Map([[a, 0]]), q = [a];
  for (let k = 0; k < q.length; k++) { if (q[k] === b) return d.get(b)!; for (const n of [q[k] - w, q[k] + 1, q[k] + w, q[k] - 1]) if (!d.has(n) && stepOpen(s, q[k], n)) { d.set(n, d.get(q[k])! + 1); q.push(n); } }
  return Infinity;
}

test('routes go round a barrier and come back when it is removed', () => {
  const s = field(); pave(s, 10, 10, 9, 3);
  const a = at(s, 10, 10), b = at(s, 18, 10), straight = route(s, a, b)!;
  assert.equal(straight.length, 8); assert.equal(straight[0], at(s, 11, 10)); assert.equal(straight.at(-1), b);
  const w = s.state.world, edges = [vEdge(w, 14, 10), vEdge(w, 14, 11)];
  wall(s, edges);
  const round = route(s, a, b)!;
  assert.equal(round.length, 12);
  let p = a; for (const t of round) { assert.ok(stepOpen(s, p, t)); p = t; }
  must(s, { type: 'barrier', edges, barrier: null });
  assert.equal(route(s, a, b)!.length, 8);
});
test('unreachable targets give null and Infinity', () => {
  const s = field(); pave(s, 10, 10, 5, 1); pave(s, 20, 10, 5, 1);
  const a = at(s, 10, 10), b = at(s, 24, 10), grass = at(s, 30, 30);
  for (const [f, t] of [[a, b], [b, a], [a, grass], [grass, a], [-1, a], [a, -1]]) { assert.equal(route(s, f, t), null); assert.equal(pathDistance(s, f, t), Infinity); }
  assert.deepEqual(route(s, a, a), []); assert.equal(connected(s, a), false); assert.equal(connected(s, entranceTile(s)), true); assert.equal(connected(s, -1), false);
  pave(s, 15, 10, 5, 1);
  assert.equal(pathDistance(s, a, b), 14);
});
test('buildings block, benches do not', () => {
  const s = field(); pave(s, 10, 10, 9, 1);
  const a = at(s, 10, 10), b = at(s, 18, 10);
  build(s, 'bench', 13, 10); assert.equal(pathDistance(s, a, b), 8);
  const k = build(s, 'snack_kiosk', 15, 11, 2);
  assert.equal(doorTile(s, k), at(s, 15, 10));
  assert.equal(doorTile(s, build(s, 'snack_kiosk', 30, 30)), -1);
});
test('a rise of more than two levels between tiles cannot be walked', () => {
  const s = field(); pave(s, 10, 10, 6, 1);
  const w = s.state.world, a = at(s, 10, 10), b = at(s, 15, 10), lift = (n: number) => { for (let y = 10; y <= 11; y++) for (let x = 13; x <= 16; x++) w.heights[y * (w.w + 1) + x] = 2 + n; s.d.versions.terrain++; };
  lift(3); assert.equal(pathDistance(s, a, b), 5, 'corners shared, so three levels are spread over two steps');
  lift(6); assert.equal(pathDistance(s, a, b), Infinity);
  assert.equal(pathDistance(s, b, a), Infinity);
});
test('cached distances match a plain search over more targets than the cache holds', () => {
  const s = field(), w = s.state.world, tiles: number[] = [];
  for (let y = 6; y < 36; y++) for (let x = 6; x < 36; x++) if (hash2(x, y, 5) < 0.7) tiles.push(at(s, x, y));
  must(s, { type: 'path', tiles, path: 'gravel' });
  wall(s, tiles.filter((_, i) => i % 9 === 0).map(t => vEdge(w, tx(w, t), ty(w, t))));
  for (const t of tiles) pathDistance(s, tiles[0], t);
  for (let k = 0; k < 200; k++) { const a = tiles[(k * 37) % tiles.length], b = tiles[(k * 101 + 7) % tiles.length], d = pathDistance(s, a, b); assert.equal(d, slow(s, a, b)); assert.equal(route(s, a, b)?.length ?? Infinity, d); }
});
test('nearest path respects the limit and the rim of the map', () => {
  const s = field(); pave(s, 10, 10, 1, 1);
  assert.equal(nearestPath(s, 12.5, 10.5), at(s, 10, 10)); assert.equal(nearestPath(s, 12.5, 10.5, 1.5), -1);
  assert.equal(nearestPath(s, 10.01, 10.99, 0.2), at(s, 10, 10)); assert.equal(nearestPath(s, 0, 0, 3), -1); assert.equal(nearestPath(s, 55.9, 0.1, 2), -1);
});
test('view spots need a view, stay close, and spread along the fence', () => {
  const s = field(); pave(s, 10, 9, 14, 1);
  const e = yard(s, 11, 10, 12, 6, 'moat'), w = s.state.world, spots = viewSpots(s, e.id);
  assert.ok(spots.length >= 10);
  for (const t of spots) assert.ok(w.path[t] && e.tiles.some(q => Math.hypot(tx(w, q) - tx(w, t), ty(w, q) - ty(w, t)) <= 3.2));
  const first = spots.slice(0, 4).map(t => tx(w, t)); assert.ok(Math.max(...first) - Math.min(...first) >= 6, `first four stand at ${first}`);
  wall(s, w.barrier.reduce<number[]>((a, v, i) => (v ? (a.push(i), a) : a), []));
  assert.deepEqual(viewSpots(s, s.d.exhibitAt[at(s, 15, 12)]), []);
  assert.deepEqual(viewSpots(s, 9999), []);
});
test('planting in the way costs a spot its place, and a blind beats the open rail', () => {
  const s = field(); pave(s, 10, 8, 14, 1);
  const e = yard(s, 11, 10, 12, 6, 'glass_wall'), w = s.state.world;
  must(s, { type: 'prop', items: [11, 12, 13, 14, 15].flatMap(x => [{ def: 'bamboo' as const, x: x + 0.3, y: 9.3 }, { def: 'bamboo' as const, x: x + 0.7, y: 9.7 }]) });
  const q = new Map(viewSpotInfo(s, e.id).map(v => [v.tile, v.quality]));
  assert.ok((q.get(at(s, 13, 8)) ?? 0) < (q.get(at(s, 20, 8)) ?? 0) * 0.8);
  const blind = build(s, 'viewing_blind', 18, 9, 2), top = viewSpotInfo(s, e.id)[0];
  assert.equal(top.via, blind.id); assert.equal(top.tile, doorTile(s, blind)); assert.ok(top.quality >= top.plain);
  assert.equal(Math.floor(top.y), 9); assert.ok(w.path[top.tile]);
});
test('staff routes use the service gate and nothing else', () => {
  const s = field(); pave(s, 10, 9, 14, 1);
  const e = yard(s, 11, 10, 12, 6), out = at(s, 12, 9), inn = at(s, 15, 13);
  assert.equal(groundRoute(s, out, inn, false), null);
  const way = groundRoute(s, out, inn, true)!; assert.ok(way); assert.equal(way.at(-1), inn);
  const crossings = [out, ...way].slice(1).filter((t, i) => (s.d.exhibitAt[t] === e.id) !== (s.d.exhibitAt[[out, ...way][i]] === e.id));
  assert.equal(crossings.length, 1);
  assert.equal(route(s, out, inn), null);
  // Somebody else's exhibit is not a short cut.
  const f = yard(s, 11, 16, 12, 6), through = groundRoute(s, out, at(s, 15, 25), true)!;
  assert.ok(through.every(t => s.d.exhibitAt[t] !== e.id && s.d.exhibitAt[t] !== f.id));
  assert.ok(box(s, 11, 16, 12, 6).every(t => s.d.exhibitAt[t] === f.id));
});
