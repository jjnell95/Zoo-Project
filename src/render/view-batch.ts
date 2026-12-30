// Two ways of drawing many things at once. Pool: one shape, any number of copies, culled by hand (plants, barriers).
// Batch: many shapes, a few copies each, in a single call (buildings and furniture).
import * as THREE from 'three';
import type { Rig } from './view-camera.ts';
import { plainer } from './view-lite.ts';

/** The part of the world worth drawing, a little larger than the picture so shadows and small pans are covered. */
export class Culler {
  private x = 0; private y = 0; private z = 0; private rx = 1; private rz = 0; private ux = 0; private uy = 1; private uz = 0; private hw = 1e9; private hh = 1e9;
  /** The picture itself with room for a short pan. With shadows on it is much the smaller of the two; without, they are one and the same. */
  private nx = 0; private ny = 0; private nz = 0; private nw = 1e9; private nh = 1e9;
  version = 0;
  /** How plain a copy will do: 0 as drawn, 1 once a tile is under `plain` device pixels, 2 under half that. */
  level = 0;
  /** People are so small that a single figure will do for each. */
  far = false;
  /** Close enough to count buttons: a tile is close to a hundred device pixels. */
  close = false;
  /** Below this many device pixels a tile, the first plain copy takes over. */
  plain = 62;
  private withShadows = true;
  /** Keep enough margin for shadows from just off screen. Figures can use their own radius in unlit mode. */
  get figureMargin(): number { return this.withShadows ? -2 : 0.86; }
  /** Refit when the picture has drifted out of the padded area. `dots` is device pixels per tile. */
  update(r: Rig, dots = Infinity, shadows = true, viewScale = 1, retain = false): void {
    const at = (k: number) => (this.plain / k) * (this.level >= k ? 1.1 : 1); this.level = dots < at(2) ? 2 : dots < at(1) ? 1 : 0; this.far = dots < this.plain * (this.far ? 0.71 : 0.66); this.close = dots > this.plain * (this.close ? 1.42 : 1.55);
    const hw = r.span * viewScale / 2, hh = hw / r.aspect, turned = Math.abs(r.right.x - this.rx) + Math.abs(r.right.z - this.rz) + Math.abs(r.up.y - this.uy) > 1e-4;
    const holds = (x: number, y: number, z: number, w: number, h: number, reserve: number, pad: number) => { const dx = r.x - x, dz = r.y - z, u = dx * this.rx + dz * this.rz, v = dx * this.ux + dz * this.uz + (r.datum - y) * this.uy; return Math.abs(u) + hw < w - reserve && Math.abs(v) + hh < h - reserve && (retain || w < hw * 1.25 + pad * 1.6); };
    const reserve = shadows ? 3.2 : 0.32, pad = shadows ? 4.5 : 1.2, extra = shadows ? 0.08 : 0.025;
    const wide = shadows === this.withShadows && !turned && holds(this.x, this.y, this.z, this.hw, this.hh, reserve, pad);
    if (wide && (!shadows || holds(this.nx, this.ny, this.nz, this.nw, this.nh, 0.32, 1.2))) return;
    this.withShadows = shadows;
    if (!wide) { this.x = r.x; this.y = r.datum; this.z = r.y; this.rx = r.right.x; this.rz = r.right.z; this.ux = r.up.x; this.uy = r.up.y; this.uz = r.up.z; this.hw = hw + pad + hw * extra; this.hh = hh + pad + hh * extra; }
    this.nx = r.x; this.ny = r.datum; this.nz = r.y; this.nw = shadows ? hw + 1.2 + hw * 0.025 : this.hw; this.nh = shadows ? hh + 1.2 + hh * 0.025 : this.hh; this.version++;
  }
  /** In the picture, or near enough to be panned into it before the next refit. What `sees` takes in beyond this is only there to throw its shadow. */
  shows(x: number, y: number, z: number, r: number): boolean {
    const dx = x - this.nx, dy = y - this.ny, dz = z - this.nz;
    return Math.abs(dx * this.rx + dz * this.rz) < this.nw + r && Math.abs(dx * this.ux + dy * this.uy + dz * this.uz) < this.nh + r;
  }
  sees(x: number, y: number, z: number, r: number): boolean {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    return Math.abs(dx * this.rx + dz * this.rz) < this.hw + r && Math.abs(dx * this.ux + dy * this.uy + dz * this.uz) < this.hh + r;
  }
}

/** The same numbers under a new handle. Attributes shared between two geometries lose their GPU buffer when either is disposed, so every user takes its own. */
export function wrap(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const o = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) { const a = g.attributes[k] as THREE.BufferAttribute; o.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized)); }
  if (g.index) o.setIndex(new THREE.BufferAttribute(g.index.array, 1)); o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; if (g.userData.cast) o.userData.cast = g.userData.cast; return o;
}
export interface Slot { pool: Pool | null; i: number }
/** Smallest detail kept by the two plain copies of a shape, in tiles. */
const CELLS = [0.05, 0.105] as const;
/** Buildings are few and full of signs and stripes, so they give up less. */
const HOUSE = [0.02, 0.045] as const;
/** Distant park copies can be cut before their model enters the view.
 * A visible model always takes priority over this speculative work. */
export function prepareShape(g:THREE.BufferGeometry,house=false) {
  plainer(g,house?HOUSE[1]:CELLS[1],0,true);
}
/** `castTo` is the last level at which the shape still throws a shadow. */
export interface PoolOpts { material: THREE.Material; depth?: THREE.Material; cast?: boolean; receive?: boolean; order?: number; castTo?: number }
export class Pool {
  readonly slots: Slot[] = [];
  private mats = new Float32Array(16 * 16); private inst = new Float32Array(4 * 16);
  private mesh: THREE.InstancedMesh | null = null; private readonly geos: (THREE.BufferGeometry | undefined)[] = []; private aInst: THREE.InstancedBufferAttribute | null = null;
  private level = 0; private fitted = true; private dirty = true; private seen = -1; private readonly c: THREE.Vector3; private readonly r: number;
  /** Copies in the picture come first in the list and are all the main pass draws. The lamp draws `cast` of them: those, and the ones waiting off screen whose shadows may reach in. */
  private shown = 0; private cast = 0; private readonly beyond: number[] = [];
  constructor(private parent: THREE.Object3D, private base: THREE.BufferGeometry, private o: PoolOpts) { if (!base.boundingSphere) base.computeBoundingSphere(); this.c = base.boundingSphere!.center; this.r = base.boundingSphere!.radius; }
  add(slot: Slot, m: THREE.Matrix4, r: number, g: number, b: number, state: number): void {
    const i = this.slots.length;
    if ((i + 1) * 16 > this.mats.length) { const a = new Float32Array(this.mats.length * 2); a.set(this.mats); this.mats = a; const c = new Float32Array(this.inst.length * 2); c.set(this.inst); this.inst = c; }
    this.slots.push(slot); slot.pool = this; slot.i = i; m.toArray(this.mats, i * 16); this.inst.set([r, g, b, state], i * 4); this.dirty = true;
  }
  remove(slot: Slot): void {
    const i = slot.i, last = this.slots.length - 1;
    if (i !== last) { const s = this.slots[last]; this.slots[i] = s; s.i = i; this.mats.copyWithin(i * 16, last * 16, last * 16 + 16); this.inst.copyWithin(i * 4, last * 4, last * 4 + 4); }
    this.slots.pop(); slot.pool = null; slot.i = -1; this.dirty = true;
  }
  move(i: number, m: THREE.Matrix4): void { m.toArray(this.mats, i * 16); this.dirty = true; }
  state(i: number, v: number): void { if (this.inst[i * 4 + 3] === v) return; this.inst[i * 4 + 3] = v; this.dirty = true; }
  tint(i: number, [r, g, b]: readonly [number, number, number]): void { this.inst.set([r, g, b], i * 4); this.dirty = true; }
  /** Tint and state of a copy, to carry over when it changes shape. */
  read(i: number, m: THREE.Matrix4): [number, number, number, number] { m.fromArray(this.mats, i * 16); const k = i * 4; return [this.inst[k], this.inst[k + 1], this.inst[k + 2], this.inst[k + 3]]; }
  private room(n: number): THREE.InstancedMesh {
    if (this.mesh && n * 16 <= this.mesh.instanceMatrix.array.length) return this.mesh;
    const cap = Math.max(8, Math.ceil(n * 1.5)); this.free();
    const g = this.geos[0] = wrap(this.base);
    this.aInst = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.aInst.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aInst', this.aInst);
    const m = this.mesh = new THREE.InstancedMesh(g, this.o.material, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false;
    m.receiveShadow = this.o.receive ?? true; m.renderOrder = this.o.order ?? 0; if (this.o.depth) m.customDepthMaterial = this.o.depth;
    m.onBeforeShadow = () => { m.count = this.cast; m.geometry.setDrawRange(0, m.geometry.userData.cast ?? Infinity); }; m.onAfterShadow = () => { m.count = this.shown; m.geometry.setDrawRange(0, m.geometry.userData.seen ?? Infinity); };
    // Distance copies share a silhouette. The detail queue can finish
    // between captures without invalidating a still, full-detail grove.
    m.userData.backdropShape=this.base.id;
    this.parent.add(m); this.fit(); for (const c of CELLS) plainer(this.base, c, 0, true); return m;
  }
  /** Put on the plainest copy the distance allows that has been made. */
  private fit(): void {
    const m = this.mesh; if (!m) return; let l = this.level; m.castShadow = (this.o.cast ?? true) && l <= (this.o.castTo ?? 2);
    for (; l > 0; l--) { if (this.geos[l]) break; const p = plainer(this.base, CELLS[l - 1]); if (!p) continue; const g = this.geos[l] = wrap(p); g.userData.seen = p.userData.seen; g.setAttribute('aInst', this.aInst!); g.setDrawRange(0, p.userData.seen); break; }
    m.geometry = this.geos[l]!; this.fitted = l === this.level;
  }
  /** Pack the visible copies together. Skipped unless something moved or the picture did. */
  commit(cull: Culler): void {
    if (this.level !== cull.level || !this.fitted) { this.level = cull.level; this.fit(); }
    if (!this.dirty && this.seen === cull.version) return;
    this.dirty = false; this.seen = cull.version;
    const n = this.slots.length; if (!n) { this.free(); return; }
    const mesh = this.room(n), out = mesh.instanceMatrix.array as Float32Array, inst = this.aInst!.array as Float32Array, M = this.mats, c = this.c, beyond = this.beyond; let k = 0, late = 0;
    // A fence can wear or be repaired on the other side of the park.
    // Repacking that pool needn't upload an identical visible prefix or
    // invalidate a cached landscape on a stationary camera.
    let changed=false;
    const put = (i: number) => {
      const o = i * 16, q = k * 16;
      for (let j = 0; j < 16; j++) {
        if(out[q+j]!==M[o+j])changed=true;
        out[q+j]=M[o+j];
      }
      const e = i * 4, f = k * 4;
      for (let j=0;j<4;j++) {
        if(inst[f+j]!==this.inst[e+j])changed=true;
        inst[f+j]=this.inst[e+j];
      }
      k++;
    };
    for (let i = 0; i < n; i++) {
      const o = i * 16, x = M[o] * c.x + M[o + 4] * c.y + M[o + 8] * c.z + M[o + 12], y = M[o + 1] * c.x + M[o + 5] * c.y + M[o + 9] * c.z + M[o + 13], z = M[o + 2] * c.x + M[o + 6] * c.y + M[o + 10] * c.z + M[o + 14];
      // Same bound as Matrix4.getMaxScaleOnAxis, without unpacking each
      // instance. A long local Z axis can reach back into the picture.
      const reach = this.r * Math.sqrt(Math.max(
        M[o] ** 2 + M[o + 1] ** 2 + M[o + 2] ** 2,
        M[o + 4] ** 2 + M[o + 5] ** 2 + M[o + 6] ** 2,
        M[o + 8] ** 2 + M[o + 9] ** 2 + M[o + 10] ** 2,
      ));
      if (!cull.sees(x, y, z, reach)) continue;
      if (cull.shows(x, y, z, reach)) put(i); else beyond[late++] = i;
    }
    this.shown = k; for (let j = 0; j < late; j++) put(beyond[j]); this.cast = k;
    mesh.count = this.shown; mesh.visible = k > 0;
    if (!k || !changed) return;
    mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, k * 16); mesh.instanceMatrix.needsUpdate = true;
    this.aInst!.clearUpdateRanges(); this.aInst!.addUpdateRange(0, k * 4); this.aInst!.needsUpdate = true;
  }
  private free(): void { if (this.mesh) { this.parent.remove(this.mesh); this.mesh.dispose(); for (const g of this.geos) g?.dispose(); this.geos.length = 0; this.mesh = null; } }
  dispose(): void { this.free(); this.slots.length = 0; }
}

const white = new THREE.Vector4(1, 1, 1, 1), tint = new THREE.Vector4(), spot = new THREE.Matrix4(), REACH = 8;
/** Growable BatchedMesh. The colour texture keeps four numbers per copy: tint and state. `userData.edits` counts the changes to what it shows in or near the picture, for whoever keeps a picture of it. */
export class Batch {
  private readonly sources: THREE.BufferGeometry[] = [];
  static readonly owners = new WeakMap<THREE.BatchedMesh, Batch>();
  /** Visit the exact detail level currently in use, including pending simplifications. */
  visit(draw:(shape:THREE.BufferGeometry,m:THREE.Matrix4,c:THREE.Vector4)=>void) {
    const b = this.mesh;
    for(let i=0;i<this.shapeOf.length;i++) {
      if(this.shapeOf[i]<0||!b.getVisibleAt(i)) continue;
      b.getMatrixAt(i,spot);
      const e = spot.elements;
      if(this.cull&&!this.cull.shows(e[12], e[13], e[14],REACH)) continue;
      b.getColorAt(i,tint as unknown as THREE.Color);
      draw(this.sources[b.getGeometryIdAt(i)],spot,tint);
    }
  }
  private mesh: THREE.BatchedMesh; private readonly ids = new Map<string, number>(); private used = 0; private verts = 24000;
  /** By shape: the geometry itself and its two plain copies, made when first wanted. By instance: its shape. */
  private readonly shapes: { base: THREE.BufferGeometry; at: number[]; lite?: THREE.BufferGeometry }[] = []; private readonly shapeOf: number[] = []; private level = 0; private rough = false; private cull: Culler | null = null;
  constructor(private parent: THREE.Object3D, material: THREE.Material, o: { cast: boolean; order?: number; depth?: THREE.Material; stationary?: boolean }) {
    const m = this.mesh = new THREE.BatchedMesh(64, this.verts, 0, material); Batch.owners.set(m,this); m.userData.stationary = o.stationary; m.userData.backdropShape=m.id; m.userData.edits = 0; m.sortObjects = false; m.frustumCulled = false; m.perObjectFrustumCulled = true; m.castShadow = o.cast; m.receiveShadow = o.cast; m.renderOrder = o.order ?? 0; m.visible = false; if (o.depth) m.customDepthMaterial = o.depth; parent.add(m);
  }
  /** `lite` is a plain copy made by hand, for when it is a few pixels tall. Such a shape is drawn in full until then. */
  shape(key: string, make: () => THREE.BufferGeometry, lite?: () => THREE.BufferGeometry): number {
    const have = this.ids.get(key); if (have !== undefined) return have;
    const id = this.shapes.length; this.shapes.push({ base: make(), at: [], lite: lite?.() }); this.ids.set(key, id); return id;
  }
  private geometry(shape: number, level = this.level): number {
    const s = this.shapes[shape]; if (s.lite && level === 1) level = 0; const have = s.at[level]; if (have !== undefined) return have;
    const g = level === 2 && s.lite ? s.lite : level ? plainer(s.base, HOUSE[level - 1]) : s.base; if (!g) { this.rough = true; return this.geometry(shape, level - 1); }
    const n = g.attributes.position.count; if (this.used + n > this.verts) { this.verts = Math.ceil((this.used + n) * 1.6); this.mesh.setGeometrySize(this.verts, 0); }
    this.used += n; const id = this.mesh.addGeometry(g); this.sources[id] = g; return (s.at[level] = id);
  }
  /** Swap every copy for one as plain as the distance allows. */
  commit(cull: Culler): void {
    this.cull = cull; if (cull.level === this.level && !this.rough) return;
    if(this.level!==cull.level)this.mesh.userData.edits++;
    this.level = cull.level; this.rough = false;
    for (let i = 0; i < this.shapeOf.length; i++) if (this.shapeOf[i] >= 0) this.mesh.setGeometryIdAt(i, this.geometry(this.shapeOf[i]));
  }
  add(shape: number, m: THREE.Matrix4): number {
    if (this.mesh.instanceCount + 1 > this.mesh.maxInstanceCount) this.mesh.setInstanceCount(this.mesh.maxInstanceCount * 2);
    const i = this.mesh.addInstance(this.geometry(shape)); this.shapeOf[i] = shape; this.mesh.setMatrixAt(i, m); this.paint(i, white); this.mesh.visible = true; return i;
  }
  move(i: number, m: THREE.Matrix4): void { this.touch(i); this.mesh.setMatrixAt(i, m); this.touch(i); }
  /** The typings know colours only, but the store behind them holds four floats. */
  private paint(i: number, v: THREE.Vector4): void { this.mesh.setColorAt(i, v as unknown as THREE.Color); this.touch(i); }
  /** A copy changed. Far outside the picture that is nobody's concern: REACH is more than half of the largest building. Nobody keeps a picture of what turns all the time. */
  private touch(i: number): void { if (!this.mesh.userData.stationary) return; const e = this.mesh.getMatrixAt(i, spot).elements; if (!this.cull || this.cull.shows(e[12], e[13], e[14], REACH)) this.mesh.userData.edits++; }
  look(i: number, r: number, g: number, b: number, state: number): void { this.paint(i, tint.set(r, g, b, state)); }
  remove(i: number): void { this.touch(i); this.mesh.deleteInstance(i); this.shapeOf[i] = -1; if (!this.mesh.instanceCount) this.mesh.visible = false; }
  dispose(): void { this.parent.remove(this.mesh); this.mesh.dispose(); }
}
