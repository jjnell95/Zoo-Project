// Wild birds that live in the park and belong to nobody: sparrows that hop and peck on paths and mown grass, up and away when a
// party walks into them, and now and then a skein of geese high overhead. One instanced mesh for all of them. They keep the
// running game's time and their own dice, so neither the sim nor a paused park hears of them, and they cannot be clicked.
import * as THREE from 'three';
import type { Sim } from '../core/types.ts';
import { TERRAIN_IDS } from '../content/ids.ts';
import { groundY, inside, lerp } from '../core/grid.ts';
import { weather } from '../sim/weather.ts';
import type { Blobs } from './view-blobs.ts';
import type { Rig } from './view-camera.ts';
import { patch, type Shade } from './view-shade.ts';

const SPARROWS = [9, 8, 8, 8, 8, 7], GEESE = 9;
/** Most birds there can be at once. */
export const BIRDS = SPARROWS.reduce((a, b) => a + b) + GEESE;
/** Tiles kept clear between a flock and any exhibit, or somebody will report an escape. */
export const ALOOF = 3;
/** How near a party may come, and how far round building work they are startled. */
const FRIGHT = 0.9, NOISE = 4;
const FAR = 44, HIGH = 6, LAWN = TERRAIN_IDS.indexOf('lawn');
const paint = (...l: string[]) => l.map(c => new THREE.Color(c));
const SPARROW = paint('#D8A878', '#C79A72', '#CDB193', '#B98E6A'), GOOSE = paint('#FFFBF2', '#F6F1E8').map(c => c.multiplyScalar(1.55));      // white with dark tips, to stand out from paving and grass alike

interface Bird {
  x: number; y: number; z: number; heading: number; size: number; tint: THREE.Color; beat: number;
  /** A flight, or a hop, from one place to another: seconds in, less any wait, and seconds in all. */
  ax: number; ay: number; az: number; bx: number; by: number; bz: number; t: number; time: number; lift: number;
  /** On the ground: seconds to the next thing it does, and what is left of a peck. */
  wait: number; peck: number; open: number;
}
interface Flock { state: 'away' | 'up' | 'down'; x: number; z: number; wait: number; leaving: boolean; scared: boolean; birds: Bird[] }

/** Unit length, beak toward +x, feet at 0. `aPart` is how far out along a wing a corner lies, and whether it is of the head (1) or a foot (2). */
export function birdShape(): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], part: number[] = [];
  type P = [x: number, y: number, z: number]; const n = new THREE.Vector3();
  const put = (p: P, normal: THREE.Vector3, c: number, wing = 0, kind = 0) => { pos.push(...p); nor.push(normal.x, normal.y, normal.z); col.push(c, c, c); part.push(wing, kind); };
  // Eight sides, rounded by their normals. The back is dark and the belly pale.
  const lump = (at: P, r: P, back: number, belly: number, head = false) => {
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const a: P[] = [[x, 0, 0], [0, y, 0], [0, 0, z]]; if (x * y * z < 0) a.reverse();
      for (const c of a) put([at[0] + c[0] * r[0], at[1] + c[1] * r[1], at[2] + c[2] * r[2]], n.set(c[0], c[1], c[2]), c[1] < 0 ? belly : back, 0, head && c[0] >= 0 ? 1 : 0);
    }
  };
  lump([0, 0.24, 0], [0.33, 0.17, 0.17], 0.6, 1.1); lump([0.24, 0.35, 0], [0.14, 0.13, 0.12], 0.4, 0.95, true);
  const up = new THREE.Vector3(0, 1, 0), flat = (c: number, kind: number, ...l: P[]) => { for (const p of l) put(p, up, c, 0, kind); };
  flat(0.1, 1, [0.35, 0.38, 0], [0.34, 0.33, 0.035], [0.46, 0.33, 0], [0.35, 0.38, 0], [0.46, 0.33, 0], [0.34, 0.33, -0.035]);
  flat(0.38, 0, [-0.24, 0.26, 0], [-0.54, 0.25, -0.07], [-0.54, 0.25, 0.07]);
  for (const s of [-1, 1]) {
    // Shoulder, wrist and tip: one tapering sheet, seen from both sides.
    const w: [P, number, number][] = [[[0.2, 0.33, 0.11 * s], 0, 0.55], [[-0.18, 0.31, 0.11 * s], 0, 0.62], [[-0.2, 0.31, 0.11 * s], 0.55, 0.46], [[0.2, 0.33, 0.11 * s], 0.55, 0.5], [[-0.16, 0.31, 0.11 * s], 1, 0.2], [[0.02, 0.32, 0.11 * s], 1, 0.24]];
    const l = [0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]; if (s < 0) l.reverse();      // the right way up, or its light comes from below
    for (const i of l) put(w[i][0], up, w[i][2], w[i][1]);
    flat(0.16, 2, [0, 0.16, 0.05 * s], [0.03, 0, 0.05 * s], [0.06, 0.16, 0.05 * s]);
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aPart', part, 2]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, size)); return g;
}
const FLAP_PARS = /* glsl */`
attribute vec2 aPart; attribute vec3 aPose;
`;
/** aPose: how far the wings are open, how high they are raised, and how long a neck is stretched out in front. */
const FLAP = /* glsl */`
float side = sign(transformed.z), out1 = aPart.x * 0.86;
if (aPart.x > 0.0) transformed += vec3(-0.34 * aPart.x * (1.0 - aPose.x), out1 * sin(aPose.y) * aPose.x - 0.07 * aPart.x * (1.0 - aPose.x), side * out1 * mix(0.05, cos(aPose.y), aPose.x));
if (aPart.y > 1.5) transformed.y = mix(transformed.y, 0.2, aPose.x);
else if (aPart.y > 0.5) transformed += vec3(aPose.z, -0.12 * aPose.z, 0.0);
`;

export class WildBirds {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  readonly flocks: Flock[]; readonly geese: Bird[]; private readonly pose = new THREE.InstancedBufferAttribute(new Float32Array(BIRDS * 3), 3);
  /** The skein: its leader, the way it flies, tiles behind it, and seconds until the next. */
  readonly skein = { on: false, x: 0, z: 0, up: 0, dx: 1, dz: 0, gone: 0, n: 0, next: 0 };
  private big = 1; private clock = 0; private sheltered = 0; private fresh = true;
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(0, 0, 0, 'YZX'); private readonly p = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  constructor(private scene: THREE.Object3D, shade: Shade, private sim: Sim, private footing: (x: number, z: number) => number, private random: () => number = Math.random) {
    const g = birdShape(); g.setAttribute('aPose', this.pose); this.pose.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.InstancedMesh(g, patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), shade, { key: 'birds', vertexPars: FLAP_PARS, vertexBegin: FLAP }), BIRDS);
    this.mesh.name = 'Wild birds'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.visible = false; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.mesh);
    const bird = (tint: THREE.Color[], size: number): Bird => ({ x: 0, y: 0, z: 0, heading: 0, size: size * this.rnd(0.9, 1.1), tint: tint[Math.floor(random() * tint.length)], beat: this.rnd(0, 6.28), ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, t: 0, time: 0, lift: 0, wait: 0, peck: 0, open: 0 });
    this.flocks = SPARROWS.map(n => ({ state: 'away', x: 0, z: 0, wait: 0, leaving: false, scared: false, birds: Array.from({ length: n }, () => bird(SPARROW, 0.2)) }));
    this.geese = Array.from({ length: GEESE }, () => bird(GOOSE, 0.46)); this.skein.next = this.rnd(60, 120);
  }
  private rnd(a: number, b: number): number { return a + this.random() * (b - a); }
  /** Paving or mown grass with nothing on it, inside the fence and well away from every exhibit. */
  fits(x: number, z: number): boolean {
    const { state, d } = this.sim, w = state.world, i = Math.floor(x), j = Math.floor(z), t = j * w.w + i;
    if (!inside(w, i, j) || !w.owned[t] || !(w.path[t] || w.terrain[t] === LAWN) || d.buildingAt[t] || d.propsAt.get(t)?.length) return false;
    for (let b = -ALOOF; b <= ALOOF; b++) for (let a = -ALOOF; a <= ALOOF; a++) if (inside(w, i + a, j + b) && d.exhibitAt[t + b * w.w + a]) return false;
    return true;
  }
  /** How many of the eight tiles round a place have something standing on them. */
  private crowded(x: number, z: number): number {
    const { state, d } = this.sim, w = state.world, i = Math.floor(x), j = Math.floor(z); let n = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const t = (j + b) * w.w + i + a; if (inside(w, i + a, j + b) && (d.buildingAt[t] || d.propsAt.get(t)?.length)) n++; }
    return n;
  }
  /** Is a place in the picture, or within `slack` of its size? */
  private seen(rig: Rig, x: number, z: number, up = 0, slack = 1): boolean {
    const dx = x - rig.x, dz = z - rig.y; return Math.abs(dx * rig.right.x + dz * rig.right.z) < rig.span * 0.5 * slack && Math.abs(dx * rig.up.x + dz * rig.up.z + up * rig.up.y) < rig.span / rig.aspect * 0.5 * slack;
  }
  /** Tiles to the nearest person on foot, up to `most`. */
  private clear(x: number, z: number, most: number): number {
    let near = most * most; const { guests, staff } = this.sim.state;
    for (const g of guests) if (!(g.journey && g.journey.car >= 0)) near = Math.min(near, (g.x - x) ** 2 + (g.y - z) ** 2);
    for (const p of staff) near = Math.min(near, (p.x - x) ** 2 + (p.y - z) ** 2);
    return Math.sqrt(near);
  }
  /** Somewhere new in the picture for a flock, on open paving for choice and with nobody about. */
  private home(rig: Rig, f: Flock): boolean {
    let best = -99, bx = 0, bz = 0; const level = Math.hypot(rig.toEye.x, rig.toEye.z), deep = rig.span / rig.aspect / rig.toEye.y;
    for (let i = 0; i < 40; i++) {
      const u = this.rnd(-0.46, 0.46) * rig.span, v = this.rnd(-0.44, 0.44) * deep / level, x = Math.floor(rig.x + rig.right.x * u - rig.toEye.x * v) + 0.5, z = Math.floor(rig.y + rig.right.z * u - rig.toEye.z * v) + 0.5;
      if (!this.fits(x, z) || (f.state === 'down' && Math.hypot(x - f.x, z - f.z) < 3) || this.flocks.some(o => o !== f && o.state !== 'away' && Math.hypot(x - o.x, z - o.z) < 3)) continue;
      const room = this.clear(x, z, 4); if (room < 2) continue;
      const w = this.sim.state.world, k = room + (w.path[Math.floor(z) * w.w + Math.floor(x)] ? 1.5 : 0) - this.crowded(x, z) * 0.6 + this.rnd(0, 2); if (k > best) { best = k; bx = x; bz = z; }
    }
    if (best < -9) return false; f.x = bx; f.z = bz; return true;
  }
  /** A place for one bird by its flock's home. */
  private spot(f: Flock, b: Bird): void {
    for (let i = 0; i < 5; i++) { const a = this.rnd(0, 6.283), r = Math.sqrt(this.random()) * (i < 4 ? 0.62 : 0.35); b.bx = f.x + Math.cos(a) * r; b.bz = f.z + Math.sin(a) * r; if (this.fits(b.bx, b.bz)) break; }
    b.by = this.footing(b.bx, b.bz);
  }
  private land(b: Bird): void { b.x = b.bx; b.y = b.by; b.z = b.bz; b.time = b.peck = b.open = 0; b.wait = this.rnd(0.1, 1.2); }
  /** Up they go, one after another: to another home if there is one, else out of the picture. */
  private leave(rig: Rig, f: Flock, out: boolean): void {
    const was = f.state, ox = f.x, oz = f.z; f.leaving = out || !this.home(rig, f); f.scared = false;
    if (was === 'away' && f.leaving) { f.wait = this.rnd(3, 8); return; }
    // The edge of the picture nearest to where they stand, or a fresh one to come in from.
    const away = was === 'away' ? this.rnd(0, 6.283) : Math.atan2(oz - rig.y, ox - rig.x), reach = this.reach(rig) + 2, ex = rig.x + Math.cos(away) * reach, ez = rig.y + Math.sin(away) * reach, w = this.sim.state.world;
    for (const b of f.birds) {
      if (was === 'away') { b.x = ex + this.rnd(-1, 1); b.z = ez + this.rnd(-1, 1); b.y = groundY(w, b.x, b.z) + 3; }
      b.ax = b.x; b.ay = b.y; b.az = b.z;
      if (f.leaving) { b.bx = ex + this.rnd(-1, 1); b.bz = ez + this.rnd(-1, 1); b.by = groundY(w, b.bx, b.bz) + 3.5; } else this.spot(f, b);
      const far = Math.hypot(b.bx - b.ax, b.bz - b.az); b.time = Math.max(1.1, far / 5) * this.rnd(0.92, 1.12); b.lift = (f.leaving || was === 'away' ? 0.4 : 1) * Math.min(3, 0.9 + far * 0.16) * this.rnd(0.85, 1.15); b.t = -this.rnd(0, was === 'away' ? 0.5 : 0.22); b.peck = 0;
    }
    f.state = 'up'; f.wait = this.rnd(25, 60);
  }
  /** How far it is from the middle of the picture to its corners, over the ground. */
  private reach(rig: Rig): number { return Math.hypot(rig.span, rig.span / rig.aspect / rig.toEye.y) / 2; }
  /** Something went up, or came down, right here. */
  startle(x: number, z: number): void { for (const f of this.flocks) if (f.state === 'down' && Math.hypot(f.x - x, f.z - z) < NOISE) f.scared = true; }
  /** Four times a second: who is too near, whose ground is gone, and who has been left behind by the camera. */
  private watch(rig: Rig, out: boolean): void {
    for (const f of this.flocks) {
      if (f.state === 'away') { f.wait -= 0.25; if (!out && f.wait <= 0) this.leave(rig, f, false); continue; }
      if (f.state === 'up') continue; f.wait -= 0.25;
      if (!this.seen(rig, f.x, f.z, 0, 1.2)) { f.state = 'away'; f.wait = this.rnd(0.5, 4); }
      else if (out || f.scared || f.wait <= 0 || !this.fits(f.x, f.z) || this.clear(f.x, f.z, 2) < FRIGHT) this.leave(rig, f, out);
    }
  }
  private fly(b: Bird, dt: number): boolean {
    if ((b.t += dt) < 0) return true; const t = Math.min(1, b.t / b.time), k = t * t * (3 - 2 * t), veer = Math.sin(t * Math.PI) * Math.sin(b.beat) * 0.5, dx = b.bx - b.ax, dz = b.bz - b.az, d = Math.max(0.01, Math.hypot(dx, dz));
    b.x = lerp(b.ax, b.bx, k) - dz / d * veer; b.z = lerp(b.az, b.bz, k) + dx / d * veer; b.y = lerp(b.ay, b.by, t) + b.lift * Math.sin(Math.PI * Math.sqrt(t)); b.heading = Math.atan2(dz, dx); b.open = Math.min(1, b.t * 8, (b.time - b.t) * 6 + 0.1);
    return t < 1;
  }
  private forage(f: Flock, b: Bird, dt: number): void {
    if (b.time) { b.t += dt; const t = Math.min(1, b.t / b.time), hops = Math.max(1, Math.round(b.time / 0.16)); b.x = lerp(b.ax, b.bx, t); b.z = lerp(b.az, b.bz, t); b.y = lerp(b.ay, b.by, t) + Math.abs(Math.sin(t * hops * Math.PI)) * 0.03; if (t < 1) return; this.land(b); return; }
    b.peck = Math.max(0, b.peck - dt); if ((b.wait -= dt) > 0) return; const what = this.random();
    if (what < 0.55) { b.peck = 0.36; b.wait = this.rnd(0.4, 0.9); } else if (what < 0.7) { b.heading += this.rnd(-1.2, 1.2); b.wait = this.rnd(0.3, 1.4); }
    else {
      b.ax = b.x; b.ay = b.y; b.az = b.z; const a = Math.hypot(b.x - f.x, b.z - f.z) > 0.6 ? Math.atan2(f.z - b.z, f.x - b.x) : b.heading + this.rnd(-1.4, 1.4), r = this.rnd(0.12, 0.34); b.bx = b.x + Math.cos(a) * r; b.bz = b.z + Math.sin(a) * r;
      if (!this.fits(b.bx, b.bz)) { b.bx = b.x; b.bz = b.z; b.wait = 0.4; b.heading = Math.atan2(f.z - b.z, f.x - b.x); return; }
      b.by = this.footing(b.bx, b.bz); b.heading = a; b.t = 0; b.time = Math.round(r / 0.085) * 0.16;
    }
  }
  private honk(rig: Rig): void {
    const k = this.skein, a = this.rnd(0, 6.283), r = this.reach(rig) + HIGH + 2, off = this.rnd(-0.2, 0.2) * rig.span; k.dx = Math.cos(a); k.dz = Math.sin(a); k.n = 7 + Math.floor(this.random() * 3); k.on = true; k.gone = 0; k.up = groundY(this.sim.state.world, rig.x, rig.y) + HIGH;
    // Aim for the middle of the picture as it looks from the ground up there, not for the land below it.
    const level = Math.hypot(rig.toEye.x, rig.toEye.z), back = HIGH * level / rig.toEye.y; k.x = rig.x + rig.toEye.x / level * back - k.dx * r - k.dz * off; k.z = rig.y + rig.toEye.z / level * back - k.dz * r + k.dx * off; this.cross(rig, 0);
  }
  private cross(rig: Rig, dt: number): void {
    const k = this.skein, step = 2.7 * dt, w = this.sim.state.world; k.x += k.dx * step; k.z += k.dz * step; k.gone += step; k.up += (groundY(w, k.x, k.z) + HIGH - k.up) * (1 - Math.exp(-0.5 * dt));
    for (let i = 0; i < k.n; i++) {
      const b = this.geese[i], rank = (i + 1) >> 1, side = i & 1 ? 1 : -1; b.beat += dt * (8 + (i % 3) * 0.4); const back = rank * 0.62 + Math.sin(b.beat * 0.09 + i) * 0.07, wide = side * rank * 0.55 + Math.sin(b.beat * 0.07 + i * 2) * 0.05;
      b.x = k.x - k.dx * back - k.dz * wide; b.z = k.z - k.dz * back + k.dx * wide; b.y = k.up + Math.sin(b.beat * 0.11 + i) * 0.08; b.heading = Math.atan2(k.dz, k.dx); b.open = 1;
    }
    const most = this.reach(rig) + HIGH + 2; if (k.gone > most && !this.seen(rig, k.x, k.z, HIGH, 1.6)) { k.on = false; k.next = this.rnd(60, 120); }
  }
  /** `dusk` is how far the light has gone. Birds roost in the evening and shelter from rain, and from far off or beside a portrait there are none. */
  frame(dt: number, rig: Rig, running: boolean, dusk: number): void {
    const near = !rig.still && !rig.close && rig.span <= FAR, out = dusk > 0 || weather(this.sim.state) === 'rain'; if (!running) dt = 0;
    this.sheltered = out ? this.sheltered + dt : 0; const show = near && dusk < 0.13 && !(out && (this.fresh || this.sheltered > 5));
    if (near && running && dt > 0 && !show) { this.fresh = false; if (this.skein.on) { this.skein.on = false; this.skein.next = this.rnd(60, 120); } for (const f of this.flocks) if (f.state !== 'away') { f.state = 'away'; f.wait = this.rnd(1, 6); } }
    if (!show) { this.mesh.visible = false; this.mesh.count = 0; return; }
    if (running) {
      // A park that has just been opened has its birds in it already.
      if (this.fresh) { this.fresh = false; for (const f of this.flocks) { if (!this.home(rig, f)) { f.wait = this.rnd(2, 6); continue; } f.state = 'down'; f.wait = this.rnd(15, 60); for (const b of f.birds) { this.spot(f, b); this.land(b); b.heading = this.rnd(0, 6.283); } } }
      if ((this.clock += dt) > 0.25) { this.clock = 0; this.watch(rig, out); }
      for (const f of this.flocks) {
        if (f.state === 'down') for (const b of f.birds) this.forage(f, b, dt);
        else if (f.state === 'up') { let up = 0; for (const b of f.birds) if (b.time) { b.beat += dt * 52; if (this.fly(b, dt)) up++; else this.land(b); } if (!up) { f.state = f.leaving ? 'away' : 'down'; if (f.leaving) f.wait = this.rnd(4, 12); } }
      }
      const k = this.skein; if (k.on) this.cross(rig, dt); else if (!out && (k.next -= dt) <= 0) this.honk(rig);
    }
    this.write(rig);
  }
  private write(rig: Rig): void {
    // A little larger from further off, or they would be dots.
    let n = 0; const big = this.big = Math.min(1.45, Math.max(0.8, rig.span / 22)), put = (b: Bird, neck: number, swing: number) => {
      const peck = b.peck > 0 ? Math.sin(b.peck / 0.36 * Math.PI) * 0.75 : 0, size = b.size * big; this.e.set(0, -b.heading, -peck);
      this.m.compose(this.p.set(b.x, b.y, b.z), this.q.setFromEuler(this.e), this.s.setScalar(size)); this.mesh.setMatrixAt(n, this.m); this.mesh.setColorAt(n, b.tint); this.pose.setXYZ(n, b.open, 0.12 + Math.sin(b.beat) * swing, neck); n++;
    };
    for (const f of this.flocks) if (f.state !== 'away') for (const b of f.birds) put(b, 0, 0.95);
    if (this.skein.on) for (let i = 0; i < this.skein.n; i++) put(this.geese[i], 0.32, 0.5);
    this.mesh.count = n; this.mesh.visible = n > 0; if (!n) return; this.mesh.instanceMatrix.needsUpdate = this.pose.needsUpdate = this.mesh.instanceColor!.needsUpdate = true;
  }
  /** A soft patch where the sun would throw each bird's shadow, fainter the higher it flies. */
  shadows(out: Blobs, sun: THREE.Vector3): void {
    if (!this.mesh.visible) return; const w = this.sim.state.world, dx = -sun.x / sun.y, dz = -sun.z / sun.y, put = (b: Bird, dark: number) => {
      const high = Math.max(0, b.y - groundY(w, b.x, b.z) - 0.05), x = b.x + dx * high, z = b.z + dz * high; if (x < 0 || z < 0 || x >= w.w || z >= w.h) return;
      const y = high ? this.footing(x, z) : b.y; out.add(x, y + 0.004, z, b.heading, b.size * this.big * 0.62, b.size * this.big * (0.32 + 0.4 * b.open), dark);
    };
    for (const f of this.flocks) if (f.state !== 'away') for (const b of f.birds) put(b, b.open ? 0.24 : 0.42);
    if (this.skein.on) for (let i = 0; i < this.skein.n; i++) put(this.geese[i], 0.4);
  }
  dispose(): void { this.scene.remove(this.mesh); this.mesh.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
