// Water thrown up by animals: a handful of drops and a ring of foam wherever one goes in or comes out. All of it in two draw calls, and none when nothing is wet.
import * as THREE from 'three';

const DROPS = 160, RINGS = 14, PULL = 5.2;
interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; floor: number }
interface Ring { x: number; y: number; z: number; t: number; life: number; size: number }
export class Splashes {
  private readonly drops: Drop[] = []; private readonly rings: Ring[] = []; private readonly bead: THREE.InstancedMesh; private readonly foam: THREE.InstancedMesh; private readonly m = new THREE.Matrix4(); private seed = 1;
  constructor(private scene: THREE.Object3D) {
    const make = (g: THREE.BufferGeometry, opacity: number, n: number) => { const o = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#F2FBFC', transparent: true, opacity, depthWrite: false }), n); o.count = 0; o.visible = false; o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 4; return o; };
    this.bead = make(new THREE.OctahedronGeometry(1, 1), 0.92, DROPS); this.foam = make(new THREE.RingGeometry(0.87, 1, 28).rotateX(-Math.PI / 2), 0.6, RINGS);
  }
  private r(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** A narrow exhalation disperses quickly, well before the drops would
   * fall back. Reuse the swimming spray, including its bounded pool. */
  blow(x: number, y: number, z: number, size: number): void {
    const h = Math.sqrt(size);
    for (let i = 0; i < 36; i++) {
      const theta = this.r() * Math.PI * 2, v = this.r() * .27;
      const d: Drop = { x, y: y + .043, z, vx: Math.cos(theta)*v + .18, vy: h*(1.16 + .91*this.r()),
        vz: Math.sin(theta)*v, life: .33 + .32*this.r(), t: 0, floor: y, size: (.006+.012*this.r())*h };
      if (this.drops.length < DROPS) this.drops.push(d);
      else this.drops[Math.floor(this.r()*DROPS)] = d;
    }
  }
  /** `size` is about how long the animal is, in tiles. */
  burst(x: number, y: number, z: number, size: number): void {
    const n = Math.min(26, Math.round(7 + size * 9)), up = 0.9 + Math.min(1.5, size) * 0.9;
    for (let i = 0; i < n; i++) { const a = this.r() * Math.PI * 2, o = this.r(), d: Drop = { x: x + Math.cos(a) * size * 0.16, y: y + 0.02, z: z + Math.sin(a) * size * 0.16, vx: Math.cos(a) * (0.25 + 0.7 * o) * Math.sqrt(size), vy: up * (0.55 + 0.75 * this.r()), vz: Math.sin(a) * (0.25 + 0.7 * o) * Math.sqrt(size), t: 0, life: 1.4, size: 0.018 + 0.026 * this.r() * Math.min(1.6, size + 0.4), floor: y - 0.04 }; if (this.drops.length < DROPS) this.drops.push(d); else this.drops[(this.r() * DROPS) | 0] = d; }
    const ring: Ring = { x, y: y + 0.015, z, t: 0, life: 0.9, size: 0.25 + size * 0.5 }; if (this.rings.length < RINGS) this.rings.push(ring); else this.rings[(this.r() * RINGS) | 0] = ring;
  }
  step(dt: number): void {
    if (!this.drops.length && !this.rings.length) { if (this.bead.parent) { this.scene.remove(this.bead, this.foam); } return; }
    if (!this.bead.parent) this.scene.add(this.bead, this.foam); const e = this.m.elements, put = (o: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number) => { this.m.identity(); e[0] = e[5] = e[10] = s; e[12] = x; e[13] = y; e[14] = z; o.setMatrixAt(i, this.m); };
    for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.t += dt; d.vy -= PULL * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.t > d.life || (d.vy < 0 && d.y < d.floor)) this.drops.splice(i, 1); }
    for (let i = this.rings.length - 1; i >= 0; i--) if ((this.rings[i].t += dt) > this.rings[i].life) this.rings.splice(i, 1);
    this.drops.forEach((d, i) => put(this.bead, i, d.x, d.y, d.z, d.size * (1 - 0.5 * d.t / d.life))); this.rings.forEach((r, i) => { const u = r.t / r.life; put(this.foam, i, r.x, r.y, r.z, r.size * (0.3 + 0.7 * Math.sqrt(u)) * (u > 0.7 ? (1 - u) / 0.3 : 1)); });
    this.bead.count = this.drops.length; this.foam.count = this.rings.length; this.bead.visible = this.bead.count > 0; this.foam.visible = this.foam.count > 0; this.bead.instanceMatrix.needsUpdate = this.foam.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.scene.remove(this.bead, this.foam); for (const o of [this.bead, this.foam]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); o.dispose(); } }
}
