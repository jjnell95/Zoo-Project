// A blueprint as a model on a table: the design built from the real parts, on a block cut out of its own ground. Only for pictures, so every thing in
// it is one plain mesh for one single frame.
import * as THREE from 'three';
import { LEVEL_H, type BarrierId, type BuildingId, type Prop, type Sim, type World } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { BUILDINGS, PATHS, PATH_IDS, PROPS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { coverOf } from '../sim/blueprint.ts';
import { wrap } from './view-batch.ts';
import { drawnGround, fenceFlip, tanked } from './view-blueprint.ts';
import { barrierMatrix, barrierShape, buildingShape, buildingSpot, facing, plantMatrix, propShape } from './view-objects.ts';
import { PATH_RISE, WATER_DROP } from './view-relief.ts';

export interface DioramaInks { solid: THREE.Material; leaf: THREE.Material; lit: THREE.Material; pane: THREE.Material; depth: THREE.Material }
const MOST = 700, DEEP = 0.55;                               // things shown at most, the biggest first, and how thick the block is
const rgb = (hex: string) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b] as [number, number, number]; };
const EARTH = rgb('#7A5638'), CLAY = rgb('#5B3E28'), KERB = rgb('#8F877B');

/** Fill `root` and say which points have to be in the picture. */
export function diorama(root: THREE.Object3D, p: Blueprint, inks: DioramaInks, clear: (() => void)[]): THREE.Vector3[] {
  const n = p.w * p.h, W = p.w + 1, cover = coverOf(p), points: THREE.Vector3[] = [], world = { w: p.w, h: p.h, heights: Uint8Array.from({ length: W * (p.h + 1) }, (_, v) => p.rise?.[v] ?? 0), terrain: new Uint8Array(n), path: new Uint8Array(n) } as World;
  for (let i = 0; i < n; i++) { if (p.soil[i]) world.terrain[i] = TERRAIN_IDS.indexOf(p.soil[i]!); if (p.path[i]) world.path[i] = PATH_IDS.indexOf(p.path[i]!) + 1; }
  const sim = { state: { world } } as unknown as Sim;

  /* ---- the block ---- */
  const pos: number[] = [], col: number[] = [], tri = (a: number[], b: number[], c: number[], k: [number, number, number], m = 1) => { pos.push(...a, ...b, ...c); for (let q = 0; q < 3; q++) col.push(k[0] * m, k[1] * m, k[2] * m); }, quad = (a: number[], b: number[], c: number[], d: number[], k: [number, number, number], m = 1) => { tri(a, b, c, k, m); tri(a, c, d, k, m); };
  const wet = (i: number) => !p.path[i] && !!p.soil[i] && !!TERRAIN[p.soil[i]!].water, there = (x: number, y: number) => x >= 0 && y >= 0 && x < p.w && y < p.h && cover[y * p.w + x] > 0, tops = new Map<string, [[number, number, number], [number, number, number]]>();
  const tone = (id: keyof typeof TERRAIN) => { let t = tops.get(id); if (!t) tops.set(id, t = [rgb(TERRAIN[id].color), rgb(TERRAIN[id].colorB)]); return t; };
  for (let i = 0; i < n; i++) {
    if (!cover[i]) continue; const x = i % p.w, y = Math.floor(i / p.w), path = p.path[i], up = path ? PATH_RISE : wet(i) ? -WATER_DROP : 0, at = (a: number, b: number, d = up) => [a, world.heights[b * W + a] * LEVEL_H + d, b];
    const lawn = !path && !p.soil[i] ? rgb('#8FA06A') : null, [a, b] = path ? [rgb(PATHS[path].color), rgb(PATHS[path].color)] : lawn ? [lawn, lawn] : tone(p.soil[i]!), mix = path ? 0 : hash2(x, y, 5) * 0.55, c = a.map((v, q) => v + (b[q] - v) * mix) as [number, number, number], shade = path ? ((x + y) % 2 ? 0.94 : 1) : 1;
    if (path || lawn) quad(at(x, y), at(x, y + 1), at(x + 1, y + 1), at(x + 1, y), c, shade);
    else for (let q = 0; q < 2; q++) for (let r = 0; r < 2; r++) {
      const v = (a1: number, b1: number) => [x + a1 / 2, groundY(world, x + a1 / 2, y + b1 / 2) + up, y + b1 / 2]; for (const [a1, b1] of [[q, r], [q, r + 1], [q + 1, r + 1], [q, r], [q + 1, r + 1], [q + 1, r]]) { pos.push(...v(a1, b1)); col.push(...drawnGround(p, i, a1, b1, 0.6 * hash2(2 * x + a1, 2 * y + b1, 5), c)); }
    }
    // The cut sides, and the small steps down to water and off a path.
    for (const [dx, dy, ax, ay, bx, by] of [[0, -1, 1, 0, 0, 0], [1, 0, 1, 1, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1]] as const) {
      const next = (y + dy) * p.w + x + dx; if (!there(x + dx, y + dy)) { quad(at(x + ax, y + ay), at(x + ax, y + ay, -0.12), at(x + bx, y + by, -0.12), at(x + bx, y + by), path ? KERB : c, 0.8); const foot = (q: number, r: number) => [q, -DEEP, r]; quad(at(x + ax, y + ay, -0.12), foot(x + ax, y + ay), foot(x + bx, y + by), at(x + bx, y + by, -0.12), dx ? CLAY : EARTH); } else { const low = p.path[next] ? PATH_RISE : wet(next) ? -WATER_DROP : 0; if (low < up) quad(at(x + ax, y + ay), at(x + ax, y + ay, low), at(x + bx, y + by, low), at(x + bx, y + by), path ? KERB : EARTH); }
    }
    for (const [a1, b1] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) { const v = at(a1, b1, 0); points.push(new THREE.Vector3(v[0], v[1], v[2]), new THREE.Vector3(v[0], -DEEP, v[2])); }
  }
  // A tank is full to a tile's height.
  const full = tanked(p); if (full.some(Boolean)) {
    const top: number[] = []; full.forEach((v, i) => { if (!v) return; const x = i % p.w, y = Math.floor(i / p.w), h = groundY(world, x + 0.5, y + 0.5) + 1; for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) top.push(x + a, h, y + b); });
    const g = new THREE.BufferGeometry(), sea = new THREE.MeshBasicMaterial({ color: '#7FD0DE', transparent: true, opacity: 0.34, depthWrite: false }); g.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); const o = new THREE.Mesh(g, sea); o.renderOrder = 2; root.add(o); clear.push(() => { g.dispose(); sea.dispose(); });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const soil = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), block = new THREE.Mesh(g, soil); block.castShadow = block.receiveShadow = true; root.add(block); clear.push(() => { g.dispose(); soil.dispose(); });

  /* ---- what stands on it ---- */
  const kept = new Map<THREE.BufferGeometry, THREE.BufferGeometry>(), own = (s: THREE.BufferGeometry) => { let o = kept.get(s); if (!o) { kept.set(s, o = wrap(s)); clear.push(() => o!.dispose()); } return o; };
  const put = (s: THREE.BufferGeometry | null | undefined, m: THREE.Material, at: THREE.Matrix4) => { if (!s) return; const o = new THREE.Mesh(own(s), m); o.matrixAutoUpdate = false; o.matrix.copy(at); if (m === inks.leaf) o.customDepthMaterial = inks.depth; o.castShadow = m === inks.solid || m === inks.leaf; o.receiveShadow = o.castShadow; root.add(o); }, mm = new THREE.Matrix4();
  for (const b of p.stands) { const s = buildingShape(b.def as BuildingId), o = buildingSpot(sim, b.def, b.x, b.y, b.rot), at = mm.makeRotationY(facing(b.rot)).setPosition(o.x, o.y, o.z); put(s.body, inks.solid, at); put(s.spin, inks.solid, at); put(s.glow, inks.lit, at); put(s.glass, inks.pane, at); points.push(new THREE.Vector3(o.x, o.y + BUILDINGS[b.def].height * 1.05, o.z)); }
  const gates = new Set(p.rooms.map(r => r.gate));
  for (const [e, id] of p.fence) { const s = barrierShape(id as BarrierId, gates.has(e)), at = barrierMatrix(sim, e, mm, 0, fenceFlip(p, e, id)); put(s.body, inks.solid, at); put(s.glass, inks.pane, at); points.push(new THREE.Vector3(at.elements[12], at.elements[13] + 0.9, at.elements[14])); }
  const big = (q: Omit<Prop, 'id'>) => PROPS[q.def].height * q.scale, plants = p.plants.length > MOST ? [...p.plants].sort((a, b) => big(b) - big(a)).slice(0, MOST) : p.plants;
  for (const q of plants) { const i = Math.floor(q.y) * p.w + Math.floor(q.x), y = groundY(world, q.x, q.y) - (wet(i) ? PROPS[q.def].needs === 'water' ? WATER_DROP - 0.004 : WATER_DROP : 0.012); put(propShape(q.def, 0, 'summer'), inks.leaf, plantMatrix(mm, q.def, q.x, y, q.y, q.rot, q.scale)); points.push(new THREE.Vector3(q.x, y + big(q), q.y)); }
  return points;
}
