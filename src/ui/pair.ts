// Calm against seen: the two readings every yard is judged by, what holds the lower one back, and the drawing that sets them side by side.
import type { Animal, BarrierId, Exhibit, PropId, Sim, SpeciesDef } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, PROPS, PROP_IDS, SPECIES, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { edgeMid, hEdge, idx, inside, tx, ty, vEdge } from '../core/grid.ts';
import type { Category } from './app.ts';
import { api } from './simapi.ts';
import { h, Binds } from './dom.ts';
import { s } from './chart.ts';
import { outline } from './geom.ts';
import { REMEDY, headcount, speciesName, topComplaint } from './parts.ts';
import { cap, composureWord, inline, join, plural, viewWords, exposeWords } from './text.ts';

/** `seen` is null until somebody has stopped to look. */
export interface Pair { calm: number; seen: number | null }
/** Where a yard stops losing visitors to either reading: an animal at 75 is worth all of the sight of it, and a yard seen this well draws all it can. */
export const CALM_LINE = 75, SEEN_LINE = api.lookOf({} as Exhibit);
/** Under these a reading is what holds the yard back. */
const RATTLED = 65;

export const seenWord = (v: number | null) => v == null ? 'No visitors yet' : v >= SEEN_LINE * 1.5 ? 'Finely shown' : v >= SEEN_LINE ? 'Well seen' : v >= SEEN_LINE * 0.6 ? 'Glimpsed' : 'Hardly seen';
export const seenMark = (v: number) => v >= SEEN_LINE ? 'good' : v >= SEEN_LINE * 0.6 ? 'fair' : 'bad';
export const calmMark = (v: number) => v >= RATTLED ? 'good' : v >= 50 ? 'fair' : 'bad';

const residents = (sim: Sim, e: Exhibit): Animal[] => sim.d.animalsIn(e.id).filter(a => !a.escaped);
const mean = (a: readonly number[]) => a.reduce((n, v) => n + v, 0) / Math.max(1, a.length);
/** Null for a yard with nobody in it. */
export function readPair(sim: Sim, e: Exhibit): Pair | null { const l = residents(sim, e); return l.length ? { calm: mean(l.map(a => a.composure)), seen: e.look ?? null } : null; }

/* ------------------------------------------------------------------ where each yard has been lately */
const KEEP = 40, EVERY = TICKS_PER_DAY;
/** Days that a yard is judged by. Over a week the luck of who came by still swings calm by some eight points,
 *  and a sound yard gets a false alarm in one month out of six. It also takes fifteen parties or so to change how a yard is talked about. */
const FORTNIGHT = 14;
/** Days after a change that do not count, because they are still getting over whatever it was that needed changing. A yard is judged again once there is a fortnight beyond them. */
const OVER_IT = 5;
/** How far past its line a reading has to come before the talk changes, so that a yard on the line is not told one thing on Monday and another on Friday. */
const SLACK = 4;
type Low = 'calm' | 'seen' | null;
/** One day's reading. `built` stands for what was there that day, and `low` is the reading the yard was judged short on. */
export interface Day extends Pair { built?: number; low?: Low }
interface Log { at: number; yards: Map<number, Day[]> }
const logs = new WeakMap<Sim, Log>();
/** Take a reading of every yard once a day. Called at each refresh of the panels. */
export function notePairs(sim: Sim) {
  let l = logs.get(sim); if (!l) logs.set(sim, l = { at: -Infinity, yards: new Map() }); if (sim.state.tick - l.at < EVERY) return; l.at = sim.state.tick;
  const now = new Map<number, Day[]>(); for (const e of sim.state.exhibits) { const p = readPair(sim, e); if (!p) continue; const d: Day = { ...p, built: groundOf(sim, e) }, days = [...(l.yards.get(e.id) ?? []), d].slice(-KEEP); d.low = judge(days).low; now.set(e.id, days); } l.yards = now;
}
export const trailOf = (sim: Sim, id: number): readonly Day[] => logs.get(sim)?.yards.get(id) ?? [];
/** A yard is judged by its last two weeks, and by no more of them than have passed since anything changed there. */
function judge(days: readonly Day[]): { low: Low; calm: number; seen: number | null; fresh: boolean } {
  const { built } = days[days.length - 1]; let n = 1; while (n < days.length && days[days.length - 1 - n].built === built) n++; const was = n > 1 && (n === days.length || n > FORTNIGHT + OVER_IT) ? days[days.length - 2].low : null;
  const late = days.slice(-Math.min(n < days.length ? Math.max(1, n - OVER_IT) : n, FORTNIGHT)), looks = late.flatMap(p => p.seen ?? []), calm = mean(late.map(p => p.calm)), seen = looks.length ? mean(looks) : null;
  return { calm, seen, fresh: n < days.length && n < FORTNIGHT + OVER_IT, low: calm < RATTLED + (was === 'calm' ? SLACK : 0) ? 'calm' : seen != null && seen < SEEN_LINE + (was === 'seen' ? SLACK : 0) ? 'seen' : null };
}
/** A number that changes when anything does that bears on the yard: walks, fences, cover, buildings, or how many live there. */
function groundOf(sim: Sim, e: Exhibit): number {
  const w = sim.state.world, { x0, x1, y0, y1 } = extent(sim, e), far = REACH + 1; let n = 0x811c9dc5; const mix = (v: number) => { n = Math.imul(n ^ v, 0x01000193); n ^= n >>> 15; };
  for (let y = Math.max(0, y0 - far); y <= Math.min(w.h - 1, y1 + far); y++) for (let x = Math.max(0, x0 - far); x <= Math.min(w.w - 1, x1 + far); x++) { const t = idx(w, x, y); mix((w.path[t] ? 1 : 0) | (Math.round(sim.d.cover[t] * 50) << 1)); mix(sim.d.buildingAt[t]); mix(w.barrier[hEdge(w, x, y)] | (w.barrier[vEdge(w, x, y)] << 8)); }
  mix(residents(sim, e).length); return n;
}

/* ------------------------------------------------------------------ the lie of the land */
type Side = 'north' | 'east' | 'south' | 'west';
const ACROSS: Record<Side, Side> = { north: 'south', south: 'north', east: 'west', west: 'east' }, OUT: Record<Side, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
const REACH = 2;                                             // clear tiles between a walk and the fence, at most, for people to stop and look
const GLIMPSE = 0.3;                                         // a fence that lets through less than this is a wall
/** What the ground says about a yard, whoever happens to be standing there now. Distances in tiles. */
export interface Lie {
  flight: number;
  sides: { side: Side; tiles: number; gap: number; room: boolean; shared: boolean }[];   // walks beside it that visitors can get to and see in from, longest first. tiles, gap: how long the nearest of it is, and clear tiles to the fence. room: it could lie one farther out. shared: people need it to get somewhere else, or to see something else
  walled: Side | null;                                       // a walk beside it with a fence nobody sees through
  refuge: number;                                            // share of the yard the crowd does not reach, 0..1
  screen: number; front: number;                             // cover at the far end of it, and over the half nearest the walks, 0..1
  spots: number; blinds: number;                             // places to stand with a view of it, and viewing blinds beside it
  view: number; planting: number;                            // from those: what the fence lets through, and what planting takes away
  fence: BarrierId | null;                                   // what most of them look through
}
const lies = new WeakMap<Sim, Map<number, { key: string; lie: Lie }>>();
export function lieOf(sim: Sim, e: Exhibit): Lie {
  const flight = Math.max(1, ...residents(sim, e).map(a => api.flightOf(a))), v = sim.d.versions, key = [v.terrain, v.paths, v.barriers, v.props, v.buildings, v.exhibits, Math.round(flight * 2)].join();
  let all = lies.get(sim); if (!all) lies.set(sim, all = new Map()); const hit = all.get(e.id); if (hit?.key === key) return hit.lie;
  const lie = survey(sim, e, flight); all.set(e.id, { key, lie }); return lie;
}
const extent = (sim: Sim, e: Exhibit) => { const w = sim.state.world, xs = e.tiles.map(t => tx(w, t)), ys = e.tiles.map(t => ty(w, t)); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
/** Could a walk be laid on this tile? */
const clearFor = (sim: Sim, x: number, y: number) => { const w = sim.state.world; if (!inside(w, x, y)) return false; const t = idx(w, x, y); return !!w.path[t] || (!sim.d.exhibitAt[t] && !sim.d.buildingAt[t] && !TERRAIN[TERRAIN_IDS[w.terrain[t]]].water); };
function survey(sim: Sim, e: Exhibit, flight: number): Lie {
  const w = sim.state.world, { x0, x1, y0, y1 } = extent(sim, e), reach = Math.max(REACH + 1, Math.ceil(flight)), gate = sim.state.entrance;
  interface Row { tiles: number; gap: number; near: number; free: number; at: number; seen: number; other: number }
  const rows = new Map<Side, Row>(), walks: { x: number; y: number }[] = [];
  for (let y = Math.max(0, y0 - reach); y <= Math.min(w.h - 1, y1 + reach); y++) for (let x = Math.max(0, x0 - reach); x <= Math.min(w.w - 1, x1 + reach); x++) {
    const t = idx(w, x, y); if (!w.path[t] || !api.connected(sim, t)) continue; walks.push({ x: x + 0.5, y: y + 0.5 });
    const over = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, down = y < y0 ? y0 - y : y > y1 ? y - y1 : 0; if (over && down) continue;
    const side: Side = down ? (y < y0 ? 'north' : 'south') : x < x0 ? 'west' : 'east', gap = over + down - 1, [ox, oy] = OUT[side]; if (gap < 0 || gap > REACH) continue;
    const r = rows.get(side) ?? { tiles: 0, gap: 9, near: Infinity, free: 0, at: 0, seen: 0, other: 0 }; rows.set(side, r); r.tiles++; r.near = Math.min(r.near, Math.hypot(x - gate.x, y - gate.y));
    if (gap < r.gap) { r.gap = gap; r.at = r.free = 0; } if (gap === r.gap) { r.at++; if (gap < REACH && clearFor(sim, x + ox, y + oy)) r.free++; }
    api.cast(sim, x + 0.5, y + 0.5, x + 0.5 - ox * (gap + 1), y + 0.5 - oy * (gap + 1)); if (api.line.view >= GLIMPSE) r.seen++;
    for (let d = 1; d <= REACH + 1; d++) { const px = x + ox * d, py = y + oy * d; if (inside(w, px, py) && (sim.d.exhibitAt[idx(w, px, py)] || sim.d.buildingAt[idx(w, px, py)])) { r.other++; break; } }
  }
  /** Path tiles that nobody could get to any more without the walk on this side. */
  const lost = (side: Side) => {
    const gone = (t: number) => { const x = tx(w, t), y = ty(w, t); return side === 'north' || side === 'south' ? x >= x0 && x <= x1 && (side === 'north' ? y < y0 && y >= y0 - REACH - 1 : y > y1 && y <= y1 + REACH + 1) : y >= y0 && y <= y1 && (side === 'west' ? x < x0 && x >= x0 - REACH - 1 : x > x1 && x <= x1 + REACH + 1); };
    const from = idx(w, gate.x, gate.y), seen = new Set([from]), todo = [from]; while (todo.length) { const t = todo.pop()!; for (const q of [t % w.w ? t - 1 : -1, (t + 1) % w.w ? t + 1 : -1, t - w.w, t + w.w]) if (w.path[q] && !seen.has(q) && !gone(q)) { seen.add(q); todo.push(q); } }
    let n = 0; for (let t = 0; t < w.path.length; t++) if (w.path[t] && !seen.has(t) && !gone(t) && api.connected(sim, t)) n++; return n;
  };
  const open = [...rows].filter(([, r]) => r.seen > 1 && r.seen * 2 >= r.tiles), far = (t: number) => Math.min(...walks.map(p => Math.hypot(p.x - tx(w, t) - 0.5, p.y - ty(w, t) - 0.5)));
  const quiet = e.tiles.filter(t => { const x = tx(w, t) + 0.5, y = ty(w, t) + 0.5, here = sim.d.cover[t]; return walks.every(p => { const d = Math.hypot(p.x - x, p.y - y); if (d >= flight) return true; api.cast(sim, p.x, p.y, x, y); return (1 - (d / flight) ** 1.5) * api.line.expose * (1 - 0.85 * Math.min(1, here + api.line.planting)) < 0.2; }); }).length;
  const spots = api.viewSpotInfo(sim, e.id).filter(p => api.connected(sim, p.tile)), rim = outline(w, e.tiles).filter(k => w.barrier[k]).map(k => ({ ...edgeMid(w, k), id: BARRIER_IDS[w.barrier[k] - 1] })), votes = new Map<BarrierId, number>();
  let view = 0, planting = 0, n = 0;
  for (const p of spots.slice(0, 6)) {
    const near = rim.reduce((a, b) => (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (a.x - p.x) ** 2 + (a.y - p.y) ** 2 ? b : a, rim[0]); if (near) votes.set(near.id, (votes.get(near.id) ?? 0) + 1);
    for (const t of e.tiles) { const x = tx(w, t) + 0.5, y = ty(w, t) + 0.5; if (Math.hypot(p.x - x, p.y - y) > 5) continue; api.cast(sim, p.x, p.y, x, y); view += api.line.view; planting += api.line.planting; n++; }
  }
  const deep = walks.length ? e.tiles.map(t => ({ c: sim.d.cover[t], d: far(t) })).sort((a, b) => b.d - a.d).map(p => p.c) : [];
  return {
    flight, sides: open.map(([side, r]) => ({ side, tiles: r.at, gap: r.gap, near: r.near, room: r.gap < REACH && r.free >= r.at * 0.75, shared: r.other * 3 >= r.tiles || (rows.size > 1 && lost(side) > 4) })).sort((a, b) => b.tiles - a.tiles || a.near - b.near).map(({ near: _, ...r }) => r), walled: [...rows].filter(([, r]) => r.tiles > 1 && !r.seen).sort((a, b) => b[1].tiles - a[1].tiles)[0]?.[0] ?? null,
    refuge: quiet / Math.max(1, e.tiles.length), screen: mean(deep.slice(0, Math.ceil(deep.length / 6))), front: mean(deep.slice(deep.length >> 1)), spots: spots.length, blinds: sim.state.buildings.filter(b => b.def === 'viewing_blind' && b.x > x0 - 6 && b.x < x1 + 5 && b.y > y0 - 6 && b.y < y1 + 5).length,
    view: n ? view / n : 0, planting: n ? planting / n : 0, fence: [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
  };
}
/** How calm the ground would leave an animal with a party of three at the worst places to have one, 0..100: as things are, or with another fence along the walk, or the walk so many tiles farther out. A rough guide, good for telling one plan from another. */
const hushed = new WeakMap<Lie, Map<string, number>>();
function hush(sim: Sim, e: Exhibit, lie: Lie, fence?: BarrierId, out = 0): number {
  let m = hushed.get(lie); if (!m) hushed.set(lie, m = new Map()); const key = `${fence}${out}`; let v = m.get(key); if (v == null) m.set(key, v = soundOut(sim, e, lie.flight, fence, out)); return v;
}
function soundOut(sim: Sim, e: Exhibit, flight: number, fence: BarrierId | undefined, out: number): number {
  const w = sim.state.world, { x0, x1, y0, y1 } = extent(sim, e), from: number[] = [];
  for (let y = Math.max(0, y0 - REACH - 1); y <= Math.min(w.h - 1, y1 + REACH + 1); y++) for (let x = Math.max(0, x0 - REACH - 1); x <= Math.min(w.w - 1, x1 + REACH + 1); x++) {
    const t = idx(w, x, y); if (!w.path[t] || !api.connected(sim, t) || ((x < x0 || x > x1) && (y < y0 || y > y1))) continue; const dx = x < x0 ? -1 : x > x1 ? 1 : 0, dy = y < y0 ? -1 : y > y1 ? 1 : 0; if (!dx && !dy) continue;
    from.push(100 - mean(e.tiles.map(q => { const ax = tx(w, q) + 0.5, ay = ty(w, q) + 0.5, d = Math.hypot(x + 0.5 + dx * out - ax, y + 0.5 + dy * out - ay); if (d >= Math.min(flight, 7)) return 0; api.cast(sim, x + 0.5, y + 0.5, ax, ay); return 100 * (1 - Math.exp(-0.6 * (2.16 * (1 - (d / flight) ** 1.5) * (fence ? BARRIERS[fence].expose : api.line.expose) * (1 - 0.85 * Math.min(1, sim.d.cover[q] + api.line.planting))) ** 0.6)); })));
  }
  return from.length ? mean(from.sort((a, b) => a - b).slice(0, Math.ceil(from.length / 3))) : 100;
}

/* ------------------------------------------------------------------ the verdict */
/** Which reading falls short, the reason in a sentence, and one thing to do about it. `cat` and `item` say where in the catalog it is. */
export interface Verdict { short: Low; why: string; tip: string; cat?: Category; item?: string }
type Say = Omit<Verdict, 'short'>;
/* Every tip below was tried on the ground: the same yard run on with it and without it (test/ui-advice.test.ts). What came of that, in points of calm and seen:
 * the walk a tile farther out +10 to +20 calm, and for a shy animal more to see as well; a tile closer 5 to 20 calm lost, and for a shy animal less to see;
 * a dry moat or glass for mesh +10 to +15 seen; two more animals +5 to +20 seen; a second side to stand on 5 to 20 calm lost; cover at the far end +10 calm where they are
 * pressed; plants at the rail 5 to 15 seen lost and no more than 3 calm won in most yards. A shelter by the walk cost both. Toys, more path and overlook decks came out as often down as up. Nobody is told to do any of those. */

const holding = (sim: Sim, kinds: SpeciesDef[]) => BARRIER_IDS.filter(id => { const d = BARRIERS[id]; return !d.tank && sim.unlocked(d) && !sim.scenario.noBarriers?.includes(id) && holds(id, kinds); });
const holds = (id: BarrierId, kinds: SpeciesDef[]) => { const d = BARRIERS[id]; return kinds.every(k => d.height >= k.jump && d.strength >= k.force && !(k.climbs && d.climbable && d.height < 4)); };
/** The thickest cover for sale that belongs with the species. Whatever fits four to a tile comes first. */
function thicket(sim: Sim, k: SpeciesDef): PropId | null {
  const worth = (id: PropId) => { const d = PROPS[id]; return d.cover * (d.size === 1 ? 1 : 0.5) - d.cost / 400; };
  return PROP_IDS.filter(id => { const d = PROPS[id]; return sim.unlocked(d) && d.cover >= 0.3 && d.biomes.includes(k.biome) && (d.needs ?? 'land') === (k.water === 'aquatic' ? 'tank' : 'land'); }).sort((a, b) => worth(b) - worth(a))[0] ?? null;
}
/** What to close a side off with, where the walk has to stay. */
const wall = (sim: Sim, kinds: SpeciesDef[]) => (['hedge', 'stockade', 'stone_wall'] as const).find(id => holding(sim, kinds).includes(id));
/** The walks that crowd a yard from more than one side: any there are when they stand on three, and on two the ones close enough to count. */
const extra = (lie: Lie) => lie.sides.slice(1).filter(x => lie.sides.length > 2 || (x.gap < REACH && lie.sides[0].gap < REACH));
/** One side to be seen from. The other walks go, which does more than a hedge along them and costs nothing. */
function oneSide(sim: Sim, e: Exhibit, lie: Lie, kinds: SpeciesDef[], it: string): Say {
  const keep = lie.sides[0], rest = extra(lie), off = join(rest.map(x => x.side)), many = rest.length > 1, id = e.tank || !rest.some(x => x.shared) ? undefined : wall(sim, kinds), again = !keep.gap && keep.room;
  const why = `Visitors stand on ${['two', 'three', 'all four'][lie.sides.length - 2]} sides, so there is no back to turn to. A frightened animal hides, so people miss ${it} too.`;
  return id ? { why, tip: `Keep people to the ${keep.side} side. Close off the ${off} side${many ? 's' : ''} with ${BARRIERS[id].name.toLowerCase()}.`, cat: 'barriers', item: 'b:' + id }
    : { why, tip: `Take up the ${off} walk${many ? 's' : ''}${again ? `, and lay the ${keep.side} one again one tile farther out` : ` and leave people the ${keep.side} one`}.`, cat: 'clear', item: 'c:paths' };
}
const farther = (side: Side) => `Take up the ${side} walk and lay it again one tile farther out.`;
/** Room for more of a kind that lives there, and how many. */
function company(sim: Sim, e: Exhibit, l: Animal[], kinds: SpeciesDef[]): { k: SpeciesDef; n: number; have: number; short: boolean } | null {
  for (const k of kinds) {
    const have = l.filter(a => a.species === k.id).length; if (have >= k.groupMax || !sim.canBuy(k.id).ok) continue; const short = have < k.groupMin, most = Math.min(k.groupMax - have, short ? k.groupMin - have : k.groupMin > 1 ? 2 : 1);
    for (let n = most; n > 0; n--) if ((api.forecast(sim, e.id, k.id, n).parts.find(p => p.key === 'space')?.score ?? 100) >= 75) return { k, n, have, short };
  }
  return null;
}

/** `recent` is the yard's trail: a yard is judged by its last two weeks, so the advice does not come and go with every party. */
export function verdict(sim: Sim, e: Exhibit, recent: readonly Day[] = []): Verdict | null {
  const now = readPair(sim, e); if (!now) return null;
  const l = residents(sim, e), kinds = headcount(l).map(k => SPECIES[k.species]), main = kinds[0], lie = lieOf(sim, e), who = kinds.length > 1 ? 'the animals' : `the ${inline(speciesName(main.id, l.length))}`, last = recent[recent.length - 1];
  const j = judge(recent.length ? recent : [now]), fresh = j.fresh || (last?.built != null && last.built !== groundOf(sim, e)), low = last?.low !== undefined ? last.low : j.low;
  if (!lie.spots && lie.walled) { const c = clearer(sim, e, lie, kinds, j.calm); return { short: c.cat ? 'seen' : null, why: 'Nobody can see over that fence.', ...c }; }
  if (!lie.spots) return { short: 'seen', why: 'No walk leads to a place to see them from.', tip: 'Lay a path along one side of the yard, a tile out from the fence.', cat: 'paths' };
  if (low && fresh) return { short: low, why: low === 'calm' ? 'Something has changed here lately, and they are not over it yet.' : 'Something has changed here lately, and word has yet to get around.', tip: 'Give it two or three weeks before you change anything more.' };
  const say = low === 'calm' ? pressed(sim, e, lie, main, kinds, l, who) : low === 'seen' ? hidden(sim, e, lie, kinds, who, l, j) : null; if (say?.cat) return { short: low, ...say };
  if (j.seen == null) return { short: null, why: 'Nobody has stopped to look yet, so there is only half a reading.', tip: 'Give it a few days with the gate open.' };
  const worst = l.map(a => topComplaint(api.suitability(sim, a))).filter(c => !!c).sort((a, b) => (100 - b.score) * b.weight - (100 - a.score) * a.weight)[0], more = company(sim, e, l, kinds), good = say ? 'They have all the peace this yard can give them, and people see what there is to see.' : 'Calm, and well seen.';
  if (e.quality < 70 && worst) return { short: null, why: `${good} The first complaint is ${worst.label.toLowerCase()}.`, tip: worst.advice.replace(/^Nothing here blocks the view from the \w+\. /, '') + placed(worst, lie.sides[0]?.side), cat: REMEDY[worst.key] };
  if (say) return { short: null, ...say };
  if (more?.short) return { short: null, why: 'Calm, and well seen, but it is a short herd.', tip: `${cap(plural(more.n, 'more ' + inline(more.k.name), 'more ' + inline(more.k.plural)))} would draw a bigger crowd.`, cat: 'animals', item: 'a:' + more.k.id };
  return { short: null, why: 'Calm, and well seen. That is the whole job.', tip: 'Leave this one alone and spend on the next.' };
}
/** Where to put what a complaint asks for, so that it does not stand in the view. */
const placed = (c: { key: string; advice: string }, side?: Side) => !side || !/^(Add|Build|Put up|Plant|Nothing)/.test(c.advice) ? '' : c.key === 'foliage' ? ` Leave the ${side} side open.` : c.key === 'shelter' || c.key === 'climate' ? ` Put it in a corner away from the ${side} walk, where it blocks nothing.` : '';
/** What to do for animals that never get over the crowd. Distance first, because it costs nothing in what people see. */
function pressed(sim: Sim, e: Exhibit, lie: Lie, main: SpeciesDef, kinds: SpeciesDef[], l: Animal[], who: string): Say {
  const it = l.length === 1 ? 'it' : 'them', close = [...lie.sides].sort((a, b) => a.gap - b.gap || b.tiles - a.tiles).find(x => x.room), tiles = plural(Math.max(1, Math.round(lie.flight)), 'tile'), side = lie.sides[0]?.side ?? lie.walled, away = side && ACROSS[side], cover = thicket(sim, main);
  const also = extra(lie); if (also.length && (also.length > 1 || !also[0].shared || !close)) return oneSide(sim, e, lie, kinds, it);
  if (close) return { why: `The ${close.side} walk runs ${close.gap ? 'a tile from' : 'right along'} the fence, well inside a flight distance of ${tiles}. A frightened animal hides, so people miss ${it} too.`, tip: farther(close.side), cat: 'clear', item: 'c:paths' };
  if (lie.screen < 0.55 && cover) return { why: `Flight distance is ${tiles}, and there is nowhere at the back to get out of sight.`, tip: `Plant ${PROPS[cover].name.toLowerCase()} thick ${away ? `along the ${away} fence, where nobody stands` : 'in one corner'}.`, cat: 'plants', item: 'r:' + cover };
  const softer = lie.fence && !e.tank ? holding(sim, kinds).filter(id => BARRIERS[id].view >= 0.6 && BARRIERS[id].expose <= BARRIERS[lie.fence!].expose - 0.25).sort((a, b) => BARRIERS[a].expose - BARRIERS[b].expose)[0] : undefined;
  if (softer) return { why: `The crowd stands back, and the ${BARRIERS[lie.fence!].name.toLowerCase()} still lets most of it through.`, tip: `Put ${BARRIERS[softer].name.toLowerCase()} along the walk: ${exposeWords(BARRIERS[softer].expose)}.`, cat: 'barriers', item: 'b:' + softer };
  if (wantsBlind(sim, lie)) return blind(`Big parties still unsettle ${it}.`);
  return { why: `${cap(who)} ${l.length === 1 ? 'has' : 'have'} distance, cover and one side to watch. Some weeks the crowd is still too much for ${it}.`, tip: 'That is how shy they are. Leave this one be and spend on the next.' };
}
const wantsBlind = (sim: Sim, lie: Lie) => sim.unlocked(BUILDINGS.viewing_blind) && lie.blinds < 2;
const blind = (why: string): Say => ({ why, tip: 'Stand a viewing blind by the walk. People inside it might as well not be there.', cat: 'buildings', item: 'u:viewing_blind' });
/** A fence to look through: the view, less half of what comes back the other way, less the price. */
const value = (id: BarrierId) => { const d = BARRIERS[id]; return d.view - d.expose / 2 - d.cost / 100; };
/** Open the side people stand on, if the animals can bear it, with the walk farther out if that is what it takes. `calm` is how they are behind the fence they have. */
function clearer(sim: Sim, e: Exhibit, lie: Lie, kinds: SpeciesDef[], calm: number): Omit<Say, 'why'> {
  const now = hush(sim, e, lie), bears = (id: BarrierId, out: number) => calm + 0.85 * (hush(sim, e, lie, id, out) - now) + 6 * out >= RATTLED + 6, room = !lie.sides[0] || lie.sides[0].room;
  const can = e.tank ? [] : holding(sim, kinds).filter(id => BARRIERS[id].view >= 0.55).sort((a, b) => value(b) - value(a)), put = can.find(id => bears(id, 0) || (room && bears(id, 1))); if (!put) return { tip: 'They are at ease behind it, and nothing on the market would show them without a fright. Spend on the next yard.' };
  return { tip: `Put ${BARRIERS[put].name.toLowerCase()} along the walk${bears(put, 0) ? ' and keep the rest as it is' : ', and lay the walk one tile farther out'}.`, cat: 'barriers', item: 'b:' + put };
}
/** What to do for animals that are calm and hardly seen. Nothing here costs more calm than the yard can spare. */
function hidden(sim: Sim, e: Exhibit, lie: Lie, kinds: SpeciesDef[], who: string, l: Animal[], now: { calm: number; seen: number | null }): Say {
  const w = sim.state.world, one = l.length === 1, keep = one ? 'keeps' : 'keep', cover = mean(l.map(a => { const x = Math.floor(a.x), y = Math.floor(a.y); return inside(w, x, y) ? sim.d.cover[idx(w, x, y)] : 0; })), fence = lie.fence && BARRIERS[lie.fence], near = lie.sides[0], more = company(sim, e, l, kinds), herd = (m: NonNullable<typeof more>): Say => ({ why: `${cap(who)} ${one ? 'is' : 'are'} easy to miss in ${plural(e.tiles.length, 'tile')} of yard.`, tip: `Bring in ${m.k.groupMin === 1 && m.n === 1 ? 'another' : ['one', 'two', 'three', 'four', 'five', 'six'][m.n - 1] ?? m.n} ${m.k.groupMin === 1 && m.n === 1 ? '' : 'more '}${inline(m.n === 1 ? m.k.name : m.k.plural)}. There is room, and wherever people stop there will be one to look at.`, cat: 'animals', item: 'a:' + m.k.id });
  if (lie.walled && !lie.sides.length) return { why: `Nobody can see over the fence on the ${lie.walled} side, and that is where the walk is.`, ...clearer(sim, e, lie, kinds, now.calm) };
  if (fence && lie.view < 0.55) return { why: `People are looking at ${fence.name.toLowerCase()}. There is ${viewWords(lie.view)}.`, ...clearer(sim, e, lie, kinds, now.calm) };
  if (more?.short) return herd(more);
  if (lie.planting > 0.3 || (cover > 0.45 && lie.front > 0.25)) return near && !near.gap && near.room ? { why: 'The planting by the walk stands between people and the animals.', tip: `Lay the ${near.side} walk one tile farther out and thin the planting along it. Distance keeps them calm and hides nothing.`, cat: 'clear', item: 'c:paths' } : { why: cover > 0.45 ? `${cap(who)} ${keep} to thick planting, and people see leaves.` : 'The planting by the walk stands between people and the animals.', tip: 'Thin it on the side people stand, and leave it thick at the far side.', cat: 'clear', item: 'c:props' };
  if (now.calm < 80 && extra(lie).some(x => !x.shared)) return oneSide(sim, e, lie, kinds, one ? 'it' : 'them');
  if (now.calm < 72 && near?.room && !near.gap && e.tiles.length / near.tiles < lie.flight) return { why: `${cap(who)} ${keep} out of sight because the walk is so close. ${one ? 'It shows itself' : 'They show themselves'} when there is room.`, tip: farther(near.side), cat: 'clear', item: 'c:paths' };
  if (more) return herd(more);
  const trench = (['moat', 'glass_wall'] as const).filter(id => holds(id, kinds) && !sim.scenario.noBarriers?.includes(id)), can = holding(sim, kinds), dig = trench.find(id => can.includes(id)), open = fence && !e.tank && fence.expose >= 0.7;
  if (open && fence.view < 0.9 && dig) return { why: `${cap(who)} ${keep} back from the ${fence.name.toLowerCase()}, and people look through it at the rest.`, tip: `Put ${BARRIERS[dig].name.toLowerCase()} along the walk: ${viewWords(BARRIERS[dig].view)}, and ${exposeWords(BARRIERS[dig].expose)}.`, cat: 'barriers', item: 'b:' + dig };
  if (wantsBlind(sim, lie)) return blind(`${cap(who)} ${keep} well back from the walk.`);
  return { why: (now.seen ?? 0) >= SEEN_LINE * 0.6 ? `${cap(who)} ${one ? 'has its' : 'have their'} distance, and people get a fair look. That is a good bargain with an animal like this.` : `${cap(who)} ${one ? 'has its' : 'have their'} distance. People will see ${one ? 'it' : 'them'} now and then, and that is how shy animals are.`,
    tip: open && fence.view < 0.9 && trench.length && !dig ? `Leave this one alone and spend on the next. ${BARRIERS[trench[0]].name} would show more of ${one ? 'it' : 'them'}, once research has it.` : 'Leave this one alone and spend on the next.' };
}
export const pairLine = (p: Pair) => `Calm ${Math.round(p.calm)}, ${p.seen == null ? 'not yet seen' : `seen ${Math.round(p.seen)}`}`;

/* ------------------------------------------------------------------ the drawing */
/* A tile of model ground, seen the way the zoo is seen. Calm climbs the left edge from the near corner, seen climbs the right edge. A thicket
 * stands in the corner where animals are calm and nobody sees them, a crowd at a rail in the corner where they are seen and frightened.
 * The far corner is both at once, and the yellow ground in front of it is where a yard loses nothing. */
const X = 150, Y = 146, U = 124, V = 62, THICK = 9;
const on = (calm: number, seen: number) => ({ x: X + ((seen - calm) / 100) * U, y: Y - ((seen + calm) / 100) * V });
const pts = (...a: [number, number][]) => a.map(([c, z]) => { const p = on(c, z); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(' ');
const tree = (c: number, z: number, k: number, cls: string) => { const p = on(c, z); return s('path', { d: `M${p.x} ${p.y - 25 * k}l${8.5 * k} ${20 * k}h${-17 * k}zM${p.x - 1.2} ${p.y - 5 * k}h2.400v${5 * k}h-2.400z`, class: cls }); };
const visitor = (c: number, z: number, cls: string) => { const p = on(c, z); return s('path', { d: `M${p.x - 3.6} ${p.y}l1.500-10h4.200l1.500 10zM${p.x} ${p.y - 17}a2.700 2.700 0 1 1-.01 0z`, class: cls }); };
export interface Pin { id: number; pair: Pair; tag?: string }

/** The tile with a pin for every yard asked for, and a trail behind the first when there is one. A yard nobody has looked at yet is a line across
 *  the tile: as calm as that, and seen anything from not at all to perfectly. */
export function dial(b: Binds, pins: () => Pin[], trail: () => readonly Pair[] = () => [], pick?: (id: number) => void): SVGElement {
  const live = s('g', {}), way = s('polyline', { class: 'dl-way', points: '' }), side = (a: [number, number], z: [number, number], cls: string) => { const p = on(...a), q = on(...z); return s('path', { d: `M${p.x} ${p.y}L${q.x} ${q.y}v${THICK}L${p.x} ${p.y + THICK}z`, class: cls }); };
  const rail = (() => { const a = on(0, 74), z = on(30, 74); return s('path', { d: `M${a.x} ${a.y}v-8M${(a.x + z.x) / 2} ${(a.y + z.y) / 2}v-8M${z.x} ${z.y}v-8M${a.x} ${a.y - 7}L${z.x} ${z.y - 7}`, class: 'dl-rail' }); })();
  const g = s('svg', { viewBox: '0 0 300 166', class: 'dial', role: 'img' }, side([100, 0], [0, 0], 'dl-a'), side([0, 0], [0, 100], 'dl-b'), s('polygon', { points: pts([0, 0], [100, 0], [100, 100], [0, 100]), class: 'dl-top' }), s('polygon', { points: pts([CALM_LINE, SEEN_LINE], [100, SEEN_LINE], [100, 100], [CALM_LINE, 100]), class: 'dl-good' }),
    s('polyline', { points: pts([CALM_LINE, 0], [CALM_LINE, 100]), class: 'dl-line' }), s('polyline', { points: pts([0, SEEN_LINE], [100, SEEN_LINE]), class: 'dl-line' }),
    tree(94, 14, 1, 'dl-t1'), tree(97, 5, 0.8, 'dl-t2'), tree(86, 6, 0.9, 'dl-t1'), visitor(4, 90, 'dl-p1'), visitor(8, 84, 'dl-p2'), visitor(10, 95, 'dl-p3'), rail, way, live);
  let last = ''; b.add(() => {
    const list = pins(), key = list.map(p => `${p.id}:${Math.round(p.pair.calm)}:${p.pair.seen == null ? '' : Math.round(p.pair.seen)}:${p.tag ?? ''}`).join() + '|' + trail().length; if (key === last) return; last = key;
    g.setAttribute('aria-label', list.map(p => `${p.tag ? `${p.tag}: ` : ''}${pairLine(p.pair)}`).join('. ') || 'No yard to show');
    const seen = trail().filter((p): p is Pair & { seen: number } => p.seen != null); way.setAttribute('points', seen.length > 1 ? pts(...seen.map(p => [p.calm, p.seen] as [number, number])) : '');
    live.replaceChildren(...list.map(p => p.pair.seen == null ? s('g', {}, s('polyline', { points: pts([p.pair.calm, 0], [p.pair.calm, 100]), class: 'dl-half' }), ...(p.tag ? [pin(p, pick)] : [])) : pin(p, pick)).reverse());
  });
  return g as SVGElement;
}
function pin(p: Pin, pick?: (id: number) => void): Element {
  const at = on(p.pair.calm, p.pair.seen ?? 0), x = at.x.toFixed(1), y = at.y, top = y - 30;
  const g = s('g', { class: `dl-pin${pick ? ' dl-pick' : ''}` }, s('ellipse', { cx: x, cy: y, rx: 6, ry: 3, class: 'dl-foot' }), s('path', { d: `M${x} ${y.toFixed(1)}V${top.toFixed(1)}`, class: 'dl-pole' }), p.tag ? s('path', { d: `M${x} ${top.toFixed(1)}h17l-3 6.500 3 6.500h-17z`, class: 'dl-flag' }) : s('path', { d: `M${x} ${top.toFixed(1)}l19 6.500-19 6.500z`, class: 'dl-flag' }), ...(p.tag ? [s('text', { x: at.x + 7.500, y: top + 10.500, 'text-anchor': 'middle' }, p.tag)] : []));
  if (pick) g.addEventListener('click', () => pick(p.id)); return g;
}
/** The drawing with its two readings, as it stands in a yard's panel. */
export function pairCard(b: Binds, sim: Sim, id: number): HTMLElement {
  const P = (): Pair => { const e = sim.d.byId.exhibit(id); return (e && readPair(sim, e)) ?? { calm: 0, seen: null }; };
  const side = (cls: string, name: string, get: () => string, mark: () => string, word: () => string) => h('div', { class: `pair-n ${cls}` }, h('span', null, b.text(b.attr(h('strong'), 'class', () => `m-${mark()}`), get), h('b', null, name)), b.text(h('small'), word));
  return h('div', { class: 'pair' }, dial(b, () => [{ id, pair: P() }], () => trailOf(sim, id)), h('small', { class: 'pair-c c-l', 'aria-hidden': 'true' }, 'Calm, but nobody sees them'), h('small', { class: 'pair-c c-r', 'aria-hidden': 'true' }, 'Seen, but frightened'), h('small', { class: 'pair-c c-t', 'aria-hidden': 'true' }, 'Both'),
    side('n-l', 'Calm', () => String(Math.round(P().calm)), () => calmMark(P().calm), () => composureWord(P().calm)), side('n-r', 'Seen', () => { const v = P().seen; return v == null ? '?' : String(Math.round(v)); }, () => { const v = P().seen; return v == null ? 'none' : seenMark(v); }, () => seenWord(P().seen)));
}
/** The yards that have somebody in them, the ones in trouble first. */
export function standings(sim: Sim): { e: Exhibit; pair: Pair; who: string }[] {
  const loss = (p: Pair) => Math.max(0, CALM_LINE - p.calm) / CALM_LINE + (p.seen == null ? 0 : Math.max(0, SEEN_LINE - p.seen) / SEEN_LINE);
  return sim.state.exhibits.flatMap(e => { const pair = readPair(sim, e); return pair ? [{ e, pair, who: join(headcount(sim.d.animalsIn(e.id)).map(k => `${k.animals.length} ${inline(speciesName(k.species, k.animals.length))}`)) }] : []; }).sort((a, b) => loss(b.pair) - loss(a.pair) || a.pair.calm + (a.pair.seen ?? 0) - b.pair.calm - (b.pair.seen ?? 0) || a.e.id - b.e.id);
}
