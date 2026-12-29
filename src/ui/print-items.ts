// Blueprints as things in the catalog: the two tools that take one from the ground, those in the library, and the copy that is in hand.
import type { Sim } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { isTrophy, trophyLock } from '../sim/trophies.ts';
import { printBan, printCost, printResearch, printUpkeep } from '../sim/blueprint.ts';
import { contents, savedPrints, starters } from './blueprints.ts';
import type { Item } from './catalogue.ts';
import { lower, money } from './text.ts';

export const PRINT_TOOLS: Item[] = [
  { key: 'bc:copy', cat: 'blueprints', name: 'Copy', price: 0, cost: 'Free', tool: { kind: 'copy' }, pic: { icon: 'copy' }, blurb: 'Drag a box around any part of your zoo, or click an exhibit.', facts: ['Then set it down as often as you like, or save it.'] },
  { key: 'bc:move', cat: 'blueprints', name: 'Move', price: 0, cost: 'Half price', tool: { kind: 'copy', move: true }, pic: { icon: 'move' }, blurb: 'Drag a box, then click where all of it should go.', facts: ['An exhibit moves once its animals have moved out.'] },
];
const made = new WeakMap<Blueprint, Item>(), numbers = new WeakMap<Blueprint, number>(); let count = 0;
/** A name for a drawing that lasts as long as the page, for its picture. */
export const printKey = (p: Blueprint): string => { let n = numbers.get(p); if (!n) numbers.set(p, n = ++count); return String(n); };
/** `id`: s and a number for the library, h and a number for a copy that has not been saved, e and a name for an example. */
export function printItem(id: string, p: Blueprint, blurb = `${contents(p)}.`): Item {
  const old = made.get(p); if (old?.key === `bp:${id}`) return old; const price = printCost(p), upkeep = printUpkeep(p), needs = printResearch(p);
  const it: Item = { key: `bp:${id}`, cat: 'blueprints', name: p.name || 'Your copy', price, cost: money(price), tool: { kind: 'stamp', id }, pic: { icon: 'copy' }, print: p, research: needs[0], blurb, facts: [`${p.w} by ${p.h} tiles.${upkeep ? ` Upkeep ${money(upkeep)} a month.` : ''}`] };
  made.set(p, it); return it;
}
export const libraryItems = (): Item[] => savedPrints().map(e => printItem(`s${e.id}`, e.print));
export const starterItems = (): Item[] => starters().map(e => printItem(`e${e.id}`, e.print, e.blurb));
let held: Item | null = null;
/** What the pointer carries, saved or not. */
export function holdItem(id: string, p: Blueprint, move = false): void { const it = printItem(id, p); held = move ? { ...it, name: 'Moving', price: 0, cost: 'Half price', tool: { kind: 'stamp', id, move: true }, blurb: `${contents(p)}. Click where all of it should go.`, facts: [] } : it; }
export const printItemOf = (id: string): Item | undefined => (held?.key === `bp:${id}` ? held : (id[0] === 'e' ? starterItems() : libraryItems()).find(i => i.key === `bp:${id}`));
/** The first thing that stands in the way of building one here, or nothing. */
export function printLock(sim: Sim, p: Blueprint, nodeName: (id: string) => string): string {
  const ban = printBan(sim, p); if (ban) return `This scenario does without a ${lower(ban.name)}.`;
  if (p.stands.some(b => isTrophy(b.def)) && trophyLock(sim.state)) return trophyLock(sim.state);
  const need = printResearch(p).filter(research => !sim.unlocked({ research })); return need.length ? `Research ${nodeName(need[0])} first.${need.length > 1 ? ` There is more to research after that.` : ''}` : '';
}
