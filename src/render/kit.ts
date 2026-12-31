// Shared model toolkit: build one merged, flat-shaded, vertex-coloured geometry out of primitives.
// Every prop, building, person and animal part is made with this so the whole world reads as one paper model.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PAL = {
  plum: '#2B1B33', chalk: '#FFFFFF', bone: '#F1EDE4', lagoon: '#0B6E72', lagoonDark: '#084E55', flamingo: '#F2476A', citron: '#E9D43A',
  sky: '#BFE3EA', moss: '#5E8C4A', mossDark: '#3D6B3C', leaf: '#7FA653', clay: '#C9764A', clayDark: '#94502F', timber: '#A9784C', timberDark: '#6E4A33',
  concrete: '#CBC8C1', concreteDark: '#9A978F', steel: '#8FA0A6', glass: '#A9DBDD', sand: '#E2C894', rock: '#9B958C', rockDark: '#6F6A66', slate: '#55616B',
} as const;

export interface Place { p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] | number; jitter?: number; top?: string }
const tmp = new THREE.Color();

/** One material for all opaque models. Normals come from `soften`, so round things look round. */
export const modelMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true });

/** Smooth normals across every edge that bends less than `degrees`, and keep the sharper ones crisp. Triangles must not be indexed. */
export function soften(g: THREE.BufferGeometry, degrees = 62): THREE.BufferGeometry {
  const P = g.attributes.position; if (!P || !P.count) return g;
  const a = P.array as Float32Array, n = P.count, face = new Float32Array(n), N = new Float32Array(n * 3), least = Math.cos(degrees * Math.PI / 180), at = new Map<number, number>(), key = (v: number) => Math.round(v * 2048) + 65536;
  // Keep the faces at each shared corner in insertion order. Contiguous
  // indices avoid a separate dynamic array and two map lookups per seam.
  const first = new Int32Array(n), next = new Int32Array(n), last = new Int32Array(n);
  for (let i = 0; i < n * 3; i += 9) {
    const ux = a[i + 3] - a[i], uy = a[i + 4] - a[i + 1], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vy = a[i + 7] - a[i + 1], vz = a[i + 8] - a[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z), t = i / 9;
    face[t * 3] = l ? x / l : 0; face[t * 3 + 1] = l ? y / l : 1; face[t * 3 + 2] = l ? z / l : 0;
    for (let k = 0; k < 9; k += 3) {
      const j = i + k, v = j / 3;
      const q = (key(a[j]) * 131072 + key(a[j + 1])) * 131072 + key(a[j + 2]);
      let start = at.get(q);
      if (start === undefined) { start = v; at.set(q, v); }
      else next[last[start]] = v;
      first[v] = start;
      last[start] = v;
    }
  }
  for (let i = 0; i < n; i++) {
    const t = Math.floor(i / 3) * 3, fx = face[t], fy = face[t + 1], fz = face[t + 2]; let x = 0, y = 0, z = 0;
    // The next vertex in a chain always has a larger index, so zero
    // terminates it even for a chain starting at vertex zero.
    for (let j = first[i]; ; j = next[j]) {
      const o = j - j % 3, gx = face[o], gy = face[o + 1], gz = face[o + 2];
      if (gx * fx + gy * fy + gz * fz >= least) { x += gx; y += gy; z += gz; }
      if (!next[j]) break;
    }
    const l = Math.sqrt(x * x + y * y + z * z); if (l > 1e-6) { N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; } else { N[i * 3] = fx; N[i * 3 + 1] = fy; N[i * 3 + 2] = fz; }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}

export class Kit {
  protected parts: THREE.BufferGeometry[] = [];
  /** Corners laid down so far. */
  size = 0;
  /** Add any geometry in one colour. `top` recolours up-facing faces. `jitter` nudges vertices for a hand-cut look. */
  add(g: THREE.BufferGeometry, color: string | number, o: Place = {}): this {
    // UVs and normals on the source primitive are discarded. Only
    // expand positions, and keep the original primitive reusable.
    const src = g.attributes.position, order = g.index?.array, nVerts = order?.length ?? src.count;
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(nVerts * 3);
    if (src instanceof THREE.BufferAttribute && !src.normalized && src.itemSize === 3) {
      if (!order) pos.set(src.array);
      else for (let i = 0; i < nVerts; i++) {
        const j = order[i] * 3;
        pos[i * 3] = src.array[j]; pos[i * 3 + 1] = src.array[j + 1]; pos[i * 3 + 2] = src.array[j + 2];
      }
    } else for (let i = 0; i < nVerts; i++) {
      const j = order?.[i] ?? i;
      pos[i * 3] = src.getX(j); pos[i * 3 + 1] = src.getY(j); pos[i * 3 + 2] = src.getZ(j);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (o.jitter) {
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const n = (a: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + a * 53.3) * 43758.5453; return (v - Math.floor(v) - 0.5) * 2 * o.jitter!; };
        p.setXYZ(i, x + n(1), y + n(2), z + n(3));
      }
    }
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))),
      typeof o.s === 'number' ? new THREE.Vector3(o.s, o.s, o.s) : new THREE.Vector3(...(o.s ?? [1, 1, 1])));
    geo.applyMatrix4(m);
    if (m.determinant() < 0) { const p = geo.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, a[0], a[1], a[2]); } }
    geo.computeVertexNormals();
    const n = geo.attributes.normal as THREE.BufferAttribute, c = new Float32Array(n.count * 3);
    const base = tmp.set(color as string).clone(), top = o.top ? new THREE.Color(o.top) : null;
    for (let i = 0; i < n.count; i += 3) { const k = top && (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3 > 0.6 ? top : base; for (let j = 0; j < 3; j++) { c[(i + j) * 3] = k.r; c[(i + j) * 3 + 1] = k.g; c[(i + j) * 3 + 2] = k.b; } }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.parts.push(geo); this.size += geo.attributes.position.count; return this;
  }
  box(w: number, h: number, d: number, color: string, o: Place = {}) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  /** Tapered cylinder standing on y=0 unless moved: rt top radius, rb bottom radius. */
  cyl(rt: number, rb: number, h: number, color: string, o: Place & { seg?: number } = {}) { const g = new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 7); g.translate(0, h / 2, 0); return this.add(g, color, o); }
  cone(r: number, h: number, color: string, o: Place & { seg?: number } = {}) { return this.cyl(0.0001, r, h, color, o); }
  ball(r: number, color: string, o: Place & { detail?: number } = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.detail ?? 1), color, o); }
  /** Tube through points with a radius per point: necks, tails, trunks, limbs. */
  tube(pts: [number, number, number][], radii: number[], color: string, o: Place & { seg?: number } = {}) {
    const seg = o.seg ?? 6, pos: number[] = [], ring: THREE.Vector3[][] = [], P = pts.map(p => new THREE.Vector3(...p));
    let up = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < P.length; i++) {
      const d = new THREE.Vector3().subVectors(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)]).normalize();
      if (Math.abs(d.dot(up)) > 0.95) up = new THREE.Vector3(1, 0, 0);
      const a = new THREE.Vector3().crossVectors(d, up).normalize(), b = new THREE.Vector3().crossVectors(a, d).normalize();
      ring.push(Array.from({ length: seg }, (_, k) => { const t = (k / seg) * Math.PI * 2; return P[i].clone().addScaledVector(a, Math.cos(t) * radii[i]).addScaledVector(b, Math.sin(t) * radii[i]); }));
    }
    const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < seg; k++) { const a = ring[i][k], b = ring[i][(k + 1) % seg], c = ring[i + 1][k], d = ring[i + 1][(k + 1) % seg]; tri(a, c, b); tri(b, c, d); }
    const cap = (r: THREE.Vector3[], c: THREE.Vector3, flip: boolean) => { for (let k = 0; k < seg; k++) flip ? tri(c, r[(k + 1) % seg], r[k]) : tri(c, r[k], r[(k + 1) % seg]); };
    cap(ring[0], P[0], false); cap(ring[ring.length - 1], P[P.length - 1], true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return this.add(g, color, o);
  }
  /** Flat polygon in x/y extruded along z by depth, centred on z. */
  slab(points: [number, number][], depth: number, color: string, o: Place = {}) { const s = new THREE.Shape(points.map(p => new THREE.Vector2(...p))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); return this.add(g, color, o); }
  /** Triangles or quads given directly, for roofs and fins. Double-sided. */
  sheet(quads: [number, number, number][][], color: string, o: Place = {}) {
    const pos: number[] = []; for (const q of quads) for (let i = 1; i + 1 < q.length; i++) { pos.push(...q[0], ...q[i], ...q[i + 1], ...q[0], ...q[i + 1], ...q[i]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return this.add(g, color, o);
  }
  get empty() { return !this.parts.length; }
  /** Plants still have to be fitted to their plot before shading. */
  protected join(): THREE.BufferGeometry { return mergeGeometries(this.parts)!; }
  build(): THREE.BufferGeometry {
    const g = this.parts.length ? soften(this.join()) : new THREE.BufferGeometry();
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}
