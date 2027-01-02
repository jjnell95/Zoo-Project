// Saves live in this browser (IndexedDB, else memory). When the page is hosted where an account store exists, they are copied there too.
import { MAX_SAVE_CHARS, type SaveMeta } from './core/game.ts';
interface Snap { exists: boolean; data(): Record<string, unknown> | undefined; id: string }
interface Doc { get(): Promise<Snap>; set(v: unknown): Promise<unknown>; delete(): Promise<unknown> }
interface Db { doc(p: string): Doc; collection(p: string): { get(): Promise<{ docs: Snap[] }> } }
interface Account { db: Db; base: string }
interface Host { use(n: string): Promise<unknown> }
const STASH = 'mm-stash', STASH_TEXT = 'mm-stash-text';
interface Kept { meta: SaveMeta; text: string }
/** The zoo is stored as it stands, beside a short note of whose it is. Quoting four million characters of it inside that note
 *  made a tenth more of them, and a large park is already close to all the room a page is given. Older builds kept it in the note. */
function stashed(raw: string | null): Kept | null {
  const v = JSON.parse(raw ?? 'null') as { meta?: SaveMeta; text?: string; size?: number } | null;
  if (!v?.meta?.slot) return null;
  const text = typeof v.text === 'string' ? v.text : localStorage.getItem(STASH_TEXT);
  return text && (typeof v.text === 'string' || text.length === v.size) ? { meta: v.meta, text } : null;
}
const unstash = () => { localStorage.removeItem(STASH); localStorage.removeItem(STASH_TEXT); };
const CHUNK = 180_000; // account documents are size-capped, so long saves are split

/** Where one piece of a save lives. Kept apart from the list of saves, so showing the list does not fetch every zoo. */
const part = (base: string, slot: string, i: number) => `${base}/parts/${slot}/${i}`;

/** A portable file uses the same plain text as the code box, including on older builds. */
export function zooFilename(name: string): string {
  const base = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return (base || 'zoo') + '.zoo.txt';
}
export async function readZooFile(file: Pick<Blob, 'size' | 'text'>): Promise<string> {
  if (file.size > MAX_SAVE_CHARS) throw new Error('This file is far too large to be a zoo.');
  const code = (await file.text()).trim();
  if (!code.startsWith('MM1.')) throw new Error('Choose a .zoo.txt file made with Download zoo.');
  return code;
}

export function openStore() {
  const memory = new Map<string, { meta: SaveMeta; text: string }>(); let idb: Promise<IDBDatabase | null> | null = null, cloud: Account | null = null;
  const open = () => idb ??= new Promise(res => { try { const r = indexedDB.open('modern-menagerie', 1); r.onupgradeneeded = () => r.result.createObjectStore('saves'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null); } catch { res(null); } });
  /** Done when it is written down, not when it is accepted: a browser that is out of room takes the request and then drops the transaction. */
  async function tx<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> { const d = await open(); if (!d) throw new Error('no store'); return new Promise((ok, no) => { const t = d.transaction('saves', mode), r = f(t.objectStore('saves')); t.oncomplete = () => ok(r.result); t.onabort = () => no(t.error); r.onerror = () => no(r.error); }); }
  /** What did not fit in the database is in memory, and is newer than what the database may still have in its place. */
  const local = {
    async all() { let kept: { meta: SaveMeta; text: string }[] = []; try { kept = (await tx('readonly', s => s.getAll())) ?? []; } catch { /* only what is in memory */ } return [...kept.filter(v => !memory.has(v.meta.slot)), ...memory.values()]; },
    async get(k: string) { const here = memory.get(k); if (here) return here; try { return (await tx('readonly', s => s.get(k))) as { meta: SaveMeta; text: string } | undefined; } catch { return undefined; } },
    async put(k: string, v: { meta: SaveMeta; text: string }) { try { await tx('readwrite', s => s.put(v, k)); memory.delete(k); return true; } catch { memory.set(k, v); return false; } },
    async remove(k: string) { memory.delete(k); try { await tx('readwrite', s => s.delete(k)); } catch { /* nothing stored */ } },
  };
  async function squeeze(text: string, dir: 'pack' | 'unpack'): Promise<string> {
    const pump = async (bytes: Uint8Array, s: CompressionStream) => new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(s as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());
    if (dir === 'pack') { const b = await pump(new TextEncoder().encode(text), new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return 'MM1.' + btoa(s); }
    if (text.length > MAX_SAVE_CHARS) throw new Error('This code is far too large to be a zoo.');
    const t = text.replace(/\s+/g, ''); if (!t.startsWith('MM1.')) throw new Error('That is not a zoo code. Codes begin with MM1.');
    try {
      const raw = atob(t.slice(4)), bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).pipeThrough(new TextDecoderStream()).getReader();
      let result = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return result;
        if (result.length + value.length > MAX_SAVE_CHARS) {
          await reader.cancel();
          throw new Error('Oversized save');
        }
        result += value;
      }
    } catch { throw new Error('That code is damaged or too large. Try another copy.'); }
  }
  /** Keep account deletions behind earlier uploads so an unfinished save cannot bring a deleted zoo back. */
  let queue: Promise<unknown> = Promise.resolve();
  function sync(write: (account: Account) => Promise<void>) {
    const account = cloud;
    if (!account) return Promise.resolve(false);
    const job = queue.then(() => write(account)).then(() => true, () => false);
    queue = job;
    return job;
  }
  /** A zoo written down in a hurry as the page closed goes in with the others. */
  const settled = (async () => {
    let raw: string | null, v: Kept | null;
    try { raw = localStorage.getItem(STASH); v = stashed(raw); } catch { return; }
    if (!v) return;
    const have = await local.get(v.meta.slot);
    if ((!have || have.meta.when < v.meta.when) && !await local.put(v.meta.slot, v)) return;
    // Another tab may have stashed a different zoo while the database was busy.
    try { if (localStorage.getItem(STASH) === raw) unstash(); } catch { /* it will be found again */ }
  })();
  return {
    async connect(): Promise<{ download?: (name: string, data: string) => Promise<boolean> }> {
      const host = (globalThis as { claude?: Host }).claude; if (!host?.use) return {};
      const safe = async <T>(n: string) => { try { return (await host.use(n)) as T | null; } catch { return null; } };
      const [db, user, dl] = await Promise.all([safe<Db>('db'), safe<{ id(): Promise<string | null> }>('user'), safe<{ save(o: { filename: string; data: string }): Promise<unknown> }>('downloads')]);
      if (db && user) { try { const id = await user.id(); if (id) cloud = { db, base: `data/users/${id}` }; } catch { /* signed out */ } }
      return dl ? { download: async (filename, data) => { try { await dl.save({ filename, data }); return true; } catch { return false; } } } : {};
    },
    async list(): Promise<SaveMeta[]> {
      await settled;
      const out = new Map<string, SaveMeta>();
      for (const { meta } of await local.all()) {
        out.set(meta.slot, memory.has(meta.slot) ? { ...meta, where: 'temporary' } : meta);
      }
      if (cloud) try {
        for (const d of (await cloud.db.collection(cloud.base).get()).docs) {
          const m = d.data()?.meta as SaveMeta | undefined;
          if (!m?.slot) continue;
          const localCopy = out.get(m.slot);
          if (!localCopy || localCopy.when < m.when || (localCopy.where === 'temporary' && localCopy.when === m.when))
            out.set(m.slot, { ...m, where: 'account' });
        }
      } catch { /* offline: show what is here */ }
      return [...out.values()].sort((a, b) => b.when - a.when);
    },
    async get(slot: string): Promise<string | null> {
      await settled;
      const here = await local.get(slot);
      if (cloud) try { const d = await cloud.db.doc(`${cloud.base}/${slot}`).get(), v = d.exists ? d.data() as { meta: SaveMeta; parts: number } : null; if (v && (!here || v.meta.when > here.meta.when)) { let s = ''; for (let i = 0; i < v.parts; i++) s += (await cloud.db.doc(part(cloud.base, slot, i)).get()).data()?.part ?? ''; return await squeeze(s, 'unpack'); } } catch { /* fall back to this browser */ }
      return here?.text ?? null;
    },
    async put(meta: SaveMeta, text: string) {
      await settled;
      const kept = await local.put(meta.slot, { meta, text });
      const uploaded = sync(async ({ db, base }) => {
        const packed = await squeeze(text, 'pack'), n = Math.ceil(packed.length / CHUNK);
        const head = db.doc(`${base}/${meta.slot}`), had = await head.get().then(d => Number(d.data()?.parts ?? 0), () => 0);
        for (let i = 0; i < n; i++) await db.doc(part(base, meta.slot, i)).set({ part: packed.slice(i * CHUNK, (i + 1) * CHUNK) });
        await head.set({ meta: { ...meta, thumb: '' }, parts: n });
        // What a larger zoo left behind goes last, so the header never counts a part that is missing. The save is good either way.
        try { for (let i = n; i < had; i++) await db.doc(part(base, meta.slot, i)).delete(); } catch { /* only takes up room */ }
      });
      if (kept || await uploaded) return { ok: true };
      return { ok: false, reason: 'Kept only until this page closes. Choose Download zoo or Export as a code to keep a copy.' };
    },
    /** The title screen can delete or replace a save before its photo finishes. Check and attach it in one transaction. */
    async thumbnail(meta: SaveMeta, thumb: string) {
      if (!thumb) return;
      try {
        await tx('readwrite', s => {
          const r = s.get(meta.slot);
          r.onsuccess = () => {
            const saved = r.result;
            if (saved?.meta.when === meta.when) {
              saved.meta.thumb = thumb;
              s.put(saved, meta.slot);
            }
          };
          return r;
        });
      } catch { /* the zoo is already saved even when its picture does not fit */ }
    },
    /** The database is too slow for a page that is closing, so keep one zoo where writing is immediate. */
    stash(meta: SaveMeta, text: string) {
      const write = () => { localStorage.setItem(STASH_TEXT, text); localStorage.setItem(STASH, JSON.stringify({ meta, size: text.length })); };
      // An earlier copy in the way is older than this one. Half a copy is of no use to anybody.
      try { write(); } catch { try { unstash(); write(); } catch { try { unstash(); } catch { /* private window */ } } }
    },
    async remove(slot: string) {
      await settled;
      // Hiding a tab stashes its autosave, even when the player comes back to delete it.
      try { if (JSON.parse(localStorage.getItem(STASH) ?? 'null')?.meta?.slot === slot) unstash(); } catch { /* no readable stash */ }
      await local.remove(slot);
      await sync(async ({ db, base }) => {
        const entry = db.doc(`${base}/${slot}`), n = Number((await entry.get()).data()?.parts ?? 0);
        await entry.delete();
        for (let i = 0; i < n; i++) await db.doc(part(base, slot, i)).delete();
      });
    },
    medals(): Record<string, number> { try { return JSON.parse(localStorage.getItem('mm-medals') ?? '{}'); } catch { return {}; } },
    setMedals(m: Record<string, number>) { try { localStorage.setItem('mm-medals', JSON.stringify(m)); } catch { /* private window */ } },
    pack: (t: string) => squeeze(t, 'pack'), unpack: (t: string) => squeeze(t, 'unpack'),
  };
}
