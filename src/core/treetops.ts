// Ways through the air. A climbing pole or a treetop tower ties ropes to its neighbors by itself, and to strong trees near it.
// The simulation, the ropes in the picture and the hands of the animals on them all use the shapes in this file. Everything is in tiles.
import { BUILDINGS, PROPS } from '../content/index.ts';
import { TREETOP_IDS, type TreetopId } from '../content/ids.ts';
import { BOUGHS } from './canopy.ts';
import type { BuildingId, Prop, PropDef, SpeciesId } from './types.ts';

export type { TreetopId };
const LIVE = new Set<SpeciesId>(TREETOP_IDS);
/** Animals that live on the ropes and come down only when they must. */
export const isTreetop = (id: SpeciesId): id is TreetopId => LIVE.has(id);

/** Provide enough space for a swinging animal. Leaves give way more
 * readily than rocks or stiff stems. Use finished height, including scale. */
export const ROPE_CLEARANCE=.62;
export const belowRope=(p:PropDef,scale:number)=>
  p.height*scale<(p.kind==='shrub'||p.kind==='grass'?1.05:ROPE_CLEARANCE);

/** The longest rope, from post to post. */
export const REACH = 5.25;
/** Posts closer than this need no rope between them. */
export const NEAR = 1.3;
/** Height of the ropes at a post, and how far below them its deck lies. */
export const TIE = 1.7, DROP = 0.66, ROPE_R = 0.019;
/** Lower than this a rope would drag the feet of whoever swings on it. */
export const LEAST_TIE = 1.32;
/** What the player builds to climb on: how far the deck reaches from the middle of the post, how thick the post is, and how far out they climb up to it. Knotted ropes hang from the deck of a pole on four sides, and nets from that of a tower. A tower has a basket too, which the zookeepers pull up with a share of the food. */
export const POSTS: Partial<Record<BuildingId, { rim: number; mast: number; skin: number; table?: boolean }>> = {
  climbing_pole: { rim: 0.31, mast: 0.062, skin: 0.335 },
  treetop_tower: { rim: 0.72, mast: 0.075, skin: 0.78, table: true },
};
/** The deck lashed to a tree that holds a rope. */
export const TREE_DECK = { rim: 0.27, mast: 0.085, skin: 0.295 };
export const POST_IDS = Object.keys(POSTS) as BuildingId[];
export const isPost = (id: BuildingId): boolean => !!POSTS[id] && !!BUILDINGS[id];

/** How high above its foot a tree can hold a rope, or 0 when it is too small or has no strong boughs. */
export function tieOf(p: Pick<Prop, 'def' | 'scale'>): number {
  if (!BOUGHS[p.def]) return 0;
  const h = Math.min(TIE, PROPS[p.def].height * p.scale * 0.8);
  return h >= LEAST_TIE ? h : 0;
}

/** A rope from one post to the other. `h0` and `h1` are the heights it is tied at. */
export interface Span { x0: number; y0: number; h0: number; x1: number; y1: number; h1: number }
export const lengthOf = (r: Span): number => Math.hypot(r.x1 - r.x0, r.y1 - r.y0);
/** How far the middle of a rope hangs below the straight line between its ends. */
export const sagOf = (length: number): number => 0.024 * length;
/** Height of the rope at the share u of the way along. */
export function ropeAt(r: Span, u: number, sag = sagOf(lengthOf(r))): number {
  return r.h0 + (r.h1 - r.h0) * u - 4 * sag * u * (1 - u);
}

/* ------------------------------------------------------------------ who is up there */
/** Where an animal is on the ropes. Its place, its height and the way it faces all follow from this, so a save made in mid-swing carries on in mid-swing. */
export interface Aloft {
  way: 'up' | 'down' | 'deck' | 'rope' | 'ride';
  at: number;                           // the stop it is at, or set out from. For a baby on somebody's back, who that is
  to: number;                           // the stop at the other end of the rope it is on or about to take. 0 for none
  d: number;                            // share of the climb done, or tiles along the rope
  turn: number;                         // on a deck: which side of the post, in radians
  goal: number;                         // the stop it is making for, over as many ropes as that takes. 0 for none
  halt: number;                         // how far along this rope it means to stop and hang. 0 for nowhere
}
declare module './types.ts' { interface Animal { aloft?: Aloft } }

/** How a species gets about up there. `hang` is how far its feet are below the rope, grown up, `seat` how much of a deck it takes, and `hold` how far its middle is from a post it climbs, all in tiles. */
export interface Knack { style: 'swing' | 'run' | 'crawl' | 'balance'; pace: number; climb: number; hang: number; seat: number; hold: number; dangle: number }
export const KNACKS: Record<TreetopId, Knack> = {
  binturong: { style: 'balance', pace: .039, climb: .043, hang: 0, seat: .145, hold: .135, dangle: .95 },
  lion_tailed_macaque: { style: 'run', pace: .085, climb: .068, hang: 0, seat: .135, hold: .122, dangle: .2 },
  siamang: { style: 'swing', pace: 0.086, climb: 0.055, hang: 1.13, seat: 0.18, hold: 0.13, dangle: 1.6 },
  tufted_capuchin: { style: 'run', pace: .097, climb: .071, hang: 0, seat: .13, hold: .112, dangle: .6 },
  tree_kangaroo: { style:'balance', pace:.043, climb:.048, hang:0, seat:.17, hold:.15, dangle:.92 },
  golden_snub_nosed_monkey: { style:'run', pace:.081, climb:.072, hang:0, seat:.153, hold:.137, dangle:.29 },
  proboscis_monkey: { style:'run', pace:.078, climb:.068, hang:0, seat:.16, hold:.14, dangle:.31 },
  black_howler: { style: 'balance', pace: .038, climb: .041, hang: 0, seat: .18, hold: .151, dangle: 1.75 },
  spider_monkey: { style: 'swing', pace: 0.078, climb: 0.06, hang: 0.92, seat: 0.16, hold: 0.13, dangle: 2.4 },
  golden_lion_tamarin: { style: 'run', pace: 0.11, climb: 0.085, hang: 0, seat: 0.095, hold: 0.09, dangle: 0.7 },
  two_toed_sloth: { style: 'crawl', pace: 0.0145, climb: 0.018, hang: 0.5, seat: 0.16, hold: 0.17, dangle: 5 },
};
/** How far from the post an animal sits on a deck. A sloth stays near enough to put its arms round it. */
export const seatAt = (rim: number, k: Knack): number => k.style === 'crawl' ? Math.min(0.25, rim - k.seat * 0.62) : Math.max(rim * 0.45, rim - k.seat * 0.62 - (k.style === 'swing' ? 0.02 : 0.06));
const ease = (t: number) => { const u = t < 0 ? 0 : t > 1 ? 1 : t; return u * u * (3 - 2 * u); };
/** How far out on a rope it is: 0 with its feet still on a deck, 1 hanging free. `d` is tiles from one post, `len` the whole rope, `ra` and `rb` where the decks at either end are sat on. */
export const freeAt = (d: number, len: number, ra: number, rb: number): number => Math.min(ease((d - ra) / 0.5), ease((len - rb - d) / 0.5));
const UNDER = 0.4, OVER = 6;
/** One way up a post: from `foot` tiles out on the ground, up `high` to a deck. `ticks` is how long it takes. */
export interface Climb { foot: number; hold: number; rim: number; seat: number; high: number; ticks: number; walk: number; over: number }
export function climbOf(foot: number, high: number, post: { rim: number; skin: number }, k: Knack, size: number): Climb {
  const hold = post.skin + k.hold * size, walk = Math.max(1, Math.abs(foot - hold) / 0.055), rise = Math.max(1, (high - UNDER) / k.climb), over = OVER * (k.style === 'crawl' ? 4 : 1), ticks = walk + rise + over;
  return { foot, hold, rim: post.rim, seat: seatAt(post.rim, k), high, ticks, walk: walk / ticks, over: over / ticks };
}
/** Where on that way the share d of it is: out from the middle, up from the ground, and which part of the climb it is. It goes round the rim of the deck, not through it. */
export function climbAt(c: Climb, d: number): { out: number; up: number; part: 'walk' | 'post' | 'rim' } {
  if (d < c.walk) return { out: c.foot + (c.hold - c.foot) * ease(d / c.walk), up: 0, part: 'walk' };
  const top = c.high - UNDER;
  if (d < 1 - c.over) return { out: c.hold, up: top * (d - c.walk) / (1 - c.over - c.walk), part: 'post' };
  const t = (d - 1 + c.over) / c.over, edge = Math.max(c.hold, c.rim + 0.09);
  return t < 0.55 ? { out: c.hold + (edge - c.hold) * ease(t / 0.55), up: top + (UNDER - 0.08) * (t / 0.55), part: 'rim' } : { out: edge + (c.seat - edge) * ease((t - 0.55) / 0.45), up: c.high - 0.08 * (1 - ease((t - 0.55) / 0.3)), part: 'rim' };
}
/** Does a saved place on the ropes read like one? Any other is forgotten, and the animal comes down. */
export const mendAloft = (v: unknown): boolean => {
  const p = v as Aloft, n = (x: unknown, lo: number, hi: number) => typeof x === 'number' && x >= lo && x <= hi;
  return !!p && typeof p === 'object' && ['up', 'down', 'deck', 'rope', 'ride'].includes(p.way) && [p.at, p.to, p.goal].every(x => Number.isInteger(x) && n(x, 0, 2e9)) && n(p.d, 0, 60) && n(p.turn, -7, 7) && n(p.halt, 0, 60);
};
