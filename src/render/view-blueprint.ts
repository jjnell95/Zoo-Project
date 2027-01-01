import { tankDepth } from '../core/tank-depth.ts';
import { FILTERS, TANK_LIGHTS } from '../core/tank-light.ts';
import { passageModel } from './view-gallery.ts';
// A blueprint in hand, as it would stand: the ground it brings, its paths, and every fence, plant and building in it. Each kind of thing is one
// instanced draw, whatever the size of the blueprint, and nothing is worked out again until the pointer reaches another tile.
import * as THREE from 'three';
import { facadeKey } from '../content/architecture.ts';
import { TANK_DEPTH } from '../core/types.ts';
import type { BarrierId, BuildingId, EdgingId, Ghost, PaintId, PropId, Sim, World } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { BARRIER_IDS, BARRIERS, BUILDINGS, PATH_IDS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { coatOf } from '../content/paints.ts';
import { edgeInfo, edgeTiles, groundY, hEdge, inside, vEdge } from '../core/grid.ts';
import { lengthOf, type Span } from '../core/treetops.ts';
import { coverOf, roomTiles, standTiles } from '../sim/blueprint.ts';
import { printRopes, printZoo } from '../sim/print-zoo.ts';
import { noise } from '../sim/world.ts';
import { GROWS } from './models-edging.ts';
import { paintedColors } from './models-paint.ts';
import { flowOn, lay, type Flow } from './view-flow.ts';
import { fenceStains, pave, printBorders, printFlow } from './view-print-paths.ts';
import { ropeShape } from './view-ropes.ts';
import { ORDER } from './view-water.ts';
import { wrap } from './view-batch.ts';
import { plainer } from './view-lite.ts';
import type { Relief } from './view-relief.ts';
import { wetFaces, barrierMatrix, barrierShape, besidePath, buildingShape, buildingSpot, edgingShape, plantHeight, plantMatrix, propShape } from './view-objects.ts';
import type { Season } from './view-shade.ts';

type Stamp = Extract<Ghost, { kind: 'stamp' }>;
export interface Inks { solid: THREE.Material; leaf: THREE.Material }
type RGB = [number, number, number];
const tint = (hex: string) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b] as RGB; };
const SOIL = TERRAIN_IDS.map(t => tint(TERRAIN[t].color)), DARK = TERRAIN_IDS.map(t => tint(TERRAIN[t].colorB)), NO = tint('#EE3B28'), PALE = tint('#F6C4B4'), GONE = tint('#FFD02E'), SHORE = tint('#D8C08A'), DEEP = tint('#2F93AB'), SEA = tint('#49B4CC');
const MANY = 150, FAR = 44;                                  // parts in one design, and tiles across the picture, past which the plain copies of the models will do
const LIFT = 0.075, STRIDE = 24;                             // vertices to a tile: a two by two patch

/** The tiles inside the exhibits of a blueprint, so that its fences show their face to the guests as built ones do. */
const homes = new WeakMap<Blueprint, Uint8Array>();
function insideOf(p: Blueprint): Uint8Array { let h = homes.get(p); if (!h) { homes.set(p, h = new Uint8Array(p.w * p.h)); for (const r of p.rooms) for (const t of roomTiles(p, r)) h[t] = 1; } return h; }
export function fenceFlip(p: Blueprint, e: number, id: BarrierId): boolean {
  const [a, b] = edgeTiles(p, e), h = BARRIERS[id].tank?tanked(p):insideOf(p), n = a >= 0 && h[a] === 1, s = b >= 0 && h[b] === 1; if (n === s) return false;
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
export function drawnGround(p: Blueprint, i: number, a: number, b: number, light: number, other: RGB, out: RGB = [0, 0, 0], tintDepth=.66): RGB {
  const x = i % p.w, y = Math.floor(i / p.w), xs = a === 0 ? [x - 1, x] : a === 2 ? [x, x + 1] : [x], ys = b === 0 ? [y - 1, y] : b === 2 ? [y, y + 1] : [y]; let n = 0, water = 0, r = 0, g = 0, l = 0;
  for (const j of ys) for (const k of xs) { if (k < 0 || j < 0 || k >= p.w || j >= p.h) continue; const id = p.path[j * p.w + k] ? null : p.soil[j * p.w + k]; if (!id) continue; const s = TERRAIN_IDS.indexOf(id), c = SOIL[s], d = DARK[s]; n++; if (TERRAIN[id].water) water++; r += c[0] + (d[0] - c[0]) * light; g += c[1] + (d[1] - c[1]) * light; l += c[2] + (d[2] - c[2]) * light; }
  if (!n) { out[0] = other[0]; out[1] = other[1]; out[2] = other[2]; return out; }
  const shore = water && water < n ? 0.55 : 0, deep = tanked(p)[i] ? tintDepth : 0; out[0] = r / n; out[1] = g / n; out[2] = l / n;
  const bed=deep?lighting.get(p)?.[i]??DEEP:DEEP;
  for (let q = 0; q < 3; q++) { out[q] += (SHORE[q] - out[q]) * shore; out[q] += (bed[q] - out[q]) * deep; } return out;
}
const tanks = new WeakMap<Blueprint, Uint8Array>();
/** The tiles that will be under water behind glass. */
const palette=new Map(TANK_LIGHTS.map(key=>[key,tint(FILTERS[key].swatch)]));
const lighting=new WeakMap<Blueprint,(RGB|undefined)[]>();
const columns=new WeakMap<Blueprint,number[]>();
export function printDepth(p:Blueprint,i:number){
  tanked(p);
  return columns.get(p)?.[i]??TANK_DEPTH;
}
export function stretchPanel(m:THREE.Matrix4,p:Blueprint,e:number,id:BarrierId){
  if(!BARRIERS[id].tank)return;
  const [a,b]=edgeTiles(p,e);
  m.elements[5]*=(Math.max(printDepth(p,a),printDepth(p,b))+.13)/(TANK_DEPTH+.13);
}
export function tanked(p: Blueprint): Uint8Array {
  let t=tanks.get(p);
  if(t)return t;
  t=new Uint8Array(p.w*p.h); tanks.set(p,t);
  const depths:number[]=[];columns.set(p,depths);
  const colors:(RGB|undefined)[]=[];
  for(const r of p.rooms)if(r.salinity){
    const light=r.tankLight&&palette.get(r.tankLight);
    for(const i of roomTiles(p,r)){
      t[i]=1;depths[i]=tankDepth(r);
      if(light)colors[i]=light;
    }
  }
  if(colors.length)lighting.set(p,colors);
  return t;
}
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
    flowOn(w)?.fences?.fit(w, this.pos, tiles * STRIDE);
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.setDrawRange(0, tiles * STRIDE);
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}

/** The paving, drawn along its lines: as many triangles as that takes. */
class Walk {
  readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }));
  private pos: number[] = []; private col: number[] = [];
  constructor(root: THREE.Object3D) { this.mesh.frustumCulled = false; this.mesh.renderOrder = ORDER.marks - 0.4; this.mesh.visible = false; root.add(this.mesh); }
  lay(w: World, flow: Flow | null, tiles: readonly number[], look: (t: number) => { ink?: RGB; a: number }): void {
    this.mesh.visible = !!flow && tiles.length > 0; if (!flow || !tiles.length) return; const { pos, col } = this; pos.length = col.length = 0;
    for (const t of tiles) { const { ink, a } = look(t); pave(w, flow, t, LIFT, (p, q, r, c) => { pos.push(...p, ...q, ...r); for (let k = 0; k < 3; k++) col.push(c[0], c[1], c[2], a); }, ink); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}

/** Things of one kind, with where each of them stands. */
interface Row { base: THREE.BufferGeometry | null; cell: number; coat?: readonly [PaintId | null, PaintId | null]; mesh: THREE.InstancedMesh; place: (m: THREE.Matrix4, i: number, at: Setting) => boolean; n: number }
interface Setting { sim: Sim; relief: Relief; x: number; y: number }
/** A copy of a shape in its paint. */
const dyed = (g: THREE.BufferGeometry, coat?: Row['coat']) => { const o = wrap(g); if (coat && (coat[0] || coat[1])) o.setAttribute('color', paintedColors(g, coat[0], coat[1])); return o; };
const hidden = new THREE.Matrix4().makeScale(0, 0, 0), mm = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
const gather = <K, T>(list: readonly T[], key: (t: T) => K) => { const out = new Map<K, T[]>(); for (const t of list) { const k = key(t), l = out.get(k); if (l) l.push(t); else out.set(k, [t]); } return out; };

export class PrintGhost {
  /** The land with the drawing on it, and the lines of the paths there, for the outline drawn around it. */
  land: World | null = null; flow: Flow | null = null;
  private trims = new Map<string, THREE.InstancedMesh>(); private ropes: THREE.Mesh | null = null; private colors = '';
  readonly root = new THREE.Group(); private walk = new Walk(this.root); private slab = new Slab(this.root); private source = new Slab(this.root); private sea = new Slab(this.root, ORDER.ghost + 0.5); private rows: Row[] = [];
  private print: Blueprint | null = null; private season = ''; private key = ''; private bad: number[] | undefined; private from: Stamp['from']; private revision = -1;
  constructor(private inks: { good: Inks; bad: Inks }) {}
  hide(): void { if (!this.root.visible) return; this.root.visible = false; this.clear(); this.key = ''; this.print = null; this.from = undefined; this.land = this.flow = null; }
  private clear(): void { for (const r of this.rows) { r.mesh.removeFromParent(); r.mesh.geometry.dispose(); r.mesh.dispose(); } this.rows = []; for (const m of this.trims.values()) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } this.trims.clear(); this.tie([], this.inks.good); }
  /** The ropes that the climbing poles in it will tie. */
  private tie(spans: readonly Span[], ink: Inks): void {
    if (this.ropes) { this.ropes.removeFromParent(); this.ropes.geometry.dispose(); this.ropes = null; } if (!spans.length) return;
    this.ropes = new THREE.Mesh(ropeShape(spans.filter(r => lengthOf(r) > 0), false), ink.solid); this.ropes.frustumCulled = false; this.ropes.renderOrder = ORDER.ghost; this.root.add(this.ropes);
  }
  private hem(w: World, flow: Flow | null, tiles: { t: number; id: EdgingId }[], season: Season, ink: Inks): void {
    const all = flow && tiles.length ? printBorders(w, flow, tiles) : new Map<string, never>();
    for (const [k, m] of this.trims) if (!all.has(k)) m.visible = false;
    for (const [k, { id, kind, at }] of all) {
      let m = this.trims.get(k); if (!m || m.instanceMatrix.count < at.length) { m?.removeFromParent(); m?.geometry.dispose(); m?.dispose(); this.trims.set(k, m = new THREE.InstancedMesh(wrap(edgingShape(id, kind, season)), ink.solid, Math.ceil(at.length * 1.4))); m.frustumCulled = false; m.renderOrder = ORDER.ghost; this.root.add(m); }
      m.visible = true; m.material = GROWS.has(id) ? ink.leaf : ink.solid; m.count = at.length; at.forEach((o, i) => m!.setMatrixAt(i, o)); m.instanceMatrix.needsUpdate = true;
    }
  }
  private row(g: THREE.BufferGeometry | null | undefined, leaf: boolean, n: number, place: Row['place'], cell = 0.05, coat?: Row['coat']): void {
    if (!g || !n) return; const mesh = new THREE.InstancedMesh(dyed(g, coat), leaf ? this.inks.good.leaf : this.inks.good.solid, n); mesh.userData.leaf = leaf; mesh.frustumCulled = false; mesh.renderOrder = ORDER.ghost; this.root.add(mesh); this.rows.push({ base: g, cell, mesh, place, n, coat });
  }
  /** The same plain copies the park itself wears from far off, as they come off the bench. */
  private lighten(): void { for (const r of this.rows) { const p = r.base && plainer(r.base, r.cell); if (!p) continue; const g = dyed(p, r.coat); g.setDrawRange(0, p.userData.seen); r.mesh.geometry.dispose(); r.mesh.geometry = g; r.base = null; } }
  private furnish(sim: Sim, p: Blueprint, season: Season): void {
    this.clear();
    for (const list of gather(p.plants,g=>g.def+':'+(g.form??0)).values()){
      const {def,form}=list[0];
      this.row(propShape(def, form??0, season), true, list.length, (m, i, at) => { const g = list[i], [x, y] = besidePath(at.sim, def, at.x + g.x, at.y + g.y); if (!inside(at.sim.state.world, Math.floor(x), Math.floor(y))) return false; plantMatrix(m, def, x, plantHeight(at.relief, def, x, y, g.scale), y, g.rot, g.scale); return true; });
    }
    for (const list of gather(p.stands, b => `${b.def}/${!!b.schedule?.browse}/${facadeKey(b.facade)}/${coatOf(sim.state, b)}`).values()) { const { def } = list[0], coat = coatOf(sim.state, list[0]), s = buildingShape(def as BuildingId, list[0].facade,undefined,list[0].schedule?.browse); for (const g of [s.body, s.glow, s.spin, s.glass]) this.row(g, false, list.length, (m, i, at) => { const b = list[i], o = buildingSpot(at.sim, b.def, at.x + b.x, at.y + b.y, b.rot); m.compose(v.set(o.x, o.y, o.z), q.setFromAxisAngle(UP, o.turn), one); return true; }, 0.02, g === s.body || g === s.spin ? coat : undefined); }
    const gates = new Set(p.rooms.map(r => r.gate)), stains = fenceStains(p);
    const portals=p.rooms.some(r=>r.gallery||r.aviary)?passageModel(printZoo(p),(g,poses)=>{
      this.row(g,false,poses.length,(m,i,at)=>{
        const local=poses[i],w=at.sim.state.world,x=at.x+local.elements[12],z=at.y+local.elements[14];
        if(x<0||z<0||x>w.w||z>w.h)return false;
        m.copy(local).setPosition(x,groundY(w,x,z),z);
        return true;
      });
    }):undefined;
    for (const [k, list] of gather(portals?p.fence.filter(f=>!portals.has(f[0])):p.fence, f => `${f[1]}/${gates.has(f[0])}/${stains.get(f[0]) ?? ''}/${wetFaces(p,f[0],f[1],tanked(p))}`)) {
      const [id, gate, stain, wet] = k.split('/') as [BarrierId, string, PaintId | '', string], s = barrierShape(id, gate === 'true',0,+wet);
      for (const g of [s.body, s.glass]) this.row(g, false, list.length, (m, i, at) => { const e = list[i][0], w = at.sim.state.world, o = edgeInfo(p, e), x = at.x + o.x, y = at.y + o.y; if (x < 0 || y < 0 || (o.horizontal ? x >= w.w || y > w.h : x > w.w || y >= w.h)) return false; barrierMatrix(at.sim, o.horizontal ? hEdge(w, x, y) : vEdge(w, x, y), m, 0, fenceFlip(p, e, id)); stretchPanel(m,p,e,id);return true; }, 0.05, stain && g === s.body ? [stain, null] : undefined);
    }
  }
  show(sim: Sim, g: Stamp, relief: Relief, season: Season, span = 20): void {
    const { print: p } = g, w = sim.state.world, key = `${g.x},${g.y},${g.ok},${g.earth?.length ?? 0}`; this.root.visible = true;
    const colors = JSON.stringify(sim.state.colors ?? null), fresh = p !== this.print || season !== this.season || colors !== this.colors; if (fresh) { this.print = p; this.season = season; this.colors = colors; this.furnish(sim, p, season); }
    if (span > FAR || p.plants.length + p.fence.length + p.stands.length > MANY) this.lighten();
    if (!fresh && key === this.key && g.bad === this.bad && g.from === this.from && sim.edits === this.revision) return; this.key = key; this.bad = g.bad; this.from = g.from; this.revision = sim.edits;
    // The land as it will be: its hills, its ponds and its paths, for everything that stands on it.
    const next: World = { ...w, heights: g.earth ? w.heights.slice() : w.heights, terrain: w.terrain.slice(), path: w.path.slice(), barrier: w.barrier.slice() }; if (g.earth && g.ok) for (const [c, l] of g.earth) next.heights[c] = l;
    const cover = coverOf(p), tiles: number[] = []; for (let i = 0; i < cover.length; i++) { const x = g.x + i % p.w, y = g.y + Math.floor(i / p.w); if (!cover[i] || !inside(w, x, y)) continue; tiles.push(i); const t = y * w.w + x; if (p.soil[i]) next.terrain[t] = TERRAIN_IDS.indexOf(p.soil[i]!); next.path[t] = p.path[i] ? PATH_IDS.indexOf(p.path[i]!) + 1 : 0; }
    for (const [e, id] of p.fence) { const o = edgeInfo(p, e), x = g.x + o.x, y = g.y + o.y; if (x < 0 || y < 0 || (o.horizontal ? x >= w.w || y > w.h : x > w.w || y >= w.h)) continue; next.barrier[o.horizontal ? hEdge(w, x, y) : vEdge(w, x, y)] = BARRIER_IDS.indexOf(id) + 1; }
    const on = (i: number) => (g.y + Math.floor(i / p.w)) * w.w + g.x + i % p.w, walls = p.stands.filter(b => !BUILDINGS[b.def].onPath).flatMap(b => standTiles(p, b)), here = new Set(tiles), flow = printFlow(relief, next, p, g.x, g.y, walls.filter(i => here.has(i)).map(on)); if (flow) lay(next, flow); this.land = next; this.flow = flow;
    const at: Setting = { sim: Object.create(sim, { state: { value: { ...sim.state, world: next } } }) as Sim, relief: Object.create(relief, { world: { value: next } }) as Relief, x: g.x, y: g.y }, ink = g.ok ? this.inks.good : this.inks.bad, paved = tiles.filter(i => p.path[i]);
    for (const r of this.rows) { r.mesh.material = r.mesh.userData.leaf ? ink.leaf : ink.solid; for (let i = 0; i < r.n; i++) r.mesh.setMatrixAt(i, r.place(mm, i, at) ? mm : hidden); r.mesh.instanceMatrix.needsUpdate = true; }
    const bad = new Set(g.bad ?? []);
    const soils = tiles.filter(i => !p.path[i] || p.soil[i]);
    this.slab.lay(soils.length, k => { const i = soils[k], t = on(i), no = bad.has(t); return { x: t % w.w, y: Math.floor(t / w.w), up: LIFT, inset: 0, c: no ? NO : !g.ok ? PALE : SOIL[next.terrain[t]], ground: g.ok && !no ? p : undefined, i, a: no ? 0.5 : !g.ok ? 0.26 : 0.9 }; }, next);
    this.walk.lay(next, flow, paved.map(on), t => (bad.has(t) ? { ink: NO, a: 0.62 } : !g.ok ? { ink: PALE, a: 0.3 } : { a: 0.97 }));
    this.hem(next, flow, p.edging ? paved.flatMap(i => (p.edging![i] ? [{ t: on(i), id: p.edging![i]! }] : [])) : [], season, ink);
    // The ropes hang as they do over the ground of the drawing, each end as much higher or lower as the land is here.
    const net = g.ok ? printRopes(p) : null, up = (x: number, y: number, base: number) => { let top = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) top = Math.max(top, groundY(next, Math.floor(g.x + x) + i, Math.floor(g.y + y) + j)); return top - base; };
    this.tie(net ? net.ropes.map(r => ({ x0: g.x + r.x0, y0: g.y + r.y0, h0: r.h0 + up(r.x0, r.y0, r.a.base), x1: g.x + r.x1, y1: g.y + r.y1, h1: r.h1 + up(r.x1, r.y1, r.b.base) })) : [], ink);
    // A tank is shown full.
    const deep = tanked(p), pool = g.ok ? tiles.filter(i => deep[i]) : []; this.sea.lay(pool.length, k => ({ x: g.x + pool[k] % p.w, y: g.y + Math.floor(pool[k] / p.w), up: printDepth(p,pool[k]), inset: 0, c: lighting.get(p)?.[pool[k]]??SEA, a: 0.3 }), next);
    const old = g.from ?? []; this.source.lay(old.length, k => ({ x: old[k] % w.w, y: Math.floor(old[k] / w.w), up: LIFT, inset: 0.05, c: GONE, a: 0.42 }), w);
  }
  dispose(): void { this.clear(); this.walk.dispose(); this.slab.dispose(); this.source.dispose(); this.sea.dispose(); }
}
