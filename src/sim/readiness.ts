import { homeSpecies } from './coastal.ts';
// Is this exhibit ready for animals? A short list anybody can read: the fence, the ground and plants, water, shelter, room, how those who live there get along, somebody to feed them, and a path for guests.
// Nothing new is measured here. Every row asks the same question the advice, the alarms and the staff ask, so that the list and the sentences under it never disagree.
import type { Sim, SpeciesId, StaffRole, SuitabilityPart } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { holds } from './animal-escape.ts';
import { spoken } from './animal-names.ts';
import { FINE, type Tip } from './advice.ts';
import { FILTER_REACH, hasFilter } from './exhibits.ts';
import { JOB, serves } from './staff-jobs.ts';
import { exhibitSpecies, plannedNumber } from './adoption.ts';
import { couple, groupForecast, plannedCounts } from './suitability.ts';
import { shutLookout } from './paths.ts';
import { bestView, lookIn } from './views.ts';
import { isTreetop } from '../core/treetops.ts';

export type ReadyKey = 'fence' | 'ground' | 'water' | 'shelter' | 'room' | 'neighbors' | 'group' | 'carer' | 'viewing' | 'climbing';
/** One row. `text` is a whole sentence either way. A row that is not done carries `tip`, the same kind of advice the zookeeper gives, which says what cures it, and `ask`, the cure in a few words for a line that lists several. */
export interface ReadyRow { key: ReadyKey; label: string; done: boolean; text: string; tip?: Tip; ask?: string }
/** `species` are those who live here, or all the species the player plans for. `ready` is true when somebody is named and every row is done. */
export interface Readiness { species: SpeciesId[]; planned: boolean; tank: boolean; rows: ReadyRow[]; left: number; ready: boolean }

/** A part of the suitability this good is done: the mark below which an animal is short of something. From here up to FINE, where the zookeeper stops bringing it up, a row is done and says no more than 'good enough'. */
export const GOOD = 75;
const FAIR = 'Good enough for now.';
const upper = (t: string) => t[0].toUpperCase() + t.slice(1);
const list = (l: string[]) => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] ?? '';

/** The sentences about where guests stand, for the list and for the Guests tab alike. */
export const VIEW_SAYS = { none: 'Guests have nowhere to stand. Build a path right next to the fence.', cut: 'The path next to this exhibit does not reach the front gate. Join it to the main path.', ok: 'Guests can walk up and look in.', shut: 'The lookout here is closed, and it has the only view. Open it so guests can see in.',
  plants: 'Guests can walk up, but plants block the view. Clear some of them.', building: 'Guests can walk up, but a building blocks the view. Move it, or build a path on another side.', fence: 'Guests can walk up, but the fence blocks the view. Use one they can see through.' } as const;

/** Who feeds and cleans here: zookeepers, or marine specialists for a tank. `mine` are those who come to this exhibit, `named` those of them it was given to, `hired` everybody with the job wherever they work. */
export function carersOf(s: Sim, exhibit: number): { role: StaffRole; hired: number; mine: Sim['state']['staff']; named: Sim['state']['staff'] } {
  const e = s.d.byId.exhibit(exhibit), role: StaffRole = e?.tank ? 'aquarist' : 'keeper', all = s.state.staff.filter(p => p.role === role), mine = all.filter(p => serves(p, exhibit));
  return { role, hired: all.length, mine, named: mine.filter(p => p.assigned.length > 0) };
}

/** The list for one exhibit, in the order a builder would go through it. `intended` is the species the player plans to keep, and only counts while nobody lives there.
 *  Rows that depend on who lives there are left out until somebody is named, and so are water and shelter for animals that want neither.
 *  An explicit group plan can also be checked for company before adoption. */
export function readiness(s: Sim, exhibit: number, intended?: SpeciesId): Readiness | null {
  const e = s.d.byId.exhibit(exhibit); if (!e) return null;
  const herd = s.d.animalsIn(exhibit), species = exhibitSpecies(e, herd, intended);
  const planned = !herd.length && species.length > 0, lived = herd.length ? species : [];
  const counts = plannedCounts(e, planned ? species : []);
  const fits = [...groupForecast(s, e, counts, !!e.family, FINE)].map(([id, fit]) => ({ id, fit }));
  const rows: ReadyRow[] = [], who = species.length > 1 ? 'them' : spoken(species[0] ?? 'lion')[1], They = species.length > 1 ? 'They' : upper(who);
  /** The worst of some parts over everybody, by the points it costs. Null when all of them are good, undefined when none applies. */
  const worst = (...keys: SuitabilityPart['key'][]) => {
    let best: { p: SuitabilityPart; id: SpeciesId } | null | undefined, lost = 0; fair = false;
    for (const { id, fit } of fits) for (const p of fit.parts) { if (!keys.includes(p.key)) continue; best ??= null; if (p.score < FINE) fair = true; const l = (GOOD - p.score) * p.weight; if (p.score < GOOD && p.advice && l > lost && !(p.key === 'social' && couple(s, exhibit, id))) { lost = l; best = { p, id }; } }
    return best;
  };
  let fair = false;                     // good enough to be done, and still something the zookeeper may bring up: the row must not say more than that
  const part = (key: ReadyKey, label: string, good: string, ask: (k: SuitabilityPart['key'], id: SpeciesId) => string, ...keys: SuitabilityPart['key'][]) => {
    const w = worst(...keys); if (w === undefined) return;
    rows.push(w ? { key, label, done: false, text: w.p.advice, ask: ask(w.p.key, w.id), tip: { key: w.p.key, text: w.p.advice, gain: 1, species: w.id } } : { key, label, done: true, text: fair ? FAIR : good });
  };

  if (species.length) {
    // The wrong kind of home comes before any fence: water animals in a tank, the others on land.
    const wet = species.find(id => homeSpecies(id,e.tank).water === 'aquatic' && !e.tank), dry = species.find(id => SPECIES[id].water !== 'aquatic' && e.tank), out = e.tank ? undefined : species.map(id => holds(s, exhibit, id)).find(h => !h.ok);
    const text = wet ? `${upper(spoken(wet)[1])} live in water. Make a tank with aquarium glass all the way around.` : dry ? `This is a tank. ${upper(spoken(dry)[1])} need dry land.` : out ? upper(out.reason) : '';
    rows.push(text ? { key: 'fence', label: e.tank ? 'Glass' : 'Fence', done: false, text, ask: wet ? 'make a tank' : dry ? 'build a fence on land' : 'build a stronger fence', tip: { key: 'fence', text, gain: 1 } }
      : { key: 'fence', label: e.tank ? 'Glass' : 'Fence', done: true, text: e.tank ? 'There is glass all the way around.' : `It holds ${who}.` });
    part('ground', 'Ground and plants', `${They} like it.`, k => k === 'terrain' ? 'change the ground' : 'change the plants', 'terrain', 'foliage');
  }
  if (e.tank) {
    // A tank takes the water of whoever comes first, so the kind of water only matters once somebody lives there.
    const salt = lived.find(id => SPECIES[id].salinity && SPECIES[id].salinity !== e.salinity), wrong = salt ? fits.find(x => x.id === salt)?.fit.parts.find(p => p.key === 'water')?.advice : '';
    const text = wrong || (hasFilter(s, e) ? '' : `Build a water filter within ${FILTER_REACH} tiles.`);
    rows.push(text ? { key: 'water', label: 'Water', done: false, text, ask: wrong ? 'change the water' : 'build a water filter', tip: wrong ? { key: 'water', text, gain: 1 } : { key: 'water', text, gain: 1, cure: 'filter' } } : { key: 'water', label: 'Water', done: true, text: 'A water filter reaches it.' });
  } else part('water', 'Water', 'There is enough water.', () => 'add water', 'water');
  if (species.some(isTreetop)) part('climbing', 'Climbing', 'They can travel along the ropes.', () => 'put up climbing poles', 'enrichment');
  part('shelter', 'Shelter', 'There is a place to sleep.', () => 'add a shelter', 'shelter');
  part('room', 'Room', 'There is room for all of them.', () => 'make it bigger', 'space');
  if (lived.length || planned && (e.groups || e.community)) {
    part('neighbors', 'Neighbors', 'They all get along.', () => 'separate the animals', 'company');
    const size = (id: SpeciesId) => planned ? plannedNumber(id, e.groups) : herd.filter(a => a.species === id).length;
    part('group', 'Group', species.every(id => SPECIES[id].groupMax === 1) ? `${They} like to live alone.` : 'Nobody is lonely.', (_, id) => size(id) < SPECIES[id].groupMin ? 'adopt some company' : 'move some out', 'social');
  }

  const c = carersOf(s, exhibit), job = JOB[c.role], jobs = `${job}s`;
  if (c.mine.length) rows.push({ key: 'carer', label: upper(job), done: true, text: c.named.length ? `${list(c.named.map(p => p.name))} look${c.named.length > 1 ? '' : 's'} after it.` : `Your ${c.mine.length > 1 ? `${jobs} come` : `${job} comes`} by.` });
  else {
    const text = !c.hired ? (herd.length ? `Nobody feeds these animals. Hire a ${job}!` : `There is nobody to feed them yet. Hire a ${job}.`) : herd.length ? `Nobody is assigned to feed these animals. Give them a ${job}.` : `Your ${c.hired > 1 ? `${jobs} all look` : `${job} looks`} after other exhibits. Give this one a ${job}.`;
    rows.push({ key: 'carer', label: upper(job), done: false, text, ask: c.hired ? `assign a ${job}` : `hire a ${job}`, tip: { key: 'food', text, gain: 1, cure: c.hired ? 'assign' : 'hire', role: c.role } });
  }
  const seen = lookIn(s, exhibit), shut = seen !== 'ok' && shutLookout(s, exhibit), path = seen === 'none' || seen === 'cut';      // a path that is there already is no cure for a wall
  if (shut) rows.push({ key: 'viewing', label: 'Guests', done: false, text: VIEW_SAYS.shut, ask: 'open the lookout', tip: { key: 'view', text: VIEW_SAYS.shut, gain: 1, cure: 'open' } });
  else if (seen === 'ok') rows.push({ key: 'viewing', label: 'Guests', done: true, text: bestView(s, exhibit)?.why ? FAIR : VIEW_SAYS.ok });      // the Guests tab says what is in the way
  else if (!path) rows.push({ key: 'viewing', label: 'Guests', done: false, text: VIEW_SAYS[seen], ask: 'open up the view', tip: { key: seen === 'plants' ? 'foliage' : seen === 'fence' ? 'fence' : 'view', text: VIEW_SAYS[seen], gain: 1 } });
  else rows.push({ key: 'viewing', label: 'Guests', done: false, text: VIEW_SAYS[seen], ask: seen === 'cut' ? 'join the path to the gate' : 'build a path for guests', tip: { key: 'view', text: VIEW_SAYS[seen], gain: 1 } });

  const left = rows.filter(r => !r.done).length;
  return { species, planned, tank: e.tank, rows, left, ready: species.length > 0 && !left };
}
/** What is still to do, in one line: 'hire a zookeeper and build a path for guests'. No more than `most` things, the first on the list first. */
export const stillToDo = (r: Readiness, most = 2): string => list(r.rows.filter(x => !x.done).slice(0, most).map(x => x.ask!));
