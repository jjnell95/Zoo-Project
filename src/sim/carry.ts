import type {} from './shows.ts';      // declares toldShow
import { EVENT_LEAD } from '../core/events.ts';
import { copyVisits } from '../core/visiting.ts';
import type { Building, Exhibit, Rot, Sim } from '../core/types.ts';
import { setPlan } from './adoption.ts';

/** A building that only changes its place gets a new number, because guests and staff on their way go by the old one. It keeps
 *  everything the player gave it and all it has been through. A show or a talk under way ends, and the next one leaves time to gather. */
export function carryOver(s: Sim, next: Building, was: Building): void {
  const { price, open, condition, income, incomeLast, used, litterLoad } = was, soon = s.state.tick + EVENT_LEAD;
  Object.assign(next, { price, open, condition, income, incomeLast, used, litterLoad });
  if (was.sticks !== undefined) next.sticks = was.sticks;
  if (was.pins !== undefined) next.pins = was.pins;
  if (was.toldShow !== undefined) next.toldShow = was.toldShow;
  // Copies, because undo holds on to the old building.
  if (was.gallery) next.gallery = structuredClone(was.gallery);
  if (was.watch) next.watch = structuredClone(was.watch);
  if (was.lines) next.lines = structuredClone(was.lines);
  if (was.linesLast) next.linesLast = structuredClone(was.linesLast);
  if (was.award) next.award = was.award;
  if (was.program) next.program = structuredClone(was.program);
  if (was.inGuide) next.inGuide = true;
  if (was.eventDelay) next.eventDelay = was.eventDelay;
  if (was.show) {
    // An extra show the player called stands in front of the regular date. Without one, a stadium that plays only when asked goes back to waiting.
    const { called, reserved, bill: _, ...show } = was.show, date = !called ? show.next : reserved ?? (was.program?.days === 0 ? 0 : soon);
    next.show = { ...show, next: date ? Math.max(date, soon) : 0, until: 0, tank: 0, performers: [] };
  }
  if (was.feeding) next.feeding = { ...was.feeding, next: Math.max(was.feeding.next, soon), until: 0, exhibit: 0, tile: -1, animal: 0, guide: 0 };
}

/** Undoing a move later on puts the old building back, with what has become of it since. What is gone by now stays gone. */
export function carryBack(s: Sim, old: Building, live: Building): void {
  for (const k of ['sticks', 'award', 'program', 'inGuide', 'eventDelay', 'show', 'feeding', 'lines', 'linesLast', 'gallery', 'watch'] as const) delete old[k];
  carryOver(s, old, live);
}

/** The same for an exhibit. Call it before the undo, and the result once the old fences stand. `turn`: how the move turned it. */
export function roomBack(live: Exhibit, turn: { rot: Rot; flip?: boolean }): (old: Exhibit) => void {
  const { name, salinity, waterQuality, food, dirt, donations, donationsLast, viewers, viewersLast, spent, spentLast, standing } = live;
  const plan = { ...live }, { viewPlan } = plan, { flip } = turn;
  // A mirrored turn is its own way back.
  const rot = (flip ? turn.rot : (4 - turn.rot) % 4) as Rot, side = viewPlan?.side;
  const visits = (v: Exhibit['watching']) => v && copyVisits(v, undefined, rot, flip), watching = visits(live.watching), watchingLast = visits(live.watchingLast);
  return old => {
    Object.assign(old, { name, salinity, waterQuality, food, dirt, donations, donationsLast, viewers, viewersLast, spent, spentLast, standing, watching, watchingLast });
    old.viewPlan = viewPlan && (side === undefined ? viewPlan : { ...viewPlan, side: ((rot + (flip ? 4 - side : side)) % 4) as Rot });
    setPlan(old, plan);
  };
}
