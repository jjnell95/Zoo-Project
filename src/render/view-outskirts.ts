// The world past the fence, so that the zoo stands somewhere: a park that rolls away on three sides into the haze, and along the south
// the road, with a bus stop by the gate and across from it the parking lot, which fills as the zoo does.
import * as THREE from 'three';
import type { BuildingId, Prop, PropId, Sim, World } from '../core/types.ts';
import { groundY, hEdge, vEdge } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { boundaryModel, busLite, busModel, carLite, carModel, parkingModel, stopModel, type CarStyle } from './models-street.ts';
import { Batch, Pool, type Culler, type Slot } from './view-batch.ts';
import { buildingShape, solidShape, type Stuff } from './view-objects.ts';
import { packState } from './view-shade.ts';
import type { Ground } from './view-ground.ts';
import { APRON, FAR, MODE, STREET, Tris, WATER_DROP, WATER_ID, outerTerrain, outerY } from './view-relief.ts';

type Climate = Sim['state']['climate'];
const TREES: Record<Climate, PropId[]> = { temperate: ['oak', 'maple', 'oak', 'birch', 'spruce', 'maple', 'berry_bush'], continental: ['spruce', 'larch', 'birch', 'spruce', 'maple', 'juniper'], arid: ['acacia', 'agave', 'saguaro', 'boulder', 'euphorbia', 'thorn_scrub'], tropical: ['kapok', 'banana', 'tree_fern', 'philodendron', 'date_palm'], coastal: ['date_palm', 'oak', 'date_palm', 'willow', 'berry_bush'] };
const LINE: Record<Climate, PropId> = { temperate: 'maple', continental: 'maple', arid: 'date_palm', tropical: 'date_palm', coastal: 'date_palm' };
const PAINT = ['#F4F5F7', '#C8372F', '#2F6FC4', '#B9C0C6', '#3B3F46', '#3E8E4E', '#F2B632', '#7FB3D9', '#8C2F3B', '#E8E1D2', '#25507E', '#E4702E'], STYLES: CarStyle[] = ['hatch', 'sedan', 'suv', 'van', 'sedan', 'suv', 'hatch', 'pickup', 'van'];
const water = (w: World, x: number, y: number) => WATER_ID[w.terrain[Math.min(w.h - 1, Math.max(0, Math.floor(y))) * w.w + Math.min(w.w - 1, Math.max(0, Math.floor(x)))]];
/** Where the parking lot lies: across from the gate, as wide as the map lets it be. `drive` is the middle of the way in. */
export function lotOf(sim: Sim): { x0: number; x1: number; drive: number; bays: number } {
  const w = sim.state.world, gx = sim.state.entrance.x + 0.5, half = Math.min(STREET.half, (w.w + APRON * 2) / 2 - 2), mid = Math.min(w.w + APRON - 1.5 - half, Math.max(-APRON + 1.5 + half, gx)), bays = Math.floor((half * 2 - 1.2) / STREET.bay), long = bays * STREET.bay + 1.2;
  return { x0: mid - long / 2, x1: mid + long / 2, drive: mid - long / 2 + 3.4, bays };
}

/** Trees and bushes beyond the map, as ordinary plants with numbers of their own. They keep back from the map so as not to hide it, and stand thickest where the land ends. */
export function wilds(sim: Sim): Prop[] {
  const w = sim.state.world, seed = sim.state.seed, climate = sim.state.climate, list = TREES[climate] ?? TREES.temperate, line = LINE[climate] ?? 'maple', L = lotOf(sim), S = STREET, out: Prop[] = [], add = (def: PropId, x: number, y: number, k: number, big = 1) => out.push({ id: -1 - out.length, def, x, y, rot: hash2(k, 5, seed) * 6.28, scale: (0.88 + hash2(k, 6, seed) * 0.32) * big });
  const grow = (x: number, y: number, thick: number) => { const k = (y + 40) * 400 + x, clump = hash2(Math.floor(x / 4), Math.floor(y / 4), seed + 3); if (hash2(x, y, seed + 21) < thick * (0.3 + clump * 1.5)) add(list[Math.floor(hash2(x, y, seed + 22) * list.length)], x + 0.2 + hash2(x, y, 23) * 0.6, y + 0.2 + hash2(x, y, 24) * 0.6, k, 1.12); };
  for (let y = -APRON - 1; y < w.h; y++) for (let x = -APRON - 1; x < w.w + APRON + 1; x++) { const off = Math.max(-x, x - w.w + 1, -y); if (off >= 2 && y < w.h - 1 && !water(w, x, y)) grow(x, y, 0.02 + Math.min(1, off / APRON) ** 1.6 * 0.13); }
  // South of the road: trees along the verge, and the park beyond the lot on either side of it.
  const base = Math.floor(w.h + S.lot); for (let x = -APRON + 1.2; x < w.w + APRON - 1; x += 3.1) if (Math.abs(x - L.drive) > 1.6 && Math.abs(x - sim.state.entrance.x - 0.5) > 1.5 && !water(w, x, w.h - 1)) add(line, x, w.h + (S.far + S.lot) / 2, Math.round(x * 2) + 9000);
  for (let y = base; y < w.h + S.end + 3; y++) for (let x = -APRON - 1; x < w.w + APRON + 1; x++) if ((x < L.x0 - 1.4 || x > L.x1 + 0.4 || y > w.h + S.end + 0.4) && !water(w, x, w.h - 1)) grow(x, y, 0.1);
  for (const x of [L.x0 + 0.3, L.x1 - 0.3]) for (const y of [S.lot + S.row / 2, S.end - S.row / 2]) add(line, x, w.h + y, Math.round(x + y * 9) + 7000, 0.9);
  return out;
}

interface Car { i: number; op: number; goal: number }
/** Something that drives past now and then. `stop` is where it calls, and for how long. */
interface Ride { key: string; make: () => THREE.BufferGeometry; lite: () => THREE.BufferGeometry; i: number; dir: 1 | -1; x: number; wait: number; speed: number; stop: number; stay: number; called: boolean; rest: number }
export class Outskirts {
  private readonly land: THREE.Mesh; private readonly things: Batch; private readonly rails: [Pool, Pool]; private readonly posts: [Pool, Slot][] = [];
  private readonly parked: Car[] = []; private readonly rides: Ride[]; private clock = 9; private readonly m = new THREE.Matrix4(); private stamp = ''; private range: [number, number] = [0, 0];
  constructor(private scene: THREE.Object3D, stuff: Stuff, private ground: Ground, private sim: Sim) {
    const gx = sim.state.entrance.x + 0.5, car = (style: CarStyle, paint: string, dir: 1 | -1, wait: number): Ride => ({ key: `car:${style}:${paint}`, make: () => carModel(style, paint), lite: () => carLite(style, paint), i: -1, dir, x: 0, wait, speed: 3.2, stop: NaN, stay: 0, called: false, rest: 26 });
    this.rides = [{ key: 'bus:city', make: () => busModel(), lite: () => busLite(), i: -1, dir: -1, x: 0, wait: 5, speed: 2.6, stop: gx + 4.3, stay: 6, called: false, rest: 52 }, { key: 'bus:school', make: () => busModel(true), lite: () => busLite(true), i: -1, dir: -1, x: 0, wait: 34, speed: 2.4, stop: gx + 4.1, stay: 8, called: false, rest: 70 }, car('sedan', PAINT[1], 1, 2), car('suv', PAINT[0], 1, 15), car('hatch', PAINT[2], 1, 24)]; for (const r of this.rides) r.x = this.from(r);
    this.land = new THREE.Mesh(new THREE.BufferGeometry(), ground.material); this.land.receiveShadow = this.land.castShadow = true; this.land.frustumCulled = false; this.land.customDepthMaterial = stuff.solidDepth; scene.add(this.land); ground.lay(this.land, () => Infinity);
    this.land.onBeforeShadow = () => this.land.geometry.setDrawRange(0, this.range[0]); this.land.onAfterShadow = () => this.land.geometry.setDrawRange(0, this.range[1]);
    this.things = new Batch(scene, stuff.solid, { cast: true, depth: stuff.solidDepth }); const rail = (post: boolean) => new Pool(scene, solidShape(`street:rail:${post}`, () => boundaryModel(post))!, { material: stuff.solid, depth: stuff.solidDepth, castTo: 1 }); this.rails = [rail(false), rail(true)];
    this.build(); this.furnish();
  }
  /** The land itself, the road and the lot on it. Again when the rim of the map has been reshaped. */
  build(): void {
    const w = this.sim.state.world, t = new Tris(), A = APRON, y = (px: number, py: number) => outerY(w, px, py), base = y(0, w.h), kind = outerTerrain(w);
    for (let j = -A; j < w.h + A; j++) for (let i = -A; i < w.w + A; i++) {
      if (i >= 0 && j >= 0 && i < w.w && j < w.h) continue; const id = kind(i, j), a = y(i, j), b = y(i + 1, j), c = y(i, j + 1), d = y(i + 1, j + 1), wet = WATER_ID[id], dip = wet ? 0.25 : 0, from = t.n;
      if (Math.abs(a - d) <= Math.abs(b - c)) { t.tri(i, a - dip, j, i, c - dip, j + 1, i + 1, d - dip, j + 1, MODE.ground, id, 128); t.tri(i, a - dip, j, i + 1, d - dip, j + 1, i + 1, b - dip, j, MODE.ground, id, 128); } else { t.tri(i, a - dip, j, i, c - dip, j + 1, i + 1, b - dip, j, MODE.ground, id, 128); t.tri(i + 1, b - dip, j, i, c - dip, j + 1, i + 1, d - dip, j + 1, MODE.ground, id, 128); }
      t.roll(from, y);
      if (wet) t.quad([i, a - WATER_DROP, j], [i, c - WATER_DROP, j + 1], [i + 1, d - WATER_DROP, j + 1], [i + 1, b - WATER_DROP, j], MODE.sea, id, 128);
    }
    const soil = t.n;
    // The plain: one long strip outward from every tile of the edge, and a square at each corner.
    const X0 = -A, X1 = w.w + A, Y0 = -A, Y1 = w.h + A, plain = (a: number, b: number, c: number, d: number, id: number) => { const wet = WATER_ID[id], lie = (x: number, z: number) => y(Math.min(X1, Math.max(X0, x)), Math.min(Y1, Math.max(Y0, z))) - (wet ? 0.25 : 0), q = (up: number): number[][] => [[a, lie(a, b) + up, b], [a, lie(a, d) + up, d], [c, lie(c, d) + up, d], [c, lie(c, b) + up, b]], [p0, p1, p2, p3] = q(0); t.quad(p0, p1, p2, p3, MODE.ground, id, 128); if (wet) { const [s0, s1, s2, s3] = q(0.25 - WATER_DROP); t.quad(s0, s1, s2, s3, MODE.sea, id, 128); } };
    for (let i = X0; i < X1; i++) { plain(i, Y0 - FAR, i + 1, Y0, kind(i, Y0)); plain(i, Y1, i + 1, Y1 + FAR, kind(i, Y1 - 1)); } for (let j = Y0; j < Y1; j++) { plain(X0 - FAR, j, X0, j + 1, kind(X0, j)); plain(X1, j, X1 + FAR, j + 1, kind(X1 - 1, j)); }
    plain(X0 - FAR, Y0 - FAR, X0, Y0, kind(X0, Y0)); plain(X1, Y0 - FAR, X1 + FAR, Y0, kind(X1 - 1, Y0)); plain(X0 - FAR, Y1, X0, Y1 + FAR, kind(X0, Y1 - 1)); plain(X1, Y1, X1 + FAR, Y1 + FAR, kind(X1 - 1, Y1 - 1));
    // The road runs on into the distance both ways.
    const S = STREET, L = lotOf(this.sim), H = w.h, x0 = X0 - FAR, x1 = X1 + FAR, flat = (a: number, b: number, c: number, d: number, up: number, mode: number, tone: number) => { const Y = base + up; for (let x = a; x < c; x += 24) { const e = Math.min(c, x + 24); t.quad([x, Y, H + b], [x, Y, H + d], [e, Y, H + d], [e, Y, H + b], mode, 1, tone); } }, line = (a: number, b: number, c: number, d: number, tone = 150, up = 0.018) => flat(a, b, c, d, up, MODE.kerb, tone);
    const lip = (a: number, c: number, z: number, up: number, tone: number) => t.quad([a, base + up, H + z], [a, base, H + z], [c, base, H + z], [c, base + up, H + z], MODE.kerb, 1, tone);
    flat(x0, S.walk, x1, S.near, 0.055, MODE.kerb, 118); lip(x0, x1, S.near, 0.055, 92); flat(x0, S.near, x1, S.far, 0.012, MODE.road, 116); flat(x0, S.far, x1, S.far + 0.12, 0.05, MODE.kerb, 112);
    for (let x = X0 - 20; x < X1 + 20; x++) flat(x, S.walk, x + 0.025, S.near, 0.057, MODE.kerb, 94);      // joints between the slabs
    const gx = this.sim.state.entrance.x, mid = (S.near + S.far) / 2; for (let x = X0 - 30; x < X1 + 30; x += 1.6) if (Math.abs(x + 0.4 - gx - 0.5) > 1.7) line(x, mid - 0.03, x + 0.8, mid + 0.03);
    flat(gx - 1, -1, gx + 2, S.walk, 0.056, MODE.kerb, 120); for (let z = S.near + 0.14; z < S.far - 0.1; z += 0.3) line(gx - 0.5, z, gx + 1.5, z + 0.16);      // the crossing
    // The lot: a curb all round, bays on both sides of a lane, the way in and the path over the verge.
    const { x0: a, x1: b, drive } = L; flat(a, S.lot, b, S.end, 0.013, MODE.road, 110); flat(drive - 0.95, S.far - 0.02, drive + 0.95, S.lot + 0.02, 0.052, MODE.road, 112); flat(gx - 0.45, S.far, gx + 1.45, S.lot + 0.1, 0.053, MODE.kerb, 122);
    for (const [q, z] of [[S.lot, 0.1], [S.end - 0.1, 0.1]] as const) flat(a, q, b, q + z, 0.06, MODE.kerb, 122); for (const x of [a, b - 0.1]) flat(x, S.lot, x + 0.1, S.end, 0.06, MODE.kerb, 122); flat(drive - 0.95, S.lot - 0.01, drive + 0.95, S.lot + 0.12, 0.062, MODE.road, 112);
    for (const [q, r] of [[S.lot + 0.1, S.lot + S.row], [S.end - S.row, S.end - 0.1]]) for (const x of [a + 0.1, b - 0.6]) { flat(x, q, x + 0.5, r, 0.05, MODE.ground, 128); flat(x, q === S.lot + 0.1 ? r : q - 0.08, x + 0.5, q === S.lot + 0.1 ? r + 0.08 : q, 0.06, MODE.kerb, 122); flat(x === b - 0.6 ? x - 0.08 : x + 0.5, q, x === b - 0.6 ? x : x + 0.58, r, 0.06, MODE.kerb, 122); }
    for (let i = 0; i <= L.bays; i++) { const x = a + 0.6 + i * S.bay; if (Math.abs(x - drive) > 0.96) line(x - 0.022, S.lot + 0.12, x + 0.022, S.lot + S.row); line(x - 0.022, S.end - S.row, x + 0.022, S.end - 0.12); }
    const lane = (S.lot + S.end) / 2; for (const x of [a + 6, b - 6]) for (const d of [-1, 1]) { const z = lane + d * 0.32, tip = x + d * 0.34; line(Math.min(x - d * 0.3, x + d * 0.1), z - 0.03, Math.max(x - d * 0.3, x + d * 0.1), z + 0.03, 138); const Y = base + 0.018, p = [[x + d * 0.1, Y, H + z - 0.11], [x + d * 0.1, Y, H + z + 0.11], [tip, Y, H + z]]; if (d < 0) p.reverse(); t.tri(p[0][0], p[0][1], p[0][2], p[1][0], p[1][1], p[1][2], p[2][0], p[2][1], p[2][2], MODE.kerb, 1, 138); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(t.pos.slice(0, t.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(t.nor.slice(0, t.n * 4), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(t.mat.slice(0, t.n * 4), 4));
    this.land.geometry.dispose(); this.land.geometry = g; this.range = [soil, t.n]; g.setDrawRange(0, t.n); this.ground.sheet.redo();
  }
  /** The feet of the street lamps, for the light they throw in the evening. */
  readonly lamps: { x: number; y: number; z: number }[] = [];
  private put(key: string, make: () => THREE.BufferGeometry, x: number, up: number, z: number, turn = 0, glow = 0, lite?: () => THREE.BufferGeometry): number { const i = this.things.add(this.things.shape(key, () => solidShape(`street:${key}`, make, glow)!, lite && (() => solidShape(`street:${key}:lite`, lite, glow)!)), this.m.makeRotationY(turn).setPosition(x, up, z)); this.things.look(i, 1, 1, 1, 20 + packState(100, 1)); return i; }
  private furnish(): void {
    const w = this.sim.state.world, base = outerY(w, 0, w.h), gx = this.sim.state.entrance.x + 0.5, z = w.h + STREET.near - 0.18, lamp = buildingShape('lamp' as BuildingId), L = lotOf(this.sim);
    this.put('stop', stopModel, gx + 4.3, base + 0.055, w.h + (STREET.walk + STREET.near) / 2 - 0.12); this.put('parking', parkingModel, L.drive + 1.35, base, w.h + STREET.far + 0.42);
    const light = (x: number, y: number, up: number) => { this.lamps.push({ x, y: base + up, z: y }); this.put('lamp', () => lamp.body, x, base + up, y); if (lamp.glow) this.put('lamp:glow', () => lamp.glow!, x, base + up, y, 0, 1); }; for (let x = gx - 3; x > -APRON; x -= 7) light(x, z, 0.055); for (let x = gx + 7.5; x < w.w + APRON; x += 7) light(x, z, 0.055); for (const x of [L.x0 + 0.34, L.x1 - 0.34]) light(x, w.h + (STREET.lot + STREET.end) / 2, 0.013);
  }
  /** Where the land the zoo owns stops, an iron railing stands unless there is a barrier or a building in the way. Every fourth length begins with a stone pillar. */
  private rail(): void {
    const w = this.sim.state.world, own = (x: number, y: number) => x >= 0 && y >= 0 && x < w.w && y < w.h && !!w.owned[y * w.w + x], at = this.sim.d.buildingAt; for (const [p, s] of this.posts) p.remove(s); this.posts.length = 0;
    const post = (x: number, y: number, flat: boolean, first: boolean) => { const a = groundY(w, x, y), b = flat ? groundY(w, x + 1, y) : groundY(w, x, y + 1), s: Slot = { pool: null, i: -1 }, pool = this.rails[first || (flat ? x : y) % 4 === 0 ? 1 : 0]; flat ? this.m.set(1, 0, 0, x + 0.5, b - a, 1, 0, (a + b) / 2, 0, 0, 1, y, 0, 0, 0, 1) : this.m.set(0, 0, -1, x, b - a, 1, 0, (a + b) / 2, 1, 0, 0, y + 0.5, 0, 0, 0, 1); pool.add(s, this.m, 1, 1, 1, packState(100, 1)); this.posts.push([pool, s]); };
    const free = (i: number, x: number, y: number, nx: number, ny: number) => { const t = y * w.w + x, n = ny * w.w + nx; return !w.barrier[i] && !w.path[t] && !at[t] && !(nx >= 0 && ny >= 0 && nx < w.w && ny < w.h && (at[n] || w.path[n] || WATER_ID[w.terrain[n]])); };
    let last = ''; const run = (x: number, y: number, flat: boolean, side: string) => { const back = `${side}:${flat ? x - 1 : x}:${flat ? y : y - 1}`; post(x, y, flat, last !== back); last = `${side}:${x}:${y}`; };
    for (let y = 0; y < w.h; y++) for (const [d, e] of [[-1, 0], [1, 1]]) for (let x = 0; x < w.w; x++) if (own(x, y) && !own(x, y + d) && free(hEdge(w, x, y + e), x, y, x, y + d)) run(x, y + e, true, `h${d}`);
    for (let x = 0; x < w.w; x++) for (const [d, e] of [[-1, 0], [1, 1]]) for (let y = 0; y < w.h; y++) if (own(x, y) && !own(x + d, y) && free(vEdge(w, x + e, y), x, y, x + d, y)) run(x + e, y, false, `v${d}`);
  }
  /** Bays nearest the way across to the gate go first. */
  private bay(k: number): { x: number; z: number; turn: number } {
    const L = lotOf(this.sim), S = STREET, gx = this.sim.state.entrance.x + 0.5, all = this.places ??= Array.from({ length: L.bays * 2 }, (_, i) => { const row = i % 2, x = L.x0 + 0.6 + ((i >> 1) + 0.5) * S.bay; return { x, z: this.sim.state.world.h + (row ? S.end - 0.98 : S.lot + 0.98), turn: (row ? 1 : -1) * Math.PI / 2 * (hash2(i, 9) < 0.72 ? 1 : -1) + (hash2(i, 8) - 0.5) * 0.06, far: Math.abs(x - gx) + row * 3 + hash2(i, 4) * 2.6, shut: !row && Math.abs(x - L.drive) < 1.45 }; }).filter(b => !b.shut).sort((a, b) => a.far - b.far); return all[k];
  }
  private places: { x: number; z: number; turn: number; far: number }[] | null = null;
  /** One car for every two or three parties inside. Buses call now and then. */
  frame(dt: number, running: boolean, still: boolean, cull: Culler): void {
    const { sim } = this, w = sim.state.world, base = outerY(w, 0, w.h) + 0.014;
    if ((this.clock += dt) > 1) {
      this.clock = 0; const v = sim.d.versions, key = `${v.terrain}.${v.barriers}.${v.buildings}.${v.paths}`; if (key !== this.stamp) { this.stamp = key; this.rail(); } this.bay(0);
      const n = this.places!.length, want = Math.min(n, 3 + Math.ceil(sim.state.guests.length / 2.6));
      for (let k = 0; k < Math.max(want, this.parked.length); k++) { let c = this.parked[k]; if (!c) { const p = this.bay(k), style = STYLES[Math.floor(hash2(k, 7, sim.state.seed) * STYLES.length)], paint = PAINT[Math.floor(hash2(k, 17, sim.state.seed) ** 1.25 * PAINT.length)]; c = this.parked[k] = { i: this.put(`car:${style}:${paint}`, () => carModel(style, paint), p.x, base, p.z, p.turn, 0, () => carLite(style, paint)), goal: 1, op: k < 3 ? 1 : 0 }; this.things.look(c.i, 1, 1, 1, 20 + packState(100, c.op)); } c.goal = k < want ? 1 : 0; }
    }
    for (const c of this.parked) if (c.op !== c.goal) { c.op += Math.sign(c.goal - c.op) * Math.min(Math.abs(c.goal - c.op), still ? 1 : dt * 1.5); this.things.look(c.i, 1, 1, 1, 20 + packState(100, c.op)); }
    if (running && !still) for (const r of this.rides) this.drive(r, dt); for (const p of this.rails) p.commit(cull); this.things.commit(cull);
  }
  private from(r: Ride): number { return r.dir < 0 ? this.sim.state.world.w + APRON + 12 : -APRON - 12; }
  /** Along the road at its own speed, in at the stop if it has one, a while there, and away. Then nothing for a time. */
  private drive(r: Ride, dt: number): void {
    const w = this.sim.state.world, base = outerY(w, 0, w.h) + 0.014, S = STREET, wide = (S.far - S.near) / 4, lane = w.h + (r.dir < 0 ? S.near + wide : S.far - wide), to = r.dir < 0 ? -APRON - 12 : w.w + APRON + 12;
    if (r.wait > 0) { r.wait -= dt; return; } if (r.i < 0) r.i = this.put(r.key, r.make, r.x, base, lane, 0, 0, r.lite);
    const calls = r.stop === r.stop, near = calls ? Math.abs(r.x - r.stop) : 99, v = Math.min(r.speed, 0.3 + near * 0.9), next = r.x + r.dir * v * dt; if (calls && !r.called && (next - r.stop) * r.dir >= 0) { r.x = r.stop; r.called = true; r.wait = r.stay; } else r.x = next;
    if ((r.x - to) * r.dir > 0) { r.x = this.from(r); r.called = false; r.wait = r.rest * (0.7 + 0.6 * Math.abs(Math.sin(r.rest + r.x * 7 + this.clock * 31))); }
    const seen = Math.min(1, Math.abs(r.x - this.from(r)) * 0.5, Math.abs(r.x - to) * 0.5), k = Math.max(0, 1 - near / 3.5), curb = w.h + S.near + 0.46;
    this.things.look(r.i, 1, 1, 1, 20 + packState(100, Math.max(0, seen))); this.things.move(r.i, this.m.makeRotationY(r.dir < 0 ? Math.PI : 0).setPosition(r.x, base, lane + (curb - lane) * k * k * (3 - 2 * k)));
  }
  dispose(): void { this.scene.remove(this.land); this.land.geometry.dispose(); this.things.dispose(); for (const p of this.rails) p.dispose(); }
}
