// Calm against seen: the two readings every yard is judged by, what holds the lower one back, and the drawing that sets them side by side.
import type { Animal, BarrierId, Exhibit, PropId, Sim, SpeciesDef } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, PROPS, PROP_IDS, SPECIES } from '../content/index.ts';
import { edgeMid, idx, inside, tx, ty } from '../core/grid.ts';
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
const KEEP = 40, EVERY = TICKS_PER_DAY, WEEK = 7;
interface Log { at: number; yards: Map<number, Pair[]> }
const logs = new WeakMap<Sim, Log>();
/** Take a reading of every yard once a day. Called at each refresh of the panels. */
export function notePairs(sim: Sim) {
  let l = logs.get(sim); if (!l) logs.set(sim, l = { at: -Infinity, yards: new Map() }); if (sim.state.tick - l.at < EVERY) return; l.at = sim.state.tick;
  const now = new Map<number, Pair[]>(); for (const e of sim.state.exhibits) { const p = readPair(sim, e); if (p) now.set(e.id, [...(l.yards.get(e.id) ?? []), p].slice(-KEEP)); } l.yards = now;
}
export const trailOf = (sim: Sim, id: number): readonly Pair[] => logs.get(sim)?.yards.get(id) ?? [];

/* ------------------------------------------------------------------ the lie of the land */
type Side = 'north' | 'east' | 'south' | 'west';
const SIDES: Side[] = ['north', 'east', 'south', 'west'], ACROSS: Record<Side, Side> = { north: 'south', south: 'north', east: 'west', west: 'east' };
/** What the ground says about a yard, whoever happens to be standing there now. Distances in tiles. */
export interface Lie {
  flight: number;
  sides: { side: Side; tiles: number; gap: number }[];       // walks beside it that visitors can get to, longest first. gap: clear tiles to the fence
  refuge: number;                                            // share of the yard the crowd does not reach, 0..1
  spots: number;                                             // places to stand with a view of it
  view: number; planting: number;                            // from those: what the fence lets through, and what planting takes away
  fence: BarrierId | null;                                   // what most of them look through
}
const lies = new WeakMap<Sim, Map<number, { key: string; lie: Lie }>>();
export function lieOf(sim: Sim, e: Exhibit): Lie {
  const flight = Math.max(1, ...residents(sim, e).map(a => api.flightOf(a))), v = sim.d.versions, key = [v.terrain, v.paths, v.barriers, v.props, v.buildings, v.exhibits, Math.round(flight * 2)].join();
  let all = lies.get(sim); if (!all) lies.set(sim, all = new Map()); const hit = all.get(e.id); if (hit?.key === key) return hit.lie;
  const lie = survey(sim, e, flight); all.set(e.id, { key, lie }); return lie;
}
function survey(sim: Sim, e: Exhibit, flight: number): Lie {
  const w = sim.state.world, xs = e.tiles.map(t => tx(w, t)), ys = e.tiles.map(t => ty(w, t)), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), reach = Math.ceil(flight);
  const rows = new Map<Side, { tiles: number; gap: number }>(), walks: { x: number; y: number }[] = [];
  for (let y = Math.max(0, y0 - reach); y <= Math.min(w.h - 1, y1 + reach); y++) for (let x = Math.max(0, x0 - reach); x <= Math.min(w.w - 1, x1 + reach); x++) {
    const t = idx(w, x, y); if (!w.path[t] || !api.connected(sim, t)) continue; walks.push({ x: x + 0.5, y: y + 0.5 });
    const over = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, down = y < y0 ? y0 - y : y > y1 ? y - y1 : 0; if (over && down) continue;
    const side: Side = down ? (y < y0 ? 'north' : 'south') : x < x0 ? 'west' : 'east', gap = over + down - 1; if (gap < 0 || gap > 2) continue;
    const r = rows.get(side); if (r) { r.tiles++; r.gap = Math.min(r.gap, gap); } else rows.set(side, { tiles: 1, gap });
  }
  const quiet = e.tiles.filter(t => { const x = tx(w, t) + 0.5, y = ty(w, t) + 0.5, here = sim.d.cover[t]; return walks.every(p => { const d = Math.hypot(p.x - x, p.y - y); if (d >= flight) return true; api.cast(sim, p.x, p.y, x, y); return (1 - (d / flight) ** 1.5) * api.line.expose * (1 - 0.85 * Math.min(1, here + api.line.planting)) < 0.2; }); }).length;
  const spots = api.viewSpotInfo(sim, e.id).filter(p => api.connected(sim, p.tile)), rim = outline(w, e.tiles).filter(k => w.barrier[k]).map(k => ({ ...edgeMid(w, k), id: BARRIER_IDS[w.barrier[k] - 1] })), votes = new Map<BarrierId, number>();
  let view = 0, planting = 0, n = 0;
  for (const p of spots.slice(0, 6)) {
    const near = rim.reduce((a, b) => (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (a.x - p.x) ** 2 + (a.y - p.y) ** 2 ? b : a, rim[0]); if (near) votes.set(near.id, (votes.get(near.id) ?? 0) + 1);
    for (const t of e.tiles) { const x = tx(w, t) + 0.5, y = ty(w, t) + 0.5; if (Math.hypot(p.x - x, p.y - y) > 5) continue; api.cast(sim, p.x, p.y, x, y); view += api.line.view; planting += api.line.planting; n++; }
  }
  return { flight, sides: [...rows].filter(([, r]) => r.tiles > 1).map(([side, r]) => ({ side, ...r })).sort((a, b) => b.tiles - a.tiles), refuge: quiet / Math.max(1, e.tiles.length), spots: spots.length, view: n ? view / n : 0, planting: n ? planting / n : 0, fence: [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null };
}

/* ------------------------------------------------------------------ the verdict */
/** Which reading falls short, the reason in a sentence, and one thing to do about it. `cat` and `item` say where in the catalog it is. */
export interface Verdict { short: 'calm' | 'seen' | null; why: string; tip: string; cat?: Category; item?: string }

const holding = (sim: Sim, kinds: SpeciesDef[]) => BARRIER_IDS.filter(id => { const d = BARRIERS[id]; return !d.tank && sim.unlocked(d) && !sim.scenario.noBarriers?.includes(id) && kinds.every(k => d.height >= k.jump && d.strength >= k.force && !(k.climbs && d.climbable && d.height < 4)); });
/** The thickest cover for sale that belongs with the species. Whatever fits four to a tile comes first. */
function thicket(sim: Sim, k: SpeciesDef): PropId | null {
  const worth = (id: PropId) => { const d = PROPS[id]; return d.cover * (d.size === 1 ? 1 : 0.5) - d.cost / 400; };
  return PROP_IDS.filter(id => { const d = PROPS[id]; return sim.unlocked(d) && d.cover >= 0.3 && d.biomes.includes(k.biome) && (d.needs ?? 'land') === (k.water === 'aquatic' ? 'tank' : 'land'); }).sort((a, b) => worth(b) - worth(a))[0] ?? null;
}
const thick = (sim: Sim, k: SpeciesDef, where: string): Pick<Verdict, 'tip' | 'cat' | 'item'> => { const p = thicket(sim, k); return { tip: `Plant ${p ? PROPS[p].name.toLowerCase() : 'cover'} thick ${where}.`, cat: 'plants', item: p ? 'r:' + p : undefined }; };

/** `recent` is the yard's trail: a yard is judged by its week, so the advice does not come and go with every party. */
export function verdict(sim: Sim, e: Exhibit, recent: readonly Pair[] = []): Verdict | null {
  const now = readPair(sim, e); if (!now) return null;
  const l = residents(sim, e), kinds = headcount(l).map(k => SPECIES[k.species]), main = kinds[0], lie = lieOf(sim, e), one = l.length === 1, who = kinds.length > 1 ? 'The animals' : `The ${inline(speciesName(main.id, l.length))}`, week = recent.slice(-WEEK);
  const calm = week.length ? Math.min(now.calm, mean(week.map(p => p.calm))) : now.calm, tiles = plural(Math.max(1, Math.round(lie.flight)), 'tile'), short = now.seen != null && now.seen < SEEN_LINE;
  if (!lie.spots) return { short: 'seen', why: 'No walk leads to a place to see them from.', tip: 'Lay a path along one side of the yard.', cat: 'paths' };
  if (calm < RATTLED) return { short: 'calm', ...pressed(sim, lie, main, kinds, tiles, one, short) };
  if (now.seen == null) return { short: null, why: 'Nobody has stopped to look yet, so there is only half a reading.', tip: 'Open the gate and give it a few days.' };
  if (short) return { short: 'seen', ...hidden(sim, e, lie, kinds, who, one, l) };
  const worst = l.map(a => topComplaint(api.suitability(sim, a))).filter(c => !!c).sort((a, b) => (100 - b.score) * b.weight - (100 - a.score) * a.weight)[0], lacking = main.groupMin - l.filter(a => a.species === main.id).length;
  if (e.quality < 70 && worst) return { short: null, why: `Calm, and well seen. The first complaint is ${worst.label.toLowerCase()}.`, tip: worst.advice, cat: REMEDY[worst.key] };
  if (lacking > 0) return { short: null, why: 'Calm, and well seen, but it is a short herd.', tip: `${cap(plural(lacking, 'more ' + inline(main.name), 'more ' + inline(main.plural)))} would draw a bigger crowd.`, cat: 'animals', item: 'a:' + main.id };
  return { short: null, why: 'Calm, and well seen. That is the whole job.', tip: 'Leave this one alone and spend on the next.' };
}
function pressed(sim: Sim, lie: Lie, main: SpeciesDef, kinds: SpeciesDef[], tiles: string, one: boolean, alsoUnseen: boolean): Omit<Verdict, 'short'> {
  const it = one ? 'it' : 'them', near = lie.sides.filter(x => x.gap < 2), first = [...near].sort((a, b) => a.gap - b.gap || b.tiles - a.tiles)[0], tail = alsoUnseen ? ` A frightened animal hides, so people miss ${it} too.` : '';
  if (lie.sides.length > 2) { const least = lie.sides[lie.sides.length - 1]; return { why: `Visitors stand on ${lie.sides.length === 4 ? 'all four' : 'three'} sides, so there is no back to turn to.${tail}`, tip: `Close off the ${least.side} side with a hedge or a stockade.`, cat: 'barriers', item: kinds.every(k => BARRIERS.hedge.height >= k.jump && BARRIERS.hedge.strength >= k.force) ? 'b:hedge' : 'b:stockade' }; }
  if (lie.refuge < 0.2) { const back = SIDES.find(x => !lie.sides.some(y => y.side === x) && lie.sides.some(y => ACROSS[y.side] === x)) ?? SIDES.find(x => !lie.sides.some(y => y.side === x)); return { why: `Flight distance is ${tiles}, and hardly a corner of the yard is farther than that from the crowd.${tail}`, ...thick(sim, main, back ? `along the ${back} fence, where nobody stands` : 'in one corner') }; }
  if (first) return { why: `The ${first.side} walk runs ${first.gap ? 'a tile from' : 'right along'} the fence, well inside a flight distance of ${tiles}.${tail}`, tip: 'Take up that walk and lay it a tile or two farther out, or plant the ground just inside the fence.', cat: 'clear', item: 'c:paths' };
  const softer = holding(sim, kinds).filter(id => BARRIERS[id].view >= 0.6 && lie.fence && BARRIERS[id].expose <= BARRIERS[lie.fence].expose - 0.25).sort((a, b) => BARRIERS[b].view - BARRIERS[b].expose - BARRIERS[a].view + BARRIERS[a].expose)[0];
  if (softer) return { why: `The crowd stands back, and the ${BARRIERS[lie.fence!].name.toLowerCase()} still lets most of it through.${tail}`, tip: `Try ${BARRIERS[softer].name.toLowerCase()} on that side: ${exposeWords(BARRIERS[softer].expose)}.`, cat: 'barriers', item: 'b:' + softer };
  return { why: `Big parties still unsettle ${it}.${tail}`, ...thick(sim, main, 'where they stand most') };
}
/** A fence to look through: the view, less half of what comes back the other way, less the price. */
const value = (id: BarrierId) => { const d = BARRIERS[id]; return d.view - d.expose / 2 - d.cost / 100; };
function hidden(sim: Sim, e: Exhibit, lie: Lie, kinds: SpeciesDef[], who: string, one: boolean, l: Animal[]): Omit<Verdict, 'short'> {
  const w = sim.state.world, cover = mean(l.map(a => { const x = Math.floor(a.x), y = Math.floor(a.y); return inside(w, x, y) ? sim.d.cover[idx(w, x, y)] : 0; })), keep = one ? 'keeps' : 'keep', fence = lie.fence && BARRIERS[lie.fence];
  if (fence && lie.view < 0.6) {
    const clear = e.tank ? [] : holding(sim, kinds).filter(id => BARRIERS[id].view >= 0.75).sort((a, b) => value(b) - value(a))[0];
    return { why: `People are looking at ${fence.name.toLowerCase()}. There is ${viewWords(lie.view)}.`, tip: typeof clear === 'string' ? `Put ${BARRIERS[clear].name.toLowerCase()} along the walk and keep the rest as it is.` : 'Open up the side people stand on.', cat: 'barriers', item: typeof clear === 'string' ? 'b:' + clear : undefined };
  }
  if (lie.planting > 0.3) return { why: 'The planting by the walk stands between people and the animals.', tip: 'Thin it there and put it at the far side, where it hides without blocking.', cat: 'clear', item: 'c:props' };
  if (cover > 0.45) return { why: `${who} ${keep} to thick planting, and people see leaves.`, tip: 'Clear a gap or two in it, nearest the walk.', cat: 'clear', item: 'c:props' };
  if (lie.spots < 4) return { why: `Only ${plural(lie.spots, 'tile')} of walk ${lie.spots === 1 ? 'has' : 'have'} a view into the yard.`, tip: 'Run the path on along the fence.', cat: 'paths' };
  const deck = BUILDINGS.overlook_deck; if (sim.unlocked(deck)) return { why: `${who} ${keep} well back from the walk.`, tip: 'An overlook deck sees farther, and over the planting.', cat: 'buildings', item: 'u:overlook_deck' };
  if (lie.sides.some(x => !x.gap)) return { why: `The walk is at the fence already, and ${who.charAt(0).toLowerCase()}${who.slice(1)} ${keep} well back from it.`, tip: 'Put a shelter or something to play with where people can see it.', cat: 'buildings' };
  return { why: `${who} ${keep} well back from the walk.`, tip: 'Bring the walk a tile closer, and watch their composure as you do.', cat: 'paths' };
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
