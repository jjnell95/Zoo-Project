// A breakout, from the first dangerous animal over the fence to the all clear. It is worked out from the animals as they stand each tick,
// because five different places can set one loose: a fence that gives, one taken down by hand, a save that lost its exhibit, a birth
// to a loose mother, and a vet who had to put one down on the way. The record only remembers what cannot be seen afterwards: when it
// began, who has been out, and who carried them. It makes no random draw and changes nothing else, so a zoo plays out the same with it.
import type { Animal, Sim } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';

/** `out`: everybody who has been loose in this one, in the order they got out. `quiet`: ticks in a row with nobody out and nobody on a
 *  trolley. `by`: the last of the staff seen carrying one of them. */
export interface Emergency { since: number; out: number[]; quiet?: number; by?: string }
/** Brought home by the staff, back behind a fence some other way, or not coming back at all. */
export type Ending = 'caught' | 'fenced' | 'gone';
declare module '../core/types.ts' {
  interface GameState { emergency?: Emergency }
  interface SimEvents {
    /** `animals`: who it is about now. For `over`, everybody who was out, with how many of them are no longer in the zoo. */
    emergency: { state: 'begun' | 'grown' } & { animals: number[] } | { state: 'over'; animals: number[]; ending: Ending; lost: number; by?: string; since: number };
  }
}

/** An animal counts as home for a moment while it is wheeled through its own gate, so the all clear waits this many ticks. */
export const QUIET = 10;

/** Dangerous to guests and able to walk among them. A shark on the path is a sad thing and no emergency. The young count: nobody at the gate asks its age. */
export const alarming = (a: Animal): boolean => a.escaped && !a.exhibit && SPECIES[a.species].danger >= 2 && SPECIES[a.species].water !== 'aquatic';

/** Who is out, the most dangerous first, and among equals the one that is awake. It only reads, so a paused game can ask. */
export function breakout(s: Sim): Animal[] {
  const now = s.state.tick, awake = (a: Animal) => (a.sedated > now ? 0 : 1);
  return s.state.animals.filter(alarming).sort((a, b) => SPECIES[b.species].danger - SPECIES[a.species].danger || awake(b) - awake(a) || a.id - b.id);
}

/** Once a tick, after the staff have moved. */
export function tickEmergency(s: Sim): void {
  const st = s.state, loose = st.animals.filter(alarming);
  let em = st.emergency;
  if (!em && !loose.length) return;
  if (!em) {
    em = st.emergency = { since: st.tick, out: loose.map(a => a.id) };
    s.emit('emergency', { state: 'begun', animals: [...em.out] });
    return;
  }
  const added = loose.filter(a => !em.out.includes(a.id));
  if (added.length) { em.out.push(...added.map(a => a.id)); s.emit('emergency', { state: 'grown', animals: added.map(a => a.id) }); }
  const carrier = st.staff.find(p => p.duty?.carry && em.out.includes(p.duty.carry));
  if (carrier) em.by = carrier.name;
  if (loose.length || carrier) { delete em.quiet; return; }
  em.quiet = (em.quiet ?? 0) + 1;
  if (em.quiet < QUIET) return;
  const lost = em.out.filter(id => !s.d.byId.animal(id)).length;
  delete st.emergency;
  s.emit('emergency', { state: 'over', animals: em.out, ending: lost ? 'gone' : em.by ? 'caught' : 'fenced', lost, by: em.by, since: em.since });
}
