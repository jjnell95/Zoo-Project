// The ropes between climbing poles, and the little decks on the trees that hold them. The sim says which there are (sim/treetops.ts)
// and core/treetops.ts how each one hangs, so that the hand of an animal and the rope it holds are at the same place.
import * as THREE from 'three';
import type { Sim } from '../core/types.ts';
import { ropeAt, sagOf, lengthOf, type Span } from '../core/treetops.ts';
import { buildStamp } from '../sim/animal-memory.ts';
import { treetops, type Net } from '../sim/treetops.ts';
import { treeDeck } from './models-treetop.ts';
import { solidShape, type Stuff } from './view-objects.ts';
import { wrap, type Culler } from './view-batch.ts';

export const ROPE_R = 0.019;
const tone = (hex: string) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b] as const; };
const LIGHT = tone('#D9BE82'), DEEP = tone('#8F713F');
/** Ropes as one shape. Close to, each is laid of three strands that wind round each other. From further off it is a plain line of few faces. */
export function ropeShape(spans: readonly Span[], fine: boolean, pin = 0.05): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], sides = fine ? 6 : 3;
  for (const r of spans) {
    const len = lengthOf(r), sag = sagOf(len), n = fine ? Math.ceil(len / 0.055) : Math.max(4, Math.ceil(len / 0.55)), ux = (r.x1 - r.x0) / len, uz = (r.y1 - r.y0) / len;
    const ring = (i: number) => {
      const u = (pin + (len - 2 * pin) * i / n) / len, x = r.x0 + ux * len * u, z = r.y0 + uz * len * u, y = ropeAt(r, u, sag), twist = fine ? i * 0.46 : 0;
      return Array.from({ length: sides }, (_, k) => {
        const a = k / sides * Math.PI * 2 + twist, bulge = fine ? 1 + 0.13 * (k % 2 ? -1 : 1) : 1.12, c = Math.cos(a) * ROPE_R * bulge, s = Math.sin(a) * ROPE_R * bulge;
        return [x - uz * c, y + s, z + ux * c, -uz * Math.cos(a), Math.sin(a), ux * Math.cos(a), k % 2 && fine ? 0 : fine ? 1 : 0.72] as const;
      });
    };
    let a = ring(0);
    for (let i = 1; i <= n; i++) {
      const b = ring(i);
      for (let k = 0; k < sides; k++) { const q = (k + 1) % sides; for (const v of [a[k], b[k], a[q], a[q], b[k], b[q]]) { pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); const m = v[6]; for (let j = 0; j < 3; j++) col.push(DEEP[j] + (LIGHT[j] - DEEP[j]) * m); } }
      a = b;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.computeBoundingSphere(); return g;
}

/** One mesh for all the ropes in an exhibit, and one more for each tree deck. A zoo without a climbing pole has none of either. */
export class Ropes {
  private stamp = -1; private made: { key: string; near: THREE.BufferGeometry; far: THREE.BufferGeometry; mesh: THREE.Mesh }[] = []; private readonly decks: THREE.Mesh[] = [];
  private ledge: THREE.BufferGeometry | null = null;
  constructor(private scene: THREE.Object3D, private stuff: Stuff) {}
  private mesh(g: THREE.BufferGeometry): THREE.Mesh { const m = new THREE.Mesh(g, this.stuff.solid); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.stuff.solidDepth; m.matrixAutoUpdate = false; this.scene.add(m); return m; }
  /** The sim ties its ropes again after every edit anywhere. Here only an exhibit whose ropes hang differently gets new ones, for each is thousands of corners. */
  sync(sim: Sim): void {
    const stamp = buildStamp(sim); if (stamp === this.stamp) return; this.stamp = stamp;
    const net = treetops(sim), by = new Map<number, Span[]>(), old = new Map(this.made.map(r => [r.key, r])); for (const r of net.ropes) { const l = by.get(r.a.exhibit); if (l) l.push(r); else by.set(r.a.exhibit, [r]); }
    this.made = [...by].map(([id, spans]) => {
      const key = `${id}/${spans.map(r => [r.x0, r.y0, r.h0, r.x1, r.y1, r.h1].join())}`, have = old.get(key); if (have) { old.delete(key); return have; }
      const near = ropeShape(spans, true), far = ropeShape(spans, false); return { key, near, far, mesh: this.mesh(near) };
    });
    for (const r of old.values()) this.cut(r); for (const m of this.decks) this.scene.remove(m); this.decks.length = 0;
    for (const p of net.stops.values()) if (p.tree) {
      if (!this.ledge) { this.ledge = wrap(solidShape('ledge:body', treeDeck)!); this.ledge.computeBoundingSphere(); }
      const m = this.mesh(this.ledge); m.position.set(p.x, p.tie, p.y); m.updateMatrix(); m.matrixWorldNeedsUpdate = true; this.decks.push(m);
    }
  }
  /** `dots` is pixels per tile: strands are for those who are close enough to see them. */
  commit(c: Culler, dots: number): void { const fine = c.level === 0 && dots > 95; for (const r of this.made) { r.mesh.geometry = fine ? r.near : r.far; r.mesh.castShadow = c.level < 2; } }
  private cut(r: Ropes['made'][number]): void { this.scene.remove(r.mesh); r.near.dispose(); r.far.dispose(); }
  dispose(): void { for (const r of this.made) this.cut(r); for (const m of this.decks) this.scene.remove(m); this.made.length = this.decks.length = 0; this.ledge?.dispose(); }
}
/** Does a pole with its little roof stand between the camera and somebody up on the ropes? */
export function hidden(net: Net, at: { x: number; y: number }, eye: { x: number; z: number }): boolean {
  const flat = Math.hypot(eye.x, eye.z) || 1, ex = eye.x / flat, ez = eye.z / flat;
  for (const p of net.stops.values()) { const dx = p.x - at.x, dz = p.y - at.y, near = dx * ex + dz * ez; if (!p.tree && near > 0.05 && near < 3 && Math.abs(dx * ez - dz * ex) < 0.42) return true; }
  return false;
}
