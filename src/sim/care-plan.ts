import type { Animal, Exhibit, Sim, Staff } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { edgeMid, tx, ty } from '../core/grid.ts';
import { served } from './animal-mind.ts';
import { exhibitRoom } from './suitability.ts';

export function residentsByExhibit(animals: readonly Animal[]) {
  const herds = new Map<number, Animal[]>();
  for (const a of animals) {
    const group = herds.get(a.exhibit);
    if (group) group.push(a);
    else herds.set(a.exhibit, [a]);
  }
  return herds;
}

const roleFor = (e: Exhibit) => e.tank ? 'aquarist' : 'keeper';
const jobSite = (s: Sim, p: Staff) => {
  const { type, id } = p.task;
  if (type === 'heal' || type === 'capture') return s.d.byId.animal(id)?.exhibit;
  if (type === 'clean' || type === 'feed' || type === 'filter' || type === 'dive') return id;
};

/** What cannot wait in one exhibit. Cheap enough to ask about every herd once a second. */
export function careNeeds(s: Sim, e: Exhibit, herd: readonly Animal[]) {
  const sick = herd.filter(a => a.sick).sort((a,b) => a.health - b.health);
  const low = herd.reduce<Animal | undefined>((a,b) => !a || a.hunger > b.hunger ? b : a, undefined);
  return { sick, low, empty: !!low && !served(s, low), hungry: !!low && low.hunger < 35, foul: e.tank && e.waterQuality < 55 };
}

/** Snapshot for the paused care desk. Job targets and permanent assignments
 * are different: a roaming vet can already be on the way to a patient. */
export function careSnapshot(s: Sim) {
  const herds = residentsByExhibit(s.state.animals);
  return s.state.exhibits.map(e => {
    const herd = herds.get(e.id) ?? [];
    const { sick, low, empty, hungry, foul } = careNeeds(s, e, herd);
    const dirty = e.dirt >= 45;
    const room = exhibitRoom(s,e,herd);
    const tight = room.now > e.tiles.length, growth = room.grown > e.tiles.length;
    const rank = (sick.length ? 500 : 0) + (hungry ? 180 : 0) + (empty ? 120 : 0)
      + (foul ? 120 : 0) + (dirty ? e.dirt : 0) + (tight ? 30 : growth ? 10 : 0);
    const active = s.state.staff.filter(p => jobSite(s,p) === e.id);
    const assigned = s.state.staff.filter(p => p.role === roleFor(e) && p.assigned.includes(e.id));
    // Same daily load as tickExhibits. Large animals in small spaces
    // need frequent visits even just after the floor has been cleaned.
    const load = herd.reduce((n,a) => n + .5 + SPECIES[a.species].size, 0);
    const daily = .8 * load / Math.sqrt(Math.max(4,e.tiles.length) / 20);
    return { e, herd, low, sick, empty, hungry, dirty, foul, room, tight, growth, rank, active, assigned, daily };
  }).sort((a,b) => b.rank - a.rank || b.daily - a.daily || a.e.id - b.e.id);
}
export type CareRow = ReturnType<typeof careSnapshot>[number];
export type Posting = { staff: number; exhibit: number };

/** Manual assignments can outlive the last animal in a habitat. Offer
 * a review only when there is another herd the worker could be helping.
 * A held post may be intentional, so it never enters the automatic plan. */
export function vacantPosts(s: Sim, rows = careSnapshot(s)) {
  const empty = new Set<number>(), busy = new Set<Staff['role']>();
  for (const row of rows) {
    if (row.herd.length) { busy.add(roleFor(row.e)); busy.add('vet'); }
    else empty.add(row.e.id);
  }
  return s.state.staff.filter(p => busy.has(p.role) && !p.dive && !p.diveFor && !p.duty?.carry &&
    p.assigned.length > 0 && p.assigned.every(id => empty.has(id)));
}

/** One local carer per occupied exhibit, with at least a quarter of each
 * team free for other calls. The reserve is based on the entire team, so
 * applying the suggestions twice cannot drain the remaining pool. */
export function carePlan(s: Sim, rows = careSnapshot(s)): Posting[] {
  const result: Posting[] = [], w = s.state.world;
  for (const role of ['keeper','aquarist'] as const) {
    const team = s.state.staff.filter(p => p.role === role);
    const reserve = Math.ceil(team.length / 4);
    const free = team.filter(p => !p.assigned.length && !p.dive && !p.diveFor && !p.duty?.carry);
    const priority = (r: CareRow) => r.daily + r.e.dirt / 25 + (r.empty || r.hungry ? 4 : 0);
    const sites = rows.filter(r => roleFor(r.e) === role && r.herd.length && !r.assigned.length)
      .sort((a,b) => priority(b) - priority(a));
    for (const { e } of sites) {
      if (free.length <= reserve) break;
      const gate = e.gate >= 0 ? edgeMid(w,e.gate) : { x: tx(w,e.tiles[0]) + .5, y: ty(w,e.tiles[0]) + .5 };
      const distance = (p: Staff) => jobSite(s,p) === e.id ? -1 : (p.x-gate.x)**2 + (p.y-gate.y)**2;
      free.sort((a,b) => distance(a) - distance(b) || a.id - b.id);
      result.push({ staff: free.shift()!.id, exhibit: e.id });
    }
  }
  return result;
}

const batches = new WeakMap<Sim, Posting[]>();
function stillAssigned(s: Sim, order: Posting) {
  const ids = s.d.byId.staff(order.staff)?.assigned;
  return ids?.length === 1 && ids[0] === order.exhibit;
}
export function canUndoCare(s: Sim) {
  return batches.get(s)?.every(order => stillAssigned(s,order)) ?? false;
}

/** The desk is paused. Recheck the entire selection before the first
 * assignment so stale suggestions never overwrite a manual change. */
export function postCare(s: Sim, orders: Posting[]): boolean {
  if (!orders.length || new Set(orders.map(o => o.staff)).size !== orders.length) return false;
  const current = new Map(carePlan(s).map(o => [o.staff, o.exhibit]));
  if (!orders.every(o => current.get(o.staff) === o.exhibit)) return false;
  for (const o of orders) s.apply({ type: 'assign', staff: o.staff, exhibits: [o.exhibit] });
  batches.set(s, orders.map(o => ({ ...o })));
  return true;
}
export function undoCare(s: Sim): boolean {
  if (!canUndoCare(s)) return false;
  for (const o of batches.get(s)!) s.apply({ type: 'assign', staff: o.staff, exhibits: [] });
  batches.delete(s);
  return true;
}
