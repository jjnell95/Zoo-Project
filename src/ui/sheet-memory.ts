// What the three big sheets remember, so that a look at the park does not cost the player their place.
import type { GuestNeed } from '../core/types.ts';
import type { TrailPlan } from '../core/trails.ts';
import type { Query } from '../sim/herd-plan.ts';
import { nameOf } from './dom.ts';
import type { GuestPage } from './guest-manager.ts';
import type { HerdTab } from './herd-manager.ts';
import type { SizesPlace } from './herd-sizes.ts';

/** Switching reports or returning straight to the map does not need a
 * 3D view. Other links take the player to the actual park. */
export type LeaveSheet = (destination?:'report'|'map') => void;
export type SheetId = 'care' | 'animals' | 'guests';
export const SHEET: Record<SheetId, string> = { care: 'Care rounds', animals: 'Manage animals', guests: 'Guest management' };

/** `look` is how the player likes to see a sheet, and lasts as long as the zoo is open. `spot` is where they were, and is only gone back to from the chip. */
export interface Memory<Look, Spot> {
  look: Partial<Look>; spot: Partial<Spot>; scroll: [cls: string, nth: number, top: number][]; focus?: string;
  /** Set by the sheet that is open: write it all down, it is about to close. `page` does the same for the page inside it. */
  keep?: () => void; page?: () => void;
}
export type CareMemory = Memory<{ filter: number }, { exhibit: number; plan: boolean; task:string }>;
export type HerdMemory = Memory<Pick<Query, 'need' | 'sort'>, { q: Query; chosen: Set<number>; only: Set<number> | null; limit: number; tab: HerdTab; sizes: Partial<SizesPlace> }>;
export interface GuestSpot {
  need: GuestNeed; pick: number; selected: number; query: string; previous:boolean;
  mood: { id?:number; segment:import('../sim/guest-comfort.ts').Segment; reason?:import('../sim/guest-comfort.ts').Problem; history:boolean;
    surveyOpen?:boolean; past?:boolean; issue?:import('../sim/guest-feedback.ts').Cost };
  crew: { role:import('../core/work-log.ts').WorkRole; id?:number; last:boolean };
  garden:{ id:number;opt:import('../sim/garden-walk.ts').WalkOptions };
  reach: { id?:number; filter:number; period:number };
  exhibits: { order: string; search: string; filter: string; active?: number; compare: boolean; previous: boolean };
  trail: { id?: number; plan: TrailPlan; mode: 'report' | 'edit'; previous: boolean; layer?:GuestNeed; stop?:number };
  clean: { tile: number; spots: number[] }; event: { selected?: number; show: string };
}
export type GuestMemory = Memory<{ page: GuestPage; filter: string; sort: string }, GuestSpot>;
export interface Memories { care: CareMemory; animals: HerdMemory; guests: GuestMemory }

export const blank = <L, S>(look: Partial<L> = {}): Memory<L, S> => ({ look, spot: {}, scroll: [] });
export const memories = (): Memories => ({ care: blank(), animals: blank(), guests: blank() });

/** The sheet is about to go: what it shows, how far each part of it is scrolled, and the button that was pressed. */
export function putAway(m: Memory<unknown, unknown>, box: HTMLElement) {
  m.keep?.(); m.page?.(); m.keep = m.page = undefined;
  m.scroll = [...box.querySelectorAll<HTMLElement>('[class]')].filter(e => e.scrollTop > 0).map(e => { const cls = e.classList[0]; return [cls, [...box.getElementsByClassName(cls)].indexOf(e), e.scrollTop]; });
  const at = document.activeElement; m.focus = at && at !== box && box.contains(at) ? nameOf(at) ?? undefined : undefined;
}
/** Once it is on the screen again. */
export function putBack(m: Memory<unknown, unknown>, box: HTMLElement) {
  if (m.focus) [...box.querySelectorAll<HTMLElement>('button,select,input')].find(e => nameOf(e) === m.focus)?.focus({ preventScroll: true });
  for (const [cls, nth, top] of m.scroll) { const e = box.getElementsByClassName(cls)[nth]; if (e) e.scrollTop = top; }
}
