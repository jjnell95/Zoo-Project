// Nests in the park: the bed, and each egg on its own, so that near the end they can rock and crack one by one. One draw call for each kind of bed or shell
// there is, and nothing at all is worked out again until the zoo has moved on a tick, but for the eggs that are rocking and those a parent is settling on.
import * as THREE from 'three';
import type { Animal, Building, Sim, SpeciesId } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import { BUILDINGS, SPECIES, TERRAIN_IDS, soilType } from '../content/index.ts';
import type { TerrainId } from '../content/ids.ts';
import { clamp, groundY } from '../core/grid.ts';
import { nestingOf } from '../core/nests.ts';
import { hash2 } from '../core/rng.ts';
import { nestFor, nestHolds, sitter } from '../sim/nests.ts';
import { drawnLength } from './animals.ts';
import { FLOOR, bedModel, clutch, eggModel, nestLook, nestSize, type Bed, type NestLook, type Shell } from './models-nests.ts';
import { Pool, type Culler, type Slot } from './view-batch.ts';
import { stepBack } from './view-brink.ts';
import type { Ground } from './view-ground.ts';
import { buildingSpot, solidShape, type Stuff } from './view-objects.ts';
import { hitBox, type Beam } from './view-pick.ts';
import { packState } from './view-shade.ts';

/** The share of a pregnancy that is left when the eggs begin to rock, and when the first of them breaks. */
export const ROCKS = 0.1, BREAKS = 0.035;
/** The parents keep snow and rain off a nest and the eggs in it. */
const KEPT = 40 + packState(100, 1);
const SHELLS_LIE = 14;                  // seconds of play that the empty shells stay
/** What dug earth takes after the ground it was dug from. */
const EARTH: Partial<Record<TerrainId, string>> = { redearth: '#CF9A85', savanna: '#EBD3AB', sand: '#FFF1D6', mud: '#D8C6B0', jungle: '#C3A488', woodland: '#C3A488', taiga: '#B9A08A', lawn: '#D3B795', prairie: '#D9BE98', scree: '#CFC8BC', snow: '#E9EEF4' };
/** Where eggs lie in a building, from its middle and its floor, front to the south. `x` unless the tile says. */
const COTS: Partial<Record<Building['def'], { x?: number; y: number; z: number; span: number }>> = {
  nest_platform: { x: 0.12, y: 0.95, z: 0.1, span: 0.17 }, canopy_nest: { y: 0.45, z: -0.17, span: 0.27 }, reed_rookery: { y: 0.075, z: 0.071, span: 0.427 }, hollow_cedar: { x: 0, y: 0.02, z: 0.06, span: 0 },
};
/** A clutch in the open or in a nest the player built: where its middle is, and the turn it has. Where eggs lie out of sight, `hidden`. */
export interface NestSpot { x: number; y: number; z: number; hidden: boolean; built?: Building }
export function nestSpot(sim: Sim, a: Animal, ground: Pick<Ground, 'footing' | 'relief'>): NestSpot {
  const w = sim.state.world, t = a.nest!.tile, x = t % w.w + 0.5, z = Math.floor(t / w.w) + 0.5, b = sim.d.byId.building(sim.d.buildingAt[t]);
  if (b) {
    const s = buildingSpot(sim, b.def, b.x, b.y, b.rot), D = BUILDINGS[b.def], c = Math.cos(s.turn), n = Math.sin(s.turn), cot = COTS[b.def] ?? { y: 0.04, z: 0.064 * D.d, span: D.w * 0.24 };
    const across = cot.x ?? clamp((x - s.x) * c - (z - s.z) * n, -cot.span, cot.span), u = cot.span && !cot.x && Math.abs(across) > 0.01 && b.def === 'reed_rookery' ? Math.sign(across) * cot.span : across;
    return { x: s.x + u * c + cot.z * n, y: s.y + cot.y, z: s.z - u * n + cot.z * c, hidden: D.shelter !== 'nest', built: b };
  }
  const [dx, dy] = stepBack(ground.relief, x, z), at = ground.relief.flow?.fences?.at(x + dx, z + dy) ?? [x + dx, z + dy];
  return { x: at[0], y: ground.footing(at[0], at[1]), z: at[1], hidden: false };
}

interface Egg { slot: Slot; x: number; z: number; up: number; turn: number; shell: Shell }
interface Clutch { a: Animal; key: string; look: NestLook; spot: NestSpot; rim: number; egg: number; tilt: THREE.Quaternion; bed?: Slot; eggs: Egg[]; tone: THREE.Color; snug: number; under: boolean; rocks: boolean; gone: number }
const Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), size = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4();
/** Earth has the grain of sand, and is not looked up by its color, which the ground it lies on changes. */
const EARTHEN = new Set<Bed>(['scrape', 'mound', 'turret']);
const shape = (key: string, make: () => THREE.BufferGeometry) => solidShape(key, make)!;
export const bedShape = (bed: Bed) => shape(`nest:${bed}:body`, () => bedModel(bed)), eggShape = (s: Shell) => shape(`egg:${s}`, () => eggModel(s));

export class Nests {
  private readonly pools = new Map<string, Pool>(); private readonly all = new Map<number, Clutch>(); private seen = ''; private clock = 0;
  private readonly met = new Set<SpeciesId>(); private due: (() => unknown)[] = []; private open = false;
  constructor(private scene: THREE.Object3D, private stuff: Stuff, private ground: Ground) {}
  private pool(key: string, make: () => THREE.BufferGeometry): Pool { let p = this.pools.get(key); if (!p) this.pools.set(key, p = new Pool(this.scene, make(), { material: this.stuff.solid, depth: this.stuff.solidDepth, cast: true, castTo: 0 })); return p; }
  private shells(s: Shell): Pool { return this.pool(s, () => eggShape(s)); }
  get size() { return this.all.size; }

  /** Shapes take a moment to make. They are made as the zoo opens, and for a kind that moves in later one to a frame, long before it lays. */
  private meet(id: SpeciesId): void {
    this.met.add(id); if (!nestingOf(id)) return; const look = nestLook(id);
    this.due.push(() => bedShape(look.bed)); for (const s of [look.speckled ? 'speckled' : 'whole', 'cracked', 'broken', 'empty'] as Shell[]) this.due.push(() => eggShape(s));
  }
  private ready(): void { if (this.open) this.due.shift()?.(); else { this.open = true; for (const make of this.due) make(); this.due = []; } }
  /** Bring the list up to date with the zoo. */
  private sync(sim: Sim): void {
    const d = sim.d.versions, land = `${d.terrain}.${d.barriers}.${d.buildings}.${d.exhibits}.${d.paths}`, stamp = `${sim.state.tick}.${sim.edits}.${land}`; if (stamp === this.seen) return; this.seen = stamp;
    for (const a of sim.state.animals) {
      if (!this.met.has(a.species)) this.meet(a.species);
      const have = this.all.get(a.id);
      if (!a.nest || !nestHolds(sim, a)) {
        // Hatched on the day, and not moved, sold or built over: the shells are left for a while.
        if (have && have.gone < 0) { if (!a.nest && !a.pregnant && have.rocks) this.hatched(have); else this.drop(a.id, have); }
        continue;
      }
      const key = `${a.nest.tile}.${a.nest.laid}.${land}`; let c = have;
      if (!c || c.key !== key || c.gone >= 0) { if (c) this.drop(a.id, c); this.all.set(a.id, c = this.lay(sim, a, key, have)); }
      c.a = a; const whole = SPECIES[a.species].gestation * TICKS_PER_MONTH, left = (a.pregnant - sim.state.tick) / whole; c.rocks = left < ROCKS;
      c.eggs.forEach((g, i) => { const shell: Shell = left < BREAKS * (1 - i / c.eggs.length * 0.7) ? 'broken' : left < ROCKS * (1 - (i * 0.618 % 1) * 0.5) ? 'cracked' : c.look.speckled ? 'speckled' : 'whole'; if (shell !== g.shell) this.shell(c, g, shell); });
      c.under = this.sat(sim, a, c.spot);
    }
    for (const [id, c] of this.all) if (c.gone < 0 && !sim.d.byId.animal(id)) this.drop(id, c);
  }
  /** Is a parent on the eggs? */
  private sat(sim: Sim, a: Animal, spot: NestSpot): boolean {
    const who = sitter(sim, a); return !!who && !!nestingOf(a.species)?.sits && (who.act === 'sit' || who.act === 'sleep' || who.act === 'idle') && (Math.hypot(who.x - spot.x, who.y - spot.z) < 0.35 || !!this.roost(sim, who));
  }
  /** `had` is the same clutch before the land about it changed. It stays pressed down as it was, and one that is met with a parent on it is pressed down already. */
  private lay(sim: Sim, a: Animal, key: string, had?: Clutch): Clutch {
    const look = nestLook(a.species), spot = nestSpot(sim, a, this.ground), { rim, egg } = nestSize(a.species, drawnLength(a.species)), s = hash2(a.id, a.nest!.laid, 61), w = sim.state.world;
    const c: Clutch = { a, key, look, spot, rim, egg, tilt: new THREE.Quaternion(), eggs: [], tone: new THREE.Color(look.color), snug: had && had.gone < 0 ? had.snug : Number(this.sat(sim, a, spot)), under: false, rocks: false, gone: -1 };
    if (!spot.built) {
      const r = rim * 0.7, f = (x: number, z: number) => this.ground.footing(spot.x + x, spot.z + z), slope = (p: number, n: number) => clamp((p - n) / (2 * r), -0.5, 0.5);
      c.tilt.setFromUnitVectors(Y, up.set(-slope(f(r, 0), f(-r, 0)), 1, -slope(f(0, r), f(0, -r))).normalize());
      const tint = new THREE.Color(EARTHEN.has(look.bed) && EARTH[soilType(TERRAIN_IDS[w.terrain[a.nest!.tile]])] || '#FFFFFF'); if (EARTHEN.has(look.bed)) tint.multiplyScalar(1.16);
      c.bed = { pool: null, i: -1 };
      m.compose(v.set(spot.x, spot.y, spot.z), q.setFromAxisAngle(Y, s * 6.28).premultiply(c.tilt), size.setScalar(rim)); this.pool(look.bed, () => bedShape(look.bed)).add(c.bed, m, tint.r, tint.g, tint.b, KEPT);
    }
    c.eggs = clutch(look, Math.floor(s * 997)).map(g => ({ ...g, slot: { pool: null, i: -1 }, shell: 'whole' as Shell }));
    c.eggs.forEach((g, i) => this.put(c, g, i, look.speckled ? 'speckled' : 'whole', 0)); return c;
  }
  private shell(c: Clutch, g: Egg, to: Shell) { g.slot.pool?.remove(g.slot); this.put(c, g, c.eggs.indexOf(g), to, 0); }
  private put(c: Clutch, g: Egg, i: number, to: Shell, sway: number) {
    g.shell = to; const t = 0.94 + 0.12 * hash2(i, c.a.id, 62), { r, g: n, b } = c.tone; this.place(c, g, i, sway); this.shells(to).add(g.slot, m, r * t, n * t, b * t, KEPT);
  }
  /** Work out where one egg lies, into `m`. */
  private place(c: Clutch, g: Egg, i: number, sway: number) {
    const L = c.egg * (0.94 + 0.12 * hash2(i, c.a.id, 63)), open = g.shell === 'empty', wide = L * c.look.round, tight = 1 - 0.22 * c.snug;
    // Under a parent they are drawn together and pressed down into the bed.
    const y = (c.bed ? FLOOR[c.look.bed] * c.rim : 0) + wide * (0.5 - c.look.buried) + g.up * L - c.snug * wide * 0.45, lean = (hash2(i, c.a.id, 64) - 0.5) * 0.3;
    v.set(g.x * L * tight, y, g.z * L * tight).applyQuaternion(c.tilt); v.x += c.spot.x; v.y += c.spot.y; v.z += c.spot.z;
    q.setFromAxisAngle(Y, g.turn + sway * 0.4).premultiply(c.tilt); e.set(sway * 1.3, 0, open ? 0.5 + lean : lean + sway * 0.8); m.compose(v, q.multiply(roll.setFromEuler(e)), size.set(L, wide, wide));
  }
  private hatched(c: Clutch) { c.gone = 0; c.rocks = c.under = false; c.eggs.forEach((g, i) => { if (i % 3 === 2) { g.slot.pool?.remove(g.slot); return; } this.shell(c, g, 'empty'); }); }
  private drop(id: number, c: Clutch) { c.bed?.pool?.remove(c.bed); for (const g of c.eggs) g.slot.pool?.remove(g.slot); this.all.delete(id); }

  /** `still` asks for less motion: the shells crack all the same, and nothing rocks. */
  frame(sim: Sim, dt: number, running: boolean, still: boolean, cull: Culler): void {
    this.sync(sim); this.ready(); if (running) this.clock += dt;
    for (const [id, c] of this.all) {
      if (c.gone >= 0 && running && (c.gone += dt) > SHELLS_LIE) { this.drop(id, c); continue; }
      const goal = c.under ? 1 : 0, settling = Math.abs(goal - c.snug) > 0.004; if (settling) c.snug = dt > 0 && running ? c.snug + (goal - c.snug) * (1 - Math.exp(-dt * 5)) : c.snug;
      const rocks = c.rocks && running && !still && cull.level < 2 && cull.shows(c.spot.x, c.spot.y, c.spot.z, c.rim); if (!rocks && !settling) continue;
      c.eggs.forEach((g, i) => { if (g.slot.pool) { this.place(c, g, i, rocks ? this.sway(c.a.id, i) : 0); g.slot.pool.move(g.slot.i, m); } });
    }
    for (const p of this.pools.values()) p.commit(cull);
  }
  /** Each egg lies quiet, and then gives a few short shoves from inside. */
  private sway(id: number, i: number): number {
    const beat = 2.6 + 1.7 * hash2(i, id, 65), t = this.clock / beat + hash2(i, id, 66), u = (t % 1) * beat; return u < 0.9 ? 0.2 * Math.sin(u * 21) * Math.sin(u / 0.9 * Math.PI) : 0;
  }
  /** Up on a tree platform the sim knows only the foot of it. Whoever sits on eggs there is drawn beside them. */
  roost(sim: Sim, a: Animal): { x: number; y: number; up: number } | null {
    if (a.plan !== 'nest' && a.plan !== 'shelter' || a.act === 'walk' || a.act === 'run') return null;
    const b = sim.d.byId.building(sim.d.buildingAt[Math.floor(a.y) * sim.state.world.w + Math.floor(a.x)]); if (b?.def !== 'nest_platform') return null;
    const mother = a.nest ? a : sim.d.animalsIn(a.exhibit).find(q => q.nest && q.sireOfYoung === a.id); if (!mother || nestFor(sim, a) !== mother.nest || sim.d.buildingAt[mother.nest!.tile] !== b.id) return null;
    const s = nestSpot(sim, mother, this.ground); return { x: s.x, y: s.z, up: s.y - groundY(sim.state.world, a.x, a.y) };
  }
  /** The mother of the eggs under the beam, how far off they are, and the building they lie in. */
  pick(b: Beam): { id: number; t: number; built: number } | null {
    let best: { id: number; t: number; built: number } | null = null;
    for (const [id, c] of this.all) { if (c.gone >= 0 || c.spot.hidden) continue; const { x, y, z } = c.spot, r = c.bed ? c.rim : 0.2, t = hitBox(b, x - r, y - 0.03, z - r, x + r, y + Math.max(0.1, c.rim * 0.45), z + r); if (t >= 0 && (!best || t < best.t)) best = { id, t, built: c.spot.built?.id ?? 0 }; }
    return best;
  }
  /** Where each nest in the open is, for a fingertip that lands beside one. */
  *spots(): Iterable<{ id: number; x: number; y: number; z: number; r: number }> { for (const [id, c] of this.all) if (c.gone < 0 && !c.spot.hidden) yield { id, x: c.spot.x, y: c.spot.y, z: c.spot.z, r: c.rim }; }
  dispose(): void { for (const p of this.pools.values()) p.dispose(); this.pools.clear(); this.all.clear(); }
}
