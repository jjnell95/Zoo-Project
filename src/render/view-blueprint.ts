// A blueprint in hand, as it would stand: the ground it brings, its paths, and every fence, plant and building in it. Each kind of thing is one
// instanced draw, whatever the size of the blueprint, and nothing is worked out again until the pointer reaches another tile.
import * as THREE from 'three';
import type { BarrierId, BuildingId, Ghost, PropId, Sim, World } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { PATHS, PATH_IDS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { edgeInfo, edgeTiles, groundY, hEdge, inside, vEdge } from '../core/grid.ts';
import { coverOf, roomTiles } from '../sim/blueprint.ts';
import { noise } from '../sim/world.ts';
import { ORDER } from './view-water.ts';
import { wrap } from './view-batch.ts';
import { plainer } from './view-lite.ts';
import { PATH_RISE, type Relief } from './view-relief.ts';
import { barrierMatrix, barrierShape, buildingShape, buildingSpot, facing, plantHeight, plantMatrix, propShape } from './view-objects.ts';
import type { Season } from './view-shade.ts';

type Stamp = Extract<Ghost, { kind: 'stamp' }>;
export interface Inks { solid: THREE.Material; leaf: THREE.Material }
type RGB = [number, number, number];
const tint = (hex: string) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b] as RGB; };
const SOIL = TERRAIN_IDS.map(t => tint(TERRAIN[t].color)), DARK = TERRAIN_IDS.map(t => tint(TERRAIN[t].colorB)), WALK = PATH_IDS.map(p => tint(PATHS[p].color)), NO = tint('#EE3B28'), PALE = tint('#F6C4B4'), GONE = tint('#FFD02E'), SHORE = tint('#D8C08A'), DEEP = tint('#2F93AB'), SEA = tint('#49B4CC');
const MANY = 150, FAR = 44;                                  // parts in one design, and tiles across the picture, past which the plain copies of the models will do
const LIFT = 0.075, STRIDE = 24;                             // vertices to a tile: a two by two patch

/** The tiles inside the exhibits of a blueprint, so that its fences show their face to the guests as built ones do. */
const homes = new WeakMap<Blueprint, Uint8Array>();
function insideOf(p: Blueprint): Uint8Array { let h = homes.get(p); if (!h) { homes.set(p, h = new Uint8Array(p.w * p.h)); for (const r of p.rooms) for (const t of roomTiles(p, r)) h[t] = 1; } return h; }
export function fenceFlip(p: Blueprint, e: number, id: BarrierId): boolean {
  const [a, b] = edgeTiles(p, e), h = insideOf(p), n = a >= 0 && h[a] === 1, s = b >= 0 && h[b] === 1; if (n === s) return false;
  return (edgeInfo(p, e).horizontal ? s : n) !== (id === 'moat');
}
/** A tile laid over the ground in four pieces, so that it follows a slope. */
function patch(out: Float32Array, k: number, w: World, x: number, y: number, up: number, inset: number): void {
  const at = (v: number, o: number) => Math.min(o + 1 - inset, Math.max(o + inset, v));
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const x0 = at(x + i / 2, x), x1 = at(x + (i + 1) / 2, x), y0 = at(y + j / 2, y), y1 = at(y + (j + 1) / 2, y), a = groundY(w, x0, y0) + up, b = groundY(w, x0, y1) + up, c = groundY(w, x1, y1) + up, d = groundY(w, x1, y0) + up;
    for (const [px, py, pz] of [[x0, a, y0], [x0, b, y1], [x1, c, y1], [x0, a, y0], [x1, c, y1], [x1, d, y0]]) { out[k++] = px; out[k++] = py; out[k++] = pz; }
  }
}
/** Slow light and shade over the ground, the same wherever it is asked for. */
const mottle = (x: number, y: number) => 0.7 * noise(x / 2.6, y / 2.6, 17) + 0.3 * noise(x * 1.7, y * 1.7, 5);
/** The color of the drawn ground at a corner, a side or the middle of a tile, `a` and `b` being 0, 1 or 2 half tiles into it. Neighbors run into each other,
 *  a pond has a pale shore, and the floor of a tank is seen through its water. Under a path, and where the blueprint says nothing, `other` is the color. */
export function drawnGround(p: Blueprint, i: number, a: number, b: number, light: number, other: RGB, out: RGB = [0, 0, 0]): RGB {
  const x = i % p.w, y = Math.floor(i / p.w), xs = a === 0 ? [x - 1, x] : a === 2 ? [x, x + 1] : [x], ys = b === 0 ? [y - 1, y] : b === 2 ? [y, y + 1] : [y]; let n = 0, water = 0, r = 0, g = 0, l = 0;
  for (const j of ys) for (const k of xs) { if (k < 0 || j < 0 || k >= p.w || j >= p.h) continue; const id = p.path[j * p.w + k] ? null : p.soil[j * p.w + k]; if (!id) continue; const s = TERRAIN_IDS.indexOf(id), c = SOIL[s], d = DARK[s]; n++; if (TERRAIN[id].water) water++; r += c[0] + (d[0] - c[0]) * light; g += c[1] + (d[1] - c[1]) * light; l += c[2] + (d[2] - c[2]) * light; }
  if (!n) { out[0] = other[0]; out[1] = other[1]; out[2] = other[2]; return out; }
  const shore = water && water < n ? 0.55 : 0, deep = tanked(p)[i] ? 0.66 : 0; out[0] = r / n; out[1] = g / n; out[2] = l / n;
  for (let q = 0; q < 3; q++) { out[q] += (SHORE[q] - out[q]) * shore; out[q] += (DEEP[q] - out[q]) * deep; } return out;
}
const tanks = new WeakMap<Blueprint, Uint8Array>();
/** The tiles that will be under water behind glass. */
export function tanked(p: Blueprint): Uint8Array { let t = tanks.get(p); if (!t) { tanks.set(p, t = new Uint8Array(p.w * p.h)); for (const r of p.rooms) if (r.salinity) for (const i of roomTiles(p, r)) t[i] = 1; } return t; }
class Slab {
  readonly mesh: THREE.Mesh; private n = 0; private pos = new Float32Array(0); private col = new Float32Array(0);
  constructor(root: THREE.Object3D, order = ORDER.marks - 0.5) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; root.add(this.mesh);
  }
  lay(tiles: number, put: (k: number) => { x: number; y: number; up: number; inset: number; c: RGB; ground?: Blueprint; i?: number; a: number }, w: World): void {
    this.mesh.visible = tiles > 0; if (!tiles) return;
    if (tiles > this.n) { this.n = Math.ceil(tiles * 1.3); this.pos = new Float32Array(this.n * STRIDE * 3); this.col = new Float32Array(this.n * STRIDE * 4); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); this.mesh.geometry.dispose(); this.mesh.geometry = g; }
    for (let k = 0; k < tiles; k++) { const { x, y, up, inset, c, ground, i = 0, a } = put(k), ink: RGB = [0, 0, 0]; patch(this.pos, k * STRIDE * 3, w, x, y, up, inset); for (let v = k * STRIDE; v < (k + 1) * STRIDE; v++) { const px = this.pos[v * 3], pz = this.pos[v * 3 + 2], k3 = ground ? drawnGround(ground, i, Math.round((px - x) * 2), Math.round((pz - y) * 2), mottle(px, pz), c, ink) : c; for (let q = 0; q < 3; q++) this.col[v * 4 + q] = k3[q]; this.col[v * 4 + 3] = a; } }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.setDrawRange(0, tiles * STRIDE);
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}

/** Things of one kind, with where each of them stands. */
interface Row { base: THREE.BufferGeometry | null; cell: number; mesh: THREE.InstancedMesh; place: (m: THREE.Matrix4, i: number, at: Setting) => boolean; n: number }
interface Setting { sim: Sim; relief: Relief; x: number; y: number }
const hidden = new THREE.Matrix4().makeScale(0, 0, 0), mm = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
const gather = <K, T>(list: readonly T[], key: (t: T) => K) => { const out = new Map<K, T[]>(); for (const t of list) { const k = key(t), l = out.get(k); if (l) l.push(t); else out.set(k, [t]); } return out; };

export class PrintGhost {
  readonly root = new THREE.Group(); private slab = new Slab(this.root); private source = new Slab(this.root); private sea = new Slab(this.root, ORDER.ghost + 0.5); private rows: Row[] = [];
  private print: Blueprint | null = null; private season = ''; private key = ''; private bad: number[] | undefined; private from: Stamp['from']; private revision = -1;
  constructor(private inks: { good: Inks; bad: Inks }) {}
  hide(): void { if (!this.root.visible) return; this.root.visible = false; this.clear(); this.key = ''; this.print = null; this.from = undefined; }
  private clear(): void { for (const r of this.rows) { r.mesh.removeFromParent(); r.mesh.geometry.dispose(); r.mesh.dispose(); } this.rows = []; }
  private row(g: THREE.BufferGeometry | null | undefined, leaf: boolean, n: number, place: Row['place'], cell = 0.05): void {
    if (!g || !n) return; const mesh = new THREE.InstancedMesh(wrap(g), leaf ? this.inks.good.leaf : this.inks.good.solid, n); mesh.userData.leaf = leaf; mesh.frustumCulled = false; mesh.renderOrder = ORDER.ghost; this.root.add(mesh); this.rows.push({ base: g, cell, mesh, place, n });
  }
  /** The same plain copies the park itself wears from far off, as they come off the bench. */
  private lighten(): void { for (const r of this.rows) { const p = r.base && plainer(r.base, r.cell); if (!p) continue; const g = wrap(p); g.setDrawRange(0, p.userData.seen); r.mesh.geometry.dispose(); r.mesh.geometry = g; r.base = null; } }
  private furnish(p: Blueprint, season: Season): void {
    this.clear();
    for (const [def, list] of gather(p.plants, g => g.def)) this.row(propShape(def as PropId, 0, season), true, list.length, (m, i, at) => { const g = list[i], x = at.x + g.x, y = at.y + g.y; if (!inside(at.sim.state.world, Math.floor(x), Math.floor(y))) return false; plantMatrix(m, def, x, plantHeight(at.relief, def, x, y, g.scale), y, g.rot, g.scale); return true; });
    for (const [def, list] of gather(p.stands, b => b.def)) { const s = buildingShape(def as BuildingId); for (const g of [s.body, s.glow, s.spin, s.glass]) this.row(g, false, list.length, (m, i, at) => { const b = list[i], o = buildingSpot(at.sim, b.def, at.x + b.x, at.y + b.y, b.rot); m.compose(v.set(o.x, o.y, o.z), q.setFromAxisAngle(UP, facing(b.rot)), one); return true; }, 0.02); }
    const gates = new Set(p.rooms.map(r => r.gate));
    for (const [k, list] of gather(p.fence, f => `${f[1]}/${gates.has(f[0])}`)) {
      const [id, gate] = k.split('/') as [BarrierId, string], s = barrierShape(id, gate === 'true');
      for (const g of [s.body, s.glass]) this.row(g, false, list.length, (m, i, at) => { const e = list[i][0], w = at.sim.state.world, o = edgeInfo(p, e), x = at.x + o.x, y = at.y + o.y; if (x < 0 || y < 0 || (o.horizontal ? x >= w.w || y > w.h : x > w.w || y >= w.h)) return false; barrierMatrix(at.sim, o.horizontal ? hEdge(w, x, y) : vEdge(w, x, y), m, 0, fenceFlip(p, e, id)); return true; });
    }
  }
  show(sim: Sim, g: Stamp, relief: Relief, season: Season, span = 20): void {
    const { print: p } = g, w = sim.state.world, key = `${g.x},${g.y},${g.ok},${g.earth?.length ?? 0}`; this.root.visible = true;
    const fresh = p !== this.print || season !== this.season; if (fresh) { this.print = p; this.season = season; this.furnish(p, season); }
    if (span > FAR || p.plants.length + p.fence.length + p.stands.length > MANY) this.lighten();
    if (!fresh && key === this.key && g.bad === this.bad && g.from === this.from && sim.edits === this.revision) return; this.key = key; this.bad = g.bad; this.from = g.from; this.revision = sim.edits;
    // The land as it will be: its hills, its ponds and its paths, for everything that stands on it.
    const next: World = { ...w, heights: g.earth ? w.heights.slice() : w.heights, terrain: w.terrain.slice(), path: w.path.slice() }; if (g.earth && g.ok) for (const [c, l] of g.earth) next.heights[c] = l;
    const cover = coverOf(p), tiles: number[] = []; for (let i = 0; i < cover.length; i++) { const x = g.x + i % p.w, y = g.y + Math.floor(i / p.w); if (!cover[i] || !inside(w, x, y)) continue; tiles.push(i); const t = y * w.w + x; if (p.soil[i]) next.terrain[t] = TERRAIN_IDS.indexOf(p.soil[i]!); next.path[t] = p.path[i] ? PATH_IDS.indexOf(p.path[i]!) + 1 : 0; }
    const at: Setting = { sim: Object.create(sim, { state: { value: { ...sim.state, world: next } } }) as Sim, relief: Object.create(relief, { world: { value: next } }) as Relief, x: g.x, y: g.y }, ink = g.ok ? this.inks.good : this.inks.bad;
    for (const r of this.rows) { r.mesh.material = r.mesh.userData.leaf ? ink.leaf : ink.solid; for (let i = 0; i < r.n; i++) r.mesh.setMatrixAt(i, r.place(mm, i, at) ? mm : hidden); r.mesh.instanceMatrix.needsUpdate = true; }
    const bad = new Set(g.bad ?? []);
    this.slab.lay(tiles.length, k => { const i = tiles[k], x = g.x + i % p.w, y = g.y + Math.floor(i / p.w), t = y * w.w + x, path = next.path[t], no = bad.has(t); return { x, y, up: LIFT + (path ? PATH_RISE : 0), inset: path ? 0.015 : 0, c: no ? NO : !g.ok ? PALE : path ? WALK[path - 1] : SOIL[next.terrain[t]], ground: g.ok && !no && !path ? p : undefined, i, a: no ? 0.5 : !g.ok ? 0.26 : path ? (x + y) % 2 ? 0.92 : 0.98 : 0.9 }; }, next);
    // A tank is shown full.
    const deep = tanked(p), pool = g.ok ? tiles.filter(i => deep[i]) : []; this.sea.lay(pool.length, k => ({ x: g.x + pool[k] % p.w, y: g.y + Math.floor(pool[k] / p.w), up: 1, inset: 0, c: SEA, a: 0.3 }), next);
    const old = g.from ?? []; this.source.lay(old.length, k => ({ x: old[k] % w.w, y: Math.floor(old[k] / w.w), up: LIFT, inset: 0.05, c: GONE, a: 0.42 }), w);
  }
  dispose(): void { this.clear(); this.slab.dispose(); this.source.dispose(); this.sea.dispose(); }
}
