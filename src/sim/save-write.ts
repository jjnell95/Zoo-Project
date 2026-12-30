// Used both by explicit saves and the background writer. Keep its imports
// independent of the simulation, the catalog models and the browser UI.
import type { Exhibit, GameState } from '../core/types.ts';
import { TERRAIN_IDS, PATH_IDS, BARRIER_IDS } from '../content/ids.ts';
import { EDGING_IDS } from '../content/edgings.ts';

export const APP = 'modern-menagerie', VERSION = 2;
// The MM1 envelope is stable. Version 2 adds resident walks, supervised
// programs and reserve design data. Every added field is optional. Old
// rows use their original keys and the ordinary program/land defaults.
// A v1 reader should decline a newer park rather than lose its bookings.

/* ------------------------------------------------------------------ bytes */
/** Run-length pairs when that is shorter, plain bytes otherwise. */
function pack(a: Uint8Array): string {
  const runs: number[] = [];
  for (let i = 0; i < a.length;) { let n = 1; while (n < 255 && i + n < a.length && a[i + n] === a[i]) n++; runs.push(n, a[i]); i += n; }
  const short = runs.length < a.length, bytes = short ? Uint8Array.from(runs) : a;
  let s = '';
  for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return (short ? 'r' : 'b') + btoa(s);
}

/* ------------------------------------------------------------------ values JSON would lose */
// Negative zero, infinities and holes matter to an exact replay. They are written as '~' codes, and text that starts with '~' is escaped.
export const ODD: [string, number][] = [['~0', -0], ['~i', Infinity], ['~j', -Infinity], ['~n', NaN]];
function pickle(v: unknown): unknown {
  if (typeof v === 'number') return Object.is(v, -0) ? '~0' : Number.isFinite(v) ? v : ODD.find(o => Object.is(o[1], v))![0];
  if (typeof v === 'string') return v[0] === '~' ? `~${v}` : v;
  if (v === undefined) return '~u';
  if (Array.isArray(v)) return v.map(pickle);
  if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v)) if (x !== undefined) o[k] = pickle(x); return o; }
  return v;
}

export interface Rows { keys: string[][]; rows: unknown[][] }
/** Objects as rows: the first cell says which list of keys the rest belong to. */
function toRows(list: object[]): Rows {
  const keys: string[][] = [], known = new Map<string, number>(), rows: unknown[][] = [];
  for (const o of list) {
    const k = Object.keys(o).filter(x => (o as Record<string, unknown>)[x] !== undefined), sign = k.join();
    let i = known.get(sign);
    if (i === undefined) { known.set(sign, i = keys.length); keys.push(k); }
    rows.push([i, ...k.map(x => pickle((o as Record<string, unknown>)[x]))]);
  }
  return { keys, rows };
}
const spans = (t: number[]) => { const out: number[] = []; for (const i of t) { const n = out.length; if (n && out[n - 2] + out[n - 1] === i) out[n - 1]++; else out.push(i, 1); } return out; };
const packed = (e: Exhibit) => ({ ...e, tiles: spans(e.tiles) });

export const LISTS = ['props', 'buildings', 'exhibits', 'animals', 'guests', 'staff', 'messages'] as const;
export const LAYERS = ['heights', 'terrain', 'path', 'barrier', 'barrierCond', 'litter', 'owned'] as const;

/* ------------------------------------------------------------------ out */
export function writeState(s: GameState): string {
  const rest: Record<string, unknown> = { ...s };
  // Losing and immediately restoring the last route must not change the
  // byte order relative to optional fields added while it was running.
  if (s.districts) { delete rest.districts; rest.districts=s.districts; }
  if (s.transport) { delete rest.transport; rest.transport=s.transport; }
  delete rest.world;
  for (const k of LISTS) delete rest[k];
  const world: Record<string, unknown> = { w: s.world.w, h: s.world.h };
  for (const k of LAYERS) world[k] = pack(s.world[k]);
  const edged = s.world.edging?.some(v => v > 0); if (edged) world.edging = pack(s.world.edging!);
  if (s.ruins) rest.ruins = s.ruins.map(r => ({ ...r, exhibit: packed(r.exhibit) }));
  const lists: Record<string, Rows> = {};
  for (const k of LISTS) lists[k] = toRows(k === 'exhibits' ? s.exhibits.map(packed) : s[k]);
  return JSON.stringify({ app: APP, v: VERSION, ids: { terrain: TERRAIN_IDS, path: PATH_IDS, barrier: BARRIER_IDS, ...(edged ? { edging: EDGING_IDS } : {}) }, world, lists, rest: pickle(rest) });
}
