import { EVENT_LEAD } from '../core/events.ts';
import type { Building, Sim } from '../core/types.ts';

/** A building that only changes its place gets a new number, because guests and staff on their way go by the old one. It keeps
 *  everything the player gave it and all it has been through. A show or a talk under way ends, and the next one leaves time to gather. */
export function carryOver(s: Sim, next: Building, was: Building): void {
  const { price, open, condition, income, incomeLast, used, litterLoad } = was, soon = s.state.tick + EVENT_LEAD;
  Object.assign(next, { price, open, condition, income, incomeLast, used, litterLoad });
  if (was.sticks !== undefined) next.sticks = was.sticks;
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
