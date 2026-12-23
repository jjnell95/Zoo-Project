// The green and red faces. Whatever is put into an exhibit or taken out of it, those who live there are asked before and after how well the
// place suits them, and a face says which way that went. So a face is never wrong. Also who pays: what is spent inside a fence is booked to it.
import type { Animal } from '../core/types.ts';
import { edgeTiles } from '../core/grid.ts';
import { buildingTiles, propTile } from './derive.ts';
import type { Edit, SimCore, Touched } from './sim-core.ts';
import { FELT, scores } from './suitability.ts';

interface Sitting { animals: Animal[]; score: number }       // everybody of one species in one exhibit
/** How the residents felt before a change. */
export type Mood = Sitting[];

/** Exhibits that a change on these tiles and barriers could matter to. */
export function sites(c: SimCore, tiles: Iterable<number>, edges: Iterable<number> = []): Set<number> {
  const out = new Set<number>(), at = c.d.exhibitAt, add = (t: number) => { if (t >= 0 && t < at.length && at[t]) out.add(at[t]); };
  for (const t of tiles) add(t);
  for (const e of edges) if (Number.isInteger(e) && e >= 0 && e < c.state.world.barrier.length) for (const t of edgeTiles(c.state.world, e)) add(t);
  return out;
}
export function ask(c: SimCore, where: Set<number>): Mood {
  const out: Mood = [];
  for (const id of where) {
    const ex = c.d.byId.exhibit(id), herd = ex ? c.d.animalsIn(id) : [];
    if (!ex || !herd.length) continue;
    for (const [species, score] of scores(c, ex)) out.push({ animals: herd.filter(a => a.species === species), score });
  }
  return out;
}
/** Ask again, show the faces, and let what the animals make of the place sink in at once. One event for an exhibit, or two when its residents disagree. */
export function react(c: SimCore, before: Mood, ed: Edit | null): void {
  const now = new Map<number, ReturnType<typeof scores>>(), faces = new Map<number, { like: number[]; not: number[] }>(), seen = new Set<number>();
  for (const was of before) for (const a of was.animals) {
    const ex = a.exhibit && c.d.byId.animal(a.id) === a ? c.d.byId.exhibit(a.exhibit) : undefined;
    if (!ex) continue;
    let all = now.get(ex.id);
    if (!all) now.set(ex.id, all = scores(c, ex));
    const score = all.get(a.species) ?? was.score, d = score - was.score;
    if (Math.abs(d) <= FELT) continue;
    let f = faces.get(ex.id);
    if (!f) faces.set(ex.id, f = { like: [], not: [] });
    (d > 0 ? f.like : f.not).push(a.id);
    if (!ed) continue;
    if (!ed.animals.has(a.id)) ed.animals.set(a.id, { ...a });
    a.suitability = score;
    seen.add(ex.id);
  }
  for (const id of seen) { const ex = c.d.byId.exhibit(id)!, l = c.d.animalsIn(id); ex.quality = l.reduce((n, a) => n + a.suitability, 0) / l.length; }
  for (const f of faces.values()) {
    if (f.like.length) c.emit('reaction', { animals: f.like, tone: 1 });
    if (f.not.length) c.emit('reaction', { animals: f.not, tone: -1 });
  }
}
/** The ground a finished change lies on. */
export function* ground(c: SimCore, t: Touched): Generator<number> {
  const w = c.state.world;
  yield* t.ground;
  for (const p of t.propsIn) yield propTile(w, p);
  for (const p of t.propsOut) yield propTile(w, p);
  for (const b of t.buildingsIn) yield* buildingTiles(w, b);
  for (const b of t.buildingsOut) yield* buildingTiles(w, b);
}

/** Put a cost on the books of the exhibits it was spent in, by their share of the tiles and barriers it went on. What was spent on the grounds between them is nobody's. */
export function charge(c: SimCore, cost: number, tiles: Iterable<number>, edges: Iterable<number>): [number, number][] {
  if (!cost) return [];
  const share = new Map<number, number>(), at = c.d.exhibitAt, w = c.state.world;
  let all = 0;
  const add = (id: number, n: number) => { if (id) share.set(id, (share.get(id) ?? 0) + n); };
  for (const t of tiles) { all++; add(at[t] ?? 0, 1); }
  for (const e of edges) { const sides = edgeTiles(w, e).map(t => (t < 0 ? 0 : at[t])).filter(Boolean); all++; for (const id of sides) add(id, 1 / sides.length); }
  const out: [number, number][] = [...share].map(([id, n]) => [id, Math.round(cost * n / all * 100) / 100]);
  for (const [id, n] of out) spend(c, id, n);
  return out;
}
/** A refund takes something off again, but nothing ever costs less than nothing. */
export function spend(c: Pick<SimCore, 'd'>, exhibit: number, amount: number): void {
  const e = c.d.byId.exhibit(exhibit);
  if (e) e.spent = Math.max(0, Math.round(((e.spent ?? 0) + amount) * 100) / 100);
}
