import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { SCENARIOS } from '../src/content/index.ts';
import { activitiesFor } from '../src/sim/animal-activities.ts';
import type { SimCore } from '../src/sim/sim-core.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import type { Sim } from '../src/core/types.ts';
import { dice } from './core-util.ts';
import { lateCommand } from './robust-late.ts';
import { anyCommand, audit, unexplained } from './robust-util.ts';

// ROBUST_ROUNDS=20 npm test -- robust-late    for a long run. ROBUST_SEED moves it along
const ROUNDS = Number(process.env.ROBUST_ROUNDS ?? 1), SEED = Number(process.env.ROBUST_SEED ?? 0), OPS = 150, SURVEY = !!process.env.ROBUST_SURVEY;
const PARKS = ['tidewater', 'millpond', 'coast'], MORE = ['redwood-bay', 'glen', 'wildwood', 'willow', 'shores', 'canopy', 'lakeside'];
const parks: [string, () => Sim][] = [...PARKS, ...SURVEY ? MORE : []].map(f => { const text = inflateRawSync(Buffer.from(readFileSync(`src/content/${f}.zoo.txt`, 'utf8').trim().slice(4), 'base64')).toString(); return [f, () => loadSim(text)]; });
for (const sc of SURVEY ? SCENARIOS : SCENARIOS.slice(-1)) parks.push([sc.name, () => createSim({ scenario: sc, zooName: 'Fuzz', money: 3e5, allResearch: true })]);

/** A save with its fields in one order: an optional field that went and came back is written last, and nothing hangs on that. */
function canon(text: string): string {
  const raw = JSON.parse(text), sorted = (v: unknown): unknown => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v;
  for (const k of Object.keys(raw.lists)) { const { keys, rows } = raw.lists[k]; raw.lists[k] = rows.map((row: unknown[]) => Object.fromEntries(keys[row[0] as number].map((name: string, i: number) => [name, row[i + 1]]))); }
  return JSON.stringify(sorted(raw));
}
/** Where two saves part. */
const parted = (a: string, b: string) => { if (a === b || (a = canon(a)) === (b = canon(b))) return ''; let i = 0; while (a[i] === b[i]) i++; return `…${a.slice(Math.max(0, i - 160), i + 60)}… against …${b.slice(i, i + 60)}…`; };

for (const [k, [name, open]] of parks.entries()) test(`${name}: every later order, previewed, given, taken back and given again`, () => {
  const found = new Map<string, string>(), tally: Record<string, [number, number]> = {};
  const fail = (what: string, key = what) => { if (!SURVEY) assert.fail(what); if (!found.has(key)) found.set(key, what); };
  for (let round = 0; round < ROUNDS; round++) {
    const r = dice((round + SEED) * 7919 + k * 101 + 23); let s = open();
    s.apply({ type: 'continue' }); s.state.money = Math.max(s.state.money, 3e5); let books = unexplained(s);
    for (let i = 0; i < OPS; i++) {
      const c = r.next() < 0.75 ? lateCommand(s, r, id => { const a = s.d.byId.animal(id); return a ? activitiesFor(s, a).map(x => x.key) : []; }) : anyCommand(s, r);
      const what = `${name} round ${round + SEED} op ${i} ${JSON.stringify(c).slice(0, 260)}`, core = s as SimCore;
      try {
        const before = saveSim(s), p = s.preview(c), seen = saveSim(s); if (seen !== before) fail(`preview changed ${parted(before, seen)}, ${what}`, `preview ${c.type}`);
        const top = core.undos[core.undos.length - 1], o = s.apply(c), t = tally[c.type] ??= [0, 0]; t[o.ok ? 0 : 1]++; if (SURVEY && !o.ok) console.log('NO', c.type, o.reason);
        if (o.ok !== p.ok || o.cost !== p.cost || o.reason !== p.reason) fail(`preview said ${JSON.stringify([p.ok, p.cost, p.reason])}, then ${JSON.stringify([o.ok, o.cost, o.reason])}, ${what}`, `told ${c.type}`);
        if (!o.ok && !o.reason) fail(`refused without a word, ${what}`, `silent ${c.type}`);
        if (!Number.isFinite(o.cost)) fail(`costs ${o.cost}, ${what}`, `cost ${c.type}`);
        if (!o.ok) { const d = parted(before, saveSim(s)); if (d) fail(`refused and changed ${d}, ${what}`, `refused ${c.type}`); }
        else if (core.undos[core.undos.length - 1] !== top) {
          const after = saveSim(s), u = s.undo();
          if (u.ok) {
            let d = parted(before, saveSim(s)); if (d) fail(`undo is not exact ${d}, ${what}`, `undo ${c.type}`);
            for (const x of audit(s).slice(0, 1)) fail(`after undo ${x}, ${what}`, `audit undo ${c.type}`);
            const again = s.redo(); d = again.ok ? parted(after, saveSim(s)) : again.reason!; if (d) fail(`redo is not exact ${d}, ${what}`, `redo ${c.type}`);
          } else assert.match(u.reason!, /refund/, what);
        }
        for (const x of audit(s).slice(0, 1)) fail(`${x}, ${what}`, `audit ${c.type}`);
        const off = unexplained(s) - books; if (!s.state.freeBuild && Math.abs(off) >= 0.05) { fail(`the ledgers miss ${off}, ${what}`, `ledger ${c.type}`); books = unexplained(s); }
        if (r.next() < 0.1) {
          const text = saveSim(s), q = loadSim(text); let d = parted(text, saveSim(q)); if (d) fail(`not the game that was saved ${d}, ${what}`, 'load');
          for (let j = 0; j < 40; j++) { s.step(); q.step(); } d = parted(saveSim(s), saveSim(q)); if (d) fail(`plays on differently ${d}, ${what}`, 'replay');
        } else for (let j = r.int(12); j > 0; j--) s.step();
      } catch (e) { if (!SURVEY) throw new Error(what, { cause: e }); const m = (e as Error).stack!.split('\n').slice(0, 5).join(' | '); found.set(`throw ${c.type} ${(e as Error).message.slice(0, 60)}`, `${m}, ${what}`); s = open(); books = unexplained(s); }
    }
  }
  if (SURVEY) { for (const [key, w] of found) console.log(`FOUND [${key}] ${w}`); console.log('TALLY', name, JSON.stringify(tally)); }
});
