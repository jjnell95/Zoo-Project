// The blueprints a player keeps: in this browser, as the same short codes that are pasted to a friend. Read once, checked on the way in.
import type { Blueprint } from '../core/blueprint.ts';
import { BUILDINGS, PROPS, SPECIES } from '../content/index.ts';
import { printCode, readPrintCode } from '../sim/blueprint-code.ts';
import { printCounts } from '../sim/blueprint.ts';
import { STARTERS } from '../content/starters.ts';
import { cap, inline, join, lower, plural } from './text.ts';

export const SHELF_SIZE = 48, MAX_SHELF = 1_500_000;          // pieces, and characters in all: a browser gives a page about five million
const STORAGE = 'zd-blueprints-v1';
export interface Saved { id: number; print: Blueprint; code: string }
let shelf: Saved[] | null = null;

export function decodeShelf(raw: string): Saved[] {
  const out: Saved[] = [];
  try {
    const data: unknown = JSON.parse(raw); if (!Array.isArray(data)) return out; let size = 0; const ids = new Set<number>();
    for (const e of data as { id?: unknown; code?: unknown }[]) {
      if (!e || typeof e.code !== 'string' || !Number.isSafeInteger(e.id) || (e.id as number) < 1 || ids.has(e.id as number)) continue;
      const print = readPrintCode(e.code); if (typeof print === 'string' || (size += e.code.length) > MAX_SHELF) continue; ids.add(e.id as number); out.push({ id: e.id as number, print, code: e.code }); if (out.length === SHELF_SIZE) break;
    }
  } catch { /* an incomplete local write */ }
  return out;
}
export function savedPrints(): readonly Saved[] { if (!shelf) { let raw = '[]'; try { raw = localStorage.getItem(STORAGE) ?? '[]'; } catch { /* private window */ } shelf = decodeShelf(raw); } return shelf; }
/** Forget what was read, so that the next look goes to the browser again. */
export function rereadShelf(): void { shelf = null; }
function store(next: Saved[]): string {
  if (next.length > SHELF_SIZE) return `Your library is full. It holds ${SHELF_SIZE} blueprints. Delete one first.`;
  if (next.reduce((n, e) => n + e.code.length, 0) > MAX_SHELF) return 'Your library has no room for one that size. Delete a big one first.';
  try { localStorage.setItem(STORAGE, JSON.stringify(next.map(({ id, code }) => ({ id, code })))); } catch { return 'This browser could not save it. You can still share it as a code.'; }
  shelf = next; return '';
}
// Another tab may have saved since, so each change starts from what the browser holds now.
/** Put one in the library, newest first. Gives back what was saved, or why it was not. The same design twice is one. */
export function keepPrint(print: Blueprint, name: string): Saved | string {
  rereadShelf(); const all = savedPrints(), p = { ...print, name }, code = printCode(p), twin = all.find(e => e.code === code); if (twin) return twin;
  const it: Saved = { id: all.reduce((n, e) => Math.max(n, e.id), 0) + 1, print: p, code }, no = store([it, ...all]); return no || it;
}
export function renamePrint(id: number, name: string): string { rereadShelf(); return store(savedPrints().map(e => { if (e.id !== id) return e; const print = { ...e.print, name }; return { id, print, code: printCode(print) }; })); }
export function dropPrint(id: number): string { rereadShelf(); return store(savedPrints().filter(e => e.id !== id)); }

let ready: { id: string; print: Blueprint; blurb: string }[] | null = null;
/** The examples that come with the game. Nobody can rename or delete them, but a copy can be saved like any other blueprint. Read once, when they are first asked for. */
export const starters = () => ready ??= STARTERS.flatMap(({ id, blurb, code }) => { const print = readPrintCode(code); return typeof print === 'string' ? [] : [{ id, print, blurb }]; });

/** What is in it, in a line: the most telling things first. */
export function contents(p: Blueprint): string {
  const n = printCounts(p), out = [n.rooms && plural(n.rooms, 'exhibit'), n.buildings && plural(n.buildings, 'building'), n.plants && plural(n.plants, 'plant'), n.paths && plural(n.paths, 'path tile'), n.furniture && `${n.furniture} on the path`, !n.rooms && n.fences && plural(n.fences, 'piece') + ' of fence', !n.plants && n.ponds && plural(n.ponds, 'tile') + ' of water'].filter((t): t is string => !!t);
  return out.length ? join(out.slice(0, 3)) : 'Bare ground';
}
/** A name to begin with, from what stands out in it. */
export function nameFor(p: Blueprint, called?: string): string {
  const kind = p.rooms.find(r => r.species)?.species, big = [...p.stands].filter(b => !BUILDINGS[b.def].onPath).sort((a, b) => BUILDINGS[b.def].cost - BUILDINGS[a.def].cost)[0], tally = new Map<string, number>(); for (const q of p.plants) tally.set(PROPS[q.def].name, (tally.get(PROPS[q.def].name) ?? 0) + PROPS[q.def].size);
  const plant = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0], base = called ? called : kind ? `${cap(inline(SPECIES[kind].name))} ${SPECIES[kind].water === 'aquatic' ? 'tank' : 'exhibit'}` : p.rooms.length ? 'Exhibit' : big ? `${BUILDINGS[big.def].name} corner` : plant ? `${plant} garden` : p.path.some(Boolean) ? 'Path' : 'Pond';
  const short = base.slice(0, 36).trim(), taken = new Set(savedPrints().map(e => lower(e.print.name))); let name = short; for (let n = 2; taken.has(lower(name)); n++) name = `${short} ${n}`; return name;
}
/** A file to carry one in. */
export const printFile = (name: string) => `${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'blueprint'}.blueprint.txt`;
