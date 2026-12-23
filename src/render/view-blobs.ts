// A soft dark patch under whatever stands on the ground. Under animals it is always there: it sets them on their feet and
// picks them out from grass of their own colour. In the plain picture, which has no lamp shadows, everything gets one.
import * as THREE from 'three';

const STRIDE = 9;
const VERT = /* glsl */`
attribute vec4 aPlace; attribute vec4 aShape; attribute float aDark; varying vec3 vUv;
void main(){ vec2 q = position.xz; vec3 p = vec3(q.x * aShape.x, 0.012 + q.x * aShape.x * aShape.z + q.y * aShape.y * aShape.w, q.y * aShape.y); float c = cos(aPlace.w), s = sin(aPlace.w); vUv = vec3(q, aDark);
  gl_Position = projectionMatrix * viewMatrix * vec4(p.x * c - p.z * s + aPlace.x, p.y + aPlace.y, p.x * s + p.z * c + aPlace.z, 1.0); }
`;
// A negative darkness means a square footprint.
const FRAG = /* glsl */`
precision mediump float; varying vec3 vUv;
void main(){ vec2 a = abs(vUv.xy); float d = vUv.z < 0.0 ? max(a.x, a.y) : length(a); gl_FragColor = vec4(0.055, 0.045, 0.075, abs(vUv.z) * (vUv.z < 0.0 ? 1.0 - smoothstep(0.72, 1.0, d) : 1.0 - smoothstep(0.25, 1.0, d))); }
`;
export class Blobs {
  private data = new Float32Array(STRIDE * 128); private n = 0; private geo!: THREE.InstancedBufferGeometry; private buf!: THREE.InstancedInterleavedBuffer; private readonly mesh: THREE.Mesh; private readonly material: THREE.ShaderMaterial;
  constructor(private scene: THREE.Object3D) {
    this.material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 0.5; this.bind(); scene.add(this.mesh);
  }
  private bind(): void {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0, -1], 3)); this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE); this.buf.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPlace', new THREE.InterleavedBufferAttribute(this.buf, 4, 0)); g.setAttribute('aShape', new THREE.InterleavedBufferAttribute(this.buf, 4, 4)); g.setAttribute('aDark', new THREE.InterleavedBufferAttribute(this.buf, 1, 8)); this.mesh.geometry.dispose(); this.mesh.geometry = this.geo = g;
  }
  begin(): void { this.n = 0; }
  /** `long` and `wide` are half sizes, `slope` and `bank` the ground's rise along and across. */
  add(x: number, y: number, z: number, heading: number, long: number, wide: number, dark: number, slope = 0, bank = 0): void {
    if ((this.n + 1) * STRIDE > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; this.bind(); }
    const o = this.n++ * STRIDE, d = this.data; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = heading; d[o + 4] = long; d[o + 5] = wide; d[o + 6] = slope; d[o + 7] = bank; d[o + 8] = dark;
  }
  end(): void { this.mesh.visible = this.n > 0; this.geo.instanceCount = this.n; if (!this.n) return; this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * STRIDE); this.buf.needsUpdate = true; }
  dispose(): void { this.scene.remove(this.mesh); this.geo.dispose(); this.material.dispose(); }
}
