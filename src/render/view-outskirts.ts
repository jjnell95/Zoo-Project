// The world past the fence, so that the zoo stands somewhere: rough land falling away to the edge of the model, a street along
// the south side with a bus stop by the gate, cars at the kerb when the zoo is busy, a line of poles and a few trees.
import * as THREE from 'three';
import type { BuildingId, Prop, PropId, Sim, World } from '../core/types.ts';
import { groundY, hEdge, vEdge } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { boundaryModel, busModel, carModel, poleModel, stopModel, WIRE_SPAN, type CarStyle } from './models-street.ts';
import { Batch, Pool, type Culler, type Slot } from './view-batch.ts';
import { buildingShape, solidShape, type Stuff } from './view-objects.ts';
import { packState } from './view-shade.ts';
import type { Ground } from './view-ground.ts';
import { APRON, MODE, STREET, Tris, WATER_DROP, WATER_ID, outerTerrain, outerY } from './view-relief.ts';

const TREES: Record<Sim['state']['climate'], PropId[]> = { temperate: ['oak', 'maple', 'birch', 'spruce', 'berry_bush'], continental: ['spruce', 'larch', 'birch', 'spruce', 'juniper'], arid: ['juniper', 'agave', 'saguaro', 'boulder', 'euphorbia'], tropical: ['kapok', 'banana', 'tree_fern', 'philodendron', 'date_palm'], coastal: ['date_palm', 'oak', 'juniper', 'willow', 'dwarf_willow'] };
const LINE: Record<Sim['state']['climate'], PropId> = { temperate: 'oak', continental: 'maple', arid: 'date_palm', tropical: 'date_palm', coastal: 'date_palm' };
const PAINT: [CarStyle, string, string][] = [['sedan', '#8CC3C6', '#F1EDE4'], ['wagon', '#E3D8BD', '#7A5138'], ['sedan', '#C9564A', '#F1EDE4'], ['sedan', '#E8CF7A', '#4B3D55'], ['wagon', '#5F8F7A', '#F1EDE4'], ['sedan', '#4B3D55', '#D9CFE0'], ['sedan', '#F1EDE4', '#0B6E72']];
const water = (w: World, x: number, y: number) => WATER_ID[w.terrain[Math.min(w.h - 1, Math.max(0, Math.floor(y))) * w.w + Math.min(w.w - 1, Math.max(0, Math.floor(x)))]];

/** Trees and bushes beyond the map, as ordinary plants with numbers of their own. They keep back from the map so as not to hide it. */
export function wilds(sim: Sim): Prop[] {
  const w = sim.state.world, seed = sim.state.seed, list = TREES[sim.state.climate] ?? TREES.temperate, out: Prop[] = [], add = (def: PropId, x: number, y: number, k: number) => out.push({ id: -1 - out.length, def, x, y, rot: hash2(k, 5, seed) * 6.28, scale: 0.85 + hash2(k, 6, seed) * 0.35 });
  for (let y = -APRON; y < w.h + APRON; y++) for (let x = -APRON; x < w.w + APRON; x++) {
    const off = Math.max(-x, x - w.w + 1, -y); if (off < 2 || y >= w.h - 1 || water(w, x, y)) continue;
    // Denser toward the edge of the model, in clumps.
    const k = (y + 40) * 400 + x, clump = hash2(Math.floor(x / 4), Math.floor(y / 4), seed + 3); if (hash2(x, y, seed + 21) < (0.05 + (off / APRON) * 0.2) * (0.35 + clump * 1.5)) add(list[Math.floor(hash2(x, y, seed + 22) * list.length)], x + 0.2 + hash2(x, y, 23) * 0.6, y + 0.2 + hash2(x, y, 24) * 0.6, k);
  }
  for (let x = -APRON + 1.5; x < w.w + APRON - 1; x += 3.5) if (!water(w, x, w.h - 1)) add(LINE[sim.state.climate] ?? 'oak', x, w.h + STREET.far + 1, Math.round(x * 2) + 9000);
  return out;
}

interface Car { i: number; x: number; goal: number; op: number }
export class Outskirts {
  private readonly land: THREE.Mesh; private readonly things: Batch; private readonly line: Pool; private readonly posts: Slot[] = [];
  private readonly parked: Car[] = []; private readonly bus: { i: number; x: number; wait: number; called: boolean }; private clock = 9; private readonly m = new THREE.Matrix4(); private stamp = ''; private range: [number, number] = [0, 0];
  constructor(private scene: THREE.Object3D, stuff: Stuff, private ground: Ground, private sim: Sim) {
    this.bus = { i: -1, x: sim.state.world.w + APRON - 1.4, wait: 8, called: false }; this.land = new THREE.Mesh(new THREE.BufferGeometry(), ground.material); this.land.receiveShadow = this.land.castShadow = true; this.land.frustumCulled = false; this.land.customDepthMaterial = stuff.solidDepth; scene.add(this.land); ground.lay(this.land, () => Infinity);
    this.land.onBeforeShadow = () => this.land.geometry.setDrawRange(0, this.range[0]); this.land.onAfterShadow = () => this.land.geometry.setDrawRange(0, this.range[1]);
    this.things = new Batch(scene, stuff.solid, { cast: true, depth: stuff.solidDepth }); this.line = new Pool(scene, solidShape('street:boundary', boundaryModel)!, { material: stuff.solid, depth: stuff.solidDepth, castTo: 0 });
    this.build(); this.furnish();
  }
  /** The land itself and the street on it. Again when the rim of the map has been reshaped. */
  build(): void {
    const w = this.sim.state.world, t = new Tris(), A = APRON, y = (px: number, py: number) => outerY(w, px, py), base = y(0, w.h), kind = outerTerrain(w);
    for (let j = -A; j < w.h + A; j++) for (let i = -A; i < w.w + A; i++) {
      if (i >= 0 && j >= 0 && i < w.w && j < w.h) continue; const id = kind(i, j), a = y(i, j), b = y(i + 1, j), c = y(i, j + 1), d = y(i + 1, j + 1), wet = WATER_ID[id], dip = wet ? 0.25 : 0, from = t.n;
      if (Math.abs(a - d) <= Math.abs(b - c)) { t.tri(i, a - dip, j, i, c - dip, j + 1, i + 1, d - dip, j + 1, MODE.ground, id, 128); t.tri(i, a - dip, j, i + 1, d - dip, j + 1, i + 1, b - dip, j, MODE.ground, id, 128); } else { t.tri(i, a - dip, j, i, c - dip, j + 1, i + 1, b - dip, j, MODE.ground, id, 128); t.tri(i + 1, b - dip, j, i, c - dip, j + 1, i + 1, d - dip, j + 1, MODE.ground, id, 128); }
      t.roll(from, y);
      if (wet) t.quad([i, a - WATER_DROP, j], [i, c - WATER_DROP, j + 1], [i + 1, d - WATER_DROP, j + 1], [i + 1, b - WATER_DROP, j], MODE.sea, id, 128);
    }
    const soil = t.n, x0 = -A, x1 = w.w + A, S = STREET, flat = (a: number, b: number, c: number, d: number, up: number, mode: number, id: number, tone: number) => { const Y = base + up; for (let x = a; x < c; x += 8) { const e = Math.min(c, x + 8); t.quad([x, Y, b], [x, Y, d], [e, Y, d], [e, Y, b], mode, id, tone); } };
    const drop = (z: number, up: number, low: number, tone: number) => { t.quad([x0, base + up, z], [x0, base + low, z], [x1, base + low, z], [x1, base + up, z], MODE.kerb, 1, tone); };
    flat(x0, w.h + S.walk, x1, w.h + S.near, 0.055, MODE.kerb, 1, 118); flat(x0, w.h + S.near, x1, w.h + S.far, 0.012, MODE.road, 1, 112); flat(x0, w.h + S.far, x1, w.h + S.far + 0.12, 0.05, MODE.kerb, 1, 112); drop(w.h + S.near, 0.055, 0, 92);
    for (let x = x0; x < x1; x++) t.quad([x, base + 0.057, w.h + S.walk], [x, base + 0.057, w.h + S.near], [x + 0.025, base + 0.057, w.h + S.near], [x + 0.025, base + 0.057, w.h + S.walk], MODE.kerb, 1, 92);      // joints between the slabs
    const mid = w.h + (S.near + S.park + S.far) / 2; for (let x = x0 + 0.3; x < x1 - 0.6; x += 1.5) flat(x, mid - 0.03, x + 0.75, mid + 0.03, 0.018, MODE.kerb, 1, 140); for (let x = x0 + 0.6; x < x1; x += S.bay) flat(x - 0.02, w.h + S.near + 0.02, x + 0.02, w.h + S.near + S.park - 0.1, 0.018, MODE.kerb, 1, 122);
    const gx = this.sim.state.entrance.x; flat(gx - 1, w.h - 1, gx + 2, w.h + S.walk, 0.056, MODE.kerb, 1, 120);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(t.pos.slice(0, t.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(t.nor.slice(0, t.n * 4), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(t.mat.slice(0, t.n * 4), 4));
    this.land.geometry.dispose(); this.land.geometry = g; this.range = [soil, t.n]; g.setDrawRange(0, t.n); this.ground.sheet.redo();
  }
  private put(key: string, make: () => THREE.BufferGeometry, x: number, up: number, z: number, turn = 0, glow = 0): number { const i = this.things.add(this.things.shape(key, () => solidShape(`street:${key}`, make, glow)!), this.m.makeRotationY(turn).setPosition(x, up, z)); this.things.look(i, 1, 1, 1, 20 + packState(100, 1)); return i; }
  private furnish(): void {
    const w = this.sim.state.world, base = outerY(w, 0, w.h), gx = this.sim.state.entrance.x + 0.5, z = w.h + (STREET.walk + STREET.near) / 2, lamp = buildingShape('lamp' as BuildingId);
    this.put('stop', stopModel, gx + 4.4, base + 0.055, z - 0.05); for (let x = gx - 3; x > -APRON; x -= 9) { this.put('lamp', () => lamp.body, x, base + 0.055, z + 0.25); this.put('lamp:glow', () => lamp.glow!, x, base + 0.055, z + 0.25, 0, 1); } for (let x = gx + 8; x < w.w + APRON; x += 9) { this.put('lamp', () => lamp.body, x, base + 0.055, z + 0.25); this.put('lamp:glow', () => lamp.glow!, x, base + 0.055, z + 0.25, 0, 1); }
    for (let x = -APRON + 0.4; x < w.w + APRON; x += WIRE_SPAN) this.put(x + WIRE_SPAN < w.w + APRON ? 'pole' : 'pole:last', () => poleModel(x + WIRE_SPAN >= w.w + APRON), x, base, w.h + STREET.far + 0.4);
  }
  /** Where the land the zoo owns stops, a white rail stands unless there is a barrier or a building in the way. */
  private rail(): void {
    const w = this.sim.state.world, own = (x: number, y: number) => x >= 0 && y >= 0 && x < w.w && y < w.h && !!w.owned[y * w.w + x], at = this.sim.d.buildingAt; for (const s of this.posts) this.line.remove(s); this.posts.length = 0;
    const post = (x: number, y: number, flat: boolean) => { const a = groundY(w, x, y), b = flat ? groundY(w, x + 1, y) : groundY(w, x, y + 1), s: Slot = { pool: null, i: -1 }; flat ? this.m.set(1, 0, 0, x + 0.5, b - a, 1, 0, (a + b) / 2, 0, 0, 1, y, 0, 0, 0, 1) : this.m.set(0, 0, -1, x, b - a, 1, 0, (a + b) / 2, 1, 0, 0, y + 0.5, 0, 0, 0, 1); this.line.add(s, this.m, 1, 1, 1, packState(100, 1)); this.posts.push(s); };
    const free = (i: number, x: number, y: number, nx: number, ny: number) => { const t = y * w.w + x, n = ny * w.w + nx; return !w.barrier[i] && !w.path[t] && !at[t] && !(nx >= 0 && ny >= 0 && nx < w.w && ny < w.h && (at[n] || w.path[n] || WATER_ID[w.terrain[n]])); };
    for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) if (own(x, y)) {
      if (!own(x, y - 1) && free(hEdge(w, x, y), x, y, x, y - 1)) post(x, y, true); if (!own(x, y + 1) && free(hEdge(w, x, y + 1), x, y, x, y + 1)) post(x, y + 1, true);
      if (!own(x - 1, y) && free(vEdge(w, x, y), x, y, x - 1, y)) post(x, y, false); if (!own(x + 1, y) && free(vEdge(w, x + 1, y), x, y, x + 1, y)) post(x + 1, y, false);
    }
  }
  /** One car at the kerb for every couple of parties inside, nearest the gate first. A bus calls now and then. */
  frame(dt: number, running: boolean, still: boolean, cull: Culler): void {
    const { sim } = this, w = sim.state.world, base = outerY(w, 0, w.h) + 0.012, z = w.h + STREET.near + STREET.park / 2;
    if ((this.clock += dt) > 1) {
      this.clock = 0; const v = sim.d.versions, key = `${v.terrain}.${v.barriers}.${v.buildings}.${v.paths}`; if (key !== this.stamp) { this.stamp = key; this.rail(); }
      const gx = sim.state.entrance.x + 0.5, bays: number[] = []; for (let k = 0; k < 60; k++) { const x = -APRON + 0.6 + (k + 0.5) * STREET.bay; if (x < w.w + APRON - 0.8 && Math.abs(x - gx - 4.4) > 1.9 && Math.abs(x - gx) > 1) bays.push(x); } bays.sort((a, b) => Math.abs(a - gx) - Math.abs(b - gx));
      const want = Math.min(bays.length, Math.ceil(sim.state.guests.length / 7)); bays.forEach((x, k) => { let c = this.parked[k]; if (k < want && !c) { const [style, a, b] = PAINT[(k * 3 + Math.floor(hash2(k, 7, sim.state.seed) * 3)) % PAINT.length]; c = this.parked[k] = { i: this.put(`car:${style}:${a}`, () => carModel(style, a, b), x, base, z + (hash2(k, 8) - 0.5) * 0.06, Math.PI + (hash2(k, 9) - 0.5) * 0.05), x, goal: 1, op: 0 }; this.things.look(c.i, 1, 1, 1, 20 + packState(100, 0)); } if (c) c.goal = k < want ? 1 : 0; });
    }
    for (const c of this.parked) if (c && c.op !== c.goal) { c.op += Math.sign(c.goal - c.op) * Math.min(Math.abs(c.goal - c.op), still ? 1 : dt * 1.5); this.things.look(c.i, 1, 1, 1, 20 + packState(100, c.op)); }
    if (running && !still) this.drive(dt); this.line.commit(cull); this.things.commit(cull);
  }
  /** The bus runs east to west on the near side, draws in at the stop, stands a while and pulls away. Then nothing for the best part of a minute. */
  private drive(dt: number): void {
    const { bus } = this, w = this.sim.state.world, base = outerY(w, 0, w.h) + 0.012, stop = this.sim.state.entrance.x + 4.9, from = w.w + APRON - 1.4, to = -APRON + 1.4;
    if (bus.wait > 0) { bus.wait -= dt; return; } if (bus.i < 0) bus.i = this.put('bus', busModel, 0, base, 0);
    const v = Math.min(2.4, 0.3 + Math.abs(bus.x - stop) * 0.9), next = bus.x - v * dt; if (!bus.called && next <= stop) { bus.x = stop; bus.called = true; bus.wait = 5; } else bus.x = next;
    if (bus.x < to) { bus.x = from; bus.called = false; bus.wait = 45; }
    const kerb = w.h + STREET.near + STREET.park / 2 + 0.04, lane = w.h + STREET.near + STREET.park + (STREET.far - STREET.near - STREET.park) * 0.25, k = Math.max(0, 1 - Math.abs(bus.x - stop) / 3.5), seen = Math.min(1, (from - bus.x) * 1.2, (bus.x - to) * 1.2);
    this.things.look(bus.i, 1, 1, 1, 20 + packState(100, Math.max(0, seen))); this.things.move(bus.i, this.m.makeRotationY(Math.PI).setPosition(bus.x, base, lane + (kerb - lane) * k * k * (3 - 2 * k)));
  }
  dispose(): void { this.scene.remove(this.land); this.land.geometry.dispose(); this.things.dispose(); this.line.dispose(); }
}
