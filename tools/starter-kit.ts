// A drawing board for the starter blueprints: bare, level ground in a real zoo, and a few pens that draw round things. Whatever is drawn is built
// with the same commands the player has, and then read off as a blueprint, so a starter can hold nothing that a player could not have made.
import { SANDBOX } from '../src/content/index.ts';
import { off, type At } from '../src/content/grounds-kit.ts';
import { edgeTiles, footprint, hEdge, idx, tileEdges } from '../src/core/grid.ts';
import { hash2 } from '../src/core/rng.ts';
import type { Blueprint } from '../src/core/blueprint.ts';
import type { BarrierId, BuildingId, Coat, Command, EdgingId, PaintId, PathId, PropId, Rot, SpeciesId, TerrainId } from '../src/core/types.ts';
import { BUILDINGS, PROPS, TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import { soundPrint, standTiles, takeArea } from '../src/sim/blueprint.ts';
import { createSim } from '../src/sim/sim.ts';

export type Shape = (x: number, y: number) => boolean;       // asked of the middle of a tile, or of a quarter of one
export const disc = (cx: number, cy: number, r: number, squash = 1): Shape => (x, y) => Math.hypot(x - cx, (y - cy) * squash) < r;
export const rect = (x0: number, y0: number, w: number, h: number): Shape => (x, y) => x > x0 && y > y0 && x < x0 + w && y < y0 + h;
export const any = (...l: Shape[]): Shape => (x, y) => l.some(f => f(x, y));
export const all = (...l: Shape[]): Shape => (x, y) => l.every(f => f(x, y));
export const not = (f: Shape): Shape => (x, y) => !f(x, y);
/** A smooth line through some points. */
export function flowing(p: At[]): At[] {
  const at = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))], out: At[] = [];
  for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < 12; k++) { const t = k / 12, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], q = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push([q(0), q(1)]); }
  out.push(p[p.length - 1]); return out;
}
export const band = (p: At[], wide: number): Shape => { const line = flowing(p); return (x, y) => off(line, x, y).d < wide / 2; };
/** A shape with an outline as uneven as nature's. */
export const loose = (cx: number, cy: number, r: number, squash = 1, seed = 1, by = 0.22): Shape => (x, y) => { const a = Math.atan2((y - cy) * squash, x - cx); return Math.hypot(x - cx, (y - cy) * squash) < r * (1 + by * (Math.sin(a * 2 + seed) * 0.6 + Math.sin(a * 3 + seed * 2.3) * 0.5)); };

export class Board {
  readonly s = createSim({ scenario: { ...SANDBOX, setup: undefined }, zooName: 'Board', money: 1e7, allResearch: true, size: [64, 64] }); private readonly drawn = new Set<number>(); private readonly o = 12; private readonly fresh = new Set<number>(); private readonly dug = new Set<number>();
  constructor(readonly name: string, readonly w: number, readonly h: number) { const { world } = this.s.state; world.heights.fill(2); this.do({ type: 'bulldoze', tiles: this.box(-4, -4, w + 8, h + 8), what: 'props' }); this.do({ type: 'terrain', tiles: this.box(-4, -4, w + 8, h + 8), terrain: 'prairie' }); }
  /** The board as letters, for finding a place: # path, ~ water, b building, + plants, : inside a fence. */
  map(): string { const { s } = this, w = s.state.world; return ['   ' + Array.from({ length: this.w }, (_, x) => x % 10).join(''), ...Array.from({ length: this.h }, (_, y) => String(y).padStart(2) + ' ' + Array.from({ length: this.w }, (_, x) => { const t = this.t(x, y); return s.d.buildingAt[t] ? (w.path[t] ? 'f' : 'b') : w.path[t] ? '#' : TERRAIN[TERRAIN_IDS[w.terrain[t]]].water ? '~' : s.d.propsAt.get(t)?.length ? '+' : s.d.exhibitAt[t] ? ':' : this.drawn.has(t) ? '.' : ' '; }).join(''))].join('\n'); }
  private box(x: number, y: number, w: number, h: number) { const out: number[] = []; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) out.push(this.t(i, j)); return out; }
  private t(x: number, y: number) { return idx(this.s.state.world, x + this.o, y + this.o); }
  private do(c: Command) { const r = this.s.apply(c); if (!r.ok && !/already|Nothing to clear/.test(r.reason ?? '')) throw new Error(`${this.name}: ${JSON.stringify(c).slice(0, 160)}: ${r.reason}\n${this.map()}`); return r; }
  tiles(f: Shape): number[] { const out: number[] = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (f(x + 0.5, y + 0.5)) out.push(this.t(x, y)); return out; }
  soil(terrain: TerrainId, f: Shape): void { const tiles = this.tiles(f); for (const t of tiles) { this.drawn.add(t); this.dug.add(t); } this.do({ type: 'terrain', tiles, terrain }); }
  path(path: PathId, f: Shape, edging?: EdgingId): void { const tiles = this.tiles(f); for (const t of tiles) this.drawn.add(t); this.do({ type: 'path', tiles, path, ...(edging ? { edging } : {}) }); }
  /** Raise the corners of the ground, a level at a time. */
  hill(f: Shape): void { this.do({ type: 'sculpt', tiles: this.tiles(f), op: 'raise' }); }
  /** A fence round a shape, and whom it is for. */
  home(barrier: BarrierId, f: Shape, species: SpeciesId, stain?: PaintId, sides: [BarrierId, Shape][] = []): void {
    const w = this.s.state.world, own = new Set(this.tiles(f)), edges = new Set<number>(); for (const t of own) { this.drawn.add(t); tileEdges(w, t % w.w, Math.floor(t / w.w)).forEach(e => { if (edgeTiles(w, e).some(q => !own.has(q))) edges.add(e); }); }
    const by = new Map<BarrierId, number[]>(); for (const e of edges) { const q = edgeTiles(w, e).find(v => own.has(v))!, x = q % w.w - this.o + 0.5, y = Math.floor(q / w.w) - this.o + 0.5, id = sides.find(([, g]) => g(x, y) && (e !== hEdge(w, q % w.w, Math.floor(q / w.w))))?.[0] ?? barrier; by.set(id, [...(by.get(id) ?? []), e]); }
    for (const [id, list] of by) this.do({ type: 'barrier', edges: list, barrier: id }); const e = this.s.state.exhibits.at(-1)!; this.do({ type: 'planFor', exhibit: e.id, species }); if (stain) this.do({ type: 'stain', exhibit: e.id, stain });
  }
  /** The service gate, at the side of a tile: 0 north, 1 east, 2 south, 3 west. */
  gate(x: number, y: number, side: number): void { this.do({ type: 'moveGate', exhibit: this.s.state.exhibits.at(-1)!.id, edge: tileEdges(this.s.state.world, x + this.o, y + this.o)[side] }); }
  put(def: BuildingId, x: number, y: number, rot: Rot = 0, paint?: Coat, words?: string): void { const [fw, fd] = footprint(BUILDINGS[def], rot); for (let j = 0; j < fd; j++) for (let i = 0; i < fw; i++) this.drawn.add(this.t(x + i, y + j)); this.do({ type: 'building', def, x: x + this.o, y: y + this.o, rot, ...(paint ? { paint } : {}), ...(words ? { words } : {}) }); }
  /** One plant, on ground that has been laid for it. It is turned and sized by nature unless told otherwise. */
  plant(def: PropId, x: number, y: number, scale?: number, rot?: number): boolean {
    const big = PROPS[def].size === 2, X = big ? Math.floor(x) + 0.5 : Math.floor(x * 2) / 2 + 0.25, Y = big ? Math.floor(y) + 0.5 : Math.floor(y * 2) / 2 + 0.25, w = this.s.state.world, t = this.t(Math.floor(X), Math.floor(Y)); if (!this.dug.has(t) || w.path[t] || this.s.d.buildingAt[t]) return false;
    const key = t * 5 + (big ? 4 : (X % 1 > 0.5 ? 1 : 0) + (Y % 1 > 0.5 ? 2 : 0)); if (this.fresh.has(key) || this.fresh.has(t * 5 + 4) || (big && [0, 1, 2, 3].some(k => this.fresh.has(t * 5 + k)))) return false;
    const r = this.s.apply({ type: 'prop', items: [{ def, x: X + this.o, y: Y + this.o, scale: scale ?? 0.88 + hash2(Math.floor(X * 4), Math.floor(Y * 4), 3) * 0.26, rot: rot ?? Math.round(hash2(Math.floor(X * 4), Math.floor(Y * 4), 4) * 628) / 100 }] }); if (r.ok) { this.fresh.add(key); this.drawn.add(t); } return r.ok;
  }
  plants(list: [PropId, number, number, number?][]): void { for (const [def, x, y, scale] of list) if (!this.plant(def, x, y, scale)) throw new Error(`${this.name}: no room for ${def} at ${x}, ${y}`); }
  /** Small plants over a shape, a quarter of a tile each, as thick as `much`. Several kinds run through each other in drifts of their own. */
  drift(kinds: PropId[], f: Shape, much = 1, seed = 1): void {
    for (let y = 0.25; y < this.h; y += 0.5) for (let x = 0.25; x < this.w; x += 0.5) if (f(x, y) && hash2(x * 4, y * 4, seed) < much) this.plant(kinds[Math.min(kinds.length - 1, Math.floor((0.5 + 0.5 * Math.sin(x * 0.9 + seed * 1.7) * Math.cos(y * 0.8 + seed) + (hash2(x * 4, y * 4, seed + 9) - 0.5) * 0.35) * kinds.length))] ?? kinds[0], x, y);
  }
  /** Trees over a shape, no two closer than `gap`, with the kinds by turns. */
  grove(kinds: PropId[], f: Shape, gap = 1.7, seed = 1): void {
    const spots: [number, number, number][] = [], kept: [number, number][] = []; for (let y = 0.25; y < this.h; y += 0.5) for (let x = 0.25; x < this.w; x += 0.5) if (f(x, y)) spots.push([x, y, hash2(x * 4, y * 4, seed + 31)]);
    for (const [x, y] of spots.sort((a, b) => a[2] - b[2])) if (kept.every(([a, b]) => Math.hypot(a - x, b - y) >= gap) && this.plant(kinds[Math.floor(hash2(x * 4, y * 4, seed + 47) * kinds.length)], x, y, 0.92 + hash2(x * 4, y * 4, seed) * 0.23)) kept.push([x, y]);
  }
  finish(): Blueprint {
    const t = takeArea(this.s, { x: this.o, y: this.o, w: this.w, h: this.h }); if (typeof t === 'string') throw new Error(`${this.name}: ${t}`); const p = t.print, under = new Set(p.stands.flatMap(b => standTiles(p, b)));
    // Ground nobody drew on is no part of the design. It stays whatever it is where the design is built.
    p.soil = p.soil.map((id, i) => (this.drawn.has((t.area.y + Math.floor(i / p.w)) * this.s.state.world.w + t.area.x + i % p.w) && !under.has(i) ? id : null)); const out: Blueprint = { ...p, name: this.name }; if (!out.rise) delete out.rise;
    if (!soundPrint(out)) throw new Error(`${this.name} is not sound`); return out;
  }
}
