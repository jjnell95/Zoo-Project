// Animals arrive as one instanced mesh per body part per species: easy to animate, but hundreds of draw calls.
// This keeps those meshes out of the picture and draws every part of every animal in a single call instead. Each vertex
// carries the number of its part, and the parts' matrices travel in one small texture. The vertex buffer is rebuilt only
// when an animal comes, goes or grows up.
import * as THREE from 'three';
import { Shade, patch } from './view-shade.ts';

const PARS = /* glsl */`
attribute float aPart; uniform highp sampler2D uParts; varying vec3 vTint;
mat4 partMatrix(){ int i = int(aPart + 0.5); int x = (i & 63) * 4, y = i >> 6; vec4 a = texelFetch(uParts, ivec2(x, y), 0), b = texelFetch(uParts, ivec2(x + 1, y), 0), c = texelFetch(uParts, ivec2(x + 2, y), 0), t = texelFetch(uParts, ivec2(x + 3, y), 0); vTint = vec3(a.w, b.w, c.w); return mat4(vec4(a.xyz, 0.0), vec4(b.xyz, 0.0), vec4(c.xyz, 0.0), vec4(t.xyz, 1.0)); }
`;
const HIDDEN = 31, ROW = 64;

export class Herd {
  /** Hand this to the animal renderer as its scene. Anything in it that cannot be merged is drawn as it is. */
  readonly pen = new THREE.Scene();
  private readonly parts = { value: null as THREE.DataTexture | null }; private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>; private readonly depth: THREE.MeshDepthMaterial;
  private sign: number[] = []; private readonly list: THREE.InstancedMesh[] = [];
  constructor(private scene: THREE.Scene, shade: Shade) {
    const m = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), shade, { key: 'herd', uniforms: { uParts: this.parts }, vertexPars: PARS, vertexBegin: 'transformed = (partMatrix() * vec4(position, 1.0)).xyz;', fragmentPars: 'varying vec3 vTint;', color: 'diffuseColor.rgb = vColor.rgb * vColor.rgb * vTint;' });
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking });
    this.depth.onBeforeCompile = s => { s.uniforms.uParts = this.parts; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`).replace('#include <begin_vertex>', 'vec3 transformed = (partMatrix() * vec4(position, 1.0)).xyz;'); };
    this.depth.customProgramCacheKey = () => 'mm-herd-depth';
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); this.mesh.customDepthMaterial = this.depth; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.pen, this.mesh);
  }
  private fits(o: THREE.Object3D): o is THREE.InstancedMesh {
    if (!(o instanceof THREE.InstancedMesh)) return false; const m = o.material, a = o.geometry.attributes;
    return m instanceof THREE.MeshLambertMaterial && !m.transparent && m.vertexColors && !!a.position && !!a.color && !!a.normal && !a.uv;
  }
  /** Call after the animals have been posed. */
  gather(): void {
    const L = this.list; L.length = 0; let total = 0, same = true, k = 0;
    for (const o of this.pen.children) {
      if (!this.fits(o)) continue; o.layers.set(HIDDEN); if (!o.count) continue;
      L.push(o); total += o.count; if (this.sign[k] !== o.geometry.id || this.sign[k + 1] !== o.count) { same = false; this.sign[k] = o.geometry.id; this.sign[k + 1] = o.count; } k += 2;
    }
    if (this.sign.length !== k) { same = false; this.sign.length = k; }
    this.mesh.visible = total > 0; if (!total) return;
    if (!same) this.build(total);
    const d = this.parts.value!.image.data as Float32Array; let p = 0;
    for (const o of L) {
      const m = o.instanceMatrix.array, c = o.instanceColor?.array;
      for (let i = 0; i < o.count; i++, p += 16) { const j = i * 16; for (let q = 0; q < 16; q++) d[p + q] = m[j + q]; d[p + 3] = c ? c[i * 3] : 1; d[p + 7] = c ? c[i * 3 + 1] : 1; d[p + 11] = c ? c[i * 3 + 2] : 1; }
    }
    this.parts.value!.needsUpdate = true;
  }
  private build(total: number): void {
    let n = 0; for (const o of this.list) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) * o.count;
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 3), part = new Float32Array(n); let v = 0, id = 0;
    for (const o of this.list) {
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index, count = I ? I.count : P.count, first = v;
      for (let i = 0; i < count; i++, v++) {
        const s = I ? I.getX(i) : i; pos[v * 3] = P.getX(s); pos[v * 3 + 1] = P.getY(s); pos[v * 3 + 2] = P.getZ(s); nor[v * 4] = N.getX(s) * 127; nor[v * 4 + 1] = N.getY(s) * 127; nor[v * 4 + 2] = N.getZ(s) * 127;
        // Square roots keep dark coats from banding in eight bits. The shader squares them back.
        col[v * 3] = Math.sqrt(C.getX(s)) * 255 + 0.5; col[v * 3 + 1] = Math.sqrt(C.getY(s)) * 255 + 0.5; col[v * 3 + 2] = Math.sqrt(C.getZ(s)) * 255 + 0.5; part[v] = id;
      }
      id++;
      for (let k = 1; k < o.count; k++, v += count, id++) { pos.copyWithin(v * 3, first * 3, (first + count) * 3); nor.copyWithin(v * 4, first * 4, (first + count) * 4); col.copyWithin(v * 3, first * 3, (first + count) * 3); part.fill(id, v, v + count); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
    this.mesh.geometry.dispose(); this.mesh.geometry = g;
    const rows = Math.ceil(total / ROW); if (!this.parts.value || this.parts.value.image.height < rows) { this.parts.value?.dispose(); const h = Math.ceil(rows * 1.5) + 1, t = new THREE.DataTexture(new Float32Array(ROW * 4 * h * 4), ROW * 4, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; this.parts.value = t; }
  }
  dispose(): void { this.scene.remove(this.pen, this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.depth.dispose(); this.parts.value?.dispose(); }
}
