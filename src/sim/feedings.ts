import { EVENT_LEAD } from '../core/events.ts';
// Public feeding talks. A guide must walk to the station. The animals eat
// only from their own food pile, using their normal navigation and appetite.
import type { Animal, Building, Sim, Staff } from '../core/types.ts';
import { TICKS_PER_DAY } from '../core/types.ts';
import { BUILDINGS } from '../content/index.ts';
import { tx, ty } from '../core/grid.ts';
import { doorTile, entranceTile, field, pathDistance, viewSpotInfo } from './paths.ts';

export const LEAD = EVENT_LEAD;
// A listed talk may bring visitors from the other side of the zoo.
// Check staff travel before the regular audience invitation opens.
export const setupLead = (b:Building)=>b.inGuide && (b.feeding?.days??14)>=14 ? LEAD+100 : LEAD;
const LATE = 23; // hear more than two thirds of a talk, even from a nearby bench
export const FEEDING_LENGTH = 70;
type Schedule = NonNullable<Building['feeding']>;
export function program(s: Sim, b: Building): Schedule {
  return b.feeding ??= { days: 14, next: s.state.tick + (b.eventDelay??LEAD), until: 0, exhibit: 0, tile: -1,
    animal: 0, guide: 0, sessions: 0, last: 0, watched: 0 };
}

const sites = new WeakMap<Sim, { version: number; stations: Building[] }>();
export function stations(s: Sim): Building[] {
  const v = s.d.versions.buildings;
  let book = sites.get(s);
  if (!book || book.version !== v) {
    book = { version: v, stations: s.state.buildings.filter(b => b.def === 'encounter') };
    sites.set(s, book);
  }
  return book.stations;
}

/** Distance along an open walk matters. A neighboring path on the other
 * side of a fence or an island of disconnected paving does not qualify. */
export function nearestExhibit(s: Sim, b: Pick<Building, 'x' | 'y' | 'rot' | 'def'>, tile = doorTile(s, b)) {
  if (tile < 0 || !Number.isFinite(pathDistance(s, tile, entranceTile(s)))) return 0;
  const w = s.state.world, radius = BUILDINGS.encounter.radius!, walk = field(s, tile);
  let best = 0, distance = radius + 1;
  for (const e of s.state.exhibits) {
    if (!s.d.animalsIn(e.id).length || !e.tiles.some(t =>
      Math.abs(tx(w, t) - tx(w, tile)) + Math.abs(ty(w, t) - ty(w, tile)) <= radius + 3)) continue;
    for (const v of viewSpotInfo(s, e.id)) {
      const d = walk[v.tile];
      if (d < distance) { distance = d; best = e.id; }
    }
  }
  return best;
}
export const due = (s: Sim, f: Schedule) => s.state.tick >= f.next - LEAD && s.state.tick < (f.until || f.next);
export const inviting = (s: Sim, b: Building, arrival: number, atDoor=false) => {
  const f = b.feeding;
  return !!(b.open && f?.guide && f.exhibit && arrival >= f.next - (atDoor?LEAD:80) && arrival <= f.next + LATE && s.d.byId.staff(f.guide));
};
export const hosting = (s: Sim, p: Staff) => stations(s).find(b => b.open && b.feeding?.exhibit === p.task.id &&
  b.feeding.tile === p.task.tile && s.state.tick>=b.feeding.next-setupLead(b) && s.state.tick<(b.feeding.until||b.feeding.next));

function inPlace(p: Staff, f: Schedule) {
  return p.role === 'educator' && p.state === 'work' && p.task.type === 'talk' && p.task.id === f.exhibit && p.task.tile === f.tile;
}
const willing = (a: Animal, now: number) => !a.sick && !a.escaped && a.sedated <= now && a.composure > 30 &&
  a.act !== 'sleep' && a.act !== 'hide' && a.act !== 'show' && a.act !== 'court' && a.plan !== 'leave';

function release(s: Sim, f: Schedule, completed: boolean) {
  const who = s.d.byId.animal(f.animal), guide = s.d.byId.staff(f.guide);
  if (who) who.offeredUntil = undefined;
  if (guide && inPlace(guide, f)) guide.until = s.state.tick;
  if (completed) {
    f.sessions++; f.last = f.next; f.watched = f.animal;
  }
  f.next = Math.max(f.next + f.days * TICKS_PER_DAY, s.state.tick + 1);
  f.until = f.guide = f.animal = 0;
}

export function tickFeedings(s: Sim) {
  const now = s.state.tick;
  for (const b of stations(s)) {
    const f = program(s, b);
    if (!b.open) { if (f.until || f.guide) release(s, f, false); continue; }
    if (!f.until && now > f.next) f.next = now + LEAD;
    const advance=setupLead(b);
    if (!f.until && (f.next - now === advance || (f.tile<0&&f.next-now===advance-1) || f.next - now === LEAD || (now % 17 === 0 && f.next - now < LEAD) || now === f.next)) {
      f.tile = doorTile(s, b);
      f.exhibit = nearestExhibit(s, b, f.tile);
    }
    if (now < f.next - LEAD) continue;
    const at = f.exhibit && f.tile >= 0 && f.tile === doorTile(s, b) && s.d.byId.exhibit(f.exhibit);
    const guide = at && s.state.staff.find(p => inPlace(p, f));
    f.guide = guide ? guide.id : 0;
    if (f.until) {
      const visible = !!guide && (now % 10 !== 0 && now < f.until || nearestExhibit(s, b, f.tile) === f.exhibit);
      if (!visible || now >= f.until) release(s, f, visible);
      continue;
    }
    if (now < f.next) continue;
    if (!at || !guide) { release(s, f, false); continue; }

    // A talk can still cover the diet when nobody wants a snack.
    // Never wake, force-feed or summon an animal that is hiding.
    f.until = now + FEEDING_LENGTH;
    const a = s.d.animalsIn(at.id).filter(a => willing(a, now)).sort((a, b) => a.hunger - b.hunger)[0];
    f.animal = a?.id ?? 0;
    if (a && at.food > 0.05 && a.hunger < 84 && a.act !== 'eat' && a.plan !== 'feed') {
      a.offeredUntil = f.until;
      a.actUntil = now;
    }
  }
}
