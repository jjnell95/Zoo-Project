// Which ropes hang in the zoo. Nobody lays them by hand: every climbing pole and treetop tower ties itself to the posts and
// strong trees within reach that it has a clear line to. Worked out from what stands there, so there is nothing to save.
import type { Building, BuildingId, Prop, Sim } from '../core/types.ts';
import { BUILDINGS, PROPS } from '../content/index.ts';
import { footprint, groundY } from '../core/grid.ts';
import { isPost, LEAST_TIE, lengthOf, NEAR, POSTS, REACH, ropeAt, sagOf, tieOf, TIE, DROP, TREE_DECK, type Span, type TreetopId } from '../core/treetops.ts';
import { buildStamp, perSim } from './animal-memory.ts';
import { region, straight, tileAt, type Region } from './animal-nav.ts';

/** Somewhere to sit up high: a post the player built, or a tree with a rope tied to it. Heights are in the world, not above the ground. */
export interface Stop { id: number; tree: boolean; x: number; y: number; base: number; deck: number; tie: number; rim: number; mast: number; skin: number; table?: boolean; exhibit: number; to: Stop[] }
export interface Rope extends Span { a: Stop; b: Stop; len: number }
export interface Net { stamp: number; stops: Map<number, Stop>; ropes: Rope[] }
type Post = Pick<Building, 'def' | 'x' | 'y' | 'rot'> & { id: number };

const NONE: Net = { stamp: -1, stops: new Map(), ropes: [] };
const cache = perSim<{ net: Net }>(() => ({ net: NONE }));
/** All the ropes there are, as things stand. */
export function treetops(s: Sim): Net {
  const c = cache(s), stamp = buildStamp(s);
  if (c.net.stamp !== stamp) c.net = weave(s, stamp);
  return c.net;
}
/** The stops of one exhibit, in the groups that ropes join. The largest group comes first. */
export function groves(s: Sim, exhibit: number): Stop[][] {
  const out: Stop[][] = [], seen = new Set<Stop>();
  for (const from of treetops(s).stops.values()) {
    if (from.exhibit !== exhibit || seen.has(from)) continue;
    const group = [from]; seen.add(from);
    for (const p of group) for (const q of p.to) if (!seen.has(q)) { seen.add(q); group.push(q); }
    out.push(group);
  }
  return out.sort((a, b) => b.length - a.length || a[0].id - b[0].id);
}

const postAt = (s: Sim, b: Post): Stop => {
  const w = s.state.world, [fw, fd] = footprint(BUILDINGS[b.def], b.rot), x = b.x + fw / 2, y = b.y + fd / 2;
  let base = 0;
  for (let j = 0; j <= fd; j++) for (let i = 0; i <= fw; i++) base = Math.max(base, groundY(w, b.x + i, b.y + j));
  return { id: b.id, tree: false, x, y, base, tie: base + TIE, deck: base + TIE - DROP, ...POSTS[b.def]!, exhibit: s.d.exhibitAt[tileAt(s, x, y)], to: [] };
};
function treeAt(s: Sim, p: Prop): Stop | null {
  const tie = tieOf(p); if (!tie) return null;
  const base = groundY(s.state.world, p.x, p.y);
  return { id: p.id, tree: true, x: p.x, y: p.y, base, tie: base + tie, deck: base + tie - DROP, ...TREE_DECK, exhibit: s.d.exhibitAt[tileAt(s, p.x, p.y)], to: [] };
}

const BULKY = 0.62;                     // anything on the ground taller than this would be kicked by whoever swings past
const LEAFY = 1.05;                     // the same for a bush, which gives way
const ARMS = 0.27;                      // room to each side of a rope
const TREES = 3;                        // ropes from one post to trees
/** What stops a rope between two posts, as the player would say it. Empty when nothing does. */
export function snag(s: Sim, a: Stop, b: Stop): string {
  const w = s.state.world, span = between(a, b), len = lengthOf(span), says = (what: string) => `A ${what} is in the way of the rope.`;
  if (len > REACH) return 'They are too far apart for a rope.';
  const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, own = new Set([a.id, b.id]);
  for (let i = 1, n = Math.ceil(len / 0.2); i < n; i++) for (const side of [-ARMS, 0, ARMS]) {
    const x = a.x + (b.x - a.x) * i / n - uy * side, y = a.y + (b.y - a.y) * i / n + ux * side, h = s.d.byId.building(s.d.buildingAt[tileAt(s, x, y)]);
    if (h && !own.has(h.id) && !BUILDINGS[h.def].onPath && BUILDINGS[h.def].height > BULKY) return says('building');
    if (!side && ropeAt(span, i / n) - groundY(w, x, y) < LEAST_TIE - sagOf(len)) return 'The ground rises into the rope.';
  }
  if (a.exhibit !== b.exhibit || !straight(s, a.x, a.y, b.x, b.y, 0, 0)) return says('fence');
  for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y) - 0.6)); y <= Math.min(w.h - 1, Math.max(a.y, b.y) + 0.6); y++) for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x) - 0.6)); x <= Math.min(w.w - 1, Math.max(a.x, b.x) + 0.6); x++) for (const p of s.d.propsAt.get(y * w.w + x) ?? []) {
    const d = PROPS[p.def], dx = p.x - a.x, dy = p.y - a.y, along = dx * ux + dy * uy, aside = Math.abs(dx * uy - dy * ux);
    if (own.has(p.id) || d.height * p.scale < (d.kind === 'shrub' || d.kind === 'grass' ? LEAFY : BULKY) || along < 0.3 || along > len - 0.3 || aside > ARMS + (d.kind === 'rock' && d.size === 2 ? 0.25 : 0.04)) continue;
    return says(d.kind === 'rock' ? 'rock' : d.kind === 'tree' ? 'tree' : 'plant');
  }
  return '';
}
const between = (a: Stop, b: Stop): Span => ({ x0: a.x, y0: a.y, h0: a.tie, x1: b.x, y1: b.y, h1: b.tie });

/** `extra` is a post the player is holding, for showing what it would do before it is built, and `gone` the one it was before it was picked up. */
function weave(s: Sim, stamp: number, extra?: Post, gone?: number): Net {
  const posts = s.state.buildings.filter(b => isPost(b.def) && b.id !== gone).map(b => postAt(s, b)), net: Net = { stamp, stops: new Map(), ropes: [] };
  if (extra) posts.push(postAt(s, extra));
  if (!posts.length) return net;
  const w = s.state.world, trees = new Map<number, Stop>(), pairs: { a: Stop; b: Stop; len: number }[] = [];
  const pair = (a: Stop, b: Stop) => { const len = Math.hypot(a.x - b.x, a.y - b.y); if (a.exhibit === b.exhibit && len >= NEAR && len <= REACH) pairs.push({ a, b, len }); };
  posts.forEach((a, i) => {
    net.stops.set(a.id, a);
    for (let j = i + 1; j < posts.length; j++) pair(a, posts[j]);
    const far = Math.ceil(REACH), x0 = Math.floor(a.x), y0 = Math.floor(a.y);
    for (let y = Math.max(0, y0 - far); y <= Math.min(w.h - 1, y0 + far); y++) for (let x = Math.max(0, x0 - far); x <= Math.min(w.w - 1, x0 + far); x++) for (const p of s.d.propsAt.get(y * w.w + x) ?? []) {
      let t = trees.get(p.id); if (!t) { const made = treeAt(s, p); if (!made) continue; trees.set(p.id, t = made); }
      pair(a, t);
    }
  });
  // Shortest first. Where a rope would run past a post that both its ends are tied to already, the way round by that post will do.
  pairs.sort((p, q) => p.len - q.len || p.a.id - q.a.id || p.b.id - q.b.id);
  for (const { a, b, len } of pairs) {
    if (b.tree && a.to.filter(q => q.tree).length >= TREES) continue;
    if (a.to.some(m => b.to.includes(m) && (a.x - m.x) * (b.x - m.x) + (a.y - m.y) * (b.y - m.y) < 0)) continue;
    if (snag(s, a, b)) continue;
    a.to.push(b); b.to.push(a); if (b.tree) net.stops.set(b.id, b);
    net.ropes.push({ a, b, len, ...between(a, b) });
  }
  return net;
}

/** What a post would be tied to if it stood here, with the reason when there is something near enough and no rope. */
export function strung(s: Sim, def: BuildingId, x: number, y: number, rot: Building['rot'], gone?: number): { ropes: Rope[]; why: string } {
  if (!isPost(def)) return { ropes: [], why: '' };
  const extra: Post = { id: -1, def, x, y, rot }, net = weave(s, 0, extra, gone), me = net.stops.get(-1)!, ropes = net.ropes.filter(r => r.a === me || r.b === me);
  const why = ropes.length ? '' : [...net.stops.values()].filter(q => q !== me && !q.tree && Math.hypot(q.x - me.x, q.y - me.y) <= REACH + 1.5 && Math.hypot(q.x - me.x, q.y - me.y) >= NEAR).sort((p, q) => Math.hypot(p.x - me.x, p.y - me.y) - Math.hypot(q.x - me.x, q.y - me.y)).map(q => snag(s, me, q)).find(Boolean) ?? '';
  return { ropes, why };
}
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** One line for the hand of the builder: where the ropes will go, or why there are none. */
export function strungSays(s: Sim, def: BuildingId, x: number, y: number, rot: Building['rot']): string {
  const { ropes, why } = strung(s, def, x, y, rot);
  if (!ropes.length) return why || (treetops(s).stops.size ? 'No other post is within 5 tiles, so it gets no rope.' : 'Put another post within 5 tiles. A rope ties itself between them.');
  const trees = ropes.filter(r => r.b.tree || r.a.tree).length, posts = ropes.length - trees, n = (k: number, one: string) => `${NUMBER[k] ?? k} ${one}${k > 1 ? 's' : ''}`;
  return `${ropes.length > 1 ? 'Ropes' : 'A rope'} will run to ${[posts ? n(posts, 'post') : '', trees ? n(trees, 'tree') : ''].filter(Boolean).join(' and ')}.`;
}

/** Places on the ground from which a post can be climbed: the middle of each side that is free. */
export function feet(s: Sim, stop: Stop, r: Region): { x: number; y: number }[] {
  const out = stop.tree ? 0.36 : Math.max(0.5, Math.round(stop.rim)) + 0.22, w = s.state.world;
  return [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([i, j]) => ({ x: stop.x + i * out, y: stop.y + j * out }))
    .filter(p => p.x > 0 && p.y > 0 && p.x < w.w && p.y < w.h && r.dry.includes(tileAt(s, p.x, p.y)) && straight(s, stop.x, stop.y, p.x, p.y, 0, 0));
}
/** Ropes that make a good home for each of them. More never hurts. */
const ROPES: Record<TreetopId, number> = { binturong: 2, lion_tailed_macaque: 3, siamang: 3, spider_monkey: 3, golden_lion_tamarin: 2, two_toed_sloth: 1 };
/** How good the climbing is for an animal that lives up there, 0..100, and what would make it better. `extra` counts posts that are only being thought about. */
export function climbing(s: Sim, exhibit: number, id: TreetopId, extra = 0): { score: number; stops: number; ropes: number; loose: Stop[]; advice: string } {
  const all = groves(s, exhibit), main = all[0] ?? [], loose = all.slice(1).flat(), stops = main.length + extra, ropes = main.reduce((n, p) => n + p.to.length, 0) / 2 + (stops > 1 ? extra : 0), want = ROPES[id], few = want - ropes, ground = region(s, exhibit);
  const shut = main.length > 0 && !!ground && !main.some(p => feet(s, p, ground).length);      // a post in a pond, or boxed in by rocks and fences
  const score = !stops ? 0 : shut ? 20 : stops === 1 || !ropes ? 35 : 55 + 45 * Math.min(1, ropes / want) - (loose.length ? 8 : 0);
  const advice = !stops ? 'have nowhere to climb. Put up two climbing poles within 5 tiles of each other, and a rope will run between them.'
    : shut ? 'have no way up to the ropes. Keep some dry, open ground right next to a climbing pole.'
    : !ropes ? all.length > 1 ? 'have climbing poles, but no rope runs between them. Put them within 5 tiles, with nothing in the way.' : 'have only one climbing pole. Put up another within 5 tiles, and a rope will run between them.'
    : loose.length ? 'cannot reach every pole, because the ropes are in separate pieces. Put another climbing pole between them, or clear what is in the way.'
    : few > 0 ? `would like ${few > 1 ? `${NUMBER[few]} more climbing poles` : 'one more climbing pole'}, for a longer trip through the treetops.` : '';
  return { score, stops, ropes, loose, advice };
}
