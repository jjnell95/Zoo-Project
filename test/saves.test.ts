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
      get: (k: string) => ask(() => structuredClone(kept.get(k))), getAll: () => ask(() => [...kept.values()]), delete: (k: string) => ask(() => void kept.delete(k)),
      put(v: unknown, k: string) { const had = kept.has(k), was = kept.get(k); return ask(() => { kept.set(k, structuredClone(v)); return k; }, () => { if (had) kept.set(k, was); else kept.delete(k); }); },
    });
    return t;
  };
  const open = () => { const r: Record<string, unknown> = { result: { transaction } }; later(() => (r.onsuccess as () => void)()); return r; };
  return { state, indexedDB: { open } };
}
const meta = (slot: string, when: number): SaveMeta => ({ slot, auto: false, zooName: slot, scenario: 'sandbox', label: '', when, where: 'browser' });

function provide(t: test.TestContext, globals: Record<string, unknown>) {
  for (const [key, value] of Object.entries(globals)) {
    const had = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => { if (had) Object.defineProperty(globalThis, key, had); else delete (globalThis as Record<string, unknown>)[key]; });
  }
}
/** A tab can leave a recovery copy behind each time it is hidden, even if it stays open. */
function browser(t: test.TestContext) {
  const db = database(), storage = new Map<string, string>();
  const localStorage = {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k),
  };
  provide(t, { indexedDB: db.indexedDB, localStorage });
  return db;
}

test('a zoo the browser has no room for says so, and can still be opened until the page closes', async t => {
  const db = browser(t);
  const store = openStore();
  assert.deepEqual(await store.put(meta('a', 1), 'first'), { ok: true });
  db.state.full = true;
  for (const [slot, text] of [['a', 'second'], ['b', 'new']]) {
    const r = await store.put(meta(slot, 2), text);
    assert.equal(r.ok, false, slot); assert.match(r.reason!, /until this page closes/);
    assert.equal(await store.get(slot), text);
  }
  assert.deepEqual((await store.list()).map(m => [m.slot, m.when]).sort(), [['a', 2], ['b', 2]]);
  assert.ok((await store.list()).every(m => m.where === 'temporary'));
  // Room again: the database has the latest, and what is erased stays erased.
  db.state.full = false;
  assert.ok((await store.put(meta('a', 3), 'third')).ok);
  assert.equal(await store.get('a'), 'third');
  assert.equal((await store.list()).find(m => m.slot === 'a')?.where, 'browser');
  await store.remove('b');
  assert.deepEqual((await store.list()).map(m => m.slot), ['a']);
});

test('deleting a zoo after switching tabs also removes its recovery copy', async t => {
  const db = browser(t), store = openStore(), a = { ...meta('auto-a', 1), auto: true };
  store.stash(a, 'hidden');
  await store.put(a, 'hidden');
  await store.remove(a.slot);
  assert.equal(await openStore().get(a.slot), null);

  // A failed write on reopening leaves a copy in memory as well as in localStorage.
  db.state.full = true;
  store.stash(a, 'no room');
  const next = openStore();
  assert.equal(await next.get(a.slot), 'no room');
  await next.remove(a.slot);
  assert.equal(await openStore().get(a.slot), null);
});

test('a large zoo fits its recovery copy in the room a page is given, and an older copy is still read', async t => {
  browser(t);
  const real = localStorage, room = 1000;
  const used = (skip: string) => ['mm-stash', 'mm-stash-text'].reduce((n, k) => n + (k === skip ? 0 : real.getItem(k)?.length ?? 0), 0);
  provide(t, { localStorage: { ...real, setItem(k: string, v: string) { if (used(k) + v.length > room) throw new Error('QuotaExceededError'); real.setItem(k, v); } } });
  // A zoo is mostly quoted keys, each of which costs another character inside a quoted copy.
  const a = { ...meta('auto-a', 1), auto: true }, zoo = '{"x":"y"},'.repeat(70);
  assert.ok(JSON.stringify({ meta: a, text: zoo }).length > room && zoo.length < room - 200);
  openStore().stash(a, zoo);
  assert.equal(await openStore().get(a.slot), zoo);
  assert.equal(real.getItem('mm-stash'), null);
  assert.equal(real.getItem('mm-stash-text'), null);

  // The copy an older build left behind takes the room. It gives way to a newer zoo and is read when it is all there is.
  const old = JSON.stringify({ meta: { ...a, slot: 'auto-old' }, text: 'x'.repeat(700) });
  real.setItem('mm-stash', old);
  assert.equal(await openStore().get('auto-old'), 'x'.repeat(700));
  real.setItem('mm-stash', old);
  openStore().stash({ ...a, when: 2 }, zoo);
  assert.equal(await openStore().get(a.slot), zoo);

  // No room at all: nothing half written is left to be mistaken for a zoo.
  openStore().stash({ ...a, slot: 'auto-big' }, 'z'.repeat(room + 1));
  assert.equal(real.getItem('mm-stash'), null);
  assert.equal(real.getItem('mm-stash-text'), null);
  assert.equal(await openStore().get('auto-big'), null);
});

test('restoring an old zoo cannot discard a newer recovery copy from another tab', async t => {
  browser(t);
  const tab = openStore(), a = { ...meta('auto-a', 1), auto: true }, b = { ...meta('auto-b', 2), auto: true };
  tab.stash(a, 'first');
  const restoring = openStore();
  tab.stash(b, 'second');
  assert.equal(await restoring.get(a.slot), 'first');
  await restoring.remove(a.slot);
  assert.equal(await openStore().get(b.slot), 'second');
});

test('a new save or deletion during startup takes precedence over recovery', async t => {
  browser(t);
  const tab = openStore(), a = { ...meta('auto-a', 1), auto: true };
  tab.stash(a, 'old');
  const next = openStore();
  await next.put({ ...a, when: 2 }, 'new');
  assert.equal(await next.get(a.slot), 'new');
  tab.stash({ ...a, when: 3 }, 'last');
  const deleting = openStore();
  await deleting.remove(a.slot);
  assert.equal(await deleting.get(a.slot), null);
});

test('a delayed title photo can only decorate the save it was taken for', async t => {
  browser(t);
  const store = openStore(), a = { ...meta('auto-a', 1), auto: true };
  await store.put(a, 'original');
  await store.thumbnail(a, 'photo');
  assert.equal((await store.list())[0].thumb, 'photo');
  await store.put({ ...a, when: 2 }, 'resumed');
  await store.thumbnail(a, 'old photo');
  assert.equal((await store.list())[0].thumb, undefined);
  assert.equal(await store.get(a.slot), 'resumed');
  await store.remove(a.slot);
  await store.thumbnail(a, 'too late');
  assert.equal(await store.get(a.slot), null);
});

test('deleting a slot while its account upload is in flight leaves it deleted', async t => {
  const docs = new Map<string, unknown>();
  let started!: () => void, resume!: () => void;
  const uploading = new Promise<void>(ok => { started = ok; }), delayed = new Promise<void>(ok => { resume = ok; });
  const db = {
    doc: (path: string) => ({
      async get() { return { exists: docs.has(path), data: () => docs.get(path) }; },
      async set(value: unknown) { started(); await delayed; docs.set(path, value); },
      async delete() { docs.delete(path); },
    }),
  };
  const services: Record<string, unknown> = { db, user: { id: async () => 'test' } };
  provide(t, { indexedDB: undefined, claude: { use: async (name: string) => services[name] } });
  const store = openStore();
  await store.connect();
  const saving = store.put(meta('slot-1', 1), 'first');
  await uploading;
  const deleting = store.remove('slot-1');
  setImmediate(resume);
  await Promise.all([saving, deleting]);
  assert.equal(await store.get('slot-1'), null);
  assert.equal(docs.size, 0);
});

test('a smaller save clears away the parts the larger one left in the account', async t => {
  const docs = new Map<string, unknown>(), state = { stuck: false };
  const db = {
    doc: (path: string) => ({
      async get() { return { exists: docs.has(path), data: () => docs.get(path) }; },
      async set(value: unknown) { docs.set(path, value); },
      async delete() { if (state.stuck) throw new Error('offline'); docs.delete(path); },
    }),
  };
  const services: Record<string, unknown> = { db, user: { id: async () => 'test' } };
  provide(t, { indexedDB: undefined, claude: { use: async (name: string) => services[name] } });
  const store = openStore(), base = 'data/users/test', large = Array.from({ length: 60_000 }, (_, i) => Math.sin(i)).join();
  await store.connect();
  await store.put(meta('slot-1', 1), large);
  assert.ok(docs.size > 3);
  assert.deepEqual(await store.put(meta('slot-1', 2), 'short'), { ok: true });
  assert.deepEqual([...docs.keys()].sort(), [`${base}/parts/slot-1/0`, `${base}/slot-1`]);
  // A new tab has nothing in memory and reads the account.
  const next = openStore(); await next.connect();
  assert.equal(await next.get('slot-1'), 'short');
  // Leftovers that will not go are no reason to call a good save a bad one.
  await store.put(meta('slot-1', 3), large);
  state.stuck = true;
  assert.deepEqual(await store.put(meta('slot-1', 4), 'again'), { ok: true });
  state.stuck = false;
  await store.put(meta('slot-2', 5), 'other'); await store.remove('slot-2'); await store.remove('slot-1');
  assert.ok(!docs.has(`${base}/slot-1`));
});
