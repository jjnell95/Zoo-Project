import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three'; import { Kit } from '../src/render/kit.ts';
import { Plant } from '../src/render/models-foliage.ts'; import { pipe } from '../src/render/models-util.ts'; import { propModel } from '../src/render/models.ts';
// Signed volume is positive only when every face winds outward.
const volume = (g: THREE.BufferGeometry) => { const p = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let v = 0; for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); v += a.dot(b.cross(c)) / 6; } return v; };
test('tubes face outward in every direction', () => { for (const pts of [[[0, 0, 0], [0, 2, 0]], [[0, 0, 0], [2, 0, 0]], [[0, 0, 0], [0, 0, 2]], [[0, 0, 0], [0, -2, 0]], [[0, 0, 0], [.2, 1, 0], [.8, 1.6, 0], [1.6, 1.7, .3]]] as [number, number, number][][]) assert.ok(volume(new Kit().tube(pts, pts.map(() => .3), '#fff').build()) > 0.2); });
test('mirrored parts stay outward', () => assert.ok(volume(new Kit().box(1, 1, 1, '#fff', { s: [-1, 1, 1] }).build()) > 0.9));
/** The most normals any one place on a shape is given. One means it is shaded as a round thing there. */
const facets = (g: THREE.BufferGeometry, keep: (y: number) => boolean) => { const p = g.attributes.position, n = g.attributes.normal, at = new Map<string, Set<string>>(); for (let i = 0; i < (g.userData.leaves?.from ?? p.count); i++) { if (!keep(p.getY(i))) continue; const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(4)).join(), s = at.get(k) ?? new Set<string>(); s.add([n.getX(i), n.getY(i), n.getZ(i)].map(v => v.toFixed(2)).join()); at.set(k, s); } return Math.max(...[...at.values()].map(s => s.size)); };
test('a limb is shaded round however few sides it has, and what is not a limb keeps its edges', () => {
  const post = () => pipe([[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], [0.1, 0.1, 0.1], 4), white = (): [number, number, number] => [1, 1, 1], mid = (y: number) => Math.abs(y - 0.5) < 0.01;
  assert.equal(facets(new Plant().dress(post(), white).grown(1, 0.5), mid), 2, 'a square post has corners');
  const round = new Plant(); round.round(100, () => round.dress(post(), white)); round.dress(post(), white, { p: [0.3, 0, 0] });
  const g = round.grown(1, 0.5); assert.equal(facets(g, mid), 2); g.attributes.position.array.forEach((v, i) => { if (i % 3 === 0 && v > 0.15) (g.attributes.position.array as Float32Array)[i + 1] = 9; }); assert.equal(facets(g, mid), 1, 'the limb is round and the post beside it is not');
  const all = new Plant(); all.round(100).dress(post(), white).dress(post(), white, { p: [0.3, 0, 0] }); assert.equal(facets(all.grown(1, 0.5), mid), 1);
  // The bole of a baobab and of an oak has no facet anywhere between the roots and the boughs.
  for (const [id, lo, hi] of [['baobab', 0.3, 0.5], ['oak', 0.2, 0.35], ['birch', 0.2, 0.5]] as const) for (const v of [0, 1, 2]) assert.equal(facets(propModel(id, v, 'summer'), y => y > lo && y < hi), 1, `${id} ${v}`);
});
