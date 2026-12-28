// The store of saved zoos in a browser that has run out of room.
import test from 'node:test';
import assert from 'node:assert/strict';
import type { SaveMeta } from '../src/core/game.ts';
import { openStore } from '../src/saves.ts';

/** Just enough of IndexedDB. Once `full`, a write is accepted and the transaction then falls through, as browsers do it. */
function database() {
  const kept = new Map<string, unknown>(), state = { full: false };
  const later = (f: () => void) => setTimeout(f, 0);
  const transaction = () => {
    const t: Record<string, unknown> & { error: Error | null } = { error: null };
    const ask = (run: () => unknown, undo?: () => void) => {
      const r: Record<string, unknown> = {};
      later(() => { r.result = run(); (r.onsuccess as (() => void) | undefined)?.(); later(() => { if (undo && state.full) { undo(); t.error = new Error('QuotaExceededError'); (t.onabort as (() => void) | undefined)?.(); } else (t.oncomplete as (() => void) | undefined)?.(); }); });
      return r;
    };
    t.objectStore = () => ({
      get: (k: string) => ask(() => kept.get(k)), getAll: () => ask(() => [...kept.values()]), delete: (k: string) => ask(() => void kept.delete(k)),
      put(v: unknown, k: string) { const had = kept.has(k), was = kept.get(k); return ask(() => { kept.set(k, structuredClone(v)); return k; }, () => { if (had) kept.set(k, was); else kept.delete(k); }); },
    });
    return t;
  };
  const open = () => { const r: Record<string, unknown> = { result: { transaction } }; later(() => (r.onsuccess as () => void)()); return r; };
  return { state, indexedDB: { open } };
}
const meta = (slot: string, when: number): SaveMeta => ({ slot, auto: false, zooName: slot, scenario: 'sandbox', label: '', when, where: 'browser' });

test('a zoo the browser has no room for says so, and can still be opened until the page closes', async t => {
  const db = database(), had = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  Object.defineProperty(globalThis, 'indexedDB', { value: db.indexedDB, configurable: true });
  t.after(() => { if (had) Object.defineProperty(globalThis, 'indexedDB', had); else delete (globalThis as Record<string, unknown>).indexedDB; });
  const store = openStore();
  assert.deepEqual(await store.put(meta('a', 1), 'first'), { ok: true });
  db.state.full = true;
  for (const [slot, text] of [['a', 'second'], ['b', 'new']]) {
    const r = await store.put(meta(slot, 2), text);
    assert.equal(r.ok, false, slot); assert.match(r.reason!, /until this page closes/);
    assert.equal(await store.get(slot), text);
  }
  assert.deepEqual((await store.list()).map(m => [m.slot, m.when]).sort(), [['a', 2], ['b', 2]]);
  // Room again: the database has the latest, and what is erased stays erased.
  db.state.full = false;
  assert.ok((await store.put(meta('a', 3), 'third')).ok);
  assert.equal(await store.get('a'), 'third');
  await store.remove('b');
  assert.deepEqual((await store.list()).map(m => m.slot), ['a']);
});
