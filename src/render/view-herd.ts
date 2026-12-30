// Animals arrive as one instanced mesh per body part per species: easy to animate, but hundreds of draw calls.
// This keeps those meshes out of the picture and draws every part of every animal in a single call instead. Each vertex
// carries the number of its part, and the parts' matrices travel in one small texture. The vertex buffer is rebuilt only
// when an animal comes, goes or grows up. Up close every part is drawn rounded off, with corners shared, so that a smooth animal costs the
// machine no more corners than a faceted one did. From further off, and for shadows always, copies of its few plain facets do.
import * as THREE from 'three';
import { BEND_FLOATS, SKIN_VERTEX } from './animals-skin.ts';
import { soften } from './kit.ts';
import { Shade, patch } from './view-shade.ts';
import { plainer } from './view-lite.ts';
import { PIGMENT } from './view-pigment.ts';
import { combLocks } from './animals-locks.ts';
import { INDIVIDUAL, PRINT_COLOR, PRINT_PARS, PRINT_VERTEX, plates, projectPattern } from './view-pattern.ts';
import { COAT_PARS, COAT_COLOR, COAT_NORMAL, COAT_LIGHT, coatMap } from './view-coat.ts';
import { shadowOnly } from './view-light.ts';

const PARS = /* glsl */`
attribute float aPart; uniform highp sampler2D uParts; varying vec3 vTint; varying vec3 vHair; varying vec3 vCoatNormal; varying float vCoatSeed; varying float vSurface;
mat4 partMatrix(){ int i = int(aPart + 0.5); int x = (i & 63) * 4, y = i >> 6; vec4 a = texelFetch(uParts, ivec2(x, y), 0), b = texelFetch(uParts, ivec2(x + 1, y), 0), c = texelFetch(uParts, ivec2(x + 2, y), 0), t = texelFetch(uParts, ivec2(x + 3, y), 0); vCoatSeed = t.w; vTint = vec3(a.w, b.w, c.w); return mat4(vec4(a.xyz, 0.0), vec4(b.xyz, 0.0), vec4(c.xyz, 0.0), vec4(t.xyz, 1.0)); }
`;
const HIDDEN = 31, ROW = 64;
/** Plain copies of a part: the smallest detail kept, in tiles, and how many times that a marking must measure to stay. The last is for shadows, which have no markings. */
const CUTS = [[0.01, 2], [0.032, 3.6], [0.04, 99]] as const, DARK = 3;
/** The level above them all, for the wildlife camera: more corners, so that no outline shows a straight edge. From how large a tile, against the size at which plain copies come in, the most parts there may be in the picture
 *  (about a dozen animals: a herd that fills it is seen at the everyday size anyway), and the milliseconds a frame may spend on making it. */
const CLOSE = 4, CLOSE_FROM = 4, CLOSE_MOST = 176, CLOSE_MS = 7;
let deadline = 0;
/** One part at one level of detail, ready to be copied: corners that are alike are shared. */
interface Mould { pattern?: Uint16Array; n: number; coat: number; pos: Float32Array; nor: Int8Array; col: Uint8Array; idx: Uint32Array }
const moulds = new WeakMap<THREE.BufferGeometry, (Mould | null)[]>(), rough = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const facets = (g: THREE.BufferGeometry): THREE.BufferGeometry => { let r = rough.get(g); if (!r) rough.set(g, r = (g.userData.rough as undefined | (() => THREE.BufferGeometry))?.() ?? g); return r; };
function cast(g: THREE.BufferGeometry): Mould {
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index, count = I ? I.count : P?.count ?? 0, pos = new Float32Array(count * 3), nor = new Int8Array(count * 3), col = new Uint8Array(count * 3), idx = new Uint32Array(count); let n = 0;
  let size = 16; while (size < count * 2) size *= 2; const slot = new Int32Array(size).fill(-1), grid = (v: number) => Math.round(v * 4096) | 0;
  for (let i = 0; i < count; i++) {
    // Square roots keep dark coats from banding in eight bits. The shader squares them back.
    const s = I ? I.getX(i) : i, x = P.getX(s), y = P.getY(s), z = P.getZ(s), a = Math.round(N.getX(s) * 42) * 3, b = Math.round(N.getY(s) * 42) * 3, c = Math.round(N.getZ(s) * 42) * 3, r = Math.sqrt(C.getX(s)) * 255 + 0.5 | 0, q = Math.sqrt(C.getY(s)) * 255 + 0.5 | 0, u = Math.sqrt(C.getZ(s)) * 255 + 0.5 | 0, gx = grid(x), gy = grid(y), gz = grid(z);
    let h = (Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663) ^ Math.imul(gz, 83492791) ^ Math.imul(a * 65536 + b * 256 + c, 2654435) ^ Math.imul(r * 65536 + q * 256 + u, 40503)) & (size - 1), v = slot[h];
    while (v >= 0 && !(grid(pos[v * 3]) === gx && grid(pos[v * 3 + 1]) === gy && grid(pos[v * 3 + 2]) === gz && nor[v * 3] === a && nor[v * 3 + 1] === b && nor[v * 3 + 2] === c && col[v * 3] === r && col[v * 3 + 1] === q && col[v * 3 + 2] === u)) v = slot[h = (h + 1) & (size - 1)];
    if (v < 0) { v = slot[h] = n++; pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor[v * 3] = a; nor[v * 3 + 1] = b; nor[v * 3 + 2] = c; col[v * 3] = r; col[v * 3 + 1] = q; col[v * 3 + 2] = u; } idx[i] = v;
  }
  return { n, coat: 255, pos: pos.slice(0, n * 3), nor: nor.slice(0, n * 3), col: col.slice(0, n * 3), idx };
}
/** The mould for a level, or null while its plain copy is still being made. `userData.scale` is tiles per unit of the drawing. */
function mouldOf(g: THREE.BufferGeometry, level: number): Mould | null {
  const coated = (geo: THREE.BufferGeometry) => {
    const mould = cast(geo);
    mould.coat = g.userData.coat ?? 255;
    if (level !== DARK && g.userData.pattern) mould.pattern = projectPattern(g.userData.pattern, mould.pos, mould.col);
    if ((!level || level === CLOSE) && !g.userData.pattern && geo.userData.loose?.length)
      combLocks(mould.pattern = new Uint16Array(mould.n*2),geo.userData.loose,geo.userData.mirrored,mould.idx);
    if ((!level || level === CLOSE) && geo.userData.eyelids) {
      // On the head, unused UVs carry the signed distance to the closed
      // lid. Look up the welded vertex after the eye discs are indexed.
      const uv = mould.pattern ??= new Uint16Array(mould.n*2);
      for (const [corner, delta] of geo.userData.eyelids) {
        const i = mould.idx[corner]*2;
        uv[i] = 0;
        uv[i+1] = Math.max(1, Math.min(65535, 32768 + Math.round(delta*65536)));
      }
    }
    return mould;
  };
  let l = moulds.get(g); if (!l) moulds.set(g, l = []); const have = l[level]; if (have) return have; if (!level || !g.attributes.position?.count) return (l[level] = coated(g));
  if (level === CLOSE) { const make = g.userData.close as undefined | ((until: number) => THREE.BufferGeometry | null), near = make ? make(deadline) : g; return near && performance.now() <= deadline ? (l[level] = coated(near)) : null; }
  const q = plainer(facets(g), CUTS[level - 1][0] / (g.userData.scale ?? 1), CUTS[level - 1][1]); return q ? (l[level] = coated(soften(q))) : null;
}

// Each shape owns a contiguous run of identical copies in each pass.
interface Run {
  shape: number; capacity: number; drawn: number; visible: number;
  first: number; shadow: number; lit: Mould; dark?: Mould;
}

/** Retain any writes still pending if the renderer skipped the last draw. */
function upload(buf: THREE.BufferAttribute, from: number, end: number): void {
  if (from >= end) return;
  const pending = buf.updateRanges[0];
  if (pending) {
    from = Math.min(from, pending.start);
    end = Math.max(end, pending.start + pending.count);
    buf.clearUpdateRanges();
  }
  buf.addUpdateRange(from, end - from);
  buf.needsUpdate = true;
}

export class Herd {
  private readonly runs: Run[] = [];
  private capacity = 0;
  /** Hand this to the animal renderer as its scene. Anything in it that cannot be merged is drawn as it is. */
  readonly pen = new THREE.Scene();
  private readonly bends = { value: null as THREE.DataTexture | null };
  private readonly parts = { value: null as THREE.DataTexture | null }; private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>; private readonly depth: THREE.MeshDepthMaterial;
  private sign: number[] = []; private readonly list: THREE.InstancedMesh[] = []; private level = 0; private main = 0; private cast = 0; private dark = false; private shadows = true; private waiting = false;
  /** The CPU pass can paint from joint frames directly. No concatenation,
   * repacking or upload. Each limb can take its lighter mesh as soon as
   * it is ready, even if the animal next door just came into view. */
  private readonly plainParts = new WeakMap<THREE.BufferGeometry,THREE.BufferGeometry[]>();
  direct(pixels:number, draw:(mesh:THREE.InstancedMesh,g:THREE.BufferGeometry)=>void) {
    this.mesh.visible=false;
    const level=pixels<46 ? 2 : pixels<86 ? 1 : 0;
    for (const o of this.pen.children) if (this.fits(o)) {
      o.layers.set(HIDDEN);
      if (!o.count) continue;
      const g=o.geometry;
      if(!level) { draw(o,g); continue; }
      let levels=this.plainParts.get(g);
      if(!levels)this.plainParts.set(g,levels=[]);
      const known=levels[level];
      if(known) { draw(o,known);continue; }
      const rough=facets(g);
      const [edge,min]=CUTS[level-1];
      const cut=plainer(rough,edge/(g.userData.scale??1),min);
      if(cut) levels[level]=cut;
      draw(o,cut??rough);
    }
  }
  /** A capture should show the requested mesh after deferred work. */
  detail(){return this.waiting?'pending':this.level===CLOSE?'close':this.level?'distant':'normal';}
  constructor(private scene: THREE.Scene, shade: Shade) {
    const m = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), shade, {
      key: 'herd', byWater: true, uniforms: { uParts: this.parts, uBends: this.bends, uCoats: coatMap, ...plates }, vertexPars: PARS + SKIN_VERTEX + PRINT_VERTEX + INDIVIDUAL + 'varying float vPigment;',
      // The normal and the position must turn with the very same joint.
      // The columns are orthogonal but a stretched joint can have unequal axes.
      vertexNormal: `
        mat4 pm = partMatrix();
        mat3 axes = mat3(pm);
        vec3 squares = vec3(dot(axes[0],axes[0]), dot(axes[1],axes[1]), dot(axes[2],axes[2]));
        vCoatNormal = objectNormal;
        vec3 pose = position;
        vHair = position;
        if (vTint.b >= 4.) {
          vTint.b -= 4.;
          bendSkin(pose,objectNormal);
        }
        objectNormal = axes * (objectNormal / max(squares, vec3(1e-9)));`,
      vertexBegin: `
        float water = floor(vTint.g * .25);
        vTint.g -= water * 4.;
        vSurface = water * .025;
        float blink = floor(vTint.r * .25);
        vTint.r -= blink * 4.;
        if (blink > 0. && aPattern.x == 0. && aPattern.y > 0.) {
          float shut = blink * .0625;
          pose.y += (aPattern.y - .5) * shut * .87;
          vTint *= 1. - .992*shut;
        }
        transformed = (pm * vec4(pose, 1.0)).xyz;
        // The integer part is the coat color, the fraction the stable
        // pattern seed. One draw still carries the whole herd.
        vPigment = floor(vCoatSeed);
        vCoatSeed = fract(vCoatSeed);
        vPattern = aPattern.x == 1. ? strandUV(aPattern.y) : individual(aPattern, vCoatSeed);`,
      fragmentPars: 'varying vec3 vTint; varying float vPigment;' + COAT_PARS + PRINT_PARS + PIGMENT,
      color: 'float coat = vColor.a; diffuseColor = vec4(vColor.rgb * vColor.rgb, 1.0); vec3 printTint = vec3(1.);' +
        PRINT_COLOR + 'diffuseColor.rgb = colorway(diffuseColor.rgb,vPigment) * vTint;' + COAT_COLOR,
      normal: COAT_NORMAL, light: COAT_LIGHT,
    });
    // Deform the low-detail silhouette at the same joints as the lit surface.
    this.depth = shadowOnly('herd', v => v
      .replace('#include <common>', `#include <common>\n${PARS}${SKIN_VERTEX}`)
      .replace('#include <begin_vertex>', `
        mat4 pm = partMatrix();
        vec3 pose = position, unusedNormal = vec3(0.);
        if (vTint.b >= 4.) bendSkin(pose,unusedNormal);
        vec3 transformed = (pm * vec4(pose,1.)).xyz;`)
      .replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z += 0.03 * abs(projectionMatrix[2][2]);'),
      { uParts: this.parts, uBends: this.bends });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); this.mesh.customDepthMaterial = this.depth; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.mesh.onBeforeShadow = () => { if (this.cast) this.mesh.geometry.setDrawRange(this.main, this.cast); }; this.mesh.onAfterShadow = () => this.mesh.geometry.setDrawRange(0, this.main); scene.add(this.pen, this.mesh);
  }
  private fits(o: THREE.Object3D): o is THREE.InstancedMesh {
    if (!(o instanceof THREE.InstancedMesh)) return false; const m = o.material, a = o.geometry.attributes;
    return m instanceof THREE.MeshLambertMaterial && !m.transparent && m.vertexColors && !!a.position && !!a.color && !!a.normal && !a.uv;
  }
  /** Have the plain copies for a level all been made? Asking puts them in hand. */
  private ready(level: number): boolean { let all = true; for (const o of this.list) if (!mouldOf(o.geometry, level)) all = false; return all; }
  /** Call after the animals have been posed. `level` says how plain things may be at this distance, `near` how large a tile is against the size at which plain copies come in.
   *  Animals are what people came for, so they keep their full shape for longer than anything else. */
  gather(level = 0, near = 1, shadows = true): void {
    if (level) level = near > (this.level ? 0.6 : 0.54) ? 0 : near > 0.3 ? 1 : 2;
    deadline = performance.now() + CLOSE_MS;
    const L = this.list; L.length = 0; let total = 0, same = true, k = 0;
    for (const o of this.pen.children) {
      if (!this.fits(o)) continue; o.layers.set(HIDDEN); if (!o.count) continue;
      L.push(o); total += o.count; if (this.sign[k] !== o.geometry.id || this.sign[k + 1] !== o.count) { same = false; this.sign[k] = o.geometry.id; this.sign[k + 1] = o.count; } k += 2;
    }
    if (!level && shadows) { const ease = this.level === CLOSE ? 1.2 : 1; if (near * ease > CLOSE_FROM && total < CLOSE_MOST * ease) level = CLOSE; }
    if (this.sign.length !== k) { same = false; this.sign.length = k; }
    this.mesh.visible = total > 0; if (!total) return;
    const wasLevel = this.level, wasDark = this.dark, wasWaiting = this.waiting, wasShadows = this.shadows;
    if (this.shadows !== shadows) { this.shadows = shadows; same = false; }
    if (level !== this.level || !same || this.waiting) {
      this.waiting = !this.ready(level);
      if (!this.waiting) { this.level = level; same = false; }
      else if (level === CLOSE && this.level !== 0 && this.level !== CLOSE) { this.level = 0; same = false; }      // the everyday drawing until then
    }
    if (shadows && !this.dark && this.ready(DARK)) { this.dark = true; same = false; }
    if (!same) {
      const changed = wasLevel !== this.level || wasDark !== this.dark || wasShadows !== shadows || wasWaiting || this.waiting;
      if (changed || !this.reindex(total)) this.build(total);
    }
    const d = this.parts.value!.image.data as Float32Array; let p = 0;
    const skin = this.bends.value?.image.data as Float32Array | undefined;
    for (const o of L) {
      const m = o.instanceMatrix.array, c = o.instanceColor?.array, seeds = o.userData.coatSeeds as Float32Array | undefined;
      // Pack lid pose, waterline and the optional flexible skin flag
      // above the RGB multipliers. Rigid parts skip the extra lookups.
      const bends = o.userData.bends as Float32Array | undefined;
      if (bends && skin) {
        // Only occupied slots. Avoid allocating a typed array view per bone per frame.
        const base = (p/16)*BEND_FLOATS, n = o.count*BEND_FLOATS;
        for (let i = 0; i < n; i++) skin[base+i] = bends[i];
      }
      const surface = o.userData.surface as Uint8Array | undefined;
      const lids = o.userData.lids as Uint8Array | undefined;
      for (let i = 0; i < o.count; i++, p += 16) { const j = i * 16; for (let q = 0; q < 16; q++) d[p + q] = m[j + q]; d[p + 3] = (c ? c[i * 3] : 1) + (lids ? lids[i]*4 : 0); d[p + 7] = (c ? c[i * 3 + 1] : 1) + (surface ? surface[i]*4 : 0); d[p + 11] = (c ? c[i * 3 + 2] : 1) + (bends ? 4 : 0); d[p + 15] = seeds?.[i] ?? 0; }
    }
    this.parts.value!.needsUpdate = true;
    if (this.bends.value) this.bends.value.needsUpdate = true;
  }
  /** When an animal crosses the edge of the view, keep all the vertex data
   * and select the visible copies in the same order as a fresh build. A new
   * shape, a larger herd or a much smaller view still gets its own mesh. */
  private reindex(total: number): boolean {
    if (total > this.capacity || total * 2 < this.capacity) return false;
    if (this.list.some(o => o.userData.bends) !== !!this.bends.value) return false;
    let next = 0;
    for (const r of this.runs) r.visible = 0;
    for (const o of this.list) {
      while (next < this.runs.length && (this.runs[next].shape !== o.geometry.id || this.runs[next].capacity < o.count)) next++;
      if (next === this.runs.length) return false;
      this.runs[next++].visible = o.count;
    }
    const g = this.mesh.geometry, part = g.getAttribute('aPart') as THREE.BufferAttribute, index = g.index!;
    const ids = part.array as Float32Array, idx = index.array as Uint32Array;
    let t = 0, firstIndex = idx.length, firstPart = ids.length, endPart = 0;
    const oldMain = this.main;
    const pass = (dark: boolean) => {
      let id = 0, old = dark ? oldMain : 0;
      for (const run of this.runs) {
        const shape = dark ? run.dark! : run.lit, indices = shape.idx;
        // A run starting at its old offset still has the right indices
        // for all copies that were visible in both frames.
        const kept = t === old ? Math.min(run.drawn, run.visible) : 0;
        old += run.drawn * indices.length;
        if (kept < run.visible) firstIndex = Math.min(firstIndex, t + kept * indices.length);
        let v = dark ? run.shadow : run.first;
        for (let k = 0; k < run.visible; k++, id++, v += shape.n) {
          if (shape.n && ids[v] !== id) {
            ids.fill(id, v, v + shape.n);
            firstPart = Math.min(firstPart, v);
            endPart = v + shape.n;
          }
          if (k >= kept) for (let i = 0; i < indices.length; i++) idx[t + i] = indices[i] + v;
          t += indices.length;
        }
      }
    };
    pass(false);
    this.main = t;
    if (this.dark) pass(true);
    this.cast = t - this.main;
    for (const r of this.runs) r.drawn = r.visible;
    g.setDrawRange(0, this.main);
    upload(index, firstIndex, t);
    upload(part, firstPart, endPart);
    return true;
  }
  private build(total: number): void {
    this.capacity = total;
    this.runs.length = 0;
    this.dark = this.shadows && this.ready(DARK); const near = this.list.map(o => mouldOf(o.geometry, this.level) ?? mouldOf(o.geometry, 0)!), dark = this.dark ? this.list.map(o => mouldOf(o.geometry, DARK)!) : null, sum = (l: Mould[] | null, f: (m: Mould) => number) => (l ?? []).reduce((n, m, i) => n + f(m) * this.list[i].count, 0);
    this.main = sum(near, m => m.idx.length); this.cast = sum(dark, m => m.idx.length); const n = sum(near, m => m.n) + sum(dark, m => m.n), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), part = new Float32Array(n), idx = new Uint32Array(this.main + this.cast); let v = 0, t = 0;
    const patterns = new Uint16Array(n * 2);
    for (const set of dark ? [near, dark] : [near]) {
      let id = 0;
      this.list.forEach((o, q) => {
        const g = set[q], first = v;
        if (set === near) this.runs.push({ shape: o.geometry.id, capacity: o.count, drawn: o.count, visible: o.count, first, shadow: 0, lit: g, dark: dark?.[q] });
        else this.runs[q].shadow = first;
        for (let k = 0; k < o.count; k++, id++) {
          if (!k) for (let i = 0; i < g.n; i++) { const w = (v + i) * 4, u = i * 3; pos[(v + i) * 3] = g.pos[u]; pos[(v + i) * 3 + 1] = g.pos[u + 1]; pos[(v + i) * 3 + 2] = g.pos[u + 2]; nor[w] = g.nor[u]; nor[w + 1] = g.nor[u + 1]; nor[w + 2] = g.nor[u + 2]; col[w] = g.col[u]; col[w + 1] = g.col[u + 1]; col[w + 2] = g.col[u + 2]; col[w + 3] = g.coat; }
          else { pos.copyWithin(v * 3, first * 3, (first + g.n) * 3); nor.copyWithin(v * 4, first * 4, (first + g.n) * 4); col.copyWithin(v * 4, first * 4, (first + g.n) * 4); }
          if (g.pattern) patterns.set(g.pattern, v * 2);
          part.fill(id, v, v + g.n); const I = g.idx; for (let i = 0; i < I.length; i++) idx[t + i] = I[i] + v; v += g.n; t += I.length;
        }
      });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aPattern', new THREE.BufferAttribute(patterns, 2, true)); g.setAttribute('aPart', new THREE.BufferAttribute(part, 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(idx, 1).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, this.main);
    // Three wants the middle of a shape to sort it by and would go over every corner. These are not posed yet and nothing else shares this material, so it would mean nothing.
    g.boundingSphere = new THREE.Sphere();
    this.mesh.geometry.dispose(); this.mesh.geometry = g;
    const rows = Math.ceil(total / ROW);
    if (this.list.some(o=>o.userData.bends)) {
      if (!this.bends.value || this.bends.value.image.height < rows) {
        this.bends.value?.dispose();
        const h = Math.ceil(rows*1.5)+1;
        this.bends.value = new THREE.DataTexture(new Float32Array(ROW*BEND_FLOATS*h), ROW*BEND_FLOATS/4, h, THREE.RGBAFormat, THREE.FloatType);
      }
    } else { this.bends.value?.dispose(); this.bends.value = null; }
    if (!this.parts.value || this.parts.value.image.height < rows) { this.parts.value?.dispose(); const h = Math.ceil(rows * 1.5) + 1, t = new THREE.DataTexture(new Float32Array(ROW * 4 * h * 4), ROW * 4, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; this.parts.value = t; }
  }
  dispose(): void { this.scene.remove(this.pen, this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.depth.dispose(); this.parts.value?.dispose(); this.bends.value?.dispose(); }
}
