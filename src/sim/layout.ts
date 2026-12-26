import { homeSpecies } from './coastal.ts';
// How an exhibit is laid out, as its animals find it when they walk about: what lies across their way, which doors are blocked, how much of the ground is
// left to walk on, and whether a shy one has a corner to itself. It reads the ground the animals themselves go by (animal-nav.ts) and changes nothing.
// Layout adds no penalty. Animals climb or wade between patches of ground. Springs need an open side for a soak.
import type { Building, Exhibit, Sim, SpeciesId } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { CANOPY_BIRDS } from '../core/canopy.ts';
import { edgeTiles, tileEdges } from '../core/grid.ts';
import { exhibitSpecies } from './adoption.ts';
import { buildStamp, perSim } from './animal-memory.ts';
import { fitsIn, REFUGE, SETTLED_AT } from './animal-mind.ts';
import { spoken } from './animal-names.ts';
import { groundOf, HARD, maskFor, ROCK, wallsOf, walkTo, WATER } from './animal-nav.ts';
import { buildingTiles } from './derive.ts';
import { familyAt, isShy } from './exposure.ts';
import { connected, viewSpotInfo } from './paths.ts';
import { count } from './suitability.ts';
import { groves, snag, treetops } from './treetops.ts';
import { isTreetop, REACH } from '../core/treetops.ts';
import { springWarning } from './spring-access.ts';

/** `tiles` is the ground it is about, `text` what happens there and then the cure. */
export interface Finding { key: 'door' | 'spring' | 'cut' | 'crowded' | 'quiet' | 'ropes'; tiles: number[]; text: string }

const NOOK = 4;                         // fewer tiles than this behind a rock, or than one in 25, and nobody misses them
const CORNER = 0.25;                    // a piece this small is a corner and not half of it
const CROWDED = 0.5;                    // share of the ground that should be left to walk on, less the water they want anyhow
const list = (l: string[]) => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] ?? '';
const upper = (t: string) => t[0].toUpperCase() + t.slice(1);
/** What flags on some ground stand for, in words, the most common first. */
const NAMES: [number, string][] = [[WATER, 'water'], [ROCK, 'big rocks'], [~(WATER | ROCK), 'buildings']];
const named = (solid: Uint8Array, tiles: readonly number[], least = 0) => NAMES.map(([f, name]) => ({ name, n: tiles.filter(t => solid[t] & f).length })).filter(x => x.n > least).sort((a, b) => b.n - a.n).map(x => x.name);

const cache = perSim(() => new Map<number, { key: string; found: Finding[] }>());
/** What is worth knowing about the layout for those who live here, or else for all those planned. With nobody named it says only what is true for any animal. */
export function layout(s: Sim, exhibit: number): Finding[] {
  const e = s.d.byId.exhibit(exhibit); if (!e || e.tank) return [];             // swimmers in a tank pass over everything
  const ids = exhibitSpecies(e, s.d.animalsIn(exhibit));
  const all = cache(s), key = `${buildStamp(s)} ${s.d.versions.paths} ${ids.join()}`, was = all.get(exhibit); if (was?.key === key) return was.found;
  const land = ids.filter(id => homeSpecies(id,e.tank).water !== 'aquatic'), found = ids.length && !land.length ? [] : [...doors(s, e, land), ...cut(s, e, land), ...crowded(s, e, land), ...quiet(s, e, land), ...ropes(s, e, land)];
  if (all.size > s.state.exhibits.length + 8) all.clear();
  all.set(exhibit, { key, found }); return found;
}
/** Climbing poles that no rope joins to the rest, for those who live up there, with what is in the way when something is. */
function ropes(s: Sim, e: Exhibit, ids: readonly SpeciesId[]): Finding[] {
  if (!ids.some(isTreetop) || !treetops(s).stops.size) return [];
  const [main, ...rest] = groves(s, e.id); if (!rest.length) return [];
  const cut = rest.flat(), w = s.state.world, gap = cut.flatMap(a => main.map(b => ({ a, b, d: Math.hypot(a.x - b.x, a.y - b.y) }))).sort((p, q) => p.d - q.d || p.a.id - q.a.id)[0];
  const why = gap.d <= REACH ? snag(s, gap.a, gap.b) : '';
  return [{ key: 'ropes', tiles: cut.map(p => Math.floor(p.y) * w.w + Math.floor(p.x)), text: `${cut.length > 1 ? 'These climbing poles have' : 'This climbing pole has'} no rope to the others. ${why ? `${why} Move one of the two.` : 'Put one more between them, no more than 5 tiles from each.'}` }];
}
/** What stops these animals. Water counts as soon as one of them cannot swim. */
const flagsFor = (ids: readonly SpeciesId[]) => ids.reduce((m, id) => m | maskFor(SPECIES[id], false), maskFor(SPECIES.penguin, false));

/** Shelters with no usable front door and springs with no way in over the rim. */
function doors(s: Sim, e: Exhibit, ids: readonly SpeciesId[]): Finding[] {
  const w = s.state.world, { solid, walled } = groundOf(s), out: Finding[] = [], here = new Set(e.tiles.map(t => s.d.buildingAt[t]).filter(Boolean));
  for (const id of here) {
    const b = s.d.byId.building(id); if (!b) continue;
    if (b.def === 'hot_spring') {
      const text = springWarning(s, b);
      if (text) out.push({ key: 'spring', tiles: buildingTiles(w, b), text });
      continue;
    }
    if (!BUILDINGS[b.def].shelter) continue;
    const users = ids.filter(k => fitsIn(b, SPECIES[k])); if (ids.length && !users.length) continue;
    const mask = flagsFor(users), stop = mask & (HARD | ROCK | WATER), { front } = wallsOf(w, b), tiles = buildingTiles(w, b), outside = (k: number) => edgeTiles(w, k).find(t => !tiles.includes(t)) ?? -1;
    const open = front.some(k => { const t = outside(k); return t >= 0 && !w.barrier[k] && !walled[k] && !(solid[t] & stop); });
    if (open) continue;
    const name = BUILDINGS[b.def].name.toLowerCase(), t = front.map(outside), what = front.some(k => w.barrier[k]) ? 'a fence' : t.some(q => q >= 0 && solid[q] & ROCK) ? 'a big rock' : t.some(q => q >= 0 && solid[q] & stop & WATER) ? 'the water' : 'another building';
    const from = e.tiles.find(q => !(solid[q] & mask)), shut = from !== undefined && walkTo(s, from, tiles[0], mask) === Infinity;
    out.push({ key: 'door', tiles, text: shut ? `The front of the ${name} is up against ${what}, and animals cannot get in. Move it or turn it around.` : `The front of the ${name} is up against ${what}, so animals squeeze in at the side. Move it or turn it around.` });
  }
  return out;
}

/** Water, rocks or buildings right across the exhibit. The ways over them are those the animals use, from bridge() in animal-nav.ts. */
function cut(s: Sim, e: Exhibit, ids: readonly SpeciesId[]): Finding[] {
  const walkers = ids.filter(id => !CANOPY_BIRDS.has(id)); if (ids.length && !walkers.length) return [];       // birds that perch in trees fly across
  const w = s.state.world, { solid, over, walled } = groundOf(s), mask = flagsFor(walkers), mine = new Set(e.tiles), clear = (t: number) => !(solid[t] & mask);
  const beside = (t: number, walls = true) => { const k = tileEdges(w, t % w.w, (t / w.w) | 0); return [t - w.w, t + 1, t + w.w, t - 1].filter((q, i) => mine.has(q) && !w.barrier[k[i]] && !(walls && walled[k[i]])); };
  const pieces = (has: (t: number) => boolean, walls = true) => {
    const of = new Map<number, number>(), all: number[][] = [];
    for (const t of e.tiles) if (has(t) && !of.has(t)) { const l = [t]; of.set(t, all.length); for (const q of l) for (const r of beside(q, walls)) if (has(r) && !of.has(r)) { of.set(r, all.length); l.push(r); } all.push(l); }
    return { of, all };
  };
  const least = Math.max(NOOK, e.tiles.length / 25), size = (l: number[]) => l.length >= least, ground = pieces(clear), big = ground.all.map(size), n = big.filter(Boolean).length; if (n < 2) return [];
  // A crossing that only leads to a nook is left out, and so is one that only led to that.
  let ways = pieces(t => over[t] === 1 && !clear(t)).all.map(tiles => ({ tiles, ends: new Set(tiles.flatMap(t => beside(t)).map(t => ground.of.get(t)).filter((k): k is number => k !== undefined)) }));
  for (;;) { const on = ways.filter(x => [...x.ends].filter(k => big[k] || ways.some(y => y !== x && y.ends.has(k))).length > 1); if (on.length === ways.length) break; ways = on; }
  const tiles = ways.flatMap(x => x.tiles); if (!tiles.length) return [];
  // Blame one thing only when it would do it alone. The cure is for what they climb over, which may be another.
  const alone = [WATER, ROCK, ~(WATER | ROCK)].findIndex(f => pieces(t => !(solid[t] & mask & f), false).all.filter(size).length > 1), what = named(solid, tiles), sizes = ground.all.map(l => l.length), corner = n === 2 && Math.min(...sizes.filter((_, i) => big[i])) < CORNER * sizes.reduce((a, b) => a + b, 0), parts = n === 2 ? 'in two' : `into ${count(n)} parts`;
  const cause = ['The pond', 'Big rocks', 'Buildings'][alone], how = what.length > 1 ? 'have to scramble across here. Clear a way through.' : what[0] === 'water' ? `have to wade across here. Leave a dry way around${alone ? ' the water' : ' it'}.` : what[0] === 'big rocks' ? `have to scramble over ${tiles.length > 1 ? 'the rocks here. Take one' : 'a rock here. Take it'} away to open the way.` : 'have to squeeze through here. Move a building to open the way.';
  return [{ key: 'cut', tiles, text: `${corner ? cause ? `${cause} close${alone ? '' : 's'} off a corner of this exhibit` : 'One corner of this exhibit is closed off' : cause ? `${cause} cut${alone ? '' : 's'} this exhibit ${parts}` : `This exhibit is cut ${parts}`}. Animals ${how}` }];
}

/** Space is counted by the tile, whatever stands on it. This is how much of it they can really walk on. */
function crowded(s: Sim, e: Exhibit, ids: readonly SpeciesId[]): Finding[] {
  const { solid } = groundOf(s), mask = flagsFor(ids), taken = e.tiles.filter(t => solid[t] & mask), free = e.tiles.length - taken.length;
  const pond = mask & WATER ? Math.max(0, ...ids.map(id => (SPECIES[id].terrain.fresh ?? 0) + (SPECIES[id].terrain.salt ?? 0))) : 0;
  if (free >= CROWDED * (1 - pond) * e.tiles.length) return [];
  const what = named(solid, taken, taken.length * 0.15);
  return [{ key: 'crowded', tiles: taken, text: `Only ${free} of ${e.tiles.length} tiles are free to walk on. ${upper(list(what))} take${what.length === 1 && what[0] === 'water' ? 's' : ''} up the rest. Clear some of it.` }];
}

/** Shy animals settle where a family at the rail would leave them calm. The tiles are the best there is, for something to hide in. */
function quiet(s: Sim, e: Exhibit, ids: readonly SpeciesId[]): Finding[] {
  const shy = ids.filter(isShy), spots = shy.length ? viewSpotInfo(s, e.id).filter(v => connected(s, v.tile)) : []; if (!spots.length) return [];
  const w = s.state.world, { solid } = groundOf(s), worst = shy.reduce((a, b) => SPECIES[b].flight > SPECIES[a].flight ? b : a), sp = SPECIES[worst], mask = maskFor(sp, false), roomy = (b: Building | undefined) => !!b && fitsIn(b, sp);
  const at: { t: number; felt: number }[] = [];
  for (const t of e.tiles.slice().sort((a, b) => s.d.cover[b] - s.d.cover[a] || a - b)) {
    if (solid[t] & mask && !(s.d.cover[t] >= REFUGE && roomy(s.d.byId.building(s.d.buildingAt[t])))) continue;
    let felt = 0; for (const v of spots) felt = Math.max(felt, familyAt(s, v, t % w.w + 0.5, ((t / w.w) | 0) + 0.5, sp.flight));
    if (felt <= 100 - SETTLED_AT) return [];
    at.push({ t, felt });
  }
  if (!at.length) return [];
  const best = at.sort((a, b) => a.felt - b.felt || a.t - b.t).slice(0, 3).map(x => x.t);
  return [{ key: 'quiet', tiles: best, text: `${upper(spoken(worst)[1])} are shy, and guests get close to every spot in here. Put thick trees or bushes here to hide in, or a solid fence on one side.` }];
}
