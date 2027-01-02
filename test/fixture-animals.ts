// A small world for testing animals on their own: rectangular exhibits, whoever stands round them, and no economy, staff or guest behaviour.
import type { Sim, GameState, Exhibit, TerrainId, BarrierId, PropId, BuildingId, SimEvents, Rot, GuestGroup, Prop, Building } from '../src/core/types.ts';
import { BARRIER_IDS, SANDBOX, TERRAIN_IDS } from '../src/content/index.ts';
import { edgeCount, hEdge, vEdge } from '../src/core/grid.ts';
import { derive } from '../src/sim/derive.ts';
import { tickAnimals, animalMonth } from '../src/sim/animals.ts';
import { tickExposure } from '../src/sim/exposure.ts';

export class Bench implements Sim {
  readonly edits = 0;
  state: GameState; d: Sim['d']; scenario = SANDBOX; log: string[] = []; events: { k: string; e: unknown }[] = [];
  private on_ = new Map<string, ((e: never) => void)[]>();
  constructor(w = 40, h = 40, seed = 7, month = 3) {
    const n = w * h;
    this.state = {
      version: 1, scenario: 'sandbox', zooName: 'Bench', rng: seed, seed, nextId: 1, tick: 0, startMonth: month, startYear: 1962, climate: 'temperate',
      world: { w, h, heights: new Uint8Array((w + 1) * (h + 1)).fill(2), terrain: new Uint8Array(n), path: new Uint8Array(n), barrier: new Uint8Array(edgeCount(w, h)), barrierCond: new Uint8Array(edgeCount(w, h)), litter: new Uint8Array(n), owned: new Uint8Array(n).fill(1) },
      props: [], buildings: [], exhibits: [], animals: [], guests: [], staff: [], entrance: { x: 1, y: 1 }, money: 1e6, loan: 0, loanLimit: 0, admission: 1, marketing: 0, ledger: {}, history: [],
      research: { done: [], active: null, progress: 0, budget: 0, queue: [] }, fossils: {}, expeditions: [], rating: 50, ratingParts: { welfare: 0, variety: 0, guests: 0, grounds: 0, mission: 0 }, conservation: 0,
      counters: { guestsTotal: 0, guestsThisMonth: 0, guestsLastMonth: 0, births: 0, deaths: 0, escapes: 0, transfers: 0, donations: 0 }, goalsDone: [], outcome: 'playing', messages: [], sandbox: true, freeBuild: true,
    };
    this.d = derive(this.state);
  }
  /** Recompute everything after building by hand. */
  rebuild(): void { const v = this.d.versions; this.d = derive(this.state); for (const k of Object.keys(v) as (keyof typeof v)[]) this.d.versions[k] = v[k] + 1; }
  yard(x: number, y: number, w: number, h: number, b: BarrierId, ground: TerrainId = 'lawn'): Exhibit {
    const W = this.state.world, tiles: number[] = [];
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { tiles.push(j * W.w + i); W.terrain[j * W.w + i] = TERRAIN_IDS.indexOf(ground); }
    const put = (e: number) => { W.barrier[e] = BARRIER_IDS.indexOf(b) + 1; W.barrierCond[e] = 100; };
    for (let i = x; i < x + w; i++) { put(hEdge(W, i, y)); put(hEdge(W, i, y + h)); }
    for (let j = y; j < y + h; j++) { put(vEdge(W, x, j)); put(vEdge(W, x + w, j)); }
    const ex: Exhibit = { id: this.id(), name: 'Yard', tiles, gate: -1, gateManual: false, tank: b === 'tank_glass', salinity: 'salt', waterQuality: 100, food: 1e6, foodAt: tiles[tiles.length >> 1], dirt: 0, donations: 0, donationsLast: 0, viewers: 0, viewersLast: 0, quality: 0 };
    this.state.exhibits.push(ex);
    this.rebuild();
    return ex;
  }
  side(x: number, y: number, w: number, h: number, which: 'n' | 'e' | 's' | 'w', b: BarrierId): void {
    const W = this.state.world, put = (e: number) => { W.barrier[e] = BARRIER_IDS.indexOf(b) + 1; W.barrierCond[e] = 100; };
    if (which === 'n' || which === 's') for (let i = x; i < x + w; i++) put(hEdge(W, i, which === 'n' ? y : y + h));
    else for (let j = y; j < y + h; j++) put(vEdge(W, which === 'w' ? x : x + w, j));
    this.rebuild();
  }
  paint(tiles: number[], t: TerrainId): void { for (const i of tiles) this.state.world.terrain[i] = TERRAIN_IDS.indexOf(t); this.rebuild(); }
  prop(def: PropId, x: number, y: number): Prop { const p = { id: this.id(), def, x, y, rot: 0, scale: 1 }; this.state.props.push(p); return p; }
  building(def: BuildingId, x: number, y: number, rot: Rot = 0): Building { const b: Building = { id: this.id(), def, x, y, rot, price: 0, open: true, condition: 100, queue: 0, used: 0, income: 0, incomeLast: 0, litterLoad: 0 }; this.state.buildings.push(b); return b; }
  group(x: number, y: number, size = 3): GuestGroup {
    const g: GuestGroup = { id: this.id(), name: 'Visitors', members: Array.from({ length: size }, () => ({ kind: 'adult' as const, look: 1 })), x, y, px: x, py: y, heading: 0, state: 'view', until: 0, goal: { type: 'none', id: 0, tile: 0 }, path: [], hunger: 80, thirst: 80, bladder: 80, energy: 80, mood: 60, learning: 0, money: 5, spent: 0, loves: [], seen: [], visited: [], thought: '', thoughtTone: 0, carry: 'none', arrived: 0 };
    this.state.guests.push(g);
    return g;
  }
  step(): void { this.state.tick++; tickAnimals(this); tickExposure(this); if (this.state.tick % 600 === 0) animalMonth(this); }
  run(n: number, each?: () => void): void { for (let i = 0; i < n; i++) { this.step(); each?.(); } }
  apply() { return { ok: false, cost: 0 }; } preview() { return { ok: false, cost: 0 }; } undo() { return { ok: false, cost: 0 }; } canUndo() { return false; } lastEdit() { return undefined; } redo() { return { ok: false, cost: 0 }; } canRedo() { return false; }
  unlocked(u: { research?: string }) { return !u.research || this.state.research.done.includes(u.research); }
  liking() { return 0 as const; }
  canBuy() { return { ok: true }; }
  on<K extends keyof SimEvents>(k: K, cb: (e: SimEvents[K]) => void) { this.on_.set(k, [...(this.on_.get(k) ?? []), cb as (e: never) => void]); return () => {}; }
  emit<K extends keyof SimEvents>(k: K, e: SimEvents[K]) { this.events.push({ k, e }); for (const f of this.on_.get(k) ?? []) (f as (e: SimEvents[K]) => void)(e); }
  book() {}
  say(tone: 'good' | 'bad' | 'info', text: string) { this.log.push(`${this.state.tick} ${tone}: ${text}`); }
  id() { return this.state.nextId++; }
}
