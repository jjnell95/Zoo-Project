// A long walk through a zoo with every order there is, in any mix and order: previews, undo and redo in chains, saves and loads and time passing in between.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import type { Command, Sim } from '../src/core/types.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { anyCommand, audit, grandCommand, lookCommand, unexplained, type Dice } from './robust-util.ts';

export const PARKS = ['coast', 'shores', 'canopy', 'lakeside', 'atlas-gardens', 'willow', 'lantern-bay', 'glen'] as const;
/** One of the ready-made parks, as the game opens it. */
export const park = (f: typeof PARKS[number]): Sim => loadSim(inflateRawSync(Buffer.from(readFileSync(`src/content/${f}.zoo.txt`, 'utf8').replace(/\s+/g, '').slice(4), 'base64')).toString());

const stacks = (s: Sim) => s as unknown as { undos: { cmd?: Command }[]; redos: { ed: { cmd?: Command } }[] };
/** What an order looks like in a message, without all of a blueprint. */
const show = (c: Command) => JSON.stringify(c, (k, v) => (k === 'print' ? `${v?.w}x${v?.h}` : v)).slice(0, 260);
/** Where two saves differ, for a message somebody can act on. */
export function apart(a: string, b: string): string {
  const out: string[] = [], go = (x: unknown, y: unknown, at: string): void => {
    if (out.length > 5 || x === y) return;
    if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) go((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k], `${at}.${k}`); return; }
    out.push(`${at.slice(1)}: ${JSON.stringify(x)?.slice(0, 60)}, should be ${JSON.stringify(y)?.slice(0, 60)}`);
  };
  // A row says by number which list of fields it follows. What counts is what every field holds.
  const plain = (text: string) => { const v = JSON.parse(text) as { lists: Record<string, { keys: string[][]; rows: unknown[][] }> }; return { ...v, lists: Object.fromEntries(Object.entries(v.lists).map(([k, l]) => [k, l.rows.map(q => Object.fromEntries(l.keys[q[0] as number].map((f, i) => [f, q[i + 1]])))])) }; };
  go(plain(a), plain(b), ''); return out.join('; ');
}
/** The same zoo. A field that went and came back may stand in another place in the file, and that is all right. */
const same = (a: string, b: string) => a === b || !apart(a, b);
export interface Tally { built: Set<string>; undone: number; redone: number; loads: number }

/** `ops` steps. After every one the zoo has to pass the audit, and the stacks have to lead to the very saves they came from while nothing else has happened. */
export function stroll(s: Sim, r: Dice, ops: number, name: string, tally: Tally = { built: new Set(), undone: 0, redone: 0, loads: 0 }, extra?: (s: Sim, r: Dice) => Command): Sim {
  // The zoo before and after each piece of work, as long as nothing but building has gone on. Whom an exhibit is for is no building work, so such a plan ends the count as well.
  let done: [string, string][] = [], taken: [string, string][] = [], at = saveSim(s); const books = unexplained(s), lose = () => { done = []; taken = []; at = saveSim(s); }, step = (z: Sim, n: number) => { for (let i = 0; i < n; i++) z.step(); };
  const busy = [0.2, 0.55, 0.9];
  for (let i = 0; i < ops; i++) {
    const roll = r.next(), hurry = busy[Math.floor(i / 40) % 3]; let what = `${name} op ${i}`;
    if (roll < 0.52) {
      const kind = r.next(), c = extra && r.next() < 0.6 ? extra(s, r) : kind < 0.42 ? grandCommand(s, r) : kind < 0.55 ? lookCommand(s, r) : anyCommand(s, r), had = stacks(s).undos.at(-1); what += `: ${show(c)}`;
      const p = s.preview(c); assert.ok(saveSim(s) === at, `the preview changed something, ${what}`);
      const o = s.apply(c); assert.deepEqual([o.ok, o.cost, o.reason, o.bad, o.earth, o.planting, o.spots], [p.ok, p.cost, p.reason, p.bad, p.earth, p.planting, p.spots], what); assert.ok(o.ok || o.reason, `refused without a word, ${what}`); assert.ok(Number.isFinite(o.cost), what); assert.ok(!/undefined|NaN|null|\u2014/.test(o.reason ?? ''), `${o.reason}, ${what}`);
      const now = saveSim(s);
      if (!o.ok) assert.ok(now === at, `refused, and yet something changed, ${what}`); else tally.built.add(c.type);
      if (o.ok) { if (stacks(s).undos.at(-1) !== had) { done.push([at, now]); taken = []; if (done.length > 60) done.shift(); at = now; } else lose(); }
    } else if (roll < 0.86) {
      // To and fro along what has been built, as far as the dice say.
      for (let n = 1 + r.int(6), back = r.next() < 0.55; n > 0; n--) {
        if (r.next() < 0.2) back = !back; const list = back ? done : taken, was = list.at(-1), o = back ? s.undo() : s.redo(), now = saveSim(s), why = `${what}: ${back ? 'undo' : 'redo'}`;
        if (!o.ok) { assert.ok(o.reason, why); assert.ok(now === at, `refused, and yet something changed, ${why}`); if (was) assert.match(o.reason!, /refund/, why); continue; }
        if (back) tally.undone++; else tally.redone++;
        if (was) { assert.ok(same(now, was[back ? 0 : 1]), `not the zoo it was, ${why}: ${apart(now, was[back ? 0 : 1])} (${show(stacks(s)[back ? 'redos' : 'undos'].map(q => ('ed' in q ? q.ed : q).cmd!).at(-1)!)})`); list.pop(); (back ? taken : done).push(was); at = now; } else lose();
        assert.deepEqual(audit(s).slice(0, 3), [], why);
      }
    } else if (roll < 0.86 + 0.02) {
      what += ': load'; const t = loadSim(at); assert.ok(same(saveSim(t), at), `not the game that was saved, ${what}`); step(s, 40); step(t, 40); at = saveSim(s); assert.ok(same(saveSim(t), at), `plays on differently, ${what}: ${apart(saveSim(t), at)}`); if (i % 2) s = t; tally.loads++; lose();
    } else if (r.next() < hurry) { const n = r.next() < 0.9 ? 1 + r.int(60) : 700; what += `: ${n} ticks`; step(s, n); lose(); }
    assert.deepEqual(audit(s).slice(0, 3), [], what); assert.ok(s.state.freeBuild || Math.abs(unexplained(s) - books) < 0.05, `the ledgers miss ${unexplained(s) - books}, ${what}`);
  }
  return s;
}
