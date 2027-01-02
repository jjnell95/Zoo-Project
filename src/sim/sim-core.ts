// The Sim object itself: state, lookups, events, money and the undo stack. What commands do lives in commands.ts.
import type { Sim, GameState, ScenarioDef, SimEvents, Command, Outcome, Unlockable, SpeciesId, LedgerKey, Message, Ref, Prop, Building, Exhibit, Animal, GuestGroup } from '../core/types.ts';
import { cleanText } from '../core/text.ts';
import { SPECIES, RESEARCH } from '../content/index.ts';
import { spoken } from './animal-names.ts';
import { derive, type DerivedCore } from './derive.ts';

/** Book-keeping the contract has no field for. Plain data, saved with the rest. */
export interface Books {
  /** Running bills, charged at month end so hiring and closing mid-month come out fair. */
  due: { wages: number; upkeep: number; research: number; marketing: number; interest: number };
  mood: number;                              // of the guests on site, smoothed, 0..100
  learning: number;                          // what guests take home, smoothed, 0..100
  moodSum: number; moodDays: number;         // for the month's average
  births: number; deaths: number;            // counters at the start of the month
  overdrawn: number;                         // month ends in a row past the bank's patience
  red: boolean;                              // told the player about being overdrawn
  warned: number;                            // month index of the last cash warning, -1 never
  grantBase: number;                         // conservation points already rewarded with a grant
  /** Attendance factors as they were on an average day, this month so far (sums) and last month (means). */
  pull: { days: number; sum: Demand }; demand: Demand | null;
  parts: GameState['ratingParts'] | null;    // last month's rating parts
  announced: boolean[];                      // goals already celebrated once
}
/** The separate reasons people come, multiplied together to give attendance. */
export interface Demand { show: number; rating: number; price: number; season: number; marketing: number; members: number; press: number; open: number }
/** What came by mail and is still at work after the letter has been put away. Plain data, saved with the rest. */
export interface Post {
  next: number;                              // tick of the next delivery
  sent: Record<string, number>;              // tick each kind of letter last came
  buzz: { pull: number; until: number }[];   // people talking about the zoo, each a factor on attendance until its tick
  shed: Record<string, number>;              // plants and sections of fence already paid for, by id
  feed: { left: number; from: number; until: number };   // dollars of feed already paid for, the tick it was delivered and the tick it turns
  peanuts: number;                           // tick the man with the tray goes home, 0 when there is none
  risk: { animal: number; fine: number; due: number }[];   // animals whose papers somebody is going to ask for
}
/** What the board asked for when the game began. A posting may be changed in a later edition; a game under way keeps its bargain. */
export interface Terms { months: number | null; targets: number[]; old?: boolean }   // the deadline, and the target of each goal in order. old: goals from before the scenarios were rebuilt (FORMER)
declare module '../core/types.ts' {
  interface GameState {
    books?: Books;
    terms?: Terms;                           // absent in free play, and in saves from the first edition
    post?: Post;                             // absent in saves from before there was any mail
    wild?: number;                           // plants with a smaller id were here before the zoo, and are not the zoo's to sell
  }
}
export const freshPull = (): Books['pull'] => ({ days: 0, sum: { show: 0, rating: 0, price: 0, season: 0, marketing: 0, members: 0, press: 0, open: 0 } });
export const freshBooks = (): Books => ({
  due: { wages: 0, upkeep: 0, research: 0, marketing: 0, interest: 0 }, mood: 50, learning: 0, moodSum: 0, moodDays: 0, births: 0, deaths: 0,
  overdrawn: 0, red: false, warned: -1, grantBase: 0, pull: freshPull(), demand: null, parts: null, announced: [],
});
export const booksOf = (s: GameState): Books => (s.books ??= freshBooks());
export const freshPost = (next: number): Post => ({ next, sent: {}, buzz: [], shed: {}, feed: { left: 0, from: 0, until: 0 }, peanuts: 0, risk: [] });
const LOUDEST = 1.6;                         // however many people are talking, it does no more than this for the gate
/** What talk about the zoo does to attendance today, as a factor. */
export const buzzOf = (s: GameState): number => Math.min(LOUDEST, (s.post?.buzz ?? []).reduce((n, b) => (b.until > s.tick ? n * b.pull : n), 1));

export const cents = (v: number) => Math.round(v * 100) / 100;
import { cash as dollars } from '../core/money.ts';
export { dollars };
export { cleanText };
export const cleanName = (v: unknown): string => cleanText(v, 40);
export const MESSAGE_CAP = 160;
export const UNDO_CAP = 60;

/** Everything one construction command changed, enough to put it back exactly. */
export interface Edit {
  key: LedgerKey; booked: number; moved: number;   // what the ledger saw, and what the balance did
  tick: number;                                    // when
  revBefore: number; revAfter: number; nextId: number; messages: number; escapes: number;
  bytes: { a: Uint8Array; i: number; was: number }[];
  log: (() => void)[];                             // puts props and buildings back, newest last
  exhibits: Exhibit[];                             // copies from before
  closed: Exhibit[];                               // closed rooms after pooling their stores with surviving exhibits
  ruins: GameState['ruins']; fallen: GameState['fallen'];
  displaced?: Map<GuestGroup,GuestGroup>;          // parties who stood in a closed passage
  animals: Map<number, Animal>; assigned: Map<number, number[]>;
  charged: [number, number][];                     // what went on the books of which exhibits
  touched: Touched;
  cmd?: Command; made?: number[];                  // what was ordered and the ids it handed out, for doing it again later on
  spot?: number;                                   // a tile of the building or line the order names, which may have another number by then
  districtSites?:{id:number;tile:number;def:Building['def']}[];
  movedLinks?:Map<number,number>;                  // buildings that moved, old number to new
  movedRooms?:Map<number,number>;                  // exhibits that moved, new number to old
  trailName?: string;                             // unique name before editing or retiring a trail, for delayed redo
}
/** Something that was taken back. `photo` puts the zoo as it was in the moment before, and holds only while nothing at all has happened since: `rev`. */
export interface Undone { ed: Edit; rev: number; photo: () => void }
/** What needs refreshing after a change. */
export interface Touched { preserve?:{exhibit:number;tile:number}; ground: Set<number>; paths: Set<number>; edges: Set<number>; tiles: Set<number>; gates: Set<number>; propsIn: Prop[]; propsOut: Prop[]; buildingsIn: Building[]; buildingsOut: Building[] }
export const nothingTouched = (): Touched => ({ ground: new Set(), paths: new Set(), edges: new Set(), tiles: new Set(), gates: new Set(), propsIn: [], propsOut: [], buildingsIn: [], buildingsOut: [] });

type Handler = (e: never) => void;
export interface Engine {
  apply(c: SimCore, cmd: Command): Outcome; preview(c: SimCore, cmd: Command): Outcome; undo(c: SimCore): Outcome; redo(c: SimCore): Outcome; step(c: SimCore): void;
  liking(c: SimCore, species: SpeciesId, what: Parameters<Sim['liking']>[1], exhibit?: number): -1 | 0 | 1;
}

export class SimCore implements Sim {
  d: DerivedCore;
  /** While a scenario lays out its zoo: no prices, no research gates, no land limits, nothing to undo. */
  free = false;
  undos: Edit[] = [];
  /** Taken back and not yet built over, the last one on top. */
  redos: Undone[] = [];
  /** Counts everything that happens other than construction, so undo knows whether time has moved on. */
  rev = 0;
  readonly nodes = new Map(RESEARCH.map(r => [r.id, r]));
  private handlers = new Map<string, Set<Handler>>();
  private done = new Set<string>(); private doneCount = -1;

  constructor(public state: GameState, public scenario: ScenarioDef, private engine: Engine) { this.d = derive(state); }

  edits = 0;
  step(): void { this.engine.step(this); }
  apply(cmd: Command): Outcome { const r = this.engine.apply(this, cmd); if (r.ok) this.edits++; return r; }
  preview(cmd: Command): Outcome { return this.engine.preview(this, cmd); }
  undo(): Outcome { const r = this.engine.undo(this); if (r.ok) this.edits++; return r; }
  canUndo(): boolean { return this.undos.length > 0; }
  lastEdit(): unknown { return this.undos[this.undos.length - 1]; }
  redo(): Outcome { const r = this.engine.redo(this); if (r.ok) this.edits++; return r; }
  canRedo(): boolean { return this.redos.length > 0; }

  hasResearch(node: string): boolean {
    const list = this.state.research.done;
    if (list.length !== this.doneCount) { this.done = new Set(list); this.doneCount = list.length; }
    return this.done.has(node);
  }
  unlocked(u: Unlockable): boolean { return !u.research || this.free || this.hasResearch(u.research); }
  liking(species: SpeciesId, what: Parameters<Sim['liking']>[1], exhibit?: number): -1 | 0 | 1 { return this.engine.liking(this, species, what, exhibit); }
  /** Whether the zoo may keep a species at all. Whether it can pay is left to preview. */
  canBuy(species: SpeciesId): { ok: boolean; reason?: string } {
    const def = Object.prototype.hasOwnProperty.call(SPECIES, species) ? SPECIES[species] : undefined;
    if (!def) return { ok: false, reason: 'Nobody has heard of that animal.' };
    if (this.free) return { ok: true };
    if (this.scenario.only && !this.scenario.only.includes(species)) return { ok: false, reason: `There are no ${spoken(species)[1]} in this scenario.` };
    if (!this.unlocked(def)) return { ok: false, reason: `Research "${this.nodes.get(def.research!)?.name ?? def.research}" first.` };
    if (def.group === 'prehistoric') {
      const have = Math.floor(this.state.fossils[species] ?? 0);
      if (have < 100) return { ok: false, reason: have ? `The fossils are ${have}% complete. Keep digging!` : 'Nobody has found its fossils yet. Send a dig team.' };
    }
    return { ok: true };
  }

  on<K extends keyof SimEvents>(k: K, cb: (e: SimEvents[K]) => void): () => void {
    let set = this.handlers.get(k);
    if (!set) this.handlers.set(k, set = new Set());
    set.add(cb as Handler);
    return () => { set.delete(cb as Handler); };
  }
  emit<K extends keyof SimEvents>(k: K, e: SimEvents[K]): void {
    const set = this.handlers.get(k);
    if (set?.size) for (const cb of [...set]) (cb as (e: SimEvents[K]) => void)(e);
  }
  book(key: LedgerKey, amount: number, x?: number, y?: number): void {
    if (!Number.isFinite(amount)) throw new Error(`Bad amount booked under ${key}: ${amount}`);
    const s = this.state, v = cents(key === 'feed' ? this.fromTheBarn(amount) : amount);
    if (!v) return;
    const total = cents((s.ledger[key] ?? 0) + v);
    if (total) s.ledger[key] = total; else delete s.ledger[key];
    // With an unlimited purse the ledger still shows what things cost, but only income moves the balance.
    if (v > 0 || !s.freeBuild) s.money = cents(s.money + v);
    this.emit('money', { delta: v, key, x, y });
  }
  /** Feed bought ahead is eaten before any more is paid for. Gives back what is still owing. */
  private fromTheBarn(owed: number): number {
    const f = this.state.post?.feed;
    if (!f || owed >= 0 || f.from >= this.state.tick || f.until <= this.state.tick) return owed;   // the bill for the delivery itself is paid in cash
    const use = Math.min(f.left, -owed);
    f.left = cents(f.left - use);
    return owed + use;
  }
  say(tone: Message['tone'], text: string, at?: { x: number; y: number }, ref?: Ref, need?: Message['need'], desk?: Message['desk']): void {
    const m: Message = { id: this.id(), tick: this.state.tick, tone, text };
    if (at) m.at = at;
    if (ref) m.ref = ref;
    if (need) m.need = need;
    if (desk) m.desk = desk;
    this.state.messages.push(m);
    this.emit('message', m);
  }
  id(): number { return this.state.nextId++; }

  /** What a purchase is short by, as a sentence, or undefined when it can be paid. */
  shortBy(cost: number): string | undefined {
    if (this.free || this.state.freeBuild || cost <= 0 || cost <= this.state.money) return undefined;
    return `Needs ${dollars(Math.ceil(cost - this.state.money))} more.`;
  }
}
