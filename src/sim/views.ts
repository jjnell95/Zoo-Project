import { screenedHut } from '../content/buildings.ts';
// Where along the paths guests can see the animals, and what is in the way where they cannot: for the Views layer, and for the line about it in the panel of an exhibit.
// It asks the questions guests ask when they pick a place to stand, of the same functions, and works each exhibit out again only when guests do.
import type { Exhibit, Sim } from '../core/types.ts';
import { BUILDINGS } from '../content/index.ts';
import { dist, tx, ty } from '../core/grid.ts';
import { perSim } from './animal-memory.ts';
import { sideOf, whyUnseen, worse } from './exposure.ts';
import { viewing } from './exhibits.ts';
import { entranceTile, FAR, field, judge, lookoutOpen, makesOut, nearbyViews, pathRevision, type ViewSpot, viewSpotInfo, viewSpots, worth } from './paths.ts';

/** One tile of path near an exhibit: how good its view is, 0..1, and what is in the way when less than a third of what could be seen from there is left. */
export interface Look { spot: ViewSpot; q: number; why: Block | null }
export type Block = 'plants' | 'building' | 'fence';
const POOR = 28;                        // exhibit.look below which people feel they have not seen much
const LEFT = 1 / 3;
/** The order guests go by. */
const beats = (a: Look, b: Look) => a.q > b.q || a.q === b.q && a.spot.tile < b.spot.tile;

interface Rated { from: ViewSpot[]; looks: Look[] }
const ratings = perSim<Map<number, Rated>>(() => new Map());
function looksAt(s: Sim, e: Exhibit): Look[] {
  const all = ratings(s), from = nearbyViews(s, e.id), was = all.get(e.id);
  if (was && was.from === from) return was.looks;
  const looks = from.map((spot): Look => ({ spot, q: worth(s, spot), why: inTheWay(s, e, spot) }));
  all.set(e.id, { from, looks });
  return looks;
}
function inTheWay(s: Sim, e: Exhibit, p: ViewSpot): Look['why'] {
  const w = s.state.world, up = lookoutOpen(s, p), x = up ? p.x : tx(w, p.tile) + 0.5, y = up ? p.y : ty(w, p.tile) + 0.5, deck = up && !screenedHut(s.d.byId.building(p.via)!.def);
  const view = (plants: boolean, fences: boolean, roofs = true) => judge(s, x, y, e.tiles, deck, plants, fences, roofs).sum, clear = view(false, false);
  if ((up ? view(true, true) : p.sum) >= clear * LEFT) return null;
  const green = clear - view(true, false);
  if (worse(green, clear - view(false, true)) === 'fence') return 'fence';
  return clear - view(true, false, false) >= green / 2 ? 'plants' : 'building';
}
/** The tiles of path near an exhibit that guests can walk to from the gate. */
export function viewsOf(s: Sim, exhibit: number): Look[] {
  const e = s.d.byId.exhibit(exhibit); if (!e) return [];
  const steps = field(s, entranceTile(s));
  return looksAt(s, e).filter(l => steps[l.spot.tile] < FAR);
}

/** For every tile of the map: how good the best view from there is, -1 where there is nothing near or no way to it, and what spoils it, 0 for nothing, 1 for plants or a building, 2 for a fence. */
export interface Views { key: string; q: Float32Array; why: Uint8Array }
const fields = perSim<Views>(() => ({ key: '', q: new Float32Array(0), why: new Uint8Array(0) }));
/** `only`: just the views of this exhibit. Shared, and kept until something is built: do not change it. */
export function viewField(s: Sim, only = 0): Views {
  const f = fields(s), v = s.d.versions, w = s.state.world, n = w.w * w.h;
  const key = [only, n, pathRevision(s), v.terrain + v.paths + v.barriers + v.props + v.buildings + v.exhibits].join('/');
  if (f.key === key) return f;
  if (f.q.length !== n) { f.q = new Float32Array(n); f.why = new Uint8Array(n); }
  f.key = key; f.q.fill(-1); f.why.fill(0);
  for (const id of ratings(s).keys()) if (!s.d.byId.exhibit(id)) ratings(s).delete(id);
  const top = new Map<number, Look>();
  for (const e of s.state.exhibits) if (!only || e.id === only) for (const l of viewsOf(s, e.id)) { const was = top.get(l.spot.tile); if (!was || beats(l, was)) top.set(l.spot.tile, l); }
  for (const [tile, { q, why }] of top) { f.q[tile] = q; f.why[tile] = why === 'fence' ? 2 : why ? 1 : 0; }
  return f;
}
/** The best place there is to watch an exhibit from, or null when guests can walk to none. */
export function bestView(s: Sim, exhibit: number): Look | null {
  let best: Look | null = null;
  for (const l of viewsOf(s, exhibit)) if (!best || beats(l, best)) best = l;
  return best;
}
/** What guests get of an exhibit from the places where they stop. 'ok': one of them at least shows the animals. 'cut': only one on a path that does not reach the gate does.
 *  A block: they can walk up and still see next to nothing, and this is what is in the way. 'none': there is nowhere to stand. */
export function lookIn(s: Sim, exhibit: number): 'none' | 'cut' | 'ok' | Block {
  const e = s.d.byId.exhibit(exhibit); if (!e) return 'none';
  const w = s.state.world, steps = field(s, entranceTile(s)), shows = (p: ViewSpot) => {
    const up = lookoutOpen(s, p);
    return up ? makesOut(s, p.x, p.y, e, !screenedHut(s.d.byId.building(p.via)!.def)) : makesOut(s, tx(w, p.tile) + 0.5, ty(w, p.tile) + 0.5, e, false);
  };
  const spots = viewSpotInfo(s, exhibit), reached = (p: ViewSpot) => steps[p.tile] < FAR;
  const best = bestView(s, exhibit), near = spots.filter(reached);
  // Where little is in the way at the best spot there is no wall to speak of, even if most of the ground lies behind something.
  if (near.length && !best?.why || near.some(shows)) return 'ok';
  if (spots.some(p => !reached(p) && shows(p))) return 'cut';
  // The best spot is where most of them stop, so the reason there is the one they give.
  return best?.why ?? (viewing(s, exhibit) === 'cut' ? 'cut' : 'none');
}

const NOW = { far: ' Right now the animals are far from the path.', plants: ' Right now plants or buildings hide some of the animals.', fence: ' From other spots the fence is hard to see through.' };
/** One line for an exhibit guests can look into: where the best spot is, or what spoils even that one. Empty while they get to see nothing, which the list of what it still needs explains. */
export function viewLine(s: Sim, exhibit: number): string {
  const e = s.d.byId.exhibit(exhibit), best = bestView(s, exhibit);
  if (!e || !best || lookIn(s, exhibit) !== 'ok') return '';
  const w = s.state.world, { spot: p, why } = best, n = e.tiles.length, x = tx(w, p.tile), y = ty(w, p.tile);
  let mx = 0, my = 0;
  for (const t of e.tiles) { mx += tx(w, t) / n; my += ty(w, t) / n; }
  const up = lookoutOpen(s, p) && s.d.byId.building(p.via), where = `the ${up ? BUILDINGS[up.def].name.toLowerCase() : 'path'} on the ${sideOf(x - mx, y - my)} side`;
  if (why === 'plants') return `Plants are in the way at the best spot, ${where}. Clear some of them.`;
  if (why === 'building') return `A building is in the way at the best spot, ${where}. Move it, or build a path on another side.`;
  if (why === 'fence') return `The fence is hard to see through at the best spot, ${where}. Use one that guests can see through.`;
  if (!up && viewsOf(s, exhibit).every(l => e.tiles.every(t => dist(tx(w, l.spot.tile), ty(w, l.spot.tile), tx(w, t), ty(w, t)) >= 2.5))) return `Guests stand far back. The best spot is ${where}, and a path right next to the fence would show them more.`;
  // What is wrong at the moment only matters where guests really have been getting a poor look.
  const steps = field(s, entranceTile(s)), now = (e.look ?? 100) < POOR ? whyUnseen(s, exhibit, viewSpots(s, exhibit).filter(t => steps[t] < FAR)) : null;
  return `The best view is from ${where}.${now ? NOW[now] : ''}`;
}
