import { shaped, shapedExhibit, shapedGroup, shapedVisit } from './shapes.ts';
import { buildingTiles, tileOf } from './derive.ts';
import { walkSize, WALK_SHORT, WALK_LONG } from '../core/aviary.ts';
import { galleryFits, galleryTiles, removeGallery } from '../core/gallery.ts';
import { PATROL_REACH } from './path-patrol.ts';
import { TABLE_X } from '../core/terrace.ts';
import { SHOW_SEATS } from '../core/stands.ts';
import { validDelay } from '../core/events.ts';
import { isProgram } from '../core/marine.ts';
import { MAX_SIDE } from '../core/types.ts';
// Saving and loading. Compact, versioned, checked on the way in. The world is packed bytes, lists of things are rows without
// repeated keys, and everything else is copied as it stands, so fields other modules keep on their own objects survive too.
import { designScenario } from './designer.ts';
import { SPECIES_IDS } from '../content/ids.ts';
import { readDesign } from '../content/zoo-design.ts';
import { mendLines } from '../core/transport.ts';
import type { Exhibit, GameState, Goal, Letter, ScenarioDef, World } from '../core/types.ts';
import { BARRIER_IDS, BUILDINGS, DIGS, EDGING_IDS, FORMER, PATH_IDS, PROPS, RESEARCH, SCENARIOS, SANDBOX, SPECIES, TERRAIN_IDS } from '../content/index.ts';
import { NAME } from '../core/brand.ts';
import { MAX_SAVE_CHARS } from '../core/game.ts';
import { edgeCount, footprint } from '../core/grid.ts';
import { EXPEDITION, EXTRAS, HISTORY, KINDS, LEDGER, LETTER, mend, num as within, sound, whole } from './save-check.ts';
import { cleanName, cleanText, freshBooks, freshPull, type Books, type Terms } from './sim-core.ts';
import { LETTERS } from '../content/letters.ts';
import { AWARDS } from '../content/awards.ts';
import { DOLLARS, START_YEAR } from '../core/types.ts';
import { yearOne } from './economy.ts';
import { modernName } from './exhibit-names.ts';
import { validLosses } from './guest-feedback.ts';
import { mendDay } from './guest-day.ts';
import { validDistricts } from './district.ts';
import { mendLooks } from './paint.ts';
import { MAX_LEVEL } from './world.ts';

const APP = 'modern-menagerie', VERSION = 2;
// The MM1 envelope is stable. Version 2 adds resident walks, supervised
// programs and reserve design data. Every added field is optional. Old
// rows use their original keys and the ordinary program/land defaults.
// A v1 reader should decline a newer park rather than lose its bookings.

/* ------------------------------------------------------------------ bytes */
/** Run-length pairs when that is shorter, plain bytes otherwise. */
function pack(a: Uint8Array): string {
  const runs: number[] = [];
  for (let i = 0; i < a.length;) { let n = 1; while (n < 255 && i + n < a.length && a[i + n] === a[i]) n++; runs.push(n, a[i]); i += n; }
  const short = runs.length < a.length, bytes = short ? Uint8Array.from(runs) : a;
  let s = '';
  for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return (short ? 'r' : 'b') + btoa(s);
}
function unpack(s: unknown, length: number, what: string): Uint8Array {
  const fail = () => new Error(`This save is damaged: the ${what} layer does not fit the map.`);
  if (typeof s !== 'string') throw fail();
  let raw: string;
  try { raw = atob(s.slice(1)); } catch { throw fail(); }
  const out = new Uint8Array(length);
  if (s[0] === 'b') { if (raw.length !== length) throw fail(); for (let i = 0; i < length; i++) out[i] = raw.charCodeAt(i); return out; }
  let at = 0;
  for (let i = 0; i + 1 < raw.length; i += 2) { const n = raw.charCodeAt(i); if (at + n > length) throw fail(); out.fill(raw.charCodeAt(i + 1), at, at + n); at += n; }
  if (at !== length) throw fail();
  return out;
}

/* ------------------------------------------------------------------ values JSON would lose */
// Negative zero, infinities and holes matter to an exact replay. They are written as '~' codes, and text that starts with '~' is escaped.
const ODD: [string, number][] = [['~0', -0], ['~i', Infinity], ['~j', -Infinity], ['~n', NaN]];
function pickle(v: unknown): unknown {
  if (typeof v === 'number') return Object.is(v, -0) ? '~0' : Number.isFinite(v) ? v : ODD.find(o => Object.is(o[1], v))![0];
  if (typeof v === 'string') return v[0] === '~' ? `~${v}` : v;
  if (v === undefined) return '~u';
  if (Array.isArray(v)) return v.map(pickle);
  if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v)) if (x !== undefined) o[k] = pickle(x); return o; }
  return v;
}
const DEEPEST = 24;
function unpickle(v: unknown, depth = 0): unknown {
  if (depth > DEEPEST) throw new Error('This save is damaged: part of it is nested past all reason.');
  if (typeof v === 'string') { if (v[0] !== '~') return v; if (v[1] === '~') return v.slice(1); return ODD.find(o => o[0] === v)?.[1]; }
  if (Array.isArray(v)) return v.map(x => unpickle(x, depth + 1));
  if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v)) if (k !== '__proto__') o[k] = unpickle(x, depth + 1); return o; }
  return v;
}
interface Rows { keys: string[][]; rows: unknown[][] }
/** Objects as rows: the first cell says which list of keys the rest belong to. */
function toRows(list: object[]): Rows {
  const keys: string[][] = [], known = new Map<string, number>(), rows: unknown[][] = [];
  for (const o of list) {
    const k = Object.keys(o).filter(x => (o as Record<string, unknown>)[x] !== undefined), sign = k.join();
    let i = known.get(sign);
    if (i === undefined) { known.set(sign, i = keys.length); keys.push(k); }
    rows.push([i, ...k.map(x => pickle((o as Record<string, unknown>)[x]))]);
  }
  return { keys, rows };
}
function fromRows<T>(v: unknown, what: typeof LISTS[number]): T[] {
  const r = v as Rows | undefined, kind = KINDS[what];
  if (!r || !Array.isArray(r.keys) || !Array.isArray(r.rows)) throw new Error(`This save is damaged: the list of ${what} is missing.`);
  if (r.rows.length > kind.most || r.keys.length > 500) throw new Error(`This save is damaged: no zoo has ${r.rows.length.toLocaleString('en-US')} ${what}.`);
  return r.rows.map(row => {
    const keys = Array.isArray(row) ? r.keys[row[0] as number] : undefined, bad = () => new Error(`This save is damaged: one of the ${what} cannot be read.`);
    if (!Array.isArray(keys) || row.length !== keys.length + 1 || !keys.every(k => typeof k === 'string')) throw bad();
    const o = Object.fromEntries(keys.map((k, i) => [k, unpickle(row[i + 1])]));
    if (!sound(o, kind)) throw bad();
    return o as T;
  });
}
const spans = (t: number[]) => { const out: number[] = []; for (const i of t) { const n = out.length; if (n && out[n - 2] + out[n - 1] === i) out[n - 1]++; else out.push(i, 1); } return out; };
/** Tiles in rising order, or none at all when the spans make no sense. */
const unspan = (s: number[], limit: number) => { const out: number[] = []; for (let i = 0, last = 0; i + 1 < s.length; i += 2) { if (s[i] < last || (last = s[i] + s[i + 1]) > limit) return []; for (let k = 0; k < s[i + 1]; k++) out.push(s[i] + k); } return out; };
const packed = (e: Exhibit) => ({ ...e, tiles: spans(e.tiles) });

const LISTS = ['props', 'buildings', 'exhibits', 'animals', 'guests', 'staff', 'messages'] as const;
const LAYERS = ['heights', 'terrain', 'path', 'barrier', 'barrierCond', 'litter', 'owned'] as const;

/* ------------------------------------------------------------------ out */
export function writeState(s: GameState): string {
  const rest: Record<string, unknown> = { ...s };
  // Losing and immediately restoring the last route must not change the
  // byte order relative to optional fields added while it was running.
  if (s.districts) { delete rest.districts; rest.districts=s.districts; }
  if (s.transport) { delete rest.transport; rest.transport=s.transport; }
  delete rest.world;
  for (const k of LISTS) delete rest[k];
  const world: Record<string, unknown> = { w: s.world.w, h: s.world.h };
  for (const k of LAYERS) world[k] = pack(s.world[k]);
  const edged = s.world.edging?.some(v => v > 0); if (edged) world.edging = pack(s.world.edging!);
  if (s.ruins) rest.ruins = s.ruins.map(r => ({ ...r, exhibit: packed(r.exhibit) }));
  const lists: Record<string, Rows> = {};
  for (const k of LISTS) lists[k] = toRows(k === 'exhibits' ? s.exhibits.map(packed) : s[k]);
  return JSON.stringify({ app: APP, v: VERSION, ids: { terrain: TERRAIN_IDS, path: PATH_IDS, barrier: BARRIER_IDS, ...(edged ? { edging: EDGING_IDS } : {}) }, world, lists, rest: pickle(rest) });
}

/* ------------------------------------------------------------------ in */
const num = (v: unknown, or: number, lo = -Infinity, hi = Infinity) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const own = (o: object, k: unknown) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

/** Translate a layer of list positions through the names it was saved with, so content can be reordered or dropped between versions. */
function remap(a: Uint8Array, was: string[], now: readonly string[], base: 0 | 1): void {
  if (!was.length) was = [...now];
  const map = new Uint8Array(256);
  for (const [i, id] of was.entries()) { const k = now.indexOf(id); map[i + base] = k < 0 ? 0 : k + base; }
  for (let i = 0; i < a.length; i++) a[i] = map[a[i]];
}

/** The letters that are sound, in the words they came with. A request without a date is not, and neither is an offer with one, unless it was said yes to and had to wait. */
function mail(v: unknown): Letter[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<number>(), ok = v.filter((l): l is Letter => !!l && typeof l === 'object' && sound(l, LETTER) && own(LETTERS, l.kind) && (!!LETTERS[l.kind as keyof typeof LETTERS].task === !!l.task || (!!l.task && l.state !== 'open')) && !seen.has(l.id) && !!seen.add(l.id));
  for (const l of ok) {
    for (const [k, most] of [['from', 200], ['title', 200], ['body', 2000], ['yes', 100], ['no', 100], ['gain', 1000]] as const) l[k] = cleanText(l[k], most);
    if (l.task) l.task.label = cleanText(l.task.label, 300);
  }
  return ok.slice(-LETTER.most);
}
/** Awards that still exist, each once. */
const prizes = (v: unknown): NonNullable<GameState['awards']> => { const seen = new Set<string>(); return (Array.isArray(v) ? v : []).filter((x): x is { id: string; tick: number } => !!x && typeof x === 'object' && AWARDS.some(d => d.id === x.id) && within()(x.tick) && !seen.has(x.id) && !!seen.add(x.id)).map((x: { id: string; tick: number; size?: unknown }) => ({ id: x.id, tick: x.tick, ...(Number.isSafeInteger(x.size) && (x.size as number) > 0 && (x.size as number) <= SPECIES_IDS.length ? { size: x.size as number } : {}) })); };
/** The books, with what a save from before there was any mail does not know about people talking: that nobody was. */
function ledgers(v: Partial<Books> | undefined): Books {
  const sum = freshPull().sum, books = { ...mend(freshBooks(), v), demand: v?.demand ? mend({ ...sum, press: 1 }, v.demand) : null, parts: v?.parts ? mend({ welfare: 0, variety: 0, guests: 0, grounds: 0, mission: 0 }, v.parts) : null };
  if (v?.pull && v.pull.sum?.press === undefined) books.pull.sum.press = books.pull.days;
  return books;
}
/** What the first edition asked for, where that has changed since. Its saves do not say, and can be told by having no mail. */
const FIRST_EDITION: Record<string, Terms> = {
  the_pit: { months: 30, targets: [75, 2, 75, 52] }, no_fences: { months: 36, targets: [9, 78, 1200] }, long_winter: { months: 42, targets: [7, 15000, 1, 72] }, red_ink: { months: 30, targets: [1, 3500, 68] },
  low_tide: { months: 32, targets: [2, 9, 60, 1700] }, tar_and_ice: { months: 48, targets: [2, 2, 75, 74] }, short_visit: { months: 44, targets: [2000, 72, 14, 72] }, deep_time: { months: 56, targets: [1, 3, 80, 2200, 78] },
};
const shown = (g: Goal, v: number) => (g.kind === 'money' ? v * DOLLARS : v).toLocaleString('en-US');
/** The scenario as it was when this game began. */
function asAgreed(sc: ScenarioDef, t: Terms | undefined): ScenarioDef {
  if (!t || t.targets.length !== sc.goals.length || (t.months === sc.deadlineMonths && sc.goals.every((g, i) => g.target === t.targets[i]))) return sc;
  return { ...sc, deadlineMonths: t.months, goals: sc.goals.map((g, i) => (g.target === t.targets[i] ? g : { ...g, target: t.targets[i], label: g.label.replace(shown(g, g.target), shown(g, t.targets[i])) })) };
}
/** `dated`: from before the rebuild, when the calendar started in a real year. It still has its old news and mail. */
export interface Loaded { state: GameState; scenario: ScenarioDef; dated: boolean }
export function readState(text: string): Loaded {
  let raw: Record<string, unknown>;
  if (typeof text !== 'string' || text.length > MAX_SAVE_CHARS) throw new Error('This file is far too large to be a zoo.');
  try { raw = JSON.parse(text); } catch { throw new Error('This is not a zoo that can be opened. The file is cut short or is something else.'); }
  if (!raw || typeof raw !== 'object' || raw.app !== APP) throw new Error(`This is not a ${NAME} save.`);
  if (raw.v !== 1 && raw.v !== VERSION) throw new Error(`This save was made by ${typeof raw.v === 'number' && raw.v > VERSION ? 'a newer' : 'another'} version of the game.`);
  const rw = raw.world as Record<string, unknown> | undefined, lists = raw.lists as Record<string, unknown> | undefined, r = unpickle(raw.rest) as Partial<GameState> | undefined;
  if (!rw || !lists || !r || typeof r !== 'object') throw new Error('This save is damaged: part of it is missing.');
  const w = num(rw.w, 0), h = num(rw.h, 0);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 8 || h < 8 || w > MAX_SIDE || h > MAX_SIDE) throw new Error('This save is damaged: the map has no sensible size.');
  const n = w * h, e = edgeCount(w, h), size = { heights: (w + 1) * (h + 1), terrain: n, path: n, barrier: e, barrierCond: e, litter: n, owned: n };
  const world = { w, h } as World;
  for (const k of LAYERS) world[k] = unpack(rw[k], size[k], k);
  const ids = (raw.ids ?? {}) as Record<string, unknown>;
  remap(world.terrain, strings(ids.terrain), TERRAIN_IDS, 0); remap(world.path, strings(ids.path), PATH_IDS, 1); remap(world.barrier, strings(ids.barrier), BARRIER_IDS, 1);
  // What runs along the paths came later and is only to look at. A layer that cannot be read is left out, and there is none where there is no path.
  if (rw.edging !== undefined) try { const a = unpack(rw.edging, n, 'edging'); remap(a, strings(ids.edging), EDGING_IDS, 1); for (let i = 0; i < n; i++) if (!world.path[i] || a[i] > EDGING_IDS.length) a[i] = 0; if (a.some(v => v > 0)) world.edging = a; } catch { /* the paths are whole without it */ }
  for (let i = 0; i < e; i++) world.barrierCond[i] = world.barrier[i] ? Math.min(100, world.barrierCond[i]) : 0;
  for (let i = 0; i < world.heights.length; i++) if (world.heights[i] > MAX_LEVEL) throw new Error('This save is damaged: the ground does not hold together.');

  const design=r.scenario==='custom'?readDesign(r.design):undefined;
  if(design && design.size===w && w===h) r.design=design;else delete r.design;
  const current = r.design?designScenario(r.design):[...SCENARIOS, SANDBOX].find(x => x.id === r.scenario), before = current && (num(r.startYear, 1) > 1900 || (r.terms as Terms | undefined)?.old === true) && own(FORMER, current.id) ? FORMER[current.id] : undefined;
  const known = current && before ? { ...current, goals: before.goals, deadlineMonths: before.months } : current;
  const placed = <T extends { x: number; y: number }>(l: T[]) => l.filter(o => Number.isFinite(o.x) && Number.isFinite(o.y) && o.x >= 0 && o.y >= 0 && o.x < w && o.y < h);
  const byId = <T extends { id: number }>(l: T[]) => { const seen = new Set<number>(); return l.filter(o => Number.isInteger(o.id) && !seen.has(o.id) && !!seen.add(o.id)).sort((a, b) => a.id - b.id); };
  const list = <T extends { id: number }>(k: typeof LISTS[number]) => byId(fromRows<T>(lists[k], k)), named = <T extends { name: string }>(l: T[], or: string) => { for (const o of l) o.name = cleanName(o.name) || or; return l; };
  const must = (ok: boolean, what: string) => { if (!ok) throw new Error(`This save is damaged: ${what}.`); };
  must(r.ledger === undefined || LEDGER(r.ledger), 'the accounts cannot be read'); must(r.history === undefined || HISTORY(r.history), 'the accounts of past months cannot be read');
  must(whole(0, 1e9)(r.tick ?? 0) && whole(1, 2e9)(r.nextId ?? 1), 'its calendar cannot be read'); must([r.money ?? 0, r.loan ?? 0, r.loanLimit ?? 0].every(within()), 'the accounts cannot be read');
  for (const [k, ok] of Object.entries(EXTRAS)) if (k in r && !ok((r as Record<string, unknown>)[k])) delete (r as Record<string, unknown>)[k];
  if (known && !r.terms && !r.letters && own(FIRST_EDITION, known.id)) r.terms = FIRST_EDITION[known.id];
  if (before) r.terms = { ...(r.terms ?? { months: before.months, targets: before.goals.map(g => g.target) }), old: true };
  const scenario = known ? (r.design?known:asAgreed(known, r.terms)) : SANDBOX;
  if (r.ruins) r.ruins = r.ruins.map(q => ({ ...q, exhibit: { ...q.exhibit, name: modernName(cleanName(q.exhibit.name)) || 'Exhibit 1', tiles: unspan(q.exhibit.tiles, n) } })).filter(q => q.exhibit.tiles.length > 0);
  // Fallen sections are kept by number as well, so they go through the names they were saved with.
  const fences = strings(ids.barrier), today = (n: number) => (fences.length ? BARRIER_IDS.indexOf(fences[n - 1] as typeof BARRIER_IDS[number]) + 1 : n);
  if (r.fallen) r.fallen = r.fallen.map(f => ({ ...f, barrier: today(f.barrier) })).filter(f => f.barrier > 0 && f.edge < e && !world.barrier[f.edge]);
  const done = strings(r.research?.done).filter(x => RESEARCH.some(d => d.id === x)), open = (x: unknown): x is string => RESEARCH.some(d => d.id === x) && !done.includes(x as string);
  const state: GameState = {
    ...(r as GameState),
    version: 1, scenario: scenario.id, zooName: (typeof r.zooName === 'string' && cleanName(r.zooName)) || 'The zoo',
    rng: num(r.rng, 1) >>> 0, seed: num(r.seed, 1, 0, 2 ** 32), nextId: Math.floor(num(r.nextId, 1, 1)), tick: Math.floor(num(r.tick, 0, 0)),
    startMonth: Math.floor(num(r.startMonth, 3, 0, 11)), startYear: yearOne(Math.floor(num(r.startYear, START_YEAR, 1, 2100))),
    climate: r.climate && ['temperate', 'continental', 'arid', 'tropical', 'coastal'].includes(r.climate) ? r.climate : 'temperate', world,
    props: placed(list<GameState['props'][number]>('props')).filter(p => own(PROPS, p.def)),
    buildings: list<GameState['buildings'][number]>('buildings').filter(b => { if (!own(BUILDINGS, b.def) || ![0, 1, 2, 3].includes(b.rot) || !Number.isInteger(b.x) || !Number.isInteger(b.y)) return false; const [fw, fd] = footprint(BUILDINGS[b.def], b.rot); return b.x >= 0 && b.y >= 0 && b.x + fw <= w && b.y + fd <= h; }),
    exhibits: named(list<Exhibit>('exhibits'), 'Exhibit 1').map(x => shapedExhibit({ ...x, name: modernName(x.name), tiles: unspan(Array.isArray(x.tiles) ? x.tiles : [], n) })).filter(x => x.tiles.length > 0),
    animals: named(placed(list<GameState['animals'][number]>('animals')), 'Nameless').filter(a => own(SPECIES, a.species)).map(shaped),
    guests: named(placed(list<GameState['guests'][number]>('guests')), 'Guests').map(shapedGroup), staff: named(placed(list<GameState['staff'][number]>('staff')), 'Staff'), messages: list<GameState['messages'][number]>('messages'),
    entrance: { x: Math.floor(num(r.entrance?.x, w >> 1, 0, w - 1)), y: Math.floor(num(r.entrance?.y, h - 3, 0, h - 1)) },
    money: num(r.money, 0), loan: num(r.loan, 0, 0), loanLimit: num(r.loanLimit, 10000, 0), admission: num(r.admission, 1.25, 0, 20), marketing: Math.floor(num(r.marketing, 0, 0, 3)) as 0,
    ledger: r.ledger ?? {}, history: Array.isArray(r.history) ? r.history : [],
    research: { done, active: open(r.research?.active) ? r.research!.active : null, progress: num(r.research?.progress, 0, 0), budget: Math.floor(num(r.research?.budget, 0, 0, 3)) as 0, queue: strings(r.research?.queue).filter(open) },
    fossils: Object.fromEntries(Object.entries(r.fossils ?? {}).filter(([k, v]) => own(SPECIES, k) && within(0, 100)(v))),
    expeditions: (Array.isArray(r.expeditions) ? r.expeditions : []).filter(x => EXPEDITION(x) && DIGS.some(d => d.id === x.site)).slice(0, 100),
    rating: num(r.rating, 0, 0, 100), ratingParts: mend({ welfare: 0, variety: 0, guests: 0, grounds: 0, mission: 0 }, r.ratingParts), conservation: num(r.conservation, 0, 0, 1e9),
    counters: mend({ explorerBadges: 0, guestsTotal: 0, guestsThisMonth: 0, guestsLastMonth: 0, births: 0, deaths: 0, escapes: 0, transfers: 0, donations: 0 }, r.counters),
    goalsDone: scenario.goals.map((_, i) => !!r.goalsDone?.[i]), outcome: r.outcome && ['playing', 'won', 'lost', 'continued'].includes(r.outcome) ? r.outcome : 'playing',
    sandbox: known ? !!r.sandbox : true, freeBuild: !!r.freeBuild, books: ledgers(r.books), letters: mail(r.letters), awards: prizes(r.awards),
  };
  if(state.planning===true && state.design && !state.tick) {
    state.freeBuild=true;
    delete state.openingPlan;
  } else delete state.planning;
  // The enclosed start is parsed by loadSim only when the player chooses
  // to edit it. A plan cannot itself have another copy inside it.
  if(!state.design || typeof state.openingPlan!=='string')delete state.openingPlan;
  const camera=state.openingView;
  if(camera&&(!state.design||camera.x>state.world.w||camera.y>state.world.h))delete state.openingView;
  const tables=new Map<number,Set<number>>();
  for(const b of state.buildings)if(b.def==='cedar_terrace')tables.set(b.id,new Set());
  for (const g of state.guests){
    if(g.visit)g.visit=shapedVisit(g.visit);
    const v=g.visit,a=v?.aisle;
    const occupied=g.state==='use'&&g.goal.type==='building'&&tables.get(g.goal.id);
    if(occupied&&!v?.line){
      must(!!v&&whole(0,TABLE_X.length-1)(v.slot)&&!occupied.has(v.slot)&&v.seen.length<=1,'invalid terrace reservation');
      occupied.add(v!.slot);
    }
    if(a&&(!whole(1,1e12)(a.venue)||!whole(0,state.tick)(a.entered)||
       a.leaving!==undefined&&!whole(a.entered,state.tick)(a.leaving)||
       !Array.isArray(a.seats)||a.seats.length!==g.members.length||
       new Set(a.seats).size!==a.seats.length||!a.seats.every(whole(0,SHOW_SEATS.length-1))))v!.aisle = undefined;
    mendDay(v);
    if (v?.losses!==undefined && !validLosses(v.losses)) v.losses=undefined;
  }
  for(const p of state.staff)if(p.patrol){
    const {stops,reach,next}=p.patrol;
    must(p.role==='groundskeeper'&&next<stops.length&&PATROL_REACH.includes(reach)&&
      new Set(stops).size===stops.length&&stops.every(whole(0,n-1)),'invalid maintenance patrol');
  }
  for(const b of state.buildings) {
    if(b.feeding?.deck){
      must(b.def==='encounter','invalid browse deck');
      b.price=0;
    }
    if(b.inGuide!==undefined)must(b.inGuide===true&&(b.def==='encounter'||b.def==='show_stadium'),'invalid park guide listing');
    if(b.eventDelay!==undefined)must((b.def==='encounter'||b.def==='show_stadium')&&validDelay(b.eventDelay),'invalid calendar date');
    if(b.sticks!==undefined)must(b.def==='beaver_lodge'&&Number.isSafeInteger(b.sticks)&&b.sticks>=0,'invalid branch count');
    if(b.program!==undefined)must(b.def==='show_stadium'&&isProgram(b.program),'invalid marine show');
    if(b.show?.reserved!==undefined)must(b.def==='show_stadium'&&b.show.called===true&&whole(1,1e12)(b.show.reserved),'invalid regular show date');
    if(b.show?.bill!==undefined)must(b.def==='show_stadium'&&isProgram(b.show.bill),'invalid running order');
  }
  mendLooks(state.buildings); mendLines(state);
  must(validDistricts(state),'invalid linked district');
  for(const k of ['rangerPins','whaleSightings','predatorSightings','gliderRides'] as const){
    const n=r.counters?.[k];
    if(whole(1,1e12)(n))state.counters[k]=n;
  }
  const rides=r.counters?.rides??(state.transport??[]).reduce((sum,l)=>sum+l.riders,0);
  if(whole(1,1e12)(rides)) state.counters.rides=rides;
  if(state.design && r.counters?.birthsBySpecies){
    let left=state.counters.births;
    for(const id of SPECIES_IDS){
      const n=r.counters.birthsBySpecies[id];
      if(n!==undefined&&whole(1,left)(n)){
        (state.counters.birthsBySpecies??={})[id]=n;
        left-=n;
      }
    }
  }
  for (const l of [state.props, state.buildings, state.exhibits, state.animals, state.guests, state.staff, state.messages, state.expeditions, state.letters!, state.transport??[], state.trails??[]]) for (const o of l) if (o.id >= state.nextId) state.nextId = o.id + 1;
  let blocked:Set<number>|undefined;
  for(const e of state.exhibits){
    if(e.aviary){
      const r=e.aviary;
      if(e.tank||!galleryFits(world.w,world.h,e.tiles,r)||walkSize(world.w,r)<WALK_SHORT||
         walkSize(world.w,r)>WALK_LONG)e.aviary=undefined;
    }
    if(!e.gallery){if(e.viewPlan?.inside)removeGallery(e);continue;}
    blocked??=new Set([...state.props.map(p=>tileOf(world,p)),...state.buildings.flatMap(b=>buildingTiles(world,b))]);
    if(!e.tank||!galleryFits(world.w,world.h,e.tiles,e.gallery)||
      galleryTiles(world.w,e.gallery).some(t=>blocked!.has(t)||world.path[t]))removeGallery(e);
  }
  return { state, scenario, dated: num(r.startYear, 1) > 1900 };
}
