// Drawing a crowd close to. Each body part is one mesh with a copy per wearer, and those copies stay put: what changes from
// frame to frame is one row of numbers per person, the pose, which travels in a small texture. The graphics chip works out where
// every joint has got to, exactly as `build` in people-pose.ts does for portraits.
import * as THREE from 'three';
import { modelMaterial } from './kit.ts';
import { BODY, PARTS, PART_IDS, type PartId } from './people-parts.ts';
import { CAMERA, JOINT, type Outfit, type Piece } from './people-looks.ts';
import { AHEAD, P, build, F } from './people-pose.ts';
import { wrap } from './view-batch.ts';
import { plainer } from './view-lite.ts';
import { patch, type Shade } from './view-shade.ts';

const NUMBERS = 32, ROW = 32, f = (v: number) => v.toFixed(4);
const VERT = /* glsl */`
attribute vec3 aMask; attribute vec3 aA; attribute vec3 aB; attribute vec3 aC; attribute vec3 aWho; uniform highp sampler2D uPose;   // aWho: person, joint, and the flag that shows this piece (3 camera up, 0 always)
vec3 turn(vec3 v, float ry, float rz, float rx){
  float c = cos(rx), s = sin(rx); v = vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); c = cos(rz); s = sin(rz); v = vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z); c = cos(ry); s = sin(ry); return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
vec3 person(vec3 p){
  int who = int(aWho.x + 0.5), joint = int(aWho.y + 0.5), when = int(aWho.z + 0.5); ivec2 o = ivec2((who % ${ROW}) * 8, who / ${ROW});
  #define ROWOF(k) texelFetch(uPose, o + ivec2(k, 0), 0)
  vec4 at = ROWOF(0), build = ROWOF(1), a = ROWOF(2), legs = ROWOF(3), L = ROWOF(4), R = ROWOF(5), h = ROWOF(6); int flags = int(ROWOF(7).x + 0.5);
  bool left = joint == ${JOINT.armL} || joint == ${JOINT.handL}, bent = (flags & (left ? 1 : 2)) != 0; if (when == 3 && (flags & 4) == 0) return vec3(at.x, at.y - 40.0, at.z);
  float g = build.y, stoop = build.z, lean = a.x, twist = a.y, hip = ${f(BODY.hip)} - a.z; bool hips = true;
  if (joint <= ${JOINT.shinR}) {
    bool l = joint == ${JOINT.thighL} || joint == ${JOINT.shinL}; float s = l ? -1.0 : 1.0;
    if (joint >= ${JOINT.shinL}) p = turn(p, 0.0, -(l ? legs.y : legs.w), 0.0) + vec3(0.0, ${f(-BODY.thigh)}, 0.0);
    p = turn(p * vec3(g, 1.0, g), 0.0, l ? legs.x : legs.z, -s * L.w) + vec3(0.0, hip, 0.0195 * g * s); hips = false;
  } else if (joint == ${JOINT.torso}) p *= vec3(g, 1.0, g);
  else if (joint == ${JOINT.skirt}) p = turn(p * vec3(g, a.w > 0.0 ? 0.8 : 1.0, g), -twist, a.w, 0.0) + vec3(0.0, 0.012, 0.0);
  else if (joint == ${JOINT.back}) p += vec3(-0.052, 0.078, 0.0);
  else if (joint == ${JOINT.ground}) { p += vec3(${f(AHEAD)}, 0.0, 0.0); hips = false; }
  else if (joint == ${JOINT.head} || joint == ${JOINT.hair}) { if (joint == ${JOINT.hair} && (flags & 8) != 0) p = p * vec3(0.89, 0.7, 0.89) + vec3(0.0, 0.013, 0.0); p = turn(p * build.w, R.w, h.x + lean * 0.6 + stoop * 0.7, 0.0) + vec3(0.0, ${f(BODY.neck - 0.004)}, 0.0); }
  else {                                            // arms, and whatever is held: it keeps the body's axes at the hand's place
    if ((joint == ${JOINT.armL} || joint == ${JOINT.armR}) && bent && p.y < -0.046) p = vec3(-0.05 - p.y, -0.05 + p.x, p.z);      // the forearm swings up at the elbow
    vec4 A = left ? L : R; float s = left ? -1.0 : 1.0; vec3 item = turn(p, h.w, left ? h.y : h.z, 0.0), q = joint == ${JOINT.armL} || joint == ${JOINT.armR} ? p : bent ? vec3(0.06, -0.059, 0.0) : vec3(0.0, -0.121, 0.0);
    q = turn(q, A.z, A.x, -s * A.y) + vec3(0.0, ${f(BODY.shoulder - 0.006)}, ${f(BODY.half - 0.002)} * g * s);
    if (joint == ${JOINT.armL} || joint == ${JOINT.armR}) p = q; else { p = item + turn(q, twist, -(lean + stoop), 0.0) + vec3(0.0, hip, 0.0); hips = false; }
  }
  if (hips) p = turn(p, twist, -(lean + stoop), 0.0) + vec3(0.0, hip, 0.0);
  float c = cos(at.w), s = sin(at.w); p *= build.x; return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) + at.xyz;
}
`;
/** Parts are cut once and kept for the session. */
const drawer = new Map<PartId, THREE.BufferGeometry>(), partOf = (id: PartId) => { let g = drawer.get(id); if (!g) drawer.set(id, g = PARTS[id]()); return g; };
const STRIDE = 12;

/** All copies of one part: whose it is, which joint it hangs on, three dyes. */
class Bin {
  count = 0; private data = new Float32Array(STRIDE * 48); private buf!: THREE.InstancedInterleavedBuffer; private readonly cuts: (THREE.InstancedBufferGeometry | null)[] = [null, null]; private readonly mesh: THREE.Mesh;
  constructor(private scene: THREE.Scene, private base: THREE.BufferGeometry, mat: THREE.Material) { this.mesh = new THREE.Mesh(this.bind(), mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.visible = false; }
  private bind(): THREE.BufferGeometry { for (const g of this.cuts) g?.dispose(); this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE); this.buf.setUsage(THREE.DynamicDrawUsage); this.cuts[1] = null; return (this.cuts[0] = this.clad(this.base)); }
  private clad(cut: THREE.BufferGeometry): THREE.InstancedBufferGeometry {
    const w = wrap(cut), g = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(w.attributes)) g.setAttribute(k, w.attributes[k]);
    ['aWho', 'aA', 'aB', 'aC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 3, i * 3))); return g;
  }
  add(who: number, joint: number, when: number, dye: Float32Array): void {
    if ((this.count + 1) * STRIDE > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; this.mesh.geometry = this.bind(); }
    const o = this.count++ * STRIDE, d = this.data; d[o] = who; d[o + 1] = joint; d[o + 2] = when; for (let i = 0; i < 9; i++) d[o + 3 + i] = dye[i];
  }
  /** `close` draws every button; otherwise a plainer cut does. */
  flush(close: boolean, fresh: boolean): void {
    const m = this.mesh, n = this.count; m.visible = n > 0; if (!n) return;
    // Keep unused tools and outfits out of the scene until the first wearer.
    if (!m.parent) this.scene.add(m);
    if (!close && !this.cuts[1]) { const p = plainer(this.base, 0.022); if (p) this.cuts[1] = this.clad(p); } const g = (!close && this.cuts[1]) || this.cuts[0]!; m.geometry = g; g.instanceCount = n;
    if (fresh) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * STRIDE); this.buf.needsUpdate = true; }
  }
  dispose(): void { this.scene.remove(this.mesh); for (const g of this.cuts) g?.dispose(); }
}

/** Who is being drawn, told apart by the lists they wear and carry: those are replaced, never altered, when something changes. */
interface Row { outfit: Outfit | null; extra: readonly Piece[]; tool: Piece | null }
export class Crowd {
  private readonly bins: Bin[]; private readonly rows: Row[] = []; private n = 0; private was = 0; private changed = true; private pose = new Float32Array(NUMBERS * ROW * 4); private readonly tex = { value: null as THREE.DataTexture | null }; private readonly material: THREE.MeshLambertMaterial;
  constructor(scene: THREE.Scene, shade: Shade | null) {
    this.material = modelMaterial(); if (shade) patch(this.material, shade, { key: 'people', uniforms: { uPose: this.tex }, vertexPars: VERT, vertexBegin: 'transformed = person(position); vColor.rgb *= mix(mix(mix(vec3(1.0), aA, aMask.x), aB, aMask.y), aC, aMask.z);' });
    this.fit(); this.bins = PART_IDS.map(id => new Bin(scene, partOf(id), this.material));
  }
  private fit(): void { this.tex.value?.dispose(); const t = this.tex.value = new THREE.DataTexture(this.pose, NUMBERS / 4 * ROW, this.pose.length / (NUMBERS * ROW), THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; }
  // The distant park pass needs joint frames only on visitors with accessories.
  readonly carried: Float32Array[]=[];
  private software=false;
  begin(software=false): void { this.n = 0; this.software=software; }
  /** Take the pose as it stands for one more person. `outfit` null draws only what is carried. */
  add(o: Outfit, x: number, y: number, z: number, heading: number, extra: readonly Piece[], tool: Piece | null, whole = true): void {
    const i = this.n++; if (i * NUMBERS >= this.pose.length) { const p = new Float32Array(this.pose.length * 2); p.set(this.pose); this.pose = p; this.fit(); }
    if (this.software&&!whole) {
      build(o,x,y,z,heading);
      (this.carried[i]??=new Float32Array(F.length)).set(F);
    }
    // The camera comes and goes with every snapshot, so it is always worn and merely shown.
    const held = tool === CAMERA ? null : tool, r = this.rows[i], w = whole ? o : null; if (!r) { this.rows.push({ outfit: w, extra, tool: held }); this.changed = true; } else if (r.outfit !== w || r.extra !== extra || r.tool !== held) { r.outfit = w; r.extra = extra; r.tool = held; this.changed = true; }
    const d = this.pose, k = i * NUMBERS; d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = heading; d[k + 4] = o.size; d[k + 5] = o.girth; d[k + 6] = o.stoop; d[k + 7] = o.head; d[k + 8] = P.lean; d[k + 9] = P.twist; d[k + 10] = P.drop; d[k + 11] = P.skirt;
    d[k + 12] = P.legL; d[k + 13] = P.kneeL; d[k + 14] = P.legR; d[k + 15] = P.kneeR; d[k + 16] = P.L.swing; d[k + 17] = P.L.out; d[k + 18] = P.L.turn; d[k + 19] = P.spread; d[k + 20] = P.R.swing; d[k + 21] = P.R.out; d[k + 22] = P.R.turn; d[k + 23] = P.look;
    d[k + 24] = P.nod; d[k + 25] = P.tipL; d[k + 26] = P.tipR; d[k + 27] = P.itemSpin; d[k + 28] = (P.L.bent ? 1 : 0) + (P.R.bent ? 2 : 0) + (tool === CAMERA ? 4 : 0) + (o.hatted ? 8 : 0);
  }
  end(close: boolean): void {
    if (this.n !== this.was) { this.was = this.n; this.changed = true; } this.rows.length = this.n; const fresh = this.changed;
    if (fresh) {
      this.changed = false; for (const b of this.bins) b.count = 0;
      for (let i = 0; i < this.n; i++) {
        const r = this.rows[i]; if (r.outfit) { for (const e of r.outfit.pieces) { this.bins[e.kind].add(i, e.joint, 0, e.dye); } if (r.outfit.camera) this.bins[CAMERA.kind].add(i, CAMERA.joint, 3, CAMERA.dye); }
        for (const e of r.extra) this.bins[e.kind].add(i, e.joint, 0, e.dye); if (r.tool) this.bins[r.tool.kind].add(i, r.tool.joint, 0, r.tool.dye);
      }
    }
    for (const b of this.bins) b.flush(close, fresh); if (this.n) this.tex.value!.needsUpdate = true;
  }
  dispose(): void { for (const b of this.bins) b.dispose(); this.material.dispose(); this.tex.value?.dispose(); }
}
