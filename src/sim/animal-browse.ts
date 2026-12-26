// Eating leaves. An animal that browses picks a plant with leaves at the height of its mouth and a place beside it: clear ground, room for its body, nose to the trunk
// and nobody there already. Nothing is kept about it but the usual plan and target. While it eats, tx and ty are the foot of the plant, and the rest is worked out from that.
import type { Animal, Prop, PropId, Sim, SpeciesDef, SpeciesId } from '../core/types.ts';
import { drawnSize, STANCE_SAMPLE } from '../core/bodies.ts';
import { pondBase } from '../core/roots.ts';
import { aheadAt, biteAt, easyAt, cowOf, crownOf, eatsLeaves, spreadAt, topOf, upright } from '../core/browse.ts';
import { PROPS, PROP_IDS, SPECIES } from '../content/index.ts';
import { angDiff, clamp, groundY } from '../core/grid.ts';
import { hash2, rand } from '../core/rng.ts';
import { bodyFor, growth } from './animal-mind.ts';
import { fits, maskFor, nudge, region, standable, tileAt, TRUNK, wetAt, type Body, type Region } from './animal-nav.ts';

/** How near it has to be to where its mouth meets the leaves, to be eating them and not only standing about under them. */
const NEAR = 0.4;
const ANGLES = 12;
/** Its size against a full-grown bull, as it is drawn. */
export const shareOf = (s: Sim, a: Animal) => growth(s, a) * (a.sex === 'f' ? cowOf(a.species) : 1);
/** Height of the leaves above the ground at (x, y) and how far from the foot of the plant to stand. Climbers that cannot reach sit down at the trunk and have what falls: z is 0. */
interface Meal { z: number; away: number }
function mealOf(s: Sim, id: SpeciesId, g: number, p: Prop, x: number, y: number): Meal | null {
  const c = crownOf(PROPS[p.def]); if (!c || !eatsLeaves(id)) return null;
  const w = s.state.world, k = p.scale || 1;
  const base = pondBase(PROPS[p.def], k);
  const bank = base !== undefined && wetAt(s, tileAt(s, p.x, p.y)) ? base : 0;
  let floor = groundY(w, x, y);
  if (bank && id === 'moose' && (x !== p.x || y !== p.y)) {
    // Looking down into the water, its muzzle is between its forefeet.
    // Sample the same end of the tilted body as the renderer. An animal
    // can stop a little short of its planned spot on a sloping bank.
    const distance = Math.hypot(p.x - x, p.y - y);
    const f = Math.min(1, STANCE_SAMPLE * drawnSize(SPECIES[id].size) * g / distance);
    floor = groundY(w, x + (p.x - x) * f, y + (p.y - y) * f);
  }
  const rise = groundY(w, p.x, p.y) + bank - floor, z = biteAt(id, g, c, k, rise);
  if (z) return { z, away: spreadAt(c, z - rise, k) * 0.65 + aheadAt(id, z, g) };
  return SPECIES[id].climbs && PROPS[p.def].kind === 'tree' ? { z: 0, away: TRUNK[p.def] + aheadAt(id, 0, g) + 0.05 } : null;
}

/** What each species can reach in an exhibit, by twentieths of its size. A region is made afresh when anything is built, and this goes with it. */
const larders = new WeakMap<Region, Map<string, Prop[]>>();
export function larder(s: Sim, r: Region, id: SpeciesId, g: number): Prop[] {
  let all = larders.get(r); if (!all) larders.set(r, all = new Map());
  const step = Math.ceil(g * 20), key = `${id}|${step}`; let l = all.get(key);
  if (!l) {
    l = []; for (const list of [r.plants, r.wet]) for (const t of list) for (const p of s.d.propsAt.get(t) ?? []) if (mealOf(s, id, step / 20, p, p.x, p.y)) l.push(p);
    all.set(key, l);
  }
  return l;
}

const MOVING = new Set<Animal['act']>(['walk', 'run', 'swim']);
/** Does the line of one body run into another's? */
function touching(x: number, y: number, h: number, a: Body, ahead: number, q: { x: number; y: number; h: number; b: Body }): boolean {
  const c = Math.cos(q.h), n = Math.sin(q.h), need = (a.half + q.b.half) * 1.1 + 0.05;
  for (const t of [-a.aft * 0.8, 0, ahead * 0.5, ahead]) { const dx = x + Math.cos(h) * t - q.x, dy = y + Math.sin(h) * t - q.y, k = clamp(dx * c + dy * n, -q.b.aft * 0.8, q.b.fore), ex = dx - c * k, ey = dy - n * k; if (ex * ex + ey * ey < need * need) return true; }
  return false;
}
/** Is there a trunk or a stone where the body would be? */
function stemmed(s: Sim, x: number, y: number, h: number, a: Body): boolean {
  const c = Math.cos(h), n = Math.sin(h), far = Math.max(a.fore, a.aft) + 0.6, w = s.state.world.w;
  for (let ty = Math.floor(y - far); ty <= y + far; ty++) for (let tx = Math.floor(x - far); tx <= x + far; tx++) for (const p of s.d.propsAt.get(ty * w + tx) ?? []) {
    const r = TRUNK[p.def]; if (!r) continue;
    const dx = p.x - x, dy = p.y - y, k = clamp(dx * c + dy * n, -a.aft, a.fore * 0.75), ex = dx - c * k, ey = dy - n * k, need = r * (p.scale || 1) + a.half * 0.85; if (ex * ex + ey * ey < need * need) return true;
  }
  return false;
}
/** The ground covered by an animal that has stood up on its hind legs. */
const tall = (b: Body): Body => ({ fore: b.fore * 0.3, aft: b.aft * 0.7, half: b.half });
/** The body to keep clear of trunks and neighbors: the whole of it, or only what is under one that stands up to eat. */
export function stance(s: Sim, a: Animal): Body { const b = bodyFor(s, a); if (a.species !== 'gerenuk' || a.act !== 'eat' || a.plan !== 'browse') return b; const m = leavesFor(s, a); return m && upright(a.species, m.z, shareOf(s, a)) ? tall(b) : b; }
/** Every place round this plant where the animal could stand and eat, nearest to it first. */
function* stands(s: Sim, a: Animal, sp: SpeciesDef, p: Prop, others: { x: number; y: number; h: number; b: Body }[]): Generator<{ x: number; y: number }> {
  const w = s.state.world, whole = bodyFor(s, a), g = shareOf(s, a), mask = maskFor(sp, false), from = Math.atan2(a.y - p.y, a.x - p.x), about = mealOf(s, sp.id, g, p, p.x, p.y), home = s.d.byId.exhibit(a.exhibit); if (!about) return;
  for (let i = 0; i < ANGLES; i++) {
    const t = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) / ANGLES * Math.PI * 2, c = Math.cos(t), n = Math.sin(t); let x = p.x + c * about.away, y = p.y + n * about.away;
    if (x < 0 || y < 0 || x >= w.w || y >= w.h) continue;
    const m = mealOf(s, sp.id, g, p, x, y); if (!m) continue;      // on a slope the leaves are higher from one side than from the other
    const body = upright(sp.id, m.z, g) ? tall(whole) : whole; x = p.x + c * m.away; y = p.y + n * m.away; if (x < 0 || y < 0 || x >= w.w || y >= w.h) continue;
    const at = tileAt(s, x, y), h = t + Math.PI, ahead = Math.max(body.fore, m.away - TRUNK[p.def] - 0.1);
    if (home && home.food > 0 && Math.hypot(home.foodAt % w.w + 0.5 - x, Math.floor(home.foodAt / w.w) + 0.5 - y) < body.fore + 0.6) continue;      // not in the way of everybody's dinner
    if (s.d.exhibitAt[at] !== a.exhibit || !standable(s, at, mask) || wetAt(s, at) || !fits(s, x, y, h, { ...body, fore: ahead }) || stemmed(s, x, y, h, body) || others.some(q => touching(x, y, h, body, ahead, q))) continue;
    yield { x, y };
  }
}
const SAMPLE = 36, TRIES = 24, WAYS = 4;   // plants weighed up in a jungle, those walked round before it gives up, and routes tried, which are what takes time
/** Off to the leaves it likes best. `worth` says how good a part of the exhibit is, `go` sets out and is false when there is no way. False when there is nothing it can get at. */
export function browse(s: Sim, a: Animal, sp: SpeciesDef, r: Region, peers: readonly Animal[], worth: (x: number, y: number) => number, go: (x: number, y: number) => boolean, request?:'browse'|'pondLeaves'): boolean {
  const g=shareOf(s,a),food=larder(s,r,sp.id,g);
  const list=request?food.filter(p=>wetAt(s,tileAt(s,p.x,p.y))===(request==='pondLeaves')):food;
  if (!list.length) return false;
  // Previewing an invitation must never draw from the simulation RNG.
  const luck = (request?hash2(s.state.tick,a.id,s.state.seed):rand(s.state)) * 1e6, easy = easyAt(sp.id), like = topOf(sp.id) * g * easy, fond = easy > 0.9 ? 3 : 0.8, others: { x: number; y: number; h: number; b: Body }[] = [];
  for (const b of peers) {
    if (b === a) continue; const o = bodyFor(s, b);
    if (!MOVING.has(b.act)) others.push({ x: b.x, y: b.y, h: b.heading, b: o });
    else if (b.plan === 'browse') { const q = SPECIES[b.species].diet === 'browser' && mealAt(s, b, r, b.tx, b.ty); others.push({ x: b.tx, y: b.ty, h: q ? Math.atan2(q.y - b.ty, q.x - b.tx) : b.heading, b: o }); }
  }
  const some = list.length <= SAMPLE ? list : [...new Set(Array.from({ length: SAMPLE }, (_, i) => list[Math.floor(hash2(i, luck, 5) * list.length)]))], ranked = some.map(p => { const d = PROPS[p.def], m = mealOf(s, sp.id, g, p, p.x, p.y); return { p, v: worth(p.x, p.y) + 0.6 * hash2(p.id, luck) - (m?.z ? Math.abs(m.z - like) * fond : fond) - (d.kind === 'tree' || d.kind === 'shrub' ? 0 : 0.8) }; }).sort((p, q) => q.v - p.v || p.p.id - q.p.id);
  let ways = 0; for (const { p } of ranked.slice(0, TRIES)) for (const at of stands(s, a, sp, p, others)) { if (go(at.x, at.y)) return true; if (++ways >= WAYS) return false; break; }
  return false;
}
/** Where it eats when no leaves can be had: by a plant that has no trunk to stand in, on the grass, or failing both on any planted tile. */
export function scraps(s: Sim, r: Region): readonly number[] {
  const clear = (l: readonly number[]) => l.filter(t => !s.d.propsAt.get(t)?.some(p => TRUNK[p.def])), low = clear(r.plants), lawn = low.length ? low : clear(r.grass); return lawn.length ? lawn : r.plants;
}
/** The plant an animal at (x, y) has its mouth to, if any. */
export function mealAt(s: Sim, a: Animal, r: Region, x: number, y: number): Prop | null {
  const g = shareOf(s, a); let best: Prop | null = null, off = NEAR;
  for (const p of larder(s, r, a.species, g)) { const d = Math.hypot(p.x - x, p.y - y); if (d > 4) continue; const m = mealOf(s, a.species, g, p, x, y), e = m ? Math.abs(d - m.away) : 9; if (e < off) { off = e; best = p; } }
  return best;
}
/** The leaves an animal is eating just now: the foot of the plant, how high above its own ground they are, and how far from the plant it should stand. Null when it eats anything else. The renderer puts the mouth there. */
export function leavesFor(s: Sim, a: Animal): { x: number; y: number; z: number; away: number } | null {
  if (a.act !== 'eat' || a.plan !== 'browse' || SPECIES[a.species].diet !== 'browser') return null;
  const p = s.d?.propsAt?.get(tileAt(s, a.tx, a.ty))?.find(q => q.x === a.tx && q.y === a.ty), m = p && mealOf(s, a.species, shareOf(s, a), p, a.x, a.y);
  return m && Math.abs(Math.hypot(p.x - a.x, p.y - a.y) - m.away) < NEAR + 0.1 ? { x: p.x, y: p.y, ...m } : null;
}
/** Walking stops a little short, and neighbors jostle. Shuffle up, or back, until the mouth is at the leaves. */
export function shuffle(s: Sim, a: Animal, mask: number): void {
  const m = leavesFor(s, a); if (!m) return;
  const dx = m.x - a.x, dy = m.y - a.y, d = Math.hypot(dx, dy) || 1, err = d - m.away; if (Math.abs(err) < 0.03 || Math.abs(angDiff(a.heading, Math.atan2(dy, dx))) > 0.5) return;
  const step = clamp(err * 0.2, -0.02, 0.02); nudge(s, a, dx / d * step, dy / d * step, { mask }, 0);
}

/** For a true leaf eater with nothing in its exhibit that it can get its mouth to: what to plant. Costs it nothing, so it is only ever a tip. */
export function browseWish(s: Sim, a: Animal): PropId | null {
  const sp = SPECIES[a.species], r = region(s, a.exhibit); if (!r || sp.diet !== 'browser' || sp.climbs || !eatsLeaves(sp.id)) return null;
  const g = shareOf(s, a);
  for (const p of larder(s, r, sp.id, g)) for (const _ of stands(s, a, sp, p, [])) return null;
  const right = PROP_IDS.filter(id => { const d = PROPS[id], c = crownOf(d); return c && !d.relic && (d.kind === 'tree' || d.kind === 'shrub') && d.biomes.includes(sp.biome) && s.unlocked(d) && biteAt(sp.id, g, c, 1) > 0; });
  const like = topOf(sp.id) * g * easyAt(sp.id); return right.sort((p, q) => Math.abs(biteAt(sp.id, g, crownOf(PROPS[p])!, 1) - like) - Math.abs(biteAt(sp.id, g, crownOf(PROPS[q])!, 1) - like))[0] ?? null;
}
