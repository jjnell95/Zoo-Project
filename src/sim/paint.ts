// Paint, zoo colors, fence stain and the words on a sign. All of it is free, for show, and one step of undo.
import type { Building, Coat, Command, Exhibit, GameState, Outcome } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { isCoat, isColors, isPaint, paintable, stainable, tidyCoat } from '../content/paints.ts';
import { barrierAt, perimeter } from './exhibits.ts';
import { cleanText, type Edit, type SimCore } from './sim-core.ts';
import { isSign, MOST_WORDS } from './signs.ts';

export type LookCommand = Extract<Command, { type: 'paint' | 'zooColors' | 'stain' | 'signWords' }>;
type LookPlan = Outcome & { build?: (ed: Edit) => void };
const no = (reason: string): LookPlan => ({ ok: false, cost: 0, reason });
/** Set a field that may be absent, and remember how it was. `find` looks the thing up again: undo may come long after. */
export function dress<T extends object, K extends keyof T>(find: () => T | undefined, key: K, v: T[K] | undefined): LookPlan {
  const put = (o: T | undefined, x: T[K] | undefined) => { if (!o) return; if (x === undefined) delete o[key]; else o[key] = x; };
  return { ok: true, cost: 0, build: ed => { const was = find()?.[key]; ed.log.push(() => put(find(), was)); put(find(), v); } };
}
export const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Has this exhibit any fence that takes paint? */
export const hasWood = (c: SimCore, e: Exhibit) => perimeter(c, e).some(x => { const f = barrierAt(c.state.world, x); return f && stainable(f.id); });

export function planLook(c: SimCore, cmd: LookCommand): LookPlan {
  if (cmd.type === 'zooColors') {
    const colors = cmd.colors ?? undefined;
    if (colors !== undefined && !isColors(colors)) return no('There are no such colors.');
    return same(c.state.colors, colors) ? no('Those are the zoo’s colors already.') : dress<GameState, 'colors'>(() => c.state, 'colors', Array.isArray(colors) ? [...colors] : colors);
  }
  if (cmd.type === 'stain') {
    const e = c.d.byId.exhibit(cmd.exhibit), stain = cmd.stain ?? undefined;
    if (!e) return no('That exhibit is not there any more.');
    if (stain !== undefined && !isPaint(stain)) return no('There is no such paint.');
    if (!hasWood(c, e)) return no(`The fence of ${e.name} does not take paint.`);
    return e.stain === stain ? no('That fence is that color already.') : dress<Exhibit, 'stain'>(() => c.d.byId.exhibit(cmd.exhibit), 'stain', stain);
  }
  const b = c.d.byId.building(cmd.building), find = () => c.d.byId.building(cmd.building);
  if (!b) return no('That building is already gone.');
  if (cmd.type === 'paint') {
    if (!paintable(b.def)) return no(`There is nothing to paint on the ${BUILDINGS[b.def].name.toLowerCase()}.`);
    if (cmd.coat !== null && !isCoat(cmd.coat)) return no('There is no such paint.');
    const coat = tidyCoat(cmd.coat);
    return same(b.paint, coat) ? no('It is painted that way already.') : dress<Building, 'paint'>(find, 'paint', coat);
  }
  if (!isSign(b.def)) return no('There is no room for words on that.');
  const words = signWords(cmd.words);
  return b.words === words ? no('That is what it says already.') : dress<Building, 'words'>(find, 'words', words);
}
/** Plain text, short, or nothing at all. */
export const signWords = (v: unknown): string | undefined => (typeof v === 'string' && cleanText(v, MOST_WORDS)) || undefined;
/** What a new building brings along of its own looks, as far as it can wear it. */
export function finish(b: Building, cmd: { paint?: Coat; words?: string }): Building {
  const paint = isCoat(cmd.paint) && paintable(b.def) ? tidyCoat(cmd.paint) : undefined, words = isSign(b.def) ? signWords(cmd.words) : undefined;
  if (paint) b.paint = paint; if (words) b.words = words; return b;
}
/** Paint and words from a save are known to be paint and words. What they are on may still have no use for them. */
export function mendLooks(all: Building[]): void {
  for (const b of all) {
    if (b.paint && !(paintable(b.def) && tidyCoat(b.paint))) delete b.paint;
    if (b.words !== undefined) { const words = isSign(b.def) ? signWords(b.words) : undefined; if (words) b.words = words; else delete b.words; }
  }
}
