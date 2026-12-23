// Guests and staff. One mesh per body part for the whole crowd, posed by hand each frame: a walk that keeps pace with the ground,
// something to do with the hands, and a seat for anyone who has earned one.
import * as THREE from 'three';
import type { Sim, StaffRole, Staff, GuestGroup, Building } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { angDiff, clamp, groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { modelMaterial } from './kit.ts';
import { BODY, PARTS, PART_IDS, type PartId } from './people-parts.ts';
import { JOINT, TOOL, CAMERA, balloonFor, foodFor, souvenirFor, handbagFor, guestOutfit, staffOutfit, type Outfit, type Piece, type Weather } from './people-looks.ts';
import { DECK_Y, TIERS } from './models-venues.ts';
import { SEAT } from './models-works.ts';
import { buildingSpot, facing } from './view-objects.ts';
import { PATH_RISE } from './view-relief.ts';

/* ------------------------------------------------------------------ frames: 3x4 matrices, column by column, in one scratch array */
const JOINTS = 13, F = new Float32Array((JOINTS + 2) * 12), ROOT = JOINTS, HIPS = JOINTS + 1;
/** Frame `to` = frame `from` moved by (x,y,z) and turned about y, then z, then x, then scaled. */
function hang(to: number, from: number, x: number, y: number, z: number, ry = 0, rz = 0, rx = 0, sx = 1, sy = sx, sz = sx): void {
  const o = to * 12, p = from * 12;
  let cy = 1, ny = 0, cz = 1, nz = 0, cx = 1, nx = 0;          // most joints turn about one axis at most
  if (ry) { cy = Math.cos(ry); ny = Math.sin(ry); } if (rz) { cz = Math.cos(rz); nz = Math.sin(rz); } if (rx) { cx = Math.cos(rx); nx = Math.sin(rx); }
  const b0 = -nz * cx, c0 = nz * nx, X0 = cy * cz * sx, X1 = nz * sx, X2 = -ny * cz * sx, Y0 = (cy * b0 + ny * nx) * sy, Y1 = cz * cx * sy, Y2 = (cy * nx - ny * b0) * sy, Z0 = (cy * c0 + ny * cx) * sz, Z1 = -cz * nx * sz, Z2 = (cy * cx - ny * c0) * sz;
  const u0 = F[p], u1 = F[p + 1], u2 = F[p + 2], v0 = F[p + 3], v1 = F[p + 4], v2 = F[p + 5], w0 = F[p + 6], w1 = F[p + 7], w2 = F[p + 8];
  F[o] = u0 * X0 + v0 * X1 + w0 * X2; F[o + 1] = u1 * X0 + v1 * X1 + w1 * X2; F[o + 2] = u2 * X0 + v2 * X1 + w2 * X2;
  F[o + 3] = u0 * Y0 + v0 * Y1 + w0 * Y2; F[o + 4] = u1 * Y0 + v1 * Y1 + w1 * Y2; F[o + 5] = u2 * Y0 + v2 * Y1 + w2 * Y2;
  F[o + 6] = u0 * Z0 + v0 * Z1 + w0 * Z2; F[o + 7] = u1 * Z0 + v1 * Z1 + w1 * Z2; F[o + 8] = u2 * Z0 + v2 * Z1 + w2 * Z2;
  F[o + 9] = F[p + 9] + u0 * x + v0 * y + w0 * z; F[o + 10] = F[p + 10] + u1 * x + v1 * y + w1 * z; F[o + 11] = F[p + 11] + u2 * x + v2 * y + w2 * z;
}

/* ------------------------------------------------------------------ poses */
interface Arm { swing: number; out: number; turn: number; bent: boolean }
interface Pose { lean: number; twist: number; drop: number; legL: number; kneeL: number; legR: number; kneeR: number; spread: number; L: Arm; R: Arm; look: number; nod: number; skirt: number; tipL: number; tipR: number; itemSpin: number }
const arm = (): Arm => ({ swing: 0, out: 0.12, turn: 0, bent: false });
const P: Pose = { lean: 0, twist: 0, drop: 0, legL: 0, kneeL: 0, legR: 0, kneeR: 0, spread: 0, L: arm(), R: arm(), look: 0, nod: 0, skirt: 0, tipL: 0, tipR: 0, itemSpin: 0 };
function rest(): void {
  P.lean = P.twist = P.drop = P.legL = P.kneeL = P.legR = P.kneeR = P.spread = P.look = P.nod = P.skirt = P.tipL = P.tipR = P.itemSpin = 0;
  for (const a of [P.L, P.R]) { a.swing = 0.04; a.out = 0.13; a.turn = 0; a.bent = false; }
}
function walk(phase: number, amp: number): void {
  const s = Math.sin(phase), c = Math.cos(phase);
  P.legR = s * amp; P.kneeR = Math.max(0, c) * amp * 1.25 + amp * 0.08; P.legL = -s * amp; P.kneeL = Math.max(0, -c) * amp * 1.25 + amp * 0.08;
  P.L.swing += s * amp * 0.75; P.R.swing -= s * amp * 0.75; P.twist = s * amp * 0.12; P.lean += amp * 0.09; P.drop = (1 - Math.cos(s * amp)) * 0.16; P.skirt = 0;
}
/** Ease an arm toward a gesture by weight w. */
function reach(a: Arm, w: number, swing: number, out: number, turn: number, bent: boolean): void { a.swing += (swing - a.swing) * w; a.out += (out - a.out) * w; a.turn += (turn - a.turn) * w; if (w > 0.2) a.bent = bent; }
function sit(): void { P.legL = P.legR = 1.5; P.kneeL = P.kneeR = 1.42; P.spread = 0.05; P.skirt = 1.15; P.L.swing = P.R.swing = 0.45; P.L.bent = P.R.bent = true; P.L.turn = -0.3; P.R.turn = 0.3; }

/** Turn the pose into joint frames for a body standing at (x,y,z). */
function build(o: Outfit, x: number, y: number, z: number, heading: number): void {
  const s = o.size, c = Math.cos(heading) * s, n = Math.sin(heading) * s, r = ROOT * 12, g = o.girth, hip = BODY.hip - P.drop;
  F[r] = c; F[r + 1] = 0; F[r + 2] = n; F[r + 3] = 0; F[r + 4] = s; F[r + 5] = 0; F[r + 6] = -n; F[r + 7] = 0; F[r + 8] = c; F[r + 9] = x; F[r + 10] = y; F[r + 11] = z;
  hang(HIPS, ROOT, 0, hip, 0, P.twist, -(P.lean + o.stoop));
  hang(JOINT.thighL, ROOT, 0, hip, -0.0195 * g, 0, P.legL, P.spread, g, 1, g); hang(JOINT.thighR, ROOT, 0, hip, 0.0195 * g, 0, P.legR, -P.spread, g, 1, g);
  hang(JOINT.shinL, JOINT.thighL, 0, -BODY.thigh, 0, 0, -P.kneeL); hang(JOINT.shinR, JOINT.thighR, 0, -BODY.thigh, 0, 0, -P.kneeR);
  hang(JOINT.torso, HIPS, 0, 0, 0, 0, 0, 0, g, 1, g); hang(JOINT.skirt, HIPS, 0, 0.012, 0, -P.twist, P.skirt, 0, g, P.skirt ? 0.8 : 1, g);
  hang(JOINT.armL, HIPS, 0, BODY.shoulder - 0.006, -(BODY.half - 0.002) * g, P.L.turn, P.L.swing, P.L.out); hang(JOINT.armR, HIPS, 0, BODY.shoulder - 0.006, (BODY.half - 0.002) * g, P.R.turn, P.R.swing, -P.R.out);
  hang(JOINT.head, HIPS, 0, BODY.neck - 0.004, 0, P.look, P.nod + P.lean * 0.6 + o.stoop * 0.7, 0, o.head); hang(JOINT.hair, JOINT.head, 0, o.hatted ? 0.013 : 0, 0, 0, 0, 0, o.hatted ? 0.89 : 1, o.hatted ? 0.7 : 1, o.hatted ? 0.89 : 1); hang(JOINT.back, HIPS, -0.052, 0.078, 0);
  grip(JOINT.handL, JOINT.armL, P.L.bent, P.tipL); grip(JOINT.handR, JOINT.armR, P.R.bent, P.tipR);
}
/** Whatever is held stays upright however the arm is turned: the hand's place, the body's axes. */
function grip(hand: number, joint: number, bent: boolean, tip: number): void {
  const a = joint * 12, h = hand * 12, u = bent ? 0.06 : 0, v = bent ? -0.059 : -0.121;
  hang(hand, ROOT, 0, 0, 0, P.itemSpin, tip);
  for (let i = 0; i < 3; i++) F[h + 9 + i] = F[a + 9 + i] + F[a + i] * u + F[a + 3 + i] * v;
}

/* ------------------------------------------------------------------ drawing */
const ARM = PART_IDS.indexOf('arm'), BENT = PART_IDS.indexOf('armBent');
const SHADED: ReadonlySet<PartId> = new Set(['thigh', 'shin', 'torso', 'skirt', 'arm', 'head', 'hairLong', 'brim', 'balloon']);
class Bin {
  count = 0; private mesh!: THREE.InstancedMesh; private dyes!: THREE.InstancedInterleavedBuffer; private worn: (Float32Array | null)[] = []; private cap = 0; private dirty = false; private mats: Float32Array = new Float32Array(0);
  constructor(private scene: THREE.Scene, private base: THREE.BufferGeometry, private mat: THREE.Material, private shade: boolean) { this.grow(48); }
  private grow(cap: number): void {
    const old = this.mesh as THREE.InstancedMesh | undefined, oldDyes = this.dyes as THREE.InstancedInterleavedBuffer | undefined, g = new THREE.BufferGeometry();
    for (const k of Object.keys(this.base.attributes)) g.setAttribute(k, this.base.attributes[k]);
    this.dyes = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 9), 9); this.dyes.setUsage(THREE.DynamicDrawUsage);
    ['aA', 'aB', 'aC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.dyes, 3, i * 3)));
    const m = this.mesh = new THREE.InstancedMesh(g, this.mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = this.shade; m.receiveShadow = true; m.count = 0;
    if (old && oldDyes) { m.instanceMatrix.array.set(old.instanceMatrix.array); this.dyes.array.set(oldDyes.array); this.scene.remove(old); old.geometry.dispose(); old.dispose(); this.dirty = true; }
    this.cap = cap; this.mats = m.instanceMatrix.array as Float32Array; this.scene.add(m);
  }
  add(frame: number, dye: Float32Array): void {
    if (this.count === this.cap) this.grow(Math.ceil(this.cap * 1.7));
    const n = this.count++, a = this.mats, o = n * 16, f = frame * 12;
    // The last column of each axis stays zero from the start; only the final 1 needs writing.
    a[o] = F[f]; a[o + 1] = F[f + 1]; a[o + 2] = F[f + 2]; a[o + 4] = F[f + 3]; a[o + 5] = F[f + 4]; a[o + 6] = F[f + 5]; a[o + 8] = F[f + 6]; a[o + 9] = F[f + 7]; a[o + 10] = F[f + 8]; a[o + 12] = F[f + 9]; a[o + 13] = F[f + 10]; a[o + 14] = F[f + 11]; a[o + 15] = 1;
    if (this.worn[n] !== dye) { this.worn[n] = dye; this.dyes.array.set(dye, n * 9); this.dirty = true; }
  }
  flush(): void {
    const m = this.mesh, n = this.count; m.count = n; m.visible = n > 0; if (!n) return;
    m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true;
    if (this.dirty) { this.dirty = false; this.dyes.clearUpdateRanges(); this.dyes.addUpdateRange(0, n * 9); this.dyes.needsUpdate = true; }
  }
  dispose(): void { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); this.base.dispose(); }
}
/** The usual paper, dyed per wearer. */
function crowdMaterial(): THREE.MeshLambertMaterial {
  const m = modelMaterial();
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMask; attribute vec3 aA; attribute vec3 aB; attribute vec3 aC;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= mix(mix(mix(vec3(1.0), aA, aMask.x), aB, aMask.y), aC, aMask.z);');
  };
  m.customProgramCacheKey = () => 'mm-people'; return m;
}

/* ------------------------------------------------------------------ who is where */
interface Body { key: number; x: number; y: number; z: number; ex: number; ey: number; ez: number; heading: number; phase: number; amp: number; fresh: boolean; outfit: Outfit; extra: Piece[]; walkBack: number; walkSide: number; standFwd: number; standSide: number }
const TRAIL = 14, STEP = 0.07;
interface Party { stamp: number; weather: Weather; size: number; carry: string; heading: number; still: number; place: string; slots: number[]; trail: Float32Array; seen: number; bodies: Body[]; rider: number; mount: number; lane: number }
interface Spot { x: number; y: number; z: number; heading: number; sit: boolean }

/** Seats in the talk theater, worked out from the same numbers that draw the tiers. Local coordinates. */
const BLEACHERS: Spot[] = TIERS.span.flatMap((span, i) => {
  const r = TIERS.r0 + i * TIERS.step + 0.1, n = Math.floor((span * 2 * r) / 0.2), out: Spot[] = [];
  for (let j = 0; j < n; j++) { const a = -span + ((j + 0.5) / n) * span * 2, x = Math.sin(a) * r, z = TIERS.cz - Math.cos(a) * r; if (Math.abs(a) > span / 9 + 0.05 && Math.abs(x) < 1.88 && z > -1.36) out.push({ x, y: 0.034 + (i + 1) * TIERS.rise, z, heading: Math.atan2(TIERS.cz - z, -x), sit: true }); }
  return out;
});
const STOOLS: Spot[] = [-1.05, -0.32, 1.08].flatMap(t => [0, 1, 2].map(i => { const a = i * 2.1 + t; return { x: t + Math.cos(a) * 0.17, y: 0.125, z: 0.76 + Math.sin(a) * 0.17, heading: a + Math.PI, sit: true }; }));
const DECKING: Spot[] = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return { x: Math.cos(a) * 1.17, y: 0.115, z: Math.sin(a) * 1.17, heading: a - Math.PI / 2, sit: false }; });
const SEATING: Partial<Record<Building['def'], Spot[]>> = { amphitheater: BLEACHERS, cafeteria: STOOLS, carousel: DECKING };
/** Rooms with a roof and four walls: people inside are simply inside. */
const INDOORS: ReadonlySet<Building['def']> = new Set(['restroom', 'gift_shop', 'cafeteria', 'first_aid']);

const smooth = (t: number) => t * t * (3 - 2 * t), near = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
/** How people dressed this morning. */
function weatherAt(sim: Sim, tick: number): Weather {
  const s = sim.state, m = (((s.startMonth + tick / TICKS_PER_MONTH) % 12) + 12) % 12, winter = m >= 11 || m < 2, summer = m >= 5 && m < 8;
  if (s.climate === 'tropical') return 'warm';
  if (s.climate === 'arid') return winter ? 'mild' : 'warm';
  return winter ? 'cold' : summer ? 'warm' : 'mild';
}

/** Guests and staff, instanced. */
export class PeopleRenderer {
  private readonly material = crowdMaterial(); private bins: Bin[] | null = null;
  private readonly parties = new Map<number, Party>(); private readonly crew = new Map<number, { stamp: number; weather: Weather; body: Body }>();
  private readonly taken = new Map<number, Set<number>>();
  private stamp = 0; private last = -1; private lastTick = -1; private idle = 0; private spin = 0;
  // Where everyone was drawn last, for picking: x, y, z, height, id (negative for staff).
  private marks: Float64Array = new Float64Array(5 * 256); private drawn = 0;
  private readonly at = { x: 0, y: 0, h: 0 };
  constructor(public scene: THREE.Scene) {}

  sync(sim: Sim, alpha: number, time: number): void {
    const dt = this.last < 0 ? 0 : clamp(time - this.last, 0, 0.1); this.last = time; this.stamp++; this.drawn = 0;
    this.idle = sim.state.tick === this.lastTick ? this.idle + dt : 0; this.lastTick = sim.state.tick; if (this.idle < 0.35) this.spin = (this.spin + dt * 0.5) % (Math.PI * 2);
    const bins = this.bins ??= PART_IDS.map(id => new Bin(this.scene, PARTS[id](), this.material, SHADED.has(id)));
    for (const b of bins) b.count = 0;
    for (const g of sim.state.guests) this.party(sim, g, alpha, time, dt);
    for (const s of sim.state.staff) this.worker(sim, s, alpha, time, dt);
    for (const [id, p] of this.parties) if (p.stamp !== this.stamp) { this.leave(p); this.parties.delete(id); }
    for (const [id, c] of this.crew) if (c.stamp !== this.stamp) this.crew.delete(id);
    for (const b of bins) b.flush();
  }

  private newBody(key: number, outfit: Outfit): Body { return { key, x: 0, y: 0, z: 0, ex: 0, ey: 0, ez: 0, heading: 0, phase: hash2(key, 3) * 6.28, amp: 0, fresh: true, outfit, extra: [], walkBack: 0, walkSide: 0, standFwd: 0, standSide: 0 }; }

  /* ---------------------------------------------------------------- guests */
  private dress(sim: Sim, g: GuestGroup): Party {
    let p = this.parties.get(g.id);
    if (p && p.size === g.members.length) return p;
    if (p) this.leave(p);
    const weather = weatherAt(sim, g.arrived), kids: number[] = [], grown: number[] = []; g.members.forEach((m, i) => (m.kind === 'child' ? kids : grown).push(i));
    const lift = kids.length > 0 && g.members.some(m => m.kind === 'adult') && hash2(g.id, 21) < 0.3;
    p = { stamp: 0, weather, size: g.members.length, carry: '', heading: g.heading, still: 1, place: '', slots: [], trail: new Float32Array(TRAIL * 2), seen: -1, bodies: g.members.map((m, i) => this.newBody((g.id * 8 + i) | 0, guestOutfit(m, g.id, weather))), rider: lift ? kids[0] : -1, mount: lift ? g.members.findIndex(m => m.kind === 'adult') : -1, lane: (hash2(g.id, 22) - 0.5) * 0.1 };
    // Two abreast on the move. In front of an exhibit: grown-ups in a row, children ahead of them.
    const afoot = [...grown, ...kids].filter(i => i !== p!.rider), J = (i: number, s: number) => (hash2(g.id * 8 + i, s) - 0.5) * 0.04;
    afoot.forEach((i, k) => { const b = p!.bodies[i], row = k >> 1, alone = k === afoot.length - 1 && k % 2 === 0; b.walkBack = row * 0.17 - 0.03 + J(i, 23); b.walkSide = (alone ? (row ? 0.03 : 0) : (k % 2 ? 1 : -1) * 0.072) + J(i, 24); });
    const line = (who: number[], fwd: number, gap: number) => who.forEach((i, k) => { const b = p!.bodies[i]; b.standFwd = fwd + J(i, 25); b.standSide = (k - (who.length - 1) / 2) * gap + J(i, 26); });
    const front = kids.filter(i => i !== p!.rider); line(grown, front.length ? -0.055 : 0, grown.length > 3 ? 0.125 : 0.145); line(front, 0.085, 0.13);
    if (p.rider >= 0) { const r = p.bodies[p.rider], m = p.bodies[p.mount]; r.walkBack = m.walkBack; r.walkSide = m.walkSide; r.standFwd = m.standFwd; r.standSide = m.standSide; }
    this.parties.set(g.id, p); return p;
  }
  /** What the party has picked up since. */
  private load(g: GuestGroup, p: Party): void {
    if (p.carry === g.carry) return; p.carry = g.carry;
    const kid = g.members.findIndex(m => m.kind === 'child'), first = kid >= 0 ? kid : 0;
    p.bodies.forEach((b, i) => {
      b.extra = [];
      if (g.carry === 'balloon' && i === first) b.extra.push(balloonFor(g.id));
      else if (g.carry === 'food' && (i !== p.mount)) b.extra.push(foodFor(g.members[i].look | 0));
      else if (g.carry === 'souvenir' && i === (p.mount === 0 ? Math.min(1, p.size - 1) : 0)) b.extra.push(souvenirFor(g.id));
      if (b.outfit.bag && g.carry !== 'food') b.extra.push(handbagFor(g.members[i].look | 0));
    });
  }
  private leave(p: Party): void { if (!p.slots.length) return; const set = this.taken.get(Number(p.place.split(':')[1])); if (set) for (const s of p.slots) set.delete(s); p.slots = []; }

  /** Point `back` tiles behind the party along the way it came, with the direction of travel there. */
  private trace(p: Party, x: number, y: number, back: number): void {
    const at = this.at; at.h = p.heading; at.x = x; at.y = y;
    if (back <= 0) { at.x -= Math.cos(p.heading) * back; at.y -= Math.sin(p.heading) * back; return; }
    let left = back, ax = x, ay = y;
    for (let i = 0; i < TRAIL; i++) {
      const k = ((p.seen - i) % TRAIL + TRAIL) % TRAIL, bx = p.trail[k * 2], by = p.trail[k * 2 + 1], d = Math.hypot(bx - ax, by - ay);
      if (d > 1e-5) { const t = Math.min(1, left / d); if (d > 0.02) at.h = Math.atan2(ay - by, ax - bx); at.x = ax + (bx - ax) * t; at.y = ay + (by - ay) * t; if (d >= left) return; left -= d; }
      ax = bx; ay = by;
    }
  }
  private ground(sim: Sim, x: number, y: number): number { const w = sim.state.world, cx = clamp(Math.floor(x), 0, w.w - 1), cy = clamp(Math.floor(y), 0, w.h - 1); return groundY(w, x, y) + (w.path[cy * w.w + cx] ? PATH_RISE : 0); }

  private party(sim: Sim, g: GuestGroup, alpha: number, time: number, dt: number): void {
    const p = this.dress(sim, g), w = sim.state.world, n = p.size; if (!n) return; p.stamp = this.stamp; this.load(g, p);
    const x = g.px + (g.x - g.px) * alpha, y = g.py + (g.y - g.py) * alpha, afoot = Math.abs(g.x - g.px) + Math.abs(g.y - g.py) > 1e-4;
    // The trail lets the ones behind go round corners instead of across them.
    const k0 = ((p.seen % TRAIL) + TRAIL) % TRAIL, gone = p.seen < 0 ? 9 : Math.hypot(x - p.trail[k0 * 2], y - p.trail[k0 * 2 + 1]);
    if (gone > 1.6) { p.heading = g.heading; p.seen = TRAIL - 1; for (let i = 0; i < TRAIL; i++) { const b = (TRAIL - 1 - i) * STEP; p.trail[i * 2] = x - Math.cos(g.heading) * b; p.trail[i * 2 + 1] = y - Math.sin(g.heading) * b; } if (gone < 9) for (const b of p.bodies) b.fresh = true; }
    else if (gone > STEP) { p.seen++; if (p.seen > 1e6) p.seen = TRAIL + (p.seen % TRAIL); const k = p.seen % TRAIL; p.trail[k * 2] = x; p.trail[k * 2 + 1] = y; }
    p.heading += angDiff(p.heading, g.heading) * near(9, dt); p.still = clamp(p.still + (afoot ? -dt * 4 : dt * 3), 0, 1); const still = smooth(p.still);

    // Under a roof, on a deck, in a seat.
    let house: Building | undefined, seats: Spot[] | undefined, mode: 'open' | 'bench' | 'seat' | 'deck' | 'floor' = 'open', hidden = false;
    if (g.state === 'rest' && g.goal.type === 'building') { const b = sim.d.byId.building(g.goal.id); if (b?.def === 'bench') { house = b; mode = 'bench'; } }
    else if (g.state === 'use' || g.state === 'view') {
      const id = sim.d.buildingAt[clamp(Math.floor(y), 0, w.h - 1) * w.w + clamp(Math.floor(x), 0, w.w - 1)], b = id ? sim.d.byId.building(id) : undefined;
      if (b && !BUILDINGS[b.def].onPath) { house = b; seats = SEATING[b.def]; mode = seats ? 'seat' : b.def === 'overlook_deck' ? 'deck' : 'floor'; hidden = !seats && INDOORS.has(b.def); }
    }
    const place = house ? `${mode}:${house.id}` : 'open', changed = place !== p.place;
    if (changed) {
      this.leave(p); p.place = place;
      if (house && seats) { let set = this.taken.get(house.id); if (!set) this.taken.set(house.id, set = new Set()); let k = Math.floor(hash2(g.id, house.id, 27) * seats.length); for (let tries = 0; p.slots.length < n && tries < seats.length; tries++, k = (k + 1) % seats.length) if (!set.has(k)) { set.add(k); p.slots.push(k); } }
    }
    const D = house && BUILDINGS[house.def], spot = house && buildingSpot(sim, house.def, house.x, house.y, house.rot), a = house ? facing(house.rot) : 0, ca = Math.cos(a), sa = Math.sin(a), dirX = Math.cos(p.heading), dirZ = Math.sin(p.heading);

    for (let q = 0; q < n; q++) {
      // The one on somebody's shoulders goes last, once there are shoulders to sit on.
      const i = p.rider < 0 ? q : q === n - 1 ? p.rider : q < p.rider ? q : q + 1, b = p.bodies[i], riding = i === p.rider && mode !== 'seat' && mode !== 'bench';
      let tx = x + dirX * b.standFwd - dirZ * b.standSide, tz = y + dirZ * b.standFwd + dirX * b.standSide, ty = 0, face = p.heading, seated = false;
      if (!house || !spot || !D) {
        if (still < 1) { this.trace(p, x, y, b.walkBack); const side = b.walkSide + p.lane, h = this.at.h, wx = this.at.x - Math.sin(h) * side, wz = this.at.y + Math.cos(h) * side; tx = wx + (tx - wx) * still; tz = wz + (tz - wz) * still; if (still < 0.5) face = h; }
        ty = this.ground(sim, tx, tz);
      } else {
        let lx = 0, ly = 0, lz = 0, lh = 0;
        if (mode === 'bench') {
          const m = Math.min(3, n); seated = i < 3; lh = Math.PI / 2;
          if (seated) { lx = (i - (m - 1) / 2) * 0.215; ly = SEAT.y + 0.026; lz = -0.045; } else { lx = i % 2 ? 0.5 : -0.5; lz = 0.1; }
        } else if (mode === 'seat') {
          const s = seats![p.slots[i] ?? -1]; if (!s) continue; ({ x: lx, y: ly, z: lz, heading: lh, sit: seated } = s); if (seated) ly += 0.026;
          if (house.def === 'carousel') { const c = Math.cos(this.spin), v = Math.sin(this.spin), ox = lx; lx = c * ox + v * lz; lz = -v * ox + c * lz; lh -= this.spin; }
        } else {
          const dx = tx - spot.x, dz = tz - spot.z, deck = mode === 'deck', ex = D.w / 2 - 0.17; lx = clamp(ca * dx - sa * dz, -ex, ex); lz = clamp(sa * dx + ca * dz, -D.d / 2 + 0.17, deck ? 0.36 : D.d / 2 - 0.17); ly = deck ? DECK_Y : 0.036; lh = p.heading + a;
        }
        tx = spot.x + ca * lx + sa * lz; tz = spot.z - sa * lx + ca * lz; ty = spot.y + ly; face = lh - a;
        if (mode === 'bench' && !seated) ty = this.ground(sim, tx, tz);
      }
      if (seated) ty -= BODY.hip * b.outfit.size;
      if (b.fresh) { b.heading = face; b.ex = b.ey = b.ez = 0; } else if (changed) { b.ex = b.x - tx; b.ey = b.y - ty; b.ez = b.z - tz; }
      const settle = Math.exp(-dt * 4.5); b.ex *= settle; b.ey *= settle; b.ez *= settle;
      const nx = tx + b.ex, ny = ty + b.ey, nz = tz + b.ez, v = dt > 0 && !b.fresh ? Math.min(6, Math.hypot(nx - b.x, nz - b.z) / dt) : 0;
      b.y = b.fresh ? ny : b.y + (ny - b.y) * near(16, dt); b.x = nx; b.z = nz; b.fresh = false;
      b.heading += angDiff(b.heading, face) * near(8, dt);
      if (hidden) continue;
      rest(); this.stride(b, seated || riding ? 0 : v, dt);
      const o = b.outfit; let y0 = b.y, tool: Piece | null = null;
      if (riding) {
        const m = p.bodies[p.mount], mo = m.outfit; b.x = m.x - Math.cos(m.heading) * 0.012; b.z = m.z - Math.sin(m.heading) * 0.012; b.heading = m.heading; b.y = m.y; y0 = m.y + (BODY.hip + BODY.shoulder + 0.022) * mo.size - BODY.hip * o.size;
        P.legL = P.legR = 1.2; P.kneeL = P.kneeR = 1.05; P.spread = 0.16; P.skirt = 0.6; const wave = g.state === 'view' && hash2(b.key, Math.floor(time / 3)) < 0.4; reach(P.L, 1, 1.05, 0, 0.35, true); reach(P.R, 1, wave ? 2.5 + Math.sin(time * 9) * 0.25 : 1.05, wave ? 0.2 : 0, wave ? 0 : -0.35, !wave); P.look = Math.sin(time * 0.6 + b.phase) * 0.3;
      } else if (seated) { sit(); P.look = Math.sin(time * 0.45 + b.key) * 0.5; P.nod = -0.06; }
      else tool = this.linger(g, p, b, i, time);
      this.hold(b, time);
      build(o, b.x, y0, b.z, b.heading); this.draw(o, b.extra, tool); this.mark(b.x, y0, b.z, BODY.top * o.size, g.id);
    }
  }

  /** Step length from the ground actually covered, so feet keep pace until the clock runs very fast. */
  private stride(b: Body, v: number, dt: number): void {
    const want = v < 0.05 ? 0 : clamp(0.27 + v * 0.27, 0, 0.74); b.amp += (want - b.amp) * near(10, dt);
    if (v >= 0.05) b.phase = (b.phase + Math.min(15, (v * Math.PI * 2) / (4 * BODY.hip * b.outfit.size * Math.sin(Math.max(0.3, b.amp)))) * dt) % (Math.PI * 2);
    if (b.amp > 0.01) walk(b.phase, b.amp);
  }
  /** What people do with themselves while standing about. */
  private linger(g: GuestGroup, p: Party, b: Body, i: number, time: number): Piece | null {
    const calm = 1 - clamp(b.amp * 4, 0, 1), k = b.key, child = g.members[i].kind === 'child';
    if (g.state === 'flee') { reach(P.L, 1, 2.5 + Math.sin(time * 11 + k) * 0.3, 0.35, 0, false); reach(P.R, 1, 2.5 + Math.cos(time * 12 + k) * 0.3, 0.35, 0, false); P.lean = 0.16; return null; }
    P.look = Math.sin(time * 0.5 + b.phase * 3 + k) * 0.32 * calm; P.lean += Math.sin(time * 0.8 + k) * 0.015 * calm;
    if (i === p.mount) { reach(P.L, 1, 0.95, -0.05, 0.25, true); reach(P.R, 1, 0.95, -0.05, -0.25, true); return null; }
    if (calm < 0.5) return null;
    if (g.state !== 'view') { if (hash2(k, 28) < 0.3) { reach(P.L, calm, -0.25, 0.5, -1.1, true); } return null; }   // hand on hip
    // Turns of four and a half seconds, eased in and out: point it out, take the picture, jump up and down.
    const t = time / 4.5 + hash2(k, 29), turn = Math.floor(t), f = t - turn, w = smooth(clamp(Math.min(f, 1 - f) * 7, 0, 1)) * calm, roll = hash2(k, turn, 30), free = !b.extra.some(e => e.joint === JOINT.handR);
    if (free && roll < 0.24) { reach(P.R, w, 1.62 + Math.sin(time * 2.2) * 0.05, -0.1, 0, false); P.look *= 1 - w; P.lean += 0.05 * w; }
    else if (free && b.outfit.camera && roll < 0.6) { reach(P.R, w, 1.72, 0, 0.5, true); reach(P.L, w, 1.72, 0, -0.5, true); P.look *= 1 - w; P.nod = 0; return w > 0.6 ? CAMERA : null; }
    else if (child && g.thoughtTone >= 0 && roll > 0.55) { P.drop = -Math.abs(Math.sin(time * 7)) * 0.055 * w; reach(P.L, w, 1.9, 0.5, 0, false); if (free) reach(P.R, w, 1.9, 0.5, 0, false); }
    else if (!child && roll > 0.8) { reach(P.L, w, 0.55, 0, 0.7, true); if (free) reach(P.R, w, 0.55, 0, -0.7, true); }        // arms folded
    return null;
  }
  /** Arms adjust to whatever is in the hand. */
  private hold(b: Body, time: number): void {
    for (const e of b.extra) {
      if (e.part === 'balloon') { reach(P.R, 1, 0.85, 0.1, 0, false); P.tipR = b.amp * 0.5 + Math.sin(time * 1.3 + b.key) * 0.09; }
      else if (e.part === 'food') { const bite = hash2(b.key, Math.floor(time / 2.4), 33) < 0.35 ? smooth(clamp(Math.sin((time / 2.4 % 1) * Math.PI) * 1.6, 0, 1)) : 0; reach(P.R, 1, 0.45 + bite * 0.95, 0, 0.25 + bite * 0.35, true); }
      else if (e.joint === JOINT.handL && P.legL < 1.4) { reach(P.L, 1, 0.12, 0.12, 0, true); }
      else P.R.swing *= 0.4;
    }
  }

  /* ---------------------------------------------------------------- staff */
  private worker(sim: Sim, s: Staff, alpha: number, time: number, dt: number): void {
    const weather = weatherAt(sim, sim.state.tick); let c = this.crew.get(s.id);
    if (!c) this.crew.set(s.id, c = { stamp: 0, weather, body: this.newBody(s.id * 8 + 7, staffOutfit(s.role, s.id, weather)) });
    if (c.weather !== weather) { c.weather = weather; c.body.outfit = staffOutfit(s.role, s.id, weather); }
    c.stamp = this.stamp; const b = c.body, x = s.px + (s.x - s.px) * alpha, z = s.py + (s.y - s.py) * alpha, y = this.ground(sim, x, z), v = dt > 0 && !b.fresh ? Math.min(6, Math.hypot(x - b.x, z - b.z) / dt) : 0;
    b.y = b.fresh ? y : b.y + (y - b.y) * near(16, dt); if (b.fresh) b.heading = s.heading; b.x = x; b.z = z; b.fresh = false; b.heading += angDiff(b.heading, s.heading) * near(9, dt);
    rest(); this.stride(b, v, dt); if (b.amp < 0.05) { P.look = Math.sin(time * 0.6 + b.key) * 0.35; P.lean += Math.sin(time * 0.8 + b.key) * 0.012; }
    const tool = this.labour(s, time);
    build(b.outfit, b.x, b.y, b.z, b.heading); this.draw(b.outfit, [], tool); this.mark(b.x, b.y, b.z, BODY.top * b.outfit.size, -s.id);
  }
  private labour(s: Staff, time: number): Piece {
    const job = s.state === 'work' ? s.task.type : 'none', beat = Math.sin(time * 5 + s.id), stoopDown = (w: number) => { P.drop = 0.08 * w; P.legL = P.legR = 1.1 * w; P.kneeL = P.kneeR = 1.9 * w; P.legR -= 0.5 * w; P.lean = 0.42 * w; P.skirt = 0.35 * w; };
    const sweep = () => { P.lean = 0.2; P.twist = beat * 0.18; reach(P.R, 1, 0.35, 0, 0.35, true); reach(P.L, 1, 0.75, 0, -0.75, true); P.tipR = 0.5 + beat * 0.16; P.itemSpin = beat * 0.3; return TOOL.broom; };
    if (job === 'sweep' || job === 'clean') return sweep();
    let tool = s.role === 'groundskeeper' ? TOOL.broom : s.role === 'vet' ? TOOL.case : s.role === 'educator' ? TOOL.megaphone : s.role === 'aquarist' ? TOOL.pail : TOOL.bucket;
    if (job === 'feed') { P.lean = 0.24; reach(P.R, 1, 1.15 + beat * 0.12, 0, 0.1, false); reach(P.L, 1, 0.9, 0, -0.4, true); P.tipR = -0.95 + beat * 0.2; }
    else if (job === 'heal') { stoopDown(1); reach(P.L, 1, 0.75 + beat * 0.12, 0, -0.2, true); reach(P.R, 1, 0.55, 0, 0.2, true); }
    else if (job === 'repair') { stoopDown(0.6); reach(P.R, 1, 1.35 + beat * 0.55, 0, 0.1, false); reach(P.L, 1, 1.0, 0, -0.2, true); P.tipR = -0.9; }
    else if (job === 'talk') { reach(P.R, 1, 1.62, 0, 0.42, true); reach(P.L, 1, 1.25 + Math.sin(time * 1.7 + s.id) * 0.45, 0.35, 0, false); P.look = Math.sin(time * 0.7) * 0.3; }
    else if (job === 'capture') { P.lean = 0.12; reach(P.L, 1, 1.4, 0.1, 0, false); reach(P.R, 1, 1.4, 0.1, 0, false); }
    else if (job === 'filter' || job === 'empty') { P.lean = 0.34; reach(P.L, 1, 0.95 + beat * 0.2, 0, -0.15, true); reach(P.R, 1, 0.95 - beat * 0.2, 0, 0.15, true); if (s.role === 'groundskeeper') tool = TOOL.bucket; }
    else if (s.role === 'groundskeeper') { reach(P.R, 1, 0.3, 0.2, -0.6, true); P.tipR = 0.06; }
    else if (s.role === 'educator') { reach(P.R, 1, 0.4, 0, 0.3, true); P.tipR = 0.35; }
    else P.R.swing *= 0.35;
    return tool;
  }

  /* ---------------------------------------------------------------- output */
  private draw(o: Outfit, extra: readonly Piece[], tool: Piece | null): void {
    const bins = this.bins!;
    for (const e of o.pieces) bins[e.kind === ARM && (e.joint === JOINT.armL ? P.L.bent : P.R.bent) ? BENT : e.kind].add(e.joint, e.dye);
    for (const e of extra) bins[e.kind].add(e.joint, e.dye); if (tool) bins[tool.kind].add(tool.joint, tool.dye);
  }
  private mark(x: number, y: number, z: number, h: number, id: number): void {
    if ((this.drawn + 1) * 5 > this.marks.length) { const m = new Float64Array(this.marks.length * 2); m.set(this.marks); this.marks = m; }
    const i = this.drawn++ * 5, m = this.marks; m[i] = x; m[i + 1] = y; m[i + 2] = z; m[i + 3] = h; m[i + 4] = id;
  }
  /** Nearest person to a ray, or null. */
  pick(ray: THREE.Ray): { type: 'guest' | 'staff'; id: number; distance: number } | null {
    const lo = new THREE.Vector3(), hi = new THREE.Vector3(), on = new THREE.Vector3(), m = this.marks, R = 0.085; let best: { type: 'guest' | 'staff'; id: number; distance: number } | null = null;
    for (let k = 0; k < this.drawn; k++) {
      const i = k * 5; lo.set(m[i], m[i + 1] + 0.05, m[i + 2]); hi.set(m[i], m[i + 1] + m[i + 3] - 0.05, m[i + 2]);
      if (ray.distanceSqToSegment(lo, hi, on) > R * R) continue;
      const d = Math.max(0, on.distanceTo(ray.origin) - R); if (!best || d < best.distance) best = { type: m[i + 4] < 0 ? 'staff' : 'guest', id: Math.abs(m[i + 4]), distance: d };
    }
    return best;
  }
  /** One person standing on y=0 facing roughly +x, tools in hand, as a plain mesh with its colours baked in. */
  portraitModel(role: StaffRole | 'guest'): THREE.Object3D {
    const guest = role === 'guest', o = guest ? guestOutfit({ kind: 'adult', look: 41 }, 3, 'warm') : staffOutfit(role, { keeper: 3, aquarist: 8, vet: 21, groundskeeper: 14, educator: 5 }[role], 'warm'), extra: Piece[] = guest ? [balloonFor(1)] : [];
    rest(); P.look = 0.12; P.legL = 0.08; P.legR = -0.06; let tool: Piece | null = null;
    if (guest) reach(P.R, 1, 0.85, 0.1, 0, false);
    else tool = this.labour({ role, id: 1, state: 'idle', task: { type: 'none', id: 0, tile: -1 } } as unknown as Staff, 0);
    build(o, 0, 0, 0, 0.5);
    const pos: number[] = [], col: number[] = [], bare = new Map<PartId, THREE.BufferGeometry>();
    for (const e of [...o.pieces, ...extra, ...(tool ? [tool] : [])]) {
      const id: PartId = e.part === 'arm' && (e.joint === JOINT.armL ? P.L.bent : P.R.bent) ? 'armBent' : e.part; let g = bare.get(id); if (!g) bare.set(id, g = PARTS[id]());
      const q = g.attributes.position, c = g.attributes.color, m = g.attributes.aMask, f = e.joint * 12;
      for (let i = 0; i < q.count; i++) {
        const x = q.getX(i), y = q.getY(i), z = q.getZ(i); for (let j = 0; j < 3; j++) pos.push(F[f + 9 + j] + F[f + j] * x + F[f + 3 + j] * y + F[f + 6 + j] * z);
        const slot = m.getX(i) ? 0 : m.getY(i) ? 3 : m.getZ(i) ? 6 : -1; for (let j = 0; j < 3; j++) col.push(c.getComponent(i, j) * (slot < 0 ? 1 : e.dye[slot + j]));
      }
    }
    for (const g of bare.values()) g.dispose();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, this.paper ??= modelMaterial()), group = new THREE.Group(); mesh.castShadow = true; group.add(mesh); return group;
  }
  private paper: THREE.Material | null = null;
  dispose(): void { if (this.bins) for (const b of this.bins) b.dispose(); this.bins = null; this.material.dispose(); this.paper?.dispose(); this.paper = null; this.parties.clear(); this.crew.clear(); this.taken.clear(); this.drawn = 0; }
}
